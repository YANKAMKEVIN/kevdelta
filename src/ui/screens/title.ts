import { levelById } from '../../data/levels';
import type { UiApi } from '../api';
import { button, h, svg } from '../dom';
import { ICONS } from '../icons';

const ORNAMENT = `<svg viewBox="0 0 300 22" fill="none" stroke="#d9a441" stroke-width="1.5"><path d="M0 11h110M190 11h110"/><path d="M110 11c10-10 20-10 30 0s20 10 30 0" /><circle cx="150" cy="11" r="4" fill="#d9a441"/><path d="M118 11c6 6 14 6 20 0M162 11c6-6 14-6 20 0" opacity=".7"/></svg>`;

export function titleScreen(api: UiApi, artUrl: string | null): HTMLElement {
  const run = api.save.run;
  const runLevel = run ? (run.state.endless ? 'La Grande Crue' : levelById(run.state.levelId)?.name) : null;
  const menu = h('div', { class: 'title-menu' });
  if (run && runLevel) {
    menu.append(
      button([svg(ICONS.play), h('span', {}, `Reprendre · ${runLevel}`)], () => api.resumeRun(), 'btn big', { 'data-testid': 'resume' }),
      button('Carte de Verlune', () => api.go('map'), 'btn ghost', { 'data-testid': 'play' }),
    );
  } else {
    menu.append(button([svg(ICONS.play), h('span', {}, 'Jouer')], () => api.go('map'), 'btn big', { 'data-testid': 'play' }));
  }
  menu.append(
    h(
      'div',
      { class: 'row' },
      button([svg(ICONS.anvil), 'Atelier'], () => api.go('atelier'), 'btn ghost', { 'data-testid': 'atelier' }),
      button([svg(ICONS.book), 'Bestiaire'], () => api.go('bestiary'), 'btn ghost', { 'data-testid': 'bestiary' }),
      button(svg(ICONS.gear), () => api.go('options'), 'btn icon ghost', { 'aria-label': 'Options', 'data-testid': 'options' }),
    ),
    h('div', { class: 'version' }, `Kevdelta v${__APP_VERSION__} · Tower defense original`),
  );
  const el = h(
    'div',
    { class: `screen title-screen${artUrl ? ' has-art' : ''}`, 'data-screen': 'title' },
    h('div', { class: 'logo' }, h('div', { class: 'logo-word' }, 'KEVDELTA'), svg(ORNAMENT, 'logo-orn'), h('div', { class: 'logo-sub' }, 'Les écluses de Verlune')),
    menu,
  );
  if (artUrl) el.style.setProperty('--art', `url("${artUrl}")`);
  return el;
}
