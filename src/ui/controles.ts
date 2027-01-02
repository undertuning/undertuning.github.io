import type { Entrada } from '../game/input';
import { datos, guarda } from '../services/guardado';
import { $, h } from './dom';
import { Oleaje, tonoDe, type EstadoTurbo } from './oleaje';

export type Boton = 'iz' | 'de' | 'gas' | 'freno' | 'mano' | 'turbo' | 'corta' | 'fm' | 'gm';
export interface Puesto { x: number; y: number; e: number; on: boolean }
export type Mapa = Record<Boton, Puesto>;
export type Esquema = 'sencillo' | 'completo';
export type Orienta = 'h' | 'v';
export interface Mandos { esquema: Esquema; opaco: number; mapas: Partial<Record<Orienta, Mapa>>; /** 2: acomodo con pedales de la 0.14. */ v?: 2 }

export const NOMBRE: Record<Boton, string> = { iz: 'Izquierda', de: 'Derecha', gas: 'Gas', freno: 'Freno', mano: 'Derrape', turbo: 'Nitro', corta: 'Soltar gas', fm: 'Freno + derrape', gm: 'Gas + derrape' };
const ORDEN: Boton[] = ['iz', 'de', 'gas', 'freno', 'mano', 'turbo', 'corta', 'fm', 'gm'];
/** Qué oprime cada botón. Los dobles existen para jugar con un solo dedo. */
const HACE: Record<Boton, (keyof Entrada['t'])[]> = { iz: ['izq'], de: ['der'], gas: ['gas'], freno: ['freno'], mano: ['mano'], turbo: ['turbo'], corta: ['corta'], fm: ['freno', 'mano'], gm: ['gas', 'mano'] };
/** Ancho y alto base, en fracción del lado corto de la pantalla. */
const MEDIDA: Record<Orienta, Record<Boton, [number, number]>> = {
  h: { iz: [0.25, 0.36], de: [0.25, 0.36], gas: [0.245, 0.47], freno: [0.27, 0.3], mano: [0.25, 0.25], turbo: [0.31, 0.118], corta: [0.2, 0.2], fm: [0.25, 0.25], gm: [0.25, 0.25] },
  v: { iz: [0.225, 0.32], de: [0.225, 0.32], gas: [0.23, 0.42], freno: [0.235, 0.27], mano: [0.215, 0.215], turbo: [0.36, 0.125], corta: [0.18, 0.18], fm: [0.21, 0.2], gm: [0.21, 0.2] },
};
const P = (x: number, y: number, on = true, e = 1): Puesto => ({ x, y, e, on });
/** De fábrica solo salen los seis básicos. Los demás existen, apagados, y se encienden en Ajustes. */
const FABRICA: Record<Esquema, Record<Orienta, Mapa>> = {
  completo: {
    h: { iz: P(0.082, 0.77), de: P(0.207, 0.77), gas: P(0.934, 0.735), freno: P(0.803, 0.825), mano: P(0.796, 0.53), turbo: P(0.934, 0.43), corta: P(0.68, 0.84, false), fm: P(0.68, 0.84, false), gm: P(0.68, 0.56, false) },
    v: { iz: P(0.135, 0.915), de: P(0.385, 0.915), gas: P(0.865, 0.885), freno: P(0.63, 0.925), mano: P(0.63, 0.775), turbo: P(0.81, 0.69), corta: P(0.38, 0.79, false), fm: P(0.38, 0.79, false), gm: P(0.14, 0.79, false) },
  },
  sencillo: {
    h: { iz: P(0.082, 0.77), de: P(0.207, 0.77), gas: P(0.934, 0.735, false), freno: P(0.803, 0.825), mano: P(0.928, 0.79, true, 1.16), turbo: P(0.868, 0.5), corta: P(0.68, 0.84, false), fm: P(0.68, 0.84, false), gm: P(0.68, 0.56, false) },
    v: { iz: P(0.135, 0.915), de: P(0.385, 0.915), gas: P(0.865, 0.885, false), freno: P(0.63, 0.925), mano: P(0.87, 0.915, true, 1.1), turbo: P(0.755, 0.79), corta: P(0.38, 0.79, false), fm: P(0.14, 0.79, false), gm: P(0.63, 0.7, false) },
  },
};
export const mandosBase = (): Mandos => ({ esquema: 'completo', opaco: 0.62, mapas: {}, v: 2 });
export const orientacion = (): Orienta => (innerWidth > innerHeight ? 'h' : 'v');
const mandos = (): Mandos => (datos.mandos ??= mandosBase());
export const mapaDe = (o: Orienta): Mapa => { const m = mandos(), f = FABRICA[m.esquema][o], g = m.mapas[o]; return g ? { ...f, ...g } : f; };
export function esquema(e: Esquema) { const m = mandos(); m.esquema = e; m.mapas = {}; datos.ajustes.autoGas = e === 'sencillo'; guarda(); }

export interface Caja { id: Boton; x0: number; y0: number; x1: number; y1: number }
/** Botones que toca un dedo. El margen hace que apoyar el pulgar entre dos vecinos oprima ambos. */
export function toca(cajas: Caja[], x: number, y: number, margen = 13): Boton[] {
  let r = cajas.filter((c) => x > c.x0 - margen && x < c.x1 + margen && y > c.y0 - margen && y < c.y1 + margen).map((c) => c.id);
  if (r.includes('iz') && r.includes('de')) { const d = (id: Boton) => { const c = cajas.find((q) => q.id === id)!; return Math.abs(x - (c.x0 + c.x1) / 2); }; const fuera = d('iz') < d('de') ? 'de' : 'iz'; r = r.filter((k) => k !== fuera); }
  if (r.includes('gas') && r.includes('freno')) r = r.filter((k) => k !== 'gas'); return r;
}
/** Flecha de dirección: dos galones de tubo de neón, el de la punta más vivo. */
const FL = (d: number) => `<svg class="galon" viewBox="0 0 80 96" aria-hidden="true"><g transform="${d > 0 ? '' : 'translate(80 0) scale(-1 1)'}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="g2" d="M17 25l21 23-21 23"/><path class="g1" d="M39 18l27 30-27 30"/><path class="g0" d="M39 18l27 30-27 30M17 25l21 23-21 23"/></g></svg>`;
/** Pedal de aluminio con gomas: el del gas es alto y angosto; el del freno, ancho y con la banda roja. */
const pedal = (k: string, w: number, a: number, gomas: string, c: string, t: string) => `<svg class="ped" viewBox="0 0 ${w} ${a}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="m-${k}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f4eef8"/><stop offset=".35" stop-color="#b9b0c6"/><stop offset=".62" stop-color="#8b829c"/><stop offset="1" stop-color="#d3cadf"/></linearGradient></defs><rect x="2" y="2" width="${w - 4}" height="${a - 4}" rx="13" fill="#120b1e" fill-opacity=".85"/><rect x="5" y="4" width="${w - 10}" height="${a - 12}" rx="11" fill="url(#m-${k})"/><rect x="8.500" y="7.500" width="${w - 17}" height="${a - 19}" rx="8" fill="none" stroke="${c}" stroke-width="2.400"/>${gomas}</svg><span>${t}</span>`;
const GOMA = (x: number, y: number, w: number, a: number) => `<rect x="${x}" y="${y}" width="${w}" height="${a}" rx="${Math.min(w, a) / 2}" fill="#1a1226"/><rect x="${x + 1}" y="${y + 0.8}" width="${w - 2}" height="${a * 0.3}" rx="1" fill="#fff" fill-opacity=".14"/>`;
const GAS = pedal('gas', 92, 176, Array.from({ length: 6 }, (_, i) => GOMA(19, 20 + i * 18, 54, 9.5)).join(''), '#ffb24a', 'Gas'), FRENO = pedal('fre', 104, 116, Array.from({ length: 4 }, (_, i) => GOMA(20 + i * 17, 20, 10.5, 46)).join(''), '#ff4b55', 'Freno');
/** Coche de lado, atravesado, con las dos marcas de llanta que deja. */
const DERRAPE = '<svg viewBox="0 0 60 44" aria-hidden="true"><path d="M3 41C7 27 17 21 28 20.500M14 42.500C18 33 26 29.500 35 29" fill="none" stroke="currentColor" stroke-width="4.600" stroke-linecap="round" opacity=".62"/><path d="M4 30C7 22 12 18 18 16M1.500 24C4 18.500 7.500 15.500 11 14" fill="none" stroke="var(--cian)" stroke-width="2.200" stroke-linecap="round"/><g transform="translate(38 17) rotate(24) scale(1.18)"><path d="M-12-10.500h6M-12 10.500h6M6-10.500h6M6 10.500h6" stroke="#0e0818" stroke-width="4.200" stroke-linecap="round"/><path d="M-16-5.500c.3-2.600 1.700-3.800 4.400-4.200 7.400-1 15.700-1 22 .3 4.600 1 6.600 4 6.600 9.400s-2 8.400-6.600 9.400c-6.300 1.300-14.600 1.300-22 .3-2.700-.400-4.100-1.600-4.400-4.200-.3-3.600-.3-7.400 0-11z" fill="currentColor"/><path d="M4.500-7.300c3 4 3 10.600 0 14.600l-4.700-1.800c1.800-3.300 1.800-7.700 0-11zM-9-6.800l4 1.600c-1 3.200-1 7.200 0 10.400l-4 1.600c-1.500-4-1.500-9.600 0-13.600z" fill="#1a1030"/><path d="M-5.500-8.100l7.500-.200-2 2h-4.200zM-5.500 8.100l7.500.2-2-2h-4.200z" fill="#1a1030"/><path d="M14.800-5.400v3M14.800 2.400v3" stroke="#ffb24a" stroke-width="2.200" stroke-linecap="round"/><path d="M-15-5v3.400M-15 1.600V5" stroke="#ff3b4e" stroke-width="1.800" stroke-linecap="round"/></g></svg>';
/** Botella de nitro acostada, chaparra: cuello con válvula y manguera, cintas de metal y una mirilla por donde se ve el líquido, del color de tu llama. */
const TANQUE = `<canvas class="agua"></canvas><svg class="tanque" viewBox="0 0 210 80" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="tq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f2ff"/><stop offset=".16" stop-color="#a79dbb"/><stop offset=".5" stop-color="#4b4262"/><stop offset=".84" stop-color="#241b38"/><stop offset="1" stop-color="#6c6184"/></linearGradient><linearGradient id="tc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2d5c"/><stop offset=".2" stop-color="#7a66ad"/><stop offset=".42" stop-color="#31254f"/><stop offset="1" stop-color="#120a20"/></linearGradient><linearGradient id="tv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".3" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient></defs>
<path fill-rule="evenodd" d="M30 32C34 14 44 6 60 6h112c20 0 34 14 34 34s-14 34-34 34H60C44 74 34 66 30 48zM66 21c-8 0-12 6-12 19s4 19 12 19h98c10 0 16-7 16-19s-6-19-16-19z" fill="url(#tc)" stroke="#0e0719" stroke-width="2.500"/><path d="M66 21h98c10 0 16 7 16 19s-6 19-16 19H66c-8 0-12-6-12-19s4-19 12-19z" fill="url(#tv)" stroke="#e9e2f5" stroke-opacity=".75" stroke-width="2"/>
<path d="M84 5h10v70H84zM142 5h10v70h-10z" fill="url(#tq)" stroke="#0e0719" stroke-width="1.200"/><circle cx="89" cy="12" r="2.400" fill="#150d24"/><circle cx="89" cy="68" r="2.400" fill="#150d24"/><circle cx="147" cy="12" r="2.400" fill="#150d24"/><circle cx="147" cy="68" r="2.400" fill="#150d24"/>
<path d="M14 30h18v20H14z" fill="url(#tq)" stroke="#0e0719" stroke-width="1.500"/><path d="M4 22h10v36H4z" fill="#d8a13a" stroke="#0e0719" stroke-width="1.500"/><path d="M6 26h2.500v28H6z" fill="#ffe2a0"/><path d="M20 30V16c0-7 6-10 14-10h8" fill="none" stroke="#2a2038" stroke-width="6.500"/><path d="M20 30V16c0-7 6-10 14-10h8" fill="none" stroke="#b9afc9" stroke-width="3.600" stroke-dasharray="2.600 1.700"/>
<path d="M62 11h106c10 0 18 4 23 10" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.400" stroke-linecap="round"/><circle class="foco" cx="194" cy="40" r="4.600" fill="#2b2040" stroke="#0e0719" stroke-width="1.500"/></svg><span>N<sub>2</sub>O</span>`;
const MARCAS = '<path d="M6 50c3-13 12-20 24-21M18 53c3-9 11-14 21-15" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 3.500" opacity=".6"/>';
/** Disco con caliper sobre las marcas de llanta: frenar y cruzarlo con un solo dedo. */
const FREMANO = `<svg viewBox="0 0 64 56" aria-hidden="true">${MARCAS}<circle cx="40" cy="22" r="18.500" fill="#cfc6de"/><circle cx="40" cy="22" r="18.500" fill="none" stroke="#1a1030" stroke-width="2"/>${Array.from({ length: 12 }, (_, i) => { const a = i * 0.5236; return `<circle cx="${(40 + Math.cos(a) * 13.6).toFixed(1)}" cy="${(22 + Math.sin(a) * 13.6).toFixed(1)}" r="1.500" fill="#1a1030"/>`; }).join('')}<circle cx="40" cy="22" r="7.600" fill="#1a1030"/><circle cx="40" cy="22" r="3" fill="#cfc6de"/><path d="M43 1.500a21 21 0 0 1 17.800 17l-9.300 2.200a11.500 11.500 0 0 0-9.800-9.400z" fill="#ff4b55" stroke="#1a1030" stroke-width="2"/></svg>`;
/** Pedal a fondo sobre las marcas: gas y derrape juntos. */
const GASMANO = `<svg viewBox="0 0 64 56" aria-hidden="true">${MARCAS}<g transform="rotate(12 42 22)"><rect x="30" y="2" width="24" height="39" rx="6" fill="#cfc6de" stroke="#1a1030" stroke-width="2"/><path d="M35 9h14M35 16h14M35 23h14M35 30h14" stroke="#1a1030" stroke-width="3.400" stroke-linecap="round"/></g><path d="M8 20l6-7 6 7M8 11l6-7 6 7" fill="none" stroke="#ffb24a" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/** Salida del escape tronando: soltar el gas para que avise. */
const SUELTA = '<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M2 20h17l6 4v14l-6 4H2z" fill="#cfc6de" stroke="#1a1030" stroke-width="2"/><ellipse cx="25" cy="31" rx="3.400" ry="8" fill="#1a1030"/><path d="M29 31c4-12 12-14 18-22-1 7 3 8 7 4-2 6 3 8 8 9-6 2-6 6-2 11-7-2-9 1-9 7-4-5-8-4-11 1-1-6-6-7-11-10z" fill="#ff7a3c"/><path d="M33 31c4-7 9-8 13-12 0 5 3 6 6 6-4 2-4 5-3 8-4-1-7 1-8 4-2-3-5-4-8-6z" fill="#ffe08a"/></svg>';
const CARA: Record<Boton, string> = { iz: FL(-1), de: FL(1), gas: GAS, freno: FRENO, mano: `${DERRAPE}<span>Derrape</span>`, turbo: TANQUE, corta: `${SUELTA}<span>Soltar</span>`, fm: `${FREMANO}<span>Freno + derrape</span>`, gm: `${GASMANO}<span>Gas + derrape</span>` };

/** Botones en pantalla: un dedo puede oprimir varios y deslizarse de uno a otro. */
export class Controles {
  el = h('<div class="mandos solo-tactil"></div>'); private els = new Map<Boton, HTMLElement>(); cajas: Caja[] = []; private dedos = new Map<number, Boton[]>(); private quita: (() => void)[] = []; private agua: Oleaje | null = null;
  constructor(private ent: Entrada | null, private tono = tonoDe('#35d9ee')) {
    for (const b of ORDEN) { const e = h(`<button class="tc b-${b}" data-${b} data-b="${b}" aria-label="${NOMBRE[b]}">${CARA[b]}</button>`); this.els.set(b, e); this.el.append(e); }
    this.el.style.setProperty('--nitro', this.tono.listo[2]); this.coloca(); const f = () => { this.dedos.clear(); this.aplica(); this.coloca(); }; addEventListener('resize', f); this.quita.push(() => removeEventListener('resize', f)); if (!ent) return;
    const mueve = (e: PointerEvent) => { e.preventDefault(); this.dedos.set(e.pointerId, toca(this.cajas, e.clientX, e.clientY)); this.aplica(); }, fin = (e: PointerEvent) => { if (this.dedos.delete(e.pointerId)) this.aplica(); };
    this.el.addEventListener('pointerdown', (e) => { try { this.el.setPointerCapture(e.pointerId); } catch { /* sintético */ } mueve(e); }); this.el.addEventListener('pointermove', (e) => { if (this.dedos.has(e.pointerId)) mueve(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.el.addEventListener(n, fin); this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private aplica() { if (!this.ent) return; const on = new Set([...this.dedos.values()].flat()), t = this.ent.t; t.izq = t.der = t.gas = t.freno = t.mano = t.turbo = t.corta = false; for (const b of on) for (const k of HACE[b]) t[k] = true; for (const [b, e] of this.els) e.classList.toggle('on', on.has(b)); }
  coloca(todos = false) {
    const o = orientacion(), m = mapaDe(o), W = innerWidth, H = innerHeight, l = o === 'h' ? Math.min(H, W * 0.465, 520) : Math.min(W, H, 520); this.cajas = []; this.el.style.setProperty('--op', String(mandos().opaco));
    for (const [b, e] of this.els) { const p = m[b], [w, a] = MEDIDA[o][b], bw = w * l * p.e, bh = a * l * p.e, x = Math.min(W - bw / 2 - 4, Math.max(bw / 2 + 4, p.x * W)), y = Math.min(H - bh / 2 - 4, Math.max(bh / 2 + 4, p.y * H)), v = p.on && !(b === 'gas' && datos.ajustes.autoGas); e.classList.toggle('oculto', !v && !todos); e.classList.toggle('apagado', !v); Object.assign(e.style, { width: `${bw}px`, height: `${bh}px`, left: `${x - bw / 2}px`, top: `${y - bh / 2}px`, fontSize: `${Math.max(12, Math.min(bw * (b === 'fm' || b === 'gm' ? 0.125 : b === 'mano' ? 0.19 : b === 'turbo' ? 0.14 : 0.21), 26))}px` }); if (v) this.cajas.push({ id: b, x0: x - bw / 2, x1: x + bw / 2, y0: y - bh / 2, y1: y + bh / 2 }); }
  }
  /** Cuánto lleva cargado el turbo, dibujado en su botón. */
  turbo(dt: number, k: number, e: EstadoTurbo, vaiven: number, parado: boolean) { const b = this.els.get('turbo')!; if (!this.cajas.some((c) => c.id === 'turbo') || !b.offsetParent) return; this.agua ??= new Oleaje($(b, '.agua') as unknown as HTMLCanvasElement, 130, 54, parado, false, this.tono); this.agua.pinta(dt, k, e, vaiven); if (b.dataset.e !== e) b.dataset.e = e; }
  dispose() { for (const q of this.quita) q(); this.el.remove(); }
}

/** Pantalla para acomodar los botones: arrastrar, cambiar tamaño, encender, voltear. Guarda una posición por orientación. */
export function editor(padre: HTMLElement, alCerrar: () => void) {
  const c = new Controles(null); c.el.classList.remove('solo-tactil'); c.el.classList.add('edita'); let sel: Boton = 'mano';
  const mio = (): Mapa => { const o = orientacion(), m = mandos(); return (m.mapas[o] ??= structuredClone(mapaDe(o))); };
  const e = h(`<div class="editor" role="dialog" aria-label="Acomodar botones"><div class="panel"><div class="fila"><h3 data-n></h3><button class="btn pri" data-ok>Listo</button></div>
    <label>Tamaño <input type="range" min="0.6" max="1.8" step="0.02" data-e></label><label>Visibilidad <input type="range" min="0.15" max="1" step="0.05" data-op></label>
    <div class="fila chicos"><button class="btn" data-ver></button><button class="btn" data-esp>Voltear lados</button><button class="btn" data-rei>Restablecer</button></div>
    <p class="tenue">Arrastra los botones. Donde se empalman, un solo dedo oprime los dos.</p></div></div>`); e.prepend(c.el); padre.append(e);
  const I = (q: string) => $(e, q) as unknown as HTMLInputElement, pinta = () => { c.coloca(true); const p = mapaDe(orientacion())[sel]; $(e, '[data-n]').textContent = NOMBRE[sel]; I('[data-e]').value = String(p.e); I('[data-op]').value = String(mandos().opaco); $(e, '[data-ver]').textContent = p.on && !(sel === 'gas' && datos.ajustes.autoGas) ? 'Ocultar' : 'Mostrar'; c.el.querySelectorAll<HTMLElement>('.tc').forEach((b) => b.classList.toggle('sel', b.dataset.b === sel)); };
  let ag: { id: number; dx: number; dy: number } | null = null; c.el.addEventListener('pointerdown', (ev) => { const b = (ev.target as HTMLElement).closest<HTMLElement>('.tc'); if (!b) return; ev.preventDefault(); sel = b.dataset.b as Boton; const r = b.getBoundingClientRect(); ag = { id: ev.pointerId, dx: ev.clientX - r.left - r.width / 2, dy: ev.clientY - r.top - r.height / 2 }; try { c.el.setPointerCapture(ev.pointerId); } catch { /* sintético */ } pinta(); });
  c.el.addEventListener('pointermove', (ev) => { if (!ag || ag.id !== ev.pointerId) return; const p = mio()[sel]; p.x = Math.min(1, Math.max(0, (ev.clientX - ag.dx) / innerWidth)); p.y = Math.min(1, Math.max(0, (ev.clientY - ag.dy) / innerHeight)); pinta(); }); for (const n of ['pointerup', 'pointercancel'] as const) c.el.addEventListener(n, () => { ag = null; guarda(); });
  I('[data-e]').oninput = () => { mio()[sel].e = +I('[data-e]').value; pinta(); }; I('[data-op]').oninput = () => { mandos().opaco = +I('[data-op]').value; pinta(); };
  $(e, '[data-ver]').onclick = () => { const p = mio()[sel]; if (sel === 'gas' && datos.ajustes.autoGas) { datos.ajustes.autoGas = false; p.on = true; } else p.on = !p.on; if (sel === 'gas' && !p.on) datos.ajustes.autoGas = true; pinta(); }; $(e, '[data-esp]').onclick = () => { for (const p of Object.values(mio())) p.x = 1 - p.x; const m = mio(); [m.iz.x, m.de.x] = [Math.min(m.iz.x, m.de.x), Math.max(m.iz.x, m.de.x)]; pinta(); }; $(e, '[data-rei]').onclick = () => { delete mandos().mapas[orientacion()]; datos.ajustes.autoGas = mandos().esquema === 'sencillo'; pinta(); };
  const gira = () => pinta(); addEventListener('resize', gira); $(e, '[data-ok]').onclick = () => { guarda(); removeEventListener('resize', gira); c.dispose(); e.remove(); alCerrar(); }; pinta();
}

/** ¿Conviene sugerir girar el teléfono? */
export const convieneGirar = () => matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth;
/** Pantalla completa y bloqueo en horizontal. Android lo permite; iPhone no deja y hay que girarlo a mano. */
export async function gira(): Promise<boolean> { try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape'); await new Promise((ok) => setTimeout(ok, 350)); return innerWidth > innerHeight; } catch { return false; } }
export const puedeGirar = () => !!document.documentElement.requestFullscreen && !!(screen.orientation as unknown as { lock?: unknown } | undefined)?.lock;
