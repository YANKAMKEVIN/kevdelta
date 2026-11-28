import type { EnemyId } from '../core/types';
import { ENEMIES } from '../data/enemies';
import { EYE, makeCanvas, MOSS, rgba, shade, SILT, SILT_LIGHT } from './canvas';

/** Nombre d'images d'animation par Vasard. */
export const FRAMES = 4;
const cache = new Map<string, HTMLCanvasElement>();

export function clearEnemyCache(): void {
  cache.clear();
}

/** Sprite d'un Vasard tourné vers la droite (+x). `px` = taille d'une case en pixels physiques. */
export function enemySprite(type: EnemyId, frame: number, px: number): HTMLCanvasElement {
  const key = `${type}:${frame}:${px}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = ENEMIES[type].radius * px;
  const size = Math.ceil(r * 3.4);
  const { c, g } = makeCanvas(size, size);
  g.translate(size / 2, size / 2);
  const ph = (frame / FRAMES) * Math.PI * 2;
  switch (type) {
    case 'tetard': tadpole(g, r, ph); break;
    case 'grenouillard': frog(g, r, ph); break;
    case 'carapace': turtle(g, r, ph); break;
    case 'libellombre': dragonfly(g, r, ph); break;
    case 'anguille': eel(g, r, ph); break;
    case 'merebulle': bubbleMother(g, r, ph); break;
    case 'nenuphar': lily(g, r, ph); break;
    case 'leviathan': leviathan(g, r, ph); break;
  }
  cache.set(key, c);
  return c;
}

function siltBody(g: CanvasRenderingContext2D, rx: number, ry: number, cx = 0, cy = 0): void {
  const grd = g.createRadialGradient(cx - rx * 0.3, cy - ry * 0.4, 1, cx, cy, Math.max(rx, ry));
  grd.addColorStop(0, SILT_LIGHT);
  grd.addColorStop(1, SILT);
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = rgba('#0b0910', 0.8);
  g.lineWidth = Math.max(1, rx * 0.08);
  g.stroke();
}

function eyes(g: CanvasRenderingContext2D, x: number, spread: number, size: number): void {
  for (const s of [-1, 1]) {
    const grd = g.createRadialGradient(x, s * spread, 0, x, s * spread, size * 2.4);
    grd.addColorStop(0, rgba(EYE, 0.55));
    grd.addColorStop(1, rgba(EYE, 0));
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, s * spread, size * 2.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = EYE;
    g.beginPath();
    g.arc(x, s * spread, size, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f7ffd9';
    g.beginPath();
    g.arc(x + size * 0.3, s * spread - size * 0.3, size * 0.35, 0, Math.PI * 2);
    g.fill();
  }
}

function mossSpots(g: CanvasRenderingContext2D, r: number, n: number, seed: number): void {
  for (let k = 0; k < n; k++) {
    const a = seed + k * 2.39;
    const d = r * (0.2 + ((k * 37) % 10) / 20);
    g.fillStyle = rgba(MOSS, 0.85);
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8, r * 0.14, 0, Math.PI * 2);
    g.fill();
  }
}

function tadpole(g: CanvasRenderingContext2D, r: number, ph: number): void {
  g.strokeStyle = SILT;
  g.lineWidth = r * 0.35;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-r * 0.5, 0);
  g.quadraticCurveTo(-r * 1.1, Math.sin(ph) * r * 0.5, -r * 1.5, Math.sin(ph + 1) * r * 0.4);
  g.stroke();
  siltBody(g, r, r * 0.9);
  mossSpots(g, r, 2, 1);
  eyes(g, r * 0.45, r * 0.38, r * 0.16);
}

function frog(g: CanvasRenderingContext2D, r: number, ph: number): void {
  const kick = Math.sin(ph) * r * 0.25;
  g.strokeStyle = SILT;
  g.lineCap = 'round';
  g.lineWidth = r * 0.28;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(-r * 0.3, s * r * 0.4);
    g.lineTo(-r * 1.0 - kick, s * r * 0.95);
    g.lineTo(-r * 1.35 - kick, s * r * 0.6);
    g.stroke();
    g.beginPath();
    g.moveTo(r * 0.3, s * r * 0.4);
    g.lineTo(r * 0.75, s * r * 0.85);
    g.stroke();
  }
  siltBody(g, r * 1.05, r * 0.8);
  g.fillStyle = rgba(MOSS, 0.9);
  g.beginPath();
  g.ellipse(-r * 0.2, 0, r * 0.45, r * 0.25, 0, 0, Math.PI * 2);
  g.fill();
  eyes(g, r * 0.55, r * 0.45, r * 0.2);
}

function turtle(g: CanvasRenderingContext2D, r: number, ph: number): void {
  g.fillStyle = SILT;
  const paddle = Math.sin(ph) * r * 0.15;
  for (const [x, y] of [[0.55, 0.75], [-0.55, 0.75], [0.55, -0.75], [-0.55, -0.75]] as const) {
    g.beginPath();
    g.ellipse(x * r + (x > 0 ? paddle : -paddle), y * r, r * 0.28, r * 0.18, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.ellipse(r * 1.0, 0, r * 0.32, r * 0.26, 0, 0, Math.PI * 2);
  g.fill();
  // Carapace de pavés.
  g.fillStyle = '#4b4650';
  g.beginPath();
  g.ellipse(0, 0, r * 0.95, r * 0.82, 0, 0, Math.PI * 2);
  g.fill();
  const stones: [number, number, number][] = [[0, 0, 0.3], [0.45, 0.3, 0.22], [0.45, -0.3, 0.22], [-0.45, 0.32, 0.22], [-0.45, -0.32, 0.22], [0, 0.55, 0.2], [0, -0.55, 0.2], [-0.72, 0, 0.16], [0.72, 0, 0.16]];
  for (const [x, y, s] of stones) {
    const grd = g.createLinearGradient(x * r - s * r, y * r - s * r, x * r + s * r, y * r + s * r);
    grd.addColorStop(0, '#b7b0a2');
    grd.addColorStop(1, '#6d675f');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x * r, y * r, s * r, s * r * 0.85, 0.3, 0, Math.PI * 2);
    g.fill();
  }
  mossSpots(g, r * 0.9, 3, 2);
  eyes(g, r * 1.12, r * 0.13, r * 0.08);
}

function dragonfly(g: CanvasRenderingContext2D, r: number, ph: number): void {
  const flap = 0.6 + Math.abs(Math.sin(ph * 2)) * 0.4;
  for (const [x, a] of [[0.25, 0.9], [-0.15, 1.15]] as const) {
    for (const s of [-1, 1]) {
      g.save();
      g.translate(x * r, 0);
      g.rotate(s * a * flap);
      g.fillStyle = 'rgba(190,220,170,0.38)';
      g.strokeStyle = 'rgba(120,150,90,0.8)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(r * 0.75 * s * 0, s * r * 0.7, r * 0.22, r * 0.75, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }
  }
  g.strokeStyle = SILT;
  g.lineWidth = r * 0.22;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-r * 1.4, 0);
  g.lineTo(r * 0.2, 0);
  g.stroke();
  siltBody(g, r * 0.5, r * 0.4, r * 0.25, 0);
  eyes(g, r * 0.55, r * 0.22, r * 0.14);
}

function eel(g: CanvasRenderingContext2D, r: number, ph: number): void {
  const seg = 7;
  const pts: [number, number][] = [];
  for (let k = 0; k < seg; k++) {
    const t = k / (seg - 1);
    pts.push([r * (0.9 - t * 2.4), Math.sin(ph + t * 4) * r * 0.35 * t]);
  }
  for (let k = seg - 1; k >= 0; k--) {
    const [x, y] = pts[k] ?? [0, 0];
    const w = r * (0.55 - (k / seg) * 0.35);
    siltBody(g, w, w * 0.9, x, y);
    // Dents de scie.
    g.fillStyle = '#c9c2b0';
    g.beginPath();
    g.moveTo(x - w * 0.4, y - w * 0.7);
    g.lineTo(x, y - w * 1.25);
    g.lineTo(x + w * 0.4, y - w * 0.7);
    g.closePath();
    g.fill();
  }
  eyes(g, r * 1.05, r * 0.2, r * 0.12);
}

function bubbleMother(g: CanvasRenderingContext2D, r: number, ph: number): void {
  const pulse = 1 + Math.sin(ph) * 0.05;
  siltBody(g, r * pulse, r * 0.92 * pulse);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const d = r * (0.3 + (k % 3) * 0.2);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d * 0.85;
    const grd = g.createRadialGradient(x - 1, y - 1, 0, x, y, r * 0.17);
    grd.addColorStop(0, '#e9ffb8');
    grd.addColorStop(0.5, rgba(EYE, 0.7));
    grd.addColorStop(1, rgba('#4c6b20', 0.6));
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r * 0.16, 0, Math.PI * 2);
    g.fill();
  }
  eyes(g, r * 0.75, r * 0.3, r * 0.12);
}

function lily(g: CanvasRenderingContext2D, r: number, ph: number): void {
  g.save();
  g.rotate(Math.sin(ph) * 0.15);
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
  grd.addColorStop(0, '#3e3550');
  grd.addColorStop(1, '#16121e');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, r * 1.1, 0.35, Math.PI * 2 - 0.35);
  g.closePath();
  g.fill();
  g.strokeStyle = rgba('#a98ad6', 0.55);
  g.lineWidth = 1;
  for (let k = 0; k < 7; k++) {
    const a = 0.6 + k * 0.78;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    g.stroke();
  }
  g.restore();
  // Fleur lumineuse.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + ph * 0.2;
    g.fillStyle = shade('#c7b1ff', -0.05 * (k % 2));
    g.beginPath();
    g.ellipse(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22, r * 0.2, r * 0.09, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = EYE;
  g.beginPath();
  g.arc(0, 0, r * 0.12, 0, Math.PI * 2);
  g.fill();
}

function leviathan(g: CanvasRenderingContext2D, r: number, ph: number): void {
  // Tentacules d'algues.
  g.strokeStyle = '#2f4a2a';
  g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    g.lineWidth = r * 0.12;
    const s = k % 2 ? 1 : -1;
    const base = -r * 0.2 - (k >> 1) * r * 0.35;
    g.beginPath();
    g.moveTo(base, s * r * 0.5);
    g.quadraticCurveTo(base - r * 0.4, s * r * (1.0 + Math.sin(ph + k) * 0.15), base - r * 0.9, s * r * 0.9);
    g.stroke();
  }
  siltBody(g, r * 1.15, r * 0.95);
  // Planches de barques englouties.
  g.save();
  for (let k = 0; k < 4; k++) {
    g.save();
    g.rotate(-0.6 + k * 0.42);
    g.fillStyle = shade('#6a4a2c', -0.1 * k);
    g.fillRect(-r * 0.9, -r * 0.08 + k * r * 0.05, r * 1.2, r * 0.14);
    g.restore();
  }
  g.restore();
  mossSpots(g, r, 6, 3);
  // Gueule et yeux multiples.
  g.fillStyle = '#0a0810';
  g.beginPath();
  g.ellipse(r * 0.85, 0, r * 0.2, r * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  eyes(g, r * 0.6, r * 0.55, r * 0.1);
  eyes(g, r * 0.35, r * 0.28, r * 0.08);
}
