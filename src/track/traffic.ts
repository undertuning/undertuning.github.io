import { CAR, cajas, type CarSim } from '../car/physics';
import { damp, mulberry32, pick, range } from '../game/rng';
import { B } from './bridgeTrack';
import type { Camino, Track } from './types';

export type Tipo = 0 | 1 | 2 | 3 | 4;
/** Abolladura en el marco del vehículo: dónde y qué tan honda (0..1). */
export interface Abolladura { x: number; y: number; z: number; f: number }
export interface Veh {
  id: number; s: number; d: number; v: number; dir: 1 | -1; /** 0 sedán, 1 compacto, 2 camioneta, 3 van, 4 camión. */ tipo: Tipo; color: number;
  x: number; y: number; z: number; yaw: number; ox: number; oz: number; oyaw: number; vx: number; vz: number; w: number; golpeado: boolean; vact: number; /** Golpes que se le ven; se reparan cuando ya nadie lo tiene a la vista. */ gol: Abolladura[]; /** Calle ajena por la que va, si no es la de la carrera. */ cam?: Camino;
}
/** Media caja de choque (largo, ancho) y qué tanto aguanta cada tipo sin moverse. La caja es un poco menor que el dibujo: los roces son a favor del jugador. */
export const MEDIDAS: [number, number, number][] = [[2.05, 0.84, 0.62], [1.68, 0.78, 0.54], [2.3, 0.88, 0.66], [2.34, 0.9, 0.68], [3.1, 1.02, 0.74]];
const LEJOS = 640, ATRAS = 140; // más allá nadie alcanza a verlo
const TMP = { x: 0, y: 0, z: 0, yaw: 0, k: 0 };
const COLORES = [0x8d8a92, 0xb9b3b5, 0x5b5762, 0x7a6f72, 0x9c9490, 0x4b4954, 0x86756a, 0x6d7484, 0xa39a86, 0xd8d4d0, 0x8a2f34, 0x2f4a78, 0xc79a3a, 0x3f6a5c];

/**
 * Tráfico civil determinista. Reglas de juego limpio: velocidad constante por sentido,
 * nadie cambia de carril y nunca hay más de 2 de 4 carriles ocupados en la misma fila.
 */
export class Trafico {
  v: Veh[] = []; private L: number; private Y0 = 0;
  constructor(private tr: Track, seed: number, densidad = 1) {
    const r = mulberry32(seed), puente = tr.id === 'puente'; this.L = tr.camino.largo - 40; let id = 0;
    const add = (s: number, d: number, v: number, dir: 1 | -1, cam?: Camino) => {
      const t = r(), veh: Veh = { id: id++, s, d, v, dir, tipo: t < 0.34 ? 0 : t < 0.58 ? 1 : t < 0.76 ? 2 : t < 0.9 || tr.id === 'ciudad' ? 3 : 4, // en la ciudad las calles son angostas: sin camiones
        color: pick(r, COLORES), x: 0, y: 0, z: 0, yaw: 0, ox: 0, oz: 0, oyaw: 0, vx: 0, vz: 0, w: 0, golpeado: false, vact: v, gol: [], cam };
      this.v.push(veh); this.situa(veh);
    };
    const s0 = (tr as unknown as { s0: number }).s0;
    if (tr.id === 'sierra') { /* pista cerrada: sin tráfico */ } else if (puente) {
      const fila = (s: number, sg: 1 | -1, v: number) => { const a = Math.floor(r() * 4); add(s, sg * B.CARRILES[a], v, sg); if (r() < 0.5) add(s + range(r, 0, 16), sg * B.CARRILES[(a + 1 + Math.floor(r() * 3)) % 4], v, sg); };
      for (let s = s0 + 230; s < Math.min(this.L, s0 + tr.largo + 500); s += range(r, 64, 116) / densidad) fila(s, 1, 25);
      for (let s = 40; s < this.L; s += range(r, 46, 92) / densidad) fila(s, -1, 24);
    } else if (tr.carriles) {
      const Z = tr.zonaTrafico ?? [30, this.L], C = tr.carriles, k = (r1: number, r2: number) => range(r, r1, r2) / densidad; for (let s = Math.max(s0 + 100, Z[0]); s < Z[1]; s += k(100, 170)) add(s, C.propio[r() < 0.5 ? 0 : 1], 14, 1); for (let s = Z[0]; s < Z[1]; s += k(48, 95)) add(s, C.contra[r() < 0.5 ? 0 : 1], 13, -1);
      for (const c of tr.cruces ?? []) for (const [dir, D] of [[1, C.propio], [-1, C.contra]] as const) for (let s = range(r, 5, 30); s < c.largo - 5; s += range(r, 22, 48)) add(s, D[r() < 0.5 ? 0 : 1], 14, dir, c);
    } else {
      for (let s = s0 + 90; s < s0 + tr.largo + 60; s += range(r, 120, 210) / densidad) add(s, 3.3, 10.5, 1);
      for (let s = 60; s < this.L; s += range(r, 105, 190) / densidad) if (s < s0 - 40 || s > s0 + 190) add(s, -3.3, 10.5, -1);
    }
    void this.Y0;
  }
  private situa(q: Veh) {
    const m = (q.cam ?? this.tr.camino).en(q.s, q.d, TMP); q.x = m.x + q.ox; q.z = m.z + q.oz; q.y = m.y; q.yaw = m.yaw + (q.dir < 0 ? Math.PI : 0) + q.oyaw;
  }
  /** En la cuenta regresiva nadie cruza la parrilla: los que están cerca de la salida esperan. */
  step(dt: number, espera = false) {
    const s0 = (this.tr as unknown as { s0: number }).s0; for (const q of this.v) {
      // detrás de un accidente se forma fila: nadie lo atraviesa
      if (!q.golpeado && this.parados.length) { let tope = q.v; for (const p of this.parados) { if (p === q || p.cam !== q.cam) continue; const ds = (p.s - q.s) * q.dir, lat = Math.abs(p.d + this.lado(p) - q.d); if (ds > 0 && ds < 50 && lat < 2) tope = Math.min(tope, Math.sqrt(22 * Math.max(0, ds - MEDIDAS[p.tipo][0] - MEDIDAS[q.tipo][0] - 2))); } if (tope < q.vact) q.vact = Math.max(tope, q.vact - 16 * dt); else if (q.cam && q.vact < q.v) q.vact = Math.min(tope, q.vact + 5 * dt); if (tope < q.v && !q.cam) { q.s += q.vact * q.dir * dt; this.situa(q); continue; } }
      if (q.cam && !q.golpeado) { q.s += q.vact * q.dir * dt; if (q.s < 1) q.s += q.cam.largo - 2; else if (q.s > q.cam.largo - 1) q.s -= q.cam.largo - 2; this.situa(q); continue; }
      if (espera && (q.s < 40 || q.s > this.L - 30 || Math.abs(q.s - s0) < 75)) { q.vact = 0; continue; } if (!q.golpeado && q.vact < q.v) q.vact = Math.min(q.v, q.vact + 5 * dt);
      if (q.golpeado) { // empujado: resbala, gira y se orilla detenido
        q.ox += q.vx * dt; q.oz += q.vz * dt; q.oyaw += q.w * dt; const k = Math.exp(-1.6 * dt); q.vx *= k; q.vz *= k; q.w *= Math.exp(-2 * dt); q.vact = damp(q.vact, 0, 1.3, dt);
      }
      q.s += q.vact * q.dir * dt; if (q.cam) { q.s = Math.max(1, Math.min(q.cam.largo - 1, q.s)); this.situa(q); continue; } const Z = this.tr.zonaTrafico; if (Z) { if (q.dir < 0 && q.s < Z[0]) q.s += Z[1] - Z[0]; else if (q.dir > 0 && q.s > Z[1]) q.s -= Z[1] - Z[0]; } else if (q.dir < 0 && q.s < 12) q.s += this.L - 20; if (q.dir > 0 && q.s > this.L) q.s = 30; this.situa(q);
    }
  }
  /** Deja libre el lugar donde se va a rescatar a alguien: quien esté ahí se recorre hasta donde haya hueco. */
  abre(x: number, y: number, z: number) { for (const q of this.v) { let n = 0; while (!q.cam && Math.abs(q.y - y) < 3 && Math.hypot(q.x - x, q.z - z) < 17 && n++ < 6) { q.s += q.dir > 0 ? 24 : -24; if (q.golpeado) { q.golpeado = false; q.gol = []; q.ox = q.oz = q.oyaw = q.vx = q.vz = q.w = 0; q.vact = q.v; this.parados = this.parados.filter((o) => o !== q); } this.situa(q); } } }
  private parados: Veh[] = [];
  /** Cuánto se corrió de su carril al golpearlo. */
  private lado(q: Veh) { const m = (q.cam ?? this.tr.camino).en(q.s); return -q.ox * Math.cos(m.yaw) + q.oz * Math.sin(m.yaw); }
  /** Un vehículo chocado sigue chocado mientras cualquier corredor lo pueda ver; cuando todos ya pasaron de largo, vuelve como nuevo. */
  restaura(ojos: CarSim[]) {
    for (const q of this.parados) {
      const visto = ojos.some((c) => { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); return d < ATRAS || (d < LEJOS && dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw) > -d * 0.2); }); if (visto) continue;
      q.golpeado = false; q.gol = []; q.ox = q.oz = q.oyaw = q.vx = q.vz = q.w = 0; q.vact = q.v; this.situa(q);
    } this.parados = this.v.filter((q) => q.golpeado);
  }
  /** Choques contra un corredor. Devuelve los vehículos tocados. */
  choca(c: CarSim): Veh[] {
    const out: Veh[] = [];
    for (const q of this.v) {
      const dx = q.x - c.x, dz = q.z - c.z; const [VL, VW, MR] = MEDIDAS[q.tipo]; if (dx * dx + dz * dz > 46 || Math.abs(q.y - c.y) > 1.2) continue;
      const h = cajas(c.x, c.z, c.yaw, CAR.LARGO, CAR.ANCHO * 0.96, q.x, q.z, q.yaw, VL, VW); if (!h) continue;
      const m = (q.cam ?? this.tr.camino).en(q.s, 0), ov = q.vact * q.dir, ovx = Math.sin(m.yaw) * ov + q.vx, ovz = Math.cos(m.yaw) * ov + q.vz;
      const f = c.contacto(h.nx, h.nz, h.pen, h.x, h.z, 'trafico', ovx, ovz, MR, 0.2);
      if (f > 0.3) { const k = 0.55 * (1.62 - MR); if (!q.golpeado) { q.golpeado = true; this.parados.push(q); } q.vx -= h.nx * f * k; q.vz -= h.nz * f * k; if (f > 1.5) { const a = h.x - q.x, b = h.z - q.z, S = Math.sin(q.yaw), C = Math.cos(q.yaw), g = { x: a * C - b * S, y: 0.55 + (q.tipo === 4 ? 0.25 : 0), z: a * S + b * C, f: Math.min(1, f / 17) }, j = q.gol.find((o) => Math.hypot(o.x - g.x, o.z - g.z) < 0.8) ?? (q.gol.length > 2 ? q.gol.reduce((u, o) => (o.f < u.f ? o : u)) : null); if (j) { if (Math.hypot(j.x - g.x, j.z - g.z) < 0.8) j.f = Math.min(1, j.f + g.f * 0.6); else if (g.f > j.f) Object.assign(j, g); } else q.gol.push(g); } q.w += Math.max(-2.2, Math.min(2.2, ((h.x - q.x) * h.nz - (h.z - q.z) * h.nx) * f * 0.09 * (1.62 - MR))); out.push(q); }
    }
    return out;
  }
}
