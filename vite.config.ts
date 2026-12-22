import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { configDefaults } from 'vitest/config'

function serveCrmEntry(request: { url?: string }, _response: unknown, next: () => void) {
  if (request.url && /^\/crm\/?(?:\?|$)/.test(request.url)) {
    request.url = request.url.replace(/^\/crm\/?/, '/crm.html')
  }
  next()
}

export default defineConfig(({ isSsrBuild, mode }) => ({
  optimizeDeps: { entries: ['index.html', 'crm.html'] },
  server: {
    watch: { ignored: ['**/android/**', '**/ios/**'] },
  },
  plugins: [
    react(),
    {
      name: 'crm-entry',
      configureServer(server) { server.middlewares.use(serveCrmEntry) },
      configurePreviewServer(server) { server.middlewares.use(serveCrmEntry) },
    },
  ],
  build: {
    rollupOptions: {
      input: isSsrBuild ? undefined : mode === 'crm' ? 'crm.html' : { website: 'index.html', crm: 'crm.html' },
      output: mode === 'crm' ? {
        manualChunks(id) {
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
        },
      } : undefined,
    },
  },
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**', '.worktrees/**'],
    setupFiles: './src/test/setup.ts',
  },
}))
