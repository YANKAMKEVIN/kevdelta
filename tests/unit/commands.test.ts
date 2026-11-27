import { describe, expect, it } from 'vitest';
import { apply, canBuild, gateReady, sellValue, upgradeCost } from '../../src/sim/commands';
import { TOWERS, towerInvested } from '../../src/data/towers';
import { GATE_COOLDOWN, FLUSH_COOLDOWN } from '../../src/sim/state';
import { advance, landTiles, must, world } from './helpers';

describe('commandes du joueur', () => {
  it('construit sur un quai libre et débite l’or', () => {
    const w = world('joncs', 500);
    const tile = landTiles(w)[0] ?? 0;
    must(w, { type: 'build', tile, tower: 'harpon' });
    expect(w.state.towers).toHaveLength(1);
    expect(w.state.gold).toBe(500 - TOWERS.harpon.levels[0].cost);
    expect(canBuild(w, tile)).toBe(false);
  });

  it('refuse de construire sur l’eau, un décor ou une tour', () => {
    const w = world('joncs', 500);
    const water = w.board.kinds.indexOf('water');
    const deco = w.board.kinds.indexOf('deco');
    expect(apply(w, { type: 'build', tile: water, tower: 'harpon' }).ok).toBe(false);
    expect(apply(w, { type: 'build', tile: deco, tower: 'harpon' }).ok).toBe(false);
    const tile = landTiles(w)[0] ?? 0;
    must(w, { type: 'build', tile, tower: 'harpon' });
    expect(apply(w, { type: 'build', tile, tower: 'moulin' }).ok).toBe(false);
  });

  it('refuse sans assez d’or', () => {
    const w = world('joncs', 10);
    const r = apply(w, { type: 'build', tile: landTiles(w)[0] ?? 0, tower: 'heron' });
    expect(r.ok).toBe(false);
    expect(w.state.towers).toHaveLength(0);
  });

  it('améliore jusqu’au niveau 3 puis s’arrête', () => {
    const w = world('joncs', 2000);
    must(w, { type: 'build', tile: landTiles(w)[0] ?? 0, tower: 'chaudiere' });
    const id = w.state.towers[0]?.id ?? 0;
    expect(upgradeCost(w, id)).toBe(TOWERS.chaudiere.levels[1].cost);
    must(w, { type: 'upgrade', tower: id });
    must(w, { type: 'upgrade', tower: id });
    expect(w.state.towers[0]?.level).toBe(3);
    expect(upgradeCost(w, id)).toBeNull();
    expect(apply(w, { type: 'upgrade', tower: id }).ok).toBe(false);
  });

  it('revend à 70 % de l’investissement', () => {
    const w = world('joncs', 2000);
    must(w, { type: 'build', tile: landTiles(w)[0] ?? 0, tower: 'heron' });
    const id = w.state.towers[0]?.id ?? 0;
    must(w, { type: 'upgrade', tower: id });
    const before = w.state.gold;
    const value = sellValue(w, id);
    expect(value).toBe(Math.floor(towerInvested('heron', 2) * 0.7));
    must(w, { type: 'sell', tower: id });
    expect(w.state.gold).toBe(before + value);
    expect(w.state.towers).toHaveLength(0);
  });

  it('change le mode de ciblage en boucle, sauf pour la Roue', () => {
    const w = world('joncs', 500);
    const [a, b] = landTiles(w);
    must(w, { type: 'build', tile: a ?? 0, tower: 'harpon' });
    must(w, { type: 'build', tile: b ?? 0, tower: 'moulin' });
    const h = w.state.towers[0];
    expect(h?.mode).toBe('premier');
    must(w, { type: 'target', tower: h?.id ?? 0 });
    expect(h?.mode).toBe('fort');
    must(w, { type: 'target', tower: h?.id ?? 0 });
    must(w, { type: 'target', tower: h?.id ?? 0 });
    expect(h?.mode).toBe('premier');
    expect(apply(w, { type: 'target', tower: w.state.towers[1]?.id ?? 0 }).ok).toBe(false);
  });

  it('bascule une écluse avec un temps de recharge', () => {
    const w = world('joncs');
    const before = w.fieldSmall[w.board.sources[0] ?? 0];
    must(w, { type: 'toggle', pair: 0 });
    expect(w.state.gates[0]).toBe(1);
    expect(w.fieldSmall[w.board.sources[0] ?? 0]).not.toBe(before);
    expect(gateReady(w, 0)).toBe(false);
    expect(apply(w, { type: 'toggle', pair: 0 }).ok).toBe(false);
    advance(w, GATE_COOLDOWN + 0.1);
    expect(gateReady(w, 0)).toBe(true);
    must(w, { type: 'toggle', pair: 0 });
    expect(w.state.gates[0]).toBe(0);
    expect(w.state.stats.toggles).toBe(2);
  });

  it('refuse une écluse inconnue ou grippée', () => {
    const w = world('joncs');
    expect(apply(w, { type: 'toggle', pair: 5 }).ok).toBe(false);
    w.state.gateJam[0] = 3;
    expect(apply(w, { type: 'toggle', pair: 0 }).ok).toBe(false);
  });

  it('le Lâcher des eaux blesse et ralentit les nageurs, puis se recharge', () => {
    const w = world('joncs');
    expect(apply(w, { type: 'flush' }).ok).toBe(false);
    must(w, { type: 'wave' });
    advance(w, 3);
    const e = w.state.enemies[0];
    expect(e).toBeDefined();
    const hp = e?.hp ?? 0;
    must(w, { type: 'flush' });
    expect(e?.hp).toBeLessThan(hp);
    expect(e?.slow).toBeGreaterThan(0);
    expect(w.state.flushCd).toBeCloseTo(FLUSH_COOLDOWN);
    expect(apply(w, { type: 'flush' }).ok).toBe(false);
  });

  it('plus aucune commande une fois la partie terminée', () => {
    const w = world('joncs', 500);
    w.state.phase = 'lost';
    expect(apply(w, { type: 'build', tile: landTiles(w)[0] ?? 0, tower: 'harpon' }).ok).toBe(false);
  });
});
