/**
 * Layout screenshots for visual checks (not part of the smoke run).
 *   MM_SCREENSHOTS=1 npx playwright test tests/e2e/screenshots.spec.ts
 *   MM_SCREENSHOTS=1 MM_EX=barbell-back-squat MM_MODE=advanced npx playwright test tests/e2e/screenshots.spec.ts
 * Output: .preview/ui/<project>-<name>.png (names get "-adv" in Advanced mode)
 */
import { test, type Page } from '@playwright/test';

test.skip(!process.env.MM_SCREENSHOTS, 'set MM_SCREENSHOTS=1 to write screenshots to .preview/ui/');
test.setTimeout(90_000);

const EX = process.env.MM_EX ?? 'barbell-curl';
const ADV = process.env.MM_MODE === 'advanced';
const shot = (project: string, name: string) => `.preview/ui/${project}-${name}${ADV ? '-adv' : ''}.png`;
const settle = (page: Page) => page.waitForTimeout(400);

test.beforeEach(async ({ page }) => {
  if (ADV) await page.addInitScript(() => localStorage.setItem('musclemap.mode', 'advanced'));
});

/** Element screenshots of tall sections: a sticky header would be painted over them. */
const unstickHeader = (page: Page) => page.addStyleTag({ content: '.site-header { position: static !important; }' });

test('home', async ({ page }, info) => {
  await page.goto('./#/');
  await page.locator('.explorer [data-muscle]').first().waitFor({ state: 'attached' });
  await settle(page);
  await page.screenshot({ path: shot(info.project.name, 'home') });
  await page.screenshot({ path: shot(info.project.name, 'home-full'), fullPage: true });
});

test('exercise page', async ({ page }, info) => {
  await page.goto(`./#/exercise/${EX}`);
  await page.locator('#muscles svg.anat').first().waitFor();
  await settle(page);
  const p = info.project.name;
  await page.screenshot({ path: shot(p, `ex-${EX}-top`) });
  await unstickHeader(page);
  await page.locator('#howto').screenshot({ path: shot(p, `ex-${EX}-howto`) });
  await page.locator('#muscles').screenshot({ path: shot(p, `ex-${EX}-muscles`) });
  // Sections and figures that an exercise may not have (yet): short waits, then skip.
  if (await page.locator('#variations').count()) {
    await page.locator('#variations .var-fig svg.anat').first().waitFor({ timeout: 5000 }).catch(() => {});
    await settle(page);
    await page.locator('#variations').screenshot({ path: shot(p, `ex-${EX}-variations`) });
  }
  await page.locator('#injury .pair-fig svg').first().waitFor({ timeout: 5000 }).catch(() => {});
  await settle(page);
  await page.locator('#injury').screenshot({ path: shot(p, `ex-${EX}-injury`) });
});

test('detail view', async ({ page }, info) => {
  await page.goto(`./#/exercise/${EX}?zoom=1`);
  const dialog = page.getByRole('dialog');
  await dialog.locator('.dlabel').first().waitFor();
  await settle(page);
  const p = info.project.name;
  const deepSwitch = dialog.getByRole('switch');
  const startsDeep = (await deepSwitch.getAttribute('aria-checked')) === 'true';
  await page.screenshot({ path: shot(p, `detail-${EX}-${startsDeep ? 'deep' : 'surface'}`) });
  await deepSwitch.click();
  await settle(page);
  await page.screenshot({ path: shot(p, `detail-${EX}-${startsDeep ? 'surface' : 'deep'}`) });
  await dialog.locator('.inview-btn').first().click();
  await settle(page);
  await page.screenshot({ path: shot(p, `detail-${EX}-card`) });
});

test('muscle and list pages', async ({ page }, info) => {
  const p = info.project.name;
  await page.goto('./#/muscle/biceps-long-head');
  await page.locator('.locator svg.anat').first().waitFor();
  await settle(page);
  await page.screenshot({ path: shot(p, 'muscle'), fullPage: true });
  await page.goto('./#/exercises?q=curl');
  await settle(page);
  await page.screenshot({ path: shot(p, 'exercises') });
  await page.goto('./#/exercises?muscle=gluteus-maximus&level=1');
  const toggle = page.locator('.filters-toggle');
  if (await toggle.isVisible()) await toggle.click();
  await settle(page);
  await page.screenshot({ path: shot(p, 'exercises-filters'), fullPage: true });
  await page.goto('./#/about');
  await settle(page);
  await page.screenshot({ path: shot(p, 'about') });
});
