import { mulberry32, range } from '../game/rng';
import { Camino } from './types';

/**
 * El Nudo: avenida de doble sentido que se enreda consigo misma. Pasa por abajo de un puente, da la vuelta,
 * sube y cruza por arriba de donde venía. Se describe como en topografía: largo, giro y altura al final.
 */
const SEG: [largo: number, giro: number, alto: number][] = [
  [250, 0, 0], [60, -25, 0], [250, 205, 6.8], [60, 0, 7], [75, 70, 7], [150, 0, 7], [130, -15, 0], [170, -95, 0], [90, 0, 0], [150, 110, 0], [110, -60, 0], [260, 0, 0],
  [210, -190, 0], [70, 0, 0], [130, 75, 2], [90, 0, 6.9], [110, -20, 7], [120, 0, 6.9], [140, -70, 0], [110, 60, 0], [150, -85, 0], [260, 0, 0],
];
/** Medio ancho de asfalto y distancia del centro a la pared: con banqueta en la calle, sin ella en el puente. */
export const NUDO = { ROAD: 8.4, CALLE: 11.2, PUENTE: 9.1, PASO: 2, S0: 40, FIN: 3046 } as const;

export function traza(seg: [number, number, number][], paso: number, x = 0, z = 0, a = 0, H = 15): Camino {
  const K: number[] = [], Y: [number, number][] = [[0, seg[0][2]]]; let s = 0; for (const [l, g, y] of seg) { for (let i = 0; i < l; i++) K.push((g * Math.PI) / 180 / l); s += l; Y.push([s, y]); }
  const pre = [0], n = K.length, pts: { x: number; y: number; z: number }[] = []; for (const k of K) pre.push(pre[pre.length - 1] + k); let q = 0;
  for (let i = 0; i < n; i++) { // la curvatura entra y sale poco a poco: nadie da un volantazo
    if (i % paso === 0) { while (Y[q + 1][0] < i) q++; const [s0, y0] = Y[q], [s1, y1] = Y[q + 1], t = (i - s0) / (s1 - s0); pts.push({ x, z, y: y0 + (y1 - y0) * t * t * (3 - 2 * t) }); }
    const p = Math.max(0, i - H), u = Math.min(n, i + H); a += (pre[u] - pre[p]) / (u - p); x += Math.sin(a); z += Math.cos(a);
  }
  return new Camino(paso, pts);
}
export const caminoNudo = (() => { let c: Camino | null = null; return () => (c ??= traza(SEG, NUDO.PASO)); })();
/** Calles ajenas a la carrera, con su propio tráfico: una autopista que pasa por arriba y una calle que pasa por abajo del puente. */
export interface Cruce { camino: Camino; alto: boolean }
export const cruces = (() => {
  let c: Cruce[] | null = null; return () => (c ??= [[1560, 7.4, 230], [2440, 0, 210]].map(([s, y, l]) => { const m = caminoNudo().en(s), a = m.yaw + Math.PI / 2 + (y ? 0.12 : -0.1); return { alto: y > 0, camino: traza([[l * 2, 0, y]], NUDO.PASO, m.x - Math.sin(a) * l, m.z - Math.cos(a) * l, a) }; }));
})();
/** Pared a cada lado según la altura del camino. */
export const pared = (y: number) => NUDO.CALLE + (NUDO.PUENTE - NUDO.CALLE) * Math.min(1, Math.max(0, (y - 0.25) / 0.6));

const REJ = 24;
/** ¿Qué tan cerca pasa otra calle de este punto? `s` y `salto` ignoran el tramo propio; `max` filtra por altura. */
export const cercaOtra = (() => {
  let m: Map<string, { x: number; y: number; z: number; s: number }[]> | null = null;
  return (x: number, z: number, s = -1e9, salto = 90, max = 1e9): number => {
    if (!m) { m = new Map(); const pon = (c: Camino, id: number) => { for (let i = 0; i < c.n; i++) { const k = `${Math.floor(c.X[i] / REJ)},${Math.floor(c.Z[i] / REJ)}`; (m!.get(k) ?? m!.set(k, []).get(k)!).push({ x: c.X[i], y: c.Y[i], z: c.Z[i], s: id < 0 ? i * c.paso : -1e6 * (id + 1) }); } }; pon(caminoNudo(), -1); cruces().forEach((c, i) => pon(c.camino, i)); }
    let d = 1e9; const a = Math.floor(x / REJ), b = Math.floor(z / REJ); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const p of m.get(`${a + i},${b + j}`) ?? []) if (Math.abs(p.s - s) > salto && p.y < max) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(d);
  };
})();

export interface Mueble { x: number; y: number; z: number; yaw: number; s: number; lado: 1 | -1; tipo: 'farola' | 'palma' | 'bolardo' | 'contenedor'; l: number; w: number; h: number; v: number }
/** Lo que está parado en la banqueta. Todo es sólido, así que se define aquí y no en el dibujo. */
export const muebles = (() => {
  let o: Mueble[] | null = null; return () => { if (o) return o; o = []; const c = caminoNudo(), r = mulberry32(909);
    const pon = (s: number, lado: 1 | -1, d: number, tipo: Mueble['tipo'], l: number, w: number, h: number) => { const m = c.en(s, lado * d); o!.push({ x: m.x, y: m.y, z: m.z, yaw: m.yaw, s, lado, tipo, l, w, h, v: r() }); };
    for (let s = 12, k = 0; s < c.largo - 8; s += 15, k++) { const lado = k % 2 ? 1 : -1, m = c.en(s), alto = m.y > 0.5, techo = cercaOtra(m.x, m.z, s, 90) < 17; if (!techo && (alto || k % 2 === (Math.floor(k / 2) % 2))) pon(s, lado as 1, alto ? NUDO.PUENTE + 0.2 : NUDO.ROAD + 0.8, 'farola', 0.16, 0.16, 7); if (alto || techo) continue;
      const q = -lado as 1 | -1, t = r(); if (t < 0.4) pon(s + range(r, -2, 2), q, NUDO.ROAD + 0.95, 'palma', 0.2, 0.2, 8); else if (t < 0.62) pon(s, q, NUDO.ROAD + 1.9, 'contenedor', 1.15, 0.68, 1.4); else if (t < 0.85) { pon(s, q, NUDO.ROAD + 0.6, 'bolardo', 0.14, 0.14, 0.95); pon(s + 2.4, q, NUDO.ROAD + 0.6, 'bolardo', 0.14, 0.14, 0.95); } }
    return o; };
})();
/** Bahía de reparación, en el carril de la derecha. */
export const PITS_NUDO = { s: 1196, l: 13, d0: 4.3, d1: 8.3 };
