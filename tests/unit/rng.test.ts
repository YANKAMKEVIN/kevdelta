import { describe, expect, it } from 'vitest';
import { createRng, fnv1a, next, nextInt, pick } from '../../src/core/rng';
import { clamp, lerp, round3 } from '../../src/core/math';

describe('aléatoire et maths', () => {
  it('est déterministe à graine égale', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 50; i++) expect(next(a)).toBe(next(b));
  });
  it('reste dans [0, 1)', () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = next(r);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('tire des entiers bornés et des éléments', () => {
    const r = createRng(3);
    for (let i = 0; i < 200; i++) {
      const v = nextInt(r, 2, 5);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThanOrEqual(5);
    }
    expect(['x']).toContain(pick(r, ['x']));
    expect(() => pick(r, [])).toThrow();
  });
  it('une graine nulle ne bloque pas le générateur', () => {
    const r = createRng(0);
    expect(next(r)).not.toBe(next(r));
  });
  it('hache de façon stable', () => {
    expect(fnv1a('kevdelta')).toBe(fnv1a('kevdelta'));
    expect(fnv1a('a')).not.toBe(fnv1a('b'));
  });
  it('fonctions utilitaires', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(lerp(0, 10, 0.5)).toBe(5);
    expect(round3(1.23456)).toBe(1.235);
  });
});
