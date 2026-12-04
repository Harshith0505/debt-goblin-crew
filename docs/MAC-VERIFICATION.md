# Verifying this pass inside Kiro Crew (macOS)

**Independent audit (Codex), December 3, 2026, commit `fc2be62` (historical, before remediation):** the installed Kiro Crew 0.14.1 CLI installed the committed package in an isolated profile. The real local gateway accepted individual app trust and enable and mounted onboarding in headless Chromium. Fictional hatching and console rendering passed. The native chat panel opened. The Haunting Report Markdown download passed in the actual gateway dashboard. A signed-in model reply, provider history and Electron-specific behavior remain unverified, so use the steps below for those checks. In a fresh profile, finish or dismiss the Crew first-run import wizard before clicking the goblin onboarding controls. The ChatEmbed harness uses real upstream UI code but a mocked gateway.

**Final commit automated results.** `07ec5de` on Linux: 582 tests, `verify:release` 261 PASS 0 FAIL, `browser-checks` 42 PASS, `smoke` PASS, `chat-layout-checks` 185 of 185 (`docs/TEST-RESULTS.md`). None of these is a native Crew run.

**What is already known.** On Kiro Crew 0.14.1 the user reported that install, enable, page render and real agent replies worked, for the version before this pass.

**What changed since and has NOT been checked in a real host:** the host-isolation fix and pane viewport, the Goblin Confessional chat (consent dialog, follow-ups, stale block, send hold), the tool-less agent with `temporary` memory, the Haunting Report redesign, and the iMessage-style chat layout of PR #5. The owner has not yet re-tested PR #5 in a real host. The user also reported the app as much better on the real host, without details. The automated and simulated results are in `docs/TEST-RESULTS.md`; none of them is a native Crew run.

Use the fictional demo data only (onboarding, **Load demo data**).

## 1. Update the existing install

Portable steps for anyone. The installer prints the folder it cloned into. The 0.14.1 guidance (`src/kiro_crew/apps/git_install.py`) is `git -C <checkout> pull`, then `kirocrew app update <name>`:

```bash
# First install on a new machine
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
kirocrew app enable debt-goblin

# Update later: use the checkout path the install printed
git -C <checkout printed by install> pull
kirocrew app update debt-goblin
```

**Example only (marked), one existing install.** The install on the owner's Mac was cloned to the path below. The suffix is random and differs per machine; do not copy it. Use the portable steps above.

```bash
CHECKOUT="$HOME/.kiro/crew/app-git-checkouts/debt-goblin-crew-ejtueolm"
git -C "$CHECKOUT" fetch origin
git -C "$CHECKOUT" checkout main
git -C "$CHECKOUT" pull --ff-only origin main
git -C "$CHECKOUT" log -1 --oneline
kirocrew app update debt-goblin
```

`log -1` should print the latest merge on `main`. `permissions.chatLaunch.memoryModes` is now `["temporary"]` and the agent's tools changed (`tools: []`, `excludedTools: ["*"]`, `includeMcpJson: false`), so Crew may ask you to re-approve the permissions. Then force-reload the dashboard with Cmd+Shift+R (View, Force Reload in the desktop app) so the new bundle loads.

### Case-insensitive checkout check (optional, needs a source checkout)

The installed Crew bundle needs no build. To check the filename collision fix on a default (case-insensitive) Mac volume, clone the repository anywhere and run:

```bash
git clone https://github.com/Harshith0505/debt-goblin-crew.git
cd debt-goblin-crew
git checkout release/final-freeze   # or the commit you want to check
git ls-files | tr A-Z a-z | sort | uniq -d   # expect no output
npm ci
npx tsc --noEmit
npm run build
npx vitest run
```

The `Wrapped.tsx` and `wrapped.ts` collision found by the independent audit is fixed in the final commit (the module is `wrappedCalculations.ts`). It is kept in the notes only for older commits. The final commit was checked on Linux only; a real case-insensitive volume was not available, so these commands have not been run on a Mac by anyone yet.

## 2. Checklist

Compare each tab with the website (https://kiroween-lime.vercel.app/ or `docs/screenshots/parity/standalone-*.png`).

- [ ] Status, Interact, Inspect, Grimoire and Ritual look like the website (fonts, headings, lists, buttons, console size).
- [ ] Add expense, Ledger, Parallel Universe, Haunted Atlas and Settings look like the website (inputs, selects, scrollbars, globe).
- [ ] The tab row wraps under the logo (expected with eight tabs) and nothing overlaps.
- [ ] Talk to Goblin: the goblin and your bubbles are readable in both the Crew light and dark themes.
- [ ] Pressing a suggested question opens the consent dialog with your question, the summary, the three section checkboxes, the disclosures and a collapsed exact message. Nothing is sent before **Agree & send**. The dialog sits above the notices strip and the possession plate.
- [ ] Chat layout (PR #5): bubbles are grouped, the message list scrolls inside the pane and not the page, the composer stays visible, the jump-to-latest button appears when scrolled up, and a long reply does not push the composer off screen. Check at a wide and a narrow pane.
- [ ] After **Agree & send**, the first reply arrives in the page, in the chosen personality, and quotes figures from the summary.
- [ ] Follow-up: ask a second question by typing in the chat box. The answer uses the earlier numbers without a new share. (This checks that a `temporary` chat keeps follow-up context.)
- [ ] Duplicate send: while the goblin is answering, send another message. Expected: it is refused, the text goes back into the box, and the "still answering" line shows. Only one turn runs.
- [ ] Stale block: add a demo expense, return to Talk to Goblin. Expected: the "numbers changed" banner, chips disabled, typed sends refused until **Update financial context** is agreed.
- [ ] Ask the goblin to change a transaction or run a command. Expected: it refuses and no tool call appears.
- [ ] Sharing, **New conversation**: the chat clears and the next question asks for consent again.
- [ ] Haunting Report: **Generate report** shows the Grimoire page with the same figures as the Status tab.
- [ ] Haunting Report: **Copy Markdown** puts the text on the clipboard and **Download Markdown** saves `debt-goblin-haunting-report.md`.
- [ ] Kiro Crew History: open the chat there. Expected: the full shared context block is visible (the embedded view hides it). Delete the ledger in Settings and confirm the chat is still in History.
- [ ] Latency: time three replies with a stopwatch, from pressing send to the first visible reply text and to the finished reply. Fill in the table below.

## 3. Latency (stopwatch, by hand)

| # | Message | Send to first text (s) | Send to finished (s) | Notes |
| --- | --- | --- | --- | --- |
| 1 | First message (Agree & send) | | | |
| 2 | Follow-up chip | | | |
| 3 | Typed follow-up | | | |

## 4. Results

| Check | Result (PASS / FAIL / NOT VERIFIED) | Notes |
| --- | --- | --- |
| Case-insensitive checkout build (commands above) | NOT VERIFIED | |
| Update and re-approve | NOT VERIFIED | |
| Tab parity | NOT VERIFIED | |
| Chat readability | NOT VERIFIED | |
| Consent dialog | NOT VERIFIED | |
| Follow-up context in a `temporary` chat | NOT VERIFIED | |
| Duplicate send held | NOT VERIFIED | |
| Stale block | NOT VERIFIED | |
| No tools (`excludedTools` accepted) | NOT VERIFIED | |
| New conversation | NOT VERIFIED | |
| Report, copy, download | NOT VERIFIED | |
| History shows the full context | NOT VERIFIED | |

The screenshots to take are listed in [SCREENSHOT-CHECKLIST.md](SCREENSHOT-CHECKLIST.md). Put screenshots from the real dashboard in `docs/screenshots/crew/`. Do not mix them with the simulated ones in `docs/screenshots/parity/`.
