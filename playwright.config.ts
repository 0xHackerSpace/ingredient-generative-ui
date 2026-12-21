import { defineConfig } from '@playwright/test';

// E2E_TARGET=preview tests the production build (run `npm run build` first);
// the default tests the dev servers.
const preview = process.env.E2E_TARGET === 'preview';
const hostUrl = preview ? 'http://localhost:4173' : 'http://localhost:5173';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: hostUrl },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: preview ? 'npm run preview:generative-ui' : 'npm run dev:generative-ui',
      url: 'http://localhost:5178/remoteEntry.js',
      // Never resolved: specs intercept the request. The preview build needs the same value.
      env: { VITE_AI_API_URL: 'http://ai.test' },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: preview ? 'npm run preview:host' : 'npm run dev:host',
      url: hostUrl,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
