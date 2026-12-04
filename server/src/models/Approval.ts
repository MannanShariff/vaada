import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type AgentAction =
  | 'wait'
  | 'remind'
  | 'offer_part_payment'
  | 'raise_dispute'
  | 'pause_orders'
  | 'ask_clarification';

export type ApprovalStatus = 'pending' | 'approved' | 'edited' | 'rejected';

export interface IApproval extends Document {
  shopId: Types.ObjectId;
  shopCode: string;
  messageId?: Types.ObjectId;
  proposedAction: AgentAction;
  reason: string;
  draftReply: string;
  finalReply?: string;
  payload?: Record<string, unknown>;
  status: ApprovalStatus;
  ownerNotes?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ApprovalSchema = new Schema<IApproval>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    shopCode: { type: String, required: true, index: true },
    messageId: { type: Schema.Types.ObjectId, ref: 'Message' },
    proposedAction: {
      type: String,
      enum: [
        'wait',
        'remind',
        'offer_part_payment',
        'raise_dispute',
        'pause_orders',
        'ask_clarification',
      ],
      required: true,
    },
    reason: { type: String, required: true },
    draftReply: { type: String, required: true },
    finalReply: { type: String },
    payload: { type: Schema.Types.Mixed },
    status: {
      type: String,
      enum: ['pending', 'approved', 'edited', 'rejected'],
      default: 'pending',
      index: true,
    },
    ownerNotes: { type: String },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

export const Approval = mongoose.model<IApproval>('Approval', ApprovalSchema);
