// Crew entry. The host imports this ESM bundle and renders the default export as the page for /apps/debt-goblin.
// First, so every app rule that follows wins over it: restores browser defaults the host's Tailwind preflight removed.
import './host-reset.css';
// Self-hosted pixel display font (OFL), inlined into the bundle's CSS.
import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/silkscreen/latin-700.css';
import { useMemo, useRef } from 'react';
import { App } from '../ui/App';
import type { ExtraView } from '../ui/App';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { createStore, memoryKv } from '../storage';
import { ReportPanel } from './ReportPanel';
import { TalkPanel } from './TalkPanel';
import { useAgentLauncher } from './sdk';
import { usePaneViewport } from './viewport';
import './crew.css';

/** All saved data for the Crew edition lives under this prefix, apart from the standalone app's own key. */
export const CREW_STORAGE_KEY = 'dgcrew:v1';
/** Class that every stylesheet rule is scoped to at build time (see vite.crew.config.ts). */
export const CREW_ROOT_CLASS = 'dgcrew-root';
/** Inner box that scrolls the app, as the document scrolls on the website. */
export const CREW_SCROLL_CLASS = 'dgcrew-scroll';

export default function DebtGoblinPage() {
  const store = useMemo(() => createStore(typeof localStorage !== 'undefined' ? localStorage : memoryKv(), CREW_STORAGE_KEY), []);
  const agent = useAgentLauncher();
  const root = useRef<HTMLDivElement>(null);
  usePaneViewport(root);
  const extraViews = useMemo<ExtraView[]>(
    () => [
      { id: 'talk', label: 'Talk to Goblin', icon: 'talk', tip: 'Talk to Your Goblin: chat with the Debt Goblin agent about your numbers, after you review and approve what it sees', render: (p) => <TalkPanel {...p} agent={agent} /> },
      { id: 'report', label: 'Haunting Report', icon: 'eye', tip: 'Haunting Report: a written summary in your creature\'s voice, with Markdown copy and download', render: (p) => <ReportPanel {...p} /> },
    ],
    [agent],
  );
  // The root box is the app's viewport inside the host pane (see host-reset.css); the scroll box is its document.
  return (
    <div ref={root} className={CREW_ROOT_CLASS} lang="en" dir="ltr">
      <div className={CREW_SCROLL_CLASS}>
        <ErrorBoundary store={store} storageKey={CREW_STORAGE_KEY}>
          <App store={store} storageKey={CREW_STORAGE_KEY} extraViews={extraViews} />
        </ErrorBoundary>
      </div>
    </div>
  );
}
