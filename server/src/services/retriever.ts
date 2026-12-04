import { calculateOutstanding } from '../utils/finance.js';
import { sieClient, type VaadaSIEClient } from './sieClient.js';

export interface CandidateInvoice {
  invoiceNumber: string;
  dueDate: Date;
  totalAmount: number;
  paidAmount: number;
  status: string;
  items?: Array<{ name: string; qty: number }>;
  notes?: string;
}

export interface CandidatePromise {
  invoiceNumber?: string;
  promisedAmount: number;
  promisedDate: Date;
  status: string;
  notes?: string;
}

export interface CandidateDispute {
  invoiceNumber?: string;
  reason: string;
  description: string;
  disputedAmount?: number;
  status: string;
}

export interface CandidateMessage {
  direction: string;
  sender: string;
  text: string;
  timestamp: Date;
}

export interface RetrievalContext {
  invoices: CandidateInvoice[];
  promises: CandidatePromise[];
  disputes: CandidateDispute[];
  messages: CandidateMessage[];
}

export interface EvidenceItem {
  id: string;
  kind: 'invoice' | 'promise' | 'dispute' | 'message';
  text: string;
  vectorScore: number;
  rerankScore: number | null;
  finalScore: number;
  exactMatchBoost: boolean;
}

export interface RetrievalResult {
  evidence: EvidenceItem[];
  usedReranking: boolean;
  isMockSie: boolean;
  encodeModel: string;
  rerankModel: string | null;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function buildEvidenceCandidates(
  ctx: RetrievalContext,
): Array<{ id: string; kind: EvidenceItem['kind']; text: string; invoiceNumber?: string }> {
  const candidates: Array<{
    id: string;
    kind: EvidenceItem['kind'];
    text: string;
    invoiceNumber?: string;
  }> = [];

  for (const inv of ctx.invoices) {
    const outstanding = calculateOutstanding(inv);
    const itemsSummary = (inv.items ?? []).map((i) => `${i.name} x${i.qty}`).join(', ');
    candidates.push({
      id: `invoice:${inv.invoiceNumber}`,
      kind: 'invoice',
      invoiceNumber: inv.invoiceNumber,
      text: `Invoice ${inv.invoiceNumber} | status=${inv.status} | total=₹${inv.totalAmount} | paid=₹${inv.paidAmount} | outstanding=₹${outstanding} | due=${inv.dueDate.toISOString().slice(0, 10)} | items=${itemsSummary}${inv.notes ? ` | notes=${inv.notes}` : ''}`,
    });
  }

  ctx.promises.forEach((p, idx) => {
    candidates.push({
      id: `promise:${idx + 1}`,
      kind: 'promise',
      invoiceNumber: p.invoiceNumber,
      text: `Promise (${p.status}) | amount=₹${p.promisedAmount} | date=${p.promisedDate.toISOString().slice(0, 10)}${p.invoiceNumber ? ` | invoice=${p.invoiceNumber}` : ''}${p.notes ? ` | ${p.notes}` : ''}`,
    });
  });

  ctx.disputes.forEach((d, idx) => {
    candidates.push({
      id: `dispute:${idx + 1}`,
      kind: 'dispute',
      invoiceNumber: d.invoiceNumber,
      text: `Dispute (${d.status}, ${d.reason}) | ${d.description}${d.invoiceNumber ? ` | invoice=${d.invoiceNumber}` : ''}${d.disputedAmount ? ` | disputedAmount=₹${d.disputedAmount}` : ''}`,
    });
  });

  const recentMessages = ctx.messages.slice(-8);
  recentMessages.forEach((m, idx) => {
    candidates.push({
      id: `message:${idx + 1}`,
      kind: 'message',
      text: `Past ${m.direction} (${m.sender}) on ${m.timestamp.toISOString().slice(0, 10)}: ${m.text}`,
    });
  });

  return candidates;
}

/**
 * Retrieve and optionally rerank shop evidence using Superlinked SIE encode + score.
 */
export async function retrieveEvidence(
  query: string,
  ctx: RetrievalContext,
  options: {
    mentionedInvoiceNumber?: string | null;
    useReranking?: boolean;
    topK?: number;
    sie?: VaadaSIEClient;
  } = {},
): Promise<RetrievalResult> {
  const sie = options.sie ?? sieClient;
  const useReranking = options.useReranking ?? true;
  const topK = options.topK ?? 5;

  const candidates = buildEvidenceCandidates(ctx);
  if (candidates.length === 0) {
    return {
      evidence: [],
      usedReranking: useReranking,
      isMockSie: false,
      encodeModel: 'none',
      rerankModel: null,
    };
  }

  // 1. Encode query + all candidates with SIE (BAAI/bge-m3)
  const encoded = await sie.encodeTexts([query, ...candidates.map((c) => c.text)]);
  const queryVec = encoded.embeddings[0] ?? [];

  const withVectorScores: EvidenceItem[] = candidates.map((cand, idx) => {
    const docVec = encoded.embeddings[idx + 1] ?? [];
    const vecScore = cosineSimilarity(queryVec, docVec);
    const exactMatchBoost =
      Boolean(options.mentionedInvoiceNumber) &&
      cand.invoiceNumber === options.mentionedInvoiceNumber;

    return {
      id: cand.id,
      kind: cand.kind,
      text: cand.text,
      vectorScore: Math.round(vecScore * 10000) / 10000,
      rerankScore: null,
      finalScore: exactMatchBoost ? vecScore + 0.5 : vecScore,
      exactMatchBoost,
    };
  });

  withVectorScores.sort((a, b) => b.finalScore - a.finalScore);

  if (!useReranking) {
    return {
      evidence: withVectorScores.slice(0, topK),
      usedReranking: false,
      isMockSie: encoded.isMock,
      encodeModel: encoded.model,
      rerankModel: null,
    };
  }

  // 2. Rerank top candidates with SIE score (BAAI/bge-reranker-v2-m3)
  const rerankPool = withVectorScores.slice(0, Math.min(10, withVectorScores.length));
  const reranked = await sie.rerankEvidence(
    query,
    rerankPool.map((item) => ({ id: item.id, text: item.text })),
  );

  const scoreById = new Map(reranked.scores.map((s) => [s.id, s.score]));
  const rerankedItems = rerankPool.map((item) => {
    const rScore = scoreById.get(item.id) ?? 0;
    const boosted = item.exactMatchBoost ? rScore + 0.5 : rScore;
    return {
      ...item,
      rerankScore: Math.round(rScore * 10000) / 10000,
      finalScore: Math.round(boosted * 10000) / 10000,
    };
  });

  rerankedItems.sort((a, b) => b.finalScore - a.finalScore);

  return {
    evidence: rerankedItems.slice(0, topK),
    usedReranking: true,
    isMockSie: encoded.isMock || reranked.isMock,
    encodeModel: encoded.model,
    rerankModel: reranked.model,
  };
}
