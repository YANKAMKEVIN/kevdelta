import { ENEMIES, ENEMY_ORDER } from '../../data/enemies';
import { LEVELS } from '../../data/levels';
import { TOWERS, TOWER_ORDER, towerLevel } from '../../data/towers';
import { buyUpgrade, pearlsAvailable, resetUpgrades } from '../../meta/progression';
import { nextCost, UPGRADES, MAX_RANK } from '../../meta/upgrades';
import { enemySprite } from '../../render/enemyArt';
import { towerIcon } from '../../render/towerArt';
import type { UiApi } from '../api';
import { artUrl } from '../art';
import { button, clear, h, svg } from '../dom';
import { ICONS } from '../icons';

function head(api: UiApi, title: string, extra?: HTMLElement): HTMLElement {
  return h('div', { class: 'screen-head' }, button(svg(ICONS.back), () => api.go('title'), 'btn icon ghost', { 'aria-label': 'Retour' }), h('h2', {}, title), extra ?? null);
}

export function atelierScreen(api: UiApi): HTMLElement {
  const p = api.save.progress;
  const pill = h('span', { class: 'pill', 'data-testid': 'pearls' });
  const list = h('div', {});
  const render = () => {
    clear(pill);
    pill.append(svg(ICONS.pearl, 'ico'), String(pearlsAvailable(p)));
    clear(list);
    for (const u of UPGRADES) {
      const rank = p.upgrades[u.id];
      const cost = nextCost(u, rank);
      const buy = button(cost === null ? 'Max' : [svg(ICONS.pearl), String(cost)], () => {
        if (buyUpgrade(p, u.id)) {
          api.persist();
          api.audio.click();
          render();
        } else api.toast('Pas assez de perles');
      }, 'btn', { 'data-testid': `buy-${u.id}` });
      buy.disabled = cost === null || pearlsAvailable(p) < cost;
      list.append(
        h(
          'div',
          { class: 'upgrade' },
          h('div', { class: 'grow' }, h('b', {}, u.name), h('br'), h('small', {}, rank > 0 ? u.desc(rank) : u.desc(1).replace(/^/, 'Rang 1 : ')), h('div', { class: 'ranks' }, ...Array.from({ length: MAX_RANK }, (_, i) => h('span', { class: `rank${i < rank ? ' on' : ''}` })))),
          buy,
        ),
      );
    }
  };
  render();
  return h(
    'div',
    { class: 'screen dim', 'data-screen': 'atelier' },
    head(api, 'Atelier des éclusiers', pill),
    h('p', { class: 'muted', style: 'margin-bottom:12px' }, 'Chaque nouvelle étoile rapporte une perle. Investissez-les dans des améliorations permanentes.'),
    list,
    button('Rembourser toutes les perles', () => {
      resetUpgrades(p);
      api.persist();
      render();
    }, 'btn ghost'),
  );
}

export function bestiaryScreen(api: UiApi): HTMLElement {
  const reached = Math.max(0, LEVELS.findIndex((l) => !(api.save.progress.levels[l.id]?.stars ?? 0)));
  const maxIdx = reached < 0 || !LEVELS.some((l) => !(api.save.progress.levels[l.id]?.stars ?? 0)) ? LEVELS.length - 1 : reached;
  const seen = new Set<string>(['tetard', 'grenouillard']);
  LEVELS.slice(0, maxIdx + 1).forEach((l) => l.waves.forEach((w) => w.groups.forEach((g) => seen.add(g.enemy))));
  const grid = h('div', { class: 'beast-grid' });
  const tabE = h('button', { class: 'on', type: 'button' }, 'Vasards');
  const tabT = h('button', { type: 'button', 'data-testid': 'tab-towers' }, 'Tours');
  const showEnemies = () => {
    tabE.classList.add('on');
    tabT.classList.remove('on');
    clear(grid);
    for (const id of ENEMY_ORDER) {
      const e = ENEMIES[id];
      const known = seen.has(id);
      const tags = [e.flying ? 'Volant' : 'Nageur', e.large ? 'Grand' : null, e.armor ? `Armure ${e.armor}` : null, `${e.lives} vie${e.lives > 1 ? 's' : ''}`].filter(Boolean) as string[];
      grid.append(
        h(
          'div',
          { class: `beast${known ? '' : ' unknown'}` },
          enemySprite(id, 1, id === 'leviathan' ? 90 : 150),
          h('b', {}, known ? e.name : '???'),
          known ? h('div', { class: 'tags' }, ...tags.map((t) => h('span', { class: 'tag' }, t))) : null,
          h('p', {}, known ? e.lore : 'Pas encore rencontré.'),
        ),
      );
    }
  };
  const showTowers = () => {
    tabT.classList.add('on');
    tabE.classList.remove('on');
    clear(grid);
    for (const id of TOWER_ORDER) {
      const t = TOWERS[id];
      const l1 = towerLevel(id, 1);
      const l3 = towerLevel(id, 3);
      grid.append(
        h(
          'div',
          { class: 'beast' },
          towerIcon(id, 3, 120),
          h('b', {}, t.name),
          h('div', { class: 'tags' }, h('span', { class: 'tag' }, `${l1.cost} or`), h('span', { class: 'tag' }, t.air ? (t.ground ? 'Nageurs + volants' : 'Volants') : 'Nageurs'), h('span', { class: 'tag' }, `Portée ${l1.range}→${l3.range}`)),
          h('p', {}, t.role),
        ),
      );
    }
  };
  tabE.addEventListener('click', showEnemies);
  tabT.addEventListener('click', showTowers);
  showEnemies();
  return h('div', { class: 'screen dim', 'data-screen': 'bestiary' }, head(api, 'Bestiaire'), bestiaryArt(), h('div', { class: 'tabs' }, tabE, tabT), grid);
}

export function optionsPanel(api: UiApi, onClose: () => void): HTMLElement {
  const s = api.save.settings;
  const slider = (value: number, set: (v: number) => void, id: string) => {
    const input = h('input', { type: 'range', min: 0, max: 100, value: Math.round(value * 100), 'data-testid': id });
    input.addEventListener('input', () => {
      set(Number(input.value) / 100);
      api.applySettings();
    });
    input.addEventListener('change', () => api.persist());
    return input;
  };
  const seg = (options: [string, string][], current: string, set: (v: string) => void) => {
    const wrap = h('div', { class: 'seg' });
    for (const [v, label] of options) {
      const b = h('button', { type: 'button', class: v === current ? 'on' : '' }, label);
      b.addEventListener('click', () => {
        wrap.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        set(v);
        api.applySettings();
        api.persist();
      });
      wrap.append(b);
    }
    return wrap;
  };
  let confirmWipe = false;
  const wipe = button('Effacer la sauvegarde', () => {
    if (!confirmWipe) {
      confirmWipe = true;
      wipe.textContent = 'Toucher encore pour tout effacer';
      return;
    }
    api.wipe();
  }, 'btn danger');
  return h(
    'div',
    { class: 'panel modal', 'data-testid': 'options-panel' },
    h('h2', {}, 'Options'),
    h('div', { class: 'opt' }, h('span', {}, 'Musique'), slider(s.music, (v) => (s.music = v), 'music')),
    h('div', { class: 'opt' }, h('span', {}, 'Effets sonores'), slider(s.sfx, (v) => (s.sfx = v), 'sfx')),
    h('div', { class: 'opt' }, h('span', {}, 'Qualité'), seg([['auto', 'Auto'], ['haute', 'Haute'], ['basse', 'Basse']], s.quality, (v) => (s.quality = v as typeof s.quality))),
    h('div', { class: 'opt' }, h('span', {}, 'Vibrations'), seg([['oui', 'Oui'], ['non', 'Non']], s.vibrate ? 'oui' : 'non', (v) => (s.vibrate = v === 'oui'))),
    h('div', { class: 'col', style: 'margin-top:14px' }, button('Fermer', onClose, 'btn'), wipe),
    h('p', { class: 'muted', style: 'margin-top:12px;font-size:12px' }, 'Kevdelta · direction artistique, code, sons et musique générés pour Kevin Creations.'),
  );
}

export function epilogueScreen(api: UiApi): HTMLElement {
  return h(
    'div',
    { class: 'screen dim epilogue', 'data-screen': 'epilogue' },
    h(
      'div',
      { class: 'panel col', style: 'margin:auto;max-width:460px' },
      h('h2', {}, 'L’aube sur Verlune'),
      h('p', {}, 'Le Léviathan de vase s’est dissous dans la marée du matin. Ses barques englouties remontent une à une, et les pêcheurs les ramènent au port.'),
      h('p', {}, 'Odile referme la dernière vanne et s’assoit sur la digue. Les lanternes s’éteignent, le soleil prend le relais.'),
      h('p', {}, '« La Vase reviendra, dit-elle. Mais Verlune a maintenant ses éclusiers. »'),
      h('p', { class: 'muted' }, 'Merci d’avoir joué. La Grande Crue et la Marée haute vous attendent pour aller plus loin.'),
      button('Retour à la carte', () => api.go('map'), 'btn', { 'data-testid': 'epilogue-done' }),
    ),
  );
}

function bestiaryArt(): HTMLElement | null {
  const painted = artUrl('bestiaire');
  return painted ? h('img', { class: 'bestiary-art', src: painted, alt: '', decoding: 'async' }) : null;
}
