import { expect, test } from '@playwright/test';
import { DEMO_PUBLIC_SLUG, SIGNED_OUT } from './helpers';

test.use({ storageState: SIGNED_OUT });

test.describe('halaman bug publik (tanpa login)', () => {
  test('hanya bug publik yang tampil, lengkap dengan ringkasan publik', async ({ page }) => {
    await page.goto(`/en/public/${DEMO_PUBLIC_SLUG}/bugs`);
    await expect(page.getByRole('heading', { name: 'Toko Daring' })).toBeVisible();
    await expect(page.getByText('Public bug list')).toBeVisible();

    const publicBug = page.getByRole('link', { name: /Voucher tidak berlaku untuk produk promo/ }).first();
    await expect(publicBug).toBeVisible();
    // Bug internal (tidak dipublikasikan) tidak pernah muncul.
    await expect(page.getByText('Sesi tidak berakhir setelah password diganti')).toHaveCount(0);

    await publicBug.click();
    await page.waitForURL(new RegExp(`/public/${DEMO_PUBLIC_SLUG}/bugs/\\d+$`));
    await expect(page.getByText('Voucher diskon belum bisa dipakai bila keranjang berisi produk promo')).toBeVisible();
  });

  test('slug yang tidak ada menampilkan halaman tidak ditemukan', async ({ page }) => {
    await page.goto('/en/public/tidak-ada-project-ini/bugs');
    await expect(page.getByText('Page not found')).toBeVisible();
  });
});
