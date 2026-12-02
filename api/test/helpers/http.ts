import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { config } from '../../src/config.js';
import { COOKIE_NAME, JWT_AUDIENCE, JWT_ISSUER } from '../../src/middleware/auth.js';
import { TEST_PASSWORD } from './db.js';

export const JSON_TYPE = 'application/json';

export function cookieValue(res: request.Response): string | undefined {
  const raw = res.headers['set-cookie'] as string[] | string | undefined;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const line = list.find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return line?.slice(COOKIE_NAME.length + 1).split(';')[0];
}

export function setCookieLine(res: request.Response): string {
  const raw = res.headers['set-cookie'] as string[] | string | undefined;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const line = list.find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!line) throw new Error('no session Set-Cookie header');
  return line;
}

export async function loginRaw(app: Express, username: string, password: string, forwardedFor?: string) {
  const req = request(app).post('/api/auth/login').set('Content-Type', JSON_TYPE);
  if (forwardedFor !== undefined) req.set('X-Forwarded-For', forwardedFor);
  return req.send({ username, password });
}

/** Logs in and returns the raw cookie value. */
export async function loginToken(app: Express, username: string, password = TEST_PASSWORD): Promise<string> {
  const res = await loginRaw(app, username, password);
  const token = cookieValue(res);
  if (res.status !== 200 || !token) throw new Error(`login failed for ${username}: ${res.status}`);
  return token;
}

export type Client = {
  get: (path: string, headers?: Record<string, string>) => request.Test;
  post: (path: string, body?: unknown) => request.Test;
  patch: (path: string, body?: unknown) => request.Test;
  del: (path: string) => request.Test;
  token: string;
};

/** An authenticated client that sends the cookie and a JSON content type on every non-GET. */
export function clientFor(app: Express, token: string): Client {
  const cookie = `${COOKIE_NAME}=${token}`;
  return {
    token,
    get: (path, headers = {}) => request(app).get(path).set('Cookie', cookie).set(headers),
    post: (path, body = {}) => request(app).post(path).set('Cookie', cookie).set('Content-Type', JSON_TYPE).send(body as object),
    patch: (path, body = {}) => request(app).patch(path).set('Cookie', cookie).set('Content-Type', JSON_TYPE).send(body as object),
    del: (path) => request(app).delete(path).set('Cookie', cookie).set('Content-Type', JSON_TYPE).send({}),
  };
}

export async function loginClient(app: Express, username: string): Promise<Client> {
  return clientFor(app, await loginToken(app, username));
}

type Claims = { sub?: unknown; tv?: unknown; iss?: string; aud?: string };

/** Signs a token that is valid unless `over` breaks one claim. */
export function signToken(
  claims: Claims,
  opts: { secret?: string; algorithm?: jwt.Algorithm; expiresIn?: number } = {},
): string {
  const { sub, tv, iss, aud } = claims;
  return jwt.sign({ tv }, opts.secret ?? config.JWT_SECRET, {
    algorithm: opts.algorithm ?? 'HS256',
    expiresIn: opts.expiresIn ?? 3600,
    issuer: iss ?? JWT_ISSUER,
    audience: aud ?? JWT_AUDIENCE,
    ...(sub === undefined ? {} : { subject: String(sub) }),
  });
}

export function b64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}
