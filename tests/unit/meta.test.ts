import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/data/levels';
import {
  buyUpgrade, campaignDone, emptyProgress, endlessUnlocked, isUnlocked, pearlsAvailable, recordEndless, recordWin, resetUpgrades, starsFor, totalStars,
} from '../../src/meta/progression';
import { modsFromRanks, emptyRanks, nextCost, UPGRADES } from '../../src/meta/upgrades';
import { createState } from '../../src/sim/create';

describe('progression', () => {
  it('étoiles selon les vies', () => {
    expect(starsFor(20, 20)).toBe(3);
    expect(starsFor(10, 20)).toBe(2);
    expect(starsFor(9, 20)).toBe(1);
    expect(starsFor(0, 20)).toBe(0);
  });

  it('débloque les niveaux un par un', () => {
    const p = emptyProgress();
    expect(isUnlocked(p, 0)).toBe(true);
    expect(isUnlocked(p, 1)).toBe(false);
    recordWin(p, 'joncs', 5, 20, false);
    expect(isUnlocked(p, 1)).toBe(true);
    expect(isUnlocked(p, 2)).toBe(false);
  });

  it('une perle par nouvelle étoile, jamais deux fois', () => {
    const p = emptyProgress();
    expect(recordWin(p, 'joncs', 5, 20, false).pearls).toBe(1);
    expect(recordWin(p, 'joncs', 20, 20, false).pearls).toBe(2);
    expect(recordWin(p, 'joncs', 20, 20, false).pearls).toBe(0);
    expect(p.pearlsEarned).toBe(3);
    expect(totalStars(p)).toBe(3);
  });

  it('première Marée haute : deux perles en plus', () => {
    const p = emptyProgress();
    recordWin(p, 'joncs', 20, 20, false);
    const o = recordWin(p, 'joncs', 20, 20, true);
    expect(o.firstHard).toBe(true);
    expect(o.pearls).toBe(2);
    expect(recordWin(p, 'joncs', 20, 20, true).pearls).toBe(0);
  });

  it('le mode infini se débloque au 3e niveau et rapporte des perles par palier', () => {
    const p = emptyProgress();
    expect(endlessUnlocked(p)).toBe(false);
    for (const id of ['joncs', 'jardins', 'roselieres']) recordWin(p, id, 1, 20, false);
    expect(endlessUnlocked(p)).toBe(true);
    const before = p.pearlsEarned;
    expect(recordEndless(p, 12)).toBe(2);
    expect(recordEndless(p, 9)).toBe(0);
    expect(p.pearlsEarned).toBe(before + 2);
    expect(p.endlessBest).toBe(12);
  });

  it('achète des améliorations avec les perles disponibles', () => {
    const p = emptyProgress();
    expect(buyUpgrade(p, 'tresor')).toBe(false);
    p.pearlsEarned = 3;
    expect(buyUpgrade(p, 'tresor')).toBe(true);
    expect(buyUpgrade(p, 'tresor')).toBe(true);
    expect(pearlsAvailable(p)).toBe(0);
    expect(buyUpgrade(p, 'tresor')).toBe(false);
    resetUpgrades(p);
    expect(pearlsAvailable(p)).toBe(3);
  });

  it('rang maximal', () => {
    const def = UPGRADES[0]!;
    expect(nextCost(def, 3)).toBeNull();
    const p = emptyProgress();
    p.pearlsEarned = 99;
    for (let i = 0; i < 3; i++) expect(buyUpgrade(p, 'marchand')).toBe(true);
    expect(buyUpgrade(p, 'marchand')).toBe(false);
  });

  it('les améliorations modifient la partie', () => {
    const r = emptyRanks();
    r.tresor = 2;
    r.digues = 1;
    r.marchand = 3;
    const mods = modsFromRanks(r);
    const st = createState({ levelId: 'joncs', mods });
    expect(st.gold).toBe(LEVELS[0]!.startGold + 50);
    expect(st.lives).toBe(23);
    expect(st.mods.sellRate).toBeCloseTo(0.91);
  });

  it('campagne terminée quand les 9 niveaux sont gagnés', () => {
    const p = emptyProgress();
    for (const l of LEVELS) recordWin(p, l.id, 1, 20, false);
    expect(campaignDone(p)).toBe(true);
  });
});
