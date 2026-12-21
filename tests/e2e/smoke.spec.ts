import { expect, test } from '@playwright/test';
import { exerciseIds, findMusclePoint, readExercise } from './helpers';

const curl = readExercise('barbell-curl');

test('home renders and tapping a muscle opens its page', async ({ page }) => {
  await page.goto('./#/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('For education only, not medical advice.')).toBeVisible();
  const figure = page.locator('.explorer-figs .bodyfig:visible').first();
  await figure.scrollIntoViewIfNeeded();
  await expect(figure.locator('[data-muscle][role="button"]').first()).toBeAttached();
  const hit = await findMusclePoint(page, '.explorer-figs .bodyfig');
  await page.mouse.click(hit.x, hit.y);
  await expect(page).toHaveURL(new RegExp(`#/muscle/${hit.id}$`));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What it does' })).toBeVisible();
});

test('muscle regions are keyboard buttons with full names', async ({ page }) => {
  await page.goto('./#/');
  const muscle = page.locator('.explorer-figs [data-muscle][role="button"]').first();
  await expect(muscle).toHaveAttribute('tabindex', '0');
  await expect(muscle).toHaveAttribute('aria-label', /\S/);
  const id = await muscle.getAttribute('data-muscle');
  await muscle.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`#/muscle/${id}$`));
});

test('search with an alias finds the exercise', async ({ page }) => {
  const alias = curl.aliases.find((a) => !a.toLowerCase().includes(curl.name.toLowerCase())) ?? curl.aliases[0];
  await page.goto('./#/exercises');
  await page.getByRole('searchbox', { name: 'Search exercises' }).fill(alias);
  await expect(page.getByRole('link', { name: new RegExp(curl.name) }).first()).toBeVisible();
  await expect(page).toHaveURL(/#\/exercises\?q=/);
});

test('search finds the skull crusher by its alias', async ({ page }) => {
  test.skip(!exerciseIds().includes('lying-triceps-extension'), 'lying-triceps-extension.json not written yet');
  const ex = readExercise('lying-triceps-extension');
  await page.goto('./#/exercises?q=skull%20crusher');
  await expect(page.getByRole('link', { name: new RegExp(ex.name.replace(/[()]/g, '.')) }).first()).toBeVisible();
});

test('filters are kept in the URL', async ({ page }) => {
  await page.goto('./#/exercises?equipment=barbell&region=arms');
  await expect(page.getByRole('link', { name: new RegExp(curl.name) }).first()).toBeVisible();
  await page.goto('./#/exercises?equipment=bodyweight&region=arms&q=curl');
  await expect(page.getByText('No exercises match')).toBeVisible();
});

test('barbell curl page shows steps, muscle map, variations and mistakes', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  await expect(page.getByRole('heading', { level: 1, name: curl.name })).toBeVisible();
  // Steps
  const steps = page.locator('ol.steps > li');
  await expect(steps).toHaveCount(curl.steps.beginner.length);
  // Muscle map with legend
  const map = page.locator('#muscles');
  await expect(map.locator('.bodyfig svg.anat')).toHaveCount(2);
  await expect(map.locator('.bodyfig .m-primary').first()).toBeAttached();
  await expect(map.locator('.bodyfig .m-primary[role="button"]').first()).toHaveAttribute('aria-label', /Primary/);
  await expect(map.getByRole('group', { name: 'Legend' })).toContainText('Primary');
  // Variations
  for (const v of curl.variations) await expect(page.locator('.var-card').filter({ hasText: v.label })).toHaveCount(1);
  await expect(page.locator('.var-fig svg.anat').first()).toBeVisible();
  // Mistakes: wrong and right figures for each
  const mistakes = page.locator('.mistake');
  await expect(mistakes).toHaveCount(curl.mistakes.length);
  await expect(mistakes.first().locator('.pair-fig.is-wrong svg')).toBeVisible();
  await expect(mistakes.first().locator('.pair-fig.is-right svg')).toBeVisible();
  await expect(mistakes.first().locator('figcaption.verdict-wrong')).toHaveText(/^\W*Wrong$/);
  await expect(mistakes.first().locator('figcaption.verdict-right')).toHaveText(/^\W*Right$/);
  // Animation
  await expect(page.locator('.pose-anim svg').first()).toBeVisible();
});

test('detail view opens, the deep switch works and Escape closes it', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  const zoom = page.getByRole('button', { name: /^Zoom in/ });
  await zoom.scrollIntoViewIfNeeded();
  await zoom.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/zoom=1/);
  await expect(dialog.locator('.dlabel').first()).toBeVisible();
  const deep = dialog.getByRole('switch', { name: 'Show deep layer' });
  await expect(deep).toHaveAttribute('aria-checked', 'false');
  await expect(dialog.locator('[data-layer="deep"]').first()).toBeHidden();
  await deep.click();
  await expect(deep).toHaveAttribute('aria-checked', 'true');
  await expect(dialog.locator('[data-layer="deep"] [data-muscle]').first()).toBeVisible();
  // Tapping a muscle name shows its card.
  await dialog.locator('.inview-btn').first().click();
  await expect(dialog.locator('.mcard')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/zoom/);
  await expect(zoom).toBeFocused();
});

test('biomechanics and evidence details open for everyone, with no mode switch', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('musclemap.mode', 'advanced'));
  await page.goto('./#/exercise/barbell-curl');
  await expect(page.getByRole('button', { name: 'Advanced', exact: true })).toHaveCount(0);
  const bio = page.locator('details.biomech');
  await expect(bio).not.toHaveAttribute('open', '');
  await bio.locator('summary').click();
  await expect(bio.locator('.adv-steps li').first()).toBeVisible();
  await expect(page.locator('details.var-adv').first()).toBeAttached();
  // The old saved mode is cleaned up.
  expect(await page.evaluate(() => localStorage.getItem('musclemap.mode'))).toBeNull();
});

test('playback: the timeline scrubs and pauses, steps move frames, tempo and speed change', async ({ page }) => {
  await page.goto('./#/exercise/barbell-back-squat');
  const anim = page.locator('.pose-anim');
  const slider = anim.locator('.phase-slider');
  await expect(slider).toBeVisible();
  // The squat lowers first: early in the repetition is eccentric.
  await slider.fill('100');
  await expect(anim.getByRole('button', { name: 'Play the animation' })).toBeVisible();
  await expect(anim.locator('.phase-now')).toContainText('eccentric');
  await slider.fill('700');
  await expect(anim.locator('.phase-now')).toContainText('concentric');
  const before = await anim.locator('.pose-live').innerHTML();
  await anim.getByRole('button', { name: 'Step forward one frame' }).click();
  expect(await anim.locator('.pose-live').innerHTML()).not.toBe(before);
  await anim.getByText('Speed and tempo').click();
  await anim.getByLabel('Tempo').selectOption('slow-lower');
  await anim.getByLabel('Speed').selectOption('0.25');
  await expect(anim.getByLabel('Tempo')).toHaveValue('slow-lower');
});

test('a plank has no tempo choice and names the isometric hold', async ({ page }) => {
  await page.goto('./#/exercise/plank');
  const anim = page.locator('.pose-anim');
  await anim.locator('.phase-slider').fill('500');
  await expect(anim.locator('.phase-now')).toContainText('isometric');
  await expect(anim.getByLabel('Tempo')).toHaveCount(0);
});

test('my week: add from an exercise page and the planner, see coverage, keep it after reload', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  await page.locator('.add-plan-box summary').click();
  const form = page.getByRole('form', { name: 'Add an exercise to my week' });
  await form.getByLabel('Day').selectOption('0');
  await form.getByRole('textbox', { name: 'Sets' }).fill('12');
  await form.getByRole('button', { name: 'Add', exact: true }).click();
  await form.getByRole('link', { name: 'See my week' }).click();
  await expect(page).toHaveURL(/#\/plan$/);
  await expect(page.getByRole('heading', { name: 'Monday' })).toBeVisible();
  await expect(page.locator('.plan-entry')).toHaveCount(1);
  await expect(page.locator('.plan-entry').getByRole('textbox', { name: 'Sets' })).toHaveValue('12');
  const planner = page.getByRole('form', { name: 'Add an exercise to my week' });
  await planner.getByLabel('Exercise', { exact: true }).selectOption('pull-up');
  await planner.getByLabel('Day').selectOption('2');
  await planner.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('.plan-entry')).toHaveCount(2);
  await expect(page.locator('.fig-plan .m-lv2').first()).toBeAttached();
  await expect(page.locator('.plan-table')).toContainText('Lats');
  await page.reload();
  await expect(page.locator('.plan-entry')).toHaveCount(2);
  await page.getByRole('button', { name: /Remove Pull-up/ }).click();
  await expect(page.locator('.plan-entry')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.plan-entry')).toHaveCount(2);
  await page.getByRole('button', { name: 'Clear the week' }).click();
  await page.getByRole('button', { name: 'Tap again to clear everything' }).click();
  await expect(page.locator('.plan-entry')).toHaveCount(0);
});

test('the animation shows the muscles in role colors, and the switch hides them', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  const anim = page.locator('.pose-anim');
  await expect(anim.locator('.pose-live polygon[fill="#E8442E"]').first()).toBeAttached();
  const sw = anim.getByRole('switch', { name: 'Show muscles' });
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await expect(anim.locator('.pose-live polygon[fill="#E8442E"]')).toHaveCount(0);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the animation shows start and end side by side, with a play button', async ({ page }) => {
    await page.goto('./#/exercise/barbell-curl');
    const anim = page.locator('.pose-anim');
    await expect(anim.locator('.pose-static figure')).toHaveCount(2);
    await expect(anim.locator('figcaption').filter({ hasText: 'Start position' })).toBeVisible();
    await expect(anim.locator('figcaption').filter({ hasText: 'End position' })).toBeVisible();
    const play = anim.getByRole('button', { name: 'Play the animation' });
    await play.click();
    await expect(anim.locator('.pose-live svg')).toBeVisible();
    await expect(anim.getByRole('button', { name: 'Pause the animation' })).toBeVisible();
  });
});

test('the detail view keeps Tab inside the dialog', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl?zoom=1');
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.dlabel').first()).toBeVisible();
  const close = dialog.getByRole('button', { name: 'Close the detail view' });
  await close.focus();
  // Shift+Tab from the first control wraps to the last one, Tab from there back to the first.
  await page.keyboard.press('Shift+Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  await expect(close).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
});

test('unknown ids show a friendly not-found page', async ({ page }) => {
  await page.goto('./#/exercise/does-not-exist');
  await expect(page.getByRole('heading', { level: 1, name: 'Exercise not found' })).toBeVisible();
  await page.goto('./#/muscle/does-not-exist');
  await expect(page.getByRole('heading', { level: 1, name: 'Muscle not found' })).toBeVisible();
  await page.goto('./#/nowhere');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
});

test('about page lists licenses and the disclaimer', async ({ page }) => {
  await page.goto('./#/about');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('MIT License')).toBeVisible();
  await expect(page.getByText(/CC BY 4\.0/).first()).toBeVisible();
});

test('pose figures turn: view buttons, drag, arrow keys and reset', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  const anim = page.locator('.pose-anim');
  const svg = anim.locator('.pose-live svg');
  await expect(svg).toBeVisible();
  const side = anim.getByRole('button', { name: 'Show from the side' });
  const top = anim.getByRole('button', { name: 'Show from above' });
  const reset = anim.getByRole('button', { name: 'Back to the original view' });
  // The animation starts in the author's view (side for the curl).
  await expect(side).toHaveAttribute('aria-pressed', 'true');
  await expect(reset).toBeDisabled();
  await top.click();
  await expect(top).toHaveAttribute('aria-pressed', 'true');
  await expect(side).toHaveAttribute('aria-pressed', 'false');
  await reset.click();
  await expect(side).toHaveAttribute('aria-pressed', 'true');
  // Arrow keys on the focused figure turn it; Home resets.
  const stage = anim.locator('.pose-stage');
  await stage.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(side).toHaveAttribute('aria-pressed', 'false');
  await expect(reset).toBeEnabled();
  await page.keyboard.press('Home');
  await expect(side).toHaveAttribute('aria-pressed', 'true');
  // Dragging (mouse) turns it too.
  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(side).toHaveAttribute('aria-pressed', 'false');
});

test('both figures of a mistake pair share one camera', async ({ page }) => {
  await page.goto('./#/exercise/barbell-curl');
  const first = page.locator('.mistake').first();
  await expect(first.locator('.pair-fig.is-wrong svg')).toBeVisible();
  const before = await first.locator('.pair-fig.is-right svg').innerHTML();
  await first.getByRole('button', { name: 'Show from the front' }).click();
  await expect(first.getByRole('button', { name: 'Show from the front' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => first.locator('.pair-fig.is-right svg').innerHTML()).not.toBe(before);
});

test('exercise cards and the exercise header show a cover figure', async ({ page }) => {
  await page.goto('./#/exercises?q=curl');
  const card = page.locator('.ex-card').filter({ hasText: curl.name }).first();
  await expect(card.locator('.pose-cover svg')).toBeVisible();
  await page.goto('./#/exercise/barbell-curl');
  await expect(page.locator('.ex-head .pose-cover svg')).toBeVisible();
});
