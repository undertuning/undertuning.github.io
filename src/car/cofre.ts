import { BackSide, BufferAttribute, BufferGeometry, Color, Group, Material, Mesh, MeshLambertMaterial,  Vector3 } from 'three';
import { MeshBuilder, type V3, hex } from '../game/meshbuilder';

/**
 * Cofre que se abre. Los coches vienen de una sola pieza, así que al abrirlo se recorta la tapa de la malla que ya está cargada:
 * dos mallas nuevas comparten material con el coche y el original se oculta. Solo pasa en el garaje; en carrera el coche sigue siendo uno.
 */
type P2 = [number, number];
/** Contorno de media tapa (x >= 0), en unidades del modelo (largo = 1), del centro atrás al centro adelante. Cada lista es convexa. */
const TAPA: Record<string, P2[][]> = {
  ronin_s: [[[0, 0.206], [0.09, 0.199], [0.157, 0.174], [0.156, 0.393], [0, 0.393]], [[0, 0.3929], [0.083, 0.3929], [0.082, 0.45], [0, 0.457]]],
  bufalo_69: [[[0, 0.153], [0.09, 0.15], [0.15, 0.137], [0.153, 0.462], [0, 0.48]]],
  kuro_gt: [[[0, 0.193], [0.09, 0.185], [0.142, 0.167], [0.146, 0.4], [0.138, 0.42], [0.075, 0.452], [0, 0.461]]],
  sakura_r: [[[0, 0.195], [0.09, 0.184], [0.15, 0.156], [0.15, 0.362], [0.108, 0.45], [0, 0.462]]],
  kaiju_gt: [[[0, 0.194], [0.085, 0.186], [0.144, 0.164], [0.15, 0.385], [0.14, 0.41], [0.075, 0.45], [0, 0.456]]],
  kitsune_h: [[[0, 0.222], [0.1, 0.212], [0.172, 0.194], [0.172, 0.385], [0.16, 0.405], [0.085, 0.452], [0, 0.462]]],
  shogun_evo: [[[0, 0.241], [0.09, 0.232], [0.146, 0.213], [0.15, 0.4], [0.14, 0.422], [0.09, 0.452], [0, 0.462]]],
  raijin_x: [[[0, 0.1], [0.09, 0.093], [0.143, 0.075], [0.117, 0.41], [0.095, 0.424], [0, 0.437]]],
  cometa_67: [[[0, 0.18], [0.1, 0.172], [0.143, 0.162], [0.146, 0.455], [0.05, 0.474], [0, 0.476]]],
};
/** Coches armados por código: contorno en metros. */
const GENERICO: P2[][] = [[[0, 0.72], [0.45, 0.7], [0.62, 0.66], [0.6, 1.85], [0, 1.98]]];
export const contorno = (id: string | undefined, largo: number): P2[][] => (id && TAPA[id] ? TAPA[id].map((c) => c.map(([x, z]) => [x * largo, z * largo] as P2)) : GENERICO);

/** Parte la malla en resto y tapa. Los triángulos del borde se cortan justo en el contorno. */
function parte(g: BufferGeometry, zonas: P2[][], ymin: number, piel: number): [BufferGeometry, BufferGeometry] {
  const A = Object.entries(g.attributes).map(([n, a]) => ({ n, a: a as BufferAttribute, s: a.itemSize, v: Array.from(a.array as ArrayLike<number>) })), P = A.find((q) => q.n === 'position')!, ix = g.index, dr = g.drawRange, n0 = dr.start, n1 = Math.min(ix ? ix.count : P.a.count, dr.count === Infinity ? 1e9 : dr.start + dr.count), R: number[] = [], T: number[] = []; let nv = P.a.count;
  // semiplanos de cada zona completa (con su espejo): dentro = a·x + b·z <= c
  const Z = zonas.map((c) => { const H: [number, number, number][] = []; for (let i = 0; i < c.length - 1; i++) { const [x0, z0] = c[i], [x1, z1] = c[i + 1], a = z0 - z1, b = x1 - x0, k = a * x0 + b * z0; for (const s of [1, -1]) H.push([-a * s, -b, -k]); } return H; });
  // solo la piel de arriba: los modelos traen parrilla, defensa o piso debajo que también miran al cielo
  const C = 0.06, techo = new Map<string, number>(), cel = (x: number, z: number) => `${Math.round(x / C)},${Math.round(z / C)}`, sube = (x: number, y: number, z: number) => { const k = cel(x, z); if (y > (techo.get(k) ?? -9)) techo.set(k, y); };
  for (let i = n0; i < n1; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k) * 3), v = P.v, n = Math.min(24, 1 + Math.ceil(Math.max(Math.hypot(v[a] - v[b], v[a + 2] - v[b + 2]), Math.hypot(v[a] - v[c], v[a + 2] - v[c + 2]), Math.hypot(v[b] - v[c], v[b + 2] - v[c + 2])) / C)); if (Math.max(v[a + 2], v[b + 2], v[c + 2]) < 0.2) continue; for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) { const U = u / n, W = w / n, q = 1 - U - W; sube(v[a] * q + v[b] * U + v[c] * W, v[a + 1] * q + v[b + 1] * U + v[c + 1] * W, v[a + 2] * q + v[b + 2] * U + v[c + 2] * W); } }
  const mez = (i: number, j: number, t: number) => { for (const q of A) for (let k = 0; k < q.s; k++) q.v.push(q.v[i * q.s + k] + (q.v[j * q.s + k] - q.v[i * q.s + k]) * t); return nv++; };
  for (let i = n0; i < n1; i += 3) {
    const t = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)), [a, b, c] = t.map((q) => q * 3), v = P.v, ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (ny < 0.3 * Math.hypot(nx, ny, nz) || Math.min(v[a + 1], v[b + 1], v[c + 1]) < ymin || (v[a + 1] + v[b + 1] + v[c + 1]) / 3 < (techo.get(cel((v[a] + v[b] + v[c]) / 3, (v[a + 2] + v[b + 2] + v[c + 2]) / 3)) ?? -9) - piel) { R.push(...t); continue; }
    let quedan: number[][] = [t]; for (const H of Z) { const fuera: number[][] = []; for (let pol of quedan) { let viva = true; for (const [pa, pb, pc] of H) { const d = pol.map((q) => pa * P.v[q * 3] + pb * P.v[q * 3 + 2] - pc), de: number[] = [], af: number[] = []; if (d.every((x) => x <= 1e-6)) continue; if (d.every((x) => x >= -1e-6)) { fuera.push(pol); viva = false; break; } for (let k = 0; k < pol.length; k++) { const q = (k + 1) % pol.length; (d[k] <= 0 ? de : af).push(pol[k]); if (d[k] > 0 !== d[q] > 0) { const m = mez(pol[k], pol[q], d[k] / (d[k] - d[q])); de.push(m); af.push(m); } } if (af.length > 2) fuera.push(af); pol = de; if (pol.length < 3) { viva = false; break; } } if (viva) for (let k = 1; k < pol.length - 1; k++) T.push(pol[0], pol[k], pol[k + 1]); } quedan = fuera; }
    for (const pol of quedan) for (let k = 1; k < pol.length - 1; k++) R.push(pol[0], pol[k], pol[k + 1]);
  }
  const hace = (I: number[]) => { const o = new BufferGeometry(); for (const q of A) { const K = (q.a.array as Float32Array).constructor as Float32ArrayConstructor; o.setAttribute(q.n, new BufferAttribute(new K(q.v), q.s, q.a.normalized)); } o.setIndex(I); return o; }; return [hace(R), hace(T)];
}

/** Hueco del motor: piso, paredes, torres de suspensión, radiador, batería y mangueras, siguiendo el contorno de la tapa. */
function bahia(zonas: P2[][], alto: (x: number, z: number) => number, piso: number): { g: BufferGeometry; x: number; z0: number; z1: number; y: number } {
  const b = new MeshBuilder(), c = zonas[0], W = Math.max(...c.map((p) => p[0])), zr = Math.max(c[0][1], c[1][1] - 0.02), zf = Math.max(...zonas.flat().map((p) => p[1])), borde = [...c, ...(zonas[1]?.slice(1) ?? [])].filter((p, i, L) => i === 0 || p[0] !== L[i - 1][0] || p[1] !== L[i - 1][1]), N = hex(0x2b2833), N2 = hex(0x1b1922), G = hex(0x6e6a7a), G2 = hex(0x9a96a8);
  const L = borde.slice(0, -1).concat([borde[borde.length - 1]]); for (const s of [1, -1]) for (let i = 0; i < L.length - 1; i++) { const [x0, z0] = L[i], [x1, z1] = L[i + 1], P = (x: number, z: number, y: number): V3 => [x * s, y, z], y0 = alto(x0, z0) - 0.022, y1 = alto(x1, z1) - 0.022, e = 0.94, ab = (z: number) => Math.min(z, zf - 0.2), at = (z: number) => Math.min(z, zf - 0.15), q: [V3, V3, V3, V3] = [P(x0 * 0.985, at(z0), y0), P(x1 * 0.985, at(z1), y1), P(x1 * e, ab(z1), piso), P(x0 * e, ab(z0), piso)]; const co = (z0 + z1) / 2 > zf - 0.34 ? hex(0x0e0c13) : i ? N : N2; if (s > 0) b.quad(q[3], q[2], q[1], q[0], co); else b.quad(q[0], q[1], q[2], q[3], co); if (Math.max(z0, z1) > zf - 0.15) { const d = hex(0x17141d), A = P(x0, z0, y0 - 0.03), B = P(x1, z1, y1 - 0.03), C = P(x1, at(z1), y1 - 0.03), D = P(x0, at(z0), y0 - 0.03); if (s > 0) b.quad(A, D, C, B, d); else b.quad(B, C, D, A, d); } }
  b.quad([-W, piso, zf - 0.2], [W, piso, zf - 0.2], [W, piso, zr - 0.05], [-W, piso, zr - 0.05], hex(0x121017));
  const zm = (zr + zf) / 2, yc = alto(0, zm), yb = (z: number) => alto(W * 0.8, z);
  for (const s of [1, -1]) { const zt = zr + (zf - zr) * 0.34; b.cyl(s * (W - 0.13), yb(zt) - 0.2, zt, 0.115, 0.1, 0.09, 14, G); b.cyl(s * (W - 0.13), yb(zt) - 0.115, zt, 0.05, 0.05, 0.03, 10, hex(0xd4a23a)); for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283; b.cyl(s * (W - 0.13) + Math.sin(a) * 0.08, yb(zt) - 0.115, zt + Math.cos(a) * 0.08, 0.011, 0.011, 0.02, 6, G2); } }
  { const zt = zr + (zf - zr) * 0.34, y = yb(zt) - 0.085; const r = hex(0xc23a2e), ya = alto(0, zr) - 0.075, za = zr + 0.045, xa = W * 0.56; /* la barra rodea el motor por atrás, pegada al tablero: nunca lo cruza */ for (const s of [1, -1]) { b.bar([s * (W - 0.13), y, zt], [s * xa, ya, za], 0.03, r); b.box(s * xa, ya, za, 0.07, 0.05, 0.05, G2); } b.bar([-xa, ya, za], [xa, ya, za], 0.03, r); }
  const zx = zf - 0.215, yr = alto(0, zx) - 0.075, rw = Math.min(W * 1.45, 1.02), pr = piso + 0.06; b.box(0, (pr + yr) / 2, zx, rw, yr - pr, 0.05, N2); for (let i = 0; i < 18; i++) b.box(-rw / 2 + 0.05 + (i * (rw - 0.1)) / 17, (pr + yr) / 2, zx - 0.03, 0.02, yr - pr - 0.05, 0.01, G); b.box(0, yr + 0.012, zx, rw + 0.05, 0.05, 0.09, N2); b.cyl(rw * 0.32, yr + 0.035, zx, 0.032, 0.032, 0.025, 10, G2);
  const bz = zr + 0.2, by = yb(bz) - 0.16; b.box(W - 0.17, by - 0.06, bz, 0.17, 0.17, 0.23, N2); b.box(W - 0.17, by + 0.03, bz, 0.172, 0.03, 0.232, hex(0x3566c8)); b.cyl(W - 0.12, by + 0.045, bz + 0.07, 0.016, 0.016, 0.03, 7, hex(0xd23a34)); b.cyl(W - 0.12, by + 0.045, bz - 0.07, 0.016, 0.016, 0.03, 7, G2); b.box(-(W - 0.16), by - 0.04, zx - 0.22, 0.16, 0.2, 0.2, hex(0xd9d4e2)); b.cyl(-(W - 0.16), by + 0.06, zx - 0.22, 0.035, 0.035, 0.03, 10, hex(0x3566c8)); b.cyl(-(W - 0.2), by - 0.03, zr + 0.13, 0.05, 0.05, 0.09, 12, N2); b.cyl(-(W - 0.2), by + 0.06, zr + 0.13, 0.038, 0.038, 0.06, 12, G2);
  for (const [x, c0] of [[W * 0.9, 0x26232e], [-W * 0.9, 0x8f2a24]] as const) b.bar([x, yb(zr + 0.1) - 0.3, zr + 0.06], [x * 0.98, yr - 0.24, zx - 0.06], 0.026, hex(c0), 0, 0.026, 8);
  const g = b.geometry(); g.computeVertexNormals(); void yc; return { g, x: W, z0: zr + 0.08, z1: zx - 0.05, y: alto(0, (zr + zf) / 2) };
}

export class CofreAbierto {
  grupo = new Group(); private tapa = new Group(); private geos: BufferGeometry[] = []; private mats: Material[] = []; k = 0;
  /** Espacio libre para el motor. */ hueco: { x: number; z0: number; z1: number; y: number; piso: number }; lugar = new Group();
  constructor(private mallas: Mesh[], id: string | undefined, largo: number) {
    const Z = contorno(id, largo), W = Math.max(...Z[0].map((p) => p[0])), zr = Z[0][0][1], T: BufferGeometry[] = [], hm = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 }), env = new MeshLambertMaterial({ color: 0x57516a, emissive: 0x221f2c, flatShading: true, side: BackSide }); this.mats.push(hm, env);
    for (const m of mallas) { const [r, t] = parte(m.geometry, Z, id ? largo * 0.118 : 0.5, id ? 0.055 : 0.3); this.geos.push(r, t); const a = new Mesh(r, m.material); a.name = m.name; this.grupo.add(a); if (t.index!.count) { T.push(t); } }
    // altura de la tapa en cada punto, medida en su propia malla
    const pts: Vector3[] = []; for (const t of T) { const P = t.getAttribute('position'), I = t.index!; for (let i = 0; i < I.count; i++) pts.push(new Vector3().fromBufferAttribute(P, I.getX(i))); } const alto = (x: number, z: number) => { let s = 0, w = 0; for (const p of pts) { const d = (Math.abs(p.x) - Math.abs(x)) ** 2 + (p.z - z) ** 2, k = 1 / (d * d + 1e-6); s += p.y * k; w += k; } return w ? s / w : 0.8; };
    const yh = alto(0, zr), piso = 0.27; this.tapa.position.set(0, yh, zr); for (const t of T) { t.translate(0, -yh, -zr); const c = mallas[0].material as Material, a = new Mesh(t, c), b = new Mesh(t, env); b.position.y = -0.012; this.tapa.add(a, b); } this.grupo.add(this.tapa);
    const q = bahia(Z, alto, piso); this.geos.push(q.g); const h = new Mesh(q.g, hm); h.name = 'bahia'; this.grupo.add(h, this.lugar); this.hueco = { x: q.x, z0: q.z0, z1: q.z1, y: Math.min(q.y, alto(0, q.z0 + 0.1), alto(0, q.z1 - 0.1) + 0.05), piso }; void W; void Color;
    for (const m of mallas) m.visible = false;
  }
  pon(k: number) { this.k = k; const e = k * k * (3 - 2 * k); this.tapa.rotation.x = -e * 1.08; }
  cierra() { for (const m of this.mallas) m.visible = true; this.grupo.removeFromParent(); this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); }
}
