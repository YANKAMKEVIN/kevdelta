import { createRng, fnv1a } from '../core/rng';
import { parseBoard } from '../core/grid';
import { ENDLESS_ID } from '../data/levels';
import { makeWorld, resolveLevel, type World } from './world';
import { NO_MODS, type Mods, type SimState } from './state';

export interface NewGameOptions {
  levelId: string;
  hard?: boolean;
  mods?: Mods;
  seed?: number;
}

export function createState(opts: NewGameOptions): SimState {
  const level = resolveLevel(opts.levelId);
  const board = parseBoard(level.map);
  const mods = opts.mods ?? NO_MODS;
  const hard = opts.hard ?? false;
  const lives = level.lives + mods.bonusLives;
  return {
    version: 1,
    levelId: level.id,
    endless: level.id === ENDLESS_ID,
    hard,
    t: 0,
    gold: Math.round(level.startGold * (hard ? 0.9 : 1)) + mods.bonusGold,
    lives,
    maxLives: lives,
    wave: 0,
    totalWaves: level.id === ENDLESS_ID ? 0 : level.waves.length,
    phase: 'prep',
    countdown: 0,
    spawns: [],
    gates: new Array<number>(board.pairCount).fill(0),
    gateCd: new Array<number>(board.pairCount).fill(0),
    gateJam: new Array<number>(board.pairCount).fill(0),
    towers: [],
    enemies: [],
    shots: [],
    flushCd: 0,
    nextId: 1,
    rng: createRng(opts.seed ?? fnv1a(level.id)),
    mods: { ...mods },
    stats: { kills: 0, leaks: 0, goldEarned: 0, toggles: 0, built: 0, rams: 0 },
  };
}

export function newWorld(opts: NewGameOptions): World {
  return makeWorld(createState(opts));
}
