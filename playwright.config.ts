import { defineConfig, devices } from '@playwright/test';

// Real 3D needs a real GPU, so these run in the installed Chrome, on the built site that gets published.
export default defineConfig({
  testDir: 'tests', fullyParallel: true, workers: 2, timeout: 90_000, reporter: 'list',
  webServer: { command: 'npm run build:all && npm run preview', timeout: 180_000, url: 'http://localhost:5198', reuseExistingServer: false },
  use: { baseURL: 'http://localhost:5198', channel: 'chrome', launchOptions: { args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] } },
  projects: [
    { name: 'desktop', testIgnore: /phone/, use: { viewport: { width: 1280, height: 720 } } },
    { name: 'phone', testMatch: /phone|play/, use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
});
