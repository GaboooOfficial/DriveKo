import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // The reset email and the R2 CORS rule both use this port, so never pick another one.
    port: 5173,
    strictPort: true,
    // Sends /api requests to the backend, so the browser sees one site and the login cookie works.
    proxy: { '/api': 'http://localhost:5158' },
  },
})
