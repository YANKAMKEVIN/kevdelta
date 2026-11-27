import { tileCenter } from '../core/grid';
import { ENEMIES } from '../data/enemies';
import { TOWERS, towerLevel, type TowerLevel } from '../data/towers';
import { damage, isTargetable } from './enemies';
import type { Enemy, Shot, Tower } from './state';
import { emit, type World } from './world';

export function effectiveRange(world: World, t: Tower): number {
  return towerLevel(t.type, t.level).range * world.state.mods.range;
}

/** Choisit la cible d'une tour selon son mode. */
export function pickTarget(world: World, t: Tower, range: number): Enemy | null {
  const def = TOWERS[t.type];
  const c = tileCenter(world.board, t.tile);
  let best: Enemy | null = null;
  let bestScore = Infinity;
  for (const e of world.state.enemies) {
    if (!isTargetable(e, def.air, def.ground)) continue;
    const d = Math.hypot(e.x - c.x, e.y - c.y);
    if (d > range + ENEMIES[e.type].radius * 0.5) continue;
    let score: number;
    if (t.mode === 'fort') score = -e.hp;
    else if (t.mode === 'proche') score = d;
    else score = e.left;
    // Le Héron vise les volants en priorité.
    if (t.type === 'heron' && ENEMIES[e.type].flying) score -= 1000;
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

function fire(world: World, t: Tower, lv: TowerLevel, target: Enemy): void {
  const s = world.state;
  const def = TOWERS[t.type];
  const c = tileCenter(world.board, t.tile);
  t.aim = Math.atan2(target.y - c.y, target.x - c.x);
  let tx = target.x;
  let ty = target.y;
  if (t.type === 'chaudiere') {
    // Obus en cloche : on vise un peu devant la cible.
    const flight = Math.hypot(tx - c.x, ty - c.y) / def.projectileSpeed;
    const dir = leadDir(world, target);
    const sp = ENEMIES[target.type].speed * (1 - target.slow) * (target.stunT > 0 ? 0 : 1);
    tx += dir.x * sp * flight;
    ty += dir.y * sp * flight;
  }
  const shot: Shot = {
    id: s.nextId++,
    kind: t.type,
    x: c.x,
    y: c.y - 0.15,
    tx,
    ty,
    target: t.type === 'chaudiere' ? -1 : target.id,
    tower: t.id,
    damage: lv.damage * s.mods.damage,
    speed: def.projectileSpeed,
    splash: lv.splash ?? 0,
    pierce: def.pierce,
    stun: lv.stun ?? 0,
    airMul: def.airBonus,
  };
  s.shots.push(shot);
  emit(world, { type: 'shot', kind: t.type, x: c.x, y: c.y });
}

function leadDir(world: World, e: Enemy): { x: number; y: number } {
  if (ENEMIES[e.type].flying) {
    const d = Math.hypot(e.tx - e.x, e.ty - e.y) || 1;
    return { x: (e.tx - e.x) / d, y: (e.ty - e.y) / d };
  }
  const c = tileCenter(world.board, e.to);
  const d = Math.hypot(c.x - e.x, c.y - e.y);
  if (d < 1e-3) return { x: 0, y: 0 };
  return { x: (c.x - e.x) / d, y: (c.y - e.y) / d };
}

/** Roue à aubes : ralentit en continu et blesse par impulsions. */
function stepMill(world: World, t: Tower, lv: TowerLevel, dt: number): void {
  const s = world.state;
  const c = tileCenter(world.board, t.tile);
  const range = lv.range * s.mods.range;
  let any = false;
  for (const e of s.enemies) {
    if (!isTargetable(e, false, true)) continue;
    if (Math.hypot(e.x - c.x, e.y - c.y) > range) continue;
    any = true;
    const slow = ENEMIES[e.type].ability === 'boss' ? (lv.slow ?? 0) * 0.5 : lv.slow ?? 0;
    if (slow >= e.slow) {
      e.slow = slow;
      e.slowT = Math.max(e.slowT, 0.2);
    }
  }
  t.aim += dt * (any ? 3.2 : 0.8);
  if (t.cd > 0 || !any) return;
  t.cd = lv.cooldown;
  emit(world, { type: 'pulse', x: c.x, y: c.y, r: range });
  for (const e of s.enemies) {
    if (!isTargetable(e, false, true)) continue;
    if (Math.hypot(e.x - c.x, e.y - c.y) > range) continue;
    if (damage(world, e, lv.damage * s.mods.damage, 1)) t.kills++;
  }
}

export function stepTowers(world: World, dt: number): void {
  for (const t of world.state.towers) {
    t.cd = Math.max(0, t.cd - dt);
    const lv = towerLevel(t.type, t.level);
    if (t.type === 'moulin') {
      stepMill(world, t, lv, dt);
      continue;
    }
    if (t.cd > 0) continue;
    const target = pickTarget(world, t, lv.range * world.state.mods.range);
    if (!target) continue;
    t.cd = lv.cooldown;
    fire(world, t, lv, target);
  }
}

function hitEnemy(world: World, shot: Shot, e: Enemy): void {
  const def = ENEMIES[e.type];
  const amount = shot.damage * (def.flying ? shot.airMul || 1 : 1);
  if (shot.stun > 0 && e.hp > 0) {
    if (def.ability === 'boss') {
      e.slow = Math.max(e.slow, 0.4);
      e.slowT = Math.max(e.slowT, shot.stun);
    } else e.stunT = Math.max(e.stunT, shot.stun);
  }
  if (damage(world, e, amount, shot.pierce)) credit(world, shot.tower);
}

function credit(world: World, towerId: number): void {
  const t = world.state.towers.find((x) => x.id === towerId);
  if (t) t.kills++;
}

export function stepShots(world: World, dt: number): void {
  const s = world.state;
  const keep: Shot[] = [];
  for (const shot of s.shots) {
    let target: Enemy | undefined;
    if (shot.target >= 0) {
      target = s.enemies.find((e) => e.id === shot.target && e.hp > 0);
      if (target) {
        shot.tx = target.x;
        shot.ty = target.y;
      }
    }
    const dx = shot.tx - shot.x;
    const dy = shot.ty - shot.y;
    const d = Math.hypot(dx, dy);
    const step = shot.speed * dt;
    if (d > step) {
      shot.x += (dx / d) * step;
      shot.y += (dy / d) * step;
      keep.push(shot);
      continue;
    }
    shot.x = shot.tx;
    shot.y = shot.ty;
    if (shot.splash > 0) {
      emit(world, { type: 'splash', x: shot.x, y: shot.y, r: shot.splash });
      for (const e of s.enemies) {
        if (!isTargetable(e, false, true)) continue;
        if (Math.hypot(e.x - shot.x, e.y - shot.y) <= shot.splash + ENEMIES[e.type].radius) hitEnemy(world, shot, e);
      }
    } else if (target) {
      emit(world, { type: 'hit', kind: shot.kind, x: shot.x, y: shot.y });
      hitEnemy(world, shot, target);
    }
  }
  s.shots = keep;
}
