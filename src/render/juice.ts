/**
 * Le canal qui répond : chaque coup fait tressaillir le Vasard touché (éclair blanc, écrasement), chaque
 * Vasard abattu lâche des pièces qui volent jusqu'au compteur d'or, qui rebondit à leur arrivée, et une
 * série d'abattages rapprochés est saluée (« Triplé ! », « Carnage ! »…). Le téléphone vibre aux grands
 * moments. Fonctions pures, testées ; renderer.ts, entities.ts et session.ts les appliquent.
 */

/** Durée (s) du tressaillement d'un Vasard touché. */
export const HURT_DUR = 0.14;

/** Tressaillement selon l'âge du coup : écrasement (sx > 1, sy < 1) et éclair blanc qui retombent. */
export function hurtPulse(age: number): { sx: number; sy: number; flash: number } {
  if (age < 0 || age >= HURT_DUR) return { sx: 1, sy: 1, flash: 0 };
  const k = 1 - age / HURT_DUR;
  const e = k * k;
  return { sx: 1 + 0.22 * e, sy: 1 - 0.18 * e, flash: 0.85 * e };
}

/** Nombre de pièces lâchées pour un gain : 1 à 6, plus pour un gros Vasard. */
export function coinCount(gold: number): number {
  if (gold <= 0) return 0;
  return Math.max(1, Math.min(6, Math.round(Math.sqrt(gold) * 0.9)));
}

/** Durée (s) du vol d'une pièce, décalée pour que les pièces arrivent en file. */
export const COIN_FLIGHT = 0.62;
export function coinDelay(i: number): number {
  return 0.12 + i * 0.06;
}

export interface Pt {
  x: number;
  y: number;
}

/**
 * Position d'une pièce à l'instant `age` (s) : elle jaillit du Vasard (petit saut dans une direction propre
 * à son rang), marque une pause, puis file en arc vers le compteur en accélérant. `null` une fois arrivée.
 */
export function coinPos(from: Pt, to: Pt, i: number, age: number): { x: number; y: number; scale: number } | null {
  if (age < 0) return { x: from.x, y: from.y, scale: 0 };
  const ang = -Math.PI / 2 + (i - 2) * 0.55;
  const pop = { x: from.x + Math.cos(ang) * 26, y: from.y + Math.sin(ang) * 26 };
  const d = coinDelay(i);
  if (age < d) {
    const k = age / d;
    const e = 1 - (1 - k) * (1 - k);
    return { x: from.x + (pop.x - from.x) * e, y: from.y + (pop.y - from.y) * e, scale: 0.4 + 0.6 * e };
  }
  const k = (age - d) / COIN_FLIGHT;
  if (k >= 1) return null;
  const e = k * k * (3 - 2 * k) * 0.35 + k * k * 0.65;
  // Point de contrôle proche du départ et décalé sur le côté : un arc qui s'élance puis file droit au but.
  const dx = to.x - pop.x;
  const dy = to.y - pop.y;
  const len = Math.hypot(dx, dy) || 1;
  const side = i % 2 ? 1 : -1;
  const c = { x: pop.x + dx * 0.3 + (-dy / len) * 60 * side, y: pop.y + dy * 0.3 + (dx / len) * 60 * side };
  const u = 1 - e;
  return {
    x: u * u * pop.x + 2 * u * e * c.x + e * e * to.x,
    y: u * u * pop.y + 2 * u * e * c.y + e * e * to.y,
    scale: 1 - 0.35 * e,
  };
}

/** Âge auquel la dernière pièce de `n` atteint le compteur. */
export function coinsDone(n: number): number {
  return n <= 0 ? 0 : coinDelay(n - 1) + COIN_FLIGHT;
}

/** Série : nombre d'abattages dans la fenêtre glissante qui finit à `now`. */
export function streakCount(times: readonly number[], now: number, window = 1.4): number {
  let n = 0;
  for (const t of times) if (t <= now && now - t <= window) n++;
  return n;
}

/** Salut d'une série (paliers 3, 5, 8, 12) ; `null` en dessous ou entre deux paliers. */
export function streakWord(n: number): string | null {
  if (n === 3) return 'Triplé !';
  if (n === 5) return 'Carnage !';
  if (n === 8) return 'Razzia !';
  if (n === 12) return 'Grand nettoyage !';
  return null;
}

/** Motif de vibration : abattage d'un boss, série, début de vague, fuite. Vide = pas de vibration. */
export function vibeFor(kind: 'boss' | 'streak' | 'wave' | 'leak'): number[] {
  if (kind === 'boss') return [30, 40, 30, 40, 80];
  if (kind === 'streak') return [14, 30, 14];
  if (kind === 'wave') return [12];
  return [40];
}

/** Échelle d'un texte flottant : rebond à l'apparition (dépasse ~1,25) puis se pose à 1. */
export function textPop(life: number, total: number): number {
  const age = total - life;
  if (age < 0) return 1;
  if (age < 0.18) {
    const k = age / 0.18;
    return 0.5 + 0.75 * Math.sin(k * Math.PI * 0.5);
  }
  if (age < 0.3) return 1.25 - ((age - 0.18) / 0.12) * 0.25;
  return 1;
}

/** Bannière de vague : glisse et grossit à l'entrée (0,35 s), tient, puis s'efface. */
export function bannerScale(life: number, total = 2): number {
  const age = total - life;
  if (age < 0) return 0;
  if (age < 0.35) {
    const k = age / 0.35;
    const c1 = 1.70158;
    return 1 + (c1 + 1) * (k - 1) ** 3 + c1 * (k - 1) ** 2;
  }
  return 1;
}
