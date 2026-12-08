import type { Board } from '../core/grid';
import { isWaterKind } from '../core/grid';
import type { DistrictDef } from '../data/districts';
import { BRASS, BRASS_DARK, COPPER, hash01, makeCanvas, OAK, OAK_DARK, rgba, roundRect, shade, TERRACOTTA, VERDIGRIS } from './canvas';

/**
 * Couche statique du décor (quais, jardins, bâtiments, berges), rendue une fois par
 * taille d'écran. L'eau est laissée transparente : elle est animée en dessous.
 */
export function renderGround(board: Board, district: DistrictDef, ts: number, dpr: number): HTMLCanvasElement {
  const { c, g } = makeCanvas(board.w * ts * dpr, board.h * ts * dpr);
  g.scale(dpr, dpr);
  const pal = district.palette;
  const water = (i: number) => i >= 0 && isWaterKind(board.kinds[i]);
  const at = (col: number, row: number) => (col < 0 || row < 0 || col >= board.w || row >= board.h ? -1 : row * board.w + col);

  for (let i = 0; i < board.kinds.length; i++) {
    const k = board.kinds[i];
    const x = (i % board.w) * ts;
    const y = Math.floor(i / board.w) * ts;
    if (k === 'land' || k === 'deco') drawPavement(g, x, y, ts, i, district);
  }
  // Berges et margelles.
  for (let i = 0; i < board.kinds.length; i++) {
    if (water(i)) continue;
    const col = i % board.w;
    const row = Math.floor(i / board.w);
    const x = col * ts;
    const y = row * ts;
    const band = ts * 0.13;
    const sides: [number, number, number, number, number][] = [
      [at(col, row - 1), x, y, ts, band],
      [at(col, row + 1), x, y + ts - band, ts, band],
      [at(col - 1, row), x, y, band, ts],
      [at(col + 1, row), x + ts - band, y, band, ts],
    ];
    sides.forEach(([nb, bx, by, bw, bh], s) => {
      if (!water(nb)) return;
      g.fillStyle = shade(pal.stone, 0.12);
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = rgba('#000000', 0.18);
      if (s === 0) g.fillRect(bx, by, bw, 1.5);
      if (s === 1) g.fillRect(bx, by + bh - 1.5, bw, 1.5);
      if (s === 2) g.fillRect(bx, by, 1.5, bh);
      if (s === 3) g.fillRect(bx + bw - 1.5, by, 1.5, bh);
      // Ombre portée sur l'eau.
      const nx = (nb % board.w) * ts;
      const ny = Math.floor(nb / board.w) * ts;
      const sh = ts * 0.2;
      let grd: CanvasGradient;
      if (s === 0) grd = g.createLinearGradient(0, ny + ts, 0, ny + ts - sh);
      else if (s === 1) grd = g.createLinearGradient(0, ny, 0, ny + sh);
      else if (s === 2) grd = g.createLinearGradient(nx + ts, 0, nx + ts - sh, 0);
      else grd = g.createLinearGradient(nx, 0, nx + sh, 0);
      grd.addColorStop(0, 'rgba(5,20,25,0.38)');
      grd.addColorStop(1, 'rgba(5,20,25,0)');
      g.fillStyle = grd;
      if (s === 0) g.fillRect(nx, ny + ts - sh, ts, sh);
      else if (s === 1) g.fillRect(nx, ny, ts, sh);
      else if (s === 2) g.fillRect(nx + ts - sh, ny, sh, ts);
      else g.fillRect(nx, ny, sh, ts);
    });
    // Bornes d'amarrage aux coins des quais.
    if (board.kinds[i] === 'land' && hash01(i, 9) < 0.18 && sides.some(([nb]) => water(nb))) {
      g.fillStyle = OAK_DARK;
      g.beginPath();
      g.arc(x + ts * 0.82, y + ts * 0.2, ts * 0.06, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let i = 0; i < board.kinds.length; i++) {
    const k = board.kinds[i];
    const x = (i % board.w) * ts;
    const y = Math.floor(i / board.w) * ts;
    if (k === 'narrow') drawReeds(g, board, i, x, y, ts, district);
    if (k === 'source') drawSource(g, x, y, ts, district);
    if (k === 'basin') drawBasin(g, x, y, ts);
  }
  for (let i = 0; i < board.kinds.length; i++) {
    if (board.kinds[i] !== 'deco') continue;
    drawDeco(g, (i % board.w) * ts, Math.floor(i / board.w) * ts, ts, i, district, board);
  }
  return c;
}

/** Bruit de valeur lissé (pour des massifs d'herbe organiques à cheval sur les cases). */
function valueNoise(x: number, y: number, salt: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n = (a: number, b: number) => hash01(a * 7919 + b * 104729 + 13, salt);
  const top = n(x0, y0) + (n(x0 + 1, y0) - n(x0, y0)) * sx;
  const bot = n(x0, y0 + 1) + (n(x0 + 1, y0 + 1) - n(x0, y0 + 1)) * sx;
  return top + (bot - top) * sy;
}

export function drawPavement(g: CanvasRenderingContext2D, x: number, y: number, ts: number, _i: number, d: DistrictDef): void {
  const pal = d.palette;
  const grassThreshold = d.id === 'faubourgs' ? 0.5 : d.id === 'grandcanal' ? 0.68 : 0.78;
  const docks = d.id === 'docks';
  const n = 4;
  const cell = ts / n;
  g.save();
  g.beginPath();
  g.rect(x, y, ts, ts);
  g.clip();
  g.fillStyle = shade(pal.stoneDark, docks ? -0.15 : -0.05);
  g.fillRect(x, y, ts, ts);
  const gx0 = Math.round(x / cell);
  const gy0 = Math.round(y / cell);
  for (let r = -1; r <= n; r++) {
    const gy = gy0 + r;
    const off = (gy & 1) * 0.5;
    for (let c = -1; c <= n; c++) {
      const gx = gx0 + c;
      const px = (gx + off) * cell;
      const py = gy * cell;
      const wx = (gx + off) / n;
      const wy = gy / n;
      const grass = valueNoise(wx * 0.55, wy * 0.55, 3) > grassThreshold;
      const v = hash01(gx * 92821 + gy * 7, 7);
      if (grass) {
        g.fillStyle = shade(pal.grass, -0.08 + v * 0.14);
        g.fillRect(px - 0.5, py - 0.5, cell + 1, cell + 1);
        if (v > 0.78) {
          g.fillStyle = ['#f4d35e', '#f7a6a0', '#ffffff', '#c9a7eb'][Math.floor(v * 97) % 4] ?? '#fff';
          g.beginPath();
          g.arc(px + cell * 0.5, py + cell * 0.5, cell * 0.12, 0, Math.PI * 2);
          g.fill();
        } else if (v < 0.3) {
          g.strokeStyle = shade(pal.grass, -0.25);
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(px + cell * 0.3, py + cell * 0.8);
          g.lineTo(px + cell * 0.38, py + cell * 0.35);
          g.moveTo(px + cell * 0.6, py + cell * 0.8);
          g.lineTo(px + cell * 0.56, py + cell * 0.4);
          g.stroke();
        }
        continue;
      }
      if (docks && valueNoise(wx * 0.8, wy * 0.8, 11) > 0.62) {
        g.fillStyle = shade(OAK, -0.2 + v * 0.18);
        g.fillRect(px, py + 0.5, cell * 2, cell - 1);
        continue;
      }
      g.fillStyle = shade(pal.stone, -0.07 + v * 0.1);
      roundRect(g, px + 0.8, py + 0.8, cell - 1.6, cell - 1.6, cell * 0.3);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.fillRect(px + cell * 0.25, py + cell * 0.18, cell * 0.4, Math.max(1, cell * 0.12));
    }
  }
  g.restore();
}

function flowVertical(board: Board, i: number): boolean {
  const up = i - board.w >= 0 && isWaterKind(board.kinds[i - board.w]);
  const down = i + board.w < board.kinds.length && isWaterKind(board.kinds[i + board.w]);
  return up || down;
}

function drawReeds(g: CanvasRenderingContext2D, board: Board, i: number, x: number, y: number, ts: number, d: DistrictDef): void {
  const vertical = flowVertical(board, i);
  const bank = ts * 0.24;
  g.fillStyle = shade(d.palette.grass, -0.2);
  const left = i % board.w > 0 && isWaterKind(board.kinds[i - 1]);
  const right = i % board.w < board.w - 1 && isWaterKind(board.kinds[i + 1]);
  const up = i - board.w >= 0 && isWaterKind(board.kinds[i - board.w]);
  const down = i + board.w < board.kinds.length && isWaterKind(board.kinds[i + board.w]);
  const banks: [number, number, number, number][] = [];
  if (vertical || !(left || right)) {
    if (!left) banks.push([x, y, bank, ts]);
    if (!right) banks.push([x + ts - bank, y, bank, ts]);
  }
  if (!vertical || left || right) {
    if (!up) banks.push([x, y, ts, bank]);
    if (!down) banks.push([x, y + ts - bank, ts, bank]);
  }
  for (const [bx, by, bw, bh] of banks) {
    g.fillStyle = shade(d.palette.grass, -0.25);
    g.fillRect(bx, by, bw, bh);
    for (let k = 0; k < 6; k++) {
      const px = bx + hash01(i, 200 + k + bx) * bw;
      const py = by + hash01(i, 220 + k + by) * bh;
      g.strokeStyle = shade(d.palette.grass, 0.1 - hash01(i, k) * 0.3);
      g.lineWidth = Math.max(1, ts * 0.03);
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + ts * 0.05, py - ts * 0.12, px + ts * 0.02, py - ts * 0.22);
      g.stroke();
      g.fillStyle = '#6b4a2b';
      g.fillRect(px + ts * 0.01, py - ts * 0.25, ts * 0.035, ts * 0.08);
    }
  }
}

function drawSource(g: CanvasRenderingContext2D, x: number, y: number, ts: number, d: DistrictDef): void {
  const cx = x + ts / 2;
  g.fillStyle = shade(d.palette.stoneDark, -0.25);
  g.beginPath();
  g.ellipse(cx, y + ts * 0.05, ts * 0.52, ts * 0.42, 0, 0, Math.PI);
  g.fill();
  const grd = g.createRadialGradient(cx, y, 0, cx, y, ts * 0.45);
  grd.addColorStop(0, '#05080a');
  grd.addColorStop(1, 'rgba(5,8,10,0.2)');
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(cx, y + ts * 0.02, ts * 0.38, ts * 0.32, 0, 0, Math.PI);
  g.fill();
  // Claveaux de l'arche.
  g.strokeStyle = shade(d.palette.stone, 0.05);
  g.lineWidth = ts * 0.08;
  g.beginPath();
  g.ellipse(cx, y + ts * 0.02, ts * 0.44, ts * 0.37, 0, 0, Math.PI);
  g.stroke();
  g.strokeStyle = rgba('#000000', 0.3);
  g.lineWidth = 1;
  for (let k = 1; k < 7; k++) {
    const a = (k / 7) * Math.PI;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * ts * 0.4, y + Math.sin(a) * ts * 0.33);
    g.lineTo(cx + Math.cos(a) * ts * 0.48, y + Math.sin(a) * ts * 0.41);
    g.stroke();
  }
}

function drawBasin(g: CanvasRenderingContext2D, x: number, y: number, ts: number): void {
  const cx = x + ts / 2;
  const cy = y + ts * 0.55;
  g.strokeStyle = '#efe2c2';
  g.lineWidth = ts * 0.1;
  g.beginPath();
  g.ellipse(cx, cy, ts * 0.46, ts * 0.4, 0, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = BRASS;
  g.lineWidth = ts * 0.03;
  g.beginPath();
  g.ellipse(cx, cy, ts * 0.52, ts * 0.46, 0, 0, Math.PI * 2);
  g.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.fillStyle = BRASS_DARK;
    g.beginPath();
    g.arc(cx + Math.cos(a) * ts * 0.46, cy + Math.sin(a) * ts * 0.4, ts * 0.035, 0, Math.PI * 2);
    g.fill();
  }
}

function shadowFor(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ts: number): void {
  g.fillStyle = 'rgba(10,15,25,0.28)';
  roundRect(g, x + ts * 0.1, y + ts * 0.12, w, h, ts * 0.12);
  g.fill();
}

function drawDeco(g: CanvasRenderingContext2D, x: number, y: number, ts: number, i: number, d: DistrictDef, board: Board): void {
  const v = hash01(i, 5);
  const row = Math.floor(i / board.w);
  const bottomRow = row === board.h - 1;
  if (bottomRow || (row === 0 && v < 0.5)) return drawPavilion(g, x, y, ts, d);
  if (d.id === 'faubourgs') return v < 0.5 ? drawTree(g, x, y, ts, i) : drawHouse(g, x, y, ts, i, TERRACOTTA);
  if (d.id === 'grandcanal') return v < 0.55 ? drawDome(g, x, y, ts) : drawHouse(g, x, y, ts, i, v < 0.8 ? TERRACOTTA : '#7f8fa6');
  return v < 0.5 ? drawWarehouse(g, x, y, ts, i) : drawCrates(g, x, y, ts, i);
}

function drawTree(g: CanvasRenderingContext2D, x: number, y: number, ts: number, i: number): void {
  const cx = x + ts / 2;
  const cy = y + ts / 2;
  g.fillStyle = 'rgba(10,20,15,0.3)';
  g.beginPath();
  g.ellipse(cx + ts * 0.1, cy + ts * 0.12, ts * 0.42, ts * 0.36, 0, 0, Math.PI * 2);
  g.fill();
  const greens = ['#3f6b3a', '#4f7d43', '#62914f'];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + hash01(i, k);
    g.fillStyle = greens[k % 3] ?? '#4f7d43';
    g.beginPath();
    g.arc(cx + Math.cos(a) * ts * 0.18, cy + Math.sin(a) * ts * 0.16, ts * 0.22, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#7aa760';
  g.beginPath();
  g.arc(cx - ts * 0.08, cy - ts * 0.1, ts * 0.14, 0, Math.PI * 2);
  g.fill();
}

function drawHouse(g: CanvasRenderingContext2D, x: number, y: number, ts: number, i: number, roof: string): void {
  const m = ts * 0.08;
  shadowFor(g, x + m, y + m, ts - 2 * m, ts - 2 * m, ts);
  const horizontal = hash01(i, 11) < 0.5;
  const grd = horizontal ? g.createLinearGradient(0, y + m, 0, y + ts - m) : g.createLinearGradient(x + m, 0, x + ts - m, 0);
  grd.addColorStop(0, shade(roof, 0.18));
  grd.addColorStop(0.5, shade(roof, 0.02));
  grd.addColorStop(0.5, shade(roof, -0.22));
  grd.addColorStop(1, shade(roof, -0.32));
  g.fillStyle = grd;
  roundRect(g, x + m, y + m, ts - 2 * m, ts - 2 * m, ts * 0.06);
  g.fill();
  g.strokeStyle = rgba('#000000', 0.18);
  g.lineWidth = 1;
  for (let k = 1; k < 5; k++) {
    g.beginPath();
    if (horizontal) {
      g.moveTo(x + m + (k * (ts - 2 * m)) / 5, y + m);
      g.lineTo(x + m + (k * (ts - 2 * m)) / 5, y + ts - m);
    } else {
      g.moveTo(x + m, y + m + (k * (ts - 2 * m)) / 5);
      g.lineTo(x + ts - m, y + m + (k * (ts - 2 * m)) / 5);
    }
    g.stroke();
  }
  // Cheminée.
  g.fillStyle = shade(roof, -0.45);
  g.fillRect(x + ts * 0.62, y + ts * 0.2, ts * 0.12, ts * 0.14);
  g.fillStyle = shade('#e6d6b4', 0);
  g.fillRect(x + ts * 0.6, y + ts * 0.18, ts * 0.16, ts * 0.04);
}

function drawDome(g: CanvasRenderingContext2D, x: number, y: number, ts: number): void {
  const cx = x + ts / 2;
  const cy = y + ts / 2;
  g.fillStyle = '#d8c6a0';
  roundRect(g, x + ts * 0.06, y + ts * 0.06, ts * 0.88, ts * 0.88, ts * 0.1);
  g.fill();
  g.fillStyle = 'rgba(10,15,25,0.25)';
  g.beginPath();
  g.arc(cx + ts * 0.07, cy + ts * 0.08, ts * 0.36, 0, Math.PI * 2);
  g.fill();
  const grd = g.createRadialGradient(cx - ts * 0.12, cy - ts * 0.14, ts * 0.04, cx, cy, ts * 0.36);
  grd.addColorStop(0, '#9fe0cc');
  grd.addColorStop(0.5, VERDIGRIS);
  grd.addColorStop(1, '#2d5f55');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(cx, cy, ts * 0.34, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = rgba('#1d3c36', 0.5);
  g.lineWidth = 1;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * ts * 0.34, cy + Math.sin(a) * ts * 0.34);
    g.stroke();
  }
  g.fillStyle = BRASS;
  g.beginPath();
  g.arc(cx, cy, ts * 0.07, 0, Math.PI * 2);
  g.fill();
}

function drawWarehouse(g: CanvasRenderingContext2D, x: number, y: number, ts: number, i: number): void {
  const m = ts * 0.05;
  shadowFor(g, x + m, y + m, ts - 2 * m, ts - 2 * m, ts);
  const base = hash01(i, 12) < 0.5 ? '#5b6f80' : '#7a5a4a';
  g.fillStyle = base;
  g.fillRect(x + m, y + m, ts - 2 * m, ts - 2 * m);
  for (let k = 0; k < 7; k++) {
    g.fillStyle = k % 2 ? shade(base, 0.12) : shade(base, -0.12);
    g.fillRect(x + m + (k * (ts - 2 * m)) / 7, y + m, (ts - 2 * m) / 7, ts - 2 * m);
  }
  g.fillStyle = rgba('#000000', 0.25);
  g.fillRect(x + m, y + ts / 2 - 1, ts - 2 * m, 2);
}

function drawCrates(g: CanvasRenderingContext2D, x: number, y: number, ts: number, i: number): void {
  const boxes = [
    [0.12, 0.14, 0.4],
    [0.5, 0.2, 0.36],
    [0.2, 0.55, 0.34],
    [0.55, 0.56, 0.32],
  ] as const;
  boxes.forEach(([bx, by, s], k) => {
    if (hash01(i, 30 + k) < 0.2) return;
    const px = x + bx * ts;
    const py = y + by * ts;
    const w = s * ts;
    g.fillStyle = 'rgba(10,15,25,0.3)';
    g.fillRect(px + ts * 0.05, py + ts * 0.06, w, w);
    g.fillStyle = k % 2 ? OAK : '#9a6b3c';
    g.fillRect(px, py, w, w);
    g.strokeStyle = OAK_DARK;
    g.lineWidth = Math.max(1, ts * 0.025);
    g.strokeRect(px + 1, py + 1, w - 2, w - 2);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + w, py + w);
    g.stroke();
  });
  g.fillStyle = COPPER;
  g.beginPath();
  g.arc(x + ts * 0.8, y + ts * 0.82, ts * 0.1, 0, Math.PI * 2);
  g.fill();
}

function drawPavilion(g: CanvasRenderingContext2D, x: number, y: number, ts: number, d: DistrictDef): void {
  const cx = x + ts / 2;
  const cy = y + ts / 2;
  g.fillStyle = shade(d.palette.stone, -0.05);
  g.fillRect(x, y, ts, ts);
  g.fillStyle = 'rgba(10,15,25,0.25)';
  g.beginPath();
  g.arc(cx + ts * 0.06, cy + ts * 0.08, ts * 0.3, 0, Math.PI * 2);
  g.fill();
  // Lampadaire ouvragé.
  g.fillStyle = '#2b2f36';
  g.beginPath();
  g.arc(cx, cy, ts * 0.12, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = BRASS;
  g.lineWidth = ts * 0.04;
  g.beginPath();
  g.arc(cx, cy, ts * 0.22, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#ffe2a0';
  g.beginPath();
  g.arc(cx, cy, ts * 0.07, 0, Math.PI * 2);
  g.fill();
}

/** Bâti des abords (hors plateau) : arbres et maisons aux Faubourgs, coupoles au Grand Canal, entrepôts aux Docks. */
export function drawFiller(g: CanvasRenderingContext2D, x: number, y: number, ts: number, seed: number, d: DistrictDef): void {
  const v = hash01(seed, 5);
  if (d.id === 'faubourgs') return v < 0.5 ? drawTree(g, x, y, ts, seed) : drawHouse(g, x, y, ts, seed, TERRACOTTA);
  if (d.id === 'grandcanal') return v < 0.25 ? drawDome(g, x, y, ts) : v < 0.45 ? drawTree(g, x, y, ts, seed) : drawHouse(g, x, y, ts, seed, v < 0.8 ? TERRACOTTA : '#7f8fa6');
  return v < 0.5 ? drawWarehouse(g, x, y, ts, seed) : drawCrates(g, x, y, ts, seed);
}

