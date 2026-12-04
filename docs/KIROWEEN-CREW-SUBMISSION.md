# Debt Goblin, Kiro Crew Edition: Kiroween submission notes

**Independent audit (Codex), December 3, 2026, commit `fc2be62` (historical, before remediation):** 582 unit and component tests passed on Node 22.23.5 with case-sensitive APFS. See [TEST-RESULTS.md](TEST-RESULTS.md) and the [Mac checklist](MAC-VERIFICATION.md). The official [Kiroween rules](https://kiroween.devpost.com/rules) distinguish the Crew bonus repository from multiple standalone entries; organizers decide eligibility.

## Application name

Debt Goblin, Kiro Crew Edition

## Pitch

A haunted retro creature that mutates with your spending, as a Kiro Crew app whose tool-less agent only sees a summary you read and approve first.

## Public repository

https://github.com/Harshith0505/debt-goblin-crew

## Description

Debt Goblin is a local-first spending game. You load a ledger (fictional demo data or your own CSV), and a pixel creature grows traits such as horns or extra eyes when deterministic rules match your spending. Each trait comes with its evidence. The Crew edition packages the whole website as a Kiro Crew app and adds two tabs: the Goblin Confessional chat and the Haunting Report.

## Native Crew functionality

- A root `app.json`, a page at `/apps/debt-goblin`, a committed UI bundle, a Crew agent (`agents/debt-goblin.json`) and a skill (`skills/debt-goblin-finance/SKILL.md`).
- **Goblin Confessional** (Talk to Goblin): an iMessage-inspired in-page chat through `createChat` and `ChatEmbed`, with five creature personalities. The first question opens a consent dialog with the readable summary, section choices, disclosures and the exact message. Follow-ups send only the question, sends are blocked when the numbers changed until you share the update, and a second send is held while a reply runs. The chat uses `temporary` memory.
- **Haunting Report**: a Grimoire page built from the original app's components, generated on the device, with Markdown copy and download.
- Least-privilege configuration: `api` `/api/chat`, `chatLaunch` for the `debt-goblin` agent and `temporary` memory only, and an agent with `tools: []`, `excludedTools: ["*"]` and `includeMcpJson: false`.
- Host isolation, so the original look survives the Crew dashboard's stylesheet and pane.

## Evidence

Four kinds, kept apart.

- **Automated tests.** Run on the final commit `07ec5de` on Linux with Node 22.23.4: `npx vitest run` 62 files, 582 tests passed; `npm run typecheck` and `npm run build` clean; `verify:release` 261 PASS, 0 FAIL (includes the real 0.14.1 Python manifest validator); `browser-checks` 42 PASS; `smoke` PASS; `chat-layout-checks` 185 of 185. Details: `docs/TEST-RESULTS.md`.
- **Independent audit's native observations.** The Codex audit (December 3, 2026, `fc2be62`, before remediation) observed a native Crew 0.14.1 install in an isolated profile, onboarding, the chat panel opening and the Haunting Report Markdown download. It did not see a signed-in AI reply.
- **Simulated environments.** A fake Crew dashboard page with the real bundle (all 10 built-in tabs have zero computed-style differences from the website at two pane sizes), and a harness with the real 0.14.1 `ChatEmbed`, a mock gateway and synthetic chat fixtures. Neither is native Crew and no AI reply is simulated.
- **User-reported native runtime.** On Kiro Crew 0.14.1 on a Mac, the owner reported that install, enable, page render and real agent replies worked, and that the app is much better. The chat layout fixes of PR #5 have not yet been re-tested in a real host. Native screenshots do not exist yet (`docs/SCREENSHOT-CHECKLIST.md`).

## Usefulness and technical innovation

I wanted a spending tool that people can use without handing over a ledger. The agent never receives transactions. It receives aggregated, engine-calculated numbers, labelled as calculated or hypothetical, inside a fenced block that its prompt calls data. Imported descriptions are never included, so a malicious CSV description has nowhere to land. The numbers come from an integer-cent engine, so the agent explains results and does not calculate them. I make no claim about financial outcomes for anyone.

## How it extends the original

The original web app ([Harshith0505/kiroween](https://github.com/Harshith0505/kiroween), commit `3ca073069bd63a24878d1d59c46112f609180be4`) had no agent and no Crew packaging. This edition adds the manifest, bundle, agent, skill, context builder and sanitiser, consent-gated chat, report, host isolation and pane viewport, namespaced storage, the Crew build configuration, Crew release checks and the tests listed in `docs/TEST-RESULTS.md`.

## Disclosure of reused components

Most of the code is reused from my earlier project above, same author and MIT licence: all of `src/` apart from `src/crew/` (plus two optional props on `App` and `ErrorBoundary` and the extra-tab hook in `App.tsx`), `public/` art, the scripts (adapted for Crew), original docs and screenshots, and the original `.kiro` hooks, specs and steering. The engine files are byte-identical to the original (hash-checked in a test). The Haunting Report reuses the original Grimoire, receipt, Status and Parallel components. Third-party libraries are in `THIRD_PARTY_NOTICES.md`. Because the app derives from earlier work, whether it is eligible for any prize that requires a newly created app is for the organisers to decide. I do not claim it.

## Actual Kiro usage

I used Kiro to build the Crew edition: reading the KiroCrew 0.14.1 SDK docs and source, writing the specs and steering in `.kiro/` (new files are listed in `.kiro/README.md`), and implementing and testing the code. The original project's hooks and specs are in `.kiro/` as imported files. I have no recorded evidence that any hook fired during this work, so I do not claim that.

## Installation and judge testing

Requires Kiro Crew 0.14.1 or newer.

```bash
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
kirocrew app enable debt-goblin
```

Third-party apps must be trusted first. Update with `git -C <checkout printed by install> pull`, then `kirocrew app update debt-goblin`. Checklist: `docs/MAC-VERIFICATION.md`.

## Devpost bonus-prize answer (copy-ready)

> I turned Debt Goblin, my pixel creature that mutates from your spending, into a native Kiro Crew app. The Goblin Confessional is a texting-style conversation with a Crew agent that speaks as your creature, in one of five personalities. Before anything is sent, a consent dialog shows the readable summary, the sections you can leave out and the exact message. Only aggregated figures are shared, and merchants and transaction descriptions never leave the browser. The agent is configured with no tools and temporary memory. I kept the original website's design and features, and built a stylesheet isolation layer so it looks the same inside Crew. I built it with Kiro Web, using specs, steering files, configured hooks (imported; I have no record that they ran), property-based tests and the real Crew 0.14.1 manifest validator. Evidence, kept apart: automated tests (582 unit tests passed on the final commit); simulated hosts and a real-ChatEmbed harness with synthetic messages; an independent audit's native observations (install, enable, chat panel and report download, no signed-in AI reply); and my own report that install, enable and real agent replies worked on a Mac. I have not re-tested the final chat layout in a real host. The app extends my earlier website, which I disclose.

## Demo script (about 2 minutes)

1. (0:00) Open Debt Goblin in the Crew sidebar. Say it is a local-first spending game and the data is fictional. Load demo data.
2. (0:20) Show the creature and open Inspect to show one mutation with its evidence receipt.
3. (0:40) Open Talk to Goblin and press "What caused my Caffeine Eyes?". Show the consent dialog: summary, section checkboxes, disclosures, the exact message. Press Agree & send.
4. (1:05) Read the reply. Type a follow-up and point out that only the question is sent.
5. (1:25) Add a demo expense, return to the chat, show the "numbers changed" block, and press Update financial context.
6. (1:45) Open Haunting Report, Generate report, scroll, Download Markdown.
7. (2:00) End on Settings: Export and Delete all data, and mention that Kiro Crew History keeps the chat.

Record steps 3 to 5 only after the checklist in `docs/MAC-VERIFICATION.md` passes in the real host. Until then, show the labelled harness captures and say so.

## Screenshot paths

There are no native Kiro Crew screenshots. Index with labels: `docs/screenshots/README.md`. Checklist of real captures to take: `docs/SCREENSHOT-CHECKLIST.md`.

- **REAL `ChatEmbed`, mock gateway, SYNTHETIC messages** (not AI output): `docs/screenshots/chat/` (`empty`, `consent`, `follow-up`, `typing`, `long`, `retry` and more, at 1280x800, 1024x700 and 390x844).
- **SIMULATION** (fake dashboard, SDK stub): `docs/screenshots/parity/crew-sim-*.png` next to `standalone-*.png`; the Haunting Report is `crew-sim-report.png` and `crew-sim-report-full.png`.
- **Standalone web build:** `docs/screenshots/*.png`, `docs/screenshots/standalone-preview/`.
