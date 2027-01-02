import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OctahedronGeometry, Quaternion, PlaneGeometry, Vector3 } from 'three';
import { glowMaterial, lumbre } from './materials';
import { Nube } from './particulas';
import { mulberry32 } from './rng';

const r = mulberry32(1), rr = (a: number, b: number) => a + (b - a) * r();
interface Humo { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s0: number; s1: number; g: number; w: number; cara: number; c: number; a: number; piso: number; roce: number; /** Tinte del polvo; sin él, gris. */ tinte?: [number, number, number] }
interface Chispa { /** Pavesa: no deja raya. */ corta?: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; piso: number; g: number }
interface Destello { x: number; y: number; z: number; t: number; T: number; s: number; r: number }
interface Llama { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; r: number; w: number; cara: number; c: Color | null; piso: number; roce: number }
interface Lasca { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; w: number; t: number; piso: number; k: number; c: Color | null; e: number }
interface Suelto { o: Object3D; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number; t: number; piso: number; vida: number }

/** Humo y fuego suaves, chispas, marcas de llanta y piezas sueltas. Todo instanciado. */
export class Efectos {
  group = new Group(); private nube = new Nube(210); private sm: InstancedMesh; private h: Humo[] = []; private s: Chispa[] = []; private sueltos: Suelto[] = [];
  private lm: InstancedMesh; private f: Llama[] = []; private l: Lasca[] = []; private dm: InstancedMesh; private d: Destello[] = [];
  private o = new Object3D(); private col = new Color(); private q = new Quaternion(); private up = new Vector3(0, 0, 1); private v = new Vector3(); private m = new Matrix4(); private pv = new Vector3(); private ps = new Vector3();
  private marcas: Mesh; private mp: Float32Array; private mc: Float32Array; private mi = 0; private NM = 760; private ult = new Map<number, [number, number, number]>(); factor = 1; /** Orientación de la cámara: los destellos siempre la miran. */ ojo: Quaternion | null = null;
  constructor(noche: boolean) {
    this.sm = new InstancedMesh(new OctahedronGeometry(0.5, 0), new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }), 240);
    this.dm = new InstancedMesh(new PlaneGeometry(1, 1), glowMaterial('round'), 12);
    this.lm = new InstancedMesh(new OctahedronGeometry(0.5, 0), new MeshLambertMaterial({ flatShading: true }), 90);
    for (const m of [this.sm, this.lm, this.dm]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(DynamicDrawUsage); this.group.add(m); } this.group.add(this.nube.malla); this.sm.renderOrder = 7; this.dm.setColorAt(0, this.col); this.dm.renderOrder = 8; this.sm.setColorAt(0, this.col); this.lm.setColorAt(0, this.col);
    this.mp = new Float32Array(this.NM * 18); this.mc = new Float32Array(this.NM * 24); const mg = new BufferGeometry(); mg.setAttribute('position', new BufferAttribute(this.mp, 3).setUsage(DynamicDrawUsage)); mg.setAttribute('color', new BufferAttribute(this.mc, 4).setUsage(DynamicDrawUsage));
    this.marcas = new Mesh(mg, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, color: noche ? 0x050408 : 0x1c1418, side: 2 })); this.marcas.frustumCulled = false; this.marcas.renderOrder = 1; this.group.add(this.marcas);
  }
  /** Bocanada suelta: polvo, motor dañado, escombro. `tono` 0 negro a 1 blanco. */
  humo(x: number, y: number, z: number, vx: number, vz: number, k = 1, tono = 0.92, sube = 0.7, piso = -99) {
    const c = tono * rr(0.9, 1.06); this.nace({ x: x + rr(-0.15, 0.15), y: y + 0.15, z: z + rr(-0.15, 0.15), vx: vx + rr(-0.8, 0.8), vy: rr(0.3, 1) * sube, vz: vz + rr(-0.8, 0.8), t: 0, T: rr(0.8, 1.45), s0: 0.5 * k, s1: rr(1.3, 2) * k, g: rr(0, 6.28), w: rr(-0.9, 0.9), cara: Math.floor(rr(0, 4)), c, a: tono < 0.3 ? 0.62 : 0.34, piso, roce: 1.5 });
  }
  private nace(h: Humo) { if (this.h.length >= 120 * this.factor + 20) this.h.shift(); this.h.push(h); }
  /**
   * Humo de llanta al derrapar. Nace pegado al hule, primero lo arrastra el coche y luego se queda y se abre;
   * k = cuánto patina (0 a 1), noche = tono más apagado.
   */
  derrape(x: number, piso: number, z: number, vx: number, vz: number, k: number, lado: number, noche: boolean) {
    const v = Math.hypot(vx, vz) || 1, lx = (vz / v) * lado, lz = (-vx / v) * lado, arr = rr(0.34, 0.72), c = (noche ? 0.86 : 0.97) * rr(0.94, 1.05);
    this.nace({ x: x + rr(-0.12, 0.12), y: piso + rr(0.14, 0.26), z: z + rr(-0.12, 0.12), vx: vx * arr + lx * rr(0.5, 2.2), vy: rr(0.5, 1.5), vz: vz * arr + lz * rr(0.5, 2.2), t: 0, T: rr(0.7, 1.25) + k * 0.55, s0: 0.5 + k * 0.35, s1: rr(2, 3.1) * (0.65 + k * 0.5), g: rr(0, 6.28), w: rr(-1.3, 1.3), cara: Math.floor(rr(0, 4)), c, a: 0.3 + 0.42 * k, piso, roce: 2.6 });
  }
  /** Polvo de arena o de tierra que levanta una llanta. */
  polvo(x: number, piso: number, z: number, vx: number, vz: number, k: number, arena: boolean, noche: boolean) { const q = noche ? 0.5 : 1; this.nace({ x: x + rr(-0.15, 0.15), y: piso + rr(0.08, 0.2), z: z + rr(-0.15, 0.15), vx: vx * rr(0.2, 0.55) + rr(-1.2, 1.2), vy: rr(0.7, 2.3) * (0.5 + k), vz: vz * rr(0.2, 0.55) + rr(-1.2, 1.2), t: 0, T: rr(0.6, 1.1) + k * 0.4, s0: 0.35 + k * 0.25, s1: rr(1.5, 2.6) * (0.55 + k * 0.6), g: rr(0, 6.28), w: rr(-1, 1), cara: Math.floor(rr(0, 4)), c: 1, a: (arena ? 0.5 : 0.36) * (0.5 + 0.5 * k), piso, roce: 2.4, tinte: arena ? [0.96 * q, 0.82 * q, 0.56 * q] : [0.62 * q, 0.56 * q, 0.42 * q] }); }
  chispas(x: number, y: number, z: number, n: number, vx = 0, vz = 0, piso = y - 0.5) {
    for (let i = 0; i < n * this.factor; i++) { if (this.s.length >= 240) this.s.shift(); const a = rr(0, 6.28), q = rr(1.5, 7); this.s.push({ x, y, z, vx: vx * 0.6 + Math.cos(a) * q, vy: rr(1, 6), vz: vz * 0.6 + Math.sin(a) * q, t: 0, T: rr(0.25, 0.7), piso, g: rr(0.8, 1.3) }); }
  }
  /**
   * Golpe completo: destello, abanico de chispas que sale del muro y se va con el coche, pedazos de pintura,
   * plástico y vidrio, y polvo del concreto. (nx,nz) apunta del obstáculo hacia el coche.
   */
  impacto(x: number, y: number, z: number, nx: number, nz: number, f: number, vx: number, vz: number, piso: number, pintura: Color | null, muro: boolean, noche: boolean) {
    const k = Math.min(1, f / 18), tx = -nz, tz = nx, vt = vx * tx + vz * tz, F = this.factor;
    if (f > 4) { if (this.d.length >= 11) this.d.shift(); this.d.push({ x: x + nx * 0.15, y, z: z + nz * 0.15, t: 0, T: 0.09 + k * 0.07, s: 1.3 + k * 3.2, r: rr(0, 6) }); }
    const n = Math.round((12 + f * 3.4) * F); for (let i = 0; i < n; i++) { if (this.s.length >= 240) this.s.shift(); const s = rr(-1, 1), v = rr(3, 7 + f * 0.75), ab = rr(0.15, 1); this.s.push({ x, y: y + rr(-0.15, 0.2), z, vx: nx * v * ab + tx * (s * v * 0.8 + vt * rr(0.45, 1)), vy: rr(0.5, 3.5 + f * 0.28), vz: nz * v * ab + tz * (s * v * 0.8 + vt * rr(0.45, 1)), t: 0, T: rr(0.3, 0.55 + k * 0.6), piso: piso + 0.03, g: rr(0.6, 1.5) }); }
    if (f > 5) { const m = Math.min(20, 3 + (f - 4) * 1.1) * F; for (let i = 0; i < m; i++) { const u = r(), v = rr(1, 4 + f * 0.3); this.lasca(x, y + rr(-0.15, 0.25), z, nx * v * 0.8 + tx * (vt * rr(0.35, 0.85) + rr(-3, 3)), rr(1.5, 4 + f * 0.2), nz * v * 0.8 + tz * (vt * rr(0.35, 0.85) + rr(-3, 3)), piso, u < 0.42 ? 0 : u < 0.72 ? 1 : 2, pintura, u < 0.72 ? rr(0.55, 1.25) : rr(0.25, 0.5)); } }
    if (muro && f > 4) { const m = Math.min(9, 2 + f * 0.4) * F, c = noche ? 0.42 : 0.72; for (let i = 0; i < m; i++) this.humo(x + nx * 0.2, y + rr(-0.35, 0.3), z + nz * 0.2, nx * rr(1, 3.5) + tx * (rr(-2.5, 2.5) + vt * 0.3), nz * rr(1, 3.5) + tz * (rr(-2.5, 2.5) + vt * 0.3), 0.45 + k * 0.6, c, 0.9); }
  }
  /** Lámina contra muro: chorro angosto de chispas que se queda atrás. */
  roce(x: number, y: number, z: number, vx: number, vz: number, piso: number) { const n = r() < 0.6 * this.factor ? 2 : 1; for (let i = 0; i < n; i++) { if (this.s.length >= 240) this.s.shift(); const q = rr(0.2, 0.75); this.s.push({ x, y: y + rr(-0.2, 0.15), z, vx: vx * q + rr(-1.4, 1.4), vy: rr(0.2, 3), vz: vz * q + rr(-1.4, 1.4), t: 0, T: rr(0.25, 0.65), piso: piso + 0.03, g: rr(0.6, 1.2) }); } }
  /** Pavesas que suelta el escape. */
  brasas(x: number, y: number, z: number, vx: number, vz: number, n: number, piso: number) { for (let i = 0; i < n * this.factor; i++) { if (this.s.length >= 240) this.s.shift(); this.s.push({ x: x + rr(-0.05, 0.05), y: y + rr(-0.05, 0.05), z: z + rr(-0.05, 0.05), vx: vx + rr(-2.2, 2.2), vy: rr(-0.2, 2.6), vz: vz + rr(-2.2, 2.2), t: 0, T: rr(0.2, 0.55), piso: piso + 0.03, g: rr(0.5, 0.9), corta: true }); } }
  private lasca(x: number, y: number, z: number, vx: number, vy: number, vz: number, piso: number, k: number, c: Color | null, e: number) { if (this.l.length >= 90) this.l.shift(); this.l.push({ x, y, z, vx, vy, vz, rx: rr(0, 6), rz: rr(0, 6), w: rr(-16, 16), t: 0, piso: piso + 0.05, k, c, e }); }
  /** Llamas del motor: suben, se deshilachan y se vuelven humo negro. */
  fuego(x: number, y: number, z: number, vx: number, vz: number, k = 1, c: Color | null = null) { if (this.f.length >= 80) this.f.shift(); this.f.push({ x: x + rr(-0.34, 0.34) * k, y: y + rr(-0.08, 0.12), z: z + rr(-0.34, 0.34) * k, vx: vx + rr(-0.5, 0.5), vy: rr(1.5, 3.1) * (0.7 + k * 0.35), vz: vz + rr(-0.5, 0.5), t: 0, T: rr(0.34, 0.66), s: rr(0.55, 0.95) * k, r: rr(0, 6.28), w: rr(-2, 2), cara: Math.floor(rr(0, 4)), c, piso: y - 0.85, roce: 0 }); }
  /** Pedazos de lámina y plástico que saltan en un golpe. k = 0 color del coche, 1 plástico oscuro. */
  lascas(x: number, y: number, z: number, n: number, vx: number, vz: number, piso: number) { for (let i = 0; i < n * this.factor; i++) this.lasca(x, y, z, vx * 0.5 + rr(-4, 4), rr(1.5, 5.5), vz * 0.5 + rr(-4, 4), piso, r() < 0.5 ? 0 : 1, null, 1); }
  /** Estallido del motor: bola de fuego que se abre, hongo de humo negro, chispas, lámina y una luz que barre la calle. */
  private bum: { x: number; y: number; z: number; t: number } | null = null;
  explosion(x: number, y: number, z: number, piso: number, vx = 0, vz = 0) {
    this.bum = { x, y: y + 0.6, z, t: 0 }; if (this.d.length >= 11) this.d.shift(); this.d.push({ x, y: y + 0.3, z, t: 0, T: 0.16, s: 8, r: rr(0, 6) });
    for (let i = 0; i < 30; i++) { const a = rr(0, 6.28), e = rr(-0.1, 1), v = rr(5, 15) * (i < 14 ? 1 : 0.45), h = Math.sqrt(1 - e * e * 0.8); if (this.f.length >= 80) this.f.shift(); this.f.push({ x: x + Math.cos(a) * 0.3, y: y + rr(0.1, 0.8), z: z + Math.sin(a) * 0.3, vx: vx + Math.cos(a) * h * v, vy: 2 + Math.max(0, e) * v * 1.1, vz: vz + Math.sin(a) * h * v, t: -i * 0.006, T: rr(0.6, 1.15), s: rr(2.4, 4.4), r: rr(0, 6.28), w: rr(-1.5, 1.5), cara: i % 4, c: null, piso, roce: 5 }); }
    for (let i = 0; i < 16 * Math.max(0.6, this.factor); i++) { const a = rr(0, 6.28), v = rr(1, 4); this.nace({ x: x + Math.cos(a) * 0.5, y: y + rr(0.2, 1), z: z + Math.sin(a) * 0.5, vx: vx * 0.8 + Math.cos(a) * v, vy: rr(1.6, 4.6), vz: vz * 0.8 + Math.sin(a) * v, t: -rr(0.08, 0.3), T: rr(1.5, 2.6), s0: 1.1, s1: rr(3, 4.6), g: rr(0, 6.28), w: rr(-0.5, 0.5), cara: i % 4, c: rr(0.07, 0.17), a: 0.72, piso, roce: 1.6 }); }
    this.chispas(x, y, z, 50, vx, vz, piso); this.lascas(x, y, z, 14, vx * 1.6, vz * 1.6, piso);
  }
  suelta(o: Object3D, vx: number, vy: number, vz: number, piso: number, vida = 7) { this.group.add(o); this.sueltos.push({ o, vx, vy, vz, wx: rr(-6, 6), wy: rr(-5, 5), wz: rr(-6, 6), t: 0, piso, vida }); }
  marca(id: number, x: number, y: number, z: number, yaw: number, a: number) {
    const p = this.ult.get(id); if (!p || a < 0.05) { if (a >= 0.05) this.ult.set(id, [x, y, z]); else this.ult.delete(id); return; }
    const dx = x - p[0], dz = z - p[2], l = Math.hypot(dx, dz); if (l < 0.45) return; this.ult.set(id, [x, y, z]); if (l > 5) return; const nx = (-dz / l) * 0.11, nz = (dx / l) * 0.11, k = this.mi++ % this.NM; void yaw;
    const A = [p[0] - nx, p[1] + 0.035, p[2] - nz], B = [p[0] + nx, p[1] + 0.035, p[2] + nz], C = [x + nx, y + 0.035, z + nz], D = [x - nx, y + 0.035, z - nz]; this.mp.set([...A, ...B, ...C, ...A, ...C, ...D], k * 18); for (let i = 0; i < 6; i++) this.mc.set([1, 1, 1, a * 0.72], k * 24 + i * 4);
    const P = this.marcas.geometry.getAttribute('position') as BufferAttribute, K = this.marcas.geometry.getAttribute('color') as BufferAttribute; P.addUpdateRange(k * 18, 18); K.addUpdateRange(k * 24, 24); P.needsUpdate = K.needsUpdate = true;
  }
  /** Fuerza una instancia de cada efecto para que su shader se compile en la carga. */
  muestra(on: boolean) { this.nube.muestra(on); for (const m of [this.sm, this.lm, this.dm]) { if (on) m.setMatrixAt(0, this.m.makeTranslation(0, -80, 0)); m.count = on ? 1 : 0; m.instanceMatrix.needsUpdate = true; } }
  /** `ojo` es la cámara: ordena humo y fuego de lejos a cerca. */
  update(dt: number, ojo?: { x: number; y: number; z: number }) {
    const N = this.nube; N.empieza(); let n = 0; const mueve = (p: Humo | Llama) => { const k = Math.exp(-p.roce * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= k; p.vz *= k; if (p.roce) p.vy *= Math.exp(-p.roce * 0.45 * dt); };
    if (!this.h.length && !this.s.length && !this.sueltos.length && !this.f.length && !this.l.length && !this.d.length && !this.bum) { this.dm.count = this.sm.count = this.lm.count = 0; N.termina(); return; }
    this.h = this.h.filter((p) => (p.t += dt) < p.T); for (const p of this.h) { if (p.t < 0) continue; mueve(p); const t = p.t / p.T, s = p.s0 + (p.s1 - p.s0) * (1 - (1 - t) ** 2.2); N.pon({ x: p.x, y: Math.max(p.y, p.piso + s * 0.22), z: p.z, s, t, giro: p.g + p.w * p.t, cara: p.cara, fuego: false, r: p.tinte ? p.tinte[0] : p.c, g: p.tinte ? p.tinte[1] : p.c * 0.98, b: p.tinte ? p.tinte[2] : p.c * 1.03, a: p.a * Math.min(1, t * 9 + 0.35) * (1 - t) ** 0.9, piso: p.piso, alto: 1 }); }
    if (this.f.length) { const nuevos: Humo[] = []; this.f = this.f.filter((p) => { p.t += dt; if (p.t < p.T) return true; if (!p.c && r() < 0.3 * this.factor + 0.08) nuevos.push({ x: p.x, y: p.y, z: p.z, vx: p.vx * 0.8, vy: rr(1, 2.2), vz: p.vz * 0.8, t: 0, T: rr(0.8, 1.5), s0: p.s * 0.8, s1: p.s * rr(1.8, 2.6), g: p.r, w: p.w * 0.4, cara: p.cara, c: rr(0.06, 0.16), a: 0.5, piso: p.piso, roce: 1.4 }); return false; }); for (const q of nuevos) this.nace(q);
      for (const p of this.f) { if (p.t < 0) continue; mueve(p); const t = p.t / p.T, s = p.s * (0.55 + 0.75 * Math.sqrt(t)); N.pon({ x: p.x, y: p.y, z: p.z, s, t, giro: p.roce ? p.r + p.w * p.t : Math.sin(p.r + p.t * 9) * 0.35, cara: p.cara, fuego: true, r: p.c ? p.c.r : 1, g: p.c ? p.c.g : 0.46, b: p.c ? p.c.b : 0.12, a: Math.min(1, 0.4 + t * 8) * (1 - t * t * 0.5), piso: -99, alto: p.roce ? 1 : 1.55 }); } }
    if (this.bum) { const b = this.bum; b.t += dt; const q = Math.max(0, 1 - b.t / 0.85); if (q <= 0) this.bum = null; else lumbre.suma(b.x, b.y, b.z, 8 + 7 * q, 2.4 * q * q, 1.15 * q * q, 0.4 * q * q); }
    N.termina(ojo);
    n = 0; this.s = this.s.filter((p) => (p.t += dt) < p.T);
    for (const p of this.s) { p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.piso) { p.y = p.piso; p.vy *= -0.42; p.vx *= 0.75; p.vz *= 0.75; } const v = this.v.set(p.vx, p.vy, p.vz), l = v.length() || 1, k = 1 - p.t / p.T; this.q.setFromUnitVectors(this.up, v.multiplyScalar(1 / l)); this.m.compose(this.pv.set(p.x, p.y, p.z), this.q, this.ps.set(0.036 * p.g * (0.4 + 0.6 * k), 0.036 * p.g * (0.4 + 0.6 * k), (p.corta ? 0.07 : Math.min(1.1, 0.06 + l * 0.055)) * (0.35 + 0.65 * k))); this.sm.setMatrixAt(n, this.m); this.sm.setColorAt(n, k > 0.86 ? this.col.setRGB(1.6, 1.2, 0.6) : this.col.setRGB(1.25 * (0.35 + k), 0.18 + 0.62 * k * k, 0.04 + 0.2 * k * k)); n++; }
    this.sm.count = n; this.sm.instanceMatrix.needsUpdate = true; if (this.sm.instanceColor) this.sm.instanceColor.needsUpdate = true;
    n = 0; if (this.l.length) { this.l = this.l.filter((p) => (p.t += dt) < 2.6); for (const p of this.l) { p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.piso) { p.y = p.piso; p.vy *= -0.3; const k = Math.exp(-6 * dt); p.vx *= k; p.vz *= k; p.w *= k; } this.o.position.set(p.x, p.y, p.z); this.o.rotation.set((p.rx += p.w * dt), 0, (p.rz += p.w * 0.7 * dt)); const s = p.t > 2.2 ? (2.6 - p.t) / 0.4 : 1; this.o.scale.set(0.2 * s * p.e, 0.035 * s, 0.13 * s * p.e); this.o.updateMatrix(); this.lm.setMatrixAt(n, this.o.matrix); this.lm.setColorAt(n, p.k === 1 ? this.col.setRGB(0.04, 0.035, 0.05) : p.k === 2 ? this.col.setRGB(0.75, 1, 1.05) : p.c ? this.col.copy(p.c) : this.col.setRGB(0.5, 0.48, 0.52)); n++; } this.lm.instanceMatrix.needsUpdate = true; this.lm.instanceColor!.needsUpdate = true; } this.lm.count = n;
    n = 0; if (this.d.length && this.ojo) { this.d = this.d.filter((p) => (p.t += dt) < p.T + dt); for (const p of this.d) { const t = Math.min(1, p.t / p.T), s = p.s * (0.55 + 0.6 * Math.sqrt(t)); this.o.position.set(p.x, p.y, p.z); this.o.quaternion.copy(this.ojo); this.o.rotateZ(p.r); this.o.scale.set(s, s * 0.8, s); this.o.updateMatrix(); this.dm.setMatrixAt(n, this.o.matrix); const b = 1 - t; this.dm.setColorAt(n, this.col.setRGB(1.5 * b, 1.05 * b, 0.6 * b)); n++; } this.dm.instanceMatrix.needsUpdate = true; this.dm.instanceColor!.needsUpdate = true; } this.dm.count = n;
    this.sueltos = this.sueltos.filter((p) => { p.t += dt; p.vy -= 13 * dt; p.o.position.x += p.vx * dt; p.o.position.y += p.vy * dt; p.o.position.z += p.vz * dt; p.o.rotation.x += p.wx * dt; p.o.rotation.y += p.wy * dt; p.o.rotation.z += p.wz * dt; if (p.o.position.y < p.piso) { p.o.position.y = p.piso; if (p.vy < -1.5) p.vy *= -0.35; else p.vy = 0; const k = Math.exp(-5 * dt); p.vx *= k; p.vz *= k; p.wx *= k; p.wy *= k; p.wz *= k; } if (p.t > p.vida) { this.group.remove(p.o); return false; } return true; });
    void Euler;
  }
}
