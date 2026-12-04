// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { demoTransactions } from '../finance';
import { defaultState, derive } from '../ui/state';
import { TalkPanel, UPDATE_QUESTION } from './TalkPanel';
import type { AgentAccess } from './TalkPanel';
import { SUGGESTED_PROMPTS } from './context';

const NOW = Date.parse('2025-03-25T12:00:00Z');
const s = { ...defaultState(NOW), onboarded: true, transactions: demoTransactions() };
const d = derive(s, '2025-03-25');

function fakeConversation(over: Partial<{ start: () => Promise<string>; send: (k: string, m: string) => Promise<void> }> = {}) {
  const start = vi.fn(over.start ?? (async (_t: string) => 'debt-goblin-abc12345'));
  const send = vi.fn(over.send ?? (async (_k: string, _m: string) => {}));
  const Embed = ({ slotKey, aboveComposer }: { slotKey: string; aboveComposer?: React.ReactNode }) => (
    <div data-testid="embed" data-slot={slotKey}>
      {aboveComposer}
    </div>
  );
  return { start, send, conversation: { start, send, Embed } };
}
const access = (c: ReturnType<typeof fakeConversation> | null, openDraft?: () => Promise<void>): AgentAccess => ({
  conversation: c?.conversation ?? null,
  launcher: openDraft ? { openDraft } : null,
  reason: c || openDraft ? null : 'No host.',
});
const agree = () => fireEvent.click(screen.getByRole('checkbox', { name: /I agree to share exactly/ }));
const startBtn = () => screen.getByRole('button', { name: 'Start conversation' }) as HTMLButtonElement;
const exact = () => screen.getByLabelText('Exact message that will be shared with the agent').textContent ?? '';

describe('Talk to Your Goblin conversation', () => {
  afterEach(cleanup);

  it('shows a readable summary by default and keeps the exact text only inside collapsed Advanced', () => {
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(fakeConversation())} />);
    const details = document.querySelector('details.dgcrew-advanced') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.textContent).toContain('debt-goblin-context');
    const outside = Array.from(document.body.querySelectorAll('*'))
      .filter((el) => !details.contains(el) && el.children.length === 0)
      .map((el) => el.textContent)
      .join('\n');
    expect(outside).not.toContain('debt-goblin-context');
    expect(outside).not.toContain('"schema"');
    expect(outside).toContain('Budget used:');
  });

  it('labels actual spending apart from hypothetical savings', () => {
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(fakeConversation())} />);
    expect(screen.getByText(/Calculated from your ledger \(actual spending\)/)).toBeTruthy();
    expect(screen.getByText('What-if savings (hypothetical, not money you saved)')).toBeTruthy();
    expect(exact()).toContain('Only explain values present below');
  });

  it('creates and sends nothing before consent', () => {
    const c = fakeConversation();
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(c)} />);
    expect(startBtn().disabled).toBe(true);
    fireEvent.click(startBtn());
    expect(c.start).not.toHaveBeenCalled();
    expect(c.send).not.toHaveBeenCalled();
    expect(screen.queryByTestId('embed')).toBeNull();
  });

  it('starts one chat for the debt-goblin agent, sends exactly the consented message once, then shows the embed', async () => {
    const c = fakeConversation();
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(c)} />);
    const shown = exact();
    agree();
    fireEvent.click(startBtn());
    const embed = await screen.findByTestId('embed');
    expect(c.start).toHaveBeenCalledTimes(1);
    expect(String((c.start.mock.calls[0] as unknown[])[0])).toMatch(/^Debt Goblin: /);
    expect(c.send).toHaveBeenCalledTimes(1);
    expect(c.send).toHaveBeenCalledWith('debt-goblin-abc12345', shown);
    expect(embed.getAttribute('data-slot')).toBe('debt-goblin-abc12345');
  });

  it('shows a loading status while the goblin starts', async () => {
    let release: () => void = () => {};
    const c = fakeConversation({ send: () => new Promise<void>((r) => { release = r; }) });
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(c)} />);
    agree();
    fireEvent.click(startBtn());
    await waitFor(() => expect(screen.getByText('The goblin is stirring...')).toBeTruthy());
    expect(screen.queryByTestId('embed')).toBeNull();
    release();
    await screen.findByTestId('embed');
  });

  it('withdraws consent when the question, a section or the ledger changes', () => {
    const c = fakeConversation();
    const { rerender } = render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(c)} />);
    const box = () => screen.getByRole('checkbox', { name: /I agree to share exactly/ }) as HTMLInputElement;
    agree();
    expect(box().checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: SUGGESTED_PROMPTS[0] }));
    expect(box().checked).toBe(false);
    agree();
    fireEvent.click(screen.getByRole('checkbox', { name: /Category totals/ }));
    expect(box().checked).toBe(false);
    agree();
    const s2 = { ...s, budget: { monthlyCents: 12345, perCategory: {} } };
    rerender(<TalkPanel state={s2} d={derive(s2, '2025-03-25')} today="2025-03-25" agent={access(c)} />);
    expect(box().checked).toBe(false);
  });

  it('on a failed start shows fixed text without echoing the message, and the retry reuses the created chat', async () => {
    let fail = true;
    const c = fakeConversation({
      send: async () => {
        if (fail) throw new Error('boom with secret 12345');
      },
    });
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(c)} />);
    agree();
    fireEvent.click(startBtn());
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Nothing was shared');
    expect(alert.textContent).not.toContain('12345');
    expect(screen.queryByTestId('embed')).toBeNull();
    fail = false;
    fireEvent.click(startBtn());
    await screen.findByTestId('embed');
    expect(c.start).toHaveBeenCalledTimes(1);
  });

  it('follow-up chips send within the same chat; changed numbers pause them until an updated summary is re-consented', async () => {
    const c = fakeConversation();
    const { rerender } = render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(c)} />);
    agree();
    fireEvent.click(startBtn());
    await screen.findByTestId('embed');
    const chip = screen.getByRole('button', { name: SUGGESTED_PROMPTS[0] }) as HTMLButtonElement;
    expect(chip.disabled).toBe(false);
    fireEvent.click(chip);
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(2));
    expect(c.send).toHaveBeenLastCalledWith('debt-goblin-abc12345', SUGGESTED_PROMPTS[0]);

    const s2 = { ...s, budget: { monthlyCents: 12345, perCategory: {} } };
    rerender(<TalkPanel state={s2} d={derive(s2, '2025-03-25')} today="2025-03-25" agent={access(c)} />);
    expect(screen.getByText(/Your numbers changed since the goblin last saw them/)).toBeTruthy();
    expect((screen.getByRole('button', { name: SUGGESTED_PROMPTS[0] }) as HTMLButtonElement).disabled).toBe(true);
    const share = screen.getByRole('button', { name: 'Share updated summary' }) as HTMLButtonElement;
    expect(share.disabled).toBe(true);
    fireEvent.click(share);
    expect(c.send).toHaveBeenCalledTimes(2);

    expect(exact()).toContain(UPDATE_QUESTION);
    const updated = exact();
    agree();
    fireEvent.click(share);
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(3));
    expect(c.send).toHaveBeenLastCalledWith('debt-goblin-abc12345', updated);
    expect(c.start).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText(/Your numbers changed/)).toBeNull());
    expect((screen.getByRole('button', { name: SUGGESTED_PROMPTS[0] }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('a failed follow-up shows fixed text, and New conversation clears the chat and consent', async () => {
    const c = fakeConversation();
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(c)} />);
    agree();
    fireEvent.click(startBtn());
    await screen.findByTestId('embed');
    c.send.mockImplementationOnce(async () => {
      throw new Error('secret 999');
    });
    fireEvent.click(screen.getByRole('button', { name: SUGGESTED_PROMPTS[1] }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toContain('999');
    fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
    expect(screen.queryByTestId('embed')).toBeNull();
    expect((screen.getByRole('checkbox', { name: /I agree to share exactly/ }) as HTMLInputElement).checked).toBe(false);
  });

  it('falls back to the labelled draft flow when only openDraft exists', async () => {
    const openDraft = vi.fn(async () => {});
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(null, openDraft)} />);
    expect(screen.queryByRole('button', { name: 'Start conversation' })).toBeNull();
    const button = screen.getByRole('button', { name: 'Open chat with the goblin' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    const shown = exact();
    agree();
    fireEvent.click(button);
    await waitFor(() => expect(openDraft).toHaveBeenCalledWith(shown));
    expect(document.body.textContent).toContain('cannot show the chat inside Debt Goblin');
  });

  it('shows a clear error and disables everything when the agent is unavailable', () => {
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(null)} />);
    expect(screen.getByRole('alert').textContent).toContain('unavailable');
    expect((screen.getByRole('button', { name: 'Open chat with the goblin' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps the provider, history and selection disclosures', () => {
    render(<TalkPanel state={s} d={d} today="2025-03-25" agent={access(fakeConversation())} />);
    expect(document.body.textContent).toMatch(/model provider/);
    expect(document.body.textContent).toMatch(/does not\s*necessarily delete the conversation history/);
    expect(document.body.textContent).toMatch(/stays in your Kiro Crew chat history/);
    for (const n of [/Category totals/, /Active mutations/, /What-if savings from the simulation engine/]) expect(screen.getByRole('checkbox', { name: n })).toBeTruthy();
  });
});
