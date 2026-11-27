import type { DistrictId, EnemyId } from '../core/types';
import { createRng, fnv1a, next } from '../core/rng';
import { MAPS } from './maps';

export interface WaveGroup {
  enemy: EnemyId;
  count: number;
  /** Intervalle entre deux apparitions (s). */
  gap: number;
  /** Délai avant le premier de ce groupe (s). */
  delay: number;
  /** Indice de la source (modulo le nombre de sources de la carte). */
  source: number;
}

export interface WaveSpec {
  groups: WaveGroup[];
}

export interface LevelSpec {
  id: string;
  index: number;
  name: string;
  district: DistrictId;
  map: readonly string[];
  startGold: number;
  lives: number;
  /** Multiplicateur de points de vie des Vasards. */
  hpMul: number;
  waves: WaveSpec[];
  /** Vasard présenté dans ce niveau (bestiaire et briefing). */
  newEnemy: EnemyId | null;
  /** Répliques d'Odile au briefing. */
  intro: readonly string[];
}

/** Coût de menace d'un Vasard pour composer les vagues. */
const THREAT: Readonly<Record<EnemyId, number>> = {
  tetard: 1, grenouillard: 1.2, carapace: 4, libellombre: 1.7, anguille: 2.4, merebulle: 3.6, nenuphar: 3.2, leviathan: 60,
};
const GAP: Readonly<Record<EnemyId, number>> = {
  tetard: 0.8, grenouillard: 0.6, carapace: 1.8, libellombre: 0.9, anguille: 1.2, merebulle: 2.0, nenuphar: 2.2, leviathan: 1,
};

interface Plan {
  id: string;
  name: string;
  district: DistrictId;
  map: string;
  startGold: number;
  hpMul: number;
  waves: number;
  budget: number;
  growth: number;
  roster: readonly EnemyId[];
  newEnemy: EnemyId | null;
  boss?: boolean;
  intro: readonly string[];
}

/**
 * Compose les vagues de façon déterministe : chaque vague met en avant un Vasard du
 * répertoire (le nouveau venu en priorité), complété de têtards, avec un budget croissant.
 */
export function composeWaves(p: Pick<Plan, 'id' | 'waves' | 'budget' | 'growth' | 'roster' | 'newEnemy' | 'boss'>): WaveSpec[] {
  const rng = createRng(fnv1a(p.id));
  const waves: WaveSpec[] = [];
  const featured = p.roster.filter((e) => e !== 'tetard' && e !== 'leviathan');
  for (let w = 0; w < p.waves; w++) {
    let budget = p.budget * (1 + p.growth * w);
    const groups: WaveGroup[] = [];
    let delay = 0;
    let src = w;
    const lead: EnemyId | undefined =
      w === 0 ? 'tetard' : p.newEnemy && p.newEnemy !== 'leviathan' && (w === 2 || w % 3 === 0) ? p.newEnemy : featured[Math.floor(next(rng) * featured.length)];
    const mix: EnemyId[] = lead && lead !== 'tetard' ? [lead, 'tetard'] : ['tetard'];
    if (featured.length > 1 && w >= 4 && next(rng) < 0.6) {
      const extra = featured[Math.floor(next(rng) * featured.length)];
      if (extra && !mix.includes(extra)) mix.push(extra);
    }
    if (p.boss && w === p.waves - 1) {
      groups.push({ enemy: 'leviathan', count: 1, gap: 1, delay: 4, source: 0 });
      budget *= 0.55;
    }
    mix.forEach((enemy, k) => {
      const share = k === 0 ? (mix.length === 1 ? 1 : 0.55) : 0.45 / (mix.length - 1);
      const count = Math.max(1, Math.round((budget * share) / THREAT[enemy]));
      groups.push({ enemy, count, gap: GAP[enemy], delay, source: src++ });
      delay += Math.min(9, count * GAP[enemy] * 0.6);
    });
    waves.push({ groups });
  }
  return waves;
}

const PLANS: readonly Plan[] = [
  {
    id: 'joncs', name: 'Le Moulin des Joncs', district: 'faubourgs', map: 'joncs',
    startGold: 200, hpMul: 1.1, waves: 8, budget: 6, growth: 0.45, roster: ['tetard', 'grenouillard'], newEnemy: 'tetard',
    intro: [
      'Bienvenue à Verlune ! Je suis Odile, maîtresse des écluses.',
      'La Vase remonte les canaux vers le Grand Bassin. Bâtissez des tours sur les quais pour l’arrêter.',
      'Touchez une écluse pour l’aiguiller : les Vasards prennent toujours le chemin ouvert le plus court. Faites-leur faire le grand tour sous vos tirs !',
    ],
  },
  {
    id: 'jardins', name: 'Les Jardins flottants', district: 'faubourgs', map: 'jardins',
    startGold: 220, hpMul: 1.5, waves: 10, budget: 7, growth: 0.42, roster: ['tetard', 'grenouillard', 'carapace'], newEnemy: 'carapace',
    intro: [
      'Deux écluses cette fois. Chaque combinaison change la route de la Vase.',
      'Les Carapaces-pavés sont lentes mais cuirassées : la Chaudière à vapeur perce leur armure.',
    ],
  },
  {
    id: 'roselieres', name: 'Les Roselières', district: 'faubourgs', map: 'roselieres',
    startGold: 240, hpMul: 1.85, waves: 10, budget: 8, growth: 0.42, roster: ['tetard', 'grenouillard', 'carapace', 'libellombre'], newEnemy: 'libellombre',
    intro: [
      'Les canaux en pointillés sont étroits : les grands Vasards n’y passent pas.',
      'Si vous leur fermez la seule route assez large, ils enfoncent la vanne. Elle reste alors grippée quelques secondes.',
      'Et levez les yeux : les Libellombres volent droit vers le bassin. Le Héron d’airain est fait pour elles.',
    ],
  },
  {
    id: 'quais', name: 'Les Quais dorés', district: 'grandcanal', map: 'quais',
    startGold: 260, hpMul: 2.2, waves: 12, budget: 9, growth: 0.4, roster: ['tetard', 'grenouillard', 'carapace', 'libellombre', 'merebulle'], newEnemy: 'merebulle',
    intro: [
      'Le Grand Canal ! Deux sources se rejoignent ici avant l’écluse.',
      'Les Mères-bulles libèrent trois têtards en éclatant. Gardez des tirs en réserve derrière elles.',
    ],
  },
  {
    id: 'passerelles', name: 'Les Passerelles', district: 'grandcanal', map: 'passerelles',
    startGold: 280, hpMul: 2.6, waves: 12, budget: 10, growth: 0.4, roster: ['tetard', 'grenouillard', 'carapace', 'libellombre', 'merebulle', 'anguille'], newEnemy: 'anguille',
    intro: [
      'Méfiez-vous des Anguilles-scies : une écluse qu’elles frôlent reste grippée un moment.',
      'Aiguillez avant leur passage, pas après.',
    ],
  },
  {
    id: 'coupoles', name: 'Sous les Coupoles', district: 'grandcanal', map: 'coupoles',
    startGold: 300, hpMul: 3.0, waves: 13, budget: 11, growth: 0.4, roster: ['tetard', 'grenouillard', 'carapace', 'libellombre', 'anguille', 'nenuphar'], newEnemy: 'nenuphar',
    intro: [
      'Les Nénuphars-ombres soignent les Vasards autour d’eux. Abattez-les en premier.',
      'Astuce : touchez une tour pour changer sa cible (premier, plus fort, plus proche).',
    ],
  },
  {
    id: 'grues', name: 'Le Quai des Grues', district: 'docks', map: 'grues',
    startGold: 320, hpMul: 3.2, waves: 14, budget: 12, growth: 0.4, roster: ['tetard', 'grenouillard', 'carapace', 'libellombre', 'anguille', 'merebulle', 'nenuphar'], newEnemy: null,
    intro: [
      'Les Docks, en pleine nuit d’orage. Toute la Vase est de sortie.',
      'N’oubliez pas le Lâcher des eaux : une vague qui blesse et ralentit tous les nageurs.',
    ],
  },
  {
    id: 'entrepots', name: 'Les Entrepôts', district: 'docks', map: 'entrepots',
    startGold: 340, hpMul: 3.3, waves: 15, budget: 13, growth: 0.4, roster: ['tetard', 'grenouillard', 'carapace', 'libellombre', 'anguille', 'merebulle', 'nenuphar'], newEnemy: null,
    intro: [
      'Deux sources, deux écluses, des canaux étroits des deux côtés.',
      'Les grands Vasards et les petits ne prendront pas forcément la même route. Profitez-en.',
    ],
  },
  {
    id: 'phare', name: 'Le Phare de la Digue', district: 'docks', map: 'phare',
    startGold: 420, hpMul: 2.7, waves: 16, budget: 14, growth: 0.4, roster: ['tetard', 'grenouillard', 'carapace', 'libellombre', 'anguille', 'merebulle', 'nenuphar'], newEnemy: 'leviathan', boss: true,
    intro: [
      'Le voilà. Le Léviathan de vase remonte vers la digue.',
      'Il est cuirassé et énorme : il enfoncera chaque vanne fermée sur son chemin.',
      'Tenez seize vagues. Verlune compte sur vous.',
    ],
  },
];

function build(plan: Plan, index: number): LevelSpec {
  const map = MAPS[plan.map];
  if (!map) throw new Error(`Carte inconnue : ${plan.map}`);
  return {
    id: plan.id,
    index,
    name: plan.name,
    district: plan.district,
    map,
    startGold: plan.startGold,
    lives: 20,
    hpMul: plan.hpMul,
    waves: composeWaves(plan),
    newEnemy: plan.newEnemy,
    intro: plan.intro,
  };
}

export const LEVELS: readonly LevelSpec[] = PLANS.map(build);

export function levelById(id: string): LevelSpec | undefined {
  return LEVELS.find((l) => l.id === id);
}

/** Mode infini « Grande Crue » : carte des Passerelles, vagues générées sans fin. */
export const ENDLESS_ID = 'crue';
export const ENDLESS_MAP = 'passerelles';
export const ENDLESS_ROSTER: readonly EnemyId[] = ['tetard', 'grenouillard', 'carapace', 'libellombre', 'anguille', 'merebulle', 'nenuphar'];

export function endlessWave(w: number): WaveSpec {
  const waves = composeWaves({
    id: `${ENDLESS_ID}-${w}`, waves: 1, budget: 8 * (1 + 0.32 * w), growth: 0, roster: ENDLESS_ROSTER, newEnemy: null,
  });
  const wave = waves[0] ?? { groups: [] };
  if (w > 0 && w % 10 === 9) wave.groups.push({ enemy: 'leviathan', count: 1, gap: 1, delay: 3, source: 0 });
  return wave;
}

export function endlessLevel(): LevelSpec {
  const map = MAPS[ENDLESS_MAP];
  if (!map) throw new Error('carte du mode infini absente');
  return {
    id: ENDLESS_ID, index: 99, name: 'La Grande Crue', district: 'grandcanal', map,
    startGold: 300, lives: 20, hpMul: 1, waves: [], newEnemy: null,
    intro: ['La Grande Crue ne s’arrête jamais. Combien de vagues tiendrez-vous ?'],
  };
}
