import type { Board } from '../core/grid';
import type { DistrictDef } from '../data/districts';
import { hash01, makeCanvas, rgba, shade } from './canvas';
import { drawFiller, drawPavement } from './ground';

/**
 * Les abords de la carte (version 1.5) : sur un écran plus large ou plus haut que le plateau, Verlune
 * continue tout autour au lieu d'un grand vide bleu nuit. Les canaux d'arrivée et du Grand Bassin
 * sortent du plateau, les quais et les toits se prolongent, puis s'enfoncent dans la pénombre pour
 * que le plateau reste la seule zone de jeu. Le plan est une fonction pure, testée dans
 * tests/unit/surround.test.ts.
 */

export type SurroundKind = 'canal' | 'pave' | 'built';

export interface SurroundCell {
  col: number;
  row: number;
  kind: SurroundKind;
  /** Voile sombre posé sur la case (0 au bord du plateau, jusqu'à MAX_DIM au loin). */
  dim: number;
}

export interface Frame {
  ts: number;
  ox: number;
  oy: number;
  width: number;
  height: number;
}

export const MIN_DIM = 0.28;
export const MAX_DIM = 0.82;
const DIM_STEP = 0.11;
/** Largeur du fondu vers la pénombre, en cases. */
export const FADE_CELLS = 3;

/** Distance (en cases, de Tchebychev) entre une case et le plateau. */
export function distToBoard(board: Board, col: number, row: number): number {
  const dx = col < 0 ? -col : col >= board.w ? col - board.w + 1 : 0;
  const dy = row < 0 ? -row : row >= board.h ? row - board.h + 1 : 0;
  return Math.max(dx, dy);
}

/** Colonnes ou rangées par lesquelles un canal (source, bassin) sort du plateau, avec sa direction. */
export function canalExits(board: Board): { col: number; row: number; dx: number; dy: number }[] {
  const out: { col: number; row: number; dx: number; dy: number }[] = [];
  for (const i of [...board.sources, ...board.basins]) {
    const col = i % board.w;
    const row = Math.floor(i / board.w);
    if (row === 0) out.push({ col, row, dx: 0, dy: -1 });
    else if (row === board.h - 1) out.push({ col, row, dx: 0, dy: 1 });
    else if (col === 0) out.push({ col, row, dx: -1, dy: 0 });
    else if (col === board.w - 1) out.push({ col, row, dx: 1, dy: 0 });
  }
  return out;
}

/** Canaux de quartier parallèles au plateau, de part et d'autre (visibles sur les écrans larges). */
export function sideCanalCols(board: Board): number[] {
  return [-SIDE_GAP - 1, board.w + SIDE_GAP];
}
const SIDE_GAP = 3;

function isCanal(board: Board, exits: ReturnType<typeof canalExits>, col: number, row: number): boolean {
  if (sideCanalCols(board).includes(col)) return true;
  return exits.some((e) =>
    e.dy !== 0 ? col === e.col && (e.dy < 0 ? row < 0 : row >= board.h) : row === e.row && (e.dx < 0 ? col < 0 : col >= board.w),
  );
}

/** Toutes les cases visibles autour du plateau, avec leur nature et leur voile. */
export function surroundPlan(board: Board, f: Frame): SurroundCell[] {
  const c0 = Math.floor(-f.ox / f.ts);
  const c1 = Math.ceil((f.width - f.ox) / f.ts);
  const r0 = Math.floor(-f.oy / f.ts);
  const r1 = Math.ceil((f.height - f.oy) / f.ts);
  const exits = canalExits(board);
  const out: SurroundCell[] = [];
  for (let row = r0; row < r1; row++) {
    for (let col = c0; col < c1; col++) {
      const d = distToBoard(board, col, row);
      if (d === 0) continue;
      const dim = Math.min(MAX_DIM, MIN_DIM + (d - 1) * DIM_STEP);
      let kind: SurroundKind;
      if (isCanal(board, exits, col, row)) kind = 'canal';
      else if (isCanal(board, exits, col - 1, row) || isCanal(board, exits, col + 1, row) || isCanal(board, exits, col, row - 1) || isCanal(board, exits, col, row + 1)) kind = 'pave';
      else kind = hash01(seedOf(col, row), 9) < 0.42 ? 'built' : 'pave';
      out.push({ col, row, kind, dim });
    }
  }
  return out;
}

export function seedOf(col: number, row: number): number {
  return (col + 512) * 4099 + (row + 512);
}

/** Peint les abords dans une toile de la taille de l'écran (le plateau est dessiné par-dessus). */
export function renderSurround(board: Board, d: DistrictDef, f: Frame, dpr: number): HTMLCanvasElement {
  const { c, g } = makeCanvas(f.width * dpr, f.height * dpr);
  g.scale(dpr, dpr);
  const { ts } = f;
  const cells = surroundPlan(board, f);
  const X = (col: number) => f.ox + col * ts;
  const Y = (row: number) => f.oy + row * ts;
  for (const cell of cells) {
    const x = X(cell.col);
    const y = Y(cell.row);
    if (cell.kind === 'canal') {
      const grd = g.createLinearGradient(x, y, x + ts * 0.3, y + ts);
      grd.addColorStop(0, d.palette.waterLight);
      grd.addColorStop(1, d.palette.waterDeep);
      g.fillStyle = grd;
      g.fillRect(x - 0.5, y - 0.5, ts + 1, ts + 1);
      // Reflets en travers du courant.
      g.fillStyle = rgba('#bff3ea', 0.14);
      for (let k = 0; k < 3; k++) g.fillRect(x + ts * (0.2 + hash01(seedOf(cell.col, cell.row), k) * 0.5), y + ts * (0.15 + k * 0.3), ts * 0.2, 1.5);
    } else drawPavement(g, x, y, ts, 0, d);
  }
  // Margelles des canaux prolongés.
  for (const cell of cells) {
    if (cell.kind !== 'canal') continue;
    const x = X(cell.col);
    const y = Y(cell.row);
    const band = ts * 0.13;
    g.fillStyle = shade(d.palette.stone, 0.12);
    const vertical = (cell.col >= 0 && cell.col < board.w) || sideCanalCols(board).includes(cell.col);
    if (vertical) {
      g.fillRect(x - band, y, band, ts);
      g.fillRect(x + ts, y, band, ts);
    } else {
      g.fillRect(x, y - band, ts, band);
      g.fillRect(x, y + ts, ts, band);
    }
  }
  for (const cell of cells) if (cell.kind === 'built') drawFiller(g, X(cell.col), Y(cell.row), ts, seedOf(cell.col, cell.row), d);
  // Pénombre : plus on s'éloigne du plateau, plus la ville s'efface (fondu continu, sans marches).
  const night = d.id === 'docks' ? '#040e1a' : '#071a2c';
  const mw = board.w * ts;
  const mh = board.h * ts;
  const veil = makeCanvas(f.width * dpr, f.height * dpr);
  veil.g.scale(dpr, dpr);
  veil.g.fillStyle = rgba(night, MAX_DIM);
  veil.g.fillRect(0, 0, f.width, f.height);
  veil.g.globalCompositeOperation = 'destination-out';
  // L'ombre floue d'un rectangle hors champ, décalée sur le plateau, creuse le voile en douceur.
  const far = f.width + f.height + 1000;
  veil.g.shadowColor = `rgba(0,0,0,${(1 - MIN_DIM / MAX_DIM).toFixed(3)})`;
  veil.g.shadowBlur = ts * FADE_CELLS * dpr;
  veil.g.shadowOffsetX = far * dpr;
  veil.g.fillStyle = '#000';
  veil.g.fillRect(f.ox - ts * 0.6 - far, f.oy - ts * 0.6, mw + ts * 1.2, mh + ts * 1.2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(veil.c, 0, 0);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Ombre portée du plateau sur les abords.
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = ts * 0.6;
  g.fillStyle = '#000';
  g.fillRect(f.ox, f.oy, mw, mh);
  g.restore();
  return c;
}
