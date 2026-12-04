# Debt Goblin, Kiro Crew Edition

A haunted retro creature whose mutations come from your spending. This repository packages the Debt Goblin web app as a Kiro Crew app and adds two optional features: **Talk to Your Goblin** (a consent-gated chat with a Kiro Crew agent instructed to be read-only; host tool enforcement is NOT VERIFIED) and **Haunting Reports** (a Markdown summary generated on your device).

It is a game about awareness, not financial advice. This project does not claim any effect on anyone's finances.

> **Runtime status: NOT VERIFIED in Kiro Crew.** The code builds and its tests pass (see [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md)), but this app has not been installed or run inside Kiro Crew. See [docs/MAC-VERIFICATION.md](docs/MAC-VERIFICATION.md) for the exact steps. Screenshots in `docs/screenshots/` come from the standalone web build, not from Crew.

## Attribution

Derived from [Harshith0505/kiroween](https://github.com/Harshith0505/kiroween) at commit `3ca073069bd63a24878d1d59c46112f609180be4` (merge of PR #5). Same author, MIT licensed. Details: [docs/SOURCE-ATTRIBUTION.md](docs/SOURCE-ATTRIBUTION.md). The original repository was only read.

## Requirements

- Kiro Crew `0.14.1` or newer (`minKiroCrewVersion` in `app.json`). The manifest, SDK exports, agent and skill formats and bundle externals were checked against the v0.14.1 source (see [Compatibility with Kiro Crew 0.14.1](docs/CREW-ARCHITECTURE.md#compatibility-with-kiro-crew-0141)). Runtime behaviour in a real host is NOT VERIFIED.
- To build locally: Node.js 22 and npm.

## Install

Check your version first (expect `0.14.1` or newer):

```bash
kirocrew --version
```

From GitHub (use `--ref main` once the compatibility branch is merged; until then use `--ref fix/crew-0.14.1-compat`):

```bash
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
# until merged: kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref fix/crew-0.14.1-compat
```

Third-party apps must be trusted before they can be enabled (Settings, Security, Third-party apps, or the trust prompt). A new install is disabled. Then:

```bash
kirocrew app enable debt-goblin
```

`app.json` is at the repository root and the UI bundle `ui/dist/index.mjs` is committed, so the git install needs no build. These commands were read from the v0.14.1 source and docs and have not been run.

From a local clone:

```bash
git clone https://github.com/Harshith0505/debt-goblin-crew.git && cd debt-goblin-crew
npm ci && npm run build
kirocrew app install "$(pwd)" && kirocrew app enable debt-goblin
```

To update a git-URL install, use the guidance the 0.14.1 installer prints (read from the v0.14.1 source, not executed): for a branch ref, `git -C <checkout> pull`, then `kirocrew app update debt-goblin`; for a tag ref, `git -C <checkout> fetch --depth 1 origin tag <tag>`, `git -C <checkout> checkout <tag>`, then `kirocrew app update debt-goblin`. The install command prints the checkout path. For a local clone, rebuild and run `kirocrew app update debt-goblin --source <dir>`.

Then open Debt Goblin under Apps in the Crew sidebar.

## Try it with fictional data

In onboarding choose **Load demo data**. It loads made-up transactions. Do not import real bank exports while testing. Open **Talk to Goblin**, read the exact message, tick the consent box, then open the chat. Open **Haunting Report** to copy or download the Markdown.

## Standalone preview

```bash
npm ci && npm run dev
npm run build:web && npm run preview
```

## Feature parity with the original

Everything in the original app is kept: ledger and CSV import, integer-cent finance engine, mutations with evidence, living pet, personalities and scare events, Exorcism ritual (typed, spoken, palm gesture), Grimoire, Parallel Universe, Haunted Atlas with WebGL and Lite fallbacks, Goblin Wrapped (seven cards, PNG), export and delete-all. The engine files are byte-identical to the original (checked by hash in `src/crew/crew-evidence.test.ts`). Matrix: [docs/FEATURE-PARITY.md](docs/FEATURE-PARITY.md).

| Added in this edition | Where |
| --- | --- |
| `app.json`, icon, agent, skill | `app.json`, `assets/`, `agents/`, `skills/` |
| Crew page and bundle | `src/crew/index.tsx`, `vite.crew.config.ts`, `ui/dist/index.mjs` |
| Aggregated agent context and sanitiser | `src/crew/context.ts` |
| Talk to Your Goblin panel | `src/crew/TalkPanel.tsx` |
| Haunting Reports | `src/crew/report.ts`, `ReportPanel.tsx` |
| Namespaced storage `dgcrew:v1` | `src/crew/index.tsx` |

## Privacy and permissions

- The ledger stays in your browser storage under `dgcrew:v1`. No account, no server, no analytics.
- `app.json` requests `api` `['/api/chat']` (for the in-app conversation) and `chatLaunch` (slot prefix `debt-goblin-`, agent `debt-goblin`). `network`, `storage` and `cron` are false.
- Nothing reaches the agent until you tick consent on the exact message shown. It holds aggregated numbers only: totals in cents, category totals, health, corruption, mutations with evidence summaries and what-if savings. It never holds merchants, transaction descriptions, locations, individual amounts or dates, or the creature's name.
- Imported descriptions are never sent, so they cannot inject instructions. The agent prompt also says the context is data.
- A model provider processes whatever you share. Deleting the ledger does not delete chat history.
- The agent has `tools: ["@kirocrew-core"]` only, no `allowedTools`, no `autoApprove`, and no API to your ledger. Its read-only behaviour comes from the prompt and from having no way to reach the ledger. Whether the Crew host restricts its tools further is NOT VERIFIED.
- Camera and microphone stay optional and consent-gated, as in the original. Export and Delete all data are in Settings.

## Test results

Last run, recorded in [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md): typecheck PASS, `vitest run` 56 files and 499 tests PASS, build PASS, smoke PASS, standalone browser checks PASS. Kiro Crew runtime checks NOT VERIFIED.

```bash
npm run typecheck
npx vitest run
npm run build
npm run smoke
npm run browser-checks   # needs: npx playwright install chromium
```

## Kiro usage

[.kiro/](.kiro/) holds specs, steering and hooks. [.kiro/README.md](.kiro/README.md) says which files were imported from the original and which are new. Submission write-up: [docs/KIROWEEN-CREW-SUBMISSION.md](docs/KIROWEEN-CREW-SUBMISSION.md).

## Known limitations

- Not run inside Kiro Crew. Install, enable, page mount, agent name resolution, `minKiroCrewVersion` and host CSP behaviour are unverified.
- Camera hand tracking is expected to fall back in Crew, because the MediaPipe WASM files are not part of the single-file bundle. Typed and spoken rituals remain.
- Talk to Your Goblin runs as an in-page conversation (chat bubbles, suggested questions) after you consent. It uses the Kiro Crew chat, so the conversation also stays in Kiro Crew history. If the host lacks the needed SDK parts, the app falls back to opening a draft in the Crew chat. Runtime behaviour is NOT VERIFIED. Typed follow-ups use the last shared summary until you share an updated one. The agent cannot read your ledger and cannot answer merchant-level questions.
- No weekly scheduled report: a Crew cron cannot read the browser-only ledger.
- The bundle is about 3.9 MB because it embeds the globe renderer.
- `npm run verify:release` and `npm run sync-csp` come from the original and reference removed hosting files, so they do not run here.
- Bonus-prize eligibility is for the organisers to judge: this app derives from an earlier project.

## License

MIT, see [LICENSE](LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
