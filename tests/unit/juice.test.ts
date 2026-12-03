// Le canal qui répond : tressaillement au coup, pièces qui volent au compteur, séries saluées, vibrations.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { tileCenter } from '../../src/core/grid';
import { damage, spawnEnemy } from '../../src/sim/enemies';
import {
  bannerScale,
  coinCount,
  coinDelay,
  coinPos,
  coinsDone,
  COIN_FLIGHT,
  HURT_DUR,
  hurtPulse,
  streakCount,
  streakWord,
  textPop,
  vibeFor,
} from '../../src/render/juice';
import { world } from './helpers';

describe('tressaillement au coup', () => {
  it('écrase et illumine le Vasard, puis revient au repos en 0,14 s', () => {
    const p0 = hurtPulse(0);
    expect(p0.sx).toBeGreaterThan(1.15);
    expect(p0.sy).toBeLessThan(0.9);
    expect(p0.flash).toBeGreaterThan(0.7);
    const mid = hurtPulse(HURT_DUR / 2);
    expect(mid.flash).toBeLessThan(p0.flash);
    expect(mid.flash).toBeGreaterThan(0);
    expect(hurtPulse(HURT_DUR)).toEqual({ sx: 1, sy: 1, flash: 0 });
    expect(hurtPulse(-1)).toEqual({ sx: 1, sy: 1, flash: 0 });
  });

  it('la simulation signale chaque coup encaissé, pas le coup fatal', () => {
    const w = world();
    const tile = w.board.kinds.findIndex((k, i) => k === 'water' && i > w.board.w * 4);
    const c = tileCenter(w.board, tile);
    const e = spawnEnemy(w, 'tetard', 0, { x: c.x, y: c.y, from: -1, to: tile });
    w.events.length = 0;
    damage(w, e, 0.5, 0);
    expect(w.events).toContainEqual({ type: 'hurt', id: e.id });
    w.events.length = 0;
    damage(w, e, 9999, 1);
    expect(w.events.some((ev) => ev.type === 'hurt')).toBe(false);
    expect(w.events.some((ev) => ev.type === 'kill')).toBe(true);
  });
});

describe('pièces qui volent au compteur', () => {
  it('plus de pièces pour un plus gros gain, entre 1 et 6', () => {
    expect(coinCount(0)).toBe(0);
    expect(coinCount(1)).toBe(1);
    expect(coinCount(4)).toBe(2);
    expect(coinCount(12)).toBeGreaterThan(coinCount(4));
    expect(coinCount(500)).toBe(6);
  });

  it('chaque pièce jaillit du Vasard puis arrive pile sur le compteur', () => {
    const from = { x: 200, y: 600 };
    const to = { x: 120, y: 30 };
    for (let i = 0; i < 6; i++) {
      const start = coinPos(from, to, i, 0)!;
      expect(start.x).toBeCloseTo(from.x);
      expect(start.y).toBeCloseTo(from.y);
      const popped = coinPos(from, to, i, coinDelay(i))!;
      expect(Math.hypot(popped.x - from.x, popped.y - from.y)).toBeGreaterThan(20);
      const almost = coinPos(from, to, i, coinDelay(i) + COIN_FLIGHT * 0.999)!;
      expect(Math.hypot(almost.x - to.x, almost.y - to.y)).toBeLessThan(3);
      expect(coinPos(from, to, i, coinDelay(i) + COIN_FLIGHT + 1e-6)).toBeNull();
    }
  });

  it('les pièces suivent un arc, pas une ligne droite, et arrivent en file', () => {
    const from = { x: 200, y: 600 };
    const to = { x: 120, y: 30 };
    const i = 1;
    const mid = coinPos(from, to, i, coinDelay(i) + COIN_FLIGHT * 0.5)!;
    // Distance au segment pop → compteur : l'arc s'en écarte nettement.
    const pop = coinPos(from, to, i, coinDelay(i))!;
    const dx = to.x - pop.x;
    const dy = to.y - pop.y;
    const off = Math.abs(dy * (mid.x - pop.x) - dx * (mid.y - pop.y)) / Math.hypot(dx, dy);
    expect(off).toBeGreaterThan(10);
    expect(coinDelay(1)).toBeGreaterThan(coinDelay(0));
    expect(coinsDone(3)).toBeCloseTo(coinDelay(2) + COIN_FLIGHT);
    expect(coinsDone(0)).toBe(0);
    // Toute la volée arrive en moins d'une seconde.
    expect(coinsDone(6)).toBeLessThan(1.1);
  });

  it('la pièce accélère en approchant (elle « file » vers le compteur)', () => {
    const from = { x: 200, y: 600 };
    const to = { x: 120, y: 30 };
    const d = coinDelay(0);
    const a = coinPos(from, to, 0, d + COIN_FLIGHT * 0.1)!;
    const b = coinPos(from, to, 0, d + COIN_FLIGHT * 0.2)!;
    const c = coinPos(from, to, 0, d + COIN_FLIGHT * 0.8)!;
    const e = coinPos(from, to, 0, d + COIN_FLIGHT * 0.9)!;
    expect(Math.hypot(e.x - c.x, e.y - c.y)).toBeGreaterThan(Math.hypot(b.x - a.x, b.y - a.y));
  });
});

describe('séries', () => {
  it('compte les abattages de la fenêtre glissante', () => {
    expect(streakCount([0, 0.5, 1, 3], 1.2)).toBe(3);
    expect(streakCount([0, 0.5, 1, 3], 3)).toBe(1);
    expect(streakCount([], 1)).toBe(0);
  });

  it('salue les paliers 3, 5, 8 et 12, une seule fois chacun', () => {
    const words = Array.from({ length: 14 }, (_, i) => streakWord(i + 1));
    expect(words.filter(Boolean)).toEqual(['Triplé !', 'Carnage !', 'Razzia !', 'Grand nettoyage !']);
    expect(streakWord(2)).toBeNull();
    expect(streakWord(4)).toBeNull();
  });
});

describe('vibrations', () => {
  it('le boss vibre plus fort qu’une série, une série plus qu’un début de vague', () => {
    const total = (p: number[]) => p.reduce((a, b) => a + b, 0);
    expect(total(vibeFor('boss'))).toBeGreaterThan(total(vibeFor('streak')));
    expect(total(vibeFor('streak'))).toBeGreaterThan(total(vibeFor('wave')));
    expect(vibeFor('leak')).toEqual([40]);
  });

  it('la session ne vibre que si le réglage est actif et hors démonstration', () => {
    const src = readFileSync('src/game/session.ts', 'utf8');
    expect(src).toMatch(/onVibe = o\.vibrate && !o\.attract/);
  });
});

describe('textes et bannière', () => {
  it('les gains rebondissent à l’apparition puis se posent', () => {
    expect(textPop(1, 1)).toBeCloseTo(0.5);
    let peak = 0;
    for (let age = 0; age < 0.3; age += 0.01) peak = Math.max(peak, textPop(1 - age, 1));
    expect(peak).toBeGreaterThan(1.15);
    expect(peak).toBeLessThan(1.35);
    expect(textPop(0.5, 1)).toBe(1);
  });

  it('la bannière de vague part de 0, dépasse légèrement, puis tient à 1', () => {
    expect(bannerScale(2)).toBeCloseTo(0, 5);
    let peak = 0;
    for (let age = 0; age < 0.35; age += 0.01) peak = Math.max(peak, bannerScale(2 - age));
    expect(peak).toBeGreaterThan(1.03);
    expect(bannerScale(1)).toBe(1);
  });
});
