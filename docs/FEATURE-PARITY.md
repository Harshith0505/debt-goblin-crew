# Feature parity checklist

**Independent audit (Codex), December 3, 2026, commit `fc2be62`:** core logic parity is based on Git blob comparison against `3ca0730`. Host layout and media behavior can differ; see [tested surfaces](PARITY-AUDIT.md) and [results](TEST-RESULTS.md). Website Grimoire PNG and Goblin Wrapped PNG are inherited; the Crew-specific Report tab generates Markdown locally.

Baseline: original at `3ca0730`. "Status" values: `Imported` means the code and tests are present and pass at baseline. Rows 22 to 25 are Crew-only and are now implemented. Test files are under `src/` next to the module.

Baseline results at import time (historical, Node v22.23.4): `npm run typecheck` pass, `npx vitest run` 51 files / 468 tests pass, `npm run build` pass. Current counts are in `docs/TEST-RESULTS.md`.

| # | Feature | Source files | Test coverage | Status |
| --- | --- | --- | --- | --- |
| 1 | Integer-cent finance engine, strict CSV parse, debit/credit mapping | `src/finance/{csv,parse,types,index}.ts` | `src/finance/*.test.ts` (property tests) | Imported |
| 2 | Duplicate detection, time-aware refund matching, transfers excluded | `src/finance/{dedupe,analysis}.ts` | `src/finance/*.test.ts` | Imported |
| 3 | Categorization and demo (fictional) data | `src/finance/{categorize,demoData}.ts` | `src/finance/*.test.ts` | Imported |
| 4 | Spending-driven mutations with evidence receipts | `src/mutation/*`, `src/ui/{Receipts,CaseFile}.tsx` | `src/mutation/*.test.ts`, UI tests | Imported |
| 5 | Grimoire and Haunting Report share card (no merchants, amounts, dates) | `src/grimoire/*`, `src/ui/HauntingCard.tsx` | `src/grimoire/*.test.ts` | Imported |
| 6 | Living pet simulation (never dies) | `src/pet/index.ts` | `src/pet/*.test.ts` | Imported |
| 7 | Personality dialogue, scare events, Possession Lunge | `src/dialogue/*`, `src/events/index.ts`, `src/ui/{PossessionLunge.tsx,lunge.ts}` | `src/dialogue/*.test.ts`, `src/events/*.test.ts` | Imported |
| 8 | Retro console renderer and sprites | `src/render/*`, `src/ui/{Monitor,PetCanvas,Vitals,room}.*` | `src/render/*.test.ts` | Imported |
| 9 | Parallel Universe what-if (never touches real ledger) | `src/parallel/index.ts`, `src/ui/ParallelView.tsx` | `src/parallel/*.test.ts` | Imported |
| 10 | Exorcism ritual (typed, spoken, palm gesture) | `src/ritual/index.ts`, `src/ui/RitualView.tsx`, `src/interaction/*` | `src/ritual/*.test.ts`, `src/interaction/*.test.ts` | Imported |
| 11 | Optional camera and microphone with consent | `src/interaction/{gesture,speech,voice,audio}.ts`, `src/ui/privacy.ts` | `src/interaction/*.test.ts` | Imported |
| 12 | Haunted Atlas, WebGL globe and Lite map fallback | `src/atlas/{AtlasView,GlobeGL,LiteGlobe,aggregate,gazetteer,projection,scene}.*` | `src/atlas/AtlasView.test.tsx`, `aggregate.test.ts` | Imported |
| 13 | Goblin Wrapped, seven cards, PNG summary | `src/atlas/{Wrapped.tsx,wrappedCalculations.ts}` | `src/atlas/Wrapped.test.tsx` | Imported |
| 14 | Local storage, export JSON, Delete all data, cross-tab coordination | `src/storage/*`, `src/ui/{Recovery,state}.*` | `src/storage/*.test.ts`, UI tests | Imported |
| 15 | Onboarding, quick demo, own CSV import with preview | `src/ui/{Onboarding,forms}.tsx` | UI tests | Imported |
| 16 | Add expense, Ledger filters, location editor | `src/ui/{Views,LocationEditor}.tsx` | UI tests | Imported |
| 17 | Settings: voice, horror intensity, reduced motion, Calm, larger text | `src/ui/{App,Views}.tsx` | UI tests | Imported |
| 18 | Accessibility (focus trap, Escape, landmarks, no fast flashing) | `src/ui/{useFocusTrap,Notices,EscapeFx}.*` | UI tests | Imported |
| 19 | Mini game | `src/ui/MiniGame.tsx` | UI tests | Imported |
| 20 | Third-party license generation | `scripts/gen-licenses.mjs` | `src/licenses.test.ts` | Imported |
| 21 | Release verification and smoke scripts | `scripts/{verify-release,smoke}.mjs` | Playwright, run by hand | Imported; `verify-release` adapted with Crew release checks |
| 22 | Talk to Goblin (Goblin Confessional): consent dialog, iMessage-style `ChatEmbed` conversation, tool-less agent | `src/crew/{TalkPanel,conversation,sdk,context}.ts*`, `talk.css` | `TalkPanel.test.tsx`, `conversation.test.tsx`, `chatFit.test.tsx` | New in the Crew edition |
| 23 | Haunting Report tab (detailed Grimoire-style page, local, Markdown export). The original's shareable Haunting Report card (row 5) is kept separately | `src/crew/{ReportPanel.tsx,report.ts}` | `ReportPanel.test.tsx` | New in the Crew edition |
| 24 | Privacy and consent safeguards for agent access | `src/crew/context.ts`, `TalkPanel.tsx`, `agents/debt-goblin.json` | `context.test.ts`, `crew-evidence.test.ts` | New in the Crew edition |
| 25 | Crew packaging (`app.json`, agents, skills, UI bundle) | n/a | n/a | New in the Crew edition |

Row 1-21 file groups were mapped from the source tree layout and README feature list; per-test-file mapping uses the co-located `*.test.*` convention and was not audited test by test.
