import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/** Kunci localStorage tempat frontend menyimpan token login. */
const TOKEN_KEY = 'telisik-auth-token';

/** Akun dari DemoSeeder (backend/database/seeders/DemoSeeder.php). */
export const DEMO_ADMIN = { email: 'admin@telisik.test', password: 'password' };
export const DEMO_PUBLIC_SLUG = 'toko-daring';

export async function signIn(page: Page, email = DEMO_ADMIN.email, password = DEMO_ADMIN.password) {
  await page.goto('/en/account/signin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  // Setelah masuk, aplikasi pindah ke lokal milik pengguna (akun demo: `id`).
  await page.waitForURL(/\/(en|id)\/account$/);
}

/** Tidak ada elemen yang membuat halaman bisa digeser ke samping. */
export async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, 'lebar dokumen melebihi viewport').toBeLessThanOrEqual(innerWidth + 1);
}

/** Base URL API yang dijalankan playwright.config.ts (port sama dengan konfigurasi). */
export const API_URL = `http://127.0.0.1:${process.env.E2E_API_PORT ?? 8100}/api/v1`;

/**
 * Sesi admin demo yang disimpan oleh `auth.setup.ts` dan dipakai ulang test lain (storageState),
 * supaya suite tidak login berulang kali dan terkena rate limit login (5/menit per email).
 */
export const ADMIN_STATE = 'e2e/.auth/admin.json';
export const SIGNED_OUT = { cookies: [], origins: [] };

/** Token API admin dari sesi tersimpan, untuk menyiapkan data lewat REST di dalam test. */
export function adminApiToken(): string {
  const state = JSON.parse(readFileSync(ADMIN_STATE, 'utf8')) as {
    origins: { localStorage: { name: string; value: string }[] }[];
  };
  const entry = state.origins.flatMap((origin) => origin.localStorage).find((item) => item.name === TOKEN_KEY);
  if (!entry) throw new Error(`Token admin tidak ada di ${ADMIN_STATE}`);
  return (JSON.parse(entry.value) as { access_token: string }).access_token;
}

/** Akhiran unik agar data hasil uji tidak bentrok antar-percobaan. */
export function uniqueSuffix() {
  return Date.now().toString(36);
}
