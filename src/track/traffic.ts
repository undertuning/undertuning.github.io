import { CAR, cajas, CarSim } from '../car/physics';
import { damp, mulberry32, pick, range } from '../game/rng';
import { B } from './bridgeTrack';
import type { Camino, Track } from './types';

export type Tipo = 0 | 1 | 2 | 3 | 4;
/** Abolladura en el marco del vehículo: dónde y qué tan honda (0..1). */
export interface Abolladura { x: number; y: number; z: number; f: number }
/** tranquilo va a lo suyo; cortes se orilla si vienes rápido; distraido cambia de carril seguido; bravo se te cierra, siempre con direccional. */
export type Animo = 'tranquilo' | 'cortes' | 'distraido' | 'bravo';
export interface Veh {
  id: number; s: number; d: number; v: number; dir: 1 | -1; /** 0 sedán, 1 compacto, 2 camioneta, 3 van, 4 camión. */ tipo: Tipo; color: number;
  x: number; y: number; z: number; yaw: number; ox: number; oz: number; oyaw: number; vx: number; vz: number; w: number; golpeado: boolean; vact: number; /** Golpes que se le ven; se reparan cuando ya nadie lo tiene a la vista. */ gol: Abolladura[]; /** Calle ajena por la que va, si no es la de la carrera. */ cam?: Camino;
  /** Inclinación de la calle bajo el coche. */ pitch: number; roll: number; /** Carril al que va, y qué tan rápido se está corriendo de lado. */ dd: number; vd: number; gir: number; /** Cómo maneja. */ animo: Animo; /** Direccional: -1 izquierda, 1 derecha. */ luz: -1 | 0 | 1; /** Lo que falta para moverse con la direccional puesta, y a dónde. */ tl: number; va: number; /** Descanso entre maniobras. */ tc: number; /** Velocidad del flujo y cuánto se sale de ella cuando hay gente cerca; lejos todos van parejo para no encimarse. */ v0: number; gusto: number; /** Giro de las llantas, para dibujarlas. */ rod: number;
}
/** Media caja de choque (largo, ancho) y qué tanto aguanta cada tipo sin moverse. La caja es un poco menor que el dibujo: los roces son a favor del jugador. */
export const MEDIDAS: [number, number, number][] = [[2.05, 0.84, 0.62], [1.68, 0.78, 0.54], [2.3, 0.88, 0.66], [2.34, 0.9, 0.68], [3.1, 1.02, 0.74]];
const LEJOS = 640, ATRAS = 140; // más allá nadie alcanza a verlo
const TMP = { x: 0, y: 0, z: 0, yaw: 0, k: 0 };
const COLORES = [0x8d8a92, 0xb9b3b5, 0x5b5762, 0x7a6f72, 0x9c9490, 0x4b4954, 0x86756a, 0x6d7484, 0xa39a86, 0xd8d4d0, 0x8a2f34, 0x2f4a78, 0xc79a3a, 0x3f6a5c];

/**
 * Tráfico civil determinista que reacciona: se orilla cuando lo alcanzas, cambia de carril con direccional y algunos se te cierran.
 * Reglas de juego limpio: toda maniobra avisa antes, nadie se cierra si ya no hay tiempo de esquivarlo, reacciona igual a los bots
 * y una maniobra nunca deja más de 2 de 4 carriles ocupados en la misma fila.
 */
export class Trafico {
  v: Veh[] = []; private L: number; private r: () => number; private tIA = 0; private cierre = 0; private pista = new Map<CarSim, number>(); private bulto: CarSim | null = null;
  constructor(private tr: Track, seed: number, densidad = 1) {
    const r = mulberry32(seed), r0 = (this.r = mulberry32(seed ^ 0x5bd1e995)), puente = tr.id === 'puente'; this.L = tr.camino.largo - 40; let id = 0;
    const add = (s: number, d: number, v: number, dir: 1 | -1, cam?: Camino) => {
      const t = r(), veh: Veh = { id: id++, s, d, v, dir, tipo: t < 0.34 ? 0 : t < 0.58 ? 1 : t < 0.76 ? 2 : t < 0.9 || tr.id === 'ciudad' ? 3 : 4, // en la ciudad las calles son angostas: sin camiones
        color: pick(r, COLORES), x: 0, y: 0, z: 0, yaw: 0, ox: 0, oz: 0, oyaw: 0, vx: 0, vz: 0, w: 0, golpeado: false, vact: v, gol: [], cam, pitch: 0, roll: 0, dd: d, vd: 0, gir: 0, animo: 'tranquilo', luz: 0, tl: 0, va: d, tc: 0, rod: 0, v0: v, gusto: 1 };
      const a = r0(); veh.animo = a < 0.5 ? 'cortes' : a < 0.72 ? 'distraido' : a < 0.9 ? 'bravo' : 'tranquilo'; veh.tc = r0() * 6; veh.v0 = v; veh.gusto = 0.9 + r0() * 0.22;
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
  }
  private situa(q: Veh) {
    const m = (q.cam ?? this.tr.camino).en(q.s, q.d, TMP); q.x = m.x + q.ox; q.z = m.z + q.oz; q.yaw = m.yaw + (q.dir < 0 ? Math.PI : 0) + q.oyaw + q.gir;
    // las llantas van sobre el asfalto: misma altura, pendiente y peralte que pisan los corredores, también si lo aventaron fuera de su carril
    const h = MEDIDAS[q.tipo][0] * 0.68, k = q.cam ?? this.tr.camino, a = k.alto(q.s + h * q.dir), b = k.alto(q.s - h * q.dir); q.pitch = -Math.atan2(a - b, 2 * h) * Math.cos(q.oyaw); q.roll = 0; q.y = (a + b) / 2; if (q.cam) return;
    const g = this.guia(q), S = this.tr.suelo(q.x, q.z, q.y, this.tr.id === 'ciudad' ? undefined : g); q.y = S.h; if (S.gx !== undefined && S.gz !== undefined) { const sn = Math.sin(q.yaw), cs = Math.cos(q.yaw); q.pitch = -Math.atan(S.gx * sn + S.gz * cs); q.roll = -Math.atan(-S.gx * cs + S.gz * sn); }
  }
  /** Coche auxiliar que presta su memoria de por dónde va: así arriba y abajo de un puente no se confunden. */
  private guia(q: Veh): CarSim { const b = (this.bulto ??= Object.assign(new CarSim(), { atropella: () => false })); b.hint = Math.max(0, Math.min(this.tr.camino.n - 2, Math.round(q.s / this.tr.camino.paso))); b.lado = q.dir; return b; }
  private carriles(q: Veh): number[] { const t = this.tr; return t.id === 'puente' ? B.CARRILES.map((c) => c * q.dir) : t.carriles ? (q.dir > 0 ? t.carriles.propio : t.carriles.contra) : [3.3 * q.dir]; }
  /** ¿Cabe en ese carril sin encimarse con nadie ni cerrar la fila? */
  private libre(q: Veh, d: number, atras: number, P: { s: number; d: number; v: number }[]): boolean {
    let fila = 0; for (const o of this.v) { if (o === q || o.cam !== q.cam) continue; const ds = Math.abs(o.s - q.s), lat = Math.min(Math.abs(o.d - d), Math.abs(o.dd - d)); if (lat < 2.2 && ds < 15 + MEDIDAS[o.tipo][0]) return false; if (ds < 11 && o.dir === q.dir) fila++; } if (fila > 1) return false;
    for (const p of P) { const ds = (q.s - p.s) * q.dir; if (Math.abs(p.d - d) < 2.1 && ds > -9 && ds < atras) return false; } return true;
  }
  private avisa(q: Veh, d: number, t: number) { q.va = d; q.tl = t; q.luz = (d - q.d) * q.dir > 0 ? 1 : -1; q.tc = 4 + this.r() * 5; }
  /** Decisiones, quince veces por segundo. `P` son los corredores, jugador y bots por igual. */
  private piensa(dt: number, cs: CarSim[]) {
    this.cierre -= dt; const P = cs.map((c) => { const p = this.tr.camino.proyecta(c.x, c.z, this.pista.get(c) ?? -1, c.y); this.pista.set(c, p.i); return { s: p.s, d: p.d, v: c.vel, c }; });
    for (const q of this.v) {
      if (q.cam || q.golpeado) continue; q.tc -= dt; let cerca = 1e9; for (const p of P) cerca = Math.min(cerca, Math.abs(p.s - q.s)); if (cerca > 420) { q.v = q.v0; if (q.vact > q.v) q.vact = q.v; if (q.luz) { q.luz = 0; q.dd = q.va; } continue; }
      if (q.luz) { if (q.tl > 0) { q.tl -= dt; if (q.tl <= 0) q.dd = q.va; } else if (Math.abs(q.dd - q.d) < 0.25) q.luz = 0; continue; }
      const C = this.carriles(q), mio = C.reduce((a, c) => (Math.abs(c - q.dd) < Math.abs(a - q.dd) ? c : a)), otros = C.filter((c) => c !== mio && Math.abs(c - mio) < 4.6), elige = (atras: number) => otros.filter((c) => this.libre(q, c, atras, P)).sort(() => this.r() - 0.5)[0];
      // en contra: si alguien viene de frente en su carril, se hace a la orilla
      if (q.dir < 0) { let huye = 0; for (const p of P) { const ds = q.s - p.s; if (ds > 0 && ds < 90 && Math.abs(p.d - mio) < 2.2 && q.animo !== 'bravo') huye = p.d < mio ? 1 : -1; } if (huye) { q.dd = mio + huye * 0.9; continue; } if (Math.abs(q.dd - mio) < 1.2 && q.dd !== mio) q.dd = mio; }
      if (q.dir > 0) {
        let hecho = false; for (const p of P) {
          const ds = q.s - p.s, cl = p.v - q.vact, lat = Math.abs(p.d - q.d); if (ds < 6 || ds > 75 || cl < 4) continue;
          if (lat < 1.9 && q.animo !== 'bravo' && q.animo !== 'tranquilo') { // te ve en el espejo: pasa al carril de la orilla si hay tiempo, o se pega a su lado para que quepas
            const fuera = Math.max(...C), c = ds > 32 && mio !== fuera ? elige(70) : undefined; if (c !== undefined && c > mio) { this.avisa(q, c, 0.3); hecho = true; break; } q.dd = mio + (mio === fuera ? 0.8 : mio === Math.min(...C) && C.length > 1 ? -0.5 : 0); hecho = true; break; }
          // se cierra: solo con tiempo para frenar o rodearlo, y nunca dos seguidos
          if (q.animo === 'bravo' && C.length > 1 && q.tc <= 0 && this.cierre <= 0 && lat > 2.2 && lat < 5.2 && ds > 15 && ds < 52 && ds / cl > 1.4) { const c = C.reduce((a, k) => (Math.abs(k - p.d) < Math.abs(a - p.d) ? k : a)); if (Math.abs(c - mio) < 4.6 && c !== mio && this.libre(q, c, 0, [])) { this.avisa(q, c, 0.5); this.cierre = 6; hecho = true; break; } }
        } if (hecho) continue; if (q.dd !== mio && cerca > 30) q.dd = mio;
      }
      const sig = this.v.find((o) => o !== q && !o.cam && o.dir === q.dir && Math.abs(o.d - q.d) < 1.8 && (o.s - q.s) * q.dir > 0 && (o.s - q.s) * q.dir < 24); q.v = sig ? Math.min(q.v0 * q.gusto, sig.vact) : q.v0 * q.gusto; 
      // dos al parejo tapan la calle: el de adelante apura y el otro lo deja ir, para que siempre quede por dónde pasar
      if (C.length < 3) for (const o of this.v) if (o !== q && !o.cam && !o.golpeado && o.dir === q.dir && Math.abs(o.d - q.d) > 1.8) { const ds = (q.s - o.s) * q.dir; if (Math.abs(ds) < 17) { q.v = Math.min(q.v, q.v0) * (ds > 0 || (ds === 0 && q.id > o.id) ? 1.28 : 0.72); break; } }
      if (q.vact > q.v) q.vact = Math.max(q.v, q.vact - 6 * dt);
      if (otros.length && q.tc <= 0 && cerca > 26 && this.r() < dt * (sig ? 0.9 : q.animo === 'distraido' ? 0.24 : 0.05)) { const c = elige(100); if (c !== undefined) this.avisa(q, c, 0.8); }
    }
  }
  /** En la cuenta regresiva nadie cruza la parrilla: los que están cerca de la salida esperan. */
  step(dt: number, espera = false, cs: CarSim[] = []) {
    if (!espera && cs.length && (this.tIA += dt) > 0.066) { this.piensa(this.tIA, cs); this.tIA = 0; }
    for (const q of this.v) { q.rod = (q.rod + Math.min(15, q.vact * 3) * dt) % 6.28318; if (q.golpeado || (q.d === q.dd && !q.vd)) continue; const f = Math.max(-1, Math.min(1, (q.dd - q.d) * 0.9)) * (q.animo === 'bravo' ? 3.7 : 2.8) * Math.min(1, q.vact / 8), lim = 7 * dt; q.vd += Math.max(-lim, Math.min(lim, f - q.vd)); q.d += q.vd * dt; if (Math.abs(q.dd - q.d) < 0.02 && Math.abs(q.vd) < 0.1) { q.d = q.dd; q.vd = 0; } q.gir = -q.dir * Math.atan2(q.vd, Math.max(6, q.vact)) * 1.15; }
    const s0 = (this.tr as unknown as { s0: number }).s0; for (const q of this.v) {
      // detrás de un accidente se forma fila: nadie lo atraviesa
      if (!q.golpeado && this.parados.length) { let tope = q.v; for (const p of this.parados) { if (p === q || p.cam !== q.cam) continue; const ds = (p.s - q.s) * q.dir, lat = Math.abs(p.d + this.lado(p) - q.d); if (ds > 0 && ds < 50 && lat < 2) tope = Math.min(tope, Math.sqrt(22 * Math.max(0, ds - MEDIDAS[p.tipo][0] - MEDIDAS[q.tipo][0] - 2))); } if (tope < q.vact) q.vact = Math.max(tope, q.vact - 16 * dt); else if (q.cam && q.vact < q.v) q.vact = Math.min(tope, q.vact + 5 * dt); if (tope < q.v && !q.cam) { q.s += q.vact * q.dir * dt; this.situa(q); continue; } }
      if (q.cam && !q.golpeado) { q.s += q.vact * q.dir * dt; if (q.s < 1) q.s += q.cam.largo - 2; else if (q.s > q.cam.largo - 1) q.s -= q.cam.largo - 2; this.situa(q); continue; }
      if (espera && (q.s < 40 || q.s > this.L - 30 || Math.abs(q.s - s0) < 75)) { q.vact = 0; continue; } if (!q.golpeado && q.vact < q.v) q.vact = Math.min(q.v, q.vact + 5 * dt);
      if (q.golpeado) { // empujado: resbala, gira y se orilla detenido; las paredes y los barandales también lo paran
        if (!q.cam && Math.hypot(q.vx, q.vz) > 0.4) { const b = this.guia(q), hi = b.hint; b.coloca(q.x, q.y, q.z, q.yaw, 0); b.hint = hi; b.lado = q.dir; b.vx = q.vx; b.vz = q.vz; b.x += q.vx * dt; b.z += q.vz * dt; const x0 = b.x, z0 = b.z; this.tr.colisiona(b, dt); q.ox += b.x - x0; q.oz += b.z - z0; q.vx = b.vx; q.vz = b.vz; b.ev.length = 0; }
        q.ox += q.vx * dt; q.oz += q.vz * dt; q.oyaw += q.w * dt; const k = Math.exp(-1.6 * dt); q.vx *= k; q.vz *= k; q.w *= Math.exp(-2 * dt); q.vact = damp(q.vact, 0, 1.3, dt);
      }
      q.s += q.vact * q.dir * dt; if (q.cam) { q.s = Math.max(1, Math.min(q.cam.largo - 1, q.s)); this.situa(q); continue; } const Z = this.tr.zonaTrafico; if (Z) { if (q.dir < 0 && q.s < Z[0]) q.s += Z[1] - Z[0]; else if (q.dir > 0 && q.s > Z[1]) q.s -= Z[1] - Z[0]; } else if (q.dir < 0 && q.s < 12) q.s += this.L - 20; if (q.dir > 0 && q.s > this.L) q.s = 30; this.situa(q);
    }
  }
  /** Deja libre el lugar donde se va a rescatar a alguien: quien esté ahí se recorre hasta donde haya hueco. */
  abre(x: number, y: number, z: number) { for (const q of this.v) { let n = 0; while (!q.cam && Math.abs(q.y - y) < 3 && Math.hypot(q.x - x, q.z - z) < 17 && n++ < 6) { q.s += q.dir > 0 ? 24 : -24; if (q.golpeado) { q.golpeado = false; q.gol = []; q.ox = q.oz = q.oyaw = q.vx = q.vz = q.w = q.vd = q.gir = 0; q.luz = 0; q.d = q.dd = q.cam ? q.d : this.carriles(q).reduce((a, c) => (Math.abs(c - q.d) < Math.abs(a - q.d) ? c : a)); q.vact = q.v; this.parados = this.parados.filter((o) => o !== q); } this.situa(q); } } }
  private parados: Veh[] = [];
  /** Cuánto se corrió de su carril al golpearlo. */
  private lado(q: Veh) { const m = (q.cam ?? this.tr.camino).en(q.s); return -q.ox * Math.cos(m.yaw) + q.oz * Math.sin(m.yaw); }
  /** Un vehículo chocado sigue chocado mientras cualquier corredor lo pueda ver; cuando todos ya pasaron de largo, vuelve como nuevo. */
  restaura(ojos: CarSim[]) {
    for (const q of this.parados) {
      const visto = ojos.some((c) => { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); return d < ATRAS || (d < LEJOS && dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw) > -d * 0.2); }); if (visto) continue;
      q.golpeado = false; q.gol = []; q.ox = q.oz = q.oyaw = q.vx = q.vz = q.w = q.vd = q.gir = 0; q.luz = 0; q.d = q.dd = q.cam ? q.d : this.carriles(q).reduce((a, c) => (Math.abs(c - q.d) < Math.abs(a - q.d) ? c : a)); q.vact = q.v; this.situa(q);
    } this.parados = this.v.filter((q) => q.golpeado);
  }
  /** Choques contra un corredor. Devuelve los vehículos tocados. */
  choca(c: CarSim): Veh[] {
    const out: Veh[] = [];
    for (const q of this.v) {
      const dx = q.x - c.x, dz = q.z - c.z; const [VL, VW, MR] = MEDIDAS[q.tipo]; if (dx * dx + dz * dz > 46 || Math.abs(q.y - c.y) > 1.2) continue;
      const h = cajas(c.x, c.z, c.yaw, CAR.LARGO, CAR.ANCHO * 0.96, q.x, q.z, q.yaw, VL, VW); if (!h) continue;
      const m = (q.cam ?? this.tr.camino).en(q.s, 0), ov = q.vact * q.dir, ovx = Math.sin(m.yaw) * ov + q.vx - Math.cos(m.yaw) * q.vd, ovz = Math.cos(m.yaw) * ov + q.vz + Math.sin(m.yaw) * q.vd;
      const f = c.contacto(h.nx, h.nz, h.pen, h.x, h.z, 'trafico', ovx, ovz, MR, 0.2);
      if (f > 0.3) { const k = 0.55 * (1.62 - MR); if (!q.golpeado) { q.golpeado = true; q.luz = 0; q.vx -= Math.cos(m.yaw) * q.vd; q.vz += Math.sin(m.yaw) * q.vd; q.vd = 0; this.parados.push(q); } q.vx -= h.nx * f * k; q.vz -= h.nz * f * k; if (f > 1.5) { const a = h.x - q.x, b = h.z - q.z, S = Math.sin(q.yaw), C = Math.cos(q.yaw), g = { x: a * C - b * S, y: 0.55 + (q.tipo === 4 ? 0.25 : 0), z: a * S + b * C, f: Math.min(1, f / 17) }, j = q.gol.find((o) => Math.hypot(o.x - g.x, o.z - g.z) < 0.8) ?? (q.gol.length > 2 ? q.gol.reduce((u, o) => (o.f < u.f ? o : u)) : null); if (j) { if (Math.hypot(j.x - g.x, j.z - g.z) < 0.8) j.f = Math.min(1, j.f + g.f * 0.6); else if (g.f > j.f) Object.assign(j, g); } else q.gol.push(g); } q.w += Math.max(-2.2, Math.min(2.2, ((h.x - q.x) * h.nz - (h.z - q.z) * h.nx) * f * 0.09 * (1.62 - MR))); out.push(q); }
    }
    return out;
  }
}
