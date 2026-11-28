import { expect, test } from '@playwright/test';
import { botFinish, collectErrors, openLevel } from './helpers';

const LEVELS = ['joncs', 'jardins', 'roselieres', 'quais', 'passerelles', 'coupoles', 'grues', 'entrepots', 'phare'];

test('campagne complète à travers les vrais écrans, jusqu’à l’épilogue', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const errors = await collectErrors(page);
  await page.goto('/?test');
  await page.getByTestId('play').click();
  for (const [i, id] of LEVELS.entries()) {
    await openLevel(page, id);
    await botFinish(page);
    await expect(page.getByTestId('results'), `niveau ${id}`).toHaveAttribute('data-result', 'won');
    if (i < LEVELS.length - 1) await page.getByTestId('to-map').click();
  }
  await page.getByTestId('next').click();
  await expect(page.locator('[data-screen="epilogue"]')).toBeVisible();
  await page.getByTestId('epilogue-done').click();
  await expect(page.getByTestId('endless')).not.toHaveClass(/locked/);
  // La Grande Crue s'ouvre et se joue.
  await page.getByTestId('endless').click();
  await page.evaluate(() => window.__kevdelta!.bot(true));
  await page.evaluate(() => window.__kevdelta!.fast(120));
  const s = (await page.evaluate(() => window.__kevdelta!.state())) as { wave: number };
  expect(s.wave).toBeGreaterThan(2);
  const saved = (await page.evaluate(() => window.__kevdelta!.save())) as { progress: { ending: boolean; pearlsEarned: number } };
  expect(saved.progress.ending).toBe(true);
  expect(saved.progress.pearlsEarned).toBeGreaterThanOrEqual(9);
  expect(errors).toEqual([]);
});
