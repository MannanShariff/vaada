import { z } from 'zod';
import { env } from '../config/env.js';
import { EnvLLMProvider } from '../services/llmProvider.js';

if (!env.GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY is missing. Add it to the root .env, then rerun npm run smoke:gemini.');
  process.exitCode = 1;
} else {
  const provider = new EnvLLMProvider({ provider: 'gemini' });
  try {
    const result = await provider.generateJson(
      [
        { role: 'system', content: 'You are a polite credit collection assistant. Return only JSON with a short reply. Do not invent payment facts.' },
        { role: 'user', content: 'Write a concise Hinglish acknowledgement of a customer message: "Bhai kal 3000 bhej dunga". Do not claim payment was received.' },
      ],
      z.object({ reply: z.string().min(10) }),
      () => ({ reply: 'Dhanyavaad ji, aapka message note kar liya hai.' }),
    );
    console.log(`Gemini smoke OK (${result.model}): ${result.data.reply}`);
  } catch (err) {
    console.error(`Gemini smoke failed (${err instanceof Error && /abort|timeout/i.test(err.message) ? 'timeout' : 'key, quota, or network error'}). Check the root .env and connectivity.`);
    process.exitCode = 1;
  }
}
