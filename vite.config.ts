import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    // No manual chunking: the canvas sits behind a React.lazy boundary, so the
    // graphics stack already lands in its own async chunk. Splitting three out
    // of it any further would only add a request without moving anything off
    // the critical path.
    chunkSizeWarningLimit: 1500,
  },
})
