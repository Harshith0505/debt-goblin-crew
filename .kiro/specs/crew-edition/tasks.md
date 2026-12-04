# Crew edition: tasks

Boxes are ticked only where a command in `docs/TEST-RESULTS.md` passed. Items that need Kiro Crew are left open.

- [x] T1 Import source at the pinned SHA, record attribution (`docs/SOURCE-ATTRIBUTION.md`). Acceptance: engine files byte-identical (`src/crew/crew-evidence.test.ts`, parity block).
- [x] T2 Research Crew SDK and manifest, record in `steering/crew-sdk-compatibility.md`. Acceptance: facts cite the KiroCrew repo commit.
- [x] T3 `app.json`, icon, agent, skill. Acceptance: `src/crew/package.test.ts` and the agent/skill block in `crew-evidence.test.ts` pass.
- [x] T4 Crew entry and bundle with externals and scoped CSS. Acceptance: `npm run build:crew` writes `ui/dist/index.mjs`, bundle test passes.
- [x] T5 Context builder and sanitiser. Acceptance: `src/crew/context.test.ts`, injection and property tests pass.
- [x] T6 Talk to Your Goblin with consent. Acceptance: `src/crew/TalkPanel.test.tsx` passes.
- [x] T7 Haunting Reports with Markdown export. Acceptance: report tests pass.
- [x] T8 Storage isolation, export and deletion tests. Acceptance: storage block in `crew-evidence.test.ts`.
- [x] T9 Standalone browser checks (accessibility basics, 390 and 1280 widths). Acceptance: `npm run browser-checks` passes. These test the standalone build, not Crew.
- [ ] T10 Install and enable in Kiro Crew, open the page, run a consented chat with synthetic data. NOT VERIFIED: no Crew runtime in the build sandbox. Steps: `docs/MAC-VERIFICATION.md`.
- [ ] T11 Confirm `minKiroCrewVersion`, `ui.entry` resolution, agent name resolution and host CSP behaviour in Crew. Static part verified from the v0.14.1 source (tag commit 1a3278d9): the 0.14.1 manifest validator accepts `app.json`, `check_min_version` accepts 0.14.1, the bundle imports are all in the host import map, the dashboard CSP allows what the bundle needs. Runtime behaviour in a real host: NOT VERIFIED.
- [x] T12 Audit compatibility with Kiro Crew 0.14.1 and set `minKiroCrewVersion` to 0.14.1 (verified from the v0.14.1 source, see `docs/CREW-ARCHITECTURE.md`). T10 stays NOT VERIFIED.
- [x] T13 In-page Talk to Your Goblin conversation (`createChat`, `ChatEmbed`, readable summary, Advanced section, consent invalidation, stale banner, honesty rule in agent prompt and skill). Acceptance: `npm run typecheck`, `npx vitest run` (57 files, 517 tests) and `npm run build` passed.
- [ ] T14 Run the new conversation in Kiro Crew: agent `debt-goblin` resolves through `createChat`, `ChatEmbed` renders, the renderer matches, replies keep calculated and hypothetical apart. NOT VERIFIED: no Crew runtime. The 0.14.1 Python manifest validator could not run in the sandbox (Python 3.11 dataclass error), so `chatLaunch` was not validated by it. Steps: `docs/MAC-VERIFICATION.md`.
