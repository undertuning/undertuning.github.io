import { BufferAttribute, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial, BufferGeometry, DoubleSide, GLSL3, ShaderMaterial, Vector3 } from 'three';
import { MeshBuilder, RGB, V3, hex, mix } from '../game/meshbuilder';
import { env, FOG_GLSL, glowMaterial } from '../game/materials';
import { hash3, mulberry32, range } from '../game/rng';

const lerp3 = (st: [number, RGB][], t: number): RGB => { for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mix(st[i - 1][1], st[i][1], (t - st[i - 1][0]) / (st[i][0] - st[i - 1][0])); return st[st.length - 1][1]; };
const SOL: [number, RGB][] = [[-0.1, hex(0xffb24a)], [0.02, hex(0xffbe5c)], [0.12, hex(0xff9d56)], [0.26, hex(0xf07f6e)], [0.45, hex(0xcf6a94)], [0.75, hex(0x9a5f9f)], [1, hex(0x7f5aa0)]];
const LEJOS: [number, RGB][] = [[-0.1, hex(0xd9695c)], [0.03, hex(0xe67a62)], [0.14, hex(0xdc6f80)], [0.3, hex(0xb8629a)], [0.55, hex(0x8f5aa4)], [1, hex(0x74549e)]];
const NOCHE: [number, RGB][] = [[-0.1, hex(0x43285e)], [0.04, hex(0x42295f)], [0.18, hex(0x2a2150)], [0.45, hex(0x171a40)], [1, hex(0x0d1230)]];

const PUERTO: [number, RGB][] = [[-0.1, hex(0x3a2f66)], [0.03, hex(0x3b3068)], [0.15, hex(0x262a5c)], [0.4, hex(0x131d48)], [1, hex(0x0a1234)]];

/** Domo facetado con degradado: vértices suaves + salto de tono por cara. */
export class Cielo extends Group {
  sol = new Group();
  constructor(kind: 'atardecer' | 'noche' | 'puerto', sun: Vector3) {
    super();
    const g = new IcosahedronGeometry(1500, 6), P = g.getAttribute('position'), c = new Float32Array(P.count * 3), s = sun.clone().normalize();
    for (let i = 0; i < P.count; i += 3) {
      const mx = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 4500, mz = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 4500, my = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 4500;
      const j = (hash3(mx * 3, my * 3, mz * 3) - 0.5) * (kind === 'atardecer' ? 0.085 : 0.05), jt = (hash3(mz, mx, my) - 0.5) * 0.07;
      for (let k = 0; k < 3; k++) {
        const x = P.getX(i + k) / 1500, y = P.getY(i + k) / 1500, z = P.getZ(i + k) / 1500, a = Math.max(0, (x * s.x + z * s.z) / Math.hypot(x, z, 1e-4)) ** 5;
        const q = kind !== 'atardecer' ? lerp3(kind === 'noche' ? NOCHE : PUERTO, y + jt * 0.3) : mix(lerp3(LEJOS, y + jt), lerp3(SOL, y + jt), a); const K = new Color(q[0] * (1 + j), q[1] * (1 + j), q[2] * (1 + j)).convertSRGBToLinear(); K.toArray(c, (i + k) * 3);
      }
    }
    g.setAttribute('color', new BufferAttribute(c, 3)); const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false, depthWrite: false })); m.renderOrder = -10; this.add(m);
    if (kind === 'atardecer') this.atardecer(s); else this.estrellas();
  }
  private atardecer(s: Vector3) {
    const p = s.clone().setY(0).normalize().multiplyScalar(1250), b = new MeshBuilder(); b.jitter = 0.03;
    const n = 11, R = 105, r = mulberry32(3); const rim: V3[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283; return [Math.cos(a) * R * range(r, 0.93, 1.05), Math.sin(a) * R * range(r, 0.93, 1.05), 0]; });
    for (let i = 0; i < n; i++) b.tri([0, 0, 0], rim[(i + 1) % n], rim[i], i % 2 ? [1, 0.96, 0.72] : [1, 0.94, 0.66]);
    const g = b.geometry(), C = g.getAttribute('color'), cc = new Float32Array(C.count * 3); for (let i = 0; i < C.count; i++) new Color(C.getX(i), C.getY(i), C.getZ(i)).convertSRGBToLinear().toArray(cc, i * 3); g.setAttribute('color', new BufferAttribute(cc, 3));
    const disc = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: DoubleSide })); disc.renderOrder = -8;
    const h1 = new Mesh(new PlaneGeometry(1300, 760), glowMaterial('round', 0.55)); (h1.material as MeshBasicMaterial).color.set('#ff9a3c'); h1.renderOrder = -9; const h2 = new Mesh(new PlaneGeometry(520, 520), glowMaterial('round', 0.8)); (h2.material as MeshBasicMaterial).color.set('#ffd98a'); h2.renderOrder = -7;
    this.sol.add(disc, h1, h2); this.sol.position.copy(p).setY(48); this.sol.lookAt(0, 48, 0); this.add(this.sol);
    // nubes: bloques facetados, panza naranja y lomo morado
    const nb = new MeshBuilder(); nb.jitter = 0.05; const q = mulberry32(12), az0 = Math.atan2(s.x, s.z);
    const spots: [number, number, number][] = [[0.5, 0.2, 1.25], [0.33, 0.09, 0.7], [-0.62, 0.17, 1.45], [-0.36, 0.13, 0.75], [0.12, 0.055, 0.5], [-0.2, 0.06, 0.4], [1.2, 0.2, 1.3], [-1.3, 0.24, 1.2], [2.1, 0.16, 1.3], [-2.2, 0.2, 1.4], [3.1, 0.18, 1.2]];
    for (const [az, el, sz] of spots) {
      const a = az0 + az, D = 1150, cx = Math.sin(a) * D, cz = Math.cos(a) * D, cy = el * D, tx = Math.cos(a), tz = -Math.sin(a);
      for (let k = 0; k < 7; k++) { const u = (k - 3) * 44 * sz + range(q, -14, 14) * sz, e = 1 - Math.abs(k - 3) / 3.7, w = 62 * sz, hh = (12 + 32 * e) * sz;
        nb.blob(cx + tx * u, cy + hh * 0.25, cz + tz * u, w, hh, 26 * sz, (n) => { const t = Math.max(0, Math.min(1, n[1] * 0.75 + 0.42)), d = Math.max(0, n[0] * s.x + n[2] * s.z); return mix(mix(hex(0xff9a62), hex(0xe57a86), t * 1.9 > 1 ? 1 : t * 1.9), hex(0xb0669f), Math.max(0, t - 0.4) * 1.5).map((v) => v * (0.94 + 0.12 * d)) as RGB; }, k + az * 10, 0.3, 0); }
    }
    const ng = nb.geometry(), NC = ng.getAttribute('color'), nc = new Float32Array(NC.count * 3); for (let i = 0; i < NC.count; i++) new Color(NC.getX(i), NC.getY(i), NC.getZ(i)).convertSRGBToLinear().toArray(nc, i * 3); ng.setAttribute('color', new BufferAttribute(nc, 3));
    const nm = new Mesh(ng, new MeshBasicMaterial({ vertexColors: true, fog: false })); nm.renderOrder = -6; this.add(nm);
  }
  private estrellas() {
    const r = mulberry32(8), n = 220, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * 6.283, y = 0.1 + r() * 0.85, q = Math.sqrt(1 - y * y); p.set([Math.cos(a) * q * 1400, y * 1400, Math.sin(a) * q * 1400], i * 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); const m = new Points(g, new PointsMaterial({ color: 0xc9cdf5, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, depthWrite: false })); m.renderOrder = -9; this.add(m);
  }
}

/** Mar facetado: malla que sigue a la cámara; olas en el vértice y color por triángulo. */
export class Mar extends Group {
  private near: Mesh; private far: Mesh; private S = 11; private F = 88;
  constructor(kind: 'atardecer' | 'noche', y: number) {
    super(); this.position.y = y;
    const mk = (n: number, size: number, hole: number, amp: number) => {
      const v: number[] = []; for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { if (hole && i >= -hole && i < hole && j >= -hole && j < hole) continue; const a = [i, j], b = [i, j + 1], c = [i + 1, j + 1], d = [i + 1, j], alt = (i + j) & 1; for (const q of alt ? [a, b, d, b, c, d] : [a, b, c, a, c, d]) v.push(q[0] * size, 0, q[1] * size); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
      const m = new ShaderMaterial({
        glslVersion: GLSL3, uniforms: { ...env, uS: { value: size }, uAmp: { value: amp } },
        vertexShader: /* glsl */ `out vec3 vW; flat out vec2 vH; uniform float uS, uAmp, uTime;
          vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
          void main(){ vec4 w = modelMatrix * vec4(position,1.0); vec2 id = floor(w.xz/uS+0.5); vec2 r = h2(mod(id, 512.0)); w.xz += (r-0.5)*uS*0.62;
            w.y += uAmp*(sin(uTime*0.9+r.x*6.28+id.x*0.8)*0.6+sin(uTime*0.6+r.y*6.28+id.y*1.1)*0.4); vW=w.xyz; vH=r; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: /* glsl */ `in vec3 vW; flat in vec2 vH; out vec4 o; uniform float uTime; ${FOG_GLSL}
          void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if(n.y<0.0) n=-n; vec3 V = normalize(vW-cameraPosition); float l = distance(vW,cameraPosition);
            vec2 sd = normalize(uSun.xz); float az = max(dot(normalize(V.xz),sd),0.0); float t = dot(n.xz, sd)*2.6 + (vH.x-0.5)*0.9; float fr = pow(1.0-abs(V.y),2.2);
            ${kind === 'atardecer' ? `
            vec3 c = mix(vec3(0.13,0.27,0.42), vec3(0.40,0.29,0.51), smoothstep(-0.8,-0.15,t)); c = mix(c, vec3(0.77,0.46,0.56), smoothstep(-0.1,0.55,t+fr*0.45)); c = mix(c, vec3(0.93,0.62,0.52), smoothstep(0.5,1.05,t+fr*0.3));
            c = mix(c, vec3(0.70,0.42,0.56), fr*0.4);
            float gl = pow(az, 26.0)*smoothstep(0.15,0.75,fract(vH.y*7.0+uTime*0.13)); c += vec3(1.0,0.62,0.28)*gl*(0.35+0.5*fr); c += vec3(1.0,0.5,0.25)*pow(az,60.0)*0.35;` : `
            vec3 c = mix(vec3(0.035,0.07,0.16), vec3(0.09,0.15,0.30), smoothstep(-0.6,0.6,t)); c = mix(c, vec3(0.17,0.19,0.37), fr*0.7);
            float gl = pow(az, 90.0)*smoothstep(0.55,0.9,fract(vH.y*5.0+uTime*0.09)); c += vec3(0.55,0.68,0.88)*gl*(0.3+0.6*fr);`}
            o = vec4(mix(c, fogged(c, vW), 0.62),1.0); }`,
      });
      const q = new Mesh(g, m); q.frustumCulled = false; q.renderOrder = -5; this.add(q); return q;
    };
    this.near = mk(24, this.S, 0, kind === 'noche' ? 0.55 : 1.15); this.far = mk(17, this.F, 3, 1.4); 
  }
  sigue(x: number, z: number) {
    const f = this.F; this.far.position.set(Math.round(x / f) * f, -0.6, Math.round(z / f) * f); this.near.position.set(Math.round(x / f) * f, 0, Math.round(z / f) * f);
  }
}
