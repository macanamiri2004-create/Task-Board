import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'NOT_FOUND', 'Not found'));
};

type BodyParserError = Error & { type?: string; status?: number };

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const send = (status: number, code: string, message: string, extra: object = {}) => {
    res.status(status).json({ error: { code, message, ...extra } });
  };

  if (err instanceof HttpError) return send(err.status, err.code, err.message);

  if (err instanceof ZodError) {
    // why: only path + rule message are returned, never the submitted values
    const issues = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return send(400, 'VALIDATION', 'Invalid request', { issues });
  }

  if (err instanceof mongoose.Error.CastError || err instanceof mongoose.Error.ValidationError) {
    return send(400, 'VALIDATION', 'Invalid request');
  }

  const bodyErr = err as BodyParserError;
  if (bodyErr.type === 'entity.too.large') return send(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  if (bodyErr.type === 'entity.parse.failed') return send(400, 'BAD_JSON', 'Malformed JSON');
  if (typeof bodyErr.status === 'number' && bodyErr.status >= 400 && bodyErr.status < 500 && bodyErr.type) {
    return send(400, 'BAD_REQUEST', 'Bad request');
  }

  // why: unexpected errors are logged in full server-side but the client only gets a generic message
  console.error(
    JSON.stringify({
      level: 'error',
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    }),
  );
  send(500, 'INTERNAL', 'Internal server error');
};
