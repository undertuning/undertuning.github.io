import { BufferAttribute, BufferGeometry } from 'three';
import fichas from '../../public/rines/fichas.json';
import { WHEEL_R } from './bodySpec';

/**
 * Rines propios en 3D. Los convierte tools/piezas/rines.mjs: radio = 1, cara hacia +x y labio en x = 0.
 * Hay un archivo de cerca (~8,000 triángulos) y otro ligero con dos niveles; cada uno se baja solo cuando un coche lo trae puesto.
 */
interface Malla { pos: Float32Array; na: Int8Array; idx: Uint16Array }
const F = fichas as Record<string, { /** Hasta dónde llegan los rayos hacia adentro. */ fondo: number; /** Cara de los rayos. */ cara: number }>;
export const esRin3D = (forma?: string) => !!forma && forma in F;
const mallas = new Map<string, Malla>(), curso = new Map<string, Promise<boolean>>();

function baja(archivo: string, claves: string[]): Promise<boolean> {
  let p = curso.get(archivo); if (p) return p;
  p = (async () => {
    try {
      const r = await fetch(`./rines/${archivo}.bin`); if (!r.ok) throw new Error(String(r.status)); const b = await r.arrayBuffer(), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 80))) as { l: [number, number][] }; let o = 80;
      h.l.forEach(([n, i], k) => { const pos = Float32Array.from(new Int16Array(b, o, n * 3), (v) => v / 16000); o += n * 6; o += (4 - (o % 4)) % 4; const na = new Int8Array(b, o, n * 4); o += n * 4; const idx = new Uint16Array(b, o, i); o += i * 2; o += (4 - (o % 4)) % 4; mallas.set(claves[k], { pos, na, idx }); }); return true;
    } catch (e) { console.warn(`No se pudo bajar el rin ${archivo}`, e); curso.delete(archivo); return false; }
  })(); curso.set(archivo, p); return p;
}
/** `cerca` = también el modelo completo, para el garaje y para tu coche. */
export function cargaRin(forma: string, cerca: boolean): Promise<unknown> { if (!esRin3D(forma)) return Promise.resolve(); return Promise.all([baja(`${forma}-l`, [`${forma}1`, `${forma}2`]), cerca ? baja(forma, [`${forma}0`]) : true]); }
const mallaDe = (f: string, lod: number) => mallas.get(f + lod) ?? mallas.get(`${f}1`) ?? mallas.get(`${f}0`);

export const radioForma = (ll: string, d: number) => Math.min(WHEEL_R - 0.026, (ll === 'perfilBajo' ? 0.262 : ll === 'grueso' ? 0.225 : 0.245) + (d - 17) * 0.0135);
/** x del labio del rin en el marco de la rueda. */
const LABIO = 0.113, MEDIA = 0.1;
/** Hasta dónde llegan los rayos hacia adentro, en el marco de la rueda: detrás de ahí va el freno. */
export const fondoRin = (forma: string, r: number) => LABIO + (F[forma]?.fondo ?? -0.35) * r;

/** Llanta torneada: costado curvo, hombro y piso con canales. Devuelve perfil [x, radio, tono] de la cara de afuera a la de adentro. */
function perfil(ll: string, r: number, lod: number): [number, number, number][] {
  const R = WHEEL_R, h = R - r, g = ll === 'grueso', T = 0.088, L = 0.082, A: [number, number, number][] = [[0.1, r - 0.006, T], [0.108, r + h * 0.05, T * 1.5], [0.1115, r + h * 0.14, T], [0.117, r + h * 0.42, T], [0.1145, r + h * 0.68, T], [0.107, r + h * 0.88, T * 0.9], [MEDIA * 0.94, R - 0.002, L], [0.082, R, L]];
  const c: [number, number, number][] = []; if (lod === 0) for (const x of [0.048, 0]) { const w = g ? 0.008 : 0.0055, d = g ? 0.011 : 0.006; c.push([x + w, R, L], [x + w * 0.7, R - d, 0.03], [x - w * 0.7, R - d, 0.03], [x - w, R, L]); }
  const e = [...A, ...c]; if (lod === 0) { const m = c.slice(0, 4).reverse().map(([x, q, t]) => [-x, q, t] as [number, number, number]); e.push(...m); } return [...e, ...A.slice().reverse().filter((_, i) => lod === 0 || i % 2 === 0).map(([x, q, t]) => [-x, q, t] as [number, number, number])];
}
const hechas = new Map<string, BufferGeometry>();
/** Rueda completa: rin elegido y su llanta. `uvl`: z = 0 hule, 3 rin; w = 0 a 1 en el rin, 1 a 2 en la cara de la llanta. */
export function ruedaRin(forma: string, ll: string, diam: number, lod: number): BufferGeometry {
  const m = mallaDe(forma, lod), key = `${forma}|${ll}|${diam}|${lod}|${m ? m.idx.length : 0}`; let g = hechas.get(key); if (g) return g;
  const r = radioForma(ll, diam), P: number[] = [], N: number[] = [], C: number[] = [], U: number[] = [], I: number[] = [], R = WHEEL_R, n = [60, 30, 18][lod], pf = perfil(ll, r, lod);
  if (m) {
    for (let i = 0, v = m.pos.length / 3; i < v; i++) {
      const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], q = Math.hypot(y, z), ao = (m.na[i * 4 + 3] & 255) / 255, dentro = q > 0.78 && x < -0.16 ? 0.62 : 1; // el barril se ve en penumbra: los rayos resaltan
      P.push(LABIO + x * r, y * r, z * r); N.push(m.na[i * 4] / 127, m.na[i * 4 + 1] / 127, m.na[i * 4 + 2] / 127); const k = (0.34 + 0.74 * ao ** 0.8) * dentro; C.push(k, k, k); U.push(0, 0, 3, Math.min(1, q));
    }
    for (let i = 0; i < m.idx.length; i++) I.push(m.idx[i]);
  } else { const b = P.length / 3; for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2; P.push(0.07, Math.sin(a) * r, Math.cos(a) * r, 0.085, 0, 0); N.push(1, 0, 0, 1, 0, 0); C.push(0.7, 0.7, 0.7, 0.9, 0.9, 0.9); U.push(0, 0, 3, 1, 0, 0, 3, 0); if (k) I.push(b + k * 2 - 2, b + k * 2, b + k * 2 - 1); } } // sin conexión: tapa lisa
  // torno: las normales salen del perfil; en los canales, cara por cara
  const b0 = P.length / 3, pt = pf.length;
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, S = Math.sin(a), K = Math.cos(a); for (let j = 0; j < pt; j++) { const [x, q, t] = pf[j], A = pf[Math.max(0, j - 1)], B = pf[Math.min(pt - 1, j + 1)], dx = B[0] - A[0], dr = B[1] - A[1], l = Math.hypot(dx, dr) || 1, nx = dr / l, nr = -dx / l, piso = q >= R - 0.0025, taco = piso && Math.abs(x) > 0.055 && k % 2 ? 0.55 : 1; P.push(x, S * q, K * q); N.push(nx, S * nr, K * nr); C.push(t * taco, t * 0.97 * taco, t * 1.08 * taco); U.push(0, 0, 0, 1 + Math.max(0.001, Math.min(1, (q - r) / (R * 0.995 - r)))); if (k && j) { const c = b0 + k * pt + j, d = c - pt; I.push(d - 1, c, d, d - 1, c - 1, c); } } }
  g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setAttribute('uvl', new BufferAttribute(new Float32Array(U), 4)); g.setIndex(I); hechas.set(key, g); return g;
}
