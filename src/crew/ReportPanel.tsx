import { useMemo, useState } from 'react';
import { downloadBlob } from '../ui/download';
import type { ViewProps } from '../ui/Views';
import { buildAgentContext, DEFAULT_CONTEXT_OPTIONS } from './context';
import { buildHauntingReportMarkdown, REPORT_FILENAME } from './report';

/**
 * Haunting Reports. Generated on demand from the deterministic engine outputs, in the voice of the selected personality.
 * No agent, no network and no storage is involved: the text exists only in this panel until the person copies or saves it.
 * A weekly scheduled report is intentionally absent, see docs/CREW-ARCHITECTURE.md.
 */
export function ReportPanel({ state, d }: ViewProps) {
  const [generatedAt, setGeneratedAt] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const markdown = useMemo(() => (generatedAt === null ? '' : buildHauntingReportMarkdown(buildAgentContext(state, d, DEFAULT_CONTEXT_OPTIONS))), [generatedAt, state, d]);
  const empty = state.transactions.length === 0;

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
    <div className="dgcrew-report">
      <h2 className="sm-title">Haunting Report</h2>
      <p className="small">A written report in your creature's voice, made on this device from the app's own calculations. Calculated results and hypothetical projections are kept in separate sections. It has no merchants, descriptions or places, and it is not sent anywhere.</p>
      {empty && <p className="small">Nothing to report yet. Add an expense or load the demo ledger first.</p>}
      <div className="row">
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
      <p className="small" role="status" aria-live="polite">
        {note}
      </p>
      {markdown && (
        <pre className="dgcrew-pre dgcrew-md" tabIndex={0} aria-label="Haunting report in Markdown">
          {markdown}
        </pre>
      )}
      <p className="small">Weekly reports are not offered: a scheduled Kiro Crew agent cannot read the ledger, which stays in this browser, so it could only write an empty report.</p>
    </div>
  );
}
