import mongoose, { Schema, type Document } from 'mongoose';

export type PreferredLanguage = 'hinglish' | 'hindi' | 'english';
export type ShopStatus = 'active' | 'paused';

export interface IShop extends Document {
  shopCode: string;
  name: string;
  ownerName: string;
  city: string;
  area: string;
  phone: string;
  creditLimit: number;
  creditDays: number;
  preferredLanguage: PreferredLanguage;
  status: ShopStatus;
  createdAt: Date;
  updatedAt: Date;
}

const ShopSchema = new Schema<IShop>(
  {
    shopCode: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    ownerName: { type: String, required: true },
    city: { type: String, required: true },
    area: { type: String, required: true },
    phone: { type: String, required: true },
    creditLimit: { type: Number, required: true, min: 0 },
    creditDays: { type: Number, required: true, min: 1 },
    preferredLanguage: {
      type: String,
      enum: ['hinglish', 'hindi', 'english'],
      default: 'hinglish',
    },
    status: {
      type: String,
      enum: ['active', 'paused'],
      default: 'active',
    },
  },
  { timestamps: true },
);

export const Shop = mongoose.model<IShop>('Shop', ShopSchema);
