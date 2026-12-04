import { SIEClient } from '@superlinked/sie-sdk';
import { env } from '../config/env.js';

export interface ExtractedEntity {
  label: string;
  text: string;
  score: number;
  start?: number;
  end?: number;
}

export interface ExtractResponse {
  model: string;
  isMock: boolean;
  entities: ExtractedEntity[];
}

export interface EncodeResponse {
  model: string;
  isMock: boolean;
  embeddings: number[][];
}

export interface RerankItemInput {
  id: string;
  text: string;
}

export interface RerankScoreItem {
  id: string;
  score: number;
  rank: number;
}

export interface RerankResponse {
  model: string;
  isMock: boolean;
  scores: RerankScoreItem[];
}

export interface SIEHealthStatus {
  reachable: boolean;
  baseUrl: string;
  isMock: boolean;
  modelsCount?: number;
  error?: string;
}

export class SIEUnavailableError extends Error {
  constructor(
    public readonly operation: 'health' | 'extract' | 'encode' | 'score',
    public readonly model: string,
    cause: unknown,
  ) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`SIE ${operation} failed for model "${model}": ${detail}`);
    this.name = 'SIEUnavailableError';
  }
}

export interface SIEWrapperConfig {
  baseUrl: string;
  apiKey?: string;
  timeoutMs: number;
  extractModel: string;
  encodeModel: string;
  rerankModel: string;
  mockMode: boolean;
}

/**
 * Thin wrapper around @superlinked/sie-sdk with explicit error handling and
 * an opt-in mock mode (never silently faking real SIE output).
 */
export class VaadaSIEClient {
  private readonly config: SIEWrapperConfig;
  private readonly sdk: SIEClient;

  constructor(config?: Partial<SIEWrapperConfig>, sdkOverride?: SIEClient) {
    this.config = {
      baseUrl: config?.baseUrl ?? env.SIE_BASE_URL,
      apiKey: config?.apiKey ?? env.SIE_API_KEY,
      timeoutMs: config?.timeoutMs ?? env.SIE_TIMEOUT_MS,
      extractModel: config?.extractModel ?? env.SIE_EXTRACT_MODEL,
      encodeModel: config?.encodeModel ?? env.SIE_ENCODE_MODEL,
      rerankModel: config?.rerankModel ?? env.SIE_RERANK_MODEL,
      mockMode: config?.mockMode ?? env.SIE_MOCK,
    };
    this.sdk =
      sdkOverride ??
      new SIEClient(this.config.baseUrl, {
        ...(this.config.apiKey ? { apiKey: this.config.apiKey } : {}),
        timeoutMs: this.config.timeoutMs,
      });
  }

  async checkHealth(): Promise<SIEHealthStatus> {
    if (this.config.mockMode) {
      return {
        reachable: false,
        baseUrl: this.config.baseUrl,
        isMock: true,
      };
    }
    try {
      const models = await this.sdk.listModels();
      return {
        reachable: true,
        baseUrl: this.config.baseUrl,
        isMock: false,
        modelsCount: models.length,
      };
    } catch (err) {
      return {
        reachable: false,
        baseUrl: this.config.baseUrl,
        isMock: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async extractEntities(text: string, labels: string[]): Promise<ExtractResponse> {
    if (this.config.mockMode) {
      return {
        model: `${this.config.extractModel} (MOCK)`,
        isMock: true,
        entities: [],
      };
    }

    try {
      const res = await this.sdk.extract(
        this.config.extractModel,
        { text },
        { labels },
      );
      return {
        model: this.config.extractModel,
        isMock: false,
        entities: (res.entities ?? []).map((e) => ({
          label: e.label,
          text: e.text,
          score: e.score,
          start: e.start,
          end: e.end,
        })),
      };
    } catch (err) {
      throw new SIEUnavailableError('extract', this.config.extractModel, err);
    }
  }

  async encodeTexts(texts: string[]): Promise<EncodeResponse> {
    if (texts.length === 0) {
      return {
        model: this.config.encodeModel,
        isMock: this.config.mockMode,
        embeddings: [],
      };
    }

    if (this.config.mockMode) {
      return {
        model: `${this.config.encodeModel} (MOCK)`,
        isMock: true,
        embeddings: texts.map((t) => deterministicMockVector(t, 16)),
      };
    }

    try {
      const items = texts.map((text) => ({ text }));
      const results = await this.sdk.encode(this.config.encodeModel, items);
      const embeddings = results.map((r) => (r.dense ? Array.from(r.dense) : []));
      return {
        model: this.config.encodeModel,
        isMock: false,
        embeddings,
      };
    } catch (err) {
      throw new SIEUnavailableError('encode', this.config.encodeModel, err);
    }
  }

  async rerankEvidence(
    query: string,
    documents: RerankItemInput[],
  ): Promise<RerankResponse> {
    if (documents.length === 0) {
      return {
        model: this.config.rerankModel,
        isMock: this.config.mockMode,
        scores: [],
      };
    }

    if (this.config.mockMode) {
      return {
        model: `${this.config.rerankModel} (MOCK)`,
        isMock: true,
        scores: documents.map((doc, idx) => ({
          id: doc.id,
          score: Math.max(0.1, 0.9 - idx * 0.1),
          rank: idx,
        })),
      };
    }

    try {
      const result = await this.sdk.score(
        this.config.rerankModel,
        { text: query },
        documents.map((d) => ({ id: d.id, text: d.text })),
      );
      return {
        model: this.config.rerankModel,
        isMock: false,
        scores: (result.scores ?? []).map((s, idx) => ({
          id: s.itemId ?? documents[idx]?.id ?? String(idx),
          score: s.score,
          rank: s.rank ?? idx,
        })),
      };
    } catch (err) {
      throw new SIEUnavailableError('score', this.config.rerankModel, err);
    }
  }
}

function deterministicMockVector(text: string, dims: number): number[] {
  const vec = new Array<number>(dims).fill(0);
  for (let i = 0; i < text.length; i++) {
    vec[i % dims] += text.charCodeAt(i) / 255;
  }
  const norm = Math.hypot(...vec) || 1;
  return vec.map((v) => v / norm);
}

export const sieClient = new VaadaSIEClient();
