import { nextReward, performanceLine, resultTitle, type RewardContext } from '../../meta/praise';
import type { Outcome } from '../../meta/progression';
import type { SimState } from '../../sim/state';
import { artUrl } from '../art';
import { button, h, svg } from '../dom';
import { ICONS } from '../icons';
import { volant } from '../plan';
import { VERBE_REPRISE } from '../verbe';

export interface ResultActions {
  retry(): void;
  next: (() => void) | null;
  map(): void;
}

/** Pose un élément dans la file d'apparition du bilan (un toutes les 300 ms). */
function queued<T extends HTMLElement>(el: T, i: number): T {
  el.classList.add('queued');
  el.style.setProperty('--i', String(i));
  return el;
}

export function resultsPanel(s: SimState, level: { name: string; index: number }, outcome: Outcome | null, endlessGain: number | null, reward: RewardContext, act: ResultActions): HTMLElement {
  const won = s.phase === 'won';
  const stars = outcome?.stars ?? 0;
  let i = 0;
  const rows: (HTMLElement | null)[] = [];
  const painted = artUrl(won ? 'victoire' : 'defaite');
  if (painted) rows.push(queued(h('img', { class: 'result-art', src: painted, alt: '', decoding: 'async' }), i));
  rows.push(queued(h('small', { class: 'muted center row' }, level.name), i));
  rows.push(queued(h('div', { class: `result-title${won ? '' : ' lost'}`, 'data-testid': 'result-title' }, resultTitle(s, level.index)), i++));
  if (won) {
    const starRow = h('div', { class: 'big-stars', role: 'img', 'aria-label': `${stars} étoile${stars > 1 ? 's' : ''} sur 3` });
    for (let k = 0; k < 3; k++) {
      const st = svg(ICONS.star, k < stars ? 'ico on' : 'ico');
      st.style.setProperty('--k', String(k));
      starRow.append(st);
    }
    rows.push(queued(starRow, i++));
  }
  rows.push(queued(h('p', { class: 'center result-line', 'data-testid': 'result-line' }, performanceLine(s)), i++));
  if (won || s.endless) {
    const stat = (label: string, value: string) => h('div', { class: 'stat' }, h('small', {}, label), h('b', {}, value));
    const mins = Math.floor(s.t / 60);
    const secs = Math.floor(s.t % 60).toString().padStart(2, '0');
    rows.push(
      queued(
        h(
          'div',
          { class: 'stat-grid' },
          stat('Vies restantes', `${s.lives} / ${s.maxLives}`),
          stat('Vasards vaincus', String(s.stats.kills)),
          stat('Écluses aiguillées', String(s.stats.toggles)),
          stat('Durée', `${mins}:${secs}`),
        ),
        i++,
      ),
    );
  }
  const pearls = (outcome?.pearls ?? 0) + (endlessGain ?? 0);
  if (pearls > 0) rows.push(queued(h('div', { class: 'reward' }, svg(ICONS.pearl), `+${pearls} perle${pearls > 1 ? 's' : ''} pour l’Atelier`), i++));
  if (outcome?.firstHard) rows.push(queued(h('div', { class: 'reward' }, svg(ICONS.crown), 'Couronne de Marée haute !'), i++));
  // La prochaine récompense (ou, après un échec, le conseil) arrive en dernier.
  rows.push(queued(h('p', { class: 'center next-reward', 'data-testid': 'next-reward' }, nextReward(s, reward)), i++));
  // Une seule action pleine : la suite après une victoire, la relance après un échec.
  const retryMain = !act.next && !won;
  const mapMain = !act.next && won;
  return h(
    'div',
    { class: 'panel modal col', 'data-testid': 'results', 'data-result': won ? 'won' : 'lost' },
    ...rows,
    h(
      'div',
      { class: 'row result-actions' },
      mapMain
        ? button([svg(ICONS.home), 'Carte de Verlune'], act.map, 'btn grow', { 'data-testid': 'to-map' })
        : button(svg(ICONS.home), act.map, 'btn icon ghost', { 'aria-label': 'Carte', 'data-testid': 'to-map' }),
      button([svg(ICONS.restart), 'Rejouer'], act.retry, retryMain ? 'btn big grow' : 'btn ghost grow', { 'data-testid': 'retry' }),
      act.next ? button('Suivant', act.next, 'btn grow', { 'data-testid': 'next' }) : null,
    ),
  );
}

export function pausePanel(act: { resume(): void; restart(): void; options(): void; quit(): void }): HTMLElement {
  return h(
    'div',
    { class: 'panel modal col', 'data-testid': 'pause-menu' },
    h('h2', { class: 'center row' }, 'Pause'),
    button([volant('fixe'), VERBE_REPRISE], act.resume, 'btn big', { 'data-testid': 'resume-game' }),
    button([svg(ICONS.restart), 'Recommencer le niveau'], act.restart, 'btn ghost'),
    button([svg(ICONS.gear), 'Options'], act.options, 'btn ghost'),
    button([svg(ICONS.home), 'Sauvegarder et quitter'], act.quit, 'btn ghost', { 'data-testid': 'quit' }),
  );
}
