import type { DistrictId } from '../core/types';
import { DISTRICTS } from '../data/districts';
import { makeCanvas } from '../render/canvas';

/** Petit panorama peint à la volée pour l'en-tête d'un quartier. */
export function districtBanner(id: DistrictId, w: number, h: number): HTMLCanvasElement {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const { c, g } = makeCanvas(w * dpr, h * dpr);
  g.scale(dpr, dpr);
  const d = DISTRICTS[id];
  const sky = g.createLinearGradient(0, 0, 0, h);
  if (id === 'faubourgs') {
    sky.addColorStop(0, '#f7d8b5');
    sky.addColorStop(0.6, '#f1b38c');
    sky.addColorStop(1, '#8fb3a4');
  } else if (id === 'grandcanal') {
    sky.addColorStop(0, '#f0a05f');
    sky.addColorStop(0.55, '#c9604a');
    sky.addColorStop(1, '#3a5a68');
  } else {
    sky.addColorStop(0, '#1b2638');
    sky.addColorStop(0.6, '#2c3b55');
    sky.addColorStop(1, '#0d1a24');
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // Astre.
  const sunY = id === 'docks' ? h * 0.25 : h * 0.55;
  const sun = g.createRadialGradient(w * 0.75, sunY, 0, w * 0.75, sunY, h * 0.6);
  sun.addColorStop(0, id === 'docks' ? 'rgba(220,230,255,0.5)' : 'rgba(255,240,200,0.95)');
  sun.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  // Silhouettes.
  const far = id === 'docks' ? '#1a2433' : id === 'grandcanal' ? '#7a4a48' : '#9c8c84';
  const near = id === 'docks' ? '#0c121b' : id === 'grandcanal' ? '#3a2a30' : '#5b6458';
  g.fillStyle = far;
  let x = 0;
  let k = 0;
  while (x < w) {
    const bw = 18 + ((k * 37) % 26);
    const bh = h * (0.22 + ((k * 53) % 30) / 100);
    g.fillRect(x, h * 0.72 - bh, bw, bh + h);
    if (id === 'grandcanal' && k % 3 === 1) {
      g.beginPath();
      g.arc(x + bw / 2, h * 0.72 - bh, bw / 2, Math.PI, 0);
      g.fill();
    }
    x += bw + 2;
    k++;
  }
  g.fillStyle = near;
  x = -10;
  k = 0;
  while (x < w) {
    const bw = 26 + ((k * 29) % 30);
    const bh = h * (0.14 + ((k * 41) % 22) / 100);
    if (id === 'faubourgs' && k % 2 === 0) {
      g.beginPath();
      g.arc(x + bw / 2, h * 0.8 - bh * 0.6, bw * 0.55, 0, Math.PI * 2);
      g.fill();
    } else if (id === 'docks' && k % 4 === 0) {
      g.fillRect(x + bw / 2, h * 0.2, 4, h);
      g.fillRect(x + bw / 2 - 30, h * 0.2, 60, 4);
    } else {
      g.beginPath();
      g.moveTo(x, h * 0.82);
      g.lineTo(x, h * 0.82 - bh);
      g.lineTo(x + bw / 2, h * 0.82 - bh - 12);
      g.lineTo(x + bw, h * 0.82 - bh);
      g.lineTo(x + bw, h * 0.82);
      g.fill();
    }
    x += bw + 4;
    k++;
  }
  // Eau et reflets.
  const wat = g.createLinearGradient(0, h * 0.8, 0, h);
  wat.addColorStop(0, d.palette.waterLight);
  wat.addColorStop(1, d.palette.waterDeep);
  g.fillStyle = wat;
  g.fillRect(0, h * 0.8, w, h * 0.2);
  g.strokeStyle = 'rgba(255,230,170,0.5)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const lx = (i * 71) % w;
    const ly = h * 0.84 + ((i * 13) % 12);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 14, ly);
    g.stroke();
  }
  // Lanternes.
  for (let i = 0; i < 6; i++) {
    const lx = 20 + i * (w / 6);
    const ly = h * 0.74;
    const glow = g.createRadialGradient(lx, ly, 0, lx, ly, 16);
    glow.addColorStop(0, 'rgba(255,200,110,0.9)');
    glow.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = glow;
    g.fillRect(lx - 16, ly - 16, 32, 32);
  }
  const shade = g.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0.4, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(5,14,18,0.75)');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  return c;
}
