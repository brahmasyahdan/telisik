import { expect, test } from '@playwright/test';
import { signIn, uniqueSuffix } from './helpers';

/**
 * Alur inti QA: project → folder → test case → test run → hasil Failed → bug dari kegagalan.
 */
test('kegagalan di test run dilaporkan menjadi bug', async ({ page }) => {
  test.slow();
  const suffix = uniqueSuffix();
  const projectName = `E2E ${suffix}`;
  const caseTitle = `Checkout dengan voucher ${suffix}`;
  const runName = `Run ${suffix}`;

  await signIn(page);

  // Project baru
  await page.goto('/en/projects');
  await page.getByRole('button', { name: 'New Project' }).click();
  await page.getByLabel('Project Name').fill(projectName);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('link', { name: projectName }).first().click();
  await page.waitForURL(/\/en\/projects\/\d+\/home$/);
  const projectPath = new URL(page.url()).pathname.replace(/\/home$/, '');

  // Folder + test case
  await page.goto(`${projectPath}/folders`);
  await page.getByRole('button', { name: 'New Folder' }).click();
  await page.getByLabel('Folder Name').fill('Checkout');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByText('Checkout', { exact: true }).click();
  await page.waitForURL(/\/folders\/\d+\/cases$/);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByLabel('Test Case Title').fill(caseTitle);
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('link', { name: caseTitle })).toBeVisible();

  // Test run berisi case tersebut
  await page.goto(`${projectPath}/runs`);
  await page.getByRole('button', { name: 'New Run' }).click();
  await page.getByLabel('Run name').fill(runName);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.waitForURL(/\/runs\/\d+$/);
  await page.waitForLoadState('networkidle');
  const row = page.getByRole('row').filter({ hasText: caseTitle });
  // Tabel bisa dirender ulang saat data run selesai dimuat dan menutup menu; ulangi bila perlu.
  await expect(async () => {
    await row.getByRole('button', { name: 'Actions' }).click();
    await page.getByRole('menuitem', { name: 'Include in run' }).click({ timeout: 3_000 });
  }).toPass();
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await expect(page.getByText('Updated test run')).toBeVisible();

  // Catat hasil Failed dari detail run case
  await page.getByRole('link', { name: caseTitle }).click();
  await page.waitForURL(/\/runs\/\d+\/cases\/\d+$/);
  const recordForm = page.getByRole('region', { name: 'Record result' });
  await recordForm.getByRole('radio', { name: 'Failed' }).click();
  await recordForm.getByLabel('Note').fill('Diskon voucher tidak terpotong dari total');
  await recordForm.getByRole('button', { name: 'Save result' }).click();

  // Prompt kegagalan → bug baru yang terisi dari hasil run
  const prompt = page.getByRole('dialog').filter({ hasText: 'Case failed' });
  await prompt.getByRole('button', { name: 'Create new bug' }).click();
  await page.waitForURL(/\/bugs\/new\?runCaseId=\d+/);
  await expect(page.getByText('Prefilled from a test run result')).toBeVisible();
  await expect(page.getByLabel('Title')).toHaveValue(new RegExp(caseTitle));
  await page.getByRole('button', { name: 'Create bug' }).click();
  await page.waitForURL(/\/bugs\/\d+$/);
  await expect(page.getByRole('heading', { name: caseTitle })).toBeVisible();
  await expect(page.getByText('Failed in runs')).toBeVisible();
  await expect(page.getByRole('link', { name: runName }).first()).toBeVisible();

  // Bug muncul di daftar, dan run case kini tertaut ke bug itu
  await page.goto(`${projectPath}/bugs`);
  await expect(page.getByRole('link', { name: new RegExp(caseTitle) }).first()).toBeVisible();
});
