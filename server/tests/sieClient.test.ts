import { describe, expect, it, vi } from 'vitest';
import type { SIEClient } from '@superlinked/sie-sdk';
import { SIEUnavailableError, VaadaSIEClient } from '../src/services/sieClient.js';

describe('VaadaSIEClient', () => {
  it('calls sdk.extract, sdk.encode, and sdk.score with expected payloads', async () => {
    const mockSdk = {
      listModels: vi.fn().mockResolvedValue([{ id: 'BAAI/bge-m3' }]),
      extract: vi.fn().mockResolvedValue({
        entities: [{ label: 'amount', text: '5000', score: 0.94, start: 15, end: 19 }],
      }),
      encode: vi.fn().mockResolvedValue([
        { dense: new Float32Array([0.1, 0.2, 0.3]) },
        { dense: new Float32Array([0.4, 0.5, 0.6]) },
      ]),
      score: vi.fn().mockResolvedValue({
        scores: [
          { itemId: 'INV-2026-002', score: 0.91, rank: 0 },
          { itemId: 'INV-2026-003', score: 0.22, rank: 1 },
        ],
      }),
    } as unknown as SIEClient;

    const client = new VaadaSIEClient({ mockMode: false }, mockSdk);

    const health = await client.checkHealth();
    expect(health.reachable).toBe(true);
    expect(health.isMock).toBe(false);
    expect(health.modelsCount).toBe(1);

    const extracted = await client.extractEntities('Monday ko 5000 bhej dunga', ['amount', 'date']);
    expect(extracted.isMock).toBe(false);
    expect(extracted.entities).toHaveLength(1);
    expect(extracted.entities[0].text).toBe('5000');

    const encoded = await client.encodeTexts(['msg 1', 'msg 2']);
    expect(encoded.isMock).toBe(false);
    expect(encoded.embeddings).toHaveLength(2);
    expect(encoded.embeddings[0]).toHaveLength(3);

    const reranked = await client.rerankEvidence('5000 Monday', [
      { id: 'INV-2026-002', text: 'Invoice 2' },
      { id: 'INV-2026-003', text: 'Invoice 3' },
    ]);
    expect(reranked.isMock).toBe(false);
    expect(reranked.scores[0].id).toBe('INV-2026-002');
  });

  it('throws SIEUnavailableError instead of silently faking output when SIE fails', async () => {
    const failingSdk = {
      listModels: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      extract: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      encode: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      score: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    } as unknown as SIEClient;

    const client = new VaadaSIEClient({ mockMode: false }, failingSdk);

    await expect(client.extractEntities('hello', ['amount'])).rejects.toThrow(SIEUnavailableError);
    await expect(client.encodeTexts(['hello'])).rejects.toThrow(SIEUnavailableError);
    await expect(client.rerankEvidence('q', [{ id: '1', text: 'a' }])).rejects.toThrow(
      SIEUnavailableError,
    );
  });

  it('explicitly labels mock output when mockMode is enabled', async () => {
    const client = new VaadaSIEClient({ mockMode: true });
    const health = await client.checkHealth();
    expect(health.isMock).toBe(true);
    expect(health.reachable).toBe(false);

    const encoded = await client.encodeTexts(['test']);
    expect(encoded.isMock).toBe(true);
    expect(encoded.model).toContain('(MOCK)');
  });
});
