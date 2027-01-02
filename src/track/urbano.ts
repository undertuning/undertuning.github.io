import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, FrontSide, GLSL3, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, ShaderMaterial, Texture, TextureLoader, Vector3, Vector4 } from 'three';
import fichas from '../../public/ciudad/fichas.json';
import { env, FOG_GLSL, haloMaterial, LUMBRE_GLSL } from '../game/materials';
import { MeshBuilder, RGB } from '../game/meshbuilder';
import type { Luces } from './bakedLights';
import { halo } from './facade';

/**
 * Edificios y mobiliario de calle estilo Japón, de geometría recta y texturas en vector (tools/piezas/barrio.mjs). Cada modelo se baja una vez y se dibuja
 * instanciado: completo de cerca, ligero a media distancia y como una caja con su retrato a lo lejos. La luz de la calle se mide en
 * cuatro puntos de cada uno y el sombreador la reparte, así que no hay luces en tiempo real.
 */
export type Pieza = 'ramen' | 'konbini' | 'karaoke' | 'taller' | 'izakaya' | 'deptos' | 'parking' | 'oficinas' | 'juegos' | 'maquinas' | 'botes' | 'yatai' | 'poste' | 'lampara' | 'postel' | 'farola' | 'bolardo' | 'caja' | 'contenedor' | 'coral' | 'marlin' | 'brisa' | 'condo' | 'cabana' | 'palmera' | 'sombrilla' | 'valla' | 'llantas' | 'salvavidas';
export const EDIFICIOS: Pieza[] = ['ramen', 'konbini', 'karaoke', 'taller', 'izakaya', 'deptos', 'parking', 'oficinas', 'juegos'];
interface Ficha { w: number; h: number; d: number; /** Luz que da: lugar, color, fuerza, alcance y tamaño del resplandor. */ luz: [x: number, y: number, z: number, c: RGB, k: number, rad: number, halo: number][]; /** Colores posibles del muro. */ tinte?: RGB[]; /** Retratos en el atlas lejano: frente, costado izquierdo y derecho. */ r?: number[][] }
export const FICHA = fichas as unknown as Record<Pieza, Ficha>;
interface Modelo { lod: BufferGeometry[]; color: Texture; masc: Texture }
type Todo = { m: Record<Pieza, Modelo>; lejos: [Texture, Texture] };

const IDS = Object.keys(fichas) as Pieza[], ATLAS = 1024;
const tex = async (u: string) => { const t = await new TextureLoader().loadAsync(u); t.flipY = false; t.colorSpace = NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; return t; };
async function baja(id: Pieza): Promise<Modelo> {
  const [r, color, masc] = await Promise.all([fetch(`./ciudad/${id}.bin`), tex(`./ciudad/${id}.webp`), tex(`./ciudad/${id}-m.webp`)]); if (!r.ok) throw new Error(`${id} ${r.status}`); const b = await r.arrayBuffer(), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 80))) as { l: [number, number][] }; let o = 80;
  const lod = h.l.map(([n, i]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(new Int16Array(b, o, n * 3), (v) => v / 1000), 3)); o += n * 6; o += (4 - (o % 4)) % 4; g.setAttribute('na', new BufferAttribute(new Int8Array(b, o, n * 4), 4, true)); o += n * 4; g.setAttribute('uv', new BufferAttribute(new Uint16Array(b, o, n * 2), 2, true)); o += n * 4; g.setAttribute('ex', new BufferAttribute(new Uint8Array(b, o, n * 4), 4, true)); o += n * 4; g.setIndex(new BufferAttribute(new Uint16Array(b, o, i), 1)); o += i * 2; o += (4 - (o % 4)) % 4; return g; });
  return { lod, color, masc };
}
/** Qué piezas usa cada lugar: solo se baja lo que hace falta. */
export type Juego = 'japon' | 'costa' | 'sierra';
const COSTA: Pieza[] = ['coral', 'marlin', 'brisa', 'condo', 'palmera', 'sombrilla', 'salvavidas', 'farola', 'bolardo', 'contenedor', 'botes', 'maquinas', 'yatai'], SIERRA: Pieza[] = ['cabana', 'llantas', 'valla', 'farola'], DE: Record<Juego, Pieza[]> = { japon: IDS.filter((i) => !['coral', 'marlin', 'brisa', 'condo', 'palmera', 'sombrilla', 'salvavidas', 'cabana', 'llantas', 'valla'].includes(i)), costa: COSTA, sierra: SIERRA };
const pedidos = new Map<Juego, Promise<Todo | null>>(), bajando = new Map<Pieza, Promise<Modelo>>(); let todo: Todo | null = null; const listos = new Set<Juego>();
/** Se pide desde el menú. Sin conexión devuelve null y las calles usan las fachadas dibujadas por código. */
export function cargaUrbano(j: Juego = 'japon'): Promise<Todo | null> {
  let p = pedidos.get(j); if (!p) { p = (async () => { for (let k = 0; k < 2; k++) try { const ids = DE[j], una = (id: Pieza) => { let q = bajando.get(id); if (!q) { q = baja(id); bajando.set(id, q); q.catch(() => bajando.delete(id)); } return q; }, [L, M, ...T] = await Promise.all([todo?.lejos[0] ?? tex('./ciudad/lejos.webp'), todo?.lejos[1] ?? tex('./ciudad/lejos-m.webp'), ...ids.map(una)]); todo ??= { lejos: [L, M], m: {} as Record<Pieza, Modelo> }; ids.forEach((id, i) => { todo!.m[id] = T[i]; }); listos.add(j); return todo; } catch (e) { console.warn('No se pudo bajar la ciudad', e); } pedidos.delete(j); return null; })(); pedidos.set(j, p); } return p;
}
export const hayUrbano = (j: Juego = 'japon') => listos.has(j);

/** Caja con los retratos: frente, dos costados y azotea. */
function caja(f: Ficha): BufferGeometry {
  const [F, I, D] = f.r!, P: number[] = [], N: number[] = [], U: number[] = [], q = (a: number[][], n: number[], r: number[]) => { const u0 = (r[0] + 0.5) / ATLAS, u1 = (r[0] + r[2] - 0.5) / ATLAS, v0 = (r[1] + 0.5) / ATLAS, v1 = (r[1] + r[3] - 0.5) / ATLAS, t = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...a[k]); N.push(...n, 0.8); U.push(...t[k]); } }, x = f.w / 2, z = -f.d, h = f.h, t = h * 0.86, L = [F[0] + 4, F[1] + F[3] * 0.25, 3, 3];
  q([[-x, 0, 0], [x, 0, 0], [x, h, 0], [-x, h, 0]], [0, 0, 1], F); q([[-x, 0, z], [-x, 0, 0], [-x, h, 0], [-x, h, z]], [-1, 0, 0], I); q([[x, 0, 0], [x, 0, z], [x, h, z], [x, h, 0]], [1, 0, 0], D); q([[-x, t, 0], [x, t, 0], [x, t, z], [-x, t, z]], [0, 1, 0], L);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(P), 3)); g.setAttribute('na', new BufferAttribute(Float32Array.from(N), 4)); g.setAttribute('uv', new BufferAttribute(Float32Array.from(U), 2)); g.setAttribute('ex', new BufferAttribute(new Uint8Array((P.length / 3) * 4), 4, true)); return g;
}

function material(color: Texture, masc: Texture, f: Ficha, o: { espejo?: boolean; lejos?: boolean } = {}): ShaderMaterial {
  const T = f.tinte ?? [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]];
  return new ShaderMaterial({
    glslVersion: GLSL3, side: o.espejo ? DoubleSide : FrontSide, uniforms: { ...env, uMap: { value: color }, uMasc: { value: masc }, uCaja: { value: new Vector3(f.w, f.h, f.d) }, uTinte: { value: T.map((t) => new Vector3(...t)) } },
    vertexShader: /* glsl */ `
      in vec4 na, ex, lA, lB, lC, lD; uniform vec3 uCaja, uTinte[4], uLunaD, uLunaC, uAmbU; out vec3 vC, vW, vN, vM; out vec2 vT; flat out vec2 vS;
      void main(){
        mat3 R = mat3(instanceMatrix); vec4 w = instanceMatrix * vec4(position, 1.0); vec3 n = normalize(R * na.xyz); float u = n.y * 0.5 + 0.5, ao = ${f.r ? 'mix(0.5, 1.0, min(1.0, na.w * 1.9))' : 'mix(0.36, 1.0, min(1.0, na.w * 2.0))'};
        vec3 amb = vec3(0.17 + 0.09 * u, 0.155 + 0.09 * u, 0.25 + 0.15 * u) + uAmbU + uLunaC * max(0.0, dot(n, uLunaD)); float tx = clamp(position.x / uCaja.x + 0.5, 0.0, 1.0), ty = smoothstep(0.8, 9.0, position.y);
        vec3 L = mix(mix(lA.rgb, lB.rgb, tx), mix(lC.rgb, lD.rgb, tx), ty); float k = 0.34 + 0.66 * max(0.0, na.z) + 0.1 * max(0.0, na.y) + 0.22 * max(0.0, -na.y); k *= 1.0 - 0.75 * clamp(-position.z / max(4.0, uCaja.z), 0.0, 1.0);
        vC = (amb + L * k) * ao; vT = uv; vS = vec2(lA.a, ex.x); vN = n; vM = uTinte[int(lA.a * 3.999)];
        ${o.espejo ? 'float b = instanceMatrix[3].y; w.y = min(2.0 * b - w.y, b) - 0.05;' : ''} vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      in vec3 vC, vW, vN, vM; in vec2 vT; flat in vec2 vS; out vec4 o; uniform sampler2D uMap, uMasc; uniform float uNoche; uniform vec3 uVidA, uVidB; ${FOG_GLSL}${LUMBRE_GLSL}
      void main(){
        vec4 t = texture(uMap, vT); ${o.lejos ? 'if (t.a < 0.5) discard;' : ''} vec3 m = texture(uMasc, vT).rgb; ${o.lejos ? 'float id = m.g * 3.7, vi = smoothstep(0.07, 0.15, m.g) * (1.0 - step(0.06, fwidth(m.g))), in_ = 0.7;' : 'float id = vS.y * 7.3, vi = m.g, in_ = m.b;'}
        vec3 b = pow(t.rgb, vec3(1.2)) * mix(vec3(1.0), vM, m.b * (1.0 - min(1.0, m.g * 4.0))) * vec3(0.98, 0.94, 1.03), c = b * vC * 1.18;
        ${o.espejo ? '' : 'c += (c * 1.5 + 0.1) * lumbre(vW);'}
        c = mix(c, min(vec3(1.05), pow(t.rgb, vec3(1.25)) * (0.3 + 0.85 * m.r)), smoothstep(0.02, 0.3, m.r)); // letreros, faroles e interiores
        float z = fract(id + vS.x * 5.1), on = vi * step(z, 0.42 * uNoche); // cada edificio prende otras ventanas
        ${o.espejo || o.lejos ? '' : 'vec3 V = normalize(vW - cameraPosition), q = reflect(V, normalize(vN)); float fr = pow(1.0 - abs(dot(V, normalize(vN))), 2.5); c += vi * (1.0 - on) * (0.16 + 0.9 * fr) * (mix(uVidA, uVidB, smoothstep(-0.05, 0.5, q.y)) + vec3(0.9, 0.5, 0.35) * smoothstep(0.86, 1.0, sin(q.x * 23.0 + q.z * 17.0)) * smoothstep(0.25, 0.0, abs(q.y)) * 0.5 * uNoche);'}
        c = mix(c, mix(vec3(1.0, 0.78, 0.46), vec3(0.72, 0.88, 1.0), step(0.33, z)) * (0.2 + 0.86 * in_), on * 0.95);
        o = vec4(fogged(c, vW)${o.espejo ? ' * 0.86' : ''}, 1.0);
      }`,
  });
}

const MAX = 72, MC = 26; // por nivel de detalle y por reflejo
interface Inst { /** Número en la lista de muebles, si se puede tumbar. */ clave: number; roto: boolean; m: Matrix4; x: number; y: number; z: number; l: Float32Array; azar: number }
interface Lote { m: InstancedMesh; l: InstancedBufferAttribute[]; n: number }
/** Todo lo de Tripo que hay en una pista. Primero se pone, luego se hornea y después solo se actualiza. */
export class Urbano {
  group = new Group(); espejoOn = true; /** Hasta dónde se ven completos y hasta dónde ligeros. */ cortes: [number, number] = [30, 78]; private I = new Map<Pieza, Inst[]>(); private L = new Map<Pieza, Lote[]>(); private E = new Map<Pieza, Lote>(); private mats: ShaderMaterial[] = []; private ux = 1e9; private uz = 1e9;
  /** m: fachada al centro, mirando a +z. Deja sus luces y resplandores en las mallas de la zona. */
  pon(id: Pieza, m: Matrix4, luz: Luces, h: MeshBuilder, azar: number, clave = -1) {
    const e = m.elements; (this.I.get(id) ?? this.I.set(id, []).get(id)!).push({ clave, roto: false, m, x: e[12], y: e[13], z: e[14], l: new Float32Array(16), azar }); const v = new Vector3();
    for (const [x, y, z, c, k, rad, R] of FICHA[id].luz) { v.set(x, y, z).applyMatrix4(m); if (k) luz.pon(v.x, v.y, v.z, c, k, rad); if (R) { h.setMatrix(m); halo(h, x, y, z - 0.2, R, [c[0] * 0.42, c[1] * 0.42, c[2] * 0.42]); h.reset(); } }
  }
  /** Quita un mueble de la calle y lo devuelve suelto, con su misma luz, para que caiga. */
  suelta(clave: number): { id: Pieza; m: Matrix4; malla: InstancedMesh } | null {
    for (const [id, L] of this.I) for (const i of L) if (i.clave === clave && !i.roto) { i.roto = true; this.ux = 1e9; const q = this.L.get(id); if (!q) return null; const g = q[0].m.geometry.clone(); ['lA', 'lB', 'lC', 'lD'].forEach((k, j) => g.setAttribute(k, new InstancedBufferAttribute(i.l.slice(j * 4, j * 4 + 4), 4))); const malla = new InstancedMesh(g, q[0].m.material, 1); malla.setMatrixAt(0, i.m); malla.frustumCulled = false; return { id, m: i.m.clone(), malla }; } return null;
  }
  /** Todo de pie otra vez, para la siguiente carrera. */
  restaura() { for (const L of this.I.values()) for (const i of L) i.roto = false; this.ux = 1e9; }
  /** Resplandor y cono de luz de las farolas; se apagan con la que se cae. */
  private glows: { m: InstancedMesh; ids: Pieza[] }[] = [];
  private haceGlows() {
    const ids: Pieza[] = ['postel', 'farola'], n = ids.reduce((s, id) => s + (this.I.get(id)?.length ?? 0), 0); if (!n) return; const a = new MeshBuilder(), b = new MeshBuilder(), W: RGB = [0.95, 0.66, 0.34], X = 2.42, Y = 7; halo(a, X, Y, 0, 2.1, W); a.quad([X, Y - 2.1, 2.1], [X, Y - 2.1, -2.1], [X, Y + 2.1, -2.1], [X, Y + 2.1, 2.1], W, 15);
    for (const [p, q] of [[1, 0], [0, 1]]) b.quad([X - p * 3.9, Y - 6.8, -q * 3.9], [X + p * 3.9, Y - 6.8, q * 3.9], [X + p * 3.9, Y + 0.05, q * 3.9], [X - p * 3.9, Y + 0.05, -q * 3.9], [0.3, 0.2, 0.105], 15);
    for (const [g, t] of [[a, 'round'], [b, 'cone']] as const) { const mat = haloMaterial(t), m = new InstancedMesh(g.geometry(), mat, Math.min(n, 90)); m.frustumCulled = false; m.renderOrder = 5; m.count = 0; m.matrixAutoUpdate = false; this.mats.push(mat); this.group.add(m); this.glows.push({ m, ids }); }
  }
  get total() { let n = 0; for (const a of this.I.values()) n += a.length; return n; }
  /** Mide la luz en las cuatro esquinas de cada uno y arma las mallas. */
  hornea(luz: Luces) {
    if (!todo) return; this.haceGlows(); const v = new Vector3(), n = new Vector3(), q: RGB = [0, 0, 0], a: RGB = [0, 0, 0];
    for (const [id, L] of this.I) {
      const f = FICHA[id], ed = !!f.r, D = todo.m[id];
      for (const i of L) { n.set(0, 0, 1).transformDirection(i.m); [[-0.42, 1.6], [0.42, 1.6], [-0.42, ed ? 9 : f.h], [0.42, ed ? 9 : f.h]].forEach(([x, y], k) => { v.set(x * f.w, Math.min(y, f.h), 0.25).applyMatrix4(i.m); luz.hornea(v.x, v.y, v.z, n.x, n.y, n.z, q); luz.amb(n.x, n.y, n.z, 2, a); for (let c = 0; c < 3; c++) i.l[k * 4 + c] = 1.15 * (1 - Math.exp(-Math.max(0, q[c] - a[c]) / 1.15)); i.l[k * 4 + 3] = i.azar; }); }
      const lote = (g0: BufferGeometry, mat: ShaderMaterial, max: number): Lote => { const g = new BufferGeometry(); for (const k of ['position', 'na', 'uv', 'ex']) g.setAttribute(k, g0.getAttribute(k)); if (g0.index) g.setIndex(g0.index); const at = [0, 1, 2, 3].map(() => new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage)); ['lA', 'lB', 'lC', 'lD'].forEach((k, j) => g.setAttribute(k, at[j])); const m = new InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.matrixAutoUpdate = false; this.mats.push(mat); this.group.add(m); return { m, l: at, n: 0 }; };
      const mc = material(D.color, D.masc, f), N = Math.min(MAX, L.length), ls = [lote(D.lod[0], mc, N), lote(D.lod[1], mc, N)]; if (ed) { const g = caja(f); ls.push(lote(g, material(...todo.lejos, f, { lejos: true }), N)); const e = lote(D.lod[1], material(D.color, D.masc, f, { espejo: true }), Math.min(MC, L.length)); e.m.renderOrder = -2; this.E.set(id, e); } this.L.set(id, ls);
    }
  }
  private mete(b: Lote, i: Inst, max: number) { if (b.n >= max) return; (b.m.instanceMatrix.array as Float32Array).set(i.m.elements, b.n * 16); for (let k = 0; k < 4; k++) (b.l[k].array as Float32Array).set(i.l.subarray(k * 4, k * 4 + 4), b.n * 4); b.n++; }
  /** Reparte por distancia. Solo trabaja cuando la cámara ya avanzó unos metros. */
  update(x: number, z: number, vista: number, fuerza = false) {
    if (!fuerza && (x - this.ux) ** 2 + (z - this.uz) ** 2 < 9) return; this.ux = x; this.uz = z; const [c0, c1] = this.cortes;
    for (const [id, ls] of this.L) {
      const e = this.E.get(id), ed = !!e, lejos = ed ? vista + 30 : id === 'postel' || id === 'farola' ? vista + 20 : 105; for (const b of ls) b.n = 0; if (e) e.n = 0;
      for (const i of this.I.get(id)!) { if (i.roto) continue; const d = Math.hypot(i.x - x, i.z - z); if (d > lejos) continue; const k = d < c0 * (ed ? 1 : 0.62) ? 0 : d < c1 || !ed ? 1 : 2; this.mete(ls[k], i, ls[k].m.instanceMatrix.count); if (e && this.espejoOn && d < 80) this.mete(e, i, e.m.instanceMatrix.count); }
      for (const b of e ? [...ls, e] : ls) { const a = b.m.count; b.m.count = b.n; b.m.visible = b.n > 0; if (b.n || a) { b.m.instanceMatrix.needsUpdate = true; for (const t of b.l) t.needsUpdate = true; } }
    }
    for (const g of this.glows) { let n = 0; for (const id of g.ids) for (const i of this.I.get(id) ?? []) if (!i.roto && Math.hypot(i.x - x, i.z - z) < vista + 20 && n < g.m.instanceMatrix.count) (g.m.instanceMatrix.array as Float32Array).set(i.m.elements, n++ * 16); g.m.count = n; g.m.visible = n > 0; g.m.instanceMatrix.needsUpdate = true; }
  }
  /** Uno de cada uno para dejar listas texturas y búferes durante la carga. */
  calienta() { for (const ls of [...this.L.values(), [...this.E.values()]]) for (const b of ls) { b.m.visible = true; if (!b.m.count) { b.m.setMatrixAt(0, new Matrix4().makeScale(0, 0, 0)); b.m.count = 1; } } this.ux = 1e9; }
  /** Las geometrías y texturas se comparten entre pistas; aquí solo se sueltan los materiales e instancias. */
  dispose() { this.mats.forEach((m) => m.dispose()); for (const ls of [...this.L.values(), [...this.E.values()]]) for (const b of ls) b.m.dispose(); for (const g of this.glows) { g.m.geometry.dispose(); g.m.dispose(); } this.glows = []; this.L.clear(); this.E.clear(); this.I.clear(); this.group.clear(); }
}
void Vector4;
