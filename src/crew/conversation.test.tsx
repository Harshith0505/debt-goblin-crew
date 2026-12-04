// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { ChatMessage, MessageRenderContext, MessageRenderer } from '@kirocrew/app-sdk';
import { demoTransactions } from '../finance';
import { defaultState, derive } from '../ui/state';
import { buildAgentContext, buildChatMessage } from './context';
import { buildGoblinRenderers, EMBED_HIDE, makeGoblinEmbed } from './conversation';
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
  });
});
