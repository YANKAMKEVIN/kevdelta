import { describe, expect, it } from 'vitest';
import { botThink, newBotMemory } from '../../src/bot/bot';
import { apply } from '../../src/sim/commands';
import { newWorld } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { makeWorld } from '../../src/sim/world';

function play(levelId: string, seconds: number) {
  const w = newWorld({ levelId });
  const mem = newBotMemory();
  for (let i = 0; i < seconds * 60; i++) {
    for (const c of botThink(w, mem)) apply(w, c);
    step(w);
    w.events.length = 0;
  }
  return { w, mem };
}

describe('déterminisme et reprise', () => {
  it('deux parties identiques donnent le même état', () => {
    expect(JSON.stringify(play('quais', 90).w.state)).toBe(JSON.stringify(play('quais', 90).w.state));
  });

  it('l’état est du JSON pur : une partie rechargée continue exactement pareil', () => {
    const { w, mem } = play('jardins', 60);
    const copy = makeWorld(JSON.parse(JSON.stringify(w.state)));
    const mem2 = { ...mem, desired: mem.desired ? [...mem.desired] : null };
    for (let i = 0; i < 60 * 40; i++) {
      for (const c of botThink(w, mem)) apply(w, c);
      for (const c of botThink(copy, mem2)) apply(copy, c);
      step(w);
      step(copy);
    }
    expect(JSON.stringify(copy.state)).toBe(JSON.stringify(w.state));
  });
});
