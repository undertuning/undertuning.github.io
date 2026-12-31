import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OctahedronGeometry, Quaternion, Vector3 } from 'three';
import { mulberry32 } from './rng';

const r = mulberry32(1), rr = (a: number, b: number) => a + (b - a) * r();
interface Humo { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s0: number; s1: number; rx: number; ry: number; c: number }
interface Chispa { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; piso: number }
interface Llama { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; r: number }
interface Lasca { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; w: number; t: number; piso: number; k: number }
interface Suelto { o: Object3D; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number; t: number; piso: number; vida: number }

/** Humo en bocanadas facetadas, chispas, marcas de llanta y piezas sueltas. Todo instanciado. */
export class Efectos {
  group = new Group(); private hm: InstancedMesh; private sm: InstancedMesh; private h: Humo[] = []; private s: Chispa[] = []; private sueltos: Suelto[] = [];
  private fm: InstancedMesh; private lm: InstancedMesh; private f: Llama[] = []; private l: Lasca[] = [];
  private o = new Object3D(); private col = new Color(); private q = new Quaternion(); private up = new Vector3(0, 0, 1); private v = new Vector3(); private m = new Matrix4(); private pv = new Vector3(); private ps = new Vector3();
  private marcas: Mesh; private mp: Float32Array; private mc: Float32Array; private mi = 0; private NM = 420; private ult = new Map<number, [number, number, number]>(); factor = 1;
  constructor(noche: boolean) {
    const g = new IcosahedronGeometry(1, 1), P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const k = 1 + (Math.sin(P.getX(i) * 12.3 + P.getY(i) * 31.7 + P.getZ(i) * 17.1) * 0.5) * 0.16; P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); }
    this.hm = new InstancedMesh(g, new MeshLambertMaterial({ flatShading: true, transparent: true, opacity: 0.93 }), 90); this.sm = new InstancedMesh(new OctahedronGeometry(0.5, 0), new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }), 160);
    this.fm = new InstancedMesh(new OctahedronGeometry(1, 0), new MeshBasicMaterial({ fog: false }), 64); this.lm = new InstancedMesh(new OctahedronGeometry(0.5, 0), new MeshLambertMaterial({ flatShading: true }), 40);
    for (const m of [this.hm, this.sm, this.fm, this.lm]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(DynamicDrawUsage); this.group.add(m); } this.hm.renderOrder = 4; this.sm.renderOrder = 7; this.hm.setColorAt(0, this.col); this.sm.setColorAt(0, this.col); this.fm.setColorAt(0, this.col); this.lm.setColorAt(0, this.col); this.fm.renderOrder = 3;
    this.mp = new Float32Array(this.NM * 18); this.mc = new Float32Array(this.NM * 24); const mg = new BufferGeometry(); mg.setAttribute('position', new BufferAttribute(this.mp, 3).setUsage(DynamicDrawUsage)); mg.setAttribute('color', new BufferAttribute(this.mc, 4).setUsage(DynamicDrawUsage));
    this.marcas = new Mesh(mg, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, color: noche ? 0x050408 : 0x1c1418, side: 2 })); this.marcas.frustumCulled = false; this.marcas.renderOrder = 1; this.group.add(this.marcas);
  }
  humo(x: number, y: number, z: number, vx: number, vz: number, k = 1, tono = 0.92, sube = 0.7) {
    if (this.h.length >= 90 * this.factor) this.h.shift();
    this.h.push({ x: x + rr(-0.15, 0.15), y: y + 0.12, z: z + rr(-0.15, 0.15), vx: vx + rr(-0.8, 0.8), vy: rr(0.3, 1) * sube, vz: vz + rr(-0.8, 0.8), t: 0, T: rr(0.75, 1.35), s0: 0.14 * k, s1: rr(0.3, 0.6) * k, rx: rr(0, 6), ry: rr(0, 6), c: tono * rr(0.9, 1.06) });
  }
  chispas(x: number, y: number, z: number, n: number, vx = 0, vz = 0, piso = y - 0.5) {
    for (let i = 0; i < n * this.factor; i++) { if (this.s.length >= 160) this.s.shift(); const a = rr(0, 6.28), q = rr(1.5, 7); this.s.push({ x, y, z, vx: vx * 0.6 + Math.cos(a) * q, vy: rr(1, 6), vz: vz * 0.6 + Math.sin(a) * q, t: 0, T: rr(0.25, 0.7), piso }); }
  }
  /** Lenguas de fuego facetadas: amarillas al nacer, rojas al apagarse. */
  fuego(x: number, y: number, z: number, vx: number, vz: number, k = 1) { if (this.f.length >= 64) this.f.shift(); this.f.push({ x: x + rr(-0.42, 0.42) * k, y, z: z + rr(-0.42, 0.42) * k, vx: vx + rr(-0.5, 0.5), vy: rr(1.6, 3.4) * (0.7 + k * 0.4), vz: vz + rr(-0.5, 0.5), t: 0, T: rr(0.35, 0.72), s: rr(0.15, 0.3) * k, r: rr(0, 6) }); }
  /** Pedazos de lámina y plástico que saltan en un golpe. k = 0 color del coche, 1 plástico oscuro. */
  lascas(x: number, y: number, z: number, n: number, vx: number, vz: number, piso: number) { for (let i = 0; i < n * this.factor; i++) { if (this.l.length >= 40) this.l.shift(); this.l.push({ x, y, z, vx: vx * 0.5 + rr(-4, 4), vy: rr(1.5, 5.5), vz: vz * 0.5 + rr(-4, 4), rx: rr(0, 6), rz: rr(0, 6), w: rr(-14, 14), t: 0, piso: piso + 0.05, k: r() < 0.5 ? 0 : 1 }); } }
  explosion(x: number, y: number, z: number, piso: number, vx = 0, vz = 0) { for (let i = 0; i < 26; i++) { this.fuego(x, y, z, vx + rr(-3.5, 3.5), vz + rr(-3.5, 3.5), 2.4); if (i < 14) this.humo(x + rr(-0.8, 0.8), y + 0.4, z + rr(-0.8, 0.8), vx + rr(-2.5, 2.5), vz + rr(-2.5, 2.5), rr(0.8, 1.4), rr(0.1, 0.24), 4); } this.chispas(x, y, z, 40, vx, vz, piso); this.lascas(x, y, z, 14, vx * 1.6, vz * 1.6, piso); }
  suelta(o: Object3D, vx: number, vy: number, vz: number, piso: number, vida = 7) { this.group.add(o); this.sueltos.push({ o, vx, vy, vz, wx: rr(-6, 6), wy: rr(-5, 5), wz: rr(-6, 6), t: 0, piso, vida }); }
  marca(id: number, x: number, y: number, z: number, yaw: number, a: number) {
    const p = this.ult.get(id); if (!p || a < 0.05) { if (a >= 0.05) this.ult.set(id, [x, y, z]); else this.ult.delete(id); return; }
    const dx = x - p[0], dz = z - p[2], l = Math.hypot(dx, dz); if (l < 0.45) return; this.ult.set(id, [x, y, z]); if (l > 5) return; const nx = (-dz / l) * 0.11, nz = (dx / l) * 0.11, k = this.mi++ % this.NM; void yaw;
    const A = [p[0] - nx, p[1] + 0.035, p[2] - nz], B = [p[0] + nx, p[1] + 0.035, p[2] + nz], C = [x + nx, y + 0.035, z + nz], D = [x - nx, y + 0.035, z - nz]; this.mp.set([...A, ...B, ...C, ...A, ...C, ...D], k * 18); for (let i = 0; i < 6; i++) this.mc.set([1, 1, 1, a * 0.72], k * 24 + i * 4);
    const P = this.marcas.geometry.getAttribute('position') as BufferAttribute, K = this.marcas.geometry.getAttribute('color') as BufferAttribute; P.addUpdateRange(k * 18, 18); K.addUpdateRange(k * 24, 24); P.needsUpdate = K.needsUpdate = true;
  }
  /** Fuerza una instancia de cada efecto para que su shader se compile en la carga. */
  muestra(on: boolean) { for (const m of [this.hm, this.sm, this.fm, this.lm]) { if (on) m.setMatrixAt(0, this.m.makeTranslation(0, -80, 0)); m.count = on ? 1 : 0; m.instanceMatrix.needsUpdate = true; } }
  /** `ojo` es la cámara: el humo se encoge al acercarse para no tapar la pista. */
  update(dt: number, ojo?: { x: number; y: number; z: number }) {
    const cerca = (x: number, y: number, z: number) => (ojo ? Math.max(0, Math.min(1, (Math.hypot(x - ojo.x, y - ojo.y, z - ojo.z) - 4.6) / 3.2)) : 1);
    if (!this.h.length && !this.s.length && !this.sueltos.length && !this.f.length && !this.l.length) { this.hm.count = this.sm.count = this.fm.count = this.lm.count = 0; return; }
    let n = 0; this.h = this.h.filter((p) => (p.t += dt) < p.T);
    for (const p of this.h) { const t = p.t / p.T, s = (p.s0 + (p.s1 - p.s0) * Math.sqrt(t)) * (t > 0.7 ? (1 - t) / 0.3 : 1) * cerca(p.x, p.y, p.z); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 2 * dt; p.vz *= 1 - 2 * dt; this.o.position.set(p.x, p.y + s * 0.6, p.z); this.o.rotation.set(p.rx + t, p.ry + t * 0.7, 0); this.o.scale.setScalar(Math.max(0.001, s)); this.o.updateMatrix(); this.hm.setMatrixAt(n, this.o.matrix); this.hm.setColorAt(n, this.col.setRGB(p.c, p.c * 0.97, p.c * 1.02)); n++; }
    this.hm.count = n; this.hm.instanceMatrix.needsUpdate = true; if (this.hm.instanceColor) this.hm.instanceColor.needsUpdate = true;
    n = 0; this.s = this.s.filter((p) => (p.t += dt) < p.T);
    for (const p of this.s) { p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.piso) { p.y = p.piso; p.vy *= -0.4; } const v = this.v.set(p.vx, p.vy, p.vz), l = v.length() || 1, k = 1 - p.t / p.T; this.q.setFromUnitVectors(this.up, v.multiplyScalar(1 / l)); this.m.compose(this.pv.set(p.x, p.y, p.z), this.q, this.ps.set(0.035, 0.035, Math.min(0.75, 0.08 + l * 0.05))); this.sm.setMatrixAt(n, this.m); this.sm.setColorAt(n, this.col.setRGB(1, 0.32 + 0.5 * k, 0.05 + 0.35 * k * k)); n++; }
    this.sm.count = n; this.sm.instanceMatrix.needsUpdate = true; if (this.sm.instanceColor) this.sm.instanceColor.needsUpdate = true;
    n = 0; if (this.f.length) { this.f = this.f.filter((p) => (p.t += dt) < p.T); for (const p of this.f) { const t = p.t / p.T, s = cerca(p.x, p.y, p.z) * p.s * (t < 0.2 ? 0.5 + t * 2.5 : 1 - (t - 0.2) * 0.95); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(0, p.r + p.t * 5, 0); this.o.scale.set(Math.max(0.01, s), Math.max(0.01, s * 1.9), Math.max(0.01, s)); this.o.updateMatrix(); this.fm.setMatrixAt(n, this.o.matrix); this.fm.setColorAt(n, t < 0.3 ? this.col.setRGB(1, 0.8, 0.26) : t < 0.65 ? this.col.setRGB(1, 0.33, 0.03) : this.col.setRGB(0.62, 0.06, 0.03)); n++; } this.fm.instanceMatrix.needsUpdate = true; this.fm.instanceColor!.needsUpdate = true; } this.fm.count = n;
    n = 0; if (this.l.length) { this.l = this.l.filter((p) => (p.t += dt) < 2.6); for (const p of this.l) { p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.piso) { p.y = p.piso; p.vy *= -0.3; const k = Math.exp(-6 * dt); p.vx *= k; p.vz *= k; p.w *= k; } this.o.position.set(p.x, p.y, p.z); this.o.rotation.set((p.rx += p.w * dt), 0, (p.rz += p.w * 0.7 * dt)); const s = p.t > 2.2 ? (2.6 - p.t) / 0.4 : 1; this.o.scale.set(0.2 * s, 0.035 * s, 0.13 * s); this.o.updateMatrix(); this.lm.setMatrixAt(n, this.o.matrix); this.lm.setColorAt(n, p.k ? this.col.setRGB(0.04, 0.035, 0.05) : this.col.setRGB(0.5, 0.48, 0.52)); n++; } this.lm.instanceMatrix.needsUpdate = true; this.lm.instanceColor!.needsUpdate = true; } this.lm.count = n;
    this.sueltos = this.sueltos.filter((p) => { p.t += dt; p.vy -= 13 * dt; p.o.position.x += p.vx * dt; p.o.position.y += p.vy * dt; p.o.position.z += p.vz * dt; p.o.rotation.x += p.wx * dt; p.o.rotation.y += p.wy * dt; p.o.rotation.z += p.wz * dt; if (p.o.position.y < p.piso) { p.o.position.y = p.piso; if (p.vy < -1.5) p.vy *= -0.35; else p.vy = 0; const k = Math.exp(-5 * dt); p.vx *= k; p.vz *= k; p.wx *= k; p.wy *= k; p.wz *= k; } if (p.t > p.vida) { this.group.remove(p.o); return false; } return true; });
    void Euler;
  }
}
