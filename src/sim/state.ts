import type { EnemyId, TargetMode, TowerId } from '../core/types';
import type { RngState } from '../core/rng';

/** Bonus permanents de l'atelier, appliqués à la création de la partie. */
export interface Mods {
  damage: number;
  range: number;
  gateCooldown: number;
  flushCooldown: number;
  sellRate: number;
  bonusGold: number;
  bonusLives: number;
}

export const NO_MODS: Mods = { damage: 1, range: 1, gateCooldown: 1, flushCooldown: 1, sellRate: 0.7, bonusGold: 0, bonusLives: 0 };

export interface Tower {
  id: number;
  type: TowerId;
  level: number;
  tile: number;
  cd: number;
  mode: TargetMode;
  /** Angle de visée (radians), pour l'affichage. */
  aim: number;
  kills: number;
}

export interface Enemy {
  id: number;
  type: EnemyId;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  /** Case quittée (-1 au départ). */
  from: number;
  /** Case visée. */
  to: number;
  slow: number;
  slowT: number;
  stunT: number;
  /** Temps restant pour enfoncer une vanne. */
  ramT: number;
  /** Cible des volants (centre du bassin). */
  tx: number;
  ty: number;
  /** Distance restante estimée jusqu'au bassin (pour le ciblage). */
  left: number;
}

export interface Shot {
  id: number;
  kind: TowerId;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Ennemi visé (-1 pour un obus qui tombe sur une position). */
  target: number;
  tower: number;
  damage: number;
  speed: number;
  splash: number;
  pierce: number;
  stun: number;
  airMul: number;
}

export interface Spawn {
  at: number;
  enemy: EnemyId;
  source: number;
}

export type Phase = 'prep' | 'wave' | 'between' | 'won' | 'lost';

export interface Stats {
  kills: number;
  leaks: number;
  goldEarned: number;
  toggles: number;
  built: number;
  rams: number;
}

/** État complet d'une partie : 100 % JSON, donc sérialisable et rejouable. */
export interface SimState {
  version: 1;
  levelId: string;
  endless: boolean;
  hard: boolean;
  t: number;
  gold: number;
  lives: number;
  maxLives: number;
  /** Nombre de vagues déjà lancées. */
  wave: number;
  totalWaves: number;
  phase: Phase;
  countdown: number;
  spawns: Spawn[];
  gates: number[];
  gateCd: number[];
  gateJam: number[];
  towers: Tower[];
  enemies: Enemy[];
  shots: Shot[];
  flushCd: number;
  nextId: number;
  rng: RngState;
  mods: Mods;
  stats: Stats;
}

export type SimEvent =
  | { type: 'shot'; kind: TowerId; x: number; y: number }
  | { type: 'hit'; kind: TowerId; x: number; y: number }
  /** Un Vasard encaisse un coup sans mourir (rendu seulement : tressaillement). */
  | { type: 'hurt'; id: number }
  | { type: 'splash'; x: number; y: number; r: number }
  | { type: 'pulse'; x: number; y: number; r: number }
  | { type: 'kill'; enemy: EnemyId; x: number; y: number; gold: number }
  | { type: 'leak'; enemy: EnemyId; x: number; y: number; lives: number }
  | { type: 'spawn'; enemy: EnemyId; x: number; y: number }
  | { type: 'gate'; pair: number }
  | { type: 'jam'; pair: number }
  | { type: 'ram'; pair: number; x: number; y: number }
  | { type: 'heal'; x: number; y: number }
  | { type: 'build'; tower: TowerId; tile: number }
  | { type: 'upgrade'; tower: TowerId; tile: number; level: number }
  | { type: 'sell'; tile: number; gold: number }
  | { type: 'flush' }
  | { type: 'waveStart'; wave: number; bonus: number }
  | { type: 'waveDone'; wave: number }
  | { type: 'won' }
  | { type: 'lost' };

/** Délai entre la fin des apparitions d'une vague et la suivante. */
export const BETWEEN_TIME = 12;
export const GATE_COOLDOWN = 2.5;
export const FLUSH_COOLDOWN = 40;
export const FLUSH_DAMAGE = 30;
export const FLUSH_SLOW = 0.6;
export const FLUSH_SLOW_TIME = 3;
export const RAM_TIME = 1.2;
export const RAM_JAM = 6;
export const STEP = 1 / 60;
