import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DISTRICT_ORDER } from '../../src/data/districts';
import { ART_KEYS, artUrl, setArtForTest } from '../../src/ui/art';

describe('illustrations peintes', () => {
  it('chaque quartier a sa clé d’illustration', () => {
    for (const d of DISTRICT_ORDER) expect(ART_KEYS).toContain(d);
  });

  it('chaque clé a son prompt dans tools/art/prompts', () => {
    for (const k of ART_KEYS) expect(existsSync(`tools/art/prompts/${k}.txt`), k).toBe(true);
  });

  it('une illustration absente laisse le rendu vectoriel', () => {
    expect(artUrl('odile')).toBeNull();
    setArtForTest('odile', 'data:image/webp;base64,AA');
    expect(artUrl('odile')).toBe('data:image/webp;base64,AA');
    setArtForTest('odile', null);
    expect(artUrl('odile')).toBeNull();
  });
});
