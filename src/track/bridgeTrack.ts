import { CAR, type CarSim } from '../car/physics';
import { clamp, mulberry32, smooth } from '../game/rng';
import { Camino, Ruta, Track } from './types';

/** Medidas del Puente Infinito, en metros desde el centro del camellón. */
export const B = {
  MURO: 1.15, CARRIL0: 2.0, CARRIL: 3.6, ACOTAMIENTO: 16.4, BORDE: 18.2, BAHIA: 4.4, PASO: 4, LARGO: 13200,
  CARRILES: [3.8, 7.4, 11.0, 14.6],
} as const;

let cam: Camino | null = null;
/** Trazo único: rectas largas y curvas suaves; el sol queda siempre casi al frente. */
export function caminoPuente(): Camino {
  if (cam) return cam;
  const r = mulberry32(20261), pts: { x: number; y: number; z: number }[] = [], n = Math.floor(B.LARGO / B.PASO) + 1;
  const seg: [number, number][] = [[520, 0]]; let acc = 520, sum = 0;
  while (acc < B.LARGO + 500) {
    const l = 240 + r() * 330; let a = (0.16 + r() * 0.2) * (r() < 0.5 ? -1 : 1); if (Math.abs(sum + a) > 0.36) a = -a; sum += a;
    seg.push([l, a / l]); const rec = 260 + r() * 520; seg.push([rec, 0]); acc += l + rec;
  }
  let x = 0, z = 0, yaw = 0, i = 0, q = 0, k = 0;
  for (let j = 0; j < n; j++) {
    const s = j * B.PASO; pts.push({ x, z, y: 9 + 5 * Math.sin(s / 610) * smooth(200, 900, s) + 2 * Math.sin(s / 233) * smooth(200, 900, s) });
    k += (seg[i][1] - k) * 0.09; yaw += k * B.PASO; x += Math.sin(yaw) * B.PASO; z += Math.cos(yaw) * B.PASO; q += B.PASO; if (q >= seg[i][0]) { q = 0; i++; }
  }
  return (cam = new Camino(B.PASO, pts));
}

/** El puente se arma con módulos iguales de 96 m: la tarjeta gráfica repite cinco piezas y solo las dobla. */
export const MODULO = 96;
export type Tipo = 'recto' | 'abre' | 'cierra' | 'bahia1' | 'bahia2' | 'bahia3';
export const tipoModulo = (k: number): Tipo => { if (k < 6) return 'recto'; const a = k % 14, b = k % 42; return a === 7 ? 'abre' : a === 8 ? 'cierra' : b === 30 ? 'bahia1' : b === 31 ? 'bahia2' : b === 32 ? 'bahia3' : 'recto'; };
const tipoEn = (s: number) => tipoModulo(Math.floor(s / MODULO));
/** Aperturas del camellón: ahí puedes cruzar al sentido contrario para puntos de estilo. */
export const enApertura = (s: number) => { const t = tipoEn(s); return t === 'abre' || t === 'cierra'; };
/** Bahía de pits: el acotamiento derecho se ensancha. m = avance dentro del módulo. */
export const anchoBahia = (t: Tipo, m: number) => (t === 'bahia1' ? smooth(8, 88, m) : t === 'bahia2' ? 1 : t === 'bahia3' ? 1 - smooth(8, 88, m) : 0);
export const bahia = (s: number) => { const k = Math.floor(s / MODULO); return anchoBahia(tipoModulo(k), s - k * MODULO); };

export class BridgeTrack implements Track {
  id = 'puente' as const; nombre = 'Puente Infinito'; camino = caminoPuente(); rutas: Ruta[]; checkpoints: number[];
  constructor(public s0 = 120, public largo = 9600) {
    const n = 6; this.checkpoints = Array.from({ length: n }, (_, i) => ((i + 1) * largo) / n);
    this.rutas = [{ id: 'principal', nombre: 'Puente', atajo: false, desde: 0, hasta: largo, camino: this.camino, ancho: 7 }];
  }
  suelo(x: number, z: number, _y: number, c?: CarSim) {
    const p = this.camino.proyecta(x, z, c ? c.hint : -1), Y = this.camino.Y, t = p.s / B.PASO - p.i; return { h: Y[p.i] + (Y[p.i + 1] - Y[p.i]) * t, borde: false };
  }
  colisiona(c: CarSim) {
    const base = this.camino.proyecta(c.x, c.z, c.hint); c.hint = base.i;
    if (base.d > B.MURO + 0.2) c.lado = 1; else if (base.d < -B.MURO - 0.2) c.lado = -1;
    const yaw = this.camino.en(base.s).yaw, rx = -Math.cos(yaw), rz = Math.sin(yaw), R = CAR.ANCHO;
    for (const o of [1.25, 0, -1.25]) {
      const X = c.x + Math.sin(c.yaw) * o, Z = c.z + Math.cos(c.yaw) * o, p = this.camino.proyecta(X, Z, c.hint), a = p.d * c.lado;
      const lim = B.BORDE - 0.3 + (c.lado > 0 ? B.BAHIA * bahia(p.s) : 0) - R;
      if (a > lim) c.contacto(-rx * c.lado, -rz * c.lado, a - lim, X + rx * R * c.lado, Z + rz * R * c.lado, 'muro');
      if (!enApertura(p.s)) {
        const m = B.MURO + R; if (a < m) {
          if (m - a > 0.75 && enApertura(p.s - Math.sign(Math.cos(c.yaw - yaw)) * 6)) { // punta del camellón
            const q = Math.sign(Math.cos(c.yaw - yaw)); c.contacto(-Math.sin(yaw) * q, -Math.cos(yaw) * q, 0.35, X + Math.sin(yaw) * q, Z + Math.cos(yaw) * q, 'muro');
          } else c.contacto(rx * c.lado, rz * c.lado, m - a, X - rx * R * c.lado, Z - rz * R * c.lado, 'muro');
        }
      }
    }
  }
  avance(c: CarSim) { return this.camino.proyecta(c.x, c.z, c.hint).s - this.s0; }
  salida(slot: number) { const d = [7.4, 11, 7.4, 11][slot], s = this.s0 - (slot > 1 ? 9 : 0); return this.camino.en(s, d); }
  rescate(s: number, c: CarSim) { c.lado = 1; const m = this.camino.en(clamp(s + this.s0, 0, B.LARGO - 50), 11); c.hint = Math.floor((s + this.s0) / B.PASO); return m; }
  enPits(c: CarSim) { const p = this.camino.proyecta(c.x, c.z, c.hint); return bahia(p.s) > 0.9 && p.d > B.ACOTAMIENTO + 1.2; }
}
