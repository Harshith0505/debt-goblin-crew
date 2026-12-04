# Crew edition: design

## Layout
```
app.json                 manifest
assets/icon.png          store icon (rendered from public/favicon.svg)
agents/debt-goblin.json  tool-less agent: tools [], excludedTools ["*"], includeMcpJson false
skills/debt-goblin-finance/SKILL.md
ui/dist/index.mjs        committed single-file ESM bundle (vite.crew.config.ts)
src/crew/                Crew-only code
src/                     original app, unchanged apart from two optional props on App and ErrorBoundary
```

## Data flow
`ledger (browser storage, dgcrew:v1)` -> `derive()` (original engine) -> `buildAgentContext()` (pure, aggregated, sanitised) -> `buildChatMessage()` -> consent dialog in `TalkPanel` (question, `summarizeContext()` card, section checkboxes, disclosures, collapsed exact message) -> "Agree & send" sends the text shown at that moment -> `createChat` (`memoryMode: 'temporary'`) -> `POST /api/chat?ws=1` for the first message -> `ChatEmbed` on the same slot (`debt-goblin-<id>`). Follow-ups (chips, or typed into the embed and routed through `onSend`) send only the question. Fallback: `openDraft()` via the SDK launcher. The same context feeds `buildHauntingReportMarkdown()`, which never leaves the device.

## Decisions
| Decision | Reason | Trade-off |
| --- | --- | --- |
| Reuse the original UI as the page | Keeps financial parity and all features | Large bundle (about 3.9 MB, globe.gl) |
| Ledger stays in browser storage | Engine and storage untouched; no backend or permission needed | The agent cannot read the ledger, so context is pushed by the user |
| Context built from engine outputs, not raw rows | Minimal disclosure, no injection surface | The agent cannot answer merchant-level questions |
| In-page conversation with `createChat` and `ChatEmbed`, first message sent after consent | Keeps the user in the app with the correct agent; the old `openChat` path showed the routed Chat page | Needs `api` `/api/chat` and `chatLaunch`. Previous version user-reported working on 0.14.1; final pass NOT VERIFIED in a host |
| `openChat` draft only as a labelled fallback | Works when `createChat` or `ChatEmbed` is missing | Shows the routed Chat page |
| Wrap the built-in renderers, replace only `ctx.wrapper`; token override in `talk.css` | Readable bubbles in either host theme without replacing the host's rows | Look in a real host NOT VERIFIED |
| Compact context v2 (2,938 bytes, was 6,292), question-only follow-ups | Smaller first message, nothing repeated per turn | Definitions moved into the agent prompt |
| `temporary` memory | No memory read or written for a financial chat | Transcript still kept in Kiro Crew History; follow-up context in a host NOT VERIFIED |
| Tool-less agent (`tools: []`, `excludedTools: ["*"]`, `includeMcpJson: false`) | Host-enforced no-tools instead of prompt-only | Runtime acceptance of `excludedTools` NOT VERIFIED |
| Host isolation (`host-reset.css`) and pane viewport (`viewport.ts`, unit rewrite in `vite.crew.config.ts`) | The host's preflight and pane changed the original's look | Some host `!important` rules cannot be undone (see `docs/PARITY-AUDIT.md`) |
| Stale context blocks every send through `onSend` | `ChatEmbed` has no composer-block prop, but every typed send goes through `onSend` | The embed shows its own delivery notice when a send is refused |
| `onSend` resolves only when the slot is idle | Prevents a second turn while one runs | Polls `GET /api/chat/slots/{key}`; hold in a real host NOT VERIFIED |
| No weekly cron | A gateway cron cannot read the browser-only ledger | Reports are on demand |
| Scoped CSS by PostCSS prefix `.dgcrew-root` | Original CSS targets `:root`, `body` | Build step in `vite.crew.config.ts` |

## Failure handling
Missing `createChat` or `ChatEmbed`: draft fallback. Stale context or a running turn: the send is refused and the text goes back to the composer. Agent unavailable: `useAgentLauncher` returns a reason, the panel shows it and disables the send. Launch failure: error shown, message not echoed. Everything else is the original app.
