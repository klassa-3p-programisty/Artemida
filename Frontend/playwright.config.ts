import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://localhost:5178', browserName: 'chromium' },
  reporter: 'list',
  webServer: {
    command: 'npm run dev -- --port 5178 --strictPort',
    env: { VITE_BACKEND_URL: '/api' },
    url: 'http://localhost:5178',
    reuseExistingServer: false
  }
})
