import { artUrl } from './art';
import { h } from './dom';

/** Portrait vectoriel d'Odile, maîtresse des écluses (style affiche Art nouveau). */
export const ODILE_SVG = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
<defs>
<radialGradient id="ob" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#ffcf7a"/><stop offset=".55" stop-color="#c8792f"/><stop offset="1" stop-color="#2a5f60"/></radialGradient>
<linearGradient id="oc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7d78"/><stop offset="1" stop-color="#103c3b"/></linearGradient>
<linearGradient id="oh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c2562b"/><stop offset="1" stop-color="#7a2e14"/></linearGradient>
</defs>
<rect width="120" height="120" fill="url(#ob)"/>
<g opacity=".35" stroke="#ffe4a8" stroke-width="1.2" fill="none"><circle cx="60" cy="52" r="44"/><circle cx="60" cy="52" r="36"/></g>
<path d="M14 120c4-26 22-36 46-36s42 10 46 36z" fill="url(#oc)"/>
<path d="M44 86l16 18 16-18" fill="#0d2f2e"/>
<circle cx="52" cy="100" r="2.4" fill="#e7b04b"/><circle cx="68" cy="100" r="2.4" fill="#e7b04b"/>
<path d="M50 72h20v16a10 10 0 0 1-20 0z" fill="#e9b48c"/>
<path d="M33 52c0-20 12-31 27-31s27 11 27 31c0 4-1 9-3 13-2-8-6-14-8-16-6 4-24 4-32 0-3 3-6 9-8 16-2-4-3-9-3-13z" fill="url(#oh)"/>
<ellipse cx="60" cy="56" rx="18" ry="21" fill="#f2c39d"/>
<path d="M41 47c5-12 33-14 38 0-8-5-29-6-38 0z" fill="url(#oh)"/>
<circle cx="60" cy="16" r="9" fill="url(#oh)"/>
<g fill="#7a2e14"><circle cx="40" cy="62" r="4"/><circle cx="80" cy="62" r="4"/></g>
<rect x="40" y="38" width="40" height="9" rx="4.5" fill="#5a3a1c"/>
<circle cx="50" cy="42.5" r="6.5" fill="#d9a441" stroke="#5a3a1c" stroke-width="2"/><circle cx="70" cy="42.5" r="6.5" fill="#d9a441" stroke="#5a3a1c" stroke-width="2"/>
<circle cx="50" cy="42.5" r="3.8" fill="#9fe0e6"/><circle cx="70" cy="42.5" r="3.8" fill="#9fe0e6"/>
<circle cx="48.8" cy="41.3" r="1.2" fill="#fff"/><circle cx="68.8" cy="41.3" r="1.2" fill="#fff"/>
<path d="M52 56q2-2 4 0M64 56q2-2 4 0" stroke="#3a2214" stroke-width="2" fill="none" stroke-linecap="round"/>
<g fill="#c9845c" opacity=".7"><circle cx="49" cy="62" r="1"/><circle cx="52" cy="64" r="1"/><circle cx="68" cy="62" r="1"/><circle cx="71" cy="64" r="1"/></g>
<path d="M54 67q6 5 12 0" stroke="#a5453a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<g transform="translate(92 82) rotate(-35)"><rect x="-3" y="-2" width="6" height="34" rx="2" fill="#8a5a1c"/><circle r="10" fill="none" stroke="#d9a441" stroke-width="5"/><circle r="3" fill="#d9a441"/></g>
</svg>`;

/** Médaillon d'Odile : l'illustration peinte si elle est chargée, sinon le portrait vectoriel. */
export function odilePortrait(): HTMLElement {
  const painted = artUrl('odile');
  if (painted) return h('div', { class: 'brief-portrait' }, h('img', { src: painted, alt: 'Odile, maîtresse des écluses', decoding: 'async' }));
  return h('div', { class: 'brief-portrait', html: ODILE_SVG });
}
