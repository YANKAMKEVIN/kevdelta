import type { TileKind, Vec } from './types';

/**
 * Plateau d'un niveau : cases, écluses et champs de distance vers le Grand Bassin.
 *
 * Légende des cartes ASCII :
 *   .  quai constructible        #  décor (maisons, arbres)
 *   ~  canal                     :  canal étroit (interdit aux grands Vasards)
 *   S  source (arrivée)          B  Grand Bassin (à protéger)
 *   a,c..h / A,C..H  vannes d'une même écluse : minuscule = ouverte au départ, majuscule = fermée.
 *   (pas de « b » : « B » désigne le bassin). Les écluses sont numérotées dans l'ordre d'apparition.
 */
export interface Board {
  readonly w: number;
  readonly h: number;
  readonly kinds: readonly TileKind[];
  /** Indice d'écluse de la case, -1 si ce n'est pas une vanne. */
  readonly gatePair: readonly number[];
  /** Côté de la vanne dans son écluse (0 ou 1). */
  readonly gateSide: readonly number[];
  readonly pairCount: number;
  readonly sources: readonly number[];
  readonly basins: readonly number[];
}

export const INF = 1e9;

export function parseBoard(rows: readonly string[]): Board {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const kinds: TileKind[] = [];
  const gatePair: number[] = [];
  const gateSide: number[] = [];
  const sources: number[] = [];
  const basins: number[] = [];
  const letters: string[] = [];
  rows.forEach((row, r) => {
    if (row.length !== w) throw new Error(`Ligne ${r} de longueur ${row.length} au lieu de ${w}`);
    for (let c = 0; c < w; c++) {
      const ch = row[c] ?? '.';
      const i = r * w + c;
      let kind: TileKind;
      let pair = -1;
      let side = 0;
      if (ch === '.') kind = 'land';
      else if (ch === '#') kind = 'deco';
      else if (ch === '~') kind = 'water';
      else if (ch === ':') kind = 'narrow';
      else if (ch === 'S') {
        kind = 'source';
        sources.push(i);
      } else if (ch === 'B') {
        kind = 'basin';
        basins.push(i);
      } else if (/[ac-hAC-H]/.test(ch)) {
        kind = 'gate';
        const letter = ch.toLowerCase();
        if (!letters.includes(letter)) letters.push(letter);
        pair = letters.indexOf(letter);
        side = ch === letter ? 0 : 1;
      } else throw new Error(`Caractère inconnu « ${ch} » en ${c},${r}`);
      kinds.push(kind);
      gatePair.push(pair);
      gateSide.push(side);
    }
  });
  if (sources.length === 0 || basins.length === 0) throw new Error('Carte sans source ou sans bassin');
  return { w, h, kinds, gatePair, gateSide, pairCount: letters.length, sources, basins };
}

export const isWaterKind = (k: TileKind | undefined): boolean =>
  k === 'water' || k === 'narrow' || k === 'source' || k === 'basin' || k === 'gate';

export function tileCenter(board: Board, i: number): Vec {
  return { x: (i % board.w) + 0.5, y: Math.floor(i / board.w) + 0.5 };
}

export function tileAt(board: Board, x: number, y: number): number {
  const c = Math.floor(x);
  const r = Math.floor(y);
  if (c < 0 || r < 0 || c >= board.w || r >= board.h) return -1;
  return r * board.w + c;
}

/** Voisins orthogonaux dans la grille. */
export function neighbors(board: Board, i: number): number[] {
  const c = i % board.w;
  const r = Math.floor(i / board.w);
  const out: number[] = [];
  if (r > 0) out.push(i - board.w);
  if (c < board.w - 1) out.push(i + 1);
  if (r < board.h - 1) out.push(i + board.w);
  if (c > 0) out.push(i - 1);
  return out;
}

/** Une vanne est ouverte si son côté correspond au côté ouvert de son écluse. */
export function isGateOpen(board: Board, gates: readonly number[], i: number): boolean {
  const pair = board.gatePair[i] ?? -1;
  if (pair < 0) return true;
  return (gates[pair] ?? 0) === board.gateSide[i];
}

/** Coût pour entrer dans une case selon la taille du Vasard (INF = infranchissable). */
export function stepCost(board: Board, gates: readonly number[], i: number, large: boolean): number {
  const k = board.kinds[i];
  if (!isWaterKind(k)) return INF;
  if (k === 'narrow') return large ? INF : 1;
  if (k === 'gate' && !isGateOpen(board, gates, i)) return large ? RAM_COST : INF;
  return 1;
}

/** Un grand Vasard préfère un long détour plutôt que d'enfoncer une vanne. */
export const RAM_COST = 12;

/** Champ de distance (Dijkstra) depuis tous les bassins. */
export function distanceField(board: Board, gates: readonly number[], large: boolean): number[] {
  const n = board.w * board.h;
  const d = new Array<number>(n).fill(INF);
  const done = new Array<boolean>(n).fill(false);
  for (const b of board.basins) d[b] = 0;
  for (;;) {
    let best = -1;
    let bestD = INF;
    for (let i = 0; i < n; i++) {
      const di = d[i] ?? INF;
      if (!done[i] && di < bestD) {
        bestD = di;
        best = i;
      }
    }
    if (best < 0) break;
    done[best] = true;
    // On remonte le courant : le coût est celui d'entrer dans `best` depuis le voisin.
    const enter = board.kinds[best] === 'basin' ? 1 : stepCost(board, gates, best, large);
    if (enter >= INF) continue;
    for (const nb of neighbors(board, best)) {
      if (done[nb] || !isWaterKind(board.kinds[nb])) continue;
      if (large && board.kinds[nb] === 'narrow') continue;
      const nd = bestD + enter;
      if (nd < (d[nb] ?? INF)) d[nb] = nd;
    }
  }
  return d;
}

/** Chemin le plus court d'une case vers le bassin en suivant un champ de distance. */
export function followField(board: Board, gates: readonly number[], field: readonly number[], from: number, large: boolean): number[] {
  const path = [from];
  let cur = from;
  for (let guard = 0; guard < board.w * board.h; guard++) {
    if (board.kinds[cur] === 'basin') break;
    const nxt = bestNeighbor(board, gates, field, cur, large, -1);
    if (nxt < 0) break;
    path.push(nxt);
    cur = nxt;
  }
  return path;
}

/**
 * Voisin le plus proche du bassin. À égalité, on garde la direction précédente
 * (`prev` = case d'où l'on vient) pour éviter les zigzags.
 */
export function bestNeighbor(
  board: Board,
  gates: readonly number[],
  field: readonly number[],
  cur: number,
  large: boolean,
  prev: number,
): number {
  let best = -1;
  let bestScore = INF;
  const straight = prev >= 0 ? cur + (cur - prev) : -1;
  for (const nb of neighbors(board, cur)) {
    const cost = stepCost(board, gates, nb, large);
    if (board.kinds[nb] !== 'basin' && cost >= INF) continue;
    const dn = field[nb] ?? INF;
    if (dn >= INF) continue;
    const enter = board.kinds[nb] === 'basin' ? 1 : cost;
    const score = dn + enter + (nb === straight ? -0.01 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = nb;
    }
  }
  return best;
}

/** Toutes les combinaisons d'écluses (2^n). */
export function allGateConfigs(pairCount: number): number[][] {
  const out: number[][] = [];
  for (let m = 0; m < 1 << pairCount; m++) {
    out.push(Array.from({ length: pairCount }, (_, p) => (m >> p) & 1));
  }
  return out;
}
