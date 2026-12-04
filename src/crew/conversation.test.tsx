// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { demoTransactions } from '../finance';
import { defaultState, derive } from '../ui/state';
import { buildAgentContext, buildChatMessage } from './context';
import { GOBLIN_RENDERERS, makeGoblinEmbed } from './conversation';

const NOW = Date.parse('2025-03-25T12:00:00Z');
const s = { ...defaultState(NOW), onboarded: true, transactions: demoTransactions() };
const d = derive(s, '2025-03-25');
const r = GOBLIN_RENDERERS[0];
const ctx = { wrapper: (c: React.ReactNode, isUser?: boolean) => <div data-user={String(!!isUser)}>{c}</div> } as never;

describe('goblin renderers', () => {
  afterEach(cleanup);
  const content = buildChatMessage('Why horns?', buildAgentContext(s, d));

  it('claims only user rows that hold the shared context', () => {
    expect(r.roles).toEqual(['user']);
    expect(r.match!({ role: 'user', content })).toBe(true);
    expect(r.match!({ role: 'user', content: 'Just a normal follow-up' })).toBe(false);
    expect(r.id).not.toBe('user');
  });

  it('draws the question and a chip, never the raw JSON', () => {
    render(<>{r.render({ role: 'user', content }, ctx)}</>);
    expect(screen.getByText('Why horns?')).toBeTruthy();
    expect(screen.getByText('Shared a summary of your numbers')).toBeTruthy();
    expect(document.body.textContent).not.toContain('debt-goblin-context');
    expect(document.body.textContent).not.toContain('"schema"');
  });

  it('binds the host ChatEmbed to the debt-goblin agent with the stable renderers', () => {
    const Chat = vi.fn(() => null);
    const Embed = makeGoblinEmbed(Chat as never);
    render(<Embed slotKey="debt-goblin-x1" aboveComposer={<i>chips</i>} />);
    const props = (Chat.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(props.slotKey).toBe('debt-goblin-x1');
    expect(props.agent).toBe('debt-goblin');
    expect(props.renderers).toBe(GOBLIN_RENDERERS);
    expect(props.hide).toEqual(['header', 'attach', 'toolDetails']);
  });
});
