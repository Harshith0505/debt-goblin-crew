# Parity screenshots (SIMULATION)

Every `crew-sim-*.png` here is a **SIMULATION**, not a screenshot of native Kiro Crew. The real Crew bundle
(`ui/dist/index.mjs`) is mounted in a fake dashboard page: the Tailwind 4.3.3 preflight in `@layer base`, the KiroCrew
0.14.1 base layer and dark tokens (`scripts/fixtures/crew-host-sim.css`), a 240px fake sidebar and a 48px fake top bar.
The SDK is a stub. No real dashboard, SDK, agent or model is involved, and no AI reply is simulated.

Synthetic data only: the fictional demo data from onboarding (creature "Mortimer").

## Built-in tabs (`npm run browser-checks`)

- `standalone-<view>.png`: the standalone website build (`dist/`) in a 1280x800 window.
- `crew-sim-<view>.png`: the same view in the simulated host, with a 1280x800 app pane. The SDK stub exports only
  `useAppInfo`.
- `style-diff.json`: every computed-style difference per view at 1280x800 and 900x800 panes. Empty lists mean the styles
  matched: 0 differences in all 20 views. `style-diff-baseline.json` is the same measurement for the bundle before the
  host-isolation fix (1,428 differences).

The Crew edition has eight tabs, so at a 1280px pane the tab row wraps under the logo and the content below sits lower
than on the website (compare `standalone-status.png` with `crew-sim-status.png`). This is intentional and documented in
`docs/PARITY-AUDIT.md`.

## Crew-only tabs (`node scripts/crew-sim-shots.mjs`, opt-in)

| File | SDK stub | What it shows |
| --- | --- | --- |
| `crew-sim-talk-empty.png` | Same as browser-checks: only `useAppInfo`, no chat | Talk to Goblin in its **"agent unavailable" fallback state**: the Goblin Confessional header ("Unavailable"), the red notice "This Kiro Crew host does not offer native chat to apps...", the open-confessional empty state, the contextual question chips and the composer. This is what the panel shows when the host has no chat launcher; it is not the empty state a real Crew host would show. |
| `crew-sim-talk-consent.png` | `createChat` and the scoped api exist but always reject; `ChatEmbed` is a placeholder box. **No assistant messages are rendered**, and "Agree & send" is never pressed, so none of them is called | The consent dialog opened by the first chip ("What caused my Caffeine Eyes?"): the question, the readable summary (calculated figures, categories, mutations, then the hypothetical block), and the Agree & send and Cancel buttons. The section checkboxes, disclosures and the collapsed exact message are further down inside the dialog and are not in view. |
| `crew-sim-report.png` | No chat | Haunting Report tab after **Generate report**, top of a 1280x800 pane: Regenerate, Copy Markdown and Download Markdown, and the start of the Grimoire extract. At this pane size the panel scrolls inside itself, as on the website. |
| `crew-sim-report-full.png` | No chat | The whole generated report in one capture, at a **900px pane** (one-column layout, where the page scrolls instead of the panel): spending overview with the budget bar, creature monitor, most-fed categories, mutation entries with evidence receipts, recovery suggestions, Grimoire questions, the what-if savings box (hypothetical), the closing remark and the collapsed Markdown version. |

### Issue visible in `crew-sim-talk-consent.png`

The notices strip ("Mortimer evolved", Notices) and the "Mortimer is possessed" plate paint over the right side of the
consent dialog. The dialog's backdrop has `z-index: 50`, but it is rendered inside `.panel-body` (`z-index: 1`) inside
`.layout` (`z-index: 2`), while `.layout > .dock` and `.layout > .possession` have `z-index: 5`
(measured by the script). The cause is the app's own stacking, not the simulated host CSS, so it is expected in
native Crew too, though that is NOT VERIFIED. The fix belongs in `src/crew/TalkPanel.tsx` (for example render the
dialog in a portal at the app root) and was out of scope for this documentation pass.
