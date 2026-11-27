import { MAPS } from '../src/data/maps';
import { parseBoard, distanceField, allGateConfigs, INF, isWaterKind } from '../src/core/grid';
for (const [id, rows] of Object.entries(MAPS)) {
  const b = parseBoard(rows);
  const out: string[] = [];
  for (const g of allGateConfigs(b.pairCount)) {
    const fs = distanceField(b, g, false), fl = distanceField(b, g, true);
    const s = b.sources.map(src => `${fs[src]! >= INF ? 'X' : fs[src]}/${fl[src]! >= INF ? 'X' : fl[src]}`).join(' ');
    // all water tiles except closed gates reachable?
    let bad = 0;
    b.kinds.forEach((k, i) => { if (isWaterKind(k) && fs[i]! >= INF && !(k === 'gate')) bad++; });
    out.push(`[${g.join('')}] ${s}${bad ? ' dead=' + bad : ''}`);
  }
  console.log(id.padEnd(12), out.join('  '));
}
