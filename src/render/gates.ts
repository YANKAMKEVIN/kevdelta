import { isGateOpen, isWaterKind, type Board } from '../core/grid';
import type { SimState } from '../sim/state';
import { GATE_COOLDOWN } from '../sim/state';
import { BRASS, BRASS_DARK, EYE, OAK, OAK_DARK, rgba, roundRect } from './canvas';

/** Couleur de repère de chaque écluse (les deux vannes liées portent la même). */
export const PAIR_COLORS = ['#ffbf47', '#5fd6e6', '#ff7aa8', '#b89cff'] as const;

/**
 * Signe gravé au moyeu de la roue dentée : chaque écluse a le sien,
 * pour reconnaître les deux vannes liées sans compter sur la couleur.
 */
export const PAIR_GLYPHS = ['rond', 'carre', 'triangle', 'croix'] as const;
export type PairGlyph = (typeof PAIR_GLYPHS)[number];

export function pairGlyph(pair: number): PairGlyph {
  return PAIR_GLYPHS[pair % PAIR_GLYPHS.length] ?? 'rond';
}

export function pairColor(pair: number): string {
  return PAIR_COLORS[pair % PAIR_COLORS.length] ?? '#ffbf47';
}

/** Le courant traverse-t-il la vanne horizontalement ? */
export function gateHorizontalFlow(board: Board, i: number): boolean {
  const c = i % board.w;
  const left = c > 0 && isWaterKind(board.kinds[i - 1]);
  const right = c < board.w - 1 && isWaterKind(board.kinds[i + 1]);
  return left && right;
}

export function drawGates(g: CanvasRenderingContext2D, board: Board, s: SimState, ts: number, ox: number, oy: number, t: number, anim: number[]): void {
  for (let i = 0; i < board.kinds.length; i++) {
    if (board.kinds[i] !== 'gate') continue;
    const pair = board.gatePair[i] ?? 0;
    const open = isGateOpen(board, s.gates, i);
    // anim : 0 = fermée, 1 = ouverte (interpolée pour l'animation du panneau).
    const key = i;
    const target = open ? 1 : 0;
    const cur = anim[key] ?? target;
    anim[key] = cur + (target - cur) * 0.25;
    const lift = anim[key] ?? target;
    const x = ox + (i % board.w) * ts;
    const y = oy + Math.floor(i / board.w) * ts;
    const horiz = gateHorizontalFlow(board, i);
    g.save();
    g.translate(x + ts / 2, y + ts / 2);
    if (horiz) g.rotate(Math.PI / 2);
    // Le courant va maintenant de haut en bas ; la vanne est une barre horizontale.
    const pier = ts * 0.24;
    const span = ts - pier * 2 + 4;
    // Panneau de chêne : en travers du canal quand il est fermé, relevé (vu en biais) quand il est ouvert.
    const h = ts * (0.1 + 0.22 * (1 - lift));
    const py = -ts * 0.3 * lift;
    if (lift < 0.25) {
      for (let k = 0; k < 6; k++) {
        const fx = -span / 2 + ((k + 0.5) / 6) * span;
        const fy = -h / 2 - ts * 0.07 - Math.abs(Math.sin(t * 5 + k)) * ts * 0.04;
        g.fillStyle = 'rgba(235,250,248,0.6)';
        g.beginPath();
        g.arc(fx, fy, ts * 0.04, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(-span / 2 + 3, py - h / 2 + 4, span, h);
    const grd = g.createLinearGradient(0, py - h / 2, 0, py + h / 2);
    grd.addColorStop(0, lift > 0.5 ? '#a57447' : OAK);
    grd.addColorStop(1, OAK_DARK);
    g.fillStyle = grd;
    g.fillRect(-span / 2, py - h / 2, span, h);
    g.strokeStyle = '#2e1b0c';
    g.lineWidth = 1;
    g.strokeRect(-span / 2, py - h / 2, span, h);
    g.fillStyle = BRASS;
    for (const bx of [-0.33, 0, 0.33]) g.fillRect(bx * span - 2, py - h / 2, 4, h);
    for (const sx of [-1, 1]) {
      const cx = sx * (ts / 2 - pier / 2);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(cx - pier / 2 + 2, -pier / 2 + 3, pier, pier * 1.2);
      const sg = g.createLinearGradient(cx - pier / 2, 0, cx + pier / 2, 0);
      sg.addColorStop(0, '#efe2c2');
      sg.addColorStop(1, '#b9a47c');
      g.fillStyle = sg;
      roundRect(g, cx - pier / 2, -pier * 0.6, pier, pier * 1.2, ts * 0.04);
      g.fill();
      g.strokeStyle = '#7d6a48';
      g.lineWidth = 1;
      g.stroke();
      // Chaînes de levage.
      g.strokeStyle = BRASS_DARK;
      g.lineWidth = Math.max(1, ts * 0.025);
      g.beginPath();
      g.moveTo(cx - sx * pier * 0.3, -pier * 0.2);
      g.lineTo(sx * span * 0.42, py);
      g.stroke();
    }
    g.restore();
    // Repère de l'écluse : roue dentée colorée sur la pile gauche (non tournée).
    const gemX = horiz ? x + ts / 2 : x + ts * 0.12;
    const gemY = horiz ? y + ts * 0.12 : y + ts / 2;
    drawCog(g, gemX, gemY, ts * 0.19, pairColor(pair), t * (s.gateCd[pair] ? 4 : 0.4), pairGlyph(pair));
    const jam = s.gateJam[pair] ?? 0;
    const cd = s.gateCd[pair] ?? 0;
    if (jam > 0) {
      g.strokeStyle = EYE;
      g.lineWidth = Math.max(1.5, ts * 0.04);
      g.setLineDash([ts * 0.05, ts * 0.04]);
      g.beginPath();
      g.arc(gemX, gemY, ts * 0.24, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    } else if (cd > 0) {
      g.strokeStyle = rgba('#ffffff', 0.85);
      g.lineWidth = Math.max(1.5, ts * 0.035);
      g.beginPath();
      g.arc(gemX, gemY, ts * 0.24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cd / (GATE_COOLDOWN * s.mods.gateCooldown)));
      g.stroke();
    }
  }
}

export function drawCog(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, angle: number, glyph: PairGlyph = 'rond'): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.arc(1.5, 2, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const rr = k % 2 ? r : r * 0.78;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(40,25,10,0.7)';
  g.lineWidth = 1;
  g.stroke();
  g.restore();
  // Le signe reste droit pendant que la roue tourne.
  g.save();
  g.translate(x, y);
  g.fillStyle = '#2a2018';
  g.beginPath();
  if (glyph === 'carre') g.rect(-r * 0.38, -r * 0.38, r * 0.76, r * 0.76);
  else if (glyph === 'triangle') {
    g.moveTo(0, -r * 0.52);
    g.lineTo(r * 0.5, r * 0.36);
    g.lineTo(-r * 0.5, r * 0.36);
    g.closePath();
  } else if (glyph === 'croix') {
    g.rect(-r * 0.52, -r * 0.16, r * 1.04, r * 0.32);
    g.rect(-r * 0.16, -r * 0.52, r * 0.32, r * 1.04);
  } else g.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
