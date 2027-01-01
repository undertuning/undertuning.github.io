import type { Nivel } from './raceView';

const HZ = [60, 75, 90, 120, 144, 165];
/**
 * Ritmo de cuadros parejo. Un juego estable a 30 se siente mejor que uno que brinca entre 38 y 55,
 * así que: 1) apunta a 60, 2) si no alcanza baja calidad y comprueba que sirvió, 3) si ni así, fija un divisor
 * exacto de la pantalla (30 en una de 60 Hz) para que cada cuadro dure lo mismo.
 */
export class Ritmo {
  hz = 60; private extra = 0; fps = 60; tirones = 0; private prev = 0; private ult = 0; private crudo: number[] = []; private ft: number[] = []; private paso = false; private fpsAntes = 0; private inutil = false; private deuda = 0; private calma = 0; /** Niveles que ya se probaron y no alcanzaron, por ritmo: `nivel/divisor`. */ private topes = new Set<string>(); private bien = 0; private sube = false;
  constructor(public nivel: Nivel, private auto: boolean, private alCambiar: (n: Nivel) => void) {}
  get div() { return this.base() + this.extra; }
  get meta() { return this.hz / this.div; }
  configura(nivel: Nivel, auto: boolean) { this.auto = auto; this.nivel = nivel; this.reinicia(); this.inutil = false; this.extra = 0; this.topes.clear(); this.bien = 0; this.sube = false; this.alCambiar(nivel); }
  private base() { return this.hz >= 110 ? Math.round(this.hz / 60) : 1; }
  /** Olvida las muestras (cambio de pantalla o carga): esos cuadros no representan nada. */
  reinicia() { this.ft = []; this.paso = false; this.ult = 0; this.calma = 45; }

  /** Con cada aviso de la pantalla. Devuelve el tiempo a simular, o 0 si toca saltar este refresco. */
  tic(t: number, medir: boolean): number {
    const d = t - this.prev; this.prev = t; if (d > 0 && d < 60) { this.crudo.push(d); if (this.crudo.length >= 60) { const m = 1000 / [...this.crudo].sort((a, b) => a - b)[12]; this.crudo = []; const h = HZ.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)); if (h > this.hz || (h < this.hz && m > 50)) { this.hz = h; while (this.extra && h / (this.base() + this.extra) < 28) this.extra--; } } }
    if (!this.ult) { this.ult = t; return 1 / this.meta; }
    const real = t - this.ult, ideal = 1000 / this.meta; if (this.div > 1 && real < ideal - 500 / this.hz) return 0; this.ult = t;
    if (medir) this.mide(real, ideal);
    // tiempo parejo: usa la duración ideal y salda la diferencia poco a poco, así el movimiento no vibra
    if (Math.abs(real - ideal) < ideal * 0.45) { this.deuda += real - ideal; const c = Math.max(-0.8, Math.min(0.8, this.deuda * 0.12)); this.deuda -= c; return (ideal + c) / 1000; } this.deuda = 0; return Math.min(100, real) / 1000;
  }
  private mide(real: number, ideal: number) {
    if (this.calma > 0) { this.calma--; return; } this.ft.push(real); if (this.ft.length < 100) return; this.fps = 1000 / (this.ft.reduce((a, b) => a + b, 0) / 100); this.tirones = this.ft.filter((v) => v > ideal * 1.6).length; this.ft = []; if (!this.auto) return;
    const lento = this.fps < this.meta * 0.9; // menos del 90 % del objetivo se nota
    if (this.paso) { this.paso = false; if (lento && this.fps < this.fpsAntes * 1.08) { this.nivel = (this.nivel + 1) as Nivel; this.inutil = true; this.alCambiar(this.nivel); this.frena(); return; } } // bajar no sirvió: devuelve la calidad y fija el ritmo
    if (this.sube) { this.sube = false; if (lento) { this.topes.add(`${this.nivel}/${this.div}`); this.nivel = (this.nivel - 1) as Nivel; this.calma = 30; this.alCambiar(this.nivel); return; } }
    // con 900 cuadros parejos puede sobrar equipo (o el teléfono limita la pantalla a 30): prueba una vez el nivel de arriba
    if (!lento) { if (!this.tirones && this.nivel < 2 && ++this.bien >= 9 && !this.topes.has(`${this.nivel + 1}/${this.div}`)) { this.bien = 0; this.sube = true; this.nivel = (this.nivel + 1) as Nivel; this.calma = 30; this.alCambiar(this.nivel); } return; } this.bien = 0; this.topes.add(`${this.nivel}/${this.div}`); this.fpsAntes = this.fps;
    const piso = this.hz > 62 && this.hz < 110 && !this.extra ? 1 : 0; // en 75 y 90 Hz es mejor ir a la mitad que apagar todo
    if (this.nivel > piso && !this.inutil) { this.nivel = (this.nivel - 1) as Nivel; this.paso = true; this.calma = 30; this.alCambiar(this.nivel); } else this.frena();
  }
  private frena() { if (this.hz / (this.div + 1) >= 28) { this.extra++; this.calma = 30; } }
}

/** Primera apuesta por el modelo de gráficos y la memoria; luego manda lo medido. */
export function nivelInicial(gpu: string, memoria = 4, nucleos = 4): Nivel {
  const g = gpu.toLowerCase(); if (/swiftshader|llvmpipe|software/.test(g)) return 0;
  if (/mali-(4|t|g31|g51|g52|g57)|adreno \(?(tm\) )?(3|4|5|60|61)\d|powervr|videocore|intel.*(hd|uhd) graphics [2-6]\d\d\b/.test(g)) return memoria <= 3 || nucleos <= 4 ? 0 : 1;
  if (memoria <= 2) return 0; if (/mali|adreno|xclipse|immortalis/.test(g)) return memoria >= 6 ? 2 : 1; return 2;
}
