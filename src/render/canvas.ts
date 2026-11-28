/** Utilitaires de dessin partagés. */
export function makeCanvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d');
  if (!g) throw new Error('Canvas 2D indisponible');
  return { c, g };
}

/** Bruit déterministe par case (0..1). */
export function hash01(n: number, salt = 0): number {
  let h = (n * 374761393 + salt * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Halo radial pré-rendu (pour les lanternes et les yeux). */
export function glowSprite(radius: number, color: string, alpha = 0.8): HTMLCanvasElement {
  const size = Math.ceil(radius * 2);
  const { c, g } = makeCanvas(size, size);
  const grd = g.createRadialGradient(radius, radius, 0, radius, radius, radius);
  grd.addColorStop(0, rgba(color, alpha));
  grd.addColorStop(0.35, rgba(color, alpha * 0.45));
  grd.addColorStop(1, rgba(color, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

export const INK = '#1a1622';
export const BRASS = '#d9a441';
export const BRASS_DARK = '#8a5a1c';
export const OAK = '#7a4f2c';
export const OAK_DARK = '#4a2e18';
export const COPPER = '#b8683c';
export const VERDIGRIS = '#4f9a88';
export const SILT = '#221d26';
export const SILT_LIGHT = '#3a3340';
export const MOSS = '#55703c';
export const EYE = '#c8f04a';
export const TERRACOTTA = '#c4643f';
export const CREAM = '#f1e6cc';
