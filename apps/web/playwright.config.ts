import { defineConfig } from '@playwright/test';
import { E2E_PORTS, VIEWPORTS } from './e2e/support/config';

/**
 * Mobile end-to-end setup. It drives the locally installed Google Chrome (no browser download),
 * serves the production build with `vite preview` and, for the online screens, the real built
 * server. One project per phone size; the zoom project is informational (see e2e/README in REPORT).
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  outputDir: './e2e/.results',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env['CI'] ? 2 : 4,
  retries: 0,
  reporter: [['list']],
  globalSetup: './e2e/support/setup.ts',
  globalTeardown: './e2e/support/teardown.ts',
  use: {
    baseURL: `http://127.0.0.1:${E2E_PORTS.web}`,
    channel: 'chrome',
    headless: true,
    launchOptions: {
      // Software WebGL, so the three.js board renders in a headless run without a GPU.
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
    trace: 'off',
  },
  projects: VIEWPORTS.map((v) => ({
    name: v.name,
    metadata: { informational: v.informational ?? false },
    use: {
      viewport: { width: v.width, height: v.height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: v.informational ? 1 : 2,
    },
  })),
  webServer: [
    {
      command: 'node e2e/support/serve-server.mjs',
      url: `http://127.0.0.1:${E2E_PORTS.server}/health`,
      timeout: 180_000,
      reuseExistingServer: false,
    },
    {
      command: 'node e2e/support/serve-web.mjs',
      url: `http://127.0.0.1:${E2E_PORTS.web}/`,
      timeout: 240_000,
      reuseExistingServer: false,
    },
  ],
});
