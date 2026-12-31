import { CAR, cajas, type CarSim } from '../car/physics';
import { damp, mulberry32, pick, range } from '../game/rng';
import { B } from './bridgeTrack';
import type { Camino, Track } from './types';

export interface Veh {
  id: number; s: number; d: number; v: number; dir: 1 | -1; tipo: 0 | 1 | 2; color: number;
  x: number; y: number; z: number; yaw: number; ox: number; oz: number; oyaw: number; vx: number; vz: number; w: number; golpeado: boolean; vact: number; /** Calle ajena por la que va, si no es la de la carrera. */ cam?: Camino;
}
export const VL = 2.05, VW = 0.84; // la caja de choque es un poco menor que el dibujo: los roces son a favor del jugador
const TMP = { x: 0, y: 0, z: 0, yaw: 0, k: 0 };
const COLORES = [0x8d8a92, 0xb9b3b5, 0x5b5762, 0x7a6f72, 0x9c9490, 0x4b4954, 0x86756a, 0x6d7484, 0xa39a86];

/**
 * Tráfico civil determinista. Reglas de juego limpio: velocidad constante por sentido,
 * nadie cambia de carril y nunca hay más de 2 de 4 carriles ocupados en la misma fila.
 */
export class Trafico {
  v: Veh[] = []; private L: number; private Y0 = 0;
  constructor(private tr: Track, seed: number, densidad = 1) {
    const r = mulberry32(seed), puente = tr.id === 'puente'; this.L = tr.camino.largo - 40; let id = 0;
    const add = (s: number, d: number, v: number, dir: 1 | -1, cam?: Camino) => {
      const t = r(), veh: Veh = { id: id++, s, d, v, dir, tipo: t < 0.55 ? 0 : t < 0.85 ? 1 : 2, color: pick(r, COLORES), x: 0, y: 0, z: 0, yaw: 0, ox: 0, oz: 0, oyaw: 0, vx: 0, vz: 0, w: 0, golpeado: false, vact: v, cam };
      this.v.push(veh); this.situa(veh);
    };
    const s0 = (tr as unknown as { s0: number }).s0;
    if (puente) {
      const fila = (s: number, sg: 1 | -1, v: number) => { const a = Math.floor(r() * 4); add(s, sg * B.CARRILES[a], v, sg); if (r() < 0.5) add(s + range(r, 0, 16), sg * B.CARRILES[(a + 1 + Math.floor(r() * 3)) % 4], v, sg); };
      for (let s = s0 + 230; s < Math.min(this.L, s0 + tr.largo + 500); s += range(r, 64, 116) / densidad) fila(s, 1, 25);
      for (let s = 40; s < this.L; s += range(r, 46, 92) / densidad) fila(s, -1, 24);
    } else if (tr.carriles) {
      const C = tr.carriles, k = (r1: number, r2: number) => range(r, r1, r2) / densidad; for (let s = s0 + 100; s < this.L; s += k(100, 170)) add(s, C.propio[r() < 0.5 ? 0 : 1], 14, 1); for (let s = 30; s < this.L; s += k(48, 95)) add(s, C.contra[r() < 0.5 ? 0 : 1], 13, -1);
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
      if (q.cam) { q.s += q.v * q.dir * dt; if (q.s < 1) q.s += q.cam.largo - 2; else if (q.s > q.cam.largo - 1) q.s -= q.cam.largo - 2; this.situa(q); continue; }
      if (espera && (q.s < 40 || q.s > this.L - 30 || Math.abs(q.s - s0) < 75)) { q.vact = 0; continue; } if (!q.golpeado && q.vact < q.v) q.vact = Math.min(q.v, q.vact + 5 * dt);
      if (q.golpeado) { // empujado: resbala, gira y se orilla detenido
        q.ox += q.vx * dt; q.oz += q.vz * dt; q.oyaw += q.w * dt; const k = Math.exp(-1.6 * dt); q.vx *= k; q.vz *= k; q.w *= Math.exp(-2 * dt); q.vact = damp(q.vact, 0, 1.3, dt);
      }
      q.s += q.vact * q.dir * dt; if (q.dir < 0 && q.s < 12) q.s += this.L - 20; if (q.dir > 0 && q.s > this.L) q.s = 30; this.situa(q);
    }
  }
  /** Choques contra un corredor. Devuelve los vehículos tocados. */
  choca(c: CarSim): Veh[] {
    const out: Veh[] = [];
    for (const q of this.v) {
      const dx = q.x - c.x, dz = q.z - c.z; if (dx * dx + dz * dz > 30 || Math.abs(q.y - c.y) > 1.2) continue;
      const h = cajas(c.x, c.z, c.yaw, CAR.LARGO, CAR.ANCHO * 0.96, q.x, q.z, q.yaw, VL, VW); if (!h) continue;
      const m = (q.cam ?? this.tr.camino).en(q.s, 0), ov = q.vact * q.dir, ovx = Math.sin(m.yaw) * ov + q.vx, ovz = Math.cos(m.yaw) * ov + q.vz;
      const f = c.contacto(h.nx, h.nz, h.pen, h.x, h.z, 'trafico', ovx, ovz, 0.62, 0.2);
      if (f > 0.3) { q.golpeado = true; q.vx -= h.nx * f * 0.55; q.vz -= h.nz * f * 0.55; q.w += Math.max(-2.2, Math.min(2.2, ((h.x - q.x) * h.nz - (h.z - q.z) * h.nx) * f * 0.09)); out.push(q); }
    }
    return out;
  }
}
