import { CAR, cajas, type CarSim } from '../car/physics';
import { ATAJOS, BASURA, caminoCiudad, esAsfalto, MUROS, PITS, RAMPAS, relieve, SOLIDOS, VIDRIOS, type Rampa } from './cityLayout';
import { CEDE, cedeDe } from './rompibles';
import { densifica, redondea, Ruta, Track } from './types';

const HASH = 24;
function rejilla<T extends { x: number; z: number }>(a: T[], ext: (t: T) => number) {
  const m = new Map<string, T[]>();
  for (const t of a) { const e = ext(t); for (let i = Math.floor((t.x - e) / HASH); i <= Math.floor((t.x + e) / HASH); i++) for (let j = Math.floor((t.z - e) / HASH); j <= Math.floor((t.z + e) / HASH); j++) { const k = `${i},${j}`; (m.get(k) ?? m.set(k, []).get(k)!).push(t); } }
  const vacio: T[] = []; return (x: number, z: number) => m.get(`${Math.floor(x / HASH)},${Math.floor(z / HASH)}`) ?? vacio;
}
const local = (r: Rampa, x: number, z: number) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw), dx = x - r.x, dz = z - r.z; return { t: (dx * s + dz * c) / r.l + 0.5, w: dx * c - dz * s }; };

/** Paredes por cuadro del mapa: solo se revisan las cercanas. */
const MUROS_EN = (() => { const m = new Map<number, typeof MUROS>(), vacio: typeof MUROS = []; for (const w of MUROS) { const x0 = Math.min(w.ax, w.bx) - 3, x1 = Math.max(w.ax, w.bx) + 3, z0 = Math.min(w.az, w.bz) - 3, z1 = Math.max(w.az, w.bz) + 3; for (let i = Math.floor(x0 / HASH); i <= Math.floor(x1 / HASH); i++) for (let j = Math.floor(z0 / HASH); j <= Math.floor(z1 / HASH); j++) { const k = i * 4096 + j; (m.get(k) ?? m.set(k, []).get(k)!).push(w); } } return (x: number, z: number) => m.get(Math.floor(x / HASH) * 4096 + Math.floor(z / HASH)) ?? vacio; })();

export class CityTrack implements Track {
  id = 'ciudad' as const; nombre = 'Ciudad Callejera'; camino = caminoCiudad(); largo: number; checkpoints: number[]; rutas: Ruta[]; s0: number;
  /** Basura ya golpeada en esta carrera. */
  tirada = new Set<number>();
  rotos = new Set<number>(); private sol = rejilla(SOLIDOS.map((s, i) => ({ ...s, i, cede: cedeDe(s.tipo, s.v) })), (s) => Math.max(s.l, s.w) + 3.2);
  private ram = rejilla(RAMPAS, (r) => r.l / 2 + 4); private bas = rejilla(BASURA.map((b, i) => ({ ...b, i })), () => 3); private vid = rejilla(VIDRIOS.map((v, i) => ({ ...v, i })), (v) => v.r + 3);
  private pisa = new WeakMap<CarSim, { v: Set<number>; b: boolean[]; s: number }>();

  /** desde/hasta = índices de checkpoint del tramo (0 = salida). */
  constructor(desde = 0, hasta = 6) {
    const en = (x: number, z: number) => this.camino.proyecta(x, z).s;
    const S = [en(0, -20), en(0, 215), en(58, 520), en(200, 760), en(520, 590), en(600, 300), en(420, -30)];
    this.s0 = S[desde]; this.largo = S[hasta] - this.s0; this.checkpoints = S.slice(desde + 1, hasta + 1).map((s) => s - this.s0);
    this.rutas = [{ id: 'principal', nombre: 'Avenida', atajo: false, desde: 0, hasta: this.largo, camino: this.camino, ancho: 4.5 }];
    for (const a of ATAJOS) {
      const d = en(...a.entra) - this.s0, h = en(...a.sale) - this.s0; if (d < 0 || h > this.largo) continue;
      this.rutas.push({ id: `atajo${a.id}`, nombre: a.nombre, atajo: true, desde: d, hasta: h, camino: densifica(redondea(a.pts, 12), 2, relieve), ancho: a.ancho });
    }
  }
  reinicia() { this.tirada.clear(); this.rotos.clear(); this.pisa = new WeakMap(); }

  suelo(x: number, z: number, y: number) {
    let h = relieve(x, z); const borde = !esAsfalto(x, z); if (borde) h += 0.15; let gx: number | undefined, gz: number | undefined;
    for (const r of this.ram(x, z)) { const q = local(r, x, z); if (q.t >= 0 && q.t <= 1 && Math.abs(q.w) < r.w / 2) { const hr = relieve(r.x, r.z) + r.h0 + (r.h1 - r.h0) * q.t; if (hr > h && hr < y + 0.45) { h = hr; const g = (r.h1 - r.h0) / r.l; gx = Math.sin(r.yaw) * g; gz = Math.cos(r.yaw) * g; } } }
    return { h, borde, gx, gz };
  }
  colisiona(c: CarSim) {
    const R = CAR.ANCHO, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    for (const o of [1.22, 0, -1.22]) {
      const X = c.x + s * o, Z = c.z + k * o;
      for (const m of MUROS_EN(X, Z)) {
        const ex = m.bx - m.ax, ez = m.bz - m.az, t = Math.max(0, Math.min(1, ((X - m.ax) * ex + (Z - m.az) * ez) / (ex * ex + ez * ez))), px = m.ax + ex * t, pz = m.az + ez * t; if (Math.abs(X - px) > 1 || Math.abs(Z - pz) > 1) continue; const dx = X - px, dz = Z - pz, d = Math.hypot(dx, dz), side = dx * m.nx + dz * m.nz;
        if (side < -0.05 && d < R) { c.contacto(m.nx, m.nz, R - side, px, pz, 'muro'); continue; }
        if (d >= R) continue; const nx = d > 1e-4 ? dx / d : m.nx, nz = d > 1e-4 ? dz / d : m.nz; c.contacto(nx, nz, R - d, px, pz, 'muro');
      }
    }
    const base = relieve(c.x, c.z);
    for (const b of this.sol(c.x, c.z)) {
      if (c.y > base + b.h - 0.25 || this.rotos.has(b.i)) continue; const q = cajas(c.x, c.z, c.yaw, CAR.LARGO, CAR.ANCHO, b.x, b.z, b.yaw, b.l, b.w);
      if (q && b.cede && c.atropella(q.nx, q.nz, q.x, q.z, CEDE[b.cede], b.i)) this.rotos.add(b.i); else if (q) c.contacto(q.nx, q.nz, q.pen, q.x, q.z, b.tipo === 'auto' ? 'trafico' : 'objeto', 0, 0, b.tipo === 'bolardo' || b.tipo === 'caja' ? 0.6 : 1);
    }
    for (const r of this.ram(c.x, c.z)) {
      const q = cajas(c.x, c.z, c.yaw, CAR.LARGO, CAR.ANCHO - 0.1, r.x, r.z, r.yaw, r.l / 2, r.w / 2); if (!q) continue;
      const u = local(r, q.x, q.z), hs = base + r.h0 + (r.h1 - r.h0) * Math.max(0, Math.min(1, u.t)); if (hs > c.y + 0.5) c.contacto(q.nx, q.nz, Math.min(q.pen, 0.5), q.x, q.z, 'objeto');
    }
    if (!c.suelo) return;
    let m = this.pisa.get(c); if (!m) this.pisa.set(c, (m = { v: new Set(), b: [false, false, false, false], s: 0 }));
    const v = Math.abs(c.vel);
    for (let i = 0; i < 4; i++) {
      const [wx, wz] = c.rueda(i), bo = !esAsfalto(wx, wz);
      if (bo !== m.b[i]) { m.b[i] = bo; if (bo && v > 14) { c.danaLlanta(i, 0.008 + (v - 14) * 0.0009); } }
      for (const g of this.vid(wx, wz)) { const id = g.i * 4 + i, en = Math.hypot(wx - g.x, wz - g.z) < g.r; if (en && !m.v.has(id)) { m.v.add(id); c.danaLlanta(i, 0.55); c.ev.push({ t: 'vidrio', x: wx, y: c.y, z: wz }); } else if (!en && m.v.has(id)) m.v.delete(id); }
    }
    for (const b of this.bas(c.x, c.z)) {
      if (this.tirada.has(b.i)) continue; const dx = b.x - c.x, dz = b.z - c.z, f = dx * s + dz * k, l = dx * k - dz * s; if (Math.abs(f) > 2.3 || Math.abs(l) > 1.15) continue;
      this.tirada.add(b.i); c.ev.push({ t: 'basura', id: b.i, x: b.x, y: c.y, z: b.z }); if (b.tipo === 'papel') continue;
      const kf = b.tipo === 'bote' ? 0.05 : 0.025; c.vx *= 1 - kf; c.vz *= 1 - kf; c.danaLlanta(f > 0 ? (l > 0 ? 0 : 1) : l > 0 ? 2 : 3, b.tipo === 'bote' ? 0.07 : 0.035);
    }
  }
  /** Principal si estoy cerca; si no, el atajo en el que voy, a escala del tramo que sustituye. */
  avance(c: CarSim) {
    let p = this.camino.proyecta(c.x, c.z, c.hint); if (p.dist < 12.5) { c.hint = p.i; return p.s - this.s0; }
    for (const r of this.rutas) if (r.atajo) { const q = r.camino.proyecta(c.x, c.z); if (q.dist < 9) { const s = r.desde + (q.s / r.camino.largo) * (r.hasta - r.desde); c.hint = Math.round((s + this.s0) / 2); return s; } }
    p = this.camino.proyecta(c.x, c.z); c.hint = p.i; return p.s - this.s0;
  }
  /** Parrilla en una sola fila: nadie sale con ventaja. */
  salida(slot: number) { return this.camino.en(this.s0, [-5.85, -1.95, 1.95, 5.85][slot]); }
  rescate(s: number, c: CarSim) { const m = this.camino.en(Math.max(4, s + this.s0), 2); c.hint = Math.round((s + this.s0) / 2); return m; }
  enPits(c: CarSim) { return PITS.some((p) => Math.abs(c.x - p.x) < p.rx && Math.abs(c.z - p.z) < p.rz); }
}
