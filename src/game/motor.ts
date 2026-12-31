/**
 * Sonido de motor hecho de explosiones, no de osciladores: cada cilindro empuja un pulso de presión por el escape
 * en su orden de encendido, con pequeñas diferencias entre pulsos. Se calcula una vez por motor (unos milisegundos)
 * y luego solo se acelera o frena la reproducción.
 */
export type TipoMotor = 'l4' | 'l6' | 'v8' | 'rotativo';
interface Voz { /** momento (0..1 de dos vueltas) y fuerza de cada pulso */ p: [number, number][]; ancho: number; aspero: number; ralenti: number; tope: number; tubo: [number, number, number][]; brillo: number; turbo: boolean; vol: number }
const parejo = (n: number, f: (i: number) => number = () => 1): [number, number][] => Array.from({ length: n }, (_, i) => [i / n, f(i)]);
export const VOCES: Record<TipoMotor, Voz> = {
  // cuatro: pulsos parejos y separados, ronco, con turbo
  l4: { p: parejo(4, (i) => [1, 0.84, 0.95, 0.88][i]), ancho: 0.0019, aspero: 0.34, ralenti: 950, tope: 8000, tubo: [[165, 7, 1.6], [520, 6, 1.4], [1500, 5, 1.2]], brillo: 1, turbo: true, vol: 0.55 },
  // seis en línea: seis pulsos idénticos, se funden en un aullido
  l6: { p: parejo(6, (i) => (i % 2 ? 0.93 : 1)), ancho: 0.00125, aspero: 0.2, ralenti: 850, tope: 7900, tubo: [[210, 5, 1.8], [760, 8, 2.2], [2100, 6, 1.6]], brillo: 1.3, turbo: false, vol: 0.62 },
  // V8 de cigüeñal cruzado: cada banco recibe pulsos disparejos, de ahí el borboteo
  v8: { p: [[0, 1], [0.105, 0.5], [0.25, 0.92], [0.395, 0.62], [0.5, 1], [0.64, 0.45], [0.75, 0.55], [0.86, 0.95]], ancho: 0.0027, aspero: 0.3, ralenti: 700, tope: 6700, tubo: [[95, 9, 1.4], [260, 7, 1.5], [900, 3, 1]], brillo: 0.72, turbo: false, vol: 0.52 },
  // rotativo: pulsos muy filosos, zumba y al ralentí cojea
  rotativo: { p: parejo(4, (i) => (i % 2 ? 0.7 : 1)), ancho: 0.0007, aspero: 0.42, ralenti: 1150, tope: 9200, tubo: [[330, 6, 1.7], [1250, 9, 2], [3200, 6, 1.4]], brillo: 1.7, turbo: true, vol: 1.05 },
};
const BASE = 3000, CICLOS = 40;
/** Banda de sonido a 3000 rpm. carga = acelerando; sin carga los pulsos son más chicos y con más aire. */
export function banda(sr: number, tipo: TipoMotor, carga: boolean): Float32Array<ArrayBuffer> {
  const v = VOCES[tipo], T = 120 / BASE, n = Math.round(T * CICLOS * sr), o = new Float32Array(n); let s = 7919; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; const a = v.ancho * (carga ? 1 : 1.35), dura = Math.min(T * 0.6, a * 13), m = Math.floor(dura * sr);
  for (let c = 0; c < CICLOS; c++) for (const [t, f] of v.p) { const i0 = Math.floor((c + t + az() * 0.0035) * T * sr), k = f * (1 + az() * (carga ? 0.07 : 0.2)) * (carga ? 1 : 0.6); let r = 0; for (let i = 0; i < m; i++) { const x = i / sr / a, e = x * Math.exp(1 - x); r = r * 0.55 + az() * 0.45; o[(i0 + i + n) % n] += k * (e * (1 - 0.42 * x) + e * r * v.aspero * (carga ? 1.6 : 2.4)); } }
  let me = 0, pk = 0; for (const x of o) me += x; me /= n; for (let i = 0; i < n; i++) { o[i] -= me; pk = Math.max(pk, Math.abs(o[i])); } for (let i = 0; i < n; i++) o[i] /= pk; return o;
}

export class Motor {
  salida: GainNode; private capas: { s: AudioBufferSourceNode; g: GainNode }[] = []; private mezcla: GainNode; private lp: BiquadFilterNode; private hp: BiquadFilterNode; private tubo: BiquadFilterNode[] = []; private corta: GainNode; private tipo: TipoMotor = 'l4'; private bufs = new Map<string, AudioBuffer>(); private hecho = ''; private marcha = 1; private tCorte = 0;
  constructor(private c: AudioContext, destino: AudioNode) {
    const F = (t: BiquadFilterType, f: number, q: number) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; }; this.mezcla = c.createGain(); const d = c.createWaveShaper(), k = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; k[i] = Math.tanh(x * 2.2 + 0.12) - Math.tanh(0.12); } d.curve = k; this.hp = F('highpass', 42, 0.5); this.lp = F('lowpass', 2000, 0.6); this.corta = c.createGain(); this.salida = c.createGain(); this.salida.gain.value = 0;
    let n: AudioNode = this.mezcla.connect(d).connect(this.hp); for (let i = 0; i < 3; i++) { const f = F('peaking', 400, 1.5); this.tubo.push(f); n = n.connect(f); } n.connect(this.lp).connect(this.corta).connect(this.salida).connect(destino);
  }
  get voz() { return VOCES[this.tipo]; }
  pon(t: TipoMotor) {
    this.tipo = t; if (this.hecho === t) return; this.hecho = t; const c = this.c, v = this.voz; for (const x of this.capas) { x.g.gain.setTargetAtTime(0, c.currentTime, 0.05); x.s.stop(c.currentTime + 0.3); } v.tubo.forEach(([f, g, q], i) => { this.tubo[i].frequency.value = f; this.tubo[i].gain.value = g; this.tubo[i].Q.value = q; });
    this.capas = [true, false].map((carga) => { const id = `${t}${carga}`; let b = this.bufs.get(id); if (!b) { const d = banda(c.sampleRate, t, carga); b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); this.bufs.set(id, b); } const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.mezcla); s.start(); return { s, g }; });
  }
  /** rpm 0..1. Devuelve qué pasó para sumar efectos: subió de marcha, o está cortando en el tope. */
  mueve(rpm: number, gas: number, marcha: number, turbo: number, activo: boolean): 'sube' | 'corte' | null {
    const c = this.c, t = c.currentTime, v = this.voz, S = (p: AudioParam, x: number, k = 0.035) => p.setTargetAtTime(x, t, k), r = Math.max(0, (rpm - 0.14) / 0.86), giro = v.ralenti + r * (v.tope - v.ralenti), tiembla = 1 + Math.sin(t * 41) * 0.0035 + Math.sin(t * 17.3) * 0.004; let q: 'sube' | 'corte' | null = null;
    for (const x of this.capas) S(x.s.playbackRate, (giro / BASE) * tiembla, 0.03); const u = Math.min(1, gas + turbo); S(this.capas[0].g.gain, 0.25 + 0.75 * u, 0.05); S(this.capas[1].g.gain, 0.9 * (1 - u), 0.06);
    S(this.lp.frequency, Math.min(15000, (700 + r * 4200 + u * (900 + r * 3600) + turbo * 2500) * v.brillo), 0.05); S(this.salida.gain, activo ? (0.2 + u * 0.13 + r * 0.07) * v.vol : 0, 0.07);
    if (marcha > this.marcha && activo) { q = 'sube'; const g = this.corta.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.linearRampToValueAtTime(0.18, t + 0.02); g.setValueAtTime(0.18, t + 0.075); g.linearRampToValueAtTime(1, t + 0.14); this.tCorte = t + 0.2; } this.marcha = marcha;
    // tope: el encendido se corta y regresa, tratatata; no es una nota fija
    if (rpm > 0.985 && gas > 0.5 && activo && t > this.tCorte) { q = 'corte'; this.tCorte = t + 0.13; const g = this.corta.gain; g.cancelScheduledValues(t); for (let i = 0; i < 2; i++) { const a = t + i * 0.065; g.setValueAtTime(1, a); g.linearRampToValueAtTime(0.12, a + 0.008); g.setValueAtTime(0.12, a + 0.03); g.linearRampToValueAtTime(1, a + 0.042); } } return q;
  }
}
