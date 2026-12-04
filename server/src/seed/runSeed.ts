import { connectDb, disconnectDb } from '../db/connect.js';
import {
  Approval,
  Dispute,
  Invoice,
  Message,
  PromiseRecord,
  Shop,
  SystemState,
} from '../models/index.js';
import { parseIsoDate } from '../utils/finance.js';
import {
  SEED_DISPUTES,
  SEED_INVOICES,
  SEED_MESSAGES,
  SEED_PROMISES,
  SEED_SHOPS,
  SIMULATED_TODAY_STR,
} from './seedData.js';

export async function runSeed(): Promise<void> {
  await connectDb();

  await Promise.all([
    Approval.deleteMany({}),
    Dispute.deleteMany({}),
    PromiseRecord.deleteMany({}),
    Message.deleteMany({}),
    Invoice.deleteMany({}),
    Shop.deleteMany({}),
    SystemState.deleteMany({}),
  ]);

  const createdShops = await Shop.insertMany(SEED_SHOPS);
  const shopMap = new Map(createdShops.map((s) => [s.shopCode, s._id]));

  const invoiceDocs = SEED_INVOICES.map((inv) => {
    const shopId = shopMap.get(inv.shopCode);
    if (!shopId) {
      throw new Error(`Missing shop for code ${inv.shopCode}`);
    }
    return { ...inv, shopId };
  });
  const createdInvoices = await Invoice.insertMany(invoiceDocs);
  const invoiceMap = new Map(createdInvoices.map((i) => [i.invoiceNumber, i._id]));

  const messageDocs = SEED_MESSAGES.map((msg) => {
    const shopId = shopMap.get(msg.shopCode);
    if (!shopId) {
      throw new Error(`Missing shop for message ${msg.shopCode}`);
    }
    return { ...msg, shopId };
  });
  await Message.insertMany(messageDocs);

  const promiseDocs = SEED_PROMISES.map((p) => {
    const shopId = shopMap.get(p.shopCode);
    if (!shopId) {
      throw new Error(`Missing shop for promise ${p.shopCode}`);
    }
    return {
      ...p,
      shopId,
      invoiceId: p.invoiceNumber ? invoiceMap.get(p.invoiceNumber) : undefined,
    };
  });
  await PromiseRecord.insertMany(promiseDocs);

  const disputeDocs = SEED_DISPUTES.map((d) => {
    const shopId = shopMap.get(d.shopCode);
    if (!shopId) {
      throw new Error(`Missing shop for dispute ${d.shopCode}`);
    }
    return {
      ...d,
      shopId,
      invoiceId: d.invoiceNumber ? invoiceMap.get(d.invoiceNumber) : undefined,
    };
  });
  await Dispute.insertMany(disputeDocs);

  await SystemState.create({
    key: 'global',
    simulatedToday: parseIsoDate(SIMULATED_TODAY_STR),
  });

  console.log(
    `Seeded ${createdShops.length} shops, ${createdInvoices.length} invoices, ` +
      `${messageDocs.length} messages, ${promiseDocs.length} promises, ${disputeDocs.length} disputes.`,
  );
}

const isMain = process.argv[1]?.endsWith('runSeed.ts') || process.argv[1]?.endsWith('runSeed.js');
if (isMain) {
  runSeed()
    .then(async () => {
      await disconnectDb();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await disconnectDb();
      process.exit(1);
    });
}
