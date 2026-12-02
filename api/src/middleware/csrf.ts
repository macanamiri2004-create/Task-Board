import type { RequestHandler } from 'express';
import { config } from '../config.js';
import { HttpError } from './error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// why: sameSite=lax does not stop other localhost ports or sibling subdomains (same-site), so every
// state-changing request must be JSON (HTML forms cannot send it; cross-origin JSON needs a CORS
// preflight we never grant) and, when a browser sends Origin, it must be our web origin
export const csrf: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  if (!req.is('application/json')) {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json');
  }
  const origin = req.get('origin');
  if (origin !== undefined && origin !== config.WEB_ORIGIN) {
    throw new HttpError(403, 'BAD_ORIGIN', 'Origin not allowed');
  }
  next();
};
