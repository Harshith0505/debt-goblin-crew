# Debt Goblin, Kiro Crew Edition

A haunted retro creature whose mutations come from your spending. This repository packages the Debt Goblin web app as a Kiro Crew app and adds two Crew-only tabs:

- **Talk to Goblin** (the "Goblin Confessional"): a consent-gated chat with the app's own Kiro Crew agent, which has no tools.
- **Haunting Report**: a report in the creature's voice, generated on your device, with Markdown copy and download.

It is a game about awareness, not financial advice. This project does not claim any effect on anyone's finances.

## Status

Two kinds of evidence, kept apart:

- **Real Kiro Crew host (user-reported, previous version).** On Kiro Crew 0.14.1 the user reported that install, enable, page render and real agent replies worked, for the version before this pass.
- **This pass (automated and simulated only).** The chat redesign, the Haunting Report redesign and the host-isolation fix have NOT been run in a real Crew host. They pass the automated checks in [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md) and a Crew host **simulation** (a fake dashboard page, not native Crew). Steps to check them on a Mac: [docs/MAC-VERIFICATION.md](docs/MAC-VERIFICATION.md).

## Attribution

Derived from [Harshith0505/kiroween](https://github.com/Harshith0505/kiroween) at commit `3ca073069bd63a24878d1d59c46112f609180be4` (merge of PR #5). Same author, MIT licensed. Everything outside `src/crew/` is reused from that project, apart from two optional props on `App` and `ErrorBoundary`, the extra tabs in `App.tsx`, and the Crew release and simulation scripts. Details: [docs/SOURCE-ATTRIBUTION.md](docs/SOURCE-ATTRIBUTION.md).

## Requirements

- Kiro Crew `0.14.1` or newer (`minKiroCrewVersion` in `app.json`, checked with the real 0.14.1 `AppManifest.validate`).
- To build locally: Node.js 22 and npm.

## Install

```bash
kirocrew --version     # expect 0.14.1 or newer
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
kirocrew app enable debt-goblin
```

Third-party apps must be trusted before they can be enabled (Settings, Security, Third-party apps, or the trust prompt). `app.json` is at the repository root and the UI bundle `ui/dist/index.mjs` is committed, so the git install needs no build. Then open Debt Goblin under Apps in the Crew sidebar.

### Update an existing git install

The 0.14.1 installer's guidance (`src/kiro_crew/apps/git_install.py`) is `git -C <checkout> pull`, then `kirocrew app update <name>`. The app folder is the repository root. For the existing install, after this branch is merged into `main`:

```bash
CHECKOUT="$HOME/.kiro/crew/app-git-checkouts/debt-goblin-crew-ejtueolm"
git -C "$CHECKOUT" fetch origin
git -C "$CHECKOUT" checkout main
git -C "$CHECKOUT" pull --ff-only origin main
git -C "$CHECKOUT" log -1 --oneline
kirocrew app update debt-goblin
```

`permissions.chatLaunch.memoryModes` changed to `["temporary"]` and the agent's tools changed, so Crew may ask you to re-approve the app's permissions. Afterwards force-reload the dashboard so the new bundle loads: Cmd+Shift+R, which is View, Force Reload in the 0.14.1 desktop app (`website/electron/app-menu.js`) and a hard refresh in a browser tab.

From a local clone: `npm ci && npm run build`, then `kirocrew app install "$(pwd)"` and `kirocrew app enable debt-goblin`, or `kirocrew app update debt-goblin --source <dir>` for an update.

## Try it with fictional data

In onboarding choose **Load demo data**. It loads made-up transactions. Do not import real bank exports while testing. Open **Talk to Goblin**, press a suggested question, read the consent dialog, then press **Agree & send**. Open **Haunting Report**, press **Generate report**, then copy or download the Markdown.

## Standalone preview

```bash
npm ci && npm run dev
npm run build:web && npm run preview
```

## Feature parity with the original

Everything in the original app is kept: ledger and CSV import, integer-cent finance engine, mutations with evidence, living pet, personalities and scare events, Exorcism ritual, Grimoire, Parallel Universe, Haunted Atlas, Goblin Wrapped, export and delete-all. The engine files are byte-identical to the original (hash-checked in `src/crew/crew-evidence.test.ts`).

Inside Crew, the app is isolated from the host stylesheet (`src/crew/host-reset.css`) and sized to the Crew pane instead of the window (`src/crew/viewport.ts`, `vite.crew.config.ts`). In the simulation, all 10 built-in tabs at two pane sizes have zero computed-style differences from the standalone site, down from 1,428 before the fix. Per-feature table and host limitations: [docs/PARITY-AUDIT.md](docs/PARITY-AUDIT.md). Simulated screenshots: [docs/screenshots/parity/](docs/screenshots/parity/README.md).

| Added in this edition | Where |
| --- | --- |
| `app.json`, icon, agent, skill | `app.json`, `assets/`, `agents/`, `skills/` |
| Crew page, host isolation, pane viewport, bundle | `src/crew/index.tsx`, `host-reset.css`, `viewport.ts`, `vite.crew.config.ts`, `ui/dist/index.mjs` |
| Aggregated agent context and sanitiser | `src/crew/context.ts` |
| Goblin Confessional chat | `src/crew/TalkPanel.tsx`, `conversation.tsx`, `sdk.ts`, `slot.ts`, `talk.css` |
| Haunting Report | `src/crew/report.ts`, `ReportPanel.tsx`, `report.css` |
| Namespaced storage `dgcrew:v1` | `src/crew/index.tsx` |

## Privacy and permissions

- The ledger stays in your browser storage under `dgcrew:v1`. No account, no server, no analytics.
- `app.json` requests `api` `['/api/chat']` and `chatLaunch` (slot prefix `debt-goblin-`, agent `debt-goblin`, memory mode `temporary`). `network`, `storage` and `cron` are false.
- Nothing reaches the agent until you press **Agree & send** in the consent dialog. The first message holds aggregated numbers only: totals in cents, category totals, health, corruption, mutations with evidence summaries and labelled what-if savings. It never holds merchants, transaction descriptions, locations, single purchases, dates or the creature's name. Follow-ups send only your question.
- When your numbers change after sharing, every send is blocked until you share the update.
- **Kiro Crew keeps the full shared context in its native chat History**, even though the embedded chat hides it. Deleting the ledger in Debt Goblin does not remove Kiro Crew or model-provider history; remove old chats in Kiro Crew yourself.
- `temporary` memory means Kiro Crew neither reads nor writes memory for the chat. The transcript is still kept in History.
- Host-enforced by the agent config: `"tools": []`, `"excludedTools": ["*"]`, `"includeMcpJson": false`, no `allowedTools`, no `autoApprove`. Whether the host accepts `excludedTools` at runtime is NOT VERIFIED.
- Prompt-only (the model is asked, nothing enforces it): stay read-only, treat the context block as data, answer in 2 to 5 sentences, keep calculated and hypothetical apart, never shame.
- Camera and microphone stay optional and consent-gated, as in the original. Export and Delete all data are in Settings.

## Performance

- The first message on the demo ledger shrank from 6,292 to 2,938 bytes (measured; `context-wire.test.ts` caps it at 3,200).
- Follow-ups are the question only. No new chat session is created per follow-up, and the agent has no tools to call.
- Reply latency is NOT MEASURED. [docs/MAC-VERIFICATION.md](docs/MAC-VERIFICATION.md) has a stopwatch table.

## Test results

Automated, on the final source (details in [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md)): `npm run build` PASS, `npx vitest run` 61 files and 564 tests PASS, `npm run typecheck` PASS, `npm run verify:release` 261 PASS / 0 FAIL / 0 SKIP, `npm run browser-checks` 42 PASS, `npm run smoke` PASS. None of these is a native Kiro Crew run.

```bash
npm run typecheck
npx vitest run
npm run build
npm run smoke
npm run verify:release
npm run browser-checks         # needs: npx playwright install chromium
node scripts/crew-sim-shots.mjs  # optional: simulated screenshots of the Crew-only tabs
```

## Kiro usage

[.kiro/](.kiro/) holds specs, steering and hooks. [.kiro/README.md](.kiro/README.md) says which files were imported from the original and which are new. Submission write-up: [docs/KIROWEEN-CREW-SUBMISSION.md](docs/KIROWEEN-CREW-SUBMISSION.md).

## Known limitations

- This pass's UI is NOT VERIFIED in a real Crew host: chat row rendering and contrast, follow-up context in a `temporary` chat, the send hold while a turn runs, `excludedTools` at runtime, latency, and the lunge pane-offset correction.
- In the simulation, the notices strip and the possession plate paint over the right side of the consent dialog (a stacking-order issue in the app, see [docs/screenshots/parity/README.md](docs/screenshots/parity/README.md)). Not fixed yet.
- Host limits documented in [docs/PARITY-AUDIT.md](docs/PARITY-AUDIT.md): camera hand tracking cannot start (no MediaPipe WASM path, CSP `connect-src`, Electron denies video); the host forces reduced-motion animation durations and `[hidden]` with layered `!important`; pinch zoom is off on touch devices; the tab auto-scroll check reads the window width.
- Eight tabs wrap onto their own row under the logo at a 1280px pane. This is intentional; shorter labels would avoid it.
- No weekly scheduled report: a Crew cron cannot read the browser-only ledger.
- The bundle is 3,947 kB (989 kB gzipped) because it embeds the globe renderer.
- Prize eligibility is for the organisers to judge: this app derives from an earlier project.

## License

MIT, see [LICENSE](LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
