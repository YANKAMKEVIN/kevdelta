import { TARGET_MODES, type EnemyId, type TowerId } from '../core/types';
import { ENEMIES } from '../data/enemies';
import { LEVELS, ENDLESS_ID } from '../data/levels';
import { TOWERS } from '../data/towers';
import { emptyProgress, type LevelRecord, type Progress } from '../meta/progression';
import { emptyRanks, MAX_RANK, UPGRADES } from '../meta/upgrades';
import { NO_MODS, type SimState } from '../sim/state';

export type Quality = 'auto' | 'haute' | 'basse';

export interface Settings {
  music: number;
  sfx: number;
  quality: Quality;
  speed: 1 | 2 | 3;
  vibrate: boolean;
  /** Niveaux dont le briefing a déjà été lu. */
  seenIntro: string[];
}

export interface RunSnapshot {
  savedAt: number;
  state: SimState;
}

export interface SaveData {
  progress: Progress;
  settings: Settings;
  run: RunSnapshot | null;
  played: number;
  /** Le premier geste a été fait : la main fantôme du premier niveau ne revient plus. */
  guided: boolean;
}

export const SAVE_VERSION = 3;

export function defaultSettings(): Settings {
  return { music: 0.6, sfx: 0.8, quality: 'auto', speed: 1, vibrate: true, seenIntro: [] };
}

export function defaultSave(): SaveData {
  return { progress: emptyProgress(), settings: defaultSettings(), run: null, played: 0, guided: false };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, dflt: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;
const int = (v: unknown, lo: number, hi: number, dflt: number): number => Math.round(num(v, lo, hi, dflt));

const LEVEL_IDS = new Set(LEVELS.map((l) => l.id));

function sanitizeProgress(v: unknown): Progress {
  const p = emptyProgress();
  if (!isObj(v)) return p;
  if (isObj(v.levels)) {
    for (const [id, rec] of Object.entries(v.levels)) {
      if (!LEVEL_IDS.has(id) || !isObj(rec)) continue;
      const r: LevelRecord = { stars: int(rec.stars, 0, 3, 0), hard: rec.hard === true, bestLives: int(rec.bestLives, 0, 99, 0) };
      if (r.stars > 0) p.levels[id] = r;
    }
  }
  p.pearlsEarned = int(v.pearlsEarned, 0, 999, 0);
  const ranks = emptyRanks();
  if (isObj(v.upgrades)) for (const u of UPGRADES) ranks[u.id] = int(v.upgrades[u.id], 0, MAX_RANK, 0);
  p.upgrades = ranks;
  p.endlessBest = int(v.endlessBest, 0, 9999, 0);
  p.ending = v.ending === true;
  return p;
}

function sanitizeSettings(v: unknown): Settings {
  const s = defaultSettings();
  if (!isObj(v)) return s;
  s.music = num(v.music, 0, 1, s.music);
  s.sfx = num(v.sfx, 0, 1, s.sfx);
  s.quality = v.quality === 'haute' || v.quality === 'basse' ? v.quality : 'auto';
  s.speed = v.speed === 2 || v.speed === 3 ? v.speed : 1;
  s.vibrate = v.vibrate !== false;
  s.seenIntro = Array.isArray(v.seenIntro) ? v.seenIntro.filter((x): x is string => typeof x === 'string' && x.length < 40).slice(0, 40) : [];
  return s;
}

const finiteNums = (a: unknown): a is number[] => Array.isArray(a) && a.every((x) => typeof x === 'number' && Number.isFinite(x));

/** Vérifie qu'une partie sauvegardée est cohérente ; sinon on l'abandonne (la progression reste). */
export function sanitizeRun(v: unknown): RunSnapshot | null {
  if (!isObj(v) || !isObj(v.state)) return null;
  const st = v.state;
  if (typeof st.levelId !== 'string' || (!LEVEL_IDS.has(st.levelId) && st.levelId !== ENDLESS_ID)) return null;
  if (st.phase === 'won' || st.phase === 'lost') return null;
  for (const k of ['t', 'gold', 'lives', 'maxLives', 'wave', 'totalWaves', 'countdown', 'flushCd', 'nextId'] as const) {
    if (typeof st[k] !== 'number' || !Number.isFinite(st[k] as number)) return null;
  }
  if (!finiteNums(st.gates) || !finiteNums(st.gateCd) || !finiteNums(st.gateJam)) return null;
  if (!Array.isArray(st.towers) || !Array.isArray(st.enemies) || !Array.isArray(st.shots) || !Array.isArray(st.spawns)) return null;
  for (const t of st.towers) {
    if (!isObj(t) || !(String(t.type) in TOWERS) || typeof t.tile !== 'number' || typeof t.level !== 'number') return null;
    if (!TARGET_MODES.includes(t.mode as never)) return null;
  }
  for (const e of st.enemies) if (!isObj(e) || !(String(e.type) in ENEMIES) || typeof e.hp !== 'number') return null;
  for (const sp of st.spawns) if (!isObj(sp) || !(String(sp.enemy) in ENEMIES)) return null;
  if (!isObj(st.rng) || typeof st.rng.s !== 'number') return null;
  const state = st as unknown as SimState;
  state.mods = { ...NO_MODS, ...(isObj(st.mods) ? (st.mods as object) : {}) };
  return { savedAt: num(v.savedAt, 0, 1e15, 0), state };
}

export function sanitizeSave(v: unknown): SaveData {
  if (!isObj(v)) return defaultSave();
  return {
    progress: sanitizeProgress(v.progress),
    settings: sanitizeSettings(v.settings),
    run: sanitizeRun(v.run),
    played: int(v.played, 0, 1e6, 0),
    guided: v.guided === true,
  };
}

/**
 * Format v2 (avant la main fantôme) : pas de drapeau « guided ».
 * Qui a déjà lancé un niveau sait jouer ; les autres seront guidés.
 */
export function migrateV2(v2: unknown): unknown {
  if (!isObj(v2)) return v2;
  const played = typeof v2.played === 'number' && v2.played > 0;
  const stars = isObj(v2.progress) && isObj(v2.progress.levels) && Object.keys(v2.progress.levels).length > 0;
  return { ...v2, guided: played || stars || isObj(v2.run) };
}

/** Format v1 (première version publique) : étoiles à plat, perles et son. */
export interface SaveV1 {
  stars: Record<string, number>;
  pearls: number;
  sound: boolean;
}

export function migrateV1(v1: unknown): unknown {
  const d = isObj(v1) ? v1 : {};
  const levels: Record<string, LevelRecord> = {};
  if (isObj(d.stars)) {
    for (const [id, st] of Object.entries(d.stars)) levels[id] = { stars: int(st, 0, 3, 0), hard: false, bestLives: 0 };
  }
  return {
    progress: { levels, pearlsEarned: int(d.pearls, 0, 999, 0), upgrades: emptyRanks(), endlessBest: 0, ending: false },
    settings: { ...defaultSettings(), music: d.sound === false ? 0 : 0.6, sfx: d.sound === false ? 0 : 0.8 },
    run: null,
    played: 0,
  };
}

export type { EnemyId, TowerId };
