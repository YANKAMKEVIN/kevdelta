import { ENDLESS_ID, levelById } from '../../data/levels';
import { mainAction, type MainAction } from '../../meta/home';
import type { UiApi } from '../api';
import { button, h, svg } from '../dom';
import { ICONS } from '../icons';
import { openBriefing } from './map';

const ORNAMENT = `<svg viewBox="0 0 300 22" fill="none" stroke="#d9a441" stroke-width="1.5"><path d="M0 11h110M190 11h110"/><path d="M110 11c10-10 20-10 30 0s20 10 30 0" /><circle cx="150" cy="11" r="4" fill="#d9a441"/><path d="M118 11c6 6 14 6 20 0M162 11c6-6 14-6 20 0" opacity=".7"/></svg>`;

function runMain(api: UiApi, a: MainAction): void {
  if (a.kind === 'resume') return api.resumeRun();
  if (a.kind === 'endless') return api.startLevel(ENDLESS_ID, false);
  const level = levelById(a.levelId);
  if (!level) return api.go('map');
  // Le premier niveau est le tutoriel : on y entre d'un seul toucher, la main fantôme fait le reste.
  if (level.index === 0) return api.startLevel(level.id, false);
  openBriefing(api, level);
}

/** Accueil : un seul gros bouton d'action sous le pouce, le reste en commandes discrètes. */
export function titleScreen(api: UiApi, artUrl: string | null): HTMLElement {
  const a = mainAction(api.save);
  const main = button(
    [svg(ICONS.play), h('span', { class: 'main-text' }, h('b', {}, a.label), h('small', {}, a.detail))],
    () => runMain(api, a),
    'btn big main-btn',
    { 'data-testid': a.kind === 'resume' ? 'resume' : 'main', 'data-action': a.kind },
  );
  const dock = (icon: string, label: string, onClick: () => void, id: string) => button([svg(icon), h('span', {}, label)], onClick, 'btn ghost dock-btn', { 'data-testid': id });
  const el = h(
    'div',
    { class: `screen title-screen${artUrl ? ' has-art' : ''}`, 'data-screen': 'title' },
    h('div', { class: 'logo' }, h('div', { class: 'logo-word' }, 'KEVDELTA'), svg(ORNAMENT, 'logo-orn'), h('div', { class: 'logo-sub' }, 'Les écluses de Verlune')),
    h('div', { class: 'title-main' }, main),
    h(
      'div',
      { class: 'title-dock' },
      h(
        'div',
        { class: 'dock-row' },
        dock(ICONS.map, 'Carte', () => api.go('map'), 'play'),
        dock(ICONS.anvil, 'Atelier', () => api.go('atelier'), 'atelier'),
        dock(ICONS.book, 'Bestiaire', () => api.go('bestiary'), 'bestiary'),
        dock(ICONS.gear, 'Options', () => api.go('options'), 'options'),
      ),
      h('div', { class: 'version' }, `Kevdelta v${__APP_VERSION__} · Tower defense original`),
    ),
  );
  if (artUrl) el.style.setProperty('--art', `url("${artUrl}")`);
  return el;
}
