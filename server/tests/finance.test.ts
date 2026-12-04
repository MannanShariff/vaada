import { describe, expect, it } from 'vitest';
import {
  calculateOutstanding,
  calculateOverdueDays,
  calculateShopBalance,
  isPromiseBroken,
  parseIsoDate,
} from '../src/utils/finance.js';

describe('finance utils', () => {
  it('calculates outstanding amount accurately and clamps at zero', () => {
    expect(calculateOutstanding({ totalAmount: 14500, paidAmount: 5000 })).toBe(9500);
    expect(calculateOutstanding({ totalAmount: 12000, paidAmount: 12000 })).toBe(0);
    expect(calculateOutstanding({ totalAmount: 10000, paidAmount: 11000 })).toBe(0);
  });

  it('calculates overdue days deterministically', () => {
    const today = parseIsoDate('2026-12-04');
    expect(calculateOverdueDays(parseIsoDate('2026-11-20'), today, 9500)).toBe(14);
    expect(calculateOverdueDays(parseIsoDate('2026-12-04'), today, 5000)).toBe(0);
    expect(calculateOverdueDays(parseIsoDate('2026-12-10'), today, 8200)).toBe(0);
    expect(calculateOverdueDays(parseIsoDate('2026-11-01'), today, 0)).toBe(0);
  });

  it('aggregates shop balance across multiple invoices', () => {
    const balance = calculateShopBalance([
      { totalAmount: 12000, paidAmount: 12000 },
      { totalAmount: 14500, paidAmount: 5000 },
      { totalAmount: 8200, paidAmount: 0 },
    ]);
    expect(balance).toBe(17700);
  });

  it('detects broken promises only when pending and past promisedDate', () => {
    const today = parseIsoDate('2026-12-04');
    expect(
      isPromiseBroken(
        { promisedAmount: 10000, promisedDate: parseIsoDate('2026-12-02'), status: 'pending' },
        today,
      ),
    ).toBe(true);
    expect(
      isPromiseBroken(
        { promisedAmount: 10000, promisedDate: parseIsoDate('2026-12-04'), status: 'pending' },
        today,
      ),
    ).toBe(false);
    expect(
      isPromiseBroken(
        { promisedAmount: 10000, promisedDate: parseIsoDate('2026-12-02'), status: 'kept' },
        today,
      ),
    ).toBe(false);
  });
});
