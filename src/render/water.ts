import { bestNeighbor, isWaterKind, type Board } from '../core/grid';
import type { DistrictDef } from '../data/districts';
import { hash01, makeCanvas, rgba } from './canvas';

/** Fond de l'eau pré-rendu (dégradé, reflets et caustiques). */
export function renderWaterBase(board: Board, d: DistrictDef, ts: number, dpr: number): HTMLCanvasElement {
  const { c, g } = makeCanvas(board.w * ts * dpr, board.h * ts * dpr);
  g.scale(dpr, dpr);
  const W = board.w * ts;
  const H = board.h * ts;
  const grd = g.createLinearGradient(0, 0, W * 0.3, H);
  grd.addColorStop(0, d.palette.waterLight);
  grd.addColorStop(1, d.palette.waterDeep);
  for (let i = 0; i < board.kinds.length; i++) {
    if (!isWaterKind(board.kinds[i])) continue;
    const x = (i % board.w) * ts;
    const y = Math.floor(i / board.w) * ts;
    g.fillStyle = grd;
    g.fillRect(x - 0.5, y - 0.5, ts + 1, ts + 1);
    for (let k = 0; k < 5; k++) {
      const px = x + hash01(i, 300 + k) * ts;
      const py = y + hash01(i, 320 + k) * ts;
      const r = ts * (0.12 + hash01(i, 340 + k) * 0.18);
      const rg = g.createRadialGradient(px, py, 0, px, py, r);
      rg.addColorStop(0, rgba('#bff3ea', 0.1));
      rg.addColorStop(1, rgba('#bff3ea', 0));
      g.fillStyle = rg;
      g.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  // Lueur ambrée du Grand Bassin.
  for (const b of board.basins) {
    const x = (b % board.w) * ts + ts / 2;
    const y = Math.floor(b / board.w) * ts + ts * 0.55;
    const rg = g.createRadialGradient(x, y, 0, x, y, ts * 0.45);
    rg.addColorStop(0, rgba('#ffd27a', 0.75));
    rg.addColorStop(1, rgba('#ffd27a', 0));
    g.fillStyle = rg;
    g.fillRect(x - ts, y - ts, ts * 2, ts * 2);
  }
  return c;
}

export interface FlowVec {
  tile: number;
  dx: number;
  dy: number;
  seed: number;
}

/** Direction du courant sur chaque case d'eau, d'après le champ de distance courant. */
export function computeFlow(board: Board, gates: readonly number[], field: readonly number[]): FlowVec[] {
  const out: FlowVec[] = [];
  for (let i = 0; i < board.kinds.length; i++) {
    if (!isWaterKind(board.kinds[i]) || board.kinds[i] === 'basin') continue;
    const nb = bestNeighbor(board, gates, field, i, false, -1);
    if (nb < 0) {
      out.push({ tile: i, dx: 0, dy: 0, seed: hash01(i, 77) });
      continue;
    }
    out.push({ tile: i, dx: (nb % board.w) - (i % board.w), dy: Math.floor(nb / board.w) - Math.floor(i / board.w), seed: hash01(i, 77) });
  }
  return out;
}

/** Traits de courant animés (deux par case). */
export function drawFlow(g: CanvasRenderingContext2D, board: Board, flow: readonly FlowVec[], ts: number, ox: number, oy: number, t: number): void {
  g.lineCap = 'round';
  g.lineWidth = Math.max(1, ts * 0.035);
  for (const f of flow) {
    const cx = ox + ((f.tile % board.w) + 0.5) * ts;
    const cy = oy + (Math.floor(f.tile / board.w) + 0.5) * ts;
    if (f.dx === 0 && f.dy === 0) continue;
    for (let k = 0; k < 2; k++) {
      const phase = (t * 0.55 + f.seed + k * 0.5) % 1;
      const along = (phase - 0.5) * ts;
      const side = (k === 0 ? -0.2 : 0.18) * ts;
      const px = cx + f.dx * along - f.dy * side;
      const py = cy + f.dy * along + f.dx * side;
      const a = Math.sin(phase * Math.PI) * 0.28;
      g.strokeStyle = `rgba(225,250,245,${a.toFixed(3)})`;
      g.beginPath();
      g.moveTo(px - f.dx * ts * 0.12, py - f.dy * ts * 0.12);
      g.lineTo(px + f.dx * ts * 0.12, py + f.dy * ts * 0.12);
      g.stroke();
    }
  }
}
