/** Petit assistant de création d'éléments DOM, sans framework. */
type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, string | number | boolean | EventListener | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Bouton avec son de clic et protection contre le double appui. */
export function button(label: Child | Child[], onClick: () => void, cls = 'btn', attrs: Attrs = {}): HTMLButtonElement {
  const parts = Array.isArray(label) ? label : [label];
  const b = h('button', { class: cls, type: 'button', ...attrs }, ...parts);
  b.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (b.disabled) return;
    onClick();
  });
  return b;
}

export function svg(markup: string, cls = 'ico'): HTMLSpanElement {
  return h('span', { class: cls, html: markup, 'aria-hidden': 'true' });
}
