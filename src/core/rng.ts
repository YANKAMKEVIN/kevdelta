/** Générateur pseudo-aléatoire déterministe (mulberry32) dont l'état tient dans un nombre. */
export interface RngState {
  s: number;
}

export function createRng(seed: number): RngState {
  return { s: seed >>> 0 || 0x9e3779b9 };
}

/** Renvoie un flottant dans [0, 1) et fait avancer l'état. */
export function next(rng: RngState): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextInt(rng: RngState, min: number, maxInclusive: number): number {
  return min + Math.floor(next(rng) * (maxInclusive - min + 1));
}

export function pick<T>(rng: RngState, items: readonly T[]): T {
  const item = items[Math.floor(next(rng) * items.length)];
  if (item === undefined) throw new Error('pick: liste vide');
  return item;
}

/** Hachage FNV-1a 32 bits, utilisé pour les graines et les sommes de contrôle. */
export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
