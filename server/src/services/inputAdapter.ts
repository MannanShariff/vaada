export type InputFormat = 'text' | 'upi_export' | 'receipt_photo' | 'voice_note';

export interface NormalizedInput {
  format: InputFormat;
  normalizedText: string;
  metadata: {
    utr?: string;
    parsedAmount?: number;
    parsedDate?: string;
    sourceNote?: string;
  };
}

/**
 * Normalize incoming shop messages across 3+ formats (WhatsApp text, UPI/bank export,
 * and receipt photo / voice note transcripts) into a unified text + metadata payload.
 */
export function normalizeShopInput(
  rawText: string,
  format: InputFormat = 'text',
): NormalizedInput {
  const trimmed = rawText.trim();

  if (format === 'upi_export') {
    // Parse CSV/line-based UPI export e.g. "UTR41928374,5000,2026-12-04,INV-2026-002"
    const utrMatch = /\b(UTR[A-Z0-9]{4,}|UPI[A-Z0-9]{4,})\b/i.exec(trimmed);
    const cleanedForAmount = trimmed
      .replace(/\b(UTR[A-Z0-9]{4,}|UPI[A-Z0-9]{4,})\b/gi, ' ')
      .replace(/\bINV-\d{4}-\d+\b/gi, ' ')
      .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ');
    const amountMatch = /(?:₹|INR|Rs\.?)?\s*\b(\d{3,7}(?:\.\d{1,2})?)\b/i.exec(cleanedForAmount);
    const dateMatch = /\b(\d{4}-\d{2}-\d{2})\b/.exec(trimmed);
    const invMatch = /\b(INV-\d{4}-\d{3,})\b/i.exec(trimmed);

    const parts: string[] = ['UPI export received:'];
    if (amountMatch) parts.push(`₹${amountMatch[1]} paid via UPI`);
    if (utrMatch) parts.push(`ref ${utrMatch[1].toUpperCase()}`);
    if (invMatch) parts.push(`for ${invMatch[1].toUpperCase()}`);
    if (dateMatch) parts.push(`on ${dateMatch[1]}`);

    return {
      format,
      normalizedText: parts.length > 1 ? parts.join(' ') : trimmed,
      metadata: {
        utr: utrMatch?.[1]?.toUpperCase(),
        parsedAmount: amountMatch ? Number(amountMatch[1]) : undefined,
        parsedDate: dateMatch?.[1],
        sourceNote: 'Parsed from UPI/Bank export',
      },
    };
  }

  if (format === 'receipt_photo') {
    return {
      format,
      normalizedText: `[Receipt Photo] ${trimmed}`,
      metadata: {
        sourceNote: 'Extracted from uploaded receipt image/text',
      },
    };
  }

  if (format === 'voice_note') {
    return {
      format,
      normalizedText: `[Voice Note Transcript] ${trimmed}`,
      metadata: {
        sourceNote: 'Transcribed from WhatsApp voice note',
      },
    };
  }

  return {
    format: 'text',
    normalizedText: trimmed,
    metadata: {},
  };
}
