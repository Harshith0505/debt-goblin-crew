// @vitest-environment jsdom
import { createElement, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import postcss from 'postcss';
import { EMBED_GUARD, embedGuardCss, guardSelector, paneViewportCss, scopeCss } from '../../vite.crew.config';
import { measureChatFit, MIN_CHAT_HEIGHT, useChatFit } from './chatFit';

afterEach(cleanup);

describe('measureChatFit', () => {
  it('ends the chat at the bottom of the visible pane, minus the gap, never below the minimum', () => {
    expect(measureChatFit({ talkTop: 457, panelTop: 388, paneTop: 48, paneBottom: 848, gap: 14 })).toEqual({ fit: 377, solo: 800 - 69 - 14 });
    expect(measureChatFit({ talkTop: 800, panelTop: 760, paneTop: 48, paneBottom: 848, gap: 14 }).fit).toBe(MIN_CHAT_HEIGHT);
    // A chat whose top is scrolled above the pane counts from the pane's top.
    expect(measureChatFit({ talkTop: -100, panelTop: -150, paneTop: 0, paneBottom: 700, gap: 10 }).fit).toBe(690);
  });
});

function Probe() {
  const ref = useRef<HTMLDivElement>(null);
  useChatFit(ref);
  return createElement('div', { ref, className: 'dgc-talk', 'data-testid': 'talk' });
}

describe('useChatFit', () => {
  it('publishes --dgc-fit and --dgc-solo on the chat and removes them and every listener on unmount', () => {
    const host = document.createElement('div');
    host.innerHTML = '<div class="dgcrew-root"><div class="dgcrew-scroll"><section class="panel"><div class="panel-body"></div></section></div></div>';
    document.body.appendChild(host);
    const body = host.querySelector('.panel-body')!;
    const root = host.querySelector('.dgcrew-root')!;
    const scroller = host.querySelector('.dgcrew-scroll')!;
    root.getBoundingClientRect = () => ({ top: 48, bottom: 848, left: 0, right: 1000, width: 1000, height: 800 }) as DOMRect;
    const proto = HTMLElement.prototype;
    const rects = vi.spyOn(proto, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    const box = vi.spyOn(proto, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('dgcrew-root')) return { top: 48, bottom: 848 } as DOMRect;
      if (this.classList.contains('panel')) return { top: 400 } as DOMRect;
      return { top: 460, bottom: 900 } as DOMRect;
    });
    const winOff = vi.spyOn(window, 'removeEventListener');
    const scOff = vi.spyOn(scroller, 'removeEventListener');
    const { getByTestId, unmount } = render(createElement(Probe), { container: body as HTMLElement });
    const el = getByTestId('talk');
    expect(el.style.getPropertyValue('--dgc-fit')).toBe(`${848 - 460 - 2}px`);
    expect(el.style.getPropertyValue('--dgc-solo')).toBe(`${800 - 60 - 2}px`);
    unmount();
    expect(winOff).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(scOff).toHaveBeenCalledWith('scroll', expect.any(Function));
    rects.mockRestore();
    box.mockRestore();
    host.remove();
  });
});

describe('Crew build: the host embed keeps its own styles', () => {
  it('adds the guard to the subject of each selector, before any pseudo-element, at no extra specificity', () => {
    expect(guardSelector('.dgcrew-root textarea')).toBe(`.dgcrew-root textarea${EMBED_GUARD}`);
    expect(guardSelector('.dgcrew-root .x::before')).toBe(`.dgcrew-root .x${EMBED_GUARD}::before`);
    expect(guardSelector('.dgcrew-root a:hover:after')).toBe(`.dgcrew-root a:hover${EMBED_GUARD}:after`);
    expect(guardSelector('.dgcrew-root :is(a, b::x)')).toBe(`.dgcrew-root :is(a, b::x)${EMBED_GUARD}`);
    expect(guardSelector(".dgcrew-root [title='a::b']")).toBe(`.dgcrew-root [title='a::b']${EMBED_GUARD}`);
    expect(EMBED_GUARD).toBe(':not(:where(.dgc-embed *):not(:where(.dgc-above, .dgc-above *)))');
  });

  it('guards every app stylesheet and host-reset.css, but not talk.css or keyframes', async () => {
    const run = async (css: string, from: string) => (await postcss([paneViewportCss as never, scopeCss as never, embedGuardCss as never]).process(css, { from })).css;
    expect(await run('textarea { padding: 0 } @keyframes k { from { opacity: 0 } }', 'src/ui/forms.css')).toContain(`.dgcrew-root textarea${EMBED_GUARD} { padding: 0 }`);
    expect(await run('@keyframes k { from { opacity: 0 } }', 'src/ui/forms.css')).toContain('from { opacity: 0 }');
    expect(await run(':where(.dgcrew-root) button { font: inherit }', 'src/crew/host-reset.css')).toContain(`:where(.dgcrew-root) button${EMBED_GUARD}`);
    expect(await run('.dgc-embed .message-bubble { color: red }', 'src/crew/talk.css')).toBe('.dgcrew-root .dgc-embed .message-bubble { color: red }');
  });

  it('matches app elements outside the embed and in its .dgc-above island, never the host DOM inside it', () => {
    document.body.innerHTML = '<div class="dgcrew-root"><textarea id="app"></textarea><div class="dgc-embed"><textarea id="host"></textarea><div class="dgc-above"><button id="ours"></button></div></div></div>';
    const sel = (s: string) => document.querySelector(guardSelector(s))?.id ?? null;
    expect(sel('.dgcrew-root textarea')).toBe('app');
    expect([...document.querySelectorAll(guardSelector('.dgcrew-root textarea'))].map((e) => e.id)).toEqual(['app']);
    expect(sel('.dgcrew-root button')).toBe('ours');
    document.body.innerHTML = '';
  });
});
