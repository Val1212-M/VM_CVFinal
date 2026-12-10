// Example 1: Playwright config: start a static server, use baseURL, fake camera flags, a dark project for screenshots.
import { defineConfig, devices } from '@playwright/test';
const PORT = 8123;
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.mjs/,
  timeout: 30_000,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off',
         launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } },
  webServer: { command: `python3 -m http.server ${PORT} --directory fixture`, url: `http://localhost:${PORT}/`,
               reuseExistingServer: !process.env.CI, timeout: 30_000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'dark', use: { ...devices['Desktop Chrome'], colorScheme: 'dark', reducedMotion: 'reduce' }, grep: /@visual/ },
  ],
});
