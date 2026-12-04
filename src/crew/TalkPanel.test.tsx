// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { demoTransactions } from '../finance';
import { memoryKv } from '../storage';
import { defaultState, derive } from '../ui/state';
import type { GameState } from '../ui/state';
import { FOLLOW_UP_ERROR, RUNNING_TEXT, SHARED_LABEL, TalkPanel, THINKING_LABEL, TYPED_ERROR, UPDATE_QUESTION } from './TalkPanel';
import type { AgentAccess } from './TalkPanel';
import { buildAgentContext, buildChatMessage, contextualPrompts, HORNS_PROMPT, serializeContext } from './context';
import { hashText, loadTalkMemory, saveTalkMemory, TALK_STORAGE_KEY } from './slot';
import type { Kv } from './slot';

HTMLCanvasElement.prototype.getContext = (() => null) as never;

const NOW = Date.parse('2025-03-25T12:00:00Z');
const TODAY = '2025-03-25';
const s: GameState = { ...defaultState(NOW), onboarded: true, transactions: demoTransactions() };
const d = derive(s, TODAY);
const changed = (): GameState => ({ ...s, budget: { monthlyCents: 12345, perCategory: {} } });

type OnSend = (m: string, meta?: { sendId?: string }) => Promise<unknown>;
interface Fake {
  start: ReturnType<typeof vi.fn>;
  send: ReturnType<typeof vi.fn>;
  status: ReturnType<typeof vi.fn>;
  onSend: () => OnSend;
  conversation: NonNullable<AgentAccess['conversation']>;
}

function fake(over: { start?: () => Promise<string>; send?: (k: string, m: string, meta?: { sendId?: string }) => Promise<{ queued: boolean }>; status?: (k: string) => Promise<{ running: boolean } | null> } = {}): Fake {
  const start = vi.fn(over.start ?? (async () => 'debt-goblin-abc12345'));
  const send = vi.fn(over.send ?? (async () => ({ queued: false })));
  const status = vi.fn(over.status ?? (async () => ({ running: false })));
  let last: OnSend | undefined;
  const Embed = ({ slotKey, aboveComposer, onSend }: { slotKey: string; aboveComposer?: ReactNode; onSend?: OnSend }) => {
    last = onSend;
    return (
      <div data-testid="embed" data-slot={slotKey}>
        {aboveComposer}
      </div>
    );
  };
  return { start, send, status, onSend: () => last!, conversation: { start, send, status, Embed } as never };
}

const access = (c: Fake | null, openDraft?: () => Promise<void>): AgentAccess => ({
  conversation: c?.conversation ?? null,
  launcher: openDraft ? { openDraft } : null,
  reason: c || openDraft ? null : 'No host.',
});

function mount(c: Fake | null, opts: { kv?: Kv; state?: GameState; openDraft?: () => Promise<void> } = {}) {
  const kv = opts.kv ?? memoryKv();
  const st = opts.state ?? s;
  const ui = (state: GameState) => <TalkPanel state={state} d={derive(state, TODAY)} today={TODAY} agent={access(c, opts.openDraft)} storage={kv} pollMs={1} />;
  const r = render(ui(st));
  return { kv, rerender: (state: GameState) => r.rerender(ui(state)) };
}

/** The suggestion chips. In a chat they fold into one "Suggestions" toggle, which this opens first. */
const chips = () => {
  const toggle = screen.queryByRole('button', { name: /Suggestions/ });
  if (toggle && toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
  return within(screen.getByRole('group', { name: 'Suggested questions' })).getAllByRole('button') as HTMLButtonElement[];
};
const menu = () => screen.getByRole('button', { name: 'Conversation options' });
const dialog = () => screen.getByRole('dialog');
const exact = () => screen.getByLabelText('Exact message that will be shared with the agent').textContent ?? '';
const agree = () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Agree & send' }));
const fence = /```debt-goblin-context/;

async function startChat(c: Fake, question?: string) {
  const chip = question ? screen.getByRole('button', { name: question }) : chips()[0];
  fireEvent.click(chip);
  const shown = exact();
  agree();
  await screen.findByTestId('embed');
  await waitFor(() => expect(c.send).toHaveBeenCalledTimes(1));
  return shown;
}

describe('Goblin Confessional: layout', () => {
  afterEach(cleanup);

  it('shows the conversation UI first, with no permanent review section and nothing sent', () => {
    const c = fake();
    mount(c);
    expect(screen.getByText('Goblin Confessional')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sarcastic Accountant' })).toBeTruthy();
    expect(screen.getByText('Waiting for your question')).toBeTruthy();
    expect((screen.getByLabelText('Your question for the goblin') as HTMLTextAreaElement).placeholder).toBe('Message your goblin...');
    expect(screen.getByText('The confessional is open.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.textContent).not.toContain('Calculated from your ledger');
    expect(document.body.textContent).not.toMatch(fence);
    expect(chips().length).toBeGreaterThanOrEqual(3);
    expect(chips().length).toBeLessThanOrEqual(5);
    expect(c.start).not.toHaveBeenCalled();
    expect(c.send).not.toHaveBeenCalled();
  });

  it('offers only chips that match the state', () => {
    mount(fake());
    const expected = contextualPrompts(buildAgentContext(s, d));
    expect(chips().map((b) => b.textContent)).toEqual(expected);
    expect(expected.includes(HORNS_PROMPT)).toBe(d.mutations.some((m) => m.id === 'impulse-horns'));
  });

  it('shows the unavailable state with everything disabled', () => {
    mount(null);
    expect(screen.getByRole('alert').textContent).toContain('unavailable');
    for (const b of chips()) expect(b.disabled).toBe(true);
    expect((screen.getByLabelText('Your question for the goblin') as HTMLTextAreaElement).disabled).toBe(true);
  });

  it('says there is nothing to share on an empty ledger', () => {
    mount(fake(), { state: { ...s, transactions: [] } });
    expect(screen.getByText('Nothing to confess yet.')).toBeTruthy();
    for (const b of chips()) expect(b.disabled).toBe(true);
  });
});

describe('Goblin Confessional: consent dialog', () => {
  afterEach(cleanup);

  it('is required before any send, and is an accessible labelled dialog', () => {
    const c = fake();
    mount(c);
    fireEvent.click(chips()[0]);
    const dlg = dialog();
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    const title = document.getElementById(dlg.getAttribute('aria-labelledby')!);
    const desc = document.getElementById(dlg.getAttribute('aria-describedby')!);
    expect(title?.textContent).toBe('Share your numbers with the goblin?');
    expect(desc?.textContent).toMatch(/Nothing is sent before that/);
    expect(c.start).not.toHaveBeenCalled();
    expect(c.send).not.toHaveBeenCalled();
  });

  it('shows the readable summary with actual and hypothetical apart, the choices, the disclosures and the exact text in Advanced', () => {
    mount(fake());
    fireEvent.click(chips()[0]);
    const dlg = dialog();
    expect(within(dlg).getByText(/Calculated from your ledger \(actual spending\)/).closest('.dgcrew-actual')).toBeTruthy();
    expect(within(dlg).getByText('What-if savings (hypothetical, not money you saved)').closest('.dgcrew-hypo')).toBeTruthy();
    for (const n of [/Category totals/, /Active mutations/, /What-if savings from the simulation engine/]) expect(within(dlg).getByRole('checkbox', { name: n })).toBeTruthy();
    expect(dlg.textContent).toMatch(/model provider/);
    expect(dlg.textContent).toMatch(/stays in Kiro Crew's native chat history and sidebar, even though this view hides it/);
    expect(dlg.textContent).toMatch(/does not delete the Kiro Crew or provider conversation history/);
    const details = dlg.querySelector('details.dgcrew-advanced') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(exact()).toMatch(fence);
    expect(within(dlg).getByRole('button', { name: 'Agree & send' })).toBeTruthy();
    expect(within(dlg).getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('sends nothing on Cancel and returns focus to the chip', () => {
    const c = fake();
    mount(c);
    const chip = chips()[1];
    chip.focus();
    fireEvent.click(chip);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(chip);
    expect(c.start).not.toHaveBeenCalled();
    expect(c.send).not.toHaveBeenCalled();
  });

  it('closes on Escape, keeps the background inert while open, and returns focus', () => {
    const c = fake();
    mount(c);
    const box = screen.getByLabelText('Your question for the goblin') as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: 'Is my rent normal?' } });
    const ask = screen.getByRole('button', { name: 'Ask' });
    ask.focus();
    fireEvent.click(ask);
    expect(document.activeElement).toBe(dialog());
    expect(document.querySelector('.dgc-stage')?.closest('[inert]') ?? document.querySelector('.dgc-stage[inert]')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(ask);
    expect(c.send).not.toHaveBeenCalled();
  });

  it('binds consent to the exact text: changing a section changes what Agree sends', async () => {
    const c = fake();
    mount(c);
    fireEvent.click(chips()[0]);
    const before = exact();
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /Category totals/ }));
    const after = exact();
    expect(after).not.toBe(before);
    expect(after).not.toContain('"categories"');
    agree();
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(1));
    expect(c.send.mock.calls[0][1]).toBe(after);
  });
});

describe('Goblin Confessional: conversation', () => {
  afterEach(cleanup);

  it('on Agree creates one chat, sends exactly the consented message once, shows the embed and remembers the slot', async () => {
    const c = fake();
    const { kv } = mount(c);
    const shown = await startChat(c);
    expect(c.start).toHaveBeenCalledTimes(1);
    expect(String(c.start.mock.calls[0][0])).toMatch(/^Debt Goblin: /);
    expect(c.send).toHaveBeenCalledWith('debt-goblin-abc12345', shown);
    expect(screen.getByTestId('embed').getAttribute('data-slot')).toBe('debt-goblin-abc12345');
    expect(screen.getByText(SHARED_LABEL)).toBeTruthy();
    const mem = loadTalkMemory(kv)!;
    expect(mem.slotKey).toBe('debt-goblin-abc12345');
    expect(mem.sharedHash).toBe(hashText(serializeContext(buildAgentContext(s, d))));
    expect(kv.getItem('dgcrew:v1')).toBeNull();
    expect(TALK_STORAGE_KEY.startsWith('dgcrew:v1')).toBe(true);
  });

  it('follow-ups (chips and typed) go to the same slot with only the question, never the context again', async () => {
    const c = fake();
    mount(c);
    await startChat(c);
    await waitFor(() => expect(chips()[1].disabled).toBe(false));
    fireEvent.click(chips()[1]);
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(2));
    expect(c.send.mock.calls[1]).toEqual(['debt-goblin-abc12345', chips()[1].textContent, undefined]);
    await waitFor(() => expect(chips()[0].disabled).toBe(false));
    await act(() => c.onSend()('And my coffee?', { sendId: 'send-1' }));
    expect(c.send).toHaveBeenCalledTimes(3);
    expect(c.send.mock.calls[2]).toEqual(['debt-goblin-abc12345', 'And my coffee?', { sendId: 'send-1' }]);
    for (const call of c.send.mock.calls.slice(1)) expect(String(call[1])).not.toMatch(fence);
    expect(c.start).toHaveBeenCalledTimes(1);
  });

  it('blocks typed follow-ups when the numbers changed, until the update is re-consented and shared', async () => {
    const c = fake();
    const { rerender } = mount(c);
    await startChat(c);
    await waitFor(() => expect(chips()[0].disabled).toBe(false));
    rerender(changed());
    expect(screen.getByText(/Your numbers changed since the goblin last saw them/)).toBeTruthy();
    await expect(c.onSend()('Typed after the change', { sendId: 'x' })).rejects.toThrow();
    for (const b of chips()) expect(b.disabled).toBe(true);
    expect(c.send).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getAllByRole('button', { name: 'Update financial context' })[0]);
    expect(within(dialog()).getByRole('heading', { level: 3 }).textContent).toBe('Share your updated numbers?');
    const updated = exact();
    expect(updated).toContain(UPDATE_QUESTION);
    expect(updated).toBe(buildChatMessage(UPDATE_QUESTION, buildAgentContext(changed(), derive(changed(), TODAY))));
    agree();
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(2));
    expect(c.send.mock.calls[1]).toEqual(['debt-goblin-abc12345', updated]);
    expect(c.start).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText(/Your numbers changed/)).toBeNull());
    await waitFor(() => expect(chips()[0].disabled).toBe(false));
    await act(() => c.onSend()('Now?', {}));
    expect(c.send).toHaveBeenCalledTimes(3);
  });

  it('allows no duplicate or queued sends while a turn is running', async () => {
    let running = true;
    const c = fake({ status: async () => ({ running }) });
    mount(c);
    await startChat(c);
    await waitFor(() => expect(screen.getByText(THINKING_LABEL)).toBeTruthy());
    expect(screen.getByRole('status', { name: THINKING_LABEL })).toBeTruthy();
    for (const b of chips()) expect(b.disabled).toBe(true);
    await expect(c.onSend()('Second question', { sendId: 'a' })).rejects.toThrow();
    expect(await screen.findByText(RUNNING_TEXT)).toBeTruthy();
    expect(c.send).toHaveBeenCalledTimes(1);
    running = false;
    await waitFor(() => expect(chips()[0].disabled).toBe(false));
    expect(screen.queryByText(RUNNING_TEXT)).toBeNull();

    // A typed send holds until its turn ends, so a second one in that window is refused.
    running = true;
    let first!: Promise<unknown>;
    act(() => {
      first = c.onSend()('One', { sendId: 'b' });
    });
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(2));
    await expect(c.onSend()('Two', { sendId: 'c' })).rejects.toThrow();
    expect(c.send).toHaveBeenCalledTimes(2);
    running = false;
    await act(() => first);
    expect(c.send).toHaveBeenCalledTimes(2);
  });

  it('on a failed start shows fixed text without echoing anything, and the retry reuses the created chat', async () => {
    let fail = true;
    const c = fake({
      send: async () => {
        if (fail) throw new Error('boom with secret 12345');
        return { queued: false };
      },
    });
    mount(c);
    fireEvent.click(chips()[0]);
    agree();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Nothing was shared');
    expect(alert.textContent).not.toContain('12345');
    expect(screen.queryByTestId('embed')).toBeNull();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    agree();
    await screen.findByTestId('embed');
    expect(c.start).toHaveBeenCalledTimes(1);
  });

  it('a failed chip follow-up shows fixed text', async () => {
    const c = fake();
    mount(c);
    await startChat(c);
    await waitFor(() => expect(chips()[0].disabled).toBe(false));
    c.send.mockImplementationOnce(async () => {
      throw new Error('secret 999');
    });
    fireEvent.click(chips()[0]);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('could not be sent');
    expect(alert.textContent).not.toContain('999');
  });

  it('the sharing menu reviews, changes preferences, and starts a new conversation that forgets the slot', async () => {
    const c = fake();
    const { kv } = mount(c);
    await startChat(c);
    const menuBtn = menu();
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Review shared info' }));
    expect(within(dialog()).getByRole('heading', { level: 3 }).textContent).toBe('What the goblin can see');
    expect(within(dialog()).queryByRole('button', { name: 'Agree & send' })).toBeNull();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close' }));
    fireEvent.click(menuBtn);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sharing preferences' }));
    expect(within(dialog()).getByRole('checkbox', { name: /Category totals/ })).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(menuBtn);
    fireEvent.click(screen.getByRole('menuitem', { name: 'New conversation' }));
    expect(screen.queryByTestId('embed')).toBeNull();
    expect(kv.getItem(TALK_STORAGE_KEY)).toBeNull();
    expect(c.send).toHaveBeenCalledTimes(1);
  });

  it('resumes a saved conversation without creating a chat, and marks it stale when the numbers differ', async () => {
    const kv = memoryKv();
    const hash = hashText(serializeContext(buildAgentContext(s, d)));
    saveTalkMemory(kv, { slotKey: 'debt-goblin-zzzz9999', sharedHash: hash, opts: { categories: true, mutations: true, simulations: true } });
    const c = fake();
    mount(c, { kv });
    expect(screen.getByTestId('embed').getAttribute('data-slot')).toBe('debt-goblin-zzzz9999');
    expect(screen.queryByText(/Your numbers changed/)).toBeNull();
    await waitFor(() => expect(c.status).toHaveBeenCalledWith('debt-goblin-zzzz9999'));
    expect(c.start).not.toHaveBeenCalled();
    cleanup();
    const c2 = fake();
    mount(c2, { kv, state: changed() });
    expect(screen.getByText(/Your numbers changed/)).toBeTruthy();
    await expect(c2.onSend()('hi', {})).rejects.toThrow();
    expect(c2.send).not.toHaveBeenCalled();
  });

  it('starts fresh when the saved chat no longer exists', async () => {
    const kv = memoryKv();
    saveTalkMemory(kv, { slotKey: 'debt-goblin-gone0000', sharedHash: null, opts: { categories: true, mutations: true, simulations: true } });
    mount(fake({ status: async () => null }), { kv });
    await waitFor(() => expect(screen.queryByTestId('embed')).toBeNull());
    expect(screen.getByText(/no longer available/)).toBeTruthy();
    expect(kv.getItem(TALK_STORAGE_KEY)).toBeNull();
  });

  it('falls back to the unsent draft when only openDraft exists', async () => {
    const openDraft = vi.fn(async () => {});
    mount(null, { openDraft });
    expect(document.body.textContent).toContain("opens Kiro Crew's chat page with an unsent draft");
    fireEvent.click(chips()[0]);
    const shown = exact();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Agree & open draft' }));
    await waitFor(() => expect(openDraft).toHaveBeenCalledWith(shown));
    expect(await screen.findByText(/The draft is waiting in the Kiro Crew chat/)).toBeTruthy();
  });
});

describe('Goblin Confessional: messaging UI', () => {
  afterEach(cleanup);

  it('shows the chips before a chat, and folds them into one Suggestions toggle once the conversation has messages', async () => {
    const c = fake();
    mount(c);
    expect(screen.queryByRole('button', { name: /Suggestions/ })).toBeNull();
    expect(screen.getByRole('group', { name: 'Suggested questions' })).toBeTruthy();
    await startChat(c);
    const toggle = screen.getByRole('button', { name: /Suggestions/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('group', { name: 'Suggested questions' })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const group = screen.getByRole('group', { name: 'Suggested questions' });
    expect(toggle.getAttribute('aria-controls')).toBe(group.id);
    await waitFor(() => expect(chips()[0].disabled).toBe(false));
    fireEvent.click(chips()[0]);
    // Sending a suggestion folds them again.
    expect(screen.queryByRole('group', { name: 'Suggested questions' })).toBeNull();
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(2));
  });

  it('shows the typing dots and "Goblin is thinking..." only while a turn runs', async () => {
    let running = true;
    const c = fake({ status: async () => ({ running }) });
    mount(c);
    expect(screen.queryByRole('status', { name: THINKING_LABEL })).toBeNull();
    await startChat(c);
    await waitFor(() => expect(screen.getByRole('status', { name: THINKING_LABEL })).toBeTruthy());
    expect(document.querySelector('.dgc-talk')!.hasAttribute('data-thinking')).toBe(true);
    expect(document.querySelectorAll('.dgc-typing-bubble > i')).toHaveLength(3);
    running = false;
    await waitFor(() => expect(screen.getByText('Listening')).toBeTruthy());
    expect(screen.queryByRole('status', { name: THINKING_LABEL })).toBeNull();
    expect(document.querySelector('.dgc-talk')!.hasAttribute('data-thinking')).toBe(false);
  });

  it('keeps every action in one keyboard menu: focus moves in, arrows move, Escape returns to the button', async () => {
    const c = fake();
    mount(c);
    await startChat(c);
    const btn = menu();
    expect(btn.getAttribute('aria-haspopup')).toBe('menu');
    fireEvent.click(btn);
    const m = screen.getByRole('menu', { name: 'Conversation options' });
    const items = within(m).getAllByRole('menuitem');
    expect(items.map((i) => i.textContent)).toEqual(['New conversation', 'Review shared info', 'Update financial context', 'Sharing preferences']);
    await waitFor(() => expect(document.activeElement).toBe(items[0]));
    fireEvent.keyDown(m, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(m, { key: 'ArrowUp' });
    fireEvent.keyDown(m, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items[3]);
    fireEvent.keyDown(m, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(btn);
    // A dialog opened from the menu hands focus back to the menu button, since the item is gone.
    fireEvent.click(btn);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Update financial context' }));
    expect(within(dialog()).getByRole('heading', { level: 3 }).textContent).toBe('Share your updated numbers?');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(document.activeElement).toBe(btn));
    // A press outside closes it.
    fireEvent.click(btn);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('offers Retry for a failed suggestion, which sends the same question once', async () => {
    const c = fake();
    mount(c);
    await startChat(c);
    await waitFor(() => expect(chips()[1].disabled).toBe(false));
    const q = chips()[1].textContent;
    c.send.mockImplementationOnce(async () => {
      throw new Error('down');
    });
    fireEvent.click(chips()[1]);
    expect((await screen.findByRole('alert')).textContent).toContain(FOLLOW_UP_ERROR);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(c.send).toHaveBeenCalledTimes(3));
    expect(c.send.mock.calls[2]).toEqual(['debt-goblin-abc12345', q, undefined]);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull());
  });

  it('says a failed typed message is back in the box, and rethrows so the embed restores it', async () => {
    const c = fake();
    mount(c);
    await startChat(c);
    await waitFor(() => expect(chips()[0].disabled).toBe(false));
    c.send.mockImplementationOnce(async () => {
      throw new Error('down');
    });
    await act(async () => {
      await expect(c.onSend()('Typed', { sendId: 's9' })).rejects.toThrow();
    });
    expect(screen.getByRole('alert').textContent).toBe(TYPED_ERROR);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('gives each personality its accent hook', () => {
    mount(fake(), { state: { ...s, pet: { ...s.pet, personality: 'corporate-lich' } } });
    expect(document.querySelector('.dgc-talk')!.getAttribute('data-personality')).toBe('corporate-lich');
    expect(screen.getByRole('heading', { name: 'Corporate Lich' })).toBeTruthy();
  });
});
