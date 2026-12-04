// Appli Android : cohérence de la configuration, jeu construit autonome, icônes, bouton retour.
import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { actionRetour } from '../../src/native/retour';
import { checkWww, cssRefs, jsRefs } from '../../mobile/www-check.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const cap = JSON.parse(read('capacitor.config.json'));
const gradle = read('android/app/build.gradle');

describe('appli Android', () => {
  it("bouton retour : referme la fenêtre du dessus, bilan vers la carte, tiroir puis pause en partie, titre depuis les écrans, sortie depuis le titre", () => {
    const e = { ecran: 'game', modale: null, selection: false };
    expect(actionRetour({ ...e, modale: 'pause-menu' })).toBe('fermer');
    expect(actionRetour({ ...e, modale: 'options-panel' })).toBe('fermer');
    expect(actionRetour({ ...e, modale: 'results' })).toBe('carte');
    expect(actionRetour({ ...e, selection: true })).toBe('plateau');
    expect(actionRetour(e)).toBe('pause');
    expect(actionRetour({ ...e, ecran: 'map', modale: 'briefing' })).toBe('fermer');
    for (const ecran of ['map', 'atelier', 'bestiary', 'epilogue']) expect(actionRetour({ ...e, ecran })).toBe('titre');
    expect(actionRetour({ ...e, ecran: 'title' })).toBe('quitter');
  });

  it("un seul identifiant d'appli partout (Capacitor, Gradle, code Java, nom affiché)", () => {
    expect(cap.appId).toMatch(/^dev\.kevin\.[a-z0-9]+$/);
    expect(gradle).toContain(`namespace = "${cap.appId}"`);
    expect(gradle).toContain(`applicationId "${cap.appId}"`);
    const java = read(`android/app/src/main/java/${cap.appId.replaceAll('.', '/')}/MainActivity.java`);
    expect(java.startsWith(`package ${cap.appId};`)).toBe(true);
    expect(read('android/app/src/main/res/values/strings.xml')).toContain(`<string name="app_name">${cap.appName}</string>`);
    expect(cap.webDir).toBe('dist');
    expect(read('vite.config.ts')).toMatch(/base:\s*'\.\/'/); // chemins relatifs : l'appli sert dist/ depuis ses fichiers
  });

  it("la version de l'appli vient de package.json et la clé de signature de la CI", () => {
    expect(gradle).toContain("rootProject.file('../package.json')");
    expect(gradle).toContain('versionName pkg.version');
    expect(gradle).toContain('semver[0] * 10000 + semver[1] * 100 + semver[2]');
    expect(gradle).toContain('env.KEV_KEYSTORE');
    const ignored = read('android/.gitignore') + read('.gitignore');
    expect(ignored).toMatch(/\*\.keystore/);
  });

  it("le contrôle lit une adresse entre guillemets jusqu'au bout : SVG embarqué ignoré en entier, adresse en ligne à apostrophe repérée", () => {
    const svg = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect filter='url(%23n)'/%3E%3C/svg%3E")`;
    expect(cssRefs(`a{background:${svg}}`)).toHaveLength(1);
    expect(cssRefs(`a{background:${svg}}`)[0]).toMatch(/^data:image\/svg\+xml,/);
    expect(cssRefs(`a{background:url("https://cdn.example/l'image.png")}`)).toEqual(["https://cdn.example/l'image.png"]);
    expect(cssRefs(`a{background:url('b "c".png'), url( d.png )} @import "e.css"; @import 'f.css';`)).toEqual(['b "c".png', 'd.png', 'e.css', 'f.css']);
    const dir = mkdtempSync(join(tmpdir(), 'kevchk-'));
    try {
      writeFileSync(join(dir, 'index.html'), '<link href="a.css" rel="stylesheet">');
      writeFileSync(join(dir, 'a.css'), `a{background:${svg}} b{background:url("https://cdn.example/l'image.png")} c{background:url("absent d'ici.png")} d{filter:url(%23n)}`);
      const p = checkWww(dir);
      expect(p, p.join('\n')).toHaveLength(3);
      expect(p.some((m) => m.includes("charge une ressource en ligne : https://cdn.example/l'image.png"))).toBe(true);
      expect(p.some((m) => m.includes("absent d'ici.png"))).toBe(true);
      expect(p.some((m) => m.includes('référence %23n'))).toBe(true); // hors d'un SVG embarqué, %23n reste un fichier à trouver
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('le contrôle des fichiers embarqués repère une ressource manquante ou en ligne', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kevchk-'));
    try {
      mkdirSync(join(dir, 'assets'));
      writeFileSync(join(dir, 'index.html'), '<link href="a.css" rel="stylesheet"><script src="https://cdn.example/x.js"></script><img src="data:image/png;base64,AA">');
      writeFileSync(join(dir, 'a.css'), "/* url(commentaire.png) */ @font-face{src:url('f.woff2')} b{background:url(#id)}");
      writeFileSync(join(dir, 'assets/m.js'), "import { a } from './absent.js'; const x = import('../a.css');");
      const p = checkWww(dir);
      expect(p, p.join('\n')).toHaveLength(3);
      expect(p.some((m) => m.includes('https://cdn.example/x.js'))).toBe(true);
      expect(p.some((m) => m.includes('f.woff2'))).toBe(true);
      expect(p.some((m) => m.includes('./absent.js'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    expect(jsRefs("import x from './a.js';\nexport * from \"../b.js\"")).toEqual(['./a.js', '../b.js']);
  });

  it('le jeu ne charge aucune police ni aucun script depuis Internet', () => {
    expect(read('index.html')).not.toMatch(/(src|href)="(https?:)?\/\//);
    expect(read('src/ui/styles.css')).not.toMatch(/@import\s+url\(\s*['"]?https?:/);
  });

  it("icônes et écran de démarrage présents pour toutes les densités", () => {
    for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground', 'ic_launcher_background']) expect(existsSync(join(ROOT, `android/app/src/main/res/mipmap-${d}/${f}.webp`)), `${d}/${f}`).toBe(true);
      expect(existsSync(join(ROOT, `android/app/src/main/res/drawable-${d}/splash_icon.webp`)), `${d}/splash_icon`).toBe(true);
    }
    expect(read('android/app/src/main/res/values/styles.xml')).toMatch(/windowSplashScreenAnimatedIcon">@drawable\/splash_icon/);
  });

  it('les fichiers XML Android sont bien formés (ce que refuse aapt avant même la construction)', () => {
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.xml') ? [join(d, e.name)] : []));
    const files = walk(join(ROOT, 'android/app/src/main'));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const xml = readFileSync(f, 'utf8');
      for (const [, c] of xml.matchAll(/<!--([\s\S]*?)-->/g)) expect((c ?? '').includes('--'), `${f} : « -- » interdit dans un commentaire XML`).toBe(false);
      const open = (xml.match(/<[A-Za-z][^>]*[^/]>/g) || []).filter((t) => !t.startsWith('<?')).length;
      const close = (xml.match(/<\/[^>]+>/g) || []).length;
      expect(open, f).toBe(close);
    }
  });
});
