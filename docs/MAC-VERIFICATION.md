# Verifying Debt Goblin inside Kiro Crew (macOS)

Status: **NOT VERIFIED**. The sandbox this repository was built in could not install Kiro Crew (the installer needs `openssl`, which was missing, and the root filesystem was read-only). Nothing about Crew runtime behaviour has been observed. Run the steps below on a Mac, then fill in the table at the end.

## 1. Install Kiro Crew

```bash
curl -fsSL https://download.crew.kiro.dev/cli.sh | sh
kirocrew --version
```
Kiro Crew chat needs a signed-in Kiro CLI. Follow the [Kiro Crew installation docs](https://kiro.dev/docs/crew/installation/) if the script asks for anything else. `app.json` sets `minKiroCrewVersion` to `0.15.0`, which is taken from the SDK docs, not tested against an older release.

## 2. Install from GitHub

```bash
kirocrew app install https://github.com/Harshith0505/debt-goblin-crew.git --ref feat/debt-goblin-crew
```
Why this form fits the layout: the KiroCrew CLI spec says a git URL install clones the repository and installs the folder that holds `app.json`, and that `--ref` picks a branch or tag. `app.json` is at the repository root and the built bundle `ui/dist/index.mjs` is committed, so the app does not depend on the installer building it. This holds only after the work on `feat/debt-goblin-crew` is merged into `main`. Until then use `--ref feat/debt-goblin-crew`. This was read from documentation and not executed.

## 3. Or install from a local clone

```bash
git clone https://github.com/Harshith0505/debt-goblin-crew.git
cd debt-goblin-crew
npm ci && npm run build
kirocrew app install "$(pwd)"
```

## 4. Trust and enable

Third-party apps are off by default. Trust this app (App Store trust prompt, or Settings, Security, Third-party apps), then:
```bash
kirocrew app enable debt-goblin
```
Open the Kiro Crew dashboard. Debt Goblin should appear under Apps in the sidebar at `/apps/debt-goblin`.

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
| Install from GitHub | NOT VERIFIED | |
| Enable and sidebar entry | NOT VERIFIED | |
| Page mounts, styles scoped | NOT VERIFIED | |
| Consent-gated chat draft | NOT VERIFIED | |
| Agent name `debt-goblin` resolves | NOT VERIFIED | |
| Agent refuses to change data | NOT VERIFIED | |
| Unavailable state | NOT VERIFIED | |
