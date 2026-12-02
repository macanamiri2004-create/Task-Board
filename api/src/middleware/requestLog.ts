import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { config } from '../config.js';

// why: logs method/path/status/timing only; never bodies, cookies, query strings or headers
export const requestLog: RequestHandler = (req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    if (config.NODE_ENV === 'test') return;
    console.log(
      JSON.stringify({
        requestId: req.requestId,
        method: req.method,
        path: req.baseUrl + req.path,
        status: res.statusCode,
        ms: Number(process.hrtime.bigint() - started) / 1e6,
        userId: req.user?.id,
      }),
    );
  });
  next();
};
