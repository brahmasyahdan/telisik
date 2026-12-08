import { defineConfig, devices } from '@playwright/test';

/**
 * E2E Telisik tanpa Docker: Playwright menjalankan API Laravel dan build Next.js sendiri.
 *
 * Prasyarat: PostgreSQL lokal dengan database uji (default `telisik_test`; isinya DIHAPUS dan
 * diisi ulang dengan DemoSeeder setiap kali dijalankan), `composer install`, `npm ci` di root dan
 * `frontend/`, serta `npx playwright install chromium`.
 *
 * Jalankan: `npm run e2e`. Variabel opsional:
 *   E2E_DB_DATABASE  database yang dipakai API (default telisik_test)
 *   E2E_API_PORT     port API (default 8100)
 *   E2E_WEB_PORT     port frontend (default 3100)
 *   E2E_CHROMIUM     path executable Chromium bila tidak memakai browser unduhan Playwright
 */
const apiPort = Number(process.env.E2E_API_PORT ?? 8100);
const webPort = Number(process.env.E2E_WEB_PORT ?? 3100);
const apiUrl = `http://127.0.0.1:${apiPort}`;
const webUrl = `http://localhost:${webPort}`;
const database = process.env.E2E_DB_DATABASE ?? 'telisik_test';

export default defineConfig({
  testDir: './e2e',
  // Skenario berbagi satu database hasil seed; jalankan berurutan agar mudah diprediksi.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: webUrl,
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : {},
  },
  projects: [
    // Login admin sekali; project lain memakai sesinya (lihat e2e/helpers.ts → ADMIN_STATE).
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'desktop',
      testIgnore: /mobile\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 900 },
        storageState: 'e2e/.auth/admin.json',
      },
    },
    {
      name: 'mobile',
      testMatch: /mobile\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 360, height: 780 },
        isMobile: true,
        hasTouch: true,
        storageState: 'e2e/.auth/admin.json',
      },
    },
  ],
  webServer: [
    {
      command: `php artisan migrate:fresh --seed --force && php artisan serve --host=127.0.0.1 --port=${apiPort} --no-reload`,
      cwd: 'backend',
      url: `${apiUrl}/api/v1/health`,
      env: {
        APP_ENV: 'local',
        DB_DATABASE: database,
        FRONTEND_URL: webUrl,
        PHP_CLI_SERVER_WORKERS: '4',
        // Semua skenario memakai satu akun admin secara berurutan; batas bawaan 120/menit
        // bisa habis di tengah suite dan membuat halaman berikutnya menerima 429.
        TELISIK_API_RATE_LIMIT: '1000',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `npm run build && npx next start -p ${webPort}`,
      cwd: 'frontend',
      url: `${webUrl}/en/account/signin`,
      env: {
        NEXT_PUBLIC_API_URL: `${apiUrl}/api/v1`,
        NEXT_DIST_DIR: '.next-e2e',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 600_000,
    },
  ],
});
