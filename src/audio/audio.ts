import type { DistrictId } from '../core/types';
import type { SimEvent } from '../sim/state';

/**
 * Sons et musique entièrement synthétisés en WebAudio : aucun fichier à télécharger.
 * Le contexte n'est créé qu'au premier geste du joueur (contrainte des navigateurs mobiles).
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private district: DistrictId | 'titre' = 'titre';
  private lastPlay = new Map<string, number>();
  sfxVolume = 0.8;
  musicVolume = 0.6;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain.connect(this.ctx.destination);
    this.musicGain.connect(this.ctx.destination);
    this.applyVolumes();
    const len = this.ctx.sampleRate * 0.6;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.startMusic();
  }

  applyVolumes(): void {
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume * 0.5;
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume * 0.22;
  }

  suspend(paused: boolean): void {
    if (!this.ctx) return;
    if (paused) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  setDistrict(d: DistrictId | 'titre'): void {
    this.district = d;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0, dest?: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const gn = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn).connect(dest ?? this.sfxGain ?? ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  private hiss(dur: number, vol: number, freq: number, q = 1, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.sfxGain) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(vol, t0);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(gn).connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /** Limite la répétition d'un même son (vagues nombreuses). */
  private throttle(key: string, gap: number): boolean {
    const ctx = this.ctx;
    if (!ctx) return false;
    const last = this.lastPlay.get(key) ?? -1;
    if (ctx.currentTime - last < gap) return false;
    this.lastPlay.set(key, ctx.currentTime);
    return true;
  }

  play(e: SimEvent): void {
    if (!this.ctx) return;
    switch (e.type) {
      case 'shot':
        if (!this.throttle(`shot-${e.kind}`, 0.07)) return;
        if (e.kind === 'harpon') this.tone(520, 0.08, 'triangle', 0.12, 0.5);
        else if (e.kind === 'heron') this.tone(1200, 0.12, 'sine', 0.1, 0.6);
        else if (e.kind === 'chaudiere') {
          this.hiss(0.35, 0.25, 900, 0.7);
          this.tone(110, 0.2, 'sine', 0.2, 0.5);
        } else if (e.kind === 'filet') this.hiss(0.18, 0.15, 2400, 2);
        break;
      case 'pulse':
        if (this.throttle('pulse', 0.25)) this.hiss(0.2, 0.06, 500, 3);
        break;
      case 'splash':
        if (this.throttle('splash', 0.08)) this.hiss(0.3, 0.2, 700, 1);
        break;
      case 'kill':
        if (!this.throttle('kill', 0.05)) return;
        this.tone(300, 0.12, 'sine', 0.14, 0.4);
        this.tone(900 + Math.random() * 200, 0.06, 'sine', 0.06, 1.5, 0.05);
        break;
      case 'leak':
        this.tone(140, 0.6, 'sawtooth', 0.12, 0.6);
        this.tone(70, 0.7, 'sine', 0.25, 0.8);
        break;
      case 'gate':
        this.tone(180, 0.12, 'square', 0.08, 0.7);
        this.tone(240, 0.1, 'square', 0.07, 0.7, 0.08);
        this.hiss(0.6, 0.12, 400, 0.8, 0.1);
        break;
      case 'jam':
        this.tone(90, 0.3, 'sawtooth', 0.1, 1.3);
        break;
      case 'ram':
        this.tone(60, 0.5, 'square', 0.2, 0.5);
        this.hiss(0.4, 0.3, 300, 0.6);
        break;
      case 'build':
      case 'upgrade':
        this.tone(330, 0.08, 'triangle', 0.15);
        this.tone(495, 0.08, 'triangle', 0.13, 0, 0.07);
        if (e.type === 'upgrade') this.tone(660, 0.14, 'triangle', 0.12, 0, 0.14);
        break;
      case 'sell':
        this.tone(660, 0.08, 'sine', 0.12, 0.8);
        this.tone(440, 0.1, 'sine', 0.1, 0.8, 0.06);
        break;
      case 'flush':
        this.hiss(1.2, 0.4, 350, 0.5);
        this.tone(80, 1, 'sine', 0.2, 0.6);
        break;
      case 'waveStart':
        this.horn();
        break;
      case 'won':
        [523, 659, 784, 1047].forEach((f, k) => this.tone(f, 0.4, 'triangle', 0.16, 0, k * 0.14));
        break;
      case 'lost':
        [392, 330, 262, 196].forEach((f, k) => this.tone(f, 0.5, 'sine', 0.16, 0.98, k * 0.22));
        break;
      default:
        break;
    }
  }

  horn(): void {
    this.tone(196, 0.7, 'sawtooth', 0.07, 1.01);
    this.tone(294, 0.7, 'sawtooth', 0.05, 1.01, 0.05);
  }

  thunder(): void {
    if (!this.ctx) return;
    this.hiss(1.6, 0.35, 120, 0.4, 0.2);
    this.tone(45, 1.4, 'sine', 0.2, 0.7, 0.2);
  }

  click(): void {
    this.tone(700, 0.04, 'triangle', 0.08);
  }

  /** Petite musique générative : arpèges doux selon le quartier. */
  private startMusic(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => this.musicTick(), 250);
  }

  private musicTick(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== 'running') return;
    const scales: Record<string, number[]> = {
      titre: [0, 3, 7, 10, 12, 15],
      faubourgs: [0, 2, 4, 7, 9, 12],
      grandcanal: [0, 4, 7, 11, 12, 14],
      docks: [0, 3, 5, 7, 10, 12],
    };
    const roots: Record<string, number> = { titre: 220, faubourgs: 262, grandcanal: 233, docks: 196 };
    const scale = scales[this.district] ?? scales.titre ?? [0];
    const root = roots[this.district] ?? 220;
    const s = this.step++;
    const prog = [0, 5, 3, 4][Math.floor(s / 16) % 4] ?? 0;
    if (s % 16 === 0) {
      for (const deg of [0, 2, 4]) {
        const semi = (scale[(prog + deg) % scale.length] ?? 0) - 12;
        this.tone(root * 2 ** (semi / 12), 3.8, 'sine', 0.05, 0, 0, this.musicGain);
      }
    }
    if (s % 2 === 0) {
      const idx = (prog + [0, 2, 4, 5, 4, 2, 1, 3][(s / 2) % 8]!) % scale.length;
      const semi = scale[idx] ?? 0;
      this.tone(root * 2 * 2 ** (semi / 12), 0.5, 'triangle', 0.035, 0, 0, this.musicGain);
    }
  }
}
