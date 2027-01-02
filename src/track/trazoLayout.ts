import { mulberry32, range, smooth } from '../game/rng';
import { traza } from './nudoLayout';
import type { Camino, TrackId } from './types';

/**
 * Pistas descritas por tramos: [largo, giro en grados (+ izquierda), altura al final, zona]. Cada zona dice qué tan ancha es la
 * calle y dónde está la pared; de ahí salen el piso, el choque y el dibujo.
 */
export type Zona = 'azotea' | 'espiral' | 'rampa' | 'bulevar' | 'calle' | 'playa' | 'monte';
export type Seg = [largo: number, giro: number, alto: number, zona?: Zona];
/** Medio ancho de rodada y distancia del centro a la pared. */
export const ANCHO: Record<Zona, [number, number]> = { azotea: [8.8, 9.6], espiral: [5.8, 6.3], rampa: [5.6, 6.1], bulevar: [8.4, 12.4], calle: [7.6, 9.8], playa: [11.5, 14.5], monte: [6.6, 9.4] };
export const GARAJE: Zona[] = ['azotea', 'espiral', 'rampa'];
/** Alto de cada piso del estacionamiento. */
export const PISO = 4.6;
const F = PISO;
const COSTA: Seg[] = [[60, 0, 6 * F, 'azotea'], [30, 0, 6 * F], [321, 1080, 3 * F, 'espiral'], [20, 0, 3 * F], [60, 0, 2 * F, 'rampa'], [34, 180, 2 * F], [60, 0, F], [34, 180, F], [60, 0, 0], [60, 0, 0],
  [200, 0, 0, 'bulevar'], [120, -35, 0], [160, 0, 0], [130, 50, 0], [180, 0, 0], [110, -25, 0], [150, 0, 0], [60, -90, 0, 'calle'], [70, 0, 0], [50, 80, 0], [220, 0, 0, 'playa'], [140, -22, 0], [160, 18, 0], [260, 0, 0], [120, 25, 0], [180, 0, 0]];
const SIERRA: Seg[] = [[300, 0, 0, 'monte'], [90, -60, 0], [60, 0, 1], [80, 75, 3], [50, 0, 5], [70, -80, 8], [120, 0, 14], [140, 100, 20], [90, -40, 25], [200, 0, 30], [110, -130, 34], [60, 0, 37], [100, 120, 42], [70, 0, 45], [90, -95, 50], [260, 15, 62],
  [120, -70, 66], [100, 40, 66], [150, -30, 60], [80, 0, 54], [130, 95, 48], [60, 0, 46], [70, -150, 44], [120, 0, 38], [70, 140, 34], [110, -30, 30], [180, -60, 22], [140, 70, 16], [90, -40, 14], [80, 0, 17], [130, -200, 18], [100, 30, 22], [160, 60, 30],
  [90, -70, 34], [120, 50, 40], [100, 0, 46], [140, 35, 50], [60, 0, 50], [100, -60, 44], [120, 75, 36], [160, -35, 26], [110, -45, 20], [100, 62, 12], [120, -12, 6], [100, 25, 3], [620, 0, 0]];
export interface Plan { id: TrackId; nombre: string; seg: Seg[]; S0: number; FIN: number; /** Metros que tarda en entrar cada curva. */ H: number; /** Tramo con tráfico, en m del camino. */ trafico: [number, number] | null; pits: { s: number; l: number; d0: number; d1: number }; /** Cuánto se inclina la calle en las curvas. */ peralte: number }
const en = (S: Seg[], i: number) => S.slice(0, i).reduce((a, q) => a + q[0], 0);
export const PLANES: Record<'costa' | 'sierra', Plan> = {
  costa: { id: 'costa', nombre: 'Costa Neón', seg: COSTA, S0: 16, FIN: 2985, H: 8, trafico: [en(COSTA, 10) + 40, en(COSTA, 17) - 20], pits: { s: 1190, l: 13, d0: 4.3, d1: 8.3 }, peralte: 1.7 },
  sierra: { id: 'sierra', nombre: 'Sierra Colmillo', seg: SIERRA, S0: 30, FIN: 5660, H: 15, trafico: null, pits: { s: 2290, l: 14, d0: 2.6, d1: 6.4 }, peralte: 6.5 },
};
export interface Trazo { plan: Plan; camino: Camino; zona: Zona[]; road: Float32Array; pared: Float32Array }
const hechos = new Map<string, Trazo>();
/** Camino y anchos por muestra; el ancho cambia poco a poco entre una zona y otra. */
export function trazo(id: 'costa' | 'sierra'): Trazo {
  const h = hechos.get(id); if (h) return h; const plan = PLANES[id], camino = traza(plan.seg as [number, number, number][], 2, 0, 0, 0, plan.H), n = camino.n, zona: Zona[] = [], R = new Float32Array(n), W = new Float32Array(n); let q = 0, fin = plan.seg[0][0], z: Zona = plan.seg[0][3]!;
  for (let i = 0; i < n; i++) { while (i * 2 >= fin && q < plan.seg.length - 1) { q++; fin += plan.seg[q][0]; z = plan.seg[q][3] ?? z; } zona.push(z); }
  for (let i = 0; i < n; i++) { let a = 0, b = 0, k = 0; for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) { a += ANCHO[zona[j]][0]; b += ANCHO[zona[j]][1]; k++; } R[i] = a / k; W[i] = b / k; }
  const t = { plan, camino, zona, road: R, pared: W }; hechos.set(id, t); return t;
}

export type TipoM = 'farola' | 'palma' | 'sombrilla' | 'bolardo' | 'contenedor' | 'valla' | 'llantas' | 'torre';
export interface MuebleT { x: number; y: number; z: number; yaw: number; s: number; lado: 1 | -1; tipo: TipoM; l: number; w: number; h: number; v: number }
const LM = new Map<string, MuebleT[]>();
/** Lo que está parado junto a la calle. Todo es sólido o cede al golpe, así que se define aquí y no en el dibujo. */
export function mueblesT(id: 'costa' | 'sierra'): MuebleT[] {
  const h = LM.get(id); if (h) return h; const t = trazo(id), c = t.camino, r = mulberry32(id === 'costa' ? 305 : 911), o: MuebleT[] = [], pon = (s: number, lado: 1 | -1, d: number, tipo: TipoM, l: number, w: number, alto: number) => { const m = c.en(s, lado * d); o.push({ x: m.x, y: m.y, z: m.z, yaw: m.yaw, s, lado, tipo, l, w, h: alto, v: r() }); };
  for (let s = 10, k = 0; s < c.largo - 8; s += 13, k++) {
    const i = Math.floor(s / 2), z = t.zona[i], R = t.road[i], lado = k % 2 ? 1 : -1;
    if (z === 'bulevar' || z === 'calle') { if (k % 3 === 0) { pon(s, lado as 1, R + 0.9, 'farola', 0.16, 0.16, 7); } else if (k % 3 === 1) { for (const e of [1, -1] as const) pon(s, e, R + 1.1, 'palma', 0.24, 0.24, 9); } else { const q = r(); if (q < 0.34) pon(s, lado as 1, R + 2, 'contenedor', 1.15, 0.68, 1.4); else if (q < 0.7) { pon(s, lado as 1, R + 0.6, 'bolardo', 0.14, 0.14, 0.95); pon(s + 2.4, lado as 1, R + 0.6, 'bolardo', 0.14, 0.14, 0.95); } } }
    if (z === 'playa') { if (k % 2) pon(s + range(r, -3, 3), -1, range(r, 9.4, 12.6), 'sombrilla', 1, 1, 2.3); if (k % 3 === 0) pon(s + range(r, -3, 3), 1, range(r, 9.6, 12.4), 'sombrilla', 1, 1, 2.3); if (k % 4 === 0) pon(s, -1, 13.7, 'palma', 0.24, 0.24, 9); if (k % 4 === 2) pon(s, -1, 13.9, 'farola', 0.16, 0.16, 7); if (k % 22 === 11) pon(s, -1, 12.4, 'torre', 1.5, 1.5, 4); }
    if (z === 'monte') { const q = Math.abs(c.curva(s + 8)); if (q > 0.012) { const e = c.curva(s + 8) > 0 ? 1 : -1; pon(s, e as 1, 8.6, 'llantas', 1.5, 0.45, 1); } else if (k % 9 === 4) pon(s, lado as 1, 8.5, 'valla', 1.4, 0.2, 1); }
  }
  LM.set(id, o); return o;
}
export const suave = smooth;
