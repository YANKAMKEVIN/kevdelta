import { Audio } from './audio/audio';
import { newBotMemory } from './bot/bot';
import { LEVELS, levelById } from './data/levels';
import { Session } from './game/session';
import type { RewardContext } from './meta/praise';
import { campaignDone, endlessUnlocked, ENDLESS_UNLOCK_INDEX, recordEndless, recordWin, type Outcome } from './meta/progression';
import { modsFromRanks } from './meta/upgrades';
import { BrowserStore } from './platform/storage';
import { QUALITY, Renderer } from './render/renderer';
import { SaveStore, type LoadStatus } from './save/save';
import type { SaveData } from './save/schema';
import { newWorld } from './sim/create';
import { makeWorld, type World } from './sim/world';
import type { ScreenName, UiApi } from './ui/api';
import { clear, h } from './ui/dom';
import { Hud } from './ui/hud';
import { mapScreen } from './ui/screens/map';
import { atelierScreen, bestiaryScreen, epilogueScreen, optionsPanel } from './ui/screens/meta';
import { pausePanel, resultsPanel } from './ui/screens/results';
import { titleScreen } from './ui/screens/title';
import { installTestHook } from './platform/testhook';
import { isNative } from './native/natif';
import type { ActionRetour, EtatRetour } from './native/retour';
import { artUrl, probeArt } from './ui/art';

export interface LaunchOptions {
  test: boolean;
}

export function readLaunchOptions(search: string): LaunchOptions {
  const q = new URLSearchParams(search);
  return { test: q.has('test') };
}

/** Application : écrans, sauvegarde, boucle d'affichage et partie en cours. */
export class App implements UiApi {
  readonly audio = new Audio();
  readonly renderer: Renderer;
  readonly store = new SaveStore(new BrowserStore());
  save: SaveData;
  loadStatus: LoadStatus;
  session: Session | null = null;
  hud: Hud | null = null;
  screen: ScreenName | 'game' = 'title';
  private layer: HTMLElement;
  private modalLayer: HTMLElement;
  private last = 0;
  private frameTimes: number[] = [];
  private down: { x: number; y: number } | null = null;
  /** Fenêtres ouvertes, de la plus ancienne à celle du dessus (pour le bouton retour). */
  private modals: { content: HTMLElement; close: () => void }[] = [];

  constructor(private readonly canvas: HTMLCanvasElement, private readonly ui: HTMLElement, private readonly opts: LaunchOptions) {
    this.renderer = new Renderer(canvas);
    this.renderer.onThunder = () => this.audio.thunder();
    const loaded = this.store.load();
    this.save = loaded.data;
    this.loadStatus = loaded.status;
    this.layer = h('div', { class: 'layer' });
    this.modalLayer = h('div', { class: 'layer' });
    ui.append(this.layer, this.modalLayer);
  }

  async start(): Promise<void> {
    this.applySettings();
    this.bindInput();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => this.onVisibility());
    // Dans l'appli Android, le parcours sur émulateur lit l'état par le même crochet.
    if (this.opts.test || isNative()) installTestHook(this);
    this.go('title');
    if (this.loadStatus === 'backup') this.toast('Sauvegarde restaurée depuis la copie de secours');
    if (this.loadStatus === 'reset') this.toast('Sauvegarde illisible : nouvelle partie');
    requestAnimationFrame((t) => this.loop(t));
    this.probeArt();
  }

  /** Illustrations peintes, si elles sont présentes. */
  private probeArt(): void {
    probeArt((key) => {
      if (key === 'titre' && this.screen === 'title') this.go('title');
    });
  }

  private loop(t: number): void {
    const dt = this.last ? (t - this.last) / 1000 : 0.016;
    this.last = t;
    this.session?.frame(dt);
    this.trackPerf(dt);
    requestAnimationFrame((tt) => this.loop(tt));
  }

  /** Qualité automatique : on allège le rendu si le téléphone peine. */
  private trackPerf(dt: number): void {
    if (this.save.settings.quality !== 'auto' || document.hidden) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 120) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    if (avg > 0.028 && this.renderer.quality === QUALITY.haute) this.renderer.setQuality(QUALITY.basse);
  }

  applySettings(): void {
    const s = this.save.settings;
    this.audio.sfxVolume = s.sfx;
    this.audio.musicVolume = s.music;
    this.audio.applyVolumes();
    this.renderer.setQuality(s.quality === 'basse' ? QUALITY.basse : QUALITY.haute);
    this.resize();
  }

  persist(): void {
    this.store.save(this.save);
  }

  wipe(): void {
    this.store.wipe();
    location.reload();
  }

  private insets() {
    const css = getComputedStyle(document.documentElement);
    const safeTop = parseFloat(css.getPropertyValue('--safe-top')) || 0;
    const safeBottom = parseFloat(css.getPropertyValue('--safe-bottom')) || 0;
    if (this.screen !== 'game') return { top: 0, bottom: 0, left: 0, right: 0 };
    return { top: 60 + safeTop, bottom: 88 + safeBottom, left: 6, right: 6 };
  }

  resize(): void {
    this.renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, this.insets());
  }

  private bindInput(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.down = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointerup', (e) => {
      const d = this.down;
      this.down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return;
      if (this.screen === 'game') this.session?.tap(e.clientX, e.clientY);
    });
    this.ui.addEventListener('pointerdown', () => this.audio.unlock(), { capture: true });
  }

  private onVisibility(): void {
    if (document.hidden) {
      this.audio.suspend(true);
      if (this.screen === 'game' && this.session && !this.session.paused) this.pause();
      this.checkpointNow();
    } else this.audio.suspend(false);
  }

  toast(text: string): void {
    const t = h('div', { class: 'toast', 'data-testid': 'toast' }, text);
    this.modalLayer.querySelectorAll('.toast').forEach((x) => x.remove());
    this.modalLayer.append(t);
    window.setTimeout(() => t.remove(), 1800);
  }

  modal(content: HTMLElement, onClose?: () => void): () => void {
    const back = h('div', { class: 'modal-back' }, content);
    const entry = { content, close: () => {} };
    const close = () => {
      if (!back.isConnected) return;
      back.remove();
      this.modals = this.modals.filter((m) => m !== entry);
      onClose?.();
    };
    entry.close = close;
    this.modals.push(entry);
    back.addEventListener('click', (e) => {
      if (e.target === back) close();
    });
    this.modalLayer.append(back);
    return close;
  }

  private closeModals(): void {
    this.modalLayer.querySelectorAll('.modal-back').forEach((m) => m.remove());
    this.modals = [];
  }

  /* ------------------------- Appli Android ------------------------ */

  /** Ce que voit le joueur, pour décider du bouton retour (voir native/retour.ts). */
  etatRetour(): EtatRetour {
    const top = this.modals[this.modals.length - 1];
    return {
      ecran: this.screen,
      modale: top ? (top.content.dataset.testid ?? 'fenetre') : null,
      selection: this.screen === 'game' && (this.session?.selected ?? -1) >= 0,
    };
  }

  /** Bouton retour du téléphone (sauf « quitter », géré par l'appli). */
  retour(a: Exclude<ActionRetour, 'quitter'>): void {
    if (a === 'fermer') this.modals[this.modals.length - 1]?.close();
    else if (a === 'carte') this.go('map');
    else if (a === 'plateau') this.session?.deselect();
    else if (a === 'pause') this.pause();
    else this.go('title');
  }

  /** Appli passée derrière : son coupé, partie en pause et sauvegardée ; au retour, le son revient. */
  veille(active: boolean): void {
    this.audio.suspend(active);
    if (!active) return;
    if (this.screen === 'game' && this.session && !this.session.paused) this.pause();
    this.checkpointNow();
  }

  /** Démo jouée par le bot derrière les menus. */
  private ensureAttract(): void {
    if (this.session && this.screen !== 'game' && this.session.bot) return;
    const world = newWorld({ levelId: 'quais', seed: 7 });
    this.session = new Session({ world, renderer: this.renderer, audio: this.audio, hud: null, attract: true });
    this.session.speed = 1.5;
    this.audio.setDistrict('titre');
  }

  go(name: ScreenName): void {
    this.closeModals();
    this.hud = null;
    const wasGame = this.screen === 'game';
    this.screen = name;
    if (wasGame || !this.session) this.ensureAttract();
    this.resize();
    clear(this.layer);
    if (name === 'title') this.layer.append(titleScreen(this, artUrl('titre')));
    else if (name === 'map') this.layer.append(mapScreen(this));
    else if (name === 'atelier') this.layer.append(atelierScreen(this));
    else if (name === 'bestiary') this.layer.append(bestiaryScreen(this));
    else if (name === 'epilogue') this.layer.append(epilogueScreen(this));
    else if (name === 'options') {
      this.layer.append(titleScreen(this, artUrl('titre')));
      this.screen = 'title';
      const close = this.modal(optionsPanel(this, () => close()));
    }
  }

  startLevel(levelId: string, hard: boolean): void {
    const world = newWorld({ levelId, hard, mods: modsFromRanks(this.save.progress.upgrades) });
    this.save.played++;
    this.save.run = null;
    this.persist();
    this.enterGame(world);
  }

  resumeRun(): void {
    const run = this.save.run;
    if (!run) return this.go('map');
    try {
      this.enterGame(makeWorld(JSON.parse(JSON.stringify(run.state))));
    } catch {
      this.save.run = null;
      this.persist();
      this.toast('Partie illisible, retour à la carte');
      this.go('map');
    }
  }

  private enterGame(world: World): void {
    this.closeModals();
    clear(this.layer);
    this.screen = 'game';
    const hud = new Hud({
      wave: () => this.session?.command({ type: 'wave' }),
      flush: () => this.session?.command({ type: 'flush' }),
      speed: () => this.cycleSpeed(),
      pause: () => this.pause(),
      build: (tile, type) => this.session?.build(tile, type),
      preview: (type) => this.session?.preview(type),
      upgrade: (id) => this.session?.command({ type: 'upgrade', tower: id }),
      sell: (id) => {
        this.session?.command({ type: 'sell', tower: id });
        this.session?.deselect();
      },
      target: (id) => this.session?.command({ type: 'target', tower: id }),
      closeTray: () => this.session?.deselect(),
    });
    this.hud = hud;
    this.layer.append(hud.root);
    this.session = new Session({
      world,
      renderer: this.renderer,
      audio: this.audio,
      hud,
      onEnd: (w) => this.onEnd(w),
      onCheckpoint: () => this.checkpointNow(),
      toast: (t) => this.toast(t),
      vibrate: this.save.settings.vibrate,
      guide: !this.save.guided && world.level.index === 0,
      onGuided: () => {
        this.save.guided = true;
        this.persist();
      },
    });
    this.session.speed = this.save.settings.speed;
    hud.setSpeed(this.session.speed);
    this.audio.setDistrict(world.level.district);
    this.resize();
  }

  private cycleSpeed(): void {
    const s = this.session;
    if (!s) return;
    s.speed = s.speed >= 3 ? 1 : s.speed + 1;
    this.save.settings.speed = s.speed as 1 | 2 | 3;
    this.hud?.setSpeed(s.speed);
  }

  /** Sauvegarde la partie en cours (état JSON complet). */
  checkpointNow(): void {
    const s = this.session;
    if (!s || this.screen !== 'game' || s.bot) return;
    const st = s.world.state;
    if (st.phase === 'won' || st.phase === 'lost') return;
    this.save.run = { savedAt: Date.now(), state: JSON.parse(JSON.stringify(st)) };
    this.persist();
  }

  pause(): void {
    const s = this.session;
    if (!s || this.screen !== 'game') return;
    s.paused = true;
    const close = this.modal(
      pausePanel({
        resume: () => close(),
        restart: () => this.startLevel(s.world.state.levelId, s.world.state.hard),
        options: () => {
          const c2 = this.modal(optionsPanel(this, () => c2()));
        },
        quit: () => {
          this.checkpointNow();
          this.go('map');
        },
      }),
      () => {
        if (this.session === s) s.paused = false;
      },
    );
  }

  private onEnd(world: World): void {
    const s = world.state;
    const p = this.save.progress;
    let outcome: Outcome | null = null;
    let endlessGain: number | null = null;
    if (s.endless) endlessGain = recordEndless(p, Math.max(0, s.wave - 1));
    else if (s.phase === 'won') outcome = recordWin(p, s.levelId, s.lives, s.maxLives, s.hard);
    this.save.run = null;
    this.persist();
    const level = levelById(s.levelId);
    const nextLevel = level && s.phase === 'won' ? LEVELS[level.index + 1] : undefined;
    const finale = !!level && s.phase === 'won' && level.index === LEVELS.length - 1 && campaignDone(p) && !p.ending;
    const firstWin = !!outcome && outcome.stars > 0 && outcome.newStars === outcome.stars;
    const reward: RewardContext = {
      stars: outcome?.stars ?? 0,
      next: nextLevel ? { number: nextLevel.index + 1, name: nextLevel.name } : null,
      endlessJustOpened: firstWin && level?.index === ENDLESS_UNLOCK_INDEX,
      levelsToEndless: level && !endlessUnlocked(p) ? Math.max(0, ENDLESS_UNLOCK_INDEX - level.index) : 0,
      finale,
      endlessBest: p.endlessBest,
    };
    window.setTimeout(() => {
      if (this.session?.world !== world) return;
      this.modal(
        resultsPanel(s, { name: s.endless ? 'La Grande Crue' : level?.name ?? '', index: level?.index ?? 0 }, outcome, endlessGain, reward, {
          retry: () => this.startLevel(s.levelId, s.hard),
          next: finale
            ? () => {
                p.ending = true;
                this.persist();
                this.go('epilogue');
              }
            : nextLevel
              ? () => this.startLevel(nextLevel.id, false)
              : null,
          map: () => this.go('map'),
        }),
      );
    }, this.opts.test ? 50 : 1300);
  }

  /** Pour les tests : le bot prend la main sur la partie en cours. */
  enableBot(on: boolean): void {
    if (this.session && this.screen === 'game') this.session.bot = on ? newBotMemory() : null;
  }
}
