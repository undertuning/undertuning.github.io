import type { Entrada } from '../game/input';
import { datos, guarda } from '../services/guardado';
import { $, h } from './dom';
import { Oleaje, type EstadoTurbo } from './oleaje';

export type Boton = 'iz' | 'de' | 'gas' | 'freno' | 'mano' | 'turbo' | 'corta' | 'fm' | 'gm';
export interface Puesto { x: number; y: number; e: number; on: boolean }
export type Mapa = Record<Boton, Puesto>;
export type Esquema = 'sencillo' | 'completo';
export type Orienta = 'h' | 'v';
export interface Mandos { esquema: Esquema; opaco: number; mapas: Partial<Record<Orienta, Mapa>> }

export const NOMBRE: Record<Boton, string> = { iz: 'Izquierda', de: 'Derecha', gas: 'Gas', freno: 'Freno', mano: 'Derrape', turbo: 'Turbo', corta: 'Soltar gas', fm: 'Freno + derrape', gm: 'Gas + derrape' };
const ORDEN: Boton[] = ['iz', 'de', 'gas', 'freno', 'mano', 'turbo', 'corta', 'fm', 'gm'];
/** Qué oprime cada botón. Los dobles existen para jugar con un solo dedo. */
const HACE: Record<Boton, (keyof Entrada['t'])[]> = { iz: ['izq'], de: ['der'], gas: ['gas'], freno: ['freno'], mano: ['mano'], turbo: ['turbo'], corta: ['corta'], fm: ['freno', 'mano'], gm: ['gas', 'mano'] };
/** Ancho y alto base, en fracción del lado corto de la pantalla. */
const MEDIDA: Record<Orienta, Record<Boton, [number, number]>> = {
  h: { iz: [0.25, 0.36], de: [0.25, 0.36], gas: [0.27, 0.5], freno: [0.25, 0.32], mano: [0.3, 0.36], turbo: [0.22, 0.22], corta: [0.2, 0.2], fm: [0.25, 0.25], gm: [0.25, 0.25] },
  v: { iz: [0.23, 0.33], de: [0.23, 0.33], gas: [0.235, 0.48], freno: [0.19, 0.31], mano: [0.25, 0.3], turbo: [0.19, 0.19], corta: [0.18, 0.18], fm: [0.21, 0.2], gm: [0.21, 0.2] },
};
const P = (x: number, y: number, on = true, e = 1): Puesto => ({ x, y, e, on });
const FABRICA: Record<Esquema, Record<Orienta, Mapa>> = {
  sencillo: {
    h: { iz: P(0.085, 0.76), de: P(0.208, 0.76), gas: P(0.92, 0.3, false), freno: P(0.782, 0.79), mano: P(0.912, 0.72, true, 1.12), turbo: P(0.925, 0.36), corta: P(0.79, 0.47), fm: P(0.67, 0.83, false), gm: P(0.67, 0.55, false) },
    v: { iz: P(0.135, 0.905), de: P(0.38, 0.905), gas: P(0.86, 0.62, false), freno: P(0.62, 0.905), mano: P(0.855, 0.887, true, 1.08), turbo: P(0.875, 0.735), corta: P(0.645, 0.765), fm: P(0.62, 0.76, false), gm: P(0.86, 0.72, false) },
  },
  completo: {
    h: { iz: P(0.085, 0.76), de: P(0.208, 0.76), gas: P(0.925, 0.7), freno: P(0.8, 0.79), mano: P(0.79, 0.455, true, 0.85), turbo: P(0.93, 0.3), corta: P(0.58, 0.56, false), fm: P(0.685, 0.56), gm: P(0.67, 0.55, false) },
    v: { iz: P(0.135, 0.905), de: P(0.38, 0.905), gas: P(0.865, 0.865), freno: P(0.64, 0.905), mano: P(0.64, 0.775, true, 0.76), turbo: P(0.87, 0.68, true, 0.95), corta: P(0.4, 0.74, false), fm: P(0.4, 0.74, false), gm: P(0.86, 0.68, false) },
  },
};
export const mandosBase = (): Mandos => ({ esquema: 'sencillo', opaco: 0.55, mapas: {} });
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
const CARA: Record<Boton, string> = { iz: FL(-1), de: FL(1), gas: con('<path stroke-width="3.4" d="M5 12l7-7 7 7M5 19l7-7 7 7"/>', 'Gas'), freno: con('<circle cx="12" cy="12" r="5.6"/><path d="M4.6 5.6a10 10 0 0 0 0 12.8M19.4 5.6a10 10 0 0 1 0 12.8M12 9.4v3M12 15h.01"/>', 'Freno'), mano: con('<path d="M7 21c-2-4 5-5 3-9s-5-4-3-9M15 21c-2-4 5-5 3-9s-5-4-3-9"/>', 'Derrape'), turbo: con('<path d="M13.5 2.5L5 13.5h6l-1.5 8L19 10h-6.2z" fill="currentColor"/>', 'Turbo') + '<canvas class="agua"></canvas>', corta: con('<path d="M12 21c4 0 6.5-2.6 6.5-6 0-4.5-4-6-4-11-3 1.5-4.5 4.5-4 7.5-1.5-.5-2-2-2-3C6.5 10 5.5 12.5 5.5 15c0 3.4 2.5 6 6.5 6z"/>', 'Soltar'), fm: 'Freno<br>+ derrape', gm: 'Gas<br>+ derrape' };

/** Botones en pantalla: un dedo puede oprimir varios y deslizarse de uno a otro. */
export class Controles {
  el = h('<div class="mandos solo-tactil"></div>'); private els = new Map<Boton, HTMLElement>(); cajas: Caja[] = []; private dedos = new Map<number, Boton[]>(); private quita: (() => void)[] = []; private agua: Oleaje | null = null;
  constructor(private ent: Entrada | null) {
    for (const b of ORDEN) { const e = h(`<button class="tc b-${b}" data-${b} data-b="${b}" aria-label="${NOMBRE[b]}">${CARA[b]}</button>`); this.els.set(b, e); this.el.append(e); }
    this.coloca(); const f = () => { this.dedos.clear(); this.aplica(); this.coloca(); }; addEventListener('resize', f); this.quita.push(() => removeEventListener('resize', f)); if (!ent) return;
    const mueve = (e: PointerEvent) => { e.preventDefault(); this.dedos.set(e.pointerId, toca(this.cajas, e.clientX, e.clientY)); this.aplica(); }, fin = (e: PointerEvent) => { if (this.dedos.delete(e.pointerId)) this.aplica(); };
    this.el.addEventListener('pointerdown', (e) => { try { this.el.setPointerCapture(e.pointerId); } catch { /* sintético */ } mueve(e); }); this.el.addEventListener('pointermove', (e) => { if (this.dedos.has(e.pointerId)) mueve(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.el.addEventListener(n, fin); this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private aplica() { if (!this.ent) return; const on = new Set([...this.dedos.values()].flat()), t = this.ent.t; t.izq = t.der = t.gas = t.freno = t.mano = t.turbo = t.corta = false; for (const b of on) for (const k of HACE[b]) t[k] = true; for (const [b, e] of this.els) e.classList.toggle('on', on.has(b)); }
  coloca(todos = false) {
    const o = orientacion(), m = mapaDe(o), W = innerWidth, H = innerHeight, l = Math.min(W, H, 520); this.cajas = []; this.el.style.setProperty('--op', String(mandos().opaco));
    for (const [b, e] of this.els) { const p = m[b], [w, a] = MEDIDA[o][b], bw = w * l * p.e, bh = a * l * p.e, x = Math.min(W - bw / 2 - 4, Math.max(bw / 2 + 4, p.x * W)), y = Math.min(H - bh / 2 - 4, Math.max(bh / 2 + 4, p.y * H)), v = p.on && !(b === 'gas' && datos.ajustes.autoGas); e.classList.toggle('oculto', !v && !todos); e.classList.toggle('apagado', !v); Object.assign(e.style, { width: `${bw}px`, height: `${bh}px`, left: `${x - bw / 2}px`, top: `${y - bh / 2}px`, fontSize: `${Math.max(12, Math.min(bw * (b === 'fm' || b === 'gm' ? 0.17 : b === 'mano' ? 0.185 : 0.2), 26))}px` }); if (v) this.cajas.push({ id: b, x0: x - bw / 2, x1: x + bw / 2, y0: y - bh / 2, y1: y + bh / 2 }); }
  }
  /** Cuánto lleva cargado el turbo, dibujado en su botón. */
  turbo(dt: number, k: number, e: EstadoTurbo, vaiven: number, parado: boolean) { const b = this.els.get('turbo')!; if (!this.cajas.some((c) => c.id === 'turbo') || !b.offsetParent) return; this.agua ??= new Oleaje($(b, '.agua') as unknown as HTMLCanvasElement, 90, 90, parado, true); this.agua.pinta(dt, k, e, vaiven); if (b.dataset.e !== e) b.dataset.e = e; }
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
