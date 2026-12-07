/**
 * Mesures faites dans la page pour la grille : cibles tactiles trop petites et textes sous 4,5:1.
 * Le contraste compose l'alpha et l'opacité, et retient le pire arrêt de chaque dégradé.
 * Fonction autonome : elle est envoyée telle quelle au navigateur par page.evaluate.
 */
export interface ScanResult {
  small: string[];
  low: string[];
}

export function scan(): ScanResult {
  type C = [number, number, number, number];
  const parse = (c: string): C | null => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m || !m[1]) return null;
    const p = m[1].split(/[ ,/]+/).map(Number);
    return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] === undefined ? 1 : p[3]];
  };
  const over = (fg: C, bg: C): C => [fg[0] * fg[3] + bg[0] * (1 - fg[3]), fg[1] * fg[3] + bg[1] * (1 - fg[3]), fg[2] * fg[3] + bg[2] * (1 - fg[3]), 1];
  const lum = (c: C): number => {
    const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a: C, b: C): number => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  // Fond de la page (les marges du plateau sont peintes dans la même teinte sombre).
  const BASE: C = [10, 34, 56, 1];
  const backs = (el: Element): C[] => {
    const chain: Element[] = [];
    for (let e: Element | null = el; e && e !== document.documentElement; e = e.parentElement) chain.push(e);
    let cands: C[] = [BASE];
    for (const e of chain.reverse()) {
      const cs = getComputedStyle(e);
      const layers: C[][] = [];
      const col = parse(cs.backgroundColor);
      if (col && col[3] > 0) layers.push([col]);
      if (cs.backgroundImage.includes('gradient')) {
        const stops = [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter((c): c is C => c !== null);
        if (stops.length) layers.push(stops);
      }
      for (const layer of layers) {
        const next: C[] = [];
        for (const c of cands) for (const s of layer) next.push(over(s, c));
        cands = next.slice(0, 64);
      }
    }
    return cands;
  };
  const visible = (e: Element): boolean => {
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > innerHeight) return false;
    for (let x: Element | null = e; x; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    }
    return true;
  };
  const small: string[] = [];
  for (const e of document.querySelectorAll<HTMLElement>('button, input, a, [role=button]')) {
    if (!visible(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) small.push(`${e.dataset.testid ?? e.getAttribute('aria-label') ?? (e.textContent ?? '').trim().slice(0, 20)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  const low: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const e = n.parentElement;
    const text = (n.textContent ?? '').trim();
    if (!text || !e || seen.has(e) || !visible(e)) continue;
    seen.add(e);
    const cs = getComputedStyle(e);
    const fg = parse(cs.color);
    if (!fg || fg[3] === 0) continue;
    let op = 1;
    for (let x: Element | null = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
    let worst = 99;
    for (const b of backs(e)) worst = Math.min(worst, ratio(over([fg[0], fg[1], fg[2], fg[3] * op], b), b));
    if (worst < 4.5) low.push(`« ${text.slice(0, 28)} » ${worst.toFixed(2)}:1`);
  }
  return { small, low };
}
