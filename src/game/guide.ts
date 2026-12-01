import { isWaterKind, tileCenter, type Board } from '../core/grid';
import type { TowerId } from '../core/types';
import { TOWERS, towerLevel } from '../data/towers';
import type { Phase } from '../sim/state';

/**
 * Premier geste guidé : le premier niveau sert de tutoriel.
 * Module pur : à partir de ce que voit le joueur, il dit quoi désigner (un quai, puis une tour),
 * sans rien savoir de l'affichage. La main fantôme et l'éclairage sont dans ui/coach.ts.
 */

/** Tour proposée au débutant : la moins chère, qui touche nageurs et volants. */
export const GUIDE_TOWER: TowerId = 'harpon';

export type GuideStepId = 'quai' | 'tour' | 'batir';

export type GuideTarget = { kind: 'tile'; tile: number } | { kind: 'card'; tower: TowerId };

export interface GuideStep {
  id: GuideStepId;
  target: GuideTarget;
  text: string;
}

/** Ce que le guide a besoin de savoir de la partie et du tiroir ouvert. */
export interface GuideView {
  /** Premier niveau, joueur jamais guidé. */
  enabled: boolean;
  phase: Phase;
  towers: number;
  /** Tiroir ouvert en bas de l'écran. */
  tray: 'none' | 'build' | 'tower';
  /** Tour déjà touchée une fois dans le tiroir (aperçu de portée affiché). */
  chosen: TowerId | null;
}

/** Le premier geste est fait : une tour est bâtie, ou la vague est partie. Le guide ne revient plus. */
export function guideDone(v: Pick<GuideView, 'phase' | 'towers'>): boolean {
  return v.towers > 0 || v.phase !== 'prep';
}

/**
 * Quai conseillé pour la première tour : celui qui couvre le plus de canal avec la tour du guide,
 * et à égalité le plus proche d'une écluse (là où la Vase passe quel que soit l'aiguillage).
 */
export function guideTile(board: Board): number {
  const range = towerLevel(GUIDE_TOWER, 1).range;
  const water: number[] = [];
  const gates: number[] = [];
  board.kinds.forEach((k, i) => {
    if (isWaterKind(k)) water.push(i);
    if (k === 'gate') gates.push(i);
  });
  const dist = (a: number, b: number): number => {
    const p = tileCenter(board, a);
    const q = tileCenter(board, b);
    return Math.hypot(p.x - q.x, p.y - q.y);
  };
  let best = -1;
  let bestCover = -1;
  let bestGate = Infinity;
  board.kinds.forEach((k, i) => {
    if (k !== 'land') return;
    const cover = water.filter((w) => dist(i, w) <= range).length;
    const gate = gates.reduce((m, g) => Math.min(m, dist(i, g)), Infinity);
    if (cover > bestCover || (cover === bestCover && gate < bestGate)) {
      best = i;
      bestCover = cover;
      bestGate = gate;
    }
  });
  return best;
}

/** Quoi désigner maintenant, ou null s'il n'y a rien à montrer. */
export function guideStep(v: GuideView, tile: number): GuideStep | null {
  if (!v.enabled || guideDone(v) || v.tray === 'tower') return null;
  if (v.tray === 'none') {
    if (tile < 0) return null;
    return { id: 'quai', target: { kind: 'tile', tile }, text: 'Touchez ce quai pour y bâtir votre première tour.' };
  }
  if (v.chosen === null) {
    return { id: 'tour', target: { kind: 'card', tower: GUIDE_TOWER }, text: `Touchez la ${TOWERS[GUIDE_TOWER].name} pour voir sa portée.` };
  }
  return { id: 'batir', target: { kind: 'card', tower: v.chosen }, text: 'Touchez-la encore pour la bâtir.' };
}

/** Consigne qui suit le premier geste : tant que la première vague n'est pas lancée. */
export const AFTER_GUIDE_HINT = 'Lancez la vague. Une roue dentée aiguille l’écluse.';
