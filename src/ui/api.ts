import type { Audio } from '../audio/audio';
import type { SaveData } from '../save/schema';

export type ScreenName = 'title' | 'map' | 'atelier' | 'bestiary' | 'options' | 'epilogue';

/** Ce que les écrans peuvent demander à l'application. */
export interface UiApi {
  readonly save: SaveData;
  readonly audio: Audio;
  persist(): void;
  go(screen: ScreenName): void;
  startLevel(levelId: string, hard: boolean): void;
  resumeRun(): void;
  toast(text: string): void;
  modal(content: HTMLElement, onClose?: () => void): () => void;
  applySettings(): void;
  wipe(): void;
}
