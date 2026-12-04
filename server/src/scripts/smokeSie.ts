import { env } from '../config/env.js';
import { VaadaSIEClient } from '../services/sieClient.js';

async function main() {
  const client = new VaadaSIEClient({ mockMode: false });

  console.log(`Checking SIE server at ${env.SIE_BASE_URL} (timeout=${env.SIE_TIMEOUT_MS}ms)...`);
  const health = await client.checkHealth();
  if (!health.reachable) {
    console.error(`SIE server unreachable: ${health.error}`);
    console.error(
      'Start it locally with:\n  docker run -p 8080:8080 ghcr.io/superlinked/sie-server:latest-cpu-default',
    );
    process.exit(1);
  }
  console.log(`SIE server reachable. Available models reported: ${health.modelsCount ?? 'unknown'}`);

  const sampleMessage = 'bhai Monday ko 5000 bhej dunga, INV-2026-002 ka baaki maal kharab tha';

  // 1. extract
  console.log(`\n[1/3] Testing extract (${env.SIE_EXTRACT_MODEL})...`);
  const extracted = await client.extractEntities(sampleMessage, [
    'amount',
    'date',
    'invoice_number',
    'dispute_reason',
  ]);
  console.log('Extracted entities:', JSON.stringify(extracted.entities, null, 2));

  // 2. encode
  console.log(`\n[2/3] Testing encode (${env.SIE_ENCODE_MODEL})...`);
  const encoded = await client.encodeTexts([
    sampleMessage,
    'INV-2026-002: India Gate Basmati 25kg, balance ₹9,500 due 20 Nov',
  ]);
  console.log(
    `Encoded ${encoded.embeddings.length} texts; dims=${encoded.embeddings[0]?.length ?? 0}`,
  );

  // 3. score (rerank)
  console.log(`\n[3/3] Testing score (${env.SIE_RERANK_MODEL})...`);
  const reranked = await client.rerankEvidence(sampleMessage, [
    {
      id: 'INV-2026-002',
      text: 'Invoice INV-2026-002: Balance 9500, India Gate Basmati 25kg, 5000 UPI received Nov 25',
    },
    {
      id: 'INV-2026-003',
      text: 'Invoice INV-2026-003: Tata Tea Gold 500g, 8200 due Dec 10',
    },
    {
      id: 'MSG-PAST-1',
      text: 'Past message: Bhai abhi 5000 UPI kar raha hu, baaki 4500 Monday tak bhej dunga',
    },
  ]);
  console.log('Reranked scores:', JSON.stringify(reranked.scores, null, 2));

  console.log('\nSIE smoke test PASSED (extract, encode, score).');
}

main().catch((err) => {
  console.error('\nSIE smoke test FAILED:', err instanceof Error ? err.message : err);
  process.exit(1);
});
