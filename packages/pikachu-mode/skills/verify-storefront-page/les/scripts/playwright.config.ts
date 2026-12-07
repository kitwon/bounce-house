import path from 'node:path';
import { defineConfig } from '../../themes/e2e/node_modules/@playwright/test';
import base from '../../themes/e2e/playwright.config';
import type { Options } from '../../themes/e2e/fixtures';

// run.sh copies this file to $LES_REPO_ROOT/tmp/verify-storefront-page before Playwright.
export default defineConfig<Options>({
  ...base,
  testDir: __dirname,
  tsconfig: path.resolve(__dirname, '../../themes/e2e/tsconfig.json'),
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    ...base.use,
    targetService: '',
    screenshot: 'only-on-failure',
    trace: 'on',
  },
});
