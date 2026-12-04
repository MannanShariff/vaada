# Vaada Evaluation Results

- **Run timestamp:** 2026-12-04T19:18:17.801Z
- **SIE Mode:** LIVE SIE (https://api.superlinked.com)
- **Dataset:** `eval/messages.json` (50 labelled Hinglish, Hindi, English, UPI & voice-note messages)

## Accuracy Comparison (Without vs. With SIE Reranking)

| Metric | Without Reranking (`BAAI/bge-m3` only) | With SIE Reranking (`Qwen/Qwen3-Reranker-0.6B`) |
| --- | --- | --- |
| Intent Accuracy | 98.0% (49/50) | 98.0% (49/50) |
| Amount Accuracy | 100.0% (50/50) | 100.0% (50/50) |
| Date Accuracy | 98.0% (49/50) | 98.0% (49/50) |
| Dispute Detection Accuracy | 100.0% (50/50) | 100.0% (50/50) |
| Action Accuracy | 96.0% (48/50) | 96.0% (48/50) |
| Top-1 Invoice Match | 100.0% (17/17) | 100.0% (17/17) |

## Failures (With Reranking: 4 field mismatches)

- **E10** (`delay_after_broken`) — `action`: expected `"pause_orders"`, got `"remind"` | *"bhai abhi cash nahi hai, market slow hai"*
- **E15** (`dispute`) — `promisedDate`: expected `null`, got `"2026-12-05"` | *"घी का माल खराब निकला है, क्रेडिट नोट चाहिए।"*
- **E38** (`vague`) — `intent`: expected `"clarification_needed"`, got `"refusal_or_delay"` | *"baad mein baat karte hain"*
- **E38** (`vague`) — `action`: expected `"ask_clarification"`, got `"pause_orders"` | *"baad mein baat karte hain"*
