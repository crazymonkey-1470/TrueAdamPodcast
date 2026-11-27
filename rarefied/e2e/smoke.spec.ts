import { expect, test } from '@playwright/test';

/**
 * Plays a full day at phone size: invalid guess, typo-corrected guess,
 * a time-out, exact answers, then the end screen and share fallback.
 */
test('plays a full day on a phone', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Rarefied' })).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  const input = page.getByLabel('Your answer');
  await expect(input).toBeFocused();
  // Mobile-typing attributes
  await expect(input).toHaveAttribute('autocorrect', 'off');
  await expect(input).toHaveAttribute('autocapitalize', 'off');
  await expect(input).toHaveAttribute('autocomplete', 'off');
  await expect(input).toHaveAttribute('spellcheck', 'false');

  // 1: invalid then typo-corrected
  await input.fill('chicken');
  await input.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Not on the list');
  await input.fill('kakapoo');
  await input.press('Enter');
  await expect(page.getByText('Kakapo')).toBeVisible();
  await expect(page.getByText('you typed')).toBeVisible();

  const answers = ['owl', 'snowy owl', 'kea', 'bee hummingbird', 'rook', 'huia'];
  // Prompt 2 ("bird of prey"): "owl" is a generic group name → valid, low score.
  for (const a of answers) {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(input).toBeFocused();
    await input.fill(a);
    await input.press('Enter');
    await expect(page.locator('.reveal')).toBeVisible();
  }
  await page.getByRole('button', { name: 'See your flight' }).click();
  await expect(page.locator('.end-alt')).toContainText('ft');
  await expect(page.locator('.recap li')).toHaveCount(7);
  await page.getByRole('button', { name: 'Share' }).click();
  expect(errors).toEqual([]);

  // Reload: today's game stays finished.
  await page.reload();
  await expect(page.getByRole('button', { name: "See today's flight" })).toBeVisible();
});

test('times out to Grounded', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.clock.runFor(20_500);
  await expect(page.getByText('Out of time')).toBeVisible();
  await expect(page.getByText('Grounded')).toBeVisible();
});
