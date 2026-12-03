---
inclusion: always
---

# Crew edition: financial integrity

Extends `financial-integrity.md` (imported). Nothing here overrides it.

- Money is integer cents everywhere. The Crew code never converts to floating point money.
- `src/finance`, `src/mutation` and the other engine modules are not edited for the Crew edition. `src/crew/crew-evidence.test.ts` compares their SHA-256 hashes to the original at `3ca073069bd63a24878d1d59c46112f609180be4`. If an engine change is ever needed, update the hashes deliberately and explain why in the commit.
- The agent explains numbers the engine already calculated. It never computes new facts, and its prompt and skill say so.
- Label every value as calculated (a fact) or hypothetical (a what-if). Hypothetical values come from the existing parallel-universe engine.
- Reports are built from engine outputs only and are deterministic for a given ledger.
- The app is a game, not financial advice. Do not claim savings, debt reduction or any financial outcome.
