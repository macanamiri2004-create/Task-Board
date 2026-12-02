import { describe, expect, it } from 'vitest';
import { loginNameCandidates, loginNameKey } from '../src/lib/loginName.js';

describe('loginNameCandidates', () => {
  it('maps every spelling of a display name to the short username', () => {
    for (const raw of ['m', 'M', ' Mr M ', 'MR M', 'mr-m', 'mr_m', 'MR   M']) {
      expect(loginNameCandidates(raw).at(-1), raw).toBe('m');
      expect(loginNameKey(raw), raw).toBe('m');
    }
  });

  it('tries the literal spelling first so a real username is never shadowed', () => {
    expect(loginNameCandidates('mr_bob')).toEqual(['mr_bob', 'mrbob', 'bob']);
    expect(loginNameCandidates('alice')).toEqual(['alice']);
  });

  it('returns no candidates for blank input', () => {
    expect(loginNameCandidates('   ')).toEqual([]);
    expect(loginNameKey('')).toBe('');
  });
});
