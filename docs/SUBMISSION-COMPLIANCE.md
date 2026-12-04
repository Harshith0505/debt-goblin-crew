# Submission compliance check

Checked in the final documentation pass against `main` at `fc2be62` plus the documentation branch. Statuses: **PASS** (verified now), **FAIL**, **NOT VERIFIED** (could not be checked here). This is a repository check, not a statement about prize eligibility.

## Crew Edition (`Harshith0505/debt-goblin-crew`)

| Requirement | Status | Evidence |
| --- | --- | --- |
| Public GitHub visibility | PASS | `gh api repos/Harshith0505/debt-goblin-crew`: `private: false` |
| MIT license recognised by GitHub | PASS | Same call: license `MIT`. `LICENSE` is the standard MIT text |
| Complete source and assets | PASS | `src/`, `public/`, `assets/icon.png`, `scripts/`, `agents/`, `skills/`, `ui/dist/index.mjs` are tracked |
| Dependency lockfile | PASS | `package-lock.json` tracked |
| Installation instructions | PASS | README "Install" and "Judge quick-start", `docs/MAC-VERIFICATION.md` |
| Root `.kiro` tracked in Git | PASS | `git ls-files .kiro` lists 51 files |
| No `.kiro` exclusions in `.gitignore` | PASS | `git check-ignore -v .kiro` reports not ignored; `.gitignore` has no `.kiro` entry |
| Specs, steering, configured hooks | PASS | 11 spec folders, 12 steering files, 4 hooks under `.kiro/`. Hooks are configured. No evidence that any ran, and none is claimed |
| Third-party license notices | PASS | `THIRD_PARTY_NOTICES.md`, `public/licenses/`. `verify:release` checks the generated licence file matches the dependency closure |
| Clear demonstration instructions | PASS | README quick-start, demo script in `docs/KIROWEEN-CREW-SUBMISSION.md` |
| Accurate attribution | PASS | `docs/SOURCE-ATTRIBUTION.md`, README "Two editions" section. Reuse of the original is disclosed |
| No committed credentials or personal financial data | PASS (pattern scan) | Scan of tracked files for common key patterns (AWS, GitHub, OpenAI-style, private key blocks, Slack) found nothing; no `.env`, key or credential files tracked. Pattern scan only, not a full secrets audit. Demo data is fictional (`src/finance/demoData.ts`) |
| Valid app manifest | PASS | `VERIFY_ONLY=crew node scripts/verify-release.mjs` rerun in this pass: "verify-release passed", including `AppManifest.validate()` and `check_min_version()` from Kiro Crew 0.14.1 (Python) with no errors |
| Committed UI bundle | PASS | `ui/dist/index.mjs` tracked; `.gitignore` has `!/ui/dist/` |
| Native agent configuration | PASS | `agents/debt-goblin.json`: `"tools": []`, `"excludedTools": ["*"]`, `"includeMcpJson": false`; asserted by `src/crew/package.test.ts` |
| Host enforcement of `excludedTools` at runtime | NOT VERIFIED | No native Crew run available |
| Financial skill | PASS | `skills/debt-goblin-finance/SKILL.md` |
| Stable-version requirement | PASS | `minKiroCrewVersion` is `0.14.1` in `app.json`, accepted by the 0.14.1 validator |
| Installation and update documentation | PASS | README, `docs/MAC-VERIFICATION.md`; update command taken from `git_install.py` in the 0.14.1 source |
| Crew-specific write-up | PASS | `docs/KIROWEEN-CREW-SUBMISSION.md` |
| README links and relative images | PASS | A one-time manual script run during the documentation pass (not committed, so not reproducible from this repo) checked relative links and `src` images in README and `docs/**/*.md`: 0 broken. External links were not crawled. The live site returned HTTP 200 |
| Install, enable and agent replies on a real host | USER-REPORTED | On Kiro Crew 0.14.1 on a Mac, per the owner. Not independently verified |
| PR #5 chat layout on a real host | NOT VERIFIED | Owner has not re-tested yet |
| Native Kiro Crew screenshots | NOT VERIFIED | None exist. See `docs/SCREENSHOT-CHECKLIST.md` |
| Independent audit | PENDING | Table in `docs/TEST-RESULTS.md` is empty |
| Bonus-prize eligibility ("newly created during the submission period") | NOT VERIFIED | For the organisers to judge; the app extends earlier work by the same author, disclosed |

## Original website (`Harshith0505/kiroween`), read-only reference

Checked through the GitHub API and a local read-only clone. Nothing there was changed.

| Item | Status | Evidence |
| --- | --- | --- |
| Public visibility | PASS | `private: false` |
| MIT license recognised | PASS | License `MIT` |
| `.kiro` tracked, not ignored | PASS | `.kiro/` contains `hooks`, `specs`, `steering` on `main`; its `.gitignore` has no `.kiro` entry |
| README present | PASS | `README.md` at the root |
| `main` head | NOTE | `3ca073069bd63a24878d1d59c46112f609180be4`, the commit this edition was derived from and pinned to |
| Live site | PASS | `https://kiroween-lime.vercel.app/` returned HTTP 200 |
| Test results claimed in the original | NOTE | Its own docs say 47 files, 410 tests and `verify:release` 216 PASS. The 471 figure from earlier reports is not in those docs. Full browser verification was not rerun after the last targeted fix (per earlier reports) |
| README redesign for the original | NOT DONE HERE | Out of scope for this repository's PR |

## Needs the owner's attention

1. Capture native Crew screenshots (`docs/SCREENSHOT-CHECKLIST.md`) and re-test PR #5 on the Mac.
2. Decide whether to cite the original's 410 tests or a newer count; the 471 figure is unconfirmed.
3. Add the independent audit results to `docs/TEST-RESULTS.md` when available.
4. Confirm GitHub shows the MIT badge in the repository sidebar after merge (the API reports it).
