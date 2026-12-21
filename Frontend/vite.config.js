import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import process from "node:process";

export default defineConfig({
    plugins: [react()],
    server: {
        host: 'localhost',
        port: 5178,
        strictPort: true,
        proxy: {
            '/api': {
                target: 'https://artemida.mooo.com',
                changeOrigin: true,
                secure: true,
                auth: process.env.DEV_PROXY_USER + ':' + process.env.DEV_PROXY_PASSWORD,
                cookieDomainRewrite: '',
                configure(proxy) {
    proxy.on("proxyRes", (proxyRes) => {
        const auth =
            proxyRes.headers["www-authenticate"];

        if (
            proxyRes.statusCode === 401 &&
            auth?.toLowerCase().startsWith("basic")
        ) {
            delete proxyRes.headers["www-authenticate"];
        }
    });
},
            },
        },
    },
})