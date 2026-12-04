# Debt Goblin, Kiro Crew Edition: Kiroween submission notes

**Submission evidence, December 3.** This edition derives from the original [Debt Goblin website](https://kiroween-lime.vercel.app/) at `3ca0730`. The original and Crew edition were created during the same submission period. The separate [Crew repository](https://github.com/Harshith0505/debt-goblin-crew) adds native, consent-gated conversational AI and Markdown Haunting Reports. Use the [independent result](TEST-RESULTS.md), and capture native footage only after the [Mac checklist](MAC-VERIFICATION.md). [Official rules](https://kiroween.devpost.com/rules) distinguish the Crew bonus repository from multiple standalone entries; organizers decide eligibility.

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
- **Goblin Confessional** (Talk to Goblin): an in-page chat through `createChat` and `ChatEmbed`. The first question opens a consent dialog with the readable summary, section choices, disclosures and the exact message. Follow-ups send only the question, sends are blocked when the numbers changed until you share the update, and a second send is held while a reply runs. The chat uses `temporary` memory.
- **Haunting Report**: a Grimoire page built from the original app's components, generated on the device, with Markdown copy and download.
- Least-privilege configuration: `api` `/api/chat`, `chatLaunch` for the `debt-goblin` agent and `temporary` memory only, and an agent with `tools: []`, `excludedTools: ["*"]` and `includeMcpJson: false`.
- Host isolation, so the original look survives the Crew dashboard's stylesheet and pane.

## Evidence

- **Real Kiro Crew 0.14.1 host (user-reported, previous version):** install, enable, page render and real agent replies worked.
- **Final pass (automated and simulated only, NOT VERIFIED in a host):** 582 independent unit/component tests on a case-sensitive volume; the manifest and browser verdicts appear in the current results, including a Crew host simulation where all 10 built-in tabs have zero computed-style differences from the website at two pane sizes. Details: `docs/TEST-RESULTS.md`.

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

Third-party apps must be trusted first. Update steps for an existing install and a checklist: `docs/MAC-VERIFICATION.md`.

## Devpost bonus-prize answer (copy-ready)

> I built Debt Goblin as a Kiro Crew app: a pixel creature that mutates from your spending, with an optional agent that never sees the ledger. The Goblin Confessional chat runs inside the app page through createChat and ChatEmbed. Before anything is sent, a consent dialog shows the readable summary, the sections you can leave out, and the exact message. Only aggregated numbers the engine already calculated are shared, labelled as calculated or hypothetical. The automatic summary excludes transaction descriptions. Review custom category labels and the question before sharing; model resistance to instruction-like text was not verified. Follow-ups send just the question, sends stop when your numbers change until you share the update, and the agent is configured with no tools and temporary memory. The chat transcript remains in Crew History. The Haunting Report is generated on the device from the original game's components and exports as Markdown. I also isolated the app from the Crew dashboard's stylesheet so it looks like the website. I used Kiro to read the Crew 0.14.1 source, write specs and steering, and build and test it: 582 independent unit/component tests passed on Node 22 with a case-sensitive checkout. Honest limits: the app is derived from my earlier Debt Goblin web app, which I disclose. An earlier version ran in Kiro Crew with real agent replies, but this final version's new UI has not yet been checked in the real host, and I have not measured reply latency.

## Demo script (about 2 minutes)

1. (0:00) Open Debt Goblin in the Crew sidebar. Say it is a local-first spending game and the data is fictional. Load demo data.
2. (0:20) Show the creature and open Inspect to show one mutation with its evidence receipt.
3. (0:40) Open Talk to Goblin and press "What caused my Caffeine Eyes?". Show the consent dialog: summary, section checkboxes, disclosures, the exact message. Press Agree & send.
4. (1:05) Read the reply. Type a follow-up and point out that only the question is sent.
5. (1:25) Add a demo expense, return to the chat, show the "numbers changed" block, and press Update financial context.
6. (1:45) Open Haunting Report, Generate report, scroll, Download Markdown.
7. (2:00) End on Settings: Export and Delete all data, and mention that Kiro Crew History keeps the chat.

Record steps 3 to 5 only after the checklist in `docs/MAC-VERIFICATION.md` passes in the real host.

## Screenshot paths

**SIMULATION** (a fake Crew dashboard page with the real bundle and an SDK stub, not native Kiro Crew), described in `docs/screenshots/parity/README.md`:

- `docs/screenshots/parity/crew-sim-talk-empty.png` (Talk to Goblin, agent-unavailable fallback state)
- `docs/screenshots/parity/crew-sim-talk-consent.png` (consent dialog; placeholder chat, no assistant messages)
- `docs/screenshots/parity/crew-sim-report.png`, `crew-sim-report-full.png` (Haunting Report)
- `docs/screenshots/parity/crew-sim-<tab>.png` next to `standalone-<tab>.png` for the 10 built-in tabs

Standalone web build: `docs/screenshots/*.png` and `docs/screenshots/standalone-preview/`. Real Crew screenshots go in `docs/screenshots/crew/`, which does not exist yet.
