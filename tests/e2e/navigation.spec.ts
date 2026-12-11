import { expect, test } from '@playwright/test';
import { readExercise } from './helpers';

const curl = readExercise('barbell-curl');

test('Back returns to the filtered list at the same scroll position', async ({ page }) => {
  await page.goto('./#/exercises?region=legs');
  const card = page.locator('a[href^="#/exercise/"]').nth(6);
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(100);
  await card.click();
  await expect(page).toHaveURL(/#\/exercise\//);
  const back = page.locator('.back-link');
  await expect(back).toHaveText(/Back to exercise list/);
  await back.click();
  await expect(page).toHaveURL(/#\/exercises\?region=legs$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(y - 30);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(y + 30);
});

test('Back from an exercise opened from a muscle page returns to that muscle', async ({ page }) => {
  const muscle = 'biceps-long-head';
  await page.goto(`./#/muscle/${muscle}`);
  await page.locator(`a[href="#/exercise/${curl.id}"]`).first().click();
  await expect(page.getByRole('heading', { level: 1, name: curl.name })).toBeVisible();
  await expect(page.locator('.back-link')).toHaveText(/Back to Biceps/i);
  await page.locator('.back-link').click();
  await expect(page).toHaveURL(new RegExp(`#/muscle/${muscle}$`));
});

test('the browser Back button keeps the body map view and the detail selection', async ({ page }) => {
  await page.goto('./#/');
  // The front/back switch exists on phones only (desktop shows both figures).
  const backView = page.locator('.explorer-view').getByRole('button', { name: 'Back', exact: true });
  if (await backView.isVisible()) {
    await backView.click();
    await page.goto('./#/about');
    await page.goBack();
    await expect(page.locator('.explorer-figs')).toHaveAttribute('data-view', 'back');
  }

  await page.goto(`./#/exercise/${curl.id}?zoom=biceps-long-head`);
  await expect(page).toHaveURL(/zoom=biceps-long-head/);
  await page.goto('./#/muscle/biceps-long-head');
  await page.goBack();
  await expect(page).toHaveURL(/zoom=biceps-long-head/);
});
