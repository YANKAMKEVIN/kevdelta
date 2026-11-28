import { tileCenter } from '../core/grid';
import { TARGET_MODES, type TowerId } from '../core/types';
import { ENEMIES } from '../data/enemies';
import { TOWERS, towerInvested, towerLevel } from '../data/towers';
import { damage } from './enemies';
import { FLUSH_COOLDOWN, FLUSH_DAMAGE, FLUSH_SLOW, FLUSH_SLOW_TIME, GATE_COOLDOWN } from './state';
import { canStartWave, startWave } from './waves';
import { emit, refreshFields, type World } from './world';

/** Commandes du joueur : la seule façon (avec le temps) de modifier une partie. */
export type Command =
  | { type: 'build'; tile: number; tower: TowerId }
  | { type: 'upgrade'; tower: number }
  | { type: 'sell'; tower: number }
  | { type: 'target'; tower: number }
  | { type: 'toggle'; pair: number }
  | { type: 'wave' }
  | { type: 'flush' };

export type CommandResult = { ok: true } | { ok: false; reason: string };

const OK: CommandResult = { ok: true };
const fail = (reason: string): CommandResult => ({ ok: false, reason });

export function towerAt(world: World, tile: number) {
  return world.state.towers.find((t) => t.tile === tile);
}

export function canBuild(world: World, tile: number): boolean {
  return world.board.kinds[tile] === 'land' && !towerAt(world, tile);
}

export function upgradeCost(world: World, towerId: number): number | null {
  const t = world.state.towers.find((x) => x.id === towerId);
  if (!t || t.level >= 3) return null;
  return towerLevel(t.type, t.level + 1).cost;
}

export function sellValue(world: World, towerId: number): number {
  const t = world.state.towers.find((x) => x.id === towerId);
  if (!t) return 0;
  return Math.floor(towerInvested(t.type, t.level) * world.state.mods.sellRate);
}

export function gateReady(world: World, pair: number): boolean {
  const s = world.state;
  return (s.gateCd[pair] ?? 0) <= 0 && (s.gateJam[pair] ?? 0) <= 0;
}

const active = (world: World): boolean => world.state.phase !== 'won' && world.state.phase !== 'lost';

export function apply(world: World, cmd: Command): CommandResult {
  const s = world.state;
  if (!active(world)) return fail('partie terminée');
  switch (cmd.type) {
    case 'build': {
      if (!canBuild(world, cmd.tile)) return fail('case occupée ou non constructible');
      const cost = TOWERS[cmd.tower].levels[0].cost;
      if (s.gold < cost) return fail('pas assez d’or');
      s.gold -= cost;
      s.towers.push({ id: s.nextId++, type: cmd.tower, level: 1, tile: cmd.tile, cd: 0.3, mode: 'premier', aim: -Math.PI / 2, kills: 0 });
      s.stats.built++;
      emit(world, { type: 'build', tower: cmd.tower, tile: cmd.tile });
      return OK;
    }
    case 'upgrade': {
      const t = s.towers.find((x) => x.id === cmd.tower);
      const cost = upgradeCost(world, cmd.tower);
      if (!t || cost === null) return fail('amélioration impossible');
      if (s.gold < cost) return fail('pas assez d’or');
      s.gold -= cost;
      t.level++;
      emit(world, { type: 'upgrade', tower: t.type, tile: t.tile, level: t.level });
      return OK;
    }
    case 'sell': {
      const t = s.towers.find((x) => x.id === cmd.tower);
      if (!t) return fail('tour introuvable');
      const gold = sellValue(world, t.id);
      s.gold += gold;
      s.towers = s.towers.filter((x) => x.id !== t.id);
      emit(world, { type: 'sell', tile: t.tile, gold });
      return OK;
    }
    case 'target': {
      const t = s.towers.find((x) => x.id === cmd.tower);
      if (!t) return fail('tour introuvable');
      if (t.type === 'moulin') return fail('la Roue à aubes agit tout autour d’elle');
      t.mode = TARGET_MODES[(TARGET_MODES.indexOf(t.mode) + 1) % TARGET_MODES.length] ?? 'premier';
      return OK;
    }
    case 'toggle': {
      if (cmd.pair < 0 || cmd.pair >= world.board.pairCount) return fail('écluse inconnue');
      if ((s.gateJam[cmd.pair] ?? 0) > 0) return fail('écluse grippée');
      if ((s.gateCd[cmd.pair] ?? 0) > 0) return fail('mécanisme en cours');
      s.gates[cmd.pair] = 1 - (s.gates[cmd.pair] ?? 0);
      s.gateCd[cmd.pair] = GATE_COOLDOWN * s.mods.gateCooldown;
      s.stats.toggles++;
      refreshFields(world);
      emit(world, { type: 'gate', pair: cmd.pair });
      return OK;
    }
    case 'wave':
      return startWave(world) ? OK : fail('aucune vague à lancer');
    case 'flush': {
      if (s.flushCd > 0) return fail('le réservoir se remplit');
      if (s.phase === 'prep') return fail('aucun Vasard dans les canaux');
      s.flushCd = FLUSH_COOLDOWN * s.mods.flushCooldown;
      emit(world, { type: 'flush' });
      for (const e of s.enemies) {
        if (ENEMIES[e.type].flying || e.hp <= 0) continue;
        e.slow = Math.max(e.slow, FLUSH_SLOW);
        e.slowT = Math.max(e.slowT, FLUSH_SLOW_TIME);
        damage(world, e, FLUSH_DAMAGE * s.mods.damage, 0);
      }
      return OK;
    }
  }
}

export function towerCenter(world: World, tile: number) {
  return tileCenter(world.board, tile);
}

export function canStartWaveCmd(world: World): boolean {
  return canStartWave(world);
}
