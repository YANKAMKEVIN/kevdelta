/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'fermer' | 'carte' | 'plateau' | 'pause' | 'titre' | 'quitter';

/** Ce que voit le joueur au moment d'appuyer sur retour. */
export interface EtatRetour {
  /** Écran affiché : 'title', 'map', 'atelier', 'bestiary', 'epilogue' ou 'game'. */
  ecran: string;
  /** Fenêtre ouverte au premier plan (son data-testid : 'results', 'pause-menu', 'briefing'…), sinon null. */
  modale: string | null;
  /** Une case du plateau est choisie (tiroir des tours ou fiche d'une tour ouvert). */
  selection: boolean;
}

/**
 * Bouton retour : il referme d'abord la fenêtre du dessus (pause : la partie reprend), sauf le
 * bilan de fin de niveau qui ramène à la carte ; en partie, il referme le tiroir des tours puis
 * met en pause (jamais de sortie en pleine vague) ; les autres écrans ramènent au titre, et au
 * titre on quitte l'appli.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.modale === 'results') return 'carte';
  if (e.modale !== null) return 'fermer';
  if (e.ecran === 'game') return e.selection ? 'plateau' : 'pause';
  return e.ecran === 'title' ? 'quitter' : 'titre';
}
