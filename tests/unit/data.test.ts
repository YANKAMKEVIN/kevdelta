import { describe, expect, it } from 'vitest';
import { ENEMIES, ENEMY_ORDER } from '../../src/data/enemies';
import { endlessWave, LEVELS, levelById, endlessLevel, composeWaves } from '../../src/data/levels';
import { TOWERS, TOWER_ORDER, towerInvested, towerLevel } from '../../src/data/towers';
import { DISTRICTS, DISTRICT_ORDER } from '../../src/data/districts';

describe('données', () => {
  it('9 niveaux répartis en 3 quartiers', () => {
    expect(LEVELS).toHaveLength(9);
    for (const d of DISTRICT_ORDER) expect(LEVELS.filter((l) => l.district === d)).toHaveLength(3);
    expect(Object.keys(DISTRICTS)).toHaveLength(3);
  });

  it('identifiants uniques et index cohérents', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(9);
    LEVELS.forEach((l, i) => expect(l.index).toBe(i));
    expect(levelById('joncs')?.name).toBe('Le Moulin des Joncs');
    expect(levelById('rien')).toBeUndefined();
  });

  it('la difficulté monte : plus de vagues et plus de Vasards', () => {
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i]!.waves.length).toBeGreaterThanOrEqual(LEVELS[i - 1]!.waves.length);
    const count = (i: number) => LEVELS[i]!.waves.reduce((n, w) => n + w.groups.reduce((m, g) => m + g.count, 0), 0);
    expect(count(8)).toBeGreaterThan(count(0) * 3);
  });

  it('chaque nouveau Vasard apparaît dans son niveau de présentation', () => {
    for (const l of LEVELS) {
      if (!l.newEnemy) continue;
      expect(l.waves.some((w) => w.groups.some((g) => g.enemy === l.newEnemy))).toBe(true);
    }
  });

  it('le Léviathan n’apparaît qu’à la dernière vague du Phare', () => {
    for (const l of LEVELS) {
      l.waves.forEach((w, i) => {
        const boss = w.groups.some((g) => g.enemy === 'leviathan');
        expect(boss).toBe(l.id === 'phare' && i === l.waves.length - 1);
      });
    }
  });

  it('vagues valides : effectifs positifs, délais finis', () => {
    for (const l of LEVELS) {
      for (const w of l.waves) {
        expect(w.groups.length).toBeGreaterThan(0);
        for (const g of w.groups) {
          expect(g.count).toBeGreaterThan(0);
          expect(g.gap).toBeGreaterThan(0);
          expect(Number.isFinite(g.delay)).toBe(true);
        }
      }
    }
  });

  it('composition déterministe', () => {
    const p = { id: 'x', waves: 5, budget: 5, growth: 0.3, roster: ['tetard', 'grenouillard'] as const, newEnemy: null };
    expect(composeWaves(p)).toEqual(composeWaves(p));
  });

  it('mode infini : vagues de plus en plus lourdes, boss toutes les 10', () => {
    const n = (w: number) => endlessWave(w).groups.reduce((s, g) => s + g.count, 0);
    expect(n(20)).toBeGreaterThan(n(0));
    expect(endlessWave(9).groups.some((g) => g.enemy === 'leviathan')).toBe(true);
    expect(endlessWave(8).groups.some((g) => g.enemy === 'leviathan')).toBe(false);
    expect(endlessLevel().map).toHaveLength(14);
  });

  it('tours : 5 types, 3 niveaux qui progressent', () => {
    expect(TOWER_ORDER).toHaveLength(5);
    for (const id of TOWER_ORDER) {
      const def = TOWERS[id];
      expect(def.air || def.ground).toBe(true);
      for (let l = 2; l <= 3; l++) {
        expect(towerLevel(id, l).damage).toBeGreaterThan(towerLevel(id, l - 1).damage);
        expect(towerLevel(id, l).range).toBeGreaterThanOrEqual(towerLevel(id, l - 1).range);
      }
      expect(towerInvested(id, 3)).toBe(def.levels.reduce((s, x) => s + x.cost, 0));
    }
  });

  it('Vasards : 8 types complets', () => {
    expect(ENEMY_ORDER).toHaveLength(8);
    for (const id of ENEMY_ORDER) {
      const e = ENEMIES[id];
      expect(e.hp).toBeGreaterThan(0);
      expect(e.speed).toBeGreaterThan(0);
      expect(e.name.length).toBeGreaterThan(3);
      expect(e.lore.length).toBeGreaterThan(20);
    }
  });

  it('chaque niveau a un briefing', () => {
    for (const l of LEVELS) expect(l.intro.length).toBeGreaterThan(0);
  });
});
