import { fnv1a } from '../core/rng';
import type { KeyValue } from '../platform/storage';
import { defaultSave, migrateV1, migrateV2, sanitizeSave, SAVE_VERSION, type SaveData } from './schema';

export const SAVE_KEY = 'kevdelta.save';
export const BACKUP_KEY = 'kevdelta.save.bak';
const GAME = 'kevdelta';

interface Envelope {
  game: string;
  version: number;
  savedAt: number;
  sum: number;
  data: unknown;
}

export type LoadStatus = 'fresh' | 'ok' | 'migrated' | 'backup' | 'reset';

export interface LoadResult {
  data: SaveData;
  status: LoadStatus;
}

export function encode(data: SaveData, now: number): string {
  const body = JSON.stringify(data);
  const env: Envelope = { game: GAME, version: SAVE_VERSION, savedAt: now, sum: fnv1a(body), data };
  return JSON.stringify(env);
}

/** Décode une enveloppe ; renvoie null si elle est illisible, corrompue ou d'un autre jeu. */
export function decode(raw: string): { data: SaveData; migrated: boolean } | null {
  let env: unknown;
  try {
    env = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof env !== 'object' || env === null) return null;
  const e = env as Partial<Envelope>;
  if (e.game !== GAME || typeof e.version !== 'number') return null;
  if (e.version > SAVE_VERSION) return null;
  let data = e.data;
  let migrated = false;
  if (e.version >= 2) {
    if (typeof e.sum !== 'number' || fnv1a(JSON.stringify(data)) !== e.sum) return null;
  }
  if (e.version === 1) data = migrateV1(data);
  if (e.version <= 2) {
    data = migrateV2(data);
    migrated = true;
  }
  return { data: sanitizeSave(data), migrated };
}

export class SaveStore {
  constructor(private readonly kv: KeyValue, private readonly now: () => number = () => Date.now()) {}

  load(): LoadResult {
    const main = this.kv.get(SAVE_KEY);
    if (main === null && this.kv.get(BACKUP_KEY) === null) return { data: defaultSave(), status: 'fresh' };
    if (main !== null) {
      const d = decode(main);
      if (d) return { data: d.data, status: d.migrated ? 'migrated' : 'ok' };
    }
    const bak = this.kv.get(BACKUP_KEY);
    if (bak !== null) {
      const d = decode(bak);
      if (d) {
        this.kv.set(SAVE_KEY, encode(d.data, this.now()));
        return { data: d.data, status: 'backup' };
      }
    }
    return { data: defaultSave(), status: 'reset' };
  }

  /** Écrit la sauvegarde ; la précédente version valide devient la copie de secours. */
  save(data: SaveData): boolean {
    const prev = this.kv.get(SAVE_KEY);
    if (prev !== null && decode(prev)) this.kv.set(BACKUP_KEY, prev);
    return this.kv.set(SAVE_KEY, encode(data, this.now()));
  }

  wipe(): void {
    this.kv.remove(SAVE_KEY);
    this.kv.remove(BACKUP_KEY);
  }
}
