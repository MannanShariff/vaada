import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  Approval,
  Dispute,
  Invoice,
  Message,
  PromiseRecord,
  Shop,
  SystemState,
} from '../models/index.js';
import { evaluateCollectionDecision } from '../services/decisionEngine.js';
import { extractMessageSignals } from '../services/extractor.js';
import { processBrokenPromisesAsOf } from '../services/followUpService.js';
import { normalizeShopInput } from '../services/inputAdapter.js';
import { LLMUnavailableError, llmProvider } from '../services/llmProvider.js';
import { retrieveEvidence } from '../services/retriever.js';
import { sieClient, SIEUnavailableError } from '../services/sieClient.js';
import { runSeed } from '../seed/runSeed.js';
import {
  calculateOutstanding,
  calculateOverdueDays,
  calculateShopBalance,
  isPromiseBroken,
  parseIsoDate,
} from '../utils/finance.js';

export const apiRouter = Router();

async function getSimulatedToday(): Promise<Date> {
  const state = await SystemState.findOne({ key: 'global' });
  if (state) return state.simulatedToday;
  return parseIsoDate(env.SIMULATED_TODAY);
}

apiRouter.get('/state', async (_req, res) => {
  const [simulatedToday, sie] = await Promise.all([
    getSimulatedToday(),
    sieClient.checkHealth(),
  ]);
  res.json({
    simulatedToday: simulatedToday.toISOString().slice(0, 10),
    sie,
    llm: {
      provider: llmProvider.providerName,
      model: llmProvider.modelName,
      isMock: llmProvider.isMock,
    },
  });
});

const AdvanceDateSchema = z.object({
  days: z.number().int().min(-30).max(90).optional(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

apiRouter.post('/state/advance-date', async (req, res) => {
  const parsed = AdvanceDateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const current = await getSimulatedToday();
  let nextDate: Date;
  if (parsed.data.targetDate) {
    nextDate = parseIsoDate(parsed.data.targetDate);
  } else {
    const days = parsed.data.days ?? 1;
    nextDate = new Date(current.getTime() + days * 24 * 60 * 60 * 1000);
  }

  await SystemState.findOneAndUpdate(
    { key: 'global' },
    { simulatedToday: nextDate },
    { upsert: true, new: true },
  );

  const { newlyBroken, followUps } = await processBrokenPromisesAsOf(nextDate);

  res.json({
    previousDate: current.toISOString().slice(0, 10),
    simulatedToday: nextDate.toISOString().slice(0, 10),
    newlyBrokenCount: newlyBroken.length,
    newlyBroken,
    followUps,
  });
});

apiRouter.post('/state/reset', async (_req, res) => {
  await runSeed();
  const today = await getSimulatedToday();
  res.json({
    ok: true,
    simulatedToday: today.toISOString().slice(0, 10),
  });
});

apiRouter.get('/dashboard', async (_req, res) => {
  const today = await getSimulatedToday();
  const [shops, invoices, promises, disputes, pendingApprovals] = await Promise.all([
    Shop.find().sort({ shopCode: 1 }).lean(),
    Invoice.find().lean(),
    PromiseRecord.find().lean(),
    Dispute.find().lean(),
    Approval.countDocuments({ status: 'pending' }),
  ]);

  let totalOutstanding = 0;
  let totalOverdue = 0;
  for (const inv of invoices) {
    const out = calculateOutstanding(inv);
    totalOutstanding += out;
    if (calculateOverdueDays(inv.dueDate, today, out) > 0) {
      totalOverdue += out;
    }
  }

  const activePromises = promises.filter((p) => p.status === 'pending').length;
  const brokenPromises = promises.filter(
    (p) => p.status === 'broken' || isPromiseBroken(p, today),
  ).length;
  const openDisputes = disputes.filter(
    (d) => d.status === 'open' || d.status === 'under_review',
  ).length;
  const pausedShops = shops.filter((s) => s.status === 'paused').length;

  res.json({
    simulatedToday: today.toISOString().slice(0, 10),
    kpis: {
      totalShops: shops.length,
      totalOutstanding: Math.round(totalOutstanding),
      totalOverdue: Math.round(totalOverdue),
      activePromises,
      brokenPromises,
      openDisputes,
      pausedShops,
      pendingApprovals,
    },
  });
});

apiRouter.get('/shops', async (_req, res) => {
  const today = await getSimulatedToday();
  const [shops, invoices, promises, disputes] = await Promise.all([
    Shop.find().sort({ shopCode: 1 }).lean(),
    Invoice.find().lean(),
    PromiseRecord.find().lean(),
    Dispute.find().lean(),
  ]);

  const result = shops.map((s) => {
    const shopInvs = invoices.filter((i) => i.shopCode === s.shopCode);
    const shopPromises = promises.filter((p) => p.shopCode === s.shopCode);
    const shopDisputes = disputes.filter((d) => d.shopCode === s.shopCode);

    const totalOutstanding = calculateShopBalance(shopInvs);
    const maxOverdueDays = shopInvs.reduce((max, inv) => {
      const out = calculateOutstanding(inv);
      const od = calculateOverdueDays(inv.dueDate, today, out);
      return od > max ? od : max;
    }, 0);

    return {
      ...s,
      totalOutstanding,
      maxOverdueDays,
      openInvoicesCount: shopInvs.filter((i) => calculateOutstanding(i) > 0).length,
      pendingPromisesCount: shopPromises.filter((p) => p.status === 'pending').length,
      brokenPromisesCount: shopPromises.filter(
        (p) => p.status === 'broken' || isPromiseBroken(p, today),
      ).length,
      openDisputesCount: shopDisputes.filter(
        (d) => d.status === 'open' || d.status === 'under_review',
      ).length,
    };
  });

  res.json({ shops: result });
});

apiRouter.get('/shops/:shopCode', async (req, res) => {
  const { shopCode } = req.params;
  const today = await getSimulatedToday();
  const shop = await Shop.findOne({ shopCode }).lean();
  if (!shop) {
    res.status(404).json({ error: `Shop ${shopCode} not found` });
    return;
  }

  const [invoices, promises, disputes, messages, approvals] = await Promise.all([
    Invoice.find({ shopCode }).sort({ dueDate: 1 }).lean(),
    PromiseRecord.find({ shopCode }).sort({ promisedDate: -1 }).lean(),
    Dispute.find({ shopCode }).sort({ createdAt: -1 }).lean(),
    Message.find({ shopCode }).sort({ timestamp: 1 }).lean(),
    Approval.find({ shopCode }).sort({ createdAt: -1 }).lean(),
  ]);

  const enrichedInvoices = invoices.map((inv) => {
    const outstanding = calculateOutstanding(inv);
    return {
      ...inv,
      outstanding,
      overdueDays: calculateOverdueDays(inv.dueDate, today, outstanding),
    };
  });

  res.json({
    shop,
    simulatedToday: today.toISOString().slice(0, 10),
    totalOutstanding: calculateShopBalance(invoices),
    invoices: enrichedInvoices,
    promises,
    disputes,
    messages,
    approvals,
  });
});

const SendMessageSchema = z.object({
  text: z.string().min(1, 'Message text cannot be empty'),
  format: z.enum(['text', 'upi_export', 'receipt_photo', 'voice_note']).default('text'),
  useReranking: z.boolean().default(true),
});

apiRouter.post('/shops/:shopCode/messages', async (req, res) => {
  const { shopCode } = req.params;
  const parsed = SendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const shop = await Shop.findOne({ shopCode }).lean();
  if (!shop) {
    res.status(404).json({ error: `Shop ${shopCode} not found` });
    return;
  }

  const today = await getSimulatedToday();
  const [invoices, promises, disputes, messages] = await Promise.all([
    Invoice.find({ shopCode }).lean(),
    PromiseRecord.find({ shopCode }).lean(),
    Dispute.find({ shopCode }).lean(),
    Message.find({ shopCode }).sort({ timestamp: 1 }).lean(),
  ]);

  const normalized = normalizeShopInput(parsed.data.text, parsed.data.format);

  try {
    const extracted = await extractMessageSignals(normalized.normalizedText, today);
    const retrieval = await retrieveEvidence(
      normalized.normalizedText,
      { invoices, promises, disputes, messages },
      {
        mentionedInvoiceNumber: extracted.invoiceNumber,
        useReranking: parsed.data.useReranking,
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
      asOfDate: today,
    });

    const inboundMsg = await Message.create({
      shopId: shop._id,
      shopCode: shop.shopCode,
      direction: 'inbound',
      sender: 'shop',
      text: parsed.data.text,
      timestamp: new Date(),
      extracted: { ...extracted, format: normalized.format, inputMeta: normalized.metadata },
      decisionTrace: trace,
    });

    let outboundMsg = null;
    let approval = null;

    if (trace.requiresApproval) {
      approval = await Approval.create({
        shopId: shop._id,
        shopCode: shop.shopCode,
        messageId: inboundMsg._id,
        proposedAction: trace.action,
        reason: trace.reason,
        draftReply: trace.draftReply,
        payload: {
          matchedInvoiceNumber: trace.financialSnapshot.matchedInvoiceNumber,
          promisedAmount: extracted.amount,
          promisedDate: extracted.promisedDate,
          disputeReason: extracted.dispute.reason,
          disputeSummary: extracted.dispute.summary,
        },
        status: 'pending',
      });
    } else {
      outboundMsg = await Message.create({
        shopId: shop._id,
        shopCode: shop.shopCode,
        direction: 'outbound',
        sender: 'agent',
        text: trace.draftReply,
        timestamp: new Date(),
      });

      if (trace.action === 'wait' && extracted.promisedDate) {
        await PromiseRecord.create({
          shopId: shop._id,
          shopCode: shop.shopCode,
          invoiceNumber: trace.financialSnapshot.matchedInvoiceNumber ?? undefined,
          promisedAmount:
            extracted.amount ?? trace.financialSnapshot.matchedInvoiceOutstanding ?? 0,
          promisedDate: parseIsoDate(extracted.promisedDate),
          status: 'pending',
          sourceMessageId: inboundMsg._id,
          notes: `Recorded from ${normalized.format} reply`,
        });
      }
    }

    res.json({
      inboundMessage: inboundMsg,
      outboundMessage: outboundMsg,
      approval,
      trace,
    });
  } catch (err) {
    if (err instanceof SIEUnavailableError || err instanceof LLMUnavailableError) {
      res.status(503).json({
        error: err.message,
        hint: 'Ensure Superlinked SIE / LLM provider is running, or enable explicit mock mode in .env.',
      });
      return;
    }
    throw err;
  }
});

apiRouter.get('/approvals', async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const filter = status ? { status } : {};
  const approvals = await Approval.find(filter).sort({ createdAt: -1 }).lean();
  const shops = await Shop.find().lean();
  const shopNameMap = new Map(shops.map((s) => [s.shopCode, s.name]));

  res.json({
    approvals: approvals.map((a) => ({
      ...a,
      shopName: shopNameMap.get(a.shopCode) ?? a.shopCode,
    })),
  });
});

const ResolveApprovalSchema = z.object({
  decision: z.enum(['approved', 'edited', 'rejected']),
  editedReply: z.string().optional(),
  ownerNotes: z.string().optional(),
});

apiRouter.post('/approvals/:id/resolve', async (req, res) => {
  const parsed = ResolveApprovalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const approval = await Approval.findById(req.params.id);
  if (!approval) {
    res.status(404).json({ error: 'Approval item not found' });
    return;
  }

  if (approval.status !== 'pending') {
    res.status(409).json({ error: `Approval already resolved as ${approval.status}` });
    return;
  }

  const { decision, editedReply, ownerNotes } = parsed.data;
  approval.status = decision;
  approval.ownerNotes = ownerNotes;
  approval.resolvedAt = new Date();
  if (decision === 'edited' && editedReply?.trim()) {
    approval.finalReply = editedReply.trim();
  } else if (decision === 'approved') {
    approval.finalReply = approval.draftReply;
  }
  await approval.save();

  let outboundMessage = null;
  if (decision === 'approved' || decision === 'edited') {
    outboundMessage = await Message.create({
      shopId: approval.shopId,
      shopCode: approval.shopCode,
      direction: 'outbound',
      sender: 'owner',
      text: approval.finalReply ?? approval.draftReply,
      timestamp: new Date(),
    });

    const payload = (approval.payload ?? {}) as Record<string, unknown>;
    const invoiceNumber =
      typeof payload.matchedInvoiceNumber === 'string' ? payload.matchedInvoiceNumber : undefined;

    if (approval.proposedAction === 'pause_orders') {
      await Shop.updateOne({ shopCode: approval.shopCode }, { status: 'paused' });
    } else if (approval.proposedAction === 'raise_dispute') {
      const inv = invoiceNumber
        ? await Invoice.findOne({ shopCode: approval.shopCode, invoiceNumber })
        : null;
      await Dispute.create({
        shopId: approval.shopId,
        shopCode: approval.shopCode,
        invoiceId: inv?._id,
        invoiceNumber,
        reason:
          typeof payload.disputeReason === 'string'
            ? (payload.disputeReason as 'damaged_goods' | 'short_supply' | 'quality_issue' | 'pricing_mismatch' | 'other')
            : 'other',
        description:
          typeof payload.disputeSummary === 'string'
            ? payload.disputeSummary
            : approval.reason,
        status: 'open',
        sourceMessageId: approval.messageId,
      });
      if (inv && inv.status !== 'paid') {
        inv.status = 'disputed';
        await inv.save();
      }
    } else if (approval.proposedAction === 'offer_part_payment') {
      const today = await getSimulatedToday();
      const promisedDateStr =
        typeof payload.promisedDate === 'string'
          ? payload.promisedDate
          : new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const promisedAmount =
        typeof payload.promisedAmount === 'number' ? payload.promisedAmount : 0;
      if (promisedAmount > 0) {
        await PromiseRecord.create({
          shopId: approval.shopId,
          shopCode: approval.shopCode,
          invoiceNumber,
          promisedAmount,
          promisedDate: parseIsoDate(promisedDateStr),
          status: 'pending',
          sourceMessageId: approval.messageId,
          notes: 'Approved part-payment schedule',
        });
      }
    }
  }

  res.json({ approval, outboundMessage });
});
