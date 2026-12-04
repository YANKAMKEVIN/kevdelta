import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAIR_COLORS, PAIR_GLYPHS, pairGlyph } from '../../src/render/gates';
import { EYE } from '../../src/render/canvas';
import { type Deficiency, type Rgb, contrast, deltaE, hex, simulate } from '../support/vision';

const read = (f: string) => readFileSync(new URL(`../../src/ui/${f}`, import.meta.url), 'utf8');
const css = read('styles.css');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
const CVD: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité', () => {
  it('les textes sur la feuille cyanotype tiennent 4,5:1', () => {
    for (const bg of ['bleu', 'bleu-fond', 'nuit'] as const) {
      for (const fg of ['trait', 'trait-doux', 'cuivre-pale', 'minium-pale'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('l’encre bleu nuit tient 4,5:1 sur toute la plaque de cuivre (une seule couleur d’action)', () => {
    for (const stop of ['cuivre-clair', 'cuivre', 'acier', 'trait', 'eau'] as const) {
      expect(contrast(token('nuit'), token(stop)), `encre sur ${stop}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('plaque rouge minium : texte blanc lisible', () => {
    expect(contrast(hex('#ffffff'), token('minium'))).toBeGreaterThanOrEqual(4.5);
  });

  it('la palette de la planche est bien celle du plan : cyanotype, trait, cuivre, nuit', () => {
    expect([token('bleu'), token('trait'), token('cuivre'), token('nuit')]).toEqual([hex('#0B4F8A'), hex('#F2F6FA'), hex('#C77B3A'), hex('#0A2238')]);
  });

  it('plus de texte estompé par l’opacité sur les cartes verrouillées ou trop chères', () => {
    const all = read('screens.css') + read('hud.css');
    expect(all).not.toMatch(/\.(level-card|endless-card)\.locked\s*\{[^}]*opacity/);
    expect(all).not.toMatch(/\.tower-card\.poor\s*\{[^}]*opacity/);
  });
});

describe('palette : daltonisme', () => {
  it('les couleurs des écluses restent distinctes deux à deux (ΔE ≥ 10)', () => {
    for (const d of CVD) {
      for (let i = 0; i < PAIR_COLORS.length; i++) {
        for (let j = i + 1; j < PAIR_COLORS.length; j++) {
          const e = deltaE(simulate(hex(PAIR_COLORS[i]!), d), simulate(hex(PAIR_COLORS[j]!), d));
          expect(e, `écluses ${i} et ${j} en ${d}`).toBeGreaterThanOrEqual(10);
        }
      }
    }
  });

  it('chaque écluse porte aussi un signe : jamais la couleur seule', () => {
    expect(PAIR_GLYPHS.length).toBe(PAIR_COLORS.length);
    expect(new Set(PAIR_GLYPHS).size).toBe(PAIR_GLYPHS.length);
    expect(PAIR_COLORS.map((_, i) => pairGlyph(i))).toEqual([...PAIR_GLYPHS]);
  });

  it('écluse grippée (chartreuse, pointillé) et mécanisme en cours (blanc, arc plein) restent distincts', () => {
    for (const d of CVD) expect(deltaE(simulate(hex(EYE), d), simulate(hex('#ffffff'), d)), d).toBeGreaterThanOrEqual(10);
    const gates = readFileSync(new URL('../../src/render/gates.ts', import.meta.url), 'utf8');
    expect(gates).toContain('setLineDash([ts * 0.05, ts * 0.04])');
  });

  it('étoile gagnée (pleine, or) et étoile à gagner (creuse) : forme et couleur', () => {
    expect(css).toMatch(/\.ico:not\(\.on\) path[^{]*\{[^}]*fill:\s*transparent/);
    for (const d of CVD) expect(deltaE(simulate(token('cuivre-pale'), d), simulate(token('bleu'), d)), d).toBeGreaterThanOrEqual(10);
  });

  it('choix actif : une coche en plus de la couleur', () => {
    expect(read('screens.css')).toMatch(/button\.on::before[^{]*\{\s*content:\s*'✓ '/);
  });
});
