// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { createElement, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import postcss from 'postcss';
import { paneUnits, paneViewportCss, scopeCss } from '../../vite.crew.config';
import { MIN_PANE_HEIGHT, measurePane, usePaneViewport } from './viewport';

afterEach(cleanup);

const crewCss = async (css: string, from = 'src/ui/x.css') => (await postcss([paneViewportCss as never, scopeCss as never]).process(css, { from })).css;
const RESET = readFileSync('src/crew/host-reset.css', 'utf8');

describe('Crew build: the pane is the viewport', () => {
  it('rewrites viewport units to the pane units, leaving data URLs, strings and identifiers alone', () => {
    expect(paneUnits('100vh')).toBe('calc(100 * var(--dgcrew-vh, 1vh))');
    expect(paneUnits('max(20px, 50vw - 10px)')).toBe('max(20px, calc(50 * var(--dgcrew-vw, 1vw)) - 10px)');
    expect(paneUnits('translateY(-4.5dvh)')).toBe('translateY(calc(-4.5 * var(--dgcrew-vh, 1vh)))');
    expect(paneUnits('min(60vmin, 420px)')).toBe('min(calc(60 * var(--dgcrew-vmin, 1vmin)), 420px)');
    expect(paneUnits('.5svw')).toBe('calc(.5 * var(--dgcrew-vw, 1vw))');
    expect(paneUnits('url(data:font/woff2;base64,AA1vh+9vw/) 1px')).toBe('url(data:font/woff2;base64,AA1vh+9vw/) 1px');
    expect(paneUnits('"10vh"')).toBe('"10vh"');
    expect(paneUnits('a10vh 12px')).toBe('a10vh 12px');
    expect(paneUnits('12px solid')).toBe('12px solid');
  });

  it('turns width and height media queries into container queries on the root, and keeps the others', async () => {
    const out = await crewCss('@media (max-width: 960px) { .a { color: red } } @media (min-width: 961px) and (max-height: 880px) { .b { top: 0 } } @media (prefers-reduced-motion: reduce) { .c { animation: none } } @media (max-width: 500px) { :root { --x: 1 } }');
    expect(out).toContain('@container dgcrew (max-width: 960px) { .dgcrew-root .a');
    expect(out).toContain('@container dgcrew (min-width: 961px) and (max-height: 880px)');
    expect(out).toContain('@media (prefers-reduced-motion: reduce)');
    // A rule on the root itself cannot sit inside a query on that root, so it stays a media query.
    expect(out).toContain('@media (max-width: 500px) { .dgcrew-root { --x: 1 } }');
  });

  it('shifts the Possession Lunge origin by the pane offset and scopes every selector', async () => {
    const out = await crewCss('.lunge { --ox: 0px; } @keyframes lunge-out { 0% { transform: translate(var(--ox), var(--oy)) scale(var(--s0)); } } .x { animation: lunge-out 1s; height: 80vh; }');
    expect(out).toContain('--ox: 0px');
    expect(out).toContain('translate(calc(var(--ox) + var(--dgcrew-lunge-dx, 0px)), calc(var(--oy) + var(--dgcrew-lunge-dy, 0px)))');
    expect(out).toContain('@keyframes dgcrew-lunge-out');
    expect(out).toContain('.dgcrew-root .x { animation: dgcrew-lunge-out 1s; height: calc(80 * var(--dgcrew-vh, 1vh)); }');
  });

  it('copies host-reset.css through unchanged: its own selectors and real viewport units', async () => {
    const out = await crewCss(RESET, 'src/crew/host-reset.css');
    expect(out).toContain(':where(.dgcrew-root) :is(h1, h2, h3, h4, h5, h6) { font-size: revert; font-weight: revert; }');
    expect(out).toContain('height: 100vh;');
    expect(out).not.toContain('.dgcrew-root :where(.dgcrew-root)');
    expect(out).not.toContain('.dgcrew-root .dgcrew-root');
  });
});

describe('host-reset.css', () => {
  const rules = RESET.replace(/\/\*[\s\S]*?\*\//g, '')
    .split('}')
    .map((r) => r.split('{')[0].trim())
    .filter((s) => s && !s.startsWith('@property'));

  it('only targets the app root and its descendants, at zero specificity outside the root box itself', () => {
    for (const sel of rules.flatMap((r) => r.split(/,(?![^(]*\))/).map((s) => s.trim()))) {
      expect(sel.startsWith(':where(.dgcrew-root)') || /^\.dgcrew-root(\s|>|$)/.test(sel), sel).toBe(true);
    }
  });

  it('never uses all: revert/initial or !important, which would clobber SVG attributes or beat the app', () => {
    expect(RESET).not.toMatch(/(^|[;{\s])all\s*:/m);
    expect(RESET).not.toContain('!important');
  });

  it('restores the browser defaults the original relied on', () => {
    for (const piece of [
      'margin: revert;',
      'padding: revert;',
      'border: revert;',
      ':where(.dgcrew-root) :is(ol, ul, menu) { list-style: revert; }',
      ':where(.dgcrew-root) a { color: revert; text-decoration: revert; }',
      ':where(.dgcrew-root) :is(img, svg, video, canvas, audio, iframe, embed, object) { display: revert; vertical-align: revert; }',
      ':where(.dgcrew-root) :focus-visible { outline: revert; outline-offset: revert; }',
      'color-scheme: normal;',
      'letter-spacing: normal;',
      'container: dgcrew / size;',
      'contain: layout paint;',
    ]) {
      expect(RESET).toContain(piece);
    }
  });

  it('is loaded before the app styles in the Crew entry', () => {
    const entry = readFileSync('src/crew/index.tsx', 'utf8');
    expect(entry.indexOf("import './host-reset.css'")).toBeGreaterThan(-1);
    expect(entry.indexOf("import './host-reset.css'")).toBeLessThan(entry.indexOf("from '../ui/App'"));
  });

  it('leaves the standalone website build untouched', () => {
    const web = readFileSync('vite.config.ts', 'utf8');
    const main = readFileSync('src/main.tsx', 'utf8');
    expect(web).not.toMatch(/dgcrew|paneViewport|host-reset/);
    expect(main).not.toMatch(/dgcrew|host-reset|viewport/);
  });
});

describe('pane measurement', () => {
  it('fills from the pane top to the window bottom, never below the minimum, and reports the centre offset', () => {
    expect(measurePane({ top: 48, left: 240, width: 1280 }, { width: 1520, height: 848 })).toEqual({ height: 800, dx: -120, dy: -24 });
    expect(measurePane({ top: -100, left: 0, width: 800 }, { width: 800, height: 600 })).toEqual({ height: 600, dx: 0, dy: 0 });
    expect(measurePane({ top: 700, left: 0, width: 800 }, { width: 800, height: 800 }).height).toBe(MIN_PANE_HEIGHT);
  });

  it('sizes the root, follows resizes and removes every listener on unmount', () => {
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(el: Element) {
          observed.push(el);
        }
        disconnect = disconnect;
      },
    );
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 48, left: 240, width: 1000, height: 0, right: 1240, bottom: 48, x: 240, y: 48, toJSON: () => '' } as DOMRect);
    const rects = vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    vi.stubGlobal('innerWidth', 1240);
    vi.stubGlobal('innerHeight', 848);
    function Probe() {
      const ref = useRef<HTMLDivElement>(null);
      usePaneViewport(ref);
      return createElement('div', { ref, 'data-testid': 'root' });
    }
    const { getByTestId, unmount } = render(createElement('section', null, createElement(Probe)));
    const el = getByTestId('root');
    expect(el.style.height).toBe('800px');
    expect(el.style.getPropertyValue('--dgcrew-pane-dx')).toBe('-120px');
    expect(el.style.getPropertyValue('--dgcrew-pane-dy')).toBe('-24px');
    expect(observed).toContain(el.parentElement);
    const onResize = add.mock.calls.find((c) => c[0] === 'resize')?.[1];
    expect(onResize).toBeTruthy();
    unmount();
    expect(remove.mock.calls.some((c) => c[0] === 'resize' && c[1] === onResize)).toBe(true);
    expect(disconnect).toHaveBeenCalled();
    rect.mockRestore();
    rects.mockRestore();
    add.mockRestore();
    remove.mockRestore();
    vi.unstubAllGlobals();
  });
});
