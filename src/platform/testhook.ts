import type { App } from '../app';
import { actionRetour } from '../native/retour';

/** Crochet de test (activé par ?test) : lecture d'état et accélération pour Playwright. */
export interface TestHook {
  screen(): string;
  state(): unknown;
  save(): unknown;
  bot(on: boolean): void;
  fast(seconds: number): void;
  tapTile(tile: number): void;
  tileCenter(tile: number): { x: number; y: number };
  /** Étape du guide du premier geste (« quai », « tour », « batir »), ou null. */
  guide(): string | null;
  /** Bouton retour du téléphone, comme dans l'appli Android ; renvoie l'action choisie. */
  back(): string;
  /** Retour de jeu : coups encaissés, pièces lâchées et arrivées, séries saluées, plus longue série. */
  juice(): { hurts: number; coins: number; landed: number; streaks: number; best: number; impacts: Record<string, number> };
}

declare global {
  interface Window {
    __kevdelta?: TestHook;
  }
}

export function installTestHook(app: App): void {
  window.__kevdelta = {
    screen: () => app.screen,
    state: () => (app.screen === 'game' ? app.session?.world.state ?? null : null),
    save: () => app.save,
    bot: (on) => app.enableBot(on),
    fast: (seconds) => app.session?.fastForward(seconds),
    tapTile: (tile) => app.session?.tapTile(tile),
    guide: () => (app.screen === 'game' ? app.session?.guideNow()?.id ?? null : null),
    back: () => {
      const a = actionRetour(app.etatRetour());
      if (a !== 'quitter') app.retour(a);
      return a;
    },
    juice: () => ({ ...app.renderer.juiceStats, impacts: { ...app.renderer.juiceStats.impacts } }),
    tileCenter: (tile) => {
      const L = app.renderer.layout;
      const w = app.session?.world.board.w ?? 9;
      return { x: L.ox + ((tile % w) + 0.5) * L.ts, y: L.oy + (Math.floor(tile / w) + 0.5) * L.ts };
    },
  };
}
