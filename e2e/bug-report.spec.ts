import { expect, test } from '@playwright/test';
import { API_URL, adminApiToken, uniqueSuffix } from './helpers';

// PNG 1×1 untuk screenshot uji.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

/**
 * Satu laporan dari run case yang gagal berisi dua bug (a.1, a.2), masing-masing dengan lampiran:
 * screenshot, tempelan Ctrl+V, dan video > 2 MB (batas bawaan php.ini CLI).
 */
test('satu laporan berisi beberapa bug dengan screenshot dan video', async ({ page, request }) => {
  test.slow();
  const suffix = uniqueSuffix();
  const headers = { Authorization: `Bearer ${adminApiToken()}`, Accept: 'application/json' };
  const runCases = (await (await request.get(`${API_URL}/runs/2/cases?per_page=500`, { headers })).json()).data as {
    id: number;
    status: string;
    test_case_id: number;
    test_case: { title: string };
  }[];
  const failed = runCases.find((runCase) => runCase.status === 'failed')!;

  await page.goto(`/en/projects/1/bugs/new?runCaseId=${failed.id}`);
  await expect(page.getByText('Prefilled from a test run result')).toBeVisible();

  // Bug 1: judul dari hasil run, screenshot, video, dan screenshot yang ditempel.
  await page.getByLabel('Title').fill(`Total tidak terpotong ${suffix} (a.1)`);
  const attachments = page.getByRole('region', { name: 'Attachments' });
  await attachments.locator('input[type=file]').setInputFiles([
    { name: 'bukti.png', mimeType: 'image/png', buffer: PNG },
    { name: 'rekaman.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(3 * 1024 * 1024, 1) },
    { name: 'setup.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('x') },
  ]);
  await expect(attachments.getByText('setup.exe: File type is not supported')).toBeVisible();
  // Pratinjau screenshot benar-benar termuat (object URL tidak dicabut terlalu cepat).
  await expect
    .poll(() => attachments.locator('img[alt="bukti.png"]').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.evaluate((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], 'image.png', { type: 'image/png' }));
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  }, Array.from(PNG));
  await expect(attachments.getByRole('listitem')).toHaveCount(3);
  await expect(attachments.getByText(/^screenshot-\d{8}-\d{6}-/)).toBeVisible();

  // Bug 2 dalam laporan yang sama: konteks disalin, isi dan lampiran sendiri.
  await page.getByRole('button', { name: 'Add another bug' }).click();
  await expect(page.getByRole('tab', { name: /^Bug 2/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('were copied from Bug 1')).toBeVisible();
  await expect(page.getByLabel('Title')).toHaveValue('');
  await page.getByLabel('Title').fill(`Ongkir dihitung dua kali ${suffix} (a.2)`);
  await page
    .getByRole('region', { name: 'Attachments' })
    .locator('input[type=file]')
    .setInputFiles([{ name: 'konsol.log', mimeType: 'text/plain', buffer: Buffer.from('TypeError: total') }]);

  await page.getByRole('button', { name: 'Create bug (2)' }).click();
  await expect(page.getByText(/2 bugs created: #\d+, #\d+/)).toBeVisible({ timeout: 60_000 });
  await page.waitForURL(/\/projects\/1\/bugs$/);

  // Keduanya tertaut ke test case yang sama dan membawa lampirannya masing-masing.
  const bugs = (await (await request.get(`${API_URL}/projects/1/bugs?q=${suffix}&per_page=10`, { headers })).json())
    .data as { id: number; title: string; test_case_id: number }[];
  expect(bugs.map((bug) => bug.title).sort()).toEqual([
    `Ongkir dihitung dua kali ${suffix} (a.2)`,
    `Total tidak terpotong ${suffix} (a.1)`,
  ]);
  const files = async (title: string) => {
    const bug = bugs.find((item) => item.title === title)!;
    expect(bug.test_case_id).toBe(failed.test_case_id);
    const list = (await (await request.get(`${API_URL}/bugs/${bug.id}/attachments`, { headers })).json()).data as {
      original_name: string;
      size_bytes: number;
    }[];
    return list.map((item) => item.original_name).sort();
  };
  const first = await files(`Total tidak terpotong ${suffix} (a.1)`);
  expect(first).toEqual(expect.arrayContaining(['bukti.png', 'rekaman.mp4']));
  expect(first.some((name) => name.startsWith('screenshot-'))).toBe(true);
  expect(await files(`Ongkir dihitung dua kali ${suffix} (a.2)`)).toEqual(['konsol.log']);
});
