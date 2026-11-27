import { describe, expect, it } from 'vitest';
import { tileCenter } from '../../src/core/grid';
import type { EnemyId, TowerId } from '../../src/core/types';
import { ENEMIES, JAM_TIME } from '../../src/data/enemies';
import { damage, healEnemies, spawnEnemy } from '../../src/sim/enemies';
import { pickTarget, stepShots, stepTowers } from '../../src/sim/towers';
import { advance, must, world } from './helpers';
import type { World } from '../../src/sim/world';

function placeEnemy(w: World, type: EnemyId, tile: number) {
  const c = tileCenter(w.board, tile);
  return spawnEnemy(w, type, 0, { x: c.x, y: c.y, from: -1, to: tile });
}

function addTower(w: World, type: TowerId, tile: number, level = 1) {
  w.state.towers.push({ id: w.state.nextId++, type, level, tile, cd: 0, mode: 'premier', aim: 0, kills: 0 });
  return w.state.towers[w.state.towers.length - 1]!;
}

const waterTile = (w: World) => w.board.kinds.findIndex((k, i) => k === 'water' && i > w.board.w * 4);

describe('combat', () => {
  it('l’armure réduit les dégâts sans descendre sous 25 %', () => {
    const w = world();
    const e = placeEnemy(w, 'carapace', waterTile(w));
    const hp = e.hp;
    damage(w, e, 10, 0);
    expect(hp - e.hp).toBeCloseTo(10 - ENEMIES.carapace.armor);
    const hp2 = e.hp;
    damage(w, e, 4, 0);
    expect(hp2 - e.hp).toBeCloseTo(1);
    const hp3 = e.hp;
    damage(w, e, 10, 1);
    expect(hp3 - e.hp).toBeCloseTo(10);
  });

  it('un Vasard vaincu rapporte son or', () => {
    const w = world();
    const gold = w.state.gold;
    const e = placeEnemy(w, 'tetard', waterTile(w));
    expect(damage(w, e, 9999, 0)).toBe(true);
    expect(w.state.gold).toBe(gold + ENEMIES.tetard.reward);
    expect(w.state.stats.kills).toBe(1);
  });

  it('la Pêcheuse ajoute une prime aux prises dans sa portée', () => {
    const w = world();
    const tile = waterTile(w);
    addTower(w, 'filet', tile - 1, 3);
    const gold = w.state.gold;
    damage(w, placeEnemy(w, 'tetard', tile), 9999, 0);
    expect(w.state.gold).toBe(gold + ENEMIES.tetard.reward + 3);
  });

  it('la Mère-bulle libère trois têtards', () => {
    const w = world();
    const e = placeEnemy(w, 'merebulle', waterTile(w));
    damage(w, e, 99999, 0);
    expect(w.state.enemies.filter((x) => x.type === 'tetard' && x.hp > 0)).toHaveLength(3);
  });

  it('le Nénuphar-ombre soigne les autres mais pas les soigneurs ni le boss', () => {
    const w = world();
    const tile = waterTile(w);
    const h = placeEnemy(w, 'nenuphar', tile);
    const a = placeEnemy(w, 'tetard', tile);
    const boss = placeEnemy(w, 'leviathan', tile);
    a.hp = 5;
    h.hp = 5;
    boss.hp = 5;
    healEnemies(w, 1);
    expect(a.hp).toBeGreaterThan(5);
    expect(h.hp).toBe(5);
    expect(boss.hp).toBe(5);
  });

  it('les soins ne se cumulent pas entre plusieurs Nénuphars', () => {
    const w = world();
    const tile = waterTile(w);
    placeEnemy(w, 'nenuphar', tile);
    placeEnemy(w, 'nenuphar', tile);
    const a = placeEnemy(w, 'tetard', tile);
    a.hp = 1;
    healEnemies(w, 1);
    const one = a.hp - 1;
    const w2 = world();
    placeEnemy(w2, 'nenuphar', tile);
    const b = placeEnemy(w2, 'tetard', tile);
    b.hp = 1;
    healEnemies(w2, 1);
    expect(one).toBeCloseTo(b.hp - 1);
  });

  it('les tours terrestres ignorent les volants, le Héron les vise en priorité', () => {
    const w = world();
    const tile = waterTile(w);
    const fly = placeEnemy(w, 'libellombre', tile);
    const swim = placeEnemy(w, 'tetard', tile);
    swim.left = 0;
    const ch = addTower(w, 'chaudiere', tile - 1);
    const he = addTower(w, 'heron', tile + 1);
    expect(pickTarget(w, ch, 3)).toBe(swim);
    expect(pickTarget(w, he, 4)).toBe(fly);
  });

  it('mode « fort » : vise le plus résistant', () => {
    const w = world();
    const tile = waterTile(w);
    placeEnemy(w, 'tetard', tile);
    const big = placeEnemy(w, 'carapace', tile);
    const t = addTower(w, 'harpon', tile - 1);
    t.mode = 'fort';
    expect(pickTarget(w, t, 3)).toBe(big);
  });

  it('le Héron fait plus de dégâts aux volants', () => {
    const w = world();
    const tile = waterTile(w);
    const fly = placeEnemy(w, 'libellombre', tile);
    fly.hp = fly.maxHp = 1000;
    addTower(w, 'heron', tile - 1);
    stepTowers(w, 1 / 60);
    for (let i = 0; i < 60; i++) stepShots(w, 1 / 60);
    expect(1000 - fly.hp).toBeGreaterThan(40);
  });

  it('la Roue à aubes ralentit les nageurs à portée', () => {
    const w = world();
    const tile = waterTile(w);
    const e = placeEnemy(w, 'tetard', tile);
    addTower(w, 'moulin', tile - 1, 2);
    stepTowers(w, 1 / 60);
    expect(e.slow).toBeCloseTo(0.45);
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('la Chaudière éclabousse un groupe', () => {
    const w = world();
    const tile = waterTile(w);
    const group = [placeEnemy(w, 'tetard', tile), placeEnemy(w, 'tetard', tile), placeEnemy(w, 'tetard', tile)];
    group.forEach((g) => (g.hp = g.maxHp = 500));
    addTower(w, 'chaudiere', tile - 1);
    stepTowers(w, 1 / 60);
    for (let i = 0; i < 120; i++) stepShots(w, 1 / 60);
    for (const g of group) expect(g.hp).toBeLessThan(500);
  });

  it('la Pêcheuse immobilise, mais seulement ralentit le Léviathan', () => {
    const w = world();
    const tile = waterTile(w);
    const e = placeEnemy(w, 'grenouillard', tile);
    e.hp = e.maxHp = 500;
    addTower(w, 'filet', tile - 1);
    stepTowers(w, 1 / 60);
    for (let i = 0; i < 60; i++) stepShots(w, 1 / 60);
    expect(e.stunT).toBeGreaterThan(0);
    const w2 = world();
    const boss = placeEnemy(w2, 'leviathan', tile);
    addTower(w2, 'filet', tile - 1);
    stepTowers(w2, 1 / 60);
    for (let i = 0; i < 60; i++) stepShots(w2, 1 / 60);
    expect(boss.stunT).toBe(0);
    expect(boss.slow).toBeGreaterThan(0);
  });

  it('les volants vont droit au bassin en ignorant les écluses', () => {
    const w = world();
    const e = spawnEnemy(w, 'libellombre', 0);
    const b = tileCenter(w.board, w.board.basins[0] ?? 0);
    expect(e.tx).toBe(b.x);
    w.state.phase = 'wave';
    w.state.spawns = [{ at: 9999, enemy: 'tetard', source: 0 }];
    advance(w, 15);
    expect(w.state.stats.leaks).toBe(1);
  });

  it('l’Anguille-scie grippe une écluse qu’elle frôle', () => {
    const w = world();
    w.state.phase = 'wave';
    w.state.spawns = [{ at: 9999, enemy: 'tetard', source: 0 }];
    spawnEnemy(w, 'anguille', 0);
    let jammed = false;
    for (let i = 0; i < 60 * 8 && !jammed; i++) {
      advance(w, 1 / 60);
      jammed = (w.state.gateJam[0] ?? 0) > 0;
    }
    expect(jammed).toBe(true);
    expect(w.state.gateJam[0]).toBeLessThanOrEqual(JAM_TIME);
    expect(w.events.some((e) => e.type === 'jam')).toBe(true);
  });
});
