import { BufferAttribute, Group, Matrix4, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three';
import { env, groundMaterial, haloMaterial, worldMaterial } from '../game/materials';
import { L, MeshBuilder, RGB, V3, hex, mul } from '../game/meshbuilder';
import { mulberry32, range } from '../game/rng';
import { Luces } from './bakedLights';
import type { Escena3D } from './bridgeScene';
import type { Tipo } from './cityLayout';
import { ambiente, congela, libera } from './cityScene';
import { Capas, fachada, halo, NEON } from './facade';
import { caminoNudo, cercaOtra, cruces, muebles, NUDO, pared, PITS_NUDO } from './nudoLayout';
import { NudoTrack } from './nudoTrack';
import { bolardo, cerezo, conteinerMar, contenedor, torii } from './props';
import { aplicaClima, LUNA, TONO, type Clima } from './clima';
import { cedeDe } from './rompibles';
import { Cielo } from './sky';
import type { Camino } from './types';
import { FICHA, hayUrbano, Urbano, type Pieza } from './urbano';

const C = 60, ASF = hex(0x565160), BAN = hex(0x7a707c), GUA = hex(0xa59aa6), HOR = hex(0x8f8794), HOR2 = hex(0x6a6374), TIERRA = hex(0x413a4c), PASTO = hex(0x35503f);
interface Celda { fac: MeshBuilder; prop: MeshBuilder; piso: MeshBuilder; halo: MeshBuilder; cono: MeshBuilder }

/** Escenario de El Nudo: todo se levanta a partir del trazo, así que calle, pared y dibujo siempre coinciden. */
export class NudoScene implements Escena3D {
  group = new Group(); luces = new Luces((nx, ny, nz, _y, o) => ambiente(nx, ny, nz, 2, o)); vista = 185; espejoOn = true; radioEspejo = 125;
  private cielo = new Cielo('noche', LUNA, TONO.luna); private celdas: { g: Group; x: number; z: number; e: Mesh | null }[] = []; private mats: ShaderMaterial[] = []; private M = new Map<string, Celda>();
  urb = new Urbano(); private postes: { s: number; lado: number; p: V3; yaw: number }[] = [];
  constructor() { this.niebla(); this.group.add(this.cielo, this.urb.group); }
  clima: Clima = 'luna'; /** Aplica el clima y cambia el cielo si hace falta. */
  niebla(c: Clima = this.clima) { if (c !== this.clima) { this.cielo.suelta(); this.group.remove(this.cielo); this.cielo = new Cielo('noche', LUNA, TONO[c]); this.group.add(this.cielo); this.clima = c; } aplicaClima(c); }
  private cel(x: number, z: number) { const k = `${Math.floor(x / C)},${Math.floor(z / C)}`; let c = this.M.get(k); if (!c) this.M.set(k, (c = { fac: new MeshBuilder(), prop: new MeshBuilder(), piso: new MeshBuilder(), halo: new MeshBuilder(), cono: new MeshBuilder() })); return c; }

  /** Punto a s metros y d a la derecha, sobre la superficie; `sube` en metros. */
  private P(c: Camino, s: number, d: number, sube = 0, plano = false): V3 { const m = c.en(s, d); return [m.x, m.y + (plano ? 0 : NudoTrack.peralte(m.k) * Math.max(-NUDO.CALLE, Math.min(NUDO.CALLE, d))) + sube, m.z]; }
  *construye(): Generator<number> {
    const c = caminoNudo(), r = mulberry32(5150), luz = this.luces;
    for (const _ of this.calle(c, true)) yield 0.08; for (const q of cruces()) for (const _ of this.calle(q.camino, false)) yield 0.14;
    for (const p of this.edificios(c, r)) yield 0.16 + p * 0.26; this.adornos(c, r); yield 0.5; this.terreno(r); yield 0.6; const T = this.torres();
    const mw = worldMaterial(), me = worldMaterial(true, 0.86), mg = groundMaterial({ wet: true }), mh = haloMaterial('round'), mc = haloMaterial('cone'); this.mats = [mw, me, mg, mh, mc]; const tm = new Mesh(T.geometry(), mw); tm.matrixAutoUpdate = false; tm.frustumCulled = false; this.group.add(tm); let k = 0;
    for (const [key, q] of this.M) {
      const [i, j] = key.split(',').map(Number), g = new Group(); q.fac.setGround(() => 0); for (const b of [q.fac, q.prop, q.piso]) b.bake(luz.hornea);
      const add = (b: MeshBuilder, m: ShaderMaterial, ro = 0) => { if (!b.tris) return null; const o = new Mesh(b.geometry(), m); o.renderOrder = ro; o.matrixAutoUpdate = false; for (const a of Object.values(o.geometry.attributes) as BufferAttribute[]) a.onUpload(libera); g.add(o); return o; };
      const f = add(q.fac, mw); let e: Mesh | null = null; if (f) { e = new Mesh(f.geometry, me); e.matrixAutoUpdate = false; e.renderOrder = -2; g.add(e); } add(q.prop, mw); add(q.piso, mg, -1); add(q.halo, mh, 5); add(q.cono, mc, 5); this.group.add(g); this.celdas.push({ g, x: (i + 0.5) * C, z: (j + 0.5) * C, e }); if (++k % 8 === 0) yield 0.62 + (0.36 * k) / this.M.size;
    }
    this.urb.hornea(luz); this.M.clear(); for (const q of this.celdas) congela(q.g); congela(tm); yield 1;
  }

  /** Asfalto, banqueta, guarnición; en alto, tablero con parapeto, faldón y columnas. */
  private *calle(c: Camino, propia: boolean) {
    const D = [-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4], paso = 3, P = (s: number, d: number, u = 0) => this.P(c, s, -d, u); // la calle es simétrica: con el lado invertido las caras miran hacia arriba
    for (let s = 0; s < c.largo - paso; s += paso) {
      if (s % 240 === 0) yield s; const t = s + paso, m = c.en(s + paso / 2), q = this.cel(m.x, m.z), W = pared(m.y), alto = m.y > 0.5;
      for (let i = 0; i < 6; i++) { const a = D[i], b = D[i + 1], k0 = q.piso.u.length; q.piso.tri(P(t, a), P(t, b), P(s, b), ASF, 2, [a, t, b, t, b, s]); q.piso.tri(P(t, a), P(s, b), P(s, a), ASF, 2, [a, t, b, s, a, s]); for (let k = k0 + 3; k < q.piso.u.length; k += 4) q.piso.u.a[k] = 8.05; }
      const w0 = pared(c.en(s).y), w1 = pared(c.en(t).y), h = alto ? 0 : 0.15;
      for (const e of [1, -1] as const) {
        const cara = (A: V3, B: V3, Cc: V3, Dd: V3, col: RGB, l: number = L.CONCRETE) => (e > 0 ? q.prop.quad(A, B, Cc, Dd, col, l, paso / 3, 0.5) : q.prop.quad(B, A, Dd, Cc, col, l, paso / 3, 0.5)), ro = NUDO.ROAD;
        if (e > 0) q.prop.quad(P(t, ro, h), P(t, w1, h), P(s, w0, h), P(s, ro, h), BAN, L.CONCRETE, 1, paso / 3); else q.prop.quad(P(t, -w1, h), P(t, -ro, h), P(s, -ro, h), P(s, -w0, h), BAN, L.CONCRETE, 1, paso / 3);
        if (!alto) cara(P(s, e * ro), P(t, e * ro), P(t, e * ro, h), P(s, e * ro, h), GUA, L.PLAIN);
        if (alto) {
          cara(P(s, e * w0), P(t, e * w1), P(t, e * w1, 0.92), P(s, e * w0, 0.92), HOR); const x0 = w0 + 0.32, x1 = w1 + 0.32; if (e > 0) q.prop.quad(P(t, w1, 0.92), P(t, x1, 0.92), P(s, x0, 0.92), P(s, w0, 0.92), HOR2); else q.prop.quad(P(t, -x1, 0.92), P(t, -w1, 0.92), P(s, -w0, 0.92), P(s, -x0, 0.92), HOR2);
          const baja = (u: number, w: number, y: number): V3 => { const p = P(u, e * w); return [p[0], y < 0 ? p[1] + y : 0 * p[1] - 0.12, p[2]]; }, lleno = m.y < 4.2 && propia, y0 = lleno ? 1 : -0.95; const A = baja(t, x1, y0), B = baja(s, x0, y0); cara(A, B, P(s, e * x0, 0.92), P(t, e * x1, 0.92), HOR);
          const f0 = P(s, e * (w0 - 0.02), 0.74), f1 = P(t, e * (w1 - 0.02), 0.74), LZ: RGB = propia ? [0.2, 0.85, 0.95] : [1, 0.45, 0.75]; cara(f0, f1, [f1[0], f1[1] + 0.07, f1[2]], [f0[0], f0[1] + 0.07, f0[2]], LZ, L.EMIS); if (Math.round(s / paso) % 5 === 0) { const g = P(s, e * (w0 - 1.2), 1); this.luces.pon(g[0], g[1], g[2], LZ, 0.42, 9); }
          const N: RGB = propia ? [0.2, 0.85, 0.95] : [1, 0.45, 0.75], a = P(t, e * (x1 + 0.04), -0.1), b = P(s, e * (x0 + 0.04), -0.1); cara(a, b, [b[0], b[1] + 0.14, b[2]], [a[0], a[1] + 0.14, a[2]], N, L.EMIS);
        }
      }
      if (alto && (m.y >= 4.2 || !propia)) { const x0 = w0 + 0.32, x1 = w1 + 0.32; q.prop.quad(P(s, -x0, -0.95), P(s, x0, -0.95), P(t, x1, -0.95), P(t, -x1, -0.95), HOR2, L.CONCRETE, 5, 1); }
      if (alto) for (let i = 0; i < 6; i += 2) q.prop.quad(P(t, D[i], -0.05), P(t, D[i + 2], -0.05), P(s, D[i + 2], -0.05), P(s, D[i], -0.05), hex(0x2b2735)); // cierra el tablero: aquí no hay charco que refleje la calle
      if (m.y > 3.6 && Math.round(s / paso) % 9 === 4) for (const d of [-5.4, 5.4]) { const p = this.P(c, s, d, 0, true); if (cercaOtra(p[0], p[2], propia ? s : 1e9, 60, m.y - 4) < 12.2) continue; q.prop.box(p[0], (p[1] - 0.9) / 2 - 0.1, p[2], 1.5, p[1] - 0.7, 1.5, HOR2, L.CONCRETE, { scale: 3, noBottom: true }); q.prop.box(p[0], p[1] - 1.35, p[2], 2.6, 0.8, 2.6, HOR, L.CONCRETE, { scale: 3 }); }
    }
  }

  /** Fachadas pegadas a la banqueta donde caben; donde pasa otra calle se deja abierto para que se vean los coches. */
  private *edificios(c: Camino, r: () => number): Generator<number> {
    let n = 0; const ult: Pieza[] = [];
    /** Un edificio de Tripo que quepa aquí sin meterse a otra calle ni repetir a sus vecinos. */
    const elige = (s: number, e: number): Pieza | null => {
      if (!hayUrbano() || r() > 0.74) return null; const ind = s > 1240 && s < 1700, O: Pieza[] = ind ? ['taller', 'parking', 'deptos', 'taller', 'oficinas'] : s > 2000 ? ['ramen', 'izakaya', 'karaoke', 'konbini', 'taller', 'juegos', 'ramen', 'izakaya'] : ['karaoke', 'konbini', 'deptos', 'ramen', 'parking', 'izakaya', 'oficinas', 'juegos'];
      for (let k = 0; k < 5; k++) { const id = O[Math.floor(r() * O.length)], w = FICHA[id].w + 0.35; if (ult.includes(id) || s + w > c.largo - 4) continue; const a = c.en(s), b = c.en(s + w), m = c.en(s + w / 2, e * (NUDO.CALLE + 4)), q = c.en(s + w / 2, e * (NUDO.CALLE + 9)); if (a.y < 0.04 && b.y < 0.04 && Math.abs(c.curva(s + w / 2)) * w < 0.16 && cercaOtra(m.x, m.z, s + w / 2, 85) > 23.5 && cercaOtra(q.x, q.z, s + w / 2, 85) > 19) return id; } return null;
    };
    for (const e of [1, -1] as const) {
      let abierto = 0; for (let s = 2; s < c.largo - 14;) {
        const casa = abierto > 0 ? null : elige(s, e), l = casa ? FICHA[casa].w + 0.35 : range(r, 8.5, 13), a = c.en(s), b = c.en(s + l), m = c.en(s + l / 2, e * (NUDO.CALLE + 4)), W = NUDO.CALLE;
        if (abierto <= 0 && r() < 0.09) abierto = 2 + Math.floor(r() * 3); const libre = a.y < 0.04 && b.y < 0.04 && cercaOtra(m.x, m.z, s + l / 2, 85) > 23.5 && abierto-- <= 0;
        const p = this.P(c, s, e * W, 0, true), q = this.P(c, s + l, e * W, 0, true), A = e > 0 ? q : p, B = e > 0 ? p : q, dx = B[0] - A[0], dz = B[2] - A[2], w = Math.hypot(dx, dz), tx = dx / w, tz = dz / w, nx = -tz, nz = tx, cl = this.cel(A[0] + dx / 2 + nx * 2, A[2] + dz / 2 + nz * 2);
        if (casa) { const f = FICHA[casa], kz = Math.min(1, 9 / f.d), v = r(); ult.push(casa); if (ult.length > 3) ult.shift(); this.urb.pon(casa, new Matrix4().set((tx * w) / (f.w + 0.35), 0, nx * kz, A[0] + dx / 2, 0, 1, 0, 0.1, (tz * w) / (f.w + 0.35), 0, nz * kz, A[2] + dz / 2, 0, 0, 0, 1), this.luces, cl.halo, v); }
        else if (libre) { const tipo: Tipo = s > 1240 && s < 1700 ? 'industrial' : s > 2000 ? 'calle' : 'avenida'; fachada(cl as Capas, this.luces, r as never, new Matrix4().set(tx, 0, nx, A[0], 0, 1, 0, 0, tz, 0, nz, A[2], 0, 0, 0, 1), w + 0.05, tipo); }
        else if (a.y < 0.6 || b.y < 0.6) { // barda baja con malla
          cl.prop.setMatrix(new Matrix4().set(tx, 0, nx, A[0], 0, 1, 0, Math.min(a.y, b.y), tz, 0, nz, A[2], 0, 0, 0, 1)); cl.prop.box(w / 2, 0.5, -0.15, w + 0.1, 1, 0.3, HOR, L.CONCRETE, { scale: 3 }); for (const f of [0, 1]) if (f) cl.prop.quad([w, 1, -0.16], [0, 1, -0.16], [0, 2.5, -0.16], [w, 2.5, -0.16], hex(0x8b8a98), L.CHAIN, w / 1.4, 1.1); else cl.prop.quad([0, 1, -0.14], [w, 1, -0.14], [w, 2.5, -0.14], [0, 2.5, -0.14], hex(0x8b8a98), L.CHAIN, w / 1.4, 1.1); for (const x of [0.1, w / 2]) cl.prop.box(x, 1.7, -0.15, 0.09, 1.7, 0.09, HOR2); cl.prop.reset();
        } s += l; if (++n % 7 === 0) yield ((e > 0 ? 0 : 1) + s / c.largo) / 2;
      }
    }
  }
  private farola(x: number, y: number, z: number, dx: number, dz: number, H = 7, poste = true) {
    const c = this.cel(x, z), b = c.prop, K = hex(0x5c5468); if (poste) { b.cyl(x, y, z, 0.24, 0.19, 0.7, 6, K); b.bar([x, y + 0.6, z], [x, y + H - 0.6, z], 0.24, K, 0, 0.18, 6); } b.bar([x, y + H - 0.6, z], [x + dx * 0.9, y + H + 0.05, z + dz * 0.9], 0.15, K); b.bar([x + dx * 0.9, y + H + 0.05, z + dz * 0.9], [x + dx * 2.1, y + H + 0.15, z + dz * 2.1], 0.13, K);
    const lx = x + dx * 2.4, lz = z + dz * 2.4, ly = y + H + 0.12, W: RGB = [0.95, 0.66, 0.34]; b.place(lx, ly, lz, Math.atan2(dx, dz)); b.box(0, 0, 0, 0.42, 0.17, 0.95, K); b.box(0, -0.1, 0, 0.32, 0.06, 0.78, [1, 0.93, 0.68], L.EMIS); b.reset(); halo(c.halo, lx, ly - 0.12, lz, 2.1, W); c.halo.quad([lx, ly - 2.2, lz + 2.1], [lx, ly - 2.2, lz - 2.1], [lx, ly + 2, lz - 2.1], [lx, ly + 2, lz + 2.1], W, L.EMIS);
    for (const [a, d] of [[1, 0], [0, 1]]) c.cono.quad([lx - a * 3.9, ly - 6.9, lz - d * 3.9], [lx + a * 3.9, ly - 6.9, lz + d * 3.9], [lx + a * 3.9, ly, lz + d * 3.9], [lx - a * 3.9, ly, lz - d * 3.9], [0.3, 0.2, 0.105], L.EMIS); this.luces.pon(lx, ly - 0.9, lz, [1, 0.74, 0.44], 2.0, 17);
  }
  private adornos(c: Camino, r: () => number) {
    for (const [nM, m] of muebles().entries()) { const nx = Math.cos(m.yaw) * m.lado, nz = -Math.sin(m.yaw) * m.lado, y = m.y + (m.y < 0.5 ? 0.15 + NudoTrack.peralte(c.curva(m.s)) * m.lado * 9.2 : 0); const T = hayUrbano() && m.y < 0.5, mira = Math.atan2(nx, nz), tri = (id: Pieza, yaw: number) => this.urb.pon(id, new Matrix4().makeRotationY(yaw).setPosition(m.x, y, m.z), this.luces, this.cel(m.x, m.z).halo, m.v, nM);
      if (m.tipo === 'farola') { const k = !T ? 2 : m.s > 2000 ? (m.v < 0.5 ? 1 : 0) : m.v < 0.68 ? 0 : 2; if (k === 1) { tri('lampara', m.yaw); this.luces.pon(m.x + nx * 2, y + 5, m.z + nz * 2, [1, 0.76, 0.48], 0.9, 15); continue; } if (hayUrbano()) { if (k === 0) this.postes.push({ s: m.s, lado: m.lado, p: [m.x, y, m.z], yaw: m.yaw }); tri(k === 0 ? 'postel' : 'farola', Math.atan2(-nz, nx)); this.luces.pon(m.x + nx * 2.4, y + 6.2, m.z + nz * 2.4, [1, 0.74, 0.44], 2, 17); continue; } this.farola(m.x, y, m.z, nx, nz, 7); continue; }
      const ce = cedeDe(m.tipo, m.v); if (ce && ce !== 'poste' && hayUrbano()) { tri(ce, mira); continue; } const b = this.cel(m.x, m.z).prop; b.place(m.x, y, m.z, m.yaw + (m.tipo === 'contenedor' && m.lado > 0 ? 0 : Math.PI)); if (m.tipo === 'palma') cerezo(b, m.v); else if (m.tipo === 'bolardo') bolardo(b); else contenedor(b, m.v); b.reset(); }
    // cables de poste a poste, como en cualquier barrio japonés
    for (const e of [1, -1]) { const P = this.postes.filter((q) => q.lado === e).sort((a, b) => a.s - b.s); for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (b.s - a.s > 95) continue; const k = this.cel((a.p[0] + b.p[0]) / 2, (a.p[2] + b.p[2]) / 2).prop; for (const [d, h] of [[-0.85, 9.15], [0.85, 9.15], [0.55, 8.15], [0.1, 6.7]]) { const Q = (q: typeof a): V3 => [q.p[0] + Math.cos(q.yaw) * d, q.p[1] + h, q.p[2] - Math.sin(q.yaw) * d], A = Q(a), B = Q(b); let p = A; for (let t = 1; t <= 6; t++) { const u = t / 6, q: V3 = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - Math.sin(u * Math.PI) * (0.9 + (b.s - a.s) * 0.012), A[2] + (B[2] - A[2]) * u]; k.bar(p, q, h < 7 ? 0.09 : 0.05, hex(0x15121c), 0, h < 7 ? 0.09 : 0.05, 3); p = q; } } } }
    // farolas de las calles que cruzan
    for (const q of cruces()) for (let s = 14; s < q.camino.largo; s += 34) { const e = Math.round(s / 34) % 2 ? 1 : -1, m = q.camino.en(s, e * 9.3); if (cercaOtra(m.x, m.z, 1e9, 1, m.y - 3) < 13 || (!q.alto && cercaOtra(m.x, m.z, 1e9, 1) < 14 && s > 180 && s < 240)) continue; this.farola(m.x, m.y, m.z, Math.cos(m.yaw) * e, -Math.sin(m.yaw) * e, 7); }
    // flechas en el lado de afuera de cada curva
    const N: RGB = [1, 0.62, 0.16], K: RGB = [0.12, 0.1, 0.17]; for (let s = 20; s < NUDO.FIN; s += 13) {
      const k = c.curva(s + 6); if (Math.abs(k) < 0.0085) continue; const e = k > 0 ? 1 : -1, m = c.en(s), d = e * (pared(m.y) - 0.42), p = this.P(c, s, d), b = this.cel(p[0], p[2]).prop; b.place(p[0], p[1], p[2], m.yaw + Math.PI - e * 0.5); b.box(0, 1.75, 0, 1.75, 1.35, 0.14, K); for (const x of [-0.6, 0.6]) b.box(x, 0.6, -0.02, 0.1, 1.2, 0.1, K);
      const X = (u: number, v: number): V3 => [-e * u, 1.75 + v, 0.085]; for (const g of [1, -1]) { const F = [X(-0.5, g * 0.52), X(0, g * 0.52), X(0.56, 0), X(0.06, 0)]; b.quad(F[0], F[1], F[2], F[3], N, L.EMIS); b.quad(F[3], F[2], F[1], F[0], N, L.EMIS); } b.reset(); this.luces.pon(p[0], p[1] + 1.8, p[2], N, 0.35, 6);
    }
    // letreros que saludan antes de cada puente
    for (const s of [118, 2160]) { const m = c.en(s), b = this.cel(m.x, m.z); b.prop.place(m.x, m.y, m.z, m.yaw); torii(b.prop, pared(m.y) + 0.35, 8.2); b.prop.reset(); for (const d of [-9, -3, 3, 9]) for (const f of [-3, 3]) { const p = this.P(c, s + f, d, 1.2 + (9 - Math.abs(d)) * 0.5); this.luces.pon(p[0], p[1], p[2], [1, 0.55, 0.34], 0.85, 10); } }
    for (const [s, i] of [[560, 1], [1430, 2], [2960, 4]] as const) { const m = c.en(s), W = pared(m.y) + 0.1, A = this.P(c, s, -W), B = this.P(c, s, W), b = this.cel(m.x, m.z), q = NEON[i], q2 = NEON[(i + 2) % 6], H = 7.4; for (const p of [A, B]) b.prop.bar([p[0], p[1] - 0.5, p[2]], [p[0], p[1] + H, p[2]], 0.5, HOR2, 0, 0.42, 6); for (const [y, w, col, l] of [[H, 0.5, HOR2, 0], [H - 0.75, 0.16, q, L.EMIS], [H + 0.5, 0.12, q2, L.EMIS]] as const) b.prop.bar([A[0], A[1] + y, A[2]], [B[0], B[1] + y, B[2]], w, col as RGB, l); for (const t of [0.25, 0.5, 0.75]) { const x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t + H - 0.7, z = A[2] + (B[2] - A[2]) * t; halo(b.halo, x, y, z, 2.6, mul(q, 0.32), 1.5); this.luces.pon(x, y - 0.6, z, q, 1, 12); } }
    { const p = PITS_NUDO, T: RGB = [0.2, 0.92, 0.95], Q = (a: number, b: number, d0: number, d1: number) => { const m = c.en(a), A = this.P(c, b, d0, 0.05), B = this.P(c, b, d1, 0.05), D = this.P(c, a, d1, 0.05), E = this.P(c, a, d0, 0.05); this.cel(m.x, m.z).prop.quad(B, A, E, D, T, L.EMIS); }; const s0 = p.s - p.l / 2, s1 = p.s + p.l / 2; Q(s0, s0 + 0.22, p.d0, p.d1); Q(s1 - 0.22, s1, p.d0, p.d1); Q(s0, s1, p.d0, p.d0 + 0.2); Q(s0, s1, p.d1 - 0.2, p.d1); const m = this.P(c, p.s, 6.3); this.luces.pon(m[0], m[1] + 3, m[2], T, 0.8, 9); }
    // cables cruzando la calle
    for (let s = 30; s < c.largo - 20; s += range(r, 17, 34)) { const m = c.en(s); if (m.y > 0.1 || cercaOtra(m.x, m.z, s, 90) < 26) continue; const h = 7.6 + r() * 3, A = this.P(c, s, -NUDO.CALLE + 0.1, h, true), B = this.P(c, s + range(r, -5, 5), NUDO.CALLE - 0.1, h + r() * 1.4, true), b = this.cel(m.x, m.z).prop; let p = A; for (let k = 1; k <= 7; k++) { const t = k / 7, q: V3 = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - Math.sin(t * Math.PI) * 1.4, A[2] + (B[2] - A[2]) * t]; b.bar(p, q, 0.055, hex(0x17141f), 0, 0.055, 3); p = q; } }
  }
  /** Suelo entre calles: baldíos y jardineras, con palmeras, contenedores y luz ambiental. Deja hueco bajo el asfalto mojado para el reflejo. */
  private terreno(r: () => number) {
    const c = caminoNudo(), G = 8, X = [...c.X], Z = [...c.Z]; const x0 = Math.min(...X) - 130, x1 = Math.max(...X) + 130, z0 = Math.min(...Z) - 130, z1 = Math.max(...Z) + 130;
    for (let x = x0; x < x1; x += G) for (let z = z0; z < z1; z += G) {
      const cx = x + G / 2, cz = z + G / 2, d = cercaOtra(cx, cz, 1e9, 1, 0.6); if (d < 14.4) continue; const dt = cercaOtra(cx, cz, 1e9, 1), q = this.cel(cx, cz), v = Math.sin(cx * 0.031) * Math.cos(cz * 0.027), col = v > 0.25 ? PASTO : TIERRA; q.prop.quad([x, -0.06, z + G], [x + G, -0.06, z + G], [x + G, -0.06, z], [x, -0.06, z], mul(col, 0.9 + r() * 0.2), v > 0.25 ? L.PLAIN : L.CONCRETE, 2, 2);
      if (dt < 25 || dt > 70) continue; const t = r(); if (t < 0.05) { q.prop.place(cx, -0.06, cz, r() * 6); cerezo(q.prop, r()); q.prop.reset(); } else if (t < 0.065 && v < 0.2) { q.prop.place(cx, -0.06, cz, r() * 6); conteinerMar(q.prop, r(), 6.1, 1.25, 2.6); if (r() < 0.5) { q.prop.place(cx, 2.56, cz, r() * 0.4); conteinerMar(q.prop, r(), 6.1, 1.25, 2.6); } q.prop.reset(); } else if (t < 0.078) this.luces.pon(cx, 4, cz, NEON[Math.floor(r() * 6)], 0.55, 15);
    }
    // franja junto a la banqueta, para que no quede hueco entre la calle y el terreno
    for (const [k, k2] of [[c, 1], ...cruces().filter((q) => !q.alto).map((q) => [q.camino, 0])] as [Camino, number][]) for (let s = 0; s < k.largo - 6; s += 6) { const m = k.en(s + 3); if (m.y > 1.2) continue; for (const e of [1, -1]) { const w = NUDO.CALLE, o = 21, g = k.en(s + 3, e * 16); if (cercaOtra(g.x, g.z, k2 ? s : 1e9, 70, 0.6) < (k2 ? 14 : 0)) continue; const A = this.P(k, s + 6, e * w, 0, true), B = this.P(k, s + 6, e * o, 0, true), Cc = this.P(k, s, e * o, 0, true), D = this.P(k, s, e * w, 0, true); for (const p of [A, B, Cc, D]) p[1] = -0.04; const b = this.cel(m.x, m.z).prop; if (e < 0) b.quad(A, B, Cc, D, TIERRA, L.CONCRETE, 3, 2); else b.quad(B, A, D, Cc, TIERRA, L.CONCRETE, 3, 2); } }
  }
  private torres() {
    const T = new MeshBuilder(), h0 = mulberry32(31), c = caminoNudo(); let n = 0, it = 0; const mx = (Math.min(...c.X) + Math.max(...c.X)) / 2, mz = (Math.min(...c.Z) + Math.max(...c.Z)) / 2;
    while (n < 96 && it++ < 2500) { const a = h0() * 6.283, R = 60 + Math.sqrt(h0()) * 640, x = mx + Math.sin(a) * R, z = mz + Math.cos(a) * R, w = range(h0, 9, 15), h = range(h0, 24, 66); if (cercaOtra(x, z, 1e9, 1) < 44 + w) continue; n++; const K = hex([0x3a3358, 0x2f2c50, 0x443a5c][n % 3]); T.box(x, h / 2 - 0.2, z, w * 2, h, w * 2, K, L.PLAIN, { noBottom: true }); T.box(x, h + 1.2, z, w * 0.9, 2.8, w * 0.9, mul(K, 0.8));
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = 6; y < h - 3; y += 4.2) for (let k = -2; k <= 2; k++) if (h0() < 0.34) { const u = k * w * 0.36, f = w + 0.06, tx = nz, tz = -nx, cx = x + nx * f + tx * u, cz = z + nz * f + tz * u, q = 1.35, col: RGB = h0() < 0.85 ? [1, 0.85, 0.55] : [0.65, 0.8, 1]; T.quad([cx - tx * q, y, cz - tz * q], [cx + tx * q, y, cz + tz * q], [cx + tx * q, y + 1.7, cz + tz * q], [cx - tx * q, y + 1.7, cz - tz * q], mul(col, 0.6 + h0() * 0.35), L.EMIS); }
      if (h0() < 0.3) T.box(x, h - 3, z + w + 0.2, w * 1.2, 0.5, 0.2, NEON[n % 6], L.EMIS); }
    T.bake((_x, y, _z, a, b, q, o) => { ambiente(a, b, q, 9, o); const k = Math.max(0, 1 - y / 40) * 0.25; o[0] += k * 0.5; o[1] += k * 0.2; o[2] += k * 0.45; }); return T;
  }
  *precalienta(r: WebGLRenderer): Generator<number> { const t = new WebGLRenderTarget(4, 4), cam = new PerspectiveCamera(60, 1, 0.1, 50), s = new Scene(); let n = 0; for (const c of this.celdas) { const p = c.g.parent; c.g.visible = true; c.g.traverse((o) => { o.frustumCulled = false; }); s.add(c.g); r.setRenderTarget(t); r.render(s, cam); r.setRenderTarget(null); c.g.traverse((o) => { o.frustumCulled = true; }); p?.add(c.g); if (++n % 8 === 0) yield n / this.celdas.length; } t.dispose(); }
  update(x: number, _y: number, z: number, _s = 0, fuerza = false) { this.urb.espejoOn = this.espejoOn; this.urb.update(x, z, this.vista, fuerza); this.cielo.position.set(x, 0, z); for (const c of this.celdas) { const d = Math.hypot(c.x - x, c.z - z); c.g.visible = d < this.vista + 45; if (c.e) c.e.visible = this.espejoOn && d < this.radioEspejo; } }
  dispose() { this.urb.dispose(); this.mats.forEach((m) => m.dispose()); this.group.traverse((o) => { const m = o as Mesh; if (m.geometry) m.geometry.dispose(); }); this.celdas = []; }
}
