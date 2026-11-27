import { NO_MODS, type Mods } from '../sim/state';

export type UpgradeId = 'tresor' | 'digues' | 'acier' | 'rouages' | 'marchand' | 'vigies';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: (rank: number) => string;
  /** Coût en perles du rang suivant (index = rang actuel). */
  costs: readonly [number, number, number];
}

export const MAX_RANK = 3;

export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'tresor', name: 'Trésor de la guilde', desc: (r) => `+${25 * r} or au départ`, costs: [1, 2, 3] },
  { id: 'digues', name: 'Digues renforcées', desc: (r) => `+${3 * r} vies`, costs: [1, 2, 3] },
  { id: 'acier', name: 'Acier trempé', desc: (r) => `+${8 * r} % de dégâts`, costs: [2, 3, 4] },
  { id: 'rouages', name: 'Rouages huilés', desc: (r) => `Écluses et Lâcher des eaux ${15 * r} % plus rapides`, costs: [1, 2, 3] },
  { id: 'marchand', name: 'Bourse du port', desc: (r) => `Revente à ${70 + 7 * r} %`, costs: [1, 1, 2] },
  { id: 'vigies', name: 'Longues-vues', desc: (r) => `+${6 * r} % de portée`, costs: [2, 3, 4] },
];

export type UpgradeRanks = Record<UpgradeId, number>;

export function emptyRanks(): UpgradeRanks {
  return { tresor: 0, digues: 0, acier: 0, rouages: 0, marchand: 0, vigies: 0 };
}

export function modsFromRanks(r: UpgradeRanks): Mods {
  return {
    ...NO_MODS,
    bonusGold: 25 * r.tresor,
    bonusLives: 3 * r.digues,
    damage: 1 + 0.08 * r.acier,
    gateCooldown: 1 - 0.15 * r.rouages,
    flushCooldown: 1 - 0.15 * r.rouages,
    sellRate: 0.7 + 0.07 * r.marchand,
    range: 1 + 0.06 * r.vigies,
  };
}

export function nextCost(def: UpgradeDef, rank: number): number | null {
  return rank >= MAX_RANK ? null : def.costs[rank] ?? null;
}
