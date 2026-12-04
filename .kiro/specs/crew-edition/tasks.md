# Crew edition: tasks

Boxes are ticked only where a command in `docs/TEST-RESULTS.md` passed, or, for T10 and T14, where the user reported a real Kiro Crew run (labelled as such). Items that need Kiro Crew and have no such report are left open.

- [x] T1 Import source at the pinned SHA, record attribution (`docs/SOURCE-ATTRIBUTION.md`). Acceptance: engine files byte-identical (`src/crew/crew-evidence.test.ts`, parity block).
- [x] T2 Research Crew SDK and manifest, record in `steering/crew-sdk-compatibility.md`. Acceptance: facts cite the KiroCrew repo commit.
- [x] T3 `app.json`, icon, agent, skill. Acceptance: `src/crew/package.test.ts` and the agent/skill block in `crew-evidence.test.ts` pass.
- [x] T4 Crew entry and bundle with externals and scoped CSS. Acceptance: `npm run build:crew` writes `ui/dist/index.mjs`, bundle test passes.
- [x] T5 Context builder and sanitiser. Acceptance: `src/crew/context.test.ts`, injection and property tests pass.
- [x] T6 Talk to Goblin with consent. Acceptance: `src/crew/TalkPanel.test.tsx` passes.
- [x] T7 Haunting Reports with Markdown export. Acceptance: report tests pass.
- [x] T8 Storage isolation, export and deletion tests. Acceptance: storage block in `crew-evidence.test.ts`.
- [x] T9 Standalone browser checks (accessibility basics, 390 and 1280 widths). Acceptance: `npm run browser-checks` passes. These test the standalone build, not Crew.
- [x] T10 Install and enable in Kiro Crew, open the page, run a consented chat with synthetic data. User-reported working on Kiro Crew 0.14.1 for the version before the final pass (not observed in the build sandbox).
- [ ] T11 Confirm `minKiroCrewVersion`, `ui.entry` resolution, agent name resolution and host CSP behaviour in Crew. Static part verified from the v0.14.1 source (tag commit 1a3278d9): the 0.14.1 manifest validator accepts `app.json`, `check_min_version` accepts 0.14.1, the bundle imports are all in the host import map, the dashboard CSP allows what the bundle needs. Runtime behaviour in a real host: NOT VERIFIED.
- [x] T12 Audit compatibility with Kiro Crew 0.14.1 and set `minKiroCrewVersion` to 0.14.1 (verified from the v0.14.1 source, see `docs/CREW-ARCHITECTURE.md`). T10 stays NOT VERIFIED.
- [x] T13 In-page Talk to Goblin conversation (`createChat`, `ChatEmbed`, readable summary, Advanced section, consent invalidation, stale banner, honesty rule in agent prompt and skill). Acceptance: `npm run typecheck`, `npx vitest run` (57 files, 517 tests) and `npm run build` passed.
- [x] T14 Run the conversation in Kiro Crew: agent `debt-goblin` resolves through `createChat`, `ChatEmbed` renders, real replies arrive. User-reported working on 0.14.1 for the version before the final pass.
- [x] T15 Host isolation and pane viewport (`host-reset.css`, `viewport.ts`, `vite.crew.config.ts`). Acceptance: `npm run browser-checks` 42 PASS, 20 style-diff views with 0 differences (simulation).
- [x] T16 Goblin Confessional: consent dialog, compact context (2,938 bytes), question-only follow-ups through `onSend`, stale block, send hold, contextual chips, tool-less agent, `temporary` memory. Acceptance: `npx vitest run` 61 files, 564 tests (recorded at that pass; the current count is 62 files, 582 tests, see `docs/TEST-RESULTS.md`).
- [x] T17 Haunting Report as a Grimoire page from the original components. Acceptance: `ReportPanel.test.tsx` in the same run.
- [x] T18 Crew release checks in `verify:release`, including the real 0.14.1 Python `AppManifest.validate` (uv, Python 3.12); deflake the event-lunge scenarios. Acceptance: 261 PASS, 0 FAIL, 0 SKIP.
- [ ] T19 Run the final pass in Kiro Crew (checklist in `docs/MAC-VERIFICATION.md`). NOT VERIFIED.
- [x] T20 Fix the consent dialog stacking: the dialog is portalled to the app root; checked in the simulation (`docs/screenshots/parity/crew-sim-talk-consent.png`), not in a real host.
- [x] T21 iMessage-style Talk to Goblin chat on the real `ChatEmbed`, layout fixes, conversational agent prompt (PR #5). Acceptance: `npx vitest run` 62 files, 582 tests; `npm run chat-layout-checks` 185 of 185 against the real `ChatEmbed` harness with a mock gateway and synthetic fixtures (recorded, not a native Crew run).
- [ ] T22 Re-test the PR #5 chat in a real Kiro Crew host and capture native screenshots (`docs/SCREENSHOT-CHECKLIST.md`). NOT VERIFIED.

## Independent audit (Codex), December 3, 2026, commit fc2be62

Historical record from PR #6, run before remediation. Separate from the tasks above.

- [x] Clean Node 22 build and 582 tests on case-sensitive APFS; rebuilt ESM matches the committed bundle.
- [x] Tagged upstream ChatEmbed harness built; see [independent results](../../../docs/TEST-RESULTS.md) for outcome and simulation scope.
- [ ] Complete native model reply, follow-up, permission and transcript checks on a signed-in Mac.
- [x] Fix the shared case-colliding filename: `src/atlas/wrapped.ts` and its test renamed to `wrappedCalculations.ts` (commit `b8d70eb`). Verified on Linux only; case-insensitive APFS NOT VERIFIED (commands in `docs/MAC-VERIFICATION.md`).

## Final freeze remediation (release/final-freeze)

- [x] Rename the Wrapped calculation module to `wrappedCalculations.ts`; engine, mutation, parallel and pet files unchanged (`git diff -M fc2be62` shows only the rename).
- [x] Console button row 4px below the viewport in the Crew simulation at 1280x800: `.topbar` margin-bottom 10px to 4px.
- [x] Atlas close control measured 27.4 to 27.9 px during the 1.9s reveal scale animation (real size 28x28): `verify:release` now waits for the reveal to finish. The 28px minimum is unchanged. Not seen failing in a rerun, so the cause rests on sampled measurements.
- [x] Wrapped first card clipped at 1440x900: `.wrapped-card` min-height 520px to 440px.
- [ ] Wrapped first card still clipped at 1280x800 (about 35px standalone, 78px in the Crew simulation). Known limitation, not fixed.
- [x] Final commit `07ec5de` verified on Linux: 582 tests, `verify:release` 261 PASS 0 FAIL, `browser-checks` 42 PASS, `smoke` PASS, `chat-layout-checks` 185 of 185 (`docs/TEST-RESULTS.md`).
- [ ] Real macOS and case-insensitive APFS verification of the final commit. NOT VERIFIED.
