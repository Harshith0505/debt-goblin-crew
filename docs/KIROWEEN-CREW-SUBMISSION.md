# Debt Goblin, Kiro Crew Edition: Kiroween submission notes

## Application name

Debt Goblin, Kiro Crew Edition

## Pitch

A haunted retro creature that mutates with your spending, now a native Kiro Crew app whose agent only sees a summary you read and approve first.

## Public repository

https://github.com/Harshith0505/debt-goblin-crew

## Description

Debt Goblin is a local-first spending game. You load a ledger (fictional demo data or your own CSV), and a pixel creature grows traits such as horns or extra eyes when deterministic rules match your spending. Each trait comes with its evidence. The Crew edition packages the app for Kiro Crew and adds a chat with an agent configured with only the `@kirocrew-core` tool set and instructed to be read-only (host enforcement not verified) and an on-device report.

## Native Crew functionality

- A root `app.json`, an installable page at `/apps/debt-goblin`, a committed UI bundle, a Crew agent (`agents/debt-goblin.json`) and a skill (`skills/debt-goblin-finance/SKILL.md`).
- **Talk to Your Goblin**: shows the exact message that would be shared, discloses provider processing, requires explicit consent, then starts an in-page conversation with the Debt Goblin agent through the SDK (`createChat` and `ChatEmbed`), with a plain-language summary by default and the exact message in an Advanced section. Suggested questions, follow-ups in the same chat, and a clear message when the agent is unavailable. Runtime in Kiro Crew is NOT VERIFIED.
- **Haunting Reports**: a Markdown report in the creature's voice, built on the device from engine outputs, with copy and download.
- Least-privilege permissions (`api` `/api/chat`, `chatLaunch` for the `debt-goblin` agent only), namespaced storage (`dgcrew:v1`), scoped CSS.

How much of this works inside the real Crew host is NOT VERIFIED (see below).

## Usefulness and technical innovation

I wanted a spending tool that people can use without handing over a ledger. The agent never receives transactions. It receives aggregated, engine-calculated numbers, labelled as calculated or hypothetical, inside a fenced block that its prompt calls data. Because imported descriptions are never included, a malicious CSV description has nowhere to land. The numbers come from an integer-cent engine, so the agent explains results and does not calculate them. I make no claim about financial outcomes for anyone.

## How it extends the original

The original web app ([Harshith0505/kiroween](https://github.com/Harshith0505/kiroween), commit `3ca073069bd63a24878d1d59c46112f609180be4`) had no agent and no Crew packaging. This edition adds the manifest, bundle, agent, skill, context builder and sanitiser, consent-gated chat panel, report generator, namespaced storage, a Crew build configuration and the tests listed in `docs/TEST-RESULTS.md`.

## Disclosure of reused components

Most of the code is reused from my earlier project above, same author and MIT licence: all of `src/` apart from `src/crew/` (and two optional props added to `App` and `ErrorBoundary`), `public/` art, scripts, original docs and screenshots, and the original `.kiro` hooks, specs and steering. The engine files are byte-identical to the original (hash-checked in a test). Third-party libraries are in `THIRD_PARTY_NOTICES.md`. Because this app derives from earlier work, whether it is eligible for any prize that requires a newly created app is for the organisers to decide. I do not claim it.

## Actual Kiro usage

I used Kiro to build the Crew edition: reading the KiroCrew SDK docs and source, writing the specs and steering in `.kiro/` (new files are listed in `.kiro/README.md`), and implementing and testing the code. The original project's hooks and specs are in `.kiro/` as imported files. I have no recorded evidence that any hook fired during this work, so I do not claim that. I did not run the app inside Kiro Crew.

## Installation and judge testing

Requires Kiro Crew 0.14.1 or newer (verified from the v0.14.1 source, not run in a Crew host).

```bash
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref feat/debt-goblin-crew
kirocrew app enable debt-goblin
```

Third-party apps must be trusted first. The install command matches the CLI documentation for git URLs and this repository layout (`app.json` at the root, bundle committed) but I have not run it. From a local clone: `npm ci && npm run build && kirocrew app install "$(pwd)"`. Full steps and a result table: `docs/MAC-VERIFICATION.md`.

To test: open Debt Goblin in the sidebar, choose **Load demo data** (fictional), open **Talk to Goblin**, read the message, tick consent, open chat, ask "Why did you grow horns this month?". Then open **Haunting Report**. Use fictional data only.

## Verified features and known limitations

Verified in this sandbox (details and commands in `docs/TEST-RESULTS.md`): typecheck, 499 unit and property tests, production build, smoke test, and standalone browser checks for layout and accessibility basics at two widths.

NOT VERIFIED: install, enable, page mount, agent name resolution, chat handoff and agent behaviour inside Kiro Crew; host handling of tool restrictions; `minKiroCrewVersion`.

Limitations: camera hand tracking is expected to fall back in Crew because MediaPipe WASM is not bundled; the agent cannot see merchants; no weekly scheduled report; large bundle (about 3.9 MB); screenshots come from the standalone build, not from Crew.

## Devpost bonus-prize answer (copy-ready)

> I built Debt Goblin as a Kiro Crew app: a pixel creature that mutates from spending, with an optional agent. The part I care about is that the agent never sees a ledger. Talk to Your Goblin shows the exact message first, needs explicit consent, and sends only aggregated numbers the engine already calculated, labelled as calculated or hypothetical. Transaction descriptions are never included, so an imported CSV cannot inject instructions. The agent is configured with only the `@kirocrew-core` tool set and instructed to be read-only (host enforcement of that is not verified), and the app gives it no route to the data. Haunting Reports are generated on the device and exported as Markdown. The app ships an app.json, a committed UI bundle, an agent, a skill, and only the chat permissions it uses. I used Kiro to read the Crew SDK, write specs and steering, and build and test it: 517 tests pass, plus builds and browser checks. Honest limits: the app is derived from my earlier Debt Goblin web app, which I disclose, and I could not run it inside Kiro Crew in my build environment, so runtime behaviour is unverified. I provide exact install and verification steps for a Mac. I make no claims about users or financial outcomes.

## Short demo script

1. Open Debt Goblin in the Crew sidebar. Say it is a local-first spending game and the data is fictional.
2. Load demo data. Show the creature and one mutation with its evidence receipt.
3. Open Talk to Goblin. Show the exact message, the disclosure, and that the send button is disabled.
4. Tick consent, open the chat, ask "Why did you grow horns this month?".
5. Point out that the context has no merchants, and ask the agent to change a transaction to show it refuses.
6. Open Haunting Report, copy it, download the Markdown.
7. Open Settings and show Export and Delete all data.

Run steps 1 to 6 only after the Mac checks pass. Until then, the same flow can be shown in the standalone build, which has no Talk or Report tabs.

## Screenshot paths

Standalone web build with synthetic demo data. These are **not** Kiro Crew screenshots.

- `docs/screenshots/console-1280x800.png`, `docs/screenshots/console.png`
- `docs/screenshots/standalone-preview/console-1280x800.png`
- `docs/screenshots/standalone-preview/console-390x844.png`
- `docs/screenshots/grimoire.png`, `ritual.png`, `parallel.png`, `atlas.png`, `settings.png`

`docs/screenshots/crew/` does not exist yet. Real Crew screenshots are to be added after the Mac verification.
