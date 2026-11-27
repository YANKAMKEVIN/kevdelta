import { describe, expect, it } from 'vitest';
import { allGateConfigs, bestNeighbor, distanceField, followField, INF, isWaterKind, parseBoard, RAM_COST } from '../../src/core/grid';
import { MAPS } from '../../src/data/maps';

describe('plateau', () => {
  it('lit une carte et repère sources, bassins et écluses', () => {
    const b = parseBoard(MAPS.joncs ?? []);
    expect(b.w).toBe(9);
    expect(b.h).toBe(14);
    expect(b.sources).toHaveLength(1);
    expect(b.basins).toHaveLength(1);
    expect(b.pairCount).toBe(1);
  });

  it('refuse une carte mal formée', () => {
    expect(() => parseBoard(['..', '...'])).toThrow();
    expect(() => parseBoard(['S?', '.B'])).toThrow();
    expect(() => parseBoard(['..', '..'])).toThrow();
  });

  it('« B » est toujours le bassin, jamais une vanne', () => {
    const b = parseBoard(['S~a', '.~A', '.B.']);
    expect(b.basins).toEqual([7]);
    expect(b.pairCount).toBe(1);
  });

  it('numérote les écluses dans l’ordre d’apparition', () => {
    const b = parseBoard(['S~c~a', '.~C~A', '..B..']);
    expect(b.gatePair[2]).toBe(0);
    expect(b.gatePair[4]).toBe(1);
  });

  it('une vanne fermée est infranchissable pour les petits, coûteuse pour les grands', () => {
    const b = parseBoard(['S', 'A', '~', 'B']);
    expect(distanceField(b, [0], false)[0]).toBeGreaterThanOrEqual(INF);
    expect(distanceField(b, [0], true)[0]).toBe(RAM_COST + 2);
    expect(distanceField(b, [1], false)[0]).toBe(3);
  });

  it('les canaux étroits sont interdits aux grands', () => {
    const b = parseBoard(['S', ':', 'B']);
    expect(distanceField(b, [], false)[0]).toBe(2);
    expect(distanceField(b, [], true)[0]).toBeGreaterThanOrEqual(INF);
  });

  it('suit le champ jusqu’au bassin', () => {
    const b = parseBoard(MAPS.joncs ?? []);
    const f = distanceField(b, [0], false);
    const path = followField(b, [0], f, b.sources[0] ?? 0, false);
    expect(b.kinds[path[path.length - 1] ?? 0]).toBe('basin');
    expect(path.length - 1).toBe(f[b.sources[0] ?? 0]);
  });

  it('préfère continuer tout droit à égalité', () => {
    const b = parseBoard(['~S~', '~~~', '~B~']);
    const f = distanceField(b, [], false);
    expect(bestNeighbor(b, [], f, 1, false, -1)).toBe(4);
  });

  it('énumère toutes les combinaisons d’écluses', () => {
    expect(allGateConfigs(0)).toEqual([[]]);
    expect(allGateConfigs(2)).toHaveLength(4);
  });

  for (const [id, rows] of Object.entries(MAPS)) {
    it(`carte ${id} : toute combinaison mène chaque source au bassin, sans canal mort`, () => {
      const b = parseBoard(rows);
      expect(b.w).toBe(9);
      expect(b.h).toBe(14);
      expect(b.pairCount).toBeGreaterThanOrEqual(1);
      for (const g of allGateConfigs(b.pairCount)) {
        const fs = distanceField(b, g, false);
        const fl = distanceField(b, g, true);
        for (const s of b.sources) {
          expect(fs[s]).toBeLessThan(INF);
          expect(fl[s]).toBeLessThan(INF);
        }
        b.kinds.forEach((k, i) => {
          if (isWaterKind(k) && k !== 'gate') expect(fs[i], `case ${i}`).toBeLessThan(INF);
        });
      }
    });

    it(`carte ${id} : chaque écluse change au moins un trajet`, () => {
      const b = parseBoard(rows);
      for (let p = 0; p < b.pairCount; p++) {
        let changed = false;
        for (const g of allGateConfigs(b.pairCount)) {
          const g2 = g.slice();
          g2[p] = 1 - (g2[p] ?? 0);
          for (const large of [false, true]) {
            const a = distanceField(b, g, large);
            const c = distanceField(b, g2, large);
            const pa = b.sources.map((s) => followField(b, g, a, s, large).join(','));
            const pc = b.sources.map((s) => followField(b, g2, c, s, large).join(','));
            if (pa.join('|') !== pc.join('|')) changed = true;
          }
        }
        expect(changed, `écluse ${p}`).toBe(true);
      }
    });

    it(`carte ${id} : assez de quais constructibles près des canaux`, () => {
      const b = parseBoard(rows);
      const land = b.kinds.filter((k) => k === 'land').length;
      expect(land).toBeGreaterThanOrEqual(35);
    });
  }
});
