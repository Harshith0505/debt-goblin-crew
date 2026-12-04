import { useMemo, useState } from 'react';
import type { PersonalityId, Stage } from '../pet';
import { formatMoney } from '../util';
import { downloadBlob } from '../ui/download';
import { CornerWeb } from '../ui/Haunt';
import { Icon } from '../ui/Icons';
import { MUTATION_TITLES } from '../ui/lines';
import { VitalsMonitor } from '../ui/Monitor';
import { PetCanvas } from '../ui/PetCanvas';
import { moodWord, STAGE_LABEL } from '../ui/Vitals';
import { Empty } from '../ui/Views';
import type { ViewProps } from '../ui/Views';
import { buildAgentContext, DEFAULT_CONTEXT_OPTIONS } from './context';
import { buildHauntingReportMarkdown, buildHauntingReportView, closingRemark, REPORT_FILENAME } from './report';
import type { ClosingRemark, HauntingReportView, ReportSavingsRow } from './report';
import './report.css';

/**
 * Haunting Reports. Generated on demand from the deterministic engine outputs, in the voice of the selected personality.
 * No agent, no network and no storage is involved: the text exists only in this panel until the person copies or saves it.
 * A weekly scheduled report is intentionally absent, see docs/CREW-ARCHITECTURE.md.
 *
 * The report is shown as a page torn from the Grimoire: the original `.book` and `.page` binding, the Status hero card
 * and budget bar, the Creature monitor, the Status category bars, Grimoire entries with evidence receipt slips, the
 * Parallel Universe dashed what-if box and the case-file remark. Every figure comes from buildHauntingReportView,
 * which copies AgentContext; the Markdown below it is built from the same context.
 */
export function ReportPanel({ state, d }: ViewProps) {
  const [generatedAt, setGeneratedAt] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const ctx = useMemo(() => (generatedAt === null ? null : buildAgentContext(state, d, DEFAULT_CONTEXT_OPTIONS)), [generatedAt, state, d]);
  const markdown = useMemo(() => (ctx ? buildHauntingReportMarkdown(ctx) : ''), [ctx]);
  const view = useMemo(() => (ctx ? buildHauntingReportView(ctx) : null), [ctx]);
  const remark = useMemo(
    () => (ctx ? closingRemark({ analysis: d.ctx, stage: state.pet.stage, mutations: d.mutations }, state.pet.personality as PersonalityId, `${ctx.period.start}:${state.pet.personality}`) : null),
    [ctx, d, state.pet.stage, state.pet.personality],
  );
  const empty = state.transactions.length === 0;
  const still = state.settings.reducedMotion || state.settings.effects === 'calm';
  const horror = state.settings.horror;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setNote('Copied to the clipboard.');
    } catch {
      setNote('Copying is not allowed here. Use Download Markdown instead.');
    }
  };
  const save = () => {
    downloadBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), REPORT_FILENAME);
    setNote('Saved as a Markdown file.');
  };

  return (
    <div className={`dgcrew-report dgcrew-report--horror-${horror} ${still ? 'dgcrew-report--still' : ''}`}>
      <h2>Haunting Report</h2>
      <p className="small">A written report in your creature's voice, made on this device from the app's own calculations. Calculated results and hypothetical projections are kept in separate sections. It has no merchants, descriptions or places, and it is not sent anywhere.</p>
      <div className="row dgcrew-report-actions">
        <button type="button" className="btn" disabled={empty} onClick={() => (setGeneratedAt(Date.now()), setNote(''))}>
          {generatedAt === null ? 'Generate report' : 'Regenerate report'}
        </button>
        <button type="button" className="btn alt" disabled={!markdown} onClick={copy}>
          Copy Markdown
        </button>
        <button type="button" className="btn alt" disabled={!markdown} onClick={save}>
          Download Markdown
        </button>
      </div>
      <p className="small dgcrew-report-note" role="status" aria-live="polite">
        {note}
      </p>
      {empty ? (
        <Empty icon="ledger" title="Nothing to report yet">
          Add an expense or load the demo ledger first. The creature cannot haunt an empty ledger.
        </Empty>
      ) : (
        !view && <p className="small dgcrew-report-hint">Press Generate report and the creature tears this period's page from the Grimoire.</p>
      )}
      {view && !empty && <ReportTome view={view} remark={remark} state={state} layers={d.mutations.flatMap((m) => m.layers)} horror={horror} still={still} />}
      {markdown && (
        <details className="dgcrew-report-md">
          <summary>Markdown version</summary>
          <pre className="dgcrew-pre dgcrew-md" tabIndex={0} aria-label="Haunting report in Markdown">
            {markdown}
          </pre>
        </details>
      )}
      <p className="small">Weekly reports are not offered: a scheduled Kiro Crew agent cannot read the ledger, which stays in this browser, so it could only write an empty report.</p>
    </div>
  );
}

const money = (cents: number) => (
  <span className="num" data-cents={cents}>
    {formatMoney(cents)}
  </span>
);

const LEGEND: Record<HauntingReportView['budget']['tone'], string> = { ok: 'Within the wards', warn: 'Close to the limit', over: 'Past the limit' };

function ReportTome({ view, remark, state, layers, horror, still }: { view: HauntingReportView; remark: ClosingRemark | null; state: ViewProps['state']; layers: string[]; horror: number; still: boolean }) {
  const stage = (view.stage in STAGE_LABEL ? view.stage : 'ghost') as Stage;
  const b = view.budget;
  const t = view.totals;
  const harmful = view.mutations.filter((m) => !m.benign);
  const topMax = Math.max(1, ...(view.topDiscretionary ?? []).map((k) => k.spentCents));
  return (
    <article className={`book web-host dgcrew-report-tome stage-${stage}`} aria-labelledby="dgr-title">
      {horror > 0 && <CornerWeb corner="br" size={56} />}
      <div className="page dgcrew-report-page">
        <header className="dgcrew-report-mast">
          <div className="dgcrew-report-avatar">
            <PetCanvas stage={stage} vessel={state.vessel} layers={layers} sleeping={false} mood={state.pet.mood} corruption={state.pet.corruption} reducedMotion horror={horror} label={`${view.personality}, a ${STAGE_LABEL[stage].toLowerCase()} creature, signing the report`} still />
          </div>
          <div className="dgcrew-report-masttext">
            <p className="kicker">Grimoire extract · {STAGE_LABEL[stage]}</p>
            <h3 id="dgr-title" className="dgcrew-report-title">
              {view.personality} reports
            </h3>
            <p className="dgcrew-report-period">
              <span className="num">{view.period.start}</span> to <span className="num">{view.period.end}</span>
              <span aria-hidden> · </span>
              <span className="sr-only">, </span>as of <span className="num">{view.period.asOf}</span>
              <span aria-hidden> · </span>
              <span className="sr-only">, </span>
              <span className="num">{view.period.transactionCount}</span> transactions read
            </p>
            <p className="page-intro dgcrew-report-open">
              <span aria-hidden>“</span>
              {view.voice.open}
              <span aria-hidden>”</span>
            </p>
          </div>
          <span className={`dgcrew-report-seal seal-${stage}`} aria-hidden>
            {stage === 'possession' ? 'Possessed' : 'Sealed'}
          </span>
        </header>

        <section className="dgcrew-report-sec" aria-labelledby="dgr-spend">
          <div className="dgcrew-report-sechead">
            <h3 id="dgr-spend" className="dgcrew-report-h">
              Spending overview
            </h3>
            <span className="tag real-tag">Calculated · actual spending</span>
          </div>
          <div className={`hero-money tone-${b.tone} dgcrew-report-hero`}>
            <div className="hero-top">
              <div>
                <p className="kicker">Discretionary spending</p>
                <p className="big-money">{money(b.discretionaryCents)}</p>
                <p className="small">of a {money(b.monthlyBudgetCents)} monthly budget</p>
              </div>
              <div className={`hero-left ${b.tone === 'over' ? 'bad' : 'good'}`}>
                <p className="kicker">Budget used</p>
                <p className="mid-money num">{b.usedPercent}%</p>
              </div>
            </div>
            <div className="budget-bar">
              <div className="budget-track" role="progressbar" aria-label="Budget used" aria-valuenow={Math.min(b.usedPercent, 999)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${b.usedPercent}% of the monthly budget used`}>
                <div className="budget-fill" style={{ width: `${Math.max(0, Math.min(100, b.usedPercent))}%` }} />
              </div>
              <p className="budget-legend">
                <span className="num">{b.usedPercent}% used</span>
                <span>{LEGEND[b.tone]}</span>
              </p>
            </div>
          </div>
          <dl className="fact-tiles dgcrew-report-facts">
            <div>
              <dt>Budget pace</dt>
              <dd>
                <span className="num">{b.paceRatio}</span> <span className="small">(1 means exactly on pace)</span>
              </dd>
            </div>
            <div>
              <dt>Essential spending</dt>
              <dd>{money(t.essentialCents)}</dd>
            </div>
            <div>
              <dt>Net spending</dt>
              <dd>{money(t.netSpendCents)}</dd>
            </div>
            <div>
              <dt>Income</dt>
              <dd>{money(t.incomeCents)}</dd>
            </div>
            <div>
              <dt>Refunds</dt>
              <dd>{money(t.refundCents)}</dd>
            </div>
            <div>
              <dt>Recurring charges detected</dt>
              <dd className="num">{t.recurringChargeCount}</dd>
            </div>
          </dl>
          <p className="help">Over their own limit: {view.overBudgetCategories.length > 0 ? view.overBudgetCategories.join(', ') : 'none'}.</p>
        </section>

        <div className="dgcrew-report-vitals">
          <VitalsMonitor health={view.vitals.health} corruption={view.vitals.corruption} pace={b.paceRatio} utilization={b.usedPercent / 100} stage={stage} mood={moodWord(state.pet)} />
        </div>

        {view.topDiscretionary && (
          <section className="dgcrew-report-sec" aria-labelledby="dgr-cats">
            <h3 id="dgr-cats" className="dgcrew-report-h">
              Most fed categories
            </h3>
            {view.topDiscretionary.length === 0 ? (
              <p className="small">No discretionary spending this period. Nothing fed the goblin.</p>
            ) : (
              <ol className="cat-list dgcrew-report-cats">
                {view.topDiscretionary.map((k, i) => (
                  <li key={k.name} className={`cat-row ${k.over ? 'over' : ''}`}>
                    <span className="cat-name">
                      <span className="dgcrew-report-rank" aria-hidden>
                        {i + 1}
                      </span>
                      {k.name}
                      {k.over && <span className="tag over-tag">over</span>}
                    </span>
                    <span className="cat-amt">{money(k.spentCents)}</span>
                    <span className="cat-track" aria-hidden>
                      <span style={{ width: `${Math.max(4, (k.spentCents / topMax) * 100)}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p className="help">Discretionary categories only, largest first. Essentials are never counted against you.</p>
          </section>
        )}

        <section className="dgcrew-report-sec" aria-labelledby="dgr-muts">
          <h3 id="dgr-muts" className="dgcrew-report-h">
            Active mutations and their evidence
          </h3>
          {view.mutations.length === 0 ? (
            <p className="small">{view.voice.calm}</p>
          ) : (
            <ul className="entries dgcrew-report-entries">
              {view.mutations.map((m) => (
                <li key={m.id} className={`entry found ${m.benign ? 'benign' : ''}`}>
                  <span className="entry-seal" aria-hidden>
                    <Icon name={m.benign ? 'star' : 'eye'} size={18} />
                  </span>
                  <div className="dgcrew-report-entry">
                    <p className="entry-name">{MUTATION_TITLES[m.id] ?? m.name.toUpperCase()}</p>
                    <p className="entry-status">
                      {m.benign ? 'Benign' : 'Harmful'}, on the {m.bodyPart}
                    </p>
                    {!m.benign && (
                      <span className="pips" role="img" aria-label={`Severity ${m.severity} of 3`}>
                        {[1, 2, 3].map((i) => (
                          <i key={i} className={i <= m.severity ? 'on' : ''} />
                        ))}
                      </span>
                    )}
                    {m.evidence && (
                      <div className={`slip ${m.benign ? '' : 'is-evidence'} dgcrew-report-slip`}>
                        <div className="slip-meta">
                          <span className="stamp">
                            <b>Evidence</b> <span className="num">{m.evidenceCount}</span> {m.evidenceCount === 1 ? 'receipt' : 'receipts'}
                          </span>
                        </div>
                        <p className="dgcrew-report-slip-text">{m.evidence}.</p>
                        <p className="dgcrew-report-slip-rule">Rule: {m.rule}</p>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="dgcrew-report-sec" aria-labelledby="dgr-rec">
          <h3 id="dgr-rec" className="dgcrew-report-h">
            Recovery suggestions
          </h3>
          {harmful.length === 0 ? (
            <p className="small">No harmful mutation to exorcise. {view.voice.calm}</p>
          ) : (
            <ul className="dgcrew-report-recovery">
              {view.recovery.map((r) => (
                <li key={r.mutation}>
                  <span className="cf-tag">
                    <span className="sr-only">Recovery: </span>
                    <span aria-hidden>Recovery · </span>
                    {r.label}
                  </span>{' '}
                  for {r.mutation}
                </li>
              ))}
            </ul>
          )}
          <p className="kicker dgcrew-report-k">Questions the grimoire asks</p>
          <ol className="journal dgcrew-report-journal">
            {view.reflections.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </section>

        {view.hypothetical && <WhatIf h={view.hypothetical} />}

        <figure className="dgcrew-report-close">
          <blockquote className="cf-remark dgcrew-report-remark">
            {remark && (
              <p>
                <span className="cf-who">{view.personality}, for the record:</span> <span aria-hidden>“</span>
                {remark.text}
                <span aria-hidden>”</span>
              </p>
            )}
            <p className="dgcrew-report-signoff">{view.voice.close}</p>
          </blockquote>
          <figcaption className="dgcrew-report-sign">
            Signed, {view.personality}
            {still ? '' : <span className="dgcrew-report-quill" aria-hidden />}
          </figcaption>
        </figure>
        <p className="dgcrew-report-foot">{view.footer}</p>
      </div>
    </article>
  );
}

function WhatIf({ h }: { h: NonNullable<HauntingReportView['hypothetical']> }) {
  return (
    <section className="dgcrew-report-sec dgcrew-report-whatif" aria-labelledby="dgr-what">
      <div className="dgcrew-report-sechead">
        <h3 id="dgr-what" className="dgcrew-report-h">
          What-if savings
        </h3>
        <span className="tag hypo-tag">Hypothetical · not money you saved</span>
      </div>
      <p className="dgcrew-report-hypolabel">{h.label}</p>
      {h.rows.length === 0 ? (
        <p className="small">The simulation found nothing to remove from this period.</p>
      ) : (
        <ul className="dgcrew-report-scenarios">
          {h.rows.map((r) => (
            <Scenario key={r.label} r={r} />
          ))}
        </ul>
      )}
      <p className="help">Projections extend this period's daily rate. They assume nothing else changes. Your real totals above are unchanged.</p>
    </section>
  );
}

function Scenario({ r }: { r: ReportSavingsRow }) {
  return (
    <li className={`dgcrew-report-scenario ${r.combined ? 'is-combined' : ''}`} aria-label={`Hypothetical: ${r.label}`}>
      <p className="hypo-box-k">
        <Icon name="eye" size={14} />
        {r.label}
      </p>
      <dl className="hypo-box">
        <div className="save-tile">
          <dt>
            <span className="sr-only">Hypothetical, </span>per week
          </dt>
          <dd>{money(r.perWeekCents)}</dd>
        </div>
        <div className="save-tile main">
          <dt>
            <span className="sr-only">Hypothetical, </span>per month, about
          </dt>
          <dd>{money(r.perMonthCents)}</dd>
        </div>
        <div className="save-tile">
          <dt>
            <span className="sr-only">Hypothetical, </span>per year
          </dt>
          <dd>{money(r.perYearCents)}</dd>
        </div>
      </dl>
      <p className="small dgcrew-report-removed">Based on {money(r.removedThisPeriodCents)} removed from this period's spending in the simulation.</p>
    </li>
  );
}
