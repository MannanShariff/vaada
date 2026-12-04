import { describe, expect, it, vi } from 'vitest';
import { retrieveEvidence, type RetrievalContext } from '../src/services/retriever.js';
import type { VaadaSIEClient } from '../src/services/sieClient.js';
import { parseIsoDate } from '../src/utils/finance.js';

describe('retriever', () => {
  const ctx: RetrievalContext = {
    invoices: [
      {
        invoiceNumber: 'INV-2026-002',
        dueDate: parseIsoDate('2026-11-20'),
        totalAmount: 14500,
        paidAmount: 5000,
        status: 'partial',
        items: [{ name: 'India Gate Basmati 25kg', qty: 5 }],
      },
      {
        invoiceNumber: 'INV-2026-003',
        dueDate: parseIsoDate('2026-12-10'),
        totalAmount: 8200,
        paidAmount: 0,
        status: 'open',
        items: [{ name: 'Tata Tea Gold 500g', qty: 20 }],
      },
    ],
    promises: [],
    disputes: [],
    messages: [],
  };

  it('supports retrieval without reranking and with SIE reranking', async () => {
    const mockSie = {
      encodeTexts: vi.fn().mockResolvedValue({
        model: 'BAAI/bge-m3',
        isMock: false,
        embeddings: [
          [1, 0], // query
          [0.6, 0.8], // INV-2026-002
          [0.9, 0.1], // INV-2026-003 (higher raw vector score)
        ],
      }),
      rerankEvidence: vi.fn().mockResolvedValue({
        model: 'BAAI/bge-reranker-v2-m3',
        isMock: false,
        scores: [
          { id: 'invoice:INV-2026-002', score: 0.95, rank: 0 },
          { id: 'invoice:INV-2026-003', score: 0.25, rank: 1 },
        ],
      }),
    } as unknown as VaadaSIEClient;

    const withoutRerank = await retrieveEvidence('Basmati rice balance', ctx, {
      useReranking: false,
      sie: mockSie,
    });
    expect(withoutRerank.usedReranking).toBe(false);
    expect(withoutRerank.evidence[0].id).toBe('invoice:INV-2026-003');
    expect(withoutRerank.evidence[0].rerankScore).toBeNull();

    const withRerank = await retrieveEvidence('Basmati rice balance', ctx, {
      useReranking: true,
      sie: mockSie,
    });
    expect(withRerank.usedReranking).toBe(true);
    expect(withRerank.evidence[0].id).toBe('invoice:INV-2026-002');
    expect(withRerank.evidence[0].rerankScore).toBe(0.95);
  });
});
