import type { ActivityType, Color, Priority, Status } from './constants.js';
import { User, type UserLean } from '../models/User.js';
import type { TaskLean, TaskListLean } from '../models/Task.js';

export type UserLite = { id: string; displayName: string; color: Color };
export type PublicUser = UserLite & { username: string };
export type TaskDto = {
  id: string;
  title: string;
  description?: string;
  assignee: UserLite;
  creator: UserLite;
  priority: Priority;
  status: Status;
  dueDate?: string;
  completedAt?: string;
  rev: number;
  createdAt: string;
  updatedAt: string;
};
export type ActivityDto = {
  by: UserLite;
  at: string;
  type: ActivityType;
  from?: string;
  to?: string;
  fromName?: string;
  toName?: string;
};
export type TaskDetailDto = TaskDto & { activity: ActivityDto[] };

export type UserMap = Map<string, UserLite>;

export function toUserLite(u: Pick<UserLean, '_id' | 'displayName' | 'color'>): UserLite {
  return { id: String(u._id), displayName: u.displayName, color: u.color };
}

export function toPublicUser(u: Pick<UserLean, '_id' | 'username' | 'displayName' | 'color'>): PublicUser {
  return { ...toUserLite(u), username: u.username };
}

// why: with 3 users a single tiny query beats populate() and handles a missing user without crashing
export async function loadUserMap(): Promise<UserMap> {
  const users = await User.find().lean<UserLean[]>();
  return new Map(users.map((u) => [String(u._id), toUserLite(u)]));
}

function lookup(users: UserMap, id: unknown): UserLite {
  const key = String(id);
  return users.get(key) ?? { id: key, displayName: '', color: 'cyan' };
}

export function toTask(t: TaskListLean, users: UserMap): TaskDto {
  return {
    id: String(t._id),
    title: t.title,
    ...(t.description ? { description: t.description } : {}),
    assignee: lookup(users, t.assignee),
    creator: lookup(users, t.creator),
    priority: t.priority,
    status: t.status,
    ...(t.dueDate ? { dueDate: t.dueDate.toISOString() } : {}),
    ...(t.completedAt ? { completedAt: t.completedAt.toISOString() } : {}),
    rev: t.rev,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

export function toTaskDetail(t: TaskLean, users: UserMap): TaskDetailDto {
  return {
    ...toTask(t, users),
    activity: t.activity.map((a) => {
      const entry: ActivityDto = { by: lookup(users, a.by), at: a.at.toISOString(), type: a.type };
      if (a.from !== undefined) entry.from = a.from;
      if (a.to !== undefined) entry.to = a.to;
      if (a.type === 'reassigned') {
        entry.fromName = users.get(a.from ?? '')?.displayName ?? '';
        entry.toName = users.get(a.to ?? '')?.displayName ?? '';
      }
      return entry;
    }),
  };
}
