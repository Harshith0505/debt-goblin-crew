# Screenshots index

There are **no screenshots from a native Kiro Crew host** in this repository. Each group below says what produced it. To add real ones, follow [../SCREENSHOT-CHECKLIST.md](../SCREENSHOT-CHECKLIST.md) and save them in `docs/screenshots/crew/` (not created yet). All data is the fictional demo ledger (creature "Mortimer").

| Group | Folder or files | What it is | Label |
| --- | --- | --- | --- |
| Chat states | [chat/](chat/README.md) | The real Kiro Crew 0.14.1 `ChatEmbed`, built from the host source, with the real app bundle, an in-memory mock gateway and a stand-in sidebar. Every chat message is a fixture that says "SYNTHETIC TEST FIXTURE". | REAL ChatEmbed + mock gateway + SYNTHETIC messages. Not native Crew, not AI output. |
| Parity | [parity/](parity/README.md) | The real Crew bundle in a fake dashboard page (Tailwind 4.3.3 preflight, 240px fake sidebar), next to the standalone build of the same view. `crew-sim-talk-*` use an SDK stub; their chat area is not real. | SIMULATION |
| Standalone | `*.png` in this folder, [standalone-preview/](standalone-preview/README.md) | The web build without Crew, at `1280x800`, `1440x900` and `390x844`. | STANDALONE web build |

## Used in the README

| Image | Group |
| --- | --- |
| `chat/empty-1280x800.png` (hero) | REAL ChatEmbed, mock gateway |
| `chat/consent-1280x800.png` | REAL ChatEmbed, mock gateway |
| `chat/follow-up-1280x800.png` | REAL ChatEmbed, SYNTHETIC messages |
| `parity/crew-sim-report-full.png` | SIMULATION |
| `parity/crew-sim-status.png`, `parity/standalone-status.png` | SIMULATION, STANDALONE |
| `atlas-1440x900.png`, `wrapped-1440x900.png` | STANDALONE |

## Recapture history

- `wrapped-*.png` were recaptured in the documentation pass. The earlier files showed a six-card Wrapped and an older creature name; the app has seven cards (`STORY_CARDS` in `src/atlas/Wrapped.tsx`). New captures come from a standalone build of the current source, fictional demo data, no debug overlay.
- Other standalone files come from earlier release-verification runs (`scripts/verify-release.mjs`, `scripts/smoke.mjs`). They have not been recaptured. If one differs from the running app, regenerate it with those scripts.
- No PNG optimiser (`oxipng`, `pngquant`, Pillow) was available, so files were not compressed. The chat and parity images are about 0.3 to 0.7 MB each; `parity/crew-sim-report-full.png` is about 2 MB.
