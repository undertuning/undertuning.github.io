import { Flechas, type Letrero } from '../track/flechas';
import { Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Scene, TorusGeometry, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three';
import { CarModel } from '../car/carModel';
import { reflejo } from '../car/carMaterial';
import { TURBO } from '../car/physics';
import { cargaCoche } from '../car/carga';
import { cargaTrafico, TraficoModel } from '../car/trafficModel';
import { cargaUrbano } from '../track/urbano';
import { enFantasma } from '../modes/ghost';
import type { Carrera } from '../modes/race';
import { modeloDe, piezaDe, type Setup } from '../tuning/setup';
import { BridgeScene, type Escena3D } from '../track/bridgeScene';
import { B, BridgeTrack } from '../track/bridgeTrack';
import { BASURA, curvaEn, CURVAS, relieve, RUTA } from '../track/cityLayout';
import { CityScene } from '../track/cityScene';
import { CityTrack } from '../track/cityTrack';
import { NudoScene } from '../track/nudoScene';
import { NudoTrack } from '../track/nudoTrack';
import { TrazoScene } from '../track/trazoScene';
import { TrazoTrack } from '../track/trazoTrack';
import { Lluvia, sinClima, type Clima, type Hora } from '../track/clima';
import { audio } from './audio';
import { CamaraCarrera } from './camera';
import { entorno, LucesCoche } from './envmap';
import { Desenfoque, Viento } from './desenfoque';
import { Caidos } from './caidos';
import { FuegoEscape } from './escape';
import { env, lumbre } from './materials';
import { Efectos } from './fx';
import { L, MeshBuilder, RGB, V3 } from './meshbuilder';
import { worldMaterial } from './materials';
import { lerp, wrapAngle } from './rng';

/** 2 = alto, 1 = medio, 0 = ligero. Solo cambia el dibujo; la simulación es la misma. */
export type Nivel = 0 | 1 | 2;
/** Tomas en el marco del coche: x a su izquierda, y arriba, z al frente. Desde dónde y hasta dónde. */
const TOMAS: [V3, V3][] = [[[-1.9, 0.42, 4.3], [2.3, 0.62, 5.1]], [[2.7, 0.5, 5], [0.7, 0.9, 5.6]], [[-0.4, 2.1, 6.6], [-1.9, 0.85, 5]], [[2.2, 0.36, 4.2], [-1.3, 0.5, 5.4]]];
const CERO = [0, 0, 0, 0];
let ciudadCache: { tr: CityTrack; es: CityScene } | null = null, nudoCache: NudoScene | null = null, obra: { p: Promise<NudoScene>; v: number } | null = null;
/** Escenarios con edificios y muebles instanciados. */
type Calle = CityScene | NudoScene | TrazoScene; const esCalle = (e: Escena3D): e is Calle => 'urb' in e;
let trazoCache: TrazoScene | null = null;
/** El Nudo se levanta una sola vez. Si el menú ya lo estaba armando, la carrera espera esa misma obra. */
let sinPrisa = false; export const apura = () => { sinPrisa = false; };
function levantaNudo(r: WebGLRenderer) { return (obra ??= (() => { const o = { v: 0, p: null as never as Promise<NudoScene> }; o.p = (async () => { await cargaUrbano(); const cede = () => new Promise<void>((ok) => setTimeout(ok, sinPrisa ? 14 : 0)), es = new NudoScene(); for (const p of es.construye()) { o.v = p * 0.72; await cede(); } for (const p of es.precalienta(r)) { o.v = 0.72 + p * 0.14; await cede(); } nudoCache = es; return es; })(); return o; })()); }

/** Dibuja una Carrera: escenario, coches, tráfico, efectos, cámara y sonido. No decide nada del juego. */
export class RaceView {
  scene = new Scene(); cam = new CamaraCarrera(); fx: Efectos; escena!: Escena3D; private luces: LucesCoche; private autos: CarModel[] = []; private traf!: TraficoModel; private fant: CarModel | null = null; private puerta = new Group(); private guias: Mesh | null = null; private cpVisto = -1; private tHumo = 0; private toca = false; private noche: boolean; private tmpC = new Color(); private pinturas: Color[] = []; private motor: { /** Fuerza de la flama ahora. */ k: number; /** Explosión grande al volver a pisar. */ g: number; /** Segundos que la flama se sostiene. */ fijo: number; /** Tronidos pendientes, en segundos. */ cola: number[]; /** Sacudida de la carrocería. */ tem: number; a: number[]; c: Color }[] = []; private muelle: { p: number; r: number; y: number; vp: number; vr: number; vy: number; Y: number; V: number; Y0: number; P: number; Q: number; P0: number; alt: number; gp: number; gr: number; cae: number[]; vive: boolean; d: number; prox: number }[] = []; private pose = { x: 0, y: 0, z: 0, yaw: 0 }; private mg = worldMaterial(); private tRoce = 0; private borra = new Desenfoque(); private viento: Viento; private escape = new FuegoEscape(); borroso = true; /** Sin sonido ni vibración: carrera de fondo del menú. */ mudo = false; fantVisible = false; private fy = 0; private fp = 0; private nf = 0;
  constructor(private r: WebGLRenderer, public c: Carrera, private q: Nivel, private setupFant?: Setup, hora: Hora = 'dia') { const T = c.cfg.track instanceof TrazoTrack; this.hora = T ? hora : null; this.noche = T ? hora === 'noche' : c.cfg.track.id !== 'puente'; this.luces = new LucesCoche(this.amb); this.fx = new Efectos(this.noche); this.fx.ojo = this.cam.cam.quaternion; this.viento = new Viento(this.noche); }

  /** Hora del día en las pistas abiertas. */ private hora: Hora | null; private get amb() { return this.noche ? 'noche' as const : this.hora === 'dia' ? 'dia' as const : 'atardecer' as const; }
  /** Cómo está la noche: solo dibujo. */ clima: Clima = 'luna'; private agua = new Lluvia(900); /** Lo que se ha tumbado en esta carrera. */ caidos: Caidos | null = null; flechas: Flechas | null = null;
  async prepara(prog: (p: number) => void) {
    let senales: Letrero[] = [];
    await Promise.all([...this.c.corredores.map((x) => cargaCoche(x.setup, !this.mudo || (x === this.c.yo && this.q > 0))), this.setupFant ? cargaCoche(this.setupFant, false) : null]);
    this.traf = new TraficoModel(await cargaTrafico(), this.noche); const tr = this.c.cfg.track, cede = () => new Promise<void>((ok) => setTimeout(ok));
    if (tr instanceof CityTrack) {
      if (!ciudadCache) { await cargaUrbano(); const es = new CityScene(tr, true); for (const p of es.construye()) { prog(p * 0.72); await cede(); } for (const p of es.precalienta(this.r)) { prog(0.72 + p * 0.14); await cede(); } ciudadCache = { tr, es }; } else { ciudadCache.es.cambia(tr); } ciudadCache.es.niebla(this.clima);
      ciudadCache.tr = tr; this.escena = ciudadCache.es; senales = this.haceGuias();
    } else if (tr instanceof NudoTrack) {
      if (!nudoCache) { sinPrisa = this.mudo; const o = levantaNudo(this.r); let fin = false; void o.p.then(() => { fin = true; }); while (!fin) { prog(o.v); await new Promise((ok) => setTimeout(ok, 40)); } } nudoCache!.niebla(this.clima); this.escena = nudoCache!;
    } else if (tr instanceof TrazoTrack) {
      if (trazoCache && (trazoCache.id !== tr.id || trazoCache.hora !== this.hora)) { trazoCache.dispose(); trazoCache = null; } if (!trazoCache) { await cargaUrbano(tr.id); const es = new TrazoScene(tr.id, this.hora!); for (const p of es.construye()) { prog(p * 0.72); await cede(); } for (const p of es.precalienta(this.r)) { prog(0.72 + p * 0.14); await cede(); } trazoCache = es; } trazoCache.niebla(); this.escena = trazoCache;
    } else { sinClima(); this.escena = new BridgeScene(tr as BridgeTrack); }
    prog(0.87); await cede(); this.scene.environment = entorno(this.r, this.amb); this.scene.environmentIntensity = this.noche ? 0.95 : 0.75; if (this.noche) { reflejo.uCielo.value.set(0.3, 0.24, 0.5); reflejo.uSuelo.value.set(0.05, 0.035, 0.07); } else if (this.hora === 'dia') { reflejo.uCielo.value.set(0.55, 0.78, 1); reflejo.uSuelo.value.set(0.24, 0.22, 0.2); } else { reflejo.uCielo.value.set(0.85, 0.42, 0.5); reflejo.uSuelo.value.set(0.16, 0.09, 0.1); } this.scene.add(this.escena.group, this.luces, this.fx.group, this.viento.malla, this.agua.malla, this.escape.malla, this.traf.group, this.puerta, this.haceSalida());
    if (esCalle(this.escena)) { this.escena.urb.restaura(); this.caidos = new Caidos(0.95); this.scene.add(this.caidos.group); if (!senales.length && !(this.escena instanceof CityScene)) senales = this.escena.letreros; this.flechas = new Flechas(senales, this.noche ? 0.9 : 1.15); this.scene.add(this.flechas.group); }
    for (const x of this.c.corredores) { const m = new CarModel(x.setup, x !== this.c.yo || this.q === 0); m.setNoche(this.noche ? 1 : 0); if (!this.noche) m.sombra(0, -1.6, 1.45); this.autos.push(m); this.pinturas.push(m.colorPintura); this.scene.add(m.root); await cede(); }
    if (this.c.cfg.fantasma) { this.fant = new CarModel(this.setupFant ?? this.c.cfg.jugador.setup, true); this.fant.setNoche(0); this.fant.fantasma(); this.scene.add(this.fant.root); }
    prog(0.94); if (this.escena instanceof CityScene) this.scene.add(this.escena.muestraTrozo()); this.hacePuertas(); this.calidad(this.q); const y = this.c.yo.sim; this.escena.update(y.x, y.y, y.z, (this.s0 + this.c.yo.avance), true); this.frame(0, true); await cede(); if (this.r.getContext().getExtension('KHR_parallel_shader_compile')) await this.r.compileAsync(this.scene, this.cam.cam); else this.r.compile(this.scene, this.cam.cam);
    // dibuja ya dos cuadros completos fuera de pantalla: texturas, búferes y shaders quedan listos antes de la cuenta
    const t = new WebGLRenderTarget(64, 64); this.traf.calienta(); if (esCalle(this.escena)) this.escena.urb.calienta(); this.fx.muestra(true); this.escape.muestra(true); for (const p of this.puerta.children) p.visible = true; this.r.setRenderTarget(t); for (let i = 0; i < 2; i++) { this.r.render(this.scene, this.cam.cam); await cede(); } this.r.setRenderTarget(null); t.dispose(); this.fx.muestra(false); this.escape.muestra(false); this.cpVisto = -1; this.puertas(); prog(1);
  }
  /** Quita el segundo dibujo del asfalto mojado, sin acortar lo que se ve. */
  sinEspejo() { if (esCalle(this.escena)) this.escena.espejoOn = false; }
  private get s0() { return (this.c.cfg.track as unknown as { s0: number }).s0; }
  calidad(q: Nivel) { this.q = q; this.traf.cortes = ([[0, 60], [26, 80], [40, 110]] as [number, number][])[q]; this.fx.factor = [0.4, 0.7, 1][q]; if (esCalle(this.escena)) { this.escena.espejoOn = q > 0; this.escena.radioEspejo = q > 1 ? 125 : 62; this.escena.vista = (this.escena instanceof TrazoScene ? [190, 250, 330] : [120, 150, 185])[q]; this.escena.urb.cortes = ([[0, 46], [22, 64], [32, 82]] as [number, number][])[q]; } if (this.escena instanceof BridgeScene) this.escena.vista = [6, 7, 9][q]; }

  /** A quién sigue la cámara: el escenario, el tráfico, las luces y el detalle se cargan alrededor de él. 0 = tu coche. */
  foco = 0;
  private get centro() { return this.foco ? this.c.corredores[this.foco].sim : this.pose; }
  frame(dt: number, fuerza = false) {
    const c = this.c, a = c.alfa, yo = c.yo.sim; let py = 0; this.toca = (this.tHumo -= dt) <= 0; if (this.toca) this.tHumo = 0.045;
    lumbre.limpia(); this.escape.empieza(dt); c.corredores.forEach((x, i) => {
      const s = x.sim, m = this.autos[i], p = c.prev[i] ?? s, X = lerp(p.x, s.x, a), Y = lerp(p.y, s.y, a), Z = lerp(p.z, s.z, a), yaw = p.yaw + wrapAngle(s.yaw - p.yaw) * a; m.root.position.set(X, Y, Z); 
      if (x === c.yo) { Object.assign(this.pose, { x: X, y: Y, z: Z, yaw }); py = Y; }
      const lean = Math.max(-0.095, Math.min(0.095, s.yawRate * s.vel * 0.0058)), dive = Math.max(-0.046, Math.min(0.052, -s.accel * 0.0038)); // carrocería: hacia dónde la lleva el peso; llega ahí con resorte y se pasa un poco
      const k = (this.muelle[i] ??= { p: 0, r: 0, y: 0, vp: 0, vr: 0, vy: 0, Y, V: 0, Y0: Y, P: 0, Q: 0, P0: 0, alt: 0, gp: 0, gr: 0, cae: [0, 0, 0, 0], vive: false, d: 0, prox: 8 }), h = Math.min(dt, 0.033); if (s.suelo && !s.volcado) { const v = Math.abs(s.vel), u = Math.min(1, v / 32); k.d += v * dt; if (k.d > k.prox) { k.prox = k.d + 4 + Math.random() * 15; const g = (0.35 + Math.random() * 0.65) * u; k.vy += 0.34 * g; k.vp += (Math.random() - 0.5) * 0.36 * g; k.vr += (Math.random() - 0.5) * 0.5 * g; } } // juntas y baches chicos del pavimento: solo se ven
      k.vp += (190 * (dive - k.p) - 11 * k.vp) * h; k.vr += (150 * (-lean - k.r) - 9.5 * k.vr) * h; k.vy += (-240 * k.y - 13 * k.vy) * h; k.p += k.vp * h; k.r += k.vr * h; k.y += k.vy * h; // la carrocería cabecea y se ladea con cada golpe
      const q = c.prev[i], roll = q ? q.r + wrapAngle(s.roll - q.r) * a : s.roll, pitch = q ? lerp(q.p, s.pitch, a) : s.pitch, piso = q ? lerp(q.g, s.piso, a) : s.piso; this.suspension(k, s, Y, pitch, roll, Y - piso, dt);
      const alza = (1 - Math.cos(roll)) * 0.39 + (Math.abs(roll) > 0.6 ? Math.abs(Math.sin(roll)) * 0.35 : 0); // de lado o de techo, la lámina descansa sobre el piso
      this.motor[i] ??= { k: 0, g: 0, fijo: 0, cola: [], tem: 0, a: [0, 0, 0], c: new Color(piezaDe(x.setup, 'flama').color!) };
      m.root.rotation.set(0, yaw, 0); m.update(dt, s.vel, -s.steer * (s.derrape ? -0.45 : 1) * Math.max(0.12, 0.5 - Math.abs(s.vel) * 0.006), s.ponchadas, roll + k.r, k.P + k.p, k.Y - Y + alza, { roll, pitch, y: alza, cae: k.cae }); m.apoya(k.alt, k.gp, k.gr);
      m.setFaros(!s.volcado && !s.dano.muerto); m.freno(s.frenando); if (s.ponchadas.some(Boolean) && Math.abs(s.vel) > 6) m.body.position.y += Math.sin(performance.now() * 0.05) * 0.012;
      m.body.position.y += Math.max(-0.05, k.y); this.tiembla(i, s, m, dt);
      if (i !== this.foco) { const O = this.centro, d = (X - O.x) ** 2 + (Z - O.z) ** 2; m.detalle(this.gala ? 0 : d > 1200 ? 2 : d > 120 || !this.q ? 1 : 0, this.gala); m.root.visible = d < 260000; } else { m.detalle(this.q || this.gala ? 0 : 1, this.gala); m.root.visible = true; }
      m.syncDamage(s.dano, (o, slot) => this.suelta(m, o, slot, s)); m.abolla(); this.eventos(x === c.yo && !this.mudo, s, k, i); this.rodada(i, s, dt); this.humoEscape(i, s, m, dt, x === c.yo);
    }); this.escape.termina(this.cam.cam.position);
    const O = this.centro; this.traf.update(c.trafico.v, O.x, O.z, [330, 470, 620][this.q], this.escena instanceof CityScene || this.escena instanceof TrazoScene ? this.escena.parados : undefined, this.escena instanceof TrazoScene ? O.y : undefined);
    if (this.fant && c.cfg.fantasma) { const g = enFantasma(c.cfg.fantasma, Math.max(0, c.t)); this.fant.root.visible = this.fantVisible = !g.fin && c.estado !== 'fin'; this.fant.root.position.set(g.x, g.y, g.z); this.fant.root.rotation.y = g.yaw; if (dt > 0) { const vy = Math.max(-9, Math.min(9, (g.y - this.fy) / dt)); this.fp += (Math.max(-0.24, Math.min(0.24, -Math.atan2(vy, Math.max(9, g.v)))) - this.fp) * (1 - Math.exp(-7 * dt)); } this.fy = g.y; this.fant.update(dt, g.v, 0, [false, false, false, false], 0, this.fp, 0, { roll: 0, pitch: this.fp, y: 0, cae: CERO }); }
    if (this.nf % 6 === 0 && !this.mudo) audio.fuego(yo.dano.fuego || yo.dano.muerto ? 1 : 0); this.puertas(); this.cam.sigue(yo, dt, this.pose); this.escena.update(O.x, this.foco ? O.y : py, O.z, this.s0 + c.corredores[this.foco].avance, fuerza); if (!(this.nf++ % 4) || fuerza) this.iluminar(fuerza ? 0 : dt * 4); this.fx.update(dt, this.cam.cam.position); this.viento.update(this.cam.cam.position, yo.vx, yo.vz, py); env.uTime.value = (env.uTime.value + dt) % 3600; this.agua.update(this.centro === this.pose ? yo.vx : 0, this.centro === this.pose ? yo.vz : 0, [300, 560, 900][this.q]); if (this.escena instanceof CityScene && O.x > 13 && O.x < 73.6 && O.z > 668 && O.z < 747.6) this.agua.malla.visible = false; /* bajo el techo no llueve */
    this.tRoce -= dt; if (this.caidos) { const tr = c.cfg.track; this.caidos.update(Math.min(dt, 0.05), (x, z, h) => tr.suelo(x, z, h).h, tr.id !== 'ciudad'); if (this.flechas) { const Q = this.centro; this.flechas.update(Math.min(dt, 0.05), Q.x, Q.z, (x, z, h) => tr.suelo(x, z, h).h); for (const q of c.corredores) { const s = q.sim, g = this.flechas.golpea(s.x, s.y, s.z, s.yaw, s.vx, s.vz); if (!g) continue; this.fx.chispas(g.x, g.y, g.z, 16, s.vx * 0.5, s.vz * 0.5, s.y); this.caidos.riega([0, 0, 0, 14], g.x, s.y + 0.4, g.z, s.vx, s.vz); if (q === c.yo) { audio.vidrio(); audio.basura(); this.cam.golpe(5); this.vibra(40); } } } }
  }
  /** Dibuja el cuadro y, si va rápido, el desenfoque encima. */
  pinta() { const s = this.c.yo.sim, v = s.rapidez || 1; this.r.render(this.scene, this.cam.cam); this.borra.pinta(this.r, this.cam.cam, this.cam.atras ? 0 : s.rapidez + (s.tTurbo > 0 ? 14 : 0), this.pose, s.vx / v, s.vz / v, this.borroso ? [0, 5, 8][this.q] : 0); }
  private iluminar(dt: number) {
    const { x, y, z } = this.centro; this.luces.sigue(x, y, z, this.noche ? [[-4, 8, 3], [5, 5, -6]] : this.hora === 'dia' ? [[-5, 7, 7], [5, 5, -7]] : this.hora ? [[-6, 2.2, 7.6], [4, 7, -8]] : [[-2, 1.9, 9], [4, 7, -8]]); if (!esCalle(this.escena)) return;
    const l = this.escena.luces.cerca(x, z); if (!l) return; const s = l.map((o) => ({ o, k: Math.hypot(o.x - x, (o.y - y) * 0.6, o.z - z) - (o.r + o.g + o.b < 2.6 ? 1.5 : 0) })).sort((a, b) => a.k - b.k), f = 1 - Math.exp(-7 * dt); this.luces.neon.forEach((p, i) => { const q = s[i]?.o; if (!q) return; p.position.lerp({ x: q.x, y: q.y, z: q.z } as never, f || 1); p.color.lerp(this.tmpC.setRGB(q.r, q.g, q.b), f || 1); p.intensity = 34; });
  }
  /**
   * Solo dibujo: la carrocería va montada en resortes sobre el plano de las llantas. Al caer se hunde y rebota,
   * en el aire las llantas cuelgan y en una banqueta absorbe el escalón.
   */
  private suspension(k: RaceView['muelle'][number], s: Carrera['yo']['sim'], Y: number, pitch: number, roll: number, alt: number, dt: number) {
    if (!k.vive || Math.abs(Y - k.Y0) > 1.2 || dt <= 0) { if (!k.vive || dt > 0) { k.Y = k.Y0 = Y; k.P = k.P0 = pitch; k.V = k.Q = 0; k.alt = alt; k.vive = true; } return; }
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, vy = (Y - k.Y0) / dt, vp = (pitch - k.P0) / dt; let y = k.Y0, p = k.P0;
    for (let i = 0; i < n; i++) { y += vy * h; p += vp * h; k.V += ((y - k.Y) * 380 + (vy - k.V) * 16) * h; k.Y += k.V * h; k.Q += ((p - k.P) * 300 + (vp - k.Q) * 15) * h; k.P += k.Q * h; const o = k.Y - y; if (o < -0.1 || o > 0.07) { k.Y = y + (o < 0 ? -0.1 : 0.07); k.V = vy; } const u = k.P - p; if (Math.abs(u) > 0.075) { k.P = p + Math.sign(u) * 0.075; k.Q = vp; } }
    k.Y0 = Y; k.P0 = pitch; const f = 1 - Math.exp(-22 * dt), H = s.hs, lim = (v: number, m: number) => Math.max(-m, Math.min(m, v)); k.alt += (alt - k.alt) * f; k.gp += (lim((H[2] + H[3] - H[0] - H[1]) / 5.08, 0.26) - k.gp) * f; k.gr += (lim((H[0] + H[2] - H[1] - H[3]) / 3.12, 0.3) - k.gr) * f;
    for (let i = 0; i < 4; i++) { const yi = s.y - Math.sin(s.pitch) * 1.27 * (i < 2 ? 1 : -1) + Math.sin(s.roll) * 0.78 * (i % 2 ? -1 : 1), o = Math.abs(roll) > 0.7 ? 0 : Math.max(-0.11, Math.min(0.03, H[i] - yi)) + (s.suelo ? Math.sin(k.d * 2.3 + i * 1.7) * Math.sin(k.d * 0.71 + i) * 0.011 * Math.min(1, s.rapidez / 18) : 0); k.cae[i] += (o - k.cae[i]) * f; }
  }
  /** La carrocería vibra con el motor: apenas en ralentí, más en el tope y una sacudida por cada tronido. */
  private tiembla(i: number, s: Carrera['yo']['sim'], m: CarModel, dt: number) {
    const g = this.motor[i], R = () => Math.random() - 0.5; g.tem = Math.max(0, g.tem - dt * 5.5); if (s.dano.muerto || dt <= 0) return; const q = Math.min(1, s.rpm), tu = s.tTurbo > 0 ? 0.3 : 0, F = 0.1 * (1 - Math.min(1, Math.abs(s.vel) / 6)) + Math.max(0, q - 0.88) * 2 + tu + g.tem, f = 1 - Math.exp(-46 * dt);
    g.a[0] += (R() * 0.026 * F - g.a[0]) * f; g.a[1] += (R() * 0.03 * F - g.a[1]) * f; g.a[2] += (R() * 0.022 * F - g.a[2]) * f; m.body.position.y += g.a[0]; m.body.rotation.z += g.a[1]; m.body.rotation.x += g.a[2];
  }
  /** Agenda tronidos disparejos, como un motor con corte de encendido: cada uno es un fogonazo de ~70 ms. */
  private agenda(i: number, n: number, ya = 0) { const g = this.motor[i]; if (!g) return; let t = ya; g.cola.length = 0; for (let q = 0; q < n; q++) { g.cola.push(t); t += 0.085 + Math.random() * 0.15; } }
  /** La goma sale en pedazos cuando se poncha una llanta; el coche sigue en el puro rin. */
  private tiraGoma(i: number, s: Carrera['yo']['sim'], w: number) {
    const [x, z] = s.rueda(w), R = this.autos[i].ry; this.goma ??= new MeshLambertMaterial({ color: 0x17161b, side: DoubleSide });
    for (let k = 0; k < 3; k++) { const g = new TorusGeometry(R * 0.9, R * 0.17, 5, 9, 1.5 + k * 0.35); g.scale(1, 1, 1.5); const m = new Mesh(g, this.goma); m.position.set(x, s.y + R, z); m.rotation.set(0, s.yaw + Math.PI / 2, k * 2.1); this.fx.suelta(m, s.vx * (0.55 + k * 0.12) + (Math.random() - 0.5) * 3, 2.5 + Math.random() * 2.5, s.vz * (0.55 + k * 0.12) + (Math.random() - 0.5) * 3, s.y, 6); }
    this.fx.humo(x, s.y + 0.2, z, s.vx * 0.4, s.vz * 0.4, 1.4, 0.35);
  } private goma: MeshLambertMaterial | null = null;
  /** Flama del escape: ráfagas al cortar y al soltar, flama sostenida al volver a pisar y chorro con el turbo. */
  private humoEscape(i: number, s: Carrera['yo']['sim'], m: CarModel, dt: number, yo: boolean) {
    const g = this.motor[i]; g.k = Math.max(0, g.k - dt * 11); g.g = Math.max(0, g.g - dt * 2.2); if (g.fijo > 0) { g.fijo -= dt; g.k = Math.max(g.k, 0.72 + Math.random() * 0.28); g.tem = Math.max(g.tem, 0.55); }
    for (let q = 0; q < g.cola.length; q++) g.cola[q] -= dt; if (g.cola.length && g.cola[0] <= 0) { g.cola.shift(); if (!s.dano.muerto) { const f = 0.62 + Math.random() * 0.38; g.k = Math.max(g.k, f); g.tem = Math.max(g.tem, 0.45 + f * 0.5); if (yo && !this.mudo) { audio.petardeo(0.3 + f * 0.25); this.cam.golpe(0.5); } } }
    const tu = s.tTurbo > 0 ? Math.min(1, s.tTurbo * 5, (TURBO.DURA - s.tTurbo) * 9 + 0.2) : 0, k = Math.max(Math.min(1, g.k), tu); if (k <= 0.03 || (!yo && (s.x - this.centro.x) ** 2 + (s.z - this.centro.z) ** 2 > 6400)) return;
    const c = g.c.r + g.c.g + g.c.b > 0.02 ? g.c : tu > 0 ? this.tmpC.setRGB(1, 0.42, 0.1) : null; if (!c) return; m.body.updateWorldMatrix(true, false); const B = m.bocas; this.escape.pon(m.body.matrixWorld, B, k, tu, c, s.vel, g.g);
    if (this.toca && (tu > 0 || g.k > 0.7)) for (const b of B) { this.pt.set(b.x + Math.sin(b.giro ?? 0) * 0.4, b.y, b.z - Math.cos(b.giro ?? 0) * 0.5).applyMatrix4(m.body.matrixWorld); const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw); this.fx.brasas(this.pt.x, this.pt.y, this.pt.z, s.vx - sn * 9, s.vz - cs * 9, tu > 0 ? 4 : 3 + Math.round(g.g * 7), s.y); }
  }
  private pt = new Vector3(); /** Fogonazo suelto: el motor está cortando en el tope. */ chispazo() { const g = this.motor[0]; if (g && !g.cola.length) this.agenda(0, 2); }
  /** Humo pendiente de salir por llanta: se cuenta por tiempo para que salga igual a 30 y a 120 cuadros. */ private tLl: number[] = [];
  private rodada(i: number, s: Carrera['yo']['sim'], dt: number) {
    const hum = this.toca; void dt; const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    for (const w of [2, 3]) {
      const [x, z] = s.rueda(w), k = s.suelo && !s.volcado ? s.slip : 0, lado = w === 2 ? 1 : -1; if (s.firme < 0.95 && s.suelo && !s.volcado) { this.arena(i, w, x, z, s, sn, cs, dt); continue; } this.fx.marca(i * 4 + w, x, s.y, z, s.yaw, k > 0.22 ? k : 0);
      if (k > 0.2 && dt > 0 && (i === this.foco || (x - this.centro.x) ** 2 + (z - this.centro.z) ** 2 < 3600)) { const q = (this.tLl[i * 2 + w - 2] ?? 0) + dt * (16 + 26 * Math.min(1, k)) * (i === this.foco ? 1 : 0.5) * (0.45 + 0.55 * this.fx.factor); let n = Math.floor(q); this.tLl[i * 2 + w - 2] = q - n; while (n-- > 0) { const e = Math.random() * dt; this.fx.derrape(x - sn * 0.2 - s.vx * e, s.y, z - cs * 0.2 - s.vz * e, s.vx, s.vz, Math.min(1, k), lado, this.noche); } }
    }
    if (hum) { for (let w = 0; w < 4; w++) if (s.ponchadas[w] && s.rapidez > 9 && s.suelo) { const [x, z] = s.rueda(w); this.fx.chispas(x, s.y + 0.08, z, 2, s.vx * 0.5, s.vz * 0.5, s.y); } const D = s.dano, X = s.x + sn * 1.4, Z = s.z + cs * 1.4, lejos = (X - this.centro.x) ** 2 + (Z - this.centro.z) ** 2 > 8100; if (D.humo > 0 && !lejos && Math.random() < 0.25 + D.humo * 0.6) for (let q = 0; q < (D.humo > 0.6 ? 2 : 1); q++) this.fx.humo(X + (Math.random() - 0.5) * 0.9, s.y + 0.85, Z, s.vx * 0.94, s.vz * 0.94, 0.4 + D.humo * 0.36, 0.55 - D.humo * 0.45, 4.6); if ((D.fuego || D.muerto) && !lejos) for (let q = 0; q < (D.muerto ? 3 : 2); q++) this.fx.fuego(X, s.y + 0.82, Z, s.vx * 0.9, s.vz * 0.9, D.muerto ? 1.5 : 0.9 + (20 - D.vida) * 0.022); }
    if (s.dano.fuego || s.dano.muerto) { const f = 0.75 + 0.3 * Math.random(); lumbre.suma(s.x + sn * 1.5, s.y + 1.5, s.z + cs * 1.5, s.dano.muerto ? 6 : 4.6, 1.15 * f, 0.52 * f, 0.16 * f); }
  }
  /** Arena y tierra: surcos siempre, y polvo que sale de las llantas según la velocidad y cuánto patinan. */
  private arena(i: number, w: number, x: number, z: number, s: Carrera['yo']['sim'], sn: number, cs: number, dt: number) {
    const v = s.rapidez, playa = this.escena instanceof TrazoScene && this.escena.id === 'costa'; this.fx.marca(i * 4 + w, x, s.y, z, s.yaw, v > 1.5 ? 0.42 + 0.3 * s.slip : 0); if (v < 5 || dt <= 0 || (i !== this.foco && (x - this.centro.x) ** 2 + (z - this.centro.z) ** 2 > 3600)) return; const q = (this.tLl[i * 2 + w - 2] ?? 0) + dt * (7 + Math.min(1, v / 35) * 16 + s.slip * 22) * (i === this.foco ? 1 : 0.5) * (0.4 + 0.6 * this.fx.factor); let n = Math.floor(q); this.tLl[i * 2 + w - 2] = q - n;
    while (n-- > 0) this.fx.polvo(x - sn * 0.3, s.y, z - cs * 0.3, s.vx, s.vz, Math.min(1, v / 40 + s.slip * 0.6), playa, this.noche);
  }
  private eventos(yo: boolean, s: Carrera['yo']['sim'], k: { vp: number; vr: number; vy: number }, i: number) {
    for (const e of s.ev) {
      if (e.t === 'toque' && yo) { if (e.f <= 3.6) { audio.choque(3.2); this.cam.golpe(3.5); } this.vibra(e.tipo === 'cola' ? 70 : 35); }
      if (e.t === 'golpe') { this.fx.impacto(e.x, e.y, e.z, e.nx, e.nz, e.f, s.vx, s.vz, s.y, this.pinturas[i], e.contra === 'muro' || e.contra === 'objeto', this.noche); const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), q = Math.min(3.2, e.f * 0.14); k.vp -= (e.nx * sn + e.nz * cs) * q; k.vr += (e.nx * cs - e.nz * sn) * q * 0.9; k.vy += Math.min(1.6, e.f * 0.07); if (yo) { audio.choque(e.f); this.cam.golpe(e.f); this.vibra(Math.min(120, 18 + e.f * 5)); } }
      if ((e.t === 'pisa' || e.t === 'suelta') && yo) { const g = this.motor[i], p = e.t === 'pisa'; if (p) { g.cola.length = 0; g.k = 1; g.g = e.f; g.fijo = 0.14 + 0.3 * e.f; g.tem = 1; k.vp -= 0.24 * e.f; this.cam.golpe(2 + 2 * e.f); this.vibra(25); audio.trueno(e.f); } else this.agenda(i, 2 + Math.round(e.f * 4)); }
      if (e.t === 'cambio' && s.suelo && s.vel > 7 && !s.dano.muerto) { const g = this.motor[i]; if (e.sube || s.rpm > 0.5) { g.k = e.sube ? 1 : 0.7; g.fijo = Math.max(g.fijo, e.sube ? 0.06 : 0); g.tem = Math.max(g.tem, 0.7); k.vp += e.sube ? 0.16 : -0.08; } } if (e.t === 'turbo') { k.vp -= 0.5; if (yo) { audio.turbo(); this.cam.empuje = 1; this.vibra(45); } }
      if (e.t === 'fuego' && yo) { audio.vidrio(); this.vibra([40, 30, 40]); } if (e.t === 'muere') { this.fx.explosion(s.x + Math.sin(s.yaw) * 1.3, s.y + 0.7, s.z + Math.cos(s.yaw) * 1.3, s.y, s.vx * 0.85, s.vz * 0.85); if (yo) { audio.explosion(); this.cam.golpe(20); this.vibra([120, 60, 200]); } }
      if (e.t === 'roce') { this.fx.roce(e.x, e.y, e.z, s.vx, s.vz, s.y); if (yo && this.tRoce <= 0) { this.tRoce = 0.08; audio.roce(); this.vibra(8); } }
      if (e.t === 'ponchadura') this.tiraGoma(i, s, e.rueda); if (yo && e.t === 'ponchadura') { audio.ponchadura(); this.vibra([60, 40, 60]); this.cam.golpe(6); } if (yo && e.t === 'vidrio') audio.vidrio(); if (e.t === 'aterriza' && e.f > 2.5) { // polvo bajo las llantas; chispas solo si pega la panza
        for (let w = 0; w < 4; w++) { const [x, z] = s.rueda(w); for (let j = 0; j < (e.f > 6 ? 2 : 1); j++) this.fx.humo(x + (Math.random() - 0.5) * 0.7, s.piso + 0.05, z + (Math.random() - 0.5) * 0.7, s.vx * 0.4 + (Math.random() - 0.5) * 3, s.vz * 0.4 + (Math.random() - 0.5) * 3, 0.35 + e.f * 0.045, this.noche ? 0.62 : 0.85, 0.7); }
        if (e.f > 8) this.fx.chispas(s.x, s.piso + 0.06, s.z, e.f * 1.4, s.vx, s.vz, s.piso); if (yo) { this.cam.cae(e.f); this.cam.golpe(e.f * 0.45); audio.cae(e.f); this.vibra(Math.min(60, 12 + e.f * 4)); } }
      if (e.t === 'rompe' && this.caidos && esCalle(this.escena)) { const q = this.caidos.tumba(this.escena.urb, e.id, e.x, e.z, e.dx, e.dz, e.f, s.vx, s.vz); if (q) { this.escena.update(this.centro.x, 0, this.centro.z, 0); this.fx.chispas(e.x, e.y + 0.5, e.z, q === 'botes' || q === 'caja' ? 3 : 14, s.vx * 0.4, s.vz * 0.4, e.y); if (yo) { audio.basura(); if (q === 'maquinas' || q === 'yatai' || q === 'farola') audio.vidrio(); this.cam.golpe(Math.min(9, e.f * 0.35)); this.vibra(40); } } }
      if (e.t === 'basura' && this.escena instanceof CityScene) { const m = this.escena.trozo(e.id); this.escena.refresca(); if (m) { const k = BASURA[e.id].tipo === 'papel' ? 0.25 : 0.85; this.fx.suelta(m, s.vx * k + (Math.random() - 0.5) * 6, 2.5 + Math.random() * 3.5, s.vz * k + (Math.random() - 0.5) * 6, relieve(m.position.x, m.position.z) + 0.12, 3); } if (this.caidos && BASURA[e.id].tipo !== 'papel' && BASURA[e.id].tipo !== 'cono') { const b = BASURA[e.id].tipo; this.caidos.riega(b === 'bote' ? [7, 6, 2, 2] : b === 'bolsa' ? [3, 5, 0, 0] : [1, 2, 0, 0], e.x, e.y, e.z, s.vx, s.vz); } if (yo) audio.basura(); }
    }
    s.ev.length = 0;
  }
  vibracion = true; private vibra(p: number | number[]) { if (this.vibracion && navigator.vibrate) try { navigator.vibrate(p); } catch { /* sin permiso */ } }
  /** Defensa o alerón que se desprende: queda rodando en la pista. */
  private suelta(m: CarModel, o: Object3D, slot: string, s: Carrera['yo']['sim']) { m.root.updateMatrixWorld(true); const k = o.clone(true); k.visible = true; const g = new Group(), z = slot === 'defensaDelantera' ? 2 : -2; g.position.set(s.x + Math.sin(s.yaw) * z, s.y + 0.5, s.z + Math.cos(s.yaw) * z); g.rotation.y = s.yaw; k.position.set(0, -0.5, -z); g.add(k); this.fx.suelta(g, s.vx * 0.55 + (Math.random() - 0.5) * 5, 4 + Math.random() * 2, s.vz * 0.55 + (Math.random() - 0.5) * 5, s.y + 0.25, 9); }

  /** Pórtico del siguiente checkpoint; la meta lleva cuadros. */
  /** Línea de salida a cuadros y un cajón pintado por coche. */
  private haceSalida() {
    const b = new MeshBuilder(), K: RGB = this.noche ? [0.66, 0.6, 0.7] : [0.86, 0.8, 0.78], N: RGB = this.noche ? [0.08, 0.07, 0.11] : [0.2, 0.17, 0.2], q = (x0: number, z0: number, x1: number, z1: number, c: RGB) => b.quad([x0, 0.045, z1], [x1, 0.045, z1], [x1, 0.045, z0], [x0, 0.045, z0], c);
    const L0 = this.c.corredores.map((x) => x.sim), izq = Math.max(...L0.map((s) => this.lado(s))) + 1.95, der = Math.min(...L0.map((s) => this.lado(s))) - 1.95, y = L0[0]; b.place(y.x, y.y, y.z, y.yaw); const x0 = this.lado(y), n = Math.round((izq - der) / 0.6), w = (izq - der) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) q(der - x0 + i * w, 3.1 + j * 0.6, der - x0 + (i + 1) * w, 3.7 + j * 0.6, (i + j) % 2 ? K : N);
    for (const s of L0) { b.place(s.x, s.y, s.z, s.yaw); q(-1.35, 2.5, 1.35, 2.66, K); for (const e of [1, -1]) q(e > 0 ? 1.22 : -1.35, -0.4, e > 0 ? 1.35 : -1.22, 2.5, K); }
    b.reset(); return new Mesh(b.geometry(), this.mg);
  }
  /** Posición a lo ancho respecto del jugador; positivo a su izquierda. */
  private lado(s: { x: number; z: number }) { const y = this.c.yo.sim; return (s.x - y.x) * Math.cos(y.yaw) - (s.z - y.z) * Math.sin(y.yaw); }

  /** Orden en que se presentan: rivales primero, el jugador al final. */
  get elenco() { return [...this.c.corredores.slice(1), this.c.yo]; }
  /** Mientras se presentan los coches, todos van completos: la cámara pasa pegada a ellos. */ private gala = false;
  termina() { this.gala = false; }
  /** Toma de presentación: una vista baja por coche y un vuelo final que termina en la cámara de carrera. */
  presenta(t: number): { i: number; u: number; fin: boolean } {
    this.gala = true;
    const E = this.elenco, D = E.length > 1 ? 1.55 : 2.1, F = 2.3, i = Math.floor(t / D), cam = this.cam.cam, vert = cam.aspect < 0.8, s = (i < E.length ? E[i] : this.c.yo).sim, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), P = (x: number, y: number, z: number): V3 => [s.x + cs * x + sn * z, s.y + y, s.z - sn * x + cs * z], sv = (k: number) => k * k * (3 - 2 * k);
    if (i < E.length) {
      const u = (t - i * D) / D, w = u + 0.06 * Math.sin(u * Math.PI), [a, b] = TOMAS[(E.length - 1 - i) % TOMAS.length], k = vert ? 1.5 : 1, m = (j: number) => lerp(a[j], b[j], w), p = P(m(0), m(1) * (vert ? 1.25 : 1), 2.1 + (m(2) - 2.1) * k), l = P(0, vert ? 0.42 : 0.62, 0.7); cam.fov = vert ? 52 : 40; cam.position.set(...p); cam.lookAt(...l); cam.updateProjectionMatrix(); return { i, u, fin: false };
    }
    const u = Math.min(1, (t - E.length * D) / F), e = sv(u), L0 = this.c.corredores.map((x) => this.lado(x.sim)), mid = (Math.max(...L0) + Math.min(...L0)) / 2, g = mid >= 0 ? 1 : -1, ancho = E.length > 2 ? 1 : 0.72;
    const A = P(mid + g * 4.5 * ancho, 1.3, (vert ? 15 : 10.5) * ancho), B2 = P(mid + g * 10 * ancho, 5.5, 4), C2 = P(g * 3, 5.2, -9), Z = cam.position, f = cam.fov, z: V3 = [Z.x, Z.y, Z.z], q = 1 - e, w = [q * q * q, 3 * q * q * e, 3 * q * e * e, e * e * e], r = sv(Math.min(1, u * 1.15)), T = P(mid, 0.6, 0), M = this.cam.mirando; cam.position.set(...([0, 1, 2].map((j) => A[j] * w[0] + B2[j] * w[1] + C2[j] * w[2] + z[j] * w[3]) as V3)); cam.lookAt(lerp(T[0], M.x, r), lerp(T[1], M.y, r), lerp(T[2], M.z, r)); cam.fov = lerp(vert ? 62 : 50, f, e); cam.updateProjectionMatrix(); return { i: E.length, u, fin: u >= 1 };
  }
  /** Hacia qué lado del coche hay más calle: +1 izquierda, −1 derecha. */
  private holgado(s: { x: number; z: number; hint: number }) { return this.c.cfg.track.camino.proyecta(s.x, s.z, s.hint).d > (this.c.cfg.track.id === 'puente' ? 8 : 0) ? 1 : -1; }
  /** Deja la cámara en una posición relativa al coche sin meterla en el muro. */
  private acerca(x: number, y: number, z: number, mx: number, my: number, mz: number, fov: number) {
    const q = this.pose, sn = Math.sin(q.yaw), cs = Math.cos(q.yaw), tr = this.c.cfg.track, k = this.cam.cam, P = (a: number, b: number, c: number): V3 => [q.x + cs * a + sn * c, q.y + b, q.z - sn * a + cs * c], p = P(x, y, z), h = tr.camino.proyecta(p[0], p[2], this.c.yo.sim.hint), a = tr.ancho?.(h.s), W = (a ? a.pared : tr.id === 'puente' ? B.BORDE : 9.5) - 0.7;
    if (tr.id !== 'puente' && Math.abs(h.d) > W && Math.abs(h.d) < W + 9) { const e = tr.camino.en(h.s, Math.sign(h.d) * W); if (Math.hypot(e.x - q.x, e.z - q.z) > 3.6) { p[0] = e.x; p[2] = e.z; } else p[1] = Math.max(p[1], q.y + 2.5); } const piso = tr.suelo(p[0], p[2], p[1]).h + 0.28; if (p[1] < piso && piso - p[1] < 3) p[1] = piso; k.position.set(...p); k.lookAt(...P(mx, my, mz)); if (Math.abs(k.fov - fov) > 0.02) { k.fov = fov; } k.updateProjectionMatrix();
  }
  private arco: { k: number; f: (g: number) => number } = { k: -1, f: (g) => g };
  /** Para una toma que gira alrededor del coche: la voltea si de ese lado está el muro. Se decide una sola vez, al empezar la toma. */
  private gira(k: number, g0: number, g1: number, r: number) {
    if (this.arco.k !== k) { const q = this.pose, tr = this.c.cfg.track, V = [(g: number) => g, (g: number) => -g, (g: number) => Math.PI - g, (g: number) => Math.PI + g], sobra = (f: (g: number) => number) => Math.min(...[g0, (g0 + g1) / 2, g1].map((g) => { const a = q.yaw + f(g), h = tr.camino.proyecta(q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, this.c.yo.sim.hint), w = tr.ancho?.(h.s); return tr.id === 'puente' ? Math.min(h.d - 1.6, B.BORDE - 1 - h.d) : (w ? w.pared : 9.5) - 0.9 - Math.abs(h.d); })), S = V.map(sobra); let i = S.findIndex((x) => x > 0); if (i < 0) i = S.indexOf(Math.max(...S)); this.arco = { k, f: V[i] }; } return this.arco.f;
  }
  private poste: V3 | null = null; private ladoF = 1;
  /** Al cruzar la meta: cuatro tomas si ganaste, dos si no. Devuelve qué toma va, qué tan lento corre el mundo y si ya acabó. */
  remata(t: number, gano: boolean): { i: number; u: number; lento: number; fin: boolean } {
    this.gala = true; const s = this.c.yo.sim, tr = this.c.cfg.track, vert = this.cam.cam.aspect < 0.8, D = gano ? [1.5, 1.5, 1.35, 2.1] : [1.3, 0, 0, 1.7], sv = (k: number) => k * k * (3 - 2 * k); let i = 0, a = t; while (i < 3 && a >= D[i]) a -= D[i++]; const u = Math.min(1, a / Math.max(0.01, D[i])), e = sv(u), v = vert ? 1.45 : 1;
    if (!this.poste) { this.ladoF = this.holgado(s); const S = this.s0 + tr.largo + 9, m = tr.camino.en(S), w = tr.ancho?.(S), W = tr.id === 'puente' ? 14 : Math.min(w ? w.pared - 0.9 : 7, 9), q = tr.camino.en(S, Math.max(tr.id === 'puente' ? 1.9 : -W, Math.min(W, tr.camino.proyecta(s.x, s.z, s.hint).d - this.ladoF * (vert ? 6.4 : 4.4)))); this.poste = [q.x, m.y + 0.62, q.z]; }
    const L = this.ladoF; if (i === 0) { const k = this.cam.cam; k.position.set(...this.poste); k.lookAt(this.pose.x, this.pose.y + 0.75, this.pose.z); k.fov = lerp(vert ? 64 : 44, vert ? 56 : 36, e); k.updateProjectionMatrix(); return { i, u, lento: 0.24, fin: false }; }
    if (i === 1) { this.acerca(L * lerp(1.5, 0.7, e), lerp(0.62, 0.95, e), lerp(4.1, 5.1, e) * v, 0, vert ? 0.4 : 0.32, -2, vert ? 62 : 52); return { i, u, lento: 0.5, fin: false }; }
    if (i === 2) { const z = lerp(-2.3, 2.5, e); this.acerca(L * lerp(3.5, 4.1, e) * v, 0.5, z, 0, 0.36, z * 0.7, vert ? 60 : 50); return { i, u, lento: 0.45, fin: false }; }
    const g = this.gira(100, 2.75 * L, 0.85 * L, 6 * v)(lerp(2.75, 0.85, e) * L), r = lerp(6.6, 5.5, e) * v; this.acerca(Math.sin(g) * r, lerp(2.5, 0.95, e), Math.cos(g) * r, 0, 0.3, 0, vert ? 56 : 48); return { i, u, lento: 1, fin: u >= 1 };
  }
  /** Fondo de la hoja de resultados: cambia de ángulo cada seis segundos, siempre con el coche al centro. */
  posa(t: number) {
    if (!this.poste) { this.ladoF = this.holgado(this.c.yo.sim); this.poste = [0, 0, 0]; }
    const T = 6.5, L = this.ladoF, vert = this.cam.cam.aspect < 0.8, v = vert ? 1.3 : 1.22, i = Math.floor(t / T) % 4, u = (t % T) / T, [g0, g1, y0, y1, r0, r1] = ([[0.85, 0.5, 0.95, 0.75, 5.5, 5.1], [1.45, 1.75, 0.55, 0.6, 5, 4.9], [2.5, 2.8, 1.3, 1.05, 5.6, 5.2], [-0.35, -0.7, 1.9, 1.6, 6.2, 5.8]] as const)[i], r = lerp(r0, r1, u) * v, g = this.gira(Math.floor(t / T), g0 * L, g1 * L, r)(lerp(g0, g1, u) * L); this.acerca(Math.sin(g) * r, lerp(y0, y1, u), Math.cos(g) * r, 0, vert ? 0.1 : 0.42, 0, vert ? 58 : 46);
  }
  private puertas() { const i = this.c.yo.cp; if (i === this.cpVisto) return; this.cpVisto = i; this.puerta.children.forEach((o, k) => { o.visible = k === i; }); }
  private hacePuertas() { for (let i = 0; i < this.c.cfg.track.checkpoints.length; i++) this.hacePuerta(i); }
  private hacePuerta(i: number) {
    const c = this.c, tr = c.cfg.track;
    const meta = i === tr.checkpoints.length - 1, s = tr.checkpoints[i] + this.s0, puente = tr.id === 'puente', an = tr.ancho?.(s), d0 = puente ? 1.2 : an ? -an.road + 0.2 : -8.4, d1 = puente ? B.BORDE - 0.3 : an ? an.road - 0.2 : 8.4, H = an && an.techo < 9 ? 3.1 : 6.6, b = new MeshBuilder(), A: RGB = meta ? [1, 0.72, 0.24] : [0.18, 0.85, 0.95], m = tr.camino.en(s), M = (d: number, y: number, dz = 0): V3 => [-(d), y, dz]; b.place(m.x, m.y, m.z, m.yaw);
    for (const d of [d0, d1]) { b.box(-d, H / 2, 0, 0.55, H, 0.55, [0.13, 0.11, 0.18]); b.box(-d, H / 2, -0.3, 0.2, H - 0.4, 0.06, A, L.EMIS); b.box(-d, 0.4, 0, 0.9, 0.8, 0.9, [1, 0.8, 0.25], L.HAZARD); } b.bar(M(d0, H), M(d1, H), 0.6, [0.13, 0.11, 0.18]); b.bar(M(d0, H + 0.75), M(d1, H + 0.75), 0.35, [0.13, 0.11, 0.18]);
    if (meta) { const n = 20, w = (d1 - d0) / n; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) b.box(-(d0 + w * (k + 0.5)), H - 0.15 + j * 0.55, -0.34, w, 0.55, 0.05, (k + j) % 2 ? [0.97, 0.94, 0.9] : [0.08, 0.07, 0.1], L.EMIS); for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { const x0 = -(d0 + w * k), x1 = -(d0 + w * (k + 1)); b.quad([x1, 0.04, j * 0.8 + 0.8], [x0, 0.04, j * 0.8 + 0.8], [x0, 0.04, j * 0.8], [x1, 0.04, j * 0.8], (k + j) % 2 ? [0.92, 0.88, 0.86] : [0.1, 0.09, 0.12], L.EMIS); } }
    else { b.bar(M(d0, H + 0.36, -0.2), M(d1, H + 0.36, -0.2), 0.22, A, L.EMIS); const n = 5; for (let k = 0; k < n; k++) { const x = -(d0 + ((d1 - d0) * (k + 0.5)) / n); b.tri([x + 0.7, H + 0.15, -0.36], [x - 0.7, H + 0.15, -0.36], [x, H - 0.75, -0.36], A, L.EMIS); b.tri([x - 0.7, H + 0.15, -0.36], [x + 0.7, H + 0.15, -0.36], [x, H - 0.75, -0.36], A, L.EMIS); } }
    b.reset(); b.bake((_a, _b, _c, nx, ny, _z, o) => { const u = 0.75 + 0.25 * ny + 0.1 * nx; o[0] = o[1] = o[2] = u; }); const g = new Mesh(b.geometry(), this.mg); this.puerta.add(g);
  }
  /** Flechas de vuelta en la avenida y marcos cian en la boca de cada atajo. */
  private haceGuias() {
    const b = new MeshBuilder(), K: RGB = [0.12, 0.1, 0.17], C: RGB = [0.2, 0.92, 0.95], lista: Letrero[] = [];
    const placa = (x: number, z: number, yaw: number, dir: number, t = 1) => { lista.push({ x, y: relieve(x, z), z, yaw, dir: dir < 0 ? -1 : 1, t: 0.94 * t }); };
    // esquinas a escuadra: cuatro placas de frente
    for (let i = 1; i < RUTA.length - 1; i++) { const [ax, az] = RUTA[i - 1], [bx, bz] = RUTA[i], [cx, cz] = RUTA[i + 1]; if (curvaEn(bx, bz) || (Math.abs(ax - bx) > 1 && Math.abs(az - bz) > 1) || (Math.abs(cx - bx) > 1 && Math.abs(cz - bz) > 1)) continue; const ix = Math.sign(bx - ax), iz = Math.sign(bz - az), ox = Math.sign(cx - bx), oz = Math.sign(cz - bz), yaw = Math.atan2(-ix, -iz), dir = Math.sign(ox * Math.cos(yaw) - oz * Math.sin(yaw)); for (let k = 0; k < 4; k++) { const u = (k - 1.5) * 2.5; placa(bx + ix * 9.1 + Math.cos(yaw) * u, bz + iz * 9.1 - Math.sin(yaw) * u, yaw, dir); } }
    // curvas abiertas: placas por fuera, mirando a quien llega
    for (const q of CURVAS) for (let s = 6; s < q.largo - 4; s += 9) { const k = q.c.en(s + 3).k; if (Math.abs(k) < 0.011) continue; const e = k > 0 ? 1 : -1, m = q.c.en(s, e * (q.W(s) - 1)); placa(m.x, m.z, m.yaw + Math.PI - e * 0.55, -e, 0.85); }
    const boca = (x: number, z: number, yaw: number, w: number) => { b.place(x, relieve(x, z), z, yaw); for (const s of [1, -1]) { b.box((s * w) / 2, 2.4, 0, 0.3, 4.8, 0.3, K); b.box((s * w) / 2, 2.4, -0.17, 0.13, 4.6, 0.05, C, L.EMIS); b.box((s * w) / 2, 2.4, 0.17, 0.13, 4.6, 0.05, C, L.EMIS); } b.box(0, 4.85, 0, w + 0.3, 0.4, 0.34, K); b.box(0, 4.85, -0.2, w, 0.14, 0.05, C, L.EMIS); b.box(0, 4.85, 0.2, w, 0.14, 0.05, C, L.EMIS); for (const s of [1, -1]) for (const z of [0.05, -0.05]) { const o = z * 5; b.tri([-0.6 * s, 4.45, o], [0.6 * s, 4.45, o], [0, 3.75, o], C, L.EMIS); } b.reset(); };
    boca(110, 271, 0, 8.8); boca(311, 510, Math.PI / 2, 8.8); boca(640, 746, 0, 15.2);
    b.bake((_a, _b, _c, _d, _e, _f, o) => { o[0] = o[1] = o[2] = 0.9; }); this.guias = new Mesh(b.geometry(), this.mg); this.scene.add(this.guias); return lista;
  }
  dispose() {
    audio.fuego(0); this.caidos?.dispose(); this.flechas?.dispose(); this.agua.dispose(); this.borra.dispose(); this.escape.dispose(); this.viento.malla.geometry.dispose(); (this.viento.malla.material as MeshBasicMaterial).dispose();
    if (esCalle(this.escena)) this.scene.remove(this.escena.group); else this.escena.dispose(); for (const m of this.autos) m.dispose(); this.fant?.dispose(); this.guias?.geometry.dispose(); this.mg.dispose();
    for (const g of [this.fx.group, this.puerta, ...(this.traf ? [this.traf.group] : [])]) g.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose?.(); } });
  }
  get autosModel() { return this.autos; }
}
