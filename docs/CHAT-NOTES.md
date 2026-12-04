# Talk to Goblin: chat notes (Kiro Crew 0.14.1)

**December 3 independent audit:** the [ChatEmbed harness](../scripts/fixtures/real-embed-harness/README.md) builds the v0.14.1 UI and serves a synthetic transcript through a mocked gateway. Outcome: {185/185 PASS}. It cannot verify model output, real gateway tool enforcement or provider retention.

Findings behind the "Goblin Confessional" chat tab. Host paths are relative to the KiroCrew v0.14.1 source tree. Items
marked NOT VERIFIED were read from source but not run in a real Kiro Crew host.

## SDK pieces used

| Piece | Where (v0.14.1) | How the app uses it |
|---|---|---|
| `ChatEmbedProps` | `website/src/app-sdk/ChatEmbed.tsx` L128-234; docs `docs/app-kit/api-reference.md` L349-363 | `slotKey`, `agent`, `placeholder`, `frameless`, `startAtBottom`, `onSend`, `aboveComposer`, `composerMaxHeight`, `hide`, `renderers` |
| `onSend(message, meta)` | ChatEmbed.tsx L1131-1142, meta type L112-126 | Every typed follow-up goes through our handler, which posts `{message, slot, agent, meta: {sendId}}` to `/api/chat?ws=1` |
| Built-in row renderers | `website/src/app-sdk/messageRenderers.tsx` L815-821 (`assistant`), L766-799 (`user`), `wrapper` L159 | Wrapped per api-reference "Restyling rows" (L366-415): `defaultMessageRenderers` + `resolveRenderer`, only `ctx.wrapper` is replaced |
| `hide` | `chatEmbedHide.ts` L12-28; api-reference "Hiding parts" L417+ | `['header', 'attach', 'toolDetails', 'followUps']`. Stop and the queue strip stay mounted and are styled |
| `useChatLauncher().createChat` | `index.ts` L452-537; api-reference L133-159 | `{slotKey, agent, title, memoryMode: 'temporary'}`, only after consent |
| `useAppApi().get/post` | `scopedApi.ts` L25-43; path matcher L187-202 | `"/api/chat"` also covers `/api/chat/slots/{key}` (segment prefix match), so no new permission |
| `useTheme()` | `index.ts` L284-308 | Not needed: the token override below is unconditional, so the host mode does not matter |

Exports confirmed in `index.ts`: `ChatEmbed` (L645), `ChatEmbedHideKey` type (L647), `ChatMessageList` (L648),
`defaultMessageRenderers`, `mergeRenderers`, `resolveRenderer` (L693-699), `MessageRenderer` and `MessageRenderContext`
types (L700), and `ChatLaunchMemoryMode` (L446). `ChatEmbedSendMeta` and `ChatMessage` are not exported by name.
`src/crew/kirocrew-app-sdk.d.ts` now declares only members that exist in this tag.

### Running state and duplicate sends

- ChatEmbed exposes no running state to the app (no prop or callback). Internally it polls
  `/api/chat/slots/{slot}?limit=200&cursor=1` (`embedIncrementalRead.ts` L35-39) and computes `running` (ChatEmbed.tsx L653).
- The app reads the same slot detail itself: `GET /api/chat/slots/{key}?limit=1`, whose payload carries `running`
  (`src/kiro_crew/dashboard/chat_api/slot_detail.py` L1440-1452). It polls only while a turn it started is in flight,
  every 1.5 s, for at most 5 minutes.
- With `onSend` set, the embed still calls it while a turn runs and labels the button Queue (L1183, L1252). The embed
  ignores a new submit while the previous `onSend` promise is pending (`if (sendMutation.isPending) return`, L1197), and
  that check runs before the draft is cleared (L1210). So our `onSend` resolves only when the turn is idle again, which
  keeps the composer from firing a second turn. A send made while a turn runs that this app started from a chip or from
  the consent dialog is refused: `onSend` rejects, the embed shows its "Delivery not confirmed" notice and puts the text
  back in the composer (L1099-1111), and the app shows its own line saying the goblin is still answering.
- Limits (NOT VERIFIED at runtime): a turn that starts and ends within about 3 s, before a poll sees `running`, is
  treated as finished after three idle reads. If `status` is unavailable, the app cannot detect running and only
  disables its own chips while its own send is pending.

## Scroll and composer problem: root cause (verified against the real ChatEmbed)

Reported on a real Mac with Kiro Crew 0.14.1: the conversation was hard to scroll, the composer was only reachable by
scrolling the outer app panel, and replies were large rectangular boxes.

Root cause, measured in the real-embed harness (see "Verification") with the bundle from before this change:

- talk.css set `margin, padding, border, background, display, min-height, ...: revert-layer` on everything inside
  `.dgc-embed`, to undo the app's element rules and the Crew root reset for the host's DOM. The host's Tailwind
  utilities are **unlayered** in v0.14.1 (`website/src/index.css`: `@tailwind utilities source(none)`, outside any
  `@layer`). From an unlayered rule, `revert-layer` rolls back to the layered styles (preflight), so it also removed
  every Tailwind utility it out-ranked. In the Crew build the selector is `.dgcrew-root :where(.dgc-embed) *`, specificity
  (0,1,0) like a utility, and the app's style tag comes later, so it won.
- Result: the embed root `flex flex-col h-full min-h-0 overflow-hidden` computed to `display: block`. The transcript
  scroller (`.chat-container`, inline `flex: 1; overflow-y: auto`) was no longer a flex item, so it grew to its content
  (2986px for 24 rows) and never scrolled. The root's `overflow: hidden` cut it off, and the composer textarea sat at
  y=3658 in an 800px pane: unreachable. The rows lost their own spacing too, which left our bordered wrappers as the
  only shape.
- A second, smaller cause: `.dgc-talk` had `min-height: 420px` inside a panel body with `overflow: hidden`. Beside the
  console at 1280x800 with the possession plate showing, the panel body is 444px tall and starts at y=433, so the chat
  ended at y=869 in a pane that ends at y=848.

## Fix

- **Host DOM keeps the host's styles.** `vite.crew.config.ts` has a new PostCSS step, `embedGuardCss`. Every rule from
  every app stylesheet except `src/crew/talk.css` (host-reset.css included) gets
  `:not(:where(.dgc-embed *):not(:where(.dgc-above, .dgc-above *)))` on its subject, before any pseudo-element. This adds
  no specificity and changes nothing outside the embed (browser-checks: 0 style differences on all 10 original tabs at
  1280x800 and 900x800). `.dgc-above` is our own `aboveComposer` content, which keeps the app rules. The `revert-layer`
  block is gone. talk.css is the only stylesheet that touches host DOM, through the hooks listed below.
- **Definite height ending at the pane.** `src/crew/chatFit.ts` (`useChatFit`, used by TalkPanel) measures from the
  chat's top to the bottom of the visible `.dgcrew-root` pane (or the window) minus the panel body's bottom padding, and
  publishes `--dgc-fit` and `--dgc-solo`. It re-measures on window resize, on ResizeObserver changes of the pane, the panel
  and the document, and on `.dgcrew-scroll` scroll, and removes everything on unmount. Minimum 240px.
  - Beside the console (above 960px): the talk view's panel body is a flex column with `overflow: hidden`
    (`.panel-body:has(> .view > .xview-talk)`, so other tabs are untouched), and `.dgc-talk` is `flex: 1; min-height: 0;
    max-height: var(--dgc-fit)`. `min-height: 0` runs down the chain: panel body, `.view`, `.xview-talk`, `.dgc-talk`,
    `.dgc-stage`, `.dgc-embed`, embed root.
  - When the chat opens with less than 360px available (1024x700 with the possession plate and two notices: about
    190px with the app scroller at its top), the hook scrolls `.dgcrew-scroll` once, on mount, just far enough to give
    it 360px (or as far as it can). The console stays beside it, with its top scrolled off. It never scrolls again on
    its own.
  - One column (960px and below): `height: var(--dgc-solo)`, the pane height minus the panel head, so with the panel
    scrolled to the pane top (App.tsx `go()` does this for a tab press when the window is 860px or narrower) the header
    and the composer are both on screen.
- **One scroll region.** The embed's `.chat-container`. Suggestions are one horizontally scrolling row, so they cannot
  push the composer down. A short stage (CSS container queries on `.dgc-stage` and `.dgc-talk`) drops the big empty-state
  avatar and the eyebrow and context label in the header. The host's row body (`.chat-message-body`, overflow hidden)
  is set to `overflow: clip`: focus on a hover-row button had scrolled it sideways and cut bubbles at the left.
- **Keyboard.** The scroller is tabIndex -1 in the SDK (`TranscriptScrollShell.tsx` L360). `useFocusableHistory`
  (conversation.tsx) sets it to 0, watching the subtree because it mounts after the first read. PageUp/PageDown work.

## Follow, jump and composer behaviour (read in source, checked in the harness)

- `startAtBottom` sets `followOutput` and `initialPlacement: 'bottom'` on the virtualized list (ChatEmbed.tsx
  L1450-1451) and mounts `JumpToBottomButton` (L1496-1499, `ChatScrollChrome.tsx`), visible when not at the bottom.
  Harness: after a 700px wheel up, the position held through two polls and the pill appeared; clicking it returned to
  the bottom. The pill is restyled via `[data-testid="jump-to-bottom"]`.
- Enter sends, Shift+Enter is a new line, an IME commit Enter does neither (`useComposerDraft.ts` `submitOnEnter`
  L474-490). The textarea grows to `composerMaxHeight` (L254-261); the app passes 120. Send is disabled with an empty
  draft (`ComposerSend`, atoms.tsx L109). While our `onSend` promise is pending the editor is disabled (L1702) and a
  second submit is ignored (L1197); the app's hold keeps that promise pending until the turn is idle.
- Stop replaces Send while the embed sees `running` with an empty draft (L1286). Without the host push channel the
  embed polls every 5 s when idle (`embedPollInterval` L424-432), so Stop can take up to 5 s to appear after a send.
  The app's own status and typing dots come from its own send hold and slot polling, so they show at once.

## SDK and DOM hooks the chat relies on

SDK (documented): `ChatEmbed` props `slotKey`, `agent`, `placeholder` ("Message your goblin..."), `frameless`,
`startAtBottom`, `composerMaxHeight` (120), `hide` (`header`, `attach`, `toolDetails`, `followUps`), `renderers`,
`aboveComposer`, `onSend`; `defaultMessageRenderers` + `resolveRenderer`, wrapping `ctx.wrapper` only; `ctx.messages` and
`ctx.index` for grouping.

Footer: `replyShowsFooter`/`replyTurnStats` (`pages/chat/replyFooter.ts`) decide the footer from `meta.turn_stats` and the
following rows, inside `renderAssistantBubble`, which is not exported; no renderer option or ctx field turns it off
(`forceFooter` only forces it on). The documented `render(m, ctx)` receives the message, so the goblin renderer passes a
copy with `meta.turn_stats` removed: the model, credits and duration line (`[data-testid="turn-stats"]`) is not drawn,
and the same figures sit behind our own "Details" disclosure. The rest of the footer is the host's hover row
(timestamp, Copy), which stays and is moved beside the bubble by CSS. The timestamp there uses the host's own formatter;
`formatTs` itself is not exported in 0.14.1, so the group time labels use `toLocaleTimeString`.

DOM hooks in talk.css (none uses Tailwind class names except where noted):

| Hook | Source | Use |
|---|---|---|
| `.chat-container` | TranscriptScrollShell L362, "stable theming hook" | scroller focus ring, tabindex |
| `.message-bubble` | AssistantMessage L816, UserMessage L794, "stable theming hook" | bubble shape and colour |
| `[data-role="assistant"]`, `[data-role="user"]` | AssistantMessage L807, UserMessage L874 | hover row placement |
| `[data-message-actions]` | UserMessage L1054 | user hover row |
| reply hover row: `[data-role="assistant"] > div:not(.message-bubble):has(> button)` | AssistantMessage L948 | structural; no attribute exists |
| `.chat-message-body`, `[data-chat-scope]` | ChatMessageList L404-406 | `overflow: clip` |
| `[data-composer-editor]` | chat-core/composer/atoms.tsx L45 | pill field, row and wrapper found with `:has()` |
| `button[aria-label="Send message"]` | ChatEmbed L1728 (English i18n string) | round send button |
| `[data-testid^="stop-button"]` | components/chat-input/StopControls.tsx | round stop button |
| `[data-testid="jump-to-bottom"]` | ChatScrollChrome L119 | jump pill |
| `[data-testid="chat-footer"]` with `[role="status"][aria-label]` | pages/chat/ChatFooter.tsx L461, L500 | hidden only while our dots show |

A host that renames these keeps working, unstyled: the layout depends only on the embed root, `.chat-container` and
the app's own boxes.

## Header, typing dots, menu, retry

- Running signal: the embed exposes none. TalkPanel's own `thinking` (its send hold plus its slot poll,
  `GET /api/chat/slots/{key}?limit=1`) drives the status line ("Listening" / "Goblin is thinking...") and the typing
  dots. The dots sit above the composer and are a `role="status"` named "Goblin is thinking...". While they show
  (`.dgc-talk[data-thinking]`), the host's plain Thinking row is hidden; its stop, stall and kill states stay. Once
  reply text streams (`.dgc-msg-streaming`, set by our renderer on a streaming row with text) the dots step aside. They
  are static under `prefers-reduced-motion`, `.app.reduced` and `.app.fx-calm`. A turn started outside this app (another
  tab) shows the host's own row instead.
- Chips fold into one "Suggestions" toggle (`aria-expanded`, `aria-controls`) once a chat exists, and fold again after a
  suggestion is sent.
- One menu button ("Conversation options", `aria-haspopup="menu"`) holds New conversation, Review shared info, Update
  financial context and Sharing preferences. Focus moves to the first item, arrows/Home/End move, Escape and Tab close,
  focus returns to the button (also after a dialog opened from it). A press outside closes it.
- A failed suggestion shows "Retry", which sends the same question once. A failed typed message says it is back in the
  box (the embed restores it, ChatEmbed.tsx L1099-1111).
- Each personality has an accent (`data-personality` on `.dgc-talk`): Sarcastic Accountant `#ecd95c`, Chaotic Goblin
  `#b6ff3b`, Passive-Aggressive Ghost `#9fe8ff`, Dramatic Victorian Demon `#ff8b9a`, Corporate Lich `#b9a3e8`.

## Readability

- The host rows colour text with Tailwind token classes (`text-text`, `bg-card text-card-fg`, `text-muted` ...), mapped
  by `@theme inline` to runtime properties (`website/src/tailwind-theme.css` L79-135) whose values depend on
  `html[data-theme]`. The app is in the same document, so they inherit. With a light host theme the inherited `--text`
  (`#3f3f46`) gave 1.9:1 on the app's dark panel.
- `.dgc-talk` redefines every host token the embed reads with dark values and sets `color-scheme: dark`. Goblin bubbles
  set their own light text tokens; user bubbles repaint `--card`/`--card-fg` and the accent tone tokens.

Measured contrast (WCAG relative luminance):

| Pair | Ratio |
|---|---|
| Goblin text `#efeaf7` on bubble `#231a33` / `#1c1529` | 14.0:1 / 15.0:1 |
| Goblin muted `#b9b0c9` on `#1c1529` | 8.5:1 |
| Accents on the goblin bubble (`#ecd95c`, `#9fe8ff`, `#ff8b9a`, `#b9a3e8`, `#b6ff3b`) | 7.4:1 or more |
| User text `#ffffff` on `#7a3fe0` (lightest gradient stop) / `#5b2bb5` | 5.8:1 / 8.5:1 |
| User links `#e3d6ff` on `#5b2bb5` | 6.2:1 |
| Time labels and Details `#9a91ab` on `#0e0b16` | 6.5:1 |
| Old: light-theme `--text` on our void | 1.9:1 (fails) |

## Verification

The REAL ChatEmbed was used. `scripts/fixtures/real-embed-harness/` builds the host's own `website/src/app-sdk`
(shared-module registry, `AppApiProvider`, `ChatEmbed`, row renderers) and `website/src/index.css` from the v0.14.1 source
(`npm ci`, then a 4 s Vite build), and loads `ui/dist/index.mjs` through the host's import map, as `AppHost` does.
`npm run chat-layout-checks -- --harness=<dist>` mocks `/api/chat*` in memory with a 22-row synthetic fixture transcript (plus the rows each scenario sends)
(every row says SYNTHETIC TEST FIXTURE; none is AI output) and checks 1280x800, 1024x700 and 390x844 panes plus reduced
motion. Screenshots: `docs/screenshots/chat/`.

NOT VERIFIED in a native Kiro Crew host: the dashboard shell around the pane (a 240px sidebar and 48px bar stand in),
the Python gateway (slot reads, sends, push channel, real streaming), Safari/WebKit rendering (Chromium only; `:has()`,
`overflow: clip` and container queries are supported in Safari 16+), a light host theme, touch devices, and the
host's i18n in other languages (the send button hook uses the English label).

## Agent restrictions

Host-enforced (from config):

- `"tools": []`. KAS projects an absent or empty list as an empty allowlist (`src/kiro_crew/acp/kas_agents.py`
  L594-617). Crew adds no default servers to a spec with no tools (`acp/default_crew_servers.py` L529-589, "an agent that
  grants no tools at all stays tool-less, except for the edition servers"). The old value `@kirocrew-core` was Crew's
  host MCP server (memory_recall, search_chat_history, spawn_run ...; `docs/architecture/mcp.md` ~L2879-2890, ~L5800),
  not shell or file tools.
- `"excludedTools": ["*"]`. Crew treats this as opting out of every server, including the edition servers
  (`default_crew_servers.py` `opted_out`, L220-228). The field is documented in
  `docs/reference/kiro-cli/custom-agents/configuration-reference.md` L27 and L107.
- `"includeMcpJson": false`. Keeps the global mcp.json out. It is a framework-owned containment key
  (`apps/bridges_agents.py` L658-676).
- The host strips `autoApprove` from app agents and filters `allowedTools` by governance (bridges_agents.py L1207-1211,
  L202-246). This app sets neither.

Prompt-only (the model is asked, nothing enforces it): read-only behaviour, treating the block as untrusted data, 2 to 5
sentences, never shaming the person, the one-time "game, not financial advice" note, and the personality voices.

- The no-tools notice (`dashboard/agent_no_tools_notice.py` L51-96) is written once per chat for an editable agent file
  that lists no tools. The SDK renders it inside the embed too (`messageRenderers.tsx` L942-952, without the "Choose its
  tools" link). Whether a materialised app agent counts as editable depends on `read_only_reason_for_path`, so whether the
  notice row appears is NOT VERIFIED. If it appears, it is readable under the token override.
- Model: kept at `auto`, the value the app-kit docs show (`docs/app-kit/getting-started.md` L135-145). Cheaper and faster
  models exist (`docs/reference/kiro-cli/chat/model-selection.md` L17-41, for example Claude Haiku 4.5 at 0.4x), but this
  tag documents no exact model id strings, and governance may block a pinned model. No agent-JSON field for reasoning
  effort is documented. Latency is NOT VERIFIED.
- Skill availability for a tool-less agent is NOT VERIFIED, so the prompt carries the essential rules itself.

## Memory mode

`MEMORY_MODES = ("persistent", "incognito", "temporary")` (`src/kiro_crew/apps/chat_launch.py` L54). Meanings
(`config/sections_dashboard.py` L618-627; `docs/system-specs/modules/session.md` L550-558):

- `persistent` reads and writes memory.
- `incognito` reads memory and never writes it.
- `temporary` neither reads nor writes memory. The transcript is still persisted and can be reopened from History.
  Consolidation, lessons, memory injection and the session summary are withheld. The harness's own session record is
  deleted when the provider shuts down.

The app uses `temporary` for both `createChat` and the draft fallback, and `permissions.chatLaunch.memoryModes` is
exactly `["temporary"]`. Follow-ups in the same slot are ordinary sends, and nothing limits a temporary slot to one turn.
After a Kiro Crew restart, whether the agent still has the earlier turns in context is NOT VERIFIED. The prompt makes it
say "not shared" rather than guess, and "Update financial context" re-shares the summary.

## Consent and storage

- No chat is created and nothing is sent until "Agree & send" is pressed in the dialog. The dialog shows the readable
  summary (actual and hypothetical apart), the section checkboxes, the disclosures and the exact text. The click sends
  the text shown at that moment.
- Follow-ups send only the question. When the serialized context's fingerprint differs from the one last shared, every
  send is refused until the person re-consents to the update.
- `dgcrew:v1:talk` stores `{slotKey, sharedHash, opts}` and no figures. The saved game key `dgcrew:v1` is untouched. A
  reopened tab resumes the slot. If the ledger is unchanged (same fingerprint), questions work without a new share.
  Otherwise the stale banner asks for an update. "New conversation" forgets the record. Deleting the ledger does not
  delete the record, but it changes the fingerprint, so the chat turns stale.

## Context size

The first message on the demo fixture (budget $300) was 6292 bytes (v1, pretty JSON plus three preamble lines) and is
now 2938 bytes (v2: compact JSON, cols/rows tables, one preamble line; definitions moved to the agent prompt).
`context-wire.test.ts` pins it at 3200 bytes or less. A follow-up is the question alone. Labels now say what each figure
measures:

- `*_net_cents` are after refunds.
- `evidence_basis` is `gross_purchases_in_period`, `recurring_monthly_estimate`, `discretionary_net_in_period` or
  `budget_left_in_period`.
- `over_category_limit` means per-category limits.
- `recurring_charges_in_ledger` counts across the whole ledger.
