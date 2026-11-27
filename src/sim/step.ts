import { healEnemies, moveEnemies } from './enemies';
import { STEP } from './state';
import { stepShots, stepTowers } from './towers';
import { stepWaves } from './waves';
import { emit, type World } from './world';

/** Avance la simulation d'un pas fixe. */
export function step(world: World, dt: number = STEP): void {
  const s = world.state;
  if (s.phase === 'won' || s.phase === 'lost') return;
  s.t = Math.round((s.t + dt) * 1e6) / 1e6;
  for (let p = 0; p < s.gateCd.length; p++) {
    s.gateCd[p] = Math.max(0, (s.gateCd[p] ?? 0) - dt);
    s.gateJam[p] = Math.max(0, (s.gateJam[p] ?? 0) - dt);
  }
  s.flushCd = Math.max(0, s.flushCd - dt);
  if (s.phase === 'prep') return;
  stepWaves(world, dt);
  moveEnemies(world, dt);
  healEnemies(world, dt);
  stepTowers(world, dt);
  stepShots(world, dt);
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  if (s.lives <= 0) {
    s.phase = 'lost';
    emit(world, { type: 'lost' });
  }
}

/** Avance de `seconds` secondes (par pas fixes). */
export function advance(world: World, seconds: number): void {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n && world.state.phase !== 'won' && world.state.phase !== 'lost'; i++) step(world);
}
