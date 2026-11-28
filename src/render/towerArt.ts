import type { TowerId } from '../core/types';
import { BRASS, BRASS_DARK, COPPER, CREAM, makeCanvas, OAK, OAK_DARK, rgba, roundRect, shade, VERDIGRIS } from './canvas';

export interface TowerSprite {
  base: HTMLCanvasElement;
  head: HTMLCanvasElement;
  /** Taille du côté en pixels physiques. */
  size: number;
}

const cache = new Map<string, TowerSprite>();

export function clearTowerCache(): void {
  cache.clear();
}

/** Sprite d'une tour : socle fixe + tête orientable (dessinée tournée vers la droite). */
export function towerSprite(type: TowerId, level: number, px: number): TowerSprite {
  const key = `${type}:${level}:${px}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const size = Math.ceil(px * 1.25);
  const base = makeCanvas(size, size);
  const head = makeCanvas(size, size);
  drawBase(base.g, size, px, level, type);
  head.g.translate(size / 2, size / 2);
  const s = px * (level === 3 ? 1.1 : level === 2 ? 1.04 : 1);
  if (type === 'harpon') drawHarpoon(head.g, s, level);
  else if (type === 'moulin') drawWheel(head.g, s, level);
  else if (type === 'chaudiere') drawBoiler(head.g, s, level);
  else if (type === 'heron') drawHeron(head.g, s, level);
  else drawFisher(head.g, s, level);
  const sprite = { base: base.c, head: head.c, size };
  cache.set(key, sprite);
  return sprite;
}

const PLINTH: Record<TowerId, string> = {
  harpon: '#e9dcbf',
  moulin: '#d9cdb1',
  chaudiere: '#d6c7a8',
  heron: '#e4d6b8',
  filet: '#dccfb2',
};

function octagon(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  g.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function drawBase(g: CanvasRenderingContext2D, size: number, px: number, level: number, type: TowerId): void {
  const cx = size / 2;
  const cy = size / 2;
  const r = px * 0.43;
  g.fillStyle = 'rgba(8,12,20,0.35)';
  octagon(g, cx + px * 0.06, cy + px * 0.09, r);
  g.fill();
  const stone = PLINTH[type];
  const grd = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  grd.addColorStop(0, shade(stone, 0.18));
  grd.addColorStop(1, shade(stone, -0.22));
  g.fillStyle = grd;
  octagon(g, cx, cy, r);
  g.fill();
  g.strokeStyle = shade(stone, -0.4);
  g.lineWidth = Math.max(1, px * 0.03);
  g.stroke();
  g.fillStyle = shade(stone, -0.08);
  octagon(g, cx, cy, r * 0.74);
  g.fill();
  if (level >= 2) {
    g.strokeStyle = BRASS;
    g.lineWidth = Math.max(1.2, px * 0.035);
    octagon(g, cx, cy, r * 0.86);
    g.stroke();
  }
  if (level >= 3) {
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      g.fillStyle = '#ffcf5a';
      g.beginPath();
      g.arc(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86, px * 0.045, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Pastilles de niveau.
  for (let k = 0; k < level; k++) {
    const x = cx - (level - 1) * px * 0.06 + k * px * 0.12;
    g.fillStyle = BRASS_DARK;
    g.beginPath();
    g.arc(x, cy + r * 0.92, px * 0.045, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd36b';
    g.beginPath();
    g.arc(x, cy + r * 0.92, px * 0.028, 0, Math.PI * 2);
    g.fill();
  }
}

function drawHarpoon(g: CanvasRenderingContext2D, s: number, level: number): void {
  g.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(g, -s * 0.2 + 2, -s * 0.09 + 3, s * 0.5, s * 0.18, s * 0.05);
  g.fill();
  // Arc en bois.
  g.strokeStyle = OAK_DARK;
  g.lineWidth = s * 0.07;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(-s * 0.02, 0, s * 0.3, -Math.PI * 0.42, Math.PI * 0.42);
  g.stroke();
  g.strokeStyle = level >= 2 ? BRASS : OAK;
  g.lineWidth = s * 0.04;
  g.stroke();
  // Corde.
  g.strokeStyle = CREAM;
  g.lineWidth = Math.max(1, s * 0.012);
  g.beginPath();
  g.moveTo(s * 0.06, -s * 0.29);
  g.lineTo(-s * 0.14, 0);
  g.lineTo(s * 0.06, s * 0.29);
  g.stroke();
  // Fût.
  const grd = g.createLinearGradient(0, -s * 0.07, 0, s * 0.07);
  grd.addColorStop(0, shade(OAK, 0.25));
  grd.addColorStop(1, OAK_DARK);
  g.fillStyle = grd;
  roundRect(g, -s * 0.22, -s * 0.07, s * 0.46, s * 0.14, s * 0.04);
  g.fill();
  // Harpon de laiton.
  g.fillStyle = BRASS;
  g.beginPath();
  g.moveTo(s * 0.42, 0);
  g.lineTo(s * 0.26, -s * 0.07);
  g.lineTo(s * 0.29, 0);
  g.lineTo(s * 0.26, s * 0.07);
  g.closePath();
  g.fill();
  g.fillStyle = BRASS_DARK;
  g.fillRect(s * 0.05, -s * 0.02, s * 0.24, s * 0.04);
}

function drawWheel(g: CanvasRenderingContext2D, s: number, level: number): void {
  const r = s * 0.34;
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.beginPath();
  g.arc(3, 4, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = OAK_DARK;
  g.lineWidth = s * 0.05;
  g.beginPath();
  g.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  g.stroke();
  const paddles = level >= 3 ? 10 : 8;
  for (let k = 0; k < paddles; k++) {
    g.save();
    g.rotate((k / paddles) * Math.PI * 2);
    g.fillStyle = k % 2 ? OAK : shade(OAK, 0.18);
    roundRect(g, r * 0.35, -s * 0.05, r * 0.72, s * 0.1, s * 0.02);
    g.fill();
    g.strokeStyle = OAK_DARK;
    g.lineWidth = 1;
    g.stroke();
    g.restore();
  }
  const hub = g.createRadialGradient(-s * 0.03, -s * 0.03, 1, 0, 0, s * 0.12);
  hub.addColorStop(0, '#ffe39a');
  hub.addColorStop(1, level >= 2 ? BRASS : BRASS_DARK);
  g.fillStyle = hub;
  g.beginPath();
  g.arc(0, 0, s * 0.12, 0, Math.PI * 2);
  g.fill();
}

function drawBoiler(g: CanvasRenderingContext2D, s: number, level: number): void {
  const r = s * 0.24;
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.arc(3, 4, r, 0, Math.PI * 2);
  g.fill();
  // Canon court.
  const barrel = g.createLinearGradient(0, -s * 0.09, 0, s * 0.09);
  barrel.addColorStop(0, '#5a5e66');
  barrel.addColorStop(0.5, '#8d939c');
  barrel.addColorStop(1, '#3b3f46');
  g.fillStyle = barrel;
  roundRect(g, 0, -s * 0.09, s * 0.4, s * 0.18, s * 0.04);
  g.fill();
  g.fillStyle = '#111';
  g.beginPath();
  g.ellipse(s * 0.4, 0, s * 0.03, s * 0.07, 0, 0, Math.PI * 2);
  g.fill();
  // Chaudière en cuivre.
  const grd = g.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r);
  grd.addColorStop(0, '#f2b48a');
  grd.addColorStop(0.55, COPPER);
  grd.addColorStop(1, '#6a3418');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = BRASS_DARK;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.beginPath();
    g.arc(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, s * 0.018, 0, Math.PI * 2);
    g.fill();
  }
  // Cheminée.
  g.fillStyle = '#2f3237';
  g.beginPath();
  g.arc(-r * 0.25, -r * 0.2, s * 0.07, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = level >= 2 ? BRASS : '#55595f';
  g.beginPath();
  g.arc(-r * 0.25, -r * 0.2, s * 0.045, 0, Math.PI * 2);
  g.fill();
}

function drawHeron(g: CanvasRenderingContext2D, s: number, level: number): void {
  const bronze = level >= 3 ? '#e2b65a' : '#b98a46';
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(-s * 0.04 + 3, 4, s * 0.22, s * 0.14, 0, 0, Math.PI * 2);
  g.fill();
  // Ailes repliées.
  const body = g.createLinearGradient(-s * 0.25, -s * 0.15, s * 0.1, s * 0.15);
  body.addColorStop(0, shade(bronze, 0.3));
  body.addColorStop(1, shade(bronze, -0.35));
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(-s * 0.06, 0, s * 0.22, s * 0.14, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = rgba('#3a250c', 0.6);
  g.lineWidth = Math.max(1, s * 0.015);
  for (let k = -1; k <= 1; k++) {
    g.beginPath();
    g.moveTo(-s * 0.26, k * s * 0.06);
    g.quadraticCurveTo(-s * 0.06, k * s * 0.09, s * 0.08, k * s * 0.03);
    g.stroke();
  }
  // Cou et tête.
  g.strokeStyle = shade(bronze, -0.1);
  g.lineWidth = s * 0.06;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(s * 0.08, 0);
  g.quadraticCurveTo(s * 0.16, -s * 0.08, s * 0.22, -s * 0.02);
  g.stroke();
  g.fillStyle = shade(bronze, 0.15);
  g.beginPath();
  g.arc(s * 0.22, -s * 0.02, s * 0.06, 0, Math.PI * 2);
  g.fill();
  // Bec.
  g.fillStyle = '#f0d27a';
  g.beginPath();
  g.moveTo(s * 0.26, -s * 0.045);
  g.lineTo(s * 0.47, -s * 0.01);
  g.lineTo(s * 0.26, s * 0.01);
  g.closePath();
  g.fill();
  g.fillStyle = VERDIGRIS;
  g.beginPath();
  g.arc(s * 0.23, -s * 0.04, s * 0.015, 0, Math.PI * 2);
  g.fill();
}

function drawFisher(g: CanvasRenderingContext2D, s: number, level: number): void {
  // Filet déployé devant elle.
  g.strokeStyle = rgba('#e9dfc7', 0.9);
  g.lineWidth = Math.max(1, s * 0.014);
  g.beginPath();
  g.arc(s * 0.12, 0, s * 0.24, -Math.PI * 0.45, Math.PI * 0.45);
  g.stroke();
  for (let k = -3; k <= 3; k++) {
    const a = (k / 3) * Math.PI * 0.45;
    g.beginPath();
    g.moveTo(s * 0.12 + Math.cos(a) * s * 0.08, Math.sin(a) * s * 0.08);
    g.lineTo(s * 0.12 + Math.cos(a) * s * 0.24, Math.sin(a) * s * 0.24);
    g.stroke();
  }
  g.beginPath();
  g.arc(s * 0.12, 0, s * 0.16, -Math.PI * 0.45, Math.PI * 0.45);
  g.stroke();
  g.fillStyle = BRASS;
  for (let k = -2; k <= 2; k++) {
    const a = (k / 2) * Math.PI * 0.45;
    g.beginPath();
    g.arc(s * 0.12 + Math.cos(a) * s * 0.24, Math.sin(a) * s * 0.24, s * 0.02, 0, Math.PI * 2);
    g.fill();
  }
  // La pêcheuse : ciré sarcelle, capuche.
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.arc(-s * 0.06 + 3, 4, s * 0.16, 0, Math.PI * 2);
  g.fill();
  const coat = g.createRadialGradient(-s * 0.1, -s * 0.06, 1, -s * 0.06, 0, s * 0.17);
  coat.addColorStop(0, '#5fb3a8');
  coat.addColorStop(1, '#1f5953');
  g.fillStyle = coat;
  g.beginPath();
  g.arc(-s * 0.06, 0, s * 0.16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = level >= 2 ? '#f2c14e' : '#d9b98a';
  g.beginPath();
  g.arc(-s * 0.04, 0, s * 0.08, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1f5953';
  g.lineWidth = s * 0.05;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, -s * 0.1);
  g.lineTo(s * 0.1, -s * 0.14);
  g.moveTo(0, s * 0.1);
  g.lineTo(s * 0.1, s * 0.14);
  g.stroke();
}

/** Icône carrée d'une tour (pour l'interface). */
export function towerIcon(type: TowerId, level: number, px: number): HTMLCanvasElement {
  const spr = towerSprite(type, level, px);
  const { c, g } = makeCanvas(spr.size, spr.size);
  g.drawImage(spr.base, 0, 0);
  g.translate(spr.size / 2, spr.size / 2);
  g.rotate(-Math.PI / 4);
  g.drawImage(spr.head, -spr.size / 2, -spr.size / 2);
  return c;
}
