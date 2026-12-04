// Identité « plan d'ingénieur des écluses » : le verbe, la police embarquée, la matière,
// et les composants génériques qui ne doivent pas revenir.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VERBE, VERBE_REPRISE } from '../../src/ui/verbe';

const UI = new URL('../../src/ui/', import.meta.url);
const read = (f: string) => readFileSync(new URL(f, UI), 'utf8');
const SHEETS = ['styles.css', 'plan.css', 'screens.css', 'hud.css'] as const;
const css = SHEETS.map(read).join('\n');
/** Corps de la première règle dont le sélecteur est exactement `sel`. */
const rule = (sel: string): string => {
  const m = css.match(new RegExp(`(?:^|\\n)${sel.replace(/[.[\]:()]/g, '\\$&')} \\{([^}]*)\\}`));
  if (!m) throw new Error(`règle introuvable : ${sel}`);
  return m[1]!;
};

describe('vocabulaire : on ouvre les vannes', () => {
  it('le verbe du jeu remplace « Jouer »', () => {
    expect(VERBE).toBe('Ouvrir les vannes');
    expect(VERBE_REPRISE).toMatch(/^Reprendre/);
  });

  it('accueil, briefing et pause emploient le verbe ; plus de « Jouer » ni de « Défendre »', () => {
    expect(read('screens/title.ts')).toMatch(/resume \? VERBE_REPRISE : VERBE/);
    expect(read('screens/map.ts')).toContain("[volant('fixe'), VERBE]");
    expect(read('screens/results.ts')).toContain("[volant('fixe'), VERBE_REPRISE]");
    for (const f of ['screens/title.ts', 'screens/map.ts', 'screens/results.ts', 'hud.ts']) expect(read(f), f).not.toMatch(/'(Jouer|Défendre)'/);
  });
});

describe('lettrage : Big Shoulders Stencil, embarquée', () => {
  it('les fichiers woff2 et la licence OFL sont dans le dépôt', () => {
    const files = readdirSync(new URL('fonts/', UI));
    expect(files.filter((f) => f.endsWith('.woff2')).length).toBeGreaterThanOrEqual(2);
    expect(read('fonts/OFL.txt')).toContain('SIL OPEN FONT LICENSE Version 1.1');
    for (const m of read('fonts/fonts.css').matchAll(/url\('\.\/([^']+)'\)/g)) expect(existsSync(new URL(`fonts/${m[1]}`, UI)), m[1]).toBe(true);
  });

  it('aucun appel réseau pour les polices ou la matière', () => {
    const all = css + read('fonts/fonts.css') + readFileSync(new URL('../../index.html', UI), 'utf8') + readFileSync(new URL('../main.ts', UI), 'utf8');
    expect(all).not.toMatch(/fonts\.(googleapis|gstatic)|https?:\/\/(?!www\.w3\.org\/2000\/svg)/);
  });

  it('les titres sont au pochoir, plus en Marcellus', () => {
    expect(css).toMatch(/--title:\s*'Big Shoulders Stencil'/);
    expect(css + readFileSync(new URL('../render/renderer.ts', UI), 'utf8') + readFileSync(new URL('../main.ts', UI), 'utf8')).not.toMatch(/Marcellus/i);
  });
});

describe('matière et forme : cyanotype, plaque de vanne', () => {
  it('le bouton est une plaque à angles biseautés, pas un bouton doré arrondi', () => {
    const btn = rule('.btn');
    expect(btn).toMatch(/border-radius:\s*0;/);
    expect(btn).toContain('clip-path: var(--biseau)');
    expect(btn).toContain('var(--cuivre)');
    expect(css).not.toMatch(/brass|#d9a441|#f6d27f/i);
  });

  it('plus de pastilles : aucun rayon de 999 px, aucun bouton rond', () => {
    expect(css).not.toMatch(/border-radius:\s*999px/);
    expect(rule('.flush-btn')).not.toMatch(/border-radius/);
    expect(rule('.hud-stat')).not.toMatch(/border-radius/);
    expect(rule('.hint')).not.toMatch(/border-radius/);
  });

  it('la commande secondaire est une ligne de nomenclature (onglet et filet), pas un cadre sombre à liseré', () => {
    const ghost = rule('.btn.ghost');
    expect(ghost).toMatch(/border:\s*0;/);
    expect(ghost).toContain('border-left: 4px solid var(--trait)');
    expect(ghost).toContain('background: var(--voile)');
  });

  it('la matière est dessinée en SVG embarqué : grain, grille, hachures', () => {
    for (const v of ['--grain', '--grille', '--hachures']) expect(read('plan.css')).toMatch(new RegExp(`${v}: url\\("data:image/svg\\+xml`));
    // Aucun url() imbriqué dans un SVG embarqué : le grain, dont le filtre se référence lui-même, est en base64.
    const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of sansCommentaires.matchAll(/url\("(data:[^"]*)"\)/g)) expect(m[1], m[1]!.slice(0, 60)).not.toMatch(/url\(/i);
    const grain = sansCommentaires.match(/--grain: url\("data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"\)/);
    const svg = Buffer.from(grain![1]!, 'base64').toString('utf8');
    expect(svg).toMatch(/^<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg' width='220' height='220'>.*<feTurbulence[^>]*stitchTiles='stitch'.*filter='url\(#n\)'.*<\/svg>$/);
    for (const sel of ['.panel', '.screen.dim', '.title-screen', '.hud-top', '.hud-bottom', '.tray']) expect(css, sel).toMatch(new RegExp(`${sel.replace(/\./g, '\\.')} \\{[^}]*var\\(--grille\\), var\\(--grain\\), var\\(--bleu\\)`));
  });
});

describe('mobile : cibles, tailles de texte, mouvement', () => {
  it('toute plaque fait au moins 48 px de haut', () => {
    expect(Number(rule('.btn').match(/min-height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(48);
    for (const m of css.matchAll(/\.[\w-]*btn[^{]*\{[^}]*?min-height:\s*(\d+)px/g)) if (m[1] !== '0') expect(Number(m[1]), m[0].slice(0, 40)).toBeGreaterThanOrEqual(48);
  });

  it('aucun texte sous 12 px', () => {
    const sizes = [...css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g), ...css.matchAll(/font:\s*(?:\d{3}\s+)?(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(40);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });

  it('les animations ne touchent que transform et opacity', () => {
    const frames = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})+)\s*\}/g)];
    expect(frames.length).toBeGreaterThanOrEqual(10);
    for (const f of frames) {
      const props = [...f[2]!.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      for (const p of props) expect(['transform', 'opacity'], `@keyframes ${f[1]}`).toContain(p);
    }
  });

  it('pas de flou d’arrière-plan ni de transition coûteuse', () => {
    expect(css).not.toMatch(/backdrop-filter|filter:\s*blur|transition:[^;]*(filter|box-shadow|background)/);
  });

  it('le volant tourne au repos et s’arrête en mouvement réduit', () => {
    expect(rule('.volant')).toMatch(/animation: vanne \d+s ease-in-out infinite alternate/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*\.volant, \.volant svg[^}]*\{ animation: none !important; \}/);
  });
});
