---
inclusion: always
---

# Kiro Crew app compatibility notes

Facts below come from the KiroCrew repository (`github.com/kirodotdev/KiroCrew`, commit `357d1365b900b6eede10117c40c600fdf687e43e`, files `docs/app-kit/*.md` and `skills/kirocrew-app-dev/SKILL.md`) and the pages under `kiro.dev/docs/crew/`. The `build-first-app`, `manifest`, `sdk` and `publishing` URLs under `kiro.dev/docs/crew/` returned a 404 page on the day of research, so the repository docs, which the site pages mirror, are the cited source. Re-check them if the SDK level changes.

Facts are now also checked against the tag `v0.14.1` (commit `1a3278d9045a19f6122caecc93103fae1cb0d5ec`, SDK level 20). The app declares `minKiroCrewVersion` 0.14.1. Checks are from source only; runtime in a Crew host is NOT VERIFIED.

## Manifest (`app.json`)

- Required: `name` (kebab-case), `version` (semver), `displayName`, `description`.
- Recommended: `author`, `license`, `minKiroCrewVersion`, `tags` (lowercase, drive the category), `highlights`, `useCases`, `configuration`, `screenshots`, `links`.
- Store art: `iconPath` is top-level, square, 512x512 and opaque. Screenshots are landscape around 1200px. `heroImage` is 16:9. Paths are relative to the directory holding `app.json` and may not contain `..` or start with a dot segment.
- Resources: `agents` (paths to agent JSON), `skills` (paths to skill directories), `sops`, `mcpServers`, `crons`, `backend`.
- UI: `ui.entry` (ESM bundle, example `dist/index.mjs`), `ui.pages[]` with `route` (`/apps/<name>`), `label`, `icon` (a Lucide name only works for built-in apps, so installed apps use the `iconPath` image), optional `entryPoint` and `mountFunction` (default `mount`).
- Unknown fields are preserved, so newer fields do not break validation.

## Agent and skill files

- Agent JSON: `name`, `model` (`"auto"`), `description`, `prompt`, `tools`. This app uses `tools: []`, `excludedTools: ["*"]` and `includeMcpJson: false` (see `docs/CHAT-NOTES.md`).
- Skill: directory with `SKILL.md` that has frontmatter (`description`, `always`) followed by Markdown.

## Permissions

`permissions.api` (path prefixes, enforced through the app-token scope check, deny by default), `events`, `mcpTools`, `storage`, `cron`, `memory` (`""`, `app-scoped`, `shared`), `network`, `chatLaunch`, `chatSlots`, `agentTurns`, and more. Only `api` is enforced in-process today. The rest are advisory but shown in the trust dialog. Declare only what the app uses. The SDK client rejects a path or event the manifest does not declare.

## UI contract

- The host provides `@kirocrew/app-sdk`, `@kirocrew/app-sdk/ui`, React, ReactDOM, `lucide-react` and `@tanstack/react-query` through an import map. Mark them as externals. Do not bundle them. A named import the host lacks fails the whole bundle, so feature-detect newer exports through `import * as sdk`.
- Hooks: `useAppApi`, `useAppEvents`, `useTheme`, `useAppInfo`, `useNavigate`, `useNotify`, `useNavBadge`, `useChatLauncher`.
- Components: `ChatEmbed` (needs `/api/chat` and `/api/chat/*` in `permissions.api`), `ChatPanel`, `ChatMessageList`, and shared UI such as `Card`, `Btn`, `Modal`.
- The page default export is a React component, or an exported `mount` function when `mountFunction` is set.
- Install copies the app to `~/.kiro/crew/apps/<name>/`, excludes `node_modules` and `.git`, never follows symlinks that leave the tree, and runs `npm install && npm run build` for JS packages. Commit the built `ui/dist/` bundle.

## Storage, chat, scheduling

- Storage: app-scoped data directory `<data home>/apps/<name>/data/`, preserved across updates. Python client: `get_app_data_dir()`, `get_app_config()`, `set_app_config()`. Config route `/api/apps/<name>/config`. A dashboard page can also use browser storage, which is what the original app does.
- Embedded conversation (this app): `ChatEmbed` needs `permissions.api` `/api/chat` (segment-prefix match also covers `/api/chat/slots/{key}`). `useChatLauncher().createChat({ slotKey, agent, title, memoryMode: 'temporary' })` needs `permissions.chatLaunch` (`keyPrefix`, `agents` listing the app's own agent `name`, `memoryModes` `["temporary"]`). The first message goes through `api.post('/api/chat?ws=1', { message, slot, agent })`. `ChatEmbed` has no prop to block its composer, so typed sends are gated in `onSend`. Feature-detect `createChat`, `ChatEmbed` and `useAppApi` through the namespace import and fall back to `openChat`. The previous version was user-reported working on 0.14.1; the final pass is NOT VERIFIED in a host.
- Chat: `useChatLauncher().openChat({ message, agent, autoSend })`, `ChatEmbed` on a slot key `<app-name>-<entity>`, or `POST /api/chat?ws=1` with a named slot for background work. Slot routes: `/api/chat/slots`, `/api/chat/slots/{slot}`.
- Scheduling: manifest `crons` entries (`name`, `every` seconds, `message`, `agent`) and `permissions.cron: true`. A model-turn job must name one of the app's own agents.

## Install and trust

- `kirocrew app install /absolute/path`, then `kirocrew app enable <name>`. Enable refuses an untrusted third-party app until the operator trusts it in the trust dialog.
- `kirocrew app dev <name>` turns on live reload. `kirocrew app init <name> --ui` scaffolds a project.
- Gateway: `kirocrew gateway`, dashboard on `http://localhost:5476`. Install: `curl -fsSL https://download.crew.kiro.dev/cli.sh | sh`. Requires Python 3.12+, Node 22+ for source builds, and Kiro CLI signed in for model access.

## Rules for this repository

- Never claim Crew runtime behavior that was not observed. Mark it NOT VERIFIED.
- Keep the financial engine in integer cents unchanged.
- Agents see only data the user consented to share. No merchant, amount or date goes into a Haunting Report.
