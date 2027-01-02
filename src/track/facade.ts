import { Matrix4 } from 'three';
import { L, MeshBuilder, RGB, V3, hex, mix, mul } from '../game/meshbuilder';
import { pick, range, Rng } from '../game/rng';
import { LETRERO } from '../game/textures';
import type { Luces } from './bakedLights';
import type { Tipo } from './cityLayout';

export const NEON: RGB[] = [hex(0xff52cc), hex(0x3fd4ff), hex(0xb35cff), hex(0xff6257), hex(0x46ffc4), hex(0xffa23c)];
export interface Capas { fac: MeshBuilder; halo: MeshBuilder }
const MUROS_COL = [hex(0x9a4f42), hex(0x8a4038), hex(0xa86a56), hex(0x7d5a62), hex(0x9c7464), hex(0x86505a)], ESTUCO = [hex(0xa08a8a), hex(0x8d7a84), hex(0xb08c7c), hex(0x7a7088)], K = hex(0x2a2733), VID = hex(0x2b2f4c), FIERRO = hex(0x3b3646);
const CALIDA = hex(0xffdf96);

/** Una fachada: x = a lo largo, y = arriba, z = hacia la calle. Pone también sus luces de neón. */
export function fachada(c: Capas, luz: Luces, r: Rng, m: Matrix4, w: number, tipo: Tipo, o: { alto?: boolean; neon?: number; escalera?: boolean; h?: number } = {}) {
  const b = c.fac, ind = tipo === 'industrial', lote = tipo === 'lote', e = m.elements, W = (x: number, y: number, z: number): V3 => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
  b.setMatrix(m); c.halo.setMatrix(m); b.sinEspalda = true;
  const pisos = ind ? 2 : lote ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 2), PB = 4.3, PH = 3.35, H = o.h ?? PB + (pisos - 1) * PH + range(r, 0.6, 1.3), col = pick(r, MUROS_COL), capa = ind ? (r() < 0.5 ? L.SHUTTER : L.BLOCK) : r() < 0.66 ? L.BRICK : L.BLOCK, base = capa === L.BLOCK ? pick(r, ESTUCO) : col, esc = capa === L.BLOCK ? 4.4 : 3.4, cPB = r() < 0.5 ? pick(r, ESTUCO) : mul(base, 0.85), nu = Math.max(3, Math.round(w / 2.3));
  // muro con gradiente de luz: planta baja y pisos
  b.panel([0, -3, -0.08], [w, 0, 0], [0, 3.02, 0], K, L.PLAIN, 1, 1, 4); b.panel([0, 0, 0], [w, 0, 0], [0, PB, 0], cPB, ind ? capa : r() < 0.6 ? L.BLOCK : capa, nu, 2, esc); b.panel([0, PB, 0], [w, 0, 0], [0, H - PB, 0], base, capa, nu, Math.max(2, Math.round((H - PB) / 2.4)), esc);
  // canto superior, costados y azotea
  const D = 7; b.quad([w - 0.12, 0, 0], [w - 0.12, 0, -D], [w - 0.12, H, -D], [w - 0.12, H, 0], mul(base, 0.85), capa, D / esc, H / esc); b.quad([0.12, 0, -D], [0.12, 0, 0], [0.12, H, 0], [0.12, H, -D], mul(base, 0.85), capa, D / esc, H / esc); b.quad([0, H, 0], [w, H, 0], [w, H, -D], [0, H, -D], K);
  const cor = pick(r, ESTUCO); b.box(w / 2, H + 0.12, 0.12, w - 0.02, 0.5, 0.5, cor, L.PLAIN); b.box(w / 2, H - 0.36, 0.06, w - 0.04, 0.2, 0.26, mul(cor, 0.85)); if (!ind) b.box(w / 2, PB, 0.1, w - 0.02, 0.32, 0.3, cor);
  const ventana = (x: number, y: number, ww: number, hh: number) => {
    const on = r() < 0.3, g: RGB = on ? mul(CALIDA, range(r, 0.72, 0.98)) : mul(VID, range(r, 0.7, 1.35));
    b.quad([x - ww / 2, y, 0.03], [x + ww / 2, y, 0.03], [x + ww / 2, y + hh, 0.03], [x - ww / 2, y + hh, 0.03], g, on ? L.EMIS : L.PLAIN); if (on) { b.quad([x - ww / 2, y + hh * 0.55, 0.034], [x + ww / 2, y + hh * 0.62, 0.034], [x + ww / 2, y + hh, 0.034], [x - ww / 2, y + hh, 0.034], mul(g, 0.82), L.EMIS); }
    const f = K, Q = (x0: number, y0: number, x1: number, y1: number, z: number, c2: RGB) => b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c2); // cruces y marcos: solo la cara visible
    Q(x - 0.035, y, x + 0.035, y + hh, 0.085, f); Q(x - ww / 2, y + hh * 0.5, x + ww / 2, y + hh * 0.5 + 0.07, 0.085, f); for (const s of [1, -1]) Q(x + (s * ww) / 2 - 0.05, y, x + (s * ww) / 2 + 0.05, y + hh, 0.1, f);
    const rep = (y0: number, y1: number, w2: number, d: number, c2: RGB) => { const a = x - w2 / 2, z = x + w2 / 2; Q(a, y0, z, y1, d, c2); b.quad([a, y1, d], [z, y1, d], [z, y1, 0], [a, y1, 0], c2); b.quad([a, y0, 0], [z, y0, 0], [z, y0, d], [a, y0, d], c2); for (const [X, o] of [[a, 0], [z, 1]]) if (o) b.quad([X, y0, d], [X, y0, 0], [X, y1, 0], [X, y1, d], c2); else b.quad([X, y0, 0], [X, y0, d], [X, y1, d], [X, y1, 0], c2); };
    rep(y - 0.22, y - 0.02, ww + 0.36, 0.27, cor); rep(y + hh, y + hh + 0.26, ww + 0.3, 0.16, mul(cor, 0.92));
  };
  const nv = Math.max(1, Math.floor((w - 1.4) / 2.9)), pv = w / nv, fe = o.escalera ?? (!ind && !lote && w > 7 && r() < 0.52), fx = pv * (Math.floor(r() * nv) + 0.5);
  if (!ind) for (let p = 1; p < pisos; p++) for (let i = 0; i < nv; i++) { const x = pv * (i + 0.5), y = PB + (p - 1) * PH + 0.85; if (y + 1.9 > H) continue; ventana(x, y, 1.25, 1.75); if (r() < 0.2 && !(fe && Math.abs(x - fx) < 2)) clima(b, x + 0.05, y - 0.12, 0.5); }
  else for (let i = 0; i < nv; i++) if (r() < 0.7) ventana(pv * (i + 0.5), PB + 0.9, 1.9, 1.0);
  if (fe) escalera(b, fx, PB, PH, pisos, H);
  // planta baja: cortinas metálicas, aparadores, puertas, toldos
  const np = Math.max(1, Math.floor(w / 4.6)), pp = w / np;
  for (let i = 0; i < np; i++) {
    const x = pp * (i + 0.5), q = r();
    if (ind || q < 0.36) { const ww = Math.min(pp - 0.9, 3.7), hh = ind ? 3.5 : 3.0; b.panel([x - ww / 2, 0.02, 0.05], [ww, 0, 0], [0, hh, 0], ind ? hex(0x6f7486) : hex(0x6c6478), L.SHUTTER, 2, 2, 2.6); b.box(x, hh + 0.2, 0.22, ww + 0.4, 0.5, 0.5, hex(0x57505f)); for (const s of [1, -1]) b.box(x + s * (ww / 2 + 0.1), hh / 2, 0.1, 0.2, hh, 0.24, ind ? [1, 0.8, 0.25] : hex(0x57505f), ind ? L.HAZARD : 0, { scale: 1.2 }); if (r() < 0.4) { const gx = x - 0.9 + r(), C1 = pick(r, NEON); b.tri([gx, 0.3, 0.075], [gx + 0.9, 0.5, 0.075], [gx + 0.4, 1.8, 0.075], mul(C1, 0.5)); b.tri([gx + 0.5, 0.4, 0.077], [gx + 1.5, 0.7, 0.077], [gx + 1.1, 1.6, 0.077], mul(pick(r, NEON), 0.42)); } if (r() < 0.5 || ind) lampara(c, luz, W, x, hh + 0.75); }
    else if (q < 0.78) { const ww = Math.min(pp - 1.2, 3.1), g: RGB = r() < 0.4 ? mul(mix(CALIDA, pick(r, NEON), 0.45), 0.55) : mul(VID, 0.8); b.quad([x - ww / 2, 0.55, 0.03], [x + ww / 2 - 0.95, 0.55, 0.03], [x + ww / 2 - 0.95, 2.75, 0.03], [x - ww / 2, 2.75, 0.03], g, g[0] > 0.3 ? L.EMIS : 0); b.box(x - 0.5, 0.3, 0.12, ww - 0.9, 0.5, 0.24, mul(cor, 0.7)); b.quad([x + ww / 2 - 0.85, 0.02, 0.04], [x + ww / 2, 0.02, 0.04], [x + ww / 2, 2.6, 0.04], [x + ww / 2 - 0.85, 2.6, 0.04], hex(0x3f3a55)); for (const s of [-ww / 2, ww / 2 - 0.9, ww / 2 + 0.05]) b.box(x + s, 1.4, 0.08, 0.1, 2.8, 0.14, K); b.box(x, 2.82, 0.1, ww + 0.2, 0.14, 0.18, K); for (let k = 0; k < 3; k++) { const px = x - ww / 2 + 0.3 + r() * (ww - 1.7), py = 0.8 + r() * 1.3; b.quad([px, py, 0.045], [px + 0.26, py, 0.045], [px + 0.26, py + 0.4, 0.045], [px, py + 0.4, 0.045], pick(r, [hex(0xe0a860), hex(0x9ab0d8), hex(0xd88a90), hex(0xd8d0c8)])); }
      if (r() < 0.5) { const T1 = pick(r, [hex(0xc0452e), hex(0xb85a30), hex(0x3a7a80), hex(0x7a4a8a)]); for (let k = 0; k < 6; k++) { const x0 = x - ww / 2 + (k * ww) / 6, x1 = x0 + ww / 6, C = k % 2 ? T1 : hex(0xd9c6b8); b.quad([x0, 2.75, 1.05], [x1, 2.75, 1.05], [x1, 3.35, 0.05], [x0, 3.35, 0.05], C); b.quad([x0, 2.55, 1.05], [x1, 2.55, 1.05], [x1, 2.75, 1.05], [x0, 2.75, 1.05], C); b.quad([x0, 3.33, 0.04], [x1, 3.33, 0.04], [x1, 2.73, 1.03], [x0, 2.73, 1.03], mul(C, 0.6)); } } }
    else { b.box(x, 1.25, 0.03, 1.1, 2.5, 0.1, hex(0x4a3b52)); b.box(x, 2.6, 0.12, 1.5, 0.22, 0.4, cor); if (r() < 0.6) clima(b, x + 1.6, 2.4, 0.62, true); }
  }
  // tubería y medidores
  if (r() < 0.8) { const x = r() < 0.5 ? 0.35 : w - 0.35; b.bar([x, 0.1, 0.16], [x, H - 0.4, 0.16], 0.18, hex(0x4a4456), 0, 0.18, 5); b.box(x, H * 0.5, 0.16, 0.3, 0.12, 0.3, hex(0x4a4456)); if (r() < 0.5) b.box(x + (x < 1 ? 0.7 : -0.7), 1.55, 0.14, 0.45, 0.75, 0.26, hex(0x77717f)); }
  // neón
  const nn = o.neon ?? (ind ? (r() < 0.5 ? 1 : 0) : lote ? 1 : 1 + Math.floor(r() * 2.2)); const usados: number[] = [];
  for (let i = 0; i < nn; i++) { let x = range(r, 1.2, w - 1.2); if (usados.some((u) => Math.abs(u - x) < 2.6)) continue; if (fe && Math.abs(x - fx) < 2.2) x = fx > w / 2 ? 1 : w - 1; usados.push(x); neon(c, luz, W, r, x, PB, H, Math.floor(r() * 6), Math.floor(r() * 5)); }
  b.reset(); c.halo.reset(); b.sinEspalda = false;
}
function clima(b: MeshBuilder, x: number, y: number, d: number, vent = false) {
  const C = hex(0xb9b1b4); b.box(x, y, d / 2 + 0.1, 0.95, 0.62, d, C); if (vent) { for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, q = ((k + 1) / 8) * 6.283; b.tri([x + 0.14, y, d + 0.112], [x + 0.14 + Math.cos(a) * 0.25, y + Math.sin(a) * 0.25, d + 0.112], [x + 0.14 + Math.cos(q) * 0.25, y + Math.sin(q) * 0.25, d + 0.112], k % 2 ? hex(0x4a4656) : hex(0x3c3848)); } }
  for (let k = 0; k < 4; k++) b.quad([x - 0.42, y - 0.2 + k * 0.12, d + 0.11], [x + (vent ? -0.18 : 0.42), y - 0.2 + k * 0.12, d + 0.11], [x + (vent ? -0.18 : 0.42), y - 0.14 + k * 0.12, d + 0.11], [x - 0.42, y - 0.14 + k * 0.12, d + 0.11], hex(0x57525f)); b.bar([x - 0.35, y - 0.34, 0.05], [x - 0.35, y - 0.34, d], 0.07, FIERRO); b.bar([x + 0.35, y - 0.34, 0.05], [x + 0.35, y - 0.34, d], 0.07, FIERRO);
}
/** Escalera de incendio: plataformas con barandal calado y tramos en diagonal. */
function escalera(b: MeshBuilder, x: number, PB: number, PH: number, pisos: number, H: number) {
  const w = 3.3, d = 1.15, F = hex(0x6a6072);
  for (let p = 1; p < pisos; p++) {
    const y = PB + (p - 1) * PH + 0.35; if (y + 1 > H) break; b.box(x, y, d / 2 + 0.05, w, 0.09, d, FIERRO); b.quad([x - w / 2, y + 0.04, d + 0.05], [x + w / 2, y + 0.04, d + 0.05], [x + w / 2, y + 1, d + 0.05], [x - w / 2, y + 1, d + 0.05], F, L.RAIL, w / 1.05, 1); b.quad([x + w / 2, y + 0.04, d + 0.04], [x - w / 2, y + 0.04, d + 0.04], [x - w / 2, y + 1, d + 0.04], [x + w / 2, y + 1, d + 0.04], F, L.RAIL, w / 1.05, 1);
    for (const s of [1, -1]) { const X = x + (s * w) / 2; b.quad([X, y, d], [X, y, 0], [X, y + 1, 0], [X, y + 1, d], F, L.RAIL, d / 1.05, 1); b.quad([X, y, 0], [X, y, d], [X, y + 1, d], [X, y + 1, 0], F, L.RAIL, d / 1.05, 1); b.bar([X, y, d], [X - s * 0.1, y - 0.95, 0.05], 0.07, FIERRO); }
    const n = 8, x0 = x + (p % 2 ? -1 : 1) * 1.1, x1 = x - (p % 2 ? -1 : 1) * 1.0, y0 = p === 1 ? y - 2.3 : y - PH, yb = Math.max(y0, y - PH); if (p > 1) { for (const z of [d - 0.12, d - 0.68]) b.bar([x0, yb, z], [x1, y, z], 0.1, FIERRO); for (let k = 1; k < n; k++) { const t = k / n; b.box(x0 + (x1 - x0) * t, yb + (y - yb) * t, d - 0.4, 0.22, 0.04, 0.55, F); } } else { for (const q of [-0.25, 0.25]) b.bar([x0 + q, y0, d], [x0 + q, y, d], 0.05, FIERRO); for (let k = 0; k < 6; k++) b.bar([x0 - 0.25, y0 + k * 0.38, d], [x0 + 0.25, y0 + k * 0.38, d], 0.04, FIERRO); }
  }
}
function lampara(c: Capas, luz: Luces, W: (x: number, y: number, z: number) => V3, x: number, y: number) {
  c.fac.box(x, y, 0.3, 0.5, 0.16, 0.5, hex(0x54505e)); c.fac.box(x, y - 0.07, 0.36, 0.36, 0.06, 0.32, [1, 0.94, 0.72], L.EMIS); halo(c.halo, x, y - 0.1, 0.55, 0.9, [0.5, 0.4, 0.24]); const p = W(x, y - 0.3, 0.8); luz.pon(p[0], p[1], p[2], [1, 0.82, 0.55], 0.95, 6.5);
}
export function halo(h: MeshBuilder, x: number, y: number, z: number, R: number, c: RGB, ry = R) { h.quad([x - R, y - ry, z], [x + R, y - ry, z], [x + R, y + ry, z], [x - R, y + ry, z], c, L.EMIS); }

/** Letreros: paletas y paneles con palabras genéricas en japonés (nunca marcas), tubos en contorno, flechas y franjas. */
export function neon(c: Capas, luz: Luces, W: (x: number, y: number, z: number) => V3, r: Rng, x: number, PB: number, H: number, ci: number, tipo: number, y0 = PB + 0.9) {
  const b = c.fac, A = NEON[ci % 6], B = NEON[(ci + 1 + Math.floor(r() * 3)) % 6], hot = (q: RGB) => mix(q, [1, 1, 1], 0.42), pon = (px: number, py: number, pz: number, q: RGB, k: number, R: number) => { const p = W(px, py, pz); luz.pon(p[0], p[1], p[2], q, k, R); };
  const tubo = (P: [number, number][], z: number, q: RGB, g = 0.075, cierra = false) => { const n = P.length; for (let i = 0; i < n - (cierra ? 0 : 1); i++) { const a = P[i], d = P[(i + 1) % n]; b.bar([a[0], a[1], z], [d[0], d[1], z], g * 1.9, q, L.EMIS); b.bar([a[0], a[1], z + g * 0.75], [d[0], d[1], z + g * 0.75], g, hot(q), L.EMIS); } };
  if (tipo === 0) { // paleta luminosa perpendicular a la calle
    const h = Math.min(H - y0 - 0.6, range(r, 2.8, 4.4)), w = 1.05, pal = Math.floor(r() * 8), y = y0 + 0.2, zc = 0.35 + w / 2, q = mix(A, [1, 1, 1], 0.12); b.box(x, y + h / 2, zc, 0.34, h, w + 0.16, hex(0x2b2735)); b.bar([x, y + 0.5, 0], [x, y + 0.5, 0.4], 0.09, FIERRO); b.bar([x, y + h - 0.5, 0], [x, y + h - 0.5, 0.4], 0.09, FIERRO);
    for (const s of [1, -1]) { const X = x + s * 0.18, F = (z0: number, z1: number, a: number, d: number, off: number, col: RGB) => { const Xo = X + s * off; if (s > 0) b.quad([Xo, a, z1], [Xo, a, z0], [Xo, d, z0], [Xo, d, z1], col, L.EMIS); else b.quad([Xo, a, z0], [Xo, a, z1], [Xo, d, z1], [Xo, d, z0], col, L.EMIS); }; F(zc - w / 2, zc + w / 2, y + 0.08, y + h - 0.08, 0, hot(A)); F(zc - w / 2 + 0.09, zc + w / 2 - 0.09, y + 0.18, y + h - 0.18, 0.012, q); { const [u, v, a, t] = LETRERO[pal], Xo = X + s * 0.02, z0 = zc - w / 2 + 0.12, z1 = zc + w / 2 - 0.12, a0 = y + 0.22, a1 = y + h - 0.22, K2 = mix(A, [1, 1, 1], 0.5); if (s > 0) b.quad([Xo, a0, z1], [Xo, a0, z0], [Xo, a1, z0], [Xo, a1, z1], K2, L.KANA, a, -t, u, v + t); else b.quad([Xo, a0, z0], [Xo, a0, z1], [Xo, a1, z1], [Xo, a1, z0], K2, L.KANA, a, -t, u, v + t); } }
    b.quad([x - 0.14, y + 0.1, zc + w / 2 + 0.09], [x + 0.14, y + 0.1, zc + w / 2 + 0.09], [x + 0.14, y + h - 0.1, zc + w / 2 + 0.09], [x - 0.14, y + h - 0.1, zc + w / 2 + 0.09], A, L.EMIS);
    const hh = c.halo; for (const s of [0.24, -0.24]) hh.quad([x + s, y - 1.1, zc - 1.7], [x + s, y - 1.1, zc + 1.7], [x + s, y + h + 1.1, zc + 1.7], [x + s, y + h + 1.1, zc - 1.7], mul(A, 0.42), L.EMIS); halo(hh, x, y + h / 2, zc + 0.6, 1.5, mul(A, 0.3), h * 0.75); pon(x, y + h * 0.4, 1.9, A, 1.35, 11);
  } else if (tipo === 1) { // panel horizontal sobre el local
    const w = range(r, 1.9, 2.8), y = 3.3; b.box(x, y, 0.2, w + 0.2, 0.95, 0.3, hex(0x2b2735)); b.quad([x - w / 2, y - 0.38, 0.36], [x + w / 2, y - 0.38, 0.36], [x + w / 2, y + 0.38, 0.36], [x - w / 2, y + 0.38, 0.36], hot(A), L.EMIS); { const [u, v, a, t] = LETRERO[8 + Math.floor(r() * 6)]; b.quad([x - w / 2 + 0.1, y - 0.31, 0.372], [x + w / 2 - 0.1, y - 0.31, 0.372], [x + w / 2 - 0.1, y + 0.31, 0.372], [x - w / 2 + 0.1, y + 0.31, 0.372], mix(A, [1, 1, 1], 0.55), L.KANA, a, -t, u, v + t); } halo(c.halo, x, y, 0.55, w * 0.95, mul(A, 0.42), 1.3); pon(x, y - 0.6, 1.3, A, 1.35, 8.5);
  } else if (tipo === 2) { // marco redondeado vertical con figuras
    const h = range(r, 2.6, 3.8), w = 1.25, y = y0 + 0.1, q = 0.22, R: [number, number][] = [[x - w / 2 + q, y], [x + w / 2 - q, y], [x + w / 2, y + q], [x + w / 2, y + h - q], [x + w / 2 - q, y + h], [x - w / 2 + q, y + h], [x - w / 2, y + h - q], [x - w / 2, y + q]]; b.box(x, y + h / 2, 0.12, w + 0.3, h + 0.3, 0.16, hex(0x2d2638)); tubo(R, 0.3, A, 0.07, true); tubo([[x - 0.2, y + 0.5], [x - 0.2, y + h * 0.6], [x + 0.25, y + h * 0.6], [x + 0.25, y + 0.9]], 0.3, B, 0.055); tubo([[x - 0.18, y + h * 0.75], [x + 0.18, y + h * 0.72], [x + 0.2, y + h * 0.87], [x - 0.16, y + h * 0.9]], 0.3, NEON[3], 0.05, true); halo(c.halo, x, y + h / 2, 0.5, 1.7, mul(A, 0.42), h * 0.85); pon(x, y + h * 0.4, 1.4, mix(A, B, 0.35), 1.25, 9.5);
  } else if (tipo === 3) { // flecha
    const h = range(r, 2.4, 3.2), y = y0, X = x; for (const [k, q] of [[0, A], [0.3, B]] as [number, RGB][]) tubo([[X - 0.55 + k, y + h], [X - 0.55 + k, y + 0.35 + k * 0.9], [X - 0.3 + k, y + 0.12 + k * 0.9], [X + 0.75, y + 0.12 + k * 0.9]], 0.26, q, 0.07); tubo([[X + 0.75, y - 0.25], [X + 1.25, y + 0.25], [X + 0.75, y + 0.75]], 0.26, A, 0.07); halo(c.halo, x, y + h * 0.42, 0.5, 1.9, mul(A, 0.4), h * 0.8); pon(x, y + h * 0.35, 1.4, A, 1.25, 9);
  } else { // tres franjas corridas
    const w = 4.2, y = PB - 0.15; b.box(x, y, 0.3, w + 0.2, 1.05, 0.5, hex(0x272343)); [A, B, A].forEach((q, i) => tubo([[x - w / 2, y - 0.32 + i * 0.32], [x + w / 2, y - 0.32 + i * 0.32]], 0.6, q, 0.075)); halo(c.halo, x, y, 0.85, w * 0.72, mul(mix(A, B, 0.4), 0.42), 1.5); pon(x - 1.2, y - 0.5, 1.6, A, 1.0, 8); pon(x + 1.2, y - 0.5, 1.6, B, 1.0, 8);
  }
}
