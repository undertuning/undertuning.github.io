import { clamp, damp, wrapAngle } from '../game/rng';
import { Damage, Zona } from './damage';
import type { Track } from '../track/types';

/**
 * Física arcade con peso. Pura (sin Three.js ni DOM) y sin acceso al tuning:
 * este módulo no importa nada de src/tuning, y hay una prueba que lo vigila.
 */
export const CAR = {
  VMAX: 69, ACEL: 11.5, FRENO: 19, REVERSA: 9, GRAV: 16, LARGO: 2.12, ANCHO: 0.92,
  AGARRE: 8, AGARRE_DRIFT: 2.1, GLAT: 24, MASA: 1, /** Qué tan rápido responde el volante y cuánta viveza pierde a tope. */ RESP: 9.5, VIVO: 10.2, CALMA: 1.6, /** Cuánto regresa la nariz al muro cuando la cola lo roza y ya vas de salida. */ BARDA: 0,
} as const;

/** Factores sobre CAR. Van con el coche, nunca con una pieza. */
export interface Especificacion { vmax: number; acel: number; freno: number; agarre: number; derrape: number }
export const ESP_BASE: Especificacion = { vmax: 1, acel: 1, freno: 1, agarre: 1, derrape: 1 };

export interface CarInput { steer: number; gas: number; freno: number; mano: boolean; turbo?: boolean }
export const INPUT0 = (): CarInput => ({ steer: 0, gas: 0, freno: 0, mano: false });

export type Evento =
  | { t: 'golpe'; f: number; zona: Zona | null; x: number; y: number; z: number; nx: number; nz: number; contra: 'muro' | 'coche' | 'trafico' | 'objeto' }
  | /** Otro coche te sacó de línea. giro: hacia dónde gira la nariz (+ izquierda). */ { t: 'toque'; tipo: 'cola' | 'lado'; f: number; giro: number }
  | { t: 'roce'; x: number; y: number; z: number; f: number }
  | { t: 'ponchadura'; rueda: number } | { t: 'aterriza'; f: number } | { t: 'salto' } | { t: 'vuelco' } | { t: 'vidrio'; x: number; y: number; z: number } | { t: 'fuego' } | { t: 'muere' } | { t: 'cambio'; sube: boolean } | { t: 'turbo' } | /** Soltó el gas, o lo volvió a pisar a propósito. f = 0..1 según las revoluciones. */ { t: 'suelta' | 'pisa'; f: number } | { t: 'basura'; id: number; x: number; y: number; z: number } | /** Tumbó algo de la banqueta: hacia dónde y qué tan fuerte. */ { t: 'rompe'; id: number; x: number; y: number; z: number; dx: number; dz: number; f: number };

/** Inercia de giro por unidad de masa de una caja de 4.24 por 1.84 m, en m². */
const INERCIA = 1.78;
/** Media distancia entre ejes, media vía y cuánto cuelga la suspensión, en m. */
const EJE = 1.27, VIA = 0.78, CUELGA = 0.12, YC = [0, 0, 0, 0], WC = [0, 0, 0, 0], VG = [0, 0, 0, 0], RELACION = [0, 0.16, 0.3, 0.46, 0.64, 0.84, 1.18];
/** Turbo: segundos que dura, segundos en llenarse solo, empuje en m/s² y punta extra. Igual para todos los coches. */
export const TURBO = { DURA: 1.7, LLENA: 13, EMPUJE: 10, PUNTA: 1.08 } as const;
export class CarSim {
  constructor(public esp: Especificacion = ESP_BASE) {}
  /** Segundos de descontrol tras un golpe fuerte: las llantas patinan y el volante casi no responde. */
  aturde = 0;
  /** Golpe de otro coche. `cola`: la parte de atrás va suelta (sobreviraje); `empuje`: el coche resbala de lado. Segundos que quedan. */
  cola = 0; empuje = 0; private tToque = 0; /** Cuántas veces lo han cruzado o aventado, y de qué fue el último. */ toques = 0; toque: 'cola' | 'lado' | null = null;
  x = 0; y = 0; z = 0; yaw = 0; vx = 0; vy = 0; vz = 0; yawRate = 0;
  steer = 0; rpm = 0.15; marcha = 1; roll = 0; pitch = 0; rollV = 0; pitchV = 0;
  suelo = true; volcado = false; derrape = false; slip = 0; rebufo = 0; frenando = false;
  llantas = [1, 1, 1, 1]; ponchadas = [false, false, false, false];
  dano = new Damage(); ev: Evento[] = [];
  /** Índice de búsqueda sobre el camino (acelera la proyección). */
  hint = 0; lado = 1; /** Segundos seguidos con el gas pisado (+) o suelto (-); `conFreno` = lo soltó para frenar. */ private tGas = 0; private conFreno = false; private tTrueno = 0; /** Carga del turbo (0..1) y segundos que le quedan encendido. */ carga = 0.35; tTurbo = 0; enAire = 0; tVuelco = 0; accel = 0;
  /** Altura del piso bajo cada llanta y su promedio; duración del último vuelo. */
  hs = [0, 0, 0, 0]; piso = 0; /** Agarre promedio de lo que pisan las cuatro llantas. */ firme = 1; vuelo = 0; private nuevo = true;

  get f(): [number, number] { return [Math.sin(this.yaw), Math.cos(this.yaw)]; }
  get vel() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  get rapidez() { return Math.hypot(this.vx, this.vz); }
  get nPonchadas() { const p = this.ponchadas; return (p[0] ? 1 : 0) + (p[1] ? 1 : 0) + (p[2] ? 1 : 0) + (p[3] ? 1 : 0); }

  coloca(x: number, y: number, z: number, yaw: number, v = 0) {
    Object.assign(this, { x, y, z, yaw, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, vy: 0, yawRate: 0, roll: 0, pitch: 0, rollV: 0, pitchV: 0, suelo: true, volcado: false, derrape: false, steer: 0, tVuelco: 0, enAire: 0, tTurbo: 0, firme: 1, piso: y, cola: 0, empuje: 0, aturde: 0 }); this.hs = [y, y, y, y]; this.nuevo = true;
  }
  reparaLlantas() { this.llantas = [1, 1, 1, 1]; this.ponchadas = [false, false, false, false]; }

  /** Daño a llanta i (0 izq-del, 1 der-del, 2 izq-tra, 3 der-tra). En 0 se poncha. */
  danaLlanta(i: number, k: number) {
    if (this.ponchadas[i]) return;
    this.llantas[i] = Math.max(0, this.llantas[i] - k);
    if (this.llantas[i] <= 0) { this.ponchadas[i] = true; this.ev.push({ t: 'ponchadura', rueda: i }); }
  }
  rueda(i: number): [number, number] {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), lx = i % 2 === 0 ? 0.78 : -0.78, lz = i < 2 ? 1.31 : -1.23;
    return [this.x + c * lx + s * lz, this.z - s * lx + c * lz];
  }

  step(dt: number, inp: CarInput, tr: Track) {
    const E = this.esp, D = this.dano; if (D.arde(dt)) this.ev.push({ t: 'muere' });
    if (D.muerto) inp = { steer: inp.steer * 0.5, gas: 0, freno: this.vel > 0.6 ? 0.5 : 0, mano: false }; this.aturde = Math.max(0, this.aturde - dt); const at = Math.min(1, this.aturde * 2.5);
    this.tToque = Math.max(0, this.tToque - dt); this.cola = Math.max(0, this.cola - dt); this.empuje = Math.max(0, this.empuje - dt); const co = Math.min(1, this.cola * 2.2), em = Math.min(1, this.empuje * 4);
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    let vf = this.vx * sn + this.vz * cs; // avance
    let vl = this.vx * cs - this.vz * sn; // lateral hacia +X local (izquierda)
    const np = this.nPonchadas, agarreP = 1 - 0.13 * np, vmax = CAR.VMAX * E.vmax * (this.tTurbo > 0 ? TURBO.PUNTA : 1) * (1 + 0.05 * this.rebufo) * (1 - 0.09 * np);
    this.steer = damp(this.steer, clamp(inp.steer, -1, 1), Math.abs(inp.steer) > 0.05 ? CAR.RESP - Math.min(1, Math.abs(vf) / 60) : CAR.RESP + 3, dt);
    this.frenando = inp.freno > 0.1 && vf > 0.5;
    // soltar y volver a pisar truena el escape. La primera pisada y las que siguen a un frenado salen normales
    this.tTrueno -= dt; if (inp.gas > 0.5) { if (this.tGas < 0) { if (this.tGas < -0.05 && this.tGas > -2.5 && !this.conFreno && this.rpm > 0.24 && vf > 3 && this.tTrueno <= 0 && !D.muerto) { this.tTrueno = 0.16; this.ev.push({ t: 'pisa', f: Math.min(1, 0.45 + this.rpm * 0.6) }); } this.tGas = 0; } this.tGas += dt; }
    else { if (this.tGas > 0) { this.conFreno = false; if (this.tGas > 0.12 && !inp.freno && this.rpm > 0.4 && vf > 3 && !D.muerto) this.ev.push({ t: 'suelta', f: this.rpm }); this.tGas = 0; } if (this.tGas <= 0) this.tGas -= dt; if (inp.freno) this.conFreno = true; }
    // el turbo se llena solo; derrapar, volar e ir en rebufo lo llenan antes
    if (this.tTurbo > 0) this.tTurbo = inp.freno > 0.5 || D.muerto ? 0 : Math.max(0, this.tTurbo - dt); else this.carga = Math.min(1, this.carga + dt * (1 / TURBO.LLENA + (this.derrape ? 0.16 * this.slip : 0) + (this.suelo ? 0 : 0.16) + this.rebufo * 0.05));
    if (inp.turbo && this.carga >= 1 && this.tTurbo <= 0 && this.suelo && !this.volcado && !D.muerto && vf > 3) { this.carga = 0; this.tTurbo = TURBO.DURA; this.ev.push({ t: 'turbo' }); }

    if (this.suelo && !this.volcado) {
      let a = 0;
      if (inp.gas > 0) a += vf < vmax ? CAR.ACEL * E.acel * D.fuerza * inp.gas * (1 - (Math.max(0, vf) / vmax) ** 1.7) * (1 + 0.35 * this.rebufo) + 0.25 : 0;
      if (inp.freno > 0) a -= vf > 0.6 ? CAR.FRENO * E.freno * inp.freno : vf > -11 ? CAR.REVERSA * inp.freno : 0;
      if (this.tTurbo > 0) a += TURBO.EMPUJE * Math.min(1, this.tTurbo * 4) * Math.max(0, 1 - Math.max(0, vf) / vmax) ** 0.6;
      if (vf > vmax) a -= (vf - vmax) * 1.2;
      if (!inp.gas && !inp.freno) a -= vf * 0.12 + Math.sign(vf) * Math.min(1, Math.abs(vf)) * 0.6;
      if (inp.mano) a -= Math.sign(vf) * Math.min(Math.abs(vf) * 2, 7.5);
      a -= Math.sign(vf) * np * 0.7; this.accel = damp(this.accel, a, 8, dt);
      vf += a * dt;

      // derrape: lo inicia el freno de mano o frenar girando; el gas y el volante lo sostienen
      const av = Math.abs(vf), giro = Math.abs(this.steer);
      if (!this.derrape && av > 12 && ((inp.mano && giro > 0.15) || (inp.freno > 0.5 && giro > 0.75 && av > 20))) this.derrape = true;
      if (this.derrape && (av < 7 || (!inp.mano && Math.abs(vl) < 1.3 && giro < 0.35) || (!inp.mano && Math.abs(vl) < 0.7))) this.derrape = false;

      // giro objetivo limitado por agarre lateral; +steer = derecha (yaw disminuye)
      // frenar carga el eje delantero y ayuda a meter la nariz; acelerar lo descarga y abre la curva
      const peso = 1 + clamp(-this.accel * 0.006, -0.055, 0.1), lat = CAR.GLAT * peso * E.agarre * this.firme * (1 - 0.6 * at) * agarreP * (this.derrape ? 1.12 : 1), rGeom = av / 5.2, rGrip = lat / Math.max(av, 6);
      let w = -this.steer * Math.min(rGeom, rGrip * 1.02, this.derrape ? 2.5 : 1.9) * Math.sign(vf || 1);
      // llanta ponchada: jala hacia su lado (+yaw = izquierda)
      const jala = (this.ponchadas[0] ? 1 : 0) + (this.ponchadas[2] ? 0.6 : 0) - (this.ponchadas[1] ? 1 : 0) - (this.ponchadas[3] ? 0.6 : 0);
      w += jala * 0.085 * Math.min(1, av / 14) * (18 / Math.max(18, av));
      this.yawRate = damp(this.yawRate, w, (this.derrape ? 5 : CAR.VIVO - CAR.CALMA * Math.min(1, av / 55)) * (1 - 0.8 * at) * (1 - co * (this.steer * this.yawRate > 0.06 ? 0.42 : 0.8)), dt); // con la cola suelta, contravolantear es lo que la regresa
      if (co > 0) this.yawRate += Math.atan2(vl, Math.max(4, vf)) * 3.4 * co * dt; // las llantas de adelante siempre jalan la nariz hacia donde va el coche
      const k = this.derrape ? CAR.AGARRE_DRIFT / E.derrape + (inp.mano ? -0.7 : inp.gas ? 0 : 1.2) : CAR.AGARRE * (1 - 0.72 * at) * agarreP * (1 - 0.87 * co) * (1 - 0.74 * em), vl0 = vl;
      vl *= Math.exp(-k * this.firme * dt);
      if (this.derrape || co > 0.2) vf += Math.sign(vf) * (Math.abs(vl0) - Math.abs(vl)) * (this.derrape ? 0.55 : 0.12); // conserva impulso al salir del derrape
      this.slip = damp(this.slip, clamp(Math.abs(vl) / 9 + (inp.mano && av > 6 ? 0.35 : 0), 0, 1), 10, dt);
      if (this.slip > 0.25) for (const i of [2, 3]) this.danaLlanta(i, this.slip * dt * 0.0105);
      for (let i = 0; i < 4; i++) if (this.ponchadas[i] && av > 4) this.yawRate += Math.sin((this.x + this.z) * 2.3) * 0.02;
    } else { this.slip = damp(this.slip, 0, 6, dt); this.accel = damp(this.accel, 0, 6, dt); if (!this.volcado) this.yawRate = damp(this.yawRate, -this.steer * 0.5, 1.8, dt); if (this.volcado) { vf *= Math.exp(-1.5 * dt); vl *= Math.exp(-1.8 * dt); this.yawRate *= Math.exp(-1.2 * dt); } }

    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw);
    if (this.suelo && !this.volcado) { // la velocidad lateral se mide en el marco girado: de ahí nace el derrape
      const wx = sn * vf + cs * vl, wz = cs * vf - sn * vl; this.vx = wx; this.vz = wz; void s2; void c2;
    } else if (this.volcado) { this.vx = sn * vf + cs * vl; this.vz = cs * vf - sn * vl; }
    this.x += this.vx * dt; this.z += this.vz * dt;

    this.vertical(dt, tr);
    tr.colisiona(this, dt);
    const m = Math.abs(vf) / (CAR.VMAX * E.vmax), g = RELACION;
    let q = this.marcha; if (q < 6 && m > g[q]) q++; else if (q > 1 && m < g[q - 1] * 0.9) q--; if (q !== this.marcha) { this.ev.push({ t: 'cambio', sube: q > this.marcha }); this.marcha = q; }
    const r = clamp((m - g[q - 1] * 0.72) / (g[q] - g[q - 1] * 0.72), 0, 1.05);
    this.rpm = damp(this.rpm, 0.16 + r * 0.8 + (this.derrape ? 0.12 : 0) + (inp.gas && Math.abs(vf) < 1 ? 0.4 : 0) + (inp.gas && !this.suelo ? 0.2 : 0), 9, dt);
  }

  /**
   * Altura e inclinación. Cada esquina cae por su cuenta y el piso la detiene; después se reajustan para que
   * las cuatro formen un plano rígido. De ahí sale solo todo el salto: las llantas delanteras dejan la rampa
   * primero, las traseras siguen subiendo, el coche conserva la inclinación con la que salió y al caer
   * apoya un eje y luego el otro.
   */
  private vertical(dt: number, tr: Track) {
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), h = this.hs, primera = this.nuevo; let fi = 0; this.nuevo = false;
    this.vy -= CAR.GRAV * dt; this.y += this.vy * dt; this.pitch += this.pitchV * dt; this.roll += this.rollV * dt;
    const libre = this.volcado || Math.abs(this.roll) > 1.05, sp = Math.sin(this.pitch), sr = libre ? 0 : Math.sin(this.roll);
    for (let i = 0; i < 4; i++) {
      const kx = i % 2 === 0 ? 1 : -1, kz = i < 2 ? 1 : -1, wx = this.x + cy * kx * VIA + sy * kz * EJE, wz = this.z - sy * kx * VIA + cy * kz * EJE;
      YC[i] = this.y - sp * EJE * kz + sr * VIA * kx; WC[i] = this.vy - this.pitchV * EJE * kz + (libre ? 0 : this.rollV * VIA * kx);
      const g = tr.suelo(wx, wz, YC[i] + 0.1, this); fi += (g.agarre ?? 1) / 4; const d = primera ? 0 : g.h - h[i]; h[i] = g.h;
      VG[i] = g.gx !== undefined ? g.gx * this.vx + g.gz! * this.vz : Math.abs(d) > 0.07 ? 0 : d / dt; // un escalón (banqueta) se sube, no lanza
    }
    this.firme = fi; this.piso = (h[0] + h[1] + h[2] + h[3]) / 4;
    if (libre) { // de costado o de techo
      if (this.y <= this.piso) { const f = -this.vy; this.y = this.piso; this.vy = 0; this.pitchV = 0; this.rollV = 0; this.suelo = true; this.enAire = 0; if (!this.volcado) { this.ev.push({ t: 'aterriza', f }); this.vuelca(f); } }
      if (this.volcado) { this.tVuelco += dt; this.pitch = damp(this.pitch, 0, 6, dt); this.roll = damp(this.roll, Math.sign(this.roll || 1) * Math.PI, 6, dt); } return;
    }
    let imp = 0, toca = false;
    for (let k = 0; k < 4; k++) {
      let hay = false; for (let i = 0; i < 4; i++) if (YC[i] < h[i]) { hay = toca = true; YC[i] = h[i]; if (WC[i] < VG[i]) { const q = VG[i] - WC[i]; imp = Math.max(imp, q); WC[i] = VG[i] + (q > 2.5 ? q * 0.1 : 0); } }
      if (!hay) break; const t = (YC[0] - YC[1] - YC[2] + YC[3]) / 4, u = (WC[0] - WC[1] - WC[2] + WC[3]) / 4; for (let i = 0; i < 4; i++) { const q = i === 0 || i === 3 ? 1 : -1; YC[i] -= t * q; WC[i] -= u * q; }
    }
    if (toca) {
      this.y = (YC[0] + YC[1] + YC[2] + YC[3]) / 4; this.vy = (WC[0] + WC[1] + WC[2] + WC[3]) / 4;
      this.pitch = Math.asin(clamp((YC[2] + YC[3] - YC[0] - YC[1]) / (4 * EJE), -0.9, 0.9)); this.pitchV = clamp((WC[2] + WC[3] - WC[0] - WC[1]) / (4 * EJE), -1.6, 1.6);
      this.roll = Math.asin(clamp((YC[0] + YC[2] - YC[1] - YC[3]) / (4 * VIA), -0.9, 0.9)); this.rollV = clamp((WC[0] + WC[2] - WC[1] - WC[3]) / (4 * VIA), -4.4, 4.4);
    }
    // las llantas cuelgan hasta CUELGA metros: con eso basta para seguir pisando en crestas y banquetas
    let n = 0; for (let i = 0; i < 4; i++) if (YC[i] - h[i] < CUELGA) n++;
    if (n >= 2) {
      if (this.enAire > 0.14) { if (toca) { this.ev.push({ t: 'aterriza', f: imp }); this.vuelo = this.enAire; this.enAire = 0; if (imp > 8) for (let i = 0; i < 4; i++) this.danaLlanta(i, (imp - 8) * 0.016); } else this.enAire += dt; } else this.enAire = 0; this.suelo = true;
    } else {
      const antes = this.enAire; this.suelo = false; this.enAire += dt; if (antes <= 0.14 && this.enAire > 0.14) this.ev.push({ t: 'salto' });
      if (n === 0 && Math.abs(this.rollV) < 2.4) { // en el aire la nariz sigue la trayectoria y el coche se nivela para caer parejo
        const vf = this.vel, obj = clamp(-Math.atan2(this.vy, Math.max(9, Math.abs(vf))) * 0.8, -0.24, 0.13) * (vf < 0 ? -1 : 1); this.pitchV += ((obj - this.pitch) * 20 - 8 * this.pitchV) * dt; this.rollV += (-this.roll * 24 - 8 * this.rollV) * dt;
      }
    }
  }
  /**
   * Lo que hace un golpe de otro coche además de frenar y abollar. Atrás y de costado saca la cola; a media puerta avienta
   * de lado; por atrás y descentrado, menea. `vn` = m/s con que se acercaban; `parte` = cuánto de eso puso el otro (0..1).
   */
  toca(nx: number, nz: number, px: number, pz: number, vn: number, parte: number) {
    if (vn < 1.3 || this.tToque > 0 || !this.suelo || this.volcado) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), rx = px - this.x, rz = pz - this.z, lz = clamp(rx * s + rz * c, -2.1, 2.1), lx = clamp(rx * c - rz * s, -0.92, 0.92), lado = nx * c - nz * s, alc = nx * s + nz * c;
    const p = 0.25 + 0.75 * parte, av = clamp((this.rapidez - 7) / 16, 0, 1), F = Math.min(vn, 11) * p; let giro = 0;
    if (Math.abs(lado) > 0.5) { // por un lado
      const atras = clamp((-lz - 0.45) / 0.8, 0, 1), frente = clamp((lz - 0.7) / 0.8, 0, 1), g = Math.sign(lado);
      giro = -g * atras * (0.85 + 0.34 * F) * av + g * frente * (0.14 + 0.07 * F) * av; const t = (1.5 + 0.46 * F) * (1 - 0.5 * atras); this.vx += nx * t; this.vz += nz * t; this.empuje = Math.max(this.empuje, 0.22 + 0.045 * F);
      if (atras > 0.4 && av > 0.3) { this.cola = Math.max(this.cola, 0.5 + 0.075 * F); this.toque = 'cola'; } else this.toque = 'lado';
    } else if (alc > 0.5 && lz < 0 && vn > 2.5) { giro = (Math.abs(lx) < 0.12 ? 0 : Math.sign(lx)) * (0.1 + 0.11 * F) * av; if (giro) { this.cola = Math.max(this.cola, 0.35 + 0.05 * F); this.toque = 'cola'; } else return; } else return;
    this.yawRate = clamp(this.yawRate + giro, -3.1, 3.1); this.tToque = 0.55; this.toques++; this.ev.push({ t: 'toque', tipo: this.toque!, f: vn, giro });
  }
  vuelca(f: number) {
    if (this.volcado) return; this.volcado = true; this.tVuelco = 0; this.derrape = false;
    const zona = this.dano.hit(0, 1.25, -0.2, 0, -1, 0, Math.max(9, f)); this.ev.push({ t: 'vuelco' });
    this.ev.push({ t: 'golpe', f: Math.max(9, f), zona, x: this.x, y: this.y + 0.5, z: this.z, nx: 0, nz: 0, contra: 'muro' });
  }

  /**
   * Resuelve un contacto. (nx,nz) apunta hacia afuera del obstáculo (hacia mí),
   * (px,pz) es el punto de contacto y (ovx,ovz) la velocidad del otro cuerpo.
   */
  /** Algo que cede: frena un poco, marca la lámina y sale volando. Devuelve si se rompió. */
  atropella(nx: number, nz: number, px: number, pz: number, q: { vn: number; masa: number }, id: number): boolean {
    const vn = -(this.vx * nx + this.vz * nz); if (vn < q.vn) return false; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = this.vx, dz = this.vz, l = Math.hypot(dx, dz) || 1, f = Math.min(8, vn * q.masa * 1.3); this.vx += nx * vn * q.masa; this.vz += nz * vn * q.masa;
    if (f > 2.2) { const rx = px - this.x, rz = pz - this.z, nlx = nx * c - nz * s, nlz = nx * s + nz * c, ardia = this.dano.fuego, zona = this.dano.hit(clamp(rx * c - rz * s, -0.92, 0.92), 0.55, clamp(rx * s + rz * c, -2.2, 2.2), nlx, 0, nlz, f); if (this.dano.fuego && !ardia) this.ev.push({ t: 'fuego' }); this.ev.push({ t: 'golpe', f, zona, x: px, y: this.y + 0.55, z: pz, nx, nz, contra: 'objeto' }); }
    this.ev.push({ t: 'rompe', id, x: px, y: this.y, z: pz, dx: dx / l, dz: dz / l, f: vn }); return true;
  }
  contacto(nx: number, nz: number, pen: number, px: number, pz: number, contra: 'muro' | 'coche' | 'trafico' | 'objeto', ovx = 0, ovz = 0, mr = 1, rebote = 0.25): number {
    this.x += nx * pen; this.z += nz * pen;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), rx = px - this.x, rz = pz - this.z;
    const lx = clamp(rx * c - rz * s, -0.92, 0.92), lz = clamp(rx * s + rz * c, -2.2, 2.2), nlx = nx * c - nz * s, nlz = nx * s + nz * c, brazo = lz * nlx - lx * nlz;
    const vn = (this.vx - ovx) * nx + (this.vz - ovz) * nz; if (vn >= 0) return 0;
    // Impulso de cuerpo rígido: pegar fuera del centro reparte el golpe entre frenar y girar. A más velocidad,
    // la lámina absorbe más y rebota menos.
    const f = -vn * Math.min(1, mr * 1.15), e = rebote * (1.25 - 0.85 * Math.min(1, -vn / 26)), reparte = 1 / (1 + (brazo * brazo) / INERCIA), j = -(1 + e) * vn * mr * (contra === 'muro' && Math.abs(nlx) > 0.8 ? 1 : 0.35 + 0.65 * reparte);
    this.vx += nx * Math.max(j, -vn * (contra === 'muro' || contra === 'objeto' ? 1.02 : 0)); this.vz += nz * Math.max(j, -vn * (contra === 'muro' || contra === 'objeto' ? 1.02 : 0));
    // rozar frena según la fuerza del contacto
    const tx = -nz, tz = nx, vt = this.vx * tx + this.vz * tz, fr = Math.min(Math.abs(vt), (contra === 'muro' ? 0.17 : 0.09) * j) * Math.sign(vt); this.vx -= tx * fr; this.vz -= tz * fr;
    const gira = f > 5 ? 0.045 + Math.min(0.1, (f - 5) * 0.009) : 0.045; // al despegarse de la barda la cola roza y quiere regresar la nariz contra el muro: si el volante ya va hacia afuera, no lo hace
    const sale = contra === 'muro' && this.steer * nlx < -0.1; let dy = clamp(brazo * j * gira, -3.4, 3.4); if (sale && dy * this.steer > 0) dy *= f < 9 ? CAR.BARDA : 0.5; this.yawRate += dy;
    if (f > 6) { this.aturde = Math.max(this.aturde, Math.min(1.1, (f - 5) * 0.05) * (sale ? 0.5 : 1)); this.derrape = false; }
    if (f > 2.2) {
      const ardia = this.dano.fuego, zona = this.dano.hit(lx, 0.55, lz, nlx, 0, nlz, f); if (this.dano.fuego && !ardia) this.ev.push({ t: 'fuego' });
      this.ev.push({ t: 'golpe', f, zona, x: px, y: this.y + 0.55, z: pz, nx, nz, contra });
      if (f > 5) for (let i = 0; i < 4; i++) { const wx = i % 2 === 0 ? 0.78 : -0.78, wz = i < 2 ? 1.31 : -1.23, d = Math.hypot(wx - lx, wz - lz); if (d < 1.1) this.danaLlanta(i, (f - 4) * 0.014 * (1.3 - d)); }
      if (f > 21 && this.suelo && Math.abs(nlx) > 0.45 && contra !== 'trafico') { this.suelo = false; this.enAire = 0.15; this.vy = 5; this.y += 0.12; this.rollV = -Math.sign(nlx) * 4.2; this.pitchV = 0; }
    } else if (Math.abs(vt) > 8) this.ev.push({ t: 'roce', x: px, y: this.y + 0.45, z: pz, f: Math.abs(vt) });
    return f;
  }
}

/** Choque entre dos cajas orientadas (SAT 2D). Devuelve normal de B hacia A, penetración y punto. */
export function cajas(ax: number, az: number, ayaw: number, al: number, aw: number, bx: number, bz: number, byaw: number, bl: number, bw: number) {
  const dx = ax - bx, dz = az - bz; if (dx * dx + dz * dz > (al + aw + bl + bw) ** 2) return null;
  const A = [[Math.sin(ayaw), Math.cos(ayaw)], [Math.cos(ayaw), -Math.sin(ayaw)]], B = [[Math.sin(byaw), Math.cos(byaw)], [Math.cos(byaw), -Math.sin(byaw)]];
  let best = 1e9, nx = 0, nz = 0;
  for (const [ux, uz] of [...A, ...B]) {
    const pa = al * Math.abs(A[0][0] * ux + A[0][1] * uz) + aw * Math.abs(A[1][0] * ux + A[1][1] * uz), pb = bl * Math.abs(B[0][0] * ux + B[0][1] * uz) + bw * Math.abs(B[1][0] * ux + B[1][1] * uz);
    const d = dx * ux + dz * uz, o = pa + pb - Math.abs(d); if (o <= 0) return null;
    if (o < best) { best = o; const s = d < 0 ? -1 : 1; nx = ux * s; nz = uz * s; }
  }
  // punto: esquina de A más metida en B, y viceversa, promediadas
  const corner = (cx: number, cz: number, M: number[][], l: number, w: number, sx: number, sz: number): [number, number] => {
    const a = M[0][0] * sx + M[0][1] * sz, b = M[1][0] * sx + M[1][1] * sz, ka = Math.abs(a) < 0.12 ? 0 : Math.sign(a), kb = Math.abs(b) < 0.12 ? 0 : Math.sign(b);
    return [cx + M[0][0] * l * ka + M[1][0] * w * kb, cz + M[0][1] * l * ka + M[1][1] * w * kb];
  };
  const p = corner(ax, az, A, al, aw, -nx, -nz), q = corner(bx, bz, B, bl, bw, nx, nz);
  return { nx, nz, pen: best, x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2 };
}

/** Choque entre dos corredores: mismo peso, mismo daño para ambos. */
export function chocaCoches(a: CarSim, b: CarSim) {
  if (Math.abs(a.y - b.y) > 1.3) return;
  const c = cajas(a.x, a.z, a.yaw, CAR.LARGO, CAR.ANCHO, b.x, b.z, b.yaw, CAR.LARGO, CAR.ANCHO); if (!c) return;
  const avx = a.vx, avz = a.vz, h = c.pen / 2, va = -(a.vx * c.nx + a.vz * c.nz), vb = b.vx * c.nx + b.vz * c.nz, vn = va + vb, k = Math.max(0.01, Math.max(0, va) + Math.max(0, vb)); // quién se le fue encima a quién
  a.contacto(c.nx, c.nz, h, c.x, c.z, 'coche', b.vx, b.vz, 0.55); b.contacto(-c.nx, -c.nz, h, c.x, c.z, 'coche', avx, avz, 0.55);
  a.toca(c.nx, c.nz, c.x, c.z, vn, Math.max(0, vb) / k); b.toca(-c.nx, -c.nz, c.x, c.z, vn, Math.max(0, va) / k);
}
