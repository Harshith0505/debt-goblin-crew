---
inclusion: always
---

# Crew edition: testing and verification

Commands, in order, each with a hard timeout:

1. `npm run typecheck`
2. `timeout 600 npx vitest run` (never watch mode; do not re-run a hanging test in a loop, find the cause)
3. `npm run build` (standalone build, then Crew bundle)
4. `npm run smoke` and `npm run browser-checks` (need Playwright Chromium; standalone build only)

Rules:
- Record real command output in `docs/TEST-RESULTS.md` with PASS, FAIL or NOT VERIFIED. Do not write a result that was not run.
- Standalone screenshots are previews, not Crew evidence. Crew screenshots go in `docs/screenshots/crew/` and only exist after a run inside Kiro Crew.
- A new test must fail if the Crew code it covers is reverted. Prefer property-based tests (`fast-check`) for context, report and mutation determinism.
- Use synthetic data only.
- Runtime checks that need Kiro Crew follow `docs/MAC-VERIFICATION.md`.
