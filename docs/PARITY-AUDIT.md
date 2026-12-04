# Parity audit: Debt Goblin website vs. the Kiro Crew 0.14.1 edition

**Independent Git parity check (Codex), December 3, 2026, commit `fc2be62`:** finance, pet, mutations, dialogue, events, ritual, Parallel Universe, rendering, interaction and storage files are byte-identical to the pinned website source. Atlas implementation is identical; its data README differs. Shared UI differs only in `App.tsx` and `ErrorBoundary.tsx`. Crew adds its host adapter, chat, report and separate storage namespace. Browser results are in [TEST-RESULTS.md](TEST-RESULTS.md).

Original: `Harshith0505/kiroween` at commit `3ca0730` (live at https://kiroween-lime.vercel.app/).
Crew edition: this repository (`main`). The audit was written on the branch `feat/final-polish`, before the iMessage-style chat of PR #5. That change touches only Crew-only tabs, not the ten built-in tabs compared here.

## What the evidence is

The rows below rest on four kinds of evidence. None of them is a native Kiro Crew run.

1. **Shared code.** `diff -rq kiroween-src/src src` shows that everything outside `src/crew/` is byte-identical to the original. The exceptions are `src/ui/App.tsx` (`storageKey` and `extraViews` props, two extra tabs) and `src/ui/ErrorBoundary.tsx` (`storageKey` prop). The original's `deploy.test.ts` and `atlas/data/README.md` are not copied. Any behaviour implemented only in shared code therefore runs the same code in both editions.
2. **Host source.** Read-only, from the KiroCrew repository at tag v0.14.1 (https://github.com/kirodotdev/KiroCrew, commit 1a3278d9045a19f6122caecc93103fae1cb0d5ec):
   - `website/src/index.css`, `website/src/styles/*.css` and `website/src/tailwind-theme.css`;
   - `website/src/components/AppHost.tsx`;
   - `src/kiro_crew/dashboard/server.py` (`_BASE_CSP`) and `src/kiro_crew/dashboard/server_response_headers.py` (`_PERMISSIONS_POLICY`);
   - `website/electron/permission-handler.js` and `website/electron/download-handler.js`.
3. **Crew host SIMULATION harness** (`npm run browser-checks`, `scripts/browser-checks.mjs`). The real `ui/dist/index.mjs` is mounted through an import map in a page that has:
   - the real Tailwind 4.3.3 preflight in `@layer base`;
   - the host's base layer and dark tokens;
   - the host utilities whose names collide with app classes (`scripts/fixtures/crew-host-sim.css`);
   - a 240px fake sidebar and a 48px fake top bar.

   The harness compares this page with the standalone build (`dist/`, the same code as the original) at the same pane size, 1280x800 and 900x800. The SDK stub exports only `useAppInfo`, so the page has no chat and no simulated AI.
4. **Baseline run.** The same harness was run against the Crew bundle built from `HEAD` before this change (`--crew-bundle=…`). The results are in `docs/screenshots/parity/style-diff-baseline.json`.

## Host interference found, and the fix

| # | Host behaviour (source) | Effect on the original's look (baseline evidence) | Fix |
|---|---|---|---|
| 1 | Tailwind 4.3.3 preflight in `@layer base` (index.css line 37), verified against `npm pack tailwindcss@4.3.3`. It sets `*{margin:0;padding:0;border:0 solid}`, `h1-h6{font-size:inherit;font-weight:inherit}`, `ol,ul,menu{list-style:none}`, `img,svg,canvas,video…{display:block;vertical-align:middle}`, and on `button,input,select,textarea` it sets `font:inherit;letter-spacing:inherit;color:inherit;border-radius:0;background-color:transparent`, plus `appearance:button`. It also sets `table{border-collapse:collapse}`, `summary{display:list-item}`, `small{font-size:80%}`, the code font stack, a placeholder colour and date-input pseudo-elements. | Baseline differences per view: h4 weight 700→400, lists `disc`→`none`, `<p>` margins lost (heights 40→20px), input margins 2→0, svg/canvas `vertical-align` baseline→middle, every button `appearance` auto→button, `border-style` none→solid on all elements (visible wherever the app sets only a border width). Of 1,428 baseline differences, the largest group is these. | `src/crew/host-reset.css`: zero-specificity `:where(.dgcrew-root) …` rules, unlayered, loaded first. Each rule uses `revert` on named properties only, never `all`. The app's own rules (at least 0,1,0) always win. |
| 2 | Host base layer (index.css lines 59-63, 84-163): `border-color:var(--border)` on `*`, placeholder `var(--muted)`, `cursor:pointer` on buttons, an accent `:focus-visible` outline, `::selection`, 6px transparent `::-webkit-scrollbar`. | `border-top-color` became the host's `rgb(39,39,42)` on every element. Scroll boxes lost their visible scrollbar. Default focus rings turned host green. | Same file. `outline`, `cursor`, `::selection` and `::placeholder` are reverted. The root gets a non-auto `scrollbar-color`, which disables `::-webkit-scrollbar` in Chromium and approximates the default light scrollbar. |
| 3 | Inherited typography on `<body>`: `font:400 .875rem/1.55 var(--font-body)`, `letter-spacing:normal`, `color:var(--text)`. The theme root sets `color-scheme:dark` (design-tokens.css line 268), and the preflight `html` rule sets the font stack, `tab-size` and tap highlight. | `.app` `color-scheme` normal→dark, which turns form controls, pickers and scrollbars dark. Font and line-height were already overridden by the app's own root rule. | The root resets inherited properties to their initial values (font, spacing, transform, white-space, tab-size, color-scheme, direction and so on). It also sets `lang="en" dir="ltr"`. Visibility, pointer-events and cursor are deliberately not reset. |
| 4 | Custom-property names. The host defines `--bg` and `--font-body` (also `--accent`, `--border`, `--muted`, `--text`, `--panel` and others). | The app redefines `--bg` and `--font-body` on its root, which wins inside the app. None of the other host names are read by app CSS (checked with grep over every `var(--…)`). No leak was found. | No change needed. |
| 5 | Host class names (index.css partials) and host Tailwind utilities that the app also uses. Checked with `.scratch/tw/collide.mjs`, which compiles the host theme against every app class token found in host source. | The overlaps are `.topbar` (host 3-column grid; the app's flex rule overrides it), `.hidden` and `.sr-only` (same effect as the app's rules), and `.visible`, which the app does not use as a class. | Reset `.topbar` grid tracks. Nothing else needed. |
| 6 | The app sits in a pane, not the window. | The baseline shows the fixed backdrop painted over the host shell (`x:-240, y:-48, w:1520`). `.app` `min-height` was 848 instead of 800. At a 900px pane in a 1140px window, the desktop `@media (min-width:961px)` layout applied: the console was 469px wide instead of 652, and the console buttons were 55x58 instead of 86x50. At 1280, the panel was 564 wide instead of 556 because the host scrollbar is 6px. | The root box (`host-reset.css`) is sized to the pane by `src/crew/viewport.ts`. It has `overflow:hidden`, `container: dgcrew / size` and `contain: layout paint`, so it is the containing block for `position: fixed`. An inner `.dgcrew-scroll` box scrolls the app. For the Crew build only, `vite.crew.config.ts` (`paneViewportCss`) rewrites `vw`/`vh`/`vmin`/`vmax`/`d*`/`s*`/`l*` units to `calc(n * var(--dgcrew-vw…))`; these are registered `<length>` properties computed from `1cqw`/`1cqh` on the scroll box, so nested app containers cannot change them. It also rewrites `@media` width/height queries to `@container dgcrew (…)`. |
| 7 | `window.innerWidth`/`innerHeight` read by the core (`PossessionLunge.tsx` lines 68-69). | The lunge starts from a point offset by the pane's distance from the window centre (120px horizontally with a 240px sidebar). | `viewport.ts` publishes `--dgcrew-pane-dx/-dy`. The build rewrites `var(--ox)`/`var(--oy)` in the lunge keyframes to add them, only when the core set an origin (`.lunge[style*='--ox']`). The starting scale (`--s0`) still uses the window's smaller dimension, which is usually the height and close to the pane's. NOT VERIFIED visually; the lunge needs the possession stage plus a trigger. |
| 8 | `matchMedia('(max-width: 860px)')` in `App.tsx` lines 503 and 509. | This only decides whether a tab change scrolls the panel into view. With a pane narrower than 860px in a window wider than 860px, Crew does not auto-scroll where the website would. | Not changed, because it would need a core edit or a global `matchMedia` patch. Documented limitation. |
| 9 | Host `@layer base` rules that use `!important`: `[hidden]{display:none!important}` and, under `prefers-reduced-motion`, `animation-duration:0.01ms!important` on `*`. | Layered `!important` beats any unlayered `!important`, so no app stylesheet can undo these. When the OS asks for reduced motion, one-shot animations jump to their end state. The original stops most of them with `animation:none` instead. The visual end state is the same. | Cannot be fixed from app CSS. Documented. |
| 10 | `@media (pointer: coarse) { html { touch-action: pan-x pan-y } }`. | On touch devices, pinch-zoom is disabled for the whole page, including the app. | Cannot be undone, because touch-action intersects up the tree. Documented. |

**Result after the fix.** The harness compares 20 views (10 built-in views × 2 pane sizes) on h1/h2/h3/h4 sizes and weights, `<p>`/list/button/input/select/fieldset/legend/summary/table styles, the console canvas display and size, panel and console widths, the layout grid, the backdrop box and the scrollbar width. **All 20 views PASS** with zero differences (`docs/screenshots/parity/style-diff.json`). The baseline had **1,428 differences, and all 20 views FAILED**.

**Known remaining visual difference (not host interference).** The Crew edition adds two tabs (`Talk to Goblin`, `Haunting Report`) through `extraViews` in `App.tsx`. Eight tabs no longer fit beside the logo at 1280px, so the whole tab row wraps under the title and everything below moves down by about 120px. Compare `docs/screenshots/parity/standalone-status.png` with `crew-sim-status.png`. On phones, `nav.tabs` is `repeat(6, …)`, so the eight tabs take two rows. `App.tsx` belongs to another workstream and was not changed. Options: shorter labels, moving the two Crew views into one tab, or a Crew-only `nav.tabs` rule. Each of these is a design decision.

## Feature-by-feature table

"Parity" means the same code and, where measured, the same result in the simulation.

| Feature | Original behaviour | Crew behaviour | Parity | Host limitation and evidence |
|---|---|---|---|---|
| Onboarding (name, vessel, demo data or CSV, hatching) | `Onboarding.tsx` | Same component | Yes | Harness drives the same onboarding in both pages |
| Status view (ledger status, creature monitor, diagnosis cards) | `Views.tsx` StatusView, Monitor, Vitals | Same | Yes | Style diff 0 at both sizes |
| Interact (feed, comfort, poke, play, talk, shred, mini-game) | InteractView, MiniGame | Same | Yes | Style diff 0 |
| Inspect (mutation chips, evidence card, receipts) | InspectView, Receipts | Same | Yes | Style diff 0 |
| Grimoire (10 sub-tabs, badges, dialogue, artifacts) | GrimoireView | Same | Yes | Style diff 0 |
| Haunting share card, PNG download | HauntingCard → `downloadBlob` (blob URL + `a.download`) | Same | Yes, with documented host limitation | The harness downloaded `haunting-report.png` (68,772 bytes) in both pages. The Electron app's `download-handler.js` auto-saves downloads whose URL chain is a dashboard-origin `blob:`, which this is, so it should work. NOT VERIFIED in native Crew |
| Goblin Wrapped PNG | `Wrapped.tsx` → `downloadBlob` | Same | Yes, with documented host limitation | Same download path as above. NOT VERIFIED natively |
| Ritual: typed incantation and hold-to-banish | RitualView | Same | Yes | Style diff 0 |
| Ritual: camera palm gesture (MediaPipe) | WASM from `${BASE_URL}mediapipe`, hand model from storage.googleapis.com after consent | The bundle's WASM path is `"./mediapipe"` (checked in `ui/dist/index.mjs`). It resolves against `/apps/debt-goblin`, where the host serves no such files. The model fetch is outside the CSP `connect-src` (`'self'`, ws loopback, esm.sh only). The Electron permission handler denies video (`permission-handler.js`: "Deny only when video is EXPLICITLY requested") | Yes, with documented host limitation | Hand tracking cannot start. The core reports the `model` or `denied` failure ("Use the hold button below"), and the hold button works. `'wasm-unsafe-eval'` is allowed, so the blockers are only the file path, `connect-src` and the camera permission |
| Ritual and settings: microphone speech recognition | `webkitSpeechRecognition` after consent | Same code. Permissions-Policy names only clipboard, so the microphone defaults to self. Electron grants audio | Yes, with documented host limitation | The recogniser in Chromium sends audio to the vendor's service. Inside Electron it typically fails with a network error. NOT VERIFIED; the core shows `micFailMessage` and typing still works |
| Creature voice (speech synthesis), test voice | `speechSynthesis` | Same | Yes, with documented host limitation | Local OS voices. Not restricted by CSP or Permissions-Policy. NOT VERIFIED natively |
| Sound effects and ambient hum (WebAudio), mute | `interaction/audio.ts` | Same | Yes | No host restriction (no CSP directive applies). NOT VERIFIED audibly |
| Sleep/wake, sound toggle console buttons | App.tsx | Same | Yes | Console button style diff 0 |
| Add expense (claim form) | App.tsx and forms.tsx | Same | Yes | Style diff 0 for inputs, selects and labels |
| Ledger: categories, location editor, delete, CSV import | LedgerView and papaparse | Same | Yes | Style diff 0. Import reads a local file; no network |
| Parallel Universe sliders | ParallelView | Same | Yes | Style diff 0 |
| Haunted Atlas WebGL globe | globe.gl with bundled data | Same | Yes, with documented host limitation | The harness found the WebGL globe in both pages (headless Chromium). No CSP directive restricts WebGL. On a GPU without WebGL, the Lite map is used (shared `hasWebGL` and `glFailed` logic). The height `calc(100vh - 178px)` now follows the pane |
| Atlas Lite map | LiteGlobe canvas 2D | Same | Yes | Shared code |
| Settings: personality, horror intensity, effects (full/calm), reduced motion, larger text, chatty, voice | SettingsView | Same | Yes | Style diff 0. OS reduced motion also triggers the host's forced 0.01ms animations (row 9 above) |
| Notices dock, toasts, tray | Notices.tsx (`max-height: min(56vh,440px)`) | Same | Yes | The vh value now uses the pane |
| Possession brief and incident report | App.tsx and CaseFile | Same | Yes | Shared code |
| Possession Lunge | `position:fixed` full viewport | Fills the pane, with the origin corrected | Yes, with documented host limitation | Starting-scale approximation (row 7). NOT VERIFIED visually |
| Modals (reset, delete-all confirm) with focus trap | `.modal-backdrop` fixed | Centred in the pane; layout containment keeps it there | Yes | Containing-block behaviour verified for `.backdrop` by scrolling the app; the modal uses the same mechanism |
| Haunted backdrop scene (window, shelves, lamp, cabinets, Easter eggs) | `.backdrop` fixed, vw/vh maths | Pinned to the pane at the pane's size | Yes | Harness: the backdrop box equals the root at both sizes, and stays there after scrolling 400px |
| Export JSON, import, recovery backup download | `downloadBlob` and Recovery.tsx | Same, stored under `dgcrew:v1` | Yes | Same download path as the PNG |
| Delete all data, reset creature | SettingsView | Same; clears the Crew key only | Yes | Shared code with `storageKey` |
| Cross-tab sync and "deleted elsewhere" | `storage` event keyed on `debt-goblin:v1` | Keyed on `dgcrew:v1` | Yes | App.tsx `storageKey` hook |
| Error boundary recovery | ErrorBoundary | Same, with `storageKey` | Yes | Shared code |
| Self-hosted Silkscreen font | `@fontsource` files under `'self'` | Inlined as `data:` URIs | Yes | CSP `font-src 'self' data:` allows it |
| Injected stylesheet | n/a | `<style id="dgcrew-style">` | Yes | CSP `style-src 'unsafe-inline'` allows it |
| `window.open` | Not used by the app (grep) | n/a | n/a | The Electron window-open handler denies popups, but the app never opens one |
| Talk to Goblin, Haunting Report (Crew only) | n/a | Crew-only tabs | n/a | Not part of the original |

## Not verified

- Anything in a native Kiro Crew runtime, whether browser dashboard or Electron. The harness is a simulation with a reduced host stylesheet, not the full dashboard bundle.
- Camera, microphone and speech results on real devices.
- The Possession Lunge origin correction on screen.
- Firefox and Safari. The Firefox-specific scrollbar reset is written but only Chromium was run.
- The exact look of the light scrollbar colours compared with each platform's native default.
