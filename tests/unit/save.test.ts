import { describe, expect, it } from 'vitest';
import { fnv1a } from '../../src/core/rng';
import { MemoryStore } from '../../src/platform/storage';
import { BACKUP_KEY, decode, encode, SAVE_KEY, SaveStore } from '../../src/save/save';
import { defaultSave, sanitizeRun, sanitizeSave, SAVE_VERSION } from '../../src/save/schema';
import { createState } from '../../src/sim/create';
import { recordWin } from '../../src/meta/progression';

const now = () => 1_700_000_000_000;

describe('sauvegarde versionnée', () => {
  it('première visite : sauvegarde neuve', () => {
    const store = new SaveStore(new MemoryStore(), now);
    const r = store.load();
    expect(r.status).toBe('fresh');
    expect(r.data).toEqual(defaultSave());
  });

  it('aller-retour sans perte', () => {
    const kv = new MemoryStore();
    const store = new SaveStore(kv, now);
    const data = defaultSave();
    recordWin(data.progress, 'joncs', 20, 20, false);
    data.settings.music = 0.3;
    data.run = { savedAt: 5, state: createState({ levelId: 'jardins' }) };
    store.save(data);
    const r = store.load();
    expect(r.status).toBe('ok');
    expect(r.data.progress.levels.joncs?.stars).toBe(3);
    expect(r.data.settings.music).toBe(0.3);
    expect(r.data.run?.state.levelId).toBe('jardins');
  });

  it('enveloppe : jeu, version et somme de contrôle', () => {
    const env = JSON.parse(encode(defaultSave(), now())) as { game: string; version: number; sum: number; data: unknown };
    expect(env.game).toBe('kevdelta');
    expect(env.version).toBe(SAVE_VERSION);
    expect(env.sum).toBe(fnv1a(JSON.stringify(env.data)));
  });

  it('rejette une sauvegarde altérée, illisible, d’un autre jeu ou du futur', () => {
    const good = encode(defaultSave(), now());
    expect(decode(good.replace('"music":0.6', '"music":0.1'))).toBeNull();
    expect(decode('{pas du json')).toBeNull();
    expect(decode(JSON.stringify({ game: 'autre', version: 2, data: {} }))).toBeNull();
    expect(decode(JSON.stringify({ game: 'kevdelta', version: 99, data: {} }))).toBeNull();
    expect(decode('null')).toBeNull();
  });

  it('se rabat sur la copie de secours si la principale est corrompue', () => {
    const kv = new MemoryStore();
    const store = new SaveStore(kv, now);
    const a = defaultSave();
    recordWin(a.progress, 'joncs', 20, 20, false);
    store.save(a);
    const b = defaultSave();
    recordWin(b.progress, 'joncs', 20, 20, false);
    recordWin(b.progress, 'jardins', 15, 20, false);
    store.save(b);
    kv.set(SAVE_KEY, '{"corrompu');
    const r = store.load();
    expect(r.status).toBe('backup');
    expect(r.data.progress.levels.joncs?.stars).toBe(3);
    // La copie restaurée redevient la sauvegarde principale.
    expect(decode(kv.get(SAVE_KEY) ?? '')).not.toBeNull();
  });

  it('repart de zéro si tout est illisible', () => {
    const kv = new MemoryStore();
    kv.set(SAVE_KEY, 'x');
    kv.set(BACKUP_KEY, 'y');
    expect(new SaveStore(kv, now).load().status).toBe('reset');
  });

  it('migre le format v1', () => {
    const kv = new MemoryStore();
    kv.set(SAVE_KEY, JSON.stringify({ game: 'kevdelta', version: 1, data: { stars: { joncs: 2, inconnu: 3 }, pearls: 4, sound: false } }));
    const r = new SaveStore(kv, now).load();
    expect(r.status).toBe('migrated');
    expect(r.data.progress.levels.joncs?.stars).toBe(2);
    expect(r.data.progress.levels.inconnu).toBeUndefined();
    expect(r.data.progress.pearlsEarned).toBe(4);
    expect(r.data.settings.music).toBe(0);
  });

  it('migre le format v2 : qui a déjà joué ne revoit pas la main fantôme', () => {
    const v2 = (data: Record<string, unknown>) => JSON.stringify({ game: 'kevdelta', version: 2, savedAt: 1, sum: fnv1a(JSON.stringify(data)), data });
    const base = { progress: defaultSave().progress, settings: defaultSave().settings, run: null, played: 0 };
    const fresh = decode(v2(base));
    expect(fresh?.migrated).toBe(true);
    expect(fresh?.data.guided).toBe(false);
    expect(decode(v2({ ...base, played: 3 }))?.data.guided).toBe(true);
    const won = { ...base, progress: { ...base.progress, levels: { joncs: { stars: 2, hard: false, bestLives: 12 } } } };
    expect(decode(v2(won))?.data.guided).toBe(true);
    expect(decode(v2(won))?.data.progress.levels.joncs?.stars).toBe(2);
    // Une sauvegarde v2 altérée reste rejetée.
    expect(decode(v2(base).replace('"played":0', '"played":9'))).toBeNull();
  });

  it('le premier geste guidé est retenu, et un joueur v1 avec des étoiles n’est pas guidé', () => {
    expect(defaultSave().guided).toBe(false);
    const data = defaultSave();
    data.guided = true;
    expect(decode(encode(data, now()))?.data.guided).toBe(true);
    expect(sanitizeSave({ guided: 'oui' }).guided).toBe(false);
    const v1 = JSON.stringify({ game: 'kevdelta', version: 1, data: { stars: { joncs: 2 }, pearls: 2, sound: true } });
    expect(decode(v1)?.data.guided).toBe(true);
    expect(decode(JSON.stringify({ game: 'kevdelta', version: 1, data: { stars: {}, pearls: 0, sound: true } }))?.data.guided).toBe(false);
  });

  it('assainit champ par champ', () => {
    const d = sanitizeSave({
      progress: { levels: { joncs: { stars: 9 }, faux: { stars: 3 } }, pearlsEarned: -4, upgrades: { acier: 12, tresor: 'x' } },
      settings: { music: 4, sfx: Number.NaN, quality: 'ultra', speed: 7, seenIntro: [1, 'joncs'] },
      played: 'beaucoup',
    });
    expect(d.progress.levels.joncs?.stars).toBe(3);
    expect(d.progress.levels.faux).toBeUndefined();
    expect(d.progress.pearlsEarned).toBe(0);
    expect(d.progress.upgrades.acier).toBe(3);
    expect(d.progress.upgrades.tresor).toBe(0);
    expect(d.settings.music).toBe(1);
    expect(d.settings.sfx).toBe(0.8);
    expect(d.settings.quality).toBe('auto');
    expect(d.settings.speed).toBe(1);
    expect(d.settings.seenIntro).toEqual(['joncs']);
    expect(d.played).toBe(0);
    expect(sanitizeSave(42)).toEqual(defaultSave());
  });

  it('abandonne une partie en cours incohérente sans toucher la progression', () => {
    const st = createState({ levelId: 'joncs' });
    expect(sanitizeRun({ savedAt: 1, state: st })).not.toBeNull();
    expect(sanitizeRun({ savedAt: 1, state: { ...st, levelId: 'nulle-part' } })).toBeNull();
    expect(sanitizeRun({ savedAt: 1, state: { ...st, gold: 'beaucoup' } })).toBeNull();
    expect(sanitizeRun({ savedAt: 1, state: { ...st, phase: 'won' } })).toBeNull();
    expect(sanitizeRun({ savedAt: 1, state: { ...st, towers: [{ type: 'canon', tile: 1, level: 1, mode: 'premier' }] } })).toBeNull();
    expect(sanitizeRun({ savedAt: 1, state: { ...st, enemies: [{ type: 'dragon', hp: 3 }] } })).toBeNull();
    expect(sanitizeRun(null)).toBeNull();
  });

  it('la sauvegarde précédente valide devient la copie de secours', () => {
    const kv = new MemoryStore();
    const store = new SaveStore(kv, now);
    store.save(defaultSave());
    expect(kv.get(BACKUP_KEY)).toBeNull();
    store.save(defaultSave());
    expect(kv.get(BACKUP_KEY)).not.toBeNull();
    store.wipe();
    expect(kv.get(SAVE_KEY)).toBeNull();
  });
});
