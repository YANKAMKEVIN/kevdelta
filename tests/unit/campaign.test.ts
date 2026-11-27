import { describe, expect, it } from 'vitest';
import { runLevelWithBot } from '../../src/bot/run';
import { LEVELS, ENDLESS_ID } from '../../src/data/levels';
import { emptyProgress, recordWin, campaignDone } from '../../src/meta/progression';

describe('campagne jouée par le bot', () => {
  const progress = emptyProgress();
  for (const level of LEVELS) {
    it(`gagne « ${level.name} »`, () => {
      const r = runLevelWithBot(level.id);
      expect(r.won, `${level.id} perdu à la vague ${r.wave}`).toBe(true);
      expect(r.lives).toBeGreaterThan(0);
      recordWin(progress, level.id, r.lives, r.maxLives, false);
    }, 30_000);
  }

  it('la campagne est terminée', () => {
    expect(campaignDone(progress)).toBe(true);
  });

  it('la Marée haute est plus dure que le mode normal', () => {
    const normal = runLevelWithBot('coupoles');
    const hard = runLevelWithBot('coupoles', { hard: true });
    expect(hard.lives).toBeLessThanOrEqual(normal.lives);
    expect(hard.world.state.stats.goldEarned).toBeGreaterThan(0);
  }, 30_000);

  it('le mode infini finit par submerger le bot', () => {
    const r = runLevelWithBot(ENDLESS_ID, { maxSeconds: 3600 });
    expect(r.won).toBe(false);
    expect(r.wave).toBeGreaterThan(8);
  }, 60_000);
});
