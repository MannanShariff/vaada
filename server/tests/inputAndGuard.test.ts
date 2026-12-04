import { describe, expect, it } from 'vitest';
import { guardOutboundReply } from '../src/services/decisionEngine.js';
import { normalizeShopInput } from '../src/services/inputAdapter.js';

describe('inputAdapter & outboundGuard', () => {
  it('normalizes upi_export, receipt_photo, and voice_note formats', () => {
    const upi = normalizeShopInput('UTR88492011, 5000, 2026-12-04, INV-2026-002', 'upi_export');
    expect(upi.format).toBe('upi_export');
    expect(upi.metadata.utr).toBe('UTR88492011');
    expect(upi.metadata.parsedAmount).toBe(5000);
    expect(upi.normalizedText).toContain('INV-2026-002');

    const voice = normalizeShopInput('bhai 2 carton kam aaya tha', 'voice_note');
    expect(voice.normalizedText).toContain('[Voice Note Transcript]');
  });

  it('blocks threatening or ledger-inconsistent outbound replies', () => {
    const snapshot = {
      totalOutstanding: 9500,
      maxOverdueDays: 14,
      overdueInvoicesCount: 1,
      brokenPromisesCount: 0,
      openDisputesCount: 0,
      creditLimit: 50000,
      isOverCreditLimit: false,
      matchedInvoiceNumber: 'INV-2026-002',
      matchedInvoiceOutstanding: 9500,
    };

    const badTone = guardOutboundReply('We will send police if you do not pay.', snapshot);
    expect(badTone.passed).toBe(false);

    const badZero = guardOutboundReply('Your balance is 0 now.', snapshot);
    expect(badZero.passed).toBe(false);

    const good = guardOutboundReply(
      'Namaste Rajesh ji, INV-2026-002 par ₹9,500 pending hai. Kripya update batayein.',
      snapshot,
    );
    expect(good.passed).toBe(true);
  });
});
