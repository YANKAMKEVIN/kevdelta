import { describe, expect, it } from 'vitest';
import { newWorld } from '../../src/sim/create';
import { spawnEnemy } from '../../src/sim/enemies';
import { RAM_JAM } from '../../src/sim/state';
import { advance } from '../../src/sim/step';

describe('vannes enfoncées', () => {
  it('un grand Vasard sans route large enfonce la vanne fermée, qui reste grippée', () => {
    // Roselières : l'écluse ouverte au départ mène au canal étroit.
    const w = newWorld({ levelId: 'roselieres' });
    expect(w.state.gates[0]).toBe(0);
    w.state.phase = 'wave';
    w.state.spawns = [{ at: 9999, enemy: 'tetard', source: 0 }];
    spawnEnemy(w, 'carapace', 0);
    let rammed = false;
    for (let i = 0; i < 60 * 30 && !rammed; i++) {
      advance(w, 1 / 60);
      rammed = w.events.some((e) => e.type === 'ram');
    }
    expect(rammed).toBe(true);
    expect(w.state.gates[0]).toBe(1);
    expect(w.state.gateJam[0]).toBeGreaterThan(RAM_JAM - 0.5);
    expect(w.state.stats.rams).toBe(1);
  });

  it('les petits Vasards passent par le canal étroit sans rien casser', () => {
    const w = newWorld({ levelId: 'roselieres' });
    w.state.phase = 'wave';
    w.state.spawns = [{ at: 9999, enemy: 'tetard', source: 0 }];
    const e = spawnEnemy(w, 'tetard', 0);
    const seen = new Set<string>();
    for (let i = 0; i < 60 * 25 && e.hp > 0; i++) {
      advance(w, 1 / 60);
      seen.add(w.board.kinds[e.to] ?? '');
    }
    expect(seen.has('narrow')).toBe(true);
    expect(w.state.stats.rams).toBe(0);
  });
});
