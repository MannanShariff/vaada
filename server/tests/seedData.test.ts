import { describe, expect, it } from 'vitest';
import {
  SEED_DISPUTES,
  SEED_INVOICES,
  SEED_MESSAGES,
  SEED_PROMISES,
  SEED_SHOPS,
} from '../src/seed/seedData.js';

describe('seed data invariants', () => {
  it('contains exactly 10 shops and 30 invoices', () => {
    expect(SEED_SHOPS).toHaveLength(10);
    expect(SEED_INVOICES).toHaveLength(30);
    expect(SEED_MESSAGES.length).toBeGreaterThanOrEqual(20);
    expect(SEED_PROMISES.length).toBeGreaterThanOrEqual(4);
    expect(SEED_DISPUTES.length).toBeGreaterThanOrEqual(2);
  });

  it('uses only fictional +91-90000-000xx phone numbers', () => {
    for (const shop of SEED_SHOPS) {
      expect(shop.phone).toMatch(/^\+91-90000-000\d{2}$/);
    }
  });

  it('references valid shopCodes and invoiceNumbers across all collections', () => {
    const shopCodes = new Set(SEED_SHOPS.map((s) => s.shopCode));
    const invoiceNumbers = new Set(SEED_INVOICES.map((i) => i.invoiceNumber));

    for (const inv of SEED_INVOICES) {
      expect(shopCodes.has(inv.shopCode)).toBe(true);
      expect(inv.paidAmount).toBeLessThanOrEqual(inv.totalAmount);
    }
    for (const msg of SEED_MESSAGES) {
      expect(shopCodes.has(msg.shopCode)).toBe(true);
    }
    for (const p of SEED_PROMISES) {
      expect(shopCodes.has(p.shopCode)).toBe(true);
      if (p.invoiceNumber) {
        expect(invoiceNumbers.has(p.invoiceNumber)).toBe(true);
      }
    }
    for (const d of SEED_DISPUTES) {
      expect(shopCodes.has(d.shopCode)).toBe(true);
      if (d.invoiceNumber) {
        expect(invoiceNumbers.has(d.invoiceNumber)).toBe(true);
      }
    }
  });
});
