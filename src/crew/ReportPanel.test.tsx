// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { demoTransactions } from '../finance';
import type { Transaction } from '../finance';
import { TEMPLATES } from '../dialogue';
import { defaultState, derive } from '../ui/state';
import type { GameState } from '../ui/state';
import { formatMoney } from '../util';
import { buildAgentContext, DEFAULT_CONTEXT_OPTIONS } from './context';
import type { AgentContext } from './context';
import { buildHauntingReportMarkdown, buildHauntingReportView, closingRemark, REPORT_FILENAME } from './report';

const download = vi.hoisted(() => ({ calls: [] as { blob: Blob; name: string }[] }));
vi.mock('../ui/download', () => ({ downloadBlob: (blob: Blob, name: string) => download.calls.push({ blob, name }) }));

import { ReportPanel } from './ReportPanel';

HTMLCanvasElement.prototype.getContext = (() => null) as never;
afterEach(cleanup);
beforeEach(() => (download.calls.length = 0));

const NOW = Date.parse('2025-03-25T12:00:00Z');
const TODAY = '2025-03-25';

/** Synthetic fixture: the fictional demo ledger with a fixed budget, and settings that allow motion. */
function fixture(over: Partial<GameState> = {}, settings: Partial<GameState['settings']> = {}) {
  const base = defaultState(NOW);
  const s: GameState = { ...base, onboarded: true, transactions: demoTransactions(), budget: { monthlyCents: 30000, perCategory: {} }, ...over, settings: { ...base.settings, reducedMotion: false, horror: 2, effects: 'full', ...settings } };
  const d = derive(s, TODAY);
  return { s, d, ctx: buildAgentContext(s, d, DEFAULT_CONTEXT_OPTIONS) };
}

function generate(s: GameState, d: ReturnType<typeof derive>) {
  render(<ReportPanel state={s} d={d} today={TODAY} />);
  fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
  return document.querySelector('article.dgcrew-report-tome') as HTMLElement;
}

/** Every cents value the engine put in the context. A rendered amount must be one of these. */
function engineCents(ctx: AgentContext): Set<number> {
  const c = ctx.calculated;
  const h = ctx.hypothetical;
  return new Set([
    c.netSpendCents,
    c.essentialCents,
    c.discretionaryCents,
    c.incomeCents,
    c.refundCents,
    c.monthlyDiscretionaryBudgetCents,
    ...(c.categories ?? []).map((k) => k.spentCents),
    ...(h ? [...h.scenarios, ...(h.combined ? [h.combined] : [])].flatMap((r) => [r.removedThisPeriodCents, r.perWeekCents, r.perMonthCents, r.perYearCents]) : []),
  ]);
}

const MONEY = /-?\$[\d,]+\.\d{2}/g;

describe('Haunting Report panel', () => {
  it('renders every section from the engine output, with headings in order', () => {
    const { s, d, ctx } = fixture();
    const tome = generate(s, d);
    expect(tome).toBeTruthy();
    const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)));
    expect(levels[0]).toBe(2);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    const names = within(tome)
      .getAllByRole('heading')
      .map((h) => h.textContent);
    expect(names).toEqual([`${ctx.creature.personality} reports`, 'Spending overview', 'Creature monitor', 'Most fed categories', 'Active mutations and their evidence', 'Recovery suggestions', 'What-if savings']);
    // Avatar from the existing renderer, labelled for screen readers.
    expect(within(tome).getByRole('img', { name: new RegExp(`^${ctx.creature.personality}, a `) }).tagName).toBe('CANVAS');
    // Title and period.
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Haunting Report');
    expect(tome.textContent).toContain(`${ctx.period.start} to ${ctx.period.end}`);
    // Budget meter and the reused monitor carry the engine values.
    const meter = within(tome).getByRole('progressbar', { name: 'Budget used' });
    expect(meter.getAttribute('aria-valuetext')).toBe(`${ctx.calculated.budgetUsedPercent}% of the monthly budget used`);
    const read = [...tome.querySelectorAll('.mon-read dd')].map((x) => x.textContent);
    expect(read).toEqual([`${ctx.creature.healthOutOf100}/100`, `${ctx.creature.corruptionOutOf100}/100`, `${Math.round(ctx.calculated.paceRatio * 100)}%`, `${ctx.calculated.budgetUsedPercent}%`]);
    // Mutations with their evidence receipts.
    const muts = ctx.calculated.mutations!;
    expect(muts.length).toBeGreaterThan(0);
    const entries = tome.querySelectorAll('.dgcrew-report-entries > li');
    expect(entries.length).toBe(muts.length);
    muts.forEach((m, i) => {
      expect(entries[i].textContent).toContain(m.evidence);
      expect(entries[i].querySelector('.stamp')?.textContent).toContain(String(m.evidenceCount));
    });
    // Recovery suggestions, one per harmful mutation.
    const harmful = muts.filter((m) => !m.benign);
    const rec = [...tome.querySelectorAll('.dgcrew-report-recovery li')].map((x) => x.textContent);
    expect(rec).toEqual(harmful.map((m) => `Recovery: Recovery · ${m.suggestedRecovery} for ${m.name}`));
  });

  it('lists the biggest discretionary categories only, in the engine order', () => {
    const { s, d, ctx } = fixture();
    const tome = generate(s, d);
    const rows = [...tome.querySelectorAll('.dgcrew-report-cats .cat-row')];
    const expected = ctx.calculated.categories!.filter((k) => !k.essential).slice(0, 5);
    expect(rows.map((r) => r.querySelector('.cat-amt')!.textContent)).toEqual(expected.map((k) => formatMoney(k.spentCents)));
    expect(rows.map((r) => r.textContent)).toEqual(expected.map((k, i) => `${i + 1}${k.name}${formatMoney(k.spentCents)}`));
  });

  it('labels hypothetical savings and keeps them apart from actual figures', () => {
    const { s, d, ctx } = fixture();
    const tome = generate(s, d);
    const h = ctx.hypothetical!;
    expect(h.scenarios.length).toBeGreaterThan(0);
    const whatIf = within(tome).getByRole('region', { name: 'What-if savings' });
    expect(whatIf.classList.contains('dgcrew-report-whatif')).toBe(true);
    expect(whatIf.textContent).toContain('Hypothetical · not money you saved');
    expect(whatIf.textContent).toContain(h.label);
    const rows = [...h.scenarios, ...(h.combined ? [h.combined] : [])];
    const items = whatIf.querySelectorAll('.dgcrew-report-scenario');
    expect(items.length).toBe(rows.length);
    rows.forEach((r, i) => {
      expect(items[i].getAttribute('aria-label')).toBe(`Hypothetical: ${r.label}`);
      const cents = [...items[i].querySelectorAll('[data-cents]')].map((x) => Number(x.getAttribute('data-cents')));
      expect(cents).toEqual([r.perWeekCents, r.perMonthCents, r.perYearCents, r.removedThisPeriodCents]);
      for (const dt of items[i].querySelectorAll('dt')) expect(dt.textContent).toMatch(/^Hypothetical, /);
    });
    // The actual-spending section holds only calculated values and is tagged as such.
    const actual = within(tome).getByRole('region', { name: 'Spending overview' });
    expect(actual.textContent).toContain('Calculated · actual spending');
    expect(actual.querySelector('.dgcrew-report-whatif, .hypo-box')).toBeNull();
    const c = ctx.calculated;
    const actualCents = new Set([c.discretionaryCents, c.monthlyDiscretionaryBudgetCents, c.essentialCents, c.netSpendCents, c.incomeCents, c.refundCents]);
    for (const x of actual.querySelectorAll('[data-cents]')) expect(actualCents.has(Number(x.getAttribute('data-cents')))).toBe(true);
    expect(actual.compareDocumentPosition(whatIf) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders no number that is not in the engine output', () => {
    const { s, d, ctx } = fixture();
    const tome = generate(s, d);
    const allowed = engineCents(ctx);
    const tagged = [...tome.querySelectorAll('[data-cents]')];
    expect(tagged.length).toBeGreaterThan(10);
    for (const x of tagged) {
      const v = Number(x.getAttribute('data-cents'));
      expect(allowed.has(v)).toBe(true);
      expect(x.textContent).toBe(formatMoney(v));
    }
    // Free text too: mutation evidence sentences and the closing remark carry engine-formatted amounts only.
    const remark = closingRemark({ analysis: d.ctx, stage: s.pet.stage, mutations: d.mutations }, s.pet.personality, `${ctx.period.start}:${s.pet.personality}`);
    const textual = new Set([...[...allowed].map(formatMoney), ...Object.values(remark?.facts ?? {}), ...(ctx.calculated.mutations ?? []).flatMap((m) => m.evidence.match(MONEY) ?? [])]);
    for (const amount of tome.textContent!.match(MONEY) ?? []) expect(textual.has(amount)).toBe(true);
    // The view is a copy of the context, not a recalculation.
    const v = buildHauntingReportView(ctx);
    expect(v.budget).toMatchObject({ discretionaryCents: ctx.calculated.discretionaryCents, monthlyBudgetCents: ctx.calculated.monthlyDiscretionaryBudgetCents, usedPercent: ctx.calculated.budgetUsedPercent, paceRatio: ctx.calculated.paceRatio });
    expect(v.vitals).toEqual({ health: ctx.creature.healthOutOf100, corruption: ctx.creature.corruptionOutOf100 });
  });

  it('ends with a personality remark from the dialogue templates, without merchants', () => {
    const { s, d, ctx } = fixture({}, {});
    const tome = generate(s, d);
    const remark = closingRemark({ analysis: d.ctx, stage: s.pet.stage, mutations: d.mutations }, s.pet.personality, `${ctx.period.start}:${s.pet.personality}`)!;
    expect(remark).not.toBeNull();
    expect(TEMPLATES.some((t) => t.id === remark.id)).toBe(true);
    expect(Object.keys(remark.facts).some((k) => /Merchant$|^coffeeAmount$/.test(k))).toBe(false);
    const close = tome.querySelector('.dgcrew-report-remark')!;
    expect(close.textContent).toContain(remark.text);
    expect(close.textContent).toContain(buildHauntingReportView(ctx).voice.close);
    const merchants = d.mutations.flatMap((m) => m.evidence.merchants).map((x) => x.toLowerCase());
    expect(merchants.length).toBeGreaterThan(0);
    for (const name of merchants) expect(close.textContent!.toLowerCase()).not.toContain(name);
  });

  it('copies and downloads the unchanged Markdown', async () => {
    const { s, d, ctx } = fixture();
    const writeText = vi.fn(async (_: string) => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    generate(s, d);
    const md = buildHauntingReportMarkdown(ctx);
    expect(screen.getByLabelText('Haunting report in Markdown').textContent).toBe(md);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Markdown' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Copied to the clipboard.'));
    expect(writeText).toHaveBeenCalledWith(md);
    fireEvent.click(screen.getByRole('button', { name: 'Download Markdown' }));
    expect(download.calls.length).toBe(1);
    expect(download.calls[0].name).toBe(REPORT_FILENAME);
    expect(download.calls[0].blob.type).toBe('text/markdown;charset=utf-8');
    expect(await download.calls[0].blob.text()).toBe(md);
    expect(screen.getByRole('status').textContent).toBe('Saved as a Markdown file.');
  });

  it('explains a blocked clipboard', async () => {
    const { s, d } = fixture();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => Promise.reject(new Error('denied')) }, configurable: true });
    generate(s, d);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Markdown' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Copying is not allowed here. Use Download Markdown instead.'));
  });

  it('shows an empty state for an empty ledger', () => {
    const { s, d } = fixture({ transactions: [] });
    render(<ReportPanel state={s} d={d} today={TODAY} />);
    expect(screen.getByText('Nothing to report yet')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Generate report' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Copy Markdown' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Download Markdown' }) as HTMLButtonElement).disabled).toBe(true);
    expect(document.querySelector('article')).toBeNull();
    expect(screen.queryByLabelText('Haunting report in Markdown')).toBeNull();
  });

  it('shows a hint before generating and calm empty sections for an essentials-only ledger', () => {
    const rent: Transaction[] = [{ id: 'r1', date: '2025-03-02', time: '08:10', description: 'Raven Court rent', amountCents: -120000, category: 'rent' }];
    const { s, d, ctx } = fixture({ transactions: rent });
    render(<ReportPanel state={s} d={d} today={TODAY} />);
    expect(document.querySelector('.dgcrew-report-hint')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    const tome = document.querySelector('article') as HTMLElement;
    expect(ctx.calculated.discretionaryCents).toBe(0);
    expect(tome.textContent).toContain('No discretionary spending this period.');
    expect(tome.textContent).toContain('The simulation found nothing to remove from this period.');
    expect(tome.querySelectorAll('.dgcrew-report-scenario').length).toBe(0);
    expect(tome.textContent).toContain('No harmful mutation to exorcise.');
    expect(tome.textContent).toContain('Over their own limit: none.');
  });

  it('stops its own motion under Reduced motion and Calm, and follows horror intensity', () => {
    let { s, d } = fixture();
    generate(s, d);
    const root = document.querySelector('.dgcrew-report')!;
    expect(root.classList.contains('dgcrew-report--still')).toBe(false);
    expect(root.querySelector('.dgcrew-report-quill')).toBeTruthy();
    expect(root.querySelector('article .corner-web')).toBeTruthy();
    cleanup();
    ({ s, d } = fixture({}, { reducedMotion: true }));
    generate(s, d);
    expect(document.querySelector('.dgcrew-report')!.classList.contains('dgcrew-report--still')).toBe(true);
    expect(document.querySelector('.dgcrew-report-quill')).toBeNull();
    cleanup();
    ({ s, d } = fixture({}, { effects: 'calm', horror: 0 }));
    generate(s, d);
    const calm = document.querySelector('.dgcrew-report')!;
    expect(calm.classList.contains('dgcrew-report--still')).toBe(true);
    expect(calm.classList.contains('dgcrew-report--horror-0')).toBe(true);
    expect(calm.querySelector('article .corner-web')).toBeNull();
  });
});

describe('report.css', () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'report.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  it('scopes every selector under .dgcrew-report', () => {
    const body = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    const selectors = [...body.matchAll(/([^{}@;]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter(Boolean);
    expect(selectors.length).toBeGreaterThan(30);
    for (const list of selectors) for (const sel of list.split(',')) expect(sel.trim()).toMatch(/^\.dgcrew-report(?=$|[\s.:])/);
    for (const name of css.matchAll(/@keyframes\s+([\w-]+)/g)) expect(name[1]).toMatch(/^dgcrew-report-/);
  });

  it('does not size anything by the viewport height', () => {
    expect(css).not.toMatch(/\d(vh|svh|dvh|lvh)\b/);
  });
});
