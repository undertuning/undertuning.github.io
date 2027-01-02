/**
 * Turbo como líquido dentro de un tubo: se llena de izquierda a derecha con una ola al frente, se mece con el coche,
 * brilla al llegar al tope y se enciende al gastarse. Son dos curvas y unas burbujas: cuesta mucho menos que un coche.
 */
export type EstadoTurbo = 'carga' | 'listo' | 'arde';
export type Tono = Record<EstadoTurbo, [string, string, string, string]>;
const mez = (a: number[], b: number[], k: number) => '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
/** Cuatro tintas (fondo, medio, claro, brillo) a partir del color de la llama. Sin llama, el líquido es cian. */
export function tonoDe(c: string): Tono {
  let v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); if (v[0] + v[1] + v[2] < 40) v = [53, 217, 238]; const N = [8, 6, 22], B = [255, 255, 255];
  return { carga: [mez(v, N, 0.62), mez(v, N, 0.28), mez(v, B, 0.08), mez(v, B, 0.72)], listo: [mez(v, N, 0.4), mez(v, B, 0.05), mez(v, B, 0.45), '#ffffff'], arde: [mez(v, N, 0.25), mez(v, B, 0.2), mez(v, B, 0.66), '#ffffff'] };
}
export class Oleaje {
  private x: CanvasRenderingContext2D; private t = 0; private k = 0; private pend = 0; private vp = 0; private b = Array.from({ length: 9 }, (_, i) => ({ x: (i * 0.37) % 1, y: (i * 0.61) % 1, r: 0.7 + (i % 3) * 0.5, v: 0.5 + (i % 4) * 0.17 })); private listo = 0;
  constructor(private cv: HTMLCanvasElement, private w: number, private h: number, private parado: boolean, private arriba = false, private tono: Tono = tonoDe('#35d9ee')) { const q = Math.min(2, devicePixelRatio || 1); cv.width = w * q; cv.height = h * q; this.x = cv.getContext('2d')!; this.x.scale(q, q); }
  /** nivel 0..1; empuje = hacia dónde se va el agua (+ al frente). */
  pinta(dt: number, nivel: number, e: EstadoTurbo, empuje = 0) {
    if (!this.parado) this.t += dt * (e === 'arde' ? 2.6 : e === 'listo' ? 1.5 : 1); this.k += (nivel - this.k) * Math.min(1, dt * (nivel < this.k ? 16 : 7)); this.vp += ((empuje - this.pend) * 60 - this.vp * 5) * dt; this.pend += this.vp * dt; if (e === 'listo') this.listo += dt; else this.listo = 0;
    const { x, w, h, t } = this, C = this.tono[e], k = this.k, A = (e === 'carga' ? 1 : e === 'listo' ? 1.25 : 1.7) * (h / 30); x.clearRect(0, 0, w, h); if (k < 0.006) return;
    const capa = (fase: number, sube: number, col: string | CanvasGradient, linea = false) => {
      x.beginPath(); if (this.arriba) { const y0 = h * (1 - k * 1.06) + sube; x.moveTo(0, h); for (let i = 0; i <= w; i += 4) x.lineTo(i, y0 + (Math.sin(i * 0.085 + t * 3.1 + fase) * 2.6 + Math.sin(i * 0.15 - t * 4.3 + fase) * 1.3) * A * 0.7 + (i / w - 0.5) * this.pend * 9); x.lineTo(w, h); }
      else { const fin = k >= 0.995, X = fin ? w + 30 : Math.max(8, k * (w + 4)), R = Math.min(30, X * 0.7), y0 = h * 0.26 + sube; x.moveTo(-2, h + 2); for (let i = -2; i <= X; i += 3) { const u = Math.max(0, (i - (X - R)) / R), cresta = fin ? 0 : Math.exp(-(((u - 0.45) / 0.24) ** 2)) * 4.6 * A * (0.75 + 0.25 * Math.sin(t * 5 + fase)); x.lineTo(i, y0 + (Math.sin(i * 0.062 - t * 3.3 + fase) * 2.5 + Math.sin(i * 0.118 - t * 5.1 + fase * 2) * 1.2) * A * (1 - u) - cresta - this.pend * (i / w - 0.5) * 8 + u ** 3.2 * (h - y0 + 2)); } x.lineTo(X, h + 2); }
      if (linea) { x.strokeStyle = col; x.lineWidth = 1.7; x.lineJoin = 'round'; x.stroke(); } else { x.closePath(); x.fillStyle = col; x.fill(); }
    };
    x.globalAlpha = 0.9; capa(2.4, -2.2 * A, C[0]); x.globalAlpha = 1; const g = this.arriba ? x.createLinearGradient(0, h, 0, 0) : x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, C[1]); g.addColorStop(1, C[2]); capa(0, 1.2 * A, g); x.globalAlpha = 0.85; capa(0, 1.2 * A, C[3], true);
    x.fillStyle = C[3]; for (const q of this.b) { const px = ((q.x + t * 0.035 * q.v) % 1) * w, v = 1 - ((q.y + t * 0.42 * q.v) % 1), lim = this.arriba ? k : 1; if (this.arriba ? v > lim - 0.12 : px > k * w - 20 || v > 0.62) continue; const py = this.arriba ? h * (1 - lim) + (1 - v / lim) * h * lim : h * (1 - v); x.globalAlpha = 0.5; x.beginPath(); x.arc(px + Math.sin(t * 3 + q.y * 9) * 1.5, this.arriba ? h * (1 - v) : py, q.r, 0, 6.3); x.fill(); }
    if (this.listo > 0 && !this.arriba) { const s = ((this.listo * 0.62) % 1.5) * (w + 60) - 50, b = x.createLinearGradient(s, 0, s + 44, 0); b.addColorStop(0, 'rgba(255,255,255,0)'); b.addColorStop(0.5, 'rgba(255,255,255,.75)'); b.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = 1; x.fillStyle = b; x.fillRect(s, 0, 44, h); } x.globalAlpha = 1;
  }
  get lienzo() { return this.cv; }
}
