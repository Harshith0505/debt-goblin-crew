---
inclusion: always
---

# Crew edition: testing and verification

Commands, in order, each with a hard timeout:

1. `npm run typecheck`
2. `timeout 600 npx vitest run` (never watch mode; do not re-run a hanging test in a loop, find the cause)
3. `npm run build` (standalone build, then Crew bundle)
4. `npm run smoke`
5. `npm run verify:release` (Crew release checks, including the real 0.14.1 Python `AppManifest.validate` through `uv run --python 3.12`, then the standalone browser regression)
6. `npm run browser-checks` (Playwright Chromium: standalone checks plus the Crew host SIMULATION style diff)
7. Optional: `node scripts/crew-sim-shots.mjs` (simulated screenshots of the Crew-only tabs, no assertions)

Rules:
- Record real command output in `docs/TEST-RESULTS.md` with PASS, FAIL or NOT VERIFIED. Do not write a result that was not run.
- Standalone screenshots are previews, not Crew evidence. Simulated Crew screenshots go in `docs/screenshots/parity/` and are labelled SIMULATION. Real Crew screenshots go in `docs/screenshots/crew/` and only exist after a run inside Kiro Crew.
- Keep automated or simulated results apart from real-host results in every document. The simulation SDK stub must never render assistant messages.
- A new test must fail if the Crew code it covers is reverted. Prefer property-based tests (`fast-check`) for context, report and mutation determinism.
- Use synthetic data only.
- Runtime checks that need Kiro Crew follow `docs/MAC-VERIFICATION.md`.
