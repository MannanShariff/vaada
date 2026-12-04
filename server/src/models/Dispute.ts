import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type DisputeReason =
  | 'damaged_goods'
  | 'short_supply'
  | 'quality_issue'
  | 'pricing_mismatch'
  | 'other';

export type DisputeStatus = 'open' | 'under_review' | 'resolved' | 'rejected';

export interface IDispute extends Document {
  shopId: Types.ObjectId;
  shopCode: string;
  invoiceId?: Types.ObjectId;
  invoiceNumber?: string;
  reason: DisputeReason;
  description: string;
  disputedAmount?: number;
  status: DisputeStatus;
  resolutionNotes?: string;
  sourceMessageId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DisputeSchema = new Schema<IDispute>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    shopCode: { type: String, required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    invoiceNumber: { type: String },
    reason: {
      type: String,
      enum: ['damaged_goods', 'short_supply', 'quality_issue', 'pricing_mismatch', 'other'],
      required: true,
    },
    description: { type: String, required: true },
    disputedAmount: { type: Number, min: 0 },
    status: {
      type: String,
      enum: ['open', 'under_review', 'resolved', 'rejected'],
      default: 'open',
      index: true,
    },
    resolutionNotes: { type: String },
    sourceMessageId: { type: Schema.Types.ObjectId, ref: 'Message' },
  },
  { timestamps: true },
);

export const Dispute = mongoose.model<IDispute>('Dispute', DisputeSchema);
