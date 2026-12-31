/** Fantasma: posición a 10 Hz comprimida en enteros. */
export interface Fantasma { t: number; hz: number; q: number[]; nombre?: string }
export class Grabadora {
  q: number[] = []; private n = 0;
  graba(t: number, x: number, y: number, z: number, yaw: number) { while (t * 10 >= this.n) { this.q.push(Math.round(x * 20), Math.round(y * 20), Math.round(z * 20), Math.round(yaw * 200)); this.n++; } }
  fin(t: number): Fantasma { return { t, hz: 10, q: this.q }; }
}
export function enFantasma(g: Fantasma, t: number) {
  const n = g.q.length / 4 - 1, k = Math.max(0, Math.min(n - 0.001, t * g.hz)), i = Math.floor(k), f = k - i, a = i * 4, b = Math.min(n, i + 1) * 4, L = (o: number, s: number) => (g.q[a + o] + (g.q[b + o] - g.q[a + o]) * f) / s;
  let y0 = g.q[a + 3] / 200, y1 = g.q[b + 3] / 200; if (y1 - y0 > Math.PI) y1 -= 2 * Math.PI; if (y1 - y0 < -Math.PI) y1 += 2 * Math.PI;
  const x = L(0, 20), z = L(2, 20), v = Math.hypot(g.q[b] - g.q[a], g.q[b + 2] - g.q[a + 2]) / 20 * g.hz; return { x, y: L(1, 20), z, yaw: y0 + (y1 - y0) * f, v, fin: t * g.hz >= n };
}
