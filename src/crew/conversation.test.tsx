// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { ChatMessage, MessageRenderContext, MessageRenderer } from '@kirocrew/app-sdk';
import { demoTransactions } from '../finance';
import { defaultState, derive } from '../ui/state';
import { buildAgentContext, buildChatMessage } from './context';
import { buildGoblinRenderers, COMPOSER_MAX_HEIGHT, describeTurn, EMBED_HIDE, formatDivider, groupPosition, makeGoblinEmbed, PLACEHOLDER } from './conversation';
import type { Side } from './conversation';
import type { RendererKit } from './conversation';

HTMLCanvasElement.prototype.getContext = (() => null) as never;

const NOW = Date.parse('2025-03-25T12:00:00Z');
const s = { ...defaultState(NOW), onboarded: true, transactions: demoTransactions() };
const d = derive(s, '2025-03-25');
const ctx = {
  wrapper: (c: ReactNode, isUser?: boolean) => <div data-user={String(!!isUser)}>{c}</div>,
  row: (c: ReactNode) => <div>{c}</div>,
} as unknown as MessageRenderContext;

/** A stand-in for the SDK's built-ins, shaped like messageRenderers.tsx: a '*' notice entry, then role-keyed rows. */
const builtinUser: MessageRenderer = { id: 'user', roles: ['user'], render: (m, c) => c.wrapper(<p className="message-bubble bg-card">{m.content}</p>, true) };
const builtinAssistant: MessageRenderer = { id: 'assistant', roles: ['assistant', 'streaming'], render: (m, c) => c.wrapper(<p className="message-bubble text-text">{m.content}</p>) };
const notice: MessageRenderer = { id: 'agent_no_tools', roles: ['*'], match: (m) => m.content.startsWith('NOTICE'), render: (m, c) => c.row(<i>{m.content}</i>) };
const defaults = [notice, builtinUser, builtinAssistant];
const kit: RendererKit = {
  defaults,
  resolve: (m: ChatMessage, list) => list.find((r) => (r.roles.includes('*') || r.roles.includes(m.role)) && (!r.match || r.match(m))),
};

describe('goblin renderers', () => {
  afterEach(cleanup);
  const content = buildChatMessage('Why horns?', buildAgentContext(s, d));
  const list = buildGoblinRenderers(kit);
  const byId = (id: string) => list.find((r) => r.id === id)!;

  it('claims user rows holding the shared context with its own id, never the built-in ids', () => {
    const r = byId('debt-goblin-context-user');
    expect(r.roles).toEqual(['user']);
    expect(r.match!({ role: 'user', content })).toBe(true);
    expect(r.match!({ role: 'user', content: 'Just a normal follow-up' })).toBe(false);
    for (const x of list) expect(['user', 'assistant', 'agent_no_tools']).not.toContain(x.id);
  });

  it('draws the context row as the question and a chip, never the raw JSON', () => {
    render(<>{byId('debt-goblin-context-user').render({ role: 'user', content }, ctx)}</>);
    expect(screen.getByText('Why horns?')).toBeTruthy();
    expect(screen.getByText('Shared a summary of your numbers')).toBeTruthy();
    expect(document.body.textContent).not.toContain('debt-goblin-context');
    expect(document.body.textContent).not.toContain('"schema"');
  });

  it('wraps the built-in assistant row (markdown kept) in a goblin bubble with an avatar, as the docs show', () => {
    const r = byId('debt-goblin-assistant');
    expect(r.roles).toBe(builtinAssistant.roles);
    expect(r.match!({ role: 'assistant', content: 'hi' })).toBe(true);
    expect(r.match!({ role: 'streaming', content: 'hi' })).toBe(true);
    expect(r.match!({ role: 'assistant', content: 'NOTICE no tools' })).toBe(false);
    render(<>{r.render({ role: 'assistant', content: 'You spent **$80.00** on coffee.' }, ctx)}</>);
    const bubble = document.querySelector('.dgc-bubble-goblin')!;
    expect(bubble.querySelector('.message-bubble.text-text')?.textContent).toBe('You spent **$80.00** on coffee.');
    expect(bubble.closest('.dgc-msg-goblin')?.querySelector('canvas.dgc-avatar')).toBeTruthy();
    expect(bubble.closest('[data-user]')?.getAttribute('data-user')).toBe('false');
  });

  it('wraps the built-in user row on the right with the violet tokens', () => {
    const r = byId('debt-goblin-user');
    expect(r.match!({ role: 'user', content: 'plain' })).toBe(true);
    render(<>{r.render({ role: 'user', content: 'plain' }, ctx)}</>);
    const row = document.querySelector('.dgc-msg-user')!;
    expect(row.querySelector('.message-bubble')?.textContent).toBe('plain');
    expect(row.closest('[data-user]')?.getAttribute('data-user')).toBe('true');
  });

  it('keeps only the context row on a host without the renderer kit', () => {
    expect(buildGoblinRenderers(null).map((r) => r.id)).toEqual(['debt-goblin-context-user']);
  });

  it('binds the host ChatEmbed to the debt-goblin agent with stable renderers, frameless, onSend and the hidden parts', () => {
    const Chat = vi.fn((_p: unknown) => null);
    const Embed = makeGoblinEmbed(Chat as never, kit);
    const onSend = vi.fn(async () => {});
    const { rerender } = render(<Embed slotKey="debt-goblin-x1" aboveComposer={<i>chips</i>} onSend={onSend} />);
    rerender(<Embed slotKey="debt-goblin-x1" aboveComposer={<i>chips</i>} onSend={onSend} />);
    const [a, b] = Chat.mock.calls.map((c) => c[0] as Record<string, unknown>);
    expect(a.slotKey).toBe('debt-goblin-x1');
    expect(a.agent).toBe('debt-goblin');
    expect(a.frameless).toBe(true);
    expect(a.startAtBottom).toBe(true);
    expect(a.onSend).toBe(onSend);
    expect(a.renderers).toBe(b.renderers);
    expect(a.renderers).toBe(Embed.renderers);
    expect(a.hide).toEqual(['header', 'attach', 'toolDetails', 'followUps']);
    expect(EMBED_HIDE).not.toContain('stop');
    expect(EMBED_HIDE).not.toContain('queue');
    expect(a.placeholder).toBe(PLACEHOLDER);
    expect(PLACEHOLDER).toBe('Message your goblin...');
    expect(a.composerMaxHeight).toBe(COMPOSER_MAX_HEIGHT);
  });
});

const at = (min: number) => new Date(Date.parse('2025-03-25T12:00:00Z') + min * 60_000).toISOString();
const row = (role: string, min: number, content = 'x', meta?: Record<string, unknown>): ChatMessage => ({ role, content, ts: at(min), meta });
const ctxFor = (messages: ChatMessage[], index: number) => ({ ...ctx, messages, index, running: false, key: `k${index}` }) as unknown as MessageRenderContext;

describe('grouping', () => {
  const sideOf = (m: ChatMessage): Side => (m.role === 'user' ? 'user' : m.role === 'assistant' || m.role === 'streaming' ? 'goblin' : null);
  const NOW = Date.parse('2025-03-25T12:30:00Z');

  it('groups consecutive bubbles of one side, and splits on the other side, a card row or a 5-minute gap', () => {
    const t = [row('user', 0), row('assistant', 1), row('assistant', 1), row('streaming', 2), row('tool', 3), row('assistant', 3), row('assistant', 20)];
    const p = t.map((_, i) => groupPosition(t, i, sideOf, NOW));
    expect(p.map((x) => [x.first, x.last])).toEqual([
      [true, true],
      [true, false],
      [false, false],
      [false, true],
      [true, true],
      [true, true],
      [true, true],
    ]);
  });

  it('puts a time label above the first group and after a 30-minute pause only', () => {
    const t = [row('user', 0), row('assistant', 1), row('user', 10), row('assistant', 50)];
    const labels = t.map((_, i) => groupPosition(t, i, sideOf, NOW).divider);
    expect(labels[0]).toMatch(/^Today /);
    expect(labels[1]).toBeNull();
    expect(labels[2]).toBeNull();
    expect(labels[3]).toMatch(/^Today /);
    expect(formatDivider('not a date')).toBeNull();
    expect(formatDivider('2025-03-20T12:00:00Z', NOW)).not.toMatch(/^Today/);
  });

  it('draws the avatar on the last goblin bubble of a group only, with group classes on every row', () => {
    const t = [row('user', 0, 'q'), row('assistant', 1, 'one'), row('assistant', 1, 'two')];
    const list = buildGoblinRenderers(kit);
    const a = list.find((r) => r.id === 'debt-goblin-assistant')!;
    render(
      <>
        {a.render(t[1], ctxFor(t, 1))}
        {a.render(t[2], ctxFor(t, 2))}
      </>,
    );
    const rows = [...document.querySelectorAll('.dgc-msg-goblin')];
    expect(rows.map((r) => r.className)).toEqual(['dgc-msg dgc-msg-goblin dgc-first', 'dgc-msg dgc-msg-goblin dgc-last']);
    expect(rows[0].querySelector('canvas.dgc-avatar')).toBeNull();
    expect(rows[0].querySelector('.dgc-avatar-slot')).toBeTruthy();
    expect(rows[1].querySelector('canvas.dgc-avatar')).toBeTruthy();
    cleanup();
  });

  it('marks a streaming row with text, so the typing dots step aside, but not an empty one', () => {
    const a = buildGoblinRenderers(kit).find((r) => r.id === 'debt-goblin-assistant')!;
    render(<>{a.render({ role: 'streaming', content: 'Half a rep' }, ctx)}</>);
    expect(document.querySelector('.dgc-msg-streaming')).toBeTruthy();
    cleanup();
    render(<>{a.render({ role: 'streaming', content: '' }, ctx)}</>);
    expect(document.querySelector('.dgc-msg-streaming')).toBeNull();
    cleanup();
  });
});

describe('reply footer', () => {
  afterEach(cleanup);

  it('hands the built-in row the message without turn_stats, and keeps the figures behind a Details disclosure', () => {
    const seen: ChatMessage[] = [];
    const spy: MessageRenderer = { ...builtinAssistant, render: (m, c) => (seen.push(m), builtinAssistant.render(m, c)) };
    const k: RendererKit = { defaults: [notice, builtinUser, spy], resolve: kit.resolve };
    const a = buildGoblinRenderers(k).find((r) => r.id === 'debt-goblin-assistant')!;
    const m: ChatMessage = { role: 'assistant', content: 'Done.', meta: { mid: 'm1', turn_stats: { elapsed_ms: 4200, credits: 0.12, model: 'some-model' } } };
    render(<>{a.render(m, ctx)}</>);
    expect(seen[0].meta?.turn_stats).toBeUndefined();
    expect(seen[0].meta?.mid).toBe('m1');
    expect(m.meta?.turn_stats).toBeTruthy();
    const details = document.querySelector('details.dgc-details')!;
    expect(details.querySelector('summary')?.textContent).toBe('Details');
    expect(details.textContent).toContain('some-model \u00b7 0.12 credits \u00b7 4.2 s');
    expect(details.hasAttribute('open')).toBe(false);
  });

  it('draws no Details for a streaming row or a reply without stats', () => {
    const a = buildGoblinRenderers(kit).find((r) => r.id === 'debt-goblin-assistant')!;
    render(<>{a.render({ role: 'assistant', content: 'plain' }, ctx)}</>);
    expect(document.querySelector('.dgc-details')).toBeNull();
    cleanup();
    render(<>{a.render({ role: 'streaming', content: 'part', meta: { turn_stats: { elapsed_ms: 1 } } }, ctx)}</>);
    expect(document.querySelector('.dgc-details')).toBeNull();
    expect(describeTurn({ cost_usd: 0.0123, elapsed_ms: 900 })).toBe('$0.0123 \u00b7 0.9 s');
    expect(describeTurn({})).toBe('');
  });
});

describe('history scroller', () => {
  afterEach(cleanup);

  it('makes the embed transcript scroller a tab stop, also when it mounts later', async () => {
    let show = false;
    const Chat = () => (show ? <div className="chat-container" tabIndex={-1} /> : <p>loading</p>);
    const Embed = makeGoblinEmbed(Chat as never, kit);
    const { rerender } = render(<Embed slotKey="debt-goblin-x2" />);
    show = true;
    rerender(<Embed slotKey="debt-goblin-x2" />);
    await vi.waitFor(() => expect(document.querySelector('.chat-container')?.getAttribute('tabindex')).toBe('0'));
  });
});
