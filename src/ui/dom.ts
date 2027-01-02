/** Crea un elemento desde HTML propio (nunca con texto externo sin escapar). */
export function h<T extends HTMLElement = HTMLElement>(html: string): T { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T; }
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const $ = <T extends HTMLElement = HTMLElement>(r: ParentNode, q: string) => r.querySelector(q) as T;
export const reloj = (t: number) => { const ms = Math.max(0, Math.round(t * 1000)); return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };
export const signo = (d: number, u = '') => `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(u === ' m' ? 0 : 2)}${u}`;

/** Papelitos que caen al ganar: puro CSS, sin lienzo. */
export const confeti = (n = 44) => h(`<div class="confeti" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="left:${Math.random() * 100}%;--r:${Math.random()};--d:${(Math.random() * 1.6).toFixed(2)}s;background:${['#ffb24a', '#ff6a4d', '#35d9ee', '#ff4b8a', '#f6e9dc', '#a68bff'][i % 6]}"></i>`).join('')}</div>`);
