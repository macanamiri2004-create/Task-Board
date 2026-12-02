import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// why: config.ts validates process.env at import time and exits on failure, so each case stubs the
// environment, re-imports a fresh copy of the module, and turns process.exit into a throw
const GOOD_SECRET = 'S'.repeat(48);

async function loadConfig(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) vi.stubEnv(key, undefined as never);
    else vi.stubEnv(key, value);
  }
  const exit = vi.spyOn(process, 'exit').mockImplementation((() => {
    throw new Error('process.exit');
  }) as never);
  const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    const { config } = await import('../src/config.js');
    return { config, exited: false, output: '' };
  } catch (err) {
    if (!(err instanceof Error) || err.message !== 'process.exit') throw err;
    expect(exit).toHaveBeenCalledWith(1);
    return { config: undefined, exited: true, output: logged.mock.calls.map((c) => String(c[0])).join('\n') };
  }
}

beforeEach(() => {
  vi.stubEnv('JWT_SECRET', GOOD_SECRET);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('boot environment validation', () => {
  it('accepts a valid environment', async () => {
    const { config, exited } = await loadConfig({});
    expect(exited).toBe(false);
    expect(config?.JWT_SECRET).toBe(GOOD_SECRET);
  });

  it('rejects the .env.example placeholder secret, even though it is longer than 32 chars', async () => {
    const placeholder = 'CHANGE_ME_generate_with_node_crypto_randomBytes_48';
    expect(placeholder.length).toBeGreaterThanOrEqual(32);
    const { exited, output } = await loadConfig({ JWT_SECRET: placeholder });
    expect(exited).toBe(true);
    expect(output).toContain('JWT_SECRET');
    expect(output).not.toContain(placeholder);
  });

  it('rejects a secret shorter than 32 characters and never prints its value', async () => {
    const short = 'sixteen-chars-ok';
    const { exited, output } = await loadConfig({ JWT_SECRET: short });
    expect(exited).toBe(true);
    expect(output).toContain('JWT_SECRET');
    expect(output).not.toContain(short);
  });

  it.each(['NODE_ENV', 'HOST', 'PORT', 'MONGODB_URI', 'JWT_SECRET', 'WEB_ORIGIN'])(
    'exits naming %s when it is missing',
    async (name) => {
      const { exited, output } = await loadConfig({ [name]: undefined });
      expect(exited).toBe(true);
      expect(output).toContain(name);
    },
  );

  it.each([['0.0.0.0'], ['::']])('refuses to bind HOST=%s (all interfaces)', async (host) => {
    const { exited, output } = await loadConfig({ HOST: host });
    expect(exited).toBe(true);
    expect(output).toContain('HOST');
  });

  it.each([['http://localhost:3100/'], ['http://localhost:3100/path'], ['localhost:3100'], ['not a url']])(
    'rejects WEB_ORIGIN %s (must be a bare origin)',
    async (origin) => {
      const { exited, output } = await loadConfig({ WEB_ORIGIN: origin });
      expect(exited).toBe(true);
      expect(output).toContain('WEB_ORIGIN');
    },
  );

  it.each([['abc'], ['0'], ['65536']])('rejects PORT=%s', async (port) => {
    expect((await loadConfig({ PORT: port })).exited).toBe(true);
  });

  it('rejects a non-mongo MONGODB_URI without printing it', async () => {
    const uri = 'postgres://user:topsecret@host/db';
    const { exited, output } = await loadConfig({ MONGODB_URI: uri });
    expect(exited).toBe(true);
    expect(output).not.toContain('topsecret');
  });

  it('rejects an unknown NODE_ENV', async () => {
    expect((await loadConfig({ NODE_ENV: 'staging' })).exited).toBe(true);
  });
});
