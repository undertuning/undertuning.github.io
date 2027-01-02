// Necesita Dela Gothic One en TTF (licencia OFL) en la carpeta DELA.
// Hoja de texturas dibujada en vector y armador de mallas rectas para el barrio. Cada forma se dibuja dos veces: color y máscara
// (R = brilla siempre, G = vidrio de ventana, B = interior de la ventana, o muro que se puede teñir). Así nunca se desfasan.
import { readdirSync, readFileSync } from 'node:fs';
import opentype from 'opentype.js';
import sharp from 'sharp';
const DIR = process.env.DELA ?? '/tmp/dela/ttf/', F = readdirSync(DIR).filter((f) => f.endsWith('.ttf')).map((f) => { const b = readFileSync(DIR + f); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }), fuente = (c) => { const f = F.find((q) => q.charToGlyphIndex(c) > 0); if (!f) throw new Error('sin letra ' + c); return f; };
/** Una palabra como trazo, centrada en (x, y). vert: de arriba a abajo; an: ancho máximo. */
export function palabra(t, x, y, s, { vert = false, an = 0, paso = 0 } = {}) {
  let d = ''; if (vert) { const n = [...t].length, p = Math.max(s * 1.06, paso); [...t].forEach((c, i) => { if (c === ' ') return; const f = fuente(c), g = f.charToGlyph(c), q = g.getPath(0, 0, s), b = q.getBoundingBox(), cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2, Y = y + (i - (n - 1) / 2) * p; if (c === 'ー') { for (const k of q.commands) for (const e of ['', '1', '2']) if (k['x' + e] !== undefined) { const a = k['x' + e] - cx, o = k['y' + e] - cy; k['x' + e] = -o + cx; k['y' + e] = a + cy; } } d += g === undefined ? '' : mueve(q, x - cx, Y - cy); }); return d; }
  let u = 0; const P = [...t].map((c) => { if (c === ' ') { u += s * 0.35; return null; } const f = fuente(c), g = f.charToGlyph(c), q = g.getPath(0, 0, s), r = [q, u]; u += (g.advanceWidth / f.unitsPerEm) * s * (/[ぁ-んァ-ンー]/.test(c) ? 0.93 : 1); return r; }).filter(Boolean), k = an && u > an ? an / u : 1; const B = P.map(([q]) => q.getBoundingBox()), cy = (Math.min(...B.map((b) => b.y1)) + Math.max(...B.map((b) => b.y2))) / 2; for (const [q, v] of P) d += mueve(q, v, -cy); return { d, t: `translate(${x - (u * k) / 2} ${y}) scale(${k} 1)` };
}
const mueve = (q, dx, dy) => { const n = (v) => +v.toFixed(1); return q.commands.map((k) => (k.type === 'Z' ? 'Z' : k.type + (k.x1 !== undefined ? `${n(k.x1 + dx)} ${n(k.y1 + dy)} ` : '') + (k.x2 !== undefined ? `${n(k.x2 + dx)} ${n(k.y2 + dy)} ` : '') + `${n(k.x + dx)} ${n(k.y + dy)}`)).join(''); };
/** Máscaras: brillo, vidrio con interior y muro que se tiñe. */
export const BR = (k = 1) => [k, 0, 0], VI = (k = 0.7) => [0, 1, k], MU = [0, 0, 1], NA = [0, 0, 0];
const mc = (m) => `rgb(${m.map((v) => Math.round(v * 255)).join(',')})`;
export const oscuro = (c, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
class Pluma { c = []; m = []; n = 0; base = NA;
  e(f) { this.c.push(f(0)); this.m.push(f(1)); return this; }
  /** Rectángulo; medidas en centímetros desde arriba a la izquierda. */
  r(x, y, w, h, c, m = this.base, rx = 0) { return this.e((k) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${k ? mc(m) : c}"/>`); }
  p(d, c, m = this.base) { return this.e((k) => `<path d="${d}" fill="${k ? mc(m) : c}"/>`); }
  o(x, y, r, c, m = this.base, ry = r) { return this.e((k) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${k ? mc(m) : c}"/>`); }
  l(x, y, X, Y, w, c, m = this.base) { return this.e((k) => `<path d="M${x} ${y}L${X} ${Y}" stroke="${k ? mc(m) : c}" stroke-width="${w}" fill="none"/>`); }
  b(x, y, w, h, g, c, m = this.base, rx = 0) { return this.e((k) => `<rect x="${x + g / 2}" y="${y + g / 2}" width="${w - g}" height="${h - g}" rx="${rx}" fill="none" stroke-width="${g}" stroke="${k ? mc(m) : c}"/>`); }
  t(s, x, y, z, c, m = this.base, o = {}) { const q = palabra(s, x, y, z, o), [d, t] = typeof q === 'string' ? [q, ''] : [q.d, q.t]; return this.e((k) => `<path d="${d}" fill="${k ? mc(m) : c}"${t ? ` transform="${t}"` : ''}/>`); }
  /** Degradado que solo toca el color: sombra (k > 0) o luz (k < 0). dir: 'abajo' = más fuerte abajo. */
  s(x, y, w, h, k, dir = 'arriba', c = k > 0 ? '#0c0a18' : '#ffffff') { const id = `g${Math.random().toString(36).slice(2, 9)}`, a = Math.abs(k), v = { arriba: [0, 0, 0, 1], abajo: [0, 1, 0, 0], izq: [0, 0, 1, 0], der: [1, 0, 0, 0] }[dir]; this.c.push(`<linearGradient id="${id}" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id})"/>`); return this; }
  v(x, y, w, h, c, a, rx = 0) { this.c.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}" fill-opacity="${a}"/>`); return this; }
}
export class Hoja { P = new Map(); S = 1024;
  /** w × h en metros; ppm = píxeles por metro que se piden (se ajusta si no cabe). */
  pon(id, w, h, f, ppm = 100) { const g = new Pluma(); f(g, w * 100, h * 100); this.P.set(id, { w, h, ppm, g }); return this; }
  color(id, c, m = NA) { const g = new Pluma(); g.r(0, 0, 10, 10, c, m); this.P.set(id, { w: 0.1, h: 0.1, ppm: 120, g, liso: 1 }); return this; }
  async arma() { const S = this.S, O = 3; let k = 1.6, ok = false, L; while (!ok) { L = [...this.P.entries()].map(([id, p]) => ({ id, p, W: p.liso ? 12 : Math.max(4, Math.round(p.w * p.ppm * k)), H: p.liso ? 12 : Math.max(4, Math.round(p.h * p.ppm * k)) })).sort((a, b) => b.H - a.H || b.W - a.W); // líneas de horizonte: cada parte va al hueco más bajo
      const sk = new Int32Array(S); ok = true; for (const q of L) { const w = q.W + 2 * O, h = q.H + 2 * O; let by = 1e9, bx = -1; if (w > S) { ok = false; break; } for (let x = 0; x + w <= S; x++) { let y = 0; for (let i = x; i < x + w; i += 2) if (sk[i] > y) y = sk[i]; if (sk[x + w - 1] > y) y = sk[x + w - 1]; if (y < by) { by = y; bx = x; } } if (bx < 0 || by + h > S) { ok = false; break; } for (let i = bx; i < bx + w; i++) sk[i] = by + h; q.x = bx + O; q.y = by + O; } if (!ok) k *= 0.97; }
    const doc = (m) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="#000"/>${L.map((q) => `<svg x="${q.x}" y="${q.y}" width="${q.W}" height="${q.H}" viewBox="0 0 ${q.p.w * 100} ${q.p.h * 100}" preserveAspectRatio="none">${(m ? q.p.g.m : q.p.g.c).join('')}</svg>`).join('')}</svg>`);
    const saca = async (m) => { const b = await sharp(doc(m), { unlimited: true }).removeAlpha().raw().toBuffer(), cp = (X, Y, x, y) => b.copy(b, (Y * S + X) * 3, (y * S + x) * 3, (y * S + x) * 3 + 3); for (const q of L) { for (let y = q.y; y < q.y + q.H; y++) for (let i = 1; i <= O; i++) { cp(q.x - i, y, q.x, y); cp(q.x + q.W - 1 + i, y, q.x + q.W - 1, y); } for (let i = 1; i <= O; i++) for (let x = q.x - O; x < q.x + q.W + O; x++) { cp(x, q.y - i, x, q.y); cp(x, q.y + q.H - 1 + i, x, q.y + q.H - 1); } } return b; };
    this.col = await saca(0); this.mas = await saca(1); for (const q of L) this.P.get(q.id).uv = q.p.liso ? [q.x + 4, q.y + 4, q.x + 8, q.y + 8].map((v) => v / S) : [q.x, q.y, q.x + q.W, q.y + q.H].map((v) => v / S); this.k = k; return this; }
}
let sem = 7; export const azar = () => ((sem = (sem * 16807) % 2147483647), sem / 2147483647); export const semilla = (n) => { sem = n; };
/** Armador de caras planas. El frente mira a +z, la fachada está en z = 0. */
export class Malla { pos = []; nor = []; uv = []; ex = []; idx = [];
  constructor(h, det) { this.h = h; this.det = det; }
  /** a = abajo izquierda, b = abajo derecha, c = arriba derecha, d = arriba izquierda. rep: cuántas veces se repite la parte. */
  q(a, b, c, d, id, { rep = [1, 1], win = null, sub = [0, 0, 1, 1] } = {}) {
    const P = this.h.P.get(id); if (!P) throw new Error('falta ' + id); const [u0, v0, u1, v1] = P.uv, L = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), U = (t) => u0 + (u1 - u0) * (sub[0] + (sub[2] - sub[0]) * t), V = (t) => v1 + (v0 - v1) * (sub[1] + (sub[3] - sub[1]) * t), e1 = b.map((v, i) => v - a[i]), e2 = d.map((v, i) => v - a[i]), n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, N = n.map((v) => Math.round((v / l) * 127)), [nx, ny] = rep, mx = Math.ceil(nx - 1e-3), my = Math.ceil(ny - 1e-3);
    for (let i = 0; i < mx; i++) for (let j = 0; j < my; j++) { const s0 = i / nx, s1 = Math.min(1, (i + 1) / nx), t0 = j / ny, t1 = Math.min(1, (j + 1) / ny), fu = (s1 - s0) * nx, fv = (t1 - t0) * ny, W = win ?? azar(), k = this.pos.length / 3; for (const [s, t, u, v] of [[s0, t0, 0, 0], [s1, t0, fu, 0], [s1, t1, fu, fv], [s0, t1, 0, fv]]) { this.pos.push(...L(L(a, b, s), L(d, c, s), t)); this.nor.push(...N); this.uv.push(U(u), V(v)); this.ex.push(Math.round(W * 255), 0, 0, 0); } this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    return this; }
  /** Caras hacia los seis lados. o: F frente, L (−x), R (+x), T arriba, B abajo, K atrás; '' = sin cara. */
  caja(x0, x1, y0, y1, z0, z1, id, o = {}) { const g = (k) => (o[k] === undefined ? id : o[k]), r = (k) => o['r' + k] ?? {}; if (g('F')) this.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], g('F'), r('F')); if (g('L')) this.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], g('L'), r('L')); if (g('R')) this.q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], g('R'), r('R')); if (g('T')) this.q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], g('T'), r('T')); if (g('B') && y0 > 0.02) this.q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], g('B'), r('B')); if (o.K) this.q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], o.K, r('K')); return this; }
  /** Cuarto visto desde la calle: fondo, costados, piso y techo. */
  sala(x0, x1, y0, y1, z, p, o) { const Z = z - p; x0 += 0.025; x1 -= 0.025; y0 += 0.01; y1 -= 0.01; this.q([x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], o.fondo); this.q([x0, y0, z], [x0, y0, Z], [x0, y1, Z], [x0, y1, z], o.lado ?? o.fondo); this.q([x1, y0, Z], [x1, y0, z], [x1, y1, z], [x1, y1, Z], o.lado ?? o.fondo); this.q([x0, y0, z], [x1, y0, z], [x1, y0, Z], [x0, y0, Z], o.piso); this.q([x0, y1, Z], [x1, y1, Z], [x1, y1, z], [x0, y1, z], o.techo); return this; }
  cil(x, y0, y1, z, r0, r1, n, id, tapa = id, o = {}) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, P = (t, r, y) => [x + Math.sin(t) * r, y, z + Math.cos(t) * r]; this.q(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), id, { sub: o.una ? [i / n, 0, (i + 1) / n, 1] : [0, 0, 1, 1] }); if (tapa) this.q([x, y1, z], P(a, r1, y1), P(b, r1, y1), [x, y1, z], tapa); } return this; }
  /** Barra de sección cuadrada entre dos puntos. */
  barra(a, b, g, id) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), t = d.map((v) => v / l), up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]], m = Math.hypot(...s), S = s.map((v) => (v / m) * g / 2), U = [S[1] * t[2] - S[2] * t[1], S[2] * t[0] - S[0] * t[2], S[0] * t[1] - S[1] * t[0]], P = (o, i, j) => o.map((v, k) => v + S[k] * i + U[k] * j), C = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; for (let i = 0; i < 4; i++) { const [p, q] = [C[i], C[(i + 1) % 4]]; this.q(P(a, ...p), P(b, ...p), P(b, ...q), P(a, ...q), id); } return this; }
}
