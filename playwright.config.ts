import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3198';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: 'reduce',
    viewport: { width: 375, height: 812 },
    isMobile: true,
  },
  webServer: {
    command: 'npm start -- -H 127.0.0.1 -p 3198',
    url: baseURL,
    env: { NVIDIA_API_KEY: '', NVIDIA_MODEL: '' },
  },
});
