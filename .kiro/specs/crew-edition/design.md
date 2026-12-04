# Crew edition: design

## Layout
```
app.json                 manifest
assets/icon.png          store icon (rendered from public/favicon.svg)
agents/debt-goblin.json  agent instructed to be read-only, tools ["@kirocrew-core"]
skills/debt-goblin-finance/SKILL.md
ui/dist/index.mjs        committed single-file ESM bundle (vite.crew.config.ts)
src/crew/                Crew-only code
src/                     original app, unchanged apart from two optional props on App and ErrorBoundary
```

## Data flow
`ledger (browser storage, dgcrew:v1)` -> `derive()` (original engine) -> `buildAgentContext()` (pure, aggregated, sanitised) -> `buildChatMessage()` -> shown in `TalkPanel` -> user consent -> `openDraft()` via the SDK launcher. The same context feeds `buildHauntingReportMarkdown()`, which never leaves the device.

## Decisions
| Decision | Reason | Trade-off |
| --- | --- | --- |
| Reuse the original UI as the page | Keeps financial parity and all features | Large bundle (about 3.9 MB, globe.gl) |
| Ledger stays in browser storage | Engine and storage untouched; no backend or permission needed | The agent cannot read the ledger, so context is pushed by the user |
| Context built from engine outputs, not raw rows | Minimal disclosure, no injection surface | The agent cannot answer merchant-level questions |
| Draft handoff (`openDraft`) not automatic send | User reviews the text in chat | Needs host support, otherwise unavailable state |
| No weekly cron | A gateway cron cannot read the browser-only ledger | Reports are on demand |
| Scoped CSS by PostCSS prefix `.dgcrew-root` | Original CSS targets `:root`, `body` | Build step in `vite.crew.config.ts` |

## Failure handling
Agent unavailable: `useAgentLauncher` returns a reason, the panel shows it and disables the send. Launch failure: error shown, message not echoed. Everything else is the original app.
