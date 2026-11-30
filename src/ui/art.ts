/**
 * Illustrations peintes facultatives (public/assets/*.webp).
 * Le jeu reste complet sans elles : chaque écran garde son rendu vectoriel
 * tant que l'image correspondante n'est pas chargée.
 */
export const ART_KEYS = ['titre', 'faubourgs', 'grandcanal', 'docks', 'odile', 'victoire', 'defaite', 'bestiaire'] as const;
export type ArtKey = (typeof ART_KEYS)[number];

const loaded = new Map<ArtKey, string>();

export function artUrl(key: ArtKey): string | null {
  return loaded.get(key) ?? null;
}

/** Charge chaque illustration présente ; `onLoad` est appelé à chaque arrivée. */
export function probeArt(onLoad: (key: ArtKey) => void, base = './assets/'): void {
  for (const key of ART_KEYS) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loaded.set(key, img.src);
      onLoad(key);
    };
    img.src = `${base}${key}.webp`;
  }
}

/** Pour les tests : oublie les illustrations chargées ou en injecte. */
export function setArtForTest(key: ArtKey, url: string | null): void {
  if (url) loaded.set(key, url);
  else loaded.delete(key);
}
