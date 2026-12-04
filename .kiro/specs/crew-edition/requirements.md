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
4. THE panel SHALL disclose model-provider processing, that the full shared context stays in Kiro Crew's native History, and that deleting the ledger does not delete Kiro Crew or provider history.
5. WHEN the agent or host is unavailable, THE panel SHALL show a clear message and the rest of the app SHALL keep working.
6. THE first question SHALL open a consent dialog showing the question, a human-readable summary, section checkboxes, the disclosures and the exact outgoing message in a collapsed section. Only "Agree & send" SHALL send, and it SHALL send the text shown at that moment.
7. WHEN the SDK provides `createChat` and `ChatEmbed`, THE app SHALL start the conversation in-page with the app's own agent `debt-goblin` in `temporary` memory mode and show chat bubbles, contextual suggested questions, a message input and a running state. Otherwise it SHALL fall back to a labelled `openChat` draft.
8. Follow-up questions SHALL use the same conversation slot and SHALL send only the question. WHEN the outgoing context changes after sharing, THE app SHALL refuse every send (chips and typed sends through `onSend`) until the user consents to an update. WHILE a turn the app started is running, THE app SHALL not start another. A New conversation action SHALL forget the slot.
9. THE agent SHALL explain only verified calculated values and SHALL distinguish actual spending from hypothetical savings. No responses are simulated by the app.
10. THE agent SHALL have no tools (`tools: []`, `excludedTools: ["*"]`, `includeMcpJson: false`), no `allowedTools` or `autoApprove`, and no API to the ledger, and SHALL be instructed to be read-only. Runtime acceptance of `excludedTools` by the host is NOT VERIFIED.

## R4 Prompt-injection resistance
Imported transaction descriptions SHALL never enter the context. Free text that does (custom category names, engine sentences) SHALL be sanitised. The agent prompt and skill SHALL state that the context is data.

## R5 Haunting Reports
THE app SHALL generate a report on the device from engine outputs only, shown as a Grimoire page built from the original components and exportable as Markdown, deterministic for a given ledger, in the selected personality, with calculated and hypothetical values labelled separately, with copy and download.

## R6 Data control
THE user SHALL be able to export and delete all Crew-edition data. Deletion SHALL remove every key under the `dgcrew:v1` prefix and nothing else.

## R7 Honest evidence
Hooks, agents, integrations and tests SHALL not be described as executed unless a recorded command shows it. Automated or simulated results SHALL be kept apart from real-host results. Runtime behaviour inside Kiro Crew is NOT VERIFIED until run on a machine with Crew; the previous version was user-reported working on 0.14.1.
