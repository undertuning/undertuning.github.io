import { Color, Group, Mesh, MeshBasicMaterial, Object3D, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import { CarModel } from '../car/carModel';
import { reflejo } from '../car/carMaterial';
import { cargaModelo } from '../car/modelos';
import { TraficoModel } from '../car/trafficModel';
import { enFantasma } from '../modes/ghost';
import type { Carrera } from '../modes/race';
import { modeloDe, type Setup } from '../tuning/setup';
import { BridgeScene, type Escena3D } from '../track/bridgeScene';
import { B, BridgeTrack } from '../track/bridgeTrack';
import { ATAJOS, BASURA, relieve, RUTA } from '../track/cityLayout';
import { CityScene } from '../track/cityScene';
import { CityTrack } from '../track/cityTrack';
import { audio } from './audio';
import { CamaraCarrera } from './camera';
import { entorno, LucesCoche } from './envmap';
import { Efectos } from './fx';
import { L, MeshBuilder, RGB, V3 } from './meshbuilder';
import { worldMaterial } from './materials';
import { lerp, wrapAngle } from './rng';

/** 2 = alto, 1 = medio, 0 = ligero. Solo cambia el dibujo; la simulación es la misma. */
export type Nivel = 0 | 1 | 2;
let ciudadCache: { tr: CityTrack; es: CityScene } | null = null;

/** Dibuja una Carrera: escenario, coches, tráfico, efectos, cámara y sonido. No decide nada del juego. */
export class RaceView {
  scene = new Scene(); cam = new CamaraCarrera(); fx: Efectos; escena!: Escena3D; private luces: LucesCoche; private autos: CarModel[] = []; private traf: TraficoModel; private fant: CarModel | null = null; private puerta = new Group(); private guias: Mesh | null = null; private cpVisto = -1; private tHumo = 0; private toca = false; private noche: boolean; private tmpC = new Color(); private muelle: { p: number; r: number; y: number; vp: number; vr: number; vy: number }[] = []; private pose = { x: 0, y: 0, z: 0, yaw: 0 }; private mg = worldMaterial(); private tRoce = 0; fantVisible = false; private nf = 0;
  constructor(private r: WebGLRenderer, public c: Carrera, private q: Nivel, private setupFant?: Setup) { this.noche = c.cfg.track.id === 'ciudad'; this.luces = new LucesCoche(this.noche ? 'noche' : 'atardecer'); this.fx = new Efectos(this.noche); this.traf = new TraficoModel(this.noche); }

  async prepara(prog: (p: number) => void) {
    await Promise.all([...this.c.corredores.map((x) => x.setup), this.setupFant].map((s) => { const id = s && modeloDe(s); return id ? cargaModelo(id) : null; }));
    const tr = this.c.cfg.track, cede = () => new Promise<void>((ok) => setTimeout(ok));
    if (tr instanceof CityTrack) {
      if (!ciudadCache) { const es = new CityScene(tr, true); for (const p of es.construye()) { prog(p * 0.72); await cede(); } for (const p of es.precalienta(this.r)) { prog(0.72 + p * 0.14); await cede(); } ciudadCache = { tr, es }; } else { ciudadCache.es.cambia(tr); }
      ciudadCache.tr = tr; this.escena = ciudadCache.es; this.haceGuias();
    } else this.escena = new BridgeScene(tr as BridgeTrack);
    prog(0.87); await cede(); this.scene.environment = entorno(this.r, this.noche ? 'noche' : 'atardecer'); this.scene.environmentIntensity = this.noche ? 0.95 : 0.75; if (this.noche) { reflejo.uCielo.value.set(0.3, 0.24, 0.5); reflejo.uSuelo.value.set(0.05, 0.035, 0.07); } else { reflejo.uCielo.value.set(0.85, 0.42, 0.5); reflejo.uSuelo.value.set(0.16, 0.09, 0.1); } this.scene.add(this.escena.group, this.luces, this.fx.group, this.traf.group, this.puerta);
    for (const x of this.c.corredores) { const m = new CarModel(x.setup, x !== this.c.yo || this.q === 0); m.setNoche(this.noche ? 1 : 0); if (!this.noche) m.sombra(0, -1.6, 1.45); this.autos.push(m); this.scene.add(m.root); await cede(); }
    if (this.c.cfg.fantasma) { this.fant = new CarModel(this.setupFant ?? this.c.cfg.jugador.setup, true); this.fant.setNoche(0); this.fant.fantasma(); this.scene.add(this.fant.root); }
    prog(0.94); if (this.escena instanceof CityScene) this.scene.add(this.escena.muestraTrozo()); this.hacePuertas(); this.calidad(this.q); const y = this.c.yo.sim; this.escena.update(y.x, y.y, y.z, (this.s0 + this.c.yo.avance), true); this.frame(0, true); await cede(); if (this.r.getContext().getExtension('KHR_parallel_shader_compile')) await this.r.compileAsync(this.scene, this.cam.cam); else this.r.compile(this.scene, this.cam.cam);
    // dibuja ya dos cuadros completos fuera de pantalla: texturas, búferes y shaders quedan listos antes de la cuenta
    const t = new WebGLRenderTarget(64, 64); this.fx.muestra(true); for (const p of this.puerta.children) p.visible = true; this.r.setRenderTarget(t); for (let i = 0; i < 2; i++) { this.r.render(this.scene, this.cam.cam); await cede(); } this.r.setRenderTarget(null); t.dispose(); this.fx.muestra(false); this.cpVisto = -1; this.puertas(); prog(1);
  }
  private get s0() { return (this.c.cfg.track as unknown as { s0: number }).s0; }
  calidad(q: Nivel) { this.q = q; this.fx.factor = [0.4, 0.7, 1][q]; if (this.escena instanceof CityScene) { this.escena.espejoOn = q > 0; this.escena.radioEspejo = q > 1 ? 125 : 62; this.escena.vista = [120, 150, 185][q]; } if (this.escena instanceof BridgeScene) this.escena.vista = [6, 7, 9][q]; }

  frame(dt: number, fuerza = false) {
    const c = this.c, a = c.alfa, yo = c.yo.sim; let py = 0; this.toca = (this.tHumo -= dt) <= 0; if (this.toca) this.tHumo = 0.045;
    c.corredores.forEach((x, i) => {
      const s = x.sim, m = this.autos[i], p = c.prev[i] ?? s, X = lerp(p.x, s.x, a), Y = lerp(p.y, s.y, a), Z = lerp(p.z, s.z, a), yaw = p.yaw + wrapAngle(s.yaw - p.yaw) * a; m.root.position.set(X, Y, Z); 
      if (x === c.yo) { Object.assign(this.pose, { x: X, y: Y, z: Z, yaw }); py = Y; }
      const lean = Math.max(-0.075, Math.min(0.075, s.yawRate * s.vel * 0.0036)), dive = Math.max(-0.045, Math.min(0.05, -s.accel * 0.0032)); // carrocería: balanceo e inclinación
      const k = (this.muelle[i] ??= { p: 0, r: 0, y: 0, vp: 0, vr: 0, vy: 0 }), h = Math.min(dt, 0.033); k.vp += (-190 * k.p - 11 * k.vp) * h; k.vr += (-190 * k.r - 11 * k.vr) * h; k.vy += (-240 * k.y - 13 * k.vy) * h; k.p += k.vp * h; k.r += k.vr * h; k.y += k.vy * h; // la carrocería cabecea y se ladea con cada golpe
      const roll = s.roll, pitch = s.pitch; m.root.rotation.set(0, yaw, 0); m.update(dt, s.vel, -s.steer * (s.derrape ? -0.45 : 1) * Math.max(0.12, 0.5 - Math.abs(s.vel) * 0.006), s.ponchadas, roll - lean + this.muelle[i].r, pitch + dive + this.muelle[i].p, s.volcado ? 0.75 : Math.abs(roll) > 0.6 ? 0.35 : 0);
      m.setFaros(!s.volcado && !s.dano.muerto); m.freno(s.frenando); if (s.ponchadas.some(Boolean) && Math.abs(s.vel) > 6) m.body.position.y += Math.sin(performance.now() * 0.05) * 0.012;
      m.body.position.y += Math.max(-0.05, k.y);
      if (x !== c.yo) { const d = (X - this.pose.x) ** 2 + (Z - this.pose.z) ** 2; m.detalle(d > 1200 ? 2 : d > 120 || !this.q ? 1 : 0); m.root.visible = d < 260000; } else m.detalle(this.q ? 0 : 1);
      m.syncDamage(s.dano, (o, slot) => this.suelta(m, o, slot, s)); m.abolla(); this.eventos(x === c.yo, s, k); this.rodada(i, s, dt);
    });
    this.traf.update(c.trafico.v, this.pose.x, this.pose.z, [330, 470, 620][this.q]);
    if (this.fant && c.cfg.fantasma) { const g = enFantasma(c.cfg.fantasma, Math.max(0, c.t)); this.fant.root.visible = this.fantVisible = !g.fin && c.estado !== 'fin'; this.fant.root.position.set(g.x, g.y, g.z); this.fant.root.rotation.y = g.yaw; this.fant.update(dt, g.v, 0, [false, false, false, false], 0, 0); }
    if (this.nf % 6 === 0) audio.fuego(yo.dano.fuego || yo.dano.muerto ? 1 : 0); this.puertas(); this.cam.sigue(yo, dt, this.pose); this.escena.update(this.pose.x, py, this.pose.z, this.s0 + c.yo.avance, fuerza); if (!(this.nf++ % 4)) this.iluminar(dt * 4); this.fx.update(dt, this.cam.cam.position);
    this.tRoce -= dt;
  }
  private iluminar(dt: number) {
    const { x, y, z } = this.pose; this.luces.sigue(x, y, z, this.noche ? [[-4, 8, 3], [5, 5, -6]] : [[-2, 1.9, 9], [4, 7, -8]]); if (!(this.escena instanceof CityScene)) return;
    const l = this.escena.luces.cerca(x, z); if (!l) return; const s = l.map((o) => ({ o, k: Math.hypot(o.x - x, (o.y - y) * 0.6, o.z - z) - (o.r + o.g + o.b < 2.6 ? 1.5 : 0) })).sort((a, b) => a.k - b.k), f = 1 - Math.exp(-7 * dt); this.luces.neon.forEach((p, i) => { const q = s[i]?.o; if (!q) return; p.position.lerp({ x: q.x, y: q.y, z: q.z } as never, f || 1); p.color.lerp(this.tmpC.setRGB(q.r, q.g, q.b), f || 1); p.intensity = 34; });
  }
  private rodada(i: number, s: Carrera['yo']['sim'], dt: number) {
    const hum = this.toca; void dt; const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    for (const w of [2, 3]) { const [x, z] = s.rueda(w), k = s.suelo && !s.volcado ? s.slip : 0; this.fx.marca(i * 4 + w, x, s.y, z, s.yaw, k > 0.22 ? k : 0); if (hum && k > 0.26) this.fx.humo(x - sn * 0.3, s.y, z - cs * 0.3, s.vx * 0.12, s.vz * 0.12, 0.75 + k * 0.7, this.noche ? 0.8 : 0.95); }
    if (hum) { for (let w = 0; w < 4; w++) if (s.ponchadas[w] && s.rapidez > 9 && s.suelo) { const [x, z] = s.rueda(w); this.fx.chispas(x, s.y + 0.08, z, 2, s.vx * 0.5, s.vz * 0.5, s.y); } const D = s.dano, X = s.x + sn * 1.4, Z = s.z + cs * 1.4, lejos = (X - this.pose.x) ** 2 + (Z - this.pose.z) ** 2 > 8100; if (D.humo > 0 && !lejos && Math.random() < 0.25 + D.humo * 0.6) for (let q = 0; q < (D.humo > 0.6 ? 2 : 1); q++) this.fx.humo(X + (Math.random() - 0.5) * 0.9, s.y + 0.85, Z, s.vx * 0.94, s.vz * 0.94, 0.4 + D.humo * 0.36, 0.55 - D.humo * 0.45, 4.6); if ((D.fuego || D.muerto) && !lejos) for (let q = 0; q < (D.muerto ? 4 : 3); q++) this.fx.fuego(X, s.y + 0.85, Z, s.vx * 0.88, s.vz * 0.88, D.muerto ? 2 : 1.25 + (20 - D.vida) * 0.035); }
  }
  private eventos(yo: boolean, s: Carrera['yo']['sim'], k: { vp: number; vr: number; vy: number }) {
    for (const e of s.ev) {
      if (e.t === 'golpe') { this.fx.chispas(e.x, e.y, e.z, 5 + e.f * 1.1, s.vx, s.vz, s.y); if (e.f > 6) this.fx.lascas(e.x, e.y, e.z, Math.min(12, (e.f - 4) * 0.8), s.vx, s.vz, s.y); const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), q = Math.min(3.2, e.f * 0.14); k.vp -= (e.nx * sn + e.nz * cs) * q; k.vr += (e.nx * cs - e.nz * sn) * q * 0.9; k.vy += Math.min(1.6, e.f * 0.07); if (e.f > 9) for (let i = 0; i < 3; i++) this.fx.humo(e.x, e.y, e.z, s.vx * 0.3, s.vz * 0.3, 0.7, 0.55, 1.6); if (yo) { audio.choque(e.f); this.cam.golpe(e.f); this.vibra(Math.min(120, 18 + e.f * 5)); } }
      if (e.t === 'fuego' && yo) { audio.vidrio(); this.vibra([40, 30, 40]); } if (e.t === 'muere') { this.fx.explosion(s.x + Math.sin(s.yaw) * 1.3, s.y + 0.7, s.z + Math.cos(s.yaw) * 1.3, s.y, s.vx * 0.85, s.vz * 0.85); if (yo) { audio.explosion(); this.cam.golpe(20); this.vibra([120, 60, 200]); } }
      if (e.t === 'roce') { this.fx.chispas(e.x, e.y, e.z, 1.2, s.vx * 0.8, s.vz * 0.8, s.y); if (yo && this.tRoce <= 0) { this.tRoce = 0.08; audio.roce(); this.vibra(8); } }
      if (yo && e.t === 'ponchadura') { audio.ponchadura(); this.vibra([60, 40, 60]); this.cam.golpe(6); } if (yo && e.t === 'vidrio') audio.vidrio(); if (yo && e.t === 'aterriza' && e.f > 3) { this.cam.golpe(e.f * 0.7); audio.choque(e.f * 0.45); this.fx.chispas(s.x, s.y + 0.1, s.z, e.f, s.vx, s.vz, s.y); this.vibra(25); }
      if (e.t === 'basura' && this.escena instanceof CityScene) { const m = this.escena.trozo(e.id); this.escena.refresca(); if (m) { const k = BASURA[e.id].tipo === 'papel' ? 0.25 : 0.85; this.fx.suelta(m, s.vx * k + (Math.random() - 0.5) * 6, 2.5 + Math.random() * 3.5, s.vz * k + (Math.random() - 0.5) * 6, relieve(m.position.x, m.position.z) + 0.12, 3); } if (yo) audio.basura(); }
    }
    s.ev.length = 0;
  }
  vibracion = true; private vibra(p: number | number[]) { if (this.vibracion && navigator.vibrate) try { navigator.vibrate(p); } catch { /* sin permiso */ } }
  /** Defensa o alerón que se desprende: queda rodando en la pista. */
  private suelta(m: CarModel, o: Object3D, slot: string, s: Carrera['yo']['sim']) { m.root.updateMatrixWorld(true); const k = o.clone(true); k.visible = true; const g = new Group(), z = slot === 'defensaDelantera' ? 2 : -2; g.position.set(s.x + Math.sin(s.yaw) * z, s.y + 0.5, s.z + Math.cos(s.yaw) * z); g.rotation.y = s.yaw; k.position.set(0, -0.5, -z); g.add(k); this.fx.suelta(g, s.vx * 0.55 + (Math.random() - 0.5) * 5, 4 + Math.random() * 2, s.vz * 0.55 + (Math.random() - 0.5) * 5, s.y + 0.25, 9); }

  /** Pórtico del siguiente checkpoint; la meta lleva cuadros. */
  private puertas() { const i = this.c.yo.cp; if (i === this.cpVisto) return; this.cpVisto = i; this.puerta.children.forEach((o, k) => { o.visible = k === i; }); }
  private hacePuertas() { for (let i = 0; i < this.c.cfg.track.checkpoints.length; i++) this.hacePuerta(i); }
  private hacePuerta(i: number) {
    const c = this.c, tr = c.cfg.track;
    const meta = i === tr.checkpoints.length - 1, s = tr.checkpoints[i] + this.s0, puente = tr.id === 'puente', d0 = puente ? 1.2 : -8.4, d1 = puente ? B.BORDE - 0.3 : 8.4, H = 6.6, b = new MeshBuilder(), A: RGB = meta ? [1, 0.72, 0.24] : [0.18, 0.85, 0.95], m = tr.camino.en(s), M = (d: number, y: number, dz = 0): V3 => [-(d), y, dz]; b.place(m.x, m.y, m.z, m.yaw);
    for (const d of [d0, d1]) { b.box(-d, H / 2, 0, 0.55, H, 0.55, [0.13, 0.11, 0.18]); b.box(-d, H / 2, -0.3, 0.2, H - 0.4, 0.06, A, L.EMIS); b.box(-d, 0.4, 0, 0.9, 0.8, 0.9, [1, 0.8, 0.25], L.HAZARD); } b.bar(M(d0, H), M(d1, H), 0.6, [0.13, 0.11, 0.18]); b.bar(M(d0, H + 0.75), M(d1, H + 0.75), 0.35, [0.13, 0.11, 0.18]);
    if (meta) { const n = 20, w = (d1 - d0) / n; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) b.box(-(d0 + w * (k + 0.5)), H - 0.15 + j * 0.55, -0.34, w, 0.55, 0.05, (k + j) % 2 ? [0.97, 0.94, 0.9] : [0.08, 0.07, 0.1], L.EMIS); for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { const x0 = -(d0 + w * k), x1 = -(d0 + w * (k + 1)); b.quad([x1, 0.04, j * 0.8 + 0.8], [x0, 0.04, j * 0.8 + 0.8], [x0, 0.04, j * 0.8], [x1, 0.04, j * 0.8], (k + j) % 2 ? [0.92, 0.88, 0.86] : [0.1, 0.09, 0.12], L.EMIS); } }
    else { b.bar(M(d0, H + 0.36, -0.2), M(d1, H + 0.36, -0.2), 0.22, A, L.EMIS); const n = 5; for (let k = 0; k < n; k++) { const x = -(d0 + ((d1 - d0) * (k + 0.5)) / n); b.tri([x + 0.7, H + 0.15, -0.36], [x - 0.7, H + 0.15, -0.36], [x, H - 0.75, -0.36], A, L.EMIS); b.tri([x - 0.7, H + 0.15, -0.36], [x + 0.7, H + 0.15, -0.36], [x, H - 0.75, -0.36], A, L.EMIS); } }
    b.reset(); b.bake((_a, _b, _c, nx, ny, _z, o) => { const u = 0.75 + 0.25 * ny + 0.1 * nx; o[0] = o[1] = o[2] = u; }); const g = new Mesh(b.geometry(), this.mg); this.puerta.add(g);
  }
  /** Flechas de vuelta en la avenida y marcos cian en la boca de cada atajo. */
  private haceGuias() {
    const b = new MeshBuilder(), N: RGB = [1, 0.62, 0.16], K: RGB = [0.12, 0.1, 0.17], C: RGB = [0.2, 0.92, 0.95];
    for (let i = 1; i < RUTA.length - 1; i++) { const [ax, az] = RUTA[i - 1], [bx, bz] = RUTA[i], [cx, cz] = RUTA[i + 1], ix = Math.sign(bx - ax), iz = Math.sign(bz - az), ox = Math.sign(cx - bx), oz = Math.sign(cz - bz), W = 10.6, px = bx + ix * 9.1, pz = bz + iz * 9.1, y = relieve(px, pz), yaw = Math.atan2(-ix, -iz), dir = Math.sign(ox * Math.cos(yaw) - oz * Math.sin(yaw)); // x local hacia la salida
      b.place(px, y, pz, yaw); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 2.5, q = dir; b.box(x, 1.75, 0, 2.2, 1.7, 0.18, K); const P = (u: number, v: number): V3 => [x + u * q, 1.75 + v, 0.11]; for (const s of [1, -1]) { const F = [P(-0.65, s * 0.7), P(-0.05, s * 0.7), P(0.7, 0), P(0.1, 0)]; b.quad(F[0], F[1], F[2], F[3], N, L.EMIS); b.quad(F[3], F[2], F[1], F[0], N, L.EMIS); } b.box(x, 0.45, 0, 0.14, 0.9, 0.14, K); } b.reset(); void W; }
    const boca = (x: number, z: number, yaw: number, w: number) => { b.place(x, relieve(x, z), z, yaw); for (const s of [1, -1]) { b.box((s * w) / 2, 2.4, 0, 0.3, 4.8, 0.3, K); b.box((s * w) / 2, 2.4, -0.17, 0.13, 4.6, 0.05, C, L.EMIS); b.box((s * w) / 2, 2.4, 0.17, 0.13, 4.6, 0.05, C, L.EMIS); } b.box(0, 4.85, 0, w + 0.3, 0.4, 0.34, K); b.box(0, 4.85, -0.2, w, 0.14, 0.05, C, L.EMIS); b.box(0, 4.85, 0.2, w, 0.14, 0.05, C, L.EMIS); for (const s of [1, -1]) for (const z of [0.05, -0.05]) { const o = z * 5; b.tri([-0.6 * s, 4.45, o], [0.6 * s, 4.45, o], [0, 3.75, o], C, L.EMIS); } b.reset(); };
    boca(110, 271, 0, 8.8); boca(311, 510, Math.PI / 2, 8.8); boca(640, 746, 0, 15.2); void ATAJOS;
    b.bake((_a, _b, _c, _d, _e, _f, o) => { o[0] = o[1] = o[2] = 0.9; }); this.guias = new Mesh(b.geometry(), this.mg); this.scene.add(this.guias);
  }
  dispose() {
    audio.fuego(0);
    if (this.escena instanceof CityScene) this.scene.remove(this.escena.group); else this.escena.dispose(); for (const m of this.autos) m.dispose(); this.fant?.dispose(); this.guias?.geometry.dispose(); this.mg.dispose();
    for (const g of [this.fx.group, this.traf.group, this.puerta]) g.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose?.(); } });
  }
  get autosModel() { return this.autos; }
}
