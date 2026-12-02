import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { loginNameKey } from '../lib/loginName.js';

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: ((_req, res) => {
    res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } });
  }) satisfies RequestHandler,
  // why: trust proxy is off and X-Forwarded-For is deliberately ignored, so the library's
  // "header present but proxy not trusted" warning would only be noise
  validate: { xForwardedForHeader: false },
} as const;

/** Fresh limiters per app instance so tests and restarts start with empty counters. */
export function createLoginLimiters(ipLimit = 10): RequestHandler[] {
  // why: behind Next every request arrives from 127.0.0.1, so this bucket is effectively global
  const perIp = rateLimit({
    ...base,
    windowMs: 60_000,
    limit: ipLimit,
    keyGenerator: (req) => ipKeyGenerator(req.ip ?? ''),
  });

  const perUsername = rateLimit({
    ...base,
    windowMs: 15 * 60_000,
    limit: 20,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
      const name: unknown = req.body?.username;
      return typeof name === 'string' ? loginNameKey(name).slice(0, 64) : ipKeyGenerator(req.ip ?? '');
    },
  });

  return [perIp, perUsername];
}

/** Caps wrong-current-password guesses by whoever holds a session (e.g. a stolen cookie). */
export function createPasswordLimiter(): RequestHandler {
  return rateLimit({
    ...base,
    windowMs: 15 * 60_000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? ''),
  });
}
