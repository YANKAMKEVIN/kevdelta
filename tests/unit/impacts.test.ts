import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/sim/state';
import { IMPACT_LIFE, MAX_IMPACTS, ageImpacts, impactCurve, impactsFrom, starPoints, type Impact } from '../../src/render/impacts';
import { TOWERS } from '../../src/data/towers';

describe('les coups qui portent', () => {
  it('chaque tour a sa marque, avec une durée courte', () => {
    for (const id of Object.keys(TOWERS)) {
      const life = IMPACT_LIFE[id as keyof typeof IMPACT_LIFE];
      expect(life).toBeGreaterThan(0.2);
      expect(life).toBeLessThan(0.8);
    }
    expect(IMPACT_LIFE.harpon).toBeLessThan(IMPACT_LIFE.moulin);
  });

  it('traduit coups, éclaboussures et ondes ; ignore le reste', () => {
    const ev = [
      { type: 'hit', kind: 'harpon', x: 1, y: 2 },
      { type: 'hit', kind: 'filet', x: 3, y: 4 },
      { type: 'splash', x: 5, y: 6, r: 1.2 },
      { type: 'pulse', x: 7, y: 8, r: 1.5 },
      { type: 'waveStart' },
    ] as unknown as SimEvent[];
    const out = impactsFrom(ev);
    expect(out.map((i) => i.kind)).toEqual(['harpon', 'filet', 'chaudiere', 'moulin']);
    expect(out[2]!.r).toBe(1.2);
    expect(out[3]!.r).toBe(1.5);
    expect(new Set(out.map((i) => i.rot)).size).toBe(4);
  });

  it('les marques vieillissent puis disparaissent, sous un plafond', () => {
    let list: Impact[] = [{ kind: 'harpon', x: 0, y: 0, r: 0, age: 0, rot: 0 }, { kind: 'moulin', x: 0, y: 0, r: 1, age: 0, rot: 0 }];
    list = ageImpacts(list, 0.3);
    expect(list.map((i) => i.kind)).toEqual(['moulin']);
    list = ageImpacts(list, 0.4);
    expect(list).toEqual([]);
    const many: Impact[] = Array.from({ length: MAX_IMPACTS + 30 }, (_, i) => ({ kind: 'harpon', x: i, y: 0, r: 0, age: 0, rot: 0 }));
    const kept = ageImpacts(many, 0.01);
    expect(kept.length).toBe(MAX_IMPACTS);
    expect(kept[kept.length - 1]!.x).toBe(MAX_IMPACTS + 29);
  });

  it('un coup simple claque (×1,35) puis s’efface ; une zone s’élargit jusqu’à son rayon', () => {
    const peak = impactCurve('harpon', IMPACT_LIFE.harpon * 0.3);
    expect(peak.scale).toBeCloseTo(1.35);
    expect(peak.alpha).toBe(1);
    expect(impactCurve('harpon', IMPACT_LIFE.harpon).alpha).toBeCloseTo(0);
    expect(impactCurve('chaudiere', 0).scale).toBeCloseTo(0.25);
    expect(impactCurve('chaudiere', IMPACT_LIFE.chaudiere).scale).toBeCloseTo(1);
    expect(impactCurve('moulin', IMPACT_LIFE.moulin * 0.5).scale).toBeGreaterThan(impactCurve('moulin', IMPACT_LIFE.moulin * 0.2).scale);
  });

  it('étoile : branches longues et creux alternés', () => {
    const pts = starPoints(0, 0, 10, 3, 4, 0);
    expect(pts).toHaveLength(8);
    expect(Math.hypot(...pts[0]!)).toBeCloseTo(10);
    expect(Math.hypot(...pts[1]!)).toBeCloseTo(3);
  });
});
