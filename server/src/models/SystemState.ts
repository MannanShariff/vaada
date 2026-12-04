import mongoose, { Schema, type Document } from 'mongoose';

export interface ISystemState extends Document {
  key: string;
  simulatedToday: Date;
  updatedAt: Date;
}

const SystemStateSchema = new Schema<ISystemState>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    simulatedToday: { type: Date, required: true },
  },
  { timestamps: true },
);

export const SystemState = mongoose.model<ISystemState>('SystemState', SystemStateSchema);
