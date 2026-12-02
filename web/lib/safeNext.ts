// why: `next` comes from the URL, so it is attacker-controlled. Only same-origin absolute paths pass.
// Control characters are rejected because browsers strip tabs/newlines, turning "/\t/evil.com" into "//evil.com".
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/

export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/')) return '/'
  if (raw.startsWith('//') || raw.startsWith('/\\')) return '/'
  if (CONTROL_CHARS.test(raw)) return '/'
  return raw
}
