import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

/** The chat never gets shorter than this, so a very short pane still shows the header, a few rows and the composer. */
export const MIN_CHAT_HEIGHT = 240;
/** Beside the console, a chat shorter than this on open scrolls the app just far enough to reach it (once, on mount). */
export const PREFERRED_CHAT_HEIGHT = 360;

export interface ChatFitInput {
  /** Top edge of the chat box, in window coordinates. */
  talkTop: number;
  /** Top edge of the panel that holds it. */
  panelTop: number;
  /** Top and bottom edges of the visible pane (the Crew root box, or the window). */
  paneTop: number;
  paneBottom: number;
  /** Space kept free under the chat: the panel body's bottom padding and the panel's bottom border. */
  gap: number;
}

export interface ChatFit {
  /** Height from the chat's top edge to the bottom of the visible pane, as the chat sits now. */
  fit: number;
  /** Height that fills the pane when the panel's top is at the pane's top (one-column layout, panel scrolled in). */
  solo: number;
}

/** Pure measurement behind useChatFit, exported for tests. */
export function measureChatFit(i: ChatFitInput, min = MIN_CHAT_HEIGHT): ChatFit {
  const paneH = Math.max(0, i.paneBottom - i.paneTop);
  return {
    fit: Math.max(min, Math.floor(i.paneBottom - Math.max(i.talkTop, i.paneTop) - i.gap)),
    solo: Math.max(min, Math.floor(paneH - Math.max(0, i.talkTop - i.panelTop) - i.gap)),
  };
}

const px = (v: string | null | undefined) => {
  const n = parseFloat(v ?? '');
  return Number.isFinite(n) ? n : 0;
};

/**
 * Gives the chat a definite height that ends at the bottom of the visible pane. Publishes `--dgc-fit` and `--dgc-solo`
 * (px) on the element; talk.css uses fit as the max height beside the console and solo as the height in one column.
 * Re-measures on window resize, on resize of the pane, the panel or the document, and when the app scroller scrolls;
 * everything is removed on unmount. The pane is the Crew root box (`.dgcrew-root`) when there is one, else the window.
 */
export function useChatFit(ref: RefObject<HTMLElement | null>, min = MIN_CHAT_HEIGHT): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    const pane = el.closest('.dgcrew-root');
    const scroller = el.closest('.dgcrew-scroll');
    const panel = el.closest('.panel');
    const body = el.closest('.panel-body');
    let frame = 0;
    let first = true;
    const apply = () => {
      frame = 0;
      if (el.getClientRects().length === 0) return;
      const t = el.getBoundingClientRect();
      const p = pane ? pane.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
      const gap = (body ? px(getComputedStyle(body).paddingBottom) : 0) + (panel ? px(getComputedStyle(panel).borderBottomWidth) : 0) + 2;
      const f = measureChatFit({ talkTop: t.top, panelTop: panel ? panel.getBoundingClientRect().top : t.top, paneTop: p.top, paneBottom: p.bottom, gap }, min);
      // Opening the chat in a short pane (the panel pushed down by notices beside a tall console): bring it up once, as
      // far as the app scroller allows, so the history gets room and the composer is on screen without a scroll.
      // Only beside the console (flex-grow 1; the one-column layout sizes the chat to the pane instead), never later.
      if (first && scroller && getComputedStyle(el).flexGrow !== '0') {
        const want = Math.min(PREFERRED_CHAT_HEIGHT, p.bottom - p.top - gap) - (p.bottom - t.top - gap);
        const room = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
        if (want > 0 && room > 0) {
          scroller.scrollTop += Math.min(want, room);
          first = false;
          schedule();
          return;
        }
      }
      first = false;
      el.style.setProperty('--dgc-fit', `${f.fit}px`);
      el.style.setProperty('--dgc-solo', `${f.solo}px`);
    };
    function schedule() {
      if (!frame) frame = requestAnimationFrame(apply);
    }
    apply();
    window.addEventListener('resize', schedule);
    scroller?.addEventListener('scroll', schedule, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    if (ro) {
      if (pane) ro.observe(pane);
      if (panel) ro.observe(panel);
      ro.observe(document.documentElement);
    }
    return () => {
      window.removeEventListener('resize', schedule);
      scroller?.removeEventListener('scroll', schedule);
      ro?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      el.style.removeProperty('--dgc-fit');
      el.style.removeProperty('--dgc-solo');
    };
  }, [ref, min]);
}
