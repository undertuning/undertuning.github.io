import { Color, Group, Matrix4, Mesh, Object3D, ShaderMaterial, Vector3 } from 'three';
import { L, MeshBuilder, V3, hex } from '../game/meshbuilder';
import { env, groundMaterial, haloMaterial, worldMaterial } from '../game/materials';
import { mulberry32 } from '../game/rng';
import { CarModel } from '../car/carModel';
import { FuegoEscape } from '../game/escape';
import { lumbre } from '../game/materials';
import { piezaDe } from './setup';
import { Luces } from '../track/bakedLights';
import { fachada } from '../track/facade';
import { cajaMadera } from '../track/props';
import { sinClima } from '../track/clima';
import { Cielo } from '../track/sky';
import type { Setup } from './setup';

/** Patio de exhibición nocturna: base giratoria, neón y piso mojado que refleja al coche. */
export class GarageScene {
  group = new Group(); auto: CarModel; giro = new Group(); private espejo = new Group(); luces: Luces; private mats: ShaderMaterial[] = []; vel = 0.22; pausa = 0; private fuego = new FuegoEscape(); private kf = 0; private cf = new Color();
  constructor(setup: Setup) {
    sinClima();
    env.uFogA.value.set(0.15, 0.1, 0.24); env.uFogB.value.set(0.15, 0.1, 0.24); env.uFog.value.set(30, 90, 0.9); env.uSun.value.set(0, 0.2, 1);
    this.group.add(new Cielo('noche', new Vector3(0, 0, 1))); const luz = (this.luces = new Luces((nx, ny, nz, _y, o) => { const u = ny * 0.5 + 0.5; o[0] = 0.17 + 0.08 * u + nx * 0.02; o[1] = 0.13 + 0.08 * u; o[2] = 0.24 + 0.16 * u + nz * 0.02; }));
    const fac = new MeshBuilder(), hl = new MeshBuilder(), w = new MeshBuilder(), g = new MeshBuilder(), r = mulberry32(2025), S = 10.5;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, nx = -Math.sin(a), nz = -Math.cos(a), tx = nz, tz = -nx, l = 2 * S * Math.tan(Math.PI / 8) + 0.02, ox = -nx * S - (tx * l) / 2, oz = -nz * S - (tz * l) / 2; fachada({ fac, halo: hl }, luz, r, new Matrix4().set(tx, 0, nx, ox, 0, 1, 0, 0, tz, 0, nz, oz, 0, 0, 0, 1), l, k % 3 === 1 ? 'industrial' : 'calle', { neon: 2, escalera: k % 2 === 0, h: 9 + r() * 3 }); }
    for (let x = -14; x < 14; x += 1.4) for (let z = -14; z < 14; z += 1.4) g.quad([x, 0, z + 1.4], [x + 1.4, 0, z + 1.4], [x + 1.4, 0, z], [x, 0, z], hex(0x6d667c));
    for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, b = ((k + 1) / 24) * 6.2832, P = (t: number, q: number, y: number): V3 => [Math.sin(t) * q, y, Math.cos(t) * q], R = 3.35; w.quad(P(a, R + 0.1, 0.015), P(b, R + 0.1, 0.015), P(b, R, 0.02), P(a, R, 0.02), k % 2 ? hex(0xff9a3c) : hex(0xffc070), L.EMIS); }
    for (const [x, z, y, s] of [[7.4, 4.4, 0.4, 1.2], [6.4, 5.8, 1.0, 1.1], [-7.8, 3, 0.2, 1.3]]) { w.place(x, 0, z, y); cajaMadera(w, s); w.reset(); }
    for (let k = 0; k < 4; k++) w.cyl(-6.6, k * 0.25, 5.6, 0.36, 0.36, 0.23, 12, hex(0x24222c)); for (let k = 0; k < 3; k++) w.cyl(-5.8, k * 0.25, 6.3, 0.36, 0.36, 0.23, 12, hex(0x24222c));
    taller(w, luz);
    luz.pon(0, 6.5, 0, [1, 0.82, 0.62], 1.25, 12); luz.pon(5, 6, 6, [1, 0.7, 0.45], 0.8, 10); luz.pon(-5, 6, -6, [0.5, 0.6, 1], 0.7, 10);
    const mw = worldMaterial(), me = worldMaterial(true, 0.85), mg = groundMaterial({ wet: true }), mh = haloMaterial(); this.mats = [mw, me, mg, mh]; fac.setGround(() => 0); for (const b of [fac, w, g]) b.bake(luz.hornea);
    const fg = fac.geometry(), a = new Mesh(fg, mw), e = new Mesh(fg, me); e.renderOrder = -2; const p = new Mesh(g.geometry(), mg); p.renderOrder = -1; const h = new Mesh(hl.geometry(), mh); h.renderOrder = 5; this.group.add(a, e, new Mesh(w.geometry(), mw), p, h);
    this.auto = new CarModel(setup); this.auto.setNoche(0); this.giro.add(this.auto.root, this.espejo); this.giro.rotation.y = 0.65; this.group.add(this.giro, this.fuego.malla); this.refleja();
  }
  /** El reflejo es el mismo coche con Y invertida debajo del piso translúcido. */
  private refleja() { this.espejo.clear(); const c = this.auto.root.clone(true); c.scale.y = -1; c.position.y = -0.03; const fuera: Object3D[] = []; c.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.renderOrder = -2; if ((m.material as { depthWrite?: boolean }).depthWrite === false) fuera.push(o); } }); fuera.forEach((o) => o.removeFromParent()); this.espejo.add(c); }
  pon(s: Setup) { this.auto.apply(s); this.auto.update(0, 0, 0, [false, false, false, false], 0, 0); this.auto.setNoche(0); this.refleja(); }
  /** Escupe fuego por el escape al probar motor, escape o color de llama. */
  llama(k: number) { if (!this.cola.length) { let t = 0; for (let i = 0; i < 2 + Math.round(k * 2); i++) { this.cola.push(t); t += 0.08 + Math.random() * 0.13; } } this.cf.set(piezaDe(this.auto.setup, 'flama').color!); }
  /** Gira con suavidad hasta mostrar un lado del coche. */
  muestra(a: number) { const d = a - this.giro.rotation.y; this.meta = this.giro.rotation.y + Math.atan2(Math.sin(d), Math.cos(d)); this.pausa = 8; } private meta: number | null = null; gira(d: number) { this.meta = null; this.giro.rotation.y += d; }
  private cola: number[] = []; private tem = 0; private dv = [0, 0];
  update(dt: number) {
    lumbre.limpia(); this.fuego.empieza(dt); this.kf = Math.max(0, this.kf - dt * 11); for (let i = 0; i < this.cola.length; i++) this.cola[i] -= dt; if (this.cola.length && this.cola[0] <= 0) { this.cola.shift(); this.kf = 0.75 + Math.random() * 0.35; this.tem = 1; }
    this.tem = Math.max(0, this.tem - dt * 5); const b = this.auto.body, n = [(Math.random() - 0.5) * 0.02 * this.tem, (Math.random() - 0.5) * 0.022 * this.tem]; b.position.y += n[0] - this.dv[0]; b.rotation.z += n[1] - this.dv[1]; this.dv = n;
    if (this.kf > 0 && this.cf.r + this.cf.g + this.cf.b > 0.02) { b.updateWorldMatrix(true, false); this.fuego.pon(b.matrixWorld, this.auto.bocas, Math.min(1, this.kf), 0, this.cf, 0); } this.fuego.termina(); this.pausa = Math.max(0, this.pausa - dt); if (this.meta !== null) { const d = this.meta - this.giro.rotation.y; this.giro.rotation.y += d * (1 - Math.exp(-7 * dt)); if (Math.abs(d) < 0.01) this.meta = null; } if (!this.pausa) this.giro.rotation.y += this.vel * dt;
  }
  dispose() { lumbre.limpia(); this.auto.dispose(); this.mats.forEach((m) => m.dispose()); this.group.traverse((o) => { const m = o as Mesh; if (m.geometry) m.geometry.dispose(); }); }
}

/** Rincón de trabajo: gabinete de herramienta, motor en su soporte, pluma, torre de llantas, elevador y mesa. */
function taller(b: MeshBuilder, luz: Luces) {
  const R = hex(0xc23a2e), R2 = hex(0x8f2a24), N = hex(0x24222c), G = hex(0x8d8a98), G2 = hex(0x5f5b6c), A: V3 = [1, 0.72, 0.2], W = hex(0x9a6f42), llanta = (x: number, y: number, z: number, r = 0.36) => { b.cyl(x, y, z, r, r, 0.22, 14, N); b.cyl(x, y + 0.222, z, r * 0.64, r * 0.6, 0.012, 14, G); b.cyl(x, y + 0.235, z, r * 0.2, r * 0.2, 0.01, 8, G2); };
  // gabinete rojo con cajones, tablero y herramienta colgada
  b.place(-5.2, 0, -6.6, 0.62); b.box(0, 0.62, 0, 2.5, 1.0, 0.75, R); for (let i = 0; i < 4; i++) for (const x of [-0.62, 0.62]) { b.box(x, 0.27 + i * 0.235, 0.385, 1.14, 0.2, 0.03, R2); b.box(x, 0.33 + i * 0.235, 0.41, 0.8, 0.035, 0.035, G); } for (const x of [-1.05, 1.05]) for (const z of [-0.25, 0.25]) b.cyl(x, 0, z, 0.08, 0.08, 0.12, 8, N); b.box(0, 1.15, 0, 2.6, 0.06, 0.82, N); b.box(0, 2.05, -0.33, 2.6, 1.6, 0.06, hex(0x3a3550));
  for (let i = 0; i < 7; i++) { const x = -1.05 + i * 0.35, h = 0.35 + (i % 3) * 0.12; b.box(x, 2.25 - h / 2 + 0.2, -0.28, 0.05, h, 0.03, i % 2 ? G : A); b.box(x, 2.47, -0.28, 0.13, 0.12, 0.035, G); } b.box(-0.7, 1.32, 0.05, 0.5, 0.28, 0.3, A); b.box(-0.7, 1.49, 0.05, 0.3, 0.05, 0.06, N); b.cyl(0.6, 1.18, 0.1, 0.13, 0.13, 0.3, 10, hex(0x3f8fd0)); b.cyl(0.95, 1.18, 0, 0.1, 0.1, 0.24, 10, R); b.box(0, 2.95, 0.05, 2.3, 0.08, 0.16, N); b.box(0, 2.9, 0.05, 2.2, 0.04, 0.1, [1, 0.96, 0.86], L.EMIS); b.reset(); luz.pon(-4.9, 2.6, -6, [1, 0.92, 0.75], 1, 5.5);
  // motor V sobre soporte
  b.place(5.1, 0, -6.2, -0.7); for (const x of [-0.5, 0.5]) { b.bar([x, 0.08, -0.6], [x, 0.08, 0.6], 0.1, A); b.bar([x, 0.08, -0.1], [x * 0.5, 0.75, -0.1], 0.09, A); } b.box(0, 1.0, 0.1, 0.62, 0.5, 0.95, G2); b.box(0, 0.72, 0.1, 0.42, 0.2, 0.8, N); for (const k of [1, -1]) { for (let i = 0; i < 4; i++) { b.bar([k * 0.2, 1.2, -0.22 + i * 0.22], [k * 0.46, 1.5, -0.22 + i * 0.22], 0.2, G); b.bar([k * 0.42, 1.12, -0.22 + i * 0.22], [k * 0.66, 0.9, -0.22 + i * 0.22], 0.09, hex(0x9a6a4a), 0, 0.09, 6); } b.bar([k * 0.42, 1.55, -0.38], [k * 0.42, 1.55, 0.58], 0.24, R); b.bar([k * 0.68, 0.88, -0.35], [k * 0.68, 0.88, 0.75], 0.12, hex(0x9a6a4a), 0, 0.12, 6); } b.box(0, 1.52, 0.1, 0.34, 0.16, 0.7, G); b.cyl(0, 1.58, 0.1, 0.22, 0.22, 0.14, 12, hex(0xd8d4dc)); b.cyl(0, 1.72, 0.1, 0.24, 0.24, 0.03, 12, A);
  b.reset(); luz.pon(4.9, 3.2, -5.4, [0.55, 0.8, 1], 0.9, 5.5);
  // pluma hidráulica junto al motor
  b.place(7, 0, -4.4, -1.1); for (const x of [-0.45, 0.45]) b.bar([x, 0.1, -0.7], [x * 0.8, 0.1, 1.2], 0.12, A); b.bar([0, 0.1, -0.6], [0, 1.9, -0.5], 0.17, A); b.bar([0, 1.85, -0.55], [0, 2.4, 1.2], 0.15, A); b.bar([0, 0.7, -0.5], [0, 2.05, 0.25], 0.09, G); b.bar([0, 2.35, 1.12], [0, 1.6, 1.12], 0.03, G2); b.box(0, 1.55, 1.12, 0.1, 0.14, 0.05, G); b.reset();
  // llantas y rines apilados
  for (const [x, z, n] of [[-7.3, -3.2, 4], [-6.55, -3.9, 3], [-7.6, -2.3, 2]]) for (let k = 0; k < n; k++) llanta(x + (k % 2) * 0.03, k * 0.235, z);
  // elevador de dos postes al fondo, con la marca de peligro
  for (const x of [-1.95, 1.95]) { b.box(x, 1.75, -7.6, 0.34, 3.5, 0.42, hex(0x2f6fb0)); b.box(x, 0.05, -7.6, 0.8, 0.1, 0.9, N); b.box(x, 0.35, -7.38, 0.36, 0.5, 0.04, A, L.HAZARD, { scale: 1 }); b.bar([x * 0.93, 0.35, -7.4], [x * 0.35, 0.3, -6.5], 0.12, A); } b.box(0, 3.55, -7.6, 4.2, 0.18, 0.3, hex(0x2f6fb0));
  // mesa con prensa y botes de pintura
  b.place(7.3, 0, 0.6, -1.5); b.box(0, 0.86, 0, 2.2, 0.1, 0.8, W, L.WOOD, { scale: 1.4 }); for (const x of [-1, 1]) for (const z of [-0.3, 0.3]) b.box(x, 0.42, z, 0.1, 0.84, 0.1, G2); b.box(0, 0.25, 0, 2, 0.05, 0.7, G2); ([0xd84ac0, 0x35d9ee, 0xffb24a, 0x5fe08a, 0xe8e2dc] as const).forEach((c, i) => { b.cyl(-0.85 + i * 0.28, 0.91, 0.05 + (i % 2) * 0.16, 0.09, 0.09, 0.24, 9, hex(c)); b.cyl(-0.85 + i * 0.28, 1.15, 0.05 + (i % 2) * 0.16, 0.05, 0.04, 0.06, 8, N); }); b.box(0.8, 1.02, 0.1, 0.22, 0.22, 0.34, hex(0x3a6fa0)); b.box(0.8, 1.1, 0.34, 0.2, 0.1, 0.1, G); for (const x of [-0.6, 0.1, 0.6]) b.box(x, 0.4, 0, 0.45, 0.26, 0.5, x > 0.3 ? R : W); b.reset(); luz.pon(6.6, 3, 0.6, [1, 0.75, 0.5], 0.8, 5);
  // líneas de trabajo en el piso y manchas de aceite
  for (const [x, z, r] of [[-3.9, -4.8, 0.45], [4.2, -4.6, 0.35], [3.7, 4.2, 0.4]]) for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, c = ((k + 1) / 10) * 6.283; b.tri([x, 0.012, z], [x + Math.sin(a) * r * (1 + 0.25 * Math.sin(k * 3)), 0.012, z + Math.cos(a) * r], [x + Math.sin(c) * r * (1 + 0.25 * Math.sin((k + 1) * 3)), 0.012, z + Math.cos(c) * r], hex(0x14111a)); }
}
