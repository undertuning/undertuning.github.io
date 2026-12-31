import type { WebGLRenderer } from 'three';
import { Damage } from '../car/damage';
import { wrapAngle } from '../game/rng';
import { RaceView, type Nivel } from '../game/raceView';
import { Bot } from '../modes/bot';
import { Carrera } from '../modes/race';
import { pared } from '../track/nudoLayout';
import { NudoTrack } from '../track/nudoTrack';
import type { Setup } from '../tuning/setup';
import { setupAleatorio } from '../tuning/setup';

type Toma = { t: number; de: [number, number, number]; a: [number, number, number]; fov: number; fija?: boolean };
/** Tomas en el marco del coche seguido: x a su izquierda, y arriba, z al frente. `fija` = cámara parada junto a la calle. */
const TOMAS: Toma[] = [
  { t: 6, de: [2.6, 1, 5.6], a: [2, 0.9, 6.6], fov: 46 }, { t: 5.5, de: [-2.6, 0.7, -5.2], a: [-1.2, 1.1, -5.8], fov: 56 }, { t: 5, de: [7, 1.5, 46], a: [7, 1.5, 46], fov: 38, fija: true }, { t: 6, de: [6, 6.5, -10], a: [-4, 7.5, -11], fov: 48 }, { t: 5.5, de: [-3.6, 0.8, 1.2], a: [-3.2, 0.9, -1.8], fov: 54 }, { t: 5, de: [-6.5, 3.2, 52], a: [-6.5, 3.2, 52], fov: 34, fija: true },
];
/** Carrera de bots, con tu coche adentro, que corre de fondo en el menú. */
export class Vitrina {
  vista: RaceView; private c: Carrera; private pil: Bot; private i = 0; private t = 0; private p: [number, number, number] | null = null; private sig = 0; private mx = 0; private my = 0; private mz = 0; private yaw = 0;
  constructor(private r: WebGLRenderer, yo: Setup, nivel: Nivel) {
    const track = new NudoTrack(), s = (Date.now() & 0xffff) + 1; this.c = new Carrera({ modo: 'carrera4', track, tramo: 'vitrina', semilla: s, densidad: 0.9, jugador: { nombre: '', setup: yo }, rivales: [0.7, 0.62, 0.78].map((habilidad, k) => ({ nombre: '', setup: setupAleatorio(s + k), habilidad, bot: true })) });
    this.pil = new Bot(this.c.yo.sim, track, 0.74, 5, 2.4); this.vista = new RaceView(r, this.c, nivel); this.vista.mudo = true; this.vista.borroso = false; this.vista.vibracion = false;
  }
  async prepara() { await this.vista.prepara(() => {}); this.c.t = 0; this.c.estado = 'corriendo'; for (let k = 0; k < 700; k++) this.paso(1 / 90); this.limpiaEventos(); this.vista.cam.primera = true; }
  private limpiaEventos() { for (const x of this.c.corredores) x.sim.ev.length = 0; }
  private paso(dt: number) { const c = this.c, i = this.pil.step(dt, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0); if (this.pil.atorado > 2.2) { c.rescata(); this.pil.alRescatar(); } c.update(dt, i); c.avisos.length = 0; }
  /** Vuelta nueva antes de que alguien llegue a la meta. */
  private otraVez() { const c = this.c, tr = c.cfg.track; c.corredores.forEach((x, k) => { const p = tr.salida(k), s = x.sim; s.coloca(p.x, p.y, p.z, p.yaw, 30); s.hint = tr.camino.proyecta(p.x, p.z, -1, p.y).i; s.reparaLlantas(); s.dano = new Damage(); x.avance = x.max = 0; x.cp = 0; x.fin = null; x.fuera = false; x.parciales.length = 0; x.bot?.alRescatar(); }); this.pil.alRescatar(); c.estado = 'corriendo'; c.perdio = false; this.corta(0); }
  private corta(i = this.i + 1) { for (const x of this.c.corredores) if (x.sim.dano.vida < 85) x.sim.dano = new Damage(); // en el fondo todos se ven enteros
    this.i = i % TOMAS.length; this.t = 0; this.p = null; this.sig = Math.floor(Math.random() * 2) * Math.floor(Math.random() * 4); }
  cuadro(dt: number) {
    const c = this.c, d = Math.min(dt, 0.05); this.paso(d); if (c.corredores.some((x) => x.avance > c.cfg.track.largo - 90) || c.yo.fuera || c.estado === 'fin') this.otraVez();
    this.vista.frame(d); this.t += d; if (this.t > TOMAS[this.i].t) this.corta(); const T = TOMAS[this.i], x = c.corredores[this.sig].fuera ? c.yo : c.corredores[this.sig], s = x.sim, m = this.vista.autosModel[c.corredores.indexOf(x)].root, X = m.position.x, Y = m.position.y, Z = m.position.z, giro = (this.yaw = this.p ? this.yaw + wrapAngle(m.rotation.y - this.yaw) * (1 - Math.exp(-4 * d)) : m.rotation.y), sn = Math.sin(giro), cs = Math.cos(giro), u = this.t / T.t, L = T.de.map((v, j) => v + (T.a[j] - v) * u), k = this.vista.cam.cam, vert = k.aspect < 0.8, q: [number, number, number] = [X + cs * L[0] + sn * L[2], Y + L[1], Z - sn * L[0] + cs * L[2]];
    if (T.fija) { if (!this.p) { const tr = c.cfg.track, e = tr.camino.en(x.avance + (tr as NudoTrack).s0 + L[2], L[0]); this.p = [e.x, e.y + L[1], e.z]; } } else this.p = q;
    { const P = this.p!, tr = c.cfg.track, h = tr.camino.proyecta(P[0], P[2], s.hint), W = pared(tr.camino.en(h.s).y) - 0.7; if (!T.fija && Math.abs(h.d) > W) { const e = tr.camino.en(h.s, Math.sign(h.d) * W); this.p = [e.x, P[1], e.z]; } for (const o of c.corredores) if ((o.sim.x - P[0]) ** 2 + (o.sim.z - P[2]) ** 2 < 11 && Math.abs(o.sim.y - P[1]) < 4) this.p![1] = Math.max(this.p![1], o.sim.y + 2.3); }
    this.mx = X; this.my = Y + 0.55; this.mz = Z; void s; k.position.set(...this.p!); k.up.set(0, 1, 0); k.lookAt(this.mx, this.my, this.mz); k.fov = T.fov * (vert ? 1.35 : 1); k.setViewOffset(innerWidth, innerHeight, 0, vert ? innerHeight * 0.2 : 0, innerWidth, innerHeight); k.updateProjectionMatrix(); this.r.render(this.vista.scene, k);
  }
}
