**Workflow:** Indian FMCG/kirana distributors sell to retail shops on 15–30 day credit and chase payments manually on WhatsApp; promises get forgotten and damaged-goods disputes get buried.  

**Input:** Informal Hinglish, Hindi, and English WhatsApp text replies, UPI/bank payment exports, and receipt/voice-note transcripts.  

**Action:** Extracts structured payment promises and disputes, matches against open invoices via Superlinked SIE, picks a policy-checked collection action, drafts a polite Hinglish reply, and routes sensitive actions (`pause_orders`, `offer_part_payment`, `raise_dispute`) through an owner approval queue.  

**Proof:** Every decision exposes a full trace (extracted fields, SIE vector + rerank scores, code-computed balances, guardrail checks) and is benchmarked on 50 labelled messages ([eval/messages.json](eval/messages.json)) on **Live SIE Serverless** (`https://api.superlinked.com`) with results in [eval/RESULTS.md](eval/RESULTS.md).


# Vaada — Agentic Credit Collection Assistant

Built for **Infer-a-Thon (Geek Room × Superlinked)** — Track 1: *Agentic Businesses in India* (MIT [LICENSE](LICENSE)).

## Why Vaada Wins Track 1
- **Closest Existing Products:** Khatabook, Vyapar, TallyPrime, CredFlow (digital ledgers and one-way payment reminders).
- **What Vaada Handles That They Don't:** Existing tools assume clean forms or send static reminders. Vaada reads messy, multi-intent Hinglish/Hindi/English replies (e.g., *"bhai Monday ko 5000 bhej dunga, INV-2026-002 ka baaki maal kharab tha"*), matches them to the exact invoice using Superlinked SIE, tracks broken promises when dates pass, enforces deterministic code-only financial math, checks every outbound reply with a guard, and gates high-impact actions behind owner approval.

## Superlinked SIE Models Used
| Stage | SIE Primitive | Model ID | Purpose |
| --- | --- | --- | --- |
| Entity Extraction | `extract` | `urchade/gliner_multi-v2.1` | Zero-shot extraction of amounts, dates, invoice refs, and dispute cues |
| Multilingual Retrieval | `encode` | `BAAI/bge-m3` | 1024-d embeddings over invoices, promises, disputes, and Hinglish/Hindi/English chats |
| Evidence Reranking | `score` | `Qwen/Qwen3-Reranker-0.6B` | Cross-encoder reranking of retrieved ledger & chat evidence |

## Architecture

```mermaid
flowchart LR
  Input["WhatsApp Text / UPI Export / Voice Note / Receipt"] --> Adapter["Input Adapter"]
  Adapter --> Extractor["Hinglish Extractor + SIE extract (gliner_multi-v2.1)"]
  Extractor --> Retriever["SIE encode (bge-m3) + score (Qwen3-Reranker-0.6B)"]
  Mongo[("MongoDB: Shops, Invoices, Promises, Disputes, Chats")] --> Retriever
  Retriever --> Engine["Deterministic Policy Engine + Code-Only Finance Math"]
  Engine --> LLM["Gemini reply phrasing / safe template fallback"]
  LLM --> OutGuard["Outbound Reply Guard"]
  OutGuard -->|"wait / remind / ask_clarification"| Chat["Simulated WhatsApp Reply + Promise Record"]
  OutGuard -->|"pause_orders / offer_part_payment / raise_dispute"| Queue["Owner Approval Queue"]
  Clock["Advance Date Control"] -->|"Detects missed promisedDate"| FollowUp["Broken-Promise Re-evaluation"]
```

## Live SIE Evaluation Results (50 Labelled Messages)
Evaluated via `npm run eval` on **Live SIE Serverless (`https://api.superlinked.com`)** against [eval/messages.json](eval/messages.json) (Hinglish, Hindi, English, UPI exports, voice notes, receipt OCR, vague, multi-intent, and prompt-injection cases). Full breakdown and all 4 failure cases are in [eval/RESULTS.md](eval/RESULTS.md).

| Metric | Without Reranking (`BAAI/bge-m3` only) | With SIE Reranking (`Qwen/Qwen3-Reranker-0.6B`) |
| --- | --- | --- |
| Intent Accuracy | 98.0% (49/50) | 98.0% (49/50) |
| Amount Accuracy | 100.0% (50/50) | 100.0% (50/50) |
| Date Accuracy | 98.0% (49/50) | 98.0% (49/50) |
| Dispute Detection Accuracy | 100.0% (50/50) | 100.0% (50/50) |
| Action Accuracy | 96.0% (48/50) | 96.0% (48/50) |
| Top-1 Invoice Match | 100.0% (17/17) | 100.0% (17/17) |

## Screenshots
- [Screenshot 2026-12-05 004839.png](Screenshot%202026-12-05%20004839.png)
- [Screenshot 2026-12-05 004952.png](Screenshot%202026-12-05%20004952.png)
- [Screenshot 2026-12-05 005008.png](Screenshot%202026-12-05%20005008.png)

## What Works, What Is Simulated & What Is Not Built Yet
### What Works
- Monorepo (`server/` + `client/`) with MongoDB (7 Mongoose collections) and 10 seeded shops / 30 invoices / past chats
- Live Superlinked SIE Serverless integration (`extract`, `encode`, `score`) + `npm run smoke:sie`
- Deterministic code-only financial math (`calculateOutstanding`, `calculateOverdueDays`, `calculateShopBalance`, `isPromiseBroken`)
- Multi-format input adapter (`text`, `upi_export`, `receipt_photo`, `voice_note`), Hinglish extractor, SIE retriever/reranker, decision engine, and outbound reply guard
- Broken-promise re-evaluation on simulated date advance, owner approval side-effects, and one-click **Reset Demo**
- 5-screen React UI + 22 passing unit tests (`npm test`) + 50-message evaluation suite (`npm run eval`)

### What Is Simulated
- **WhatsApp messaging:** Simulated via MongoDB messages and the Chat Simulator UI; all shop names, invoices, and `+91-90000-000xx` phone numbers are fictional.
- **Current date:** Controlled via `SIMULATED_TODAY` / `SystemState` so broken promises can be demonstrated deterministically.
- **Gemini reply generation:** `LLM_PROVIDER=gemini` uses `gemini-3.5-flash-lite` for natural-language phrasing only. Missing keys, timeouts, quota errors, and invalid replies use the safe template while preserving the policy action and owner approval. Set `LLM_PROVIDER=mock` to switch instantly to template mode.

### What Is Not Built Yet
- Live WhatsApp Business API webhook integration (intentionally out of scope for the hackathon demo; simulated via the Chat Simulator).

## Quick Start
```bash
cp .env.example .env
# Add your SIE_API_KEY and GEMINI_API_KEY to the root .env
docker compose up -d mongodb
npm install
npm run seed
npm run smoke:sie
npm run smoke:gemini
npm test
npm run dev:server   # Terminal 1 (http://localhost:4000)
npm run dev:client   # Terminal 2 (http://localhost:5173)
```
