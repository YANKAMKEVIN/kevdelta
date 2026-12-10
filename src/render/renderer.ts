import { tileCenter } from '../core/grid';
import type { TowerId } from '../core/types';
import { DISTRICTS } from '../data/districts';
import { ENEMIES } from '../data/enemies';
import { towerLevel } from '../data/towers';
import type { SimEvent } from '../sim/state';
import type { World } from '../sim/world';
import { glowSprite, hash01, rgba } from './canvas';
import { drawEnemies, drawShots, drawTowers, type Facing, type ShotOrigins, type View } from './entities';
import { applyFx, newFx, updateFx, type FxState } from './fx';
import { drawGates } from './gates';
import { renderGround } from './ground';
import { renderSurround } from './surround';
import { computeLayout, type Insets, type Layout } from './layout';
import { Particles } from './particles';
import { ageImpacts, drawImpacts, impactsFrom, type Impact } from './impacts';
import { computeFlow, drawFlow, renderWaterBase, type FlowVec } from './water';
import { clearTowerCache } from './towerArt';
import { clearEnemyCache } from './enemyArt';
import { bannerScale, coinCount, coinPos, coinsDone, HURT_DUR, streakCount, streakWord, textPop, vibeFor } from './juice';

/** Pièces lâchées par un Vasard abattu, en vol vers le compteur d'or (coordonnées écran CSS). */
interface CoinFlight {
  x: number;
  y: number;
  n: number;
  age: number;
  /** Or porté par la volée : le compteur ne l'affiche qu'à l'arrivée. */
  gold: number;
}

export interface Overlay {
  /** Case sélectionnée (quai vide ou tour). */
  selected: number;
  /** Aperçu de construction. */
  preview: TowerId | null;
  /** Montrer les quais constructibles. */
  showBuildable: boolean;
}

export interface QualityLevel {
  dprCap: number;
  particles: number;
  ambient: boolean;
}

export const QUALITY: Record<'haute' | 'basse', QualityLevel> = {
  haute: { dprCap: 2, particles: 1, ambient: true },
  basse: { dprCap: 1.25, particles: 0.45, ambient: false },
};

export class Renderer {
  readonly g: CanvasRenderingContext2D;
  layout: Layout = { ts: 32, ox: 0, oy: 0, width: 1, height: 1, dpr: 1 };
  quality: QualityLevel = QUALITY.haute;
  readonly particles = new Particles(700);
  fx: FxState = newFx();
  private world: World | null = null;
  private ground: HTMLCanvasElement | null = null;
  private surround: HTMLCanvasElement | null = null;
  private water: HTMLCanvasElement | null = null;
  private flow: FlowVec[] = [];
  private flowKey = '';
  private gateAnim: number[] = [];
  private facing: Facing = new Map();
  private origins: ShotOrigins = new Map();
  private recoil = new Map<number, number>();
  private lamps: { x: number; y: number; s: number }[] = [];
  private glow: HTMLCanvasElement | null = null;
  private lightning = 0;
  private nextBolt = 6;
  private insets: Insets = { top: 0, bottom: 0, left: 0, right: 0 };
  onThunder: (() => void) | null = null;
  /** Tressaillement des Vasards touchés : identifiant → âge du coup (s). */
  readonly hurt = new Map<number, number>();
  private coins: CoinFlight[] = [];
  private killTimes: number[] = [];
  private clock = 0;
  /** Point d'arrivée des pièces (centre du compteur d'or), en coordonnées écran CSS. */
  coinTarget: (() => { x: number; y: number } | null) | null = null;
  /** Appelé quand une volée de pièces touche le compteur. */
  onCoins: (() => void) | null = null;
  /** Vibration demandée (motif Android). */
  onVibe: ((pattern: number[]) => void) | null = null;
  /** Compteurs pour les tests de bout en bout. */
  readonly juiceStats = { hurts: 0, coins: 0, landed: 0, streaks: 0, best: 0, impacts: {} as Record<string, number> };
  /** Marques d'impact propres à chaque tour (1.6). */
  private impacts: Impact[] = [];
  private impactSeed = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    const g = canvas.getContext('2d', { alpha: false });
    if (!g) throw new Error('Canvas 2D indisponible');
    this.g = g;
  }

  setWorld(world: World | null): void {
    this.world = world;
    this.facing.clear();
    this.origins.clear();
    this.recoil.clear();
    this.hurt.clear();
    this.coins = [];
    this.killTimes = [];
    this.particles.clear();
    this.impacts = [];
    this.fx = newFx();
    this.gateAnim = [];
    this.flowKey = '';
    this.rebuild();
  }

  resize(width: number, height: number, deviceDpr: number, insets: Insets): void {
    const dpr = Math.min(deviceDpr, this.quality.dprCap);
    this.insets = insets;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    const board = this.world?.board;
    this.layout = computeLayout(width, height, board?.w ?? 9, board?.h ?? 14, insets, dpr);
    this.rebuild();
  }

  setQuality(q: QualityLevel): void {
    if (q === this.quality) return;
    this.quality = q;
    this.particles.density = q.particles;
    this.resize(this.layout.width, this.layout.height, window.devicePixelRatio || 1, this.insets);
  }

  private rebuild(): void {
    const w = this.world;
    clearTowerCache();
    clearEnemyCache();
    if (!w) {
      this.ground = null;
      this.water = null;
      this.surround = null;
      return;
    }
    const d = DISTRICTS[w.level.district];
    const { ts, dpr } = this.layout;
    this.ground = renderGround(w.board, d, ts, dpr);
    this.surround = renderSurround(w.board, d, this.layout, dpr);
    this.water = renderWaterBase(w.board, d, ts, dpr);
    this.glow = glowSprite(ts * 1.1 * dpr, d.palette.light, 0.55);
    this.lamps = [];
    w.board.kinds.forEach((k, i) => {
      const c = tileCenter(w.board, i);
      if (k === 'deco' && (Math.floor(i / w.board.w) === w.board.h - 1 || Math.floor(i / w.board.w) === 0)) this.lamps.push({ ...c, s: 1 });
      else if (k === 'land' && hash01(i, 50) < 0.08) this.lamps.push({ ...c, s: 0.6 });
      else if (k === 'basin') this.lamps.push({ ...c, s: 1.3 });
    });
  }

  view(): View {
    const shake = this.fx.shake;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * this.layout.ts * 0.25 : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * this.layout.ts * 0.25 : 0;
    return { ts: this.layout.ts, ox: this.layout.ox + sx, oy: this.layout.oy + sy, dpr: this.layout.dpr };
  }

  handleEvents(events: readonly SimEvent[]): void {
    const w = this.world;
    if (!w) return;
    applyFx(this.fx, this.particles, w.board, events);
    for (const i of impactsFrom(events, this.impactSeed++)) {
      this.impacts.push(i);
      this.juiceStats.impacts[i.kind] = (this.juiceStats.impacts[i.kind] ?? 0) + 1;
    }
    const v = this.view();
    for (const e of events) {
      if (e.type === 'hurt') {
        this.hurt.set(e.id, 0);
        this.juiceStats.hurts++;
      } else if (e.type === 'kill') {
        const boss = ENEMIES[e.enemy].ability === 'boss';
        const n = coinCount(e.gold) + (boss ? 4 : 0);
        if (this.coins.length < 24) this.coins.push({ x: v.ox + e.x * v.ts, y: v.oy + e.y * v.ts, n: Math.min(10, n), age: 0, gold: e.gold });
        this.juiceStats.coins += n;
        this.killTimes.push(this.clock);
        this.killTimes = this.killTimes.filter((t) => this.clock - t <= 1.4);
        const streak = streakCount(this.killTimes, this.clock);
        this.juiceStats.best = Math.max(this.juiceStats.best, streak);
        const word = streakWord(streak);
        if (word) {
          this.fx.texts.push({ x: e.x, y: e.y - 0.6, text: word, color: '#fff2c4', life: 1.3, total: 1.3, big: true });
          this.juiceStats.streaks++;
          this.onVibe?.(vibeFor('streak'));
        }
        if (boss) this.onVibe?.(vibeFor('boss'));
      } else if (e.type === 'waveStart') this.onVibe?.(vibeFor('wave'));
      else if (e.type === 'leak') this.onVibe?.(vibeFor('leak'));
      if (e.type === 'shot') {
        const t = w.state.towers.find((tt) => {
          const c = tileCenter(w.board, tt.tile);
          return Math.abs(c.x - e.x) < 0.01 && Math.abs(c.y - e.y) < 0.01;
        });
        if (t) this.recoil.set(t.id, 1);
      }
    }
  }

  draw(t: number, dt: number, overlay: Overlay): void {
    const g = this.g;
    const L = this.layout;
    const w = this.world;
    g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    const d = w ? DISTRICTS[w.level.district] : DISTRICTS.faubourgs;
    const bg = g.createLinearGradient(0, 0, 0, L.height);
    bg.addColorStop(0, d.id === 'docks' ? '#081a2c' : '#0a2238');
    bg.addColorStop(1, d.id === 'docks' ? '#040e1a' : '#071a2c');
    g.fillStyle = bg;
    g.fillRect(0, 0, L.width, L.height);
    if (!w || !this.ground || !this.water) return;
    this.particles.update(dt);
    this.impacts = ageImpacts(this.impacts, dt);
    updateFx(this.fx, dt);
    this.clock += dt;
    for (const [id, age] of this.hurt) {
      if (age + dt >= HURT_DUR) this.hurt.delete(id);
      else this.hurt.set(id, age + dt);
    }
    for (const [id, k] of this.recoil) {
      const nk = k - dt * 6;
      if (nk <= 0) this.recoil.delete(id);
      else this.recoil.set(id, nk);
    }
    if (this.surround) g.drawImage(this.surround, 0, 0, L.width, L.height);
    const v = this.view();
    const mw = w.board.w * v.ts;
    const mh = w.board.h * v.ts;
    // Cadre du plateau.
    g.fillStyle = 'rgba(242,246,250,0.9)';
    g.fillRect(v.ox - 2, v.oy - 2, mw + 4, mh + 4);
    g.drawImage(this.water, v.ox, v.oy, mw, mh);
    const key = w.state.gates.join('');
    if (key !== this.flowKey) {
      this.flow = computeFlow(w.board, w.state.gates, w.fieldSmall);
      this.flowKey = key;
    }
    drawFlow(g, w.board, this.flow, v.ts, v.ox, v.oy, t);
    g.drawImage(this.ground, v.ox, v.oy, mw, mh);
    drawGates(g, w.board, w.state, v.ts, v.ox, v.oy, t, this.gateAnim);
    this.drawOverlay(g, w, v, overlay, t);
    drawTowers(g, w.board, w.state, v, this.recoil);
    drawEnemies(g, w.state, v, this.facing, t, false, this.hurt);
    drawShots(g, w.state.shots, v, this.origins);
    this.particles.draw(g, v.ts, v.ox, v.oy);
    drawImpacts(g, this.impacts, v.ts, v.ox, v.oy);
    drawEnemies(g, w.state, v, this.facing, t, true, this.hurt);
    this.drawAmbient(g, w, v, t, dt, d.id, mw, mh);
    this.drawTexts(g, v);
    this.drawCoins(g, dt);
    if (this.facing.size > w.state.enemies.length + 50) {
      const ids = new Set(w.state.enemies.map((e) => e.id));
      for (const id of this.facing.keys()) if (!ids.has(id)) this.facing.delete(id);
    }
  }

  private drawOverlay(g: CanvasRenderingContext2D, w: World, v: View, o: Overlay, t: number): void {
    if (o.showBuildable) {
      g.fillStyle = 'rgba(255,224,150,0.10)';
      g.strokeStyle = 'rgba(255,224,150,0.35)';
      g.lineWidth = 1;
      w.board.kinds.forEach((k, i) => {
        if (k !== 'land' || w.state.towers.some((tt) => tt.tile === i)) return;
        const x = v.ox + (i % w.board.w) * v.ts;
        const y = v.oy + Math.floor(i / w.board.w) * v.ts;
        g.fillRect(x + v.ts * 0.12, y + v.ts * 0.12, v.ts * 0.76, v.ts * 0.76);
        g.strokeRect(x + v.ts * 0.12, y + v.ts * 0.12, v.ts * 0.76, v.ts * 0.76);
      });
    }
    if (o.selected < 0) return;
    const c = tileCenter(w.board, o.selected);
    const x = v.ox + c.x * v.ts;
    const y = v.oy + c.y * v.ts;
    const tower = w.state.towers.find((tt) => tt.tile === o.selected);
    let range = 0;
    if (tower) range = towerLevel(tower.type, tower.level).range * w.state.mods.range;
    else if (o.preview) range = towerLevel(o.preview, 1).range * w.state.mods.range;
    if (range > 0) {
      g.fillStyle = 'rgba(255,214,120,0.12)';
      g.strokeStyle = 'rgba(255,214,120,0.8)';
      g.lineWidth = 2;
      g.setLineDash([6, 5]);
      g.beginPath();
      g.arc(x, y, range * v.ts, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.setLineDash([]);
    }
    const pulse = 0.5 + Math.sin(t * 5) * 0.2;
    g.strokeStyle = `rgba(255,236,170,${pulse + 0.3})`;
    g.lineWidth = 3;
    g.strokeRect(x - v.ts / 2 + 2, y - v.ts / 2 + 2, v.ts - 4, v.ts - 4);
    if (o.preview && !tower) {
      g.globalAlpha = 0.65;
      drawTowers(g, w.board, { ...w.state, towers: [{ id: -1, type: o.preview, level: 1, tile: o.selected, cd: 0, mode: 'premier', aim: -Math.PI / 4, kills: 0 }] }, v, new Map());
      g.globalAlpha = 1;
    }
  }

  private drawAmbient(g: CanvasRenderingContext2D, w: World, v: View, t: number, dt: number, district: string, mw: number, mh: number): void {
    if (this.quality.ambient && this.glow) {
      g.globalCompositeOperation = 'lighter';
      for (const l of this.lamps) {
        const flick = 0.85 + Math.sin(t * 7 + l.x * 3) * 0.08 + Math.sin(t * 13 + l.y) * 0.05;
        const s = (this.glow.width / v.dpr) * l.s * flick;
        g.globalAlpha = district === 'faubourgs' ? 0.45 : 0.75;
        g.drawImage(this.glow, v.ox + l.x * v.ts - s / 2, v.oy + l.y * v.ts - s / 2, s, s);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    const d = DISTRICTS[w.level.district];
    g.fillStyle = d.palette.fog;
    g.fillRect(v.ox, v.oy, mw, mh);
    if (district === 'docks' && this.quality.ambient) {
      for (let k = 0; k < 3; k++) {
        this.particles.spawn(Math.random() * w.board.w, -0.2, -1.2, 9 + Math.random() * 3, 1.6, 0.025, 'rgba(180,200,230,0.45)', 2);
      }
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.lightning = 1;
        this.nextBolt = 7 + Math.random() * 9;
        this.onThunder?.();
      }
    } else if (this.quality.ambient && Math.random() < dt * 3) {
      const color = district === 'faubourgs' ? 'rgba(255,240,200,0.7)' : 'rgba(255,200,110,0.85)';
      this.particles.spawn(Math.random() * w.board.w, Math.random() * w.board.h, (Math.random() - 0.5) * 0.3, -0.15, 3, 0.05, color);
    }
    if (this.lightning > 0) {
      g.fillStyle = `rgba(220,230,255,${(this.lightning * 0.45).toFixed(3)})`;
      g.fillRect(0, 0, this.layout.width, this.layout.height);
      this.lightning = Math.max(0, this.lightning - dt * 3);
    }
    // Vignette.
    const vg = g.createRadialGradient(v.ox + mw / 2, v.oy + mh / 2, mh * 0.35, v.ox + mw / 2, v.oy + mh / 2, mh * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, district === 'docks' ? 'rgba(0,0,10,0.55)' : 'rgba(10,5,0,0.3)');
    g.fillStyle = vg;
    g.fillRect(v.ox, v.oy, mw, mh);
    if (this.fx.flash > 0) {
      g.fillStyle = rgba(this.fx.flashColor.length === 7 ? this.fx.flashColor : '#ffffff', this.fx.flash * 0.35);
      g.fillRect(0, 0, this.layout.width, this.layout.height);
    }
  }

  private drawTexts(g: CanvasRenderingContext2D, v: View): void {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const tx of this.fx.texts) {
      g.globalAlpha = Math.min(1, tx.life * 2);
      const pop = textPop(tx.life, tx.total ?? 1);
      g.font = `900 ${Math.round(v.ts * (tx.big ? 0.62 : 0.44) * pop)}px Figtree, system-ui, sans-serif`;
      g.lineWidth = tx.big ? 5 : 3.5;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(15,10,5,0.8)';
      g.strokeText(tx.text, v.ox + tx.x * v.ts, v.oy + tx.y * v.ts);
      g.fillStyle = tx.color;
      g.fillText(tx.text, v.ox + tx.x * v.ts, v.oy + tx.y * v.ts);
    }
    g.globalAlpha = 1;
    const b = this.fx.banner;
    if (b) {
      const a = Math.min(1, b.life * 2, (2 - b.life) * 4);
      const cx = this.layout.ox + (this.world?.board.w ?? 9) * v.ts * 0.5;
      const cy = this.layout.oy + v.ts * 3.2;
      g.globalAlpha = Math.max(0, a);
      const bs = bannerScale(b.life);
      // Bandeau sombre derrière le titre, pour qu'il se lise sur l'eau.
      const bw = this.layout.width;
      const bandH = v.ts * 1.9 * Math.max(0.2, bs);
      const band = g.createLinearGradient(0, cy - bandH / 2, 0, cy + bandH / 2);
      band.addColorStop(0, 'rgba(10,34,56,0)');
      band.addColorStop(0.25, 'rgba(10,34,56,0.72)');
      band.addColorStop(0.75, 'rgba(10,34,56,0.72)');
      band.addColorStop(1, 'rgba(10,34,56,0)');
      g.fillStyle = band;
      g.fillRect(0, cy - bandH / 2 + v.ts * 0.2, bw, bandH);
      g.save();
      g.translate(cx, cy);
      g.scale(bs, bs);
      g.translate(-cx, -cy);
      g.font = `900 ${Math.round(v.ts * 1.05)}px 'Big Shoulders Stencil', Impact, sans-serif`;
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(10,34,56,0.85)';
      g.strokeText(b.text, cx, cy);
      g.fillStyle = '#f2f6fa';
      g.fillText(b.text, cx, cy);
      g.font = `700 ${Math.round(v.ts * 0.38)}px Figtree, system-ui, sans-serif`;
      g.lineWidth = 3;
      g.strokeText(b.sub, cx, cy + v.ts * 0.75);
      g.fillStyle = '#f5ead2';
      g.fillText(b.sub, cx, cy + v.ts * 0.75);
      g.restore();
      g.globalAlpha = 1;
    }
  }

  /** Or encore en vol (pas encore affiché par le compteur). */
  pendingGold(): number {
    let sum = 0;
    for (const c of this.coins) sum += c.gold;
    return sum;
  }

  /** Pièces qui volent du Vasard abattu jusqu'au compteur d'or ; le compteur rebondit à leur arrivée. */
  private drawCoins(g: CanvasRenderingContext2D, dt: number): void {
    if (!this.coins.length) return;
    const to = this.coinTarget?.() ?? { x: this.layout.width * 0.3, y: 24 };
    const r = Math.max(7, this.layout.ts * 0.22);
    const keep: CoinFlight[] = [];
    for (const c of this.coins) {
      c.age += dt;
      for (let i = 0; i < c.n; i++) {
        const p = coinPos(c, to, i, c.age);
        if (!p) continue;
        const rr = r * p.scale;
        // Traînée dorée derrière la pièce en vol.
        const back = coinPos(c, to, i, c.age - 0.05);
        if (back && c.age > 0.15) {
          g.strokeStyle = 'rgba(255,214,90,0.45)';
          g.lineWidth = rr * 1.1;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(back.x, back.y);
          g.lineTo(p.x, p.y);
          g.stroke();
        }
        const spin = Math.abs(Math.cos(c.age * 9 + i));
        g.fillStyle = '#a8650f';
        g.beginPath();
        g.ellipse(p.x, p.y + rr * 0.18, rr * Math.max(0.3, spin), rr, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffd34d';
        g.beginPath();
        g.ellipse(p.x, p.y, rr * Math.max(0.25, spin) * 0.92, rr * 0.92, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,250,215,0.9)';
        g.beginPath();
        g.ellipse(p.x - rr * 0.25 * spin, p.y - rr * 0.3, rr * 0.22 * spin + 0.5, rr * 0.18, 0, 0, Math.PI * 2);
        g.fill();
      }
      if (c.age >= coinsDone(c.n)) {
        this.juiceStats.landed++;
        this.onCoins?.();
      } else keep.push(c);
    }
    this.coins = keep;
  }
}
