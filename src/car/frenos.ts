import { BufferAttribute, BufferGeometry } from 'three';

/** Disco y caliper a escala del rin (radio del rin = 1, cara exterior hacia +x). Solo apariencia: el frenado es igual con todos. */
const geo = (p: number[], c: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals(); return g; };
type P3 = [number, number, number];
const T = { ventilado: { cara: 0.3, filo: 0.16, campana: [0.1, 0.1, 0.11] as P3 }, perforado: { cara: 0.35, filo: 0.18, campana: [0.75, 0.52, 0.16] as P3 }, ceramico: { cara: 0.085, filo: 0.05, campana: [0.62, 0.63, 0.68] as P3 } };
const hechos = new Map<string, BufferGeometry>();
export function discoFreno(tipo: string): BufferGeometry {
  let g = hechos.get(tipo); if (g) return g; const t = T[tipo as 'ventilado'] ?? T.ventilado, p: number[] = [], c: number[] = [], n = 36, X = 0.022, pt = (r: number, a: number, x: number): P3 => [x, Math.sin(a) * r, Math.cos(a) * r], q = (A: P3, B: P3, C: P3, D: P3, k: P3) => { p.push(...A, ...B, ...C, ...A, ...C, ...D); for (let i = 0; i < 6; i++) c.push(...k); }, gris = (v: number): P3 => [v, v, v * 1.04];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, v = t.cara * (i % 2 ? 1 : 0.93); q(pt(0.36, b, X), pt(0.36, a, X), pt(0.56, a, X), pt(0.56, b, X), gris(v)); q(pt(0.56, b, X), pt(0.56, a, X), pt(0.76, a, X), pt(0.76, b, X), gris(v * 1.07));
    q(pt(0.76, b, X), pt(0.76, a, X), pt(0.76, a, -X), pt(0.76, b, -X), gris(i % 2 ? t.filo : t.filo * 0.35)); // filo con ventilas
    const k = (i % 2 ? 1 : 0.8), h: P3 = [t.campana[0] * k, t.campana[1] * k, t.campana[2] * k]; q(pt(0.28, b, X + 0.03), pt(0.28, a, X + 0.03), pt(0.37, a, X + 0.001), pt(0.37, b, X + 0.001), h); q(pt(0.05, b, X + 0.032), pt(0.05, a, X + 0.032), pt(0.28, a, X + 0.03), pt(0.28, b, X + 0.03), h);
  }
  const hoyo = (r: number, a: number, s: number, k: number) => { const y = Math.sin(a) * r, z = Math.cos(a) * r, x = X + 0.002; q([x, y - s, z], [x, y, z + s], [x, y + s, z], [x, y, z - s], gris(k)); };
  if (tipo === 'perforado') for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; hoyo(0.45 + (i % 3) * 0.02, a, 0.017, 0.03); hoyo(0.56 + (i % 3) * 0.02, a + 0.09, 0.017, 0.03); hoyo(0.66 + (i % 3) * 0.02, a + 0.18, 0.017, 0.03); }
  if (tipo === 'ceramico') { for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; hoyo(0.5, a, 0.014, 0.01); hoyo(0.62, a + 0.1, 0.014, 0.01); hoyo(0.7, a + 0.2, 0.012, 0.01); } for (let i = 0; i < 10; i++) hoyo(0.33, (i / 10) * Math.PI * 2, 0.02, 0.8); }
  g = geo(p, c); hechos.set(tipo, g); return g;
}
/** Pinza que abraza el disco. Blanco = toma el color elegido; con franja clara y tornillos. */
export function caliper(): BufferGeometry {
  let g = hechos.get('caliper'); if (g) return g; const p: number[] = [], c: number[] = [], n = 8, a0 = 0.18, a1 = 1.4, pt = (r: number, a: number, x: number): P3 => [x, Math.sin(a) * r, Math.cos(a) * r], q = (A: P3, B: P3, C: P3, D: P3, k: number) => { p.push(...A, ...B, ...C, ...A, ...C, ...D); for (let i = 0; i < 6; i++) c.push(k, k, k); };
  const ri = (u: number) => 0.47 + 0.05 * Math.abs(u * 2 - 1) ** 3, re = (u: number) => 0.87 - 0.07 * Math.abs(u * 2 - 1) ** 3, X = 0.062, B = -0.05;
  for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, a = a0 + (a1 - a0) * u, b = a0 + (a1 - a0) * v, m = (w: number) => (ri(w) + re(w)) / 2; q(pt(ri(v), b, X), pt(ri(u), a, X), pt(m(u), a, X + 0.014), pt(m(v), b, X + 0.014), 0.92); q(pt(m(v), b, X + 0.014), pt(m(u), a, X + 0.014), pt(re(u), a, X), pt(re(v), b, X), 1); q(pt(re(v), b, X), pt(re(u), a, X), pt(re(u), a, B), pt(re(v), b, B), 0.8); q(pt(ri(u), a, X), pt(ri(v), b, X), pt(ri(v), b, B), pt(ri(u), a, B), 0.5); }
  for (const u of [0, 1]) { const a = a0 + (a1 - a0) * u; q(pt(ri(u), a, B), pt(re(u), a, B), pt(re(u), a, X), pt(ri(u), a, X), 0.65); }
  const tor = (r: number, a: number, s: number) => { const y = Math.sin(a) * r, z = Math.cos(a) * r, x = X + 0.017; q([x, y - s, z], [x, y, z + s], [x, y + s, z], [x, y, z - s], 0.12); }; for (const k of [0.16, 0.38, 0.62, 0.84]) tor(0.67, a0 + (a1 - a0) * k, 0.036);
  g = geo(p, c); hechos.set('caliper', g); return g;
}
