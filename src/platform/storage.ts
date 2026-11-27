/** Petit stockage clé-valeur : localStorage si possible, sinon mémoire (navigation privée, quotas…). */
export interface KeyValue {
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

export class MemoryStore implements KeyValue {
  private map = new Map<string, string>();
  get(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  set(key: string, value: string): boolean {
    this.map.set(key, value);
    return true;
  }
  remove(key: string): void {
    this.map.delete(key);
  }
}

export class BrowserStore implements KeyValue {
  private fallback = new MemoryStore();
  private ok: boolean;
  constructor() {
    this.ok = false;
    try {
      const k = '__kevdelta_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      this.ok = true;
    } catch {
      this.ok = false;
    }
  }
  get persistent(): boolean {
    return this.ok;
  }
  get(key: string): string | null {
    if (!this.ok) return this.fallback.get(key);
    try {
      return localStorage.getItem(key);
    } catch {
      return this.fallback.get(key);
    }
  }
  set(key: string, value: string): boolean {
    this.fallback.set(key, value);
    if (!this.ok) return false;
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
  remove(key: string): void {
    this.fallback.remove(key);
    try {
      if (this.ok) localStorage.removeItem(key);
    } catch {
      /* rien à faire */
    }
  }
}
