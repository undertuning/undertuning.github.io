import { CarInput, INPUT0 } from '../car/physics';

/** Une teclado y botones táctiles en un solo CarInput. */
export class Entrada {
  private k = new Set<string>(); t = { izq: false, der: false, gas: false, freno: false, mano: false, turbo: false, corta: false }; autoGas = false; atras = false; activa = false; private out = INPUT0();
  alAccion: (a: 'pausa' | 'rescate' | 'reinicia') => void = () => {};
  constructor() {
    addEventListener('keydown', (e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (this.activa && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.k.add(e.code); if (!this.activa) return; if (e.code === 'Escape' || e.code === 'KeyP') this.alAccion('pausa'); if (e.code === 'KeyR') this.alAccion('rescate'); });
    addEventListener('keyup', (e) => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.suelta(); });
  }
  suelta() { this.t = { izq: false, der: false, gas: false, freno: false, mano: false, turbo: false, corta: false }; }
  /** Lo último que se leyó, para el tablero. */
  ultimo() { return this.out; }
  lee(): CarInput {
    const K = (...c: string[]) => c.some((x) => this.k.has(x)), o = this.out, iz = this.t.izq || K('ArrowLeft', 'KeyA'), de = this.t.der || K('ArrowRight', 'KeyD'); o.steer = (de ? 1 : 0) - (iz ? 1 : 0); o.freno = this.t.freno || K('ArrowDown', 'KeyS') ? 1 : 0; o.mano = this.t.mano || K('Space'); o.turbo = this.t.turbo || K('ShiftLeft', 'ShiftRight', 'KeyE'); o.gas = this.t.gas || K('ArrowUp', 'KeyW') || (this.autoGas && !o.freno) ? 1 : 0; if (this.t.corta) o.gas = 0; this.atras = K('KeyC'); return o;
  }
}
