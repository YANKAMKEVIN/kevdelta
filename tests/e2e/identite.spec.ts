// Identité « plan d'ingénieur des écluses », vérifiée dans le vrai navigateur, sur un petit téléphone
// (360 × 800) : verbe, police embarquée, plaque de vanne, volant, cibles de 48 px, rien qui déborde, clavier.
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, state } from './helpers';

test.use({ viewport: { width: 360, height: 800 } });

/** Cibles trop petites et éléments qui sortent de l'écran, parmi les commandes visibles. */
async function mesures(page: Page): Promise<{ petites: string[]; dehors: string[]; large: number }> {
  return page.evaluate(() => {
    const petites: string[] = [];
    const dehors: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>('button, input')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const nom = e.dataset.testid ?? e.getAttribute('aria-label') ?? (e.textContent ?? '').trim().slice(0, 20);
      if (e.classList.contains('btn') && (r.width < 47.5 || r.height < 47.5)) petites.push(`${nom} ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (r.left < -0.5 || r.right > innerWidth + 0.5) dehors.push(nom);
      // Le libellé tient dans sa plaque.
      if (e.scrollWidth > e.clientWidth + 1) dehors.push(`${nom} (texte coupé)`);
    }
    return { petites, dehors, large: document.documentElement.scrollWidth - innerWidth };
  });
}

async function verifie(page: Page, nom: string): Promise<void> {
  const m = await mesures(page);
  expect(m.petites, `${nom} : plaques de moins de 48 px`).toEqual([]);
  expect(m.dehors, `${nom} : rien ne sort de l’écran`).toEqual([]);
  expect(m.large, `${nom} : pas de défilement horizontal`).toBeLessThanOrEqual(0);
}

test('accueil : la planche 01, « Ouvrir les vannes », police au pochoir embarquée', async ({ page }) => {
  const errors = await collectErrors(page);
  const ailleurs: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol !== 'data:' && u.protocol !== 'blob:' && u.hostname !== 'localhost') ailleurs.push(r.url());
  });
  await page.goto('/?test');
  const main = page.locator('.title-main button');
  await expect(main).toContainText('Ouvrir les vannes');
  await expect(main).toContainText('Niveau 1');
  await expect(page.locator('[data-screen=title]')).not.toContainText(/Jouer/i);

  // La police de titre est celle du dépôt, chargée, et c'est bien elle qui dessine le titre.
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('900 40px "Big Shoulders Stencil"'))).toBe(true);
  expect(await page.evaluate(() => [...document.fonts].filter((f) => f.family.replace(/"/g, '') === 'Big Shoulders Stencil' && f.status === 'loaded').length)).toBeGreaterThanOrEqual(1);
  expect(await page.locator('.logo-word').evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?Big Shoulders Stencil/);
  expect(ailleurs, 'aucune requête hors du jeu').toEqual([]);

  // Le titre est calé à gauche de la planche, pas centré sur une affiche.
  const logo = (await page.locator('.logo-word').boundingBox())!;
  expect(await page.locator('.logo-word').evaluate((e) => getComputedStyle(e).textAlign)).not.toBe('center');
  expect(logo.x).toBeLessThan(24);
  const detail = (await page.locator('.plan-detail').boundingBox())!;
  const mot = await page.locator('.logo-word').evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return r.getBoundingClientRect().right;
  });
  expect(mot, 'le titre ne passe pas sous le détail coté').toBeLessThanOrEqual(detail.x + 2);

  // La plaque de vanne : cuivre, angles biseautés, aucun arrondi ; le volant tourne.
  const plaque = await main.evaluate((e) => {
    const cs = getComputedStyle(e);
    return { rayon: cs.borderTopLeftRadius, clip: cs.clipPath, fond: cs.backgroundImage, encre: cs.color };
  });
  expect(plaque.rayon).toBe('0px');
  expect(plaque.clip).toContain('polygon');
  expect(plaque.fond).toContain('rgb(199, 123, 58)');
  expect(plaque.encre).toBe('rgb(10, 34, 56)');
  expect(await main.locator('.volant').evaluate((e) => getComputedStyle(e).animationName)).toBe('vanne');

  // La vue peinte reste dans son cadre, au-dessus de la plaque.
  await expect(page.locator('.plan-vue.has-art')).toBeVisible();
  const vue = (await page.locator('.plan-vue').boundingBox())!;
  const b = (await main.boundingBox())!;
  expect(vue.y + vue.height).toBeLessThan(b.y);
  expect(vue.y).toBeGreaterThan(logo.y + logo.height);
  await verifie(page, 'accueil');
  expect(errors).toEqual([]);
});

test('clavier : Tab arrive sur la plaque, Entrée ouvre les vannes', async ({ page }) => {
  await page.goto('/?test');
  await expect(page.locator('.title-main button')).toBeVisible();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid)).toBe('main');
  expect(await page.locator('.title-main button').evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');
  // Les quatre lignes de la nomenclature suivent, dans l'ordre.
  const suite: (string | undefined)[] = [];
  for (let k = 0; k < 4; k++) {
    await page.keyboard.press('Tab');
    suite.push(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid));
  }
  expect(suite).toEqual(['play', 'atelier', 'bestiary', 'options']);
  await page.locator('.title-main button').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__kevdelta!.screen())).toBe('game');
});

test('en jeu : cartouche, volant qui lance la vague, échelle d’eau, consigne en ligne de cote', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto('/?test');
  await page.locator('.title-main button').tap();
  await expect.poll(async () => (await state(page))?.phase).toBe('prep');

  // Consigne : une ligne de cote aux angles vifs, sur fond cyanotype (pas une bulle).
  const hint = page.getByTestId('hint');
  await expect(hint).toBeVisible();
  const h = await hint.evaluate((e) => {
    const cs = getComputedStyle(e);
    return { rayon: cs.borderTopLeftRadius, fond: cs.backgroundColor, taille: parseFloat(cs.fontSize) };
  });
  expect(h).toEqual({ rayon: '0px', fond: 'rgb(11, 79, 138)', taille: 14 });

  // Cartouche : cases au carré, chiffres au pochoir, rien ne déborde.
  for (const id of ['lives', 'gold']) {
    const c = await page.getByTestId(id).evaluate((e) => ({ rayon: getComputedStyle(e).borderTopLeftRadius, police: getComputedStyle(e).fontFamily }));
    expect(c.rayon).toBe('0px');
    expect(c.police).toMatch(/Big Shoulders Stencil/);
  }
  const haut = (await page.locator('.hud-top').boundingBox())!;
  expect(haut.height, 'le cartouche tient dans la marge du plateau').toBeLessThanOrEqual(60);
  await verifie(page, 'plateau');

  // Tiroir des tours : mêmes exigences.
  const spot = (await page.locator('.coach-spot').boundingBox())!;
  await page.touchscreen.tap(spot.x + spot.width / 2, spot.y + spot.height / 2);
  await expect(page.getByTestId('tray')).toBeVisible();
  await page.getByTestId('tray').evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)));
  await verifie(page, 'tiroir');
  await page.evaluate(() => window.__kevdelta!.back());

  // Le volant fait son demi-tour et la vague part.
  const wave = page.getByTestId('wave');
  await expect(wave).toContainText('Lancer la vague');
  await expect(wave.locator('.volant')).toBeVisible();
  await wave.tap();
  await expect(wave.locator('.volant')).toHaveClass(/tourne/);
  await expect.poll(async () => (await state(page)).phase).toBe('wave');
  await expect(wave).toBeDisabled();
  await expect(wave).toContainText('Vague en cours');

  // Lâcher des eaux : l'échelle se vide, puis se remplit (transform seulement).
  const niveau = () => page.locator('.flush-btn .cd').evaluate((e) => new DOMMatrixReadOnly(getComputedStyle(e).transform).d);
  expect(await niveau()).toBeCloseTo(1, 2);
  await page.getByTestId('flush').tap();
  await expect.poll(niveau).toBeLessThan(0.2);
  await page.evaluate(() => window.__kevdelta!.fast(3));
  await expect.poll(niveau).toBeGreaterThan(0);

  // Pause : la feuille, la plaque « Reprendre la manœuvre », trois lignes de nomenclature.
  await page.getByTestId('pause').tap();
  await expect(page.getByTestId('resume-game')).toContainText('Reprendre la manœuvre');
  await page.getByTestId('pause-menu').evaluate((e) => Promise.all(e.parentElement!.getAnimations().map((x) => x.finished)));
  expect(await page.getByTestId('pause-menu').evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('0px');
  await verifie(page, 'pause');
  expect(errors).toEqual([]);
});

test.describe('mouvement réduit', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('le volant ne tourne plus', async ({ page }) => {
    await page.goto('/?test');
    const volant = page.locator('.title-main .volant');
    await expect(volant).toBeVisible();
    expect(await volant.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    await page.locator('.title-main button').tap();
    await page.getByTestId('wave').tap();
    expect(await page.locator('[data-testid=wave] .volant svg').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  });
});
