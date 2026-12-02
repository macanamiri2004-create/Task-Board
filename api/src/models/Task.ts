import { Schema, model, type Types } from 'mongoose';
import {
  ACTIVITY_TYPES,
  PRIORITIES,
  STATUSES,
  type ActivityType,
  type Priority,
  type Status,
} from '../lib/constants.js';

export interface ActivityAttrs {
  by: Types.ObjectId;
  at: Date;
  type: ActivityType;
  from?: string;
  to?: string;
}

export interface TaskAttrs {
  title: string;
  description?: string;
  assignee: Types.ObjectId;
  creator: Types.ObjectId;
  priority: Priority;
  status: Status;
  dueDate?: Date;
  completedAt?: Date;
  rev: number;
  activity: ActivityAttrs[];
}

type Stamps = { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };
export type TaskLean = TaskAttrs & Stamps;
export type TaskListLean = Omit<TaskAttrs, 'activity'> & Stamps;

const activitySchema = new Schema<ActivityAttrs>(
  {
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, required: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    from: { type: String },
    to: { type: String },
  },
  { _id: false },
);

const taskSchema = new Schema<TaskAttrs>(
  {
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 140 },
    description: { type: String, maxlength: 2000 },
    assignee: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    creator: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    status: { type: String, enum: STATUSES, default: 'todo' },
    dueDate: { type: Date },
    completedAt: { type: Date },
    // why: optimistic-concurrency counter; PATCH only writes if rev is still the value it read
    rev: { type: Number, default: 0 },
    activity: { type: [activitySchema], default: [] },
  },
  { timestamps: true },
);

taskSchema.index({ assignee: 1, status: 1 });
taskSchema.index({ updatedAt: -1 });

export const Task = model<TaskAttrs>('Task', taskSchema);
