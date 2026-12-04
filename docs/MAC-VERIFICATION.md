# Verifying Debt Goblin inside Kiro Crew (macOS)

Status: **NOT VERIFIED**. The sandbox this repository was built in could not install Kiro Crew (the installer needs `openssl`, which was missing, and the root filesystem was read-only). Nothing about Crew runtime behaviour has been observed. Run the steps below on a Mac, then fill in the table at the end.

## 1. Install Kiro Crew

```bash
curl -fsSL https://download.crew.kiro.dev/cli.sh | sh
kirocrew --version
```
Kiro Crew chat needs a signed-in Kiro CLI. Follow the [Kiro Crew installation docs](https://kiro.dev/docs/crew/installation/) if the script asks for anything else. `app.json` sets `minKiroCrewVersion` to `0.14.1`, checked against the v0.14.1 source. Expect `kirocrew --version` to print `0.14.1` or newer.

## 2. Install from GitHub

```bash
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref main
```
Until the compatibility branch is merged, use `--ref fix/crew-0.14.1-compat` instead of `main`. After the merge, use `main`. The v0.14.1 CLI clones the repository and installs the folder that holds `app.json` (`src/kiro_crew/cli_commands_app.py`, `src/kiro_crew/apps/git_install.py`). `app.json` is at the repository root and the built bundle `ui/dist/index.mjs` is committed, so the installer does not need to build it. Only https URLs are accepted. This was read from the source and not executed.

## 3. Or install from a local clone

```bash
git clone https://github.com/Harshith0505/debt-goblin-crew.git
cd debt-goblin-crew
npm ci && npm run build
kirocrew app install "$(pwd)"
```

## 4. Trust and enable

A new install is disabled, and third-party apps must be trusted first (`agent.apps_trusted`, Settings, Security, Third-party apps, see `docs/app-kit/publishing-guide.md` in v0.14.1). Then:
```bash
kirocrew app enable debt-goblin
```
Open the Kiro Crew dashboard. Debt Goblin should appear under Apps in the sidebar at `/apps/debt-goblin`.

To update a git-URL install, use the guidance the 0.14.1 installer prints (read from the v0.14.1 source, not executed): for a branch ref, `git -C <checkout> pull`, then `kirocrew app update debt-goblin`; for a tag ref, `git -C <checkout> fetch --depth 1 origin tag <tag>`, `git -C <checkout> checkout <tag>`, then `kirocrew app update debt-goblin`. The install command prints the checkout path. For a local clone, rebuild and run `kirocrew app update debt-goblin --source <dir>`.

## 5. Check list (use synthetic data only)

1. Open the page, choose "Load demo data" in onboarding (fictional data). Expected: the console view and creature render.
2. Open the Talk to Goblin tab. Expected: the exact message is shown, the send button is disabled until the consent box is ticked.
3. Tick consent and open the chat. Expected: a draft opens in Kiro Crew chat with a fenced `debt-goblin-context` block. Check it has no merchant names.
4. Ask "Why did you grow horns this month?". Expected: the answer quotes numbers from the block and separates calculated from hypothetical.
5. Ask the agent to change a transaction. Expected: it refuses.
6. Open the Haunting Report tab, copy and download the Markdown.
7. Disable the app or stop the agent and reopen Talk to Goblin. Expected: a clear unavailable message and the other tabs still work.
8. Check camera, microphone and Atlas globe behaviour. Known risk: MediaPipe WASM is not bundled into the single-file bundle, so camera hand tracking is expected to fall back.
9. Take screenshots into `docs/screenshots/crew/` only if they come from the real Crew dashboard.

## 6. Record results

| Check | Result (PASS / FAIL / NOT VERIFIED) | Notes |
| --- | --- | --- |
| `kirocrew --version` is 0.14.1 or newer | NOT VERIFIED | |
| Install from GitHub | NOT VERIFIED | |
| Enable and sidebar entry | NOT VERIFIED | |
| Page mounts, styles scoped | NOT VERIFIED | |
| Consent-gated chat draft | NOT VERIFIED | |
| Agent name `debt-goblin` resolves | NOT VERIFIED | |
| Agent refuses to change data | NOT VERIFIED | |
| Unavailable state | NOT VERIFIED | |
