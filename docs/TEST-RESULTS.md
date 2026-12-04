# Test results

Environment: Node v22.23.4, Linux sandbox, Playwright Chromium headless shell 159 (downloaded with `npx playwright install chromium`). Source of the original: `3ca073069bd63a24878d1d59c46112f609180be4`. Every row below comes from a command run in this tree.

## Commands

| Command | Result | Detail |
| --- | --- | --- |
| `npm run typecheck` | PASS | `tsc --noEmit`, no errors |
| `npx vitest run` (timeout 600 s) | PASS | 56 files, 499 tests, about 33 s. Includes the original suite (468 tests at baseline) plus Crew tests |
| `npm run build` | PASS | Standalone build, then Crew bundle `ui/dist/index.mjs` (3,870,083 bytes). Only warning: chunk over 500 kB (globe.gl) |
| `npm run smoke` | PASS | Standalone build, Playwright, 0 console errors, 0 failed requests. Rewrites `docs/screenshots/*.png` |
| `npm run browser-checks` | PASS | 12 of 12 checks at 390x844 and 1280x800 (below). Standalone build only |
| `npm run verify:release` | FAIL (not applicable) | Inherited script reads removed `vercel.json` (`ENOENT`). Not adapted |
| `git -C ../kiroween-src status --short` | PASS | Empty output, HEAD `3ca073069bd63a24878d1d59c46112f609180be4`: original untouched |

## Checklist

| Area | Status | Evidence |
| --- | --- | --- |
| Manifest valid, referenced files exist | PASS | `src/crew/package.test.ts` |
| Production UI bundle exists, host deps external, no second React | PASS | `package.test.ts`, `crew-evidence.test.ts` |
| Agent and skill config shape (host enforcement NOT VERIFIED) | PASS | `package.test.ts`, `crew-evidence.test.ts` |
| SDK compatibility (type declaration, launcher shim) | PASS (static) | `tsc`, `src/crew/CrewApp.test.tsx`. Against the real SDK: NOT VERIFIED |
| Financial parity with the original | PASS | Engine files byte-identical by SHA-256 (`crew-evidence.test.ts`); original suite passes; optional live comparison runs when `../kiroween-src` exists |
| Mutation determinism | PASS | fast-check, `crew-evidence.test.ts` |
| Storage isolation and persistence | PASS | `crew-evidence.test.ts`, `CrewApp.test.tsx` |
| Data export and deletion | PASS | `crew-evidence.test.ts`, `src/storage/storage.test.ts` |
| Consent before agent data sharing | PASS | `TalkPanel.test.tsx` |
| Minimal context sharing | PASS | `context.test.ts`, `crew-evidence.test.ts` |
| Prompt injection via imported descriptions | PASS | `crew-evidence.test.ts` (property tests), `context.test.ts` |
| Read-only agent | PASS (config) | Config tests. Tool-level enforcement by the host: NOT VERIFIED |
| Unavailable agent handling | PASS | `TalkPanel.test.tsx`, `CrewApp.test.tsx` |
| Camera and microphone fallbacks | PASS (standalone only, inherited tests) | `src/interaction/*.test.ts` from the original; unchanged code |
| WebGL fallback | PASS (standalone only, inherited tests) | `src/atlas/AtlasView.test.tsx` from the original; unchanged code |
| Accessibility basics and responsive layout (standalone) | PASS | `npm run browser-checks`: no horizontal overflow, named controls, alt text, lang and title, keyboard focus, at 390 and 1280 wide |
| Property-based tests | PASS | fast-check in the original suite and `crew-evidence.test.ts` |
| Install, enable and open in Kiro Crew | NOT VERIFIED | Crew installer failed in the sandbox (no `openssl`, read-only root). See `docs/MAC-VERIFICATION.md` |
| Consented chat inside Crew, agent behaviour | NOT VERIFIED | Needs Crew and a signed-in Kiro CLI |
| `kirocrew app install ... --ref feat/debt-goblin-crew` | NOT VERIFIED | Layout matches the CLI spec (see `docs/MAC-VERIFICATION.md`). Not executed |
| Hooks in `.kiro/hooks` | NOT VERIFIED | Imported from the original, not run here |

## Standalone browser checks (synthetic demo data)

```
PASS  390x844: creature name input has an accessible label
PASS  390x844: no horizontal page overflow (overflow 0px)
PASS  390x844: every visible control has an accessible name (0 unnamed)
PASS  390x844: images have alt attributes (0 missing)
PASS  390x844: document has lang and title
PASS  390x844: Tab moves keyboard focus onto a control
PASS  1280x800: (same six checks)
```

These checks run the standalone web build. They are not Kiro Crew evidence. Screenshots: `docs/screenshots/*.png` and `docs/screenshots/standalone-preview/`.

## Limits of these tests

The accessibility checks are structural (names, alt text, overflow, focus). They are not a full audit and did not use a screen reader or an automated rule engine such as axe. Tests of the Crew panels run in jsdom with a fake launcher, not the real Crew SDK.

## Compatibility with Kiro Crew 0.14.1 (branch `fix/crew-0.14.1-compat`)

Facts are verified from the v0.14.1 source (tag commit `1a3278d9045a19f6122caecc93103fae1cb0d5ec`), not by running Kiro Crew. Runtime in a Crew host stays NOT VERIFIED.

| Command | Result | Detail |
| --- | --- | --- |
| `npm run typecheck` | PASS | no errors |
| `timeout 600 npx vitest run` | PASS | 56 files, 503 tests (4 new compatibility tests in `src/crew/package.test.ts`), about 32 s |
| `npm run build` | PASS | Standalone build, then `ui/dist/index.mjs` (3,870.08 kB). The rebuilt file is identical to the committed one. Its only imports are `react`, `react/jsx-runtime` and `@kirocrew/app-sdk` |
| `npm run smoke` | PASS | Smoke test passed. Screenshots it rewrote were reverted, not part of this change |
| v0.14.1 `AppManifest.from_dict(app.json).validate()` | PASS | returned `[]`, no "links" warning after the fix. `check_min_version`: minimum 0.14.1 is accepted, a minimum above 0.14.1 is refused |
| `npm run verify:release` | FAIL (not applicable, not rerun) | Inherited script reads removed `vercel.json`. Not adapted |

## In-page goblin conversation (branch `feat/goblin-conversation`)

Facts come from the v0.14.1 source. Runtime in Kiro Crew stays NOT VERIFIED.

| Command | Result | Detail |
| --- | --- | --- |
| `npm run typecheck` | PASS | no errors |
| `npx vitest run` | PASS | 57 files, 517 tests |
| `npm run build` | PASS | Standalone build, then `ui/dist/index.mjs` (3,880.93 kB). The bundle contains `createChat` and `ChatEmbed` detection. Only warning: chunk over 500 kB |
| 0.14.1 Python manifest validator on `app.json` with `chatLaunch` | NOT RUN | The package cannot be imported on the sandbox's Python 3.11 (dataclass `mappingproxy` error). Prefix and agent rules were read from `app_chat_launch.py`, and `src/crew/package.test.ts` checks the shape |
| `npm run smoke`, `npm run browser-checks` | NOT RUN | Not rerun for this change. Results above are from the earlier tree |
| Talk to Your Goblin in a Kiro Crew host (`createChat`, `ChatEmbed`, agent selection, renderer, follow-ups) | NOT VERIFIED | No Crew runtime in the sandbox. See `docs/MAC-VERIFICATION.md` |
