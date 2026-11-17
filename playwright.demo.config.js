import { defineConfig, devices } from '@playwright/test'

// Public demo mode (npm run build:demo first, with DEMO_ALLOWED_PARENTS including
// http://localhost:4400 so the framing test has an allowed parent). Serves .vercel/output with the
// exact headers the Vercel deployment sends. DEMO_BASE_URL=https://… runs the same checks live.
const live = process.env.DEMO_BASE_URL
export default defineConfig({
  testDir: 'tests/demo',
  timeout: 60_000,
  use: {
    baseURL: live || 'http://localhost:5175',
    ...devices['Desktop Chrome'],
    viewport: { width: 360, height: 740 },
    timezoneId: 'Asia/Jerusalem',
  },
  webServer: live
    ? undefined
    : { command: 'node scripts/serve-demo-output.mjs 5175', url: 'http://localhost:5175', reuseExistingServer: false, timeout: 30_000 },
})
