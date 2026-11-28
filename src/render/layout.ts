/** Place la carte (9 x 14 cases) dans l'écran en laissant la place au HUD. */
export interface Layout {
  /** Taille d'une case en pixels CSS. */
  ts: number;
  ox: number;
  oy: number;
  width: number;
  height: number;
  dpr: number;
}

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export function computeLayout(width: number, height: number, cols: number, rows: number, insets: Insets, dpr: number): Layout {
  const availW = Math.max(100, width - insets.left - insets.right);
  const availH = Math.max(100, height - insets.top - insets.bottom);
  const ts = Math.max(16, Math.floor(Math.min(availW / cols, availH / rows)));
  const ox = Math.round(insets.left + (availW - ts * cols) / 2);
  const oy = Math.round(insets.top + (availH - ts * rows) / 2);
  return { ts, ox, oy, width, height, dpr };
}

export function toScreen(l: Layout, x: number, y: number): { x: number; y: number } {
  return { x: l.ox + x * l.ts, y: l.oy + y * l.ts };
}

export function toWorld(l: Layout, sx: number, sy: number): { x: number; y: number } {
  return { x: (sx - l.ox) / l.ts, y: (sy - l.oy) / l.ts };
}
