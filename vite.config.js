import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/complaint-redressal': {
        target: 'https://prawesome.app.n8n.cloud',
        changeOrigin: true,
        secure: true,
        rewrite: () => '/webhook/complaint-redressal',
      },
    },
  },
})
