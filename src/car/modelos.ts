import { BufferAttribute, BufferGeometry, DynamicDrawUsage, LinearMipmapLinearFilter, SRGBColorSpace, Texture, TextureLoader } from 'three';
import fichas from '../../public/autos/fichas.json';

/** Medidas de cada coche con modelo propio; las genera tools/autos/convierte.mjs. */
export interface Ficha { pintura: string; ejes: number[]; radio: number; via: number[]; ancho: number; del: number[]; tra: number[]; placa: number[]; zf: number; zt: number; alto: number; largo: number }
export interface Modelo { id: string; f: Ficha; pos: Float32Array; uvl: Float32Array; idx: Uint16Array; niveles: [number, number][]; rueda: BufferGeometry[]; color: Texture; masc: Texture }
export const FICHAS = fichas as Record<string, Ficha>;
/** Salidas de escape medidas sobre cada modelo (tools/banco/traseras.html): x, y, z, radio y giro. Giro 0 = hacia atrás, positivo = hacia +x. */
export const ESCAPES: Record<string, [number, number, number, number, number?][]> = {
  ronin_s: [[0.532, 0.254, -2.11, 0.036], [0.428, 0.254, -2.11, 0.036], [-0.432, 0.254, -2.11, 0.036], [-0.536, 0.254, -2.11, 0.036]], bufalo_69: [[0.614, 0.418, -2.19, 0.034], [-0.612, 0.418, -2.19, 0.034]],
  kuro_gt: [[0.49, 0.248, -1.92, 0.05], [-0.492, 0.248, -1.92, 0.05]], sakura_r: [[0.518, 0.324, -2.02, 0.046], [-0.5, 0.306, -2.02, 0.046]], kaiju_gt: [[0.6, 0.306, -2.08, 0.05], [-0.606, 0.306, -2.08, 0.05]],
  kitsune_h: [[0.436, 0.272, -2, 0.035], [0.34, 0.272, -2, 0.035], [-0.338, 0.272, -2, 0.035], [-0.432, 0.272, -2, 0.035]], shogun_evo: [[-0.5, 0.3, -1.97, 0.056]],
  cometa_67: [[0.77, 0.225, -0.65, 0.032, 1.25], [0.77, 0.225, -0.76, 0.032, 1.25], [-0.77, 0.225, -0.65, 0.032, -1.25], [-0.77, 0.225, -0.76, 0.032, -1.25]], // tubos laterales, delante de la llanta trasera
  raijin_x: [[0.455, 0.415, -2.13, 0.05], [-0.455, 0.415, -2.13, 0.05]],
};
/** Rin de fábrica: fracción del radio donde termina el metal y empieza el hule, luz media del metal y si su color es gris. */
export const RINES: Record<string, { r: number; luz: number; gris: boolean }> = {
  ronin_s: { r: 0.78, luz: 0.62, gris: true }, bufalo_69: { r: 0.73, luz: 0.55, gris: true }, kuro_gt: { r: 0.8, luz: 0.62, gris: true }, sakura_r: { r: 0.735, luz: 0.5, gris: true },
  kaiju_gt: { r: 0.78, luz: 0.58, gris: true }, kitsune_h: { r: 0.775, luz: 0.55, gris: true }, shogun_evo: { r: 0.78, luz: 0.3, gris: false }, cometa_67: { r: 0.72, luz: 0.6, gris: true }, raijin_x: { r: 0.78, luz: 0.62, gris: true },
};
const hechas = new Map<string, BufferGeometry>();
/** La rueda original con otro diámetro de rin o perfil de llanta: estira el metal y encoge el hule, sin cambiar el tamaño por fuera. */
/** Radio del rin original ya con su diámetro y perfil. */
export const radioRin = (m: Modelo, llanta: string, diam: number) => { const R = m.f.radio; return Math.max(R * 0.55, Math.min(R * 0.93, RINES[m.id].r * R + R * ((diam - 17) * 0.043 + (llanta === 'perfilBajo' ? 0.055 : llanta === 'grueso' ? -0.065 : 0)))); };
/** Los modelos traen la llanta y el labio del rin como polígonos de pocas caras: de cerca se cambian por los mismos contornos, torneados. */
function redondea(p: Float32Array, u: Float32Array, ix: ArrayLike<number>, r1: number, R: number, n: number): [number[], number[], number[]] {
  const P = Array.from(p), U = Array.from(u), I: number[] = [], ra = (i: number) => Math.hypot(p[i * 3 + 1], p[i * 3 + 2]); let xl = -9, xt = 0, xi = 0, uv = [0.5, 0.5], mj = 9;
  for (let i = 0; i < p.length / 3; i++) { const r = ra(i), x = p[i * 3]; if (r > r1 * 0.9 && r < r1 * 1.03 && x > xl) xl = x; if (r > r1 * 1.06) { xt = Math.max(xt, x); xi = Math.min(xi, x); } }
  for (let i = 0; i < p.length / 3; i++) { const q = Math.abs(ra(i) / r1 - 0.95) + Math.abs(p[i * 3] - xl) * 6; if (q < mj) { mj = q; uv = [u[i * 4], u[i * 4 + 1]]; } }
  for (let i = 0; i < ix.length; i += 3) if (Math.min(ra(ix[i]), ra(ix[i + 1]), ra(ix[i + 2])) < r1 * 0.985) I.push(ix[i], ix[i + 1], ix[i + 2]);
  const h = R - r1, medio = (x: number, l: number): [number, number][] => [[l, r1], [Math.abs(l) > Math.abs(x) ? l : x * 0.97, r1 + h * 0.14], [x, r1 + h * 0.42], [x * 0.985, r1 + h * 0.68], [x * 0.93, r1 + h * 0.88], [x * 0.84, R - 0.002], [x * 0.74, R]], xs = Math.min(xl, xt * 1.02);
  for (const [q, metal] of [[[[xl - 0.012, r1 * 0.93], [xl + 0.003, r1 * 0.955], [xl + 0.006, r1 * 0.975], [xl + 0.005, r1 * 1.002], [xs - 0.01, r1 * 1.012]], true], [[[xl, r1 * 0.998], [xl * 0.7, r1 * 0.965], [xl * 0.2, r1 * 0.94], [xi * 0.8, r1 * 0.965], [xi * 0.95, r1]], true], [[...medio(xt, xs), ...medio(xi, xi * 0.96).reverse()], false]] as [[number, number][], boolean][]) { const b0 = P.length / 3, m = q.length;
    for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, S = Math.sin(a), K = Math.cos(a); for (let j = 0; j < m; j++) { const [x, r] = q[j]; P.push(x, S * r, K * r); U.push(uv[0], uv[1], 0, metal ? 0.96 : 1 + Math.max(0.35, (r - r1) / h)); if (k && j) { const c = b0 + k * m + j, d = c - m; I.push(d - 1, c, d, d - 1, c - 1, c); } } } } return [P, U, I];
}
export function ruedaFabrica(m: Modelo, lod: number, llanta: string, diam: number): BufferGeometry {
  const key = `${m.id}|${lod}|${llanta}|${diam}`; let g = hechas.get(key); if (g) return g; const b = m.rueda[lod], R = m.f.radio, r0 = RINES[m.id].r * R, p = (b.getAttribute('position').array as Float32Array).slice(), u = (b.getAttribute('uvl').array as Float32Array).slice();
  const r1 = radioRin(m, llanta, diam);
  for (let i = 0; i < p.length; i += 3) { const r = Math.hypot(p[i + 1], p[i + 2]), q = r <= r0 ? (r * r1) / r0 : r < R ? r1 + ((r - r0) * (R - r1)) / (R - r0) : r, k = r > 1e-5 ? q / r : 1; p[i + 1] *= k; p[i + 2] *= k; u[(i / 3) * 4 + 3] = r <= r0 ? r / r0 : 1 + (r - r0) / (R - r0); }
  g = new BufferGeometry(); let P: ArrayLike<number> = p, U: ArrayLike<number> = u, I: ArrayLike<number> = b.index!.array; if (lod < 2) [P, U, I] = redondea(p, u, I, r1, R, lod ? 36 : 56);
  g.setAttribute('position', new BufferAttribute(Float32Array.from(P), 3)); g.setAttribute('uvl', new BufferAttribute(Float32Array.from(U), 4)); g.setIndex(Array.from(I)); hechas.set(key, g); return g;
}
const listos = new Map<string, Modelo>(), enCurso = new Map<string, Promise<Modelo | null>>();
export const modelo = (id?: string) => (id ? listos.get(id) : undefined);

export const tex = async (u: string, srgb: boolean) => { const t = await new TextureLoader().loadAsync(u); t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
export const uvs = (u: Uint16Array, n: number, z: number) => { const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = u[i * 2] / 65535; o[i * 4 + 1] = u[i * 2 + 1] / 65535; o[i * 4 + 2] = z; } return o; };
export const p16 = (v: Int16Array) => Float32Array.from(v, (x) => x / 4000);

/** Descarga ~200 KB una sola vez por coche. Si falla, el juego usa la carrocería procedural. */
export function cargaModelo(id: string): Promise<Modelo | null> {
  let p = enCurso.get(id); if (p) return p;
  p = (async () => {
    try {
      const [r, color, masc] = await Promise.all([fetch(`./autos/${id}.bin`), tex(`./autos/${id}.webp`, true), tex(`./autos/${id}-m.webp`, false)]); if (!r.ok) throw new Error(String(r.status));
      const b = await r.arrayBuffer(), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 120))) as { n: number; i: number[]; rn: number; ri: number[] }; let o = 120;
      const S16 = (n: number) => { const v = new Int16Array(b, o, n); o += n * 2; return v; }, U16 = (n: number) => { const v = new Uint16Array(b, o, n); o += n * 2; return v; }, tot = (a: number[]) => a.reduce((x, y) => x + y, 0);
      const pos = p16(S16(h.n * 3)), uvl = uvs(U16(h.n * 2), h.n, 1), idx = U16(tot(h.i)).slice(), niveles: [number, number][] = []; let k = 0; for (const n of h.i) { niveles.push([k, n]); k += n; }
      const rp = p16(S16(h.rn * 3)), ru = uvs(U16(h.rn * 2), h.rn, 0), rueda = h.ri.map((n) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(rp, 3)); g.setAttribute('uvl', new BufferAttribute(ru, 4)); g.setIndex(new BufferAttribute(U16(n).slice(), 1)); return g; });
      const m: Modelo = { id, f: FICHAS[id], pos, uvl, idx, niveles, rueda, color, masc }; listos.set(id, m); return m;
    } catch (e) { console.warn(`No se pudo cargar ${id}`, e); enCurso.delete(id); return null; }
  })();
  enCurso.set(id, p); return p;
}
/** Geometría propia por coche: los golpes mueven sus vértices, los niveles de detalle comparten el mismo búfer. */
export function geoCuerpo(m: Modelo): BufferGeometry {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(m.pos.slice(), 3).setUsage(DynamicDrawUsage)); g.setAttribute('uvl', new BufferAttribute(m.uvl.slice(), 4)); g.setIndex(new BufferAttribute(m.idx, 1)); g.setDrawRange(...m.niveles[0]); g.computeBoundingSphere(); return g;
}
