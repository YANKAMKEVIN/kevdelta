import { expect, test } from '@playwright/test';
import { botFinish, collectErrors, openLevel, state, tapTile } from './helpers';

test('parcours joueur au doigt : construire, aiguiller, sauvegarder, gagner', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto('/?test');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.getByTestId('play').tap();
  await expect(page.locator('[data-screen="map"]')).toBeVisible();
  await expect(page.getByTestId('level-jardins')).toHaveClass(/locked/);
  await page.getByTestId('level-joncs').tap();
  await expect(page.getByTestId('briefing')).toContainText('Odile');
  await page.getByTestId('brief-next').tap();
  await page.getByTestId('brief-next').tap();
  await page.getByTestId('start').tap();
  await expect(page.getByTestId('hint')).toBeVisible();

  // Construire une Harponnière sur un quai, au doigt.
  const s0 = await state(page);
  expect(s0.phase).toBe('prep');
  const land = 21; // quai au-dessus de l'écluse
  await tapTile(page, land);
  await expect(page.getByTestId('tray')).toBeVisible();
  await page.getByTestId('build-harpon').tap();
  await page.getByTestId('build-harpon').tap();
  await expect.poll(async () => (await state(page)).towers.length).toBe(1);
  expect((await state(page)).gold).toBe(s0.gold - 50);
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  await page.getByTestId('upgrade').tap();
  await expect.poll(async () => (await state(page)).towers[0]?.level).toBe(2);
  await page.getByTestId('target').tap();

  // Aiguiller l'écluse en touchant sa vanne.
  const gateTile = 3 * 9 + 3;
  await tapTile(page, gateTile);
  await expect.poll(async () => (await state(page)).gates[0]).toBe(1);

  // Lancer la vague, changer la vitesse.
  await page.getByTestId('wave').tap();
  await expect.poll(async () => (await state(page)).phase).toBe('wave');
  await page.getByTestId('speed').tap();
  await expect(page.getByTestId('speed')).toHaveText('×2');
  await page.waitForTimeout(1500);

  // Pause, quitter : la partie est sauvegardée et se reprend à l'identique.
  await page.getByTestId('pause').tap();
  await page.getByTestId('quit').tap();
  await expect(page.locator('[data-screen="map"]')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').tap();
  await expect.poll(async () => (await state(page))?.towers.length).toBe(1);
  expect((await state(page)).wave).toBe(1);

  // Le bot termine le niveau à travers le vrai jeu.
  await botFinish(page);
  await expect(page.getByTestId('results')).toHaveAttribute('data-result', 'won');
  await page.getByTestId('to-map').tap();
  await expect(page.getByTestId('level-jardins')).not.toHaveClass(/locked/);
  await page.reload();
  const saved = await page.evaluate(() => window.__kevdelta!.save() as { progress: { levels: Record<string, { stars: number }> } });
  expect(saved.progress.levels.joncs?.stars).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('menus : atelier, bestiaire, options', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto('/?test');
  await page.getByTestId('bestiary').tap();
  await expect(page.locator('[data-screen="bestiary"]')).toContainText('Têtard de vase');
  await page.getByTestId('tab-towers').tap();
  await expect(page.locator('[data-screen="bestiary"]')).toContainText('Héron d’airain');
  await page.locator('[aria-label="Retour"]').tap();
  await page.getByTestId('atelier').tap();
  await expect(page.getByTestId('pearls')).toHaveText('0');
  await expect(page.getByTestId('buy-tresor')).toBeDisabled();
  await page.locator('[aria-label="Retour"]').tap();
  await page.getByTestId('options').tap();
  await expect(page.getByTestId('options-panel')).toBeVisible();
  await page.getByTestId('music').fill('20');
  await page.getByText('Fermer').tap();
  await page.reload();
  const saved = await page.evaluate(() => window.__kevdelta!.save() as { settings: { music: number } });
  expect(saved.settings.music).toBeCloseTo(0.2);
  expect(errors).toEqual([]);
});

test('sauvegarde corrompue : restauration depuis la copie de secours', async ({ page }) => {
  await page.goto('/?test');
  await page.getByTestId('play').tap();
  await openLevel(page, 'joncs');
  await botFinish(page);
  await page.getByTestId('to-map').tap();
  // Une nouvelle écriture : la sauvegarde avec la victoire devient la copie de secours.
  await openLevel(page, 'jardins');
  await page.getByTestId('pause').tap();
  await page.getByTestId('quit').tap();
  await page.evaluate(() => localStorage.setItem('kevdelta.save', '{corrompu'));
  await page.reload();
  await expect(page.getByTestId('toast')).toContainText('copie de secours');
  const saved = await page.evaluate(() => window.__kevdelta!.save() as { progress: { levels: Record<string, { stars: number }> } });
  expect(saved.progress.levels.joncs?.stars ?? 0).toBeGreaterThan(0);
});

test('paysage : la carte tient à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 915, height: 412 });
  await page.goto('/?test');
  await page.getByTestId('play').tap();
  await openLevel(page, 'joncs');
  const box = await page.evaluate(() => {
    const a = window.__kevdelta!.tileCenter(0);
    const b = window.__kevdelta!.tileCenter(9 * 14 - 1);
    return { top: a.y, bottom: b.y };
  });
  expect(box.top).toBeGreaterThan(50);
  expect(box.bottom).toBeLessThan(412 - 80);
});
