/** Réserve de particules sans allocation pendant le jeu (perf mobile). */
export type ParticleKind = 0 | 1 | 2; // 0 = point, 1 = anneau, 2 = trait (pluie, étincelle)

export class Particles {
  readonly max: number;
  private n = 0;
  private x: Float32Array;
  private y: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private life: Float32Array;
  private total: Float32Array;
  private size: Float32Array;
  private grav: Float32Array;
  private kind: Uint8Array;
  private color: string[];
  /** Facteur de densité (qualité basse = moins de particules). */
  density = 1;

  constructor(max = 600) {
    this.max = max;
    this.x = new Float32Array(max);
    this.y = new Float32Array(max);
    this.vx = new Float32Array(max);
    this.vy = new Float32Array(max);
    this.life = new Float32Array(max);
    this.total = new Float32Array(max);
    this.size = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.kind = new Uint8Array(max);
    this.color = new Array<string>(max).fill('#fff');
  }

  get count(): number {
    return this.n;
  }

  /** Positions et vitesses en cases. */
  spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, kind: ParticleKind = 0, grav = 0): void {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.total[i] = life;
    this.size[i] = size;
    this.grav[i] = grav;
    this.kind[i] = kind;
    this.color[i] = color;
  }

  burst(x: number, y: number, count: number, speed: number, life: number, size: number, color: string, grav = 0): void {
    const n = Math.max(1, Math.round(count * this.density));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.5), size * (0.6 + Math.random() * 0.6), color, 0, grav);
    }
  }

  ring(x: number, y: number, radius: number, life: number, color: string): void {
    this.spawn(x, y, 0, 0, life, radius, color, 1);
  }

  update(dt: number): void {
    let i = 0;
    while (i < this.n) {
      this.life[i] = (this.life[i] ?? 0) - dt;
      if ((this.life[i] ?? 0) <= 0) {
        const last = --this.n;
        this.x[i] = this.x[last] ?? 0;
        this.y[i] = this.y[last] ?? 0;
        this.vx[i] = this.vx[last] ?? 0;
        this.vy[i] = this.vy[last] ?? 0;
        this.life[i] = this.life[last] ?? 0;
        this.total[i] = this.total[last] ?? 1;
        this.size[i] = this.size[last] ?? 0;
        this.grav[i] = this.grav[last] ?? 0;
        this.kind[i] = this.kind[last] ?? 0;
        this.color[i] = this.color[last] ?? '#fff';
        continue;
      }
      this.vy[i] = (this.vy[i] ?? 0) + (this.grav[i] ?? 0) * dt;
      this.x[i] = (this.x[i] ?? 0) + (this.vx[i] ?? 0) * dt;
      this.y[i] = (this.y[i] ?? 0) + (this.vy[i] ?? 0) * dt;
      i++;
    }
  }

  draw(g: CanvasRenderingContext2D, ts: number, ox: number, oy: number): void {
    for (let i = 0; i < this.n; i++) {
      const t = (this.life[i] ?? 0) / (this.total[i] ?? 1);
      const x = ox + (this.x[i] ?? 0) * ts;
      const y = oy + (this.y[i] ?? 0) * ts;
      g.globalAlpha = Math.min(1, t * 1.6);
      const kind = this.kind[i];
      if (kind === 1) {
        g.strokeStyle = this.color[i] ?? '#fff';
        g.lineWidth = Math.max(1, ts * 0.05 * t);
        g.beginPath();
        g.arc(x, y, (this.size[i] ?? 0) * ts * (1 - t * 0.85), 0, Math.PI * 2);
        g.stroke();
      } else if (kind === 2) {
        g.strokeStyle = this.color[i] ?? '#fff';
        g.lineWidth = Math.max(1, (this.size[i] ?? 0) * ts);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - (this.vx[i] ?? 0) * ts * 0.03, y - (this.vy[i] ?? 0) * ts * 0.03);
        g.stroke();
      } else {
        g.fillStyle = this.color[i] ?? '#fff';
        const s = (this.size[i] ?? 0) * ts;
        g.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }
    g.globalAlpha = 1;
  }

  clear(): void {
    this.n = 0;
  }
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  /** Durée totale (pour le rebond d'apparition) ; 1 s par défaut. */
  total?: number;
  /** Grand salut (série) plutôt que simple gain. */
  big?: boolean;
}
