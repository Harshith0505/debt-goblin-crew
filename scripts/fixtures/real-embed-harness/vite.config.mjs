import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
const root = path.resolve(import.meta.dirname, '..')
// Stock build (no edition): the two edition virtual modules resolve to their empty defaults.
const virt = () => ({ name: 'harness-virtuals', enforce: 'pre', resolveId: (id) => (id.startsWith('virtual:kirocrew-edition') ? '\0' + id : null), load: (id) => (id === '\0virtual:kirocrew-edition-languages' ? 'export default []\n' : id === '\0virtual:kirocrew-edition' ? 'export {}\n' : null) })
export default defineConfig({
  root: import.meta.dirname,
  base: '/',
  publicDir: path.join(root, 'public'),
  plugins: [virt(), react(), tailwindcss()],
  worker: { plugins: () => [virt()] },
  resolve: { alias: { '@': path.join(root, 'src'), 'micromark-extension-math': path.join(root, 'node_modules/micromark-extension-math/lib/syntax.js') }, dedupe: ['react', 'react-dom', 'react-redux', 'react-router', 'react-router-dom', '@tanstack/react-query', 'framer-motion'] },
  define: { __APP_VERSION__: JSON.stringify('0.14.1-harness'), __UI_AUTO_BUILD_DIGEST__: 'undefined', 'process.env.NODE_ENV': JSON.stringify('production') },
  build: { outDir: path.join(root, 'dgc-harness-dist'), emptyOutDir: true, target: 'es2022', sourcemap: false, minify: false, chunkSizeWarningLimit: 100000 },
})
