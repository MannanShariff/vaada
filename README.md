**Workflow:** Indian FMCG/kirana distributors sell to retail shops on 15–30 day credit and chase payments manually on WhatsApp; promises get forgotten and damaged-goods disputes get buried.  
**Input:** Informal Hinglish, Hindi, and English WhatsApp text replies, UPI/bank payment exports, and receipt/voice-note transcripts.  
**Action:** Extracts structured payment promises and disputes, matches against open invoices via Superlinked SIE, picks a policy-checked collection action, drafts a polite Hinglish reply, and routes sensitive actions (`pause_orders`, `offer_part_payment`, `raise_dispute`) through an owner approval queue.  
**Proof:** Every decision exposes a full trace (extracted fields, SIE vector + rerank scores, code-computed balances, guardrail checks) and is benchmarked on 50 labelled messages (`eval/messages.json`) comparing accuracy with and without SIE reranking.

> Superlinked has permission to republish this project as an example.

# Vaada — Agentic Credit Collection Assistant

Built for **Infer-a-Thon (Geek Room x Superlinked)** — Track 1: *Agentic Businesses in India*.

## Closest Existing Products & What Vaada Handles Differently
- **Closest products:** Khatabook, Vyapar, TallyPrime, CredFlow (ledger & automated reminder tools).
- **What Vaada handles that they don't:** Existing tools send one-way payment reminders or require manual ledger entry. Vaada reads messy, multi-intent Hinglish/Hindi/English replies (e.g. *"bhai Monday ko 5000 bhej dunga, baaki maal kharab tha"*), matches them to the exact invoice using Superlinked SIE (`BAAI/bge-m3` + `BAAI/bge-reranker-v2-m3`), tracks broken promises when dates pass, enforces deterministic code-only financial math, and gates risky actions behind owner approval.

## Current Status (Phase 5)

### What Works
- Monorepo setup (`server/` and `client/` workspaces) with MIT License
- MongoDB data models (`Shop`, `Invoice`, `PromiseRecord`, `Dispute`, `Message`, `Approval`, `SystemState`)
- Deterministic financial calculation helpers (`server/src/utils/finance.ts`) — amounts, balances, and overdue days are calculated strictly in code
- Idempotent seed script (`npm run seed`) populating **10 fictional shops**, **30 invoices**, and **past Hinglish/Hindi/English chat history**
- Superlinked SIE client (`server/src/services/sieClient.ts`) using `@superlinked/sie-sdk` for `extract`, `encode`, and `score`, plus `npm run smoke:sie`
- Multi-format input adapter (`text`, `upi_export`, `receipt_photo`, `voice_note`) + Hinglish extractor + SIE retriever/reranker + deterministic decision engine + outbound reply guard
- **Broken-promise re-evaluation & approval execution (Phase 5)**:
  - `server/src/services/followUpService.ts`: Advancing the simulated date detects newly broken promises, re-evaluates affected shops, sends automated polite follow-ups or queues `pause_orders` for owner approval
  - Owner approval execution updates `Shop.status` (`paused`), `Invoice.status` (`disputed`), creates `Dispute` / `PromiseRecord` entries, and sends the approved/edited Hinglish reply
  - One-click **Reset Demo** (`POST /api/state/reset`) to restore the seeded state
- Full REST API (`server/src/routes/api.ts`) and **5-screen React UI** (`client/src/`)

### What Is Simulated
- **WhatsApp messaging:** Simulated via database messages and the Chat Simulator UI; all shop names, invoices, and `+91-90000-000xx` phone numbers are fictional.
- **Current date:** Controlled via `SIMULATED_TODAY` / `SystemState` so broken promises can be demonstrated deterministically.
- **Optional SIE / LLM mock modes:** Only active when `SIE_MOCK=true` or `LLM_PROVIDER=mock`; otherwise real calls are made and errors are surfaced.

### What Is Not Built Yet
- 50-message evaluation harness (`eval/messages.json`, `npm run eval`, `eval/RESULTS.md` with vs. without reranking) and 3-minute demo script — *Phase 6*

## Quick Start

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Start MongoDB (and optionally Superlinked SIE):
   ```bash
   docker compose up -d mongodb
   docker run -p 8080:8080 ghcr.io/superlinked/sie-server:latest-cpu-default
   ```
3. Install dependencies & seed:
   ```bash
   npm install
   npm run seed
   ```
4. Run server & client:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
