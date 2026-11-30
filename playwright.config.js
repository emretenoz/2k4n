import { defineConfig, devices } from '@playwright/test'

const PORT = 4300
const external = process.env.BASE_URL
const baseURL = external ? external.replace(/\/?$/, '/') : `http://localhost:${PORT}/2k4n/`

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },
  ],
  webServer: external
    ? undefined
    : {
        command: 'npm run build && npm start',
        url: `http://localhost:${PORT}/2k4n/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
})
