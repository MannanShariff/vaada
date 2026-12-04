import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type MessageDirection = 'inbound' | 'outbound';
export type MessageSender = 'shop' | 'agent' | 'owner';

export interface IMessage extends Document {
  shopId: Types.ObjectId;
  shopCode: string;
  direction: MessageDirection;
  sender: MessageSender;
  text: string;
  timestamp: Date;
  extracted?: Record<string, unknown>;
  decisionTrace?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    shopCode: { type: String, required: true, index: true },
    direction: { type: String, enum: ['inbound', 'outbound'], required: true },
    sender: { type: String, enum: ['shop', 'agent', 'owner'], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, required: true, index: true },
    extracted: { type: Schema.Types.Mixed },
    decisionTrace: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

export const Message = mongoose.model<IMessage>('Message', MessageSchema);
