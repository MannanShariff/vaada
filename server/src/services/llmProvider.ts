import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

export interface LLMMessage {
  role: 'system' | 'user';
  content: string;
}

export interface LLMResult<T> {
  data: T;
  provider: 'openai' | 'gemini' | 'mock';
  model: string;
  isMock: boolean;
}

export class LLMUnavailableError extends Error {
  constructor(
    public readonly provider: string,
    cause: unknown,
  ) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`LLM provider "${provider}" failed: ${detail}`);
    this.name = 'LLMUnavailableError';
  }
}

export interface LLMProvider {
  readonly providerName: 'openai' | 'gemini' | 'mock';
  readonly modelName: string;
  readonly isMock: boolean;
  generateJson<T>(
    messages: LLMMessage[],
    schema: z.ZodType<T>,
    mockFallback: () => T,
  ): Promise<LLMResult<T>>;
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenceMatch ? fenceMatch[1] : trimmed;
  return JSON.parse(candidate);
}

export class EnvLLMProvider implements LLMProvider {
  readonly providerName: 'openai' | 'gemini' | 'mock';
  readonly modelName: string;
  readonly isMock: boolean;
  private readonly apiKey: string;

  constructor(opts?: {
    provider?: 'openai' | 'gemini' | 'mock';
    apiKey?: string;
    model?: string;
  }) {
    this.providerName = opts?.provider ?? env.LLM_PROVIDER;
    this.apiKey = opts?.apiKey ?? (this.providerName === 'gemini' ? env.GEMINI_API_KEY : env.LLM_API_KEY);
    this.isMock = this.providerName === 'mock';
    this.modelName =
      opts?.model ||
      (this.providerName === 'gemini' ? env.GEMINI_MODEL : env.LLM_MODEL) ||
      (this.providerName === 'openai'
        ? 'gpt-4o-mini'
        : this.providerName === 'gemini'
          ? 'gemini-3.5-flash-lite'
          : 'vaada-mock-planner-v1');
  }

  async generateJson<T>(
    messages: LLMMessage[],
    schema: z.ZodType<T>,
    mockFallback: () => T,
  ): Promise<LLMResult<T>> {
    if (this.providerName === 'mock') {
      const data = schema.parse(mockFallback());
      return {
        data,
        provider: 'mock',
        model: `${this.modelName} (MOCK)`,
        isMock: true,
      };
    }

    if (!this.apiKey) {
      throw new LLMUnavailableError(
        this.providerName,
        `${this.providerName === 'gemini' ? 'GEMINI_API_KEY' : 'LLM_API_KEY'} is missing in environment configuration`,
      );
    }

    let rawText: string;
    try {
      if (this.providerName === 'openai') {
        rawText = await this.callOpenAI(messages);
      } else {
        rawText = await this.callGemini(messages);
      }
    } catch (err) {
      throw new LLMUnavailableError(this.providerName, err);
    }

    let validated: T;
    try {
      validated = schema.parse(extractJsonObject(rawText));
    } catch (err) {
      throw new LLMUnavailableError(this.providerName, err);
    }
    return {
      data: validated,
      provider: this.providerName,
      model: this.modelName,
      isMock: false,
    };
  }

  private async callOpenAI(messages: LLMMessage[]): Promise<string> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`OpenAI HTTP ${res.status}: ${body.slice(0, 300)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('OpenAI returned empty message content');
    }
    return content;
  }

  private async callGemini(messages: LLMMessage[]): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: this.apiKey });
    const res = await ai.models.generateContent({
      model: this.modelName,
      contents: messages.filter((m) => m.role === 'user').map((m) => m.content).join('\n'),
      config: {
        systemInstruction: messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n'),
        temperature: 0.2,
        responseMimeType: 'application/json',
        httpOptions: { timeout: env.GEMINI_TIMEOUT_MS, retryOptions: { attempts: 1 } },
      },
    });
    const content = res.text;
    if (!content) {
      throw new Error('Gemini returned empty candidate text');
    }
    return content;
  }
}

export const llmProvider = new EnvLLMProvider();
