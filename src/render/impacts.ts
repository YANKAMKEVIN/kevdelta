import type { TowerId } from '../core/types';
import type { SimEvent } from '../sim/state';

/**
 * Les coups qui portent (version 1.6) : chaque tour a sa propre marque d'impact, dessinée à l'encre
 * comme le reste du plan, au lieu de quatre points identiques.
 * - Harponnière : étoile d'or à quatre branches qui claque et tourne.
 * - Héron : éclair bleu en losange et étincelles qui filent.
 * - Filet : maille de corde qui s'ouvre et retombe sur la cible.
 * - Chaudière : couronne de vapeur qui gonfle jusqu'au rayon d'éclaboussure.
 * - Roue à aubes : deux vagues d'écume qui s'éloignent.
 * Les calculs sont des fonctions pures, testées dans tests/unit/impacts.test.ts.
 */

export interface Impact {
  kind: TowerId;
  x: number;
  y: number;
  /** Rayon en cases (éclaboussure, onde de la roue) ; 0 pour un coup simple. */
  r: number;
  age: number;
  /** Rotation propre, pour que deux coups voisins ne se superposent pas à l'identique. */
  rot: number;
}

/** Durée de chaque marque (s) : courte pour les tirs rapides, plus longue pour les zones. */
export const IMPACT_LIFE: Readonly<Record<TowerId, number>> = {
  harpon: 0.26,
  heron: 0.3,
  filet: 0.5,
  chaudiere: 0.55,
  moulin: 0.65,
};

/** Nombre maximal de marques à l'écran (perf mobile). */
export const MAX_IMPACTS = 90;

/** Traduit les événements de la simulation en marques d'impact (pur). */
export function impactsFrom(events: readonly SimEvent[], seed = 0): Impact[] {
  const out: Impact[] = [];
  let k = seed;
  for (const e of events) {
    const rot = ((k++ * 2.399963) % (Math.PI * 2)) - Math.PI;
    if (e.type === 'hit') out.push({ kind: e.kind, x: e.x, y: e.y, r: 0, age: 0, rot });
    else if (e.type === 'splash') out.push({ kind: 'chaudiere', x: e.x, y: e.y, r: e.r, age: 0, rot });
    else if (e.type === 'pulse') out.push({ kind: 'moulin', x: e.x, y: e.y, r: e.r, age: 0, rot });
  }
  return out;
}

/** Fait vieillir les marques et garde les plus récentes sous le plafond. */
export function ageImpacts(list: Impact[], dt: number): Impact[] {
  const alive = list.filter((i) => (i.age += dt) < IMPACT_LIFE[i.kind]);
  return alive.length > MAX_IMPACTS ? alive.slice(alive.length - MAX_IMPACTS) : alive;
}

/** Courbe d'une marque : taille (jaillit puis se pose) et opacité (pleine, puis s'efface). */
export function impactCurve(kind: TowerId, age: number): { scale: number; alpha: number } {
  const t = Math.max(0, Math.min(1, age / IMPACT_LIFE[kind]));
  const ease = 1 - (1 - t) ** 3;
  if (kind === 'chaudiere' || kind === 'moulin') return { scale: 0.25 + 0.75 * ease, alpha: 1 - t * t };
  if (kind === 'filet') return { scale: t < 0.35 ? 0.4 + (t / 0.35) * 0.75 : 1.15 - (t - 0.35) * 0.25, alpha: t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4 };
  // Coups simples : claquent à ×1,35 puis retombent.
  return { scale: t < 0.3 ? 0.5 + (t / 0.3) * 0.85 : 1.35 - (t - 0.3) * 0.5, alpha: t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55 };
}

const INK = '#16283c';

/** Points d'une étoile à `n` branches (pour l'éclat du harpon). */
export function starPoints(cx: number, cy: number, outer: number, inner: number, n: number, rot: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const r = i % 2 === 0 ? outer : inner;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function poly(g: CanvasRenderingContext2D, pts: [number, number][]): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.closePath();
}

/** Dessine les marques ; `ts` = taille d'une case en px, (ox, oy) = origine du plateau. */
export function drawImpacts(g: CanvasRenderingContext2D, list: readonly Impact[], ts: number, ox: number, oy: number): void {
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const i of list) {
    const { scale, alpha } = impactCurve(i.kind, i.age);
    if (alpha <= 0) continue;
    const x = ox + i.x * ts;
    const y = oy + i.y * ts;
    g.globalAlpha = alpha;
    if (i.kind === 'harpon') {
      const s = ts * 0.42 * scale;
      const pts = starPoints(x, y, s, s * 0.32, 4, i.rot + i.age * 5);
      poly(g, pts);
      g.fillStyle = '#ffcf4a';
      g.strokeStyle = INK;
      g.lineWidth = Math.max(1.5, ts * 0.05);
      g.stroke();
      g.fill();
      g.fillStyle = '#fffbe8';
      g.beginPath();
      g.arc(x, y, s * 0.22, 0, Math.PI * 2);
      g.fill();
    } else if (i.kind === 'heron') {
      const s = ts * 0.36 * scale;
      poly(g, starPoints(x, y, s, s * 0.38, 8, i.rot));
      g.fillStyle = '#8fe8ff';
      g.strokeStyle = INK;
      g.lineWidth = Math.max(1.5, ts * 0.045);
      g.stroke();
      g.fill();
      g.strokeStyle = '#e9fcff';
      g.lineWidth = Math.max(1, ts * 0.035);
      for (let k = 0; k < 6; k++) {
        const a = i.rot + (k * Math.PI) / 3;
        const r1 = s * 1.1;
        const r2 = s * (1.5 + 0.6 * scale);
        g.beginPath();
        g.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
        g.stroke();
      }
    } else if (i.kind === 'filet') {
      const r = ts * 0.42 * scale;
      g.save();
      g.translate(x, y);
      g.rotate(i.rot * 0.25);
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      for (const f of [-0.5, 0, 0.5]) {
        const c = Math.sqrt(1 - f * f) * r;
        g.moveTo(f * r, -c);
        g.lineTo(f * r, c);
        g.moveTo(-c, f * r);
        g.lineTo(c, f * r);
      }
      g.strokeStyle = INK;
      g.lineWidth = Math.max(2, ts * 0.07);
      g.stroke();
      g.strokeStyle = '#f1dfae';
      g.lineWidth = Math.max(1, ts * 0.035);
      g.stroke();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        g.fillStyle = '#c98b3c';
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(1.5, ts * 0.045), 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    } else if (i.kind === 'chaudiere') {
      const R = Math.max(0.5, i.r) * ts * scale;
      const puffs = 8;
      for (let k = 0; k < puffs; k++) {
        const a = i.rot + (k * Math.PI * 2) / puffs;
        const pr = ts * (0.16 + 0.08 * ((k * 7) % 3)) * (0.6 + 0.4 * scale);
        g.beginPath();
        g.arc(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8, pr, 0, Math.PI * 2);
        g.fillStyle = '#f4f7f8';
        g.strokeStyle = INK;
        g.lineWidth = Math.max(1, ts * 0.035);
        g.stroke();
        g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = Math.max(1.5, ts * 0.06);
      g.beginPath();
      g.arc(x, y, R, 0, Math.PI * 2);
      g.stroke();
    } else {
      // Roue à aubes : deux vagues d'écume en tirets.
      const R = Math.max(0.5, i.r) * ts;
      g.setLineDash([ts * 0.18, ts * 0.12]);
      for (const [f, w] of [[scale, 0.07], [scale * 0.68, 0.05]] as const) {
        g.strokeStyle = INK;
        g.lineWidth = Math.max(2, ts * (w + 0.04));
        g.beginPath();
        g.arc(x, y, R * f, i.rot, i.rot + Math.PI * 2);
        g.stroke();
        g.strokeStyle = '#d8fff6';
        g.lineWidth = Math.max(1, ts * w);
        g.stroke();
      }
      g.setLineDash([]);
    }
  }
  g.restore();
  g.globalAlpha = 1;
}
