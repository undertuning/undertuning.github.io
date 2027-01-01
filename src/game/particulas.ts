import { CustomBlending, DataTexture, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Texture } from 'three';
import { env, FOG_GLSL, LUMBRE_GLSL } from './materials';
import { mulberry32 } from './rng';

/** Ocho bocanadas de 128 px: cuatro de humo y cuatro de fuego. R = densidad, G = luz de arriba. Se generan al cargar. */
let atlas: Texture | null = null;
function bocanadas(): Texture {
  if (atlas) return atlas; const S = 128, W = S * 4, H = S * 2, R = mulberry32(77), P = Array.from({ length: 4096 }, () => R()), px = new Uint8Array(W * H * 4), D = new Float32Array(S * S);
  const no = (x: number, y: number) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), h = (i: number, j: number) => P[((i & 63) + (j & 63) * 64) & 4095]; return (h(a, b) * (1 - s) + h(a + 1, b) * s) * (1 - t) + (h(a, b + 1) * (1 - s) + h(a + 1, b + 1) * s) * t; };
  const fb = (x: number, y: number, o: number) => { let s = 0, k = 0.5, n = 0; for (let i = 0; i < o; i++) { s += no(x, y) * k; n += k; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; k *= 0.5; } return s / n; }, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let c = 0; c < 8; c++) {
    const q = c * 9.37 + 3, fuego = c > 3; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = ((i + 0.5) / S) * 2 - 1, v = ((j + 0.5) / S) * 2 - 1, r = Math.hypot(u, v), w = fb(u * 1.6 + q, v * 1.6 + q, 2) - 0.5, n = fb(u * 2.3 + q + w * 1.6, v * 2.3 - q + w * 1.6, 4);
      D[j * S + i] = (fuego ? sm(0.98, 0.02, r + (Math.abs(n - 0.5) * 2.4 - 0.3) * 0.62) * (0.8 + 0.3 * fb(u * 4 + q, v * 4, 3)) : sm(1, 0.06, r + (n - 0.5) * 1.25) * (0.72 + 0.4 * fb(u * 4.5 - q, v * 4.5 + w, 3))) * sm(0.97, 0.8, r);
    }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const d = Math.min(1, D[j * S + i]), e = D[Math.min(S - 1, j + 9) * S + Math.min(S - 1, i + 4)], o = ((Math.floor(c / 4) * S + j) * W + (c % 4) * S + i) * 4; px[o] = d * 255; px[o + 1] = Math.max(0, Math.min(1, 0.5 + (d - e) * 1.1)) * 255; px[o + 3] = 255; }
  }
  const t = new DataTexture(px, W, H); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return (atlas = t);
}

export interface Grano {
  x: number; y: number; z: number; /** Diámetro en metros. */ s: number; /** Edad de 0 a 1: el fuego se deshilacha y el humo se abre. */ t: number; giro: number; /** 0 a 3; el fuego usa otras cuatro. */ cara: number; fuego: boolean;
  r: number; g: number; b: number; a: number; /** Altura del piso: ahí se desvanece en vez de cortarse. */ piso: number; /** Alto entre ancho. */ alto: number;
}
/**
 * Humo y fuego en planos que miran a la cámara, todos en un solo dibujo. Van con alfa premultiplicado: el humo tapa
 * y el fuego suma luz sin cambiar de material.
 */
export class Nube {
  malla: Mesh<InstancedBufferGeometry, ShaderMaterial>; private A: InstancedBufferAttribute[]; private g: Grano[] = [];
  constructor(private N: number) {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = ['lugar', 'dato', 'tinte', 'extra'].map((n) => { const a = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute; g.setAttribute(n, a); return a; }); g.instanceCount = 0;
    const m = new ShaderMaterial({
      glslVersion: GLSL3, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...env, uA: { value: bocanadas() } },
      vertexShader: `in vec4 lugar, dato, tinte, extra; out vec2 vUv; out vec4 vC; out vec3 vW; out vec3 vD; out float vCerca;
        void main(){ vec2 q = position.xy; q.y *= extra.y; float c = cos(dato.x), s = sin(dato.x); q = mat2(c, s, -s, c) * q * lugar.w; vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vW = lugar.xyz + X * q.x + Y * q.y; vUv = (position.xy * 0.98 + 0.5 + vec2(mod(dato.y, 4.0), floor(dato.y / 4.0))) * vec2(0.25, 0.5); vC = tinte; vD = vec3(dato.z, dato.w, extra.x); vCerca = smoothstep(0.7, 2.6, distance(lugar.xyz, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `in vec2 vUv; in vec4 vC; in vec3 vW; in vec3 vD; in float vCerca; out vec4 o; uniform sampler2D uA; ${FOG_GLSL}${LUMBRE_GLSL}
        void main(){ vec2 t = texture(uA, vUv).rg; float d = t.r, piso = smoothstep(-0.02, 0.28, vW.y - vD.z);
          if (vD.y > 0.5) { // fuego: la temperatura manda el color; al envejecer se come las orillas
            float e = smoothstep(vD.x * 0.7, vD.x * 0.7 + 0.42, d) * vC.a * vCerca, h = clamp(d * 1.25 - vD.x * 0.95, 0.0, 1.0); vec3 c = mix(vC.rgb * vC.rgb * 0.8, vC.rgb, smoothstep(0.02, 0.42, h)); c = mix(c, vC.rgb * 0.45 + vec3(0.62, 0.52, 0.36), smoothstep(0.5, 1.0, h)); o = vec4(c * e, e * 0.62); }
          else { float a = smoothstep(vD.x * 0.3, vD.x * 0.3 + 0.62, d) * vC.a * piso * vCerca; vec3 c = vC.rgb * (0.66 + 0.5 * t.g); c += vC.rgb * lumbre(vW) * 0.9; o = vec4(fogged(c, vW) * a, a); } }`,
    }); this.malla = new Mesh(g, m); this.malla.frustumCulled = false; this.malla.renderOrder = 6;
  }
  empieza() { this.g.length = 0; }
  pon(p: Grano) { if (this.g.length < this.N) this.g.push(p); }
  /** Ordena de lejos a cerca y sube los datos. */
  termina(ojo?: { x: number; y: number; z: number }) {
    const G = this.g, n = G.length, geo = this.malla.geometry; geo.instanceCount = n; this.malla.visible = n > 0; if (!n) return; if (ojo) { const d = (p: Grano) => (p.x - ojo.x) ** 2 + (p.y - ojo.y) ** 2 + (p.z - ojo.z) ** 2; G.sort((a, b) => d(b) - d(a)); }
    const [L, D, C, E] = this.A.map((a) => a.array as Float32Array); G.forEach((p, i) => { const o = i * 4; L[o] = p.x; L[o + 1] = p.y; L[o + 2] = p.z; L[o + 3] = p.s; D[o] = p.giro; D[o + 1] = p.cara + (p.fuego ? 4 : 0); D[o + 2] = p.t; D[o + 3] = p.fuego ? 1 : 0; C[o] = p.r; C[o + 1] = p.g; C[o + 2] = p.b; C[o + 3] = p.a; E[o] = p.piso; E[o + 1] = p.alto; });
    for (const a of this.A) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  /** Un grano fuera de vista para que el shader se compile en la carga. */
  muestra(on: boolean) { this.empieza(); if (on) this.pon({ x: 0, y: -80, z: 0, s: 1, t: 0, giro: 0, cara: 0, fuego: true, r: 1, g: 1, b: 1, a: 1, piso: -90, alto: 1 }); this.termina(); this.malla.visible = on; }
  dispose() { this.malla.geometry.dispose(); this.malla.material.dispose(); }
}
