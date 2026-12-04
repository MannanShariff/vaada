import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type PromiseStatus = 'pending' | 'kept' | 'broken' | 'partial' | 'superseded';

export interface IPromiseRecord extends Document {
  shopId: Types.ObjectId;
  shopCode: string;
  invoiceId?: Types.ObjectId;
  invoiceNumber?: string;
  promisedAmount: number;
  promisedDate: Date;
  status: PromiseStatus;
  sourceMessageId?: Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PromiseRecordSchema = new Schema<IPromiseRecord>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    shopCode: { type: String, required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    invoiceNumber: { type: String },
    promisedAmount: { type: Number, required: true, min: 0 },
    promisedDate: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['pending', 'kept', 'broken', 'partial', 'superseded'],
      default: 'pending',
      index: true,
    },
    sourceMessageId: { type: Schema.Types.ObjectId, ref: 'Message' },
    notes: { type: String },
  },
  { timestamps: true },
);

export const PromiseRecord = mongoose.model<IPromiseRecord>('PromiseRecord', PromiseRecordSchema);
