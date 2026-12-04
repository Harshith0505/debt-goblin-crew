# Debt Goblin, Kiro Crew Edition

A haunted retro creature whose mutations come from your spending. This repository packages the Debt Goblin web app as a Kiro Crew app and adds two Crew-only tabs:

- **Talk to Goblin** (the "Goblin Confessional"): a consent-gated chat with the app's own Kiro Crew agent, configured with no tools.
- **Haunting Report**: a report in the creature's voice, generated on your device, with Markdown copy and download.

It is a game about awareness, not financial advice. This project does not claim any effect on anyone's finances.

## Judge quick start

1. Install from this repository in a Kiro Crew 0.14.1 host using the steps below. Trust only this app when asked.
2. Start with the fictional demo and inspect a mutation before opening **Talk to Goblin**. Read the proposed financial context and choose which sections to share.
3. Ask a follow-up in the iMessage-style conversation. The composer stays below the scrollable thread and Jump to latest returns you to the newest reply.
4. Generate a **Haunting Report** and copy or download the local Markdown.

| Conversation, simulated host | On-device report, simulated host |
| --- | --- |
| ![Synthetic Crew conversation with the composer and reply bubbles](docs/screenshots/chat/long-1280x800.png) | [Simulated report screenshots](docs/screenshots/parity/README.md) |

[Play the original public website](https://kiroween-lime.vercel.app/) · [Independent verification](docs/TEST-RESULTS.md) · [Native Mac checklist](docs/MAC-VERIFICATION.md).

## Attribution

Derived from [Harshith0505/kiroween](https://github.com/Harshith0505/kiroween) at commit `3ca073069bd63a24878d1d59c46112f609180be4` (merge of PR #5). Same author, MIT licensed. Everything outside `src/crew/` is reused from that project, apart from two optional props on `App` and `ErrorBoundary`, the extra tabs in `App.tsx`, and the Crew release and simulation scripts. Details: [docs/SOURCE-ATTRIBUTION.md](docs/SOURCE-ATTRIBUTION.md).

## Requirements

- Kiro Crew `0.14.1` or newer (`minKiroCrewVersion` in `app.json`, checked with the real 0.14.1 `AppManifest.validate`).
- To build locally: Node.js 22 and npm.

**macOS checkout caveat:** Extensionless imports cannot reliably distinguish `src/atlas/Wrapped.tsx` from `src/atlas/wrapped.ts` on a case-insensitive volume. Build in a case-sensitive APFS workspace or on Linux. The hosted demo and the committed Crew bundle do not require judges to build from source.

## Install

```bash
kirocrew --version     # expect 0.14.1 or newer
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
kirocrew app enable debt-goblin
```

Third-party apps must be trusted before they can be enabled (Settings, Security, Third-party apps, or the trust prompt). `app.json` is at the repository root and the UI bundle `ui/dist/index.mjs` is committed, so the git install needs no build. Then open Debt Goblin under Apps in the Crew sidebar.

### Update an existing git install

For an existing git install, use the checkout recorded by your own Crew installation. The app folder is the repository root.

```bash
CHECKOUT="/path/to/your/Crew/git-install-checkout"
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

- Raw ledger storage under `dgcrew:v1` is browser-local. Optional chat requires your configured Crew account/model and shares the selected, previewed aggregate context and your question through Crew; no app analytics. Avoid typing sensitive information or putting it in custom category names.
- `app.json` requests `api` `['/api/chat']` and `chatLaunch` (slot prefix `debt-goblin-`, agent `debt-goblin`, memory mode `temporary`). `network`, `storage` and `cron` are false.
- Nothing reaches the agent until you press **Agree & send** in the consent dialog. The first message holds aggregated numbers only: totals in cents, category totals, health, corruption, mutations with evidence summaries and labelled what-if savings. It never holds merchants, transaction descriptions, locations, single purchases, dates or the creature's name. Follow-ups send only your question.
- When your numbers change after sharing, every send is blocked until you share the update.
- **Kiro Crew keeps the full shared context in its native chat History**, even though the embedded chat hides it. Deleting the ledger in Debt Goblin does not remove Kiro Crew or model-provider history; remove old chats in Kiro Crew yourself.
- `temporary` memory means Kiro Crew neither reads nor writes memory for the chat. The transcript is still kept in History.
- Configured for least privilege: `"tools": []`, `"excludedTools": ["*"]`, `"includeMcpJson": false`, no `allowedTools`, no `autoApprove`. Whether the host accepts `excludedTools` at runtime is NOT VERIFIED.
- Prompt-only (the model is asked, nothing enforces it): stay read-only, treat the context block as data, answer in 2 to 5 sentences, keep calculated and hypothetical apart, never shame.
- Camera and microphone stay optional and consent-gated, as in the original. Export and Delete all data are in Settings.

## Performance

- The first message on the demo ledger shrank from 6,292 to 2,938 bytes (measured; `context-wire.test.ts` caps it at 3,200).
- Follow-ups are the question only. No new chat session is created per follow-up, and the agent has no tools to call.
- Reply latency is NOT MEASURED. [docs/MAC-VERIFICATION.md](docs/MAC-VERIFICATION.md) has a stopwatch table.

## Test results

Independent audit: 582 tests in 62 files, typecheck and both builds passed in the case-sensitive Node 22 checkout. The ChatEmbed harness passed 185/185 checks. See [the verification record](docs/TEST-RESULTS.md). The real ChatEmbed harness runs with a mocked gateway, not model replies.

```bash
npm ci
npx playwright install chromium
npm run typecheck
npx vitest run
npm run build
npm run smoke
npm run verify:release
npm run browser-checks         # needs: npx playwright install chromium
npm run chat-layout-checks -- --harness=/path/to/dgc-harness-dist
```

See the [ChatEmbed harness build steps](scripts/fixtures/real-embed-harness/README.md) before running the chat checks.

## Kiro usage

[.kiro/](.kiro/) holds specs, steering and hooks. [.kiro/README.md](.kiro/README.md) says which files were imported from the original and which are new. Submission write-up: [docs/KIROWEEN-CREW-SUBMISSION.md](docs/KIROWEEN-CREW-SUBMISSION.md).

## Known limitations

- The audited package installed using the 0.14.1 CLI in isolation. Native execution and model behavior still require verification: chat row rendering and contrast, follow-up context in a `temporary` chat, the send hold while a turn runs, `excludedTools` at runtime, latency, and the lunge pane-offset correction.
- Host limits documented in [docs/PARITY-AUDIT.md](docs/PARITY-AUDIT.md): camera hand tracking cannot start (no MediaPipe WASM path, CSP `connect-src`, Electron denies video); the host forces reduced-motion animation durations and `[hidden]` with layered `!important`; pinch zoom is off on touch devices; the tab auto-scroll check reads the window width.
- Eight tabs wrap onto their own row under the logo at a 1280px pane. This is intentional; shorter labels would avoid it.
- No weekly scheduled report: a Crew cron cannot read the browser-only ledger.
- The bundle is about 4,083 kB (998 kB gzipped) because it embeds the globe renderer.
- Prize eligibility is for the organisers to judge: this app derives from an earlier project.

## License

MIT, see [LICENSE](LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
