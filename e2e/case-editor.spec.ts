import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

// Regresi: editor rich text dulu memancarkan "update" saat dibuat (`setEditable`), sehingga tombol
// Update langsung bertanda "belum disimpan" setelah halaman dimuat dan setelah disimpan.
test('penanda perubahan di editor test case hanya muncul setelah ada yang diubah', async ({ page }) => {
  await signIn(page);
  await page.goto('/en/projects/1/folders/1/cases/1');

  const update = page.getByRole('button', { name: 'Update', exact: true });
  const dirtyMark = update.locator('[data-invisible]');
  await expect(page.getByRole('textbox', { name: 'Title' })).not.toHaveValue('');
  await expect(dirtyMark).toHaveAttribute('data-invisible', 'true');

  await page.locator('.ProseMirror').first().click();
  await page.keyboard.type(' (diperbarui oleh e2e)');
  await expect(dirtyMark).toHaveAttribute('data-invisible', 'false');

  await update.click();
  await expect(page.getByText('Updated test case')).toBeVisible();
  await expect(dirtyMark).toHaveAttribute('data-invisible', 'true');
});
