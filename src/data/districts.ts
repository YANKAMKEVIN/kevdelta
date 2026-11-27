import type { DistrictId } from '../core/types';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  time: string;
  blurb: string;
  /** Palette du rendu : ciel, eau claire, eau sombre, quai, lumière. */
  palette: { sky: string; waterLight: string; waterDeep: string; stone: string; stoneDark: string; grass: string; light: string; fog: string };
}

export const DISTRICTS: Readonly<Record<DistrictId, DistrictDef>> = {
  faubourgs: {
    id: 'faubourgs',
    name: 'Les Faubourgs',
    time: 'Aube',
    blurb: 'Potagers, moulins et roseaux : la Vase sort des marais à l’aube.',
    palette: {
      sky: '#f3c9a4', waterLight: '#4fa3a0', waterDeep: '#1d5c63', stone: '#e6d6b4', stoneDark: '#b49d78',
      grass: '#8fae6a', light: '#ffd58a', fog: 'rgba(255,214,190,0.10)',
    },
  },
  grandcanal: {
    id: 'grandcanal',
    name: 'Le Grand Canal',
    time: 'Crépuscule',
    blurb: 'Façades dorées et coupoles de cuivre : le cœur de Verlune s’allume.',
    palette: {
      sky: '#e79a63', waterLight: '#3c8f95', waterDeep: '#143f4d', stone: '#e3cfa6', stoneDark: '#a8865e',
      grass: '#6f9a63', light: '#ffc35e', fog: 'rgba(255,170,110,0.10)',
    },
  },
  docks: {
    id: 'docks',
    name: 'Les Docks',
    time: 'Nuit d’orage',
    blurb: 'Grues, entrepôts et éclairs : le Léviathan remonte de la mer.',
    palette: {
      sky: '#28344a', waterLight: '#2d6e7c', waterDeep: '#0b2733', stone: '#9ea3a0', stoneDark: '#5d6566',
      grass: '#4e6b55', light: '#ffb347', fog: 'rgba(120,150,190,0.12)',
    },
  },
};

export const DISTRICT_ORDER: readonly DistrictId[] = ['faubourgs', 'grandcanal', 'docks'];
