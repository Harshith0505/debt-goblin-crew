# Real ChatEmbed harness (test tooling, not shipped)

`scripts/chat-layout-checks.mjs` mounts the Crew bundle (`ui/dist/index.mjs`) next to the **real** Kiro Crew 0.14.1
`ChatEmbed`, built from the host's own source: `website/src/app-sdk` (shared-module registry, `AppApiProvider`,
`ChatEmbed`, the row renderers) and `website/src/index.css` (Tailwind 4 theme, preflight, utilities, design tokens).
The app bundle is loaded the way `AppHost` loads it: a dynamic `import()` of the ESM entry, with React, the SDK and
the other shared modules resolved through the host's import map (`/vendor/*.mjs` stubs that read
`window.__kirocrew_modules`).

What is NOT real: the Python gateway. `chat-layout-checks.mjs` answers `/api/chat*` with an in-memory mock and serves a
**synthetic fixture transcript**. Every fixture row says `SYNTHETIC TEST FIXTURE` and none of it is AI output. There is
no model, no agent and no Kiro Crew dashboard shell (a 240px sidebar and a 48px top bar stand in for it).

## Build (about 10 s after npm ci)

```sh
cp -r <KiroCrew-v0.14.1>/website <scratch>/kc-website      # without node_modules
ln -s <KiroCrew-v0.14.1>/src <scratch>/src                 # the website imports a few JSON files from ../src
cd <scratch>/kc-website && npm ci --ignore-scripts
mkdir dgc-harness && cp <this dir>/{index.html,main.tsx,vite.config.mjs} dgc-harness/
node --max-old-space-size=8192 node_modules/vite/bin/vite.js build --config dgc-harness/vite.config.mjs
```

The output is `<scratch>/kc-website/dgc-harness-dist`. Then, in this repo:

```sh
npm run build:crew
npm run chat-layout-checks -- --harness=<scratch>/kc-website/dgc-harness-dist
```

`vite.config.mjs` is a minimal stand-in for the website's own config: React, Tailwind, the `@` alias, the
dedupe list, and empty modules for the two `virtual:kirocrew-edition*` imports (a stock build has no edition).
