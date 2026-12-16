import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'


console.log("PROXY USER:", process.env.DEV_PROXY_USER ? "DEFINED" : "MISSING");
console.log("PROXY PASSWORD:", process.env.DEV_PROXY_PASSWORD ? "DEFINED" : "MISSING");


export default defineConfig({
  plugins: [react()],

  server: {
    port: 5178,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'https://artemida.mooo.com',
        changeOrigin: true,
        secure: true,
        auth: `${process.env.DEV_PROXY_USER}:${process.env.DEV_PROXY_PASSWORD}`,
        cookieDomainRewrite: '',
      },
    },
  },
})