import { defineConfig, devices } from '@playwright/test';

const remote = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: remote ?? 'http://localhost:5173/through-the-frame/',
    viewport: { width: 1920, height: 1080 },
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } } }],
  webServer: remote
    ? undefined
    : { command: 'npm run dev', url: 'http://localhost:5173/through-the-frame/', reuseExistingServer: true, timeout: 60_000 },
});
