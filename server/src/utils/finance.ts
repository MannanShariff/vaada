const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface InvoiceAmounts {
  totalAmount: number;
  paidAmount: number;
  dueDate: Date;
  status?: string;
}

export interface PromiseLike {
  promisedAmount: number;
  promisedDate: Date;
  status: string;
}

/**
 * Normalize a Date to UTC midnight so day-diff calculations are deterministic.
 */
export function toUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Parse a YYYY-MM-DD string into a UTC midnight Date.
 */
export function parseIsoDate(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid ISO date string: "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month, day));
}

/**
 * Calculate outstanding balance on a single invoice, clamped to >= 0.
 */
export function calculateOutstanding(invoice: Pick<InvoiceAmounts, 'totalAmount' | 'paidAmount'>): number {
  const diff = invoice.totalAmount - invoice.paidAmount;
  return diff > 0 ? Math.round(diff * 100) / 100 : 0;
}

/**
 * Calculate whole days overdue as of `asOfDate`. Returns 0 if not yet due or already paid.
 */
export function calculateOverdueDays(
  dueDate: Date,
  asOfDate: Date,
  outstandingAmount?: number,
): number {
  if (outstandingAmount !== undefined && outstandingAmount <= 0) {
    return 0;
  }
  const dueUtc = toUtcDay(dueDate).getTime();
  const asOfUtc = toUtcDay(asOfDate).getTime();
  const diffDays = Math.floor((asOfUtc - dueUtc) / MS_PER_DAY);
  return diffDays > 0 ? diffDays : 0;
}

/**
 * Aggregate total outstanding balance across a list of invoices.
 */
export function calculateShopBalance(
  invoices: Array<Pick<InvoiceAmounts, 'totalAmount' | 'paidAmount'>>,
): number {
  const sum = invoices.reduce((acc, inv) => acc + calculateOutstanding(inv), 0);
  return Math.round(sum * 100) / 100;
}

/**
 * Determine whether a pending promise has passed its promisedDate without payment.
 */
export function isPromiseBroken(promise: PromiseLike, asOfDate: Date): boolean {
  if (promise.status !== 'pending') {
    return false;
  }
  const promisedUtc = toUtcDay(promise.promisedDate).getTime();
  const asOfUtc = toUtcDay(asOfDate).getTime();
  return asOfUtc > promisedUtc;
}
