# Talk to Goblin chat screenshots (REAL ChatEmbed, mock gateway, SYNTHETIC fixtures)

Written by `npm run chat-layout-checks -- --harness=<dir>` (see `scripts/fixtures/real-embed-harness/README.md`).

The chat is drawn by the **real** Kiro Crew 0.14.1 `ChatEmbed`, built from the host's own `website/src` source and CSS,
with `ui/dist/index.mjs` loaded through the host's import map. Everything behind `/api/chat*` is an in-memory mock. Every
message in these images is a **synthetic test fixture** (each says so); none is AI output. The left strip and the top
bar stand in for the Kiro Crew dashboard; they are not the real shell. Data in the app: the fictional demo ledger.

Per pane size (`1280x800`, `1024x700`, `390x844`):

| File | Scenario |
|---|---|
| `empty-*` | Before any share: empty state, chips, pill composer |
| `consent-*` | Consent dialog after a suggestion is pressed |
| `typing-*` | Turn running: typing dots, "Goblin is thinking...", Stop |
| `long-*` | 22+ rows, at the bottom: grouped bubbles, avatars, Details |
| `scrolled-up-*` | History scrolled up; position kept, jump-to-latest shown |
| `latest-*` | After jump-to-latest |
| `multiline-*` | Nine-line draft, composer at its max height |
| `hold-stop-*` | Just after Enter: composer held, Stop shown |
| `chips-*` | Suggestions toggle open (one scrolling row) |
| `follow-up-*` | After a suggestion follow-up and its reply |
| `retry-*` | A failed suggestion with Retry |

`reduced-motion-1280x800.png`: a running turn with `prefers-reduced-motion: reduce` (static dots).
