import { describe, expect, it } from 'vitest';
import { parseBoard } from '../../src/core/grid';
import { MAPS } from '../../src/data/maps';
import { canalExits, dimAt, distToBoard, MAX_DIM, MIN_DIM, sideCanalCols, surroundPlan, veilGrid } from '../../src/render/surround';

const board = parseBoard(MAPS.joncs ?? []);

describe('abords de la carte', () => {
  it('mesure la distance au plateau en cases', () => {
    expect(distToBoard(board, 0, 0)).toBe(0);
    expect(distToBoard(board, -1, 3)).toBe(1);
    expect(distToBoard(board, board.w + 2, -4)).toBe(4);
  });

  it('prolonge le canal de la source vers le haut et celui du bassin vers le bas', () => {
    const exits = canalExits(board);
    expect(exits.some((e) => e.dy === -1)).toBe(true);
    expect(exits.some((e) => e.dy === 1)).toBe(true);
    const ts = 50;
    const plan = surroundPlan(board, { ts, ox: 0, oy: 3 * ts, width: board.w * ts, height: (board.h + 6) * ts });
    const up = exits.find((e) => e.dy === -1)!;
    const above = plan.filter((c) => c.col === up.col && c.row < 0);
    expect(above).toHaveLength(3);
    expect(above.every((c) => c.kind === 'canal')).toBe(true);
    // Le canal est bordé de quais, jamais d'un bâtiment.
    expect(plan.find((c) => c.col === up.col - 1 && c.row === -1)?.kind).toBe('pave');
  });

  it('couvre tout l’écran hors plateau, sans jamais recouvrir le plateau', () => {
    const ts = 40;
    const f = { ts, ox: 460, oy: 80, width: 1280, height: 720 };
    const plan = surroundPlan(board, f);
    for (const c of plan) expect(distToBoard(board, c.col, c.row)).toBeGreaterThan(0);
    const cols = Math.ceil((f.width - f.ox) / ts) - Math.floor(-f.ox / ts);
    const rows = Math.ceil((f.height - f.oy) / ts) - Math.floor(-f.oy / ts);
    expect(plan.length).toBe(cols * rows - board.w * board.h);
  });

  it('sur écran large : des canaux de quartier, des bâtiments et des quais, dans un voile qui s’assombrit', () => {
    const ts = 60;
    const plan = surroundPlan(board, { ts, ox: 400, oy: 60, width: 1280, height: 720 });
    for (const col of sideCanalCols(board)) expect(plan.filter((c) => c.col === col).every((c) => c.kind === 'canal')).toBe(true);
    const built = plan.filter((c) => c.kind === 'built').length / plan.length;
    expect(built).toBeGreaterThan(0.2);
    expect(built).toBeLessThan(0.6);
    for (const c of plan) {
      expect(c.dim).toBeGreaterThanOrEqual(MIN_DIM);
      expect(c.dim).toBeLessThanOrEqual(MAX_DIM);
    }
    const near = plan.find((c) => distToBoard(board, c.col, c.row) === 1)!;
    const far = plan.find((c) => distToBoard(board, c.col, c.row) === 6)!;
    expect(far.dim).toBeGreaterThan(near.dim);
  });

  it('écran exactement à la taille du plateau : rien à peindre autour', () => {
    expect(surroundPlan(board, { ts: 40, ox: 0, oy: 0, width: board.w * 40, height: board.h * 40 })).toHaveLength(0);
  });
});

describe('voile des abords', () => {
  it('une valeur par case visible, croissante en s’éloignant, bornée', () => {
    const ts = 40;
    const f = { ts, ox: 460, oy: 80, width: 1280, height: 720 };
    const v = veilGrid(board, f);
    expect(v.alpha).toHaveLength(v.cols * v.rows);
    expect(v.cols * ts).toBeGreaterThanOrEqual(f.width);
    expect(Math.min(...v.alpha)).toBe(MIN_DIM);
    expect(Math.max(...v.alpha)).toBeLessThanOrEqual(MAX_DIM);
    expect(dimAt(5)).toBeGreaterThan(dimAt(1));
    expect(dimAt(99)).toBe(MAX_DIM);
  });
});
