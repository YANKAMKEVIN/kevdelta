import { allGateConfigs, distanceField, followField, tileCenter, INF } from '../core/grid';
import type { TowerId } from '../core/types';
import { ENEMIES } from '../data/enemies';
import { TOWERS, towerLevel } from '../data/towers';
import { canBuild, gateReady, upgradeCost, type Command } from '../sim/commands';
import type { World } from '../sim/world';

/**
 * Joueur automatique : il n'utilise que les commandes du joueur. Il sert aux tests
 * (la campagne entière doit être gagnable) et au parcours de bout en bout.
 */
export interface BotMemory {
  desired: number[] | null;
  lastThink: number;
  started: boolean;
}

export function newBotMemory(): BotMemory {
  return { desired: null, lastThink: -1, started: false };
}

interface Sample {
  x: number;
  y: number;
  w: number;
}

function routeSamples(world: World, gates: readonly number[]): Sample[] {
  const out: Sample[] = [];
  for (const large of [false, true]) {
    const field = distanceField(world.board, gates, large);
    for (const src of world.board.sources) {
      if ((field[src] ?? INF) >= INF) continue;
      const path = followField(world.board, gates, field, src, large);
      path.forEach((tile, k) => {
        const c = tileCenter(world.board, tile);
        out.push({ x: c.x, y: c.y, w: (large ? 0.4 : 1) * (1 + k / path.length) });
      });
    }
  }
  return out;
}

function flightSamples(world: World): Sample[] {
  const out: Sample[] = [];
  const b = tileCenter(world.board, world.board.basins[0] ?? 0);
  for (const src of world.board.sources) {
    const c = tileCenter(world.board, src);
    for (let k = 0; k <= 12; k++) out.push({ x: c.x + ((b.x - c.x) * k) / 12, y: c.y + ((b.y - c.y) * k) / 12, w: 1 });
  }
  return out;
}

function pathLength(world: World, gates: readonly number[]): number {
  const field = distanceField(world.board, gates, false);
  let total = 0;
  for (const src of world.board.sources) total += Math.min(60, field[src] ?? INF);
  return total;
}

function chooseGates(world: World): number[] {
  let best: number[] = world.state.gates.slice();
  let bestLen = -1;
  for (const g of allGateConfigs(world.board.pairCount)) {
    const len = pathLength(world, g);
    if (len > bestLen) {
      bestLen = len;
      best = g;
    }
  }
  return best;
}

function coverage(world: World, tile: number, range: number, samples: readonly Sample[]): number {
  const c = tileCenter(world.board, tile);
  let sum = 0;
  for (const s of samples) if (Math.hypot(s.x - c.x, s.y - c.y) <= range) sum += s.w;
  return sum;
}

function rosterHasFlyers(world: World): boolean {
  if (world.state.endless) return true;
  return world.level.waves.some((w) => w.groups.some((g) => ENEMIES[g.enemy].flying));
}

const PLAN: readonly TowerId[] = ['harpon', 'harpon', 'moulin', 'chaudiere', 'harpon', 'filet', 'chaudiere', 'moulin', 'harpon', 'chaudiere'];

function nextTowerType(world: World): TowerId {
  const towers = world.state.towers;
  const herons = towers.filter((t) => t.type === 'heron').length;
  if (rosterHasFlyers(world) && towers.length >= 2 && herons < 1 + Math.floor(towers.length / 4)) return 'heron';
  const nonHeron = towers.filter((t) => t.type !== 'heron').length;
  return PLAN[nonHeron % PLAN.length] ?? 'harpon';
}

function bestTile(world: World, type: TowerId, samples: readonly Sample[]): number {
  const range = towerLevel(type, 1).range * world.state.mods.range;
  const pool = type === 'heron' ? [...samples, ...flightSamples(world)] : samples;
  let best = -1;
  let bestScore = 0;
  for (let i = 0; i < world.board.kinds.length; i++) {
    if (!canBuild(world, i)) continue;
    const score = coverage(world, i, range, pool);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

/** Décide des commandes à envoyer maintenant (au plus quelques-unes). */
export function botThink(world: World, mem: BotMemory): Command[] {
  const s = world.state;
  if (s.phase === 'won' || s.phase === 'lost') return [];
  if (s.t - mem.lastThink < 0.25 && mem.lastThink >= 0) return [];
  mem.lastThink = s.t;
  const out: Command[] = [];
  if (!mem.desired) mem.desired = chooseGates(world);
  for (let p = 0; p < mem.desired.length; p++) {
    if (s.gates[p] !== mem.desired[p] && gateReady(world, p)) out.push({ type: 'toggle', pair: p });
  }
  const samples = routeSamples(world, mem.desired);
  // Construire ou améliorer.
  const type = nextTowerType(world);
  const cost = TOWERS[type].levels[0].cost;
  const wantUpgrade = s.towers.length >= 5 + s.towers.filter((t) => t.level > 1).length;
  let spent = false;
  if (wantUpgrade) {
    const ranked = s.towers
      .filter((t) => t.level < 3)
      .map((t) => ({ t, score: coverage(world, t.tile, towerLevel(t.type, t.level).range, samples) / t.level }))
      .sort((a, b) => b.score - a.score);
    const pick = ranked[0];
    const up = pick ? upgradeCost(world, pick.t.id) : null;
    if (pick && up !== null && s.gold >= up) {
      out.push({ type: 'upgrade', tower: pick.t.id });
      spent = true;
    }
  }
  if (!spent && s.gold >= cost && !wantUpgrade) {
    const tile = bestTile(world, type, samples);
    if (tile >= 0) out.push({ type: 'build', tile, tower: type });
  }
  // Lâcher des eaux quand la Vase approche du bassin.
  if (s.flushCd <= 0 && s.phase !== 'prep') {
    const close = s.enemies.filter((e) => !ENEMIES[e.type].flying && e.left < 5).length;
    if (close >= 3 || s.enemies.length >= 14) out.push({ type: 'flush' });
  }
  if (s.phase === 'prep' && (s.gold < 50 || s.towers.length >= 3)) out.push({ type: 'wave' });
  return out;
}
