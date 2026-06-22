import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/auth/microsoft': 'http://localhost:5000',
      '/auth/refresh': 'http://localhost:5000',
      '/auth/me': 'http://localhost:5000',
      '/auth/logout': 'http://localhost:5000',
      '/auth/accept-invitation': 'http://localhost:5000',
      '/admin': 'http://localhost:5000',
      '/upload': 'http://localhost:5000',
      '/validation': 'http://localhost:5000',
      '/report': 'http://localhost:5000',
      '/health': 'http://localhost:5000',
    },
  },
})
