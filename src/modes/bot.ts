import { CAR, CarInput, CarSim, INPUT0 } from '../car/physics';
import { clamp, mulberry32, Rng, wrapAngle } from '../game/rng';
import { MEDIDAS, type Trafico } from '../track/traffic';
import type { Ruta, Track } from '../track/types';

export type Dificultad = 'facil' | 'medio' | 'dificil';
/** Cómo manejan los bots. Nada de esto toca la física: un bot difícil corre con el mismo coche y las mismas reglas que tú. */
export interface Perfil {
  /** Se suma a la habilidad de cada bot. */ ritmo: number; /** Qué tanto aprovecha la punta y las curvas (1 = todo lo que sabe). */ punta: number; curva: number; /** Con ventaja de tantos metros afloja, y cuánto. */ afloja: [number, number];
  /** Segundos entre intentos de un mismo bot. */ pausa: [number, number]; /** Respiro para el jugador después de un golpe. */ gracia: number; /** Cuántos pueden irse sobre él al mismo tiempo. */ juntos: number;
  /** Qué tan decidido tira el volante al pegar, en m. */ filo: number; /** Hasta cuántos metros adelante te espera para emparejarse. */ espera: number; /** Gusto por empujar desde atrás y por cerrarte el paso, de 0 a 1. */ atras: number; tapa: number;
}
export const PERFIL: Record<Dificultad, Perfil> = {
  facil: { ritmo: -0.15, punta: 0.84, curva: 0.7, afloja: [20, 0.16], pausa: [16, 26], gracia: 9, juntos: 1, filo: 0.9, espera: 5, atras: 0, tapa: 0 },
  medio: { ritmo: 0, punta: 0.9, curva: 0.82, afloja: [45, 0.11], pausa: [6, 12], gracia: 4, juntos: 1, filo: 2, espera: 16, atras: 0.25, tapa: 0.35 },
  dificil: { ritmo: 0.16, punta: 0.98, curva: 0.95, afloja: [110, 0.05], pausa: [2.5, 6], gracia: 2, juntos: 2, filo: 3, espera: 26, atras: 0.4, tapa: 0.75 },
};
const TMP = { x: 0, y: 0, z: 0, yaw: 0, k: 0 };
/** Lo que comparten los bots de una carrera para no echarse todos encima al mismo tiempo. */
export interface Jauria { activos: number; gracia: number }
interface Ataque { tipo: 'cola' | 'lado' | 'atras' | 'tapa'; fase: 0 | 1; t: number; lado: number; n: number }

/** Piloto automático: usa la misma física y los mismos controles que el jugador. */
export class Bot {
  /** Carril de la parrilla: lo mantiene al arrancar y se abre poco a poco hacia su línea. */
  carril: number | null = null;
  inp: CarInput = INPUT0(); ruta: Ruta; d = 0; private tD = 0; private r: Rng; private decid = new Set<string>(); atorado = 0;
  constructor(public sim: CarSim, private tr: Track, public habilidad: number, seed: number, private d0: number) { this.r = mulberry32(seed); this.ruta = tr.rutas[0]; this.d = d0; }

  perfil: Perfil | null = null; presa: CarSim | null = null; jauria: Jauria | null = null; ataque: Ataque | null = null; /** Intentos y aciertos, para las pruebas. */ cuenta = { intentos: 0, golpes: 0 };
  private tCaza = 4; private obs: { ds: number; d: number; v: number; w: number; l: number; o: CarSim | null }[] = [];
  private sueltaAtaque(ok: boolean) { if (!this.ataque) return; this.ataque = null; const f = this.perfil!, [a, b] = f.pausa; this.jauria!.activos--; this.tCaza = (a + (b - a) * this.r()) * (ok ? 1 : 0.45); if (ok) { this.cuenta.golpes++; this.jauria!.gracia = f.gracia; } }
  /** Nada que lo vaya a estrellar en la franja que necesita. */
  private despejado(d0: number, d1: number, v: number) { const lo = Math.min(d0, d1) - 2.1, hi = Math.max(d0, d1) + 2.1; return !this.obs.some((o) => o.o !== this.presa && o.d > lo - o.w && o.d < hi + o.w && o.ds > -5 && (o.ds - o.l - 4) / Math.max(1, v - o.v) < 1.7); }

  /** Segundos hasta tocar a alguien si se pasa del carril d0 al d1 (9 = no toca a nadie) y a qué velocidad va ese coche. */
  private pega(d0: number, d1: number, v: number, freno: number): [number, number] {
    let d = d0, u = this.vd, a = 0; for (let t = 0.1; t < 3.6; t += 0.1) {
      a += (clamp((d1 - d) * 3.4, -9, 9) - u * 3 - a) * 0.3; u += a * 0.1; d += u * 0.1;
      for (const o of this.obs) { if (this.ataque && o.o === this.presa) continue; const q = freno ? Math.min(t, Math.max(0, v - Math.max(0, o.v)) / freno) : 0, x = o.ds + o.v * t - (v * t - freno * q * (t - q / 2)); if (Math.abs(x) < 4.6 + o.l && Math.abs(o.d - d) < 2.05 + o.w) return [t, o.v]; }
    } return [9, 0];
  }

  private tRev = 0; private nRev = 0;
  step(dt: number, avance: number, trafico: Trafico, otros: CarSim[], delta: number) {
    const c = this.sim, main = this.tr.rutas[0], v = c.vel, puente = this.tr.id === 'puente', amplia = puente || !!this.tr.carriles, s0 = (this.tr as unknown as { s0: number }).s0;
    // decide atajo al llegar a su entrada
    if (this.ruta === main) { for (const r of this.tr.rutas) if (r.atajo && !this.decid.has(r.id) && avance > r.desde - 4 && avance < r.desde + 12) { this.decid.add(r.id); if (this.r() < 0.25 + this.habilidad * 0.35) this.ruta = r; } }
    else if (avance > this.ruta.hasta - 3 || avance < this.ruta.desde - 60) this.ruta = main;
    let R = this.ruta, P = R.camino, pr = P.proyecta(c.x, c.z, R === main ? c.hint : -1); if (R !== main && pr.dist > 11) { R = this.ruta = main; P = R.camino; pr = P.proyecta(c.x, c.z, c.hint); } // se salió del atajo

    // carril: el más libre dentro del horizonte de tiempo
    if ((this.tD -= dt) <= 0) {
      this.tD = 0.18; const op = puente ? [3.8, 7.4, 11, 14.6] : R.atajo ? [0] : this.tr.carriles ? [2.1, 5.7, -2.1] : [-3.4, 0, 3.4]; if (this.tr.ancho && !R.atajo) { const q = Math.min(this.tr.ancho(pr.s).road, this.tr.ancho(pr.s + v * 0.8).road) - 1.7; for (let i = 0; i < op.length; i++) op[i] = clamp(op[i], -q, q); } let best = this.d, bc = 1e9;
      const obs = this.obs; obs.length = 0;
      if (!R.atajo) for (const q of trafico.v) { if (q.cam) continue; const ds = q.s - pr.s; if (ds > -4 && ds < (this.tr.carriles ? 210 : 130)) obs.push({ ds, d: q.d + (q.golpeado ? -(q.ox * Math.cos(P.en(q.s).yaw)) + q.oz * Math.sin(P.en(q.s).yaw) : 0), v: q.vact * q.dir, w: MEDIDAS[q.tipo][1] - 0.84, l: Math.max(0, MEDIDAS[q.tipo][0] - 2.05), o: null }); if (q.luz && Math.abs(q.va - q.d) > 1 && ds > -4 && ds < 90) obs.push({ ds, d: q.va, v: q.vact * q.dir, w: MEDIDAS[q.tipo][1] - 0.84, l: Math.max(0, MEDIDAS[q.tipo][0] - 2.05), o: null }); /* ya puso la direccional: cuenta también el carril al que va */ }
      for (const o of otros) { if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > 3600) continue; const q = P.proyecta(o.x, o.z, pr.i + Math.round((dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / P.paso)); if (q.dist < 20) obs.push({ ds: q.s - pr.s, d: q.d, v: o.vel, w: 0, l: 0, o }); }
      // imagina los próximos segundos en cada carril, moviéndose hacia él como de verdad se mueve, y ve contra quién pegaría
      let tc = 9, vc = 0; const zt = this.tr.zonaTrafico, contra = !!this.tr.carriles && (!zt || (pr.s > zt[0] - 120 && pr.s < zt[1] + 20)); for (const d of op) {
        const [t, vo] = R.atajo ? [9, 0] : this.pega(pr.d, d, v, 0); let k = Math.abs(d - pr.d) * 0.22 + Math.abs(d - this.d0) * 0.1 + (contra && d < 0 ? 5 : 0) + (d === this.d ? 0 : 2.2) + (t < 3.6 ? 14 + (3.6 - t) * 9 : 0);
        if (d < 0 && contra && (Math.abs(P.curva(pr.s + 60)) > 0.004 || obs.some((o) => o.v < 0 && o.d < 0.5 && o.ds > -6))) k += 60; // invade el otro sentido solo si se ve libre y es recta
        if (v < 9 && obs.some((o) => o.ds > -2 && o.ds < 15 && Math.abs(o.v) < 3 && Math.abs(o.d - d) < 2.2)) k += 30; // hay alguien parado enfrente
        if (k < bc) { bc = k; best = d; tc = t; vc = vo; }
      }
      this.d = best;
      this.libre = !obs.some((o) => o.ds > 2 && o.ds < 120 && Math.abs(o.d - pr.d) < 4.2 && o.v < v + 4);
      // sin hueco: frena solo lo que hace falta para no alcanzarlo
      const ap = v - vc; this.freno = tc < 3.6 && ap > 1 && tc < ap / 24 + 0.5 && this.pega(pr.d, best, v, 15)[0] >= tc ? clamp(ap / 12, 0.5, 1) : 0;
    }
    // irse sobre el jugador: se empareja, busca su llanta trasera o su puerta, y tira el volante
    const A = this.caza(dt, R === main, P, pr, v, avance), pega = !!A && this.ataque!.fase === 1;
    const sale = this.carril === null || R !== main ? 1 : clamp((avance - 20) / 90, 0, 1), linea = sale < 1 ? this.carril! + (this.d - this.carril!) * sale : A ? A.d : this.d, meta = clamp(linea, puente ? 3 : this.tr.carriles ? -6 : -9, puente ? 15.5 : this.tr.carriles ? 6.2 : 9);
    const meta1 = this.tr.ancho && R === main ? clamp(meta, -(this.tr.ancho(pr.s + v * 0.4).road - 1.3), this.tr.ancho(pr.s + v * 0.4).road - 1.3) : meta;
    // volante: gira lo que pide la calle más lo que falta para llegar a su línea, y frena el movimiento de lado antes de pasarse
    const av = Math.max(6, Math.abs(v)), yc = P.en(pr.s, 0, TMP).yaw, vd = (this.vd = -c.vx * Math.cos(yc) + c.vz * Math.sin(yc)), k = P.curva(pr.s + v * 0.38), tope = Math.min(av / 5.2, (CAR.GLAT * c.esp.agarre) / av, 1.9);
    const ya = clamp(-(c.yawRate - P.curva(pr.s + v * (amplia ? 0.2 : 0.3)) * v) * v, -14, 14) * 0.3, lat = clamp((meta1 - pr.d - (vd + ya * 0.4) * 0.3) * (pega ? 7 : 3.6), -11, 11) - (vd + ya) * (pega ? 2.6 : 3.1); this.inp.steer = clamp(-(k * v - lat / av) / tope, -1, 1); // adelanta 0.3 s: lo que tardan en responder volante y llantas
    // velocidad segura por curvatura dentro de la distancia de frenado
    let vs = 999; const ag = (this.perfil?.curva ?? 1) * c.esp.agarre * (amplia ? 12 + 3 * this.habilidad : 11 + 3 * this.habilidad) * (1 - 0.12 * c.nPonchadas) * (this.tr.agarre?.(pr.s + v * 0.8) ?? 1);
    for (let a = 0; a < 8 + (v * v) / 24; a += P.paso * 2) { const k = Math.abs(P.curva(pr.s + a)); if (k > 0.002) vs = Math.min(vs, Math.sqrt(ag / k + 2 * 12 * Math.max(0, a - 4))); }
    if (R.atajo) vs = Math.min(vs, 25 + 4 * this.habilidad);
    let techo = c.esp.vmax * (this.perfil?.punta ?? 1) * (57 + 8 * this.habilidad); const [am, ak] = this.perfil?.afloja ?? [40, 0.12]; if (delta > am) techo *= 1 - Math.min(ak, (delta - am) / 1500); // si se escapa, afloja; nunca corre de más
    if (A) { techo = c.esp.vmax * CAR.VMAX; vs = Math.min(vs, A.v); }
    vs = Math.min(vs, techo); this.inp.gas = v < vs ? 1 : 0; this.inp.freno = Math.max(v > vs + 1.5 ? clamp((v - vs) / 5, 0.25, 1) : 0, this.freno); if (this.inp.freno > 0.1) this.inp.gas = 0; this.inp.mano = false; this.inp.turbo = this.libre && c.carga >= 1 && v > 20 && v < vs - (A ? 4 : 9) && this.freno === 0 && Math.abs(this.inp.steer) < 0.14 && !R.atajo;
    // se quedó pegado a un coche parado: una reversa corta y lo rodea; si ni así sale, lo rescatan
    if (v > 12) this.nRev = 0; if (this.tRev <= 0 && this.nRev < 1 && Math.abs(v) < 2 && this.atorado > 0.3 && this.obs.some((o) => o.ds > 1.5 && o.ds < 6.5 + o.l && Math.abs(o.v) < 2.5 && Math.abs(o.d - pr.d) < 2)) { this.tRev = 1.1; this.nRev++; }
    if (this.tRev > 0) { this.tRev -= dt; this.inp.gas = 0; this.inp.freno = 1; this.inp.turbo = false; this.inp.steer = 0; this.atorado = 0; return this.inp; }
    this.atorado = v < (this.nRev ? 6 : 2.2) && c.suelo ? this.atorado + dt : Math.max(0, this.atorado - dt * 2); void s0;
    return this.inp;
  }
  private caza(dt: number, main: boolean, P: Ruta['camino'], pr: { s: number; d: number; i: number }, v: number, avance: number): { d: number; v: number } | null {
    const f = this.perfil, o = this.presa, J = this.jauria, c = this.sim; if (!f || !o || !J) return null; this.tCaza -= dt; let a = this.ataque; if (!a && this.tCaza > 0) return null;
    const mal = !main || o.dano.muerto || c.dano.muerto || o.volcado || c.volcado || !o.suelo || c.cola > 0 || Math.abs(o.y - c.y) > 2 || v < 14 || o.vel < 9 || avance < 90 || avance > this.tr.largo - 50 || Math.abs(P.curva(pr.s + v * 0.5)) > 0.016;
    if (mal) { if (a) this.sueltaAtaque(false); return null; }
    const dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > 1100) { if (a) this.sueltaAtaque(false); return null; }
    const q = P.proyecta(o.x, o.z, pr.i + Math.round((dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / P.paso)), ds = q.s - pr.s, dd = pr.d - q.d, puente = this.tr.id === 'puente', lo = puente ? 2.9 : this.tr.carriles ? -5.9 : -4, hi = puente ? 15.4 : this.tr.carriles ? 6.3 : 4;
    if (!a) {
      if (J.activos >= f.juntos || J.gracia > 0 || o.cola > 0) return null; let tipo: Ataque['tipo'];
      if (Math.abs(ds) < 1.7) tipo = 'lado'; else if (ds < -7 && ds > -24 && o.vel > v && this.r() < f.tapa) tipo = 'tapa'; else if (ds > -f.espera && ds < 30) tipo = ds > 5 && Math.abs(dd) < 1.6 && this.r() < f.atras ? 'atras' : 'cola'; else { this.tCaza = 0.5; return null; }
      let lado = Math.abs(dd) > 1.2 ? Math.sign(dd) : q.d + 2.4 > hi ? -1 : q.d - 2.4 < lo ? 1 : this.r() < 0.5 ? -1 : 1; if (this.tr.carriles && Math.abs(dd) <= 1.2 && q.d + 2.4 <= hi) lado = 1; // mejor por dentro que invadiendo el otro sentido
      const l = tipo === 'cola' || tipo === 'lado' ? q.d + lado * 2.35 : q.d; if (l < lo || l > hi) { this.tCaza = 0.3; return null; }
      a = this.ataque = { tipo, fase: 0, t: 0, lado, n: o.toques }; J.activos++; this.cuenta.intentos++;
    }
    a.t += dt; if (o.toques !== a.n) { this.sueltaAtaque(true); return null; }
    const d = a.fase ? q.d - a.lado * f.filo : a.tipo === 'atras' || a.tipo === 'tapa' ? q.d : q.d + a.lado * 2.35;
    const libre = this.despejado(pr.d, a.fase ? q.d : d, v) && (a.fase === 1 || (d >= lo && d <= hi));
    if (a.t > (a.fase ? 1 : a.tipo === 'tapa' ? 2.2 : 9) || ds > 33 || ds < -30 || (a.fase && !libre)) { this.sueltaAtaque(a.fase === 1); return null; }
    if (a.tipo === 'tapa' && !libre) { this.sueltaAtaque(false); return null; }
    if (a.tipo === 'atras') return { d: libre ? d : this.d, v: o.vel + 9 }; if (a.tipo === 'tapa') return { d, v: 99 };
    const meta = a.tipo === 'cola' ? 2.75 : 0.2; if (!a.fase && Math.abs(ds - meta) < 0.9 && Math.abs(dd) < 3.2 && Math.abs(dd) > 1.6) { a.fase = 1; a.t = 0; }
    if (!libre) { if (Math.abs(ds) < 7 && d < lo !== d > hi) a.lado *= -1; return { d: this.d, v: o.vel + clamp((ds - meta) * 0.9, -6, 12) }; } // esquiva y sigue buscándolo
    return { d, v: o.vel + (a.fase ? (ds - meta) * 1.5 : clamp((ds - meta) * 0.9, -7, 12)) };
  }
  private vd = 0; private freno = 0; private libre = false;
  alRescatar() { this.sueltaAtaque(false); this.tRev = this.nRev = 0; this.atorado = 0; this.ruta = this.tr.rutas[0]; this.d = this.d0; }
}
