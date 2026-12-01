import type { SimState } from '../sim/state';

/**
 * Mots de fin de partie : titres de victoire qui varient, phrase qui nomme la performance,
 * raison d'un échec et prochaine récompense. Module pur, sans affichage.
 */

export const WIN_TITLES = [
  'Verlune est sauve !',
  'Le bassin tient bon !',
  'La Vase recule !',
  'Écluses bien tenues !',
  'Quais imprenables !',
  'Marée repoussée !',
  'Du grand art, éclusier !',
  'Nuit calme sur Verlune',
] as const;
export const LOSS_TITLE = 'Le bassin est perdu';
export const ENDLESS_TITLE = 'La crue vous submerge';

/** Ce qu'il faut connaître de la partie finie pour en parler. */
export type EndState = Pick<SimState, 'phase' | 'endless' | 'hard' | 'lives' | 'maxLives' | 'wave' | 'totalWaves' | 'stats'>;

const pl = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`;

/** Vagues entières tenues en Grande Crue. */
export const wavesHeld = (s: Pick<SimState, 'wave'>): number => Math.max(0, s.wave - 1);

/** Titre du bilan : en cas de victoire, il change d'une partie à l'autre. */
export function resultTitle(s: EndState, levelIndex: number): string {
  if (s.endless) return ENDLESS_TITLE;
  if (s.phase !== 'won') return LOSS_TITLE;
  const seed = Math.abs(levelIndex * 3 + s.stats.kills + s.lives + s.stats.toggles);
  return WIN_TITLES[seed % WIN_TITLES.length] ?? WIN_TITLES[0];
}

/** Une phrase qui nomme ce que le joueur a fait, ou pourquoi le bassin est tombé. */
export function performanceLine(s: EndState): string {
  if (s.endless) return `Vous avez tenu ${pl(wavesHeld(s), 'vague', 'vagues')} et vaincu ${pl(s.stats.kills, 'Vasard', 'Vasards')}.`;
  const kills = pl(s.stats.kills, 'Vasard vaincu', 'Vasards vaincus');
  if (s.phase !== 'won') {
    const leaks = s.stats.leaks > 1 ? `${s.stats.leaks} Vasards ont atteint` : 'Un Vasard de trop a atteint';
    return `Vague ${Math.max(1, s.wave)} sur ${s.totalWaves} : ${leaks} le Grand Bassin.`;
  }
  const routed = s.stats.toggles > 0 ? `, ${pl(s.stats.toggles, 'aiguillage', 'aiguillages')}` : '';
  if (s.lives >= s.maxLives) return `Sans une fuite : ${kills}${routed}, le bassin est intact.`;
  const lost = s.maxLives - s.lives;
  return `${kills}${routed}, ${pl(lost, 'vie perdue', 'vies perdues')} sur ${s.maxLives}.`;
}

/** Conseil après un échec : la règle qui a manqué, en une ligne. */
export function failureAdvice(s: EndState): string {
  if (s.stats.built === 0) return 'Bâtissez une tour sur un quai avant de lancer la vague.';
  if (s.stats.toggles === 0) return 'Aiguillez l’écluse : la Vase fera le grand tour sous vos tours.';
  if (s.stats.built < 4) return 'Bâtissez plus de tours le long du canal, près de l’écluse.';
  return 'Améliorez vos tours et lâchez les eaux quand la Vase se regroupe.';
}

export interface RewardContext {
  /** Étoiles de cette victoire (0 si perdu). */
  stars: number;
  /** Niveau suivant de la campagne, s'il y en a un. */
  next: { number: number; name: string } | null;
  /** La Grande Crue vient de s'ouvrir avec cette victoire. */
  endlessJustOpened: boolean;
  /** Niveaux encore à gagner avant d'ouvrir la Grande Crue (0 si déjà ouverte). */
  levelsToEndless: number;
  /** Dernier niveau gagné pour la première fois : l'épilogue suit. */
  finale: boolean;
  /** Record de vagues en Grande Crue. */
  endlessBest: number;
}

/** Ce qui attend le joueur : affiché en dernier sur le bilan. */
export function nextReward(s: EndState, c: RewardContext): string {
  if (s.endless) {
    const toPearl = 5 - (c.endlessBest % 5);
    return `Record : ${pl(c.endlessBest, 'vague', 'vagues')}. Encore ${pl(toPearl, 'vague', 'vagues')} pour une perle.`;
  }
  if (s.phase !== 'won') return failureAdvice(s);
  if (c.finale) return 'Le Léviathan est vaincu : l’épilogue vous attend.';
  if (c.endlessJustOpened) return 'La Grande Crue est ouverte : le mode infini vous attend sur la carte.';
  const star = c.stars >= 3 ? (s.hard ? '' : ' La Marée haute de ce niveau rapporte 2 perles.') : c.stars === 2 ? ' Troisième étoile : aucune fuite.' : ' Deuxième étoile : gardez la moitié de vos vies.';
  if (!c.next) return `Toute la campagne est gagnée.${star}`;
  const crue = c.levelsToEndless > 0 ? ` Grande Crue dans ${pl(c.levelsToEndless, 'niveau', 'niveaux')}.` : '';
  return `À suivre : niveau ${c.next.number}, ${c.next.name}.${crue || star}`;
}
