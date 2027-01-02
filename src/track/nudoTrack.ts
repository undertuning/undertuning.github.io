import { CAR, cajas, type CarSim } from '../car/physics';
import { caminoNudo, cruces, muebles, NUDO, pared, PITS_NUDO, type Mueble } from './nudoLayout';
import { CEDE, cedeDe, type Cede } from './rompibles';
import type { Camino, Ruta, Suelo, Track } from './types';

/**
 * Pista por trazo: el piso y las paredes salen de la distancia al camino. Cada coche recuerda por dónde va
 * (`hint`), así arriba y abajo de un puente nunca se confunden aunque compartan el mismo punto del mapa.
 */
export class NudoTrack implements Track {
  id = 'nudo' as const; nombre = 'El Nudo'; camino = caminoNudo(); s0 = NUDO.S0; largo = NUDO.FIN - NUDO.S0; checkpoints: number[]; rutas: Ruta[];
  carriles = { propio: [2.2, 6.1], contra: [-2.2, -6.1] }; cruces: Camino[] = cruces().map((c) => c.camino); /** Muebles tumbados en esta carrera. */ rotos = new Set<number>(); private sol: (Mueble & { i: number; cede: Cede | null })[][] = []; reinicia() { this.rotos.clear(); }
  constructor() {
    this.checkpoints = [1, 2, 3, 4, 5, 6].map((k) => (this.largo * k) / 6); this.rutas = [{ id: 'principal', nombre: 'Avenida', atajo: false, desde: 0, hasta: this.largo, camino: this.camino, ancho: 4.5 }];
    muebles().forEach((m, i) => { if (m.y < 0.5) for (const k of [-1, 0, 1]) (this.sol[Math.floor(m.s / 16) + k] ??= []).push({ ...m, i, cede: cedeDe(m.tipo, m.v) }); });
  }
  /** Inclinación de la calle en las curvas, en m de altura por m de ancho; + sube a la derecha. */
  static peralte(k: number) { return Math.max(-0.07, Math.min(0.07, k * 5.5)); }
  private sg = { h: 0, borde: false, gx: 0, gz: 0 } as Suelo;
  suelo(x: number, z: number, _y: number, c?: CarSim): Suelo {
    const p = this.camino.proyecta(x, z, c ? c.hint : -1), { Y, A, K, paso } = this.camino, i = p.i, j = i + 1, t = p.s / paso - i, borde = Math.abs(p.d) > NUDO.ROAD, b = NudoTrack.peralte(K[i] + (K[j] - K[i]) * t), g = (Y[j] - Y[i]) / paso, a = A[i] + (A[j] - A[i]) * t, sn = Math.sin(a), cs = Math.cos(a), o = this.sg;
    o.h = Y[i] + (Y[j] - Y[i]) * t + b * p.d + (borde && Y[i] < 0.5 ? 0.15 : 0); o.borde = borde; o.gx = sn * g - cs * b; o.gz = cs * g + sn * b; return o;
  }
  colisiona(c: CarSim) {
    const R = CAR.ANCHO, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    for (const o of [1.22, 0, -1.22]) { const X = c.x + s * o, Z = c.z + k * o, p = this.camino.proyecta(X, Z, c.hint), W = pared(this.camino.Y[p.i]), a = Math.abs(p.d) - (W - R); if (a <= 0) continue; const y = this.camino.en(p.s).yaw, q = p.d > 0 ? 1 : -1, nx = Math.cos(y) * q, nz = -Math.sin(y) * q; c.contacto(nx, nz, a, X - nx * R, Z - nz * R, 'muro'); }
    for (const b of this.sol[Math.floor((c.hint * this.camino.paso) / 16)] ?? []) { if ((b.x - c.x) ** 2 + (b.z - c.z) ** 2 > 16 || this.rotos.has(b.i) || c.y > b.y + b.h - 0.2) continue; const q = cajas(c.x, c.z, c.yaw, CAR.LARGO, CAR.ANCHO, b.x, b.z, b.yaw, b.l, b.w); if (q && b.cede && c.atropella(q.nx, q.nz, q.x, q.z, CEDE[b.cede], b.i)) this.rotos.add(b.i); else if (q) c.contacto(q.nx, q.nz, q.pen, q.x, q.z, 'objeto', 0, 0, b.tipo === 'bolardo' ? 0.6 : 1); }
  }
  avance(c: CarSim) { const p = this.camino.proyecta(c.x, c.z, c.hint); c.hint = p.i; return p.s - this.s0; }
  salida(slot: number) { return this.camino.en(this.s0, [-5.85, -1.95, 1.95, 5.85][slot]); }
  rescate(s: number, c: CarSim) { const m = this.camino.en(Math.max(4, s + this.s0), 3); c.hint = Math.round((s + this.s0) / this.camino.paso); return m; }
  enPits(c: CarSim) { const p = this.camino.proyecta(c.x, c.z, c.hint); return Math.abs(p.s - PITS_NUDO.s) < PITS_NUDO.l / 2 && p.d > PITS_NUDO.d0 - 0.4 && p.d < PITS_NUDO.d1 + 0.4; }
}
