import { expect, test } from '@playwright/test';

test('light and dark: follows the device, the choice sticks, saved plan data is untouched', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./#/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.locator('.theme-btn').click();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'musclemap.theme' && k !== 'musclemap.plan.v1'))).toEqual([]);
});

test('light mode: text stays readable against its background', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  for (const path of ['', 'exercise/barbell-back-squat', 'tendon/achilles', 'tendons', 'pain', 'pain/lower-back', 'plan', 'exercises', 'about']) {
    await page.goto(`./#/${path}`);
    await expect(page.locator('h1')).toBeVisible();
    const bad = await page.evaluate(() => {
      const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
      const lum = ([r, g, b]: number[]) => [r, g, b].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll('main *, header *, footer *'))) {
        const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim());
        if (!own || el.closest('svg, [disabled], .visually-hidden') || !(el as HTMLElement).offsetParent) continue;
        const cs = getComputedStyle(el);
        if (!cs.color.startsWith('rgb')) continue;
        let bg = [245, 246, 248];
        for (let p: Element | null = el; p; p = p.parentElement) {
          const b = getComputedStyle(p).backgroundColor;
          const v = parse(b);
          if (b.startsWith('rgb') && (v.length === 3 || v[3] === 1)) { bg = v; break; }
        }
        const [a, b] = [lum(parse(cs.color)), lum(bg)];
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < 4.5) out.push(`${el.className || el.tagName}: "${el.textContent?.trim().slice(0, 30)}" ${ratio.toFixed(2)}`);
      }
      return [...new Set(out)];
    });
    expect(bad, path).toEqual([]);
  }
});

test('the tendon switch shows tappable tendons that open their own page', async ({ page }) => {
  await page.goto('./#/');
  await expect(page.locator('.fig-home').first()).toBeVisible();
  await expect(page.locator('[data-tendon]')).toHaveCount(0);
  await page.getByRole('switch', { name: 'Show tendons' }).click();
  const patellar = page.locator('.explorer-figs').getByRole('button', { name: 'Kneecap tendon' }).first();
  await patellar.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: /Kneecap tendon/ })).toBeVisible();
  await expect(page.locator('.locator [data-tendon="patellar"]')).toHaveCount(1);
  await expect(page.getByRole('link', { name: /Spanish squat/ })).toBeVisible();
});

test('an exercise shows the tendons it trains, on the map and on the moving figure', async ({ page }) => {
  await page.goto('./#/exercise/standing-calf-raise');
  await page.getByRole('switch', { name: 'Show the tendons it trains' }).click();
  await expect(page.locator('#muscles [data-tendon="achilles"]')).toHaveCount(1);
  await expect(page.locator('#muscles [data-tendon]')).toHaveCount(1);
  const live = page.locator('.pose-anim .pose-live');
  await live.scrollIntoViewIfNeeded();
  const tendon = live.locator('polygon[fill="#F6ECD2"]');
  await expect(tendon).toHaveCount(0);
  await page.locator('.pose-anim').getByRole('switch', { name: 'Show tendons' }).click();
  await expect.poll(() => tendon.count()).toBeGreaterThan(0);
});

test('search finds tendons', async ({ page }) => {
  await page.goto('./#/exercises?q=tennis%20elbow');
  await expect(page.getByRole('link', { name: 'Outer elbow tendon' })).toBeVisible();
});
