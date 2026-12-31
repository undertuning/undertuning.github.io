import { Musica, type Pista } from './musica';

/** Carácter de cada motor: ondas, razones de frecuencia, brillo y cojeo. Solo sonido. */
const MOTORES: Record<string, { t: [OscillatorType, OscillatorType, OscillatorType]; k: [number, number, number]; tono: number; lp: number; cojeo: number; turbo: boolean }> = {
  l4: { t: ['sawtooth', 'square', 'triangle'], k: [1, 0.5, 1.505], tono: 1, lp: 1, cojeo: 0, turbo: true },
  l6: { t: ['sawtooth', 'triangle', 'triangle'], k: [1, 1.5, 0.5], tono: 1.16, lp: 1.35, cojeo: 0, turbo: false },
  v8: { t: ['sawtooth', 'sawtooth', 'triangle'], k: [1, 0.752, 0.5], tono: 0.66, lp: 0.72, cojeo: 0.34, turbo: false },
  rotativo: { t: ['square', 'sawtooth', 'square'], k: [1, 1.008, 2.01], tono: 1.42, lp: 1.7, cojeo: 0.12, turbo: true },
};

/** Sonido 100 % sintetizado con WebAudio: nada que descargar. */
export class Audio {
  private c: AudioContext | null = null; private m!: GainNode; private o1!: OscillatorNode; private o2!: OscillatorNode; private o3!: OscillatorNode; private lp!: BiquadFilterNode; private gm!: GainNode; private gd!: GainNode; private fd!: BiquadFilterNode; private gv!: GainNode; private ga!: GainNode; private fa!: BiquadFilterNode; private ruido!: AudioBuffer; private gf!: GainNode; private vol = 0.7; private mudo = false; private modo: 'mar' | 'ciudad' = 'mar'; private mot = MOTORES.l4; private gt!: GainNode; private ot!: OscillatorNode; private gasAnt = 0; private rpmAnt = 0; private lfo!: OscillatorNode; private lg!: GainNode;
  private mus: Musica | null = null; private volM = 0.6; private quiere: Pista | null = null;
  /** Debe llamarse desde un toque: los navegadores no dejan sonar antes. */
  inicia() {
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; } const AC = window.AudioContext; if (!AC) return; const c = (this.c = new AC()); this.m = c.createGain(); this.m.gain.value = this.mudo ? 0 : this.vol; const cp = c.createDynamicsCompressor(); this.m.connect(cp).connect(c.destination);
    const b = (this.ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = b.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; q = q * 0.6 + w * 0.4; d[i] = w * 0.6 + q * 0.6; }
    this.gm = c.createGain(); this.gm.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 500; this.lp.Q.value = 2; const osc = (t: OscillatorType, g: number) => { const o = c.createOscillator(), k = c.createGain(); o.type = t; k.gain.value = g; o.connect(k).connect(this.lp); o.start(); return o; }; this.o1 = osc('sawtooth', 0.5); this.o2 = osc('square', 0.22); this.o3 = osc('triangle', 0.6); this.lp.connect(this.gm).connect(this.m);
    const loop = (f: BiquadFilterType, hz: number, Q: number) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; fl.type = f; fl.frequency.value = hz; fl.Q.value = Q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.m); s.start(0, Math.random()); return [g, fl] as const; }; [this.gd, this.fd] = loop('bandpass', 1500, 5); [this.gv] = loop('highpass', 1200, 0.3); [this.ga, this.fa] = loop('lowpass', 380, 0.4); [this.gf] = loop('bandpass', 620, 0.6);
    this.ot = c.createOscillator(); this.ot.type = 'sine'; this.gt = c.createGain(); this.gt.gain.value = 0; this.ot.connect(this.gt).connect(this.m); this.ot.start(); this.lfo = c.createOscillator(); this.lfo.type = 'sine'; this.lg = c.createGain(); this.lg.gain.value = 0; this.lfo.connect(this.lg).connect(this.gm.gain); this.lfo.start(); this.ponMotor(); this.mus = new Musica(c, this.m); this.mus.volumen(this.volM); void this.mus.toca(this.quiere);
  }
  /** Tema de fondo. Antes del primer toque solo se recuerda cuál. */
  musica(p: Pista | null) { this.quiere = p; if (this.mus) void this.mus.toca(p); }
  musicaVol(v: number) { this.volM = v; this.mus?.volumen(v); } musicaBaja(k: number) { this.mus?.atenua(k); }
  /** Cambia la voz del motor. */
  tipoMotor(id: string) { this.mot = MOTORES[id] ?? MOTORES.l4; if (this.c) this.ponMotor(); }
  private ponMotor() { const M = this.mot; this.o1.type = M.t[0]; this.o2.type = M.t[1]; this.o3.type = M.t[2]; this.lg.gain.value = M.cojeo * 0.09; }
  /** Acelerón corto para oír el motor en el garaje. */
  prueba() { let i = 0; const f = () => { const u = i++ / 26, r = u < 0.45 ? 0.16 + u * 1.7 : Math.max(0.16, 0.92 - (u - 0.45) * 1.5); this.motor(r, u < 0.45 ? 1 : 0, 0, 0, u < 1); if (u < 1) setTimeout(f, 40); }; f(); }
  /** Petardeo del escape. */
  petardeo() { this.golpeR(0.8, 0.5, 0.07, 900); this.golpeR(0.6, 0.3, 0.05, 2600, 'bandpass'); }
  ajusta(v: number, mudo: boolean) { this.vol = v; this.mudo = mudo; if (this.c) this.m.gain.setTargetAtTime(mudo ? 0 : v, this.c.currentTime, 0.05); }
  ambiente(m: 'mar' | 'ciudad') { this.modo = m; }
  motor(rpm: number, gas: number, v: number, slip: number, activo: boolean) {
    const c = this.c; if (!c) return; const M = this.mot, t = c.currentTime, f = (38 + rpm * 145) * M.tono, S = (p: AudioParam, x: number, k = 0.04) => p.setTargetAtTime(x, t, k); S(this.o1.frequency, f * M.k[0]); S(this.o2.frequency, f * M.k[1]); S(this.o3.frequency, f * M.k[2]); S(this.lp.frequency, (260 + rpm * 1500 + gas * 900) * M.lp); S(this.lfo.frequency, 5 + rpm * 26);
    if (M.turbo) { S(this.ot.frequency, 1500 + rpm * 4200, 0.12); S(this.gt.gain, activo && gas > 0.5 ? rpm * rpm * 0.018 : 0, 0.1); if (activo && this.gasAnt > 0.5 && gas < 0.2 && this.rpmAnt > 0.6) this.golpeR(0.6, 0.16, 0.24, 3400, 'highpass'); } else S(this.gt.gain, 0); this.gasAnt = gas; this.rpmAnt = rpm; S(this.gm.gain, activo ? 0.1 + gas * 0.1 + rpm * 0.04 : 0, 0.08);
    S(this.gd.gain, activo && slip > 0.18 ? Math.min(0.32, slip * 0.34) : 0, 0.05); S(this.fd.frequency, 1050 + slip * 700); S(this.gv.gain, activo ? Math.min(0.16, (v / 69) ** 2 * 0.17) : 0, 0.1); S(this.ga.gain, this.modo === 'mar' ? 0.1 + Math.sin(t * 0.5) * 0.045 : 0.05, 0.3); S(this.fa.frequency, this.modo === 'mar' ? 420 : 170, 0.3);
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
