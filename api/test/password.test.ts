import { describe, expect, it } from 'vitest';
import { hashPassword, passwordPolicyError } from '../src/lib/password.js';
import { colorSchema, displayNameSchema, usernameSchema } from '../src/lib/schemas.js';

// why: seed.ts and userAdd.ts run their work at import time, so only their shared pure helpers are unit-tested
describe('passwordPolicyError (seed, user:add, user:reset and change-password rule: 8..72 bytes)', () => {
  it('accepts 8 and 72 bytes, rejects 7 and 73', () => {
    expect(passwordPolicyError('a'.repeat(8))).toBeNull();
    expect(passwordPolicyError('a'.repeat(72))).toBeNull();
    expect(passwordPolicyError('a'.repeat(7))).not.toBeNull();
    expect(passwordPolicyError('a'.repeat(73))).not.toBeNull();
    expect(passwordPolicyError('')).not.toBeNull();
  });

  it('counts UTF-8 bytes, not characters (bcrypt truncates at 72 bytes)', () => {
    expect(passwordPolicyError('é'.repeat(4))).toBeNull(); // 4 chars, 8 bytes
    expect(passwordPolicyError('é'.repeat(3))).not.toBeNull(); // 6 bytes
    expect(passwordPolicyError('é'.repeat(36))).toBeNull(); // 72 bytes
    expect(passwordPolicyError('é'.repeat(37))).not.toBeNull(); // 74 bytes
    expect(passwordPolicyError('a'.repeat(71) + 'é')).not.toBeNull(); // 71 + 2 = 73 bytes
  });
});

describe('hashPassword', () => {
  it('produces a bcrypt hash with cost 12 that is salted', async () => {
    const [h1, h2] = await Promise.all([hashPassword('correct horse battery'), hashPassword('correct horse battery')]);
    expect(h1).toMatch(/^\$2[aby]\$12\$/);
    expect(h1).not.toBe(h2);
    expect(h1).not.toContain('correct horse');
  });
});

describe('user:add field validation', () => {
  it('normalises and validates usernames', () => {
    expect(usernameSchema.parse('  Alice_1 ')).toBe('alice_1');
    for (const bad of ['', 'a b', 'a-b', 'x'.repeat(33), 'é', '$ne']) {
      expect(usernameSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it('limits display names to 1..40 characters', () => {
    expect(displayNameSchema.parse('  MR X ')).toBe('MR X');
    expect(displayNameSchema.safeParse('').success).toBe(false);
    expect(displayNameSchema.safeParse('   ').success).toBe(false);
    expect(displayNameSchema.safeParse('x'.repeat(41)).success).toBe(false);
  });

  it('only allows the six lane colours', () => {
    for (const color of ['cyan', 'violet', 'amber', 'rose', 'emerald', 'sky']) {
      expect(colorSchema.safeParse(color).success).toBe(true);
    }
    for (const bad of ['red', 'CYAN', '#fff', 'url(javascript:1)', '']) {
      expect(colorSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});
