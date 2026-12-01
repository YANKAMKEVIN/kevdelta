import { describe, expect, it } from 'vitest';
import { ENDLESS_TITLE, failureAdvice, LOSS_TITLE, nextReward, performanceLine, resultTitle, WIN_TITLES, type EndState, type RewardContext } from '../../src/meta/praise';

const end = (over: Partial<EndState> = {}, stats: Partial<EndState['stats']> = {}): EndState => ({
  phase: 'won', endless: false, hard: false, lives: 20, maxLives: 20, wave: 8, totalWaves: 8,
  ...over,
  stats: { kills: 117, leaks: 0, goldEarned: 900, toggles: 2, built: 6, rams: 0, ...stats },
});
const ctx = (over: Partial<RewardContext> = {}): RewardContext => ({ stars: 3, next: { number: 2, name: 'Les Jardins flottants' }, endlessJustOpened: false, levelsToEndless: 0, finale: false, endlessBest: 0, ...over });

describe('titres de fin de partie', () => {
  it('6 à 8 titres de victoire, tous différents, courts', () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_TITLES).size).toBe(WIN_TITLES.length);
    for (const t of WIN_TITLES) expect(t.length).toBeLessThanOrEqual(24);
  });

  it('le titre de victoire varie d’une partie à l’autre et reste stable pour une même partie', () => {
    const seen = new Set<string>();
    for (let level = 0; level < 9; level++) for (let kills = 80; kills < 90; kills++) seen.add(resultTitle(end({}, { kills }), level));
    expect(seen.size).toBe(WIN_TITLES.length);
    expect(resultTitle(end(), 3)).toBe(resultTitle(end(), 3));
    for (const t of seen) expect(WIN_TITLES).toContain(t);
  });

  it('échec et Grande Crue gardent leur titre', () => {
    expect(resultTitle(end({ phase: 'lost', lives: 0 }), 0)).toBe(LOSS_TITLE);
    expect(resultTitle(end({ phase: 'lost', endless: true, lives: 0 }), 99)).toBe(ENDLESS_TITLE);
  });
});

describe('phrase de performance', () => {
  it('victoire sans fuite : elle le dit, avec les chiffres', () => {
    const line = performanceLine(end());
    expect(line).toContain('Sans une fuite');
    expect(line).toContain('117 Vasards vaincus');
    expect(line).toContain('2 aiguillages');
  });

  it('victoire avec pertes : vies perdues nommées, accords au singulier', () => {
    expect(performanceLine(end({ lives: 19 }, { toggles: 1 }))).toBe('117 Vasards vaincus, 1 aiguillage, 1 vie perdue sur 20.');
    expect(performanceLine(end({ lives: 12 }, { toggles: 0, kills: 1 }))).toBe('1 Vasard vaincu, 8 vies perdues sur 20.');
  });

  it('échec : dit quand et pourquoi', () => {
    expect(performanceLine(end({ phase: 'lost', lives: 0, wave: 4 }, { leaks: 20 }))).toBe('Vague 4 sur 8 : 20 Vasards ont atteint le Grand Bassin.');
    expect(performanceLine(end({ phase: 'lost', lives: 0, wave: 8 }, { leaks: 1 }))).toContain('Un Vasard de trop');
  });

  it('Grande Crue : vagues tenues', () => {
    expect(performanceLine(end({ phase: 'lost', endless: true, wave: 13, lives: 0 }))).toBe('Vous avez tenu 12 vagues et vaincu 117 Vasards.');
    expect(performanceLine(end({ phase: 'lost', endless: true, wave: 2, lives: 0 }, { kills: 1 }))).toBe('Vous avez tenu 1 vague et vaincu 1 Vasard.');
  });
});

describe('conseil après un échec', () => {
  it('nomme la règle qui a manqué', () => {
    const lost = { phase: 'lost', lives: 0 } as const;
    expect(failureAdvice(end(lost, { built: 0 }))).toContain('Bâtissez une tour');
    expect(failureAdvice(end(lost, { built: 2, toggles: 0 }))).toContain('Aiguillez');
    expect(failureAdvice(end(lost, { built: 2, toggles: 3 }))).toContain('plus de tours');
    expect(failureAdvice(end(lost, { built: 7, toggles: 3 }))).toContain('Améliorez');
  });

  it('reste court', () => {
    for (const built of [0, 2, 7]) for (const toggles of [0, 3]) expect(failureAdvice(end({ phase: 'lost' }, { built, toggles })).length).toBeLessThanOrEqual(70);
  });
});

describe('prochaine récompense', () => {
  it('annonce le niveau suivant et la Grande Crue à venir', () => {
    expect(nextReward(end(), ctx({ levelsToEndless: 2 }))).toBe('À suivre : niveau 2, Les Jardins flottants. Grande Crue dans 2 niveaux.');
    expect(nextReward(end(), ctx({ levelsToEndless: 1 }))).toContain('dans 1 niveau.');
  });

  it('annonce l’étoile qui reste à prendre', () => {
    expect(nextReward(end({ lives: 12 }), ctx({ stars: 2 }))).toContain('Troisième étoile : aucune fuite.');
    expect(nextReward(end({ lives: 3 }), ctx({ stars: 1 }))).toContain('Deuxième étoile');
    expect(nextReward(end(), ctx({ stars: 3 }))).toContain('Marée haute');
    expect(nextReward(end({ hard: true }), ctx({ stars: 3 }))).toBe('À suivre : niveau 2, Les Jardins flottants.');
  });

  it('ouverture de la Grande Crue, épilogue, campagne finie', () => {
    expect(nextReward(end(), ctx({ endlessJustOpened: true }))).toContain('La Grande Crue est ouverte');
    expect(nextReward(end(), ctx({ finale: true, next: null }))).toContain('épilogue');
    expect(nextReward(end(), ctx({ next: null }))).toContain('Toute la campagne est gagnée.');
  });

  it('échec : le conseil ; Grande Crue : le record et la prochaine perle', () => {
    const lost = end({ phase: 'lost', lives: 0 }, { built: 0 });
    expect(nextReward(lost, ctx({ stars: 0 }))).toBe(failureAdvice(lost));
    expect(nextReward(end({ phase: 'lost', endless: true }), ctx({ endlessBest: 12 }))).toBe('Record : 12 vagues. Encore 3 vagues pour une perle.');
    expect(nextReward(end({ phase: 'lost', endless: true }), ctx({ endlessBest: 14 }))).toContain('Encore 1 vague pour une perle.');
  });
});
