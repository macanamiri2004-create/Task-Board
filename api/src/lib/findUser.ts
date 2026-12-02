import { User, type UserLean } from '../models/User.js';
import { loginNameCandidates } from './loginName.js';

// why: one plain equality query per spelling instead of `$in`, because sanitizeFilter is on and
// would turn an operator into a literal; at most three tiny indexed lookups
export async function findUserByLoginName(raw: string, withPasswordHash = false): Promise<UserLean | null> {
  for (const name of loginNameCandidates(raw)) {
    const query = User.findOne({ username: name });
    if (withPasswordHash) query.select('+passwordHash');
    const user = await query.lean<UserLean>();
    if (user) return user;
  }
  return null;
}
