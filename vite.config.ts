import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The publishing sandbox reaches the server through a reverse-proxy domain, so
  // Vite has to accept that Host header. Without this it answers
  // "Blocked request. This host is not allowed."
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true },
  build: {
    target: 'es2022',
    // No manual chunking: the canvas sits behind a React.lazy boundary, so the
    // graphics stack already lands in its own async chunk. Splitting three out
    // of it any further would only add a request without moving anything off
    // the critical path.
    chunkSizeWarningLimit: 1500,
  },
})
