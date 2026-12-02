import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
// why: applies strictQuery/sanitizeFilter globally even when a test connects mongoose itself
import './db.js';
import { csrf } from './middleware/csrf.js';
import { errorHandler, notFound } from './middleware/error.js';
import { requestLog } from './middleware/requestLog.js';
import { authRouter } from './routes/auth.js';
import { tasksRouter } from './routes/tasks.js';
import { usersRouter } from './routes/users.js';

export interface AppOptions {
  /** Max login attempts per minute from one socket address (default 10). Only tests raise it. */
  loginIpLimit?: number;
}

/** Builds the Express app. Does not touch MongoDB: the caller connects first. */
export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  // why: Next's rewrite proxy does NOT append X-Forwarded-For, it forwards the client's own value, so
  // trusting it would let a client pick its own rate-limit bucket by rotating a forged header. With
  // false, req.ip is always the socket address (127.0.0.1 behind Next) and the per-IP login limiter
  // becomes a global, unforgeable cap on login attempts, which is fine for a 3-person team
  app.set('trust proxy', false);
  // why: ETag is computed by hand in GET /tasks (strong, payload hash, only after auth)
  app.set('etag', false);

  app.use(helmet());
  app.use(requestLog);
  app.use('/api', csrf);
  app.use(express.json({ limit: '16kb', strict: true }));
  app.use(cookieParser());

  app.use('/api/auth', authRouter(options.loginIpLimit));
  app.use('/api/users', usersRouter);
  app.use('/api/tasks', tasksRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
