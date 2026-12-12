import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load .env from monorepo root if present
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const EnvSchema = z.object({
  MONGODB_URI: z.string().default('mongodb://localhost:27017/vaada'),
  PORT: z.coerce.number().int().positive().default(4000),
  SIMULATED_TODAY: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'SIMULATED_TODAY must be YYYY-MM-DD')
    .default('2026-12-04'),
  SIE_BASE_URL: z.string().url().default('http://localhost:8080'),
  SIE_API_KEY: z.string().optional().default(''),
  SIE_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  SIE_EXTRACT_MODEL: z.string().default('urchade/gliner_multi-v2.1'),
  SIE_ENCODE_MODEL: z.string().default('BAAI/bge-m3'),
  SIE_RERANK_MODEL: z.string().default('Qwen/Qwen3-Reranker-0.6B'),
  SIE_MOCK: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  LLM_PROVIDER: z.enum(['openai', 'gemini', 'mock']).default('mock'),
  LLM_API_KEY: z.string().optional().default(''),
  LLM_MODEL: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().default(7000),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export const env: AppEnv = EnvSchema.parse(process.env);
