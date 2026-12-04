<div align="center">

# Debt Goblin: Kiro Crew Edition

**Your spending habits have come back to haunt you.**

A pixel creature that mutates from your real spending, now living inside Kiro Crew and able to talk about your numbers, but only the ones you approve.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Kiro Crew 0.14.1+](https://img.shields.io/badge/Kiro%20Crew-0.14.1%2B-8a5cf6)
![React 19](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Tests: 582 passing](https://img.shields.io/badge/tests-582%20passing-3fb950)

[Install in Kiro Crew](#install) · [Original website (live demo)](https://kiroween-lime.vercel.app/) · [Original repository](https://github.com/Harshith0505/kiroween)

<img src="docs/screenshots/chat/empty-1280x800.png" alt="Debt Goblin inside a simulated Kiro Crew host: the possessed creature Mortimer on the console, with the Talk to Goblin Confessional open beside it" width="900">

<sub>**Label:** real Kiro Crew 0.14.1 <code>ChatEmbed</code> and the real app bundle, loaded in a test harness with a mock gateway. The sidebar and top bar are stand-ins, not the Crew dashboard. This is not a native Crew screenshot. Fictional demo data.</sub>

</div>

## What it is

Debt Goblin is a game about spending awareness. You load a ledger (fictional demo data or your own CSV), and a pixel creature grows traits such as extra eyes or tentacles when deterministic rules match your habits. Every trait comes with the transactions that caused it. It is not financial advice and makes no claim about anyone's finances.

This repository is the **Kiro Crew Edition**. It runs the whole Debt Goblin app as a Kiro Crew app and adds two tabs:

- **Talk to Goblin** (the Goblin Confessional): a texting-style conversation with a Crew agent that speaks as your creature. Nothing is sent until you read a summary and press **Agree & send**.
- **Haunting Report**: a detailed report in the creature's voice, generated on your device, with Markdown copy and download.

## Two editions of one product

| | Original Debt Goblin | Kiro Crew Edition (this repo) |
| --- | --- | --- |
| Where | [Live website](https://kiroween-lime.vercel.app/), [repository](https://github.com/Harshith0505/kiroween) | Installed into Kiro Crew |
| Core | Local-first virtual pet, deterministic financial engine, spending-driven mutations, interactive rituals | Same core, same engine files (hash-checked by a test) |
| Extra features | Parallel Universe, Haunted Atlas, Goblin Wrapped, Grimoire and game mechanics, shareable Haunting Report card | All of those are kept, plus: |
| Conversation | None | Goblin Confessional with a native Crew agent, five personalities, consent-gated context, iMessage-inspired UI |
| Reports | Shareable Haunting Report card (no merchants, amounts or dates) | The original card stays in the Grimoire. A separate, detailed **Haunting Report tab** with figures, evidence and labelled what-if savings |
| Packaging | Static site on Vercel | `app.json`, committed UI bundle, agent and skill |

The Crew Edition extends original code written by the same author during the same Kiroween 2026 submission period. Everything outside `src/crew/` is reused, apart from small hooks in `App.tsx`. See [docs/SOURCE-ATTRIBUTION.md](docs/SOURCE-ATTRIBUTION.md). Whether that qualifies for any prize that requires a newly created app is for the organisers to decide; no eligibility is claimed here.

The two editions do not have perfect parity inside a host. Camera hand tracking cannot start in Crew, and the Crew tab row wraps onto a second line. See [Known limitations](#known-limitations).

## Judge quick-start

Requires Kiro Crew `0.14.1` or newer.

```bash
kirocrew --version
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
kirocrew app enable debt-goblin
```

Third-party apps must be trusted before they can be enabled (Settings, Security, Third-party apps, or the trust prompt). Open **Debt Goblin** under Apps in the sidebar, choose **Load demo data** in onboarding, then:

1. Open **Talk to Goblin**, press a suggested question, read the consent dialog, press **Agree & send**.
2. Ask a follow-up. Only your question is sent.
3. Open **Haunting Report**, press **Generate report**, then copy or download the Markdown.

No Crew install? Browse the [screenshots](docs/screenshots/README.md), or try the [original website](https://kiroween-lime.vercel.app/), which has everything except the conversation and the Crew report tab.

## Screenshot gallery

Every image is labelled by what produced it. There are **no screenshots from a native Kiro Crew host** yet; the owner's checklist is in [docs/SCREENSHOT-CHECKLIST.md](docs/SCREENSHOT-CHECKLIST.md). Full index: [docs/screenshots/README.md](docs/screenshots/README.md).

**Real `ChatEmbed` + mock gateway + SYNTHETIC messages** (the app bundle runs inside the real Crew 0.14.1 chat component; every chat message is a fixture marked "SYNTHETIC TEST FIXTURE", none is AI output):

| Consent dialog | Conversation (synthetic) |
| --- | --- |
| <img src="docs/screenshots/chat/consent-1280x800.png" alt="Consent dialog listing the calculated figures and the hypothetical what-if block, with Agree and send" width="440"> | <img src="docs/screenshots/chat/follow-up-1280x800.png" alt="Texting-style chat with grouped bubbles; messages are synthetic fixtures" width="440"> |

**SIMULATED host** (the real bundle in a fake dashboard page with real Tailwind preflight and a 240px fake sidebar):

| Haunting Report (900px pane, full page) | Website parity: Status, simulated Crew vs standalone |
| --- | --- |
| <img src="docs/screenshots/parity/crew-sim-report-full.png" alt="Full Haunting Report: spending overview, mutations with evidence, hypothetical savings" width="300"> | <img src="docs/screenshots/parity/crew-sim-status.png" alt="Status tab in the simulated Crew host" width="270"><br><img src="docs/screenshots/parity/standalone-status.png" alt="Status tab in the standalone web build" width="270"> |

**Standalone web build** (no Crew; same app code):

| Haunted Atlas | Goblin Wrapped (7 cards) |
| --- | --- |
| <img src="docs/screenshots/atlas-1440x900.png" alt="Haunted Atlas globe with fictional hotspots" width="440"> | <img src="docs/screenshots/wrapped-1440x900.png" alt="Goblin Wrapped first card" width="440"> |

<details>
<summary>More views</summary>

Parallel Universe, Grimoire, Ritual, Settings, Inspect and the other tabs are in `docs/screenshots/` (standalone, `1280x800`, `1440x900`, `390x844`) and in `docs/screenshots/parity/` (`crew-sim-<tab>.png` beside `standalone-<tab>.png`). Chat states (typing, scrolled up, retry, long history, three pane sizes) are in `docs/screenshots/chat/`.

</details>

## How it works

1. You load fictional demo data or import a CSV. Money is stored as integer cents.
2. A deterministic engine analyses the ledger (refund matching, duplicates, transfers excluded) and the mutation engine grows traits from rules, each with evidence.
3. The creature simulation, Parallel Universe, Haunted Atlas and Goblin Wrapped all derive from that same engine output.
4. In Crew, the Goblin Confessional builds a small, aggregated summary from those results. You read it, choose which sections to share, and agree. Only then is it sent to the app's own tool-less agent, which explains the numbers in the voice of your creature.
5. The Haunting Report is built on your device from the same results. No model is involved.

## Architecture

### Crew data flow

```mermaid
flowchart LR
  subgraph Browser["Your browser (Kiro Crew page)"]
    L[("Raw ledger<br/>localStorage dgcrew:v1")]
    E["Original shared app<br/>deterministic engine, mutations, creature"]
    I["Crew integration layer<br/>src/crew"]
    C["Consent dialog<br/>read, choose sections, Agree & send"]
    R["Haunting Report<br/>generated locally"]
  end
  A["Native Crew agent debt-goblin<br/>tools: [] , excludedTools: [*]"]
  M["Embedded conversation<br/>ChatEmbed"]
  L --> E --> I
  I --> R
  I -->|"aggregated context only"| C
  C -->|"approved context"| A
  A --> M
  L -. "never sent" .-> A
```

What the source supports:

- The ledger stays in browser storage under `dgcrew:v1` (`src/crew/index.tsx`). The manifest sets `network`, `storage` and `cron` to false.
- The context builder `src/crew/context.ts` copies integer-cent figures from the engine and never includes merchants, descriptions, dates, locations, the creature's name or transaction ids. Free text passes `sanitizeText`. Tests: `context.test.ts`, `context-wire.test.ts` (first message 2,938 bytes on the demo ledger, capped at 3,200).
- Actual results are labelled as calculated. What-if savings are a separate block labelled hypothetical, in the dialog, the context and the report.
- `agents/debt-goblin.json` has `"tools": []`, `"excludedTools": ["*"]` and `"includeMcpJson": false`. `src/crew/package.test.ts` checks this. Whether the host honours `excludedTools` at runtime is not verified.
- Follow-ups send only the question. If your numbers change after sharing, sends are blocked until you share an update.
- The report comes from `src/crew/report.ts` and `ReportPanel.tsx`, run in the page.

### Original engine pipeline

```mermaid
flowchart LR
  T[Transaction input<br/>demo data, CSV, manual] --> F[Financial engine<br/>integer cents, refunds, dedupe]
  F --> S[Spending analysis]
  S --> Mu[Mutation engine<br/>rules with evidence]
  Mu --> P[Creature simulation]
  P --> App[Interactive application]
  F --> PU[Parallel Universe]
  F --> At[Haunted Atlas]
  At --> W[Goblin Wrapped]
  Mu --> PU
```

<details>
<summary>Where each piece lives</summary>

| Piece | Location |
| --- | --- |
| Finance engine | `src/finance/` |
| Mutations | `src/mutation/` |
| Creature simulation | `src/pet/` |
| Parallel Universe | `src/parallel/` |
| Atlas and Wrapped | `src/atlas/` |
| Grimoire and share card | `src/grimoire/`, `src/ui/HauntingCard.tsx` |
| Crew layer | `src/crew/` (context, chat, report, host isolation, viewport) |
| Crew packaging | `app.json`, `agents/`, `skills/`, `assets/`, `ui/dist/index.mjs` |

More: [docs/CREW-ARCHITECTURE.md](docs/CREW-ARCHITECTURE.md), [docs/CHAT-NOTES.md](docs/CHAT-NOTES.md), [docs/PARITY-AUDIT.md](docs/PARITY-AUDIT.md), [docs/GUIDE.md](docs/GUIDE.md).

</details>

## Technology

React 19, TypeScript, Vite 8 (standalone build and a single-file Crew bundle), Vitest and fast-check for tests, Playwright for browser checks, `globe.gl` and three.js for the Atlas. Kiro Crew app SDK (`ChatEmbed`, `createChat`) for the conversation. No backend, no account, no analytics. Notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Built with Kiro

This section lists only what the repository can show. See [.kiro/README.md](.kiro/README.md) for what was imported and what is new.

- **Kiro Web.** The Crew Edition was built in Kiro Web, which coordinated separate planner, coder and reviewer sub-agents. Their transcripts are not stored in this repository.
- **Spec-driven development.** [.kiro/specs/](.kiro/specs/) holds requirements, design and task documents for ten original features and the Crew Edition ([requirements](.kiro/specs/crew-edition/requirements.md), [design](.kiro/specs/crew-edition/design.md), [tasks](.kiro/specs/crew-edition/tasks.md)). Task boxes are ticked only where a recorded passing command exists.
- **Steering files.** [.kiro/steering/](.kiro/steering/) covers product, design and financial integrity, plus Crew files: [crew-financial-integrity](.kiro/steering/crew-financial-integrity.md), [crew-privacy-agent-context](.kiro/steering/crew-privacy-agent-context.md), [crew-sdk-compatibility](.kiro/steering/crew-sdk-compatibility.md), [crew-testing-verification](.kiro/steering/crew-testing-verification.md).
- **Agent hooks.** Four hooks are configured in [.kiro/hooks/](.kiro/hooks/): Grimoire Keeper, Ledger Guardian, Monster Inspector, Secret Exorcist. They were imported from the original project. This repository has no record of a hook running, so none is claimed to have run.
- **Property-based testing.** fast-check is used in 11 test files, for example the finance engine and `src/crew/crew-evidence.test.ts`.
- **Native Crew agent and skill.** [agents/debt-goblin.json](agents/debt-goblin.json) and [skills/debt-goblin-finance/SKILL.md](skills/debt-goblin-finance/SKILL.md).
- **SDK compatibility investigation.** The Kiro Crew 0.14.1 source was read and the findings are in [docs/CREW-ARCHITECTURE.md](docs/CREW-ARCHITECTURE.md) and [docs/CHAT-NOTES.md](docs/CHAT-NOTES.md). The real 0.14.1 Python manifest validator runs inside `npm run verify:release`.
- **Regression and release verification.** [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md) and [docs/RELEASE_VERIFICATION.md](docs/RELEASE_VERIFICATION.md).

No MCP servers or Kiro Powers were used by the shipped app (`includeMcpJson` is false).

### Engineering challenges, with where to look

| Challenge | Evidence |
| --- | --- |
| Financial calculation consistency | Integer cents throughout; engine files byte-identical to the original (`crew-evidence.test.ts`) |
| Refund handling | Time-aware refund matching and netted totals: [RELEASE_VERIFICATION.md](docs/RELEASE_VERIFICATION.md) rows 4 and 5, `src/finance/` tests |
| Cross-tab storage safety | Generation guard and Web Locks for Delete all: [GUIDE.md](docs/GUIDE.md), `src/storage/storage.test.ts` |
| Deterministic mutation logic | No randomness or clock in the demo data or rules; `src/mutation/` tests |
| Atlas reconciliation | Map total plus "without a location" always equals total spending; `src/atlas/aggregate.test.ts` |
| Host stylesheet isolation | Crew dashboard CSS reached into the app: 1,428 computed-style differences before, 0 after in the simulation ([PARITY-AUDIT.md](docs/PARITY-AUDIT.md)) |
| Native chat layout and scrolling | Root cause and fix in [CHAT-NOTES.md](docs/CHAT-NOTES.md); 185 layout checks against the real `ChatEmbed` harness (recorded) |
| Context minimization and consent | `src/crew/context.ts`, `TalkPanel.tsx`; [crew-privacy-agent-context.md](.kiro/steering/crew-privacy-agent-context.md) |

## Privacy and financial integrity

- The ledger stays in your browser. No account, no server, no analytics.
- The agent never receives transactions. It receives aggregated, engine-calculated numbers after you consent, and its prompt treats them as data.
- Calculated results and hypothetical savings are kept apart everywhere. The agent explains numbers and does not compute them.
- Prompt-only rules (stay read-only, never shame) are requests to the model, not enforcement.
- **Kiro Crew keeps the full shared context in its chat History**, even though the embedded chat hides it. Deleting the ledger in Debt Goblin does not remove that history. `temporary` memory means Crew reads and writes no memory for the chat; the transcript is still kept.
- Typed questions and custom category names are sent as written after you consent.
- Use fictional demo data when testing.

## Install

Requires Kiro Crew `0.14.1` or newer and `git`.

**macOS checkout caveat:** The independent audit (Codex, `fc2be62`) found that `src/atlas/Wrapped.tsx` and `src/atlas/wrapped.ts` collide on a case-insensitive volume. This is fixed in the final commit: the calculation module is now `src/atlas/wrappedCalculations.ts`. The caveat applies only to older commits: for those, build in a case-sensitive APFS workspace or on Linux. The final commit was checked on Linux (case-sensitive) only. Real case-insensitive APFS was not available; the Mac commands are in [docs/MAC-VERIFICATION.md](docs/MAC-VERIFICATION.md). The committed Crew bundle needs no build to install.

```bash
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
kirocrew app enable debt-goblin
```

`app.json` is at the repository root and `ui/dist/index.mjs` is committed, so the install needs no build.

**Update.** The install prints the folder it cloned into. Pull there, then update:

```bash
git -C <checkout printed by install> pull
kirocrew app update debt-goblin
```

(This is the 0.14.1 installer's own guidance, from `src/kiro_crew/apps/git_install.py`.) Crew may ask you to re-approve permissions. Force-reload the dashboard afterwards (Cmd+Shift+R).

<details>
<summary>Build from a local clone, standalone preview</summary>

```bash
npm ci && npm run build        # standalone build, then ui/dist/index.mjs
kirocrew app install "$(pwd)"
kirocrew app enable debt-goblin

npm run dev                    # standalone web app
npm run build:web && npm run preview
```

Node.js 22 and npm.

</details>

## Testing and verification

Four kinds of evidence, kept apart:

1. **Automated tests.** Run on the Linux build machine.
2. **Independent audit native observations.** The Codex audit (before remediation) saw a native Crew 0.14.1 install, onboarding, the chat panel opening and the report download, but no signed-in AI reply.
3. **Simulated environments.** A fake dashboard page with the real bundle, and a harness with the real `ChatEmbed` and a mock gateway. Neither is native Crew.
4. **User-reported native runtime.** On Kiro Crew 0.14.1 (Mac) the owner reported that install, enable, page render and real agent replies worked, and that the app is much better. The chat layout fixes of PR #5 have not yet been re-tested by the owner in a real host.

| Check | Recorded earlier (`fc2be62` era) | Final commit `07ec5de` (rerun, Linux) |
| --- | --- | --- |
| `npx vitest run` | 62 files, 582 tests passed | 62 files, 582 tests passed |
| `npm run typecheck`, `npm run build` | PASS | PASS, bundle rebuilt with no diff |
| `npm run verify:release` | 261 PASS, 0 FAIL, 0 SKIP (Codex: 260 PASS, 1 FAIL) | 261 PASS, 0 FAIL, 0 SKIP |
| `npm run browser-checks` | 42 PASS | 42 PASS |
| `npm run chat-layout-checks` | 185 of 185 | 185 of 185 (real `ChatEmbed` harness, mock gateway, synthetic fixtures) |
| `npm run smoke` | PASS | PASS |

The final commit was verified on Linux with a case-sensitive filesystem. No real macOS or case-insensitive APFS run was possible. See [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md).

**Independent audit (Codex), December 3, 2026, commit `fc2be62`, historical and from before remediation:** 582 unit and component tests passed; install, typecheck, build and smoke passed on Node 22.23.5 with case-sensitive APFS; `verify:release` was 260 passed and 1 failed; `browser-checks` were 42 of 42 on a serial rerun; chat layout checks were 185 of 185 with the real `ChatEmbed` and a mocked gateway. Native Crew 0.14.1 install, onboarding, chat panel rendering and the Haunting Report Markdown download passed. A signed-in native AI conversation, follow-up context, stale-context consent and tool restrictions remain pending manual verification.

Details and the independent-audit table: [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md). Mac steps: [docs/MAC-VERIFICATION.md](docs/MAC-VERIFICATION.md). Hackathon requirements check: [docs/SUBMISSION-COMPLIANCE.md](docs/SUBMISSION-COMPLIANCE.md).

## Known limitations

- Not verified in a real Crew host: the final chat layout, contrast and scrolling, follow-up context in a `temporary` chat, the send hold, `excludedTools` at runtime, reply latency.
- Camera hand tracking cannot start in Crew (no MediaPipe WASM path, CSP `connect-src`, Electron denies video). The hold button remains. Other host limits: [docs/PARITY-AUDIT.md](docs/PARITY-AUDIT.md).
- Eight tabs wrap onto a second row under the logo at a 1280px pane.
- Known limitation: at a 1280x800 viewport the first Wrapped card is still clipped by the panel (the Next control sits about 35px below the visible area standalone and about 78px in the Crew simulation). At 1440x900 it fits.
- No scheduled weekly report: a Crew cron cannot read a browser-only ledger.
- The bundle is about 3.9 MB because it embeds the globe renderer.
- Assistant replies are model output and can be wrong. The numbers in them should match the summary you approved.

## Other edition

Original website and repository: [live demo](https://kiroween-lime.vercel.app/), [Harshith0505/kiroween](https://github.com/Harshith0505/kiroween).

## License and acknowledgments

MIT, see [LICENSE](LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Map data is Natural Earth (public domain); the Silkscreen font and other licences are under `public/licenses/`. Built for Kiroween 2026 with Kiro.
