import { Router } from 'express';
import { User, type UserLean } from '../models/User.js';
import { toPublicUser } from '../lib/serialize.js';
import { requireAuth } from '../middleware/auth.js';

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/', async (_req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const users = await User.find().sort({ username: 1 }).lean<UserLean[]>();
  res.json({ users: users.map(toPublicUser) });
});
