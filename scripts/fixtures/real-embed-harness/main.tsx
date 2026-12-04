// Harness entry: the host's real shared-module registry, CSS, i18n, react-query and AppApiProvider, then the app
// bundle loaded through the import map exactly as AppHost does (dynamic import of the ESM entry).
import '../src/index.css'
import '../src/app-sdk/shared-modules'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { initI18n } from '../src/i18n/lazy'
import { AppApiProvider } from '../src/app-sdk'

initI18n('en')
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
const bundle = new URLSearchParams(location.search).get('bundle') || '/app/index.mjs'
const mod = await import(/* @vite-ignore */ bundle)
const App = mod.default
;(window as any).__harnessReady = true
createRoot(document.getElementById('app-pane')!).render(
  <QueryClientProvider client={qc}>
    <MemoryRouter>
      <AppApiProvider appName="debt-goblin" appDisplayName="Debt Goblin" appVersion="0.1.0" allowedApiPaths={['/api/chat']} navigateFn={() => {}} active>
        <App />
      </AppApiProvider>
    </MemoryRouter>
  </QueryClientProvider>,
)
