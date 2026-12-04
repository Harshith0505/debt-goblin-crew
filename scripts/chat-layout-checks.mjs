// Opt-in layout checks of the Talk to Goblin chat against the REAL Kiro Crew 0.14.1 ChatEmbed.
//
// The page is built from the host's own source (website/src/app-sdk + index.css, see
// scripts/fixtures/real-embed-harness/README.md) and loads ui/dist/index.mjs through the host's import map. The
// gateway is a mock: /api/chat* is answered in memory with a SYNTHETIC FIXTURE transcript. No fixture row is AI output
// and nothing here calls a model. The dashboard shell is a 240px sidebar and a 48px top bar, as in browser-checks.
//
// Usage: npm run build:crew && npm run chat-layout-checks -- --harness=<dir of the built harness> [--only=1280x800]
// Writes docs/screenshots/chat/*.png and prints PASS/FAIL lines. Hard timeouts: 15s per step, 60s per page, 420s overall.
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) ?? '').slice(name.length + 3);
const HARNESS = resolve(arg('harness') || process.env.DGC_HARNESS_DIST || '../.scratch/kc-website/dgc-harness-dist');
const BUNDLE = resolve(arg('bundle') || 'ui/dist/index.mjs');
const ONLY = arg('only');
const OUT = 'docs/screenshots/chat';
const ORIGIN = 'http://real-embed-harness.test';
const SIDEBAR = 240;
const TOPBAR = 48;
const PAGE_MS = 60_000;

if (!existsSync(join(HARNESS, 'index.html')) || !existsSync(join(HARNESS, 'vendor/kirocrew-app-sdk.mjs'))) {
  console.error(`chat-layout-checks: no built harness at ${HARNESS}. See scripts/fixtures/real-embed-harness/README.md.`);
  process.exit(1);
}
if (!existsSync(BUNDLE)) {
  console.error(`chat-layout-checks: ${BUNDLE} is missing (run npm run build:crew)`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
const overall = setTimeout(() => {
  console.error('chat-layout-checks: overall 420s timeout');
  process.exit(2);
}, 420_000);

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.wasm': 'application/wasm' };

// ── Synthetic fixture transcript (22 rows): short and long rows, runs of goblin rows, a 2-hour pause. ──
const F = 'SYNTHETIC TEST FIXTURE';
function fixtureRows(now) {
  const at = (min) => new Date(now - min * 60_000).toISOString();
  const stats = { turn_stats: { elapsed_ms: 4200, credits: 0.12, model: 'fixture-model-id' } };
  const rows = [];
  const u = (min, text) => rows.push({ role: 'user', content: `${text}`, ts: at(min) });
  const a = (min, text, last) => rows.push({ role: 'assistant', content: text, ts: at(min), meta: last ? stats : {} });
  u(240, `${F}: ok`);
  a(239, `${F} (not AI output). Short reply.`, true);
  u(238, `${F}: how bad is coffee?`);
  a(237, `${F} (not AI output). Coffee cost you **$84.20** this period.`, false);
  a(237, `${F}: a second goblin bubble in the same run.\n\n- **$12.50** on Tuesday-ish\n- **$9.10** elsewhere`, true);
  u(236, `${F}: Thanks!`);
  a(235, `${F} (not AI output). ${'A long paragraph that wraps over several lines to show how a long goblin reply reads in the bubble. '.repeat(4)}`, true);
  for (let i = 0; i < 6; i++) {
    u(120 - i * 3, `${F}: follow-up ${i + 1}`);
    a(119 - i * 3, `${F} (not AI output). Reply ${i + 1}: the **$${(20 + i * 7).toFixed(2)}** figure.`, true);
  }
  u(90, `${F}: last one before the share`);
  a(89, `${F} (not AI output). Fine.`, false);
  a(89, `${F}: and a second bubble in this run, so a grouped pair sits at the bottom.`, true);
  return rows;
}

/** One mock gateway per page. `failNext` makes the next POST /api/chat fail once with a 500. */
function mockGateway() {
  const slots = new Map();
  const posts = [];
  const g = { slots, posts, failNext: false, replyDelay: 3200 };
  g.route = async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname;
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/api/chat/slots' && req.method() === 'POST') {
      const b = JSON.parse(req.postData() || '{}');
      slots.set(b.name, { running: false, messages: fixtureRows(Date.now()) });
      return json(200, { key: b.name });
    }
    if (p === '/api/chat' && req.method() === 'POST') {
      const b = JSON.parse(req.postData() || '{}');
      posts.push(b);
      if (g.failNext) {
        g.failNext = false;
        return json(500, { error: 'SYNTHETIC failure for the retry check' });
      }
      const s = slots.get(b.slot);
      if (!s) return json(404, { error: 'no slot' });
      s.messages.push({ role: 'user', content: b.message, ts: new Date().toISOString(), meta: b.meta ?? {} });
      s.running = true;
      const half = `${F} (not AI output). Streaming the reply`;
      setTimeout(() => s.messages.push({ role: 'streaming', content: half, ts: new Date().toISOString() }), g.replyDelay * 0.6);
      setTimeout(() => {
        s.messages = s.messages.filter((m) => m.role !== 'streaming');
        s.messages.push({ role: 'assistant', content: `${half}, finished: **$300.00** budget.`, ts: new Date().toISOString(), meta: { turn_stats: { elapsed_ms: g.replyDelay, credits: 0.08, model: 'fixture-model-id' } } });
        s.running = false;
      }, g.replyDelay);
      return json(200, { queued: false });
    }
    const m = /^\/api\/chat\/slots\/([^/]+)$/.exec(p);
    if (m && slots.has(decodeURIComponent(m[1]))) {
      const s = slots.get(decodeURIComponent(m[1]));
      return json(200, { key: decodeURIComponent(m[1]), title: 'Debt Goblin', agent: 'debt-goblin', running: s.running, messages: s.messages, next_before: 0 });
    }
    return json(404, { error: 'not in harness' });
  };
  return g;
}

async function harnessPage(browser, width, height, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: width + SIDEBAR, height: height + TOPBAR }, reducedMotion: opts.reducedMotion ?? 'no-preference' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  // 15 s per step; a scenario page is cut at PAGE_MS.
  page.setDefaultNavigationTimeout(30_000);
  const gw = mockGateway();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(`${ORIGIN}/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p.startsWith('/api/')) return gw.route(route);
    if (p === '/app/index.mjs') return route.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(BUNDLE) });
    const f = join(HARNESS, p === '/' ? 'index.html' : p);
    if (existsSync(f) && statSync(f).isFile()) return route.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? 'application/octet-stream', body: readFileSync(f) });
    return route.fulfill({ status: 404, body: 'not in harness' });
  });
  await page.goto(`${ORIGIN}/`);
  return { page, ctx, gw, errors };
}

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

/** Boxes and scroll state, all in window coordinates. */
const geometry = (page) =>
  page.evaluate(() => {
    const box = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) };
    };
    const q = (s) => document.querySelector(s);
    const root = q('.dgcrew-root');
    const outer = q('.dgcrew-scroll');
    const body = q('.panel-body');
    const sc = q('.dgc-embed .chat-container');
    const composer = q('.dgc-embed [data-composer-editor]') ?? q('.dgc-form textarea');
    const send = q('.dgc-embed button[aria-label="Send message"]') ?? q('.dgc-embed [data-testid^="stop-button"]') ?? q('.dgc-form .dgc-send');
    const head = q('.dgc-head');
    const embedRoot = q('.dgc-embed > div');
    return {
      pane: box(root),
      head: box(head),
      composer: box(composer),
      send: box(send),
      outer: outer && { top: outer.scrollTop, overflow: outer.scrollHeight - outer.clientHeight },
      body: body && { overflow: body.scrollHeight - body.clientHeight, overflowY: getComputedStyle(body).overflowY },
      scroller: sc && { left: Math.round(sc.scrollLeft), wide: sc.scrollWidth - sc.clientWidth, top: Math.round(sc.scrollTop), overflow: sc.scrollHeight - sc.clientHeight, fromBottom: Math.round(sc.scrollHeight - sc.clientHeight - sc.scrollTop), h: sc.clientHeight, tab: sc.getAttribute('tabindex') },
      embedDisplay: embedRoot && getComputedStyle(embedRoot).display,
      // Any element in the transcript scrolled sideways (a clipped bubble).
      panned: [...document.querySelectorAll('.dgc-embed .chat-container *')].filter((e) => e.scrollLeft > 0).length,
      jump: !!q('.dgc-embed [data-testid="jump-to-bottom"]'),
      // Scroll containers inside the talk view other than the transcript and the composer field (should be none).
      extraScrollers: [...document.querySelectorAll('.dgc-talk *')].filter((e) => {
        const cs = getComputedStyle(e);
        return /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1 && !e.matches('.chat-container, textarea, [data-composer-editor]');
      }).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`),
    };
  });

const within = (b, pane) => !!b && !!pane && b.top >= pane.top - 1 && b.bottom <= pane.bottom + 1 && b.left >= pane.left - 1 && b.right <= pane.right + 1;
const settle = (page, ms = 400) => page.waitForTimeout(ms);
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

/** The panel in view, as the app does for a tab press on a narrow window (App.tsx go()). Desktop leaves it. */
async function panelInView(page, narrow) {
  if (!narrow) return;
  await page.evaluate(() => {
    const sc = document.querySelector('.dgcrew-scroll');
    const panel = document.querySelector('.layout > .panel');
    if (sc && panel) sc.scrollTop += panel.getBoundingClientRect().top - sc.getBoundingClientRect().top;
  });
  await settle(page, 300);
}

async function assertComposer(page, label, where, narrow) {
  await panelInView(page, narrow);
  const g = await geometry(page);
  check(`${label} ${where}: composer and send button inside the visible pane`, within(g.composer, g.pane) && within(g.send, g.pane), `pane ${JSON.stringify(g.pane)} composer ${JSON.stringify(g.composer)} send ${JSON.stringify(g.send)}`);
  check(`${label} ${where}: chat header inside the visible pane`, within(g.head, g.pane), JSON.stringify(g.head));
  check(`${label} ${where}: panel body does not scroll`, g.body && g.body.overflow <= 1 && g.body.overflowY === 'hidden', JSON.stringify(g.body));
  check(`${label} ${where}: no other scroll region in the chat`, g.extraScrollers.length === 0, g.extraScrollers.join(', '));
  if (g.scroller) check(`${label} ${where}: history never pans sideways`, g.scroller.left === 0 && g.scroller.wide <= 1 && g.panned === 0, `scrollLeft ${g.scroller.left}, extra width ${g.scroller.wide}, panned rows ${g.panned}`);
  const floor = where === 'multiline' || where === 'retry shown' ? 50 : 100;
  if (g.scroller) check(`${label} ${where}: the history keeps at least ${floor}px`, g.scroller.h >= floor, `${g.scroller.h}px, app scroller at ${g.outer.top}`);
  return g;
}

async function runSize(browser, label, width, height) {
  const narrow = width <= 960;
  const { page, ctx, gw, errors } = await harnessPage(browser, width, height);
  try {
    await onboard(page);
    const outerBefore = await page.evaluate(() => document.querySelector('.dgcrew-scroll')?.scrollTop ?? 0);
    await page.locator('nav.tabs .tab', { hasText: 'Talk to Goblin' }).click();
    await page.locator('.dgc-talk').waitFor();
    if (process.env.DGC_DEBUG) console.log('outer scrollTop before the tab press', outerBefore, 'after', await page.evaluate(() => document.querySelector('.dgcrew-scroll')?.scrollTop));
    await settle(page, 600);

    // Empty conversation (before consent): pre-chat composer.
    await assertComposer(page, label, 'empty', narrow);
    await shot(page, `empty-${label}`);

    // Consent flow.
    await page.locator('.dgc-chip').first().click();
    await page.getByRole('dialog').waitFor();
    await settle(page);
    await shot(page, `consent-${label}`);
    check(`${label} consent: nothing posted before Agree`, gw.posts.length === 0, `${gw.posts.length} posts`);
    await page.getByRole('button', { name: 'Agree & send' }).click();
    await page.locator('.dgc-embed .chat-container').waitFor();

    // Typing indicator while the (synthetic) turn runs, before any reply text.
    await page.locator('.dgc-typing').waitFor({ timeout: 5000 });
    const typing = await page.evaluate(() => ({
      ours: [...document.querySelectorAll('.dgc-typing')].filter((e) => e.getClientRects().length).length,
      builtin: [...document.querySelectorAll('[data-testid="chat-footer"]')].filter((e) => e.getClientRects().length).length,
      status: document.querySelector('.dgc-state')?.textContent,
    }));
    check(`${label} typing: one indicator (ours), the host's Thinking row hidden`, typing.ours === 1 && typing.builtin === 0, JSON.stringify(typing));
    check(`${label} typing: header says Goblin is thinking...`, typing.status === 'Goblin is thinking...', typing.status);
    await shot(page, `typing-${label}`);
    await page.locator('.dgc-msg-streaming').waitFor({ timeout: 8000 });
    const streamingDots = await page.locator('.dgc-typing').evaluateAll((els) => els.filter((e) => e.getClientRects().length).length);
    check(`${label} typing: dots step aside once reply text streams`, streamingDots === 0, `${streamingDots} visible`);
    await page.locator('.dgc-msg-goblin', { hasText: 'finished: ' }).first().waitFor({ timeout: 10_000 });
    await page.waitForFunction(() => document.querySelector('.dgc-state')?.textContent === 'Listening', null, { timeout: 10_000 });
    await settle(page, 800);

    // 20+ messages, at the bottom.
    let g = await assertComposer(page, label, '22+ messages', narrow);
    const rows = await page.evaluate(() => ({
      msgs: document.querySelectorAll('.dgc-msg').length,
      goblinGroups: document.querySelectorAll('.dgc-msg-goblin.dgc-last').length,
      avatars: document.querySelectorAll('.dgc-msg-goblin canvas.dgc-avatar').length,
      grouped: document.querySelectorAll('.dgc-msg-goblin:not(.dgc-last)').length,
      stats: document.querySelectorAll('[data-testid="turn-stats"]').length,
      details: document.querySelectorAll('.dgc-details').length,
      divider: document.querySelectorAll('.dgc-divider').length,
      rawJson: document.querySelector('.chat-container')?.textContent?.includes('debt-goblin-context') ?? false,
      userBg: (() => { const b = document.querySelector('.dgc-msg-user .message-bubble'); return b ? getComputedStyle(b).backgroundImage.slice(0, 40) : null; })(),
      goblinMax: (() => { const r = document.querySelector('.dgc-msg-goblin'); const c = r?.parentElement; return r && c ? Math.round((r.getBoundingClientRect().width / c.getBoundingClientRect().width) * 100) : null; })(),
    }));
    check(`${label} transcript: embed root is a flex column (host utilities intact)`, g.embedDisplay === 'flex', g.embedDisplay);
    check(`${label} transcript: history scrolls inside the embed and starts at the bottom`, g.scroller && g.scroller.overflow > 0 && g.scroller.fromBottom <= 2, JSON.stringify(g.scroller));
    check(`${label} transcript: rows drawn through our renderers, grouped, one avatar per goblin group`, rows.msgs >= 8 && rows.grouped >= 1 && rows.avatars === rows.goblinGroups, JSON.stringify(rows));
    check(`${label} transcript: no host turn-stats line, figures behind Details`, rows.stats === 0 && rows.details >= 1, `turn-stats ${rows.stats}, details ${rows.details}`);
    check(`${label} transcript: no raw context JSON`, !rows.rawJson);
    check(`${label} transcript: goblin bubbles at most about 82% wide`, rows.goblinMax !== null && rows.goblinMax <= 83, `${rows.goblinMax}%`);
    check(`${label} transcript: history scroller is a tab stop`, g.scroller?.tab === '0', g.scroller?.tab);
    await shot(page, `long-${label}`);

    // Scroll up: position kept across polls, jump-to-latest appears.
    const box = await page.locator('.dgc-embed .chat-container').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const outerAt = (await geometry(page)).outer.top;
    await page.mouse.wheel(0, -700);
    await settle(page, 600);
    const up1 = (await geometry(page)).scroller.top;
    await settle(page, 2200);
    g = await geometry(page);
    check(`${label} scroll up: position kept while the embed polls`, Math.abs(g.scroller.top - up1) <= 2 && g.scroller.fromBottom > 100, `before ${up1}, after ${g.scroller.top}, from bottom ${g.scroller.fromBottom}`);
    check(`${label} scroll up: jump-to-latest shown`, g.jump);
    check(`${label} scroll up: the wheel scrolled the history, not the app`, g.outer.top === outerAt, `outer ${outerAt} -> ${g.outer.top}`);
    await shot(page, `scrolled-up-${label}`);
    await page.locator('.dgc-embed [data-testid="jump-to-bottom"]').click();
    await settle(page, 900);
    g = await geometry(page);
    check(`${label} jump: back at the latest message, pill gone`, g.scroller.fromBottom <= 2 && !g.jump, JSON.stringify(g.scroller));
    await shot(page, `latest-${label}`);

    // Keyboard: Tab reaches the history and the composer; PageUp scrolls the history.
    await page.locator('.dgc-head').click({ position: { x: 5, y: 5 } });
    let sawScroller = false;
    let tabs = 0;
    for (; tabs < 40; tabs++) {
      await page.keyboard.press('Tab');
      const at = await page.evaluate(() => (document.activeElement?.matches('.chat-container') ? 'scroller' : document.activeElement?.matches('[data-composer-editor]') ? 'composer' : ''));
      if (at === 'scroller') sawScroller = true;
      if (at === 'composer') break;
    }
    check(`${label} keyboard: Tab reaches the history, then the composer`, sawScroller && tabs < 40, `${tabs + 1} presses`);
    await page.locator('.dgc-embed .chat-container').focus();
    const beforePg = (await geometry(page)).scroller.top;
    await page.keyboard.press('PageUp');
    await settle(page, 500);
    const afterPg = (await geometry(page)).scroller.top;
    check(`${label} keyboard: PageUp scrolls the history`, afterPg < beforePg - 50, `${beforePg} -> ${afterPg}`);
    await page.locator('.dgc-embed [data-composer-editor]').focus();

    // Shift+Enter is a new line, long multiline input grows up to composerMaxHeight.
    const posts0 = gw.posts.length;
    const sendBtn = page.locator('.dgc-embed button[aria-label="Send message"]');
    check(`${label} composer: send disabled while empty`, await sendBtn.isDisabled());
    await page.keyboard.type('line one');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('line two');
    for (let i = 3; i <= 9; i++) {
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.type(`line ${i} of a long multiline question`);
    }
    await settle(page, 300);
    const ta = await page.evaluate(() => {
      const t = document.querySelector('.dgc-embed [data-composer-editor]');
      return { lines: t.value.split('\n').length, h: Math.round(t.getBoundingClientRect().height), scrolls: t.scrollHeight > t.clientHeight };
    });
    check(`${label} composer: Shift+Enter adds lines without sending`, ta.lines === 9 && gw.posts.length === posts0, JSON.stringify(ta));
    check(`${label} composer: grows to composerMaxHeight (120px) then scrolls`, ta.h >= 100 && ta.h <= 122 && ta.scrolls, JSON.stringify(ta));
    await assertComposer(page, label, 'multiline', narrow);
    await shot(page, `multiline-${label}`);

    // Enter sends once; the hold blocks a second send until the turn ends; Stop is offered. Without the host's push
    // channel the embed learns `running` from its idle poll (every 5 s, ChatEmbed.tsx embedPollInterval), so this
    // turn runs longer.
    gw.replyDelay = 9000;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    check(`${label} send: Enter sent exactly one message`, gw.posts.length === posts0 + 1, `${gw.posts.length - posts0} posts`);
    const stopShown = await page.locator('.dgc-embed [data-testid^="stop-button"]').first().waitFor({ timeout: 7000 }).then(() => true, () => false);
    const hold = await page.evaluate(() => ({ disabled: document.querySelector('.dgc-embed [data-composer-editor]')?.disabled }));
    hold.stop = stopShown;
    await page.keyboard.press('Enter');
    await settle(page, 300);
    check(`${label} send: composer held while the turn runs (no duplicate send)`, hold.disabled === true && gw.posts.length === posts0 + 1, JSON.stringify(hold));
    check(`${label} send: Stop button shown while running`, hold.stop);
    await shot(page, `hold-stop-${label}`);
    gw.replyDelay = 3200;
    await page.waitForFunction(() => document.querySelector('.dgc-state')?.textContent === 'Listening', null, { timeout: 15_000 });
    await settle(page, 600);

    // Suggestions: collapsed into one toggle once there are messages; a chip is a follow-up with only the question.
    const collapsed = await page.locator('.dgc-chips').count();
    check(`${label} chips: collapsed to one Suggestions toggle`, collapsed === 0 && (await page.getByRole('button', { name: /Suggestions/ }).count()) === 1);
    await page.getByRole('button', { name: /Suggestions/ }).click();
    await settle(page, 300);
    await assertComposer(page, label, 'chips open', narrow);
    await shot(page, `chips-${label}`);
    const chipText = await page.locator('.dgc-chip').first().textContent();
    await page.locator('.dgc-chip').first().click();
    await page.waitForFunction(() => document.querySelector('.dgc-state')?.textContent === 'Listening', null, { timeout: 15_000 });
    await settle(page, 800);
    const last = gw.posts[gw.posts.length - 1];
    check(`${label} follow-up: chip sent only its question`, last?.message === chipText && !String(last?.message).includes('debt-goblin-context'), String(last?.message).slice(0, 60));
    await assertComposer(page, label, 'follow-up', narrow);
    await shot(page, `follow-up-${label}`);

    // Retry: a failed chip send shows Retry, which sends the same question again.
    gw.failNext = true;
    await page.getByRole('button', { name: /Suggestions/ }).click();
    await page.locator('.dgc-chip').nth(1).click();
    await page.getByRole('button', { name: 'Retry' }).waitFor({ timeout: 8000 });
    await settle(page, 300);
    await shot(page, `retry-${label}`);
    await assertComposer(page, label, 'retry shown', narrow);
    const before = gw.posts.length;
    await page.getByRole('button', { name: 'Retry' }).click();
    await page.waitForFunction(() => !document.querySelector('.dgc-retry'), null, { timeout: 8000 });
    check(`${label} retry: Retry resends the failed question once`, gw.posts.length === before + 1);
    await page.waitForFunction(() => document.querySelector('.dgc-state')?.textContent === 'Listening', null, { timeout: 15_000 });

    check(`${label}: no page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
  } finally {
    await ctx.close();
  }
}

async function runReduced(browser) {
  const { page, ctx, errors } = await harnessPage(browser, 1280, 800, { reducedMotion: 'reduce' });
  try {
    await onboard(page);
    await page.locator('nav.tabs .tab', { hasText: 'Talk to Goblin' }).click();
    await page.locator('.dgc-chip').first().click();
    await page.getByRole('button', { name: 'Agree & send' }).click();
    await page.locator('.dgc-typing').waitFor({ timeout: 8000 });
    const anim = await page.evaluate(() => [...document.querySelectorAll('.dgc-typing-bubble > i, .dgc-dot')].map((e) => getComputedStyle(e).animationName));
    check('reduced motion: typing dots and status dot are static', anim.length >= 3 && anim.every((a) => a === 'none'), anim.join(','));
    await shot(page, 'reduced-motion-1280x800');
    check('reduced motion: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  } finally {
    await ctx.close();
  }
}

const withTimeout = (name, p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${name}: page timeout ${PAGE_MS / 1000}s`)), PAGE_MS))]);
const browser = await chromium.launch();
try {
  for (const [label, w, h] of [['1280x800', 1280, 800], ['1024x700', 1024, 700], ['390x844', 390, 844]]) {
    if (ONLY && ONLY !== label) continue;
    try {
      await withTimeout(label, runSize(browser, label, w, h));
    } catch (e) {
      check(`${label}: scenario ran to completion`, false, String(e?.message ?? e).split('\n')[0]);
    }
  }
  if (!ONLY || ONLY === 'reduced') {
    try {
      await withTimeout('reduced', runReduced(browser));
    } catch (e) {
      check('reduced motion: scenario ran to completion', false, String(e?.message ?? e).split('\n')[0]);
    }
  }
} finally {
  await browser.close();
  clearTimeout(overall);
}
const failed = results.filter((r) => !r.ok);
console.log(results.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ` (${r.detail})` : ''}`).join('\n'));
console.log(`\n${results.length - failed.length}/${results.length} passed. REAL ChatEmbed (KiroCrew 0.14.1 source) with a mock gateway and SYNTHETIC fixtures.`);
process.exit(failed.length ? 1 : 0);
