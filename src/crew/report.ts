import { HAUNTING_FOOTER } from '../grimoire';
import { formatMoney } from '../util';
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
  lines.push('---', `${HAUNTING_FOOTER} This report contains no merchant names, transaction descriptions or locations.`, '');
  return lines.join('\n');
}

export const REPORT_FILENAME = 'debt-goblin-haunting-report.md';
