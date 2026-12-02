import { Schema, model, type Types } from 'mongoose';
import { COLORS, USERNAME_RE, type Color } from '../lib/constants.js';

export interface UserAttrs {
  username: string;
  displayName: string;
  passwordHash: string;
  color: Color;
  tokenVersion: number;
}

export type UserLean = UserAttrs & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };

const userSchema = new Schema<UserAttrs>(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, match: USERNAME_RE },
    displayName: { type: String, required: true, trim: true, minlength: 1, maxlength: 40 },
    // why: select:false keeps the hash out of every query unless explicitly requested (login only)
    passwordHash: { type: String, required: true, select: false },
    color: { type: String, enum: COLORS, required: true },
    tokenVersion: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.tokenVersion;
        return ret;
      },
    },
  },
);

export const User = model<UserAttrs>('User', userSchema);
