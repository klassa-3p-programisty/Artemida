import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5178,
    proxy: {
      '/api': {
        target: 'https://artemida.mooo.com',
        changeOrigin: true,
        secure: true,
        auth:
          process.env.DEV_PROXY_USER && process.env.DEV_PROXY_PASSWORD
            ? `${process.env.DEV_PROXY_USER}:${process.env.DEV_PROXY_PASSWORD}`
            : undefined,
      },
    },
  },
})