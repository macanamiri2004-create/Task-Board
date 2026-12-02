import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  // why: loopback allowlist (not a denylist of wildcard spellings): any other bind address could let
  // anyone reach Express directly, bypassing the Next proxy
  HOST: z.enum(['127.0.0.1', 'localhost', '::1']),
  PORT: z.coerce.number().int().min(1).max(65535),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  JWT_SECRET: z
    .string()
    .min(32)
    .refine((v) => !v.startsWith('CHANGE_ME')),
  // why: compared byte-for-byte with the Origin header, so it must be a bare origin (no path, no trailing slash)
  WEB_ORIGIN: z.string().refine((v) => URL.canParse(v) && new URL(v).origin === v),
});

export type Config = z.infer<typeof envSchema>;

function loadConfig(): Config {
  const parsed = envSchema.safeParse(process.env);
  if (parsed.success) return parsed.data;
  // why: print variable names only; values (especially JWT_SECRET) must never reach logs
  const names = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
  console.error(`Invalid or missing environment variables: ${names.join(', ')}`);
  process.exit(1);
}

export const config = loadConfig();
