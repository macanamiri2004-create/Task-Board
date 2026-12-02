// why: people type "MR M", "mr-m" or "m"; usernames are the short lowercase form, so every spelling
// must reach the same account and the same rate-limit bucket
export function loginNameCandidates(raw: string): string[] {
  const lower = raw.normalize('NFKC').trim().toLowerCase();
  const compact = lower.replace(/[\s_-]+/g, '');
  const withoutTitle = lower.replace(/^mr[\s_-]+/, '').replace(/[\s_-]+/g, '');
  return [...new Set([lower, compact, withoutTitle])].filter((name) => name !== '');
}

/** The most reduced spelling, used to key the per-username limiter. */
export function loginNameKey(raw: string): string {
  return loginNameCandidates(raw).at(-1) ?? '';
}
