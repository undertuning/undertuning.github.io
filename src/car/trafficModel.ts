import { Color, Group, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, BufferAttribute, BufferGeometry } from 'three';
import { L, MeshBuilder, RGB, V3 } from '../game/meshbuilder';
import { haloMaterial } from '../game/materials';
import type { Veh } from '../track/traffic';

const lin = (g: BufferGeometry) => { const C = g.getAttribute('color'), o = new Float32Array(C.count * 3), c = new Color(); for (let i = 0; i < C.count; i++) c.setRGB(C.getX(i), C.getY(i), C.getZ(i)).convertSRGBToLinear().toArray(o, i * 3); g.setAttribute('color', new BufferAttribute(o, 3)); g.computeVertexNormals(); return g; };

/** Autos civiles sin marca: sedán, hatchback y camioneta. ~260 triángulos cada uno. */
export function civil(tipo: 0 | 1 | 2): { pintura: BufferGeometry; resto: BufferGeometry; luces: BufferGeometry } {
  const p = new MeshBuilder(), r = new MeshBuilder(), h = new MeshBuilder(); p.jitter = 0.05; const W: RGB = [1, 1, 1], K: RGB = [0.07, 0.065, 0.08], GL: RGB = [0.13, 0.12, 0.17];
  const alto = tipo === 2 ? 0.16 : 0;
  // z, semiancho, bajo, hombro, canto
  const st = [[2.15, 0.62, 0.3, 0.56, 0.62], [2.0, 0.76, 0.24, 0.62, 0.7], [1.5, 0.85, 0.22, 0.72, 0.8], [0.85, 0.87, 0.22, 0.8, 0.88], [-0.3, 0.87, 0.22, 0.84, 0.92], [-1.4, 0.87, 0.22, 0.86, 0.95], [-1.95, 0.8, 0.26, 0.84, 0.94], [-2.12, 0.68, 0.32, 0.8, 0.9]].map(([z, w, a, b, c]) => ({ z, w, a: a + alto * 0.6, b: b + alto, c: c + alto }));
  const q2 = (b: MeshBuilder, a: V3, c: V3, d: V3, e: V3, col: RGB) => { b.quad(a, c, d, e, col); const f = (v: V3): V3 => [-v[0], v[1], v[2]]; b.quad(f(c), f(a), f(e), f(d), col); };
  for (let i = 0; i < st.length - 1; i++) { const a = st[i], b = st[i + 1]; q2(p, [a.w, a.a, a.z], [b.w, b.a, b.z], [b.w, b.b, b.z], [a.w, a.b, a.z], W); q2(p, [a.w, a.b, a.z], [b.w, b.b, b.z], [b.w - 0.08, b.c, b.z], [a.w - 0.08, a.c, a.z], W); q2(p, [0, a.c + 0.03, a.z], [a.w - 0.08, a.c, a.z], [b.w - 0.08, b.c, b.z], [0, b.c + 0.03, b.z], W); }
  const f = st[0], t = st[st.length - 1]; q2(p, [0, f.a, f.z + 0.05], [f.w, f.a, f.z], [f.w, f.b, f.z], [0, f.b, f.z + 0.05], W); q2(p, [0, f.b, f.z + 0.05], [f.w, f.b, f.z], [f.w - 0.08, f.c, f.z], [0, f.c + 0.03, f.z], W);
  q2(p, [t.w, t.a, t.z], [0, t.a, t.z - 0.05], [0, t.b, t.z - 0.05], [t.w, t.b, t.z], W); q2(p, [t.w, t.b, t.z], [0, t.b, t.z - 0.05], [0, t.c + 0.03, t.z], [t.w - 0.08, t.c, t.z], W);
  // cabina
  const y0 = 0.9 + alto, y1 = (tipo === 0 ? 1.38 : 1.42) + alto * 1.4, zf = 0.95, zb = tipo === 0 ? -1.55 : tipo === 1 ? -1.95 : -2.0, tf = 0.2, tb = tipo === 0 ? -0.95 : -1.55, wb = 0.78, wt = 0.6;
  q2(r, [0, y0 + 0.02, zf], [wb, y0, zf - 0.08], [wt, y1, tf], [0, y1 + 0.03, tf], GL); q2(r, [wb, y0, zb], [0, y0 + 0.03, zb], [0, y1 + 0.03, tb], [wt, y1, tb], GL); q2(r, [wb, y0, zf - 0.08], [wb, y0, zb], [wt, y1, tb], [wt, y1, tf], GL);
  q2(p, [0, y1 + 0.035, tf + 0.02], [wt + 0.02, y1 + 0.005, tf + 0.02], [wt + 0.02, y1 + 0.005, tb - 0.02], [0, y1 + 0.035, tb - 0.02], W);
  for (const [za, zc] of [[(zf + tf) / 2 - 0.45, 0.07], [(zb + tb) / 2 + 0.35, 0.11]]) q2(p, [wb + 0.005, y0, za + zc], [wb + 0.005, y0, za - zc], [wt + 0.006, y1, za - zc], [wt + 0.006, y1, za + zc], W);
  for (const x of [0.8, -0.8]) for (const z of [1.32, -1.3]) { // ruedas y arcos
    const s = Math.sign(x), n = 10, R = 0.33 + alto * 0.3; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 * -s, b = ((i + 1) / n) * 6.2832 * -s, P = (t: number, rr: number, xx: number): V3 => [xx, R + Math.sin(t) * rr, z + Math.cos(t) * rr]; r.quad(P(a, R + 0.05, x + s * 0.082), P(b, R + 0.05, x + s * 0.082), P(b, 0, x + s * 0.082), P(a, 0, x + s * 0.082), K); r.quad(P(a, R, x + s * 0.09), P(b, R, x + s * 0.09), P(b, R * 0.6, x + s * 0.095), P(a, R * 0.6, x + s * 0.095), [0.05, 0.05, 0.06]); r.tri(P(a, R * 0.6, x + s * 0.095), P(b, R * 0.6, x + s * 0.095), [x + s * 0.085, R, z], [0.42, 0.41, 0.45]); r.quad(P(b, R, x + s * 0.09), P(a, R, x + s * 0.09), P(a, R, x - s * 0.16), P(b, R, x - s * 0.16), [0.05, 0.05, 0.06]); } }
  r.box(0, 0.32 + alto, 2.17, 0.9, 0.13, 0.1, K); r.box(0, 0.34 + alto, -2.15, 1.1, 0.1, 0.08, K); r.box(0, 0.2, 0, 1.4, 0.06, 3.9, K); r.box(0, 0.62 + alto, -2.17, 0.36, 0.13, 0.03, [0.7, 0.68, 0.66]);
  for (const s of [1, -1]) { r.box(s * 0.58, 0.6 + alto, 2.09, 0.34, 0.12, 0.16, [1, 0.96, 0.78], L.EMIS); r.box(s * 0.56, 0.76 + alto, -2.09, 0.34, 0.13, 0.12, [0.95, 0.13, 0.08], L.EMIS); }
  const H = (x: number, y: number, z: number, R: number, c: RGB, s: number) => h.quad([x - R * s, y - R, z], [x + R * s, y - R, z], [x + R * s, y + R, z], [x - R * s, y + R, z], c, L.EMIS);
  for (const s of [1, -1]) { H(s * 0.58, 0.6 + alto, 2.3, 0.62, [0.95, 0.85, 0.55], 1); H(s * 0.56, 0.76 + alto, -2.25, 0.42, [0.8, 0.12, 0.06], -1); }
  h.quad([-1.7, 0.06, 2.4], [1.7, 0.06, 2.4], [2.2, 0.06, 9.5], [-2.2, 0.06, 9.5], [0.42, 0.32, 0.16], L.EMIS);
  return { pintura: lin(p.geometry()), resto: lin(r.geometry()), luces: h.geometry() };
}

const MAX = 34;
export class TraficoModel {
  group = new Group(); private ms: { p: InstancedMesh; r: InstancedMesh; l: InstancedMesh; n: number }[] = []; private o = new Object3D(); private c = new Color();
  constructor(noche: boolean) {
    const mp = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 }), mr = new MeshBasicMaterial({ vertexColors: true, side: 2 }), ml = haloMaterial(); if (noche) mr.color.set('#c9c4e0');
    for (const t of [0, 1, 2] as const) { const g = civil(t), p = new InstancedMesh(g.pintura, mp, MAX), r = new InstancedMesh(g.resto, mr, MAX), l = new InstancedMesh(g.luces, ml, MAX); l.renderOrder = 5; for (const m of [p, r, l]) { m.frustumCulled = false; this.group.add(m); } this.ms.push({ p, r, l, n: 0 }); }
  }
  update(v: Veh[], x: number, z: number, lejos: number) {
    for (const m of this.ms) m.n = 0;
    for (const q of v) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d > lejos * lejos) continue; const m = this.ms[q.tipo]; if (m.n >= MAX) continue; this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(0, q.yaw, 0); this.o.updateMatrix(); m.p.setMatrixAt(m.n, this.o.matrix); m.r.setMatrixAt(m.n, this.o.matrix); m.l.setMatrixAt(m.n, this.o.matrix); m.p.setColorAt(m.n, this.c.set(q.color)); m.n++; }
    for (const m of this.ms) { for (const k of [m.p, m.r, m.l]) { k.count = m.n; k.instanceMatrix.needsUpdate = true; } if (m.p.instanceColor) m.p.instanceColor.needsUpdate = true; }
  }
}
