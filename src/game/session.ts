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
  private hintShown = false;
  private silent = false;

  constructor(private readonly o: SessionOptions) {
    this.world = o.world;
    o.renderer.setWorld(this.world);
    if (o.attract) this.bot = newBotMemory();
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
      if (e.type === 'leak' && this.o.vibrate && !this.o.attract) navigator.vibrate?.(40);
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
    hud.update(s, this.info(-1));
    const sel = this.overlay.selected;
    if (sel >= 0 && hud.trayOpen) {
      const t = towerAt(this.world, sel);
      if (t) hud.openTower(t, this.info(t.id), s.gold);
    }
    if (!this.hintShown && s.phase === 'prep' && s.towers.length === 0 && this.world.level.index === 0) {
      hud.hint('Touchez un quai pour bâtir une tour, ou une roue dentée pour aiguiller l’écluse.');
      this.hintShown = true;
    } else if (this.hintShown && (s.towers.length > 0 || s.phase !== 'prep')) {
      hud.hint(null);
    }
  }
}
