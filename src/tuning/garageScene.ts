import { Group, Matrix4, Mesh, Object3D, ShaderMaterial, Vector3 } from 'three';
import { L, MeshBuilder, V3, hex } from '../game/meshbuilder';
import { env, groundMaterial, haloMaterial, worldMaterial } from '../game/materials';
import { mulberry32 } from '../game/rng';
import { CarModel } from '../car/carModel';
import { Luces } from '../track/bakedLights';
import { fachada } from '../track/facade';
import { cajaMadera } from '../track/props';
import { Cielo } from '../track/sky';
import type { Setup } from './setup';

/** Patio de exhibición nocturna: base giratoria, neón y piso mojado que refleja al coche. */
export class GarageScene {
  group = new Group(); auto: CarModel; giro = new Group(); private espejo = new Group(); luces: Luces; private mats: ShaderMaterial[] = []; vel = 0.22; pausa = 0;
  constructor(setup: Setup) {
    env.uFogA.value.set(0.15, 0.1, 0.24); env.uFogB.value.set(0.15, 0.1, 0.24); env.uFog.value.set(30, 90, 0.9); env.uSun.value.set(0, 0.2, 1);
    this.group.add(new Cielo('noche', new Vector3(0, 0, 1))); const luz = (this.luces = new Luces((nx, ny, nz, _y, o) => { const u = ny * 0.5 + 0.5; o[0] = 0.17 + 0.08 * u + nx * 0.02; o[1] = 0.13 + 0.08 * u; o[2] = 0.24 + 0.16 * u + nz * 0.02; }));
    const fac = new MeshBuilder(), hl = new MeshBuilder(), w = new MeshBuilder(), g = new MeshBuilder(), r = mulberry32(2025), S = 10.5;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, nx = -Math.sin(a), nz = -Math.cos(a), tx = nz, tz = -nx, l = 2 * S * Math.tan(Math.PI / 8) + 0.02, ox = -nx * S - (tx * l) / 2, oz = -nz * S - (tz * l) / 2; fachada({ fac, halo: hl }, luz, r, new Matrix4().set(tx, 0, nx, ox, 0, 1, 0, 0, tz, 0, nz, oz, 0, 0, 0, 1), l, k % 3 === 1 ? 'industrial' : 'calle', { neon: 2, escalera: k % 2 === 0, h: 9 + r() * 3 }); }
    for (let x = -14; x < 14; x += 1.4) for (let z = -14; z < 14; z += 1.4) g.quad([x, 0, z + 1.4], [x + 1.4, 0, z + 1.4], [x + 1.4, 0, z], [x, 0, z], hex(0x6d667c));
    for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, b = ((k + 1) / 24) * 6.2832, P = (t: number, q: number, y: number): V3 => [Math.sin(t) * q, y, Math.cos(t) * q], R = 3.35; w.quad(P(a, R + 0.1, 0.015), P(b, R + 0.1, 0.015), P(b, R, 0.02), P(a, R, 0.02), k % 2 ? hex(0xff9a3c) : hex(0xffc070), L.EMIS); }
    for (const [x, z, y, s] of [[7.4, 4.4, 0.4, 1.2], [6.4, 5.8, 1.0, 1.1], [-7.8, 3, 0.2, 1.3]]) { w.place(x, 0, z, y); cajaMadera(w, s); w.reset(); }
    for (let k = 0; k < 4; k++) w.cyl(-6.6, k * 0.25, 5.6, 0.36, 0.36, 0.23, 12, hex(0x24222c)); for (let k = 0; k < 3; k++) w.cyl(-5.8, k * 0.25, 6.3, 0.36, 0.36, 0.23, 12, hex(0x24222c));
    luz.pon(0, 6.5, 0, [1, 0.82, 0.62], 1.25, 12); luz.pon(5, 6, 6, [1, 0.7, 0.45], 0.8, 10); luz.pon(-5, 6, -6, [0.5, 0.6, 1], 0.7, 10);
    const mw = worldMaterial(), me = worldMaterial(true, 0.85), mg = groundMaterial({ wet: true }), mh = haloMaterial(); this.mats = [mw, me, mg, mh]; fac.setGround(() => 0); for (const b of [fac, w, g]) b.bake(luz.hornea);
    const fg = fac.geometry(), a = new Mesh(fg, mw), e = new Mesh(fg, me); e.renderOrder = -2; const p = new Mesh(g.geometry(), mg); p.renderOrder = -1; const h = new Mesh(hl.geometry(), mh); h.renderOrder = 5; this.group.add(a, e, new Mesh(w.geometry(), mw), p, h);
    this.auto = new CarModel(setup); this.auto.setNoche(0); this.giro.add(this.auto.root, this.espejo); this.giro.rotation.y = 0.65; this.group.add(this.giro); this.refleja();
  }
  /** El reflejo es el mismo coche con Y invertida debajo del piso translúcido. */
  private refleja() { this.espejo.clear(); const c = this.auto.root.clone(true); c.scale.y = -1; c.position.y = -0.03; const fuera: Object3D[] = []; c.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.renderOrder = -2; if ((m.material as { depthWrite?: boolean }).depthWrite === false) fuera.push(o); } }); fuera.forEach((o) => o.removeFromParent()); this.espejo.add(c); }
  pon(s: Setup) { this.auto.apply(s); this.auto.update(0, 0, 0, [false, false, false, false], 0, 0); this.auto.setNoche(0); this.refleja(); }
  update(dt: number) { this.pausa = Math.max(0, this.pausa - dt); if (!this.pausa) this.giro.rotation.y += this.vel * dt; }
  dispose() { this.auto.dispose(); this.mats.forEach((m) => m.dispose()); this.group.traverse((o) => { const m = o as Mesh; if (m.geometry) m.geometry.dispose(); }); }
}
