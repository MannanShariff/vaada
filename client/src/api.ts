export type InputFormat = 'text' | 'upi_export' | 'receipt_photo' | 'voice_note';

export interface SystemStateInfo {
  simulatedToday: string;
  sie: {
    reachable: boolean;
    baseUrl: string;
    isMock: boolean;
    modelsCount?: number;
    error?: string;
  };
  llm: {
    provider: string;
    model: string;
    isMock: boolean;
  };
}

export interface ShopSummary {
  _id: string;
  shopCode: string;
  name: string;
  ownerName: string;
  city: string;
  area: string;
  phone: string;
  creditLimit: number;
  creditDays: number;
  preferredLanguage: 'hinglish' | 'hindi' | 'english';
  status: 'active' | 'paused';
  totalOutstanding: number;
  maxOverdueDays: number;
  openInvoicesCount: number;
  pendingPromisesCount: number;
  brokenPromisesCount: number;
  openDisputesCount: number;
}

export interface DecisionTrace {
  extracted: {
    intent: string;
    amount: number | null;
    promisedDate: string | null;
    invoiceNumber: string | null;
    dispute: { detected: boolean; reason?: string; summary?: string };
    manipulationDetected: boolean;
    confidence: number;
    isMockSie: boolean;
  };
  retrievedEvidence: Array<{
    id: string;
    kind: string;
    text: string;
    vectorScore: number;
    rerankScore: number | null;
    finalScore: number;
    exactMatchBoost: boolean;
  }>;
  financialSnapshot: {
    totalOutstanding: number;
    maxOverdueDays: number;
    overdueInvoicesCount: number;
    brokenPromisesCount: number;
    openDisputesCount: number;
    creditLimit: number;
    isOverCreditLimit: boolean;
    matchedInvoiceNumber: string | null;
    matchedInvoiceOutstanding: number | null;
  };
  action: string;
  requiresApproval: boolean;
  reason: string;
  draftReply: string;
  confidence: number;
  guardrailsTriggered: string[];
  outboundGuard?: {
    passed: boolean;
    checks: string[];
    blockedReason?: string;
  };
  llmMeta: {
    provider: string;
    model: string;
    isMock: boolean;
    schemaValidated: boolean;
  };
}

export interface ChatMessage {
  _id: string;
  shopCode: string;
  direction: 'inbound' | 'outbound';
  sender: 'shop' | 'agent' | 'owner';
  text: string;
  timestamp: string;
  decisionTrace?: DecisionTrace;
}

export interface ShopDetail {
  shop: ShopSummary;
  simulatedToday: string;
  totalOutstanding: number;
  invoices: Array<{
    _id: string;
    invoiceNumber: string;
    dueDate: string;
    totalAmount: number;
    paidAmount: number;
    outstanding: number;
    overdueDays: number;
    status: string;
  }>;
  promises: Array<{
    _id: string;
    invoiceNumber?: string;
    promisedAmount: number;
    promisedDate: string;
    status: string;
    notes?: string;
  }>;
  disputes: Array<{
    _id: string;
    invoiceNumber?: string;
    reason: string;
    description: string;
    disputedAmount?: number;
    status: string;
  }>;
  messages: ChatMessage[];
}

export interface DashboardData {
  simulatedToday: string;
  kpis: {
    totalShops: number;
    totalOutstanding: number;
    totalOverdue: number;
    activePromises: number;
    brokenPromises: number;
    openDisputes: number;
    pausedShops: number;
    pendingApprovals: number;
  };
}

export interface ApprovalItem {
  _id: string;
  shopCode: string;
  shopName: string;
  proposedAction: string;
  reason: string;
  draftReply: string;
  finalReply?: string;
  payload?: Record<string, unknown>;
  status: 'pending' | 'approved' | 'edited' | 'rejected';
  ownerNotes?: string;
  createdAt: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  getState: () => request<SystemStateInfo>('/api/state'),
  advanceDate: (days: number) =>
    request<{
      previousDate: string;
      simulatedToday: string;
      newlyBrokenCount: number;
      newlyBroken: Array<{ shopCode: string; invoiceNumber?: string; promisedAmount: number }>;
      followUps?: Array<{
        shopCode: string;
        shopName: string;
        action: string;
        requiresApproval: boolean;
      }>;
    }>('/api/state/advance-date', {
      method: 'POST',
      body: JSON.stringify({ days }),
    }),
  resetDemo: () =>
    request<{ ok: boolean; simulatedToday: string }>('/api/state/reset', {
      method: 'POST',
    }),
  getDashboard: () => request<DashboardData>('/api/dashboard'),
  getShops: () => request<{ shops: ShopSummary[] }>('/api/shops'),
  getShopDetail: (shopCode: string) => request<ShopDetail>(`/api/shops/${shopCode}`),
  sendMessage: (shopCode: string, text: string, format: InputFormat, useReranking = true) =>
    request<{
      inboundMessage: ChatMessage;
      outboundMessage: ChatMessage | null;
      approval: ApprovalItem | null;
      trace: DecisionTrace;
    }>(`/api/shops/${shopCode}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text, format, useReranking }),
    }),
  getApprovals: (status?: string) =>
    request<{ approvals: ApprovalItem[] }>(
      status ? `/api/approvals?status=${encodeURIComponent(status)}` : '/api/approvals',
    ),
  resolveApproval: (
    id: string,
    decision: 'approved' | 'edited' | 'rejected',
    editedReply?: string,
    ownerNotes?: string,
  ) =>
    request<{ approval: ApprovalItem; outboundMessage: ChatMessage | null }>(
      `/api/approvals/${id}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, editedReply, ownerNotes }),
      },
    ),
};
