import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type InvoiceStatus = 'open' | 'partial' | 'paid' | 'disputed';

export interface IInvoiceItem {
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  shopId: Types.ObjectId;
  shopCode: string;
  issueDate: Date;
  dueDate: Date;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  items: IInvoiceItem[];
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceItemSchema = new Schema<IInvoiceItem>(
  {
    sku: { type: String, required: true },
    name: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    shopCode: { type: String, required: true, index: true },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true, index: true },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, required: true, min: 0, default: 0 },
    status: {
      type: String,
      enum: ['open', 'partial', 'paid', 'disputed'],
      default: 'open',
      index: true,
    },
    items: { type: [InvoiceItemSchema], default: [] },
    notes: { type: String },
  },
  { timestamps: true },
);

export const Invoice = mongoose.model<IInvoice>('Invoice', InvoiceSchema);
