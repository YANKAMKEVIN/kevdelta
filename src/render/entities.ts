import { tileCenter, type Board } from '../core/grid';
import { ENEMIES } from '../data/enemies';
import type { Enemy, Shot, SimState } from '../sim/state';
import { enemySprite, FRAMES } from './enemyArt';
import { towerSprite } from './towerArt';
import { hurtPulse } from './juice';

export interface View {
  ts: number;
  ox: number;
  oy: number;
  dpr: number;
}

/** Orientation lissée de chaque Vasard (côté rendu uniquement). */
export type Facing = Map<number, { x: number; y: number; a: number }>;

export function drawTowers(g: CanvasRenderingContext2D, board: Board, s: SimState, v: View, recoil: Map<number, number>): void {
  const px = Math.round(v.ts * v.dpr);
  for (const t of s.towers) {
    const spr = towerSprite(t.type, t.level, px);
    const c = tileCenter(board, t.tile);
    const x = v.ox + c.x * v.ts;
    const y = v.oy + c.y * v.ts;
    const size = spr.size / v.dpr;
    g.drawImage(spr.base, x - size / 2, y - size / 2, size, size);
    const kick = recoil.get(t.id) ?? 0;
    g.save();
    g.translate(x - Math.cos(t.aim) * kick * v.ts * 0.08, y - Math.sin(t.aim) * kick * v.ts * 0.08);
    g.rotate(t.aim);
    g.drawImage(spr.head, -size / 2, -size / 2, size, size);
    g.restore();
  }
}

function facingOf(facing: Facing, e: Enemy): number {
  const f = facing.get(e.id);
  if (!f) {
    const a = Math.atan2(e.ty - e.y, e.tx - e.x);
    facing.set(e.id, { x: e.x, y: e.y, a });
    return a;
  }
  const dx = e.x - f.x;
  const dy = e.y - f.y;
  if (dx * dx + dy * dy > 1e-6) {
    const target = Math.atan2(dy, dx);
    let d = target - f.a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    f.a += d * 0.2;
  }
  f.x = e.x;
  f.y = e.y;
  return f.a;
}

export function drawEnemies(g: CanvasRenderingContext2D, s: SimState, v: View, facing: Facing, t: number, flying: boolean, hurt?: ReadonlyMap<number, number>): void {
  const px = Math.round(v.ts * v.dpr);
  for (const e of s.enemies) {
    const def = ENEMIES[e.type];
    if (!!def.flying !== flying) continue;
    const x = v.ox + e.x * v.ts;
    let y = v.oy + e.y * v.ts;
    const a = facingOf(facing, e);
    const speed = e.stunT > 0 ? 0 : 1 - e.slow;
    const frame = Math.floor((t * 7 * Math.max(0.3, speed) + e.id * 0.37) % FRAMES);
    const spr = enemySprite(e.type, frame, px);
    const size = (spr.width / v.dpr) * 1.25;
    const r = def.radius * v.ts;
    if (flying) {
      g.fillStyle = 'rgba(5,15,20,0.3)';
      g.beginPath();
      g.ellipse(x + r * 0.4, y + r * 1.4, r * 0.9, r * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      y -= r * 0.6 + Math.sin(t * 3 + e.id) * r * 0.15;
    } else {
      // Remous autour du nageur.
      g.strokeStyle = 'rgba(225,250,245,0.35)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(x, y, r * (1.25 + Math.sin(t * 4 + e.id) * 0.1), r * 1.05, a, 0, Math.PI * 2);
      g.stroke();
    }
    let jx = 0;
    if (e.ramT > 0) jx = Math.sin(t * 60) * r * 0.12;
    const age = hurt?.get(e.id);
    const hp = hurtPulse(age ?? -1);
    g.save();
    g.translate(x + jx, y);
    g.rotate(a);
    g.scale(hp.sx, hp.sy);
    g.drawImage(spr, -size / 2, -size / 2, size, size);
    if (hp.flash > 0) {
      // Éclair blanc : la silhouette du Vasard s'illumine un instant.
      g.globalAlpha = hp.flash;
      g.drawImage(whiteOf(spr), -size / 2, -size / 2, size, size);
      g.globalAlpha = 1;
    }
    g.restore();
    if (e.slow > 0 && !flying) {
      g.strokeStyle = 'rgba(140,220,255,0.7)';
      g.lineWidth = Math.max(1, v.ts * 0.03);
      g.beginPath();
      g.arc(x, y, r * 1.35, t * 3, t * 3 + Math.PI * 1.2);
      g.stroke();
    }
    if (e.stunT > 0) drawNet(g, x, y, r * 1.3);
    if (e.hp < e.maxHp) drawHp(g, x, y - r - v.ts * 0.12, e, v.ts, def.ability === 'boss');
  }
}

const whites = new WeakMap<CanvasImageSource, HTMLCanvasElement>();

/** Silhouette blanche d'un sprite (mise en cache), pour l'éclair du coup. */
function whiteOf(spr: HTMLCanvasElement): HTMLCanvasElement {
  let c = whites.get(spr);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = spr.width;
  c.height = spr.height;
  const x = c.getContext('2d');
  if (x) {
    x.drawImage(spr, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#fffbea';
    x.fillRect(0, 0, c.width, c.height);
  }
  whites.set(spr, c);
  return c;
}

function drawNet(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.clip();
  g.strokeStyle = 'rgba(240,230,200,0.85)';
  g.lineWidth = 1;
  for (let k = -3; k <= 3; k++) {
    g.beginPath();
    g.moveTo(x + k * r * 0.33 - r, y - r);
    g.lineTo(x + k * r * 0.33 + r, y + r);
    g.moveTo(x + k * r * 0.33 + r, y - r);
    g.lineTo(x + k * r * 0.33 - r, y + r);
    g.stroke();
  }
  g.restore();
}

function drawHp(g: CanvasRenderingContext2D, x: number, y: number, e: Enemy, ts: number, boss: boolean): void {
  const w = ts * (boss ? 1.4 : 0.6);
  const h = Math.max(3, ts * (boss ? 0.1 : 0.07));
  const f = Math.max(0, e.hp / e.maxHp);
  g.fillStyle = 'rgba(10,10,15,0.75)';
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  g.fillStyle = f > 0.5 ? '#9be36b' : f > 0.25 ? '#ffc94a' : '#ff6b5b';
  g.fillRect(x - w / 2, y, w * f, h);
}

/** Origine de chaque projectile, pour dessiner la cloche des obus. */
export type ShotOrigins = Map<number, { x: number; y: number; d: number }>;

export function drawShots(g: CanvasRenderingContext2D, shots: readonly Shot[], v: View, origins: ShotOrigins): void {
  const alive = new Set<number>();
  for (const sh of shots) {
    alive.add(sh.id);
    let o = origins.get(sh.id);
    if (!o) {
      o = { x: sh.x, y: sh.y, d: Math.max(0.01, Math.hypot(sh.tx - sh.x, sh.ty - sh.y)) };
      origins.set(sh.id, o);
    }
    const x = v.ox + sh.x * v.ts;
    const y = v.oy + sh.y * v.ts;
    const dx = sh.tx - sh.x;
    const dy = sh.ty - sh.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    if (sh.kind === 'chaudiere') {
      const prog = 1 - Math.min(1, d / o.d);
      const hgt = Math.sin(prog * Math.PI) * v.ts * 0.9;
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.ellipse(x, y, v.ts * 0.1, v.ts * 0.06, 0, 0, Math.PI * 2);
      g.fill();
      const grd = g.createRadialGradient(x - 2, y - hgt - 2, 1, x, y - hgt, v.ts * 0.14);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.6, '#d9d9d9');
      grd.addColorStop(1, 'rgba(200,200,200,0.2)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y - hgt, v.ts * 0.13, 0, Math.PI * 2);
      g.fill();
    } else if (sh.kind === 'filet') {
      g.strokeStyle = 'rgba(240,230,200,0.9)';
      g.lineWidth = 1;
      const r = v.ts * 0.16;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.moveTo(x - r, y);
      g.lineTo(x + r, y);
      g.moveTo(x, y - r);
      g.lineTo(x, y + r);
      g.stroke();
    } else if (sh.kind === 'heron') {
      g.strokeStyle = 'rgba(160,240,255,0.35)';
      g.lineWidth = v.ts * 0.12;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - ux * v.ts * 0.4, y - uy * v.ts * 0.4);
      g.lineTo(x, y);
      g.stroke();
      g.strokeStyle = '#effcff';
      g.lineWidth = v.ts * 0.04;
      g.stroke();
    } else {
      g.strokeStyle = '#8a5a1c';
      g.lineWidth = Math.max(1.5, v.ts * 0.04);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - ux * v.ts * 0.3, y - uy * v.ts * 0.3);
      g.lineTo(x, y);
      g.stroke();
      g.fillStyle = '#ffd98a';
      g.beginPath();
      g.arc(x, y, v.ts * 0.04, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (const id of origins.keys()) if (!alive.has(id)) origins.delete(id);
}
