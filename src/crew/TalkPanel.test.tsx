// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { demoTransactions } from '../finance';
import { defaultState, derive } from '../ui/state';
import { TalkPanel } from './TalkPanel';

const NOW = Date.parse('2025-03-25T12:00:00Z');
const s = { ...defaultState(NOW), onboarded: true, transactions: demoTransactions() };
const d = derive(s, '2025-03-25');

describe('Talk to Your Goblin', () => {
  afterEach(cleanup);

  it('shows the exact message and sends nothing until consent is given', async () => {
    const openDraft = vi.fn(async () => {});
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={{ launcher: { openDraft }, reason: null }} />);
    const button = screen.getByRole('button', { name: 'Open chat with the goblin' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(openDraft).not.toHaveBeenCalled();
    const shown = screen.getByLabelText('Exact message that will be shared with the agent').textContent ?? '';
    fireEvent.click(screen.getByRole('checkbox', { name: /I agree to share exactly/ }));
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() => expect(openDraft).toHaveBeenCalledTimes(1));
    expect(openDraft).toHaveBeenCalledWith(shown);
  });

  it('withdraws consent when the shared content changes', () => {
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={{ launcher: { openDraft: async () => {} }, reason: null }} />);
    const box = screen.getByRole('checkbox', { name: /I agree to share exactly/ }) as HTMLInputElement;
    fireEvent.click(box);
    expect(box.checked).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: /Category totals/ }));
    expect(box.checked).toBe(false);
  });

  it('shows a clear error and keeps the rest usable when the agent is unavailable', () => {
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={{ launcher: null, reason: 'No host.' }} />);
    expect(screen.getByRole('alert').textContent).toContain('unavailable');
    expect((screen.getByRole('button', { name: 'Open chat with the goblin' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('reports a failed launch without echoing the message', async () => {
    const openDraft = vi.fn(async () => {
      throw new Error('boom with secret 12345');
    });
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={{ launcher: { openDraft }, reason: null }} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /I agree to share exactly/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Open chat with the goblin' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Nothing was shared');
    expect(alert.textContent).not.toContain('12345');
  });

  it('discloses provider processing and that deleting the ledger does not delete chats', () => {
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={{ launcher: null, reason: 'x' }} />);
    expect(document.body.textContent).toMatch(/model provider/);
    expect(document.body.textContent).toMatch(/does not\s*necessarily delete the conversation history/);
  });
});
