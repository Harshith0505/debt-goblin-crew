import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Build of the Kiro Crew edition: one ES module, ui/dist/index.mjs, which app.json names as ui.entry.
 * The host dashboard supplies the SDK, React, ReactDOM, lucide-react and TanStack Query through its import map, so they
 * are external here. Bundling a second React would break hooks. Output paths are relative to ui/ in app.json.
 */
const SCOPE = '.dgcrew-root';
const EXTERNALS = ['@kirocrew/app-sdk', '@kirocrew/app-sdk/ui', 'react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client', 'lucide-react', '@tanstack/react-query'];

/** Container name of the root box (see src/crew/host-reset.css). */
const CONTAINER = 'dgcrew';
const VIEWPORT_UNIT = /(-?(?:\d+\.?\d*|\.\d+))(dvh|svh|lvh|vh|dvw|svw|lvw|vw|vmin|vmax)\b/g;
const UNIT_VAR: Record<string, string> = { vw: 'var(--dgcrew-vw, 1vw)', vh: 'var(--dgcrew-vh, 1vh)', vmin: 'var(--dgcrew-vmin, 1vmin)', vmax: 'var(--dgcrew-vmax, 1vmax)' };
/** A media query made only of width/height/aspect-ratio/orientation features, which a size container can answer. */
const SIZE_QUERY = /^\s*\(\s*(min-|max-)?(width|height|aspect-ratio|orientation)\s*:[^()]*\)(\s+and\s+\(\s*(min-|max-)?(width|height|aspect-ratio|orientation)\s*:[^()]*\))*\s*$/i;

/** Rewrite one CSS value: viewport units become the pane's units, published as px custom properties on the scroll box. */
export function paneUnits(value: string): string {
  if (!/v(w|h|min|max)\b/.test(value)) return value;
  // url(...) and quoted strings (inlined font and SVG data) are copied through untouched.
  return value
    .split(/(url\([^)]*\)|"[^"]*"|'[^']*')/i)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(VIEWPORT_UNIT, (_m, n: string, unit: string, offset: number, whole: string) => {
            // Skip a match glued to an identifier on the left (e.g. a custom property or class-like token).
            if (offset > 0 && /[A-Za-z0-9_.#-]/.test(whole[offset - 1])) return _m;
            const base = unit === 'vmin' || unit === 'vmax' ? unit : unit.endsWith('w') ? 'vw' : 'vh';
            return `calc(${n} * ${UNIT_VAR[base]})`;
          }),
    )
    .join('');
}

/**
 * Crew build only: the original CSS assumes it owns the whole browser viewport, but in Kiro Crew it lives in a pane
 * beside the host sidebar. This step makes the pane behave as the viewport:
 * - vw/vh/vmin/vmax (and the d/s/l variants) read the pane size instead of the window;
 * - @media width/height conditions become @container queries on the root box;
 * - the Possession Lunge's origin offset (computed by the core from window.innerWidth/innerHeight) is shifted by the
 *   pane's offset from the window centre, which viewport.ts publishes.
 * Selectors that target the root box itself cannot sit inside @container (a container cannot query itself), so a media
 * block that contains one is left as @media.
 */
export const paneViewportCss = {
  postcssPlugin: 'dgcrew-pane-viewport',
  Once(root: any) {
    // host-reset.css defines the emulated viewport itself, in real viewport units.
    if (/host-reset\.css$/.test(root.source?.input?.file ?? '')) return;
    root.walkDecls((decl: any) => {
      if (decl.prop.startsWith('--dgcrew-')) return;
      decl.value = paneUnits(decl.value);
      if (/var\(--o[xy]\)/.test(decl.value)) decl.value = decl.value.replace(/var\(--o([xy])\)/g, (_m: string, a: string) => `calc(var(--o${a}) + var(--dgcrew-lunge-d${a}, 0px))`);
    });
    root.walkAtRules(/^media$/i, (at: any) => {
      if (!SIZE_QUERY.test(at.params)) return;
      let targetsRoot = false;
      at.walkRules((r: any) => {
        if (r.selectors.some((s: string) => /^(:root|html|body)(?![\w-])/.test(s.trim()))) targetsRoot = true;
      });
      if (targetsRoot) return;
      at.name = 'container';
      at.params = `${CONTAINER} ${at.params.trim()}`;
    });
  },
};

/** Prefix every selector with SCOPE, retarget :root/html/body to it, and namespace keyframes, so no rule can touch the host page. */
export const scopeCss = {
  postcssPlugin: 'dgcrew-scope',
  Once(root: any) {
    const names = new Map<string, string>();
    root.walkAtRules(/keyframes$/i, (at: any) => {
      names.set(at.params, `dgcrew-${at.params}`);
      at.params = `dgcrew-${at.params}`;
    });
    root.walkDecls(/^(-webkit-)?animation(-name)?$/i, (decl: any) => {
      decl.value = decl.value.replace(/[A-Za-z_][\w-]*/g, (w: string) => names.get(w) ?? w);
    });
    root.walkRules((rule: any) => {
      const parent = rule.parent;
      if (parent && parent.type === 'atrule' && /keyframes$/i.test(parent.name)) return;
      rule.selectors = rule.selectors.map((sel: string) => {
        const s = sel.trim();
        // Already scoped (src/crew/host-reset.css writes its own zero-specificity :where(.dgcrew-root) selectors).
        if (s.startsWith(`:where(${SCOPE})`) || new RegExp(`^\\${SCOPE}(?![\\w-])`).test(s)) return s;
        if (s === '*') return `${SCOPE}, ${SCOPE} *`;
        const top = /^(:root|html|body)(?![\w-])/.exec(s);
        if (top) return `${SCOPE}${s.slice(top[0].length)}`;
        return `${SCOPE} ${s}`;
      });
    });
  },
};

/**
 * The host's ChatEmbed is drawn inside the app (Talk to Goblin, `.dgc-embed`). Its DOM is styled by the host's
 * Tailwind utilities, which v0.14.1 emits UNLAYERED (website/src/index.css `@tailwind utilities`), at specificity
 * (0,1,0). The app's own element rules (`.dgcrew-root textarea`, 0,1,1) and the root reset would beat or fill in for
 * them, and `revert-layer` cannot help: from an unlayered rule it also reverts the unlayered utilities, which turned
 * the embed's `flex flex-col` root into a block and pushed its composer out of the pane. So every app rule except
 * talk.css (which styles the embed on purpose) is kept out of the host's part of that subtree: the selector's subject
 * gets `:not(...)`, which adds no specificity. `.dgc-above` (the app's own notices and chips, mounted through
 * `aboveComposer`) keeps the app rules.
 */
export const EMBED_GUARD = ':not(:where(.dgc-embed *):not(:where(.dgc-above, .dgc-above *)))';
const TALK_CSS = /[\\/]src[\\/]crew[\\/]talk\.css$/;

/** Insert `guard` on the subject compound of `selector`: before its pseudo-element, or at the end. */
export function guardSelector(selector: string, guard = EMBED_GUARD): string {
  let depth = 0;
  let quote = '';
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (quote) {
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && c === ':' && (selector[i + 1] === ':' || /^:(before|after|first-line|first-letter)(?![\w-])/i.test(selector.slice(i)))) {
      return selector.slice(0, i) + guard + selector.slice(i);
    }
  }
  return selector + guard;
}

export const embedGuardCss = {
  postcssPlugin: 'dgcrew-embed-guard',
  Once(root: any) {
    if (TALK_CSS.test(root.source?.input?.file ?? '')) return;
    root.walkRules((rule: any) => {
      const parent = rule.parent;
      if (parent && parent.type === 'atrule' && /keyframes$/i.test(parent.name)) return;
      rule.selectors = rule.selectors.map((s: string) => guardSelector(s.trim()));
    });
  },
};

/** The host loads one file, so the stylesheet is embedded in the module and installed once as a <style> tag. */
function inlineCss(): Plugin {
  return {
    name: 'dgcrew-inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_o, bundle) {
      let css = '';
      for (const [file, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && file.endsWith('.css')) {
          css += String(item.source);
          delete bundle[file];
        }
      }
      const entry = Object.values(bundle).find((c) => c.type === 'chunk' && c.isEntry);
      if (!entry || entry.type !== 'chunk' || !css) return;
      const install = `(function(){var id='dgcrew-style';var old=document.getElementById(id);if(old)old.remove();var s=document.createElement('style');s.id=id;s.textContent=${JSON.stringify(css)};document.head.appendChild(s);})();\n`;
      entry.code = install + entry.code;
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react(), inlineCss()],
  css: { postcss: { plugins: [paneViewportCss as never, scopeCss as never, embedGuardCss as never] } },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'ui/dist',
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
    // Self-hosted font files become data URIs so the single-file bundle needs no extra assets.
    assetsInlineLimit: 100_000_000,
    lib: { entry: 'src/crew/index.tsx', formats: ['es'], fileName: () => 'index.mjs' },
    rollupOptions: { external: EXTERNALS, output: { codeSplitting: false } },
  },
});
