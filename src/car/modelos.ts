import { BufferAttribute, BufferGeometry, DynamicDrawUsage, LinearMipmapLinearFilter, SRGBColorSpace, Texture, TextureLoader } from 'three';
import fichas from '../../public/autos/fichas.json';

/** Medidas de cada coche con modelo propio; las genera tools/autos/convierte.mjs. */
export interface Ficha { pintura: string; ejes: number[]; radio: number; via: number[]; ancho: number; del: number[]; tra: number[]; placa: number[]; zf: number; zt: number; alto: number; largo: number }
export interface Modelo { id: string; f: Ficha; pos: Float32Array; uvl: Float32Array; idx: Uint16Array; niveles: [number, number][]; rueda: BufferGeometry[]; color: Texture; masc: Texture }
export const FICHAS = fichas as Record<string, Ficha>;
const listos = new Map<string, Modelo>(), enCurso = new Map<string, Promise<Modelo | null>>();
export const modelo = (id?: string) => (id ? listos.get(id) : undefined);

const tex = async (u: string, srgb: boolean) => { const t = await new TextureLoader().loadAsync(u); t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
const uvs = (u: Uint16Array, n: number, z: number) => { const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = u[i * 2] / 65535; o[i * 4 + 1] = u[i * 2 + 1] / 65535; o[i * 4 + 2] = z; } return o; };
const p16 = (v: Int16Array) => Float32Array.from(v, (x) => x / 4000);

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
