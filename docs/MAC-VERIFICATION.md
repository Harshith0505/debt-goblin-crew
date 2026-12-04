# Verifying this pass inside Kiro Crew (macOS)

**What is already known.** On Kiro Crew 0.14.1 the user reported that install, enable, page render and real agent replies worked, for the version before this pass.

**What this pass changed and has NOT been checked in a real host:** the host-isolation fix and pane viewport, the Goblin Confessional chat (consent dialog, follow-ups, stale block, send hold), the tool-less agent with `temporary` memory, and the Haunting Report redesign. The automated and simulated results are in `docs/TEST-RESULTS.md`; none of them is a native Crew run.

Use the fictional demo data only (onboarding, **Load demo data**).

## 1. Update the existing install

The 0.14.1 installer's guidance (`src/kiro_crew/apps/git_install.py` docstring) is `git -C <checkout> pull`, then `kirocrew app update <name>`. The app folder is the repository root. After this branch is merged into `main`:

```bash
CHECKOUT="$HOME/.kiro/crew/app-git-checkouts/debt-goblin-crew-ejtueolm"
git -C "$CHECKOUT" fetch origin
git -C "$CHECKOUT" checkout main
git -C "$CHECKOUT" pull --ff-only origin main
git -C "$CHECKOUT" log -1 --oneline
kirocrew app update debt-goblin
```

`log -1` should print the merge of this pass. `permissions.chatLaunch.memoryModes` is now `["temporary"]` and the agent's tools changed (`tools: []`, `excludedTools: ["*"]`, `includeMcpJson: false`), so Crew may ask you to re-approve the permissions. Then force-reload the dashboard with Cmd+Shift+R (View, Force Reload in the desktop app) so the new bundle loads.

## 2. Checklist

Compare each tab with the website (https://kiroween-lime.vercel.app/ or `docs/screenshots/parity/standalone-*.png`).

- [ ] Status, Interact, Inspect, Grimoire and Ritual look like the website (fonts, headings, lists, buttons, console size).
- [ ] Add expense, Ledger, Parallel Universe, Haunted Atlas and Settings look like the website (inputs, selects, scrollbars, globe).
- [ ] The tab row wraps under the logo (expected with eight tabs) and nothing overlaps.
- [ ] Talk to Goblin: the goblin and your bubbles are readable in both the Crew light and dark themes.
- [ ] Pressing a suggested question opens the consent dialog with your question, the summary, the three section checkboxes, the disclosures and a collapsed exact message. Nothing is sent before **Agree & send**. Note whether the notices strip or the possession plate covers the dialog (it does in the simulation).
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

Put screenshots from the real dashboard in `docs/screenshots/crew/`. Do not mix them with the simulated ones in `docs/screenshots/parity/`.
