import { DataTexture, DynamicDrawUsage, FloatType, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NearestFilter, RGBAFormat, ShaderMaterial, Vector3 } from 'three';
import { L, MeshBuilder, RGB, V3, hex } from '../game/meshbuilder';
import { env, groundMaterial, haloMaterial, trazo, TRAZO_W, worldMaterial } from '../game/materials';
import { hash3 } from '../game/rng';
import { anchoBahia, B, BridgeTrack, MODULO, Tipo, tipoModulo } from './bridgeTrack';
import { Cielo, Mar } from './sky';

export interface Escena3D { group: Group; update(x: number, y: number, z: number, s: number, force?: boolean): void; dispose(): void }
export const SOL = new Vector3(0.0, 0.085, 1).normalize();
const PIEZA = MODULO, VISTA = 9, TIPOS: Tipo[] = ['recto', 'abre', 'cierra', 'bahia1', 'bahia2', 'bahia3']; // 9 tramos de 96 m por delante

const HORM = hex(0xd8c4c0), HORM2 = hex(0xb29ea4), METAL = hex(0x55495a), ASF = hex(0x67595f);
/** Atardecer horneado: sol cálido al frente, sombra morada hacia la cámara, rebote rosa del cielo. */
const luz = (_x: number, _y: number, _z: number, nx: number, ny: number, nz: number, o: RGB) => {
  const s = Math.max(0, nx * SOL.x + ny * 0.32 + nz * 0.95), u = ny * 0.5 + 0.5, k = nx * 0.12;
  o[0] = 0.40 + 0.26 * u + 0.62 * s + k; o[1] = 0.32 + 0.22 * u + 0.36 * s + k * 0.7; o[2] = 0.40 + 0.26 * u + 0.12 * s + k * 0.5;
};
export { luz as luzAtardecer };

export class BridgeScene implements Escena3D {
  group = new Group(); /** Por tipo de módulo: sus mallas y la lista de tramos donde se repite. */
  private piezas = new Map<Tipo, { g: Group; geos: InstancedBufferGeometry[]; k: InstancedBufferAttribute }>(); private i0 = -99; private vistaPrev = 0; private cielo = new Cielo('atardecer', SOL); private mar = new Mar('atardecer', -2.5);
  private mw: ShaderMaterial; private mg: ShaderMaterial; private mh: ShaderMaterial; private mc: ShaderMaterial; vista = VISTA;
  constructor(private tr: BridgeTrack) {
    env.uFogA.value.set(0.80, 0.47, 0.50); env.uFogB.value.set(1.0, 0.74, 0.42); env.uFog.value.set(90, 900, 0.93); env.uSun.value.copy(SOL);
    this.mw = worldMaterial(false, 1, true); this.mg = groundMaterial({ lines: 'bridge' }); this.mh = haloMaterial('round', true); this.mc = haloMaterial('cone', true); this.group.add(this.cielo, this.mar);
    const C = tr.camino, H = Math.ceil(C.n / TRAZO_W), d = new Float32Array(TRAZO_W * H * 4); for (let i = 0; i < C.n; i++) d.set([C.X[i], C.Y[i], C.Z[i], C.A[i]], i * 4); const t = new DataTexture(d, TRAZO_W, H, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; trazo.uPath.value = t; for (const m of [this.mw, this.mg, this.mh, this.mc]) m.uniforms.uPath.value = t;
    for (const k of TIPOS) this.piezas.set(k, this.pieza(k));
  }
  update(x: number, y: number, z: number, s: number, force = false) {
    this.cielo.position.set(x, 0, z); this.mar.sigue(x, z); void y;
    const i0 = Math.max(0, Math.floor(s / PIEZA) - 1); if (i0 === this.i0 && this.vista === this.vistaPrev && !force) return; this.i0 = i0; this.vistaPrev = this.vista; const n = new Map<Tipo, number>();
    for (let k = i0; k <= i0 + this.vista; k++) { const t = tipoModulo(k), p = this.piezas.get(t)!, i = n.get(t) ?? 0; p.k.setX(i, (k * PIEZA) / B.PASO); n.set(t, i + 1); }
    for (const [t, p] of this.piezas) { const c = n.get(t) ?? 0; p.g.visible = c > 0; p.k.needsUpdate = true; for (const g of p.geos) g.instanceCount = c; }
  }
  /** Construye un módulo recto una sola vez. El vértice lo dobla siguiendo el trazo: no se genera nada durante la carrera. */
  private pieza(tipo: Tipo) {
    const C = { en: (q: number, d: number) => ({ x: -d, y: 0, z: q, yaw: 0 }) }, N = PIEZA / B.PASO, s0 = 0, abierto = tipo === 'abre' || tipo === 'cierra', bahia = (q: number) => anchoBahia(tipo, q), kI = new InstancedBufferAttribute(new Float32Array(16), 1).setUsage(DynamicDrawUsage), geos: InstancedBufferGeometry[] = [], w = new MeshBuilder(), g = new MeshBuilder(), h = new MeshBuilder(), c = new MeshBuilder(), out = new Group(); w.jitter = 0.07; g.jitter = 0.02;
    const P = (s: number, d: number, y: number): V3 => { const m = C.en(s, d); return [m.x, m.y + y, m.z]; };
    const ext = (perfil: [number, number][], a: number, b: number, col: RGB, layer: number = L.CONCRETE) => { // extruye un perfil (d, y) entre dos avances
      for (let q = 0; q < perfil.length - 1; q++) { const [d0, y0] = perfil[q], [d1, y1] = perfil[q + 1], hgt = Math.hypot(d1 - d0, y1 - y0) / 4; w.quad(P(a, d1, y1), P(b, d1, y1), P(b, d0, y0), P(a, d0, y0), col, layer, (b - a) / 4, hgt, a / 4, 0); }
    };
    const bord = (s: number) => B.BORDE + B.BAHIA * bahia(s);
    for (let i = 0; i < N; i += 2) {
      const a = s0 + i * B.PASO, b = a + 2 * B.PASO, col = [-B.BORDE, -11, -5.5, 0, 5.5, 11, 1];
      for (let q = 0; q < 6; q++) {
        const d0 = col[q], d1a = q === 5 ? bord(a) : col[q + 1], d1b = q === 5 ? bord(b) : col[q + 1];
        const V = (s: number, d: number): V3 => P(s, d, 0), t = 0.96 + hash3(a, q, 1) * 0.08, K: RGB = [ASF[0] * t, ASF[1] * t, ASF[2] * t];
        g.tri(V(a, d0), V(a, d1a), V(b, d1b), K, 0, [d0, a, d1a, a, d1b, b]); g.tri(V(a, d0), V(b, d1b), V(b, d0), K, 0, [d0, a, d1b, b, d0, b]);
      }
      // barreras tipo Jersey: doble al centro, sencilla con barandal en las orillas
      const jer = (d: number, sg: number): [number, number][] => [[d - 0.3 * sg, 0], [d - 0.17 * sg, 0.28], [d - 0.1 * sg, 0.86], [d + 0.1 * sg, 0.86], [d + 0.17 * sg, 0.28], [d + 0.3 * sg, 0]];
      const ga = a + 0.05, gb = b - 0.05, tn = 0.93 + hash3(a, 3, 5) * 0.14, HC: RGB = [HORM[0] * tn, HORM[1] * tn, HORM[2] * tn];
      if (!abierto) { ext(jer(-0.78, 1), ga, gb, HC); ext(jer(0.78, 1), ga, gb, HC); w.quad(P(a, 0.6, 0.3), P(b, 0.6, 0.3), P(b, -0.6, 0.3), P(a, -0.6, 0.3), hex(0x4a3f48)); }
      else if ((tipo === 'abre' && i === 0) || (tipo === 'cierra' && i === N - 2)) for (const d of [-0.78, 0.78]) { w.place(-d, 0, tipo === 'abre' ? 1.35 : PIEZA - 1.35); w.box(0, 0.45, 0, 0.62, 0.9, 2.6, [1, 0.82, 0.22], L.HAZARD); w.reset(); }
      const ed = bord((a + b) / 2);
      ext([[ed - 0.32, 0], [ed - 0.18, 0.3], [ed - 0.1, 0.92], [ed + 0.22, 0.92], [ed + 0.3, -1.7]], ga, gb, HC); ext([[-B.BORDE - 0.3, -1.7], [-B.BORDE - 0.22, 0.92], [-B.BORDE + 0.1, 0.92], [-B.BORDE + 0.18, 0.3], [-B.BORDE + 0.32, 0]], ga, gb, HC);
      for (const sg of [1, -1]) { // barandal
        const d = sg > 0 ? ed + 0.07 : -B.BORDE - 0.07; w.bar(P(a, d, 1.32), P(b, d, 1.32), 0.13, HORM2); w.bar(P(a + 2, d, 0.9), P(a + 2, d, 1.3), 0.12, METAL); w.bar(P(a + 6, d, 0.9), P(a + 6, d, 1.3), 0.12, METAL);
        ext(sg > 0 ? [[ed + 0.3, -1.7], [ed - 3.4, -2.9]] : [[-B.BORDE + 3.4, -2.9], [-B.BORDE - 0.3, -1.7]], a, b, HORM2);
      }
      // viaducto paralelo elevado
      const V0 = -44, V1 = -32.5, Y = 8.6; ext([[V1 - 2.6, Y - 2.3], [V1 - 0.6, Y - 1.5], [V1, Y - 1.2], [V1, Y + 0.95], [V1 - 0.35, Y + 0.95], [V1 - 0.35, Y], [V0 + 0.35, Y], [V0 + 0.35, Y + 0.95], [V0, Y + 0.95], [V0, Y - 1.2], [V0 + 2.6, Y - 2.3], [V1 - 2.6, Y - 2.3]].reverse() as [number, number][], a + 0.03, b - 0.03, HORM2);
      if (bahia(a) > 0.9) { const q0 = B.ACOTAMIENTO + 1, q1 = ed - 0.7; for (const [x0, x1] of [[q0, q0 + 0.16], [q1 - 0.16, q1]]) w.quad(P(a, x0, 0.045), P(a, x1, 0.045), P(b, x1, 0.045), P(b, x0, 0.045), [0.2, 0.92, 0.95], L.EMIS); if (i % 6 === 0) { w.tri(P(a + 5, (q0 + q1) / 2, 0.05), P(a + 2, q0 + 0.8, 0.05), P(a + 2, q1 - 0.8, 0.05), [0.2, 0.92, 0.95], L.EMIS); } }
    }
    for (let i = 0; i < 2; i++) {
      const s = s0 + 24 + i * 48; // pilares del viaducto y luminarias
      { const m = C.en(s, -38.2); w.place(m.x, m.y, m.z, m.yaw); w.box(0, 5.25, 0, 11.5, 1.6, 4.4, HORM2, L.CONCRETE, { scale: 4 });
        w.quad([-5.75, 4.45, 2.2], [-2.6, 2.6, 2.2], [2.6, 2.6, 2.2], [5.75, 4.45, 2.2], HORM2, L.CONCRETE); w.quad([5.75, 4.45, -2.2], [2.6, 2.6, -2.2], [-2.6, 2.6, -2.2], [-5.75, 4.45, -2.2], HORM2, L.CONCRETE); w.quad([5.75, 4.45, 2.2], [2.6, 2.6, 2.2], [2.6, 2.6, -2.2], [5.75, 4.45, -2.2], HORM2, L.CONCRETE); w.quad([-5.75, 4.45, -2.2], [-2.6, 2.6, -2.2], [-2.6, 2.6, 2.2], [-5.75, 4.45, 2.2], HORM2, L.CONCRETE);
        w.box(0, -10, 0, 5.2, 25.5, 3.6, HORM2, L.CONCRETE, { scale: 4, noBottom: true }); w.reset(); }
      for (const sg of [1, -1]) {
        const d = sg > 0 ? bord(s) + 0.62 : -B.BORDE - 0.62, top = 9.2; w.bar(P(s, d, -0.6), P(s, d, 1.2), 0.62, METAL, 0, 0.5); w.bar(P(s, d, 1.2), P(s, d, top), 0.32, METAL, 0, 0.24); w.bar(P(s, d, top - 0.05), P(s, d - sg * 1.6, top + 0.62), 0.2, METAL); w.bar(P(s, d - sg * 1.6, top + 0.62), P(s, d - sg * 3.4, top + 0.72), 0.18, METAL);
        const m = C.en(s, d - sg * 4); w.place(m.x, m.y + top + 0.68, m.z, m.yaw); w.box(0, 0, 0, 1.5, 0.2, 0.62, hex(0x40364a)); w.box(0, -0.12, 0, 1.25, 0.08, 0.5, [1, 0.93, 0.62], L.EMIS); w.reset();
        const q = 1.5, y = m.y + top + 0.5, R: RGB = [1, 0.78, 0.42]; h.quad([m.x + q, y - q, m.z], [m.x - q, y - q, m.z], [m.x - q, y + q, m.z], [m.x + q, y + q, m.z], R.map((v) => v * 0.7) as RGB, L.EMIS);
        for (const a of [0, Math.PI / 2]) { const cx = Math.cos(a) * 2.6, cz = Math.sin(a) * 2.6; c.quad([m.x - cx, y - 7.5, m.z - cz], [m.x + cx, y - 7.5, m.z + cz], [m.x + cx, y, m.z + cz], [m.x - cx, y, m.z - cz], [0.26, 0.17, 0.09], L.EMIS); }
      }
    }
    w.bake(luz); g.bake(luz);
    const add = (b: MeshBuilder, m: ShaderMaterial, ro = 0) => { if (!b.tris) return; const src = b.geometry(), i = new InstancedBufferGeometry(); for (const [n, a] of Object.entries(src.attributes)) i.setAttribute(n, a); i.setAttribute('aK', kI); i.instanceCount = 0; geos.push(i); const q = new Mesh(i, m); q.renderOrder = ro; q.frustumCulled = false; q.matrixAutoUpdate = false; out.add(q); };
    add(g, this.mg); add(w, this.mw); add(h, this.mh, 5); add(c, this.mc, 5); this.group.add(out); return { g: out, geos, k: kI };
  }
  dispose() { trazo.uPath.value?.dispose(); for (const m of [this.mw, this.mg, this.mh, this.mc]) m.dispose(); this.group.traverse((o) => { const m = o as Mesh; if (m.geometry) m.geometry.dispose(); }); }
}
