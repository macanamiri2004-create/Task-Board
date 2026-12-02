import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcrypt';
import { User, type UserLean } from '../models/User.js';
import { changePasswordSchema, loginSchema } from '../lib/schemas.js';
import { findUserByLoginName } from '../lib/findUser.js';
import { BCRYPT_COST, PASSWORD_MAX_BYTES, hashPassword } from '../lib/password.js';
import { toPublicUser } from '../lib/serialize.js';
import { HttpError } from '../middleware/error.js';
import { createLoginLimiters, createPasswordLimiter } from '../middleware/rateLimit.js';
import { COOKIE_NAME, SESSION_MS, authUser, cookieOptions, requireAuth, signSession } from '../middleware/auth.js';

// why: compared against when the username is unknown so both failure paths cost one bcrypt round
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), BCRYPT_COST);

// why: bcrypt ignores bytes past 72, so an over-long password would match its own 72-byte prefix;
// it is rejected as an ordinary wrong password (after the compare, to keep timing equal)
async function passwordMatches(password: string, hash: string): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash);
  return matches && Buffer.byteLength(password, 'utf8') <= PASSWORD_MAX_BYTES;
}

export function authRouter(loginIpLimit?: number): Router {
  const router = Router();

  router.post('/login', ...createLoginLimiters(loginIpLimit), async (req, res) => {
    const { username, password } = loginSchema.parse(req.body);
    const user = await findUserByLoginName(username, true);
    const valid = await passwordMatches(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
    }
    res.cookie(COOKIE_NAME, signSession(user), { ...cookieOptions, maxAge: SESSION_MS });
    res.json({ user: toPublicUser(user) });
  });

  router.post('/logout', requireAuth, async (req, res) => {
    // why: bumping tokenVersion revokes every session of this user, not just this browser
    await User.updateOne({ _id: authUser(req).id }, { $inc: { tokenVersion: 1 } });
    res.clearCookie(COOKIE_NAME, cookieOptions);
    res.status(204).end();
  });

  router.post('/password', requireAuth, createPasswordLimiter(), async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const current = await User.findById(authUser(req).id)
      .select('+passwordHash')
      .lean<UserLean>();
    if (!current) throw new HttpError(401, 'UNAUTHENTICATED', 'Authentication required');
    // why: 403, not 401, so the web client's "401 means signed out" handler does not log the user out
    if (!(await passwordMatches(currentPassword, current.passwordHash))) {
      throw new HttpError(403, 'WRONG_PASSWORD', 'Current password is incorrect');
    }
    if (newPassword === currentPassword) {
      throw new HttpError(400, 'SAME_PASSWORD', 'New password must differ from the current one');
    }
    // why: bumping tokenVersion signs out every other session; this one gets a fresh cookie below
    const updated = await User.findByIdAndUpdate(
      current._id,
      { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { tokenVersion: 1 } },
      { returnDocument: 'after' },
    ).lean<UserLean>();
    if (!updated) throw new HttpError(401, 'UNAUTHENTICATED', 'Authentication required');
    res.cookie(COOKIE_NAME, signSession(updated), { ...cookieOptions, maxAge: SESSION_MS });
    res.json({ user: toPublicUser(updated) });
  });

  router.get('/me', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const { id, username, displayName, color } = authUser(req);
    res.json({ user: { id, username, displayName, color } });
  });

  return router;
}
