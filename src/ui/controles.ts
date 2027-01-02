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
  h: { iz: [0.25, 0.36], de: [0.25, 0.36], gas: [0.245, 0.47], freno: [0.27, 0.3], mano: [0.25, 0.25], turbo: [0.39, 0.18], corta: [0.2, 0.2], fm: [0.25, 0.25], gm: [0.25, 0.25] },
  v: { iz: [0.225, 0.32], de: [0.225, 0.32], gas: [0.23, 0.42], freno: [0.235, 0.27], mano: [0.215, 0.215], turbo: [0.45, 0.17], corta: [0.18, 0.18], fm: [0.21, 0.2], gm: [0.21, 0.2] },
};
const P = (x: number, y: number, on = true, e = 1): Puesto => ({ x, y, e, on });
/** De fábrica solo salen los seis básicos. Los demás existen, apagados, y se encienden en Ajustes. */
const FABRICA: Record<Esquema, Record<Orienta, Mapa>> = {
  completo: {
    h: { iz: P(0.082, 0.77), de: P(0.207, 0.77), gas: P(0.934, 0.735), freno: P(0.803, 0.825), mano: P(0.803, 0.53), turbo: P(0.9, 0.325), corta: P(0.68, 0.84, false), fm: P(0.68, 0.84, false), gm: P(0.68, 0.56, false) },
    v: { iz: P(0.135, 0.915), de: P(0.385, 0.915), gas: P(0.865, 0.885), freno: P(0.63, 0.925), mano: P(0.63, 0.775), turbo: P(0.755, 0.668), corta: P(0.38, 0.79, false), fm: P(0.38, 0.79, false), gm: P(0.14, 0.79, false) },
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
const S2 = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const FL = (d: number) => S2(`<path stroke-width="3.6" d="${d > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}"/>`), con = (d: string, t: string) => `${S2(d)}<span>${t}</span>`;
/** Pedal de aluminio con gomas: el del gas es alto y angosto; el del freno, ancho y con la banda roja. */
const pedal = (k: string, w: number, a: number, gomas: string, c: string, t: string) => `<svg class="ped" viewBox="0 0 ${w} ${a}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="m-${k}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f4eef8"/><stop offset=".35" stop-color="#b9b0c6"/><stop offset=".62" stop-color="#8b829c"/><stop offset="1" stop-color="#d3cadf"/></linearGradient></defs><rect x="2" y="2" width="${w - 4}" height="${a - 4}" rx="13" fill="#120b1e" fill-opacity=".85"/><rect x="5" y="4" width="${w - 10}" height="${a - 12}" rx="11" fill="url(#m-${k})"/><rect x="8.500" y="7.500" width="${w - 17}" height="${a - 19}" rx="8" fill="none" stroke="${c}" stroke-width="2.400"/>${gomas}</svg><span>${t}</span>`;
const GOMA = (x: number, y: number, w: number, a: number) => `<rect x="${x}" y="${y}" width="${w}" height="${a}" rx="${Math.min(w, a) / 2}" fill="#1a1226"/><rect x="${x + 1}" y="${y + 0.8}" width="${w - 2}" height="${a * 0.3}" rx="1" fill="#fff" fill-opacity=".14"/>`;
const GAS = pedal('gas', 92, 176, Array.from({ length: 6 }, (_, i) => GOMA(19, 20 + i * 18, 54, 9.5)).join(''), '#ffb24a', 'Gas'), FRENO = pedal('fre', 104, 116, Array.from({ length: 4 }, (_, i) => GOMA(20 + i * 17, 20, 10.5, 46)).join(''), '#ff4b55', 'Freno');
/** Coche de lado, atravesado, con las dos marcas de llanta que deja. */
const DERRAPE = '<svg viewBox="0 0 60 44" aria-hidden="true"><path d="M3 41C7 27 17 21 28 20.500M14 42.500C18 33 26 29.500 35 29" fill="none" stroke="currentColor" stroke-width="4.600" stroke-linecap="round" opacity=".62"/><path d="M4 30C7 22 12 18 18 16M1.500 24C4 18.500 7.500 15.500 11 14" fill="none" stroke="var(--cian)" stroke-width="2.200" stroke-linecap="round"/><g transform="translate(38 17) rotate(24) scale(1.18)"><path d="M-12-10.500h6M-12 10.500h6M6-10.500h6M6 10.500h6" stroke="#0e0818" stroke-width="4.200" stroke-linecap="round"/><path d="M-16-5.500c.3-2.600 1.700-3.800 4.400-4.200 7.400-1 15.700-1 22 .3 4.600 1 6.600 4 6.600 9.400s-2 8.400-6.600 9.400c-6.300 1.300-14.600 1.300-22 .3-2.700-.400-4.100-1.600-4.400-4.200-.3-3.600-.3-7.400 0-11z" fill="currentColor"/><path d="M4.500-7.300c3 4 3 10.600 0 14.600l-4.700-1.800c1.800-3.300 1.800-7.700 0-11zM-9-6.800l4 1.600c-1 3.200-1 7.200 0 10.400l-4 1.600c-1.500-4-1.500-9.600 0-13.600z" fill="#1a1030"/><path d="M-5.500-8.100l7.500-.200-2 2h-4.200zM-5.500 8.100l7.500.2-2-2h-4.200z" fill="#1a1030"/><path d="M14.800-5.400v3M14.800 2.400v3" stroke="#ffb24a" stroke-width="2.200" stroke-linecap="round"/><path d="M-15-5v3.400M-15 1.600V5" stroke="#ff3b4e" stroke-width="1.800" stroke-linecap="round"/></g></svg>';
/** Tanque de nitro acostado: el líquido va en un lienzo detrás de la mirilla y toma el color de tu llama de escape. */
const TANQUE = '<canvas class="agua"></canvas><svg class="tanque" viewBox="0 0 164 70" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="tq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".18" stop-color="#c9c0d6"/><stop offset=".55" stop-color="#6f6683"/><stop offset="1" stop-color="#2f2740"/></linearGradient><linearGradient id="tv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".26" stop-color="#fff" stop-opacity=".08"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs><path d="M2 26h9v-7c0-2 1.300-3 3-3h5v38h-5c-1.700 0-3-1-3-3v-7H2z" fill="url(#tq)"/><path d="M19 23h8v24h-8z" fill="#3a3150"/><path d="M26 27c4-15 11-22 24-22h94c11 0 18 11 18 30s-7 30-18 30H50c-13 0-20-7-24-22z" fill="url(#tv)" stroke="url(#tq)" stroke-width="3.600"/><path d="M52 4.500h9v61h-9zM137 4.500h9v61h-9z" fill="url(#tq)"/><circle cx="56.500" cy="35" r="1.900" fill="#1a1226"/><circle cx="141.500" cy="35" r="1.900" fill="#1a1226"/></svg><span>N<sub>2</sub>O</span>';
const CARA: Record<Boton, string> = { iz: FL(-1), de: FL(1), gas: GAS, freno: FRENO, mano: `${DERRAPE}<span>Derrape</span>`, turbo: TANQUE, corta: con('<path d="M12 21c4 0 6.5-2.6 6.5-6 0-4.5-4-6-4-11-3 1.5-4.5 4.5-4 7.5-1.5-.5-2-2-2-3C6.5 10 5.5 12.5 5.5 15c0 3.4 2.5 6 6.5 6z"/>', 'Soltar'), fm: 'Freno<br>+ derrape', gm: 'Gas<br>+ derrape' };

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
    for (const [b, e] of this.els) { const p = m[b], [w, a] = MEDIDA[o][b], bw = w * l * p.e, bh = a * l * p.e, x = Math.min(W - bw / 2 - 4, Math.max(bw / 2 + 4, p.x * W)), y = Math.min(H - bh / 2 - 4, Math.max(bh / 2 + 4, p.y * H)), v = p.on && !(b === 'gas' && datos.ajustes.autoGas); e.classList.toggle('oculto', !v && !todos); e.classList.toggle('apagado', !v); Object.assign(e.style, { width: `${bw}px`, height: `${bh}px`, left: `${x - bw / 2}px`, top: `${y - bh / 2}px`, fontSize: `${Math.max(12, Math.min(bw * (b === 'fm' || b === 'gm' ? 0.17 : b === 'mano' ? 0.19 : b === 'turbo' ? 0.14 : 0.21), 26))}px` }); if (v) this.cajas.push({ id: b, x0: x - bw / 2, x1: x + bw / 2, y0: y - bh / 2, y1: y + bh / 2 }); }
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
