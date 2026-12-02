import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User, type UserLean } from '../models/User.js';
import { objectId } from '../lib/schemas.js';
import { HttpError } from './error.js';
import type { AuthUser } from '../types/express.js';

export const COOKIE_NAME = 'tem_session';
export const JWT_ISSUER = 'tem-board-api';
export const JWT_AUDIENCE = 'tem-board-web';
export const SESSION_MS = 7 * 24 * 3600 * 1000;

// why: no `domain` so the cookie stays host-only; clearCookie must repeat these exact options to match
export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.NODE_ENV === 'production',
  path: '/',
} as const;

export function signSession(user: Pick<UserLean, '_id' | 'tokenVersion'>): string {
  return jwt.sign({ tv: user.tokenVersion }, config.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '7d',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    subject: String(user._id),
  });
}

const unauthenticated = () => new HttpError(401, 'UNAUTHENTICATED', 'Authentication required');

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token: unknown = req.cookies?.[COOKIE_NAME];
  if (typeof token !== 'string' || token === '') throw unauthenticated();

  let payload: jwt.JwtPayload;
  try {
    // why: algorithm is pinned so a forged header (alg none / RS256 confusion) is rejected
    const decoded = jwt.verify(token, config.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (typeof decoded === 'string') throw unauthenticated();
    payload = decoded;
  } catch {
    throw unauthenticated();
  }

  const id = objectId.safeParse(payload.sub);
  if (!id.success || typeof payload.tv !== 'number') throw unauthenticated();

  const user = await User.findById(id.data).lean<UserLean>();
  // why: a token whose version no longer matches was revoked by logout or a password reset
  if (!user || user.tokenVersion !== payload.tv) throw unauthenticated();

  req.user = {
    id: String(user._id),
    username: user.username,
    displayName: user.displayName,
    color: user.color,
  };
  next();
};

export function authUser(req: Request): AuthUser {
  if (!req.user) throw unauthenticated();
  return req.user;
}
