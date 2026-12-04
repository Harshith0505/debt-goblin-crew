# Source attribution

Debt Goblin, Kiro Crew Edition is derived from the original Debt Goblin web app.

| Item | Value |
| --- | --- |
| Original repository | https://github.com/Harshith0505/kiroween |
| Pinned commit | `3ca073069bd63a24878d1d59c46112f609180be4` (merge of PR #5, `fix/final-usability`) |
| Author | Harshith0505 |
| License | MIT (see `LICENSE`) |
| Third-party notices | `THIRD_PARTY_NOTICES.md` and `public/licenses/` (carried over unchanged) |

The original repository was read only. Nothing was pushed to it. When checked through the GitHub API in the documentation pass, its `main` was still `3ca0730`.

Independent audit note (Codex, PR #6): the port used the original repository as a read-only input. Its first project scaffold was committed December 1, 2026. The Crew import and first Crew-specific implementation were committed December 3, during the same submission period. The shared source remains MIT licensed and the native additions are identified separately.

Both editions come from the same author in the same Kiroween 2026 submission period. This repository extends the original code; it is not an independent codebase. The original's shareable Haunting Report card (`src/ui/HauntingCard.tsx`) is kept unchanged; the Crew-only Haunting Report tab (`src/crew/ReportPanel.tsx`) is separate.

## What was imported

`src/`, `public/`, `scripts/`, `docs/` (guide, release verification, screenshots), `.kiro/` (hooks, specs, steering), `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `THIRD_PARTY_NOTICES.md`.

## What was left out on purpose

- `vercel.json`, `amplify.yml`, `deploy/` (Vercel and AWS Amplify hosting config and CSP source). Crew serves the UI bundle, so these do not apply.
- `src/deploy.test.ts`, which tested those hosting files.
- The original `README.md` and `LICENSE`. This repository keeps its own MIT `LICENSE`, whose text was checked as the standard MIT text.
- No `.env*` or `.vercel` files exist in the source at that commit.

`scripts/verify-release.mjs` has since been adapted: its Vercel inputs were replaced by Crew release checks (commit `d01411b`), and `npm run verify:release` passes (see `docs/TEST-RESULTS.md`). `scripts/sync-csp.mjs` still references `vercel.json` and `deploy/csp.txt` and is not used.

## PR #5 content check

PR #5 is `3ca0730 Merge pull request #5 from Harshith0505/fix/final-usability`. Its commits in the source log include:

| PR #5 item | Source commit | Where it lives in this tree |
| --- | --- | --- |
| Seven-card Goblin Wrapped | `4b02950` | `src/atlas/Wrapped.tsx`; test "has seven labelled cards ..." in `src/atlas/Wrapped.test.tsx:33` |
| PNG summary | `4b02950` | `src/atlas/Wrapped.tsx:491-493` (`canvas.toBlob`, `goblin-wrapped-<year>.png`) |
| Accessibility fixes | `51bc41e`, `353a0e7` | focus trap and Escape in confirmations (`src/ui/useFocusTrap.ts`), main landmark, heading order, ritual step focus |
| Camera fixes | `7a28bee` | `src/interaction/gesture.ts` (denied, missing, busy, unsupported, model failure messages) |
| Microphone fix | `405e604` | `src/interaction/speech.ts` |
| Voice fixes | `a774579`, `7bad1b7` | speech synthesis support gating and saved voice selection in Settings |
| Spiderweb theme | `8575cd0` | CSS and UI panels |

## Data attribution

Natural Earth map data and the Silkscreen font keep their original licenses under `public/licenses/`.
