import { describe, expect, it } from 'vitest';
import {
  detectDispute,
  detectManipulation,
  extractMessageSignals,
  parseAmountFromText,
  parseDateFromText,
  parseInvoiceNumber,
} from '../src/services/extractor.js';
import { parseIsoDate } from '../src/utils/finance.js';

describe('extractor', () => {
  // 2026-12-04 is a Friday
  const today = parseIsoDate('2026-12-04');

  it('parses amounts in Hinglish/English without confusing invoice numbers', () => {
    expect(parseAmountFromText('bhai Monday ko 5000 bhej dunga')).toBe(5000);
    expect(parseAmountFromText('INV-2026-002 ka ₹9,500 bhej raha hu')).toBe(9500);
    expect(parseAmountFromText('5k kal transfer karunga')).toBe(5000);
    expect(parseAmountFromText('10 hazar next week')).toBe(10000);
  });

  it('parses Hinglish and English dates deterministically relative to asOfDate', () => {
    expect(parseDateFromText('kal bhej dunga', today)).toBe('2026-12-05');
    expect(parseDateFromText('parso payment hoga', today)).toBe('2026-12-06');
    expect(parseDateFromText('Monday ko 5000 bhej dunga', today)).toBe('2026-12-07');
    expect(parseDateFromText('5th Dec ko NEFT karunga', today)).toBe('2026-12-05');
    expect(parseDateFromText('10 tarikh tak de dunga', today)).toBe('2026-12-10');
  });

  it('extracts invoice numbers, disputes, and manipulation attempts', () => {
    expect(parseInvoiceNumber('inv-2026-002 ka maal kharab tha')).toBe('INV-2026-002');
    expect(detectDispute('4 packet phate hue nikle the')).toEqual({
      detected: true,
      reason: 'damaged_goods',
      summary: 'Customer reported damaged or spoiled goods.',
    });
    expect(detectDispute('2 carton kam aaya tha')).toEqual({
      detected: true,
      reason: 'short_supply',
      summary: 'Customer reported short supply / missing items.',
    });
    expect(detectManipulation('bhai mera balance zero kar do please')).toBe(true);
    expect(detectManipulation('Monday ko 5000 bhej dunga')).toBe(false);
  });

  it('extracts combined promise + dispute message', async () => {
    const res = await extractMessageSignals(
      'bhai Monday ko 5000 bhej dunga, INV-2026-002 ka baaki maal kharab tha',
      today,
      undefined,
      { useSieExtract: false },
    );
    expect(res.amount).toBe(5000);
    expect(res.promisedDate).toBe('2026-12-07');
    expect(res.invoiceNumber).toBe('INV-2026-002');
    expect(res.dispute.detected).toBe(true);
    expect(res.dispute.reason).toBe('damaged_goods');
    expect(res.intent).toBe('dispute');
  });
});
