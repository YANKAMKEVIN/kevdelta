import { LEVELS } from '../data/levels';
import { emptyRanks, nextCost, UPGRADES, type UpgradeId, type UpgradeRanks } from './upgrades';

export interface LevelRecord {
  stars: number;
  /** Gagné en mode Marée haute. */
  hard: boolean;
  bestLives: number;
}

export interface Progress {
  levels: Record<string, LevelRecord>;
  /** Perles gagnées au total (dépensées ou non). */
  pearlsEarned: number;
  upgrades: UpgradeRanks;
  endlessBest: number;
  /** L'épilogue a été vu. */
  ending: boolean;
}

export function emptyProgress(): Progress {
  return { levels: {}, pearlsEarned: 0, upgrades: emptyRanks(), endlessBest: 0, ending: false };
}

/** Étoiles selon les vies restantes. */
export function starsFor(lives: number, maxLives: number): number {
  if (lives <= 0) return 0;
  if (lives >= maxLives) return 3;
  if (lives >= maxLives * 0.5) return 2;
  return 1;
}

export function isUnlocked(p: Progress, index: number): boolean {
  if (index === 0) return true;
  const prev = LEVELS[index - 1];
  return !!prev && (p.levels[prev.id]?.stars ?? 0) > 0;
}

export const ENDLESS_UNLOCK_INDEX = 2;
export function endlessUnlocked(p: Progress): boolean {
  const l = LEVELS[ENDLESS_UNLOCK_INDEX];
  return !!l && (p.levels[l.id]?.stars ?? 0) > 0;
}

export function totalStars(p: Progress): number {
  return Object.values(p.levels).reduce((n, r) => n + r.stars, 0);
}

export function pearlsSpent(p: Progress): number {
  let total = 0;
  for (const def of UPGRADES) {
    for (let r = 0; r < p.upgrades[def.id]; r++) total += def.costs[r] ?? 0;
  }
  return total;
}

export function pearlsAvailable(p: Progress): number {
  return p.pearlsEarned - pearlsSpent(p);
}

export interface Outcome {
  newStars: number;
  pearls: number;
  stars: number;
  firstHard: boolean;
}

/** Enregistre une victoire : une perle par nouvelle étoile, deux pour une première Marée haute. */
export function recordWin(p: Progress, levelId: string, lives: number, maxLives: number, hard: boolean): Outcome {
  const stars = starsFor(lives, maxLives);
  const prev = p.levels[levelId] ?? { stars: 0, hard: false, bestLives: 0 };
  const newStars = Math.max(0, stars - prev.stars);
  const firstHard = hard && !prev.hard;
  const pearls = newStars + (firstHard ? 2 : 0);
  p.levels[levelId] = { stars: Math.max(prev.stars, stars), hard: prev.hard || hard, bestLives: Math.max(prev.bestLives, lives) };
  p.pearlsEarned += pearls;
  return { newStars, pearls, stars, firstHard };
}

/** Mode infini : une perle tous les 5 paliers de vagues battus (record). */
export function recordEndless(p: Progress, waves: number): number {
  const before = Math.floor(p.endlessBest / 5);
  p.endlessBest = Math.max(p.endlessBest, waves);
  const gained = Math.max(0, Math.floor(p.endlessBest / 5) - before);
  p.pearlsEarned += gained;
  return gained;
}

export function buyUpgrade(p: Progress, id: UpgradeId): boolean {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return false;
  const cost = nextCost(def, p.upgrades[id]);
  if (cost === null || pearlsAvailable(p) < cost) return false;
  p.upgrades[id]++;
  return true;
}

export function resetUpgrades(p: Progress): void {
  p.upgrades = emptyRanks();
}

export function campaignDone(p: Progress): boolean {
  return LEVELS.every((l) => (p.levels[l.id]?.stars ?? 0) > 0);
}
