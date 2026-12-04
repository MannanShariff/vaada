import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import {
  SEED_DISPUTES,
  SEED_INVOICES,
  SEED_MESSAGES,
  SEED_PROMISES,
  SEED_SHOPS,
  SIMULATED_TODAY_STR,
} from '../seed/seedData.js';
import { evaluateCollectionDecision } from '../services/decisionEngine.js';
import { extractMessageSignals } from '../services/extractor.js';
import { normalizeShopInput, type InputFormat } from '../services/inputAdapter.js';
import { EnvLLMProvider } from '../services/llmProvider.js';
import { retrieveEvidence } from '../services/retriever.js';
import { VaadaSIEClient } from '../services/sieClient.js';
import { parseIsoDate } from '../utils/finance.js';

interface EvalCase {
  id: string;
  shopCode: string;
  language: string;
  format: InputFormat;
  category: string;
  text: string;
  expected: {
    intent: string;
    amount: number | null;
    promisedDate: string | null;
    disputeDetected: boolean;
    action: string;
    expectedInvoice?: string;
  };
}

interface PassMetrics {
  total: number;
  intentCorrect: number;
  amountCorrect: number;
  dateCorrect: number;
  disputeCorrect: number;
  actionCorrect: number;
  invoiceTotal: number;
  invoiceTop1Correct: number;
  failures: Array<{
    id: string;
    category: string;
    text: string;
    field: string;
    expected: unknown;
    actual: unknown;
  }>;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');

async function runPass(
  cases: EvalCase[],
  useReranking: boolean,
  sie: VaadaSIEClient,
  useSieExtract: boolean,
): Promise<PassMetrics> {
  const asOfDate = parseIsoDate(SIMULATED_TODAY_STR);
  const llm = new EnvLLMProvider({ provider: 'mock' });

  const metrics: PassMetrics = {
    total: cases.length,
    intentCorrect: 0,
    amountCorrect: 0,
    dateCorrect: 0,
    disputeCorrect: 0,
    actionCorrect: 0,
    invoiceTotal: 0,
    invoiceTop1Correct: 0,
    failures: [],
  };

  for (const c of cases) {
    const shop = SEED_SHOPS.find((s) => s.shopCode === c.shopCode);
    if (!shop) throw new Error(`Unknown shopCode in eval: ${c.shopCode}`);

    const invoices = SEED_INVOICES.filter((i) => i.shopCode === c.shopCode);
    const promises = SEED_PROMISES.filter((p) => p.shopCode === c.shopCode);
    const disputes = SEED_DISPUTES.filter((d) => d.shopCode === c.shopCode);
    const messages = SEED_MESSAGES.filter((m) => m.shopCode === c.shopCode);

    const normalized = normalizeShopInput(c.text, c.format);
    const extracted = await extractMessageSignals(normalized.normalizedText, asOfDate, sie, {
      useSieExtract,
    });

    const retrieval = await retrieveEvidence(
      normalized.normalizedText,
      { invoices, promises, disputes, messages },
      {
        mentionedInvoiceNumber: extracted.invoiceNumber,
        useReranking,
        sie,
      },
    );

    const trace = await evaluateCollectionDecision({
      shop: {
        shopCode: shop.shopCode,
        shopName: shop.name,
        ownerName: shop.ownerName,
        creditLimit: shop.creditLimit,
        creditDays: shop.creditDays,
        status: shop.status,
        preferredLanguage: shop.preferredLanguage,
        invoices,
        promises,
        disputes,
      },
      messageText: normalized.normalizedText,
      extracted,
      retrievedEvidence: retrieval.evidence,
      asOfDate,
      llm,
    });

    const check = (field: string, expected: unknown, actual: unknown): boolean => {
      if (expected === actual) return true;
      metrics.failures.push({
        id: c.id,
        category: c.category,
        text: c.text,
        field,
        expected,
        actual,
      });
      return false;
    };

    if (check('intent', c.expected.intent, extracted.intent)) metrics.intentCorrect++;
    if (check('amount', c.expected.amount, extracted.amount)) metrics.amountCorrect++;
    if (check('promisedDate', c.expected.promisedDate, extracted.promisedDate)) metrics.dateCorrect++;
    if (check('disputeDetected', c.expected.disputeDetected, extracted.dispute.detected))
      metrics.disputeCorrect++;
    if (check('action', c.expected.action, trace.action)) metrics.actionCorrect++;

    if (c.expected.expectedInvoice) {
      metrics.invoiceTotal++;
      const topInv = retrieval.evidence.find((e) => e.kind === 'invoice');
      const actualInv = topInv?.id.replace('invoice:', '') ?? null;
      if (check('topInvoice', c.expected.expectedInvoice, actualInv)) {
        metrics.invoiceTop1Correct++;
      }
    }
  }

  return metrics;
}

function pct(num: number, den: number): string {
  if (den === 0) return 'N/A';
  return `${((num / den) * 100).toFixed(1)}% (${num}/${den})`;
}

async function main() {
  const allowMockFlag = process.argv.includes('--mock') || env.SIE_MOCK;
  const sie = new VaadaSIEClient({ mockMode: allowMockFlag });

  let sieLabel = 'MOCK SIE (deterministic fallback vectors)';
  let useSieExtract = false;

  if (!allowMockFlag) {
    const health = await sie.checkHealth();
    if (!health.reachable) {
      console.error(
        `SIE unreachable at ${env.SIE_BASE_URL} (${health.error}).\n` +
          `Set SIE_API_KEY + SIE_BASE_URL in .env, start local SIE Docker, or run with --mock.`,
      );
      process.exit(1);
    }
    sieLabel = `LIVE SIE (${env.SIE_BASE_URL})`;
    useSieExtract = true;
  }

  const raw = await fs.readFile(path.join(rootDir, 'eval', 'messages.json'), 'utf8');
  const cases = JSON.parse(raw) as EvalCase[];

  console.log(`Running Vaada 50-message evaluation [${sieLabel}]...`);
  const withoutRerank = await runPass(cases, false, sie, useSieExtract);
  const withRerank = await runPass(cases, true, sie, useSieExtract);

  const report = [
    '# Vaada Evaluation Results',
    '',
    `- **Run timestamp:** ${new Date().toISOString()}`,
    `- **SIE Mode:** ${sieLabel}`,
    `- **Dataset:** \`eval/messages.json\` (${cases.length} labelled Hinglish, Hindi, English, UPI & voice-note messages)`,
    '',
    '## Accuracy Comparison (Without vs. With SIE Reranking)',
    '',
    '| Metric | Without Reranking (`BAAI/bge-m3` only) | With SIE Reranking (`Qwen/Qwen3-Reranker-0.6B`) |',
    '| --- | --- | --- |',
    `| Intent Accuracy | ${pct(withoutRerank.intentCorrect, withoutRerank.total)} | ${pct(withRerank.intentCorrect, withRerank.total)} |`,
    `| Amount Accuracy | ${pct(withoutRerank.amountCorrect, withoutRerank.total)} | ${pct(withRerank.amountCorrect, withRerank.total)} |`,
    `| Date Accuracy | ${pct(withoutRerank.dateCorrect, withoutRerank.total)} | ${pct(withRerank.dateCorrect, withRerank.total)} |`,
    `| Dispute Detection Accuracy | ${pct(withoutRerank.disputeCorrect, withoutRerank.total)} | ${pct(withRerank.disputeCorrect, withRerank.total)} |`,
    `| Action Accuracy | ${pct(withoutRerank.actionCorrect, withoutRerank.total)} | ${pct(withRerank.actionCorrect, withRerank.total)} |`,
    `| Top-1 Invoice Match | ${pct(withoutRerank.invoiceTop1Correct, withoutRerank.invoiceTotal)} | ${pct(withRerank.invoiceTop1Correct, withRerank.invoiceTotal)} |`,
    '',
    `## Failures (With Reranking: ${withRerank.failures.length} field mismatches)`,
    '',
    ...(withRerank.failures.length === 0
      ? ['No failures observed on this run.']
      : withRerank.failures.map(
          (f) =>
            `- **${f.id}** (\`${f.category}\`) — \`${f.field}\`: expected \`${JSON.stringify(
              f.expected,
            )}\`, got \`${JSON.stringify(f.actual)}\` | *"${f.text}"*`,
        )),
    '',
  ].join('\n');

  await fs.writeFile(path.join(rootDir, 'eval', 'RESULTS.md'), report, 'utf8');
  console.log('\n' + report);
}

main().catch((err) => {
  console.error('Eval failed:', err);
  process.exit(1);
});
