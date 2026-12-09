import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow } from './helpers';

// Dijalankan oleh project "mobile" (360 × 780) di playwright.config.ts.
test('navigasi project lewat drawer dan daftar berupa kartu di layar 360px', async ({ page }) => {
  test.slow();
  await page.goto('/en/account');
  await expect(page.getByRole('main').getByText('Admin Demo')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/en/projects');
  const projects = page.getByRole('list', { name: 'Projects' });
  await expect(projects).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await projects.getByRole('link', { name: 'Toko Daring' }).click();
  await page.waitForURL(/\/projects\/\d+\/home$/);

  // Sidebar disembunyikan; menu project dibuka sebagai drawer.
  await page.getByRole('button', { name: 'Project menu' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: 'Bugs' }).click();
  await page.waitForURL(/\/projects\/\d+\/bugs$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const bugs = page.getByRole('list', { name: 'Bugs' });
  await expect(bugs.getByRole('listitem').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Project menu' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Test Runs' }).click();
  await page.waitForURL(/\/projects\/\d+\/runs$/);
  await expect(page.getByRole('list', { name: 'Runs' }).getByRole('listitem').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('halaman bug publik nyaman dibaca di layar 360px', async ({ page }) => {
  await page.goto('/en/public/toko-daring/bugs');
  await expect(page.getByRole('heading', { name: 'Toko Daring' })).toBeVisible();
  await expect(page.getByText('Public bug list')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('sesi exploratory nyaman dipakai di layar 360px', async ({ page }) => {
  await page.goto('/en/projects/1/sessions');
  const sessions = page.getByRole('list', { name: 'Exploratory Sessions' });
  await expect(sessions.getByRole('listitem').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await sessions.getByRole('link', { name: 'Checkout: voucher dan ongkir' }).click();
  await page.waitForURL(/\/projects\/\d+\/sessions\/\d+$/);
  await expect(page.getByRole('timer')).toHaveText('52:00');
  await expect(page.getByRole('region', { name: 'Summary' }).getByText('Bugs created (1)')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('laporan nyaman dibaca di layar 360px', async ({ page }) => {
  await page.goto('/en/projects/1/reports');
  await expect(page.getByTestId('kpi-executions')).toContainText(/\d+/);
  await expect(page.getByRole('region', { name: 'Execution trend' }).getByRole('img', { name: 'Execution trend' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/en/projects/1/reports/saved/1');
  await expect(page.getByRole('heading', { name: 'Tren eksekusi 30 hari' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
