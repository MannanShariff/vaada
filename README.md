# Vaada — Agentic Credit Collection Assistant

Built for **Infer-a-Thon (Geek Room x Superlinked)** — Track 1: *Agentic Businesses in India*.

Vaada helps Indian FMCG/kirana distributors manage B2B credit collections over informal Hinglish, Hindi, and English WhatsApp replies. It extracts payment promises, amounts, dates, invoice references, and disputes; retrieves matching invoices and conversation history via Superlinked SIE; decides the next action using deterministic financial rules; drafts polite Hinglish replies; and routes sensitive actions through an owner approval queue.

## Current Status (Phase 3)

### What Works
- Monorepo setup (`server/` and `client/` workspaces)
- MongoDB data models (`Shop`, `Invoice`, `PromiseRecord`, `Dispute`, `Message`, `Approval`, `SystemState`)
- Deterministic financial calculation helpers (`server/src/utils/finance.ts`) — amounts, balances, and overdue days are calculated strictly in code
- Idempotent seed script (`npm run seed`) populating **10 fictional shops**, **30 invoices**, and **past Hinglish/Hindi/English chat history** with initial promises and disputes
- Superlinked SIE client (`server/src/services/sieClient.ts`) using `@superlinked/sie-sdk` for `extract`, `encode`, and `score`, plus `npm run smoke:sie`
- **Extraction, Retrieval & Decision Engine (Phase 3)**:
  - `server/src/services/extractor.ts`: Hinglish/Hindi/English amount, relative date, invoice reference, dispute, and prompt-injection detection
  - `server/src/services/retriever.ts`: SIE `BAAI/bge-m3` vector retrieval with toggleable `BAAI/bge-reranker-v2-m3` reranking + exact invoice match boost
  - `server/src/services/llmProvider.ts`: Pluggable OpenAI / Gemini / explicit Mock provider with Zod validation
  - `server/src/services/decisionEngine.ts`: Deterministic policy engine (`wait`, `remind`, `offer_part_payment`, `raise_dispute`, `pause_orders`, `ask_clarification`), owner approval flags, and safe `ask_clarification` fallback
- Express health-check server (`GET /api/health`) and React + Vite client scaffold

### What Is Simulated
- **WhatsApp messaging**: Simulated via database messages (and a chat simulator UI in Phase 4); all shop names, invoices, and `+91-90000-000xx` phone numbers are fictional.
- **Current date**: Controlled via `SIMULATED_TODAY` / `SystemState` so broken promises can be demonstrated deterministically.
- **Optional SIE / LLM mock modes**: Only active when `SIE_MOCK=true` or `LLM_PROVIDER=mock`; otherwise real calls are made and errors are surfaced.

### What Is Not Built Yet
- Full REST API and the 5 UI screens (Chat simulator, Owner dashboard, Decision trace, Approval queue, Advance date control) — *Phase 4*
- Follow-up re-evaluation on broken promises, approval execution, and prompt-injection guardrails — *Phase 5*
- 50-message evaluation harness (`eval/messages.json`, `npm run eval`, `eval/RESULTS.md`) and 3-minute demo script — *Phase 6*

## Folder Structure

```text
vaada/
├── client/                 # React + Vite + TypeScript frontend
├── server/                 # Node + Express + TypeScript backend
│   ├── src/
│   │   ├── config/         # Environment configuration
│   │   ├── db/             # MongoDB connection helper
│   │   ├── models/         # Mongoose schemas (Shop, Invoice, Promise, Dispute, Message, Approval, SystemState)
│   │   ├── seed/           # 10 shops, 30 invoices, past chats & seed runner
│   │   ├── utils/          # Deterministic financial calculations
│   │   └── index.ts        # Express entry point
│   └── tests/              # Unit tests (Vitest)
├── docker-compose.yml      # Local MongoDB 7 container
├── .env.example            # Environment variable template
└── package.json            # npm workspaces root
```

## Quick Start (Phase 1)

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Start MongoDB (if using Docker):
   ```bash
   docker compose up -d mongodb
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Seed the database:
   ```bash
   npm run seed
   ```
5. Run unit tests:
   ```bash
   npm test
   ```
6. Start the server:
   ```bash
   npm run dev
   ```
