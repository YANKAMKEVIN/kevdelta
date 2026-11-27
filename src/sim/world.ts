import { distanceField, parseBoard, type Board } from '../core/grid';
import type { LevelSpec, WaveSpec } from '../data/levels';
import { endlessLevel, endlessWave, levelById, ENDLESS_ID } from '../data/levels';
import type { SimEvent, SimState } from './state';

/**
 * Le monde réunit l'état sérialisable et ses données dérivées (plateau, champs de
 * distance), recalculées à la demande. Seul `state` est sauvegardé.
 */
export interface World {
  state: SimState;
  level: LevelSpec;
  board: Board;
  fieldSmall: number[];
  fieldLarge: number[];
  events: SimEvent[];
}

export function resolveLevel(levelId: string): LevelSpec {
  if (levelId === ENDLESS_ID) return endlessLevel();
  const level = levelById(levelId);
  if (!level) throw new Error(`Niveau inconnu : ${levelId}`);
  return level;
}

export function makeWorld(state: SimState): World {
  const level = resolveLevel(state.levelId);
  const board = parseBoard(level.map);
  const world: World = { state, level, board, fieldSmall: [], fieldLarge: [], events: [] };
  refreshFields(world);
  return world;
}

export function refreshFields(world: World): void {
  world.fieldSmall = distanceField(world.board, world.state.gates, false);
  world.fieldLarge = distanceField(world.board, world.state.gates, true);
}

export function waveSpec(world: World, index: number): WaveSpec | undefined {
  return world.state.endless ? endlessWave(index) : world.level.waves[index];
}

export function emit(world: World, event: SimEvent): void {
  world.events.push(event);
}
