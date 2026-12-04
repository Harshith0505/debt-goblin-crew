# Test results

Two kinds of evidence, kept apart:

- **Automated and simulated** (this file): commands run in a Linux sandbox. The "Crew host simulation" is a fake dashboard page with the real bundle and an SDK stub. It is not native Kiro Crew.
- **Real Kiro Crew host**: on Kiro Crew 0.14.1 the user reported that install, enable, page render and real agent replies worked, for the version before the final pass. The final pass is NOT VERIFIED in a host. Checklist: `docs/MAC-VERIFICATION.md`.

Source of the original: `Harshith0505/kiroween` at `3ca073069bd63a24878d1d59c46112f609180be4`. Environment: Node v22.23.4, Playwright Chromium (headless), uv 0.13.5 with Python 3.12 for the Kiro Crew 0.14.1 validator.

## Final commit (`release/final-freeze`, source `07ec5de`)

Run in this pass on Linux (case-sensitive filesystem), Node v22.23.4, Playwright Chromium headless. Logs: not committed. The commits after `07ec5de` change documentation only. Real macOS and case-insensitive APFS were not available, so no check below proves the case-collision fix on a Mac.

| Command | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npx vitest run` | PASS: 62 files, 582 tests (engine-parity SHA-256 test in `src/crew/crew-evidence.test.ts`: 11 of 11 PASS) |
| `npm run build` | PASS; `ui/dist/index.mjs` 4,082.97 kB, 998.46 kB gzipped; rebuilt bundle identical to the committed one (`git status` clean) |
| `npm run verify:release` | PASS: 261 PASS, 0 FAIL, 0 SKIP, exit 0. Thresholds unchanged |
| `npm run browser-checks` | PASS: 42 PASS, 0 FAIL (style-diff 10 views at two pane sizes, 0 differences) |
| `npm run smoke` | PASS |
| `npm run chat-layout-checks -- --harness=<dgc-harness-dist>` | PASS: 185 of 185 (real 0.14.1 `ChatEmbed`, mock gateway, synthetic fixtures) |

Notes and limits:

- The first `chat-layout-checks` run was stopped by a 120 second cap at 159 of 161 checks, and the two FAIL lines were the closed browser from that kill, not layout failures. A rerun without the cap finished in about 142 seconds with 185 of 185. No other check was repeated to get a pass.
- `git diff -M fc2be62 -- src/finance src/mutation src/parallel src/pet src/atlas/wrappedCalculations.ts` shows only the rename `src/atlas/wrapped.ts` to `src/atlas/wrappedCalculations.ts` (100% similarity); the test file `wrapped.test.ts` was renamed with a one line import edit.
- `git ls-files | tr A-Z a-z | sort | uniq -d` is empty. A copy of the tracked tree in a scratch directory passed `tsc --noEmit`, `tsc --noEmit --forceConsistentCasingInFileNames` and `vite build`. All on a case-sensitive filesystem.
- Fixes in this pass: console `.topbar` margin-bottom 10px to 4px (the last button row was 4px below the pane at 1280x800 in the Crew simulation only, 852 against 848); Atlas close control measured 27.4 to 27.9 px during the 1.9 second reveal animation and 28x28 at rest, so `verify:release` now waits for the reveal to finish (the cause rests on sampled measurements, since the original check was not seen failing in reruns, and the Codex diff does not name the failing check); Wrapped `.wrapped-card` min-height 520px to 440px, which removes the first-card clipping at 1440x900 (was 17px standalone, 66px in the Crew simulation).
- Known limitation: at 1280x800 the first Wrapped card is still clipped (35px standalone, 78px in the Crew simulation).
- The source changes are also exported as a patch for the original website tree at `3ca0730` (`git apply --check` and apply passed on a scratch export; `tsc --noEmit` passed there). The original repository was not modified.
- Not run: any native Kiro Crew check, any signed-in AI conversation, any case-insensitive filesystem check.

Mac commands for the final commit, on a default (case-insensitive) checkout:

```bash
git ls-files | tr A-Z a-z | sort | uniq -d   # expect no output
npm ci
npx tsc --noEmit
npm run build
npx vitest run
```

## Documentation pass (rerun), historical

In the final documentation pass (docs-only branch `docs/final-presentation`, source identical to `main` at `fc2be62`), these two commands were rerun on Node v22.23.4:

| Command | Result |
| --- | --- |
| `npx vitest run` | PASS: 62 files, 582 tests |
| `npm run typecheck` | PASS: `tsc --noEmit`, no errors |

The other results in this file (`verify:release`, `browser-checks`, `chat-layout-checks`, `smoke`, `build`) were **recorded** in the final development pass and were **not rerun** in the documentation pass. The standalone web screenshots `wrapped-*.png` were recaptured from a fresh standalone build in the documentation pass.

### Recorded results of the final development pass (PR #5 included), not rerun

| Command | Result | Note |
| --- | --- | --- |
| `npx vitest run` | 62 files, 582 tests | Same count as the rerun above |
| `npm run verify:release` | 261 PASS, 0 FAIL, 0 SKIP | Includes the real 0.14.1 Python manifest validator |
| `npm run browser-checks` | 42 PASS | Standalone and simulated host |
| `npm run chat-layout-checks -- --harness=<dir>` | 185 of 185 | Real Kiro Crew 0.14.1 `ChatEmbed`, mock gateway, synthetic fixture messages. Not a native host and not AI output (`docs/CHAT-NOTES.md`) |
| `npm run smoke`, `npm run typecheck` | PASS | |

### Independent audit (Codex)

Historical record, December 3, 2026, run on commit `fc2be620f2760b1b1ed3e3a1c1bfc2ec1f7c6091` (`main`) **before remediation**. Later commits on `release/final-freeze` may change these outcomes. Environment: Node 22.23.5 on case-sensitive APFS, Playwright Chromium 159.0.8154.6. Node 26 exposes Web Locks in the unit environment, so the shared test that assumes Web Locks is absent also fails on that runtime.

| Auditor | Date | Commit | Commands | Result |
| --- | --- | --- | --- | --- |
| Codex (PR #6) | December 3, 2026 | `fc2be62` | `npm ci` | PASS; MediaPipe postinstall copied four files |
| Codex | December 3, 2026 | `fc2be62` | `npm run typecheck` | PASS |
| Codex | December 3, 2026 | `fc2be62` | `npx vitest run` | 582 PASS in 62 files |
| Codex | December 3, 2026 | `fc2be62` | `npm run build` | PASS; the rebuilt Crew ESM matches the committed bundle byte for byte |
| Codex | December 3, 2026 | `fc2be62` | `npm run verify:release` | 260 PASS, 1 FAIL, 0 SKIP; exit 1 (before remediation) |
| Codex | December 3, 2026 | `fc2be62` | `npm run browser-checks` | 42 PASS on serial rerun; the concurrent run was 40 PASS and 2 Atlas comparison failures |
| Codex | December 3, 2026 | `fc2be62` | `npm run smoke` | PASS (standalone Chromium) |
| Codex | December 3, 2026 | `fc2be62` | `npm run chat-layout-checks -- --harness=<dgc-harness-dist>` | 185/185 PASS; upstream v0.14.1 ChatEmbed and CSS, mocked gateway |

Default case-insensitive macOS checkout: typecheck and build failed with TS1149, and the Node 26 run had 570 pass and 12 fail (11 cascading from the casing issue, one Web Locks test assumption). [Native Mac verification](MAC-VERIFICATION.md) is separate.

Native Crew 0.14.1 checks by the auditor: the installed CLI installed the committed package in an isolated profile. The real local gateway accepted individual app trust and enable and mounted onboarding in headless Chromium. Fictional hatching and console rendering passed. The native chat panel opened. The Haunting Report Markdown download passed in the actual gateway dashboard. A signed-in model reply, follow-up context, stale-context consent, tool restrictions, provider history and Electron-specific behavior remain pending manual verification.

The release failure was the last console button row reaching y=804 at 1280x800. The upstream Python manifest check passed. The first simulated-host run reported Atlas style differences at both pane widths under concurrent load. The serial run passed all 42 checks, including both Atlas comparisons. The harness uses a fixed 1.5 second wait before snapshots, so treat this as a load-sensitive parity check and verify equivalent Atlas states on the Mac.

### Original website results (read-only reference, recorded by that repository)

`Harshith0505/kiroween` at `3ca0730` (still the head of its `main` when checked through the GitHub API in this pass). Its own docs record 47 files, 410 tests and `verify:release` 216 PASS, 0 FAIL (`README.md`, `docs/RELEASE_VERIFICATION.md` in that repository). A figure of 471 tests circulated in earlier reports but is not stated in those docs, and the full browser verification was not rerun after the last targeted fix. These numbers are cited, not rerun, and the original repository was not modified.

## Earlier final-pass run (branch `feat/final-polish`, 564 tests; historical)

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
