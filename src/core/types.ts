/** Types partagés par toute la simulation (aucune dépendance au DOM). */

export interface Vec {
  x: number;
  y: number;
}

/** Nature d'une case de la carte. */
export type TileKind = 'land' | 'deco' | 'water' | 'narrow' | 'source' | 'basin' | 'gate';

export type TowerId = 'harpon' | 'moulin' | 'chaudiere' | 'heron' | 'filet';
export type EnemyId =
  | 'tetard'
  | 'grenouillard'
  | 'carapace'
  | 'libellombre'
  | 'anguille'
  | 'merebulle'
  | 'nenuphar'
  | 'leviathan';

export type TargetMode = 'premier' | 'fort' | 'proche';
export const TARGET_MODES: readonly TargetMode[] = ['premier', 'fort', 'proche'];

export type DistrictId = 'faubourgs' | 'grandcanal' | 'docks';
