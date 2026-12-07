import { expect, type Page } from '@playwright/test';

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

/** Akhiran unik agar data hasil uji tidak bentrok antar-percobaan. */
export function uniqueSuffix() {
  return Date.now().toString(36);
}
