export const COLORS = ['cyan', 'violet', 'amber', 'rose', 'emerald', 'sky'] as const;
export const PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const;
export const STATUSES = ['todo', 'doing', 'blocked', 'done'] as const;
export const ACTIVITY_TYPES = ['created', 'status', 'priority', 'reassigned'] as const;

export type Color = (typeof COLORS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const USERNAME_RE = /^[a-z0-9_]{1,32}$/;
export const ACTIVITY_CAP = 100;
export const DONE_VISIBLE_DAYS = 30;
