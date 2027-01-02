import { BufferAttribute, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three';
import { L, MeshBuilder, RGB, V3, hex, mul } from '../game/meshbuilder';
import { env, groundMaterial, haloMaterial, worldMaterial } from '../game/materials';
import { mulberry32, range } from '../game/rng';
import { Luces } from './bakedLights';
import type { Escena3D } from './bridgeScene';
import { BASURA, CURVAS, dentro, enRecta, esAsfalto, MUROS, PITS, RAMPAS, RECTS, relieve, SOLIDOS, VIDRIOS } from './cityLayout';
import type { Parado } from '../car/trafficModel';
import type { CityTrack } from './cityTrack';
import { Capas, fachada, halo, NEON } from './facade';
import { BASURAS, bolardo, cajaMadera, cerezo, contenedor, conteinerMar, rampaMadera } from './props';
import { aplicaClima, LUNA, TONO, type Clima } from './clima';
import { cedeDe } from './rompibles';
import { Cielo } from './sky';
import { FICHA, hayUrbano, Urbano, type Pieza } from './urbano';

const C = 60;
export const ambiente = (nx: number, ny: number, nz: number, y: number, o: RGB) => { const u = ny * 0.5 + 0.5, m = Math.max(0, nx * -0.4 + ny * 0.55 + nz * 0.62), a = 0.72 + 0.28 * Math.min(1, Math.max(0, y) / 1.4 + (ny > 0.6 ? 1 : 0)); o[0] = (0.17 + 0.08 * u + 0.1 * m) * a; o[1] = (0.145 + 0.08 * u + 0.125 * m) * a; o[2] = (0.215 + 0.13 * u + 0.2 * m) * a; };
const ambY = (nx: number, ny: number, nz: number, _y: number, o: RGB) => ambiente(nx, ny, nz, 2, o);

/** Ya en la GPU, la copia en memoria sobra: en teléfonos ahorra decenas de MB. */
export function libera(this: BufferAttribute) { this.array = new Float32Array(0) as never; }
interface Celda { fac: MeshBuilder; prop: MeshBuilder; piso: MeshBuilder; halo: MeshBuilder; cono: MeshBuilder }
/** Lo que no se mueve no necesita recalcular su posición en cada cuadro. */
export const congela = (o: Object3D) => { o.updateMatrixWorld(true); o.updateMatrixWorld = () => {}; };

export class CityScene implements Escena3D {
  group = new Group(); luces = new Luces(ambY); private cielo = new Cielo('noche', LUNA, TONO.luna); private celdas: { g: Group; x: number; z: number; e: Mesh | null }[] = []; private mats: ShaderMaterial[] = [];
  private basura: { m: InstancedMesh; idx: number[]; tipo: string }[] = []; private bM: Float32Array = new Float32Array(0); private bC: Float32Array = new Float32Array(0); private trozoMat = new MeshBasicMaterial({ vertexColors: true, color: 0xb9a8c0 }); private tBas = 0; private o = new Object3D(); vista = 185;
  constructor(private tr: CityTrack | null, private espejo = true) {
    this.niebla(); this.group.add(this.cielo, this.urb.group);
  }
  urb = new Urbano(); private postes: { x: number; y: number; z: number; dx: number; dz: number }[] = [];
  clima: Clima = 'luna'; /** Aplica el clima y cambia el cielo si hace falta. */
  niebla(c: Clima = this.clima) { if (c !== this.clima) { this.cielo.suelta(); this.group.remove(this.cielo); this.cielo = new Cielo('noche', LUNA, TONO[c]); this.group.add(this.cielo); this.clima = c; } aplicaClima(c); }
  /** La ciudad se construye una vez y se reutiliza entre carreras. */
  cambia(tr: CityTrack) { this.tr = tr; this.niebla(); this.tBas = 0; }
  /** Genera la ciudad por etapas para poder mostrar progreso. */
  *construye(): Generator<number> {
    const M = new Map<string, Celda>(), cel = (x: number, z: number) => { const k = `${Math.floor(x / C)},${Math.floor(z / C)}`; let c = M.get(k); if (!c) M.set(k, (c = { fac: new MeshBuilder(), prop: new MeshBuilder(), piso: new MeshBuilder(), halo: new MeshBuilder(), cono: new MeshBuilder() })); return c; };
    const r = mulberry32(777), luz = this.luces;
    // 1. luminarias
    SOLIDOS.forEach((s, i) => { if (s.tipo === 'poste') this.poste(cel(s.x, s.z), s.x, s.z, s.yaw, i, s.dir); });
    // 2. fachadas sobre cada borde
    let n = 0; const ult: Pieza[] = [];
    const elige = (q: number, t: string): Pieza | null => { if (!hayUrbano() || r() > 0.7) return null; const O: Pieza[] = t === 'industrial' ? ['taller', 'parking', 'deptos', 'taller', 'oficinas'] : t === 'lote' ? ['taller', 'deptos', 'ramen'] : t === 'avenida' ? ['karaoke', 'konbini', 'deptos', 'ramen', 'parking', 'izakaya', 'oficinas', 'juegos'] : ['ramen', 'izakaya', 'karaoke', 'taller', 'konbini', 'juegos', 'oficinas', 'izakaya']; for (let k = 0; k < 6; k++) { const id = O[Math.floor(r() * O.length)], s = q - FICHA[id].w - 0.3; if (!ult.includes(id) && (s > 6 || (s > -0.3 && s < 0.8))) return id; } return null; };
    for (const w of MUROS) {
      if (w.curva !== undefined) continue;
      const len = Math.abs(w.bx - w.ax) + Math.abs(w.bz - w.az), tx = w.nz, tz = -w.nx, inv = tx * (w.bx - w.ax) + tz * (w.bz - w.az) < 0, ox = inv ? w.bx : w.ax, oz = inv ? w.bz : w.az; let u = 0;
      while (u < len - 0.05) {
        const casa = elige(len - u, w.tipo); let q = casa ? Math.min(len - u, FICHA[casa].w + 0.3) : range(r, 7.5, 13.5); if (!casa && len - u - q < 6) q = len - u; if (!casa && q > 17) q = len - u > 17 ? q / 2 : q; const px = ox + tx * (u + q / 2), pz = oz + tz * (u + q / 2), h = Math.min(relieve(ox + tx * u, oz + tz * u), relieve(ox + tx * (u + q), oz + tz * (u + q)));
        const m = new Matrix4().set(tx, 0, w.nx, ox + tx * u, 0, 1, 0, h, tz, 0, w.nz, oz + tz * u, 0, 0, 0, 1), c = cel(px + w.nx * 2, pz + w.nz * 2); if (casa) { const f = FICHA[casa], kz = Math.min(1, 6.8 / f.d), v = r(); ult.push(casa); if (ult.length > 3) ult.shift(); this.urb.pon(casa, new Matrix4().set((tx * q) / (f.w + 0.3), 0, w.nx * kz, px, 0, 1, 0, h + 0.1, (tz * q) / (f.w + 0.3), 0, w.nz * kz, pz, 0, 0, 0, 1), luz, c.halo, v); c.fac.setMatrix(m); c.fac.panel([0, -3, -0.08], [q, 0, 0], [0, 3.1, 0], hex(0x3a3644), L.PLAIN, 1, 1, 4); c.fac.reset(); u += q; continue; } fachada(c as Capas, luz, r, m, q, w.tipo); u += q;
      }
      if (++n % 12 === 0) yield 0.05 + (0.3 * n) / MUROS.length;
    }
    // 2b. fachadas que siguen cada curva, a cuerda: angostas donde cierra, edificio completo donde da el ancho
    for (const q of CURVAS) for (const e of [1, -1]) { let u = 0; while (u < q.largo - 0.4) {
      const k = Math.abs(q.c.en(Math.min(q.largo, u + 5)).k), fuera = q.c.en(Math.min(q.largo, u + 5)).k * e > 0, f = (1 + (fuera ? 1 : -1) * k * q.W(u)), resto = (q.largo - u) * f, casa = k < 0.004 || (fuera && k < 0.016) ? elige(resto, q.W(u) > 10.5 ? 'avenida' : 'calle') : null; let an = casa ? FICHA[casa].w + 0.3 : Math.min(resto, range(r, 4.6, k > 0.012 ? 5.6 : 9)); if (!casa && resto - an < 3.4) an = resto > 8 ? resto / 2 : resto; const v = Math.min(q.largo, u + an / f), P0 = q.c.en(u, e * q.W(u)), P1 = q.c.en(v, e * q.W(v)), [A, B] = e > 0 ? [P1, P0] : [P0, P1], dx = B.x - A.x, dz = B.z - A.z, w = Math.hypot(dx, dz), tx = dx / w, tz = dz / w, nx = -tz, nz = tx, h = Math.min(relieve(A.x, A.z), relieve(B.x, B.z)), px = (A.x + B.x) / 2, pz = (A.z + B.z) / 2, c = cel(px + nx * 2, pz + nz * 2), m = new Matrix4().set(tx, 0, nx, A.x, 0, 1, 0, h, tz, 0, nz, A.z, 0, 0, 0, 1); u = v; if (w < 0.3) continue;
      if (casa) { const F = FICHA[casa], kz = Math.min(1, 6.8 / F.d); ult.push(casa); if (ult.length > 3) ult.shift(); this.urb.pon(casa, new Matrix4().set((tx * w) / (F.w + 0.3), 0, nx * kz, px, 0, 1, 0, h + 0.1, (tz * w) / (F.w + 0.3), 0, nz * kz, pz, 0, 0, 0, 1), luz, c.halo, r()); c.fac.setMatrix(m); c.fac.panel([0, -3, -0.08], [w, 0, 0], [0, 3.1, 0], hex(0x3a3644), L.PLAIN, 1, 1, 4); c.fac.reset(); } else fachada(c as Capas, luz, r, m, w, q.W(u) > 10.5 ? 'avenida' : 'calle', { escalera: false });
    } }
    this.garaje(cel);
    // 3. cables entre edificios de los callejones y calles
    const cable = (a: V3, b: V3, flecha: number) => { const c = cel((a[0] + b[0]) / 2, (a[2] + b[2]) / 2).prop; let p = a; for (let k = 1; k <= 7; k++) { const t = k / 7, q: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * flecha, a[2] + (b[2] - a[2]) * t]; c.bar(p, q, 0.055, hex(0x17141f), 0, 0.055, 3); p = q; } };
    for (const q of RECTS) { if (q.tipo === 'lote') continue; const v = q.eje === 'z', a = v ? q.z0 : q.x0, b = v ? q.z1 : q.x1, k0 = v ? q.x0 : q.z0, k1 = v ? q.x1 : q.z1; for (let t = a + 16; t < b - 16; t += range(r, 15, 26)) for (let k = 0; k < 2; k++) { const h = 7.2 + r() * 3, d = range(r, -7, 7), P = (e: number, f: number, y: number): V3 => { const X = v ? e : f, Z = v ? f : e; return [X, relieve(X, Z) + y, Z]; }; cable(P(k0 + 0.1, t, h), P(k1 - 0.1, t + d, h + r() * 1.5), 1.1 + r() * 0.8); } }
    // de poste a poste sobre la misma banqueta
    this.postes.forEach((a, i) => { let j = -1, D = 62; this.postes.forEach((q, k) => { const ax = Math.abs(a.dx) > 0.5, v = ax ? q.z - a.z : q.x - a.x, t = ax ? Math.abs(q.x - a.x) : Math.abs(q.z - a.z); if (k !== i && q.dx === a.dx && q.dz === a.dz && t < 1.5 && v > 4 && v < D) { D = v; j = k; } }); if (j < 0) return; const q = this.postes[j]; for (const [d, h] of [[-0.85, 9.15], [0.85, 9.15], [0.55, 8.15], [0.1, 6.7]]) cable([a.x + a.dx * d, a.y + h, a.z + a.dz * d], [q.x + q.dx * d, q.y + h, q.z + q.dz * d], 1.1); });
    // 4. utilería fija
    for (const [nS, s] of SOLIDOS.entries()) {
      const y = relieve(s.x, s.z) + (esAsfalto(s.x, s.z) ? 0 : 0.15), c = cel(s.x, s.z), b = c.prop; if (s.tipo === 'poste' || s.tipo === 'columna') continue; b.place(s.x, y, s.z, s.yaw);
      const ce = cedeDe(s.tipo, s.v); if (ce && ce !== 'poste' && hayUrbano()) { b.reset(); this.urb.pon(ce, new Matrix4().makeRotationY(this.mira(s.x, s.z, s.yaw + Math.PI / 2)).setPosition(s.x, y, s.z), luz, c.halo, s.v, nS); continue; }
      if (s.tipo === 'contenedor') contenedor(b, s.v); if (s.tipo === 'caja') cajaMadera(b, 1.45); if (s.tipo === 'conteinerMar') conteinerMar(b, s.v, s.l, s.w, s.h); if (s.tipo === 'palma') cerezo(b, s.v); if (s.tipo === 'bolardo') bolardo(b);
      if (s.tipo === 'auto') this.parados.push({ tipo: (Math.floor(s.v * 4) % 4) as Parado['tipo'], color: [0x8d8a92, 0x5b5762, 0x7a4a52, 0x4f6078, 0x8a7a5c][Math.floor(s.v * 5)], x: s.x, y, z: s.z, yaw: s.yaw, gol: [] });
      b.reset();
    }
    for (const q of RAMPAS) { const c = cel(q.x, q.z), y = relieve(q.x, q.z); c.prop.place(q.x, y, q.z, q.yaw); if (q.tipo === 'madera') rampaMadera(c.prop, q.l, q.w, q.h1); else { const b = c.prop, K = hex(0x8c8490); for (let k = 0; k < 11; k++) { const z = -q.l / 2 + (k + 0.5) * (q.l / 11), dz = q.l / 11; b.box(0, q.h1 / 2, z, q.w, q.h1, dz, K, L.CONCRETE, { scale: 3, noBottom: true }); b.box(-q.w / 2 - 0.03, q.h1 - 0.17, z, 0.08, 0.3, dz, [1, 0.8, 0.22], L.HAZARD, { scale: 1.3 }); } b.box(0, q.h1 - 0.17, q.l / 2 + 0.03, q.w, 0.3, 0.08, [1, 0.8, 0.22], L.HAZARD, { scale: 1.3 }); } c.prop.reset(); const p: RGB = [0.45, 0.85, 1]; luz.pon(q.x, y + 4, q.z, p, 0.5, 8); }
    for (const v of VIDRIOS) { const c = cel(v.x, v.z), y = relieve(v.x, v.z) + 0.04; for (let k = 0; k < 46; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * v.r, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d, s = 0.05 + r() * 0.13, t = r() * 6; c.prop.tri([x + Math.cos(t) * s, y, z - Math.sin(t) * s], [x + Math.cos(t + 2) * s, y + 0.02, z - Math.sin(t + 2) * s], [x + Math.cos(t + 4.2) * s, y + 0.04, z - Math.sin(t + 4.2) * s], r() < 0.5 ? [0.75, 0.95, 1] : [0.45, 0.75, 0.85], L.EMIS); } }
    for (const p of PITS) { const c = cel(p.x, p.z), y = relieve(p.x, p.z) + 0.05, T: RGB = [0.2, 0.92, 0.95]; const F = (x0: number, z0: number, x1: number, z1: number) => c.prop.quad([p.x + x0, y, p.z + z1], [p.x + x1, y, p.z + z1], [p.x + x1, y, p.z + z0], [p.x + x0, y, p.z + z0], T, L.EMIS); F(-p.rx, -p.rz, p.rx, -p.rz + 0.2); F(-p.rx, p.rz - 0.2, p.rx, p.rz); F(-p.rx, -p.rz, -p.rx + 0.2, p.rz); F(p.rx - 0.2, -p.rz, p.rx, p.rz); luz.pon(p.x, y + 3, p.z, T, 0.7, 9); for (const s of [1, -1]) { c.prop.bar([p.x + s * p.rx, y, p.z], [p.x + s * p.rx, y + 4, p.z], 0.2, hex(0x3a3646)); } c.prop.bar([p.x - p.rx, y + 4, p.z], [p.x + p.rx, y + 4, p.z], 0.28, T, L.EMIS); }
    yield 0.42;
    // 5. piso: asfalto mojado, banquetas y guarniciones
    const xs = new Set<number>(), zs = new Set<number>(); for (const q of RECTS) { xs.add(q.x0); xs.add(q.x1); zs.add(q.z0); zs.add(q.z1); if (q.tipo !== 'lote') { const cc = q.eje === 'z' ? (q.x0 + q.x1) / 2 : (q.z0 + q.z1) / 2; (q.eje === 'z' ? xs : zs).add(cc - q.road).add(cc + q.road); const e = (Math.min(q.x1 - q.x0, q.z1 - q.z0) / 2 - q.road) * 0.9; if (q.tipo === 'avenida' || q.tipo === 'calle') { if (q.eje === 'z') { zs.add(q.z0 + e); zs.add(q.z1 - e); } else { xs.add(q.x0 + e); xs.add(q.x1 - e); } } } }
    const sub = (s: Set<number>) => { const a = [...s].sort((p, q) => p - q), o: number[] = []; for (let i = 0; i < a.length - 1; i++) { const n = Math.max(1, Math.ceil((a[i + 1] - a[i]) / 3.1)); for (let k = 0; k < n; k++) o.push(a[i] + ((a[i + 1] - a[i]) * k) / n); } o.push(a[a.length - 1]); return o; }, X = sub(xs), Z = sub(zs), ASF = hex(0x565160), BAN = hex(0x7a707c);
    for (let i = 0; i < X.length - 1; i++) {
      for (let j = 0; j < Z.length - 1; j++) {
        const x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3 || !enRecta(mx, mz)) continue; const asf = esAsfalto(mx, mz), c = cel(mx, mz), up = asf ? 0 : 0.15, P = (x: number, z: number, y = up): V3 => [x, relieve(x, z) + y, z];
        if (asf) {
          const q = RECTS.filter((t) => (t.tipo === 'avenida' || t.tipo === 'calle') && mx > t.x0 && mx < t.x1 && mz > t.z0 && mz < t.z1), t = q[0], linea = q.length === 1 && !RECTS.some((k) => k !== t && k.tipo !== 'lote' && mx > k.x0 - 2 && mx < k.x1 + 2 && mz > k.z0 - 2 && mz < k.z1 + 2);
          const uv = (x: number, z: number): [number, number] => (!linea ? [0, 0] : t.eje === 'z' ? [x - (t.x0 + t.x1) / 2, z] : [z - (t.z0 + t.z1) / 2, x]), k0 = c.piso.u.length, A = uv(x0, z1), B = uv(x1, z1), D = uv(x1, z0), E = uv(x0, z0), ty = linea ? 1 : 0;
          c.piso.tri(P(x0, z1), P(x1, z1), P(x1, z0), ASF, ty, [...A, ...B, ...D]); c.piso.tri(P(x0, z1), P(x1, z0), P(x0, z0), ASF, ty, [...A, ...D, ...E]); for (let k = k0 + 3; k < c.piso.u.length; k += 4) c.piso.u.a[k] = linea ? t.road - 0.35 : 99;
        } else {
          c.prop.quad(P(x0, z1), P(x1, z1), P(x1, z0), P(x0, z0), BAN, L.CONCRETE, (x1 - x0) / 3, (z1 - z0) / 3, x0 / 3, z0 / 3); const G = hex(0xa59aa6);
          if (esAsfalto(x1 + 0.1, mz)) c.prop.quad(P(x1, z1, 0), P(x1, z0, 0), P(x1, z0), P(x1, z1), G); if (esAsfalto(x0 - 0.1, mz)) c.prop.quad(P(x0, z0, 0), P(x0, z1, 0), P(x0, z1), P(x0, z0), G); if (esAsfalto(mx, z1 + 0.1)) c.prop.quad(P(x0, z1, 0), P(x1, z1, 0), P(x1, z1), P(x0, z1), G); if (esAsfalto(mx, z0 - 0.1)) c.prop.quad(P(x1, z0, 0), P(x0, z0, 0), P(x0, z0), P(x1, z0), G);
        }
      }
      if (i % 24 === 0) yield 0.42 + (0.18 * i) / X.length;
    }
    for (const q of CURVAS) { const n = Math.ceil(q.largo / 3); for (let k = 0; k < n; k++) { const a = (q.largo * k) / n, b = (q.largo * (k + 1)) / n, m = q.c.en((a + b) / 2), c = cel(m.x, m.z), Ra = q.R(a), Rb = q.R(b), Wa = q.W(a), Wb = q.W(b), P = (v: number, d: number, y: number): V3 => { const t = q.c.en(v, d); return [t.x, relieve(t.x, t.z) + y, t.z]; }, k0 = c.piso.u.length, N = 6;
      for (let i = 0; i < N; i++) { const t0 = -1 + (2 * i) / N, t1 = t0 + 2 / N, A = P(a, Ra * t0, 0), B = P(a, Ra * t1, 0), D = P(b, Rb * t1, 0), E = P(b, Rb * t0, 0); c.piso.tri(A, B, D, ASF, 1, [Ra * t0, a, Ra * t1, a, Rb * t1, b]); c.piso.tri(A, D, E, ASF, 1, [Ra * t0, a, Rb * t1, b, Rb * t0, b]); } for (let i = k0 + 3; i < c.piso.u.length; i += 4) c.piso.u.a[i] = Ra - 0.35;
      for (const e of [1, -1]) { const A = P(a, e * Ra, 0.15), B = P(b, e * Rb, 0.15), D = P(b, e * Wb, 0.15), E = P(a, e * Wa, 0.15), A0 = P(a, e * Ra, 0), B0 = P(b, e * Rb, 0), G = hex(0xa59aa6); if (e > 0) { c.prop.quad(A, E, D, B, BAN, L.CONCRETE, 1, 1, a / 3, 0); c.prop.quad(A0, A, B, B0, G); } else { c.prop.quad(E, A, B, D, BAN, L.CONCRETE, 1, 1, a / 3, 0); c.prop.quad(B0, B, A, A0, G); } } } }
    yield 0.62;
    // 6. torres de fondo
    const T = new MeshBuilder(), hr = mulberry32(31); let tr = 0, it = 0;
    while (tr < 74 && it++ < 1500) { const x = range(hr, -150, 900), z = range(hr, -210, 910), w = range(hr, 9, 15), h = range(hr, 26, 66); let ok = true; for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1; b++) if (dentro(x + a * (w + 10), z + b * (w + 10)) || dentro(x + a * w * 0.6, z + b * w * 0.6)) { ok = false; break; } if (!ok) continue; tr++; const K = hex([0x3a3358, 0x2f2c50, 0x443a5c][tr % 3]); T.box(x, h / 2, z, w * 2, h, w * 2, K, L.PLAIN, { noBottom: true }); T.box(x, h + 1.4, z, w * 0.9, 2.8, w * 0.9, mul(K, 0.8));
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = 10; y < h - 3; y += 4.2) for (let k = -2; k <= 2; k++) if (hr() < 0.34) { const u = k * w * 0.36, f = w + 0.06, tx = nz, tz = -nx, cx = x + nx * f + tx * u, cz = z + nz * f + tz * u, q = 1.35, col: RGB = hr() < 0.85 ? [1, 0.85, 0.55] : [0.65, 0.8, 1], g = 0.6 + hr() * 0.35; T.quad([cx - tx * q, y, cz - tz * q], [cx + tx * q, y, cz + tz * q], [cx + tx * q, y + 1.7, cz + tz * q], [cx - tx * q, y + 1.7, cz - tz * q], mul(col, g), L.EMIS); }
      if (hr() < 0.25) { const n = NEON[tr % 6]; T.box(x, h - 3, z + w + 0.2, w * 1.2, 0.5, 0.2, n, L.EMIS); } }
    yield 0.64;
    // 7. hornear luz y crear mallas
    const mw = worldMaterial(), me = worldMaterial(true, 0.86), mg = groundMaterial({ wet: true }), mh = haloMaterial('round'), mc = haloMaterial('cone'); this.mats = [mw, me, mg, mh, mc]; T.bake((x, y, z, a, b, c, o) => { ambiente(a, b, c, 9, o); const k = Math.max(0, 1 - y / 40) * 0.25; o[0] += k * 0.5; o[1] += k * 0.2; o[2] += k * 0.45; void x; void z; });
    const tm = new Mesh(T.geometry(), mw); tm.matrixAutoUpdate = false; tm.frustumCulled = false; this.group.add(tm); let k = 0;
    for (const [key, c] of M) {
      const [i, j] = key.split(',').map(Number), g = new Group(); c.fac.setGround(relieve); for (const b of [c.fac, c.prop, c.piso]) b.bake(luz.hornea);
      const add = (b: MeshBuilder, m: ShaderMaterial, ro = 0) => { if (!b.tris) return null; const q = new Mesh(b.geometry(), m); q.renderOrder = ro; q.matrixAutoUpdate = false; for (const a of Object.values(q.geometry.attributes) as BufferAttribute[]) a.onUpload(libera); g.add(q); return q; };
      const f = add(c.fac, mw); let e: Mesh | null = null; if (f && this.espejo) { e = new Mesh(f.geometry, me); e.matrixAutoUpdate = false; e.renderOrder = -2; g.add(e); } add(c.prop, mw); add(c.piso, mg, -1); add(c.halo, mh, 5); add(c.cono, mc, 5);
      this.group.add(g); this.celdas.push({ g, x: (i + 0.5) * C, z: (j + 0.5) * C, e }); if (++k % 6 === 0) yield 0.66 + (0.32 * k) / M.size;
    }
    this.urb.hornea(luz); this.haceBasura(); for (const c of this.celdas) congela(c.g); congela(tm); yield 1;
  }
  /** Estacionamiento techado por donde pasa la ruta: losas, trabes, tubos de luz, coches en los pisos de arriba y letrero. */
  private garaje(cel: (x: number, z: number) => Celda) {
    const x0 = 13, x1 = 73.6, z0 = 668.4, z1 = 747.6, N = 3, PB = 5.2, PH = 3.4, CON = hex(0x9b949c), CON2 = hex(0x6d6772), AMA: RGB = [1, 0.74, 0.22], CI: RGB = [0.25, 0.9, 1], MA: RGB = [1, 0.35, 0.75], TUBO: RGB = [0.93, 0.97, 1], r = mulberry32(58), y = relieve(44, 708), G = 6.06;
    for (const s of SOLIDOS) if (s.tipo === 'columna') { const b = cel(s.x, s.z).prop; b.box(s.x, y + PB / 2, s.z, 0.72, PB, 0.72, CON2, L.CONCRETE, { scale: 2 }); b.box(s.x, y + 0.75, s.z, 0.76, 0.9, 0.76, AMA, L.HAZARD, { scale: 1 }); }
    for (let k = 0; k <= N; k++) { const h = y + PB + k * PH; for (let x = x0; x < x1 - 1; x += G) for (let z = z0; z < z1 - 1; z += G) { const X = Math.min(x1, x + G), Z = Math.min(z1, z + G), b = cel(x + 3, z + 3).prop; if (k < 1 || x < x0 + 20 || z > z1 - 20) b.quad([x, h - 0.4, z], [X, h - 0.4, z], [X, h - 0.4, Z], [x, h - 0.4, Z], CON2, L.CONCRETE, 2, 2); if (k === N || x < x0 + 20 || z > z1 - 20) b.quad([x, h, Z], [X, h, Z], [X, h, z], [x, h, z], CON, L.CONCRETE, 2, 2); }
      // pretiles hacia las dos avenidas, con franja de luz
      const lado = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => { const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 6); for (let i = 0; i < n; i++) { const P = (t: number, v: number, o: number): V3 => [ax + (bx - ax) * t + nx * o, v, az + (bz - az) * t + nz * o], a = i / n, c = (i + 1) / n, b = cel(ax + (bx - ax) * (a + c) / 2, az + (bz - az) * (a + c) / 2).prop; b.quad(P(a, h - 0.55, 0.2), P(c, h - 0.55, 0.2), P(c, h + 1.05, 0.2), P(a, h + 1.05, 0.2), CON, L.CONCRETE, 2, 0.5); b.quad(P(c, h, 0), P(a, h, 0), P(a, h + 1.05, 0), P(c, h + 1.05, 0), CON2, L.CONCRETE, 2, 0.5); b.quad(P(a, h + 1.05, 0.2), P(c, h + 1.05, 0.2), P(c, h + 1.05, 0), P(a, h + 1.05, 0), CON); b.quad(P(a, h - 0.55, 0), P(c, h - 0.55, 0), P(c, h - 0.55, 0.2), P(a, h - 0.55, 0.2), CON2); const q = k ? (k % 2 ? CI : MA) : AMA, e = k ? L.EMIS : L.HAZARD; b.quad(P(a, h + (k ? 0.72 : -0.35), 0.22), P(c, h + (k ? 0.72 : -0.35), 0.22), P(c, h + (k ? 0.84 : 0.2), 0.22), P(a, h + (k ? 0.84 : 0.2), 0.22), q, e, 4, 0.4); if (k < N && i % 2) { const [X, , Z] = P(a, 0, -0.5); b.box(X, h + PH / 2, Z, 0.5, PH, 0.5, CON2, L.CONCRETE, { scale: 2 }); } } };
      lado(x0, z0, x0, z1, -1, 0); lado(x0, z1, x1, z1, 0, 1);
      if (k < N) for (let x = x0 + 4; x < x1 - 3; x += 12) for (let z = z0 + 5; z < z1 - 3; z += 12) if (k || true) { const H = h - 0.46; if (k && !(x < x0 + 18 || z > z1 - 18)) continue; const b = cel(x, z); b.prop.box(x, H, z, 0.2, 0.07, 2.6, TUBO, L.EMIS); if (!k) { this.luces.pon(x, y + 3.4, z, [0.8, 0.87, 1], 1.7, 13); halo(b.halo, x, H - 0.1, z, 0.9, [0.3, 0.34, 0.4]); } } }
    // cajones pintados, flechas del recorrido y franjas de pits
    const raya = (ax: number, az: number, bx: number, bz: number, w: number, q: RGB) => { const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * w, nz = ((bx - ax) / l) * w, Y = y + 0.025, b = cel((ax + bx) / 2, (az + bz) / 2).prop; b.quad([ax + nx, Y, az + nz], [bx + nx, Y, bz + nz], [bx - nx, Y, bz - nz], [ax - nx, Y, az - nz], q); }, BL = hex(0xe9e4ea);
    for (const [x, z, n] of [[70.4, 682, 5], [58.5, 682, 4], [16.6, 719, 7]]) for (let i = 0; i <= n; i++) raya(x - 2.5, z - 1.6 + i * 3.2, x + 2.5, z - 1.6 + i * 3.2, 0.07, BL); for (const [x, z, n] of [[30, 671.6, 5], [25.5, 743.6, 4]]) for (let i = 0; i <= n; i++) raya(x - 1.7 + i * 3.4, z - 2.5, x - 1.7 + i * 3.4, z + 2.5, 0.07, BL);
    for (let t = 24; t < 100; t += 13) { const X = t * 0.64, Z = 676 + t * 0.768; raya(X, Z, X + 2.6, Z + 3.1, 0.2, AMA); for (const e of [1, -1]) raya(X + 2.9 - 0.64 * 1.6 - e * 0.768 * 1.2, Z + 3.5 - 0.768 * 1.6 + e * 0.64 * 1.2, X + 2.9, Z + 3.5, 0.2, AMA); } for (const e of [1, -1]) for (let t = 20; t < 104; t += 6) raya(t * 0.64 - e * 0.768 * 6.6, 676 + t * 0.768 + e * 0.64 * 6.6, (t + 3.4) * 0.64 - e * 0.768 * 6.6, 676 + (t + 3.4) * 0.768 + e * 0.64 * 6.6, 0.09, AMA);
    // coches en batería en los pisos que se ven desde la calle
    for (let k = 0; k < N; k++) for (let i = 0; i < 20; i++) { const h = y + PB + k * PH + 0.02; if (r() < 0.55) this.parados.push({ tipo: Math.floor(r() * 4) as Parado['tipo'], color: [0x8d8a92, 0xb9b3b5, 0x8a2f34, 0x2f4a78, 0xc79a3a, 0x3f6a5c][Math.floor(r() * 6)], x: x0 + 3.2, y: h, z: z0 + 4 + i * 3.6, yaw: Math.PI / 2, gol: [] }); if (r() < 0.55 && i < 15) this.parados.push({ tipo: Math.floor(r() * 4) as Parado['tipo'], color: [0x8d8a92, 0xb9b3b5, 0x8a2f34, 0x2f4a78, 0xc79a3a, 0x3f6a5c][Math.floor(r() * 6)], x: x0 + 9 + i * 3.6, y: h, z: z1 - 3.2, yaw: 0, gol: [] }); }
    // letrero vertical con la P en la esquina, y flechas de entrada y salida
    const b = cel(x0, z1).prop, Y = y + PB + N * PH; b.box(x0 - 0.6, Y + 1.2, z1 + 0.6, 3.6, 7.4, 0.5, hex(0x1d1730)); for (const [nz, o] of [[1, 0.27], [-1, -0.27]]) { const X = x0 - 0.6, Z = z1 + 0.6 + o, F = (a: number, v: number, c: number, w: number, q: RGB) => { const A: V3 = [X + a, Y + v, Z + nz * 0.01], B: V3 = [X + c, Y + v, Z + nz * 0.01], D: V3 = [X + c, Y + w, Z + nz * 0.01], E: V3 = [X + a, Y + w, Z + nz * 0.01]; if (nz > 0) b.quad(A, B, D, E, q, L.EMIS); else b.quad(B, A, E, D, q, L.EMIS); }; const s = nz; F(-1.65, -2.3, 1.65, -2.1, CI); F(-1.65, 4.5, 1.65, 4.7, CI); F(-0.95 * s - 0.28, -1, -0.95 * s + 0.28, 3.6, [1, 1, 1]); const a = Math.min(-0.95 * s, 1 * s), c = Math.max(-0.95 * s, 1 * s); F(a, 3.05, c, 3.6, [1, 1, 1]); F(a, 0.9, c, 1.45, [1, 1, 1]); F(0.8 * s - 0.28, 0.9, 0.8 * s + 0.28, 3.6, [1, 1, 1]); } this.luces.pon(x0 - 1, Y, z1 + 2, CI, 1, 14);
  }
  /** Giro para que el frente dé hacia la calle. */
  private mira(x: number, z: number, a: number) { const f = (b: number) => esAsfalto(x + Math.sin(b) * 2.2, z + Math.cos(b) * 2.2) && dentro(x + Math.sin(b) * 3.4, z + Math.cos(b) * 3.4); return f(a) || !f(a + Math.PI) ? a : a + Math.PI; }
  private nPoste = 0;
  private poste(c: Celda, x: number, z: number, yaw: number, clave: number, dir?: [number, number]) {
    const y = relieve(x, z), s = Math.abs(Math.sin(yaw)) > 0.5, b = c.prop, K = hex(0x5c5468); let dx = 0, dz = 0; for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (esAsfalto(x + a * 2.4, z + d * 2.4)) { dx = a; dz = d; } if (dir) [dx, dz] = dir; void s;
    if (hayUrbano()) { const P = this.nPoste++ % 3 > 0; this.urb.pon(P ? 'postel' : 'farola', new Matrix4().makeRotationY(Math.atan2(-dz, dx)).setPosition(x, y, z), this.luces, c.halo, 0, clave); if (P) this.postes.push({ x, y, z, dx, dz }); this.luces.pon(x + dx * 2.4, y + 6.2, z + dz * 2.4, [1, 0.74, 0.44], 1.95, 16); return; } { b.cyl(x, y, z, 0.24, 0.19, 0.7, 6, K); b.bar([x, y + 0.6, z], [x, y + 6.4, z], 0.24, K, 0, 0.18, 6); } b.bar([x, y + 6.4, z], [x + dx * 0.9, y + 7.05, z + dz * 0.9], 0.15, K); b.bar([x + dx * 0.9, y + 7.05, z + dz * 0.9], [x + dx * 2.1, y + 7.15, z + dz * 2.1], 0.13, K);
    const lx = x + dx * 2.4, lz = z + dz * 2.4, ly = y + 7.12; b.box(lx, ly, lz, dx ? 0.95 : 0.42, 0.17, dz ? 0.95 : 0.42, K); b.box(lx, ly - 0.1, lz, dx ? 0.78 : 0.32, 0.06, dz ? 0.78 : 0.32, [1, 0.93, 0.68], L.EMIS); const W: RGB = [0.95, 0.66, 0.34]; halo(c.halo, lx, ly - 0.12, lz, 2.1, W); c.halo.quad([lx, ly - 2.2, lz + 2.1], [lx, ly - 2.2, lz - 2.1], [lx, ly + 2, lz - 2.1], [lx, ly + 2, lz + 2.1], W, L.EMIS);
    for (const [a, d] of [[1, 0], [0, 1]]) c.cono.quad([lx - a * 3.9, ly - 6.9, lz - d * 3.9], [lx + a * 3.9, ly - 6.9, lz + d * 3.9], [lx + a * 3.9, ly, lz + d * 3.9], [lx - a * 3.9, ly, lz - d * 3.9], [0.3, 0.2, 0.105], L.EMIS); this.luces.pon(lx, ly - 0.9, lz, [1, 0.74, 0.44], 1.95, 16);
  }
  /** Sube toda la ciudad a la tarjeta gráfica durante la carga; si no, cada cuadra nueva daría un tirón. */
  *precalienta(r: WebGLRenderer): Generator<number> {
    const t = new WebGLRenderTarget(4, 4), cam = new PerspectiveCamera(60, 1, 0.1, 50), s = new Scene(); let n = 0;
    for (const c of this.celdas) { const p = c.g.parent; c.g.visible = true; c.g.traverse((o) => { o.frustumCulled = false; }); s.add(c.g); r.setRenderTarget(t); r.render(s, cam); r.setRenderTarget(null); c.g.traverse((o) => { o.frustumCulled = true; }); p?.add(c.g); if (++n % 6 === 0) yield n / this.celdas.length; }
    t.dispose();
  }
  /** Una pieza invisible con el material de los trozos, para que su shader se compile en la carga. */
  muestraTrozo() { const m = new Mesh(this.basura[0].m.geometry, this.trozoMat); m.position.y = -60; return m; }
  private haceBasura() {
    this.bM = new Float32Array(BASURA.length * 16); this.bC = new Float32Array(BASURA.length * 3);
    BASURA.forEach((t, i) => { const gy = relieve(t.x, t.z) + (esAsfalto(t.x, t.z) ? 0 : 0.15); this.o.position.set(t.x, gy, t.z); this.o.rotation.set(0, t.yaw, 0); this.o.scale.setScalar(0.85 + t.v * 0.35); this.o.updateMatrix(); this.o.matrix.toArray(this.bM, i * 16); this.luces.hornea(t.x, gy + 0.4, t.z, 0, 1, 0, this.q); this.col.setRGB(Math.min(1.4, this.q[0] * 1.25), Math.min(1.4, this.q[1] * 1.25), Math.min(1.4, this.q[2] * 1.25)).convertSRGBToLinear().toArray(this.bC, i * 3); });
    const m = new MeshBasicMaterial({ vertexColors: true });
    for (const t of Object.keys(BASURAS)) {
      const idx = BASURA.map((b, i) => (b.tipo === t ? i : -1)).filter((i) => i >= 0), b = new MeshBuilder(); BASURAS[t](b); b.bake((_x, _y, _z, a, q, c, o) => { const u = 0.62 + 0.3 * q + 0.16 * a + 0.1 * c; o[0] = o[1] = o[2] = u; }); const g = b.geometry(), K = g.getAttribute('color'), cc = new Float32Array(K.count * 3); for (let i = 0; i < K.count; i++) new Color(K.getX(i), K.getY(i), K.getZ(i)).convertSRGBToLinear().toArray(cc, i * 3); g.setAttribute('color', new BufferAttribute(cc, 3));
      const im = new InstancedMesh(g, m, Math.max(1, idx.length)); im.frustumCulled = false; im.count = 0; this.basura.push({ m: im, idx, tipo: t }); this.group.add(im); im.setColorAt(0, new Color());
    }
  }
  private col = new Color(); private q: RGB = [0, 0, 0];
  update(x: number, y: number, z: number, _s: number, force = false) {
    this.urb.espejoOn = this.espejoOn; this.urb.update(x, z, this.vista, force); this.cielo.position.set(x, y * 0, z); const V = this.vista; for (const c of this.celdas) { const d = Math.hypot(c.x - x, c.z - z); c.g.visible = d < V + 45; if (c.e) c.e.visible = this.espejoOn && d < this.radioEspejo; }
    this.tBas -= 1; if (this.tBas <= 0 || force) { this.tBas = 12; for (const b of this.basura) { let n = 0; for (const i of b.idx) { const t = BASURA[i]; if (this.tr?.tirada.has(i) || (t.x - x) ** 2 + (t.z - z) ** 2 > 8100) continue; b.m.instanceMatrix.array.set(this.bM.subarray(i * 16, i * 16 + 16), n * 16); b.m.instanceColor!.array.set(this.bC.subarray(i * 3, i * 3 + 3), n * 3); n++; } b.m.count = n; b.m.instanceMatrix.needsUpdate = true; if (b.m.instanceColor) b.m.instanceColor.needsUpdate = true; } }
  }
  /** Refrescar ya la basura (tras un golpe). */
  refresca() { this.tBas = 0; }
  /** Pieza suelta para lanzarla por el aire. */
  trozo(i: number): Mesh | null { const t = BASURA[i], b = this.basura.find((q) => q.tipo === t.tipo); if (!b) return null; const m = new Mesh(b.m.geometry, this.trozoMat); m.position.set(t.x, relieve(t.x, t.z) + 0.3, t.z); m.rotation.y = t.yaw; return m; }
  /** Coches estacionados: los dibuja el mismo modelo que el tráfico. */
  parados: Parado[] = [];
  espejoOn = true; radioEspejo = 125;
  dispose() { this.urb.dispose(); this.mats.forEach((m) => m.dispose()); this.group.traverse((o) => { const m = o as Mesh; if (m.geometry) m.geometry.dispose(); }); this.celdas = []; this.basura = []; }
}
