import { expect, test } from '@playwright/test';
import { API_URL, adminApiToken } from './helpers';

// Run yang berisi test case yang kemudian dihapus tetap bisa disimpan, dan case itu tampil
// terpisah di editor run agar bisa dikeluarkan.
test('test case yang dihapus tetap terlihat di editor run dan bisa dikeluarkan', async ({ page, request }) => {
  test.slow();
  const headers = { Authorization: `Bearer ${adminApiToken()}`, Accept: 'application/json' };
  const runCases = async () =>
    (await (await request.get(`${API_URL}/runs/1/cases?per_page=500`, { headers })).json()).data as {
      test_case_id: number;
      test_case: { title: string; deleted_at: string | null };
    }[];

  const before = await runCases();
  const victim = before.find((runCase) => runCase.test_case_id !== 1 && !runCase.test_case.deleted_at)!;
  expect((await request.delete(`${API_URL}/cases/${victim.test_case_id}`, { headers })).status()).toBe(204);

  await page.goto('/en/projects/1/runs/1');
  const panel = page.getByRole('region', { name: 'Deleted test cases in this run' });
  await expect(panel.getByText(victim.test_case.title)).toBeVisible();

  await panel.getByRole('button', { name: 'Exclude from run' }).click();
  await expect(panel.getByText('Removed when you save')).toBeVisible();
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await expect(page.getByText('Updated test run')).toBeVisible();
  await expect(panel).toHaveCount(0);

  const after = await runCases();
  expect(after).toHaveLength(before.length - 1);
  expect(after.some((runCase) => runCase.test_case_id === victim.test_case_id)).toBe(false);
});
