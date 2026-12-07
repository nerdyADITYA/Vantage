// Added for Aditya: browser tests for the UI flows unit tests can't reach (import, views, drill-down, reset).
// Runs against its own Vite dev server on port 5199, so it never touches a server you have open on 5173.
// First run: `npx playwright install chromium`, or set PW_CHANNEL=msedge / chrome to use a browser already installed.
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  use: { baseURL: 'http://localhost:5199/', channel: process.env.PW_CHANNEL || undefined, viewport: { width: 1280, height: 900 } },
  webServer: { command: 'npx vite --port 5199 --strictPort', url: 'http://localhost:5199/', reuseExistingServer: false, timeout: 60_000 },
})
