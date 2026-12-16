import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En desarrollo, /api se reenvía al gateway (HTTPS con certificado autofirmado): el navegador no tiene que aceptarlo.
// Para un build de producción, define VITE_API_URL con la URL pública del gateway.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: process.env.GATEWAY_URL ?? 'https://localhost:8443', changeOrigin: true, secure: false },
    },
  },
})
