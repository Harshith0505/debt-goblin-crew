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

/** Prefix every selector with SCOPE, retarget :root/html/body to it, and namespace keyframes, so no rule can touch the host page. */
const scopeCss = {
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
        if (s === '*') return `${SCOPE}, ${SCOPE} *`;
        const top = /^(:root|html|body)(?![\w-])/.exec(s);
        if (top) return `${SCOPE}${s.slice(top[0].length)}`;
        return `${SCOPE} ${s}`;
      });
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
  css: { postcss: { plugins: [scopeCss as never] } },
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
