import { tileAt } from '../core/grid';
import type { TowerId } from '../core/types';
import { botThink, newBotMemory, type BotMemory } from '../bot/bot';
import type { Audio } from '../audio/audio';
import { apply, canStartWaveCmd, sellValue, towerAt, upgradeCost, type Command } from '../sim/commands';
import { STEP, type SimEvent } from '../sim/state';
import { step } from '../sim/step';
import { waveBonus } from '../sim/waves';
import type { World } from '../sim/world';
import { toWorld } from '../render/layout';
import type { Overlay, Renderer } from '../render/renderer';
import type { Hud } from '../ui/hud';
import { AFTER_GUIDE_HINT, guideDone, guideStep, guideTile, type GuideStep } from './guide';

export interface SessionOptions {
  world: World;
  renderer: Renderer;
  audio: Audio;
  hud: Hud | null;
  /** Mode démonstration de l'écran titre : le bot joue, aucune interaction. */
  attract?: boolean;
  onEnd?: (world: World) => void;
  onCheckpoint?: (world: World) => void;
  toast?: (text: string) => void;
  vibrate?: boolean;
  /** Premier geste guidé par la main fantôme (premier niveau, joueur jamais guidé). */
  guide?: boolean;
  /** Le premier geste est fait : à retenir dans la sauvegarde. */
  onGuided?: () => void;
}

const REFUSALS: Record<string, string> = {
  'pas assez d’or': 'Pas assez d’or',
  'écluse grippée': 'Écluse grippée !',
  'mécanisme en cours': 'Le mécanisme tourne encore…',
  'le réservoir se remplit': 'Le réservoir se remplit',
};

/** Une partie en cours : boucle à pas fixe, entrées tactiles, liaison simulation ↔ rendu ↔ interface. */
export class Session {
  readonly world: World;
  speed = 1;
  paused = false;
  bot: BotMemory | null = null;
  private acc = 0;
  private t = 0;
  private ended = false;
  private overlay: Overlay = { selected: -1, preview: null, showBuildable: false };
  private silent = false;
  private guiding: boolean;
  private guideTile = -1;
  /** Après le premier geste : on montre « Lancer la vague » jusqu'à ce qu'elle parte. */
  private nudging = false;

  constructor(private readonly o: SessionOptions) {
    this.world = o.world;
    o.renderer.setWorld(this.world);
    const r = o.renderer;
    r.onVibe = o.vibrate && !o.attract ? (p) => navigator.vibrate?.(p) : null;
    r.coinTarget = o.hud ? () => o.hud?.goldPoint() ?? null : null;
    r.onCoins = o.hud ? () => o.hud?.coinsLanded() : null;
    if (o.attract) this.bot = newBotMemory();
    this.guiding = !!o.guide && !!o.hud && !guideDone({ phase: this.world.state.phase, towers: this.world.state.towers.length });
    if (this.guiding) this.guideTile = guideTile(this.world.board);
  }

  /** Étape du guide en cours (null : rien à désigner). */
  guideNow(): GuideStep | null {
    const hud = this.o.hud;
    if (!this.guiding || !hud) return null;
    const s = this.world.state;
    return guideStep({ enabled: true, phase: s.phase, towers: s.towers.length, tray: hud.trayKind, chosen: hud.chosenTower }, this.guideTile);
  }

  /** Main fantôme, éclairage et consigne du premier niveau. */
  private refreshGuide(hud: Hud): void {
    const s = this.world.state;
    if (this.guiding && guideDone({ phase: s.phase, towers: s.towers.length })) {
      this.guiding = false;
      this.nudging = s.phase === 'prep';
      this.o.onGuided?.();
    }
    if (this.nudging && s.phase !== 'prep') this.nudging = false;
    const step = this.guideNow();
    let rect = null;
    if (step?.target.kind === 'card') rect = hud.cardRect(step.target.tower);
    else if (step) {
      const L = this.o.renderer.layout;
      const tile = step.target.tile;
      rect = { x: L.ox + (tile % this.world.board.w) * L.ts, y: L.oy + Math.floor(tile / this.world.board.w) * L.ts, w: L.ts, h: L.ts };
    }
    hud.point(this.paused ? null : rect);
    hud.hint(step ? step.text : this.nudging && hud.trayKind === 'none' ? AFTER_GUIDE_HINT : null);
    hud.nudgeWave(this.nudging);
  }

  get selected(): number {
    return this.overlay.selected;
  }

  /** Avance la simulation selon le temps réel écoulé et dessine. */
  frame(dtReal: number): void {
    const dt = Math.min(0.1, dtReal);
    this.t += dt;
    if (!this.paused) {
      this.acc += dt * this.speed;
      let steps = 0;
      while (this.acc >= STEP && steps < 12) {
        this.simStep();
        this.acc -= STEP;
        steps++;
      }
      if (steps >= 12) this.acc = 0;
    }
    this.o.renderer.draw(this.t, this.paused ? 0 : dt, this.overlay);
    this.refreshHud();
  }

  private simStep(): void {
    const w = this.world;
    if (this.bot) for (const c of botThink(w, this.bot)) apply(w, c);
    step(w);
    if (w.events.length) this.consume(w.events.splice(0));
    if (!this.ended && (w.state.phase === 'won' || w.state.phase === 'lost')) {
      this.ended = true;
      this.o.onEnd?.(w);
    }
  }

  private consume(events: SimEvent[]): void {
    if (this.silent) {
      for (const e of events) if (e.type === 'waveStart') this.o.onCheckpoint?.(this.world);
      return;
    }
    this.o.renderer.handleEvents(events);
    if (!this.o.attract) for (const e of events) this.o.audio.play(e);
    for (const e of events) {
      if (e.type === 'waveStart' && !this.o.attract) this.o.onCheckpoint?.(this.world);
    }
  }

  /** Avance instantanément (tests et bot) sans dessiner. */
  fastForward(seconds: number): void {
    const n = Math.round(seconds / STEP);
    this.silent = true;
    for (let i = 0; i < n && !this.ended; i++) this.simStep();
    this.silent = false;
  }

  command(cmd: Command): boolean {
    const r = apply(this.world, cmd);
    if (this.world.events.length) this.consume(this.world.events.splice(0));
    if (!r.ok) this.o.toast?.(REFUSALS[r.reason] ?? r.reason);
    return r.ok;
  }

  /** Toucher l'écran aux coordonnées CSS (x, y). */
  tap(sx: number, sy: number): void {
    if (this.o.attract || this.ended) return;
    const L = this.o.renderer.layout;
    const p = toWorld(L, sx, sy);
    const tile = tileAt(this.world.board, p.x, p.y);
    this.tapTile(tile);
  }

  tapTile(tile: number): void {
    const w = this.world;
    const hud = this.o.hud;
    if (tile < 0) return this.deselect();
    const kind = w.board.kinds[tile];
    if (kind === 'gate') {
      this.deselect();
      this.command({ type: 'toggle', pair: w.board.gatePair[tile] ?? 0 });
      return;
    }
    if (kind !== 'land') return this.deselect();
    const tower = towerAt(w, tile);
    this.overlay.selected = tile;
    this.overlay.preview = null;
    this.overlay.showBuildable = !tower;
    if (tower) hud?.openTower(tower, this.info(tower.id), w.state.gold);
    else hud?.openBuild(tile, w.state.gold);
    this.o.audio.click();
  }

  deselect(): void {
    this.overlay = { selected: -1, preview: null, showBuildable: false };
    this.o.hud?.closeTray();
  }

  preview(type: TowerId | null): void {
    this.overlay.preview = type;
  }

  build(tile: number, type: TowerId): void {
    if (this.command({ type: 'build', tile, tower: type })) {
      const t = towerAt(this.world, tile);
      this.overlay.preview = null;
      this.overlay.showBuildable = false;
      if (t) this.o.hud?.openTower(t, this.info(t.id), this.world.state.gold);
    }
  }

  info(towerId: number) {
    return {
      waveBonus: waveBonus(this.world),
      canWave: canStartWaveCmd(this.world),
      upgradeCost: upgradeCost(this.world, towerId),
      sellValue: sellValue(this.world, towerId),
    };
  }

  private refreshHud(): void {
    const hud = this.o.hud;
    if (!hud) return;
    const s = this.world.state;
    hud.pending = this.o.renderer.pendingGold();
    hud.update(s, this.info(-1));
    const sel = this.overlay.selected;
    if (sel >= 0 && hud.trayOpen) {
      const t = towerAt(this.world, sel);
      if (t) hud.openTower(t, this.info(t.id), s.gold);
    }
    this.refreshGuide(hud);
  }
}
