import type { TargetMode, TowerId } from '../core/types';
import { TOWERS, TOWER_ORDER, towerLevel } from '../data/towers';
import { towerIcon } from '../render/towerArt';
import type { SimState, Tower } from '../sim/state';
import { FLUSH_COOLDOWN } from '../sim/state';
import { Coach, type CoachRect } from './coach';
import { button, clear, h, svg } from './dom';
import { ICONS } from './icons';
import { volant } from './plan';

export interface HudHandlers {
  wave(): void;
  flush(): void;
  speed(): void;
  pause(): void;
  build(tile: number, type: TowerId): void;
  preview(type: TowerId | null): void;
  upgrade(tower: number): void;
  sell(tower: number): void;
  target(tower: number): void;
  closeTray(): void;
}

export interface HudInfo {
  waveBonus: number;
  canWave: boolean;
  upgradeCost: number | null;
  sellValue: number;
}

const MODE_LABEL: Record<TargetMode, string> = { premier: 'Premier', fort: 'Plus fort', proche: 'Plus proche' };

function iconCanvas(type: TowerId, level: number, px: number): HTMLCanvasElement {
  const c = towerIcon(type, level, px);
  c.className = 'tower-canvas';
  return c;
}

export class Hud {
  readonly root: HTMLDivElement;
  private lives = h('b');
  private gold = h('b');
  private livesBox: HTMLElement;
  private goldBox: HTMLElement;
  private waveText = h('div', { class: 'hud-wave' });
  private speedBtn: HTMLButtonElement;
  private waveBtn: HTMLButtonElement;
  private flushBtn: HTMLButtonElement;
  private flushRing = h('span', { class: 'cd' });
  private wheel = volant();
  private waveLabel = h('span', { class: 'wave-text' }, 'Lancer la vague');
  private tray: HTMLElement | null = null;
  private trayKey = '';
  private hintEl: HTMLElement | null = null;
  /** Or encore en vol vers le compteur (fixé par la session à chaque image). */
  pending = 0;
  private lastReal = -1;
  private last = { lives: -1, gold: -1, wave: '', btn: '', flush: -1 };
  private chosen: TowerId | null = null;
  private coach = new Coach();

  constructor(private readonly on: HudHandlers) {
    this.livesBox = h('div', { class: 'hud-stat', 'data-testid': 'lives' }, svg(ICONS.life), this.lives);
    this.goldBox = h('div', { class: 'hud-stat', 'data-testid': 'gold' }, svg(ICONS.coin), this.gold);
    this.speedBtn = button('×1', () => on.speed(), 'btn icon ghost speed-btn', { 'aria-label': 'Vitesse', 'data-testid': 'speed' });
    const pause = button(svg(ICONS.pause), () => on.pause(), 'btn icon ghost', { 'aria-label': 'Pause', 'data-testid': 'pause' });
    this.waveBtn = button([this.wheel, this.waveLabel], () => this.turnWheel(), 'btn wave-btn', { 'data-testid': 'wave' });
    this.flushBtn = button([this.flushRing, svg(ICONS.flush)], () => on.flush(), 'btn flush-btn', { 'aria-label': 'Lâcher des eaux', 'data-testid': 'flush' });
    this.root = h(
      'div',
      { class: 'hud' },
      h('div', { class: 'hud-top' }, this.livesBox, this.goldBox, this.waveText, this.speedBtn, pause),
      h('div', { class: 'hud-bottom' }, this.waveBtn, this.flushBtn),
      this.coach.root,
    );
  }

  /** Tiroir ouvert, pour le guide du premier geste. */
  get trayKind(): 'none' | 'build' | 'tower' {
    return this.tray === null ? 'none' : this.trayKey.startsWith('build:') ? 'build' : 'tower';
  }

  get chosenTower(): TowerId | null {
    return this.chosen;
  }

  /** Emplacement à l'écran d'une tour du tiroir de construction. */
  cardRect(id: TowerId): CoachRect | null {
    const r = this.tray?.querySelector(`[data-tower="${id}"]`)?.getBoundingClientRect();
    return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
  }

  /** Main fantôme et éclairage sur la cible du guide ; null pour les retirer. */
  point(rect: CoachRect | null): void {
    if (rect) this.coach.show(rect);
    else this.coach.hide();
  }

  /** Met en avant « Lancer la vague » après le premier geste. */
  nudgeWave(on: boolean): void {
    this.waveBtn.classList.toggle('nudge', on);
  }

  setSpeed(speed: number): void {
    this.speedBtn.textContent = `×${speed}`;
  }

  update(s: SimState, info: HudInfo): void {
    if (s.lives !== this.last.lives) {
      if (this.last.lives > s.lives) this.flashClass(this.livesBox, 'hurt');
      this.lives.textContent = String(s.lives);
      this.last.lives = s.lives;
    }
    // Le compteur montre l'or déjà arrivé : celui des pièces en vol s'ajoute quand elles le touchent.
    const real = Math.floor(s.gold);
    const gold = Math.max(0, Math.min(real, real - Math.floor(this.pending)));
    if (gold !== this.last.gold) {
      if (gold > this.last.gold && this.last.gold >= 0) this.flashClass(this.goldBox, 'bump');
      this.gold.textContent = String(gold);
      this.last.gold = gold;
    }
    if (real !== this.lastReal) {
      this.lastReal = real;
      if (this.tray) this.refreshAffordability(real);
    }
    const total = s.endless ? '∞' : String(s.totalWaves);
    const sub = s.endless ? 'La Grande Crue' : s.phase === 'prep' ? 'Préparez vos défenses' : s.phase === 'between' ? 'Accalmie' : 'La Vase remonte';
    const waveKey = `${s.wave}/${total}/${sub}`;
    if (waveKey !== this.last.wave) {
      clear(this.waveText);
      this.waveText.append(`Vague ${Math.max(1, s.wave)} / ${total}`, h('small', {}, sub));
      this.last.wave = waveKey;
    }
    let label: string;
    let small = '';
    if (s.phase === 'prep') label = 'Lancer la vague';
    else if (s.phase === 'between') {
      label = `Vague suivante · ${Math.ceil(s.countdown)} s`;
      small = info.waveBonus > 0 ? `Appeler maintenant : +${info.waveBonus} or` : '';
    } else label = 'Vague en cours';
    const btnKey = `${label}|${small}|${info.canWave}`;
    if (btnKey !== this.last.btn) {
      clear(this.waveLabel);
      this.waveLabel.append(label);
      if (small) this.waveLabel.append(h('small', {}, small));
      this.waveBtn.disabled = !info.canWave;
      this.last.btn = btnKey;
    }
    const total2 = FLUSH_COOLDOWN * s.mods.flushCooldown;
    const f = s.flushCd <= 0 ? 1 : 1 - s.flushCd / total2;
    // La phase entre dans la clé : sans elle, le bouton restait consigné après la préparation.
    const fq = Math.round(f * 40) + (s.phase === 'prep' ? 100 : 0);
    if (fq !== this.last.flush) {
      // L'échelle d'eau se remplit pendant la recharge.
      this.flushRing.style.transform = `scaleY(${f.toFixed(3)})`;
      this.flushBtn.disabled = f < 1 || s.phase === 'prep';
      this.last.flush = fq;
    }
  }

  /** Le volant fait un demi-tour, puis la vague part. */
  private turnWheel(): void {
    this.flashClass(this.wheel, 'tourne');
    this.on.wave();
  }

  private flashClass(el: HTMLElement, cls: string): void {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  closeTray(): void {
    this.tray?.remove();
    this.tray = null;
    this.trayKey = '';
    this.chosen = null;
    this.root.classList.remove('has-tray');
  }

  get trayOpen(): boolean {
    return this.tray !== null;
  }

  /** Volet de construction sur un quai libre. */
  /** Centre du compteur d'or (coordonnées écran CSS), où volent les pièces. */
  goldPoint(): { x: number; y: number } | null {
    const r = this.goldBox.getBoundingClientRect();
    if (!r.width) return null;
    const icon = this.goldBox.querySelector('svg')?.getBoundingClientRect();
    return icon && icon.width ? { x: icon.left + icon.width / 2, y: icon.top + icon.height / 2 } : { x: r.left + r.height / 2, y: r.top + r.height / 2 };
  }

  /** Une volée de pièces touche le compteur : il rebondit et brille. */
  coinsLanded(): void {
    this.flashClass(this.goldBox, 'coin-hit');
  }

  openBuild(tile: number, gold: number): void {
    const key = `build:${tile}`;
    if (this.trayKey === key) return;
    this.closeTray();
    this.trayKey = key;
    const title = h('h3', {}, 'Construire sur ce quai');
    const desc = h('p', {}, 'Touchez une tour pour voir sa portée, puis touchez-la encore pour bâtir.');
    const cards = h('div', { class: 'tower-cards' });
    for (const id of TOWER_ORDER) {
      const def = TOWERS[id];
      const card = h(
        'button',
        { class: 'tower-card', type: 'button', 'data-tower': id, 'data-cost': def.levels[0].cost, 'data-testid': `build-${id}` },
        iconCanvas(id, 1, 92),
        h('span', { class: 'nm' }, def.short),
        h('span', { class: 'cost' }, svg(ICONS.coin), String(def.levels[0].cost)),
      );
      card.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (this.chosen === id) {
          this.on.build(tile, id);
          return;
        }
        this.chosen = id;
        cards.querySelectorAll('.tower-card').forEach((c) => c.classList.toggle('on', c === card));
        title.textContent = def.name;
        const lv = def.levels[0];
        clear(desc);
        desc.append(def.role, h('div', { class: 'stat-line' }, h('span', {}, 'Portée ', h('b', {}, lv.range.toFixed(1))), h('span', {}, def.air ? (def.ground ? 'Nageurs et volants' : 'Volants') : 'Nageurs seulement')));
        this.on.preview(id);
      });
      cards.append(card);
    }
    const close = button(svg(ICONS.close), () => this.on.closeTray(), 'btn icon ghost', { 'aria-label': 'Fermer' });
    this.tray = h('div', { class: 'tray', 'data-testid': 'tray' }, h('div', { class: 'tray-head' }, h('div', { class: 'grow' }, title, desc), close), cards);
    this.mountTray();
    this.refreshAffordability(gold);
  }

  private refreshAffordability(gold: number): void {
    this.tray?.querySelectorAll<HTMLElement>('.tower-card').forEach((c) => c.classList.toggle('poor', gold < Number(c.dataset.cost)));
  }

  /** Fiche d'une tour construite. */
  openTower(t: Tower, info: HudInfo, gold: number): void {
    const key = `tower:${t.id}:${t.level}:${t.mode}:${info.upgradeCost !== null && gold >= info.upgradeCost}:${t.kills}`;
    if (this.trayKey === key) return;
    this.closeTray();
    this.trayKey = key;
    const def = TOWERS[t.type];
    const lv = towerLevel(t.type, t.level);
    const next = info.upgradeCost !== null ? towerLevel(t.type, t.level + 1) : null;
    const stats = h(
      'div',
      { class: 'stat-line' },
      h('span', {}, 'Dégâts ', h('b', {}, String(lv.damage)), next ? ` → ${next.damage}` : ''),
      h('span', {}, 'Portée ', h('b', {}, lv.range.toFixed(1))),
      h('span', {}, 'Prises ', h('b', {}, String(t.kills))),
    );
    const upgrade = button(
      info.upgradeCost === null ? ['Niveau max'] : [h('span', {}, 'Améliorer'), h('small', {}, `${info.upgradeCost} or`)],
      () => this.on.upgrade(t.id),
      'btn',
      { 'data-testid': 'upgrade' },
    );
    upgrade.disabled = info.upgradeCost === null || gold < info.upgradeCost;
    const target = button([h('span', {}, 'Cible'), h('small', {}, t.type === 'moulin' ? 'Tout autour' : MODE_LABEL[t.mode])], () => this.on.target(t.id), 'btn ghost', { 'data-testid': 'target' });
    target.disabled = t.type === 'moulin';
    const sell = button([h('span', {}, 'Vendre'), h('small', {}, `+${info.sellValue} or`)], () => this.on.sell(t.id), 'btn ghost', { 'data-testid': 'sell' });
    const close = button(svg(ICONS.close), () => this.on.closeTray(), 'btn icon ghost', { 'aria-label': 'Fermer' });
    const icon = iconCanvas(t.type, t.level, 104);
    icon.classList.add('tower-icon-big');
    this.tray = h(
      'div',
      { class: 'tray', 'data-testid': 'tower-panel' },
      h('div', { class: 'tray-head' }, icon, h('div', { class: 'grow' }, h('h3', {}, `${def.name} · niv. ${t.level}`), h('p', {}, def.role), stats), close),
      h('div', { class: 'tray-actions' }, upgrade, target, sell),
    );
    this.mountTray();
  }

  /** Pose le tiroir ; la consigne passe au-dessus de lui. */
  private mountTray(): void {
    if (!this.tray) return;
    this.root.append(this.tray);
    this.root.classList.add('has-tray');
    this.root.style.setProperty('--tray-h', `${this.tray.offsetHeight}px`);
  }

  hint(text: string | null): void {
    if ((text ?? '') === (this.hintEl?.textContent ?? '')) return;
    this.hintEl?.remove();
    this.hintEl = null;
    if (!text) return;
    this.hintEl = h('div', { class: 'hint', 'data-testid': 'hint' }, text);
    this.root.append(this.hintEl);
  }
}
