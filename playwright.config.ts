import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 2,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:5182',
    viewport: { width: 1360, height: 850 },
    launchOptions: { executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined },
  },
  webServer: {
    command: 'npm run backend',
    env: { PK_PORT: '5182', PK_EPHEMERAL: '1' },
    url: 'http://127.0.0.1:5182/api/health',
  },
});
