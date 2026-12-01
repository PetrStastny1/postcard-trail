import { defineConfig, devices } from '@playwright/test'

const port = process.env.E2E_PORT ?? '43301'
const url = `http://127.0.0.1:${port}`
// K19: the Firefox smoke walk runs where E2E_FIREFOX=1 is set (CI). Playwright's Firefox does not start on every
// machine, so a local `npm run test:e2e` stays Chromium only.
const firefoxSmoke = process.env.E2E_FIREFOX === '1'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: url,
  },
  projects: [
    { name: 'chromium' },
    ...(firefoxSmoke ? [{ name: 'firefox', testMatch: 'firefox-smoke.spec.ts', use: { ...devices['Desktop Firefox'] } }] : []),
  ],
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort --bypass-lock`,
    url,
    reuseExistingServer: false,
  },
})
