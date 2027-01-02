import type { Carrera } from '../modes/race';
import type { Entrada } from '../game/input';
import { Controles } from './controles';
import { TURBO } from '../car/physics';
import { Oleaje, tonoDe, type EstadoTurbo, type Tono } from './oleaje';
import { Tablero } from './tablero';
import { piezaDe } from '../tuning/setup';
import { CURVAS, RECTS } from '../track/cityLayout';
import { $, h, reloj, signo } from './dom';

/** Coche visto desde arriba, de una pieza: las zonas son la misma carrocería teñida, con vidrios, faros y costuras encima. */
const SIL = `<svg class="silueta" viewBox="0 0 64 124" role="img" aria-label="Daño del coche"><defs><clipPath id="sil"><path d="M32 3C42 3 49 5 52 10C55 15 55.5 24 55 34L54 52L55 80C55.5 96 55 108 52 115C49 120 42 121 32 121S15 120 12 115C9 108 8.5 96 9 80L10 52L9 34C8.5 24 9 15 12 10C15 5 22 3 32 3Z"/></clipPath><linearGradient id="luzs" x1="0" x2="1"><stop offset="0" stop-color="#0b0614" stop-opacity=".5"/><stop offset=".22" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity=".3"/><stop offset=".78" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#0b0614" stop-opacity=".5"/></linearGradient></defs>
<g stroke="#160e22" stroke-width="1.6"><rect data-w="0" x="4.5" y="18" width="8" height="21" rx="3"/><rect data-w="1" x="51.5" y="18" width="8" height="21" rx="3"/><rect data-w="2" x="4.5" y="84" width="8" height="21" rx="3"/><rect data-w="3" x="51.5" y="84" width="8" height="21" rx="3"/></g>
<path d="M11 45L4.5 47V51L11 51ZM53 45L59.5 47V51L53 51Z" fill="#8f86a0"/>
<g clip-path="url(#sil)"><path data-z="izquierda" d="M0 40L18 44V92L0 92Z"/><path data-z="derecha" d="M64 40L46 44V92L64 92Z"/><path data-z="frente" d="M0 0H64V41L46 44Q32 38 18 44L0 41Z"/><path data-z="trasera" d="M0 124H64V90L46 90Q32 95 18 90L0 90Z"/><path data-z="techo" d="M17 43Q32 37 47 43L46 92Q32 96 18 92Z"/>
<path d="M14 42Q32 34 50 42L45 56Q32 52 19 56Z M19 83Q32 86 45 83L48 94Q32 99 16 94Z" fill="#1a1030"/><path d="M14.5 47L18 58V80L15 89Z M49.5 47L46 58V80L49 89Z" fill="#1a1030"/><path d="M17 43Q25 38.5 32 38.500L27 54Q23 54 19.5 55Z" fill="#8fb7e8" opacity=".35"/><path d="M19 12L22 37M45 12L42 37M20 99V112M44 99V112M14 33Q32 26 50 33" fill="none" stroke="#160e22" stroke-opacity=".35" stroke-width="1.1"/><path d="M0 0H64V124H0Z" fill="url(#luzs)"/>
<path d="M12 9Q17 6 23 6L21 12L12 15ZM52 9Q47 6 41 6L43 12L52 15Z" fill="#fff8dc"/><path d="M11 112H23V117H13ZM53 112H41V117H51Z" fill="#ff3b4e"/></g>
<path d="M32 3C42 3 49 5 52 10C55 15 55.5 24 55 34L54 52L55 80C55.5 96 55 108 52 115C49 120 42 121 32 121S15 120 12 115C9 108 8.5 96 9 80L10 52L9 34C8.5 24 9 15 12 10C15 5 22 3 32 3Z" fill="none" stroke="#160e22" stroke-width="2"/></svg>`;

export class Hud {
  mandos: Controles; el: HTMLElement; private mapa: HTMLCanvasElement | null = null; private plano: HTMLCanvasElement | null = null; private tPop = 0; private zs: SVGElement[]; private ws: SVGElement[]; private cache = new Map<string, string>();
  private tab = new Tablero(); private tono: Tono; private ent: Entrada;
  constructor(private c: Carrera, ent: Entrada, on: { pausa(): void; rescate(): void }) {
    const ciudad = c.cfg.track.id !== 'puente';
    this.el = h(`<div class="hud"><div class="arr"><div class="num tiempo" data-t>0:00.000</div><div class="ren"><div class="cp" data-cp></div><div class="estilo oculto" data-est>Estilo <span class="num" data-pts>0</span></div></div>
        <div class="dano">${SIL}<div><b class="pct"><span data-pct>100</span><small>%</small></b><div class="vida" role="img" aria-label="Vida del coche"><i data-vida></i></div><em data-ev>Impecable</em></div></div></div>
      <div class="pos"><div class="num" data-pos></div><div class="dif" data-dif></div></div>
      <div class="der"><button class="pausa bt" data-pausa aria-label="Pausa"><svg viewBox="0 0 20 20" fill="currentColor"><path d="M3 2h5v16H3zM12 2h5v16h-5z"/></svg></button>${ciudad ? '<canvas data-mapa width="208" height="208"></canvas>' : ''}</div>
      <div class="pop" data-pop></div><div class="vel"><div class="rebufo" data-reb></div><div class="tur solo-teclado" data-tur><canvas></canvas><span>Nitro</span></div></div>
      <button class="btn pri vuelco bt oculto" data-vuelco>Rescatar coche</button></div>`);
    this.ent = ent; this.tono = tonoDe(piezaDe(c.cfg.jugador.setup, 'flama').color!); $(this.el, '.vel').insertBefore(this.tab.el, $(this.el, '[data-tur]')); this.mandos = new Controles(ent, this.tono); this.el.append(this.mandos.el);
    const q = (s: string) => $(this.el, s); q('[data-pausa]').onclick = on.pausa; q('[data-vuelco]').onclick = on.rescate;
    this.zs = [...this.el.querySelectorAll<SVGElement>('[data-z]')]; this.ws = [...this.el.querySelectorAll<SVGElement>('[data-w]')]; if (ciudad) { this.mapa = q('[data-mapa]') as unknown as HTMLCanvasElement; this.plano = this.dibujaPlano(); }
  }
  private pon(k: string, v: string, f: (v: string) => void) { if (this.cache.get(k) !== v) { this.cache.set(k, v); f(v); } }
  private txt(q: string, v: string) { this.pon(q, v, (x) => ($(this.el, q).textContent = x)); }
  pop(html: string, dur = 1.3) { const p = $(this.el, '[data-pop]'); p.innerHTML = html; this.tPop = dur; }
  private E = 0.62; private ox = 20; private oz = 170;
  private dibujaPlano() {
    if (this.c.cfg.track.id !== 'ciudad') return this.planoTrazo(); const c = document.createElement('canvas'), E = this.E; c.width = 800 * E; c.height = 960 * E; const x = c.getContext('2d')!; for (const p of [0, 1]) for (const r of RECTS) { const at = r.atajo && r.tipo !== 'lote', m = p ? 0 : 5; x.fillStyle = p ? (at ? '#35d9ee' : r.tipo === 'lote' ? '#8f7fa8' : '#f6e9dc') : '#160e22'; const g = p && !at && r.tipo !== 'lote' ? 3 : 0; x.fillRect((r.x0 + 20 - m + g) * E, (r.z0 + 170 - m + g) * E, (r.x1 - r.x0 + 2 * m - 2 * g) * E, (r.z1 - r.z0 + 2 * m - 2 * g) * E); } x.lineJoin = 'round'; for (const p of [0, 1]) for (const q of CURVAS) { x.strokeStyle = p ? '#f6e9dc' : '#160e22'; x.lineWidth = (q.W(q.largo / 2) * 2 + (p ? -6 : 10)) * E; x.beginPath(); for (let i = 0; i < q.c.n; i++) x.lineTo((q.c.X[i] + 20) * E, (q.c.Z[i] + 170) * E); x.stroke(); } return c; }
  /** Plano de una pista por trazo: lo que va arriba se pinta después, así se lee qué calle cruza por encima. */
  private planoTrazo() {
    const tr = this.c.cfg.track, k = tr.camino, E = this.E, c = document.createElement('canvas'), x = c.getContext('2d')!, m = 40; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < k.n; i++) { x0 = Math.min(x0, k.X[i]); x1 = Math.max(x1, k.X[i]); z0 = Math.min(z0, k.Z[i]); z1 = Math.max(z1, k.Z[i]); } this.ox = m - x0; this.oz = m - z0; c.width = (x1 - x0 + 2 * m) * E; c.height = (z1 - z0 + 2 * m) * E; x.lineCap = 'round'; x.lineJoin = 'round';
    const linea = (q: typeof k, a: number, b: number, w: number, col: string) => { x.strokeStyle = col; x.lineWidth = w * E; x.beginPath(); for (let i = a; i <= b; i += 2) x.lineTo((q.X[i] + this.ox) * E, (q.Z[i] + this.oz) * E); x.stroke(); }; for (const q of tr.cruces ?? []) linea(q, 0, q.n - 1, 13, 'rgba(143,127,168,.7)');
    for (const alto of [false, true]) { let a = -1; for (let i = 0; i <= k.n; i++) { const si = i < k.n && k.Y[i] > 2.5 === alto; if (si && a < 0) a = i; if (!si && a >= 0) { const p = Math.max(0, a - 2), u = Math.min(k.n - 1, i + 1); linea(k, p, u, 27, '#160e22'); linea(k, p, u, 16, alto ? '#ffd9a0' : '#f6e9dc'); a = -1; } } } return c;
  }
  private teclado = matchMedia('(hover: hover) and (pointer: fine)').matches; private nf = 0; private agua: Oleaje | null = null; private quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; private va = 0; private estT: EstadoTurbo = 'carga';
  /** El líquido del turbo se mece con las curvas, los arranques y los frenazos. */
  private oleaje(dt: number) {
    const s = this.c.yo.sim, on = s.tTurbo > 0, e: EstadoTurbo = on ? 'arde' : s.carga >= 1 ? 'listo' : 'carga', k = on ? s.tTurbo / TURBO.DURA : s.carga, v = Math.max(-1, Math.min(1, -s.accel * 0.05 + s.yawRate * s.vel * 0.03)); this.agua ??= new Oleaje($(this.el, '[data-tur] canvas') as unknown as HTMLCanvasElement, 200, 30, this.quieto, false, this.tono); if (this.teclado) this.agua.pinta(dt, k, e, v); this.tab.pinta(dt, s.rpm, Math.abs(s.vel) * 3.6, this.ent.ultimo().gas, on); this.mandos.turbo(dt, k, e, v, this.quieto);
    if (e !== this.estT) { this.estT = e; const q = $(this.el, '[data-tur]'); q.dataset.e = e; $(q, 'span').textContent = e === 'listo' ? '¡Nitro listo!' : 'Nitro'; }
  }
  /** El texto se refresca ~15 veces por segundo: repintar HTML en cada cuadro cuesta más que dibujar los coches. */
  update(dt: number) {
    if (this.tPop > 0 && (this.tPop -= dt) <= 0) $(this.el, '[data-pop]').innerHTML = ''; const f = this.nf++ % 4; this.va += dt; if (f % 2) { this.oleaje(Math.min(0.1, this.va)); this.va = 0; } if (f === 2 && this.mapa && this.plano) this.pinta(); if (f) return;
    const c = this.c, s = c.yo.sim, n = c.corredores.length; this.txt('[data-t]', reloj(c.t).slice(0, c.estado === 'corriendo' ? -1 : undefined)); this.txt('[data-cp]', `Control ${Math.min(c.yo.cp, c.cfg.track.checkpoints.length)}/${c.cfg.track.checkpoints.length}`); this.txt('[data-v]', String(Math.round(Math.abs(s.vel) * 3.6))); this.txt('[data-m]', s.vel < -0.5 ? 'R' : String(s.marcha));
    this.pon('pos', n > 1 ? `${c.yo.pos}/${n}` : '', (v) => { const [a, b] = v.split('/'); $(this.el, '[data-pos]').innerHTML = v ? `${a}<small>/${b}</small>` : ''; });
    const d = c.ventaja(); this.pon('dif', d === null ? '' : signo(Math.round(d), ' m'), (v) => { const e = $(this.el, '[data-dif]'); e.textContent = v; e.style.color = v.startsWith('+') ? 'var(--verde)' : 'var(--coral)'; });
    this.pon('alto', String(s.rpm >= 0.9), (v) => $(this.el, '[data-m]').classList.toggle('alto', v === 'true')); this.txt('[data-reb]', c.rebufoOn ? 'Rebufo' : c.tPits > 0 ? 'Reparando en pits…' : s.dano.fuego && !s.dano.muerto ? '¡Fuego!' : c.contrario > 1.2 ? 'Vas al revés' : '');
    this.pon('est', String(c.estilo), (v) => { $(this.el, '[data-est]').classList.toggle('oculto', v === '0'); $(this.el, '[data-pts]').textContent = Number(v).toLocaleString('es-MX'); });
    const col = (k: number) => (k < 0.06 ? '#dfe3f2' : k < 0.34 ? '#c8e05a' : k < 0.62 ? '#ffc13d' : '#ff4b45'); for (const z of this.zs) { const k = col(s.dano.zonas[z.dataset.z as 'frente']); this.pon('z' + z.dataset.z, k, (v) => z.setAttribute('fill', v)); } this.ws.forEach((w, i) => { const g = Math.min(0.6, 1 - s.llantas[i]), k = s.ponchadas[i] ? '#ff4b45' : g < 0.06 ? '#4a4358' : col(g); this.pon('w' + i, k + s.ponchadas[i], () => { w.setAttribute('fill', k); w.setAttribute('stroke', s.ponchadas[i] ? '#fff' : '#160e22'); }); });
    this.pon('vida', String(Math.ceil(s.dano.vida)), (v) => { const e = $(this.el, '[data-vida]'); e.style.transform = `scaleX(${+v / 100})`; const D = $(this.el, '.dano'); D.style.setProperty('--ev', +v >= 65 ? '#5fe08a' : +v >= 35 ? '#ffc13d' : '#ff5a52'); D.classList.toggle('arde', +v < 20); $(D, '[data-pct]').textContent = v; $(D, '[data-ev]').textContent = +v >= 96 ? 'Impecable' : +v >= 65 ? 'Con golpes' : +v >= 35 ? 'Dañado' : +v > 0 ? 'Crítico' : 'Sin vida'; });
    this.pon('vol', String(s.volcado), (v) => $(this.el, '[data-vuelco]').classList.toggle('oculto', v !== 'true'));
  }
  /** Minimapa redondo que gira con el coche: la calle que viene va encendida, la de atrás apagada, y el aro marca cuánto llevas de carrera. */
  private zoom = 1.15;
  private pinta() {
    const x = this.mapa!.getContext('2d')!, c0 = this.c, s = c0.yo.sim, E = this.E, tr = c0.cfg.track, k = tr.camino, TAU = 6.2832, Cx = 104, Cy = 104, R = 92; this.zoom += ((1.42 - Math.min(1, Math.abs(s.vel) / 62) * 0.5) - this.zoom) * 0.08; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 208, 208);
    x.save(); x.beginPath(); x.arc(Cx, Cy, R, 0, TAU); x.clip(); const fon = (this.vidrio ??= (() => { const g = x.createRadialGradient(Cx, Cy * 0.8, 10, Cx, Cy, R); g.addColorStop(0, 'rgba(54,36,86,.82)'); g.addColorStop(1, 'rgba(14,8,24,.9)'); return g; })()); x.fillStyle = fon; x.fillRect(0, 0, 208, 208);
    const py = 128, a0 = s.yaw + Math.PI, cs = Math.cos(a0) * this.zoom, sn = Math.sin(a0) * this.zoom, P = (a: number, b: number): [number, number] => { const u = (a - s.x) * E, v = (b - s.z) * E; return [Cx + u * cs - v * sn, py + u * sn + v * cs]; };
    x.save(); x.translate(Cx, py); x.scale(this.zoom, this.zoom); x.rotate(a0); x.globalAlpha = 0.5; x.drawImage(this.plano!, (-this.ox - s.x) * E, (-this.oz - s.z) * E); x.restore();
    // lo que viene
    const i0 = Math.max(0, s.hint), i1 = Math.min(k.n - 1, i0 + Math.round(330 / k.paso)), pas = Math.max(1, Math.round(7 / k.paso)), ruta = () => { x.beginPath(); for (let i = i0; i <= i1; i += pas) { const [a, b] = P(k.X[i], k.Z[i]); if (i === i0) x.moveTo(a, b); else x.lineTo(a, b); } }; x.lineCap = x.lineJoin = 'round'; ruta(); x.strokeStyle = 'rgba(53,217,238,.3)'; x.lineWidth = 17; x.stroke(); ruta(); x.strokeStyle = '#35d9ee'; x.lineWidth = 9.5; x.stroke(); ruta(); x.strokeStyle = '#eafdff'; x.lineWidth = 3; x.stroke();
    const borde = (a: number, b: number): [number, number, boolean] => { const u = a - Cx, v = b - Cy, d = Math.hypot(u, v), m = R - 11; return d > m ? [Cx + (u / d) * m, Cy + (v / d) * m, true] : [a, b, false]; };
    const i = c0.yo.cp; if (i < tr.checkpoints.length) { const ult = i === tr.checkpoints.length - 1, m = k.en(tr.checkpoints[i] + (tr as unknown as { s0: number }).s0), [a, b] = borde(...P(m.x, m.z)); x.fillStyle = '#ffb24a'; x.strokeStyle = '#160e22'; x.lineWidth = 2.5; x.beginPath(); if (ult) { x.rect(a - 9, b - 9, 18, 18); x.fillStyle = '#fff'; x.fill(); x.fillStyle = '#160e22'; for (let q = 0; q < 9; q++) if (q % 2 === 0) x.fillRect(a - 9 + (q % 3) * 6, b - 9 + Math.floor(q / 3) * 6, 6, 6); x.beginPath(); x.rect(a - 9, b - 9, 18, 18); x.stroke(); } else { x.moveTo(a, b - 11); x.lineTo(a + 10, b); x.lineTo(a, b + 11); x.lineTo(a - 10, b); x.closePath(); x.fill(); x.stroke(); } }
    for (const c of c0.corredores) { if (c === c0.yo || c.fuera) continue; const [a, b, f] = borde(...P(c.sim.x, c.sim.z)); x.fillStyle = c.avance > c0.yo.avance ? '#ff4b8a' : '#a68bff'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.globalAlpha = f ? 0.75 : 1; x.beginPath(); x.arc(a, b, f ? 5 : 7, 0, TAU); x.fill(); x.stroke(); x.globalAlpha = 1; }
    // tú
    x.translate(Cx, py); x.fillStyle = 'rgba(255,178,74,.28)'; x.beginPath(); x.arc(0, 0, 21, 0, TAU); x.fill(); x.beginPath(); x.moveTo(0, -19); x.lineTo(13, 14); x.lineTo(0, 7); x.lineTo(-13, 14); x.closePath(); x.fillStyle = '#ffb24a'; x.strokeStyle = '#160e22'; x.lineWidth = 4; x.stroke(); x.fill(); x.restore();
    // aro: avance de la carrera
    const av = Math.max(0, Math.min(1, c0.yo.max / tr.largo)); x.lineCap = 'butt'; x.strokeStyle = '#0d0718'; x.lineWidth = 12; x.beginPath(); x.arc(Cx, Cy, R + 3, 0, TAU); x.stroke(); x.strokeStyle = 'rgba(246,233,220,.2)'; x.lineWidth = 6; x.stroke(); x.strokeStyle = '#ffb24a'; x.beginPath(); x.arc(Cx, Cy, R + 3, -Math.PI / 2, -Math.PI / 2 + TAU * av); x.stroke(); x.strokeStyle = '#0d0718'; x.lineWidth = 7; for (let q = 0; q < 12; q++) { const a = (q / 12) * TAU; x.beginPath(); x.arc(Cx, Cy, R + 3, a - 0.012, a + 0.012); x.stroke(); }
  }
  private vidrio: CanvasGradient | null = null;
}
