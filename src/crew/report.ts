import { candidateLines, TEMPLATES } from '../dialogue';
import type { DialogueContext } from '../dialogue';
import { HAUNTING_FOOTER } from '../grimoire';
import { formatMoney, pickAvoiding } from '../util';
import type { PersonalityId } from '../pet';
import type { AgentContext } from './context';

/**
 * Haunting Report: a Markdown summary built only from AgentContext, which holds engine outputs. No model is involved,
 * no merchant, description, date of a purchase or location can appear, and every number is copied from the engine.
 * Calculated figures and hypothetical projections sit in separate sections.
 */

const VOICE: Record<PersonalityId, { open: string; calm: string; close: string }> = {
  'sarcastic-accountant': {
    open: 'Another month, another audit. I have reviewed the books so you do not have to.',
    calm: 'Nothing is on fire. I am almost disappointed.',
    close: 'Reconcile at your leisure. I will be here, judging quietly.',
  },
  'chaotic-goblin': {
    open: 'SCREEEE! Report time! I counted everything twice and ate one receipt!',
    calm: 'No curses today. Boring. Good boring. Shiny boring.',
    close: 'Now go! Do a sensible thing! Or a funny thing! I will watch!',
  },
  'passive-aggressive-ghost': {
    open: 'Oh, I made you a report. No pressure. It is just here, floating.',
    calm: 'Everything looks fine. I am sure that took effort.',
    close: 'Anyway. Whenever you have a moment. I am not going anywhere. I cannot.',
  },
  'dramatic-victorian-demon': {
    open: 'Hark! The ledger of this month is opened, and the candles gutter!',
    calm: 'The household accounts stand in good order. I am quite undone by it.',
    close: 'Let this report be read aloud, by lamplight, with a suitable sigh.',
  },
  'corporate-lich': {
    open: 'Per my last undeath, please find the monthly haunting summary below.',
    calm: 'All key indicators are within tolerance. No escalation required.',
    close: 'Let us circle back next period. Action items are listed above.',
  },
};

const REFLECTIONS: Record<string, string> = {
  'caffeine-eyes': 'What does the coffee stop actually give you: the drink, a pause, or a place to be?',
  'impulse-horns': 'Think of the last shopping purchase. What did you feel in the minute before you bought it?',
  'subscription-tentacles': 'Which recurring charge would you notice missing first, and which would you not?',
  'delivery-jaws': 'On delivery nights, what was missing: time, energy or groceries?',
  'hypnotic-eyes': 'Is there a place you return to out of habit more than choice?',
  'nocturnal-wings': 'What is going on in the hours when late purchases happen?',
  'impulse-imp': 'Do small purchases feel smaller than they add up to?',
  'weekend-wraith': 'What would a good weekend look like that costs less?',
  'gaming-gremlin': 'Which game or item have you not finished yet?',
  'restaurant-revenant': 'Which restaurant meals did you enjoy, and which were just convenient?',
};

const GENERIC_REFLECTIONS = [
  'Which spending this period felt like a choice, and which felt like a reflex?',
  'What is one small change you could try for a week, and how would you know it helped?',
];

const m = (cents: number) => formatMoney(cents);

export function reflectionPrompts(ctx: AgentContext): string[] {
  const named = (ctx.calculated.mutations ?? []).filter((x) => !x.benign).map((x) => REFLECTIONS[x.id]).filter((x): x is string => !!x);
  return [...named.slice(0, 3), ...GENERIC_REFLECTIONS].slice(0, 4);
}

export function buildHauntingReportMarkdown(ctx: AgentContext): string {
  const id = ctx.creature.personalityId as PersonalityId;
  const v = VOICE[id] ?? VOICE['sarcastic-accountant'];
  const c = ctx.calculated;
  const lines: string[] = [];
  lines.push('# Haunting Report', '');
  lines.push(`*${ctx.creature.personality} reporting for ${ctx.period.start} to ${ctx.period.end}.*`, '');
  lines.push(`> ${v.open}`, '');

  lines.push('## Discretionary status (calculated)', '');
  lines.push(`- Discretionary spending: ${m(c.discretionaryCents)} of a ${m(c.monthlyDiscretionaryBudgetCents)} monthly budget (${c.budgetUsedPercent}%).`);
  lines.push(`- Budget pace: ${c.paceRatio} (1 means exactly on pace).`);
  lines.push(`- Essential spending: ${m(c.essentialCents)}. Net spending: ${m(c.netSpendCents)}. Income: ${m(c.incomeCents)}. Refunds: ${m(c.refundCents)}.`);
  lines.push(`- Categories over their own limit: ${c.overBudgetCategories.length > 0 ? c.overBudgetCategories.join(', ') : 'none'}.`);
  lines.push(`- Recurring charges detected: ${c.recurringChargeCount}.`, '');

  lines.push('## Creature health and corruption (calculated)', '');
  lines.push(`- Stage: ${ctx.creature.stage}.`);
  lines.push(`- Health: ${ctx.creature.healthOutOf100} out of 100. Corruption: ${ctx.creature.corruptionOutOf100} out of 100.`, '');

  lines.push('## Active mutations (calculated)', '');
  const muts = c.mutations ?? [];
  if (muts.length === 0) lines.push(`${v.calm}`, '');
  for (const x of muts) {
    lines.push(`- **${x.name}**${x.benign ? ' (benign)' : ` (severity ${x.severity} of 3)`} on the ${x.bodyPart}. Rule: ${x.rule}`);
  }
  if (muts.length > 0) lines.push('');

  lines.push('## Evidence-backed patterns (calculated)', '');
  const evidence = muts.filter((x) => x.evidence);
  if (evidence.length === 0) lines.push('No pattern crossed a detection rule this period.', '');
  for (const x of evidence) lines.push(`- ${x.name}: ${x.evidence}.`);
  if (evidence.length > 0) lines.push('');
  if (c.categories && c.categories.length > 0) {
    lines.push('Spending by category:', '');
    for (const k of c.categories) lines.push(`- ${k.name}${k.essential ? ' (essential)' : ''}: ${m(k.spentCents)}`);
    lines.push('');
  }

  lines.push('## Potential savings (hypothetical, not a result)', '');
  const h = ctx.hypothetical;
  if (!h || h.scenarios.length === 0) {
    lines.push('The simulation found nothing to remove from this period.', '');
  } else {
    lines.push(`_${h.label}_`, '');
    for (const s of h.scenarios) lines.push(`- ${s.label}: about ${m(s.perMonthCents)} per month (${m(s.perWeekCents)} per week, ${m(s.perYearCents)} per year), from ${m(s.removedThisPeriodCents)} removed in this period.`);
    if (h.combined) lines.push(`- ${h.combined.label}: about ${m(h.combined.perMonthCents)} per month.`);
    lines.push('', 'Projections extend this period\'s daily rate. They assume nothing else changes.', '');
  }

  lines.push('## Reflection prompts', '');
  for (const p of reflectionPrompts(ctx)) lines.push(`- ${p}`);
  lines.push('');

  lines.push(`> ${v.close}`, '');
  lines.push('---', `${HAUNTING_FOOTER} ${REPORT_PRIVACY_LINE}`, '');
  return lines.join('\n');
}

export const REPORT_FILENAME = 'debt-goblin-haunting-report.md';

/** Line under the report, shared by the Markdown and the on-screen report. */
export const REPORT_PRIVACY_LINE = 'This report contains no merchant names, transaction descriptions or locations.';

export type BudgetTone = 'ok' | 'warn' | 'over';

/** Same thresholds as the Status hero card (src/ui/Views.tsx StatusView): over 100% is over, 80% or more is close. */
export const budgetToneOf = (usedPercent: number): BudgetTone => (usedPercent > 100 ? 'over' : usedPercent >= 80 ? 'warn' : 'ok');

export interface ReportSavingsRow {
  label: string;
  combined: boolean;
  removedThisPeriodCents: number;
  perWeekCents: number;
  perMonthCents: number;
  perYearCents: number;
}

/**
 * The on-screen Haunting Report. Every value is copied from AgentContext (the engine outputs), never recomputed,
 * so the panel and the Markdown always show the same numbers. Only presentation choices are made here: which
 * categories are the biggest discretionary ones (already sorted by the engine), and the budget tone.
 */
export interface HauntingReportView {
  title: 'Haunting Report';
  personalityId: string;
  personality: string;
  stage: string;
  period: AgentContext['period'];
  voice: { open: string; calm: string; close: string };
  budget: { discretionaryCents: number; monthlyBudgetCents: number; usedPercent: number; paceRatio: number; tone: BudgetTone };
  totals: { essentialCents: number; netSpendCents: number; incomeCents: number; refundCents: number; recurringChargeCount: number };
  overBudgetCategories: string[];
  vitals: { health: number; corruption: number };
  /** Up to five non-essential categories, largest first, in the engine's order. Null when categories were not included. */
  topDiscretionary: { name: string; spentCents: number; over: boolean }[] | null;
  mutations: NonNullable<AgentContext['calculated']['mutations']>;
  recovery: { mutation: string; label: string }[];
  reflections: string[];
  /** Null when simulations were not included. An empty `rows` means the simulation found nothing to remove. */
  hypothetical: { label: string; rows: ReportSavingsRow[] } | null;
  footer: string;
}

export const TOP_DISCRETIONARY = 5;

export function buildHauntingReportView(ctx: AgentContext): HauntingReportView {
  const id = ctx.creature.personalityId as PersonalityId;
  const voice = VOICE[id] ?? VOICE['sarcastic-accountant'];
  const c = ctx.calculated;
  const over = new Set(c.overBudgetCategories);
  const muts = c.mutations ?? [];
  const h = ctx.hypothetical;
  return {
    title: 'Haunting Report',
    personalityId: ctx.creature.personalityId,
    personality: ctx.creature.personality,
    stage: ctx.creature.stage,
    period: ctx.period,
    voice,
    budget: { discretionaryCents: c.discretionaryCents, monthlyBudgetCents: c.monthlyDiscretionaryBudgetCents, usedPercent: c.budgetUsedPercent, paceRatio: c.paceRatio, tone: budgetToneOf(c.budgetUsedPercent) },
    totals: { essentialCents: c.essentialCents, netSpendCents: c.netSpendCents, incomeCents: c.incomeCents, refundCents: c.refundCents, recurringChargeCount: c.recurringChargeCount },
    overBudgetCategories: c.overBudgetCategories,
    vitals: { health: ctx.creature.healthOutOf100, corruption: ctx.creature.corruptionOutOf100 },
    topDiscretionary: c.categories
      ? c.categories
          .filter((k) => !k.essential)
          .slice(0, TOP_DISCRETIONARY)
          .map((k) => ({ name: k.name, spentCents: k.spentCents, over: over.has(k.name) }))
      : null,
    mutations: muts,
    recovery: muts.filter((x) => !x.benign && x.suggestedRecovery).map((x) => ({ mutation: x.name, label: x.suggestedRecovery })),
    reflections: reflectionPrompts(ctx),
    hypothetical: h
      ? {
          label: h.label,
          rows: [...h.scenarios.map((s) => ({ ...s, combined: false })), ...(h.combined ? [{ ...h.combined, combined: true }] : [])],
        }
      : null,
    footer: `${HAUNTING_FOOTER} ${REPORT_PRIVACY_LINE}`,
  };
}

/**
 * Facts a closing remark may use. Merchant names and the amount of a single purchase are left out, so the remark
 * keeps the report's promise (aggregates only). Everything else is an aggregate from collectFacts in src/dialogue.
 */
const TEMPLATE_PERSONALITY = new Map(TEMPLATES.map((t) => [t.id, t.personality]));

const PRIVATE_FACT = /Merchant$|^coffeeAmount$/;

export interface ClosingRemark {
  id: string;
  text: string;
  /** The calculated values the line was built from (src/dialogue collectFacts). */
  facts: Record<string, string>;
}

/**
 * A closing remark from the existing dialogue templates, in the selected personality's voice when one fits.
 * Same priorities as generateLine (possession lines first in possession, generic lines last) and a seed fixed by
 * the period, so the same ledger always gets the same remark. Null when no template fits.
 */
export function closingRemark(dc: DialogueContext, personality: PersonalityId, seed: string): ClosingRemark | null {
  const all = candidateLines(dc, personality).filter((l) => !Object.keys(l.facts).some((k) => PRIVATE_FACT.test(k)) && !/\{\w+\}/.test(l.text));
  const own = all.filter((l) => TEMPLATE_PERSONALITY.get(l.id) === personality);
  const specific = all.filter((l) => l.topic !== 'generic');
  const staged = dc.stage === 'possession' ? specific.filter((l) => l.topic === 'possession') : [];
  const pool = staged.length > 0 ? staged : own.length > 0 ? own : specific.length > 0 ? specific : all;
  const line = pickAvoiding(pool, (l) => l.id, [], seed);
  return line ? { id: line.id, text: line.text, facts: line.facts } : null;
}
