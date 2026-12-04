import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

/** The root box never gets shorter than this, so a very short pane still shows a usable console. */
export const MIN_PANE_HEIGHT = 480;

export interface PaneBox {
  /** Height the root box should take: from its top edge to the bottom of the window. */
  height: number;
  /** How far the window centre is from the pane centre, horizontally and vertically, in px. */
  dx: number;
  dy: number;
}

/**
 * Size of the emulated viewport for a root box whose top-left is at `rect`, in a window of `win` size.
 * The website's app fills the browser window; in Kiro Crew it starts below the host's top bar and beside its sidebar,
 * so the visible pane is what the original CSS should treat as the viewport.
 */
export function measurePane(rect: { top: number; left: number; width: number }, win: { width: number; height: number }, min = MIN_PANE_HEIGHT): PaneBox {
  const top = Math.max(0, rect.top);
  const height = Math.max(min, Math.floor(win.height - top));
  return {
    height,
    dx: Math.round(win.width / 2 - (rect.left + rect.width / 2)),
    dy: Math.round(win.height / 2 - (top + height / 2)),
  };
}

/**
 * Keeps the root box sized to the visible pane and publishes the pane's offset from the window centre
 * (--dgcrew-pane-dx/-dy, used by host-reset.css for the Possession Lunge). Re-measures on window resize and whenever
 * the root's parent or the document element changes size; every listener is removed on unmount.
 * A hidden root (no layout box, e.g. a page the host keeps alive off screen) is left as it is.
 */
export function usePaneViewport(ref: RefObject<HTMLElement | null>, min = MIN_PANE_HEIGHT): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    let frame = 0;
    const apply = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0 && el.getClientRects().length === 0) return;
      const box = measurePane(r, { width: window.innerWidth, height: window.innerHeight }, min);
      const h = `${box.height}px`;
      if (el.style.height !== h) el.style.height = h;
      el.style.setProperty('--dgcrew-pane-dx', `${box.dx}px`);
      el.style.setProperty('--dgcrew-pane-dy', `${box.dy}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('resize', schedule);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    if (ro) {
      if (el.parentElement) ro.observe(el.parentElement);
      ro.observe(document.documentElement);
    }
    return () => {
      window.removeEventListener('resize', schedule);
      ro?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, min]);
}
