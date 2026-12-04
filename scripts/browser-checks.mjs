// Browser checks with synthetic demo data. Two parts:
// 1. Standalone preview: accessibility basics and responsive layout of the standalone web build (dist/).
// 2. Crew host SIMULATION parity: the real Crew bundle (ui/dist/index.mjs) mounted in a page that imitates the
//    KiroCrew 0.14.1 dashboard (Tailwind 4.3.3 preflight in @layer base, the host's base layer and dark tokens, a 240px
//    sidebar and a 48px top bar), compared with the standalone build at the same pane size. It is a SIMULATION, not a
//    native Kiro Crew screenshot: no real dashboard, SDK or agent is involved, and the SDK stub offers no chat.
// Usage: npm run build:web && npm run build:crew, then npm run browser-checks [-- --only=standalone|parity].
// Hard timeouts: 45s per step, 60s per page load, 300s overall.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';

const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) ?? '').slice(name.length + 3);
const only = arg('only');
// --crew-bundle=<path> measures another Crew bundle (for example a build of an older commit) without writing
// screenshots; its style diff goes to docs/screenshots/parity/style-diff-baseline.json.
const crewBundle = arg('crew-bundle') || 'ui/dist/index.mjs';
const baseline = crewBundle !== 'ui/dist/index.mjs';
const overall = setTimeout(() => {
  console.error('browser-checks: overall 300s timeout');
  process.exit(2);
}, 300_000);
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

/** Onboarding with the fictional demo data, the same path in both editions. */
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

const server = await preview({ preview: { strictPort: true } });
const url = 'http://localhost:4173/';
const browser = await chromium.launch();

// ── 1. Standalone preview ──
async function standaloneChecks() {
  const out = 'docs/screenshots/standalone-preview';
  mkdirSync(out, { recursive: true });
  for (const [label, width, height] of [['390x844', 390, 844], ['1280x800', 1280, 800]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(45_000);
    page.setDefaultNavigationTimeout(60_000);
    await page.goto(url);
    await page.getByLabel('Creature name').waitFor();
    check(`${label}: creature name input has an accessible label`, true);
    await onboard(page);
    const m = await page.evaluate(() => {
      const unnamed = [...document.querySelectorAll('button, input, select, textarea, a[href]')].filter((e) => {
        const el = /** @type {HTMLElement} */ (e);
        if (el.closest('[hidden], [aria-hidden="true"]') || el.getClientRects().length === 0) return false;
        const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || (el.textContent || '').trim() || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label');
        return !labelled;
      }).length;
      const noAlt = [...document.querySelectorAll('img:not([alt])')].length;
      return { unnamed, noAlt, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, lang: document.documentElement.lang, title: document.title, h1: document.querySelectorAll('h1').length };
    });
    check(`${label}: no horizontal page overflow`, m.overflow <= 1, `overflow ${m.overflow}px`);
    check(`${label}: every visible control has an accessible name`, m.unnamed === 0, `${m.unnamed} unnamed`);
    check(`${label}: images have alt attributes`, m.noAlt === 0, `${m.noAlt} missing`);
    check(`${label}: document has lang and title`, !!m.lang && !!m.title);
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement && document.activeElement !== document.body);
    check(`${label}: Tab moves keyboard focus onto a control`, !!focused);
    await page.screenshot({ path: `${out}/console-${label}.png` });
    await page.close();
  }
  writeFileSync(`${out}/README.md`, 'Standalone web preview screenshots with synthetic demo data. These are NOT Kiro Crew runtime evidence.\n');
}

// ── 2. Crew host SIMULATION parity ──
const SIM = 'http://crew-sim.test';
const SIDEBAR = 240;
const TOPBAR = 48;
const cache = resolve('node_modules/.cache/dgcrew-sim');

/** ESM builds of the React the bundle expects from the host import map, built once into node_modules/.cache. */
async function vendorShims() {
  const vendor = join(cache, 'vendor');
  const require = createRequire(import.meta.url);
  const version = require('react/package.json').version;
  const stamp = join(vendor, `.react-${version}`);
  if (existsSync(stamp)) return vendor;
  const src = join(cache, 'src');
  mkdirSync(src, { recursive: true });
  const reexport = (spec, file, withDefault) => {
    const names = Object.keys(require(spec)).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'default');
    writeFileSync(join(src, file), `import M from '${spec}';\n${withDefault ? 'export default M;\n' : ''}export const { ${names.join(', ')} } = M;\n`);
  };
  reexport('react', 'react.js', true);
  reexport('react/jsx-runtime', 'jsx-runtime.js', false);
  reexport('react-dom', 'react-dom.js', true);
  reexport('react-dom/client', 'react-dom-client.js', false);
  await build({
    configFile: false,
    logLevel: 'warn',
    root: src,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      outDir: vendor,
      emptyOutDir: true,
      minify: false,
      lib: { entry: { react: join(src, 'react.js'), 'jsx-runtime': join(src, 'jsx-runtime.js'), 'react-dom': join(src, 'react-dom.js'), 'react-dom-client': join(src, 'react-dom-client.js') }, formats: ['es'], fileName: (_f, name) => `${name}.js` },
    },
  });
  writeFileSync(stamp, '');
  return vendor;
}

// The only SDK export this stub offers is useAppInfo. No useChatLauncher, no ChatEmbed, no api: the bundle's feature
// detection reports that this host has no chat, and no AI output is ever simulated.
const SDK_STUB = `export function useAppInfo() { return { name: 'debt-goblin', version: 'sim', active: true }; }\n`;
const SIM_HTML = `<!doctype html>
<html lang="en" data-theme="dark" data-mode="dark">
<head>
<meta charset="utf-8" />
<title>Kiro Crew host SIMULATION</title>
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
    <div class="sim-top">Crew host SIMULATION: Tailwind 4.3.3 preflight + KiroCrew 0.14.1 base layer</div>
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

async function crewSimPage(width, height, vendor) {
  const page = await browser.newPage({ viewport: { width: width + SIDEBAR, height: height + TOPBAR } });
  page.setDefaultTimeout(45_000);
  page.setDefaultNavigationTimeout(60_000);
  const files = {
    '/': ['text/html', SIM_HTML],
    '/host.css': ['text/css', readFileSync('scripts/fixtures/crew-host-sim.css')],
    '/app/index.mjs': ['text/javascript', readFileSync(crewBundle)],
    '/vendor/app-sdk.js': ['text/javascript', SDK_STUB],
  };
  await page.route(`${SIM}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const hit = files[path] ?? (path.startsWith('/vendor/') && existsSync(join(vendor, path.slice(8))) ? ['text/javascript', readFileSync(join(vendor, path.slice(8)))] : null);
    return hit ? route.fulfill({ status: 200, contentType: hit[0], body: hit[1] }) : route.fulfill({ status: 404, body: 'not in simulation' });
  });
  await page.goto(`${SIM}/`);
  return page;
}

// Built-in views: [file label, how to open it]. Crew-only tabs (Talk to Goblin, Haunting Report) have no standalone twin.
const VIEWS = [
  ['status', (p) => p.locator('nav.tabs .tab', { hasText: 'Status' }).click()],
  ['interact', (p) => p.getByRole('button', { name: 'Interact', exact: true }).click()],
  ['inspect', (p) => p.getByRole('button', { name: 'Inspect', exact: true }).click()],
  ['grimoire', (p) => p.getByRole('button', { name: 'Grimoire', exact: true }).click()],
  ['ritual', (p) => p.getByRole('button', { name: 'Ritual', exact: true }).click()],
  ['add-expense', (p) => p.locator('nav.tabs .tab', { hasText: 'Add expense' }).click()],
  ['ledger', (p) => p.locator('nav.tabs .tab', { hasText: 'Ledger' }).click()],
  ['parallel', (p) => p.locator('nav.tabs .tab', { hasText: 'Parallel Universe' }).click()],
  ['atlas', (p) => p.locator('nav.tabs .tab', { hasText: 'Haunted Atlas' }).click()],
  ['settings', (p) => p.locator('nav.tabs .tab', { hasText: 'Settings' }).click()],
];

/** Computed styles and pane-relative boxes of key elements. Runs in the page; `scope` is the app's .app element. */
function measure() {
  // Same frame in both pages: one-shot animations (entrances, shakes) are run to their end, endless loops are held at
  // their start and resumed after measuring.
  const anims = [];
  for (const a of document.getAnimations()) {
    if (a.effect?.getComputedTiming().endTime === Infinity) {
      a.pause();
      a.currentTime = 0;
      anims.push(a);
    } else a.finish();
  }
  const app = document.querySelector('.dgcrew-root .app') ?? document.querySelector('.app');
  const root = document.querySelector('.dgcrew-root');
  const scroller = root?.querySelector('.dgcrew-scroll');
  const pane = root ? root.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const panel = app.querySelector('.layout > .panel') ?? app.querySelector('.panel');
  const pr = panel.getBoundingClientRect();
  const px = (v) => Math.round(parseFloat(v) * 10) / 10;
  const STYLE = ['display', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'margin-top', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width', 'border-top-style', 'border-top-color', 'border-radius', 'background-color', 'list-style-type', 'list-style-position', 'vertical-align', 'cursor', 'appearance', 'text-decoration-line', 'outline-style'];
  const style = (el) => {
    const cs = getComputedStyle(el);
    return Object.fromEntries(STYLE.map((k) => [k, /px$/.test(cs.getPropertyValue(k)) ? px(cs.getPropertyValue(k)) : cs.getPropertyValue(k)]));
  };
  const box = (el, rel) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left - rel.left), y: Math.round(r.top - rel.top), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const out = {};
  // Panel content: the first of each element kind inside the panel body, its styles and its box relative to the panel.
  const body = panel.querySelector('.panel-body') ?? panel;
  for (const sel of ['h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'small', 'a', 'button', '.btn', 'input', 'select', 'textarea', 'label', 'fieldset', 'legend', 'details', 'summary', 'table', 'th', 'td', 'svg', 'canvas', 'code', 'pre', 'article', 'header', '.card', '.chip']) {
    const el = [...body.querySelectorAll(sel)].find((e) => e.getClientRects().length > 0);
    if (el) out[`panel ${sel}`] = { ...style(el), box: box(el, pr) };
  }
  out['panel'] = { w: Math.round(pr.width), x: Math.round(pr.left - pane.left), bodyScrollHeight: Math.round(body.scrollHeight) };
  // Each top-level block of the view, so a difference points at the block that moved first.
  const view = body.querySelector('.view');
  if (view) [...view.querySelectorAll(':scope > *, :scope > * > *')].slice(0, 30).forEach((el, i) => el.getClientRects().length && (out[`view block ${i} ${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`] = box(el, pr)));
  // Shared chrome that does not depend on the tab.
  const logo = app.querySelector('.logo');
  out['h1.logo'] = style(logo);
  const tab = app.querySelector('nav.tabs .tab');
  out['nav tab'] = { ...style(tab), box: { w: Math.round(tab.getBoundingClientRect().width), h: Math.round(tab.getBoundingClientRect().height) } };
  const cbtn = app.querySelector('.cbtn');
  if (cbtn) out['console button'] = { ...style(cbtn), box: box(cbtn, app.querySelector('.console').getBoundingClientRect()) };
  const pet = app.querySelector('canvas.pet-canvas');
  if (pet && pet.getClientRects().length) out['console canvas'] = { display: getComputedStyle(pet).display, w: Math.round(pet.getBoundingClientRect().width), h: Math.round(pet.getBoundingClientRect().height) };
  const con = app.querySelector('.console');
  if (con && con.getClientRects().length) out['console'] = { w: Math.round(con.getBoundingClientRect().width), h: Math.round(con.getBoundingClientRect().height), x: Math.round(con.getBoundingClientRect().left - pane.left) };
  const layout = app.querySelector('.layout');
  out['layout'] = { display: getComputedStyle(layout).display, cols: getComputedStyle(layout).gridTemplateColumns, w: Math.round(layout.getBoundingClientRect().width) };
  const as = getComputedStyle(app);
  out['.app'] = { w: Math.round(app.getBoundingClientRect().width), minHeight: px(as.minHeight), fontFamily: as.fontFamily, fontSize: as.fontSize, lineHeight: as.lineHeight, letterSpacing: as.letterSpacing, color: as.color, colorScheme: as.colorScheme };
  const bd = document.querySelector('.backdrop');
  if (bd) out['backdrop'] = box(bd, pane);
  out['scrollbar'] = { w: scroller ? scroller.offsetWidth - scroller.clientWidth : innerWidth - document.documentElement.clientWidth };
  for (const a of anims) a.play();
  return out;
}

/** Field-by-field differences, numbers within 1px. Crew-only tabs make the nav longer, so nav positions are not compared. */
function diff(a, b, path = '') {
  const out = [];
  for (const k of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) {
    const x = a?.[k];
    const y = b?.[k];
    const p = path ? `${path}.${k}` : k;
    if (x && typeof x === 'object') out.push(...diff(x, y, p));
    else if (typeof x === 'number' && typeof y === 'number') {
      if (Math.abs(x - y) > 1) out.push(`${p}: standalone ${x} vs crew-sim ${y}`);
    } else if (x !== y) out.push(`${p}: standalone ${JSON.stringify(x)} vs crew-sim ${JSON.stringify(y)}`);
  }
  return out;
}

async function parityChecks() {
  const out = 'docs/screenshots/parity';
  mkdirSync(out, { recursive: true });
  if (!existsSync(crewBundle)) {
    check(`crew-sim: ${crewBundle} exists (run npm run build:crew)`, false);
    return;
  }
  const vendor = await vendorShims();
  const report = [];
  // 1280x800 pane: the desktop layout. 900x800 pane: under the 960px breakpoint while the WINDOW (1140px) is above it,
  // which only matches the website if the app answers the pane, not the window.
  for (const [label, width, height, shots] of [['1280x800', 1280, 800, !baseline], ['900x800', 900, 800, false]]) {
    const std = await browser.newPage({ viewport: { width, height } });
    std.setDefaultTimeout(45_000);
    std.setDefaultNavigationTimeout(60_000);
    await std.goto(url);
    const sim = await crewSimPage(width, height, vendor);
    const errors = [];
    sim.on('pageerror', (e) => errors.push(e.message));
    await Promise.all([onboard(std), onboard(sim)]);
    const rootBox = await sim.evaluate(() => {
      const r = document.querySelector('.dgcrew-root').getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    check(`crew-sim ${label}: app root fills the pane beside the sidebar`, rootBox.x === SIDEBAR && rootBox.y === TOPBAR && rootBox.w === width && rootBox.h === height, JSON.stringify(rootBox));
    for (const [name, open] of VIEWS) {
      await open(std);
      await open(sim);
      await Promise.all([std.waitForTimeout(name === 'atlas' ? 1500 : 600), sim.waitForTimeout(name === 'atlas' ? 1500 : 600)]);
      const [a, b] = await Promise.all([std.evaluate(measure), sim.evaluate(measure)]);
      const d = diff(a, b);
      check(`crew-sim ${label} ${name}: computed styles match the standalone site`, d.length === 0, d.length ? `${d.length} differences, first: ${d.slice(0, 3).join('; ')}` : `${Object.keys(a).length} elements compared`);
      report.push({ size: label, view: name, differences: d, compared: Object.keys(a) });
      if (name === 'atlas') {
        const mode = (p) => p.evaluate(() => (document.querySelector('canvas.globe-lite') ? 'Lite map (canvas 2D)' : document.querySelector('.atlas canvas') ? 'WebGL globe' : 'no globe canvas'));
        const [ma, mb] = await Promise.all([mode(std), mode(sim)]);
        check(`crew-sim ${label} atlas: same globe renderer as the standalone site`, ma === mb, `standalone ${ma}, crew-sim ${mb}`);
      }
      if (shots) {
        await std.screenshot({ path: `${out}/standalone-${name}.png` });
        await sim.screenshot({ path: `${out}/crew-sim-${name}.png` });
      }
    }
    // Share card PNG: the same blob-URL download path in both pages (a browser download, not the Electron app's handler).
    if (shots) {
      for (const [who, p] of [['standalone', std], ['crew-sim', sim]]) {
        await p.getByRole('button', { name: 'Grimoire', exact: true }).click();
        await p.getByRole('tab', { name: 'Haunting Report' }).click();
        const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20_000 }), p.getByRole('button', { name: /Download PNG/ }).click()]);
        const file = await dl.path();
        const size = file ? readFileSync(file).length : 0;
        check(`${who} ${label}: share card Download PNG saves a PNG file`, dl.suggestedFilename() === 'haunting-report.png' && size > 1000, `${dl.suggestedFilename()} ${size} bytes`);
      }
    }
    // Fixed layers must stay inside the pane while the app scrolls.
    const fixed = await sim.evaluate(async () => {
      const root = document.querySelector('.dgcrew-root');
      const sc = root.querySelector('.dgcrew-scroll') ?? root.closest('.sim-main');
      sc.scrollTop = 400;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const bd = root.querySelector('.backdrop').getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      const res = { scrolled: sc.scrollTop, bdTop: Math.round(bd.top - rr.top), bdLeft: Math.round(bd.left - rr.left), bdW: Math.round(bd.width), rootW: Math.round(rr.width) };
      sc.scrollTop = 0;
      return res;
    });
    check(`crew-sim ${label}: fixed backdrop is pinned to the pane while the app scrolls`, fixed.bdTop === 0 && fixed.bdLeft === 0 && fixed.bdW === fixed.rootW, JSON.stringify(fixed));
    check(`crew-sim ${label}: no page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
    await std.close();
    await sim.close();
  }
  writeFileSync(`${out}/style-diff${baseline ? '-baseline' : ''}.json`, JSON.stringify(report, null, 1) + '\n');
  // The README is maintained by hand once it exists (it also describes scripts/crew-sim-shots.mjs), so it is only
  // written when missing.
  if (!baseline && !existsSync(`${out}/README.md`)) writeFileSync(
    `${out}/README.md`,
    [
      '# Parity screenshots (SIMULATION)',
      '',
      '`standalone-<view>.png`: the standalone website build (dist/) in a 1280x800 window.',
      '',
      '`crew-sim-<view>.png`: the real Crew bundle (ui/dist/index.mjs) in a **simulated** Kiro Crew host page: Tailwind 4.3.3',
      'preflight in `@layer base`, the KiroCrew 0.14.1 base layer and dark tokens (scripts/fixtures/crew-host-sim.css), a 240px',
      'fake sidebar and a 48px fake top bar, so the app pane is also 1280x800. The SDK stub offers no chat, so the Crew-only',
      'tabs say the agent is unavailable. These are NOT screenshots of a native Kiro Crew runtime.',
      '',
      'Synthetic data only: the fictional demo data from onboarding. `style-diff.json` lists every computed-style difference',
      'per view at 1280x800 and 900x800 panes (empty lists mean the styles matched).',
      '',
    ].join('\n'),
  );
}

try {
  if (only !== 'parity') await standaloneChecks();
  if (only !== 'standalone') await parityChecks();
} catch (e) {
  check('browser-checks ran to completion', false, String(e?.message ?? e).split('\n')[0]);
} finally {
  await browser.close();
  await server.close();
  clearTimeout(overall);
}
const failed = results.filter((r) => !r.ok);
console.log(results.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ` (${r.detail})` : ''}`).join('\n'));
process.exit(failed.length ? 1 : 0);
