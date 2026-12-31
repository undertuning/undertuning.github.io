/**
 * Música original del juego, escrita como notas. `node tools/musica/graba.mjs` la convierte en public/musica/*.m4a.
 * Se graba aquí y no en el teléfono porque sintetizarla al vuelo costaría varios segundos de procesador.
 */
export type Pista = 'menu' | 'puente' | 'ciudad';
interface Tema { bpm: number; compases: number; /** raíz MIDI de cada acorde y si es menor */ acordes: [number, boolean][]; estilo: 'noche' | 'marea' | 'callejon' }
const TEMAS: Record<Pista, Tema> = {
  menu: { bpm: 90, compases: 16, acordes: [[45, true], [41, false], [36, false], [43, false], [45, true], [41, false], [38, true], [40, true], [45, true], [41, false], [36, false], [43, false], [38, true], [41, false], [40, true], [40, false]], estilo: 'noche' },
  puente: { bpm: 124, compases: 16, acordes: [[38, true], [38, true], [46, false], [46, false], [41, false], [41, false], [36, false], [43, true], [38, true], [38, true], [46, false], [46, false], [43, true], [43, true], [45, false], [45, false]], estilo: 'marea' },
  ciudad: { bpm: 140, compases: 16, acordes: [[40, true], [40, true], [40, true], [43, false], [36, false], [36, false], [38, false], [38, false], [40, true], [40, true], [40, true], [43, false], [45, true], [45, true], [47, true], [47, true]], estilo: 'callejon' },
};
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** Melodías en semicorcheas: [paso, semitonos sobre la raíz del tono, duración]. */
const VOZ: Record<Tema['estilo'], [number, number, number][]> = {
  noche: [[0, 76, 3], [3, 74, 1], [4, 72, 4], [10, 69, 2], [12, 72, 4], [16, 72, 3], [19, 71, 1], [20, 69, 6], [28, 67, 2], [30, 69, 2], [32, 67, 4], [36, 71, 2], [38, 72, 2], [40, 74, 6], [48, 71, 3], [51, 74, 1], [52, 79, 6], [60, 76, 4]],
  marea: [[0, 74, 2], [3, 77, 2], [6, 81, 4], [12, 79, 2], [14, 77, 2], [16, 74, 6], [24, 72, 2], [27, 74, 5], [32, 70, 2], [35, 74, 2], [38, 77, 4], [44, 76, 2], [46, 74, 2], [48, 77, 8], [58, 76, 2], [60, 74, 4]],
  callejon: [[0, 64, 1], [2, 64, 1], [3, 67, 1], [6, 71, 1], [8, 69, 2], [11, 67, 1], [14, 62, 1], [16, 64, 1], [18, 64, 1], [19, 67, 1], [22, 74, 2], [26, 71, 2], [30, 69, 1], [32, 64, 1], [34, 64, 1], [35, 67, 1], [38, 71, 1], [40, 72, 2], [43, 71, 1], [46, 67, 1], [48, 66, 3], [52, 67, 2], [56, 71, 4]],
};
export const duracion = (p: Pista) => (TEMAS[p].compases * 4 * 60) / TEMAS[p].bpm;

/** Dos vueltas seguidas: la segunda trae las colas de eco de la primera, así el bucle no se corta. */
export async function dibuja(p: Pista, hzM = 44100): Promise<AudioBuffer> {
  const T = TEMAS[p], una = duracion(p), L = una * 2 + 0.6, c = new OfflineAudioContext(2, Math.floor(L * hzM), hzM), q = 60 / T.bpm / 4, sw = T.estilo === 'noche' ? q * 0.22 : 0, S = (n: number) => n * q + (n % 2 ? sw : 0);
  const sal = c.createDynamicsCompressor(); sal.threshold.value = -16; sal.ratio.value = 5; const M = c.createGain(); M.gain.value = 0.82; sal.connect(M).connect(c.destination); const bomba = c.createGain(); bomba.connect(sal);
  const eco = c.createDelay(1.2), re = c.createGain(), ef = c.createBiquadFilter(); eco.delayTime.value = q * 3; re.gain.value = 0.34; ef.type = 'lowpass'; ef.frequency.value = 2200; eco.connect(ef).connect(re).connect(eco); ef.connect(bomba);
  const rb = c.createBuffer(1, hzM, hzM), rd = rb.getChannelData(0); let sem = 12345; for (let i = 0; i < rd.length; i++) { sem = (sem * 1103515245 + 12345) & 0x7fffffff; rd[i] = (sem / 0x3fffffff) - 1; }
  const env = (g: AudioParam, t: number, a: number, d: number, v: number) => { g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(v, t + a); g.exponentialRampToValueAtTime(0.0006, t + a + d); };
  const nota = (m: number, t: number, d: number, v: number, tipo: OscillatorType, corte: number, pan = 0, ec = 0, des = 0) => {
    if (t >= L) return; const g = c.createGain(), f = c.createBiquadFilter(), pn = c.createStereoPanner(); f.type = 'lowpass'; f.frequency.setValueAtTime(corte, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, corte * 0.4), t + d); f.Q.value = 1.2; pn.pan.value = pan; env(g.gain, t, Math.min(0.02, d * 0.2), d, v);
    for (const k of des ? [-des, des] : [0]) { const o = c.createOscillator(); o.type = tipo; o.frequency.value = hz(m); o.detune.value = k; o.connect(f); o.start(t); o.stop(Math.min(L, t + d + 0.05)); } f.connect(g).connect(pn).connect(bomba); if (ec) { const e = c.createGain(); e.gain.value = ec; pn.connect(e).connect(eco); }
  };
  const colchon = (m: number, menor: boolean, t: number, d: number, v: number, corte: number) => { for (const [i, k] of [0, menor ? 3 : 4, 7, menor ? 10 : 11].entries()) { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), pn = c.createStereoPanner(); o.type = o2.type = 'sawtooth'; o.frequency.value = o2.frequency.value = hz(m + 12 + k); o.detune.value = -9; o2.detune.value = 9; f.type = 'lowpass'; f.frequency.value = corte; pn.pan.value = (i - 1.5) * 0.4; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.18); g.gain.setValueAtTime(v, t + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, Math.min(L, t + d)); o.connect(f); o2.connect(f); f.connect(g).connect(pn).connect(bomba); for (const x of [o, o2]) { x.start(t); x.stop(Math.min(L, t + d)); } } };
  const ruido = (t: number, d: number, v: number, tipo: BiquadFilterType, f0: number, Q = 0.7, pan = 0, des: AudioNode = sal) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), pn = c.createStereoPanner(); s.buffer = rb; f.type = tipo; f.frequency.value = f0; f.Q.value = Q; pn.pan.value = pan; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(f).connect(g).connect(pn).connect(des); s.start(t, (t * 7.3) % 0.5); s.stop(Math.min(L, t + d + 0.01)); };
  const bombo = (t: number, v = 1) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g).connect(sal); o.start(t); o.stop(Math.min(L, t + 0.32)); ruido(t, 0.015, 0.35 * v, 'highpass', 1800); bomba.gain.setValueAtTime(T.estilo === 'noche' ? 0.7 : 0.42, t); bomba.gain.linearRampToValueAtTime(1, t + (T.estilo === 'noche' ? 0.2 : q * 3)); };
  const caja = (t: number, v = 0.6) => { ruido(t, 0.17, v, 'bandpass', 1900, 0.6); ruido(t, 0.05, v * 0.6, 'highpass', 5000); const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(130, t + 0.09); g.gain.setValueAtTime(v * 0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12); o.connect(g).connect(sal); o.start(t); o.stop(t + 0.13); };
  const cencerro = (m: number, t: number, v: number) => { for (const k of [1, 1.482]) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'square'; o.frequency.value = hz(m) * k; f.type = 'bandpass'; f.frequency.value = hz(m) * 1.6; f.Q.value = 1.3; env(g.gain, t, 0.002, 0.26, v); o.connect(f).connect(g).connect(bomba); g.connect(eco); o.start(t); o.stop(Math.min(L, t + 0.32)); } };

  [...T.acordes, ...T.acordes, T.acordes[0]].forEach(([m, menor], bb) => {
    const b = bb % T.compases, t0 = bb * 16, B = (n: number) => S(t0 + n), dur = q * 16, lleno = b >= (T.estilo === 'noche' ? 0 : 4), ult = b % 8 === 7;
    if (T.estilo === 'noche') {
      colchon(m, menor, B(0), dur, 0.05, 900); for (const [n, d] of [[0, 5], [6, 2], [10, 4], [14, 2]]) nota(m - (m > 42 ? 12 : 0), B(n), q * d, 0.42, 'triangle', 420); nota(m - (m > 42 ? 12 : 0), B(0), q * 6, 0.12, 'sawtooth', 300);
      for (const n of [0, 7, 10]) bombo(B(n), n ? 0.62 : 0.85); caja(B(4), 0.4); caja(B(12), 0.42); if (ult) caja(B(15), 0.2); for (let n = 0; n < 16; n += 2) ruido(B(n), n % 4 ? 0.05 : 0.03, n % 4 ? 0.13 : 0.08, 'highpass', 8000, 0.7, 0.25); ruido(B(14), 0.16, 0.09, 'highpass', 7000, 0.7, -0.2);
      for (const [i, n] of [3, 6, 11, 14].entries()) nota(m + 24 + [0, menor ? 3 : 4, 7, menor ? 10 : 11][(i + b) % 4], B(n), q * 2.4, 0.045, 'triangle', 2600, i % 2 ? 0.5 : -0.5, 0.5);
    } else if (T.estilo === 'marea') {
      colchon(m, menor, B(0), dur, lleno ? 0.045 : 0.06, lleno ? 1500 : 800 + b * 200); for (let n = 0; n < 16; n++) if (n % 4) nota(m - 12 + (n % 8 === 7 ? 12 : 0), B(n), q * 1.1, 0.3, 'sawtooth', lleno ? 700 : 380, 0, 0, 6);
      if (lleno) for (let n = 0; n < 16; n += 4) bombo(B(n), 0.95); if (lleno) { caja(B(4), 0.34); caja(B(12), 0.34); } for (let n = 2; n < 16; n += 4) ruido(B(n), 0.09, 0.17, 'highpass', 7500, 0.7, 0.15); if (b >= 8) for (let n = 0; n < 16; n++) ruido(B(n), 0.025, n % 2 ? 0.05 : 0.08, 'highpass', 9500, 0.7, -0.25);
      const ar = [0, 7, 12, menor ? 15 : 16, 19, 12, 7, menor ? 15 : 16]; for (let n = 0; n < 16; n++) nota(m + 12 + ar[n % 8], B(n), q * 1.3, 0.05, 'square', 1500 + (b % 8) * 260, n % 2 ? 0.45 : -0.45, 0.35); if (ult) for (let n = 8; n < 16; n++) caja(B(n), 0.1 + (n - 8) * 0.04);
    } else {
      for (const [n, d, k] of [[0, 3, 0], [3, 2, 0], [6, 2, 12], [8, 3, 0], [11, 1, 10], [12, 2, 7], [14, 2, 0]]) nota(m - 12 + k, B(n), q * d, 0.36, 'sawtooth', lleno ? 850 : 420, 0, 0, 9); nota(m - 12, B(0), dur * 0.9, 0.2, 'sine', 300);
      if (lleno) { for (const n of b % 2 ? [0, 6, 10] : [0, 10]) bombo(B(n), 1); caja(B(4), 0.62); caja(B(12), 0.62); for (const n of [7, 9, 15]) caja(B(n), 0.13); } else if (b % 2 === 0) bombo(B(0), 0.8); for (let n = 0; n < 16; n++) ruido(B(n), 0.028, n % 4 === 2 ? 0.17 : 0.07, 'highpass', 8800, 0.7, n % 2 ? 0.3 : -0.3); colchon(m, menor, B(0), dur, 0.03, 1100); if (ult) for (let n = 12; n < 16; n++) caja(B(n), 0.3);
    }
  });
  const vueltas = T.estilo === 'noche' ? [[64, 1], [128, 0.8], [192, 1.05]] : [[64, 1], [128, 1], [192, 1.1]]; // 64 pasos = 4 compases
  for (const [d, v] of [...vueltas, ...vueltas.map(([a, k]) => [a + T.compases * 16, k])] as number[][]) for (const [n, m, l] of VOZ[T.estilo]) { const t = S(n + d); if (T.estilo === 'callejon') cencerro(m + 12, t, 0.13 * v); else nota(m, t, q * l * 1.15, (T.estilo === 'noche' ? 0.1 : 0.085) * v, T.estilo === 'noche' ? 'triangle' : 'sawtooth', T.estilo === 'noche' ? 3200 : 2600, 0, 0.55, T.estilo === 'noche' ? 4 : 11); }
  return c.startRendering();
}

