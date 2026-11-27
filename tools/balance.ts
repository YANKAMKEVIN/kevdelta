// Équilibrage : le bot joue chaque niveau et on affiche le résultat.
import { LEVELS } from '../src/data/levels';
import { runLevelWithBot } from '../src/bot/run';
const hard = process.argv.includes('--hard');
for (const l of LEVELS) {
  const t0 = Date.now();
  const r = runLevelWithBot(l.id, { hard });
  const st = r.world.state;
  console.log(`${l.id.padEnd(12)} ${r.won ? 'GAGNÉ' : 'perdu'} vies ${r.lives}/${r.maxLives} vague ${r.wave}/${l.waves.length} t=${r.time.toFixed(0)}s tours=${st.towers.length} (${st.towers.map(t=>t.type.slice(0,1)+t.level).join(' ')}) or=${st.gold} ${Date.now() - t0}ms`);
}
