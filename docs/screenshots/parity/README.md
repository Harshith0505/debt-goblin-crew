# Parity screenshots (SIMULATION)

`standalone-<view>.png`: the standalone website build (dist/) in a 1280x800 window.

`crew-sim-<view>.png`: the real Crew bundle (ui/dist/index.mjs) in a **simulated** Kiro Crew host page: Tailwind 4.3.3
preflight in `@layer base`, the KiroCrew 0.14.1 base layer and dark tokens (scripts/fixtures/crew-host-sim.css), a 240px
fake sidebar and a 48px fake top bar, so the app pane is also 1280x800. The SDK stub offers no chat, so the Crew-only
tabs say the agent is unavailable. These are NOT screenshots of a native Kiro Crew runtime.

Synthetic data only: the fictional demo data from onboarding. `style-diff.json` lists every computed-style difference
per view at 1280x800 and 900x800 panes (empty lists mean the styles matched).
