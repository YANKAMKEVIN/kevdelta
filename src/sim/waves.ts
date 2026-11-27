import { spawnEnemy } from './enemies';
import { BETWEEN_TIME } from './state';
import { emit, waveSpec, type World } from './world';

/** Or offert au lancement d'une vague, plus une prime si on l'appelle en avance. */
export function waveBonus(world: World): number {
  const s = world.state;
  const base = s.wave === 0 ? 0 : 12 + 3 * s.wave;
  const early = s.phase === 'between' ? Math.round(s.countdown * 1.5) : 0;
  return base + early;
}

export function canStartWave(world: World): boolean {
  const s = world.state;
  if (s.phase !== 'prep' && s.phase !== 'between') return false;
  return s.endless || s.wave < s.totalWaves;
}

export function startWave(world: World): boolean {
  if (!canStartWave(world)) return false;
  const s = world.state;
  const spec = waveSpec(world, s.wave);
  if (!spec) return false;
  const bonus = waveBonus(world);
  s.gold += bonus;
  s.stats.goldEarned += bonus;
  for (const g of spec.groups) {
    for (let k = 0; k < g.count; k++) s.spawns.push({ at: s.t + g.delay + k * g.gap, enemy: g.enemy, source: g.source });
  }
  s.spawns.sort((a, b) => a.at - b.at);
  s.wave++;
  s.phase = 'wave';
  s.countdown = 0;
  emit(world, { type: 'waveStart', wave: s.wave, bonus });
  return true;
}

export function stepWaves(world: World, dt: number): void {
  const s = world.state;
  while (s.spawns.length > 0 && (s.spawns[0]?.at ?? Infinity) <= s.t) {
    const sp = s.spawns.shift();
    if (sp) spawnEnemy(world, sp.enemy, sp.source);
  }
  if (s.phase === 'wave' && s.spawns.length === 0) {
    const last = !s.endless && s.wave >= s.totalWaves;
    if (last) {
      if (s.enemies.length === 0) {
        s.phase = 'won';
        emit(world, { type: 'waveDone', wave: s.wave });
        emit(world, { type: 'won' });
      }
    } else {
      s.phase = 'between';
      s.countdown = BETWEEN_TIME;
      emit(world, { type: 'waveDone', wave: s.wave });
    }
  } else if (s.phase === 'between') {
    s.countdown -= dt;
    if (s.countdown <= 0) startWave(world);
  }
}
