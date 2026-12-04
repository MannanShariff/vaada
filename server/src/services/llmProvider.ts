import { z } from 'zod';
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
    this.apiKey = opts?.apiKey ?? env.LLM_API_KEY;
    this.isMock = this.providerName === 'mock';
    this.modelName =
      opts?.model ||
      env.LLM_MODEL ||
      (this.providerName === 'openai'
        ? 'gpt-4o-mini'
        : this.providerName === 'gemini'
          ? 'gemini-2.0-flash'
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
        'LLM_API_KEY is missing in environment configuration',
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

    const parsedJson = extractJsonObject(rawText);
    const validated = schema.parse(parsedJson);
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
    const systemParts = messages
      .filter((m) => m.role === 'system')
      .map((m) => ({ text: m.content }));
    const userParts = messages
      .filter((m) => m.role === 'user')
      .map((m) => ({ text: m.content }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.modelName,
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(systemParts.length > 0 ? { systemInstruction: { parts: systemParts } } : {}),
        contents: [{ role: 'user', parts: userParts }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Gemini HTTP ${res.status}: ${body.slice(0, 300)}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const content = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) {
      throw new Error('Gemini returned empty candidate text');
    }
    return content;
  }
}

export const llmProvider = new EnvLLMProvider();
