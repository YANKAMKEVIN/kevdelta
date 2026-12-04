// Grille tirée du top 10 mobile, mesurée sur un téléphone debout : un seul gros bouton sous le pouce,
// un toucher avant de jouer, premier geste guidé par la main fantôme en moins de 10 s, bilan en file,
// échec relancé en un toucher, cibles d'au moins 44 px et textes à 4,5:1 sur tous les écrans.
import { expect, test, type Page } from '@playwright/test';
import { LOSS_TITLE, WIN_TITLES } from '../../src/meta/praise';
import { botFinish, collectErrors, state } from './helpers';
import { scan } from './grille-scan';

/** Cibles et contrastes de l'écran affiché. */
async function checkScreen(page: Page, name: string): Promise<void> {
  // Les apparitions (fondus, file du bilan) sont finies : seules les boucles décoratives tournent encore.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
  const r = await page.evaluate(scan);
  expect(r.small, `${name} : cibles de moins de 44 px`).toEqual([]);
  expect(r.low, `${name} : textes sous 4,5:1`).toEqual([]);
}

const guide = (page: Page) => page.evaluate(() => window.__kevdelta!.guide());
const guided = (page: Page) => page.evaluate(() => (window.__kevdelta!.save() as { guided: boolean }).guided);
const box = async (page: Page, sel: string) => (await page.locator(sel).boundingBox())!;

test('grille : un bouton sous le pouce, premier geste guidé en moins de 10 s, bilan en file', async ({ page }) => {
  const errors = await collectErrors(page);
  const t0 = Date.now();
  await page.goto('/?test');
  const view = page.viewportSize()!;
  const main = page.locator('.title-main button');
  await expect(main).toBeVisible();

  // Accueil : un seul bouton plein, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
  await expect(main).toContainText('Niveau 1');
  // L'écran finit d'apparaître (fondu de 0,35 s) avant la mesure.
  await page.waitForFunction(() => document.querySelector('[data-screen=title]')!.getAnimations().every((x) => x.playState !== 'running'));
  const b = await box(page, '.title-main button');
  expect(b.width, 'largeur du bouton principal').toBeGreaterThanOrEqual(240);
  expect(b.height, 'hauteur du bouton principal').toBeGreaterThanOrEqual(52);
  const centre = (b.y + b.height / 2) / view.height;
  expect(centre, 'centre du bouton principal').toBeGreaterThanOrEqual(0.72);
  expect(centre, 'centre du bouton principal').toBeLessThanOrEqual(0.79);
  expect(await page.locator('[data-screen=title] .btn:not(.ghost)').count(), 'une seule couleur d’action à l’accueil').toBe(1);
  expect(await page.locator('[data-screen=title] button').count(), 'accueil sobre').toBeLessThanOrEqual(5);
  await checkScreen(page, 'accueil');

  // Un seul toucher avant de jouer (2 au plus) : le premier niveau sert de tutoriel.
  let taps = 0;
  await main.tap();
  taps++;
  await expect.poll(() => page.evaluate(() => window.__kevdelta!.screen())).toBe('game');
  expect(taps, 'touchers avant de jouer').toBeLessThanOrEqual(2);
  expect((await state(page)).levelId).toBe('joncs');
  const tile = await page.evaluate(() => {
    const a = window.__kevdelta!.tileCenter(0);
    const z = window.__kevdelta!.tileCenter(1);
    return z.x - a.x;
  });
  expect(tile, 'taille d’une case du plateau').toBeGreaterThanOrEqual(44);

  // La main fantôme désigne un quai éclairé ; elle ne prend aucun toucher.
  const hand = page.getByTestId('coach-hand');
  await expect(hand).toBeVisible();
  expect(await guide(page)).toBe('quai');
  expect(await guided(page)).toBe(false);
  expect(await page.getByTestId('coach').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  await expect(page.getByTestId('hint')).toContainText('Touchez ce quai');
  const spot = await box(page, '.coach-spot');
  const sx = spot.x + spot.width / 2;
  const sy = spot.y + spot.height / 2;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.id, [sx, sy]), 'sous la main, c’est le plateau qui reçoit le toucher').toBe('game');
  expect(await page.locator('.coach-spot').evaluate((e) => getComputedStyle(e).boxShadow), 'le reste est assombri par une ombre, pas par une opacité').toContain('rgba(4, 12, 15, 0.5)');
  await checkScreen(page, 'premier niveau, guide affiché');

  // Premier geste, à travers la main : le tiroir s'ouvre, en moins de 10 s depuis le lancement.
  await page.touchscreen.tap(sx, sy);
  await expect(page.getByTestId('tray')).toBeVisible();
  const firstMove = Date.now() - t0;
  expect(firstMove, `premier geste en ${(firstMove / 1000).toFixed(1)} s`).toBeLessThan(10_000);

  // La main passe sur la Harponnière, puis demande de la toucher encore.
  await expect.poll(() => guide(page)).toBe('tour');
  await expect(page.getByTestId('hint')).toContainText('Harponnière');
  // Le tiroir glisse depuis le bas (0,2 s) : on mesure la carte une fois posée, pas en plein vol.
  await page.getByTestId('tray').evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)));
  const card = await box(page, '[data-testid=build-harpon]');
  await expect.poll(async () => Math.abs((await box(page, '.coach-spot')).x + 4 - card.x)).toBeLessThan(2);
  await checkScreen(page, 'tiroir des tours');
  await page.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2);
  await expect.poll(() => guide(page)).toBe('batir');
  await expect(hand).toBeVisible();
  await page.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2);
  await expect.poll(async () => (await state(page)).towers.length).toBe(1);

  // Le premier geste est fait : la main s'efface, c'est retenu dans la sauvegarde.
  await expect(hand).toBeHidden();
  expect(await guide(page)).toBeNull();
  expect(await guided(page)).toBe(true);
  await checkScreen(page, 'fiche de la tour');
  await page.evaluate(() => window.__kevdelta!.back());
  await expect(page.getByTestId('hint')).toContainText('Lancez la vague');
  await expect(page.getByTestId('wave')).toHaveClass(/nudge/);

  // Pause et options : mêmes exigences.
  await page.getByTestId('pause').tap();
  await checkScreen(page, 'pause');
  await page.getByText('Options').tap();
  await expect(page.getByTestId('options-panel')).toBeVisible();
  await checkScreen(page, 'options');
  await page.evaluate(() => {
    window.__kevdelta!.back();
    window.__kevdelta!.back();
  });

  // Après rechargement, la main ne revient pas.
  await page.reload();
  await page.locator('.title-main button').tap();
  await expect.poll(async () => (await state(page))?.phase).toBe('prep');
  await page.waitForTimeout(300);
  await expect(hand).toBeHidden();
  expect(await guide(page)).toBeNull();

  // Victoire : titre tiré de la liste, phrase de performance, éléments en file toutes les 300 ms,
  // prochaine récompense en dernier, boutons utilisables tout de suite.
  await botFinish(page);
  await expect(page.getByTestId('results')).toHaveAttribute('data-result', 'won');
  expect(WIN_TITLES as readonly string[]).toContain(await page.getByTestId('result-title').textContent());
  await expect(page.getByTestId('result-line')).toContainText('Vasards vaincus');
  const queue = await page.locator('[data-testid=results] .queued').evaluateAll((els) => els.map((e) => ({ id: (e as HTMLElement).dataset.testid ?? '', i: Number(getComputedStyle(e).getPropertyValue('--i')), delay: parseFloat(getComputedStyle(e).animationDelay) })));
  for (const q of queue) expect(q.delay, 'un élément toutes les 300 ms').toBeCloseTo(q.i * 0.3, 5);
  const steps = [...new Set(queue.map((q) => q.i))];
  expect(steps, 'file sans trou').toEqual(steps.map((_, k) => k));
  expect(steps.length).toBeGreaterThanOrEqual(5);
  expect(queue[queue.length - 1]?.id, 'la prochaine récompense arrive en dernier').toBe('next-reward');
  expect(Math.max(...queue.map((q) => q.delay))).toBe(queue[queue.length - 1]?.delay);
  await expect(page.getByTestId('next-reward')).toContainText('niveau 2');
  expect(await page.locator('[data-testid=results] .result-actions .queued').count(), 'les boutons n’attendent pas la file').toBe(0);
  expect(await page.locator('[data-testid=results] .btn:not(.ghost)').count(), 'une seule action pleine').toBe(1);
  await checkScreen(page, 'victoire');

  // Carte et briefing : étoiles creuses ou pleines, cadenas, textes lisibles.
  await page.getByTestId('to-map').tap();
  await checkScreen(page, 'carte');
  await page.getByTestId('level-jardins').tap();
  await expect(page.getByTestId('briefing')).toBeVisible();
  await checkScreen(page, 'briefing');
  await page.evaluate(() => window.__kevdelta!.back());

  // Échec : court, il dit pourquoi, et se relance en un toucher.
  await page.getByTestId('level-joncs').tap();
  await page.getByTestId('start').tap();
  await expect.poll(async () => (await state(page))?.phase).toBe('prep');
  await expect(hand).toBeHidden();
  await page.getByTestId('wave').tap();
  for (let k = 0; k < 200; k++) {
    const s = await state(page);
    if (!s || s.phase === 'lost' || s.phase === 'won') break;
    await page.evaluate(() => {
      if ((window.__kevdelta!.state() as { phase: string }).phase === 'between') document.querySelector<HTMLElement>('[data-testid=wave]')?.click();
      window.__kevdelta!.fast(20);
    });
  }
  await expect(page.getByTestId('results')).toHaveAttribute('data-result', 'lost');
  await expect(page.getByTestId('result-title')).toHaveText(LOSS_TITLE);
  await expect(page.getByTestId('result-line')).toContainText('Grand Bassin');
  await expect(page.getByTestId('next-reward')).toContainText('Bâtissez une tour');
  expect(await page.locator('[data-testid=results] .stat-grid').count(), 'échec court : pas de tableau de chiffres').toBe(0);
  const retry = await box(page, '[data-testid=retry]');
  expect(retry.width).toBeGreaterThanOrEqual(240);
  expect(retry.height).toBeGreaterThanOrEqual(52);
  await checkScreen(page, 'échec');
  await page.getByTestId('retry').tap();
  await expect.poll(async () => (await state(page))?.phase).toBe('prep');
  expect((await state(page)).towers.length).toBe(0);

  // Atelier et bestiaire.
  await page.getByTestId('pause').tap();
  await page.getByTestId('quit').tap();
  await page.locator('[aria-label="Retour"]').tap();
  await expect(page.locator('.title-main button')).toContainText('Reprendre');
  await page.getByTestId('atelier').tap();
  await checkScreen(page, 'atelier');
  await page.locator('[aria-label="Retour"]').tap();
  await page.getByTestId('bestiary').tap();
  await checkScreen(page, 'bestiaire');
  expect(errors).toEqual([]);
});

test.describe('mouvement réduit', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('grille : sans file d’attente ni main qui bouge', async ({ page }) => {
    await page.goto('/?test');
    await page.locator('.title-main button').tap();
    await expect(page.getByTestId('coach-hand')).toBeVisible();
    expect(await page.getByTestId('coach-hand').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    await botFinish(page);
    await expect(page.getByTestId('coach-hand')).toBeHidden();
    const delays = await page.locator('[data-testid=results] .queued, [data-testid=results] .big-stars .on').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).animationDelay)));
    expect(delays.length).toBeGreaterThanOrEqual(5);
    expect(Math.max(...delays), 'délai nul en mouvement réduit').toBe(0);
  });
});
