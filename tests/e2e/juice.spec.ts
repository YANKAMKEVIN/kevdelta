import { expect, test } from '@playwright/test';
import { collectErrors, state } from './helpers';

// Le canal qui répond : en vrai temps de jeu, les Vasards touchés tressaillent, les pièces des Vasards
// abattus volent jusqu'au compteur d'or et le compteur finit par afficher tout l'or gagné.
test('coups, pièces et compteur d’or en jeu réel', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto('/?test');
  await page.getByTestId('play').tap();
  await page.getByTestId('level-joncs').tap();
  for (let i = 0; i < 3 && (await page.getByTestId('brief-next').isVisible()); i++) await page.getByTestId('brief-next').tap();
  await page.getByTestId('start').tap();
  await expect.poll(async () => (await state(page))?.levelId).toBe('joncs');
  await page.evaluate(() => window.__kevdelta!.bot(true));

  await expect.poll(async () => (await page.evaluate(() => window.__kevdelta!.juice())).landed, { timeout: 40_000 }).toBeGreaterThan(0);
  const j = await page.evaluate(() => window.__kevdelta!.juice());
  expect(j.hurts).toBeGreaterThan(0);
  expect(j.coins).toBeGreaterThanOrEqual(j.landed);
  // Les coups qui portent (1.6) : la Harponnière laisse sa propre marque d'impact.
  expect(j.impacts.harpon ?? 0).toBeGreaterThan(0);

  // Une fois les pièces arrivées, le compteur montre exactement l'or de la partie.
  await expect
    .poll(
      async () => {
        const s = await state(page);
        const shown = Number(await page.getByTestId('gold').innerText());
        return shown === Math.floor(s.gold);
      },
      { timeout: 25_000 },
    )
    .toBe(true);
  expect(errors).toEqual([]);
});
