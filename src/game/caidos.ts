import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { hex, L, MeshBuilder, type RGB } from './meshbuilder';
import type { Pieza, Urbano } from '../track/urbano';

/** Lo que se tumba y lo que riega. Solo dibujo: la pista ya decidió que se rompió. */
interface Caido { malla: InstancedMesh; m0: Matrix4; poste: boolean; eje: Vector3; dx: number; dz: number; a: number; w: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; quieto: boolean; alto: number; gira: number }
interface Resto { t: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; ax: number; ay: number; az: number; wx: number; wz: number; s: number; piso: number; quieto: boolean }
const R = (a: number, b: number) => a + Math.random() * (b - a), POSTES: Pieza[] = ['poste', 'postel', 'farola', 'lampara'], ALTO: Partial<Record<Pieza, number>> = { maquinas: 1.95, botes: 1.15, yatai: 2.6, contenedor: 1.3, caja: 1.4, bolardo: 0.95 };
/** Cuánto riega cada uno: [latas, papeles, bolsas, cristales]. */
const RIEGA: Partial<Record<Pieza, [number, number, number, number]>> = { botes: [9, 9, 3, 3], maquinas: [16, 1, 0, 12], yatai: [5, 5, 1, 3], contenedor: [6, 10, 5, 4], caja: [2, 3, 0, 7], farola: [0, 0, 0, 8], postel: [0, 0, 0, 8], lampara: [0, 0, 0, 7] };
const MAXR = [90, 90, 30, 110];

export class Caidos {
  group = new Group(); private L: Caido[] = []; private r: Resto[][] = [[], [], [], []]; private im: InstancedMesh[] = []; private o = new Object3D(); private M = new Matrix4(); private q = new Quaternion(); private mat = new MeshBasicMaterial({ vertexColors: true }); private vivo = false;
  constructor(luz: number) {
    const G = [0, 1, 2, 3].map(() => new MeshBuilder()), sh = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]; for (const b of G) b.jitter = 0.02;
    { const b = G[0], C = [1, 1, 1] as RGB; for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, c = ((k + 1) / 7) * 6.283, P = (t: number, y: number): [number, number, number] => [Math.cos(t) * 0.05, y, -Math.sin(t) * 0.05]; b.quad(P(a, 0), P(c, 0), P(c, 0.15), P(a, 0.15), sh(C, 0.62 + 0.38 * Math.sin(a + 1))); b.tri([0, 0.15, 0], P(a, 0.15), P(c, 0.15), [0.75, 0.75, 0.8]); b.tri([0, 0, 0], P(c, 0), P(a, 0), [0.6, 0.6, 0.66]); } }
    { const b = G[1]; for (const s of [1, -1]) { const A: [number, number, number] = [-0.13, 0, 0.17], B: [number, number, number] = [0.13, 0.03, 0.17], C: [number, number, number] = [0.13, 0.05, -0.17], D: [number, number, number] = [-0.13, 0.01, -0.17]; if (s > 0) { b.tri(A, B, C, [0.95, 0.92, 0.88]); b.tri(A, C, D, [0.82, 0.79, 0.76]); } else { b.tri(C, B, A, [0.7, 0.68, 0.66]); b.tri(D, C, A, [0.66, 0.64, 0.62]); } } }
    { const b = G[2]; b.blob(0, 0.2, 0, 0.27, 0.22, 0.25, hex(0x3c3a48), 5, 0.22); b.cyl(0, 0.38, 0, 0.05, 0.09, 0.1, 5, hex(0x55535f)); }
    { const b = G[3]; for (const s of [1, -1]) { const A: [number, number, number] = [0, 0, 0.06], B: [number, number, number] = [0.055, 0.01, -0.03], C: [number, number, number] = [-0.04, 0.02, -0.05]; if (s > 0) b.tri(A, B, C, [0.8, 0.95, 1], L.EMIS); else b.tri(C, B, A, [0.55, 0.78, 0.88], L.EMIS); } }
    G.forEach((b, i) => { const g = b.geometry(), C = g.getAttribute('color'), c = new Color(); for (let k = 0; k < C.count; k++) { c.setRGB(C.getX(k), C.getY(k), C.getZ(k)).multiplyScalar(i === 3 ? 1 : luz).convertSRGBToLinear(); C.setXYZ(k, c.r, c.g, c.b); } const m = new InstancedMesh(g, this.mat, MAXR[i]); m.count = 0; m.frustumCulled = false; for (let k = 0; k < MAXR[i]; k++) m.setColorAt(k, c.set(i ? 0xffffff : [0xe2483c, 0x37a86b, 0x2f7fd0, 0xf2b134, 0xe8e6e0][k % 5])); this.im.push(m); this.group.add(m); });
  }
  /** Tumba el mueble `clave` hacia donde iba el coche. Dice qué era, para el sonido. */
  tumba(u: Urbano, clave: number, x: number, z: number, dx: number, dz: number, v: number, vx: number, vz: number): Pieza | null {
    const s = u.suelta(clave); if (!s) return null; const e = s.m.elements, poste = POSTES.includes(s.id), k = Math.min(1, v / 30), piso = e[13]; this.group.add(s.malla);
    const lx = e[12] - x, lz = e[14] - z, c = lx * dz - lz * dx; // pegarle de orilla lo avienta de lado
    this.L.push({ malla: s.malla, m0: s.m, poste, eje: new Vector3(dz, 0, -dx).normalize(), dx, dz, a: 0, w: poste ? 0.7 + v * 0.055 : 2 + v * 0.16, x: 0, y: 0, z: 0, vx: poste ? dx * v * 0.1 : vx * R(0.65, 0.95) + dz * c * v * 0.25, vy: poste ? 0 : 1.6 + k * 4.5, vz: poste ? dz * v * 0.1 : vz * R(0.65, 0.95) - dx * c * v * 0.25, quieto: false, alto: ALTO[s.id] ?? 7, gira: R(-2.4, 2.4) });
    if (this.L.length > 16) { const q = this.L.shift()!; this.suelta(q); } const g = RIEGA[s.id]; if (g) this.riega(g, e[12], piso, e[14], vx, vz, poste ? 6.5 : 0.8, poste ? [dx, dz] : null); return s.id;
  }
  /** Latas, papeles, bolsas y cristales que salen volando y se quedan tirados. */
  riega(n: [number, number, number, number], x: number, y: number, z: number, vx: number, vz: number, alto = 0.8, hacia: [number, number] | null = null) {
    this.vivo = true; n.forEach((c, t) => { for (let i = 0; i < c; i++) { const L = this.r[t]; if (L.length >= MAXR[t]) L.shift(); const k = hacia ? 0.1 : R(0.25, 0.95); L.push({ t, x: x + R(-0.5, 0.5) + (hacia ? hacia[0] * 1.5 : 0), y: y + R(0.3, 1) * alto, z: z + R(-0.5, 0.5) + (hacia ? hacia[1] * 1.5 : 0), vx: vx * k + R(-3.4, 3.4), vy: hacia ? 0 : R(1.5, 6), vz: vz * k + R(-3.4, 3.4), ax: R(0, 6), ay: R(0, 6), az: R(0, 6), wx: R(-14, 14), wz: R(-14, 14), s: t === 3 ? R(1.2, 3) : t === 2 ? R(0.95, 1.4) : R(1.6, 2.3), piso: y + 0.02, quieto: false }); } });
  }
  private suelta(q: Caido) { q.malla.removeFromParent(); q.malla.geometry.dispose(); q.malla.dispose(); }
  /** `plano`: el piso no cambia de altura, así que los restos usan la de donde salieron. */
  update(dt: number, suelo: (x: number, z: number, y: number) => number, plano: boolean) {
    if (dt <= 0) return; for (const q of this.L) {
      if (q.quieto) continue; const e = q.m0.elements;
      if (q.poste) { // gira sobre su base hasta quedar en el piso
        q.w += Math.sin(Math.min(1.5, q.a + 0.06)) * 2.1 * dt; q.a += q.w * dt; const tope = 1.535; if (q.a > tope) { q.a = tope; q.w = q.w > 0.6 ? -q.w * 0.22 : 0; if (!q.w && Math.hypot(q.vx, q.vz) < 0.2) q.quieto = true; } q.x += q.vx * dt; q.z += q.vz * dt; const k = Math.exp(-2.6 * dt); q.vx *= k; q.vz *= k; q.y = Math.min(0.1, q.a * 0.07);
        this.q.setFromAxisAngle(q.eje, q.a); this.M.makeRotationFromQuaternion(this.q); this.M.multiply(new Matrix4().makeTranslation(-e[12], -e[13], -e[14])); this.M.premultiply(new Matrix4().makeTranslation(e[12] + q.x, e[13] + q.y, e[14] + q.z)).multiply(q.m0);
      } else { // vuela, rebota y acaba acostado
        q.vy -= 15 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.w * dt; const X = e[12] + q.x, Z = e[14] + q.z, p = suelo(X, Z, e[13] + 1) - e[13], r = Math.abs(Math.sin(q.a)) * 0.35; if (q.y < p + r) { q.y = p + r; if (q.vy < -1.2) { q.vy *= -0.32; q.w *= 0.62; } else q.vy = 0; const k = Math.exp(-3.4 * dt); q.vx *= k; q.vz *= k; q.gira *= k; const meta = Math.round((q.a - 1.5708) / Math.PI) * Math.PI + 1.5708; if (Math.hypot(q.vx, q.vz) < 3) { q.w = 0; q.a += (meta - q.a) * (1 - Math.exp(-7 * dt)); if (Math.abs(meta - q.a) < 0.01 && Math.hypot(q.vx, q.vz) < 0.15) q.quieto = true; } }
        const h = q.alto * 0.5; this.q.setFromAxisAngle(q.eje, q.a); this.M.makeRotationFromQuaternion(this.q).multiply(new Matrix4().makeTranslation(-e[12], -e[13] - h, -e[14])); this.M.premultiply(new Matrix4().makeTranslation(X, e[13] + q.y + h * Math.abs(Math.cos(q.a)) + 0.02, Z)).multiply(q.m0);
      } q.malla.setMatrixAt(0, this.M); q.malla.instanceMatrix.needsUpdate = true;
    }
    if (!this.vivo) return; this.vivo = false; this.r.forEach((L, t) => { let n = 0; for (const q of L) { if (!q.quieto) { this.vivo = true; q.vy -= (t === 1 ? 5 : 13) * dt; const a = t === 1 ? Math.exp(-1.6 * dt) : 1; q.vx *= a; q.vz *= a; if (t === 1) q.vy *= a; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.ax += q.wx * dt; q.az += q.wz * dt; const p = (plano ? q.piso : suelo(q.x, q.z, q.piso + 1)) + (t === 0 ? 0.09 : 0.03); if (q.y < p) { q.y = p; q.vy = q.vy < -1.5 ? -q.vy * 0.35 : 0; const k = Math.exp(-(t === 0 ? 1.6 : 6) * dt); q.vx *= k; q.vz *= k; q.wx *= 0.7; q.wz *= 0.7; if (Math.hypot(q.vx, q.vz) < 0.25 && !q.vy) { q.quieto = true; q.ax = t === 0 ? 1.5708 : t === 2 ? 0 : R(-0.15, 0.15); q.az = t === 2 ? 0 : t === 0 ? 0 : R(-0.15, 0.15); } } } this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.ax, q.ay, q.az); this.o.scale.setScalar(q.s); this.o.updateMatrix(); this.im[t].setMatrixAt(n++, this.o.matrix); } this.im[t].count = n; this.im[t].instanceMatrix.needsUpdate = true; });
  }
  get cuantos() { return this.L.length; }
  dispose() { for (const q of this.L) this.suelta(q); this.L = []; for (const m of this.im) { m.geometry.dispose(); m.dispose(); } this.mat.dispose(); }
}
