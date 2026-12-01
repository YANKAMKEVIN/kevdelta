import { ENDLESS_ID, LEVELS, levelById } from '../data/levels';
import type { SaveData } from '../save/schema';

/** L'action principale de l'accueil : ce que le seul gros bouton propose, selon la sauvegarde. */
export interface MainAction {
  kind: 'resume' | 'level' | 'endless';
  label: string;
  detail: string;
  /** Niveau visé (partie à reprendre ou prochain niveau à gagner). */
  levelId: string;
}

export function mainAction(save: Pick<SaveData, 'run' | 'progress'>): MainAction {
  const run = save.run;
  if (run) {
    const name = run.state.endless ? 'La Grande Crue' : levelById(run.state.levelId)?.name;
    if (name) return { kind: 'resume', label: 'Reprendre', detail: name, levelId: run.state.levelId };
  }
  const next = LEVELS.find((l) => !(save.progress.levels[l.id]?.stars ?? 0));
  if (next) return { kind: 'level', label: `Niveau ${next.index + 1}`, detail: next.name, levelId: next.id };
  const best = save.progress.endlessBest;
  return { kind: 'endless', label: 'La Grande Crue', detail: best > 0 ? `Record : ${best} vague${best > 1 ? 's' : ''}` : 'Mode infini', levelId: ENDLESS_ID };
}
