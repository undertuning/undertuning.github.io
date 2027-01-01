import type { WebGLRenderer } from 'three';
import { Damage } from '../car/damage';
import { wrapAngle } from '../game/rng';
import { RaceView, type Nivel } from '../game/raceView';
import { Bot } from '../modes/bot';
import { Carrera } from '../modes/race';
import { caminoNudo, cruces, pared } from '../track/nudoLayout';
import { NudoTrack } from '../track/nudoTrack';
import { MEDIDAS } from '../track/traffic';
import type { Setup } from '../tuning/setup';
import { setupAleatorio } from '../tuning/setup';

type V3 = [number, number, number];
type Toma = { t: number; de: [number, number, number]; a: [number, number, number]; fov: number; fija?: boolean };
/** Tomas en el marco del coche seguido: x a su izquierda, y arriba, z al frente. `fija` = cámara parada junto a la calle. */
const TOMAS: Toma[] = [
  { t: 6, de: [2.6, 1, 5.6], a: [2, 0.9, 6.6], fov: 46 }, { t: 5.5, de: [-2.6, 0.7, -5.2], a: [-1.2, 1.1, -5.8], fov: 56 }, { t: 5, de: [7, 1.5, 46], a: [7, 1.5, 46], fov: 38, fija: true }, { t: 6, de: [6, 6.5, -10], a: [-4, 7.5, -11], fov: 48 }, { t: 5.5, de: [-3.6, 0.8, 1.2], a: [-3.2, 0.9, -1.8], fov: 54 }, { t: 5, de: [-6.5, 3.2, 52], a: [-6.5, 3.2, 52], fov: 34, fija: true },
];
/** Carrera de bots, con tu coche adentro, que corre de fondo en el menú. */
export class Vitrina {
  vista: RaceView; private c: Carrera; private pil: Bot; private i = 0; private t = 0; private p: V3 | null = null; private sig = 0; private yaw = 0;
  constructor(private r: WebGLRenderer, yo: Setup, nivel: Nivel) {
    const track = new NudoTrack(), s = (Date.now() & 0xffff) + 1; this.c = new Carrera({ modo: 'carrera4', track, tramo: 'vitrina', semilla: s, densidad: 0.9, jugador: { nombre: '', setup: yo }, rivales: [0.7, 0.62, 0.78].map((habilidad, k) => ({ nombre: '', setup: setupAleatorio(s + k), habilidad, bot: true })) });
    this.pil = new Bot(this.c.yo.sim, track, 0.74, 5, 2.4); this.vista = new RaceView(r, this.c, nivel); this.vista.mudo = true; this.vista.borroso = false; this.vista.vibracion = false;
  }
  async prepara() { await this.vista.prepara(() => {}); this.c.t = 0; this.c.estado = 'corriendo'; for (let k = 0; k < 700; k++) this.paso(1 / 90); this.limpiaEventos(); this.vista.cam.primera = true; }
  private limpiaEventos() { for (const x of this.c.corredores) x.sim.ev.length = 0; }
  private paso(dt: number) { const c = this.c, i = this.pil.step(dt, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0); if (this.pil.atorado > 2.2) { c.rescata(); this.pil.alRescatar(); } c.update(dt, i); c.avisos.length = 0; }
  /** Vuelta nueva antes de que alguien llegue a la meta. */
  private otraVez() { const c = this.c, tr = c.cfg.track; c.corredores.forEach((x, k) => { const p = tr.salida(k), s = x.sim; s.coloca(p.x, p.y, p.z, p.yaw, 30); s.hint = tr.camino.proyecta(p.x, p.z, -1, p.y).i; s.reparaLlantas(); s.dano = new Damage(); x.avance = x.max = 0; x.cp = 0; x.fin = null; x.fuera = false; x.parciales.length = 0; x.bot?.alRescatar(); }); this.pil.alRescatar(); c.estado = 'corriendo'; c.perdio = false; c.prev.length = 0; this.corta(0); } // sin posiciones viejas: si no, un cuadro sale a medio camino entre la meta y la salida
  private corta(i = this.i + 1) { for (const x of this.c.corredores) if (x.sim.dano.vida < 85) x.sim.dano = new Damage(); // en el fondo todos se ven enteros
    // prueba tomas y coches hasta dar con una vista libre; todo esto pasa antes de dibujar
    const C = this.c.corredores, s0 = Math.floor(Math.random() * 2) * Math.floor(Math.random() * 4); this.t = 0; this.p = null; this.i = i % TOMAS.length; this.sig = 0;
    for (let k = 0; k < TOMAS.length * 4; k++) { const a = (i + k) % TOMAS.length, b = (s0 + Math.floor(k / TOMAS.length)) % 4, x = C[b]; if (x.fuera) continue; const s = x.sim, P = this.lugar(TOMAS[a], b, s.x, s.y, s.z, s.yaw, 0); if (this.tapada(P, s.x, s.y, s.z, x, 0.7)) continue; this.i = a; this.sig = b; return; } }
  /** Dónde se para la cámara de una toma. */
  private lugar(T: Toma, n: number, X: number, Y: number, Z: number, giro: number, u: number): V3 {
    const c = this.c, x = c.corredores[n], tr = c.cfg.track as NudoTrack, L = T.de.map((v, j) => v + (T.a[j] - v) * u), sn = Math.sin(giro), cs = Math.cos(giro); let P: V3 = [X + cs * L[0] + sn * L[2], Y + L[1], Z - sn * L[0] + cs * L[2]];
    if (T.fija) { const S = x.avance + tr.s0 + L[2], e = tr.camino.en(S, Math.sign(L[0]) * (pared(tr.camino.en(S).y) - 1.1)); P = [e.x, e.y + L[1], e.z]; } else { const h = tr.camino.proyecta(P[0], P[2], x.sim.hint), W = pared(tr.camino.en(h.s).y) - 0.7; if (Math.abs(h.d) > W) { const e = tr.camino.en(h.s, Math.sign(h.d) * W); P = [e.x, P[1], e.z]; } }
    for (const o of c.corredores) if ((o.sim.x - P[0]) ** 2 + (o.sim.z - P[2]) ** 2 < 11 && Math.abs(o.sim.y - P[1]) < 4) P[1] = Math.max(P[1], o.sim.y + 2.3); return P;
  }
  /** ¿Algo tapa la cámara o se le cruza? Revisa vehículos, coches y los puentes que pasan por arriba. */
  private tapada(P: V3, X: number, Y: number, Z: number, yo: object, g = 0): boolean {
    const c = this.c, caja = (o: { x: number; z: number; yaw: number }, x: number, z: number, L: number, W: number) => { const a = x - o.x, b = z - o.z, S = Math.sin(o.yaw), C = Math.cos(o.yaw); return Math.abs(a * S + b * C) < L && Math.abs(a * C - b * S) < W; };
    for (const q of c.trafico.v) { if ((q.x - P[0]) ** 2 + (q.z - P[2]) ** 2 > 3600 || Math.abs(q.y - Y) > 9) continue; const [L, W] = MEDIDAS[q.tipo], H = q.y + [1.7, 1.8, 2.1, 2.5, 3.3][q.tipo]; if (P[1] < H + 0.5 && P[1] > q.y - 1 && caja(q, P[0], P[2], L + 2.2 + g, W + 1.5 + g)) return true; for (let t = 0.1; t < 0.95; t += 0.06) if (P[1] + (Y + 0.6 - P[1]) * t < H && P[1] + (Y + 0.6 - P[1]) * t > q.y && caja(q, P[0] + (X - P[0]) * t, P[2] + (Z - P[2]) * t, L + g, W + g)) return true; }
    for (const o of c.corredores) if (o !== yo && Math.abs(o.sim.y - P[1]) < 2.2 && caja(o.sim, P[0], P[2], 3.3 + g, 2 + g)) return true;
    for (let t = 0; t < 0.9; t += 0.15) { const x = P[0] + (X - P[0]) * t, y = P[1] + (Y + 0.6 - P[1]) * t, z = P[2] + (Z - P[2]) * t; for (const k of [caminoNudo(), ...cruces().map((q) => q.camino)]) for (let i = 0; i < k.n; i += 2) if (k.Y[i] > Y + 2.5 && y > k.Y[i] - 2.2 && (k.X[i] - x) ** 2 + (k.Z[i] - z) ** 2 < 125 + g * 25) return true; }
    return false;
  }
  private rev = 0;
  cuadro(dt: number) {
    const c = this.c, d = Math.min(dt, 0.05); this.paso(d); if (c.corredores.some((x) => x.avance > c.cfg.track.largo - 90) || c.yo.fuera || c.estado === 'fin') this.otraVez();
    this.t += d; { const s = c.corredores[this.sig].sim; if (this.t > TOMAS[this.i].t || c.corredores[this.sig].fuera || (this.p && ++this.rev % 4 === 0 && this.tapada(this.p, s.x, s.y, s.z, c.corredores[this.sig]))) this.corta(); }
    // ya se sabe a quién sigue la toma: se arma el escenario a su alrededor y hasta entonces se dibuja
    const T = TOMAS[this.i], n = this.sig; this.vista.foco = n; this.vista.frame(d, !this.p); const m = this.vista.autosModel[n].root, { x: X, y: Y, z: Z } = m.position, giro = (this.yaw = this.p ? this.yaw + wrapAngle(m.rotation.y - this.yaw) * (1 - Math.exp(-4 * d)) : m.rotation.y), k = this.vista.cam.cam, vert = k.aspect < 0.8;
    if (!T.fija || !this.p) this.p = this.lugar(T, n, X, Y, Z, giro, this.t / T.t);
    k.position.set(...this.p); k.up.set(0, 1, 0); k.lookAt(X, Y + 0.55, Z); k.fov = T.fov * (vert ? 1.35 : 1); k.setViewOffset(innerWidth, innerHeight, 0, vert ? innerHeight * 0.2 : 0, innerWidth, innerHeight); k.updateProjectionMatrix(); this.r.render(this.vista.scene, k);
  }
}
