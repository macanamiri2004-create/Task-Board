import type { Color } from '../lib/constants.js';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  color: Color;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      user?: AuthUser;
    }
  }
}
