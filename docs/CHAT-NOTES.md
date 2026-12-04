# Talk to Goblin: chat notes (Kiro Crew 0.14.1)

Findings behind the "Goblin Confessional" chat tab. Host paths are relative to the KiroCrew v0.14.1 source tree. Items
marked NOT VERIFIED were read from source but not run in a real Kiro Crew host.

## SDK pieces used

| Piece | Where (v0.14.1) | How the app uses it |
|---|---|---|
| `ChatEmbedProps` | `website/src/app-sdk/ChatEmbed.tsx` L128-234; docs `docs/app-kit/api-reference.md` L349-363 | `slotKey`, `agent`, `placeholder`, `frameless`, `startAtBottom`, `onSend`, `aboveComposer`, `composerMaxHeight`, `hide`, `renderers` |
| `onSend(message, meta)` | ChatEmbed.tsx L1131-1142, meta type L112-126 | Every typed follow-up goes through our handler, which posts `{message, slot, agent, meta: {sendId}}` to `/api/chat?ws=1` |
| Built-in row renderers | `website/src/app-sdk/messageRenderers.tsx` L815-821 (`assistant`), L766-799 (`user`), `wrapper` L159 | Wrapped per api-reference "Restyling rows" (L366-415): `defaultMessageRenderers` + `resolveRenderer`, only `ctx.wrapper` is replaced |
| `hide` | `chatEmbedHide.ts` L12-28; api-reference "Hiding parts" L417+ | `['header', 'attach', 'toolDetails', 'followUps']`. Stop and the queue strip stay mounted |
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

## Dark text: root cause and fix

- The host rows colour text with Tailwind token classes. The assistant bubble is `text-text` with no background
  (`website/src/pages/chat/AssistantMessage.tsx` L816). The user bubble is `bg-card text-card-fg`
  (`pages/chat/UserMessage.tsx` L794). The embed chrome uses `text-muted`, `bg-bg-elevated` and `border-border`.
- `@theme inline` maps them to the runtime properties (`website/src/tailwind-theme.css` L79-135: `--color-text: var(--text)`
  and so on). Their values are in `website/src/styles/design-tokens.css`: dark L244-252, light L270-278. They are
  selected by `html[data-theme]` (`hooks/useTheme.tsx` L221-224). The app is mounted in the same document, with no
  iframe or shadow DOM (`components/AppHost.tsx` L1-12), so these properties inherit into the app.
- This app's stylesheet defines its own `--bg` (`src/ui/styles.css` L81) as near-black. With a light host theme, the
  inherited `--text` is `#3f3f46`, which gives 1.93:1 on our `#07060b` and 1.78:1 on the panel.
- Fix (`src/crew/talk.css`): the wrapper `.dgc-talk` redefines every host token the embed reads with dark values from
  the app palette, and sets `color-scheme: dark`. Goblin rows set `--text` light inside the emerald bubble. User rows set
  `--card`/`--card-fg` (and the accent tone tokens) to violet on the row wrapper. No global selector is used: every rule is
  under `.dgc-*` and the Crew build adds `.dgcrew-root`.
- The Crew root reset (`host-reset.css`) and the app's element rules (label, input, textarea, fieldset, code ...) would
  also restyle the host's DOM. Inside `.dgc-embed`, those properties are set to `revert-layer`, which hands them back to
  the host's own layered Tailwind styles. SVG paint and sizes are left alone.
- Scrollbars inside the wrapper are thin and dark, with `scrollbar-color` for Chromium and Firefox and `::-webkit-scrollbar`
  for Safari, and the tracks are transparent.

Measured contrast (WCAG relative luminance):

| Pair | Ratio |
|---|---|
| Goblin text `#e6fbe9` on bubble `#0f2a1c` | 14.1:1 |
| Goblin muted `#a7d4b3` on bubble | 9.3:1 |
| Goblin links `#b6ff3b` on bubble | 12.7:1 |
| User text `#f7f2ff` on violet `#4b2a8a` | 9.6:1 |
| Transcript text `#ede8f5` on `#0e0b16` | 16.2:1 |
| Transcript muted `#b9b0c9` on `#0e0b16` | 9.4:1 |
| Composer text on `#1d1727` | 14.5:1 |
| Old: light-theme `--text` on our void | 1.9:1 (fails) |

How the host actually paints the rows after this override is NOT VERIFIED in a live host. Pre-paint values were read
from source.

## Layout

- `src/ui/App.tsx` has one change: the extra-view wrapper gets `className={`xview xview-${x.id}`}`.
- While the talk tab is open, `.panel-body:has(> .view > .xview-talk)` stops scrolling and becomes a flex column. The
  chat is sized by flex, so it follows whatever height the panel or the Crew pane gives it. In one column (960px and
  below), it gets `clamp(460px, 78vh, 760px)`, which the Crew build turns into pane units.
- That leaves one message scroll region: the embed's own transcript (`TranscriptScrollShell`, `overflowY: auto`,
  `overflowX: hidden`). The composer is the embed's own and sits at the bottom.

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
