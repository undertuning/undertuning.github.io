import { CAR, cajas, type CarSim } from '../car/physics';
import { CEDE, cedeDe, type Cede } from './rompibles';
import { GARAJE, mueblesT, PISO, trazo, type MuebleT, type Trazo, type Zona } from './trazoLayout';
import type { Camino, Ruta, Suelo, Track } from './types';

/** Agarre de cada piso: arena suelta y pasto mojado patinan. Igual para todos los coches. */
const ARENA = 0.8, PASTO = 0.74;
/** Pista descrita por tramos (ver trazoLayout.ts). Recuerda por dónde va cada coche, así los pisos del estacionamiento nunca se confunden. */
export class TrazoTrack implements Track {
  id: 'costa' | 'sierra'; nombre: string; t: Trazo; camino: Camino; s0: number; largo: number; checkpoints: number[]; rutas: Ruta[]; carriles?: { propio: number[]; contra: number[] }; zonaTrafico?: [number, number];
  rotos = new Set<number>(); private sol: (MuebleT & { i: number; cede: Cede | null })[][] = [];
  constructor(id: 'costa' | 'sierra') {
    this.id = id; const t = (this.t = trazo(id)), p = t.plan; this.nombre = p.nombre; this.camino = t.camino; this.s0 = p.S0; this.largo = p.FIN - p.S0; this.checkpoints = [1, 2, 3, 4, 5, 6].map((k) => (this.largo * k) / 6); this.rutas = [{ id: 'principal', nombre: p.nombre, atajo: false, desde: 0, hasta: this.largo, camino: this.camino, ancho: 4.5 }];
    if (p.trafico) { this.carriles = { propio: [2.2, 6.1], contra: [-2.2, -6.1] }; this.zonaTrafico = p.trafico; } mueblesT(id).forEach((m, i) => { for (const k of [-1, 0, 1]) (this.sol[Math.floor(m.s / 16) + k] ??= []).push({ ...m, i, cede: cedeDe(m.tipo, m.v) }); });
  }
  reinicia() { this.rotos.clear(); }
  zona(s: number): Zona { return this.t.zona[Math.max(0, Math.min(this.camino.n - 1, Math.round(s / 2)))]; }
  /** Medio ancho de rodada, pared y, si está techado, cuánto hay hasta el techo. */
  ancho(s: number) { const i = Math.max(0, Math.min(this.camino.n - 1, Math.round(s / 2))), z = this.t.zona[i]; return { road: this.t.road[i], pared: this.t.pared[i], techo: z === 'rampa' || z === 'espiral' ? PISO - 0.5 : 99 }; }
  agarre(s: number) { return this.zona(s) === 'playa' ? ARENA : 1; }
  peralte(k: number) { return Math.max(-0.1, Math.min(0.1, k * this.t.plan.peralte)); }
  private sg = { h: 0, borde: false, gx: 0, gz: 0, agarre: 1 } as Suelo;
  suelo(x: number, z: number, _y: number, c?: CarSim): Suelo {
    const p = this.camino.proyecta(x, z, c ? c.hint : -1, c ? undefined : _y), { Y, A, K, paso } = this.camino, i = p.i, j = i + 1, t = p.s / paso - i, zo = this.t.zona[i], garaje = GARAJE.includes(zo), R = this.t.road[i], borde = Math.abs(p.d) > R, b = garaje ? 0 : this.peralte(K[i] + (K[j] - K[i]) * t), g = (Y[j] - Y[i]) / paso, a = A[i] + (A[j] - A[i]) * t, sn = Math.sin(a), cs = Math.cos(a), o = this.sg, arena = zo === 'playa';
    o.h = Y[i] + (Y[j] - Y[i]) * t + b * p.d + (borde && (zo === 'bulevar' || zo === 'calle') ? 0.15 : 0) + (arena ? 0.035 * Math.sin(x * 0.9 + z * 0.35) * Math.sin(z * 0.7 - x * 0.2) : 0); o.borde = borde; o.gx = sn * g - cs * b; o.gz = cs * g + sn * b; o.agarre = arena ? ARENA : zo === 'monte' && borde ? PASTO : 1; return o;
  }
  colisiona(c: CarSim) {
    const R = CAR.ANCHO, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    for (const o of [1.22, 0, -1.22]) { const X = c.x + s * o, Z = c.z + k * o, p = this.camino.proyecta(X, Z, c.hint), W = this.t.pared[p.i], a = Math.abs(p.d) - (W - R); if (a <= 0) continue; const y = this.camino.en(p.s).yaw, q = p.d > 0 ? 1 : -1, nx = Math.cos(y) * q, nz = -Math.sin(y) * q; c.contacto(nx, nz, a, X - nx * R, Z - nz * R, 'muro'); }
    for (const b of this.sol[Math.floor((c.hint * 2) / 16)] ?? []) { if ((b.x - c.x) ** 2 + (b.z - c.z) ** 2 > 20 || this.rotos.has(b.i) || c.y > b.y + b.h - 0.2) continue; const q = cajas(c.x, c.z, c.yaw, CAR.LARGO, CAR.ANCHO, b.x, b.z, b.yaw, b.l, b.w); if (q && b.cede && c.atropella(q.nx, q.nz, q.x, q.z, CEDE[b.cede], b.i)) this.rotos.add(b.i); else if (q) c.contacto(q.nx, q.nz, q.pen, q.x, q.z, 'objeto', 0, 0, b.tipo === 'llantas' ? 0.55 : 1, b.tipo === 'llantas' ? 0.5 : 0.25); }
  }
  avance(c: CarSim) { const p = this.camino.proyecta(c.x, c.z, c.hint); c.hint = p.i; return p.s - this.s0; }
  salida(slot: number) { return this.camino.en(this.s0, [-5.85, -1.95, 1.95, 5.85][slot] * (this.id === 'sierra' ? 0.78 : 1)); }
  rescate(s: number, c: CarSim) { const q = Math.max(4, s + this.s0), m = this.camino.en(q, 2); c.hint = Math.round(q / 2); return m; }
  enPits(c: CarSim) { const p = this.camino.proyecta(c.x, c.z, c.hint), q = this.t.plan.pits; return Math.abs(p.s - q.s) < q.l / 2 && p.d > q.d0 - 0.4 && p.d < q.d1 + 0.4; }
}
