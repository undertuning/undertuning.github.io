import { CAR, CarInput, CarSim, chocaCoches, INPUT0 } from '../car/physics';
import { especificacion } from '../car/especificaciones';
import { clamp, damp } from '../game/rng';
import { CityTrack } from '../track/cityTrack';
import { Trafico, Veh } from '../track/traffic';
import type { Track } from '../track/types';
import type { Setup } from '../tuning/setup';
import { Bot, PERFIL, type Dificultad, type Jauria } from './bot';
import { Fantasma, Grabadora, enFantasma } from './ghost';

export type Modo = 'contrarreloj' | 'versus' | 'carrera4';
export interface Rival { nombre: string; setup: Setup; habilidad: number; bot: boolean }
export interface Config { modo: Modo; track: Track; tramo: string; semilla: number; densidad?: number; /** Sin esto, los bots solo corren: no buscan golpear. */ dificultad?: Dificultad; jugador: { nombre: string; setup: Setup }; rivales: Rival[]; fantasma?: Fantasma | null }

export interface Corredor { nombre: string; sim: CarSim; setup: Setup; bot: Bot | null; avance: number; max: number; cp: number; parciales: number[]; fin: number | null; pos: number; tVolcado: number; fuera: boolean }
export interface Renglon { nombre: string; setup: Setup; bot: boolean; yo: boolean; fuera: boolean; t: number; estimado: boolean }
export type Aviso = { t: 'cuenta'; n: number } | { t: 'cp'; i: number; total: number; tiempo: number; dif: number | null } | { t: 'estilo'; pts: number; combo: number; contra: boolean } | { t: 'atajo'; nombre: string } | { t: 'pits' } | { t: 'rescate' } | { t: 'vuelo'; s: number; pts: number } | { t: 'meta' } | { t: 'perdio' } | { t: 'fuego' } | { t: 'fuera'; nombre: string } | { t: 'contrario' } | /** Te sacaron la cola: hacia dónde girar para salvarla. */ { t: 'cruzado'; gira: 'izq' | 'der' } | { t: 'cruzaste'; nombre: string; pts: number };

export const PASO = 1 / 90;
/** Sesión de carrera pura: paso fijo, sin dibujar. La usan el juego y las pruebas. */
export class Carrera {
  private jauria: Jauria = { activos: 0, gracia: 0 }; private tRep = 0; corredores: Corredor[] = []; yo: Corredor; trafico: Trafico; t = -3.6; estado: 'cuenta' | 'corriendo' | 'fin' = 'cuenta'; avisos: Aviso[] = []; grab = new Grabadora();
  estilo = 0; combo = 0; private tCombo = 0; rebases = 0; private cerca = new Map<number, number>(); rebufoOn = false; tPits = 0; private acc = 0; private nCuenta = 4; private atajoAct = ''; contrario = 0; golpes = 0; atajos = new Set<string>();
  constructor(public cfg: Config) {
    const tr = cfg.track; tr.reinicia?.();
    this.trafico = new Trafico(tr, cfg.semilla, cfg.densidad ?? 1);
    const nuevo = (nombre: string, setup: Setup, slot: number): Corredor => { const sim = new CarSim(especificacion(setup.piezas.carroceria)), p = tr.salida(slot); sim.coloca(p.x, p.y, p.z, p.yaw); sim.hint = tr.camino.proyecta(p.x, p.z, -1, p.y).i; return { nombre, sim, setup, bot: null, avance: -5, max: -5, cp: 0, parciales: [], fin: null, pos: 1, tVolcado: 0, fuera: false }; };
    const orden = cfg.rivales.length < 2 ? [1, 2] : [1, 0, 2, 3]; // todos en la misma línea; el jugador, en un carril del centro
    this.yo = nuevo(cfg.jugador.nombre, cfg.jugador.setup, orden[0]); this.corredores.push(this.yo);
    cfg.rivales.forEach((r, i) => { const c = nuevo(r.nombre, r.setup, orden[i + 1]); const d0 = tr.id === 'puente' ? [3.8, 11, 14.6][i % 3] : tr.carriles ? [6, 2, 5][i % 3] : [-2.4, 1.2, 2.6][i % 3]; const f = cfg.dificultad ? PERFIL[cfg.dificultad] : null; c.bot = new Bot(c.sim, tr, Math.max(0.1, r.habilidad + (f?.ritmo ?? 0)), cfg.semilla + i * 77 + 5, d0); if (f) Object.assign(c.bot, { perfil: f, presa: this.yo.sim, jauria: this.jauria }); c.bot.carril = tr.camino.proyecta(c.sim.x, c.sim.z, c.sim.hint).d; this.corredores.push(c); });
  }
  /** Avanza el tiempo real en pasos fijos; devuelve cuántos dio. */
  /** Pose anterior de cada coche, para interpolar el dibujo entre pasos fijos. */
  prev: { x: number; y: number; z: number; yaw: number; p: number; r: number; g: number }[] = []; get alfa() { return this.acc / PASO; }
  update(dt: number, inp: CarInput): number { this.acc = Math.min(this.acc + dt, 0.12); let n = 0; while (this.acc >= PASO) { this.acc -= PASO; this.step(PASO, inp); n++; } return n; }

  private sims: CarSim[] = []; private orden: Corredor[] = [];
  step(dt: number, inp: CarInput) {
    if (this.sims.length !== this.corredores.length) { this.sims = this.corredores.map((c) => c.sim); this.orden = [...this.corredores]; }
    this.corredores.forEach((c, i) => { const p = (this.prev[i] ??= { x: 0, y: 0, z: 0, yaw: 0, p: 0, r: 0, g: 0 }); p.x = c.sim.x; p.y = c.sim.y; p.z = c.sim.z; p.yaw = c.sim.yaw; p.p = c.sim.pitch; p.r = c.sim.roll; p.g = c.sim.piso; }); this.t += dt; const tr = this.cfg.track;
    if (this.estado === 'cuenta') {
      const n = Math.ceil(-this.t); if (n < this.nCuenta) { this.nCuenta = n; this.avisos.push({ t: 'cuenta', n }); }
      if (this.t >= 0) { this.estado = 'corriendo'; this.t = 0; }
    }
    const corre = this.estado !== 'cuenta', quieto = INPUT0(), sims = this.sims;
    this.jauria.gracia = Math.max(0, this.jauria.gracia - dt); this.trafico.step(dt, !corre, sims); if ((this.tRep += dt) > 0.5) { this.tRep = 0; this.trafico.restaura(this.corredores.filter((c) => c === this.yo || (c.fin === null && !c.fuera)).map((c) => c.sim)); }
    for (const c of this.corredores) {
      let i = c.bot ? c.bot.step(dt, c.avance, this.trafico, sims, c.avance - this.yo.avance) : inp;
      if (!corre) { i = { ...quieto, freno: 0, mano: true }; if (c.bot) c.bot.atorado = 0; } else if (c.fin !== null) i = { steer: i.steer, gas: 0, freno: c === this.yo && i.mano ? 0.15 : c.sim.vel > 4 ? Math.max(0.75, c === this.yo ? i.freno : 0) : 0, mano: c === this.yo && i.mano };
      if (this.cine && c !== this.yo && c.sim.vel > 5) { const e = this.yo.avance - c.avance; if (e > -7 && e < 9 + c.sim.vel * 0.55) i = { steer: i.steer, gas: 0, freno: 1, mano: false }; }
      this.rebufo(c, dt); c.sim.step(dt, i, tr);
      const tocados = this.trafico.choca(c.sim); if (c === this.yo && tocados.length) { this.combo = 0; tocados.forEach((q) => this.cerca.set(q.id, 1e9)); }
    }
    for (let a = 0; a < sims.length; a++) for (let b = a + 1; b < sims.length; b++) { const d = (sims[a].x - sims[b].x) ** 2 + (sims[a].z - sims[b].z) ** 2; if (d < 30 && !(this.cine && (sims[a] === this.yo.sim || sims[b] === this.yo.sim))) chocaCoches(sims[a], sims[b]); }
    this.golpeados(); for (const c of this.corredores) { this.progreso(c, dt); this.revisaMotor(c); }
    const o = this.orden.sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || +a.fuera - +b.fuera || b.avance - a.avance); o.forEach((c, i) => (c.pos = i + 1));
    if (corre && this.yo.fin === null) { this.rebasesCercanos(dt); const s = this.yo.sim; this.grab.graba(this.t, s.x, s.y, s.z, s.yaw); }
    for (const e of this.yo.sim.ev) if (e.t === 'golpe' && e.f > 3) this.golpes++; else if (e.t === 'aterriza' && corre && this.yo.fin === null && this.yo.sim.vuelo > 0.5 && !this.yo.sim.volcado) { const pts = Math.round(this.yo.sim.vuelo * 5) * 50; this.estilo += pts; this.avisos.push({ t: 'vuelo', s: this.yo.sim.vuelo, pts }); }
  }
  /** Daño crítico: el coche se queda parado y quien lo maneja pierde. Vale igual para el jugador y los bots. */
  private revisaMotor(c: Corredor) {
    const yo = c === this.yo; if (yo) for (const e of c.sim.ev) if (e.t === 'fuego' && !this.avisoFuego && c.fin === null) { this.avisoFuego = true; this.avisos.push({ t: 'fuego' }); }
    if (!c.sim.dano.muerto || c.fuera || c.fin !== null) return; c.fuera = true; if (yo) { this.estado = 'fin'; this.perdio = true; this.avisos.push({ t: 'perdio' }); } else this.avisos.push({ t: 'fuera', nombre: c.nombre });
  }
  /** Avisa cuando te cruzan y premia cruzar a un rival. Solo da puntos de estilo. */
  private golpeados() {
    for (const c of this.corredores) { const s = c.sim; if (s.toques === (this.nToq.get(c) ?? 0)) continue; this.nToq.set(c, s.toques); if (s.toque !== 'cola' || Math.abs(s.yawRate) < 0.7 || this.yo.fin !== null) continue;
      if (c === this.yo) { this.avisos.push({ t: 'cruzado', gira: s.yawRate > 0 ? 'der' : 'izq' }); this.combo = 0; } else if ((s.x - this.yo.sim.x) ** 2 + (s.z - this.yo.sim.z) ** 2 < 30) { this.estilo += 300; this.avisos.push({ t: 'cruzaste', nombre: c.nombre, pts: 300 }); } }
  }
  private nToq = new Map<Corredor, number>();
  /** Ya acabó y se ve la repetición del final: sin tráfico, sin choques contigo y con la tabla congelada al cruzar. */
  cine = false; cierra() { if (this.cine) return; this.fija = this.tabla(); this.cine = true; this.trafico.v.length = 0; } private fija: Renglon[] | null = null;
  perdio = false; private avisoFuego = false;
  private progreso(c: Corredor, dt: number) {
    const tr = this.cfg.track, s = c.sim, a = tr.avance(s), yo = c === this.yo;
    if (yo) { this.contrario = a < c.avance - 0.02 && Math.abs(s.vel) > 6 ? this.contrario + dt : Math.max(0, this.contrario - dt * 3); }
    c.avance = a; if (a - c.max < 95) c.max = Math.max(c.max, a); // un salto mayor sería un error de proyección, no avance real
    if (yo && this.estado === 'corriendo') { let en = ''; for (const r of tr.rutas) if (r.atajo && a > r.desde + 6 && a < r.hasta - 6) { const q = r.camino.proyecta(s.x, s.z), m = tr.camino.proyecta(s.x, s.z); if (q.dist < 5 && m.dist > 13) en = r.id; } if (en && en !== this.atajoAct && !this.atajos.has(en)) { this.atajos.add(en); this.avisos.push({ t: 'atajo', nombre: tr.rutas.find((r) => r.id === en)!.nombre }); } this.atajoAct = en; }
    if (this.estado !== 'cuenta' && c.fin === null && !c.fuera && c.cp < tr.checkpoints.length && c.max >= tr.checkpoints[c.cp]) {
      c.cp++; c.parciales.push(this.t);
      if (c.cp === tr.checkpoints.length) { c.fin = this.t; if (yo) { this.estado = 'fin'; this.avisos.push({ t: 'meta' }); } }
      else if (yo) { const riv = this.corredores.find((x) => x !== c && x.parciales.length >= c.cp); this.avisos.push({ t: 'cp', i: c.cp, total: tr.checkpoints.length, tiempo: this.t, dif: riv ? this.t - riv.parciales[c.cp - 1] : null }); }
    }
    if (tr.enPits(s) && Math.abs(s.vel) < 14 && !s.dano.muerto && (s.nPonchadas > 0 || Math.min(...s.llantas) < 0.9 || s.dano.vida < 65)) { if (yo) this.tPits += dt; c.tVolcado += 0; if (!yo || this.tPits > 1.6) { s.reparaLlantas(); s.dano.arregla(); if (yo) { this.avisoFuego = false; this.tPits = 0; this.avisos.push({ t: 'pits' }); } } } else if (yo) this.tPits = Math.max(0, this.tPits - dt * 2);
    if (s.volcado && s.tVuelco > 2.4) this.rescata(c); if (c.bot && c.bot.atorado > 2.2 && this.estado !== 'cuenta' && c.fin === null) this.rescata(c);
    if (s.y < -40 || !Number.isFinite(s.x)) this.rescata(c);
  }
  rescata(c: Corredor = this.yo) {
    if (c.fuera) return;
    const p = this.cfg.track.rescate(clamp(c.max - 4, 0, this.cfg.track.largo - 5), c.sim); this.trafico.abre(p.x, p.y, p.z); c.sim.coloca(p.x, p.y, p.z, p.yaw, 8); c.bot?.alRescatar(); if (c === this.yo) { this.avisos.push({ t: 'rescate' }); this.combo = 0; }
  }
  private rebufo(c: Corredor, dt: number) {
    const s = c.sim, [fx, fz] = s.f; let ok = false;
    if (s.vel > 28 && s.suelo) { const ve = (x: number, z: number, v: number) => { const dx = x - s.x, dz = z - s.z, a = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); if (a > 4 && a < 26 && l < 1.5 && v > 15) ok = true; }; for (const o of this.corredores) if (o !== c) ve(o.sim.x, o.sim.z, o.sim.vel); for (const q of this.trafico.v) if (q.dir > 0 && !q.cam) ve(q.x, q.z, q.vact); }
    s.rebufo = damp(s.rebufo, ok ? 1 : 0, ok ? 2.2 : 1.1, dt); if (c === this.yo) this.rebufoOn = s.rebufo > 0.35;
  }
  private rebasesCercanos(dt: number) {
    const s = this.yo.sim, [fx, fz] = s.f; if ((this.tCombo -= dt) <= 0) this.combo = 0;
    for (const q of this.trafico.v as Veh[]) {
      if (q.cam || Math.abs(q.y - s.y) > 3) continue;
      const dx = q.x - s.x, dz = q.z - s.z, a = dx * fx + dz * fz; if (a > 9 || a < -14) { if (a < -14) this.cerca.delete(q.id); continue; }
      const l = Math.abs(dx * fz - dz * fx) - 2 * CAR.ANCHO, prev = this.cerca.get(q.id); if (prev === 1e9) continue;
      if (a > -4) { if (Math.abs(a) < 4.2) this.cerca.set(q.id, Math.min(prev ?? 99, l)); } else if (prev !== undefined) {
        const rel = s.vel - q.vact * q.dir; if (prev < 1.25 && rel > 11) { this.combo = Math.min(5, this.combo + 1); this.tCombo = 4.5; const pts = (q.dir < 0 ? 250 : 100) * this.combo; this.estilo += pts; this.rebases++; this.avisos.push({ t: 'estilo', pts, combo: this.combo, contra: q.dir < 0 }); } this.cerca.set(q.id, 1e9);
      }
    }
  }
  /** Diferencia en metros contra el rival o fantasma más cercano por delante/detrás. */
  ventaja(): number | null {
    const f = this.cfg.fantasma; if (f && this.t >= 0) { const g = enFantasma(f, this.t), p = this.cfg.track.camino.proyecta(g.x, g.z, -1, g.y); return this.yo.avance - (p.s - (this.cfg.track as unknown as { s0: number }).s0); }
    const r = this.corredores.filter((c) => c !== this.yo && !c.fuera); return r.length ? this.yo.avance - Math.max(...r.map((c) => c.avance)) : null;
  }
  /** Tabla final: a quien no ha llegado se le estima el tiempo con su ritmo. */
  tabla(): Renglon[] { return this.fija ?? this.corredores.map((c) => ({ nombre: c.nombre, setup: c.setup, bot: !!c.bot, yo: c === this.yo, fuera: c.fuera, t: c.fuera ? 1e6 - c.avance : c.fin ?? this.t + (this.cfg.track.largo - c.avance) / Math.max(18, (c.avance / Math.max(1, this.t)) * 0.98), estimado: c.fin === null })).sort((a, b) => a.t - b.t); }
}
