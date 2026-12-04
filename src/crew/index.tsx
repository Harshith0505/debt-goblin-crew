// Crew entry. The host imports this ESM bundle and renders the default export as the page for /apps/debt-goblin.
// Self-hosted pixel display font (OFL), inlined into the bundle's CSS.
import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/silkscreen/latin-700.css';
import { useMemo } from 'react';
import { App } from '../ui/App';
import type { ExtraView } from '../ui/App';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { createStore, memoryKv } from '../storage';
import { ReportPanel } from './ReportPanel';
import { TalkPanel } from './TalkPanel';
import { useAgentLauncher } from './sdk';
import './crew.css';

/** All saved data for the Crew edition lives under this prefix, apart from the standalone app's own key. */
export const CREW_STORAGE_KEY = 'dgcrew:v1';
/** Class that every stylesheet rule is scoped to at build time (see scripts/scope-css.mjs). */
export const CREW_ROOT_CLASS = 'dgcrew-root';

export default function DebtGoblinPage() {
  const store = useMemo(() => createStore(typeof localStorage !== 'undefined' ? localStorage : memoryKv(), CREW_STORAGE_KEY), []);
  const agent = useAgentLauncher();
  const extraViews = useMemo<ExtraView[]>(
    () => [
      { id: 'talk', label: 'Talk to Goblin', icon: 'talk', tip: 'Talk to Your Goblin: chat with the Debt Goblin agent about your numbers, after you review and approve what it sees', render: (p) => <TalkPanel {...p} agent={agent} /> },
      { id: 'report', label: 'Haunting Report', icon: 'eye', tip: 'Haunting Report: a written summary in your creature\'s voice, with Markdown copy and download', render: (p) => <ReportPanel {...p} /> },
    ],
    [agent],
  );
  return (
    <div className={CREW_ROOT_CLASS}>
      <ErrorBoundary store={store} storageKey={CREW_STORAGE_KEY}>
        <App store={store} storageKey={CREW_STORAGE_KEY} extraViews={extraViews} />
      </ErrorBoundary>
    </div>
  );
}
