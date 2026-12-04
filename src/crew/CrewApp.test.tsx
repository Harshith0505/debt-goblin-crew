// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createStore, memoryKv, memoryLock } from '../storage';
import { App } from '../ui/App';
import type { ExtraView } from '../ui/App';
import { demoTransactions } from '../finance';
import { defaultState, toAppData } from '../ui/state';
import { ReportPanel } from './ReportPanel';
import { TalkPanel } from './TalkPanel';

HTMLCanvasElement.prototype.getContext = (() => null) as never;
afterEach(cleanup);

const NOW = Date.parse('2025-03-25T12:00:00Z');

function seeded(key: string) {
  const kv = memoryKv();
  const store = createStore(kv, key, memoryLock());
  const g = { ...defaultState(NOW), onboarded: true, transactions: demoTransactions() };
  store.save(toAppData(g, NOW));
  return { kv, store };
}

const views = (launcher: null | { openDraft(m: string): Promise<void> }): ExtraView[] => [
  { id: 'talk', label: 'Talk to Goblin', icon: 'talk', tip: 't', render: (p) => <TalkPanel {...p} agent={{ launcher, conversation: null, reason: launcher ? null : 'No host.' }} /> },
  { id: 'report', label: 'Haunting Report', icon: 'eye', tip: 'r', render: (p) => <ReportPanel {...p} /> },
];

describe('Crew edition inside the app', () => {
  it('adds two tabs, works with the agent unavailable, and keeps the other tabs', async () => {
    const { store } = seeded('dgcrew:test');
    render(<App store={store} storageKey="dgcrew:test" extraViews={views(null)} />);
    expect(screen.getByText('Ledger status')).toBeTruthy();
    fireEvent.click(screen.getByText('Talk to Goblin', { selector: '.tab' }));
    expect(screen.getByRole('alert').textContent).toContain('unavailable');
    fireEvent.click(screen.getByText('Haunting Report', { selector: '.tab' }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate report' }));
    expect(screen.getByLabelText('Haunting report in Markdown').textContent).toContain('## Potential savings (hypothetical, not a result)');
    fireEvent.click(screen.getByText('Ledger', { selector: '.tab' }));
    expect(screen.queryByLabelText('Haunting report in Markdown')).toBeNull();
  });

  it('does not touch the standalone storage key', () => {
    const { kv, store } = seeded('dgcrew:test');
    render(<App store={store} storageKey="dgcrew:test" extraViews={views(null)} />);
    expect(kv.getItem('debt-goblin:v1')).toBeNull();
    expect(kv.getItem('dgcrew:test')).not.toBeNull();
  });
});
