import { defineConfig } from '@playwright/test'
import process from 'node:process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const url = 'http://localhost:5191'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/task-details.spec.js',
  outputDir: join(tmpdir(), 'artemida-fe011-' + process.pid),
  reporter: 'list',
  use: { baseURL: url, browserName:'chromium',
    launchOptions: { executablePath: process.env.FE011_CHROMIUM || undefined } },
  webServer: {
    command:'npm run dev -- --port 5191 --strictPort',
    env:{ VITE_BACKEND_URL:'/api' }, url, reuseExistingServer:false
  }
})
