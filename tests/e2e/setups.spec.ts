import { expect, test } from '@playwright/test';

test('an exercise page answers first: main muscles and substitutes near the top', async ({ page }) => {
  await page.goto('./#/exercise/barbell-bench-press');
  const quick = page.locator('.quick');
  await expect(quick).toContainText('Main muscles');
  const box = (await quick.boundingBox())!;
  expect(box.y + box.height).toBeLessThan(page.viewportSize()!.height);
  const subs = page.locator('.subs-list li');
  await expect(subs.first()).toBeVisible();
  await page.getByLabel('Equipment you have').selectOption('dumbbell');
  for (const t of await subs.allInnerTexts()) expect(t).toContain('Dumbbell');
});

test('two setups compare in words, and the heading is not hidden by the sticky bars', async ({ page }) => {
  await page.goto('./#/exercise/barbell-bench-press');
  await page.getByRole('button', { name: 'Compare setups' }).click();
  const title = page.locator('#variations-title');
  await expect(title).toBeInViewport();
  await page.waitForTimeout(900);
  const nav = (await page.locator('.section-nav').boundingBox())!;
  expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(nav.y + nav.height - 1);
  await page.getByLabel('Second setup').selectOption('close-grip');
  const text = page.locator('.cmp-text');
  await expect(text).toContainText('A bit more: Triceps');
  await expect(text).toContainText('Still the main muscles: Chest');
  await expect(text.locator('.evidence')).toHaveCount(1);
  await expect(page.locator('.cmp-col svg')).toHaveCount(2);
});

test('a muscle page lists the variations that train it more', async ({ page }) => {
  await page.goto('./#/muscle/wrist-extensors');
  await page.getByRole('link', { name: /wrist curl: .*palms down/i }).click();
  await expect(page.getByLabel('Second setup')).toHaveValue('palms-down');
});

test('my week converts loads and survives blocked storage', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('blocked');
    };
  });
  await page.goto('./#/plan');
  const form = page.getByRole('form', { name: 'Add an exercise to my week' });
  await form.getByLabel('Find an exercise').fill('bench');
  await form.getByRole('textbox', { name: 'Load (kg)' }).fill('100');
  await form.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('.plan-entry')).toContainText('Barbell bench press');
  await expect(page.getByRole('alert')).toContainText('Not saved');
  await page.getByRole('button', { name: 'lb', exact: true }).click();
  await expect(page.locator('.plan-entry').getByRole('textbox', { name: 'Load (lb)' })).toHaveValue('220.5');
});

test('the app opens offline after a first visit', async ({ page, context }) => {
  await page.goto('./#/exercise/barbell-curl');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.locator('.pose-anim svg').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('.pose-anim svg').first()).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Barbell curl' })).toBeVisible();
  await expect(page.locator('.pose-anim svg').first()).toBeVisible();
});

test('a double tap turns the figure to the next angle, a single tap does not', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  const anim = page.locator('.pose-anim');
  const stage = anim.locator('.pose-stage');
  await expect(anim.locator('.pose-live svg')).toBeVisible();
  const pressed = (name: string) => expect(anim.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  await pressed('Show from the side');
  await stage.click();
  await page.waitForTimeout(600);
  await pressed('Show from the side');
  await stage.dblclick();
  await pressed('Show from behind');
  await page.waitForTimeout(400);
  await stage.dblclick();
  await pressed('Show from the front');
});

test('a double tap turns every variation figure of a row', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  const row = page.locator('.var-stage').first();
  await row.scrollIntoViewIfNeeded();
  const on = () => row.locator('.view-btn[aria-pressed="true"]:not(.view-hands)').textContent({ timeout: 500 }).catch(() => null);
  const figure = row.locator('.var-pose svg').first();
  await expect(figure).toBeVisible();
  const before = await on();
  await row.locator('.var-pose').first().dblclick();
  await expect.poll(async () => { const now = await on(); return now !== null && now !== before; }).toBe(true);
});
