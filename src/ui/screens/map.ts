import type { DistrictId } from '../../core/types';
import { DISTRICTS, DISTRICT_ORDER } from '../../data/districts';
import { ENEMIES } from '../../data/enemies';
import { LEVELS, ENDLESS_ID, type LevelSpec } from '../../data/levels';
import { endlessUnlocked, isUnlocked, pearlsAvailable, totalStars } from '../../meta/progression';
import { enemySprite } from '../../render/enemyArt';
import type { UiApi } from '../api';
import { districtBanner } from '../banners';
import { button, h, svg } from '../dom';
import { ICONS } from '../icons';
import { artUrl } from '../art';
import { odilePortrait } from '../portrait';
import { volant } from '../plan';
import { VERBE } from '../verbe';

export function starsRow(n: number, cls = 'stars'): HTMLElement {
  return h('span', { class: cls }, ...[0, 1, 2].map((i) => svg(ICONS.star, i < n ? 'ico on' : 'ico')));
}

function levelCard(api: UiApi, level: LevelSpec, current: boolean): HTMLElement {
  const unlocked = isUnlocked(api.save.progress, level.index);
  const rec = api.save.progress.levels[level.id];
  const card = h(
    'button',
    { class: `level-card${unlocked ? '' : ' locked'}${current ? ' current' : ''}`, type: 'button', 'data-level': level.id, 'data-testid': `level-${level.id}` },
    h('span', { class: 'num' }, String(level.index + 1)),
    h('span', { class: 'name' }, level.name),
    unlocked ? starsRow(rec?.stars ?? 0) : svg(ICONS.lock),
    rec?.hard ? svg(ICONS.crown, 'ico') : null,
  );
  card.addEventListener('click', () => {
    if (!unlocked) return api.toast('Gagnez le niveau précédent pour ouvrir celui-ci');
    api.audio.click();
    openBriefing(api, level);
  });
  return card;
}

export function mapScreen(api: UiApi): HTMLElement {
  const p = api.save.progress;
  const currentIdx = LEVELS.findIndex((l) => !(p.levels[l.id]?.stars ?? 0));
  const list = h('div', {});
  for (const id of DISTRICT_ORDER) list.append(districtBlock(api, id, currentIdx));
  const endless = endlessUnlocked(p);
  const crue = h(
    'button',
    { class: `endless-card${endless ? '' : ' locked'}`, type: 'button', 'data-testid': 'endless' },
    svg(ICONS.wave, 'ico'),
    h('div', { class: 'grow' }, h('h3', {}, 'La Grande Crue'), h('p', { class: 'muted' }, endless ? `Mode infini · record : ${p.endlessBest} vagues` : 'Se débloque après Les Roselières')),
  );
  crue.addEventListener('click', () => {
    if (!endless) return api.toast('Gagnez Les Roselières pour ouvrir la Grande Crue');
    api.startLevel(ENDLESS_ID, false);
  });
  list.append(crue);
  return h(
    'div',
    { class: 'screen dim', 'data-screen': 'map' },
    h(
      'div',
      { class: 'screen-head' },
      button(svg(ICONS.back), () => api.go('title'), 'btn icon ghost', { 'aria-label': 'Retour' }),
      h('h2', {}, 'Verlune'),
      h('span', { class: 'pill' }, svg(ICONS.star, 'ico'), `${totalStars(p)}/27`),
      h('span', { class: 'pill' }, svg(ICONS.pearl, 'ico'), String(pearlsAvailable(p))),
    ),
    list,
  );
}

function districtBlock(api: UiApi, id: DistrictId, currentIdx: number): HTMLElement {
  const d = DISTRICTS[id];
  const banner = h('div', { class: 'district-banner' });
  const painted = artUrl(id);
  if (painted) banner.prepend(h('img', { class: 'district-art', src: painted, alt: '', decoding: 'async' }));
  else
    requestAnimationFrame(() => {
      const w = banner.clientWidth || 360;
      banner.prepend(districtBanner(id, w, 112));
    });
  banner.append(h('div', { class: 'label' }, h('small', {}, d.time), h('h3', {}, d.name)));
  const levels = h('div', { class: 'district-levels' });
  for (const l of LEVELS.filter((x) => x.district === id)) levels.append(levelCard(api, l, l.index === currentIdx));
  return h('div', { class: 'district' }, banner, levels);
}

export function openBriefing(api: UiApi, level: LevelSpec): void {
  let hard = false;
  let line = 0;
  const text = h('div', { class: 'brief-line' }, level.intro[0] ?? '');
  const next = button('Suite', () => {
    line++;
    if (line < level.intro.length) {
      text.textContent = level.intro[line] ?? '';
      if (line === level.intro.length - 1) next.textContent = 'Compris';
    } else next.remove();
  }, 'btn ghost', { 'data-testid': 'brief-next' });
  if (level.intro.length <= 1) next.remove();
  const enemy = level.newEnemy ? ENEMIES[level.newEnemy] : null;
  let enemyBox: HTMLElement | null = null;
  if (enemy) {
    const c = enemySprite(enemy.id, 0, 120);
    enemyBox = h('div', { class: 'brief-enemy' }, c, h('div', {}, h('b', {}, `Nouveau : ${enemy.name}`), h('p', { class: 'muted' }, enemy.lore)));
  }
  const normal = h('button', { class: 'on', type: 'button' }, h('b', {}, 'Normal'), h('small', {}, 'La Vase telle qu’elle vient'));
  const tide = h('button', { type: 'button', 'data-testid': 'hard' }, h('b', {}, 'Marée haute'), h('small', {}, 'Vasards plus robustes, +2 perles'));
  const sel = (v: boolean) => {
    hard = v;
    normal.classList.toggle('on', !v);
    tide.classList.toggle('on', v);
  };
  normal.addEventListener('click', () => sel(false));
  tide.addEventListener('click', () => sel(true));
  const unlockedHard = (api.save.progress.levels[level.id]?.stars ?? 0) > 0;
  let close: () => void = () => undefined;
  const panel = h(
    'div',
    { class: 'panel modal col', 'data-testid': 'briefing' },
    h('div', { class: 'row' }, odilePortrait(), h('div', {}, h('small', { class: 'muted' }, `${DISTRICTS[level.district].name} · niveau ${level.index + 1}`), h('h2', {}, level.name))),
    text,
    next,
    enemyBox,
    unlockedHard ? h('div', { class: 'diff' }, normal, tide) : null,
    h(
      'div',
      { class: 'row' },
      button('Retour', () => close(), 'btn ghost'),
      button([volant('fixe'), VERBE], () => {
        close();
        if (!api.save.settings.seenIntro.includes(level.id)) api.save.settings.seenIntro.push(level.id);
        api.startLevel(level.id, hard);
      }, 'btn grow', { 'data-testid': 'start' }),
    ),
  );
  close = api.modal(panel);
}
