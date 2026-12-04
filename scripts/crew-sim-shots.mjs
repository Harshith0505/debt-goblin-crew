// Opt-in screenshots of the Crew-only tabs in the Crew host SIMULATION used by scripts/browser-checks.mjs.
// It is a SIMULATION, not native Kiro Crew: a fake dashboard page with the Tailwind 4.3.3 preflight, the KiroCrew 0.14.1
// base layer (scripts/fixtures/crew-host-sim.css), a 240px fake sidebar and a 48px fake top bar, and an SDK stub.
// No AI output is simulated. No chat is ever created and no assistant message is ever rendered.
//
// Writes, with the fictional demo data from onboarding only:
//   docs/screenshots/parity/crew-sim-talk-empty.png     stub without chat (same stub as browser-checks): unavailable state
//   docs/screenshots/parity/crew-sim-talk-consent.png   stub with createChat and a placeholder ChatEmbed: consent dialog
//   docs/screenshots/parity/crew-sim-report.png         Haunting Report tab, top of the pane
//   docs/screenshots/parity/crew-sim-report-full.png    Haunting Report tab, whole page at a 900px pane (one column)
//
// Usage: npm run build:crew (ui/dist/index.mjs must be current), then node scripts/crew-sim-shots.mjs.
// The page setup below is copied from scripts/browser-checks.mjs (which runs on import, so it cannot be imported).
// Hard timeouts: 45s per step, 60s per page load, 240s overall.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const overall = setTimeout(() => {
  console.error('crew-sim-shots: overall 240s timeout');
  process.exit(2);
}, 240_000);

const OUT = 'docs/screenshots/parity';
const SIM = 'http://crew-sim.test';
const SIDEBAR = 240;
const TOPBAR = 48;
const WIDTH = 1280;
const HEIGHT = 800;
const vendor = resolve('node_modules/.cache/dgcrew-sim/vendor');
if (!existsSync(join(vendor, 'react.js'))) {
  console.error('crew-sim-shots: run npm run browser-checks once first, it builds the React shims into node_modules/.cache/dgcrew-sim');
  process.exit(1);
}
if (!existsSync('ui/dist/index.mjs')) {
  console.error('crew-sim-shots: ui/dist/index.mjs is missing (run npm run build:crew)');
  process.exit(1);
}

// Same stub as browser-checks: only useAppInfo, so the bundle's feature detection reports that the host has no chat.
const STUB_NO_CHAT = `export function useAppInfo() { return { name: 'debt-goblin', version: 'sim', active: true }; }\n`;

// createChat and ChatEmbed exist, so the panel offers the in-page flow and its consent dialog. Nothing behind them works:
// createChat and the scoped api reject, and ChatEmbed draws a labelled placeholder box with no messages. The script never
// presses "Agree & send", so none of these is called.
const STUB_CONSENT = `import { createElement } from 'react';
export function useAppInfo() { return { name: 'debt-goblin', version: 'sim', active: true }; }
const refuse = () => Promise.reject(new Error('SIMULATION: no Kiro Crew host'));
const launcher = { openChat: refuse, createChat: refuse };
export function useChatLauncher() { return launcher; }
const api = { get: refuse, post: refuse };
export function useAppApi() { return api; }
export function ChatEmbed() {
  return createElement('div', { style: { border: '2px dashed #888', padding: '24px', color: '#ccc' } }, 'SIMULATION placeholder: no ChatEmbed, no messages.');
}
`;

const simHtml = (title) => `<!doctype html>
<html lang="en" data-theme="dark" data-mode="dark">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<script type="importmap">${JSON.stringify({ imports: { react: '/vendor/react.js', 'react/jsx-runtime': '/vendor/jsx-runtime.js', 'react-dom': '/vendor/react-dom.js', 'react-dom/client': '/vendor/react-dom-client.js', '@kirocrew/app-sdk': '/vendor/app-sdk.js' } })}</script>
<link rel="stylesheet" href="/host.css" />
<style>
  .sim-shell { display: flex; height: 100vh; overflow: hidden; position: relative; z-index: 1; }
  .sim-side { width: ${SIDEBAR}px; flex: none; padding: 12px; border-right: 1px solid var(--border); background: var(--bg-elevated); color: var(--muted); font-size: 12px; }
  .sim-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; overflow: auto; }
  .sim-top { height: ${TOPBAR}px; flex: none; display: flex; align-items: center; padding: 0 12px; border-bottom: 1px solid var(--border); color: var(--muted); font-size: 12px; }
  .sim-pane { flex: 1 1 auto; min-height: 0; }
</style>
</head>
<body>
<div class="sim-shell" data-testid="dashboard-shell">
  <aside class="sim-side">SIMULATED Kiro Crew sidebar (${SIDEBAR}px). Not the real dashboard.</aside>
  <main class="sim-main">
    <div class="sim-top">${title}</div>
    <div id="app-pane" class="sim-pane"></div>
  </main>
</div>
<script type="module">
  import { createElement } from 'react';
  import { createRoot } from 'react-dom/client';
  const m = await import('/app/index.mjs');
  createRoot(document.getElementById('app-pane')).render(createElement(m.default));
</script>
</body>
</html>`;

const browser = await chromium.launch();

async function simPage(stub, title, width = WIDTH) {
  const page = await browser.newPage({ viewport: { width: width + SIDEBAR, height: HEIGHT + TOPBAR } });
  page.setDefaultTimeout(45_000);
  page.setDefaultNavigationTimeout(60_000);
  const files = {
    '/': ['text/html', simHtml(title)],
    '/host.css': ['text/css', readFileSync('scripts/fixtures/crew-host-sim.css')],
    '/app/index.mjs': ['text/javascript', readFileSync('ui/dist/index.mjs')],
    '/vendor/app-sdk.js': ['text/javascript', stub],
  };
  await page.route(`${SIM}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const hit = files[path] ?? (path.startsWith('/vendor/') && existsSync(join(vendor, path.slice(8))) ? ['text/javascript', readFileSync(join(vendor, path.slice(8)))] : null);
    return hit ? route.fulfill({ status: 200, contentType: hit[0], body: hit[1] }) : route.fulfill({ status: 404, body: 'not in simulation' });
  });
  await page.goto(`${SIM}/`);
  return page;
}

/** Onboarding with the fictional demo data, as in browser-checks. */
async function onboard(page) {
  await page.getByLabel('Creature name').waitFor();
  await page.getByLabel('Creature name').fill('Mortimer');
  for (let i = 0; i < 2; i++) await page.getByText('Next', { exact: true }).click();
  await page.getByText('Load demo data').click();
  await page.getByText(/Loaded the fictional demo/).waitFor();
  for (let i = 0; i < 2; i++) await page.getByText('Next', { exact: true }).click();
  await page.getByText('Begin the hatching').click();
  await page.getByText('Meet Mortimer').click();
  await page.getByText('Ledger status').waitFor();
}

const settle = (page) => page.evaluate(() => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
});
const openTab = (page, label) => page.locator('nav.tabs .tab', { hasText: label }).click();
const results = [];

try {
  // 1. Talk to Goblin without any chat in the SDK stub.
  {
    const page = await simPage(STUB_NO_CHAT, 'Crew host SIMULATION: SDK stub without chat');
    await onboard(page);
    await openTab(page, 'Talk to Goblin');
    await page.getByText('The goblin agent is unavailable.').waitFor();
    await page.waitForTimeout(600);
    await settle(page);
    await page.screenshot({ path: `${OUT}/crew-sim-talk-empty.png` });
    results.push('crew-sim-talk-empty.png: unavailable state shown');

    // 3. Haunting Report (same no-chat stub; the report does not use the SDK).
    // Generate report builds the Markdown on the device from the engine; no SDK or agent is involved.
    await openTab(page, 'Haunting Report');
    await page.getByRole('button', { name: 'Generate report' }).click();
    await page.waitForTimeout(800);
    await settle(page);
    await page.screenshot({ path: `${OUT}/crew-sim-report.png` });
    results.push('crew-sim-report.png: 1280px pane, top of the report view');
    await page.close();
  }
  // 3b. Full view. At a 1280px pane the desktop layout keeps the panel as tall as the device and scrolls inside it, by
  // design, so there is no taller page to capture. A 900px pane uses the one-column layout, where the panel grows with
  // the report and the app scroller scrolls the whole page; the window is grown until that scroller has no overflow.
  {
    const page = await simPage(STUB_NO_CHAT, 'Crew host SIMULATION: SDK stub without chat, 900px pane', 900);
    await onboard(page);
    await openTab(page, 'Haunting Report');
    await page.getByRole('button', { name: 'Generate report' }).click();
    await page.waitForTimeout(800);
    let h = HEIGHT;
    for (let i = 0; i < 5; i++) {
      const sh = await page.evaluate(() => document.querySelector('.dgcrew-scroll').scrollHeight);
      if (sh <= h + 1) break;
      h = Math.min(sh, 8000);
      await page.setViewportSize({ width: 900 + SIDEBAR, height: h + TOPBAR });
      await page.waitForTimeout(600);
    }
    await settle(page);
    await page.screenshot({ path: `${OUT}/crew-sim-report-full.png` });
    results.push(`crew-sim-report-full.png: 900px pane, ${h}px tall`);
    await page.close();
  }
  // 2. Consent dialog with createChat present and a placeholder ChatEmbed. Agree is never pressed.
  {
    const page = await simPage(STUB_CONSENT, 'Crew host SIMULATION: SDK stub with createChat that refuses and a placeholder ChatEmbed');
    await onboard(page);
    await openTab(page, 'Talk to Goblin');
    await page.locator('.dgc-chip').first().click();
    await page.getByRole('dialog').waitFor();
    await page.waitForTimeout(600);
    await settle(page);
    await page.screenshot({ path: `${OUT}/crew-sim-talk-consent.png` });
    const assistantRows = await page.locator('.dgc-embed').count();
    // The stacking chain of the dialog (reported, not asserted). elementFromPoint is not used: it skips layers with
    // pointer-events: none, so it cannot tell which layer paints on top.
    const overlap = await page.evaluate(() => {
      const zs = [];
      for (let e = document.querySelector('.dgc-modal'); e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.zIndex !== 'auto') zs.push(`${String(e.className).split(' ')[0] || e.tagName} z=${cs.zIndex}`);
      }
      const z = (sel) => {
        const e = document.querySelector(sel);
        return e ? `${sel} z=${getComputedStyle(e).zIndex} position=${getComputedStyle(e).position}` : `${sel} absent`;
      };
      return `dialog ancestors with z-index: ${zs.join(', ')}; ${z('.layout > .dock')}; ${z('.layout > .possession')}; ${z('.layout > .panel')}`;
    });
    results.push(overlap);
    results.push(`crew-sim-talk-consent.png: consent dialog open, chat embeds mounted: ${assistantRows}`);
    await page.close();
  }
} catch (e) {
  console.error('crew-sim-shots failed:', String(e?.message ?? e).split('\n')[0]);
  process.exitCode = 1;
} finally {
  await browser.close();
  clearTimeout(overall);
}
console.log(results.join('\n'));
