import { h } from './dom';

/** Tablero de coche: revoluciones, velocidad y presión de turbo. Las carátulas son SVG fijos; solo giran las agujas, que son capas propias y casi no cuestan. */
const A0 = -130, A1 = 130, rad = (g: number) => ((g - 90) * Math.PI) / 180;
const pt = (c: number, r: number, g: number) => `${(c + Math.cos(rad(g)) * r).toFixed(2)} ${(c + Math.sin(rad(g)) * r).toFixed(2)}`;
const arco = (c: number, r: number, a: number, b: number) => `M${pt(c, r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(c, r, b)}`;
interface Reloj { k: string; n: number; por: number; texto: (i: number) => string; rojo: number; color: string; pie: string; fs: number }
function caratula(q: Reloj) {
  const C = 50, g = (i: number) => A0 + ((A1 - A0) * i) / (q.n * q.por); let m = '', t = '';
  for (let i = 0; i <= q.n * q.por; i++) { const may = i % q.por === 0, rj = i / (q.n * q.por) >= q.rojo - 1e-6; m += `<path d="M${pt(C, 43.4, g(i))}L${pt(C, may ? 36.4 : 40, g(i))}" stroke="${rj ? '#ff4b55' : may ? '#fff6e8' : '#b9abcb'}" stroke-width="${may ? 2.3 : 1.1}"/>`; if (may) { const [x, y] = pt(C, 28.6, g(i)).split(' '); t += `<text x="${x}" y="${+y + q.fs * 0.35}" font-size="${q.fs}" fill="${rj ? '#ff7a80' : '#fff6e8'}">${q.texto(i / q.por)}</text>`; } }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="aro-${q.k}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#fdf7ff"/><stop offset=".22" stop-color="#8d83a3"/><stop offset=".5" stop-color="#3a3150"/><stop offset=".78" stop-color="#a59bbb"/><stop offset="1" stop-color="#4a4062"/></linearGradient><radialGradient id="fon-${q.k}" cy=".38"><stop offset="0" stop-color="#2c2145"/><stop offset=".72" stop-color="#150d24"/><stop offset="1" stop-color="#0b0615"/></radialGradient></defs>
<circle cx="50" cy="50" r="49" fill="#0b0615" fill-opacity=".72"/><circle cx="50" cy="50" r="47.6" fill="url(#fon-${q.k})" stroke="url(#aro-${q.k})" stroke-width="2.8"/><path d="${arco(C, 45, A0, A1)}" fill="none" stroke="${q.color}" stroke-opacity=".28" stroke-width="1.5"/>${q.rojo < 1 ? `<path d="${arco(C, 42, A0 + (A1 - A0) * q.rojo, A1)}" fill="none" stroke="#ff3b4e" stroke-width="3.4" stroke-opacity=".55"/>` : ''}${m}<g text-anchor="middle" font-family="'Barlow Condensed',sans-serif" font-weight="600" font-style="italic">${t}<text x="50" y="92" font-size="7.4" fill="#b9abcb" font-style="normal" letter-spacing=".5">${q.pie}</text></g></svg>`;
}
const AGUJA = '<i class="aguja"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M48.700 58L49.400 12h1.200L51.300 58z" fill="#ff5a3c"/><path d="M49.700 50L49.850 13h.3L50.300 50z" fill="#ffe3c8"/><circle cx="50" cy="50" r="6.4" fill="#1c1230" stroke="#8d83a3" stroke-width="1.5"/><circle cx="49" cy="48.600" r="2" fill="#fff" fill-opacity=".35"/></svg></i>';
const VMAX = 340;

export class Tablero {
  el = h(`<div class="cluster" role="img" aria-label="Tablero"><div class="rel rpm">${caratula({ k: 'r', n: 8, por: 2, texto: String, rojo: 0.9, color: '#ffb24a', pie: 'RPM x1000', fs: 9.6 })}<b class="marcha" data-m>1</b>${AGUJA}</div><div class="rel kmh">${caratula({ k: 'v', n: 17, por: 2, texto: (i) => (i % 2 ? '' : String(i * 20)), rojo: 2, color: '#35d9ee', pie: '', fs: 7.6 })}${AGUJA}<div class="dig"><b class="num" data-v>0</b><small>km/h</small></div></div><div class="rel pre">${caratula({ k: 'p', n: 6, por: 2, texto: (i) => String(i * 0.5 - 1).replace('0.', '.'), rojo: 0.84, color: '#5fe08a', pie: 'TURBO bar', fs: 10.5 })}${AGUJA}</div></div>`);
  private ag = [...this.el.querySelectorAll<HTMLElement>('.aguja')]; private v = [0, 0, 0.2]; private ult = [-999, -999, -999];
  /** Presión que se ve en el reloj: sube con gas y vueltas, cae al soltar. Es lectura del tablero, no cambia la fuerza del coche. */
  private presion = -0.6;
  pinta(dt: number, rpm: number, kmh: number, gas: number, nitro: boolean) {
    const meta = gas > 0.5 ? Math.min(1.25, -0.35 + Math.max(0, rpm - 0.16) * 2.5) + (nitro ? 0.5 : 0) : -0.72 + rpm * 0.15; this.presion += (meta - this.presion) * (1 - Math.exp(-dt * (meta > this.presion ? 5 : 11)));
    const M = [Math.min(1, rpm), Math.min(1, kmh / VMAX), Math.min(1, Math.max(0, (this.presion + 1) / 3))]; for (let i = 0; i < 3; i++) { this.v[i] += (M[i] - this.v[i]) * (1 - Math.exp(-dt * (i ? 14 : 20))); const g = Math.round((A0 + (A1 - A0) * this.v[i] + (i === 0 && rpm > 0.93 ? (Math.random() - 0.5) * 3 : 0)) * 4) / 4; if (g !== this.ult[i]) { this.ult[i] = g; this.ag[i].style.transform = `rotate(${g}deg)`; } }
  }
}
