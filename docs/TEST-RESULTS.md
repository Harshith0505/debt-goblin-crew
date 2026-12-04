# Test results

## Independent audit of main · December 3, 2026

Commit `fc2be620f2760b1b1ed3e3a1c1bfc2ec1f7c6091`. The independently reproduced configuration was Node 22.23.5 on case-sensitive APFS, with Playwright Chromium 159.0.8154.6. Node 26 exposes Web Locks in the unit environment, so the shared test that assumes Web Locks is absent also fails on that runtime.

| Command | Independent result |
| --- | --- |
| `npm ci` | PASS; MediaPipe postinstall copied four files |
| `npm run typecheck` | PASS |
| `npx vitest run` | 582 PASS in 62 files |
| `npm run build` | PASS; the rebuilt Crew ESM matches the committed bundle byte for byte |
| `npm run verify:release` | 260 PASS, 1 FAIL, 0 SKIP; exit 1 |
| `npm run browser-checks` | 42 PASS on serial rerun; concurrent run was 40 PASS / 2 Atlas comparison failures |
| `npm run smoke` | PASS (standalone Chromium) |
| `npm run chat-layout-checks -- --harness=<dgc-harness-dist>` | 185/185 PASS; upstream v0.14.1 ChatEmbed and CSS, mocked gateway |

Default case-insensitive macOS checkout: typecheck/build failed with TS1149 and the Node 26 run had 570 pass / 12 fail (11 cascading from the casing issue, one Web Locks test assumption). [Native Mac verification](MAC-VERIFICATION.md) is separate. The installed Kiro Crew 0.14.1 CLI installed the committed package in an isolated profile. The real local gateway accepted individual app trust and enable and mounted onboarding in headless Chromium. Fictional hatching and console rendering passed. The native chat panel opened. The Haunting Report Markdown download passed in the actual gateway dashboard. A signed-in model reply, provider history and Electron-specific behavior remain unverified.

The release failure was the last console button row reaching y=804 at 1280×800. The upstream Python manifest check passed. The first simulated-host run reported Atlas style differences at both pane widths under concurrent load. The serial run passed all 42 checks, including both Atlas comparisons. The harness uses a fixed 1.5 second wait before snapshots, so treat this as a load-sensitive parity check and verify equivalent Atlas states on the Mac.

The next section preserves historical Kiro evidence; its counts should not be read as results on this commit.

## Historical Kiro verification

Two kinds of evidence, kept apart:

- **Automated and simulated** (this file): commands run in a Linux sandbox. The "Crew host simulation" is a fake dashboard page with the real bundle and an SDK stub. It is not native Kiro Crew.
- **Real Kiro Crew host**: on Kiro Crew 0.14.1 the user reported that install, enable, page render and real agent replies worked, for the version before the final pass. The final pass is NOT VERIFIED in a host. Checklist: `docs/MAC-VERIFICATION.md`.

Source of the original: `Harshith0505/kiroween` at `3ca073069bd63a24878d1d59c46112f609180be4`. Environment: Node v22.23.4, Playwright Chromium (headless), uv 0.13.5 with Python 3.12 for the Kiro Crew 0.14.1 validator.

### Earlier polish run (branch `feat/final-polish`)

| Command | Result | Detail |
| --- | --- | --- |
| `npm run build` | PASS | Standalone build, then `ui/dist/index.mjs`: 3,947 kB, 989 kB gzipped (Vite's report) |
| `npx vitest run` | PASS | 61 files, 564 tests |
| `npm run typecheck` | PASS | `tsc --noEmit`, no errors |
| `npm run verify:release` | PASS | Exit 0: 261 PASS, 0 FAIL, 0 SKIP. Part 1 is the Crew release checks: `app.json` against the 0.14.1 manifest rules in Node, the real 0.14.1 Python `AppManifest.validate()` and `check_min_version()` through `uv run --python 3.12`, the bundle's imports against the host import map, the bundle against the dashboard CSP, and the icon, agent, skill and licence files. Part 2 is the inherited browser regression of the standalone build |
| `npm run browser-checks` | PASS | Exit 0, 42 PASS: 12 standalone checks (accessibility basics and layout at 390x844 and 1280x800), 20 style-diff views (10 tabs at 1280x800 and 900x800 panes, each with zero computed-style differences against the standalone site, down from 1,428 differences before the host-isolation fix) and 10 other Crew-simulation checks (root fills the pane, same globe renderer, share-card PNG download, fixed backdrop pinned while scrolling, no page errors) |
| `npm run smoke` | PASS | Standalone build in Playwright |
| `node scripts/crew-sim-shots.mjs` | Ran, exit 0 | Opt-in screenshots of the Crew-only tabs in the simulation (no assertions). Output: `docs/screenshots/parity/crew-sim-talk-*.png`, `crew-sim-report*.png`. It also measured that the consent dialog sits under the notices strip and possession plate (see `docs/screenshots/parity/README.md`) |

### Inherited flaky checks in `verify:release`

| Checks | Cause | Fix | Evidence |
| --- | --- | --- | --- |
| 8 checks in the lunge and skip-link scenarios | A possessed demo can open with an event lunge: escape-attempt and fake-system-error fire on their own timers. That lunge takes focus and starts the 90 s lunge cooldown, so a scenario that then presses Tab or feeds the pet was testing a random event instead of its own trigger | Harness only (`scripts/verify-release.mjs`, `clearEventLunge`): dismiss any such lunge and move the page clock past the cooldown without firing timers; read the lunge class and animation in one snapshot | The same 8 failures reproduced on the untouched original release in a scratch copy before the fix. After it: 0 FAIL |

## Checklist

| Area | Status | Evidence |
| --- | --- | --- |
| Manifest valid, referenced files exist | PASS | `src/crew/package.test.ts`, real 0.14.1 validator in `verify:release` |
| Bundle exists, host deps external, no second React | PASS | `package.test.ts`, `crew-evidence.test.ts`, `verify:release` |
| Agent config: `tools: []`, `excludedTools: ["*"]`, `includeMcpJson: false` | PASS (config) | `package.test.ts`. Host acceptance of `excludedTools` NOT VERIFIED |
| `temporary` memory in `createChat` and `chatLaunch.memoryModes` | PASS (config and unit) | `package.test.ts`, `sdk.test.ts`. Follow-up context in a real `temporary` chat NOT VERIFIED |
| Consent before any send, exact text sent | PASS | `TalkPanel.test.tsx` |
| Follow-ups are the question only; stale block; send hold while a turn runs | PASS (jsdom, fake SDK) | `TalkPanel.test.tsx`, `conversation.test.tsx`. In a real host NOT VERIFIED |
| Context size 2,938 bytes on the demo ledger (was 6,292), cap 3,200 | PASS | `context-wire.test.ts` |
| Minimal context, injection resistance | PASS | `context.test.ts`, `crew-evidence.test.ts` (property tests) |
| Haunting Report figures, Markdown, copy and download | PASS (jsdom) | `ReportPanel.test.tsx`, `context.test.ts` |
| Host isolation and pane viewport | PASS (simulation) | `hostIsolation.test.ts`, `browser-checks` style diff. In a real host NOT VERIFIED |
| Financial parity with the original | PASS | Engine files byte-identical by SHA-256 (`crew-evidence.test.ts`); original suite passes |
| Storage isolation, export and deletion | PASS | `crew-evidence.test.ts`, `CrewApp.test.tsx`, `src/storage/storage.test.ts` |
| Unavailable agent handling | PASS | `TalkPanel.test.tsx`, `CrewApp.test.tsx`, `crew-sim-talk-empty.png` (simulation) |
| Install, enable, render, agent replies in Kiro Crew | USER-REPORTED (previous version) | User report on 0.14.1 |
| Final-pass UI in Kiro Crew: chat rows and contrast, consent, stale block, send hold, follow-ups, report, lunge pane offset | NOT VERIFIED | `docs/MAC-VERIFICATION.md` |
| Reply latency | NOT MEASURED | Stopwatch table in `docs/MAC-VERIFICATION.md` |
| Camera, microphone, speech on real devices | NOT VERIFIED | Host limits in `docs/PARITY-AUDIT.md` |
| Hooks in `.kiro/hooks` | NOT VERIFIED | Imported from the original, not run here |

## Limits of these tests

The accessibility checks are structural (names, alt text, overflow, focus), not a full audit. Tests of the Crew panels run in jsdom with a fake SDK. The host simulation uses a reduced copy of the dashboard's stylesheet, not the real dashboard bundle, and its SDK stub offers no working chat.

## Earlier runs (historical)

| Branch | Result |
| --- | --- |
| `feat/debt-goblin-crew` | typecheck PASS; 56 files, 499 tests PASS; build PASS; smoke PASS; standalone browser checks 12 of 12 PASS |
| `fix/crew-0.14.1-compat` | typecheck PASS; 56 files, 503 tests PASS; build PASS; smoke PASS; 0.14.1 `AppManifest.validate()` returned `[]` |
| `feat/goblin-conversation` | typecheck PASS; 57 files, 517 tests PASS; build PASS |
