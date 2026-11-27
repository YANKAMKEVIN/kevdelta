import { apply } from '../sim/commands';
import { newWorld } from '../sim/create';
import type { Mods } from '../sim/state';
import { step } from '../sim/step';
import type { World } from '../sim/world';
import { botThink, newBotMemory } from './bot';

export interface BotRunResult {
  won: boolean;
  lives: number;
  maxLives: number;
  wave: number;
  time: number;
  world: World;
}

/** Joue un niveau entier avec le bot (sans rendu). */
export function runLevelWithBot(levelId: string, opts: { hard?: boolean; mods?: Mods; maxSeconds?: number; maxWaves?: number } = {}): BotRunResult {
  const world = newWorld({ levelId, hard: opts.hard, mods: opts.mods });
  const mem = newBotMemory();
  const limit = (opts.maxSeconds ?? 1800) * 60;
  for (let i = 0; i < limit; i++) {
    for (const cmd of botThink(world, mem)) apply(world, cmd);
    step(world);
    world.events.length = 0;
    const s = world.state;
    if (s.phase === 'won' || s.phase === 'lost') break;
    if (opts.maxWaves !== undefined && s.wave > opts.maxWaves) break;
  }
  const s = world.state;
  return { won: s.phase === 'won', lives: s.lives, maxLives: s.maxLives, wave: s.wave, time: s.t, world };
}
