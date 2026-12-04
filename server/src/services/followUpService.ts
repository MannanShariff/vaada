import {
  Approval,
  Dispute,
  Invoice,
  Message,
  PromiseRecord,
  Shop,
} from '../models/index.js';
import {
  chooseDeterministicAction,
  computeFinancialSnapshot,
  guardOutboundReply,
  requiresOwnerApproval,
} from './decisionEngine.js';
import type { ExtractionResult } from './extractor.js';
import { isPromiseBroken } from '../utils/finance.js';

export interface FollowUpOutcome {
  shopCode: string;
  shopName: string;
  action: string;
  requiresApproval: boolean;
  reason: string;
  replyText: string;
}

/**
 * Mark overdue pending promises as broken and re-evaluate each affected shop.
 */
export async function processBrokenPromisesAsOf(asOfDate: Date): Promise<{
  newlyBroken: Array<{ shopCode: string; invoiceNumber?: string; promisedAmount: number }>;
  followUps: FollowUpOutcome[];
}> {
  const pendingPromises = await PromiseRecord.find({ status: 'pending' });
  const newlyBroken: Array<{ shopCode: string; invoiceNumber?: string; promisedAmount: number }> = [];
  const affectedShopCodes = new Set<string>();

  for (const p of pendingPromises) {
    if (isPromiseBroken(p, asOfDate)) {
      p.status = 'broken';
      await p.save();
      newlyBroken.push({
        shopCode: p.shopCode,
        invoiceNumber: p.invoiceNumber,
        promisedAmount: p.promisedAmount,
      });
      affectedShopCodes.add(p.shopCode);
    }
  }

  const followUps: FollowUpOutcome[] = [];

  for (const shopCode of affectedShopCodes) {
    const shop = await Shop.findOne({ shopCode }).lean();
    if (!shop) continue;

    const [invoices, promises, disputes] = await Promise.all([
      Invoice.find({ shopCode }).lean(),
      PromiseRecord.find({ shopCode }).lean(),
      Dispute.find({ shopCode }).lean(),
    ]);

    const syntheticExtracted: ExtractionResult = {
      intent: 'refusal_or_delay',
      amount: null,
      promisedDate: null,
      invoiceNumber: null,
      dispute: { detected: false },
      manipulationDetected: false,
      confidence: 0.9,
      sieEntities: [],
      isMockSie: false,
    };

    const shopInput = {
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
    };

    const snapshot = computeFinancialSnapshot(shopInput, syntheticExtracted, asOfDate);
    const decision = chooseDeterministicAction(shopInput, syntheticExtracted, snapshot);

    const firstName = shop.ownerName.split(' ')[0] || shop.ownerName;
    const invRef = snapshot.matchedInvoiceNumber ?? 'pending invoice';
    let replyText =
      decision.action === 'pause_orders'
        ? `Namaste ${firstName} ji, aapka promise miss hone aur ₹${snapshot.totalOutstanding} overdue hone ki wajah se naye orders hold karne ka request owner approval ke liye bheja gaya hai.`
        : `Namaste ${firstName} ji, aapka promised payment (${invRef}) abhi tak receive nahi hua hai. Total ₹${snapshot.totalOutstanding} pending hai — kripya aaj update dein.`;

    const guard = guardOutboundReply(replyText, snapshot);
    if (!guard.passed) {
      replyText = `Namaste ${firstName} ji, aapka ₹${snapshot.totalOutstanding} payment pending hai. Kripya payment update share karein.`;
    }

    const needsApproval = requiresOwnerApproval(decision.action);

    if (needsApproval) {
      const existingPending = await Approval.findOne({
        shopCode,
        proposedAction: decision.action,
        status: 'pending',
      });
      if (!existingPending) {
        await Approval.create({
          shopId: shop._id,
          shopCode,
          proposedAction: decision.action,
          reason: `Broken promise re-evaluation: ${decision.reason}`,
          draftReply: replyText,
          payload: {
            trigger: 'broken_promise_followup',
            brokenPromisesCount: snapshot.brokenPromisesCount,
            totalOutstanding: snapshot.totalOutstanding,
          },
          status: 'pending',
        });
      }
    } else {
      await Message.create({
        shopId: shop._id,
        shopCode,
        direction: 'outbound',
        sender: 'agent',
        text: replyText,
        timestamp: new Date(),
      });
    }

    followUps.push({
      shopCode,
      shopName: shop.name,
      action: decision.action,
      requiresApproval: needsApproval,
      reason: decision.reason,
      replyText,
    });
  }

  return { newlyBroken, followUps };
}
