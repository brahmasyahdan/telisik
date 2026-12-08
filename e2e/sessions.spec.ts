import { expect, test } from '@playwright/test';
import { uniqueSuffix } from './helpers';

// PNG 1×1 untuk screenshot yang ditempel.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

/**
 * Alur sesi exploratory: buat sesi, mulai timer, catat temuan (dengan screenshot yang ditempel),
 * jadikan bug dan test case, lalu selesaikan sesi dan lihat ringkasannya.
 */
test('sesi exploratory: catat temuan lalu jadikan bug dan test case', async ({ page }) => {
  test.slow();
  const suffix = uniqueSuffix();
  const title = `Eksplorasi voucher ${suffix}`;

  await page.goto('/en/projects/1/sessions');
  await expect(page.getByRole('link', { name: 'Checkout: voucher dan ongkir' })).toBeVisible();

  await page.getByRole('button', { name: 'New session' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill(title);
  await dialog
    .getByLabel('Charter (mission)')
    .fill('Jelajahi voucher di keranjang untuk menemukan salah hitung total.');
  await dialog.getByLabel('Timebox').fill('30');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await page.waitForURL(/\/projects\/1\/sessions\/\d+$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Start the session to record findings.')).toBeVisible();

  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(/^\d{2}:\d{2}$/);

  // Temuan jenis Bug dengan screenshot yang ditempel (Ctrl+V).
  await page.getByRole('button', { name: 'Bug', exact: true }).click();
  const composer = page.getByRole('textbox', { name: 'Add note' });
  await composer.fill(`Total tidak kembali setelah voucher dihapus ${suffix}\nMasih terpotong 10%.`);
  await page.evaluate((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], 'image.png', { type: 'image/png' }));
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  }, Array.from(PNG));
  await expect(page.getByRole('region', { name: 'Attachments' }).getByRole('listitem')).toHaveCount(1);
  await composer.press('Control+Enter');

  const timeline = page.getByRole('region', { name: 'Notes' });
  const bugEntry = timeline.locator('ol > li').filter({ hasText: `voucher dihapus ${suffix}` });
  await expect(bugEntry).toBeVisible();
  await expect(composer).toHaveValue('');
  await expect
    .poll(() =>
      bugEntry
        .locator('img')
        .first()
        .evaluate((img: HTMLImageElement) => img.naturalWidth)
    )
    .toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Observation', exact: true }).click();
  await composer.fill(`Estimasi tiba tidak ikut berubah ${suffix}`);
  await page.getByRole('button', { name: 'Add note' }).click();
  const observation = timeline.locator('ol > li').filter({ hasText: `Estimasi tiba tidak ikut berubah ${suffix}` });
  await expect(observation).toBeVisible();
  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(summary.getByTestId('count-bug')).toHaveText('1');
  await expect(summary.getByTestId('count-observation')).toHaveText('1');

  // Jadikan bug: form terisi dari catatan, lampiran ikut disalin, lalu kembali ke sesi.
  const sessionUrl = page.url();
  await bugEntry.getByRole('button', { name: 'Actions' }).click();
  await page.getByRole('menuitem', { name: 'Create bug' }).click();
  await page.waitForURL(/\/bugs\/new\?sessionEntryId=\d+/);
  await expect(page.getByText('Prefilled from an exploratory session finding')).toBeVisible();
  await expect(page.getByLabel('Title')).toHaveValue(`Total tidak kembali setelah voucher dihapus ${suffix}`);
  await expect(page.getByText('Copy attachments from the session note (1)')).toBeVisible();
  await page.getByRole('button', { name: 'Create bug' }).click();
  await page.waitForURL(sessionUrl);
  const bugLink = bugEntry.getByRole('link', { name: new RegExp(`^#\\d+ Total tidak kembali .*${suffix}$`) });
  await expect(bugLink).toBeVisible();
  await expect(summary.getByText('Bugs created (1)')).toBeVisible();

  // Jadikan test case di folder pilihan.
  await observation.getByRole('button', { name: 'Actions' }).click();
  await page.getByRole('menuitem', { name: 'Create test case' }).click();
  const caseDialog = page.getByRole('dialog');
  await caseDialog.getByRole('button', { name: 'Create' }).click();
  await expect(observation.getByRole('link', { name: `Estimasi tiba tidak ikut berubah ${suffix}` })).toBeVisible();
  await expect(summary.getByText('Test cases created (1)')).toBeVisible();

  // Jeda lalu selesaikan sesi.
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(page.getByText('This session is complete. Reopen it to add more notes.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Add note' })).toHaveCount(0);

  // Detail bug menunjuk balik ke sesi asal temuannya.
  await bugLink.click();
  await page.waitForURL(/\/bugs\/\d+$/);
  await expect(page.getByRole('link', { name: title })).toBeVisible();
});
