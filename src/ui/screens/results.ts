import type { Outcome } from '../../meta/progression';
import type { SimState } from '../../sim/state';
import { artUrl } from '../art';
import { button, h, svg } from '../dom';
import { ICONS } from '../icons';

export interface ResultActions {
  retry(): void;
  next: (() => void) | null;
  map(): void;
}

export function resultsPanel(s: SimState, levelName: string, outcome: Outcome | null, endlessGain: number | null, act: ResultActions): HTMLElement {
  const won = s.phase === 'won';
  const stars = outcome?.stars ?? 0;
  const title = s.endless ? 'La crue vous submerge' : won ? 'Verlune est sauve !' : 'Le bassin est perdu';
  const starRow = h('div', { class: 'big-stars' });
  if (!s.endless) {
    for (let i = 0; i < 3; i++) {
      const st = svg(ICONS.star, i < stars ? 'ico on' : 'ico');
      st.style.animationDelay = `${0.25 + i * 0.25}s`;
      starRow.append(st);
    }
  }
  const pearls = (outcome?.pearls ?? 0) + (endlessGain ?? 0);
  const stat = (label: string, value: string) => h('div', { class: 'stat' }, h('small', {}, label), h('b', {}, value));
  const painted = artUrl(won ? 'victoire' : 'defaite');
  const mins = Math.floor(s.t / 60);
  const secs = Math.floor(s.t % 60).toString().padStart(2, '0');
  return h(
    'div',
    { class: 'panel modal col', 'data-testid': 'results', 'data-result': won ? 'won' : 'lost' },
    painted ? h('img', { class: 'result-art', src: painted, alt: '', decoding: 'async' }) : null,
    h('small', { class: 'muted center row' }, levelName),
    h('div', { class: `result-title${won ? '' : ' lost'}` }, title),
    starRow,
    s.endless ? h('p', { class: 'center' }, `Vous avez tenu ${Math.max(0, s.wave - 1)} vagues.`) : null,
    h(
      'div',
      { class: 'stat-grid' },
      stat('Vies restantes', `${s.lives} / ${s.maxLives}`),
      stat('Vasards vaincus', String(s.stats.kills)),
      stat('Écluses aiguillées', String(s.stats.toggles)),
      stat('Durée', `${mins}:${secs}`),
    ),
    pearls > 0 ? h('div', { class: 'reward' }, svg(ICONS.pearl), `+${pearls} perle${pearls > 1 ? 's' : ''} pour l’Atelier`) : null,
    outcome?.firstHard ? h('div', { class: 'reward' }, svg(ICONS.crown), 'Couronne de Marée haute !') : null,
    h(
      'div',
      { class: 'row' },
      button(svg(ICONS.home), act.map, 'btn icon ghost', { 'aria-label': 'Carte', 'data-testid': 'to-map' }),
      button([svg(ICONS.restart), 'Rejouer'], act.retry, 'btn ghost grow', { 'data-testid': 'retry' }),
      act.next ? button('Suivant', act.next, 'btn grow', { 'data-testid': 'next' }) : null,
    ),
  );
}

export function pausePanel(act: { resume(): void; restart(): void; options(): void; quit(): void }): HTMLElement {
  return h(
    'div',
    { class: 'panel modal col', 'data-testid': 'pause-menu' },
    h('h2', { class: 'center row' }, 'Pause'),
    button([svg(ICONS.play), 'Reprendre'], act.resume, 'btn big', { 'data-testid': 'resume-game' }),
    button([svg(ICONS.restart), 'Recommencer le niveau'], act.restart, 'btn ghost'),
    button([svg(ICONS.gear), 'Options'], act.options, 'btn ghost'),
    button([svg(ICONS.home), 'Sauvegarder et quitter'], act.quit, 'btn ghost', { 'data-testid': 'quit' }),
  );
}
