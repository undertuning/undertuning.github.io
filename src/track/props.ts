import { L, MeshBuilder, RGB, V3, hex, mul } from '../game/meshbuilder';

/** Utilería low-poly. Todas las funciones dibujan alrededor del origen; quien llama coloca con place(). */
export function contenedor(b: MeshBuilder, v: number) {
  const c = v < 0.55 ? hex(0x2f6a4a) : v < 0.8 ? hex(0x35507a) : hex(0x5a4a3c), d = mul(c, 0.72), K = hex(0x23212b);
  // ancho en z (l) 2.3, fondo en x (w) 1.4
  const A: [number, number][] = [[-0.62, 0.18], [0.62, 0.18], [0.7, 1.02], [-0.7, 1.3]];
  for (const s of [1, -1]) { const z = 1.12 * s, P = A.map(([x, y]): V3 => [x, y, z]); if (s > 0) { b.tri(P[0], P[1], P[2], c); b.tri(P[0], P[2], P[3], c); } else { b.tri(P[1], P[0], P[3], c); b.tri(P[1], P[3], P[2], c); } }
  b.quad([0.62, 0.18, 1.12], [0.62, 0.18, -1.12], [0.7, 1.02, -1.12], [0.7, 1.02, 1.12], c); b.quad([-0.62, 0.18, -1.12], [-0.62, 0.18, 1.12], [-0.7, 1.3, 1.12], [-0.7, 1.3, -1.12], c);
  for (const z of [-0.75, 0, 0.75]) b.box(0.69, 0.6, z, 0.07, 0.8, 0.09, d); b.box(0.7, 0.98, 0, 0.1, 0.09, 2.3, d); b.box(0.74, 0.6, 0.98, 0.1, 0.12, 0.3, d); b.box(0.74, 0.6, -0.98, 0.1, 0.12, 0.3, d);
  b.quad([0.78, 1.05, 1.18], [0.78, 1.05, -1.18], [-0.74, 1.36, -1.18], [-0.74, 1.36, 1.18], K); b.quad([0.78, 0.99, 1.18], [0.78, 0.99, -1.18], [0.78, 1.05, -1.18], [0.78, 1.05, 1.18], K);
  for (let k = 0; k < 7; k++) { const z = -1 + k * 0.33; b.bar([0.74, 1.085, z], [-0.7, 1.385, z], 0.07, hex(0x33303c)); }
  b.quad([0.735, 0.68, 0.35], [0.735, 0.68, 0.1], [0.745, 0.88, 0.1], [0.745, 0.88, 0.35], hex(0xe0a83a)); for (const x of [-0.5, 0.5]) for (const z of [-0.95, 0.95]) b.box(x, 0.09, z, 0.1, 0.18, 0.16, K);
}
export function cajaMadera(b: MeshBuilder, s = 1.4) {
  const c = hex(0x9a6f42), d = hex(0x6e4c2c), h = s / 2; b.box(0, h, 0, s * 0.94, s * 0.94, s * 0.94, c, L.WOOD, { scale: 1.6 });
  for (const q of [h * 0.97, -h * 0.97]) { for (const y of [0.1, s - 0.1]) { b.box(0, y, q, s, 0.16, 0.07, d); b.box(q, y, 0, 0.07, 0.16, s, d); } for (const x of [-h + 0.08, h - 0.08]) { b.box(x, h, q, 0.16, s, 0.07, d); b.box(q, h, x, 0.07, s, 0.16, d); } b.bar([-h + 0.1, 0.15, q], [h - 0.1, s - 0.15, q], 0.14, d); }
}
export function conteinerMar(b: MeshBuilder, v: number, l: number, w: number, h: number) {
  const c = hex([0xa8402e, 0x2c5f8a, 0x3a7a5a, 0xb07a2c, 0x7a4a8a][Math.floor(v * 5) % 5]), y0 = 0.05;
  b.panel([w, y0, l], [0, 0, -2 * l], [0, h, 0], c, L.PLAIN, 6, 2, 3); b.panel([-w, y0, -l], [0, 0, 2 * l], [0, h, 0], c, L.PLAIN, 6, 2, 3); b.panel([-w, y0, l], [2 * w, 0, 0], [0, h, 0], c, L.PLAIN, 1, 2, 3); b.panel([w, y0, -l], [-2 * w, 0, 0], [0, h, 0], c, L.PLAIN, 1, 2, 3); b.quad([-w, y0 + h, l], [w, y0 + h, l], [w, y0 + h, -l], [-w, y0 + h, -l], mul(c, 0.8));
  for (let k = 0; k < 18; k++) { const z = -l + 0.35 + (k * (2 * l - 0.7)) / 17; for (const s of [1, -1]) b.box(s * (w + 0.02), y0 + h / 2, z, 0.07, h - 0.3, 0.16, mul(c, 0.84), 0, { noBottom: true }); }
  for (const z of [l, -l]) { b.box(0, h * 0.5, z, 0.06, h * 0.92, 0.1, mul(c, 0.6)); for (const x of [-0.8, -0.35, 0.35, 0.8]) b.box(x * w, h * 0.5, z, 0.05, h * 0.85, 0.12, hex(0x8b8a92)); for (const s of [1, -1]) b.box(s * w, h / 2 + 0.05, z, 0.16, h, 0.16, mul(c, 0.7)); }
}
export function rampaMadera(b: MeshBuilder, l: number, w: number, h: number) {
  const n = 7, W = hex(0xa87444), D = hex(0x6a4a2e), z0 = -l / 2, z1 = l / 2, Y = (z: number) => ((z - z0) / l) * h;
  for (let k = 0; k < n; k++) { const x0 = -w / 2 + 0.22 + (k * (w - 0.44)) / n, x1 = x0 + (w - 0.44) / n - 0.035, e = (k * 37 % 5) * 0.05, a = z0 - e + 0.05, c = z1 + ((k * 53) % 7) * 0.035, col = mul(W, 0.84 + ((k * 29) % 7) * 0.045); b.quad([x1, Y(a) + 0.03, a], [x0, Y(a) + 0.03, a], [x0, Y(c) + 0.06, c], [x1, Y(c) + 0.06, c], col, L.WOOD, 1, 1); b.quad([x0, Y(c) - 0.05, c], [x1, Y(c) - 0.05, c], [x1, Y(c) + 0.06, c], [x0, Y(c) + 0.06, c], mul(col, 0.7)); }
  for (const s of [1, -1]) { // cantos con franjas de peligro
    const x = s * (w / 2 - 0.1), m = 12; for (let k = 0; k < m; k++) { const a = z0 + (k * l) / m, c = z0 + ((k + 1) * l) / m, col: RGB = k % 2 ? [1, 0.72, 0.14] : [0.15, 0.13, 0.17], X0 = x - 0.12, X1 = x + 0.12; b.quad([X1, Y(a) + 0.09, a], [X0, Y(a) + 0.09, a], [X0, Y(c) + 0.09, c], [X1, Y(c) + 0.09, c], col); const X = s > 0 ? X1 : X0; if (s > 0) b.quad([X, Y(c) - 0.13, c], [X, Y(a) - 0.13, a], [X, Y(a) + 0.09, a], [X, Y(c) + 0.09, c], col); else b.quad([X, Y(a) - 0.13, a], [X, Y(c) - 0.13, c], [X, Y(c) + 0.09, c], [X, Y(a) + 0.09, a], col); }
    for (const f of [0.55, 0.95]) { const z = z0 + l * f; b.box(x * 0.9, (Y(z) - 0.1) / 2, z, 0.2, Y(z) - 0.1, 0.2, D, L.WOOD); } b.bar([x * 0.9, 0.1, z1 - 0.1], [x * 0.9, Y(z0 + l * 0.55) - 0.15, z0 + l * 0.55], 0.14, D); b.bar([x * 0.9, 0.08, z0 + l * 0.3], [x * 0.9, 0.08, z1], 0.16, D);
  }
  b.bar([-w / 2 + 0.2, h * 0.75, z1 - 0.1], [w / 2 - 0.2, h * 0.75, z1 - 0.1], 0.16, D);
}
export function palmera(b: MeshBuilder, v: number) {
  let p: V3 = [0, 0, 0]; const lx = (v - 0.5) * 0.35, T = hex(0x7a5a44); for (let k = 0; k < 6; k++) { const q: V3 = [lx * (k + 1) * 0.5, (k + 1) * 1.35, 0.1 * Math.sin(k)]; b.bar(p, q, 0.42 - k * 0.03, k % 2 ? T : mul(T, 0.85), 0, 0.34 - k * 0.03, 6); p = q; }
  for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283 + v * 6, c = Math.cos(a), s = Math.sin(a), G = hex(k % 2 ? 0x3f8a4a : 0x2f7044), len = 2.5 + (k % 3) * 0.3, m: V3 = [p[0] + c * len * 0.5, p[1] + 0.55, p[2] + s * len * 0.5], e: V3 = [p[0] + c * len, p[1] - 0.75 - (k % 2) * 0.5, p[2] + s * len], w = 0.42, r = (o: V3, q: number, dy = -0.16): V3 => [o[0] - s * q, o[1] + dy, o[2] + c * q];
    for (const f of [1, -1]) { const A = r(m, w * f), B = r(p, 0.1 * f, 0); if (f > 0) { b.quad(p, B, A, m, G); b.tri(m, A, e, mul(G, 1.12)); b.quad(m, A, B, p, mul(G, 0.8)); b.tri(e, A, m, mul(G, 0.8)); } else { b.quad(m, A, B, p, G); b.tri(e, A, m, mul(G, 1.12)); b.quad(p, B, A, m, mul(G, 0.8)); b.tri(m, A, e, mul(G, 0.8)); } } }
}
/** Cerezo en flor, de bolas facetadas. Ocupa lo mismo que la palmera. */
export function cerezo(b: MeshBuilder, v: number) {
  const T = hex(0x4a3236), a = v * 6.283, c = Math.cos(a), s = Math.sin(a), k: V3 = [c * 0.25, 2.1, s * 0.25]; b.bar([0, -0.1, 0], k, 0.34, T, 0, 0.26, 6); const R: V3[] = [[c * 1.3, 3.7, s * 1.3], [-c * 1.2 - s * 0.5, 3.9, -s * 1.2 + c * 0.5], [s * 0.9, 4.6, -c * 0.9]]; for (const p of R) b.bar(k, p, 0.17, T, 0, 0.1, 5);
  const C = [hex(0xf2a3c0), hex(0xe88bb0), hex(0xf7bcd0), hex(0xd97aa2)]; R.forEach((p, i) => { b.blob(p[0] * 1.15, p[1] + 0.35, p[2] * 1.15, 1.35 - i * 0.12, 0.95, 1.3, C[i], 3 + i * 7 + Math.floor(v * 50), 0.24); b.blob(p[0] * 0.5 + s * 0.8, p[1] + 0.95, p[2] * 0.5 + c * 0.8, 0.95, 0.72, 0.95, C[(i + 2) % 4], 11 + i * 5, 0.25); });
}
/** Torii sobre la calle: W = medio ancho entre postes, H = alto. Centrado, cruza en x. */
export function torii(b: MeshBuilder, W: number, H: number) {
  const R = hex(0xd6412a), K = hex(0x2a2028); for (const e of [1, -1]) { b.cyl(e * W, -0.3, 0, 0.62, 0.55, 0.9, 10, K); b.bar([e * W, 0.5, 0], [e * W * 0.975, H - 0.4, 0], 0.84, R, 0, 0.7, 10); }
  b.box(0, H - 1.75, 0, 2 * W + 1.7, 0.5, 0.42, R); b.box(0, H - 1, 0, 1.15, 1, 0.3, K); b.box(0, H - 1, 0.17, 0.9, 0.78, 0.04, hex(0xe8b23c)); b.box(0, H - 1, -0.17, 0.9, 0.78, 0.04, hex(0xe8b23c));
  const n = 10, X = (i: number) => (i / n - 0.5) * 2 * (W + 1.5), Y = (i: number) => H + 0.55 * (2 * i / n - 1) ** 4; for (let i = 0; i < n; i++) { b.bar([X(i), Y(i) - 0.28, 0], [X(i + 1), Y(i + 1) - 0.28, 0], 0.62, R, 0, 0.62, 4); b.bar([X(i), Y(i) + 0.12, 0], [X(i + 1), Y(i + 1) + 0.12, 0], 0.88, K, 0, 0.88, 4); }
}
export function bolardo(b: MeshBuilder) { b.cyl(0, 0, 0, 0.14, 0.13, 0.95, 8, hex(0x2b2933)); b.cyl(0, 0.68, 0, 0.145, 0.145, 0.13, 8, hex(0xf0a020), 0, null); }

/** Basura ligera: se dibuja instanciada y sale volando al pegarle. */
export const BASURAS: Record<string, (b: MeshBuilder) => void> = {
  bolsa: (b) => { b.blob(0, 0.34, 0, 0.42, 0.36, 0.4, hex(0x2e2b38), 3, 0.2); b.cyl(0, 0.62, 0, 0.09, 0.15, 0.16, 5, hex(0x3a3746)); b.blob(0.42, 0.22, 0.25, 0.28, 0.24, 0.28, hex(0x292633), 7, 0.2); },
  carton: (b) => { const c = hex(0xb07a48), s = 0.62; b.box(0, s / 2, 0, s, s, s * 0.9, c, 0, { top: hex(0x5a3c24) }); b.quad([s / 2, s, 0.28], [s / 2, s, -0.28], [s / 2 + 0.24, s + 0.14, -0.28], [s / 2 + 0.24, s + 0.14, 0.28], mul(c, 1.1)); b.quad([s / 2 + 0.24, s + 0.14, 0.28], [s / 2 + 0.24, s + 0.14, -0.28], [s / 2, s, -0.28], [s / 2, s, 0.28], mul(c, 0.8)); b.quad([-s / 2 - 0.22, s + 0.16, 0.28], [-s / 2, s, 0.28], [-s / 2, s, -0.28], [-s / 2 - 0.22, s + 0.16, -0.28], mul(c, 1.1)); b.quad([-0.05, 0.1, 0.285], [0.05, 0.1, 0.285], [0.05, s, 0.285], [-0.05, s, 0.285], mul(c, 1.25)); },
  cono: (b) => { b.box(0, 0.03, 0, 0.46, 0.06, 0.46, hex(0xe0601c)); b.cyl(0, 0.05, 0, 0.17, 0.115, 0.25, 8, hex(0xff6a1c), 0, null); b.cyl(0, 0.3, 0, 0.115, 0.075, 0.16, 8, hex(0xf4f0ea), 0, null); b.cyl(0, 0.46, 0, 0.075, 0.03, 0.22, 8, hex(0xff6a1c)); },
  bote: (b) => { b.cyl(0, 0, 0, 0.3, 0.36, 0.85, 9, hex(0x7f7f8c)); b.cyl(0, 0.83, 0, 0.39, 0.37, 0.07, 9, hex(0x9a9aa8)); b.cyl(0, 0.9, 0, 0.3, 0.1, 0.09, 9, hex(0x8b8b98)); for (const y of [0.25, 0.55]) b.cyl(0, y, 0, 0.345, 0.35, 0.05, 9, hex(0x5f5f6c), 0, null); },
  papel: (b) => { for (let k = 0; k < 4; k++) { const a = k * 1.7, x = Math.cos(a) * 0.4 * k * 0.5, z = Math.sin(a) * 0.35 * k * 0.5, q = 0.17; b.tri([x - q, 0.03, z + q], [x + q, 0.05, z + q * 0.6], [x + q * 0.7, 0.09, z - q], hex(0xe8e2dc)); b.tri([x - q, 0.03, z + q], [x + q * 0.7, 0.09, z - q], [x - q, 0.04, z - q * 0.8], hex(0xcfc6c4)); } },
};
