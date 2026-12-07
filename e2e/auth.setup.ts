import { test as setup } from '@playwright/test';
import { ADMIN_STATE, signIn } from './helpers';

// Login admin demo sekali lewat UI; sesinya dipakai project "desktop" dan "mobile".
setup('login admin demo', async ({ page }) => {
  await signIn(page);
  await page.context().storageState({ path: ADMIN_STATE });
});
