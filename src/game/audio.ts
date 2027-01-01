import { Motor, VOCES, type TipoMotor } from './motor';
import { LISTA0, Musica, type Pedido } from './musica';

/** Sonido 100 % sintetizado con WebAudio: nada que descargar. */
export class Audio {
  private c: AudioContext | null = null; private m!: GainNode; private gd!: GainNode; private fd!: BiquadFilterNode; private gv!: GainNode; private ga!: GainNode; private fa!: BiquadFilterNode; private ruido!: AudioBuffer; private gf!: GainNode; private vol = 0.7; private mudo = false; private modo: 'mar' | 'ciudad' = 'mar'; private mot: Motor | null = null; private tipo: TipoMotor = 'l4'; private gn!: GainNode; private gt!: GainNode; private ot!: OscillatorNode; private gasAnt = 0; private rpmAnt = 0; 
  private mus: Musica | null = null; private volM = 0.6; private quiere: Pedido | null = null; private lista = LISTA0; alCambiarMusica: () => void = () => {};
  /** Debe llamarse desde un toque: los navegadores no dejan sonar antes. */
  inicia() {
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; } const AC = window.AudioContext; if (!AC) return; const c = (this.c = new AC()); this.m = c.createGain(); this.m.gain.value = this.mudo ? 0 : this.vol; const cp = c.createDynamicsCompressor(); this.m.connect(cp).connect(c.destination);
    const b = (this.ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = b.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; q = q * 0.6 + w * 0.4; d[i] = w * 0.6 + q * 0.6; }
    this.mot = new Motor(c, this.m); this.mot.pon(this.tipo);
    const loop = (f: BiquadFilterType, hz: number, Q: number) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; fl.type = f; fl.frequency.value = hz; fl.Q.value = Q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.m); s.start(0, Math.random()); return [g, fl] as const; }; [this.gd, this.fd] = loop('bandpass', 1500, 5); [this.gv] = loop('highpass', 1200, 0.3); [this.ga, this.fa] = loop('lowpass', 380, 0.4); [this.gf] = loop('bandpass', 620, 0.6); [this.gn] = loop('bandpass', 2300, 0.5);
    this.ot = c.createOscillator(); this.ot.type = 'sine'; this.gt = c.createGain(); this.gt.gain.value = 0; this.ot.connect(this.gt).connect(this.m); this.ot.start(); this.mus = new Musica(c, this.m); this.mus.alCambiar = () => this.alCambiarMusica(); this.mus.ponLista(this.lista); this.mus.volumen(this.volM); this.mus.toca(this.quiere);
  }
  /** Tema de fondo. Antes del primer toque solo se recuerda cuál. */
  musica(p: Pedido | null) { this.quiere = p; this.mus?.toca(p); }
  musicaLista(l: string[]) { this.lista = l; this.mus?.ponLista(l); } musicaSalta(d: number) { this.mus?.salta(d); } musicaPone(id: string) { this.mus?.pone(id); } get musicaSuena() { return this.mus?.suena ?? null; } duerme(b: boolean) { this.mus?.duerme(b); }
  musicaVol(v: number) { this.volM = v; this.mus?.volumen(v); } musicaBaja(k: number) { this.mus?.atenua(k); }
  /** Cambia la voz del motor. */
  tipoMotor(id: string) { this.tipo = id in VOCES ? (id as TipoMotor) : 'l4'; this.mot?.pon(this.tipo); }
  /** Acelerón corto para oír el motor en el garaje. */
  prueba(alFuego?: (k: number) => void) {
    if (!this.c) return; const id = ++this.nPrueba, t0 = performance.now(); let r = 0.14, tope = false; const f = () => { if (id !== this.nPrueba) return; const t = (performance.now() - t0) / 1000, gas = (t > 0.25 && t < 0.62) || (t > 1.15 && t < 2.35) ? 1 : 0; r += ((gas ? (t < 1 ? 0.72 : 1.12) : 0.14) - r) * (gas ? 0.13 : 0.075); r = Math.min(1, r); const ev = this.motor(r, gas, 0, 0, t < 3.3); if (ev === 'corte' || (tope && !gas)) { alFuego?.(1); if (!gas) this.petardeo(0.9); } tope = gas > 0 && r > 0.9; if (t < 3.4) setTimeout(f, 33); }; f();
  }
  callaPrueba() { this.nPrueba++; if (this.c) this.motor(0.14, 0, 0, 0, false); } private nPrueba = 0;
  /** Petardeo del escape. */
  petardeo(k = 1) { this.golpeR(0.8 * k, 0.55, 0.07, 900); this.golpeR(0.6 * k, 0.32, 0.05, 2600, 'bandpass'); this.tono(120, 0.07, 0.22 * k, 'triangle', 0, 55); }
  /** Explosión de escape al volver a pisar: un golpe seco y dos o tres tronidos disparejos detrás. */
  trueno(k = 1) { this.petardeo(1.25 * k); this.golpeR(k, 0.5, 0.16, 320); this.tono(75, 0.14, 0.34 * k, 'triangle', 0, 38); let t = 45; for (let i = 0; i < 2 + Math.round(Math.random()); i++) { t += 30 + Math.random() * 45; const f = k * (0.75 - i * 0.2); setTimeout(() => this.petardeo(f), t); } }
  /** Arranque del turbo: soplido que sube y golpe grave. */
  turbo() { this.golpeR(1, 0.5, 0.5, 1800, 'bandpass'); this.tono(70, 0.35, 0.4, 'triangle', 0, 130); this.tono(900, 0.5, 0.05, 'sine', 0, 2600); }
  ajusta(v: number, mudo: boolean) { this.vol = v; this.mudo = mudo; if (this.c) this.m.gain.setTargetAtTime(mudo ? 0 : v, this.c.currentTime, 0.05); }
  ambiente(m: 'mar' | 'ciudad') { this.modo = m; }
  motor(rpm: number, gas: number, v: number, slip: number, activo: boolean, marcha = 1, turbo = 0): 'sube' | 'corte' | null {
    const c = this.c; if (!c || !this.mot) return null; const t = c.currentTime, S = (p: AudioParam, x: number, k = 0.04) => p.setTargetAtTime(x, t, k), ev = this.mot.mueve(rpm, gas, marcha, turbo, activo), V = this.mot.voz; if (ev === 'sube' && rpm > 0.45) { this.petardeo(0.75); if (V.turbo) this.golpeR(0.55, 0.16, 0.22, 3400, 'highpass'); } if (ev === 'corte') this.petardeo(0.3);
    if (V.turbo) { S(this.ot.frequency, 1500 + rpm * 4200, 0.12); S(this.gt.gain, activo && gas > 0.5 ? rpm * rpm * 0.014 : 0, 0.1); if (activo && this.gasAnt > 0.5 && gas < 0.2 && this.rpmAnt > 0.6) this.golpeR(0.6, 0.16, 0.24, 3400, 'highpass'); } else S(this.gt.gain, 0); if (activo && !V.turbo && gas < 0.2 && rpm > 0.45 && Math.random() < 0.06) this.petardeo(0.25); this.gasAnt = gas; this.rpmAnt = rpm; S(this.gn.gain, activo ? turbo * 0.24 : 0, 0.06);
    S(this.gd.gain, activo && slip > 0.18 ? Math.min(0.32, slip * 0.34) : 0, 0.05); S(this.fd.frequency, 1050 + slip * 700); S(this.gv.gain, activo ? Math.min(0.16, (v / 69) ** 2 * 0.17) : 0, 0.1); S(this.ga.gain, this.modo === 'mar' ? 0.1 + Math.sin(t * 0.5) * 0.045 : 0.05, 0.3); S(this.fa.frequency, this.modo === 'mar' ? 420 : 170, 0.3); return ev;
  }
  private golpeR(f: number, g: number, dur: number, hz: number, tipo: BiquadFilterType = 'lowpass') { const c = this.c; if (!c) return; const s = c.createBufferSource(), fl = c.createBiquadFilter(), k = c.createGain(), t = c.currentTime; s.buffer = this.ruido; fl.type = tipo; fl.frequency.value = hz; k.gain.setValueAtTime(g * f, t); k.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl).connect(k).connect(this.m); s.start(t, Math.random()); s.stop(t + dur); }
  tono(hz: number, dur: number, g = 0.2, tipo: OscillatorType = 'square', en = 0, hz2 = hz) { const c = this.c; if (!c) return; const o = c.createOscillator(), k = c.createGain(), t = c.currentTime + en; o.type = tipo; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz2, t + dur); k.gain.setValueAtTime(0.0001, t); k.gain.linearRampToValueAtTime(g, t + 0.012); k.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(k).connect(this.m); o.start(t); o.stop(t + dur + 0.02); }
  choque(f: number) { const k = Math.min(1, 0.25 + f / 20); this.golpeR(k, 0.9, 0.12 + k * 0.35, 900 + f * 60); this.tono(110, 0.18 + k * 0.1, 0.4 * k, 'triangle', 0, 38); if (f > 9) this.golpeR(k, 0.35, 0.4, 3200, 'highpass'); }
  /** Caída: golpe grave de suspensión y rechinido corto. */
  cae(f: number) { const k = Math.min(1, f / 11); this.tono(82, 0.2 + k * 0.1, 0.34 * k, 'triangle', 0, 34); this.golpeR(k * 0.8, 0.5, 0.16, 420); if (f > 5) this.golpeR(k * 0.5, 0.22, 0.2, 1500, 'bandpass'); }
  roce() { this.golpeR(0.4, 0.3, 0.09, 2600, 'bandpass'); } vidrio() { for (let i = 0; i < 4; i++) this.tono(2300 + Math.random() * 2600, 0.09, 0.06, 'triangle', i * 0.03); } ponchadura() { this.golpeR(1, 0.5, 0.7, 2400, 'bandpass'); this.tono(160, 0.25, 0.3, 'triangle', 0, 50); } basura() { this.golpeR(0.5, 0.45, 0.13, 700); }
  /** Chisporroteo continuo; k = 0 lo apaga. */
  fuego(k: number) { if (this.c) this.gf.gain.setTargetAtTime(k * (0.1 + Math.random() * 0.12), this.c.currentTime, 0.06); }
  explosion() { this.golpeR(1, 1.1, 1.3, 520); this.golpeR(1, 0.4, 0.5, 2600, 'highpass'); this.tono(90, 0.9, 0.5, 'triangle', 0, 26); } derrota() { [392, 330, 262, 196].forEach((f, i) => this.tono(f, i === 3 ? 0.8 : 0.2, 0.15, 'triangle', i * 0.17)); }
  cuenta(n: number) { if (n > 0) this.tono(440, 0.16, 0.2); else this.tono(880, 0.5, 0.24); } checkpoint() { this.tono(660, 0.1, 0.13, 'triangle'); this.tono(990, 0.2, 0.13, 'triangle', 0.09); } estilo(k: number) { this.tono(520 * 1.122 ** (k * 2), 0.14, 0.11, 'triangle'); } boton() { this.tono(330, 0.05, 0.06, 'triangle'); }
  meta() { [523, 659, 784, 1047].forEach((f, i) => this.tono(f, i === 3 ? 0.7 : 0.16, 0.18, 'square', i * 0.13)); }
}
export const audio = new Audio();
