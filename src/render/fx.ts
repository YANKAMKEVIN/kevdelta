import { tileCenter, type Board } from '../core/grid';
import { ENEMIES } from '../data/enemies';
import type { SimEvent } from '../sim/state';
import { EYE } from './canvas';
import type { FloatText, Particles } from './particles';

export interface FxState {
  shake: number;
  flash: number;
  flashColor: string;
  texts: FloatText[];
  /** Vague annoncée en grand au centre de l'écran. */
  banner: { text: string; sub: string; life: number } | null;
}

export function newFx(): FxState {
  return { shake: 0, flash: 0, flashColor: '#ffffff', texts: [], banner: null };
}

const SHOT_COLORS: Record<string, string> = {
  harpon: '#ffd98a', heron: '#bff6ff', chaudiere: '#f2f2f2', filet: '#efe4c8', moulin: '#d8fff6',
};

/** Traduit les événements de la simulation en effets visuels. */
export function applyFx(fx: FxState, p: Particles, board: Board, events: readonly SimEvent[]): void {
  for (const e of events) {
    switch (e.type) {
      case 'hit':
        p.burst(e.x, e.y, 4, 1.6, 0.3, 0.05, SHOT_COLORS[e.kind] ?? '#fff');
        break;
      case 'splash':
        p.burst(e.x, e.y, 14, 2.4, 0.5, 0.07, '#e8f6f4');
        p.burst(e.x, e.y, 8, 1.2, 0.9, 0.12, 'rgba(240,240,240,0.5)');
        p.ring(e.x, e.y, e.r, 0.45, 'rgba(255,255,255,0.8)');
        break;
      case 'pulse':
        p.ring(e.x, e.y, e.r, 0.5, 'rgba(200,255,245,0.45)');
        break;
      case 'kill': {
        const big = ENEMIES[e.enemy].ability === 'boss';
        p.burst(e.x, e.y, big ? 60 : 12, big ? 3 : 1.8, big ? 1.2 : 0.6, big ? 0.14 : 0.08, '#2a2430', 2);
        p.burst(e.x, e.y, big ? 30 : 5, 1.4, 0.7, 0.06, EYE);
        p.ring(e.x, e.y, big ? 2.5 : 0.5, 0.4, 'rgba(190,240,230,0.6)');
        fx.texts.push({ x: e.x, y: e.y - 0.2, text: `+${e.gold}`, color: '#ffd36b', life: 1, total: 1 });
        if (big) {
          fx.shake = Math.max(fx.shake, 1);
          fx.flash = 0.6;
          fx.flashColor = '#fff3c8';
        }
        break;
      }
      case 'leak':
        p.burst(e.x, e.y, 18, 2, 0.8, 0.09, '#1f1a26', 1);
        fx.texts.push({ x: e.x, y: e.y - 0.3, text: `−${e.lives}`, color: '#ff6b6b', life: 1.2, total: 1.2 });
        fx.shake = Math.max(fx.shake, 0.35 + e.lives * 0.05);
        fx.flash = Math.max(fx.flash, 0.25);
        fx.flashColor = '#ff3b3b';
        break;
      case 'ram':
        p.burst(e.x, e.y, 24, 3, 0.6, 0.07, '#ffcf6b');
        p.burst(e.x, e.y, 10, 1.5, 0.8, 0.1, '#7a4f2c', 2);
        fx.shake = Math.max(fx.shake, 0.6);
        fx.texts.push({ x: e.x, y: e.y - 0.4, text: 'Vanne enfoncée !', color: '#ffcf6b', life: 1.4, total: 1.4 });
        break;
      case 'jam': {
        const tile = board.gatePair.findIndex((p0) => p0 === e.pair);
        if (tile >= 0) {
          const c = tileCenter(board, tile);
          fx.texts.push({ x: c.x, y: c.y - 0.4, text: 'Grippée !', color: EYE, life: 1.2, total: 1.2 });
          p.burst(c.x, c.y, 10, 1.4, 0.6, 0.06, EYE);
        }
        break;
      }
      case 'gate':
        board.gatePair.forEach((pp, i) => {
          if (pp !== e.pair) return;
          const c = tileCenter(board, i);
          p.burst(c.x, c.y, 12, 1.8, 0.6, 0.06, '#e6fbff', 1.5);
        });
        break;
      case 'heal':
        p.spawn(e.x + (Math.random() - 0.5) * 0.3, e.y, 0, -0.6, 0.8, 0.07, '#c7b1ff');
        break;
      case 'build':
      case 'upgrade': {
        const c = tileCenter(board, e.tile);
        p.burst(c.x, c.y, 16, 1.6, 0.6, 0.07, '#ffd36b', 1);
        p.ring(c.x, c.y, 0.6, 0.4, 'rgba(255,211,107,0.8)');
        break;
      }
      case 'sell': {
        const c = tileCenter(board, e.tile);
        p.burst(c.x, c.y, 12, 1.4, 0.6, 0.08, '#cbbd9a', 1.5);
        fx.texts.push({ x: c.x, y: c.y - 0.3, text: `+${e.gold}`, color: '#ffd36b', life: 1, total: 1 });
        break;
      }
      case 'flush':
        fx.flash = 0.45;
        fx.flashColor = '#9fe8ff';
        fx.shake = Math.max(fx.shake, 0.4);
        break;
      case 'spawn':
        p.burst(e.x, e.y, 6, 0.8, 0.5, 0.07, '#18202a');
        break;
      case 'waveStart':
        fx.banner = { text: `Vague ${e.wave}`, sub: e.bonus > 0 ? `+${e.bonus} or` : 'La Vase arrive', life: 2 };
        break;
      default:
        break;
    }
  }
}

const MAX_TEXTS = 14;

export function updateFx(fx: FxState, dt: number): void {
  if (fx.texts.length > MAX_TEXTS) fx.texts.splice(0, fx.texts.length - MAX_TEXTS);
  fx.shake = Math.max(0, fx.shake - dt * 2.2);
  fx.flash = Math.max(0, fx.flash - dt * 1.6);
  for (const t of fx.texts) {
    t.life -= dt;
    t.y -= dt * 0.7;
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);
  if (fx.banner) {
    fx.banner.life -= dt;
    if (fx.banner.life <= 0) fx.banner = null;
  }
}
