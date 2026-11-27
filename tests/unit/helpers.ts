import { apply, type Command } from '../../src/sim/commands';
import { newWorld } from '../../src/sim/create';
import { advance } from '../../src/sim/step';
import type { World } from '../../src/sim/world';

export function world(levelId = 'joncs', gold?: number): World {
  const w = newWorld({ levelId });
  if (gold !== undefined) w.state.gold = gold;
  return w;
}

export function must(w: World, cmd: Command): void {
  const r = apply(w, cmd);
  if (!r.ok) throw new Error(`commande refusée : ${r.reason}`);
}

export function landTiles(w: World): number[] {
  return w.board.kinds.flatMap((k, i) => (k === 'land' ? [i] : []));
}

export { advance };
