import { expect, test } from '@playwright/test';

test('the pain guide leads with warning signs and opens an area with training that can help', async ({ page }) => {
  await page.goto('./#/');
  await page.locator('.shortcuts').getByRole('link', { name: /^Pain/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Pain: why/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Get help now, do not train' })).toBeVisible();
  await page.getByRole('link', { name: 'Lower back pain' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lower back pain' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Get checked first if' })).toBeVisible();
  await expect(page.locator('.ex-list .ex-card')).toHaveCount(6);
  await page.locator('.pain-swaps').getByRole('link', { name: 'Trap-bar deadlift' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Trap-bar deadlift' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Lower back pain' })).toBeVisible();
});

test('an exercise links to the pains it has a swap for, and search finds pain guides', async ({ page }) => {
  await page.goto('./#/exercise/barbell-bench-press');
  await page.locator('.pain-link').getByRole('link', { name: 'Shoulder pain' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Shoulder pain' })).toBeVisible();
  await page.goto('./#/exercises?q=tennis%20elbow');
  await expect(page.getByRole('link', { name: 'Outer elbow pain' })).toBeVisible();
});
