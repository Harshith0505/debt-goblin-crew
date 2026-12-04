// Standalone-preview browser checks (accessibility basics and responsive layout) with synthetic demo data.
// These run the standalone web build, NOT Kiro Crew. Screenshots are labelled standalone previews.
// Usage: npm run build:web (or build), then npm run browser-checks. Hard timeouts: 45s per step, 150s overall.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const overall = setTimeout(() => {
  console.error('browser-checks: overall 150s timeout');
  process.exit(2);
}, 150_000);
const out = 'docs/screenshots/standalone-preview';
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { strictPort: true } });
const url = 'http://localhost:4173/';
const browser = await chromium.launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

try {
  for (const [label, width, height] of [['390x844', 390, 844], ['1280x800', 1280, 800]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(45_000);
    await page.goto(url);
    await page.getByLabel('Creature name').waitFor();
    check(`${label}: creature name input has an accessible label`, true);
    await page.getByLabel('Creature name').fill('Mortimer');
    for (let i = 0; i < 2; i++) await page.getByText('Next', { exact: true }).click();
    await page.getByText('Load demo data').click();
    await page.getByText(/Loaded the fictional demo/).waitFor();
    for (let i = 0; i < 2; i++) await page.getByText('Next', { exact: true }).click();
    await page.getByText('Begin the hatching').click();
    await page.getByText('Meet Mortimer').click();
    await page.getByText('Ledger status').waitFor();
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
} finally {
  await browser.close();
  await server.close();
  clearTimeout(overall);
}
const failed = results.filter((r) => !r.ok);
const lines = results.map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
writeFileSync(`${out}/README.md`, 'Standalone web preview screenshots with synthetic demo data. These are NOT Kiro Crew runtime evidence.\n');
console.log(lines.join('\n'));
process.exit(failed.length ? 1 : 0);
