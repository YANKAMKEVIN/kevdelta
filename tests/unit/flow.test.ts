import { describe, expect, it } from 'vitest';
import { apply } from '../../src/sim/commands';
import { BETWEEN_TIME } from '../../src/sim/state';
import { waveBonus } from '../../src/sim/waves';
import { advance, must, world } from './helpers';

describe('déroulé des vagues', () => {
  it('rien ne bouge pendant la préparation', () => {
    const w = world();
    advance(w, 30);
    expect(w.state.enemies).toHaveLength(0);
    expect(w.state.phase).toBe('prep');
  });

  it('lance une vague puis enchaîne après le compte à rebours', () => {
    const w = world();
    must(w, { type: 'wave' });
    expect(w.state.wave).toBe(1);
    expect(w.state.phase).toBe('wave');
    advance(w, 1);
    expect(w.state.enemies.length).toBeGreaterThan(0);
    for (let i = 0; i < 6000 && w.state.phase === 'wave'; i++) advance(w, 1 / 60);
    expect(w.state.phase).toBe('between');
    expect(w.state.countdown).toBeCloseTo(BETWEEN_TIME, 0);
    advance(w, BETWEEN_TIME + 0.1);
    expect(w.state.wave).toBe(2);
  });

  it('appeler la vague en avance rapporte une prime', () => {
    const w = world();
    must(w, { type: 'wave' });
    while (w.state.phase === 'wave') advance(w, 0.5);
    advance(w, 2);
    const bonus = waveBonus(w);
    expect(bonus).toBeGreaterThan(12);
    const gold = w.state.gold;
    must(w, { type: 'wave' });
    expect(w.state.gold).toBe(gold + bonus);
  });

  it('la Vase qui atteint le bassin coûte des vies, et la partie est perdue à zéro', () => {
    const w = world();
    w.state.lives = 2;
    must(w, { type: 'wave' });
    advance(w, 120);
    expect(w.state.phase).toBe('lost');
    expect(w.state.lives).toBe(0);
    expect(w.state.stats.leaks).toBeGreaterThanOrEqual(2);
    expect(w.events.some((e) => e.type === 'lost')).toBe(true);
  });

  it('gagne quand toutes les vagues sont vaincues', () => {
    const w = world();
    w.state.totalWaves = 1;
    w.state.towers.push({ id: 999, type: 'heron', level: 3, tile: 21, cd: 0, mode: 'premier', aim: 0, kills: 0 });
    w.state.mods.damage = 50;
    must(w, { type: 'wave' });
    advance(w, 60);
    expect(w.state.phase).toBe('won');
    expect(apply(w, { type: 'wave' }).ok).toBe(false);
  });

  it('les Vasards suivent le chemin ouvert le plus court', () => {
    const w = world();
    must(w, { type: 'wave' });
    const visited = new Set<number>();
    for (let i = 0; i < 60 * 20; i++) {
      advance(w, 1 / 60);
      for (const e of w.state.enemies) visited.add(e.to);
    }
    const closed = w.board.kinds.findIndex((k, i) => k === 'gate' && w.board.gateSide[i] === 1);
    const open = w.board.kinds.findIndex((k, i) => k === 'gate' && w.board.gateSide[i] === 0);
    expect(visited.has(open)).toBe(true);
    expect(visited.has(closed)).toBe(false);
  });
});
