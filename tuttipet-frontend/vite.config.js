import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Os pedidos a /api vão para o backend (porta 4000), sem problemas de CORS
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
