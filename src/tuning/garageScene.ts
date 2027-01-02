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
import { amuebla, bajaPieza, materialTaller, MEDIDA, type PiezaTaller } from './piezasTaller';
import type { CofreAbierto } from '../car/cofre';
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
    taller(w, luz);
    luz.pon(0, 6.5, 0, [1, 0.82, 0.62], 1.25, 12); luz.pon(5, 6, 6, [1, 0.7, 0.45], 0.8, 10); luz.pon(-5, 6, -6, [0.5, 0.6, 1], 0.7, 10);
    const mw = worldMaterial(), me = worldMaterial(true, 0.85), mg = groundMaterial({ wet: true }), mh = haloMaterial(); this.mats = [mw, me, mg, mh]; fac.setGround(() => 0); for (const b of [fac, w, g]) b.bake(luz.hornea);
    const fg = fac.geometry(), a = new Mesh(fg, mw), e = new Mesh(fg, me); e.renderOrder = -2; const p = new Mesh(g.geometry(), mg); p.renderOrder = -1; const h = new Mesh(hl.geometry(), mh); h.renderOrder = 5; this.group.add(a, e, new Mesh(w.geometry(), mw), p, h);
    this.suelta = amuebla(this.group, luz); this.auto = new CarModel(setup); this.auto.setNoche(0); this.auto.alRas(); this.giro.add(this.auto.root, this.espejo); this.giro.rotation.y = 0.65; this.group.add(this.giro, this.fuego.malla); this.refleja();
  }
  /** El reflejo es el mismo coche con Y invertida debajo del piso translúcido. */
  private refleja() { this.espejo.clear(); const c = this.auto.root.clone(true); c.scale.y = -1; c.position.y = -0.03; const fuera: Object3D[] = []; c.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.renderOrder = -2; if ((m.material as { depthWrite?: boolean }).depthWrite === false) fuera.push(o); } }); fuera.forEach((o) => o.removeFromParent()); this.espejo.add(c); }
  // --- cofre y motor
  private cof: CofreAbierto | null = null; private quiere = false; private motorId = ''; private mMotor: ShaderMaterial | null = null; private motor: Mesh | null = null; private baja = 0; private nMotor = 0;
  /** Abre el cofre con el motor elegido o lo cierra. */
  abreCofre(si: boolean) { this.quiere = si; if (si) void this.ponMotor(); }
  private async ponMotor() {
    const id = `motor_${piezaDe(this.auto.setup, 'motor').forma!}` as PiezaTaller, n = ++this.nMotor; let m; try { m = await bajaPieza(id); } catch { return; } if (n !== this.nMotor || !this.quiere) return;
    if (!this.cof) { this.cof = this.auto.cofre(); if (!this.cof) return; this.cof.pon(0); } if (this.motorId === id && this.motor?.parent === this.cof.lugar) return;
    this.motor?.removeFromParent(); this.mMotor?.dispose(); this.mMotor = materialTaller(m.map, this.luces, { brillo: 0.5, claro: 0.92, corte: 0.26 }); this.motor = new Mesh(m.lod[0], this.mMotor); const q = this.cof.hueco, M = MEDIDA[id], e = Math.min((q.x * 2 * 0.8) / M.w, ((q.z1 - q.z0) * 1.14) / M.d, 1.22); this.motor.scale.setScalar(e); this.motor.position.set(0, q.y - 0.035 - M.h * e, (q.z0 + q.z1) / 2 + 0.02); this.cof.lugar.add(this.motor); this.motorId = id; this.baja = 1; this.refleja();
  }
  private cierraYa() { if (!this.cof) return; this.cof.cierra(); this.cof = null; this.motorId = ''; }
  private mueveCofre(dt: number) {
    const c = this.cof; if (!c) return; if (this.baja > 0) { this.baja = Math.max(0, this.baja - dt * 2.2); const b = this.baja; c.lugar.position.y = b * b * 0.55; } if (this.motor) this.motor.visible = c.k > 0.05;
    const m = this.quiere && this.motor ? 1 : 0; if (c.k !== m) { c.pon(Math.max(0, Math.min(1, c.k + Math.sign(m - c.k) * dt * 1.5))); if (!m && c.k === 0) this.cierraYa(); this.refleja(); }
  }
  pon(s: Setup) { const ab = !!this.cof; this.cierraYa(); this.auto.apply(s); this.auto.alRas(); this.auto.update(0, 0, 0, [false, false, false, false], 0, 0); this.auto.setNoche(0); this.refleja(); if (ab && this.quiere) { void this.ponMotor().then(() => { this.cof?.pon(1); this.refleja(); }); } }
  /** Escupe fuego por el escape al probar motor, escape o color de llama. */
  llama(k: number) { if (!this.cola.length) { let t = 0; for (let i = 0; i < 2 + Math.round(k * 2); i++) { this.cola.push(t); t += 0.08 + Math.random() * 0.13; } } this.cf.set(piezaDe(this.auto.setup, 'flama').color!); }
  /** Gira con suavidad hasta mostrar un lado del coche. */
  muestra(a: number) { const d = a - this.giro.rotation.y; this.meta = this.giro.rotation.y + Math.atan2(Math.sin(d), Math.cos(d)); this.pausa = 8; } private meta: number | null = null; gira(d: number) { this.meta = null; this.giro.rotation.y += d; }
  private cola: number[] = []; private tem = 0; private dv = [0, 0];
  update(dt: number) {
    this.mueveCofre(Math.min(dt, 0.05)); lumbre.limpia(); this.fuego.empieza(dt); this.kf = Math.max(0, this.kf - dt * 11); for (let i = 0; i < this.cola.length; i++) this.cola[i] -= dt; if (this.cola.length && this.cola[0] <= 0) { this.cola.shift(); this.kf = 0.75 + Math.random() * 0.35; this.tem = 1; }
    this.tem = Math.max(0, this.tem - dt * 5); const b = this.auto.body, n = [(Math.random() - 0.5) * 0.02 * this.tem, (Math.random() - 0.5) * 0.022 * this.tem]; b.position.y += n[0] - this.dv[0]; b.rotation.z += n[1] - this.dv[1]; this.dv = n;
    if (this.kf > 0 && this.cf.r + this.cf.g + this.cf.b > 0.02) { b.updateWorldMatrix(true, false); this.fuego.pon(b.matrixWorld, this.auto.bocas, Math.min(1, this.kf), 0, this.cf, 0); } this.fuego.termina(); this.pausa = Math.max(0, this.pausa - dt); if (this.meta !== null) { const d = this.meta - this.giro.rotation.y; this.giro.rotation.y += d * (1 - Math.exp(-7 * dt)); if (Math.abs(d) < 0.01) this.meta = null; } if (!this.pausa) this.giro.rotation.y += this.vel * dt;
  }
  private suelta: () => void; dispose() { this.cierraYa(); this.mMotor?.dispose(); this.suelta(); lumbre.limpia(); this.auto.dispose(); this.mats.forEach((m) => m.dispose()); this.group.traverse((o) => { const m = o as Mesh; if (m.geometry) m.geometry.dispose(); }); }
}

/** Luces de trabajo, Los muebles y la herramienta son modelos aparte (piezasTaller.ts). */
function taller(b: MeshBuilder, luz: Luces) {
  const N = hex(0x24222c);
  luz.pon(-5.1, 3, -5.7, [1, 0.9, 0.72], 1.35, 6); luz.pon(5.2, 3.4, -5.4, [0.55, 0.8, 1], 1.15, 6); luz.pon(7, 3.2, -2.6, [1, 0.72, 0.45], 1, 5.5); luz.pon(-7.2, 3.1, -1.6, [0.95, 0.55, 1], 1.1, 5.5); luz.pon(7, 2.8, 1.8, [1, 0.75, 0.5], 0.9, 5); luz.pon(0, 4.2, -6.4, [0.75, 0.6, 1], 1.1, 6.5);
  // travesaño del elevador y lámparas de trabajo colgadas
  b.box(0, 3.42, -8, 4.6, 0.2, 0.34, hex(0x2f6fb0)); for (const [x, z, g] of [[-5.1, -5.7, 0.66], [5.2, -5.4, -0.62], [0, -6.4, 0]] as const) { b.place(x, 0, z, g); b.box(0, 3.72, 0, 1.9, 0.09, 0.26, N); b.box(0, 3.665, 0, 1.78, 0.03, 0.16, [1, 0.95, 0.85], L.EMIS); for (const k of [-0.8, 0.8]) b.bar([k, 3.75, 0], [k, 5.4, 0], 0.02, N); b.reset(); }
}
