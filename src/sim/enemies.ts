import { bestNeighbor, isGateOpen, neighbors, tileCenter, INF } from '../core/grid';
import { round3 } from '../core/math';
import type { EnemyId } from '../core/types';
import { ENEMIES, HEAL_RADIUS, HEAL_RATE, JAM_TIME } from '../data/enemies';
import { towerLevel } from '../data/towers';
import { RAM_JAM, RAM_TIME, type Enemy } from './state';
import { emit, refreshFields, type World } from './world';

/** Multiplicateur de points de vie selon le niveau, la difficulté et la vague. */
export function hpScale(world: World): number {
  const s = world.state;
  const w = Math.max(0, s.wave - 1);
  const base = s.endless ? 1 + 0.09 * w : world.level.hpMul * (1 + 0.05 * w);
  return base * (s.hard ? 1.3 : 1);
}

export function spawnEnemy(world: World, type: EnemyId, sourceIndex: number, at?: { x: number; y: number; from: number; to: number }): Enemy {
  const s = world.state;
  const def = ENEMIES[type];
  const src = world.board.sources[sourceIndex % world.board.sources.length] ?? 0;
  const c = tileCenter(world.board, src);
  const basin = nearestBasin(world, c.x, c.y);
  const hp = Math.round(def.hp * hpScale(world));
  const e: Enemy = {
    id: s.nextId++,
    type,
    hp,
    maxHp: hp,
    x: at ? at.x : c.x,
    y: at ? at.y : c.y - 0.45,
    from: at ? at.from : -1,
    to: at ? at.to : src,
    slow: 0,
    slowT: 0,
    stunT: 0,
    ramT: 0,
    tx: basin.x,
    ty: basin.y,
    left: 0,
  };
  e.left = remaining(world, e);
  s.enemies.push(e);
  emit(world, { type: 'spawn', enemy: type, x: e.x, y: e.y });
  return e;
}

function nearestBasin(world: World, x: number, y: number): { x: number; y: number } {
  let best = { x, y };
  let bd = INF;
  for (const b of world.board.basins) {
    const c = tileCenter(world.board, b);
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

export function fieldFor(world: World, e: Enemy): number[] {
  return ENEMIES[e.type].large ? world.fieldLarge : world.fieldSmall;
}

/** Distance restante jusqu'au bassin, en cases. */
export function remaining(world: World, e: Enemy): number {
  if (ENEMIES[e.type].flying) return Math.hypot(e.tx - e.x, e.ty - e.y);
  const c = tileCenter(world.board, e.to);
  const d = fieldFor(world, e)[e.to] ?? INF;
  return (d >= INF ? 99 : d) + Math.hypot(c.x - e.x, c.y - e.y);
}

/** Bloque une écluse (Anguille-scie ou vanne enfoncée). */
export function jamPair(world: World, pair: number, time: number): void {
  const s = world.state;
  if ((s.gateJam[pair] ?? 0) <= 0) emit(world, { type: 'jam', pair });
  s.gateJam[pair] = Math.max(s.gateJam[pair] ?? 0, time);
}

function arrive(world: World, e: Enemy): void {
  const board = world.board;
  const def = ENEMIES[e.type];
  const cur = e.to;
  if (def.ability === 'jam') {
    for (const t of [cur, ...neighbors(board, cur)]) {
      const pair = board.gatePair[t] ?? -1;
      if (pair >= 0) jamPair(world, pair, JAM_TIME);
    }
  }
  const nxt = bestNeighbor(board, world.state.gates, fieldFor(world, e), cur, !!def.large, e.from);
  if (nxt < 0) return;
  e.from = cur;
  e.to = nxt;
  if (board.kinds[nxt] === 'gate' && !isGateOpen(board, world.state.gates, nxt)) e.ramT = RAM_TIME;
}

/** Le grand Vasard a fini d'enfoncer la vanne : elle s'ouvre et reste grippée. */
function breakGate(world: World, e: Enemy): void {
  const board = world.board;
  const pair = board.gatePair[e.to] ?? -1;
  if (pair < 0) return;
  world.state.gates[pair] = board.gateSide[e.to] ?? 0;
  world.state.stats.rams++;
  jamPair(world, pair, RAM_JAM);
  refreshFields(world);
  const c = tileCenter(board, e.to);
  emit(world, { type: 'ram', pair, x: c.x, y: c.y });
}

export function moveEnemies(world: World, dt: number): void {
  const s = world.state;
  for (const e of s.enemies) {
    const def = ENEMIES[e.type];
    if (e.slowT > 0) {
      e.slowT -= dt;
      if (e.slowT <= 0) e.slow = 0;
    }
    if (e.stunT > 0) {
      e.stunT -= dt;
      continue;
    }
    let step = def.speed * (1 - e.slow) * dt;
    if (def.flying) {
      const dx = e.tx - e.x;
      const dy = e.ty - e.y;
      const d = Math.hypot(dx, dy);
      if (d <= step) {
        e.x = e.tx;
        e.y = e.ty;
        leak(world, e);
      } else {
        e.x += (dx / d) * step;
        e.y += (dy / d) * step;
      }
      e.left = remaining(world, e);
      continue;
    }
    if (e.ramT > 0) {
      // Il cogne contre la vanne depuis le bord de sa case.
      const c = tileCenter(world.board, e.to);
      const dd = Math.hypot(c.x - e.x, c.y - e.y);
      if (dd > 0.62) {
        const k = Math.min(step, dd - 0.6) / dd;
        e.x += (c.x - e.x) * k;
        e.y += (c.y - e.y) * k;
        continue;
      }
      e.ramT -= dt;
      if (e.ramT <= 0) breakGate(world, e);
      continue;
    }
    for (let guard = 0; guard < 4 && step > 0; guard++) {
      const c = tileCenter(world.board, e.to);
      const dx = c.x - e.x;
      const dy = c.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d <= step) {
        e.x = c.x;
        e.y = c.y;
        step -= d;
        if (world.board.kinds[e.to] === 'basin') {
          leak(world, e);
          break;
        }
        arrive(world, e);
        if (e.ramT > 0) break;
      } else {
        e.x += (dx / d) * step;
        e.y += (dy / d) * step;
        step = 0;
      }
    }
    e.left = remaining(world, e);
  }
  s.enemies = s.enemies.filter((e) => e.hp > 0);
}

function leak(world: World, e: Enemy): void {
  const s = world.state;
  const def = ENEMIES[e.type];
  s.lives = Math.max(0, s.lives - def.lives);
  s.stats.leaks += def.lives;
  e.hp = 0;
  emit(world, { type: 'leak', enemy: e.type, x: e.x, y: e.y, lives: def.lives });
}

/** Applique des dégâts en tenant compte de l'armure. Renvoie vrai si le Vasard meurt. */
export function damage(world: World, e: Enemy, amount: number, pierce: number): boolean {
  if (e.hp <= 0) return false;
  const def = ENEMIES[e.type];
  const armor = def.armor * (1 - pierce);
  const dealt = Math.max(amount * 0.25, amount - armor);
  e.hp = round3(e.hp - dealt);
  if (e.hp > 0) {
    emit(world, { type: 'hurt', id: e.id });
    return false;
  }
  kill(world, e);
  return true;
}

function kill(world: World, e: Enemy): void {
  const s = world.state;
  const def = ENEMIES[e.type];
  let gold = def.reward;
  // Prime des Pêcheuses dont la portée couvre le Vasard.
  for (const t of s.towers) {
    if (t.type !== 'filet') continue;
    const lv = towerLevel('filet', t.level);
    const c = tileCenter(world.board, t.tile);
    if (Math.hypot(c.x - e.x, c.y - e.y) <= lv.range * s.mods.range) gold += lv.bounty ?? 0;
  }
  s.gold += gold;
  s.stats.goldEarned += gold;
  s.stats.kills++;
  e.hp = 0;
  emit(world, { type: 'kill', enemy: e.type, x: e.x, y: e.y, gold });
  if (def.ability === 'split') {
    for (let k = 0; k < 3; k++) {
      const child = spawnEnemy(world, 'tetard', 0, { x: e.x + (k - 1) * 0.12, y: e.y, from: e.from, to: e.to });
      child.stunT = 0.25 * k;
    }
  }
}

/** Soins des Nénuphars-ombres : un Vasard n'est soigné qu'une fois par pas, et jamais un autre soigneur. */
export function healEnemies(world: World, dt: number): void {
  const s = world.state;
  const healers = s.enemies.filter((h) => h.type === 'nenuphar' && h.hp > 0);
  if (healers.length === 0) return;
  const amount = HEAL_RATE * hpScale(world) * dt;
  const pulse = Math.floor(s.t * 2) !== Math.floor((s.t - dt) * 2);
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.hp >= e.maxHp) continue;
    const def = ENEMIES[e.type];
    if (def.ability === 'boss' || def.ability === 'heal') continue;
    const healer = healers.find((h) => Math.hypot(e.x - h.x, e.y - h.y) <= HEAL_RADIUS);
    if (!healer) continue;
    e.hp = round3(Math.min(e.maxHp, e.hp + amount));
    if (pulse) emit(world, { type: 'heal', x: e.x, y: e.y });
  }
}

export function isTargetable(e: Enemy, air: boolean, ground: boolean): boolean {
  if (e.hp <= 0) return false;
  return ENEMIES[e.type].flying ? air : ground;
}

