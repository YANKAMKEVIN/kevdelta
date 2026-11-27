import type { Vec } from './types';

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const dist2 = (a: Vec, b: Vec): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const dist = (a: Vec, b: Vec): number => Math.sqrt(dist2(a, b));
/** Arrondi stable pour garder un état JSON compact et reproductible. */
export const round3 = (v: number): number => Math.round(v * 1000) / 1000;
