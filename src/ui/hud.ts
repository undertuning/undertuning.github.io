import type { Carrera } from '../modes/race';
import type { Entrada } from '../game/input';
import { Controles } from './controles';
import { RECTS } from '../track/cityLayout';
import { $, h, reloj, signo } from './dom';

const SIL = `<svg class="silueta" viewBox="0 0 62 104" role="img" aria-label="Daño del coche">
<g stroke="#160e22" stroke-width="2" stroke-linejoin="round">
<path data-z="frente" d="M17 6L45 6L51 13L51 30L11 30L11 13Z"/><path data-z="trasera" d="M11 78L51 78L51 93L46 99L16 99L11 93Z"/>
<path data-z="izquierda" d="M11 31L20 38L20 71L11 77Z"/><path data-z="derecha" d="M51 31L42 38L42 71L51 77Z"/><path data-z="techo" d="M21 38L41 38L41 71L21 71Z"/>
<rect data-w="0" x="2" y="14" width="8" height="18"/><rect data-w="1" x="52" y="14" width="8" height="18"/><rect data-w="2" x="2" y="76" width="8" height="18"/><rect data-w="3" x="52" y="76" width="8" height="18"/></g></svg>`;

export class Hud {
  mandos: Controles; el: HTMLElement; private mapa: HTMLCanvasElement | null = null; private plano: HTMLCanvasElement | null = null; private tPop = 0; private zs: SVGElement[]; private ws: SVGElement[]; private cache = new Map<string, string>();
  constructor(private c: Carrera, ent: Entrada, on: { pausa(): void; rescate(): void }) {
    const ciudad = c.cfg.track.id === 'ciudad';
    this.el = h(`<div class="hud"><div class="arr"><div class="num tiempo" data-t>0:00.000</div><div class="cp" data-cp></div></div>
      <div class="estilo oculto" data-est>Estilo <span class="num" data-pts>0</span></div>
      <div class="pos"><div class="num" data-pos></div><div class="dif" data-dif></div></div>
      <div class="der"><button class="pausa bt" data-pausa aria-label="Pausa"><svg viewBox="0 0 20 20" fill="currentColor"><path d="M3 2h5v16H3zM12 2h5v16h-5z"/></svg></button>${ciudad ? '<canvas data-mapa width="208" height="208"></canvas>' : ''}<div>${SIL}<div class="vida" role="img" aria-label="Vida del coche"><i data-vida></i></div></div></div>
      <div class="pop" data-pop></div><div class="vel"><div class="rebufo" data-reb></div><div><b class="num" data-v>0</b><span>km/h</span> <b class="num" style="font-size:26px;color:var(--sol)" data-m>1</b></div><div class="rpm"><i data-rpm></i></div></div>
      <button class="btn pri vuelco bt oculto" data-vuelco>Rescatar coche</button></div>`);
    this.mandos = new Controles(ent); this.el.append(this.mandos.el);
    const q = (s: string) => $(this.el, s); q('[data-pausa]').onclick = on.pausa; q('[data-vuelco]').onclick = on.rescate;
    this.zs = [...this.el.querySelectorAll<SVGElement>('[data-z]')]; this.ws = [...this.el.querySelectorAll<SVGElement>('[data-w]')]; if (ciudad) { this.mapa = q('[data-mapa]') as unknown as HTMLCanvasElement; this.plano = this.dibujaPlano(); }
  }
  private pon(k: string, v: string, f: (v: string) => void) { if (this.cache.get(k) !== v) { this.cache.set(k, v); f(v); } }
  private txt(q: string, v: string) { this.pon(q, v, (x) => ($(this.el, q).textContent = x)); }
  pop(html: string, dur = 1.3) { const p = $(this.el, '[data-pop]'); p.innerHTML = html; this.tPop = dur; }
  private E = 0.62;
  private dibujaPlano() { const c = document.createElement('canvas'), E = this.E; c.width = 800 * E; c.height = 960 * E; const x = c.getContext('2d')!; for (const p of [0, 1]) for (const r of RECTS) { const at = r.atajo && r.tipo !== 'lote', m = p ? 0 : 5; x.fillStyle = p ? (at ? '#35d9ee' : r.tipo === 'lote' ? '#8f7fa8' : '#f6e9dc') : '#160e22'; const g = p && !at && r.tipo !== 'lote' ? 3 : 0; x.fillRect((r.x0 + 20 - m + g) * E, (r.z0 + 170 - m + g) * E, (r.x1 - r.x0 + 2 * m - 2 * g) * E, (r.z1 - r.z0 + 2 * m - 2 * g) * E); } return c; }
  private nf = 0;
  /** El texto se refresca ~15 veces por segundo: repintar HTML en cada cuadro cuesta más que dibujar los coches. */
  update(dt: number) {
    if (this.tPop > 0 && (this.tPop -= dt) <= 0) $(this.el, '[data-pop]').innerHTML = ''; const f = this.nf++ % 4; if (f === 2 && this.mapa && this.plano) this.pinta(); if (f) return;
    const c = this.c, s = c.yo.sim, n = c.corredores.length; this.txt('[data-t]', reloj(c.t).slice(0, c.estado === 'corriendo' ? -1 : undefined)); this.txt('[data-cp]', `Control ${Math.min(c.yo.cp, c.cfg.track.checkpoints.length)}/${c.cfg.track.checkpoints.length}`); this.txt('[data-v]', String(Math.round(Math.abs(s.vel) * 3.6))); this.txt('[data-m]', s.vel < -0.5 ? 'R' : String(s.marcha));
    this.pon('pos', n > 1 ? `${c.yo.pos}/${n}` : '', (v) => { const [a, b] = v.split('/'); $(this.el, '[data-pos]').innerHTML = v ? `${a}<small>/${b}</small>` : ''; });
    const d = c.ventaja(); this.pon('dif', d === null ? '' : signo(Math.round(d), ' m'), (v) => { const e = $(this.el, '[data-dif]'); e.textContent = v; e.style.color = v.startsWith('+') ? 'var(--verde)' : 'var(--coral)'; });
    const r = Math.min(100, Math.round(s.rpm * 25) * 4); this.pon('rpm', String(r), (v) => { const e = $(this.el, '[data-rpm]'); e.style.transform = `scaleX(${+v / 100})`; e.classList.toggle('alto', +v > 88); }); this.txt('[data-reb]', c.rebufoOn ? 'Rebufo' : c.tPits > 0 ? 'Reparando en pits…' : s.dano.fuego && !s.dano.muerto ? '¡Fuego!' : c.contrario > 1.2 ? 'Vas al revés' : '');
    this.pon('est', String(c.estilo), (v) => { $(this.el, '[data-est]').classList.toggle('oculto', v === '0'); $(this.el, '[data-pts]').textContent = Number(v).toLocaleString('es-MX'); });
    const col = (k: number) => (k < 0.06 ? '#5fe08a' : k < 0.34 ? '#c8e05a' : k < 0.62 ? '#ffc13d' : '#ff4b45'); for (const z of this.zs) { const k = col(s.dano.zonas[z.dataset.z as 'frente']); this.pon('z' + z.dataset.z, k, (v) => z.setAttribute('fill', v)); } this.ws.forEach((w, i) => { const k = s.ponchadas[i] ? '#ff4b45' : col(Math.min(0.6, 1 - s.llantas[i])); this.pon('w' + i, k + s.ponchadas[i], () => { w.setAttribute('fill', k); w.setAttribute('stroke', s.ponchadas[i] ? '#fff' : '#160e22'); }); });
    this.pon('vida', String(Math.ceil(s.dano.vida)), (v) => { const e = $(this.el, '[data-vida]'); e.style.transform = `scaleX(${+v / 100})`; e.style.background = +v >= 65 ? '#5fe08a' : +v >= 35 ? '#ffc13d' : '#ff4b45'; $(this.el, '.vida').classList.toggle('arde', +v < 20); });
    this.pon('vol', String(s.volcado), (v) => $(this.el, '[data-vuelco]').classList.toggle('oculto', v !== 'true'));
  }
  private pinta() {
    const x = this.mapa!.getContext('2d')!, s = this.c.yo.sim, E = this.E, k = 1.15; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 208, 208); x.save(); x.beginPath(); x.moveTo(24, 0); x.lineTo(208, 0); x.lineTo(208, 184); x.lineTo(184, 208); x.lineTo(0, 208); x.lineTo(0, 24); x.clip(); x.fillStyle = 'rgba(22,14,34,.62)'; x.fillRect(0, 0, 208, 208);
    x.translate(104, 138); x.scale(k, k); x.rotate(s.yaw + Math.PI); const P = (a: number, b: number): [number, number] => [(a - s.x) * E, (b - s.z) * E]; x.drawImage(this.plano!, (-20 - s.x) * E, (-170 - s.z) * E); const tr = this.c.cfg.track, i = this.c.yo.cp; if (i < tr.checkpoints.length) { const m = tr.camino.en(tr.checkpoints[i] + (tr as unknown as { s0: number }).s0), [a, b] = P(m.x, m.z); x.fillStyle = '#ffb24a'; x.strokeStyle = '#160e22'; x.lineWidth = 2; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); x.stroke(); }
    for (const c of this.c.corredores) { if (c === this.c.yo) continue; const [a, b] = P(c.sim.x, c.sim.z); x.fillStyle = '#ff6a4d'; x.strokeStyle = '#160e22'; x.lineWidth = 2; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); x.stroke(); } x.restore(); x.fillStyle = '#160e22'; x.beginPath(); x.moveTo(104, 116); x.lineTo(122, 156); x.lineTo(104, 147); x.lineTo(86, 156); x.fill(); x.fillStyle = '#ffb24a'; x.beginPath(); x.moveTo(104, 122); x.lineTo(117, 151); x.lineTo(104, 143); x.lineTo(91, 151); x.fill();
  }
}
