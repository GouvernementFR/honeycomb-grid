// Tests navigateur : comportement de la librairie (tests/browser/library.spec.js)
// du composant React (react.spec.js), des politiques CSP (csp.spec.js)
// et de la démo publiée sur GitHub Pages (demo.spec.js)
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'tests/browser',
  globalSetup: './tests/global-setup.js',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : '50%',
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grepInvert: /@touch/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grepInvert: /@touch/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, grepInvert: /@touch/ },
    // Écran tactile (« 1er toucher = sélection, 2e = ouverture ») et mise en page mobile
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@touch|@mobile/ },
  ],
  webServer: {
    command: `node tests/server.mjs`,
    url: `http://127.0.0.1:${PORT}/dist/honeycomb-grid.js`,
    env: { PORT: String(PORT) },
    reuseExistingServer: !process.env.CI,
  },
});
