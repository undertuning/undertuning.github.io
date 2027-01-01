import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D, ShaderMaterial, Vector3 } from 'three';

/** Lengua de fuego: cono suave que nace en la boca (z = 0) y se va hacia atrás (z = -1). */
function cono(): BufferGeometry {
  const n = 12, m = 7, p: number[] = [], i: number[] = []; for (let k = 0; k <= m; k++) for (let j = 0; j <= n; j++) { const u = k / m, a = (j / n) * Math.PI * 2, r = 0.5 * (0.55 + 1.15 * u) * Math.pow(1 - u, 0.62) + 0.004; p.push(Math.cos(a) * r, Math.sin(a) * r, -u); }
  for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) { const a = k * (n + 1) + j, b = a + n + 1; i.push(a, b, a + 1, b, b + 1, a + 1); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(i); return g;
}
const N = 32, NEGRO = new Color(0);
export interface Boca { x: number; y: number; z: number; r: number; /** Hacia dónde apunta, en radianes: 0 atrás, positivo hacia +x. */ giro?: number }

/**
 * Fuego del escape, pegado al coche. Cada boca lleva dos capas (envoltura y núcleo) que se desvanecen hacia la
 * punta y en las orillas, para que se lea el volumen; con turbo es más largo, el núcleo es azul y lleva anillos.
 */
export class FuegoEscape {
  malla: InstancedMesh; private o = new Object3D(); private m = new Matrix4(); private d: Float32Array; private a: InstancedBufferAttribute; private col = new Color(); private n = 0; private t = 0;
  constructor() {
    const g = cono(); this.d = new Float32Array(N * 4); this.a = new InstancedBufferAttribute(this.d, 4); this.a.setUsage(DynamicDrawUsage); g.setAttribute('dato', this.a);
    this.malla = new InstancedMesh(g, new ShaderMaterial({
      glslVersion: GLSL3, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uT: { value: 0 } },
      vertexShader: `in vec4 dato; out float vU; out vec3 vN; out vec3 vV; out vec4 vD; out vec3 vC; uniform float uT;
        void main(){ float u = -position.z; vec3 p = position; float f = uT * 34.0 + dato.x * 17.0; float b = u * u;
          p.x += b * (sin(f + u * 9.0) * 0.16 + sin(f * 1.7 - u * 5.0) * 0.08); p.y += b * (cos(f * 1.3 + u * 8.0) * 0.14 + 0.1); p.xy *= 1.0 + 0.16 * sin(f * 2.1 - u * 21.0) * u;
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0), v = viewMatrix * w; vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * vec3(position.xy, 0.0001)); vV = normalize(-v.xyz); vU = u; vD = dato; vC = instanceColor; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `in float vU; in vec3 vN; in vec3 vV; in vec4 vD; in vec3 vC; out vec4 o; uniform float uT;
        void main(){ float k = abs(dot(normalize(vN), normalize(vV))), orilla = smoothstep(0.05, 0.95, k), largo = pow(1.0 - vU, 1.35) * smoothstep(0.0, 0.06, vU);
          float an = 0.5 + 0.5 * cos((vU - uT * 0.4) * 34.0); vec3 c = mix(mix(vC, vec3(1.0, 0.93, 0.78), 0.65), vC, smoothstep(0.0, 0.3 - 0.12 * vD.w, vU)); c = mix(c, vC * vec3(1.0, 0.42, 0.24), smoothstep(0.5, 1.0, vU) * (1.0 - vD.z));
          c += vec3(0.7, 0.85, 1.0) * pow(an, 5.0) * vD.z * (1.0 - vU) * 0.9; o = vec4(c * orilla * largo * vD.y, 1.0); }`,
    }), N); this.malla.setColorAt(0, NEGRO); this.malla.frustumCulled = false; this.malla.renderOrder = 6; this.malla.count = 0; this.malla.instanceMatrix.setUsage(DynamicDrawUsage);
  }
  empieza(dt: number) { this.n = 0; this.t += dt; (this.malla.material as ShaderMaterial).uniforms.uT.value = this.t; }
  /** marco = matriz de la carrocería; k = fuerza 0..1 de la llama; turbo 0..1. */
  pon(marco: Matrix4, bocas: Boca[], k: number, turbo: number, color: Color, vel: number, grande = 0) {
    if (k <= 0.02) return; bocas.forEach((b, i) => {
      const L = (0.34 + 0.62 * k) * (1 + turbo * 1.15 + grande * 0.95) * (0.88 + 0.24 * Math.random()) + Math.min(0.25, vel * 0.004), R = b.r * (2.9 + k * 1.5 + turbo * 1.3 + grande * 1.5);
      const capa = (l: number, r: number, c: Color, br: number, nucleo: number) => { if (this.n >= N) return; this.o.position.set(b.x, b.y, b.z); this.o.rotation.set(0, -(b.giro ?? 0), this.t * 7 + i, 'YXZ'); this.o.scale.set(r, r, l); this.o.updateMatrix(); this.malla.setMatrixAt(this.n, this.m.multiplyMatrices(marco, this.o.matrix)); this.malla.setColorAt(this.n, c); this.d.set([i * 0.37 + this.n, br, turbo * nucleo, nucleo], this.n * 4); this.n++; };
      capa(L, R, this.col.copy(color).multiplyScalar(1.25), 0.95 * k + 0.2, 0); capa(L * 0.6, R * 0.42, turbo > 0.3 ? this.col.setRGB(0.25, 0.55, 1.5) : this.col.copy(color).lerp(new Color(1, 0.8, 0.45), 0.5), 0.95, 1);
    });
  }
  termina() { this.malla.count = this.n; if (!this.n) return; this.malla.instanceMatrix.needsUpdate = true; this.malla.instanceColor!.needsUpdate = true; this.a.needsUpdate = true; }
  muestra(on: boolean) { this.malla.count = on ? 1 : 0; if (on) { this.malla.setMatrixAt(0, this.m.makeTranslation(0, -80, 0)); this.malla.instanceMatrix.needsUpdate = true; } }
  dispose() { this.malla.geometry.dispose(); (this.malla.material as ShaderMaterial).dispose(); }
}
void Vector3;
