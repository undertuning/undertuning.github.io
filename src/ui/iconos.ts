import type { Pieza } from '../tuning/catalog';

/** Íconos y miniaturas dibujados como SVG: se ven nítidos en cualquier pantalla y no se descargan. */
const S = (b: string, v = 24) => `<svg viewBox="0 0 ${v} ${v}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${b}</svg>`;
const RAYOS = (n: number, r0: number, r1: number, c = 12) => Array.from({ length: n }, (_, k) => { const a = (k / n) * 6.2832 - 1.5708; return `M${(c + Math.cos(a) * r0).toFixed(1)} ${(c + Math.sin(a) * r0).toFixed(1)}L${(c + Math.cos(a) * r1).toFixed(1)} ${(c + Math.sin(a) * r1).toFixed(1)}`; }).join('');
export const ICONO: Record<string, string> = {
  coche: S('<path d="M2.5 15.5v-3l3-1 3-4.2h6.6l3.4 4 3 1v3.2H19M8.6 15.5h6.6M2.5 15.5h2.4"/><circle cx="6.8" cy="16" r="1.9"/><circle cx="17" cy="16" r="1.9"/><path d="M12 7.6v4"/>'),
  rin: S(`<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.6"/><circle cx="12" cy="12" r="1.5"/><path d="${RAYOS(5, 1.8, 6.4)}"/>`),
  motor: S('<path d="M7 8h8l2.5 2.5H20v6h-2.5L15 19H8l-2-2H4v-7h1.5zM9 8V5M13 8V5M7.5 5h7M2 11v4M22 11v4"/><path d="M11.8 10.5l-2 3h3l-1.6 2.7"/>'),
  kit: S('<path d="M2.5 6.5h13M4.5 6.5v4M13 6.5v4M2.5 10.5h13l4 3.5 2 .5v3.5H18"/><path d="M5 18h9"/><path d="M19 7v-3M17.5 5.5h3"/>'),
  pintura: S('<path d="M8 10h7v11H8zM9.5 10V7.5h4V10M10.5 7.5V5h2v2.5"/><path d="M8 14h7"/><path d="M16.5 5h.1M19 3.6h.1M19 6.4h.1M21.4 5h.1"/>'),
  luz: S('<path d="M9.5 6C5 6 3 9 3 12s2 6 6.5 6c1.6 0 2.5-2.6 2.5-6s-.9-6-2.5-6z"/><path d="M15.5 8.5l5.5-1.2M15.8 12H21M15.5 15.5l5.5 1.2"/>'),
  detalle: S('<rect x="2.5" y="7" width="19" height="10" rx="1.6"/><path d="M6 14.2v-4.4l2.2 2.8 2.2-2.8v4.4M13.4 9.8h4.2l-3.6 4.4h3.8"/>'),
  carrera: S('<path d="M5 21V4M5 4.5c4-2.4 7 2.4 14 0v9c-7 2.4-10-2.4-14 0"/><path d="M9.6 3.9v9.2M14.4 5.2v9.2M5 9c4-2.4 7 2.4 14 0"/>'),
  versus: S('<path d="M3 5l4.5 11L12 5M20.5 7.5C19 5 14.5 5.4 14.5 8.3c0 3.4 6.3 2 6.3 5.4 0 3-5 3.3-6.6.6"/>'),
  meet: S('<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.4"/><path d="M2.5 19c0-4 2.4-6 5.5-6s5.5 2 5.5 6M15 13.6c3.6-.6 6.5 1.4 6.5 5.4"/>'),
  trofeo: S('<path d="M7 4h10v5.5a5 5 0 0 1-10 0zM7 6H3.5c0 3 1.2 4.6 3.8 5M17 6h3.5c0 3-1.2 4.6-3.8 5M12 14.5V18M8 20.5h8M9.5 18h5"/>'),
  ajustes: S(`<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2.2"/><path d="${RAYOS(8, 6.4, 9.4)}"/>`),
  tienda: S('<path d="M4.5 8h15l-1.2 12.5H5.7zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/>'),
  llave: S('<path d="M14.5 6.5a4.6 4.6 0 0 1 6-1.9l-3 3 .4 2.5 2.5.4 1.9-1.9M14.5 6.5a4.6 4.6 0 0 0 .3 4.3L5.3 20.3a1.9 1.9 0 0 1-2.7-2.7l9.5-9.5"/>'),
  fuego: S('<path d="M12 2.5c.6 3.6 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.3 1.2-3.7 2.2-4.9.4 1.5 1 2.2 1.9 2.6-.3-3.5.2-6.4 1.4-8.7z"/>'),
  medida: S('<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2.1" fill="currentColor"/><circle cx="15" cy="12" r="2.1" fill="currentColor"/><circle cx="7" cy="17" r="2.1" fill="currentColor"/>'),
  nota: S('<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
};

/** Rin de frente con el mismo número de brazos que el modelo 3D. */
function rin(f: string, col: string, diam = 0.72): string {
  const R = 26, r = R * diam, C = (q: number, a: number) => `${(30 + Math.cos(a) * q).toFixed(1)} ${(30 + Math.sin(a) * q).toFixed(1)}`, brazo = (a: number, w0: number, w1: number, r0: number, r1: number) => `M${C(r0, a - w0 / r0)}L${C(r1, a - w1 / r1)}L${C(r1, a + w1 / r1)}L${C(r0, a + w0 / r0)}Z`, N = (n: number, g: (a: number) => string) => Array.from({ length: n }, (_, k) => g((k / n) * 6.2832 - 1.5708)).join(''), t = r - 1;
  const D: Record<string, string> = { seis: N(6, (a) => brazo(a, 2.6, 2.2, 4, t)), cinco: N(5, (a) => brazo(a - 0.13, 1.2, 1.5, 4, t) + brazo(a + 0.13, 1.2, 1.5, 4, t)), malla: N(10, (a) => brazo(a, 1, 1, 4, t)), turbo: N(12, (a) => `M${C(4, a)}L${C(t, a + 0.2)}L${C(t, a + 0.5)}L${C(4, a + 0.36)}Z`), siete: N(7, (a) => brazo(a, 1.6, 1.1, 4, t)), estrella: N(5, (a) => brazo(a, 1.8, 1.6, 4, t * 0.55) + brazo(a - 0.17, 1.1, 1.1, t * 0.5, t) + brazo(a + 0.17, 1.1, 1.1, t * 0.5, t)), hondo: N(5, (a) => brazo(a, 2.8, 2.4, 4, t * 0.72)), rally: N(9, (a) => brazo(a, 1.9, 4.4, 4, t)), fabrica: N(8, (a) => brazo(a, 1.5, 1.8, 4, t)) };
  return `<circle cx="30" cy="30" r="${R}" fill="#0f0c14" stroke="#4a4256" stroke-width="1.5"/><circle cx="30" cy="30" r="${r}" fill="#2a2433" stroke="${col}" stroke-width="2.4"/>${f === 'hondo' ? `<circle cx="30" cy="30" r="${r * 0.74}" fill="#1b1623" stroke="${col}" stroke-width="1.6"/>` : ''}<path d="${D[f] ?? D.seis}" fill="${col}"/><circle cx="30" cy="30" r="4.4" fill="${col}" stroke="#1b1623" stroke-width="1"/>`;
}
const V = (b: string) => `<svg viewBox="0 0 60 60" aria-hidden="true">${b}</svg>`;
const G = 'fill="#8d8298"', O = 'fill="#ffb24a"', N0 = 'fill="#3b3148"';
/** Mancha de aerosol para colores. */
const mancha = (c: string, c2 = c) => V(`<defs><linearGradient id="m${(c + c2).replace(/#/g, '')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><path d="M29 7c9-2 17 3 20 11s1 16-3 21c-3 4-3 3-3 9 0 3-4 3-4 0v-5c-2 1-4 2-7 2v8c0 3-5 3-5 0v-9C17 42 9 36 9 26S18 9 29 7z" fill="url(#m${(c + c2).replace(/#/g, '')})" stroke="rgba(255,255,255,.28)" stroke-width="1.5"/><path d="M17 23c1-5 5-9 10-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/><circle cx="52" cy="11" r="2" fill="${c}"/><circle cx="8" cy="45" r="2.4" fill="${c2}"/>`);
const LADO = 'M4 38l1-9 10-3 10-9h16l10 9 6 2v9l-3 2H7z', FRENTE = 'M8 40l3-13 6-8h26l6 8 3 13-4 5H12z';
const lado = (x: string) => V(`<path d="${LADO}" ${N0}/><circle cx="16" cy="40" r="6" fill="#0f0c14" stroke="#8d8298" stroke-width="2"/><circle cx="46" cy="40" r="6" fill="#0f0c14" stroke="#8d8298" stroke-width="2"/>${x}`), frente = (x: string) => V(`<path d="${FRENTE}" ${N0}/>${x}`);
/** Miniatura de cada pieza. */
export function miniatura(p: Pieza, colRin: string): string {
  const f = p.forma ?? '', c = p.color ?? '#8d8298';
  switch (p.slot) {
    case 'carroceria': return `<img src="./autos/mini-${p.modelo ?? f}.webp" alt="" loading="lazy" decoding="async">`;
    case 'rines': return V(rin(f, colRin)); case 'colorRines': return V(rin('cinco', c));
    case 'llantas': return V(rin('seis', '#8d8298', f === 'perfilBajo' ? 0.8 : f === 'grueso' ? 0.6 : 0.7) + (f === 'letras' ? '<path d="M14 14a23 23 0 0 1 32 0M14 46a23 23 0 0 0 32 0" fill="none" stroke="#f2ece4" stroke-width="3" stroke-dasharray="4 3"/>' : ''));
    case 'pintura': return mancha(c, p.color2 ?? c); case 'neon': return c === '#000000' ? lado('<path d="M10 52h40" stroke="#5b4f6a" stroke-width="3" stroke-dasharray="3 4"/>') : lado(`<path d="M8 51h44" stroke="${c}" stroke-width="9" stroke-linecap="round" opacity=".35"/><path d="M12 51h36" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>`);
    case 'vinil': { const q = ['', '<path d="M27 17h4v22h-4zM35 17h4v22h-4z"/>', '<path d="M8 30l40-9-6 6-34 9z"/>', '<path d="M4 38l1-9 10-3 9-8 4 21H7z" opacity=".8"/>', '<path d="M12 27l8 12H9zM22 20l9 19H20zM33 17l8 22h-9z"/>', '<path d="M34 17l-9 12h7l-6 10 15-13h-7l6-9z"/>', '<path d="M4 38l1-6h53v6l-3 2H7z"/>'][p.patron ?? 0]; return lado(`<g ${O}>${q}</g>`); }
    case 'defensaDelantera': return frente(`<path d="M9 36h42l1 ${f === 'drift' ? 13 : 9}-4 ${f === 'drift' ? 4 : 2}H12l-4-2z" ${O}/><path d="${f === 'calle' ? 'M20 40h20v4H20z' : f === 'circuito' ? 'M16 39h28v7H16z' : 'M14 39h12v9H14zM34 39h12v9H34z'}" fill="#160e22"/>`);
    case 'defensaTrasera': return frente(`<path d="M9 35h42l1 9-4 4H12l-4-4z" ${O}/><path d="${f === 'calle' ? 'M22 41h16v3H22z' : f === 'circuito' ? 'M18 42h4v7h-4zM28 42h4v7h-4zM38 42h4v7h-4z' : 'M14 42h32v2H14zM17 46h26v2H17z'}" fill="#160e22"/>`);
    case 'faldones': return lado(`<path d="M23 41h17v${f === 'aero' ? 7 : 4}H${f === 'aero' ? 26 : 23}z" ${O}/>`);
    case 'spoiler': return lado({ ninguno: '<path d="M4 20l12 12M16 20L4 32" stroke="#8d8298" stroke-width="3"/>', cola: '<path d="M3 25l10-1 2 3-10 2z" fill="#ffb24a"/>', medio: '<path d="M2 18h13v4H2zM6 22h2v6H6zM11 22h2v5h-2z" fill="#ffb24a"/>', gt: '<path d="M1 11h17v4H1zM1 9h3v9H1zM7 15h2v12H7zM12 15h2v11h-2z" fill="#ffb24a"/>' }[f] ?? '');
    case 'cofre': return V(`<path d="M12 48l5-32h26l5 32z" fill="${f.startsWith('carbono') ? '#26222e' : '#8d8298'}" stroke="#ffb24a" stroke-width="2.4" stroke-linejoin="round"/>${f.startsWith('carbono') ? '<path d="M15 44l12-28M22 47l14-31M31 47l12-26M17 18l28 22M14 32l22 15" stroke="#4b4557" stroke-width="2"/>' : ''}${/toma/i.test(f) ? `<path d="M23 25h14l2 9H21z" ${O}/><path d="M24.500 26.500h11l.8 3H23.700z" fill="#160e22"/>` : ''}`);
    case 'espejos': return V(`<path d="M12 ${f === 'aero' ? 24 : 20}h26l8 6-4 ${f === 'aero' ? 8 : 14}H18z" ${O}/><path d="M42 36l8 9" stroke="#8d8298" stroke-width="5" stroke-linecap="round"/>`);
    case 'escape': return V(`${(f === 'doble' ? [20, 40] : [30]).map((x) => `<circle cx="${x}" cy="30" r="${f === 'titanio' ? 16 : f === 'doble' ? 9 : 12}" fill="${f === 'titanio' ? '#5a63a8' : '#8d8298'}"/><circle cx="${x}" cy="30" r="${f === 'titanio' ? 11 : f === 'doble' ? 6 : 8}" fill="#120c18"/>`).join('')}`);
    case 'focosDelanteros': return V(`<path d="M6 26l44-8 4 14-10 9H12z" ${N0}/>${{ filo: '<path d="M10 28l38-6 1 5-37 7z" fill="#fff3d6"/>', aros: '<circle cx="22" cy="31" r="7" fill="none" stroke="#fff3d6" stroke-width="3"/><circle cx="40" cy="28" r="7" fill="none" stroke="#fff3d6" stroke-width="3"/>', navaja: '<path d="M10 34l40-14-6 8-30 9z" fill="#fff3d6"/>' }[f] ?? ''}`);
    case 'focosTraseros': return V(`<path d="M6 20h48v20H6z" ${N0}/>${{ bloque: '<path d="M9 23h14v14H9zM37 23h14v14H37z" fill="#ff4450"/>', doble: '<path d="M9 23h8v14H9zM19 23h8v14h-8zM33 23h8v14h-8zM43 23h8v14h-8z" fill="#ff4450"/>', barra: '<path d="M9 27h42v6H9z" fill="#ff4450"/>' }[f] ?? ''}`);
    case 'tinteFocos': return V(`<path d="M26 14c-12 0-18 7-18 16s6 16 18 16c4 0 6-7 6-16s-2-16-6-16z" fill="${c}"/><path d="M38 20l14-4M39 30h14M38 40l14 4" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`);
    case 'tinteTraseros': return V(`<path d="M8 18h44v24H8z" fill="${p.color === '#ffffff' ? '#ff3b47' : '#5c2a33'}"/><path d="M12 22h16v7H12z" fill="#fff" opacity=".35"/>`);
    case 'vidrios': return V(`<path d="M6 42l12-24h26l10 24z" fill="${c}" fill-opacity="${p.opacidad ?? 0.8}" stroke="#8d8298" stroke-width="3" stroke-linejoin="round"/><path d="M16 38l8-16" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>`);
    case 'matricula': return V(`<rect x="4" y="17" width="52" height="26" rx="3" fill="${c}" stroke="${p.color2}" stroke-width="2.4"/><path d="M12 36V25M12 36h6M22 36V25h5a3 3 0 0 1 0 6h-5M34 25v11M39 25h9M43.500 25v11" stroke="${p.color2}" stroke-width="3" fill="none"/>`);
    case 'motor': { const n = f === 'l4' ? 4 : f === 'l6' ? 6 : f === 'v8' ? 4 : 0; return V(f === 'rotativo' ? `<circle cx="30" cy="30" r="21" ${N0} stroke="#8d8298" stroke-width="2"/><path d="M30 12c7 7 13 16 15 27-10 3-20 3-30 0 2-11 8-20 15-27z" ${O}/><circle cx="30" cy="31" r="5" fill="#160e22"/>` : `<path d="M10 28h40v16l-5 5H15l-5-5z" ${N0}/>${Array.from({ length: n }, (_, k) => { const x = 13 + (k * 34) / n + 17 / n; return f === 'v8' ? `<path d="M${x - 5} 27l-4-13 6-2 4 14zM${x + 1} 27l4-14 6 2-4 13z" ${O}/>` : `<rect x="${x - 13 / n - 0.6}" y="13" width="${26 / n + 1.2}" height="16" rx="1.500" ${O}/>`; }).join('')}<path d="M6 34h4M50 34h4" stroke="#8d8298" stroke-width="4"/>`); }
    case 'flama': return V(c === '#000000' ? '<circle cx="30" cy="30" r="12" fill="#8d8298"/><circle cx="30" cy="30" r="8" fill="#120c18"/><path d="M12 48l36-36" stroke="#ff6a4d" stroke-width="4"/>' : `<path d="M10 30c10-13 21-16 42-11-7 3-8 5-14 6 6 1 9 3 14 8-9-1-12 1-16 5-10 4-20 1-26-8z" fill="${c}"/><path d="M14 30c7-6 13-7 22-5-5 4-5 6 0 9-9 3-16 1-22-4z" fill="#fff6dc"/>`);
    default: return mancha(c);
  }
}
void G;
