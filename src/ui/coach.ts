import { h } from './dom';

/** Rectangle à l'écran, en pixels CSS. */
export interface CoachRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const HAND = `<svg viewBox="0 0 64 80" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M22 34V11a6 6 0 0 1 12 0v19l12.5 3.2a8 8 0 0 1 5.9 9.1L50 58a14 14 0 0 1-13.8 11.5H31a14 14 0 0 1-11.6-6.2L8.3 46.8a5.3 5.3 0 0 1 8.2-6.7z" fill="#f2f6fa" stroke="#0a2238" stroke-width="3.5"/><path d="M34 30v9M42 32.5v7" stroke="#0b4f8a" stroke-width="2.5"/></svg>`;

/**
 * Main fantôme du premier geste : la cible est éclairée, le reste est assombri.
 * Rien ici ne prend les touchers (pointer-events: none) : on touche « à travers » la main.
 * L'assombrissement est une ombre portée autour de la cible, pas une opacité :
 * les animations d'entrée (remplissage « both ») des écrans écraseraient une opacité.
 */
export class Coach {
  readonly root: HTMLDivElement;
  private spot = h('div', { class: 'coach-spot' });
  private hand = h('div', { class: 'coach-hand', 'data-testid': 'coach-hand', html: HAND });
  private key = '';

  constructor() {
    this.root = h('div', { class: 'coach', 'data-testid': 'coach', 'aria-hidden': 'true', hidden: true }, this.spot, this.hand);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  /** Éclaire la cible et pose le bout de l'index dessus. */
  show(r: CoachRect): void {
    const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)}`;
    if (key === this.key) return;
    this.key = key;
    const pad = 4;
    Object.assign(this.spot.style, { left: `${r.x - pad}px`, top: `${r.y - pad}px`, width: `${r.w + pad * 2}px`, height: `${r.h + pad * 2}px` });
    // Cible en bas de l'écran (une tour du tiroir) : la main vient d'en haut, pour ne cacher ni le nom ni le prix.
    const flip = r.y + r.h / 2 > window.innerHeight * 0.6;
    this.hand.classList.toggle('flip', flip);
    Object.assign(this.hand.style, { left: `${r.x + r.w / 2}px`, top: `${flip ? r.y + 10 : r.y + r.h / 2}px` });
    this.root.hidden = false;
  }

  hide(): void {
    if (this.root.hidden) return;
    this.key = '';
    this.root.hidden = true;
  }
}
