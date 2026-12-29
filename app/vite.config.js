import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/auth': 'http://localhost:8081',
      '/api/user': 'http://localhost:8082',
      '/api/workspace': 'http://localhost:8083',
    },
  },
})
