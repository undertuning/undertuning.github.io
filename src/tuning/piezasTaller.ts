import { BufferAttribute, BufferGeometry, DoubleSide, FrontSide, GLSL3, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, ShaderMaterial, Texture, TextureLoader, Vector4 } from 'three';
import fichas from '../../public/garaje/fichas.json';
import { env, FOG_GLSL } from '../game/materials';
import type { Luces } from '../track/bakedLights';

/** Herramienta, muebles y motores hechos con Tripo (tools/piezas/garaje.mjs). Se bajan cuando hacen falta; sin conexión el garaje se queda sin ellos y todo lo demás funciona. */
export type PiezaTaller = keyof typeof fichas;
export const MEDIDA = fichas as Record<PiezaTaller, { w: number; h: number; d: number }>;
interface Modelo { lod: BufferGeometry[]; map: Texture }
const pedidos = new Map<PiezaTaller, Promise<Modelo>>();
export function bajaPieza(id: PiezaTaller): Promise<Modelo> {
  let p = pedidos.get(id); if (!p) { p = (async () => {
    const [r, map] = await Promise.all([fetch(`./garaje/${id}.bin`), new TextureLoader().loadAsync(`./garaje/${id}.webp`)]); if (!r.ok) throw new Error(`${id} ${r.status}`); map.flipY = false; map.colorSpace = NoColorSpace; map.minFilter = LinearMipmapLinearFilter; map.magFilter = LinearFilter; map.anisotropy = 8;
    const b = await r.arrayBuffer(), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 80))) as { l: [number, number][] }; let o = 80;
    const lod = h.l.map(([n, i]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(new Int16Array(b, o, n * 3), (v) => v / 1000), 3)); o += n * 6; o += (4 - (o % 4)) % 4; g.setAttribute('na', new BufferAttribute(new Int8Array(b, o, n * 4), 4, true)); o += n * 4; g.setAttribute('uv', new BufferAttribute(new Uint16Array(b, o, n * 2), 2, true)); o += n * 4; g.setIndex(new BufferAttribute(new Uint16Array(b, o, i), 1)); o += i * 2; o += (4 - (o % 4)) % 4; g.computeBoundingSphere(); return g; });
    return { lod, map };
  })(); pedidos.set(id, p); p.catch(() => pedidos.delete(id)); } return p;
}
const MAX = 8;
/** El neón tiñe de más a las piezas con dibujo propio: se les acerca a luz blanca para que se reconozcan sus colores. */
const blanca = (l: { r: number; g: number; b: number }) => { const m = (l.r + l.g + l.b) / 3; return new Vector4(l.r * 0.42 + m * 0.66, l.g * 0.42 + m * 0.66, l.b * 0.42 + m * 0.66, 0); };
/** Luz por vértice con las mismas lámparas que hornean las paredes, más un brillo por píxel que solo toma lo metálico o claro. */
export function materialTaller(map: Texture, luz: Luces | null, o: { espejo?: boolean; brillo?: number; claro?: number; /** No se dibuja nada por debajo de esta altura. */ corte?: number; luces?: Vector4[]; colores?: Vector4[] } = {}): ShaderMaterial {
  const L = luz ? [...luz.todas].sort((a, b) => b.rad * (b.r + b.g + b.b) - a.rad * (a.r + a.g + a.b)).slice(0, MAX) : [], P = o.luces ?? Array.from({ length: MAX }, (_, i) => (L[i] ? new Vector4(L[i].x, L[i].y, L[i].z, L[i].rad) : new Vector4(0, -99, 0, 1))), C = o.colores ?? Array.from({ length: MAX }, (_, i) => (L[i] ? blanca(L[i]) : new Vector4()));
  return new ShaderMaterial({ glslVersion: GLSL3, side: o.espejo ? DoubleSide : FrontSide, uniforms: { ...env, uMap: { value: map }, uP: { value: P }, uC: { value: C }, uBr: { value: o.brillo ?? 0.5 }, uCl: { value: o.claro ?? 1.35 }, uCo: { value: o.corte ?? -99 } },
    vertexShader: /* glsl */ `in vec4 na; uniform vec4 uP[${MAX}], uC[${MAX}]; out vec3 vL, vW, vN; out vec2 vT; out float vO;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * na.xyz); float u = n.y * 0.5 + 0.5; vec3 l = vec3(0.2 + 0.1 * u, 0.16 + 0.1 * u, 0.26 + 0.17 * u);
        for (int i = 0; i < ${MAX}; i++) { vec3 d = uP[i].xyz - w.xyz; float q = dot(d, d) / (uP[i].w * uP[i].w); if (q < 1.0) l += uC[i].rgb * (1.0 - q) * (1.0 - q) * (0.24 + 0.95 * max(0.0, dot(n, normalize(d)))); }
        vO = mix(0.34, 1.0, min(1.0, na.w * 1.55)); vL = l * vO; vT = uv; vN = n; ${o.espejo ? 'w.y = min(-w.y, 0.0) - 0.05;' : ''} vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `in vec3 vL, vW, vN; in vec2 vT; in float vO; out vec4 o; uniform sampler2D uMap; uniform vec4 uP[${MAX}], uC[${MAX}]; uniform float uBr, uCl, uCo; ${FOG_GLSL}
      void main(){ if (vW.y < uCo) discard; vec3 t = texture(uMap, vT).rgb; vec3 c = pow(t, vec3(uCl < 1.0 ? 1.25 : 1.0)) * vL * uCl; ${o.espejo ? 'c *= 0.8;' : `vec3 V = normalize(cameraPosition - vW), n = normalize(vN), r = reflect(-V, n); float mx = max(t.r, max(t.g, t.b)), me = mix(0.25, 1.0, smoothstep(0.3, 0.02, mx - min(t.r, min(t.g, t.b)))) * mx; vec3 s = vec3(0.0);
        for (int i = 0; i < 4; i++) { vec3 d = uP[i].xyz - vW; float q = dot(d, d) / (uP[i].w * uP[i].w); if (q < 1.0) s += uC[i].rgb * (1.0 - q) * pow(max(0.0, dot(r, normalize(d))), 26.0); } float cielo = smoothstep(0.1, 0.75, r.y); s += vec3(0.5, 0.45, 0.62) * cielo * 0.35; float fr = pow(1.0 - max(0.0, dot(V, n)), 4.0); c += (s * (me * 1.6 + 0.12) + vec3(0.3, 0.22, 0.42) * fr * 0.5) * uBr * vO;`}
        o = vec4(fogged(c, vW), 1.0); }` });
}
/** Dónde va cada mueble: lugar, giro y escala. */
const SITIO: [PiezaTaller, number, number, number, number][] = [['banco', -5.0, -6.2, 0.68, 1.2], ['elevador', -2.2, -7.9, 0, 1.06], ['elevador', 2.2, -7.9, Math.PI, 1.06], ['exhibidor', 4.5, -6.7, -0.5, 1.2], ['compresor', 6.6, -5.9, -0.85, 1.15], ['grua', 7.6, -3.3, -1.75, 1.15], ['estante', -7.7, -3.3, 1.2, 1.2]];
/** Amuebla el garaje en cuanto bajan las piezas. Devuelve cómo soltarlo. */
export function amuebla(padre: Group, luz: Luces, alListo?: () => void): () => void {
  let vivo = true; const mats: ShaderMaterial[] = [], g = new Group(); padre.add(g); void Promise.all([...new Set(SITIO.map((s) => s[0]))].map(async (id) => { try { const m = await bajaPieza(id); if (!vivo) return; const a = materialTaller(m.map, luz), b = materialTaller(m.map, luz, { espejo: true }); mats.push(a, b); for (const [q, x, z, gi, e] of SITIO) if (q === id) for (const [mt, ro] of [[a, 0], [b, -2]] as const) { const o = new Mesh(m.lod[0], mt); o.position.set(x, 0, z); o.rotation.y = gi; o.scale.setScalar(e); o.renderOrder = ro; o.frustumCulled = ro === 0; g.add(o); } } catch { /* sin conexión: el garaje queda sin ese mueble */ } })).then(() => vivo && alListo?.());
  return () => { vivo = false; mats.forEach((m) => m.dispose()); g.removeFromParent(); };
}
