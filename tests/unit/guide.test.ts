import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/data/levels';
import { TOWERS, towerLevel } from '../../src/data/towers';
import { AFTER_GUIDE_HINT, GUIDE_TOWER, guideDone, guideStep, guideTile, type GuideView } from '../../src/game/guide';
import { canBuild } from '../../src/sim/commands';
import { mainAction } from '../../src/meta/home';
import { emptyProgress, recordWin } from '../../src/meta/progression';
import { must, world } from './helpers';

const view = (over: Partial<GuideView> = {}): GuideView => ({ enabled: true, phase: 'prep', towers: 0, tray: 'none', chosen: null, ...over });

describe('guide du premier geste', () => {
  it('désigne d’abord un quai, puis la tour, puis la même tour pour bâtir', () => {
    const a = guideStep(view(), 21);
    expect(a?.id).toBe('quai');
    expect(a?.target).toEqual({ kind: 'tile', tile: 21 });
    const b = guideStep(view({ tray: 'build' }), 21);
    expect(b?.id).toBe('tour');
    expect(b?.target).toEqual({ kind: 'card', tower: GUIDE_TOWER });
    expect(b?.text).toContain(TOWERS[GUIDE_TOWER].name);
    const c = guideStep(view({ tray: 'build', chosen: GUIDE_TOWER }), 21);
    expect(c?.id).toBe('batir');
    expect(c?.target).toEqual({ kind: 'card', tower: GUIDE_TOWER });
  });

  it('suit le joueur s’il choisit une autre tour', () => {
    expect(guideStep(view({ tray: 'build', chosen: 'moulin' }), 21)?.target).toEqual({ kind: 'card', tower: 'moulin' });
  });

  it('se tait une fois le premier geste fait, et ne revient pas', () => {
    expect(guideDone({ phase: 'prep', towers: 0 })).toBe(false);
    expect(guideDone({ phase: 'prep', towers: 1 })).toBe(true);
    expect(guideDone({ phase: 'wave', towers: 0 })).toBe(true);
    expect(guideStep(view({ towers: 1 }), 21)).toBeNull();
    expect(guideStep(view({ phase: 'wave' }), 21)).toBeNull();
    expect(guideStep(view({ phase: 'between', tray: 'build' }), 21)).toBeNull();
  });

  it('ne montre rien à un joueur déjà guidé, ni sur la fiche d’une tour, ni sans quai', () => {
    expect(guideStep(view({ enabled: false }), 21)).toBeNull();
    expect(guideStep(view({ tray: 'tower' }), 21)).toBeNull();
    expect(guideStep(view(), -1)).toBeNull();
  });

  it('chaque consigne est une phrase courte en français', () => {
    const steps = [guideStep(view(), 21), guideStep(view({ tray: 'build' }), 21), guideStep(view({ tray: 'build', chosen: 'harpon' }), 21)];
    for (const s of steps) {
      expect(s?.text.length).toBeGreaterThan(10);
      expect(s?.text.length).toBeLessThanOrEqual(60);
      expect(s?.text.endsWith('.')).toBe(true);
    }
    expect(AFTER_GUIDE_HINT.length).toBeLessThanOrEqual(60);
  });

  it('la tour du guide est la moins chère et touche tout le monde', () => {
    const cheapest = Math.min(...Object.values(TOWERS).map((t) => t.levels[0].cost));
    expect(TOWERS[GUIDE_TOWER].levels[0].cost).toBe(cheapest);
    expect(TOWERS[GUIDE_TOWER].air && TOWERS[GUIDE_TOWER].ground).toBe(true);
  });

  it('le quai conseillé est constructible, payable, et couvre l’écluse du premier niveau', () => {
    const w = world('joncs');
    const tile = guideTile(w.board);
    expect(w.board.kinds[tile]).toBe('land');
    expect(canBuild(w, tile)).toBe(true);
    expect(w.state.gold).toBeGreaterThanOrEqual(TOWERS[GUIDE_TOWER].levels[0].cost);
    const range = towerLevel(GUIDE_TOWER, 1).range;
    const cx = (tile % w.board.w) + 0.5;
    const cy = Math.floor(tile / w.board.w) + 0.5;
    const gates = w.board.kinds.flatMap((k, i) => (k === 'gate' ? [i] : []));
    for (const g of gates) expect(Math.hypot((g % w.board.w) + 0.5 - cx, Math.floor(g / w.board.w) + 0.5 - cy)).toBeLessThanOrEqual(range);
    must(w, { type: 'build', tile, tower: GUIDE_TOWER });
    expect(guideDone({ phase: w.state.phase, towers: w.state.towers.length })).toBe(true);
  });

  it('trouve un quai sur toutes les cartes', () => {
    for (const l of LEVELS) {
      const w = world(l.id);
      expect(w.board.kinds[guideTile(w.board)], l.id).toBe('land');
    }
  });
});

describe('accueil : une seule action principale', () => {
  it('nouveau joueur : « Niveau 1 »', () => {
    const a = mainAction({ run: null, progress: emptyProgress() });
    expect(a).toMatchObject({ kind: 'level', label: 'Niveau 1', levelId: 'joncs', detail: LEVELS[0]?.name });
  });

  it('propose le premier niveau pas encore gagné', () => {
    const p = emptyProgress();
    recordWin(p, 'joncs', 20, 20, false);
    recordWin(p, 'jardins', 3, 20, false);
    expect(mainAction({ run: null, progress: p })).toMatchObject({ kind: 'level', label: 'Niveau 3', levelId: 'roselieres' });
  });

  it('une partie en cours passe devant : « Reprendre »', () => {
    const w = world('jardins');
    const a = mainAction({ run: { savedAt: 1, state: w.state }, progress: emptyProgress() });
    expect(a).toMatchObject({ kind: 'resume', label: 'Reprendre', levelId: 'jardins', detail: 'Les Jardins flottants' });
  });

  it('campagne finie : la Grande Crue et son record', () => {
    const p = emptyProgress();
    for (const l of LEVELS) recordWin(p, l.id, 20, 20, false);
    expect(mainAction({ run: null, progress: p })).toMatchObject({ kind: 'endless', label: 'La Grande Crue', detail: 'Mode infini' });
    p.endlessBest = 12;
    expect(mainAction({ run: null, progress: p }).detail).toBe('Record : 12 vagues');
  });
});
