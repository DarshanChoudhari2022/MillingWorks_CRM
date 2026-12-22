import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { configDefaults } from 'vitest/config'

function serveCrmEntry(request: { url?: string }, _response: unknown, next: () => void) {
  if (request.url && /^\/crm\/?(?:\?|$)/.test(request.url)) {
    request.url = request.url.replace(/^\/crm\/?/, '/crm.html')
  }
  next()
}

export default defineConfig(({ isSsrBuild }) => ({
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
      input: isSsrBuild ? undefined : { website: 'index.html', crm: 'crm.html' },
    },
  },
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**', '.worktrees/**'],
    setupFiles: './src/test/setup.ts',
  },
}))
