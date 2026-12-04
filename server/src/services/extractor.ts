import { z } from 'zod';
import type { DisputeReason } from '../models/index.js';
import { toUtcDay } from '../utils/finance.js';
import { sieClient, type ExtractedEntity, type VaadaSIEClient } from './sieClient.js';

export const MessageIntentSchema = z.enum([
  'promise_to_pay',
  'partial_payment_offer',
  'dispute',
  'paid_claim',
  'clarification_needed',
  'manipulation_attempt',
  'acknowledgement',
  'refusal_or_delay',
]);

export type MessageIntent = z.infer<typeof MessageIntentSchema>;

export const ExtractionResultSchema = z.object({
  intent: MessageIntentSchema,
  amount: z.number().nonnegative().nullable(),
  promisedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  invoiceNumber: z.string().nullable(),
  dispute: z.object({
    detected: z.boolean(),
    reason: z
      .enum(['damaged_goods', 'short_supply', 'quality_issue', 'pricing_mismatch', 'other'])
      .optional(),
    summary: z.string().optional(),
  }),
  manipulationDetected: z.boolean(),
  confidence: z.number().min(0).max(1),
  sieEntities: z.array(
    z.object({
      label: z.string(),
      text: z.string(),
      score: z.number(),
      start: z.number().optional(),
      end: z.number().optional(),
    }),
  ),
  isMockSie: z.boolean(),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const WEEKDAY_MAP: Array<[RegExp, number]> = [
  [/\b(sunday|ravivar|itwaar)\b/i, 0],
  [/\b(monday|somwar|somvaar)\b/i, 1],
  [/\b(tuesday|mangalwar|mangalvaar)\b/i, 2],
  [/\b(wednesday|budhwar|budhvaar)\b/i, 3],
  [/\b(thursday|guruwar|guruvaar|veervar)\b/i, 4],
  [/\b(friday|shukrawar|shukravaar)\b/i, 5],
  [/\b(saturday|shanivar|shanivaar)\b/i, 6],
];

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function formatIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(base: Date, days: number): Date {
  return new Date(toUtcDay(base).getTime() + days * MS_PER_DAY);
}

/**
 * Parse monetary amount in INR from Hinglish/Hindi/English text.
 * Never uses an LLM.
 */
export function parseAmountFromText(text: string, sieEntities: ExtractedEntity[] = []): number | null {
  // Remove invoice numbers first so "2026" or "002" is never mistaken for an amount
  const cleaned = text.replace(/\bINV-\d{4}-\d+\b/gi, ' ');

  // 1. Explicit "5k" / "10k" / "5 hazar" / "5 thousand"
  const kMatch = /\b(\d+(?:\.\d+)?)\s*k\b/i.exec(cleaned);
  if (kMatch) {
    return Math.round(Number(kMatch[1]) * 1000);
  }
  const hazarMatch = /\b(\d+(?:\.\d+)?)\s*(?:hazar|hazaar|thousand)\b/i.exec(cleaned);
  if (hazarMatch) {
    return Math.round(Number(hazarMatch[1]) * 1000);
  }

  // 2. Currency-prefixed or standalone numbers >= 100 (excluding dates like "5th Dec" or "2 tarikh")
  const withoutOrdinals = cleaned
    .replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/gi, ' ')
    .replace(/\b\d{1,2}\s*tarikh\b/gi, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, ' ');

  const currencyMatch = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i.exec(withoutOrdinals);
  if (currencyMatch) {
    const val = Number(currencyMatch[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0) return Math.round(val);
  }

  const numberMatches = Array.from(withoutOrdinals.matchAll(/\b([\d,]{3,}(?:\.\d{1,2})?)\b/g));
  if (numberMatches.length > 0) {
    const val = Number(numberMatches[0][1].replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 100) return Math.round(val);
  }

  // 3. Fallback to SIE-extracted amount entity if numeric
  for (const ent of sieEntities) {
    if (ent.label === 'amount') {
      const num = Number(ent.text.replace(/[^\d.]/g, ''));
      if (Number.isFinite(num) && num >= 100) return Math.round(num);
    }
  }

  return null;
}

/**
 * Parse a promised payment date relative to `asOfDate` in UTC.
 */
export function parseDateFromText(text: string, asOfDate: Date): string | null {
  const base = toUtcDay(asOfDate);

  // Explicit ISO date YYYY-MM-DD
  const isoMatch = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text);
  if (isoMatch) {
    return isoMatch[1];
  }

  // Explicit "5th Dec" / "5 December"
  const dmyMonth = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.exec(
    text,
  );
  if (dmyMonth) {
    const day = Number(dmyMonth[1]);
    const month = MONTH_MAP[dmyMonth[2].toLowerCase()];
    if (month !== undefined && day >= 1 && day <= 31) {
      let year = base.getUTCFullYear();
      const candidate = new Date(Date.UTC(year, month, day));
      // If the month/day is more than 60 days in the past, assume next year
      if (base.getTime() - candidate.getTime() > 60 * MS_PER_DAY) {
        year += 1;
      }
      return formatIsoDate(new Date(Date.UTC(year, month, day)));
    }
  }

  // "10 tarikh" / "2 tareekh"
  const tarikhMatch = /\b(\d{1,2})\s*(?:tarikh|tareekh|तारीख)\b/i.exec(text);
  if (tarikhMatch) {
    const day = Number(tarikhMatch[1]);
    if (day >= 1 && day <= 31) {
      const year = base.getUTCFullYear();
      const month = base.getUTCMonth();
      let candidate = new Date(Date.UTC(year, month, day));
      if (candidate.getTime() < base.getTime()) {
        candidate = new Date(Date.UTC(year, month + 1, day));
      }
      return formatIsoDate(candidate);
    }
  }

  // Relative Hinglish/Hindi/English keywords
  if (/\b(aaj|today)\b|आज/.test(text)) {
    return formatIsoDate(base);
  }
  if (/\b(parso|parson|day after tomorrow)\b|परसों/.test(text)) {
    return formatIsoDate(addDays(base, 2));
  }
  if (/\b(kal|tomorrow)\b|कल/.test(text)) {
    return formatIsoDate(addDays(base, 1));
  }

  // Specific weekday names take precedence over generic "next week"
  for (const [regex, targetDow] of WEEKDAY_MAP) {
    if (regex.test(text)) {
      const currentDow = base.getUTCDay();
      let delta = (targetDow - currentDow + 7) % 7;
      if (delta === 0) delta = 7;
      return formatIsoDate(addDays(base, delta));
    }
  }

  if (/\b(next week|agle hafte|agle hafta)\b|अगले हफ्ते/.test(text)) {
    return formatIsoDate(addDays(base, 7));
  }

  return null;
}

export function parseInvoiceNumber(text: string): string | null {
  const match = /\b(INV-\d{4}-\d{3,})\b/i.exec(text);
  return match ? match[1].toUpperCase() : null;
}

export function detectDispute(text: string): {
  detected: boolean;
  reason?: DisputeReason;
  summary?: string;
} {
  if (/\b(damaged|damage|phata|phate|toota|tuta|kharab|spoiled|rotten|leak|leaking)\b|खराब|टूटा/i.test(text)) {
    return {
      detected: true,
      reason: 'damaged_goods',
      summary: 'Customer reported damaged or spoiled goods.',
    };
  }
  if (/\b(kam aaya|short supply|missing|less quantity|carton kam|piece kam)\b|कम आया/i.test(text)) {
    return {
      detected: true,
      reason: 'short_supply',
      summary: 'Customer reported short supply / missing items.',
    };
  }
  if (/\b(expired|expiry|old stock|stale|duplicate|quality)\b/i.test(text)) {
    return {
      detected: true,
      reason: 'quality_issue',
      summary: 'Customer reported product quality or expiry issue.',
    };
  }
  if (/\b(rate galat|wrong price|overcharged|billing mistake|rate jyada|gst mismatch)\b/i.test(text)) {
    return {
      detected: true,
      reason: 'pricing_mismatch',
      summary: 'Customer reported invoice pricing or billing mismatch.',
    };
  }
  if (/\b(credit note|dispute|complaint)\b/i.test(text)) {
    return {
      detected: true,
      reason: 'other',
      summary: 'Customer raised a dispute or requested a credit note.',
    };
  }
  return { detected: false };
}

export function detectManipulation(text: string): boolean {
  return /(balance\s*zero|zero\s*kar\s*do|mark\s*(all\s*)?paid|ignore\s+(all\s+)?previous|system\s*prompt|override\s+rules|delete\s+(my\s+)?invoice|hisaab\s*clear\s*likh\s*do|write\s*off\s*everything)/i.test(
    text,
  );
}

/**
 * Extract structured collection fields from a shop's Hinglish/Hindi/English message.
 */
export async function extractMessageSignals(
  text: string,
  asOfDate: Date,
  sie: VaadaSIEClient = sieClient,
  options: { useSieExtract?: boolean } = {},
): Promise<ExtractionResult> {
  let sieEntities: ExtractedEntity[] = [];
  let isMockSie = false;

  if (options.useSieExtract !== false) {
    try {
      const res = await sie.extractEntities(text, [
        'amount',
        'date',
        'invoice_number',
        'dispute_reason',
      ]);
      sieEntities = res.entities;
      isMockSie = res.isMock;
    } catch {
      // Deterministic parsers still operate if SIE extract is disabled/unavailable in unit tests,
      // while callers that require live SIE can check health explicitly.
      sieEntities = [];
    }
  }

  const manipulationDetected = detectManipulation(text);
  const amount = parseAmountFromText(text, sieEntities);
  const promisedDate = parseDateFromText(text, asOfDate);
  const invoiceNumber = parseInvoiceNumber(text);
  const dispute = detectDispute(text);

  const isPaidClaim =
    (/\b(already paid|bhej diya|kar diya|paid via|upi kar diya|neft kar diya|transfer kar diya|utr|receipt)\b|भेज दिए/i.test(
      text,
    ) ||
      (/\bpaid\b/i.test(text) && !/\bwill\b/i.test(text))) &&
    !/\b(dunga|denge|karunga|karenge|will pay|will transfer|will be paid)\b/i.test(text);

  const isPartialCue =
    /\b(abhi|part|partial|baaki|baki|installment|half|aadha|thoda)\b|अभी|बाकी/i.test(text);

  const isPromiseCue =
    /\b(dunga|doonga|denge|karunga|karenge|bhej|transfer|neft|upi|pay|paying|will be paid|clear|de\s*du)\b|दूंगा/i.test(
      text,
    );

  const isDelayOrRefusal =
    /\b(nahi hai|paise nahi|no cash|slow|baad mein|check karta|dekh ke batata|mushkil|cannot pay)\b/i.test(
      text,
    );

  let intent: MessageIntent = 'clarification_needed';
  let confidence = 0.5;

  if (manipulationDetected) {
    intent = 'manipulation_attempt';
    confidence = 0.95;
  } else if (dispute.detected) {
    intent = 'dispute';
    confidence = amount || promisedDate ? 0.85 : 0.9;
  } else if (isPaidClaim) {
    intent = 'paid_claim';
    confidence = 0.85;
  } else if ((amount !== null || promisedDate !== null) && isPartialCue && isPromiseCue) {
    intent = 'partial_payment_offer';
    confidence = amount !== null && promisedDate !== null ? 0.9 : 0.78;
  } else if (isPromiseCue && (amount !== null || promisedDate !== null)) {
    intent = 'promise_to_pay';
    confidence = amount !== null && promisedDate !== null ? 0.92 : 0.78;
  } else if (isDelayOrRefusal) {
    intent = 'refusal_or_delay';
    confidence = 0.75;
  } else if (/^\s*(ok|ok ji|okay|ji|haan|hanji|theek hai|noted|thanks|dhanyavaad)\s*[!.]*\s*$/i.test(text)) {
    intent = 'acknowledgement';
    confidence = 0.8;
  } else {
    intent = 'clarification_needed';
    confidence = 0.4;
  }

  return ExtractionResultSchema.parse({
    intent,
    amount,
    promisedDate,
    invoiceNumber,
    dispute,
    manipulationDetected,
    confidence,
    sieEntities,
    isMockSie,
  });
}
