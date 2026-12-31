import { mulberry32, smooth } from '../game/rng';
import { densifica, redondea, Camino } from './types';

/** Ciudad Callejera: cuadrícula original de avenidas, callejones, lotes y zona industrial. */
export type Tipo = 'avenida' | 'calle' | 'callejon' | 'industrial' | 'lote';
export interface Rect { x0: number; x1: number; z0: number; z1: number; tipo: Tipo; eje: 'x' | 'z'; /** medio ancho de asfalto */ road: number; atajo?: number }
const H = { avenida: [12, 8.4], calle: [9.5, 6.6], callejon: [4.7, 4.7], industrial: [8, 8] } as const;
const via = (a: [number, number], b: [number, number], tipo: Exclude<Tipo, 'lote'>, ext = 12, atajo?: number): Rect => {
  const [w, road] = H[tipo], eje = a[0] === b[0] ? 'z' : 'x';
  return eje === 'z' ? { x0: a[0] - w, x1: a[0] + w, z0: Math.min(a[1], b[1]) - ext, z1: Math.max(a[1], b[1]) + ext, tipo, eje, road, atajo } : { x0: Math.min(a[0], b[0]) - ext, x1: Math.max(a[0], b[0]) + ext, z0: a[1] - w, z1: a[1] + w, tipo, eje, road, atajo };
};
/** Puntos del recorrido principal. */
export const RUTA: [number, number][] = [[0, -60], [0, 260], [220, 260], [220, 520], [0, 520], [0, 760], [300, 760], [300, 420], [520, 420], [520, 760], [760, 760], [760, 300], [420, 300], [420, -150]];

export const RECTS: Rect[] = [
  via(RUTA[0], RUTA[1], 'avenida', 9.5), via(RUTA[1], RUTA[2], 'calle', 9.5), via(RUTA[2], RUTA[3], 'calle', 9.5), via(RUTA[3], RUTA[4], 'calle', 12),
  via(RUTA[4], RUTA[5], 'avenida', 9.5), via(RUTA[5], RUTA[6], 'avenida', 12), via(RUTA[6], RUTA[7], 'calle', 9.5), via(RUTA[7], RUTA[8], 'calle', 9.5),
  via(RUTA[8], RUTA[9], 'calle', 12), via(RUTA[9], RUTA[10], 'avenida', 12), via(RUTA[10], RUTA[11], 'avenida', 12), via(RUTA[11], RUTA[12], 'avenida', 12), via(RUTA[12], RUTA[13], 'avenida', 12),
  via([110, 260], [110, 520], 'callejon', 0, 1), via([300, 510], [520, 510], 'callejon', 0, 2), via([640, 300], [640, 760], 'industrial', 0, 3),
  { x0: 8.4, x1: 74, z0: 690, z1: 751.6, tipo: 'lote', eje: 'z', road: 99, atajo: 4 }, { x0: 428.4, x1: 496, z0: 226, z1: 291.6, tipo: 'lote', eje: 'z', road: 99, atajo: 5 },
];
/** Relieve global: cambios de rasante que hacen saltar a alta velocidad. */
const bump = (v: number, c: number, w: number, h: number) => { const t = Math.abs(v - c) / w; return t >= 1 ? 0 : h * 0.5 * (1 + Math.cos(Math.PI * t)); };
const band = (v: number, a: number, b: number) => smooth(a - 25, a, v) * (1 - smooth(b, b + 25, v));
export const relieve = (x: number, z: number): number =>
  bump(z, 618, 48, 4.2) * band(x, -25, 25) + bump(z, 530, 52, 5) * band(x, 735, 790) + bump(x, 175, 62, 3.6) * band(z, 735, 790)
  + bump(z, 180, 42, 3.8) * band(x, 392, 520) + bump(z, 66, 42, 4.2) * band(x, 392, 450) + bump(z, 390, 90, 3) * band(x, 205, 235);

const inR = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const asfalto = (r: Rect, x: number, z: number) => {
  if (r.tipo === 'lote') return inR(r, x, z);
  const c = r.eje === 'z' ? (r.x0 + r.x1) / 2 : (r.z0 + r.z1) / 2, e = r.tipo === 'callejon' || r.tipo === 'industrial' ? 0 : (r.x1 - r.x0 < r.z1 - r.z0 ? r.x1 - r.x0 : r.z1 - r.z0) / 2 - r.road;
  return r.eje === 'z' ? Math.abs(x - c) < r.road && z > r.z0 + e * 0.9 && z < r.z1 - e * 0.9 : Math.abs(z - c) < r.road && x > r.x0 + e * 0.9 && x < r.x1 - e * 0.9;
};
export const dentro = (x: number, z: number) => RECTS.some((r) => inR(r, x, z));
export const esAsfalto = (x: number, z: number) => RECTS.some((r) => asfalto(r, x, z));
export const rectEn = (x: number, z: number) => RECTS.find((r) => inR(r, x, z));

export interface Muro { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; tipo: Tipo; atajo?: number }
/** Contorno exacto de la unión de calles: cada borde es a la vez fachada y pared de choque. */
export const MUROS: Muro[] = (() => {
  const xs = [...new Set(RECTS.flatMap((r) => [r.x0, r.x1]))].sort((a, b) => a - b), zs = [...new Set(RECTS.flatMap((r) => [r.z0, r.z1]))].sort((a, b) => a - b), out: Muro[] = [];
  const cel = (i: number, j: number) => (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1 ? undefined : rectEn((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2));
  const lado = (vert: boolean, n: number, m: number) => {
    for (let i = 0; i <= n; i++) {
      let run: Muro | null = null; const fin = () => { if (run) out.push(run); run = null; };
      for (let j = 0; j < m; j++) {
        const a = vert ? cel(i - 1, j) : cel(j, i - 1), b = vert ? cel(i, j) : cel(j, i);
        if (!a === !b) { fin(); continue; }
        const r = (a ?? b)!, s = b ? 1 : -1, p0 = vert ? zs[j] : xs[j], p1 = vert ? zs[j + 1] : xs[j + 1], k = vert ? xs[i] : zs[i];
        const w: Muro = vert ? { ax: k, az: p0, bx: k, bz: p1, nx: s, nz: 0, tipo: r.tipo, atajo: r.atajo } : { ax: p0, az: k, bx: p1, bz: k, nx: 0, nz: s, tipo: r.tipo, atajo: r.atajo };
        const q = run as Muro | null;
        if (q && q.nx === w.nx && q.nz === w.nz && q.tipo === w.tipo) { q.bx = w.bx; q.bz = w.bz; } else { fin(); run = w; }
      }
      fin();
    }
  };
  lado(true, xs.length - 1, zs.length - 1); lado(false, zs.length - 1, xs.length - 1); return out;
})();

export type TipoSolido = 'contenedor' | 'caja' | 'conteinerMar' | 'auto' | 'poste' | 'tarima' | 'bolardo' | 'palma' | 'barrera';
export interface Solido { x: number; z: number; yaw: number; l: number; w: number; h: number; tipo: TipoSolido; v: number }
export interface Rampa { x: number; z: number; yaw: number; l: number; w: number; h0: number; h1: number; tipo: 'madera' | 'muelle' }
export type TipoBasura = 'bolsa' | 'carton' | 'cono' | 'bote' | 'papel';
export interface Basura { x: number; z: number; tipo: TipoBasura; yaw: number; v: number }
export interface Vidrio { x: number; z: number; r: number }
export interface Pits { x: number; z: number; rx: number; rz: number }

export const SOLIDOS: Solido[] = [], RAMPAS: Rampa[] = [], BASURA: Basura[] = [], VIDRIOS: Vidrio[] = [];
export const PITS: Pits[] = [{ x: 45, z: 720, rx: 7, rz: 5 }, { x: 640, z: 330, rx: 7, rz: 6 }];

(() => {
  const r = mulberry32(4242), S = (x: number, z: number, yaw: number, l: number, w: number, h: number, tipo: TipoSolido) => SOLIDOS.push({ x, z, yaw, l, w, h, tipo, v: r() });
  const T = (x: number, z: number, tipo: TipoBasura) => BASURA.push({ x, z, tipo, yaw: r() * 6.28, v: r() });
  const HP = Math.PI / 2;
  // ---- Atajo 1: callejón del ladrillo (x = 110, z 260 -> 520). Rampa a la izquierda, vidrios a la derecha.
  RAMPAS.push({ x: 111.6, z: 335, yaw: 0, l: 7, w: 3.7, h0: 0, h1: 1.5, tipo: 'madera' }, { x: 108.3, z: 436, yaw: 0, l: 7.5, w: 3.7, h0: 0, h1: 1.65, tipo: 'madera' });
  VIDRIOS.push({ x: 108, z: 338, r: 1.6 }, { x: 112, z: 372, r: 1.7 }, { x: 112.2, z: 440, r: 1.7 }, { x: 108, z: 486, r: 1.5 });
  for (const [z, s] of [[292, 1], [312, -1], [356, -1], [392, 1], [414, -1], [462, 1], [498, -1]]) { S(110 + s * 3.85, z, 0, 1.15, 0.7, 1.4, 'contenedor'); T(110 + s * 3.7, z + 2.6, 'bolsa'); T(110 + s * 3.2, z - 2.4, 'bolsa'); T(110 + s * 2.9, z + 3.6, 'carton'); }
  for (let z = 285; z < 505; z += 9) T(110 + (r() - 0.5) * 6.5, z + r() * 5, r() < 0.45 ? 'papel' : r() < 0.6 ? 'carton' : 'bote');
  // ---- Atajo 2: callejón de las rampas (z = 510, x 300 -> 520)
  RAMPAS.push({ x: 372, z: 508.4, yaw: HP, l: 7, w: 3.7, h0: 0, h1: 1.45, tipo: 'madera' }, { x: 452, z: 511.7, yaw: HP, l: 8, w: 3.7, h0: 0, h1: 1.8, tipo: 'madera' });
  VIDRIOS.push({ x: 374, z: 512.2, r: 1.7 }, { x: 412, z: 508.4, r: 1.7 }, { x: 456, z: 508, r: 1.7 });
  for (const [x, s] of [[336, 1], [352, -1], [398, 1], [428, -1], [478, -1], [498, 1]]) { S(x, 510 + s * 3.85, HP, 1.15, 0.7, 1.4, 'contenedor'); T(x + 2.7, 510 + s * 3.7, 'bolsa'); T(x - 2.4, 510 + s * 3.1, 'carton'); T(x + 3.6, 510 + s * 3, 'bolsa'); }
  for (let x = 328; x < 505; x += 10) T(x + r() * 5, 510 + (r() - 0.5) * 6.5, r() < 0.5 ? 'papel' : 'carton');
  // ---- Atajo 3: zona industrial (x = 640, z 760 -> 300): contenedores en zigzag y muelle de carga
  for (const [x, z] of [[635.6, 712], [644.6, 676], [644.6, 663.2], [635.4, 626], [635.4, 400], [644.7, 366]]) S(x, z, 0, 6.1, 1.25, 2.6, 'conteinerMar');
  RAMPAS.push({ x: 643.6, z: 574, yaw: Math.PI, l: 9, w: 6.2, h0: 0, h1: 1.3, tipo: 'madera' }, { x: 643.6, z: 547.5, yaw: Math.PI, l: 44, w: 6.2, h0: 1.3, h1: 1.3, tipo: 'muelle' });
  RAMPAS.push({ x: 637.5, z: 470, yaw: Math.PI, l: 8, w: 4, h0: 0, h1: 1.7, tipo: 'madera' });
  VIDRIOS.push({ x: 636, z: 560, r: 2 }, { x: 643, z: 470, r: 2 }, { x: 643.5, z: 446, r: 1.8 }, { x: 636, z: 590, r: 1.6 });
  for (const [x, z] of [[633.3, 540], [633.4, 531], [646.8, 500], [633.3, 440], [646.8, 425]]) S(x, z, r() * 0.4, 0.75, 0.75, 1.4, 'caja');
  for (let z = 345; z < 740; z += 14) T(640 + (r() - 0.5) * 11, z + r() * 6, r() < 0.4 ? 'carton' : r() < 0.6 ? 'cono' : 'bote');
  // ---- Lotes de estacionamiento: autos en batería dejando la diagonal libre
  for (let i = 0; i < 5; i++) { S(70.4, 697 + i * 3.2, HP, 2.1, 0.88, 1.35, 'auto'); if (i !== 2) S(18 + i * 3.4, 693.4, 0, 2.1, 0.88, 1.35, 'auto'); }
  for (let i = 0; i < 6; i++) { S(492.6, 232 + i * 3.3, HP, 2.1, 0.88, 1.35, 'auto'); if (i < 4) S(470 + i * 3.4, 229.4, 0, 2.1, 0.88, 1.35, 'auto'); }
  for (const [x, z] of [[30, 712], [34, 716], [38, 720], [452, 262], [456, 257], [460, 252]]) T(x, z, 'cono');
  // ---- Banqueta: postes, palmeras, botes y contenedores a lo largo de cada calle
  for (const q of RECTS) {
    if (q.tipo !== 'avenida' && q.tipo !== 'calle') continue;
    const av = q.tipo === 'avenida', c = q.eje === 'z' ? (q.x0 + q.x1) / 2 : (q.z0 + q.z1) / 2, a = q.eje === 'z' ? q.z0 : q.x0, b = q.eje === 'z' ? q.z1 : q.x1, off = q.road + 0.75;
    let k = 0;
    for (let t = a + 20; t < b - 16; t += av ? 15 : 16.5, k++) for (const s of [1, -1]) {
      const d = s * off, u = t + (s < 0 ? 7 : 0), x = q.eje === 'z' ? c + d : u, z = q.eje === 'z' ? u : c + d;
      if (esAsfalto(x, z) || (q.eje === 'z' ? esAsfalto(x, z + 2.4) || esAsfalto(x, z - 2.4) : esAsfalto(x + 2.4, z) || esAsfalto(x - 2.4, z))) continue;
      const yaw = q.eje === 'z' ? 0 : HP, e = s * (q.road + (av ? 2.5 : 2.05)), ex = q.eje === 'z' ? c + e : u + 5, ez = q.eje === 'z' ? u + 5 : c + e;
      if (k % 2 === (s > 0 ? 0 : 1)) S(x, z, yaw + (s > 0 ? 0 : Math.PI), 0.16, 0.16, 7, 'poste');
      else if (av) S(x, z, r() * 6, 0.2, 0.2, 8, 'palma'); else S(x, z, 0, 0.14, 0.14, 0.95, 'bolardo');
      if (q.eje === 'z' ? esAsfalto(ex, ez + 2) || esAsfalto(ex, ez - 2) : esAsfalto(ex + 2, ez) || esAsfalto(ex - 2, ez)) continue;
      const m = r(); if (m < 0.3) S(ex, ez, yaw, 1.15, 0.68, 1.4, 'contenedor'); else if (m < 0.55) { T(ex, ez, 'bote'); T(ex + 0.8, ez + 0.6, 'bolsa'); } else if (m < 0.8) { T(ex, ez, 'carton'); T(ex + 0.7, ez - 0.7, 'carton'); T(ex - 0.8, ez + 0.4, 'papel'); } else if (m < 0.9) T(q.eje === 'z' ? c + d * 0.97 : ex, q.eje === 'z' ? ez : c + d * 0.97, 'cono');
    }
  }
})();

export const caminoCiudad = (() => { let c: Camino | null = null; return () => (c ??= densifica(redondea(RUTA, 17), 2, relieve)); })();
/** Trazos de los atajos (los usan los bots y el cálculo de avance). */
export const ATAJOS: { id: number; nombre: string; pts: [number, number][]; entra: [number, number]; sale: [number, number]; ancho: number }[] = [
  { id: 1, nombre: 'Callejón del Ladrillo', pts: [[36, 260], [110, 259.5], [111.6, 325], [111.6, 345], [109.4, 372], [109.4, 400], [108.3, 424], [108.3, 446], [110.8, 482], [110, 520], [72, 520]], entra: [36, 260], sale: [72, 520], ancho: 0.7 },
  { id: 2, nombre: 'Callejón de las Rampas', pts: [[300, 625], [301, 509.6], [340, 508.6], [385, 508.4], [412, 511.4], [440, 511.7], [464, 511.7], [490, 510.2], [520, 510], [520, 548]], entra: [300, 625], sale: [520, 548], ancho: 0.7 },
  { id: 3, nombre: 'Zona Industrial', pts: [[560, 760], [641, 760], [642.4, 722], [641, 702], [637.6, 684], [638, 657], [643.2, 638], [643.6, 606], [643.6, 585], [643.6, 520], [638, 488], [637.5, 455], [641, 420], [641, 392], [636.8, 372], [637, 345], [640, 301], [596, 300]], entra: [560, 760], sale: [596, 300], ancho: 0.8 },
  { id: 4, nombre: 'Lote Norte', pts: [[0, 640], [0.5, 678], [7, 702], [44, 742], [70, 758], [92, 760]], entra: [0, 640], sale: [92, 760], ancho: 1.5 },
  { id: 5, nombre: 'Lote de Carga', pts: [[560, 300], [512, 300], [488, 297], [444, 254], [424, 236], [420, 212]], entra: [560, 300], sale: [420, 212], ancho: 1.5 },
];
