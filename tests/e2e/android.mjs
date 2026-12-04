/**
 * Parcours complet de l'appli Android de KEVDELTA sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, écrans du
 * menu au doigt, niveau lancé, vraie partie au doigt (tour bâtie sur un quai, écluse aiguillée,
 * vague lancée), bouton retour (fenêtres, tiroir des tours, pause, écrans, titre), arrière-plan
 * (partie en pause et sauvegardée), paysage, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) => page.evaluate(() => window.__kevdelta.state());
const ecran = (page) => page.evaluate(() => window.__kevdelta.screen());
const fenetre = () => document.querySelector('.modal-back:last-of-type [data-testid]')?.dataset.testid ?? null;
/** Quai au-dessus de l'écluse et vanne de l'écluse, sur « Le Moulin des Joncs ». */
const QUAI = 21;
const VANNE = 3 * 9 + 3;

/** Vrai toucher sur une case du plateau. */
async function toucherCase(page, tile) {
  const c = await page.evaluate((t) => window.__kevdelta.tileCenter(t), tile);
  const p = await screenPoint(page, c.x, c.y);
  await sh(`input tap ${p.x} ${p.y}`);
  await sleep(700);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevdelta?.screen() === 'title' && !!document.querySelector('[data-testid=play]'), 30000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['900 20px "Big Shoulders Stencil"', '700 20px Figtree'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Big Shoulders Stencil', 'Figtree'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVDELTA natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Écrans du menu au doigt ; le bouton retour ramène au titre ; les options se referment.
  for (const e of ['bestiary', 'atelier']) {
    await tapOn(page, `[data-testid=${e}]`);
    await until(page, `écran ${e} au toucher`, (x) => window.__kevdelta.screen() === x, 8000, e);
    await back();
    if (await until(page, `retour depuis ${e} : titre`, () => window.__kevdelta.screen() === 'title', 8000)) check(true, `retour depuis l'écran ${e} : titre`);
    else await diag(`retour depuis ${e}`);
  }
  await tapOn(page, '[data-testid=options]');
  await until(page, 'options au toucher', () => !!document.querySelector('[data-testid=options-panel]'));
  await back();
  if (await until(page, 'retour dans les options : fenêtre fermée', () => !document.querySelector('[data-testid=options-panel]') && window.__kevdelta.screen() === 'title', 8000)) check(true, 'retour dans les options : fenêtre fermée, titre toujours là');
  else await diag('retour dans les options');

  // Carte de Verlune, briefing refermé par le bouton retour, puis niveau lancé au doigt.
  await tapOn(page, '[data-testid=play]');
  await until(page, 'carte au toucher de « Jouer »', () => window.__kevdelta.screen() === 'map');
  await tapOn(page, '[data-testid=level-joncs]');
  await until(page, 'briefing', () => !!document.querySelector('[data-testid=briefing]'));
  await shot('2-briefing');
  await back();
  if (await until(page, 'retour sur le briefing : carte', () => !document.querySelector('[data-testid=briefing]') && window.__kevdelta.screen() === 'map', 8000)) check(true, 'retour sur le briefing : il se referme, la carte reste');
  else await diag('retour sur le briefing');
  await tapOn(page, '[data-testid=level-joncs]');
  await until(page, 'briefing', () => !!document.querySelector('[data-testid=briefing]'));
  await tapOn(page, '[data-testid=start]');
  if (!(await until(page, 'le niveau commence', () => window.__kevdelta.screen() === 'game' && window.__kevdelta.state()?.phase === 'prep', 15000))) throw new Error('le niveau n’a pas commencé');
  await sleep(800);

  // Une Harponnière bâtie au doigt sur le quai (toucher la case, puis deux fois la tour).
  const or0 = (await etat(page)).gold;
  await toucherCase(page, QUAI);
  check(await until(page, 'tiroir des tours au toucher du quai', () => !!document.querySelector('[data-testid=tray]'), 5000), 'toucher un quai ouvre le tiroir des tours');
  await back();
  if (await until(page, 'retour sur le tiroir : tiroir fermé', () => !document.querySelector('[data-testid=tray]') && window.__kevdelta.screen() === 'game' && !document.querySelector('[data-testid=pause-menu]'), 8000)) check(true, 'retour avec le tiroir ouvert : il se referme (pas de pause)');
  else await diag('retour sur le tiroir');
  await toucherCase(page, QUAI);
  await until(page, 'tiroir', () => !!document.querySelector('[data-testid=tray]'), 5000);
  for (let k = 0; k < 4 && (await etat(page)).towers.length === 0; k++) {
    await tapOn(page, '[data-testid=build-harpon]');
    await sleep(400);
  }
  const apres = await etat(page);
  check(apres.towers.length === 1 && apres.gold === or0 - 50, `Harponnière bâtie au doigt sur le quai (or : ${or0} → ${apres.gold})`);
  await back();
  await until(page, 'fiche refermée', () => !document.querySelector('[data-testid=tower-panel]'), 5000);

  // L'écluse aiguillée au doigt, puis la vague lancée.
  const vanne0 = (await etat(page)).gates[0];
  for (let k = 0; k < 3 && (await etat(page)).gates[0] === vanne0; k++) await toucherCase(page, VANNE);
  check((await etat(page)).gates[0] !== vanne0, 'écluse aiguillée en touchant sa vanne');
  await tapOn(page, '[data-testid=wave]');
  check(await until(page, 'la vague part', () => window.__kevdelta.state()?.phase === 'wave', 8000), 'la vague part au toucher de « Lancer la vague »');
  await sleep(1500);
  await shot('3-vague');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en partie : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Bouton retour du téléphone en pleine vague : pause (monde figé), puis reprise.
  if (await page.evaluate(() => !!document.querySelector('[data-testid=tray], [data-testid=tower-panel]'))) await back();
  await back();
  if (await until(page, 'retour en partie : pause', () => !!document.querySelector('[data-testid=pause-menu]'), 8000)) check(true, "retour en pleine vague : pause (l'appli ne se ferme pas)");
  else await diag('retour en partie');
  const instant = () => page.evaluate(() => { const s = window.__kevdelta.state(); return JSON.stringify([s.spawns.length, s.enemies.map((e) => [e.x, e.y]), s.shots.length]); });
  const avant = await instant();
  await sleep(1200);
  check((await instant()) === avant, 'la Vase est figée pendant la pause');
  await shot('4-pause');
  await back();
  if (await until(page, 'retour en pause : reprise', () => !document.querySelector('[data-testid=pause-menu]') && window.__kevdelta.screen() === 'game', 8000)) check(true, 'retour en pause : la partie reprend');

  // Arrière-plan (bouton accueil) : partie en pause et sauvegardée.
  await page.evaluate(() => localStorage.removeItem('kevdelta.save'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => {
    const s = localStorage.getItem('kevdelta.save');
    return !!s && s.includes('"run":{');
  });
  const pause = await page.evaluate(() => !!document.querySelector('[data-testid=pause-menu]'));
  if (!check(sauve && pause, `après un passage en arrière-plan : partie en pause et sauvegardée (sauvegarde : ${sauve})`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale), en pause.
  if (!pause) await back();
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, reprendre: inside('[data-testid=resume-game]'), quitter: inside('[data-testid=quit]') };
  });
  check(land.landscape && !land.overflow && land.canvas && land.reprendre && land.quitter, `paysage : plateau plein écran et menu de pause entier (${JSON.stringify(land)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // « Sauvegarder et quitter », reprise proposée au titre, puis sortie par le bouton retour.
  await tapOn(page, '[data-testid=quit]');
  await until(page, 'carte après « Sauvegarder et quitter »', () => window.__kevdelta.screen() === 'map', 10000);
  await back();
  if (await until(page, 'retour depuis la carte : titre', () => window.__kevdelta.screen() === 'title', 8000)) check(true, 'retour depuis la carte : titre');
  else await diag('retour depuis la carte');
  check(await page.evaluate(() => !!document.querySelector('[data-testid=resume]')), 'au titre : « Reprendre » relance la partie sauvegardée');
  check((await page.evaluate(fenetre)) === null && (await ecran(page)) === 'title', 'aucune fenêtre restée ouverte');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
}
await finish(error);
