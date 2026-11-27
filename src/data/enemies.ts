import type { EnemyId } from '../core/types';

export interface EnemyDef {
  id: EnemyId;
  name: string;
  lore: string;
  hp: number;
  /** Vitesse en cases par seconde. */
  speed: number;
  /** Armure retranchée à chaque coup (minimum 25 % des dégâts). */
  armor: number;
  reward: number;
  /** Vies retirées s'il atteint le Grand Bassin. */
  lives: number;
  /** Rayon visuel et de collision, en cases. */
  radius: number;
  flying?: boolean;
  /** Trop gros pour les canaux étroits ; enfonce les vannes fermées. */
  large?: boolean;
  ability?: 'jam' | 'split' | 'heal' | 'boss';
}

export const ENEMIES: Readonly<Record<EnemyId, EnemyDef>> = {
  tetard: {
    id: 'tetard',
    name: 'Têtard de vase',
    lore: 'Une boule de limon curieuse. Seul, il ne fait peur à personne.',
    hp: 38, speed: 1.1, armor: 0, reward: 4, lives: 1, radius: 0.22,
  },
  grenouillard: {
    id: 'grenouillard',
    name: 'Grenouillard',
    lore: 'Il bondit d’un remous à l’autre. Ralentissez-le avant qu’il ne passe.',
    hp: 30, speed: 2.0, armor: 0, reward: 5, lives: 1, radius: 0.22,
  },
  carapace: {
    id: 'carapace',
    name: 'Carapace-pavé',
    lore: 'Sa coquille est faite de pavés arrachés aux quais. Trop large pour les canaux étroits, elle enfonce les vannes fermées.',
    hp: 150, speed: 0.72, armor: 6, reward: 10, lives: 2, radius: 0.34, large: true,
  },
  libellombre: {
    id: 'libellombre',
    name: 'Libellombre',
    lore: 'Ses ailes de roseau la portent tout droit vers le bassin, au-dessus des écluses.',
    hp: 46, speed: 1.35, armor: 0, reward: 6, lives: 1, radius: 0.24, flying: true,
  },
  anguille: {
    id: 'anguille',
    name: 'Anguille-scie',
    lore: 'Les dents de son dos grippent les rouages : une écluse qu’elle frôle reste bloquée un moment.',
    hp: 72, speed: 1.3, armor: 1, reward: 8, lives: 1, radius: 0.26, ability: 'jam',
  },
  merebulle: {
    id: 'merebulle',
    name: 'Mère-bulle',
    lore: 'Couverte d’œufs de vase. Quand elle éclate, trois têtards s’en échappent.',
    hp: 125, speed: 0.8, armor: 0, reward: 8, lives: 2, radius: 0.32, ability: 'split',
  },
  nenuphar: {
    id: 'nenuphar',
    name: 'Nénuphar-ombre',
    lore: 'Un esprit de feuille noire qui soigne les Vasards qui nagent près de lui.',
    hp: 85, speed: 0.9, armor: 0, reward: 9, lives: 1, radius: 0.28, ability: 'heal',
  },
  leviathan: {
    id: 'leviathan',
    name: 'Léviathan de vase',
    lore: 'Le cœur de la Vase, fait de limon, d’algues et de barques englouties. Il réclame le Grand Bassin.',
    hp: 2700, speed: 0.42, armor: 8, reward: 150, lives: 10, radius: 0.48, large: true, ability: 'boss',
  },
};

export const ENEMY_ORDER: readonly EnemyId[] = [
  'tetard', 'grenouillard', 'carapace', 'libellombre', 'anguille', 'merebulle', 'nenuphar', 'leviathan',
];

/** Soin par seconde du Nénuphar-ombre et rayon d'effet. */
export const HEAL_RATE = 7;
export const HEAL_RADIUS = 1.5;
/** Durée de blocage d'une écluse frôlée par une Anguille-scie. */
export const JAM_TIME = 5;
