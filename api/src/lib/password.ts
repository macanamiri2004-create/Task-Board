import bcrypt from 'bcrypt';

export const BCRYPT_COST = 12;
// why: the team chose short memorable passwords; 8 is the floor, and the login limiters do the rest
export const PASSWORD_MIN_BYTES = 8;
// why: bcrypt silently ignores everything past 72 bytes, so longer passwords would be weaker than they look
export const PASSWORD_MAX_BYTES = 72;

export function passwordPolicyError(password: string): string | null {
  const bytes = Buffer.byteLength(password, 'utf8');
  if (bytes < PASSWORD_MIN_BYTES || bytes > PASSWORD_MAX_BYTES) {
    return `must be ${PASSWORD_MIN_BYTES}..${PASSWORD_MAX_BYTES} bytes`;
  }
  return null;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}
