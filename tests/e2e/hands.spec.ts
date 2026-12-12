import { expect, test } from '@playwright/test';
import { readExercise } from './helpers';

const curl = readExercise('barbell-curl');
/** Hands with palms draw the palm side in this colour (POSE_COLORS.palm). */
const PALM = '#E8B984';

test('the Hands button zooms the animation in on the hands and wrists', async ({ page }) => {
  await page.goto(`./#/exercise/${curl.id}`);
  const anim = page.locator('.pose-anim');
  await anim.scrollIntoViewIfNeeded();
  const svg = anim.locator('.pose-live svg');
  await expect(svg).toBeVisible();
  const before = await svg.getAttribute('viewBox');
  const hands = anim.getByRole('button', { name: /hands and wrists/i });
  await expect(hands).toHaveAttribute('aria-pressed', 'false');
  await hands.click();
  await expect(hands).toHaveAttribute('aria-pressed', 'true');
  const width = (vb: string | null) => Number(vb?.split(' ')[2]);
  await expect.poll(async () => width(await svg.getAttribute('viewBox'))).toBeLessThan(width(before) * 0.75);
  // The palm colour is in the figure (palms face the camera at some point of the curl from the 3/4 view).
  await anim.getByRole('button', { name: /at an angle/i }).click();
  await expect.poll(async () => (await anim.locator('.pose-live').innerHTML()).toUpperCase().includes(PALM)).toBe(true);
});

test('a variation with an animation plays it on its card', async ({ page }) => {
  const v = (curl.variations as { label: string; animation?: unknown }[]).find((x) => x.animation);
  if (!v) throw new Error('no animated variation in the barbell curl');
  await page.goto(`./#/exercise/${curl.id}`);
  await expect(page.getByRole('heading', { level: 1, name: curl.name })).toBeVisible();
  const card = page.locator('.var-card', { has: page.getByRole('heading', { name: v.label, exact: true }) });
  await expect(card).toHaveCount(1);
  await card.scrollIntoViewIfNeeded();
  const live = card.locator('.var-pose.pose-live');
  await expect(live.locator('svg')).toBeVisible();
  const first = await live.innerHTML();
  await expect.poll(async () => (await live.innerHTML()) !== first, { timeout: 4000 }).toBe(true);
});
