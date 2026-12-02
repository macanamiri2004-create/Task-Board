import { z } from 'zod';
import { COLORS, PRIORITIES, STATUSES, USERNAME_RE } from './constants.js';
import { passwordPolicyError } from './password.js';

// why: strips NUL and other control chars (but keeps \t \n \r) that could confuse logs or terminals,
// plus bidi embedding/override (U+202A-202E) and isolate (U+2066-2069) marks that make text display
// differently from what it says. U+200C/D/E/F stay: Persian text legitimately uses them
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f‪-‮⁦-⁩]/g;

const cleanText = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(CONTROL_CHARS, ''))
    .pipe(z.string().trim().max(max));

export const objectId = z
  .string()
  .regex(/^[a-f0-9]{24}$/i)
  .transform((s) => s.toLowerCase());

export const usernameSchema = z.string().trim().toLowerCase().regex(USERNAME_RE);
export const displayNameSchema = z.string().trim().min(1).max(40);
export const colorSchema = z.enum(COLORS);

const MIN_DATE = Date.UTC(2000, 0, 1);
const MAX_DATE = Date.UTC(2100, 11, 31, 23, 59, 59, 999);

const isoDate = z.iso
  .datetime({ offset: true })
  .transform((s) => new Date(s))
  .refine((d) => d.getTime() >= MIN_DATE && d.getTime() <= MAX_DATE);

const title = cleanText(140).pipe(z.string().min(1));

// why: the login name is free text ("MR M" works); it is only ever compared as a string
export const loginSchema = z.strictObject({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().superRefine((value, ctx) => {
    const problem = passwordPolicyError(value);
    if (problem) ctx.addIssue({ code: 'custom', message: `Password ${problem}` });
  }),
});

export const createTaskSchema = z.strictObject({
  title,
  description: cleanText(2000).optional(),
  assignee: objectId,
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(STATUSES).optional(),
  dueDate: isoDate.nullable().optional(),
});

export const patchTaskSchema = z
  .strictObject({
    title: title.optional(),
    description: cleanText(2000).nullable().optional(),
    assignee: objectId.optional(),
    priority: z.enum(PRIORITIES).optional(),
    status: z.enum(STATUSES).optional(),
    dueDate: isoDate.nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: 'At least one field is required' });

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type PatchTaskInput = z.infer<typeof patchTaskSchema>;
