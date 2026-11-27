import type { TowerId } from '../core/types';

/** Caractéristiques d'un niveau de tour. Portées et rayons en cases. */
export interface TowerLevel {
  /** Prix de construction (niveau 1) ou d'amélioration (niveaux 2 et 3). */
  cost: number;
  damage: number;
  cooldown: number;
  range: number;
  /** Rayon d'éclaboussure (Chaudière). */
  splash?: number;
  /** Ralentissement en fraction de vitesse (Roue à aubes). */
  slow?: number;
  /** Durée d'étourdissement (Pêcheuse). */
  stun?: number;
  /** Or bonus par Vasard vaincu à portée (Pêcheuse). */
  bounty?: number;
}

export interface TowerDef {
  id: TowerId;
  name: string;
  short: string;
  role: string;
  /** Peut viser les Vasards volants. */
  air: boolean;
  /** Peut viser les Vasards nageurs. */
  ground: boolean;
  /** Multiplicateur de dégâts contre les volants. */
  airBonus: number;
  /** Fraction d'armure ignorée. */
  pierce: number;
  /** Vitesse du projectile en cases/s (0 = effet immédiat). */
  projectileSpeed: number;
  levels: readonly [TowerLevel, TowerLevel, TowerLevel];
}

export const TOWERS: Readonly<Record<TowerId, TowerDef>> = {
  harpon: {
    id: 'harpon',
    name: 'Harponnière',
    short: 'Harpon',
    role: 'Tir rapide sur une cible, touche aussi les volants.',
    air: true,
    ground: true,
    airBonus: 1,
    pierce: 0,
    projectileSpeed: 14,
    levels: [
      { cost: 50, damage: 13, cooldown: 0.7, range: 2.6 },
      { cost: 45, damage: 21, cooldown: 0.62, range: 2.85 },
      { cost: 85, damage: 34, cooldown: 0.52, range: 3.15 },
    ],
  },
  moulin: {
    id: 'moulin',
    name: 'Roue à aubes',
    short: 'Roue',
    role: 'Brasse l’eau : ralentit et use tous les nageurs proches.',
    air: false,
    ground: true,
    airBonus: 0,
    pierce: 1,
    projectileSpeed: 0,
    levels: [
      { cost: 60, damage: 4, cooldown: 0.5, range: 1.6, slow: 0.35 },
      { cost: 55, damage: 7, cooldown: 0.5, range: 1.8, slow: 0.45 },
      { cost: 90, damage: 11, cooldown: 0.5, range: 2.0, slow: 0.55 },
    ],
  },
  chaudiere: {
    id: 'chaudiere',
    name: 'Chaudière à vapeur',
    short: 'Chaudière',
    role: 'Obus de vapeur qui éclaboussent les groupes et percent l’armure.',
    air: false,
    ground: true,
    airBonus: 0,
    pierce: 0.5,
    projectileSpeed: 5,
    levels: [
      { cost: 90, damage: 30, cooldown: 1.8, range: 3.0, splash: 0.9 },
      { cost: 70, damage: 50, cooldown: 1.6, range: 3.2, splash: 1.0 },
      { cost: 120, damage: 82, cooldown: 1.4, range: 3.5, splash: 1.2 },
    ],
  },
  heron: {
    id: 'heron',
    name: 'Héron d’airain',
    short: 'Héron',
    role: 'Longue portée, redoutable contre les volants.',
    air: true,
    ground: true,
    airBonus: 2.5,
    pierce: 0.25,
    projectileSpeed: 18,
    levels: [
      { cost: 80, damage: 22, cooldown: 1.0, range: 3.6 },
      { cost: 65, damage: 36, cooldown: 0.9, range: 4.0 },
      { cost: 110, damage: 58, cooldown: 0.8, range: 4.4 },
    ],
  },
  filet: {
    id: 'filet',
    name: 'Pêcheuse',
    short: 'Pêcheuse',
    role: 'Jette des filets qui immobilisent ; chaque prise rapporte de l’or.',
    air: false,
    ground: true,
    airBonus: 0,
    pierce: 0,
    projectileSpeed: 7,
    levels: [
      { cost: 70, damage: 6, cooldown: 2.4, range: 2.4, stun: 0.8, bounty: 1 },
      { cost: 60, damage: 10, cooldown: 2.1, range: 2.6, stun: 1.0, bounty: 2 },
      { cost: 95, damage: 16, cooldown: 1.8, range: 2.8, stun: 1.3, bounty: 3 },
    ],
  },
};

export const TOWER_ORDER: readonly TowerId[] = ['harpon', 'moulin', 'chaudiere', 'heron', 'filet'];

export function towerLevel(id: TowerId, level: number): TowerLevel {
  const def = TOWERS[id];
  const lv = def.levels[Math.max(0, Math.min(2, level - 1))];
  if (!lv) throw new Error('niveau de tour invalide');
  return lv;
}

/** Total investi dans une tour (sert à la revente). */
export function towerInvested(id: TowerId, level: number): number {
  let total = 0;
  for (let l = 1; l <= level; l++) total += towerLevel(id, l).cost;
  return total;
}
