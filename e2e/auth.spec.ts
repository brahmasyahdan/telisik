import { expect, test } from '@playwright/test';
import { SIGNED_OUT, signIn, uniqueSuffix } from './helpers';

// Skenario login/daftar dimulai tanpa sesi tersimpan.
test.use({ storageState: SIGNED_OUT });

test('pengguna baru mendaftar lalu membuat project', async ({ page }) => {
  const suffix = uniqueSuffix();
  await page.goto('/en/account/signup');
  await page.getByLabel('Email').fill(`qa-${suffix}@example.test`);
  await page.getByLabel('Name').fill(`QA ${suffix}`);
  await page.getByLabel('Password', { exact: true }).fill('rahasia-123');
  await page.getByLabel('Password (confirm)').fill('rahasia-123');
  await page.getByRole('main').getByRole('button', { name: 'Sign up' }).click();
  await page.waitForURL('**/en/account');
  await expect(page.getByText(`qa-${suffix}@example.test`)).toBeVisible();

  await page.goto('/en/projects');
  await page.getByRole('button', { name: 'New Project' }).click();
  await page.getByLabel('Project Name').fill(`Project ${suffix}`);
  await page.getByRole('button', { name: 'Create' }).click();
  await page
    .getByRole('link', { name: `Project ${suffix}` })
    .first()
    .click();
  await page.waitForURL(/\/en\/projects\/\d+\/home$/);
});

test('akun demo bisa masuk dan melihat project contoh', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('main').getByText('Admin Demo')).toBeVisible();
  await page.goto('/en/projects');
  await expect(page.getByRole('link', { name: 'Toko Daring' }).first()).toBeVisible();
});

test('kata sandi salah ditolak', async ({ page }) => {
  await page.goto('/en/account/signin');
  await page.getByLabel('Email').fill('admin@telisik.test');
  await page.getByLabel('Password', { exact: true }).fill('salah-sekali');
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Sign in failed')).toBeVisible();
  await expect(page).toHaveURL(/\/account\/signin/);
});
