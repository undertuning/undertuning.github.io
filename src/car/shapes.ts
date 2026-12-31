import { MeshBuilder, V3, RGB, hex, L } from '../game/meshbuilder';
import { hash3 } from '../game/rng';
import { ARCH_R, BodySpec, WHEEL_R, WHEEL_Y, WHEEL_Z } from './bodySpec';

/** Máscaras de material del coche (van en el canal "capa" del vértice). */
export const M = { TRIM: 0, PAINT: 1, CARBON: 2, RIM: 3, METAL: 4, GLASS: 5, LIGHT: L.EMIS } as const;
const W: RGB = [1, 1, 1], BLK: RGB = [0.05, 0.05, 0.06], DRK: RGB = [0.1, 0.1, 0.115], GRY: RGB = [0.42, 0.43, 0.46];

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Dibuja en ambos lados: s = 1 lado +X, s = -1 espejo con el giro invertido. */
class Sym {
  constructor(public b: MeshBuilder) {}
  q(a: V3, b: V3, c: V3, d: V3, col: RGB, m: number, alt = false) {
    for (const s of [1, -1]) {
      const f = (p: V3): V3 => [p[0] * s, p[1], p[2]];
      const [A, B, C, D] = s > 0 ? [a, b, c, d] : [b, a, d, c];
      const P = [A, B, C, D].map(f);
      if (alt) { this.b.tri(P[0], P[1], P[3], col, m); this.b.tri(P[1], P[2], P[3], col, m); }
      else { this.b.tri(P[0], P[1], P[2], col, m); this.b.tri(P[0], P[2], P[3], col, m); }
    }
  }
  t(a: V3, b: V3, c: V3, col: RGB, m: number) {
    this.b.tri(a, b, c, col, m);
    this.b.tri([-b[0], b[1], b[2]], [-a[0], a[1], a[2]], [-c[0], c[1], c[2]], col, m);
  }
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, col: RGB, m: number, taper = 0) {
    this.b.box(cx, cy, cz, sx, sy, sz, col, m, { taper }); this.b.box(-cx, cy, cz, sx, sy, sz, col, m, { taper });
  }
  bar(a: V3, b: V3, w: number, col: RGB, m: number, sides = 4) {
    this.b.bar(a, b, w, col, m, w, sides); this.b.bar([-a[0], a[1], a[2]], [-b[0], b[1], b[2]], w, col, m, w, sides);
  }
}

/** Superficie paramétrica de la carrocería: columna i (0 = punta, N = cola), fila j (0 = bajo, 4 = canto). */
export class BodyGrid {
  g: V3[][] = [];
  n: [number, number][] = [];
  readonly iBumperF = 5; iArchF = 6; iDoor = 0; iArchR = 0; iTail = 0; last = 0;
  constructor(public s: BodySpec) {
    const cols: { x: number; z: number; low: number; S: number; T: number; ins: number; arch: number }[] = [];
    const push = (c: number[], arch = 0) => cols.push({ x: c[0], z: c[1], low: c[2], S: c[3], T: c[4], ins: c[5], arch });
    const arch = (k: 0 | 1) => {
      for (let i = 0; i <= 6; i++) {
        const t = (i / 6) * Math.PI, e = Math.abs(i - 3) / 3;
        const a = k === 0 ? s.nose[5] : s.door[5], b = k === 0 ? s.door[0] : s.tail[0], f = i / 6;
        const L1 = (q: number) => a[q] + (b[q] - a[q]) * f;
        const bulge = 1 - e * e;
        cols.push({
          x: L1(0) + (s.archX[k] - L1(0)) * bulge, z: WHEEL_Z[k] + Math.cos(t) * ARCH_R, low: WHEEL_Y + Math.sin(t) * ARCH_R,
          S: L1(3) + (s.archS[k] - (a[3] + b[3]) / 2) * bulge, T: L1(4) + (s.archT[k] - (a[4] + b[4]) / 2) * bulge, ins: L1(5), arch: 1,
        });
      }
    };
    s.nose.forEach((c) => push(c)); this.iArchF = cols.length; arch(0);
    this.iDoor = cols.length; s.door.forEach((c) => push(c)); this.iArchR = cols.length; arch(1);
    this.iTail = cols.length; s.tail.forEach((c) => push(c)); this.last = cols.length - 1;
    cols.forEach((c, i) => {
      const p = cols[Math.max(0, i - 1)], q = cols[Math.min(this.last, i + 1)];
      let nx = -(q.z - p.z), nz = q.x - p.x; // normal en planta
      const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (i === 0) { nx = 0; nz = 1; } if (i === this.last) { nx = 0; nz = -1; }
      this.n.push([nx, nz]);
      const at = (off: number, y: number): V3 => {
        const h = hash3(c.x, y, c.z) - 0.5, k = off + h * 0.022;
        return [Math.max(0, c.x + nx * k) * (i === 0 || i === this.last ? 0 : 1), y + (hash3(y, c.z, c.x) - 0.5) * 0.008, c.z + nz * k];
      };
      const fl = c.arch ? s.flare : 0;
      const y1 = c.arch ? Math.max(c.low + 0.028, 0.34) : 0.34, y2 = c.arch ? Math.max(c.low + 0.075, 0.51) : 0.51;
      this.g.push([
        at(fl - (c.arch ? 0 : 0.02), c.low), at(fl + 0.006, y1), at(fl * 0.55 - 0.014, Math.min(y2, c.S - 0.02)), at(0.004, c.S), at(-c.ins, c.T),
      ]);
    });
  }
  /** Punto en coordenadas continuas con separación hacia afuera. */
  p(i: number, j: number, off = 0): V3 {
    const i0 = Math.min(this.last - 1, Math.floor(i)), j0 = Math.min(3, Math.floor(j)), u = i - i0, v = j - j0;
    const q = lp(lp(this.g[i0][j0], this.g[i0 + 1][j0], u), lp(this.g[i0][j0 + 1], this.g[i0 + 1][j0 + 1], u), v);
    const nx = this.n[i0][0] + (this.n[i0 + 1][0] - this.n[i0][0]) * u, nz = this.n[i0][1] + (this.n[i0 + 1][1] - this.n[i0][1]) * u;
    return [Math.max(0, q[0] + nx * off), q[1], q[2] + nz * off];
  }
  /** Calcomanía que sigue la carrocería entre dos curvas de fila. */
  strip(S: Sym, i0: number, i1: number, lo: (t: number) => number, hi: (t: number) => number, off: number, col: RGB, m: number, step = 0.5) {
    const cuts = [i0]; for (let k = Math.floor(i0 / step) * step + step; k < i1 - 1e-6; k += step) if (k > i0 + 1e-6) cuts.push(k); cuts.push(i1);
    for (let k = 0; k < cuts.length - 1; k++) {
      const a = cuts[k], b = cuts[k + 1], ta = (a - i0) / (i1 - i0), tb = (b - i0) / (i1 - i0);
      const js = [0, 1, 2, 3, 4], La = lo(ta), Lb = lo(tb), Ha = hi(ta), Hb = hi(tb);
      const fr = [0, ...js.map((j) => (j - La) / (Ha - La)).filter((f) => f > 0.05 && f < 0.95), 1];
      for (let r = 0; r < fr.length - 1; r++) {
        S.q(this.p(a, La + (Ha - La) * fr[r], off), this.p(b, Lb + (Hb - Lb) * fr[r], off),
          this.p(b, Lb + (Hb - Lb) * fr[r + 1], off), this.p(a, La + (Ha - La) * fr[r + 1], off), col, m);
      }
    }
  }
}

export type Out = { solid: MeshBuilder; glass: MeshBuilder; lights: MeshBuilder };
export const mkOut = (): Out => {
  const o = { solid: new MeshBuilder(), glass: new MeshBuilder(), lights: new MeshBuilder() };
  o.solid.jitter = 0.045; o.glass.jitter = 0.12; return o;
};

const HOOD_F = 0.86; // fracción del ancho que ocupa el cofre

function hoodPoint(G: BodyGrid, i: number, f: number, up = 0): V3 {
  const t = G.g[i][4], z = t[2], q = Math.max(0, Math.min(1, (2.2 - z) / 1.4));
  const crown = 0.02 + 0.05 * q, ridge = Math.exp(-(((f - 0.5) / 0.16) ** 2)) * 0.014 * Math.min(1, q * 3);
  return [t[0] * f, t[1] + crown * (1 - f * f) + ridge + up + (f > 0 && f < 1 ? (hash3(f, z, 1) - 0.5) * 0.01 : 0), z + (1 - f) * (i < 5 ? 0.0 : 0.03)];
}

/** Carrocería fija: costados, aletas, cabina, vidrios, interior y pasos de rueda. */
export function buildShell(G: BodyGrid, o: Out) {
  const S = new Sym(o.solid), s = G.s, N = G.last;
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) {
    const fb = i < 5 && j < 2, rb = i >= G.iTail && j < 2;
    if (fb || rb) continue;
    const a = G.g[i][j], b = G.g[i + 1][j], c = G.g[i + 1][j + 1], d = G.g[i][j + 1];
    // dos filas extra en puertas: más facetas grandes que atrapan luz
    if (j === 2 && i >= G.iDoor && i < G.iArchR - 1) {
      const m = lp(lp(a, b, 0.5), lp(c, d, 0.5), 0.5); m[0] += (hash3(m[0], m[1], m[2]) - 0.35) * 0.03;
      S.t(a, b, m, W, M.PAINT); S.t(b, c, m, W, M.PAINT); S.t(c, d, m, W, M.PAINT); S.t(d, a, m, W, M.PAINT);
    } else S.q(a, b, c, d, W, M.PAINT, (i + j) % 2 === 0);
  }
  // paso de rueda: labio hacia adentro y fondo negro
  for (const [i0, k] of [[G.iArchF, 0], [G.iArchR, 1]] as const) for (let i = i0; i < i0 + 6; i++) {
    const a = G.g[i][0], b = G.g[i + 1][0];
    S.q([a[0] - 0.4, a[1], a[2]], [b[0] - 0.4, b[1], b[2]], b, a, BLK, M.TRIM);
    void k;
  }
  // fondo
  const F = (x0: number, z0: number, x1: number, z1: number, y: number) => o.solid.quad([-x0, y, z0], [-x1, y, z1], [x1, y, z1], [x0, y, z0], BLK, M.TRIM);
  F(0.55, 2.05, 0.55, -2.05, 0.19); F(0.8, 0.9, 0.8, -0.82, 0.18);
  o.solid.box(0, 0.42, WHEEL_Z[0], 1.0, 0.44, 0.84, BLK, M.TRIM); o.solid.box(0, 0.45, WHEEL_Z[1], 1.0, 0.5, 0.84, BLK, M.TRIM);
  // refuerzos que se ven cuando se cae una defensa
  o.solid.box(0, 0.4, 1.9, 1.15, 0.3, 0.3, DRK, M.TRIM); o.solid.box(0, 0.42, 2.03, 1.1, 0.09, 0.06, GRY, M.METAL);
  o.solid.box(0, 0.42, -1.92, 1.25, 0.34, 0.3, DRK, M.TRIM); o.solid.box(0, 0.42, -2.06, 1.1, 0.09, 0.06, GRY, M.METAL);
  // aletas junto al cofre
  const cowl = G.iDoor + 1;
  for (let i = 1; i < cowl; i++) {
    S.q(hoodPoint(G, i, HOOD_F), G.g[i][4], G.g[i + 1][4], hoodPoint(G, i + 1, HOOD_F), W, M.PAINT, i % 2 === 0);
  }
  S.t(hoodPoint(G, 0, 0), G.g[1][4], hoodPoint(G, 1, HOOD_F), W, M.PAINT);
  // bandeja oscura bajo el cofre
  for (let i = 1; i < cowl; i++) S.q(hoodPoint(G, i, 0, -0.03), hoodPoint(G, i, 0.93, -0.03), hoodPoint(G, i + 1, 0.93, -0.03), hoodPoint(G, i + 1, 0, -0.03), BLK, M.TRIM);

  // --- cabina ---
  const B = s.base as V3[], T = s.top as V3[];
  const cw = G.g[cowl][4];
  // repisa entre canto y vidrio
  const edge = (z: number): V3 => {
    if (z >= B[0][2]) return B[0];
    for (let k = 0; k < 3; k++) if (z <= B[k][2] && z >= B[k + 1][2]) return lp(B[k], B[k + 1], (B[k][2] - z) / (B[k][2] - B[k + 1][2]));
    return B[3];
  };
  const iC = G.g.findIndex((c, i) => i > G.iArchR && c[4][2] < B[3][2]);
  for (let i = cowl; i < iC; i++) S.q(edge(G.g[i][4][2]), G.g[i][4], G.g[i + 1][4], edge(G.g[i + 1][4][2]), W, M.PAINT, i % 2 === 0);
  S.q(hoodPoint(G, cowl, 0, -0.02), hoodPoint(G, cowl, 1, -0.012), B[0], s.wsBase as V3, DRK, M.TRIM); // limpiaparabrisas
  S.t(hoodPoint(G, cowl, HOOD_F), cw, B[0], W, M.PAINT);
  // cajuela
  const dk = (i: number, f: number): V3 => { const t = G.g[i][4]; return [t[0] * f, t[1] + 0.016 * (1 - f * f), t[2]]; };
  const rb = s.rgBase as V3;
  S.q(rb, B[3], dk(iC, 0.8), dk(iC, 0), W, M.PAINT); S.t(B[3], G.g[iC][4], dk(iC, 0.8), W, M.PAINT);
  for (let i = iC; i < N; i++) {
    S.q(dk(i, 0), dk(i, 0.45), dk(i + 1, 0.45), dk(i + 1, 0), W, M.PAINT, i % 2 === 0);
    S.q(dk(i, 0.45), dk(i, 1), dk(i + 1, 1), dk(i + 1, 0.45), W, M.PAINT, i % 2 === 1);
  }
  // techo facetado
  const roof = (k: number, f: number): V3 => {
    const e = T[k], c0 = [s.wsTop, [0, T[1][1] + s.crown, T[1][2]], [0, T[2][1] + s.crown, T[2][2]], s.rgTop][k] as V3;
    const p = lp(c0, e, f); p[1] += Math.sin(f * Math.PI) * 0.012; if (f > 0 && f < 1) p[1] += (hash3(k, f, 2) - 0.5) * 0.014; return p;
  };
  for (let k = 0; k < 3; k++) for (const [f0, f1] of [[0, 0.5], [0.5, 1]]) S.q(roof(k, f0), roof(k, f1), roof(k + 1, f1), roof(k + 1, f0), W, M.PAINT, (k + (f0 ? 1 : 0)) % 2 === 0);

  // marco + vidrio: a,b abajo; c,d arriba (antihorario desde fuera)
  const framed = (a: V3, b: V3, c: V3, d: V3, m: [number, number, number, number], fc: [RGB, number][], split = 1) => {
    const P = (u: number, v: number) => lp(lp(a, b, u), lp(d, c, u), v);
    const [l, bt, r, t] = m, A = P(l, bt), Bq = P(1 - r, bt), C = P(1 - r, 1 - t), D = P(l, 1 - t);
    S.q(a, b, Bq, A, ...fc[1]); S.q(b, c, C, Bq, ...fc[2]); S.q(c, d, D, C, ...fc[3]); S.q(d, a, A, D, ...fc[0]);
    const g = new Sym(o.glass);
    for (let k = 0; k < split; k++) {
      const u0 = k / split, u1 = (k + 1) / split;
      g.q(lp(A, Bq, u0), lp(A, Bq, u1), lp(D, C, u1), lp(D, C, u0), W, M.GLASS, k % 2 === 0);
    }
  };
  const pt: [RGB, number] = [W, M.PAINT], bk: [RGB, number] = [BLK, M.TRIM];
  framed(s.wsBase as V3, B[0], T[0], s.wsTop as V3, [0, 0.05, 0.06, 0.07], [bk, bk, pt, bk], 2);
  framed(B[3], rb, s.rgTop as V3, T[3], [0.08, 0.07, 0, 0.07], [bk, bk, bk, bk], 2);
  framed(B[0], B[1], T[1], T[0], [0.09, 0.07, 0.035, 0.08], [pt, bk, bk, bk], 2);
  framed(B[1], B[2], T[2], T[1], [0.045, 0.1, 0.1, 0.1], [bk, bk, bk, bk], 1);
  S.q(B[2], B[3], T[3], T[2], W, M.PAINT);
  // interior
  const RED: RGB = [0.42, 0.07, 0.06];
  o.solid.box(0, 0.72, -0.35, 1.36, 0.1, 2.0, BLK, M.TRIM); o.solid.box(0, 0.84, 0.62, 1.4, 0.16, 0.3, BLK, M.TRIM);
  for (const x of [-0.36, 0.36]) { o.solid.box(x, 0.86, -0.34, 0.44, 0.44, 0.13, RED, M.TRIM, { taper: 0.18 }); o.solid.box(x, 1.12, -0.36, 0.2, 0.1, 0.08, RED, M.TRIM); }
  o.solid.box(0, 0.86, -1.05, 1.2, 0.2, 0.4, BLK, M.TRIM);
  const wc: V3 = [0.36, 0.95, 0.36]; for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, b = ((k + 1) / 6) * 6.283; o.solid.bar([wc[0] + Math.cos(a) * 0.15, wc[1] + Math.sin(a) * 0.14, wc[2] - Math.sin(a) * 0.05], [wc[0] + Math.cos(b) * 0.15, wc[1] + Math.sin(b) * 0.14, wc[2] - Math.sin(b) * 0.05], 0.03, DRK, M.TRIM); }
  // manija, línea de puerta y tapa de gasolina
  const seam = (i: number, j0: number, j1: number) => G.strip(S, i, i + 0.035, () => j0, () => j1, 0.004, [0.03, 0.03, 0.035], M.TRIM);
  seam(G.iDoor + 1.1, 0.4, 3.95); seam(G.iArchR - 1.05, 0.9, 3.95);
  G.strip(S, G.iArchR - 1.75, G.iArchR - 1.35, () => 2.85, () => 3.05, 0.012, DRK, M.TRIM);
  // rejilla tras la rueda delantera
  for (let k = 0; k < 3; k++) G.strip(S, G.iDoor + 0.12 + k * 0.04, G.iDoor + 0.85, () => 1.75 + k * 0.38, () => 1.95 + k * 0.38, 0.006, BLK, M.TRIM);
}

// ------------------------------------------------------------------ slots
type Build = (G: BodyGrid, o: Out) => void;
const bumperSkin = (G: BodyGrid, S: Sym, a: number, b: number, push: number, drop: number) => {
  const P = (i: number, j: number): V3 => { const p = G.p(i, j, j === 0 ? push : j === 1 ? push * 0.6 : 0); if (j === 0) p[1] -= drop; return p; };
  for (let i = a; i < b; i++) for (let j = 0; j < 2; j++) S.q(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), W, M.PAINT, (i + j) % 2 === 1);
  return P;
};
/** Labio/splitter horizontal que sigue la planta del coche. */
const lip = (G: BodyGrid, S: Sym, a: number, b: number, y: number, th: number, out: number, col: RGB, m: number, inn = 0.12) => {
  const P = (i: number, o: number, yy: number): V3 => { const p = G.p(i, 0, o); return [i === 0 || i === G.last ? 0 : p[0], yy, p[2]]; };
  for (let i = a; i < b; i++) {
    S.q(P(i, out, y), P(i + 1, out, y), P(i + 1, out, y + th), P(i, out, y + th), col, m);
    S.q(P(i, out, y + th), P(i + 1, out, y + th), P(i + 1, -inn, y + th), P(i, -inn, y + th), col, m);
    S.q(P(i, -inn, y), P(i + 1, -inn, y), P(i + 1, out, y), P(i, out, y), col, m);
  }
};
const cooler = (G: BodyGrid, o: Out, i1: number, j0: number, j1: number, f = 0.03) => {
  const S = new Sym(o.solid);
  G.strip(S, 0, i1, () => j0, () => j1, f, BLK, M.TRIM);
  for (let k = 0; k < 5; k++) { const a = j0 + ((j1 - j0) * (k + 0.25)) / 5; G.strip(S, 0, i1 - 0.15, () => a, () => a + ((j1 - j0) / 5) * 0.55, f + 0.007, GRY, M.METAL); }
};

export const SHAPES: Record<string, Record<string, Build>> = {
  defensaDelantera: {
    calle: (G, o) => {
      const S = new Sym(o.solid); bumperSkin(G, S, 0, 5, 0.03, 0.01);
      cooler(G, o, 1.7, 0.75, 1.65);
      G.strip(S, 2.5, 3.9, () => 0.7, (t) => 1.5 - t * 0.35, 0.026, BLK, M.TRIM);
      lip(G, S, 0, 5, 0.135, 0.03, 0.05, DRK, M.TRIM);
    },
    circuito: (G, o) => {
      const S = new Sym(o.solid); bumperSkin(G, S, 0, 5, 0.055, 0.03);
      cooler(G, o, 2.15, 0.5, 1.75, 0.052);
      G.strip(S, 2.6, 4.2, (t) => 0.4 + t * 0.15, (t) => 1.65 - t * 0.5, 0.044, BLK, M.TRIM);
      G.strip(S, 2.9, 3.05, () => 0.45, () => 1.5, 0.05, W, M.PAINT);
      lip(G, S, 0, 5, 0.105, 0.025, 0.13, BLK, M.CARBON);
      for (const j of [0.95, 1.55]) { const a = G.p(3.7, j, 0.02), b = G.p(4.85, j + 0.3, 0.02), c = G.p(4.2, j + 0.12, 0.15); S.t(a, c, b, BLK, M.CARBON); S.t(b, c, a, BLK, M.CARBON); }
      S.bar([0.42, 0.13, 2.3], [0.4, 0.3, 2.2], 0.02, GRY, M.METAL);
    },
    drift: (G, o) => {
      const S = new Sym(o.solid); bumperSkin(G, S, 0, 5, 0.075, 0.045);
      cooler(G, o, 1.95, 0.65, 1.85, 0.068);
      G.strip(S, 2.35, 3.4, () => 0.55, () => 1.5, 0.05, BLK, M.TRIM);
      G.strip(S, 3.75, 4.6, (t) => 0.6 + 0.1 * t, (t) => 1.2 - 0.2 * t, 0.055, BLK, M.TRIM);
      G.strip(S, 0, 5, () => 0.0, () => 0.22, 0.09, W, M.PAINT);
      lip(G, S, 0, 5, 0.095, 0.035, 0.1, W, M.PAINT);
      lip(G, S, 0, 5, 0.075, 0.02, 0.12, DRK, M.TRIM);
    },
  },
  defensaTrasera: {
    calle: (G, o) => {
      const S = new Sym(o.solid), a = G.iTail; bumperSkin(G, S, a, G.last, 0.02, 0.0);
      G.strip(S, G.last - 2.2, G.last, () => 0.0, () => 0.55, 0.03, DRK, M.TRIM);
    },
    circuito: (G, o) => {
      const S = new Sym(o.solid), a = G.iTail; bumperSkin(G, S, a, G.last, 0.035, 0.03);
      G.strip(S, G.last - 2.4, G.last, () => 0.0, () => 0.85, 0.045, BLK, M.TRIM);
      for (const x of [0.1, 0.27, 0.45]) S.box(x, 0.2, -2.16, 0.02, 0.17, 0.3, BLK, M.CARBON);
      lip(G, S, a + 1, G.last, 0.17, 0.025, 0.07, BLK, M.CARBON, 0.3);
    },
    drift: (G, o) => {
      const S = new Sym(o.solid), a = G.iTail; bumperSkin(G, S, a, G.last, 0.06, 0.05);
      G.strip(S, a + 0.5, a + 1.8, () => 0.35, () => 1.2, 0.065, BLK, M.TRIM);
      G.strip(S, G.last - 1.2, G.last, () => 0.0, () => 0.6, 0.065, BLK, M.TRIM);
      lip(G, S, a, G.last, 0.145, 0.03, 0.08, W, M.PAINT, 0.2);
      for (const x of [0.16]) S.box(x, 0.2, -2.24, 0.03, 0.13, 0.1, BLK, M.TRIM);
    },
  },
  faldones: {
    calle: (G, o) => { const S = new Sym(o.solid); S.box(0.835, 0.165, 0.04, 0.07, 0.075, 1.68, W, M.PAINT); },
    aero: (G, o) => {
      const S = new Sym(o.solid); S.box(0.85, 0.16, 0.04, 0.09, 0.1, 1.68, W, M.PAINT); S.box(0.885, 0.105, 0.04, 0.11, 0.022, 1.66, BLK, M.CARBON);
      const z = -0.78; S.t([0.93, 0.11, z], [0.93, 0.11, z + 0.02], [0.93, 0.3, z], BLK, M.CARBON);
      S.q([0.935, 0.11, z + 0.26], [0.935, 0.11, z], [0.935, 0.26, z], [0.935, 0.12, z + 0.24], BLK, M.CARBON);
    },
  },
  cofre: {
    liso: (G, o) => hood(G, o, M.PAINT, 'liso'), toma: (G, o) => hood(G, o, M.PAINT, 'toma'), carbono: (G, o) => hood(G, o, M.CARBON, 'vent'),
    carbonoToma: (G, o) => hood(G, o, M.CARBON, 'toma'),
  },
  spoiler: {
    ninguno: () => {},
    cola: (G, o) => {
      const S = new Sym(o.solid), N = G.last;
      const at = (i: number, up: number, b: number): V3 => { const p = G.g[i][4]; return [i === N ? 0 : p[0] * 0.97, p[1] + up, p[2] + b]; };
      for (let i = N - 3; i < N; i++) {
        S.q(at(i, 0.09, -0.05), at(i + 1, 0.09, -0.05), at(i + 1, 0, 0.2), at(i, 0, 0.2), W, M.PAINT);
        S.q(at(i, 0, 0.0), at(i + 1, 0, 0.0), at(i + 1, 0.09, -0.05), at(i, 0.09, -0.05), W, M.PAINT);
      }
    },
    medio: (G, o) => {
      const S = new Sym(o.solid), y = G.g[G.last][4][1];
      wing(o.solid, y + 0.17, -2.02, 0.79, 0.24, 0.035, W, M.PAINT); S.box(0.77, y + 0.08, -2.0, 0.045, 0.2, 0.2, W, M.PAINT, 0.12);
    },
    gt: (G, o) => {
      const S = new Sym(o.solid), y = G.g[G.last][4][1];
      wing(o.solid, y + 0.36, -2.08, 0.88, 0.3, 0.03, BLK, M.CARBON);
      S.box(0.885, y + 0.36, -2.09, 0.018, 0.2, 0.36, BLK, M.CARBON);
      S.bar([0.44, y - 0.01, -1.86], [0.44, y + 0.35, -2.06], 0.032, BLK, M.TRIM); S.bar([0.44, y - 0.01, -2.06], [0.44, y + 0.35, -2.1], 0.032, BLK, M.TRIM);
      S.bar([0.44, y + 0.13, -1.95], [0.44, y + 0.13, -2.08], 0.026, BLK, M.TRIM); S.box(0.44, y + 0.005, -1.96, 0.09, 0.015, 0.3, BLK, M.TRIM);
    },
  },
  espejos: {
    serie: (G, o) => { const S = new Sym(o.solid); S.box(0.93, 0.985, 0.42, 0.17, 0.115, 0.1, W, M.PAINT, 0.16); S.bar([0.8, 0.93, 0.44], [0.88, 0.96, 0.42], 0.035, BLK, M.TRIM); S.box(0.93, 0.985, 0.367, 0.14, 0.085, 0.01, [0.5, 0.55, 0.62], M.METAL); },
    aero: (G, o) => { const S = new Sym(o.solid); S.box(0.95, 1.0, 0.42, 0.13, 0.085, 0.13, BLK, M.CARBON, 0.2); S.bar([0.79, 0.93, 0.46], [0.9, 0.98, 0.42], 0.022, BLK, M.TRIM); },
  },
  escape: {
    simple: (G, o) => { o.solid.bar([0.5, 0.24, -1.95], [0.5, 0.245, -2.3], 0.13, GRY, M.METAL, 0.14, 8); o.solid.bar([0.5, 0.245, -2.295], [0.5, 0.245, -2.301], 0.115, BLK, M.TRIM, 0.0, 8); },
    doble: (G, o) => { const S = new Sym(o.solid); S.bar([0.52, 0.24, -1.95], [0.52, 0.245, -2.29], 0.11, GRY, M.METAL, 8); S.bar([0.52, 0.245, -2.285], [0.52, 0.245, -2.292], 0.09, BLK, M.TRIM, 8); },
    titanio: (G, o) => { o.solid.bar([0.46, 0.25, -1.9], [0.48, 0.3, -2.34], 0.18, [0.38, 0.42, 0.62], M.METAL, 0.19, 8); o.solid.bar([0.48, 0.3, -2.335], [0.48, 0.3, -2.342], 0.16, BLK, M.TRIM, 0, 8); },
  },
  focosDelanteros: {
    filo: (G, o) => {
      housing(G, o); const S = new Sym(o.lights);
      G.strip(S, 2.15, 3.3, (t) => 2.55 - 0.1 * t, (t) => 3.45 + 0.1 * t, 0.022, [1, 1, 1], M.LIGHT);
      G.strip(S, 3.55, 4.6, (t) => 2.6 + 0.5 * t, () => 3.6, 0.022, [0.75, 0.75, 0.75], M.LIGHT);
    },
    aros: (G, o) => {
      housing(G, o);
      for (const i of [2.55, 3.5]) for (const s of [1, -1]) {
        const c = G.p(i, 3.0, 0.03), n = G.n[Math.round(i)], R = 0.062;
        for (let k = 0; k < 8; k++) {
          const f = (t: number, r: number, off = 0): V3 => [s * (c[0] - n[1] * Math.cos(t) * r * -1 + n[0] * off), c[1] + Math.sin(t) * r, c[2] - n[0] * Math.cos(t) * r + n[1] * off];
          const a = (k / 8) * 6.283 * s, b = ((k + 1) / 8) * 6.283 * s;
          o.lights.tri(f(a, 0, 0.012), f(a, R * 0.62), f(b, R * 0.62), [1, 1, 1], M.LIGHT);
          o.lights.quad(f(a, R * 0.8), f(a, R), f(b, R), f(b, R * 0.8), [0.85, 0.85, 0.85], M.LIGHT);
        }
      }
    },
    navaja: (G, o) => {
      housing(G, o); const S = new Sym(o.lights);
      G.strip(S, 2.1, 4.7, (t) => 3.3 + 0.05 * t, (t) => 3.62 + 0.15 * t, 0.022, [1, 1, 1], M.LIGHT);
      G.strip(S, 2.3, 2.9, () => 2.4, () => 2.95, 0.022, [0.9, 0.9, 0.9], M.LIGHT);
    },
  },
  focosTraseros: {
    bloque: (G, o) => {
      const S = new Sym(o.lights), a = G.iTail; tailHousing(G, o);
      G.strip(S, a + 1.75, a + 3.6, (t) => 2.55, (t) => 3.3 - 0.12 * t, 0.016, [1, 0.1, 0.06], M.LIGHT);
      G.strip(S, a + 1.3, a + 1.7, () => 2.55, () => 3.33, 0.016, [1, 0.45, 0.05], M.LIGHT);
      G.strip(S, a + 2.2, a + 3.2, () => 2.72, () => 2.92, 0.021, [1, 0.42, 0.3], M.LIGHT);
    },
    barra: (G, o) => {
      const S = new Sym(o.lights), a = G.iTail; tailHousing(G, o); G.strip(new Sym(o.solid), a + 3.5, G.last, () => 2.2, () => 3.35, 0.008, BLK, M.TRIM);
      G.strip(S, a + 1.3, G.last, () => 2.75, () => 3.1, 0.018, [1, 0.12, 0.08], M.LIGHT);
      G.strip(S, a + 1.3, a + 3.1, () => 2.35, () => 2.6, 0.018, [0.8, 0.06, 0.05], M.LIGHT);
    },
    doble: (G, o) => {
      const S = new Sym(o.lights), a = G.iTail; tailHousing(G, o);
      G.strip(S, a + 1.45, a + 2.35, () => 2.55, () => 3.28, 0.016, [1, 0.1, 0.06], M.LIGHT); G.strip(S, a + 2.55, a + 3.5, () => 2.55, () => 3.2, 0.016, [1, 0.1, 0.06], M.LIGHT);
      G.strip(S, a + 1.7, a + 2.1, () => 2.75, () => 3.02, 0.02, [1, 0.5, 0.35], M.LIGHT); G.strip(S, a + 2.8, a + 3.25, () => 2.75, () => 2.98, 0.02, [1, 0.5, 0.35], M.LIGHT);
    },
  },
};

function housing(G: BodyGrid, o: Out) {
  G.strip(new Sym(o.solid), 1.95, 4.9, (t) => 2.25 + 0.35 * t, (t) => 3.72 + 0.14 * t, 0.01, [0.07, 0.07, 0.085], M.TRIM);
}
function tailHousing(G: BodyGrid, o: Out) {
  G.strip(new Sym(o.solid), G.iTail + 1.15, G.iTail + 3.75, (t) => 2.38, (t) => 3.46 - 0.12 * t, 0.008, [0.12, 0.02, 0.02], M.TRIM);
}
function hood(G: BodyGrid, o: Out, m: number, kind: 'liso' | 'toma' | 'vent') {
  const S = new Sym(o.solid), cowl = G.iDoor + 1, F = [0, 0.3, 0.58, HOOD_F - 0.015], col: RGB = m === M.CARBON ? [0.1, 0.1, 0.11] : W;
  for (let i = 1; i < cowl; i++) for (let k = 0; k < 3; k++) {
    S.q(hoodPoint(G, i, F[k]), hoodPoint(G, i, F[k + 1]), hoodPoint(G, i + 1, F[k + 1]), hoodPoint(G, i + 1, F[k]), col, m, (i + k) % 2 === 0);
  }
  S.t(hoodPoint(G, 0, 0), hoodPoint(G, 1, F[3]), hoodPoint(G, 1, 0), col, m);
  const at = (z: number, x: number, up: number): V3 => { // sobre el cofre
    let i = 1; while (i < cowl - 1 && G.g[i + 1][4][2] > z) i++;
    const a = G.g[i][4], b = G.g[i + 1][4], t = (a[2] - z) / (a[2] - b[2]), w = a[0] + (b[0] - a[0]) * t;
    const p = lp(hoodPoint(G, i, Math.min(1, x / w)), hoodPoint(G, i + 1, Math.min(1, x / w)), t); return [x, p[1] + up, z];
  };
  if (kind === 'toma') {
    const f = 1.62, r = 1.12, w = 0.24;
    S.q(at(f, 0, 0.012), at(f, w, 0.012), at(f, w, 0.085), at(f, 0, 0.095), BLK, M.TRIM);
    S.q(at(f, 0, 0.1), at(f, w, 0.09), at(r, w * 0.9, 0.0), at(r, 0, 0.0), col, m); S.t(at(f, w, 0.0), at(r, w * 0.9, 0), at(f, w, 0.09), col, m);
    S.q(at(f + 0.02, 0, 0.085), at(f + 0.02, w + 0.02, 0.075), at(f - 0.02, w + 0.01, 0.1), at(f - 0.02, 0, 0.11), col, m);
  }
  if (kind === 'vent') for (const [z, x0, x1] of [[1.5, 0.16, 0.42], [1.38, 0.17, 0.44], [1.26, 0.18, 0.46]]) {
    S.q(at(z, x0, 0.008), at(z - 0.05, x1, 0.008), at(z - 0.11, x1, 0.01), at(z - 0.06, x0, 0.01), BLK, M.TRIM);
    S.q(at(z + 0.012, x0, 0.006), at(z - 0.038, x1, 0.006), at(z - 0.055, x1, 0.026), at(z - 0.005, x0, 0.026), col, m);
  }
}
function wing(b: MeshBuilder, y: number, z: number, hw: number, ch: number, th: number, col: RGB, m: number) {
  const n = 6, P = (k: number, dz: number, dy: number): V3 => { const x = -hw + (2 * hw * k) / n, e = Math.abs(x / hw); return [x, y + dy - 0.025 * e * e, z + dz]; };
  for (let k = 0; k < n; k++) {
    const A = (dz: number, dy: number) => [P(k, dz, dy), P(k + 1, dz, dy)] as const;
    const [f0, f1] = A(ch * 0.5, 0), [r0, r1] = A(-ch * 0.5, 0.055), [u0, u1] = A(-0.02, th + 0.01), [d0, d1] = A(0, -0.012);
    b.quad(f0, f1, u1, u0, col, m); b.quad(u0, u1, r1, r0, col, m); b.quad(d0, d1, f1, f0, col, m); b.quad(r0, r1, d1, d0, col, m);
  }
  void add;
}

// ------------------------------------------------------------------ ruedas (eje X, cara exterior +X)
/** diam en pulgadas: la llanta mide siempre lo mismo por fuera; un rin más grande deja menos hule. */
export function buildWheel(rim: string, tire: string, diam = 17): MeshBuilder {
  const b = new MeshBuilder(); b.jitter = 0.04;
  const R = WHEEL_R, r = Math.min(R - 0.026, (tire === 'perfilBajo' ? 0.262 : tire === 'grueso' ? 0.225 : 0.245) + (diam - 17) * 0.0135), w = 0.125, n = 18;
  const C = (k: number, rad: number, x: number): V3 => [x, Math.sin((k / n) * 6.2832) * rad, Math.cos((k / n) * 6.2832) * rad];
  const TR: RGB = [0.075, 0.072, 0.085], TS: RGB = tire === 'letras' ? [0.09, 0.09, 0.1] : [0.095, 0.09, 0.105], X = 0.106;
  for (let k = 0; k < n; k++) {
    const q = (ra: number, xa: number, rb: number, xb: number, c: RGB, m: number) => b.quad(C(k, ra, xa), C(k + 1, ra, xa), C(k + 1, rb, xb), C(k, rb, xb), c, m);
    q(R, w * 0.8, R, -w * 0.8, k % 2 ? TR : [0.1, 0.1, 0.11], M.TRIM); // banda
    b.quad(C(k + 1, R, w * 0.8), C(k, R, w * 0.8), C(k, r, X), C(k + 1, r, X), tire === 'letras' && k % 6 < 2 ? [0.82, 0.82, 0.8] : TS, M.TRIM);
    b.quad(C(k, R, -w * 0.8), C(k + 1, R, -w * 0.8), C(k + 1, r, -X), C(k, r, -X), TS, M.TRIM);
    b.quad(C(k + 1, r, X), C(k, r, X), C(k, r - 0.02, X + 0.006), C(k + 1, r - 0.02, X + 0.006), W, M.RIM); // labio
    b.quad(C(k, r - 0.02, X + 0.006), C(k, r - 0.032, -0.06), C(k + 1, r - 0.032, -0.06), C(k + 1, r - 0.02, X + 0.006), [0.75, 0.75, 0.75], M.RIM); // barril
    b.tri(C(k + 1, r - 0.03, -0.05), C(k, r - 0.03, -0.05), [-0.05, 0, 0], [0.06, 0.06, 0.07], M.TRIM);
    b.tri(C(k + 1, 0.15, -0.03), C(k, 0.15, -0.03), [-0.03, 0, 0], [0.3, 0.3, 0.33], M.METAL); // disco de freno
  }
  const spoke = (t: number, w0: number, w1: number, r0: number, r1: number, x0: number, x1: number) => {
    const d: V3 = [0, Math.sin(t), Math.cos(t)], s: V3 = [0, Math.cos(t), -Math.sin(t)];
    const P = (rad: number, side: number, x: number): V3 => [x, d[1] * rad + s[1] * side, d[2] * rad + s[2] * side];
    const a = P(r0, -w0, x0), c = P(r0, w0, x0), e = P(r1, w1, x1), f = P(r1, -w1, x1), D = 0.035;
    b.quad(c, a, f, e, W, M.RIM);
    b.quad(a, P(r0, -w0, x0 - D), P(r1, -w1, x1 - D), f, [0.6, 0.6, 0.6], M.RIM); b.quad(P(r0, w0, x0 - D), c, e, P(r1, w1, x1 - D), [0.6, 0.6, 0.6], M.RIM);
  };
  const hub = X - 0.03, out = X - 0.004, re = r - 0.02;
  if (rim === 'seis') for (let k = 0; k < 6; k++) spoke((k / 6) * 6.2832, 0.034, 0.026, 0.03, re, hub, out);
  if (rim === 'cinco') for (let k = 0; k < 5; k++) { const t = (k / 5) * 6.2832; spoke(t - 0.1, 0.014, 0.018, 0.03, re, hub, out); spoke(t + 0.1, 0.014, 0.018, 0.03, re, hub, out); }
  if (rim === 'malla') for (let k = 0; k < 10; k++) { const t = (k / 10) * 6.2832; spoke(t, 0.012, 0.012, 0.04, re, hub, out); }
  if (rim === 'turbo') for (let k = 0; k < 12; k++) {
    const t = (k / 12) * 6.2832, t2 = ((k + 0.72) / 12) * 6.2832, p = (a: number, q: number, x: number): V3 => [x, Math.sin(a) * q, Math.cos(a) * q];
    b.quad(p(t2, 0.05, hub + 0.02), p(t, 0.05, hub + 0.02), p(t + 0.12, re, out + 0.004), p(t2 + 0.12, re, out + 0.004), W, M.RIM);
  }
  if (rim === 'siete') for (let k = 0; k < 7; k++) spoke((k / 7) * 6.2832, 0.02, 0.013, 0.03, re, hub, out);
  if (rim === 'estrella') for (let k = 0; k < 5; k++) { const t = (k / 5) * 6.2832; spoke(t, 0.022, 0.02, 0.03, re * 0.56, hub, hub + 0.012); spoke(t - 0.16, 0.013, 0.013, re * 0.5, re, hub + 0.01, out); spoke(t + 0.16, 0.013, 0.013, re * 0.5, re, hub + 0.01, out); }
  if (rim === 'hondo') { for (let k = 0; k < 5; k++) spoke((k / 5) * 6.2832, 0.036, 0.03, 0.03, re * 0.74, hub - 0.03, hub - 0.022); for (let k = 0; k < n; k++) b.quad(C(k + 1, re * 0.76, hub - 0.02), C(k, re * 0.76, hub - 0.02), C(k, re * 0.68, hub - 0.026), C(k + 1, re * 0.68, hub - 0.026), W, M.RIM); }
  if (rim === 'rally') for (let k = 0; k < 9; k++) { const t = (k / 9) * 6.2832; spoke(t, 0.024, 0.058, 0.03, re, hub, out - 0.006); }
  for (let k = 0; k < 6; k++) { // centro
    const p = (a: number, q: number, x: number): V3 => [x, Math.sin(a) * q, Math.cos(a) * q], a = (k / 6) * 6.2832, c = ((k + 1) / 6) * 6.2832;
    b.quad(p(c, 0.05, hub), p(a, 0.05, hub), p(a, 0.036, hub + 0.022), p(c, 0.036, hub + 0.022), W, M.RIM); b.tri(p(c, 0.036, hub + 0.022), p(a, 0.036, hub + 0.022), [hub + 0.022, 0, 0], [0.5, 0.5, 0.5], M.RIM);
  }
  return b;
}
export { Sym, BLK, DRK };
