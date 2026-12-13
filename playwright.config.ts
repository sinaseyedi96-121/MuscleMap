import { defineConfig, devices } from '@playwright/test';

// On Windows we drive the Microsoft Edge that ships with it (no browser download).
// Elsewhere (macOS, Linux, CI) we use Playwright's bundled Chromium: `npx playwright install chromium`.
const channel = !process.env.CI && process.platform === 'win32' ? 'msedge' : undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173/MuscleMap/',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/MuscleMap/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, channel },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 }, channel },
    },
  ],
});
