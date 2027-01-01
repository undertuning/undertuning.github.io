import { CAR, CarInput, CarSim, INPUT0 } from '../car/physics';
import { clamp, mulberry32, Rng, wrapAngle } from '../game/rng';
import { MEDIDAS, type Trafico } from '../track/traffic';
import type { Ruta, Track } from '../track/types';

/** Piloto automático: usa la misma física y los mismos controles que el jugador. */
export class Bot {
  /** Carril de la parrilla: lo mantiene al arrancar y se abre poco a poco hacia su línea. */
  carril: number | null = null;
  inp: CarInput = INPUT0(); ruta: Ruta; d = 0; private tD = 0; private r: Rng; private decid = new Set<string>(); atorado = 0;
  constructor(public sim: CarSim, private tr: Track, public habilidad: number, seed: number, private d0: number) { this.r = mulberry32(seed); this.ruta = tr.rutas[0]; this.d = d0; }

  step(dt: number, avance: number, trafico: Trafico, otros: CarSim[], delta: number) {
    const c = this.sim, main = this.tr.rutas[0], v = c.vel, puente = this.tr.id === 'puente', s0 = (this.tr as unknown as { s0: number }).s0;
    // decide atajo al llegar a su entrada
    if (this.ruta === main) { for (const r of this.tr.rutas) if (r.atajo && !this.decid.has(r.id) && avance > r.desde - 4 && avance < r.desde + 12) { this.decid.add(r.id); if (this.r() < 0.25 + this.habilidad * 0.35) this.ruta = r; } }
    else if (avance > this.ruta.hasta - 3 || avance < this.ruta.desde - 60) this.ruta = main;
    const R = this.ruta, P = R.camino, pr = P.proyecta(c.x, c.z, R === main ? c.hint : -1);

    // carril: el más libre dentro del horizonte de tiempo
    if ((this.tD -= dt) <= 0) {
      this.tD = 0.18; const op = puente ? [3.8, 7.4, 11, 14.6] : R.atajo ? [0] : this.tr.carriles ? [2.1, 5.7, -2.1] : [-3.4, 0, 3.4]; let best = this.d, bc = 1e9;
      const obs: { ds: number; d: number; v: number; w: number; l: number }[] = [];
      if (!R.atajo) for (const q of trafico.v) { if (q.cam) continue; const ds = q.s - pr.s; if (ds > -4 && ds < (this.tr.carriles ? 210 : 130)) obs.push({ ds, d: q.d + (q.golpeado ? -(q.ox * Math.cos(P.en(q.s).yaw)) + q.oz * Math.sin(P.en(q.s).yaw) : 0), v: q.vact * q.dir, w: MEDIDAS[q.tipo][1] - 0.84, l: Math.max(0, MEDIDAS[q.tipo][0] - 2.05) }); }
      for (const o of otros) { if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > 3600) continue; const q = P.proyecta(o.x, o.z, pr.i + Math.round((dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / P.paso)); if (q.dist < 20) obs.push({ ds: q.s - pr.s, d: q.d, v: o.vel, w: 0, l: 0 }); }
      for (const d of op) {
        let k = Math.abs(d - pr.d) * 0.22 + Math.abs(d - this.d0) * 0.1 + (this.tr.carriles && d < 0 ? 5 : 0);
        for (const o of obs) { const ap = Math.max(1, v - o.v), t = (o.ds - o.l) / ap, lo = Math.min(d, pr.d) - 2.15 - o.w, hi = Math.max(d, pr.d) + 2.15 + o.w; if (Math.abs(o.d - d) < 2.35 + o.w && o.ds > -5 && t < 3.4) k += (3.6 - Math.max(0, t)) * 5; else if (o.d > lo && o.d < hi && t < 0.9 && o.ds > -5) k += 9; }
        if (d < 0 && this.tr.carriles && (Math.abs(P.curva(pr.s + 60)) > 0.004 || obs.some((o) => o.v < 0 && o.d < 0.5 && o.ds > -6))) k += 60; // invade el otro sentido solo si se ve libre y es recta
        if (k < bc) { bc = k; best = d; }
      }
      this.d = best;
      this.libre = !obs.some((o) => o.ds > 2 && o.ds < 120 && Math.abs(o.d - pr.d) < 4.2 && o.v < v + 4);
      // frena si no hay hueco
      this.freno = 0; for (const o of obs) if (Math.abs(o.d - pr.d) < (this.tr.carriles ? 2.3 : 1.95) + o.w && o.ds > 2) { const ap = v - o.v; if (ap > 2 && o.ds - 5 - o.l < (ap * ap) / (this.tr.carriles ? 22 : 26)) this.freno = Math.max(this.freno, 0.9); }
    }
    const look = 6 + v * (puente ? 0.62 : 0.42), sale = this.carril === null || R !== main ? 1 : clamp((avance - 20) / 90, 0, 1), linea = sale < 1 ? this.carril! + (this.d - this.carril!) * sale : this.d, m = P.en(pr.s + look, clamp(linea, puente ? 3 : this.tr.carriles ? -6 : -9, puente ? 15.5 : this.tr.carriles ? 6.2 : 9)), ang = wrapAngle(Math.atan2(m.x - c.x, m.z - c.z) - c.yaw);
    this.inp.steer = clamp(-ang * (puente ? 3.4 : 2.7) + c.yawRate * 0.12, -1, 1);
    if (this.tr.carriles) { // curvas largas: gira lo que pide la calle y corrige solo el error
      const av = Math.max(6, Math.abs(v)), k = P.curva(pr.s + v * 0.28), tope = Math.min(av / 5.2, (CAR.GLAT * c.esp.agarre) / av, 1.9); this.inp.steer = clamp(-(k * v) / tope - (ang - (P.curva(pr.s + look * 0.5) * look) / 2) * 3.3 + (c.yawRate - k * v) * 0.12, -1, 1);
    }
    // velocidad segura por curvatura dentro de la distancia de frenado
    let vs = 999; const ag = c.esp.agarre * (this.tr.carriles ? 10.4 + 2.6 * this.habilidad : 12.5 + 3 * this.habilidad) * (1 - 0.12 * c.nPonchadas);
    for (let a = 0; a < 8 + (v * v) / 24; a += P.paso * 2) { const k = Math.abs(P.curva(pr.s + a)); if (k > 0.002) vs = Math.min(vs, Math.sqrt(ag / k + 2 * 12 * Math.max(0, a - 4))); }
    if (R.atajo) vs = Math.min(vs, 27 + 5 * this.habilidad);
    let techo = c.esp.vmax * (57 + 8 * this.habilidad); if (delta > 40) techo *= 1 - Math.min(0.12, (delta - 40) / 1500); // si se escapa, afloja; nunca corre de más
    vs = Math.min(vs, techo); this.inp.gas = v < vs ? 1 : 0; this.inp.freno = Math.max(v > vs + 1.5 ? clamp((v - vs) / 5, 0.25, 1) : 0, this.freno); if (this.inp.freno > 0.1) this.inp.gas = 0; this.inp.mano = false; this.inp.turbo = this.libre && c.carga >= 1 && v > 20 && v < vs - 9 && this.freno === 0 && Math.abs(this.inp.steer) < 0.14 && !R.atajo;
    this.atorado = v < 2.2 && c.suelo ? this.atorado + dt : Math.max(0, this.atorado - dt * 2); void s0;
    return this.inp;
  }
  private freno = 0; private libre = false;
  alRescatar() { this.atorado = 0; this.ruta = this.tr.rutas[0]; this.d = this.d0; }
}
