import { ENDLESS_ID, levelById } from '../../data/levels';
import { mainAction, type MainAction } from '../../meta/home';
import type { UiApi } from '../api';
import { button, h, svg } from '../dom';
import { ICONS } from '../icons';
import { cote, DETAIL_VANNE, repere, volant } from '../plan';
import { VERBE, VERBE_REPRISE } from '../verbe';
import { openBriefing } from './map';

function runMain(api: UiApi, a: MainAction): void {
  if (a.kind === 'resume') return api.resumeRun();
  if (a.kind === 'endless') return api.startLevel(ENDLESS_ID, false);
  const level = levelById(a.levelId);
  if (!level) return api.go('map');
  // Le premier niveau est le tutoriel : on y entre d'un seul toucher, la main fantôme fait le reste.
  if (level.index === 0) return api.startLevel(level.id, false);
  openBriefing(api, level);
}

/** Accueil : la planche n° 01 du plan des écluses. Une plaque de vanne sous le pouce, la nomenclature en bas. */
export function titleScreen(api: UiApi, artUrl: string | null): HTMLElement {
  const a = mainAction(api.save);
  const resume = a.kind === 'resume';
  const main = button(
    [volant(), h('span', { class: 'main-text' }, h('b', {}, resume ? VERBE_REPRISE : VERBE), h('small', {}, resume ? a.detail : `${a.label} · ${a.detail}`))],
    () => runMain(api, a),
    'btn big main-btn',
    { 'data-testid': resume ? 'resume' : 'main', 'data-action': a.kind },
  );
  const dock = (rep: string, icon: string, label: string, onClick: () => void, id: string) => button([repere(rep), svg(icon), h('span', {}, label)], onClick, 'btn ghost dock-btn', { 'data-testid': id });
  const vue = h(
    'div',
    { class: `plan-vue${artUrl ? ' has-art' : ''}` },
    artUrl ? null : svg(DETAIL_VANNE, 'vue-dessin'),
    h('span', { class: 'vue-ech' }, 'Éch. 1:200'),
    h('span', { class: 'vue-tag' }, 'Vue A · Odile aux vannes'),
  );
  const el = h(
    'div',
    { class: 'screen title-screen', 'data-screen': 'title' },
    h(
      'div',
      { class: 'plan-tete' },
      h('div', { class: 'plan-sur' }, 'Service des écluses · Pl. 01'),
      h('h1', { class: 'logo-word' }, 'Kevdelta'),
      cote('Les écluses de Verlune'),
      svg(DETAIL_VANNE, 'plan-detail'),
    ),
    vue,
    h('div', { class: 'title-main' }, main),
    h(
      'div',
      { class: 'title-dock' },
      cote('Nomenclature'),
      h(
        'div',
        { class: 'dock-row' },
        dock('A', ICONS.map, 'Carte', () => api.go('map'), 'play'),
        dock('B', ICONS.anvil, 'Atelier', () => api.go('atelier'), 'atelier'),
        dock('C', ICONS.book, 'Bestiaire', () => api.go('bestiary'), 'bestiary'),
        dock('D', ICONS.gear, 'Options', () => api.go('options'), 'options'),
      ),
      h('div', { class: 'version' }, `Kevdelta v${__APP_VERSION__} · Tower defense original`),
    ),
  );
  if (artUrl) vue.style.setProperty('--art', `url("${artUrl}")`);
  return el;
}
