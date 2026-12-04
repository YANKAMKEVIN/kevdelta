/**
 * Pièces dessinées du « plan d'ingénieur des écluses » : volant de vanne, détail coté,
 * ligne de cote. Tout est du trait vectoriel, sans image.
 */
import { h } from './dom';

const SPOKES = [0, 60, 120, 180, 240, 300].map((a) => `<path d="M24 19V6.5" transform="rotate(${a} 24 24)"/>`).join('');

/** Volant de vanne : jante, six rayons, moyeu. Il tourne (classe `.volant`). */
export const VOLANT = `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><circle cx="24" cy="24" r="20"/><circle cx="24" cy="24" r="15.4" stroke-width="1.1"/>${SPOKES}<circle cx="24" cy="24" r="5.4" fill="currentColor" stroke="none"/><path d="M21.4 24h5.2M24 21.4v5.2" stroke="#C77B3A" stroke-width="1.5"/></svg>`;

/** Détail B : la vanne en élévation, avec sa tige, son volant et ses deux cotes. */
export const DETAIL_VANNE = `<svg viewBox="0 0 100 128" fill="none" stroke="#F2F6FA" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="38" cy="15" r="10.5" stroke="#E9A868" stroke-width="2.2"/><path d="M38 4.5v21M27.5 15h21M30.6 7.6l14.8 14.8M45.4 7.6 30.6 22.4" stroke="#E9A868" stroke-width="1.2"/><path d="M38 25.500v24"/><path d="M12 40h52v8H12z"/><path d="M14 48v62M62 48v62"/><path d="M20 50h36v46H20z" stroke-width="1.8"/><path d="M20 61.500h36M20 73h36M20 84.500h36" stroke-width="0.9"/><path d="M4 110h68" stroke-width="1.8"/><path d="M8 110l-5 6M18 110l-5 6M28 110l-5 6M38 110l-5 6M48 110l-5 6M58 110l-5 6M68 110l-5 6" stroke-width="0.9"/><path d="M2 88c3-3 6-3 9 0M65 88c3-3 6-3 9 0" stroke-width="1"/><path d="M66 50h22M66 96h22" stroke-width="0.7" stroke-dasharray="2 2"/><path d="M84 52v42" stroke-width="0.9"/><path d="M84 50l-2.6 6h5.200zM84 96l-2.6-6h5.200z" fill="#F2F6FA" stroke="none"/><text x="96" y="73" transform="rotate(-90 96 73)" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12" font-weight="700" fill="#F2F6FA" stroke="none">2,40</text><text x="38" y="126" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12" font-weight="700" fill="#F2F6FA" stroke="none">DÉT. B</text></svg>`;

/** Volant posé dans un bouton ou un titre. */
export function volant(cls = ''): HTMLSpanElement {
  return h('span', { class: `volant${cls ? ` ${cls}` : ''}`, html: VOLANT, 'aria-hidden': 'true' });
}

/** Ligne de cote : flèche, trait, libellé, trait, flèche. */
export function cote(label: string, cls = ''): HTMLDivElement {
  return h('div', { class: `cote${cls ? ` ${cls}` : ''}` }, h('i', {}), h('span', {}, label), h('i', {}));
}

/** Repère de nomenclature (lettre encadrée). */
export function repere(letter: string): HTMLSpanElement {
  return h('span', { class: 'rep', 'aria-hidden': 'true' }, letter);
}
