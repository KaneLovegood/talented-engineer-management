import path from 'node:path';

import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  test: {
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        launchOptions: process.platform === 'win32' ? { channel: 'msedge' } : undefined,
      }),
      instances: [{ browser: 'chromium' }],
    },
    include: [
      'src/features/scoring/components/criteria-management/evaluation-criteria-subviews.test.tsx',
    ],
  },
});
