import { BufferAttribute, BufferGeometry, DynamicDrawUsage, type Texture } from 'three';
import type { Slot } from '../tuning/catalog';
import { piezaDe, modeloDe, type Setup } from '../tuning/setup';
import { p16, tex, uvs } from './modelos';

/**
 * Defensas separadas de la carrocería. tools/autos/corte.mjs marca por dónde se cortan; el coche se guarda sin ellas
 * y cada defensa, la de serie o una nueva, es su propio archivo con la misma orilla. Por eso reemplaza y no se encima.
 */
export interface Parte { pos: Float32Array; uvl: Float32Array; idx: Uint16Array; niveles: [number, number][]; /** Solo las nuevas traen textura; la de serie usa la del coche. */ color?: Texture; masc?: Texture; /** Luz media de su zona pintada. */ ref: number; /** Puntas de escape: x, y, z, radio, giro. */ bocas?: [number, number, number, number, number?][]; /** Placa: altura y z. */ placa?: [number, number] }
export const CORTADOS = new Set(['kaiju_gt', 'ronin_s', 'shogun_evo', 'bufalo_69', 'kuro_gt', 'sakura_r', 'kitsune_h', 'cometa_67', 'raijin_x']);
export const LADO = { defensaDelantera: 'del', defensaTrasera: 'tra' } as const;
export type Defensa = keyof typeof LADO;
export const esDefensa = (s: Slot): s is Defensa => s in LADO;
/** Qué defensa lleva: la elegida si es de este coche; si no, la de serie. */
export const formaDefensa = (s: Setup, k: Defensa) => { const p = piezaDe(s, k); return p.auto && p.auto === modeloDe(s) ? p.forma! : 'serie'; };

const listas = new Map<string, Parte>(), curso = new Map<string, Promise<Parte | null>>();
const clave = (auto: string, k: Defensa, forma: string) => `${auto}-${LADO[k]}-${forma}`;
export const parteDe = (auto: string, k: Defensa, forma: string) => listas.get(clave(auto, k, forma)) ?? listas.get(clave(auto, k, 'serie'));
/** Faldones: la malla se hizo para ese coche y la textura es una sola por modelo. Los que no son de la lista quedan como venían de serie. */
export const formaFaldon = (s: Setup): string | null => { const p = piezaDe(s, 'faldones'); return modeloDe(s) && p.auto ? p.forma! : null; };
export const faldonDe = (auto: string, forma: string) => listas.get(`${auto}-fal-${forma}`);
export const cargaFaldon = (auto: string, forma: string) => baja(`${auto}-fal-${forma}`, `${auto}-fal-${forma.replace('_carbono', '')}`, `faldon-${forma}`);
export const cargaParte = (auto: string, k: Defensa, forma: string) => baja(clave(auto, k, forma), clave(auto, k, forma), forma === 'serie' ? null : clave(auto, k, forma));
function baja(id: string, bin: string, tx: string | null): Promise<Parte | null> {
  let p = curso.get(id); if (p) return p;
  p = (async () => {
    try {
      const u = './autos/piezas/', [r, color, masc] = await Promise.all([fetch(`${u}${bin}.bin`), tx ? tex(`${u}${tx}.webp`, true) : undefined, tx ? tex(`${u}${tx}-m.webp`, false) : undefined]); if (!r.ok) throw new Error(String(r.status));
      const b = await r.arrayBuffer(), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 400))) as { n: number; i: number[]; ref?: number; bocas?: Parte['bocas']; placa?: [number, number] }; let o = 400, q = 0;
      const pos = p16(new Int16Array(b, o, h.n * 3)); o += h.n * 6; const uvl = uvs(new Uint16Array(b, o, h.n * 2), h.n, 1); o += h.n * 4; const idx = new Uint16Array(b, o, h.i.reduce((x, y) => x + y, 0)).slice(), niveles = h.i.map((n) => { const t: [number, number] = [q, n]; q += n; return t; });
      const m: Parte = { pos, uvl, idx, niveles, color, masc, ref: h.ref ?? 0.5, bocas: h.bocas, placa: h.placa }; listas.set(id, m); return m;
    } catch (e) { console.warn(`No se pudo bajar la pieza ${id}`, e); curso.delete(id); return null; }
  })(); curso.set(id, p); return p;
}
/** Todo lo que necesita un coche cortado: la de serie como respaldo y la elegida. */
export async function cargaPartes(s: Setup): Promise<void> { const id = modeloDe(s); if (!id || !CORTADOS.has(id)) return; const fa = formaFaldon(s); await Promise.all([fa ? cargaFaldon(id, fa) : null, ...(['defensaDelantera', 'defensaTrasera'] as Defensa[]).map(async (k) => { const f = formaDefensa(s, k); if (!(await cargaParte(id, k, f)) && f !== 'serie') await cargaParte(id, k, 'serie'); })]); }
/** Geometría propia por coche: los golpes mueven sus vértices. */
export function geoParte(m: Parte): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(m.pos.slice(), 3).setUsage(DynamicDrawUsage)); g.setAttribute('uvl', new BufferAttribute(m.uvl.slice(), 4)); g.setIndex(new BufferAttribute(m.idx, 1)); g.setDrawRange(...m.niveles[0]); g.computeBoundingSphere(); return g; }
