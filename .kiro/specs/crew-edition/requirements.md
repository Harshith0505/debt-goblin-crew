# Crew edition: requirements

Debt Goblin, Kiro Crew Edition packages the original Debt Goblin web app (source SHA `3ca073069bd63a24878d1d59c46112f609180be4`) as a native Kiro Crew app and adds an optional, consent-gated agent and an on-device report. Terms: the *engine* is `src/finance`, `src/mutation` and `src/parallel`; the *context* is the aggregated payload built by `src/crew/context.ts`.

## R1 Native Crew packaging
1. WHEN the repository is installed, THE app SHALL provide a root `app.json` using documented fields, with `ui.entry`, one page route `/apps/debt-goblin`, an agent and a skill, all referenced files existing.
2. THE app SHALL request no permissions it does not use (`api` `['/api/chat']` for the embedded chat, `chatLaunch` for the `debt-goblin-` prefix and the `debt-goblin` agent only, `network`, `storage`, `cron` false).
3. THE committed UI bundle SHALL keep host-provided dependencies external and SHALL scope its CSS and storage keys so it does not disturb the host page or the standalone app.

## R2 Original behaviour preserved
1. THE engine files SHALL stay byte-identical to the original at the pinned SHA.
2. ALL original features (ritual, grimoire, parallel universe, atlas, Goblin Wrapped, interaction, settings, export, delete) SHALL work with the agent unavailable.
3. WebGL, camera and microphone fallbacks SHALL behave as in the original.

## R3 Talk to Your Goblin
1. THE app SHALL show the exact message, including the context, before anything is shared.
2. NO agent call SHALL occur before the user gives explicit consent for that exact message; changed content SHALL withdraw consent.
3. THE context SHALL hold aggregated numbers only: no merchants, descriptions, locations, individual transactions or creature name.
4. THE panel SHALL disclose model-provider processing and that deleting the ledger does not delete chat history.
5. WHEN the agent or host is unavailable, THE panel SHALL show a clear message and the rest of the app SHALL keep working.
6. THE panel SHALL show a compact human-readable summary by default, never raw JSON as the primary view, and SHALL keep the exact outgoing message in an expandable Advanced section.
7. WHEN the SDK provides `createChat` and `ChatEmbed`, THE app SHALL start the conversation in-page with the app's own agent `debt-goblin` and show chat bubbles, suggested questions, a message input and a loading state. Otherwise it SHALL fall back to a labelled `openChat` draft.
8. Follow-up questions SHALL use the same conversation slot. WHEN the outgoing context changes after sharing, THE app SHALL show a stale banner, disable its suggested questions and require fresh consent before sharing an updated summary. The embedded composer cannot be blocked (no such prop in v0.14.1), so typed follow-ups use the older summary. This is disclosed in the UI.
9. THE agent SHALL explain only verified calculated values and SHALL distinguish actual spending from hypothetical savings. No responses are simulated by the app.
10. THE agent SHALL be configured with only `@kirocrew-core`, no `allowedTools` or `autoApprove`, and no API to the ledger, and SHALL be instructed to be read-only. Host tool enforcement is NOT VERIFIED, because the contents of `@kirocrew-core` were never inspected.

## R4 Prompt-injection resistance
Imported transaction descriptions SHALL never enter the context. Free text that does (custom category names, engine sentences) SHALL be sanitised. The agent prompt and skill SHALL state that the context is data.

## R5 Haunting Reports
THE app SHALL generate a Markdown report on the device from engine outputs only, deterministic for a given ledger, in the selected personality, with calculated and hypothetical values labelled separately, with copy and download.

## R6 Data control
THE user SHALL be able to export and delete all Crew-edition data. Deletion SHALL remove every key under the `dgcrew:v1` prefix and nothing else.

## R7 Honest evidence
Hooks, agents, integrations and tests SHALL not be described as executed unless a recorded command shows it. Runtime behaviour inside Kiro Crew is NOT VERIFIED until run on a machine with Crew.
