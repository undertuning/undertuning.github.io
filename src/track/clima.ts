import { AdditiveBlending, DoubleSide, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { env } from '../game/materials';
import { mulberry32 } from '../game/rng';
import type { RGB } from '../game/meshbuilder';

/** Cómo está la noche en las calles. Solo cambia el dibujo: agarre, frenado y tiempos son los mismos. */
export type Clima = 'luna' | 'anochecer' | 'lluvia' | 'niebla';
export const CLIMAS: [Clima, string][] = [['luna', 'Noche de luna'], ['anochecer', 'Anochecer'], ['lluvia', 'Lluvia'], ['niebla', 'Neblina']];
/** Colores del cielo de horizonte a cenit, luz que se suma a todo, niebla y fuerza de la luna. */
export interface Tono { cielo: [number, number][]; resplandor: number; nubes: number; estrellas: number; luna: number; a: RGB; b: RGB; fog: [number, number, number]; amb: RGB; lunaC: RGB; lluvia: number }
export const TONO: Record<Clima, Tono> = {
  luna: { cielo: [[-0.1, 0x3a2b63], [0.03, 0x4a3474], [0.14, 0x2f2c66], [0.4, 0x182152], [1, 0x0c1336]], resplandor: 0.5, nubes: 0.55, estrellas: 1, luna: 1, a: [0.17, 0.135, 0.3], b: [0.25, 0.2, 0.38], fog: [70, 290, 0.9], amb: [0.018, 0.026, 0.05], lunaC: [0.17, 0.22, 0.38], lluvia: 0 },
  anochecer: { cielo: [[-0.1, 0xb4567a], [0.02, 0xd9776c], [0.09, 0xb0588a], [0.24, 0x63438f], [0.5, 0x33336f], [1, 0x1b2350]], resplandor: 0.9, nubes: 0.9, estrellas: 0.35, luna: 0.75, a: [0.36, 0.215, 0.41], b: [0.5, 0.28, 0.42], fog: [80, 330, 0.9], amb: [0.085, 0.06, 0.09], lunaC: [0.17, 0.15, 0.27], lluvia: 0 },
  lluvia: { cielo: [[-0.1, 0x2c2a4c], [0.03, 0x383559], [0.16, 0x2b2c4e], [0.45, 0x1d2140], [1, 0x14182f]], resplandor: 0.65, nubes: 1, estrellas: 0, luna: 0.16, a: [0.17, 0.155, 0.27], b: [0.19, 0.17, 0.29], fog: [34, 205, 0.95], amb: [0.008, 0.012, 0.03], lunaC: [0.07, 0.09, 0.17], lluvia: 1 },
  niebla: { cielo: [[-0.1, 0x4a4468], [0.05, 0x544c74], [0.2, 0x433f68], [0.5, 0x2b2c54], [1, 0x1b1f40]], resplandor: 0.45, nubes: 0.35, estrellas: 0.12, luna: 0.55, a: [0.29, 0.265, 0.42], b: [0.34, 0.3, 0.46], fog: [5, 118, 0.94], amb: [0.05, 0.05, 0.085], lunaC: [0.12, 0.14, 0.24], lluvia: 0 },
};
/** Hacia dónde queda la luna en el cielo. */
export const LUNA = new Vector3(-0.5, 0.36, 0.79).normalize();
export function aplicaClima(c: Clima) { const t = TONO[c]; env.uFogA.value.set(...t.a); env.uFogB.value.set(...t.b); env.uFog.value.set(...t.fog); env.uSun.value.copy(LUNA); env.uAmb.value.set(...t.amb); env.uLunaC.value.set(...t.lunaC); env.uLluvia.value = t.lluvia; }
/** Para el puente y el garaje: sin lluvia ni luz añadida. */
export function sinClima() { env.uAmb.value.set(0, 0, 0); env.uLluvia.value = 0; env.uLunaC.value.set(0, 0, 0); }

/** Lluvia: rayitas en una caja que acompaña a la cámara. Se inclinan con la velocidad del coche. */
export class Lluvia {
  malla: Mesh; private m: ShaderMaterial; private g: InstancedBufferGeometry;
  constructor(n: number) {
    const g = (this.g = new InstancedBufferGeometry()), r = mulberry32(61), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = r(); g.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('se', new InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.m = new ShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: env.uTime, uV: { value: new Vector3() }, uLluvia: env.uLluvia },
      vertexShader: /* glsl */ `in vec4 se; uniform float uTime, uLluvia; uniform vec3 uV; out float vA; out vec2 vU;
        void main(){ vec3 B = vec3(26.0, 15.0, 26.0), cae = vec3(-1.6, -13.0 - 5.0 * se.w, 0.9), p = mod(se.xyz * B + cae * uTime - cameraPosition, B) - B * 0.5 + cameraPosition; vec3 v = cae - uV, d = normalize(v), q = p + d * position.y * (0.026 * length(v) + 0.12), c = normalize(cross(d, p - cameraPosition)); float l = distance(p, cameraPosition);
          q += c * position.x * (0.0042 + 0.0011 * l); vA = smoothstep(0.7, 3.0, l) * (1.0 - smoothstep(9.0, 14.0, l)) * (0.5 + 0.5 * se.w) * uLluvia; vU = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
      fragmentShader: /* glsl */ `in float vA; in vec2 vU; out vec4 o; void main(){ float a = (1.0 - vU.x * vU.x) * sin(vU.y * 3.1416); o = vec4(vec3(0.62, 0.70, 0.95) * a * vA * 0.85, 1.0); }` });
    this.malla = new Mesh(g, this.m); this.malla.frustumCulled = false; this.malla.renderOrder = 8; this.malla.visible = false;
  }
  update(vx: number, vz: number, n: number) { this.malla.visible = env.uLluvia.value > 0; this.g.instanceCount = n; this.m.uniforms.uV.value.set(vx, 0, vz); }
  dispose() { this.g.dispose(); this.m.dispose(); }
}
