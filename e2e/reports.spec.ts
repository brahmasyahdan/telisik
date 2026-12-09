import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { uniqueSuffix } from './helpers';

/**
 * Laporan: angka eksekusi dan bug dari data demo, simpan satu metrik sebagai report yang
 * dibagikan, export CSV, lalu hapus. Prakiraan selesai tampil di halaman run.
 */
test('laporan eksekusi dan bug, report tersimpan, dan export CSV', async ({ page }) => {
  test.slow();
  const name = `Bug per severity ${uniqueSuffix()}`;

  await page.goto('/en/projects/1/reports');
  await expect(page.getByTestId('kpi-executions')).toContainText(/\d+/);
  const runs = page.getByRole('region', { name: 'Progress per run' });
  await expect(runs.getByRole('link', { name: 'Sprint 12 – Checkout' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Execution trend' }).getByRole('img', { name: 'Execution trend' })).toBeVisible();

  // Tampilan tabel untuk chart yang sama.
  const distribution = page.getByRole('region', { name: 'Execution status distribution' });
  await distribution.getByRole('tab', { name: 'Table' }).click();
  await expect(distribution.getByRole('rowheader', { name: 'Passed' })).toBeVisible();

  await page.getByRole('tab', { name: 'Bugs' }).click();
  await expect(page).toHaveURL(/tab=bugs/);
  await expect(page.getByTestId('kpi-avg-resolution')).toContainText(/\d/);

  // Simpan metrik sebagai report yang dibagikan.
  await page.getByRole('button', { name: 'Save as report: Bugs by severity' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByRole('switch', { name: 'Share with all project members' }).check();
  await expect(dialog.getByRole('img', { name: 'Preview: Bugs by severity' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();

  await page.waitForURL(/\/reports\/saved\/\d+$/);
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('Shared', { exact: true })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'Critical' })).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^bug-per-severity-.*\.csv$/);
  const csv = await readFile((await download.path())!, 'utf8');
  expect(csv).toContain('Severity,Bugs,Active,Resolved');
  expect(csv).toMatch(/Critical,\d+,\d+,\d+/);

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await page.waitForURL(/\/reports\?tab=saved$/);
  await expect(page.getByRole('link', { name: 'Tren eksekusi 30 hari' })).toBeVisible();
  await expect(page.getByRole('link', { name })).toHaveCount(0);

  // Prakiraan selesai di halaman run.
  await page.goto('/en/projects/1/reports');
  await runs.getByRole('link', { name: 'Sprint 12 – Checkout' }).click();
  await page.waitForURL(/\/runs\/\d+$/);
  await expect(page.getByRole('region', { name: 'Completion forecast' })).toBeVisible();
  await expect(page.getByTestId('forecast-state')).toHaveText(/On track|At risk|Overdue|Completed/);
});
