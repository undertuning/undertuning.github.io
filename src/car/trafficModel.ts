import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Material, MeshBasicMaterial, MeshLambertMaterial, Object3D, Vector3 } from 'three';
import { L, MeshBuilder, RGB, V3 } from '../game/meshbuilder';
import { haloMaterial } from '../game/materials';
import type { Tipo, Veh } from '../track/traffic';

const lin = (g: BufferGeometry) => { const C = g.getAttribute('color'), o = new Float32Array(C.count * 3), c = new Color(); for (let i = 0; i < C.count; i++) c.setRGB(C.getX(i), C.getY(i), C.getZ(i)).convertSRGBToLinear().toArray(o, i * 3); g.setAttribute('color', new BufferAttribute(o, 3)); g.computeVertexNormals(); return g; };

/** Perfil de cada vehículo. `st`: z, semiancho, bajo, hombro y canto de la carrocería, de la defensa delantera a la trasera. */
interface Molde {
  st: number[][]; /** Cabina: bajo, alto, parabrisas abajo/arriba, medallón abajo/arriba, semiancho abajo/arriba. */ cab: [number, number, number, number, number, number, number, number];
  /** Hasta qué z hay ventana lateral; de ahí para atrás es lámina. */ vent: number; ejes: [number, number]; R: number; xr: number; faro: [number, number, number]; cala: [number, number, number]; postes: number[];
  /** Caja de carga: z delante, z atrás, semiancho, bajo, alto. */ caja?: number[]; /** Batea abierta: z delante, z atrás, semiancho, borde. */ batea?: number[];
}
const MOLDES: Molde[] = [
  { st: [[2.16, 0.6, 0.3, 0.54, 0.6], [2.06, 0.76, 0.24, 0.6, 0.68], [1.55, 0.85, 0.22, 0.7, 0.79], [0.9, 0.87, 0.22, 0.79, 0.87], [-0.3, 0.87, 0.22, 0.84, 0.92], [-1.45, 0.87, 0.22, 0.86, 0.95], [-2.0, 0.82, 0.26, 0.85, 0.96], [-2.16, 0.7, 0.32, 0.8, 0.9]], cab: [0.9, 1.4, 1.02, 0.28, -1.62, -1.02, 0.78, 0.6], vent: -9, ejes: [1.34, -1.32], R: 0.33, xr: 0.8, faro: [0.58, 0.6, 2.1], cala: [0.58, 0.77, -2.1], postes: [-0.32] },
  { st: [[1.74, 0.56, 0.3, 0.62, 0.7], [1.64, 0.7, 0.24, 0.68, 0.8], [1.2, 0.78, 0.22, 0.8, 0.92], [0.75, 0.79, 0.22, 0.86, 0.98], [-0.4, 0.79, 0.22, 0.88, 1.0], [-1.3, 0.79, 0.24, 0.9, 1.02], [-1.66, 0.72, 0.28, 0.86, 1.0], [-1.74, 0.64, 0.32, 0.82, 0.96]], cab: [0.98, 1.54, 1.05, 0.38, -1.66, -1.4, 0.72, 0.58], vent: -9, ejes: [1.1, -1.12], R: 0.31, xr: 0.73, faro: [0.54, 0.72, 1.66], cala: [0.6, 0.98, -1.68], postes: [-0.38] },
  { st: [[2.42, 0.68, 0.42, 0.74, 0.86], [2.32, 0.82, 0.36, 0.82, 0.96], [1.85, 0.9, 0.34, 0.92, 1.06], [1.05, 0.91, 0.34, 0.96, 1.1], [0, 0.91, 0.34, 0.98, 1.1], [-0.75, 0.91, 0.34, 0.98, 1.1], [-1.7, 0.91, 0.36, 0.98, 1.1], [-2.42, 0.88, 0.42, 0.96, 1.08]], cab: [1.08, 1.72, 1.12, 0.55, -0.72, -0.62, 0.83, 0.68], vent: -9, ejes: [1.56, -1.5], R: 0.39, xr: 0.82, faro: [0.66, 0.8, 2.36], cala: [0.78, 0.86, -2.4], postes: [0.02], batea: [-0.9, -2.3, 0.74, 1.1] },
  { st: [[2.42, 0.66, 0.36, 0.72, 0.84], [2.32, 0.82, 0.3, 0.8, 0.95], [1.9, 0.9, 0.28, 0.92, 1.06], [1.2, 0.92, 0.28, 0.98, 1.1], [0, 0.92, 0.28, 0.98, 1.1], [-1.2, 0.92, 0.28, 0.98, 1.1], [-2.3, 0.92, 0.3, 0.98, 1.1], [-2.44, 0.88, 0.36, 0.96, 1.08]], cab: [1.08, 2.02, 1.86, 1.14, -2.42, -2.34, 0.89, 0.8], vent: 0.35, ejes: [1.55, -1.5], R: 0.35, xr: 0.84, faro: [0.66, 0.78, 2.36], cala: [0.84, 1.02, -2.42], postes: [0.95] },
  { st: [[3.18, 0.86, 0.46, 0.84, 1.0], [3.08, 0.98, 0.42, 0.9, 1.08], [2.4, 1.0, 0.42, 0.94, 1.12], [1.6, 1.0, 0.46, 0.94, 1.12], [1.4, 0.72, 0.56, 0.78, 0.84], [0, 0.72, 0.56, 0.78, 0.84], [-1.8, 0.72, 0.56, 0.78, 0.84], [-3.05, 0.72, 0.56, 0.78, 0.84]], cab: [1.1, 2.12, 3.04, 2.68, 1.6, 1.62, 0.96, 0.88], vent: 1.95, ejes: [2.3, -1.95], R: 0.46, xr: 0.9, faro: [0.74, 0.74, 3.14], cala: [0.82, 0.68, -3.12], postes: [2.0], caja: [1.42, -3.16, 1.08, 0.88, 2.72] },
];

/** Vehículos civiles sin marca: sedán, compacto, camioneta, van y camión. `fino` parte la lámina para que se pueda abollar. */
export function civil(tipo: Tipo, paso = 0.34): { pintura: BufferGeometry; resto: BufferGeometry; luces: BufferGeometry } {
  const K0 = MOLDES[tipo], p = new MeshBuilder(), r = new MeshBuilder(), hb = new MeshBuilder(); p.jitter = 0.035; const W: RGB = [1, 1, 1], K: RGB = [0.07, 0.065, 0.08], GL: RGB = [0.12, 0.12, 0.18];
  const mez = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dis = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // cuadro a-c-d-e partido en celdas de ~`paso` metros, y su espejo
  const Q = (b: MeshBuilder, a: V3, c: V3, d: V3, e: V3, col: RGB, espejo = true) => { const n = Math.max(1, Math.round(Math.max(dis(a, c), dis(e, d)) / paso)), m = Math.max(1, Math.round(Math.max(dis(a, e), dis(c, d)) / paso)), P = (i: number, j: number) => mez(mez(a, c, i / n), mez(e, d, i / n), j / m), f = (v: V3): V3 => [-v[0], v[1], v[2]]; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1); b.quad(A, B, C, D, col); if (espejo) b.quad(f(B), f(A), f(D), f(C), col); } };
  const st = K0.st.map(([z, w, a, b, c]) => ({ z, w, a, b, c })); for (let i = 0; i < st.length - 1; i++) { const a = st[i], b = st[i + 1]; Q(p, [a.w, a.a, a.z], [b.w, b.a, b.z], [b.w, b.b, b.z], [a.w, a.b, a.z], W); Q(p, [a.w, a.b, a.z], [b.w, b.b, b.z], [b.w - 0.08, b.c, b.z], [a.w - 0.08, a.c, a.z], W); Q(p, [0, a.c + 0.03, a.z], [a.w - 0.08, a.c, a.z], [b.w - 0.08, b.c, b.z], [0, b.c + 0.03, b.z], W); }
  const f = st[0], t = st[st.length - 1]; Q(p, [0, f.a, f.z + 0.05], [f.w, f.a, f.z], [f.w, f.b, f.z], [0, f.b, f.z + 0.05], W); Q(p, [0, f.b, f.z + 0.05], [f.w, f.b, f.z], [f.w - 0.08, f.c, f.z], [0, f.c + 0.03, f.z], W); Q(p, [t.w, t.a, t.z], [0, t.a, t.z - 0.05], [0, t.b, t.z - 0.05], [t.w, t.b, t.z], W); Q(p, [t.w, t.b, t.z], [0, t.b, t.z - 0.05], [0, t.c + 0.03, t.z], [t.w - 0.08, t.c, t.z], W);
  // cabina: vidrio adelante y a los lados; en van y camión, lámina de la ventana para atrás
  const [y0, y1, zf, tf, zb, tb, wb, wt] = K0.cab, lam = K0.vent > -9, en = (k: number) => mez([wb, y0, zf - 0.08], [wb, y0, zb], k), en2 = (k: number) => mez([wt, y1, tf], [wt, y1, tb], k), kv = lam ? (zf - 0.08 - K0.vent) / (zf - 0.08 - zb) : 1;
  Q(r, [0, y0 + 0.02, zf], [wb, y0, zf - 0.08], [wt, y1, tf], [0, y1 + 0.03, tf], GL); Q(r, en(0), en(kv), en2(kv), en2(0), GL); if (lam) Q(p, en(kv), en(1), en2(1), en2(kv), W); Q(lam ? p : r, [wb, y0, zb], [0, y0 + 0.03, zb], [0, y1 + 0.03, tb], [wt, y1, tb], lam ? W : GL); Q(p, [0, y1 + 0.035, tf + 0.02], [wt + 0.02, y1 + 0.005, tf + 0.02], [wt + 0.02, y1 + 0.005, tb - 0.02], [0, y1 + 0.035, tb - 0.02], W);
  if (tipo === 3) Q(r, [0.72, y0 + 0.28, zb - 0.03], [0.06, y0 + 0.28, zb - 0.03], [0.06, y1 - 0.14, tb - 0.035], [0.66, y1 - 0.14, tb - 0.035], GL);
  const pal = (z: number, g: number) => { const k = (zf - 0.08 - z) / (zf - 0.08 - zb), A = en(k), B = en2(k); Q(p, [A[0] + 0.006, A[1], A[2] + g], [A[0] + 0.006, A[1], A[2] - g], [B[0] + 0.007, B[1], B[2] - g], [B[0] + 0.007, B[1], B[2] + g], W); }; pal(zf - 0.13, 0.045); for (const z of K0.postes) pal(z, 0.05); if (!lam) pal(zb + 0.1, 0.1);
  for (const s of [1, -1]) { r.box(s * (wb + 0.13), y0 + 0.1, zf - 0.2, 0.18, 0.13, 0.1, K); for (const z of K0.postes) r.box(s * (st[3].w + 0.005), st[3].b + 0.04, z - 0.18, 0.03, 0.03, 0.16, K); }
  if (K0.caja) { const [a, b, w, lo, hi] = K0.caja, B: RGB = [0.97, 0.97, 0.97]; Q(p, [w, lo, a], [w, lo, b], [w, hi, b], [w, hi, a], B); Q(p, [0, lo, a], [w, lo, a], [w, hi, a], [0, hi, a], B); Q(p, [w, lo, b], [0, lo, b], [0, hi, b], [w, hi, b], [0.86, 0.86, 0.88]); Q(p, [0, hi, a], [w, hi, a], [w, hi, b], [0, hi, b], B); r.box(0, (lo + hi) / 2, b - 0.02, 0.05, hi - lo - 0.1, 0.03, K); for (const s of [1, -1]) { r.box(s * 0.16, 1.35, b - 0.03, 0.05, 0.5, 0.04, [0.5, 0.48, 0.5]); r.box(s * w, lo + 0.05, (a + b) / 2, 0.05, 0.1, a - b, K); } r.box(0, 0.62, b + 0.05, 1.9, 0.12, 0.1, K); }
  if (K0.batea) { const [a, b, w, y] = K0.batea, D: RGB = [0.11, 0.1, 0.13]; Q(r, [0, y + 0.036, a], [w, y + 0.01, a], [w, y + 0.01, b], [0, y + 0.036, b], D); for (const s of [1, -1]) p.box(s * (w + 0.06), y + 0.03, (a + b) / 2, 0.1, 0.07, a - b, W); p.box(0, y + 0.05, b - 0.04, w * 2 + 0.2, 0.07, 0.08, W); p.bar([w, y, a + 0.03], [w - 0.06, y + 0.42, a + 0.03], 0.07, K); p.bar([-w, y, a + 0.03], [-w + 0.06, y + 0.42, a + 0.03], 0.07, K); }
  const R = K0.R; for (const x of [K0.xr, -K0.xr]) for (const z of K0.ejes) { // ruedas y arcos
    const s = Math.sign(x), n = 12; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 * -s, b = ((i + 1) / n) * 6.2832 * -s, P = (q: number, rr: number, xx: number): V3 => [xx, R + Math.sin(q) * rr, z + Math.cos(q) * rr], o = st[2].w - K0.xr + 0.012; if (tipo !== 4 || z > 0) r.quad(P(a, R + 0.06, x + s * o), P(b, R + 0.06, x + s * o), P(b, 0, x + s * o), P(a, 0, x + s * o), K); r.quad(P(a, R, x + s * (o + 0.01)), P(b, R, x + s * (o + 0.01)), P(b, R * 0.62, x + s * (o + 0.015)), P(a, R * 0.62, x + s * (o + 0.015)), [0.05, 0.05, 0.06]); r.tri(P(a, R * 0.62, x + s * (o + 0.015)), P(b, R * 0.62, x + s * (o + 0.015)), [x + s * o, R, z], i % 2 ? [0.42, 0.41, 0.45] : [0.33, 0.32, 0.36]); r.quad(P(b, R, x + s * (o + 0.01)), P(a, R, x + s * (o + 0.01)), P(a, R, x - s * 0.18), P(b, R, x - s * 0.18), [0.05, 0.05, 0.06]); }
  }
  const zd = f.z + 0.01, za = t.z; r.box(0, f.a + 0.06, zd, f.w * 1.6, 0.13, 0.12, K); r.box(0, f.b - 0.03, zd + 0.03, f.w * 0.9, 0.09, 0.06, K); r.box(0, t.a + 0.04, za - 0.01, t.w * 1.6, 0.12, 0.1, K); r.box(0, 0.24 + f.a * 0.3, 0, K0.xr * 1.75, 0.06, f.z - za - 0.3, K); if (!K0.caja) r.box(0, t.a + 0.34, za - 0.05, 0.36, 0.13, 0.03, [0.7, 0.68, 0.66]);
  const [fx, fy, fz] = K0.faro, [cx, cy, cz] = K0.cala; for (const s of [1, -1]) { r.box(s * fx, fy, fz, 0.3, 0.13, 0.16, [1, 0.96, 0.78], L.EMIS); r.box(s * cx, cy, cz, tipo === 2 || tipo === 3 ? 0.13 : 0.3, tipo === 2 || tipo === 3 ? 0.34 : 0.13, 0.1, [0.95, 0.13, 0.08], L.EMIS); }
  const H = (x: number, y: number, z: number, q: number, c: RGB, s: number) => hb.quad([x - q * s, y - q, z], [x + q * s, y - q, z], [x + q * s, y + q, z], [x - q * s, y + q, z], c, L.EMIS); for (const s of [1, -1]) { H(s * fx, fy, fz + 0.2, 0.62, [0.95, 0.85, 0.55], 1); H(s * cx, cy, cz - 0.15, 0.42, [0.8, 0.12, 0.06], -1); } hb.quad([-1.7, 0.06, fz + 0.3], [1.7, 0.06, fz + 0.3], [2.2, 0.06, fz + 7.4], [-2.2, 0.06, fz + 7.4], [0.42, 0.32, 0.16], L.EMIS);
  return { pintura: lin(p.geometry()), resto: lin(r.geometry()), luces: hb.geometry() };
}

/** Tres golpes por vehículo, en su propio marco (x, y, z, fuerza): la lámina se hunde y se arruga en el vértice, sin copiar geometría. */
const ABOLLA = /* glsl */ `
attribute vec4 gA, gB, gC; uniform vec3 uCaja; varying float vGol;
float azar(vec3 p){ return fract(sin(dot(floor(p * 23.0), vec3(12.98, 78.23, 37.72))) * 43758.5); }
vec3 hunde(vec3 p, vec4 g, vec3 o, inout float m){ if (g.w < 0.02) return p; float R = 0.62 + g.w * 0.75, d = length((o - g.xyz) * vec3(1.0, 0.72, 1.0)), w = 1.0 - smoothstep(0.0, R, d); if (w <= 0.0) return p; vec2 e = abs(g.xz) / uCaja.xz; vec3 n = e.y > e.x ? vec3(0.0, 0.0, -sign(g.z)) : vec3(-sign(g.x), 0.0, 0.0); float h = azar(o), k = azar(o.zxy);
  p += n * w * (0.5 + 0.7 * h) * g.w * 0.62; p.y += (k - 0.42) * w * g.w * 0.26; p += (vec3(k, h, azar(o.yzx)) - 0.5) * w * g.w * 0.2; m = max(m, w * g.w); return p; }
vec3 abolla(vec3 o){ vGol = 0.0; vec3 p = hunde(o, gA, o, vGol); p = hunde(p, gB, o, vGol); return hunde(p, gC, o, vGol); }
float apaga(vec3 o){ float k = 1.0; for (int i = 0; i < 3; i++) { vec4 g = i == 0 ? gA : i == 1 ? gB : gC; if (g.w > 0.3 && abs(g.z) > uCaja.z * 0.8 && g.z * o.z > 0.0 && (abs(g.x) < 0.35 || g.x * o.x > 0.0)) k = 0.0; } return k; }`;
function abollable(m: Material, caja: Vector3, luz = false): Material {
  m.onBeforeCompile = (s) => { s.uniforms.uCaja = { value: caja }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${ABOLLA}`).replace('#include <begin_vertex>', `vec3 transformed = abolla(position);${luz ? ' float ap = abs(position.z) > uCaja.z * 0.9 ? apaga(position) : 1.0;' : ''}`).replace('#include <color_vertex>', `#include <color_vertex>${luz ? '\nif (apaga(position) < 0.5 && max(color.r, color.g) > 0.6 && color.b < 0.7) vColor.rgb *= 0.12;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGol;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.5 * min(1.0, vGol * 1.3);'); }; m.customProgramCacheKey = () => `abolla-${luz}`; return m;
}

const MAX = 30;
interface Lote { p: InstancedMesh; r: InstancedMesh; l: InstancedMesh; n: number; g: InstancedBufferAttribute[]; suc: boolean }
export class TraficoModel {
  group = new Group(); private ms: Lote[] = []; private o = new Object3D(); private c = new Color();
  constructor(noche: boolean) {
    const ml = haloMaterial();
    for (const t of [0, 1, 2, 3, 4] as const) {
      const g = civil(t), caja = new Vector3(MOLDES[t].caja?.[2] ?? MOLDES[t].st[3][1], 1, MOLDES[t].st[0][0]), mp = abollable(new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 }), caja), mr = abollable(new MeshBasicMaterial({ vertexColors: true, side: 2 }), caja, true) as MeshBasicMaterial; if (noche) mr.color.set('#c9c4e0');
      const at = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage)); for (const q of [g.pintura, g.resto]) ['gA', 'gB', 'gC'].forEach((n, i) => q.setAttribute(n, at[i]));
      const p = new InstancedMesh(g.pintura, mp, MAX), r = new InstancedMesh(g.resto, mr, MAX), l = new InstancedMesh(g.luces, ml, MAX); l.renderOrder = 5; for (const m of [p, r, l]) { m.frustumCulled = false; this.group.add(m); } this.ms.push({ p, r, l, n: 0, g: at, suc: false });
    }
  }
  update(v: Veh[], x: number, z: number, lejos: number) {
    const suc = this.ms.map((m) => { m.n = 0; return false; });
    for (const q of v) {
      const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d > lejos * lejos) continue; const m = this.ms[q.tipo]; if (m.n >= MAX) continue; this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(0, q.yaw, 0); const roto = q.gol.some((g) => g.f > 0.45); this.o.scale.setScalar(1); this.o.updateMatrix(); m.p.setMatrixAt(m.n, this.o.matrix); m.r.setMatrixAt(m.n, this.o.matrix); if (roto) this.o.matrix.scale(new Vector3(0, 0, 0)); m.l.setMatrixAt(m.n, this.o.matrix); m.p.setColorAt(m.n, this.c.set(q.color));
      for (let i = 0; i < 3; i++) { const g = q.gol[i]; if (g) { m.g[i].setXYZW(m.n, g.x, g.y, g.z, g.f); suc[q.tipo] = true; } else if (m.suc) m.g[i].setW(m.n, 0); } m.n++;
    }
    this.ms.forEach((m, t) => { for (const k of [m.p, m.r, m.l]) { k.count = m.n; k.instanceMatrix.needsUpdate = true; } if (m.p.instanceColor) m.p.instanceColor.needsUpdate = true; if (suc[t] || m.suc) { for (const a of m.g) { if (!suc[t]) (a.array as Float32Array).fill(0); a.needsUpdate = true; } m.suc = suc[t]; } });
  }
}
