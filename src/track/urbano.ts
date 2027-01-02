import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, FrontSide, GLSL3, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, ShaderMaterial, Texture, TextureLoader, Vector3, Vector4 } from 'three';
import fichas from '../../public/ciudad/fichas.json';
import { env, FOG_GLSL, LUMBRE_GLSL } from '../game/materials';
import { MeshBuilder, RGB } from '../game/meshbuilder';
import type { Luces } from './bakedLights';
import { halo } from './facade';

/**
 * Edificios y mobiliario de calle estilo Japón, hechos en Tripo (tools/piezas/ciudad.mjs). Cada modelo se baja una vez y se dibuja
 * instanciado: completo de cerca, ligero a media distancia y como una caja con su retrato a lo lejos. La luz de la calle se mide en
 * cuatro puntos de cada uno y el sombreador la reparte, así que no hay luces en tiempo real.
 */
export type Pieza = 'ramen' | 'konbini' | 'karaoke' | 'taller' | 'izakaya' | 'deptos' | 'parking' | 'maquinas' | 'botes' | 'yatai' | 'poste' | 'lampara';
export const EDIFICIOS: Pieza[] = ['ramen', 'konbini', 'karaoke', 'taller', 'izakaya', 'deptos', 'parking'];
interface Ficha { w: number; h: number; d: number; /** Retratos en el atlas lejano: frente, costado izquierdo y derecho. */ r?: number[][] }
export const FICHA = fichas as unknown as Record<Pieza, Ficha>;
interface Modelo { lod: BufferGeometry[]; color: Texture; masc: Texture }
type Todo = { m: Record<Pieza, Modelo>; lejos: [Texture, Texture] };

const IDS = Object.keys(fichas) as Pieza[], ATLAS = 1024;
const tex = async (u: string) => { const t = await new TextureLoader().loadAsync(u); t.flipY = false; t.colorSpace = NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; return t; };
async function baja(id: Pieza): Promise<Modelo> {
  const [r, color, masc] = await Promise.all([fetch(`./ciudad/${id}.bin`), tex(`./ciudad/${id}.webp`), tex(`./ciudad/${id}-m.webp`)]); if (!r.ok) throw new Error(`${id} ${r.status}`); const b = await r.arrayBuffer(), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 80))) as { l: [number, number][] }; let o = 80;
  const lod = h.l.map(([n, i]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(new Int16Array(b, o, n * 3), (v) => v / 1000), 3)); o += n * 6; o += (4 - (o % 4)) % 4; g.setAttribute('na', new BufferAttribute(new Int8Array(b, o, n * 4), 4, true)); o += n * 4; g.setAttribute('uv', new BufferAttribute(new Uint16Array(b, o, n * 2), 2, true)); o += n * 4; g.setIndex(new BufferAttribute(new Uint16Array(b, o, i), 1)); o += i * 2; o += (4 - (o % 4)) % 4; return g; });
  return { lod, color, masc };
}
let pedido: Promise<Todo | null> | null = null, todo: Todo | null = null;
/** Se pide desde el menú. Sin conexión devuelve null y las calles usan las fachadas dibujadas por código. */
export function cargaUrbano(): Promise<Todo | null> {
  return (pedido ??= (async () => { for (let k = 0; k < 2; k++) try { const [L, M, ...T] = await Promise.all([tex('./ciudad/lejos.webp'), tex('./ciudad/lejos-m.webp'), ...IDS.map(baja)]); return (todo = { lejos: [L, M], m: Object.fromEntries(IDS.map((id, i) => [id, T[i]])) as Record<Pieza, Modelo> }); } catch (e) { console.warn('No se pudo bajar la ciudad', e); } pedido = null; return null; })());
}
export const hayUrbano = () => !!todo;

/** Caja con los retratos: frente, dos costados y azotea. */
function caja(f: Ficha): BufferGeometry {
  const [F, I, D] = f.r!, P: number[] = [], N: number[] = [], U: number[] = [], q = (a: number[][], n: number[], r: number[]) => { const u0 = (r[0] + 0.5) / ATLAS, u1 = (r[0] + r[2] - 0.5) / ATLAS, v0 = (r[1] + 0.5) / ATLAS, v1 = (r[1] + r[3] - 0.5) / ATLAS, t = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...a[k]); N.push(...n, 0.8); U.push(...t[k]); } }, x = f.w / 2, z = -f.d, h = f.h, t = h * 0.86, L = [F[0] + 4, F[1] + F[3] * 0.25, 3, 3];
  q([[-x, 0, 0], [x, 0, 0], [x, h, 0], [-x, h, 0]], [0, 0, 1], F); q([[-x, 0, z], [-x, 0, 0], [-x, h, 0], [-x, h, z]], [-1, 0, 0], I); q([[x, 0, 0], [x, 0, z], [x, h, z], [x, h, 0]], [1, 0, 0], D); q([[-x, t, 0], [x, t, 0], [x, t, z], [-x, t, z]], [0, 1, 0], L);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(P), 3)); g.setAttribute('na', new BufferAttribute(Float32Array.from(N), 4)); g.setAttribute('uv', new BufferAttribute(Float32Array.from(U), 2)); return g;
}

function material(color: Texture, masc: Texture, f: Ficha, o: { espejo?: boolean; lejos?: boolean } = {}): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, side: o.espejo ? DoubleSide : FrontSide, uniforms: { ...env, uMap: { value: color }, uMasc: { value: masc }, uCaja: { value: new Vector3(f.w, f.h, f.d) } },
    vertexShader: /* glsl */ `
      in vec4 na, lA, lB, lC, lD; uniform vec3 uCaja; out vec3 vC, vW; out vec2 vT; out vec2 vS;
      void main(){
        mat3 R = mat3(instanceMatrix); vec4 w = instanceMatrix * vec4(position, 1.0); vec3 n = normalize(R * na.xyz); float u = n.y * 0.5 + 0.5;
        vec3 amb = vec3(0.19 + 0.09 * u, 0.16 + 0.09 * u, 0.235 + 0.14 * u); float tx = clamp(position.x / uCaja.x + 0.5, 0.0, 1.0), ty = smoothstep(0.8, 9.0, position.y);
        vec3 L = mix(mix(lA.rgb, lB.rgb, tx), mix(lC.rgb, lD.rgb, tx), ty); float k = 0.34 + 0.66 * max(0.0, na.z) + 0.1 * max(0.0, na.y); k *= 1.0 - 0.75 * clamp(-position.z / max(4.0, uCaja.z), 0.0, 1.0);
        vC = (amb + L * k) * mix(${f.r ? '0.6' : '0.36'}, 1.0, min(1.0, na.w * 2.0)); vT = uv; vS = vec2(lA.a, position.y);
        ${o.espejo ? 'float b = instanceMatrix[3].y; w.y = min(2.0 * b - w.y, b) - 0.05;' : ''} vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      in vec3 vC, vW; in vec2 vT, vS; out vec4 o; uniform sampler2D uMap, uMasc; ${FOG_GLSL}${LUMBRE_GLSL}
      void main(){
        vec4 t = texture(uMap, vT); ${o.lejos ? 'if (t.a < 0.5) discard;' : ''} vec2 m = texture(uMasc, vT).rg; vec3 b = pow(t.rgb, vec3(1.25)) * vec3(0.94, 0.89, 1.0), c = b * vC * 1.12;
        ${o.espejo ? '' : 'c += (c * 1.5 + 0.1) * lumbre(vW);'}
        c = mix(c, min(vec3(1.0), pow(t.rgb, vec3(1.35)) * 1.3 + 0.03) * mix(vec3(1.0, 0.93, 0.84), vec3(1.0), step(0.8, m.r)), m.r); // letreros, faroles y aparadores
        float z = fract(m.g * 3.7 + vS.x), on = smoothstep(0.07, 0.15, m.g) * step(z, 0.4) * (1.0 - step(0.045, fwidth(m.g))); // cada edificio prende otras ventanas
        c = mix(c, mix(vec3(1.0, 0.80, 0.47), vec3(0.72, 0.86, 1.0), step(0.33, z)) * (0.5 + 0.55 * t.r), on * 0.88);
        o = vec4(fogged(c, vW)${o.espejo ? ' * 0.86' : ''}, 1.0);
      }`,
  });
}

/** Luz que da cada pieza: lugar, color, fuerza, alcance y tamaño del resplandor. */
const DA: Partial<Record<Pieza, [x: number, y: number, z: number, c: RGB, k: number, rad: number, halo: number][]>> = {
  ramen: [[-1.6, 3.1, 1.4, [1, 0.36, 0.2], 0.9, 8, 1.1], [1.6, 2.6, 1.3, [1, 0.62, 0.32], 0.7, 7, 0]], konbini: [[-3.2, 2.2, 2.2, [0.86, 0.9, 1], 0.95, 10, 0], [3.2, 2.2, 2.2, [1, 0.84, 0.95], 0.95, 10, 0], [0, 4.3, 0.6, [0.9, 0.3, 0.8], 0.6, 7, 2.6]],
  karaoke: [[0, 4.1, 1, [0.35, 0.85, 1], 0.9, 9, 2.2], [0, 1.9, 1.8, [1, 0.8, 0.6], 0.8, 8, 0], [-4.4, 8, 1.3, [1, 0.3, 0.7], 1, 11, 1.8]], taller: [[3, 1.8, 1.6, [1, 0.86, 0.62], 0.8, 8, 0], [0, 4.6, 1, [1, 0.95, 0.85], 0.55, 7, 1.8]],
  izakaya: [[-2.6, 3.4, 1.6, [1, 0.34, 0.16], 1, 9, 1.5], [2.2, 3, 1.5, [1, 0.5, 0.24], 0.8, 8, 0]], deptos: [[-3, 1.9, 1.8, [0.9, 0.95, 1], 0.85, 9, 0], [-1.5, 3.3, 0.8, [0.7, 0.85, 1], 0.4, 6, 1.6]], parking: [[0, 2.4, 1.4, [0.8, 0.9, 1], 0.6, 9, 0]],
  maquinas: [[0, 1.25, 0.9, [0.82, 0.93, 1], 1, 6.5, 0.9]], yatai: [[0, 2, 1.1, [1, 0.42, 0.18], 1, 7.5, 1]], lampara: [[0.85, 4.75, 0.1, [1, 0.8, 0.5], 0.85, 12, 0.85], [-0.85, 4.75, 0.1, [1, 0.8, 0.5], 0, 1, 0.85]],
};
const MAX = 72, MC = 26; // por nivel de detalle y por reflejo
interface Inst { m: Matrix4; x: number; y: number; z: number; l: Float32Array; azar: number }
interface Lote { m: InstancedMesh; l: InstancedBufferAttribute[]; n: number }
/** Todo lo de Tripo que hay en una pista. Primero se pone, luego se hornea y después solo se actualiza. */
export class Urbano {
  group = new Group(); espejoOn = true; /** Hasta dónde se ven completos y hasta dónde ligeros. */ cortes: [number, number] = [30, 78]; private I = new Map<Pieza, Inst[]>(); private L = new Map<Pieza, Lote[]>(); private E = new Map<Pieza, Lote>(); private mats: ShaderMaterial[] = []; private ux = 1e9; private uz = 1e9;
  /** m: fachada al centro, mirando a +z. Deja sus luces y resplandores en las mallas de la zona. */
  pon(id: Pieza, m: Matrix4, luz: Luces, h: MeshBuilder, azar: number) {
    const e = m.elements; (this.I.get(id) ?? this.I.set(id, []).get(id)!).push({ m, x: e[12], y: e[13], z: e[14], l: new Float32Array(16), azar }); const v = new Vector3();
    for (const [x, y, z, c, k, rad, R] of DA[id] ?? []) { v.set(x, y, z).applyMatrix4(m); if (k) luz.pon(v.x, v.y, v.z, c, k, rad); if (R) { h.setMatrix(m); halo(h, x, y, z - 0.2, R, [c[0] * 0.42, c[1] * 0.42, c[2] * 0.42]); h.reset(); } }
  }
  get total() { let n = 0; for (const a of this.I.values()) n += a.length; return n; }
  /** Mide la luz en las cuatro esquinas de cada uno y arma las mallas. */
  hornea(luz: Luces) {
    if (!todo) return; const v = new Vector3(), n = new Vector3(), q: RGB = [0, 0, 0], a: RGB = [0, 0, 0];
    for (const [id, L] of this.I) {
      const f = FICHA[id], ed = !!f.r, D = todo.m[id];
      for (const i of L) { n.set(0, 0, 1).transformDirection(i.m); [[-0.42, 1.6], [0.42, 1.6], [-0.42, ed ? 9 : f.h], [0.42, ed ? 9 : f.h]].forEach(([x, y], k) => { v.set(x * f.w, Math.min(y, f.h), 0.25).applyMatrix4(i.m); luz.hornea(v.x, v.y, v.z, n.x, n.y, n.z, q); luz.amb(n.x, n.y, n.z, 2, a); for (let c = 0; c < 3; c++) i.l[k * 4 + c] = 1.15 * (1 - Math.exp(-Math.max(0, q[c] - a[c]) / 1.15)); i.l[k * 4 + 3] = i.azar; }); }
      const lote = (g0: BufferGeometry, mat: ShaderMaterial, max: number): Lote => { const g = new BufferGeometry(); for (const k of ['position', 'na', 'uv']) g.setAttribute(k, g0.getAttribute(k)); if (g0.index) g.setIndex(g0.index); const at = [0, 1, 2, 3].map(() => new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage)); ['lA', 'lB', 'lC', 'lD'].forEach((k, j) => g.setAttribute(k, at[j])); const m = new InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.matrixAutoUpdate = false; this.mats.push(mat); this.group.add(m); return { m, l: at, n: 0 }; };
      const mc = material(D.color, D.masc, f), N = Math.min(MAX, L.length), ls = [lote(D.lod[0], mc, N), lote(D.lod[1], mc, N)]; if (ed) { const g = caja(f); ls.push(lote(g, material(...todo.lejos, f, { lejos: true }), N)); const e = lote(g, material(...todo.lejos, f, { lejos: true, espejo: true }), Math.min(MC, L.length)); e.m.renderOrder = -2; this.E.set(id, e); } this.L.set(id, ls);
    }
  }
  private mete(b: Lote, i: Inst, max: number) { if (b.n >= max) return; (b.m.instanceMatrix.array as Float32Array).set(i.m.elements, b.n * 16); for (let k = 0; k < 4; k++) (b.l[k].array as Float32Array).set(i.l.subarray(k * 4, k * 4 + 4), b.n * 4); b.n++; }
  /** Reparte por distancia. Solo trabaja cuando la cámara ya avanzó unos metros. */
  update(x: number, z: number, vista: number, fuerza = false) {
    if (!fuerza && (x - this.ux) ** 2 + (z - this.uz) ** 2 < 9) return; this.ux = x; this.uz = z; const [c0, c1] = this.cortes;
    for (const [id, ls] of this.L) {
      const e = this.E.get(id), ed = !!e, lejos = ed ? vista + 30 : 105; for (const b of ls) b.n = 0; if (e) e.n = 0;
      for (const i of this.I.get(id)!) { const d = Math.hypot(i.x - x, i.z - z); if (d > lejos) continue; const k = d < c0 * (ed ? 1 : 0.62) ? 0 : d < c1 || !ed ? 1 : 2; this.mete(ls[k], i, ls[k].m.instanceMatrix.count); if (e && this.espejoOn && d < 85) this.mete(e, i, e.m.instanceMatrix.count); }
      for (const b of e ? [...ls, e] : ls) { const a = b.m.count; b.m.count = b.n; b.m.visible = b.n > 0; if (b.n || a) { b.m.instanceMatrix.needsUpdate = true; for (const t of b.l) t.needsUpdate = true; } }
    }
  }
  /** Uno de cada uno para dejar listas texturas y búferes durante la carga. */
  calienta() { for (const ls of [...this.L.values(), [...this.E.values()]]) for (const b of ls) { b.m.visible = true; if (!b.m.count) { b.m.setMatrixAt(0, new Matrix4().makeScale(0, 0, 0)); b.m.count = 1; } } this.ux = 1e9; }
  /** Las geometrías y texturas se comparten entre pistas; aquí solo se sueltan los materiales e instancias. */
  dispose() { this.mats.forEach((m) => m.dispose()); for (const ls of [...this.L.values(), [...this.E.values()]]) for (const b of ls) b.m.dispose(); this.L.clear(); this.E.clear(); this.I.clear(); this.group.clear(); }
}
void Vector4;
