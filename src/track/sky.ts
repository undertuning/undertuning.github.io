import { AdditiveBlending, BufferAttribute, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial, BufferGeometry, DoubleSide, GLSL3, ShaderMaterial, Vector3 } from 'three';
import { MeshBuilder, RGB, V3, hex, mix } from '../game/meshbuilder';
import { env, FOG_GLSL, glowMaterial } from '../game/materials';
import { hash3, mulberry32, range } from '../game/rng';
import { LUNA, type Tono } from './clima';

const lerp3 = (st: [number, RGB][], t: number): RGB => { for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mix(st[i - 1][1], st[i][1], (t - st[i - 1][0]) / (st[i][0] - st[i - 1][0])); return st[st.length - 1][1]; };
const SOL: [number, RGB][] = [[-0.1, hex(0xffb24a)], [0.02, hex(0xffbe5c)], [0.12, hex(0xff9d56)], [0.26, hex(0xf07f6e)], [0.45, hex(0xcf6a94)], [0.75, hex(0x9a5f9f)], [1, hex(0x7f5aa0)]];
const LEJOS: [number, RGB][] = [[-0.1, hex(0xd9695c)], [0.03, hex(0xe67a62)], [0.14, hex(0xdc6f80)], [0.3, hex(0xb8629a)], [0.55, hex(0x8f5aa4)], [1, hex(0x74549e)]];
const NOCHE: [number, RGB][] = [[-0.1, hex(0x43285e)], [0.04, hex(0x42295f)], [0.18, hex(0x2a2150)], [0.45, hex(0x171a40)], [1, hex(0x0d1230)]];

const PUERTO: [number, RGB][] = [[-0.1, hex(0x3a2f66)], [0.03, hex(0x3b3068)], [0.15, hex(0x262a5c)], [0.4, hex(0x131d48)], [1, hex(0x0a1234)]];

/** Domo facetado con degradado: vértices suaves + salto de tono por cara. */
export class Cielo extends Group {
  sol = new Group();
  constructor(kind: 'atardecer' | 'noche' | 'puerto', sun: Vector3, tono?: Tono) {
    super();
    const NO: [number, RGB][] = tono ? tono.cielo.map(([y, c]) => [y, hex(c)]) : kind === 'noche' ? NOCHE : PUERTO, g = new IcosahedronGeometry(1500, 6), P = g.getAttribute('position'), c = new Float32Array(P.count * 3), s = sun.clone().normalize();
    for (let i = 0; i < P.count; i += 3) {
      const mx = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 4500, mz = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 4500, my = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 4500;
      const j = (hash3(mx * 3, my * 3, mz * 3) - 0.5) * (kind === 'atardecer' ? 0.085 : 0.05), jt = (hash3(mz, mx, my) - 0.5) * 0.07;
      for (let k = 0; k < 3; k++) {
        const x = P.getX(i + k) / 1500, y = P.getY(i + k) / 1500, z = P.getZ(i + k) / 1500, a = Math.max(0, (x * s.x + z * s.z) / Math.hypot(x, z, 1e-4)) ** 5;
        const q = kind !== 'atardecer' ? lerp3(NO, y + jt * 0.3) : mix(lerp3(LEJOS, y + jt), lerp3(SOL, y + jt), a); const K = new Color(q[0] * (1 + j), q[1] * (1 + j), q[2] * (1 + j)).convertSRGBToLinear(); K.toArray(c, (i + k) * 3);
      }
    }
    g.setAttribute('color', new BufferAttribute(c, 3)); const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false, depthWrite: false })); m.renderOrder = -10; this.add(m);
    if (kind === 'atardecer') this.atardecer(s); else if (tono) this.noche(tono); else this.estrellas();
  }
  /** Suelta la memoria de la tarjeta gráfica. */
  suelta() { this.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as MeshBasicMaterial | undefined)?.dispose(); }); }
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
  /** Luna facetada con cráteres, su resplandor, nubes que la cruzan y el brillo de la ciudad en el horizonte. */
  private noche(t: Tono) {
    if (t.estrellas > 0.05) { this.estrellas(t.estrellas); } const lin = (g: BufferGeometry) => { const C = g.getAttribute('color'), c = new Float32Array(C.count * 3); for (let i = 0; i < C.count; i++) new Color(C.getX(i), C.getY(i), C.getZ(i)).convertSRGBToLinear().toArray(c, i * 3); g.setAttribute('color', new BufferAttribute(c, 3)); return g; }, glow = (w: number, h: number, c: string, o: number, ro: number) => { const m = new Mesh(new PlaneGeometry(w, h), glowMaterial('round', o)); (m.material as MeshBasicMaterial).color.set(c); m.renderOrder = ro; return m; };
    if (t.sol) { const q = t.sol, hx = (c: number) => '#' + c.toString(16).padStart(6, '0'), d = new Vector3(...q.dir).normalize(), b = new MeshBuilder(), n = 20; b.jitter = 0.01; for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, e = ((k + 1) / n) * 6.2832; b.tri([0, 0, 0], [Math.cos(a) * q.r, Math.sin(a) * q.r, 0], [Math.cos(e) * q.r, Math.sin(e) * q.r, 0], hex(q.disco)); } const disco = new Mesh(lin(b.geometry()), new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: DoubleSide })); disco.renderOrder = -8; this.sol.add(glow(1500, 1000, hx(q.halo), 0.4, -9), glow(520, 520, hx(q.halo), 0.7, -9), disco, glow(360, 360, hx(q.disco), 0.4, -7)); this.sol.position.copy(d).multiplyScalar(1200); this.sol.lookAt(0, 0, 0); this.add(this.sol); }
    const D = 1200, l = t.sol ? new Group() : this.sol, r = mulberry32(19), b = new MeshBuilder(); b.jitter = 0.02; const R = 74, n = 22, rim = (k: number, q: number): V3 => { const a = (k / n) * 6.2832; return [Math.cos(a) * R * q, Math.sin(a) * R * q, 0]; }, cr: [number, number, number][] = [[-0.3, 0.28, 0.24], [0.26, 0.42, 0.14], [0.2, -0.2, 0.3], [-0.42, -0.34, 0.16], [0.55, 0.08, 0.12], [-0.05, 0.66, 0.12], [-0.02, -0.64, 0.13]];
    for (let j = 0; j < 7; j++) for (let k = 0; k < n; k++) { const q0 = j / 7, q1 = (j + 1) / 7, P = [rim(k, q0), rim(k, q1), rim(k + 1, q1), rim(k + 1, q0)], col = (T: V3[]): RGB => { const x = (T[0][0] + T[1][0] + T[2][0]) / 3 / R, y = (T[0][1] + T[1][1] + T[2][1]) / 3 / R; let v = 1 - 0.1 * Math.max(0, -x * 0.7 - y * 0.5) - r() * 0.035; for (const [cx, cy, cq] of cr) { const d = Math.hypot(x - cx, y - cy) / cq; if (d < 1) v -= 0.15 * (1 - d * 0.5); } return [0.98 * v, 0.965 * v, 0.9 * v + 0.05]; }; b.tri(P[0], P[1], P[2], col([P[0], P[1], P[2]])); if (j) b.tri(P[0], P[2], P[3], col([P[0], P[2], P[3]])); }
    const disco = new Mesh(lin(b.geometry()), new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: DoubleSide, transparent: true, opacity: Math.min(1, 0.15 + t.luna) })); disco.renderOrder = -8; l.add(glow(1500, 1100, '#3a4fae', 0.34 * t.luna + 0.05, -9), glow(560, 560, '#8fa4f2', 0.5 * t.luna, -9), disco, glow(330, 330, '#dfe6ff', 0.3 * t.luna, -7)); l.position.copy(LUNA).multiplyScalar(D); l.lookAt(0, 0, 0); if (!t.sol) this.add(l); else l.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); });
    // ciudad encendida detrás del horizonte
    const h = new MeshBuilder(), N = 36, c0 = t.resplandor; for (let k = 0; k < N; k++) { const a = (k / N) * 6.2832, e = ((k + 1) / N) * 6.2832, f = (q: number) => 0.55 + 0.3 * Math.sin(q * 2 + 1) + 0.2 * Math.sin(q * 5), A = (q: number, y: number): V3 => [Math.sin(q) * 1380, y, Math.cos(q) * 1380], col = (q: number): RGB => [0.34 * c0 * f(q), 0.15 * c0 * f(q), 0.27 * c0 * f(q)]; h.quad(A(e, -60), A(a, -60), A(a, 250), A(e, 250), col(a)); }
    const hg = h.geometry(), y = hg.getAttribute('position'), hc = hg.getAttribute('color'), hh = new Float32Array(y.count * 3); for (let i = 0; i < y.count; i++) { const k = y.getY(i) > 0 ? 0 : 1; hh.set([hc.getX(i) * k, hc.getY(i) * k, hc.getZ(i) * k], i * 3); } hg.setAttribute('color', new BufferAttribute(hh, 3)); const hm = new Mesh(hg, new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, transparent: true, blending: AdditiveBlending, side: DoubleSide })); hm.renderOrder = -9; this.add(hm);
    // terreno lejano: tapa el cielo debajo del horizonte, para que ninguna torre parezca flotar
    const su = new MeshBuilder(), NA: RGB = [t.a[0] * 0.5, t.a[1] * 0.5, t.a[2] * 0.55]; su.jitter = 0.02; for (let k = 0; k < N; k++) { const a = (k / N) * 6.2832, e = ((k + 1) / N) * 6.2832, A = (q: number, w: number, y = -1.5): V3 => [Math.sin(q) * w, y, Math.cos(q) * w]; su.quad(A(a, 170), A(e, 170), A(e, 520), A(a, 520), NA); su.quad(A(a, 520), A(e, 520), A(e, 1360, 4), A(a, 1360, 4), t.a); } const sm = new Mesh(lin(su.geometry()), new MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: DoubleSide })); sm.renderOrder = -7; this.add(sm);
    // nubes bajas facetadas: panza teñida por la ciudad, orilla plateada del lado de la luna
    const nb = new MeshBuilder(), q = mulberry32(77), cn = Math.round(6 + t.nubes * 20); nb.jitter = 0.04; for (let i = 0; i < cn; i++) { const a = i < 5 ? Math.atan2(LUNA.x, LUNA.z) + (i - 2) * 0.33 + q() * 0.14 : q() * 6.283, el = i < 5 ? 0.24 + q() * 0.24 : 0.08 + q() * 0.42, sz = 0.7 + q() * 1.3, cx = Math.sin(a) * 1120, cz = Math.cos(a) * 1120, cy = el * 1120, tx = Math.cos(a), tz = -Math.sin(a), ce = mix(hex(t.cielo[2][1]), hex(t.cielo[1][1]), 0.5), pl: RGB = [0.62, 0.68, 0.92]; for (let k = 0; k < 6; k++) { const u = (k - 2.5) * 52 * sz + range(q, -16, 16) * sz, e = 1 - Math.abs(k - 2.5) / 3.3; nb.blob(cx + tx * u, cy + 8 * e * sz, cz + tz * u, (40 + 34 * e) * sz, (7 + 15 * e) * sz, (40 + 34 * e) * sz, (m) => { const d = Math.max(0, m[0] * LUNA.x * -0.4 + m[1] * 0.85 + m[2] * LUNA.z * -0.2), cerca = Math.max(0, (cx * LUNA.x + cz * LUNA.z + cy * LUNA.y) / 1180) ** 6; if (t.sol) return mix(hex(t.sol.nubeB), hex(t.sol.nubeA), Math.min(1, 0.25 + 0.95 * Math.max(0, m[1] * 0.8 + 0.3))); return mix(mix(ce, [0.5, 0.25, 0.42], Math.max(0, -m[1]) * 0.35 * t.resplandor), pl, d * t.luna * (0.12 + 0.6 * cerca)); }, k + i * 7, 0.3, 0); } }
    const nm = new Mesh(lin(nb.geometry()), new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.9 })); nm.renderOrder = -6; this.add(nm);
  }
  private estrellas(k = 0.8) {
    const r = mulberry32(8), n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * 6.283, y = 0.1 + r() * 0.85, q = Math.sqrt(1 - y * y); p.set([Math.cos(a) * q * 1400, y * 1400, Math.sin(a) * q * 1400], i * 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); const m = new Points(g, new PointsMaterial({ color: 0xc9cdf5, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 * k, depthWrite: false })); m.renderOrder = -9; this.add(m);
  }
}

/** Mar facetado: malla que sigue a la cámara; olas en el vértice y color por triángulo. */
export class Mar extends Group {
  private near: Mesh; private far: Mesh; private S = 11; private F = 88;
  constructor(kind: 'atardecer' | 'noche' | 'dia', y: number) {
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
            float gl = pow(az, 26.0)*smoothstep(0.15,0.75,fract(vH.y*7.0+uTime*0.13)); c += vec3(1.0,0.62,0.28)*gl*(0.35+0.5*fr); c += vec3(1.0,0.5,0.25)*pow(az,60.0)*0.35;` : kind === 'dia' ? `
            vec3 c = mix(vec3(0.05,0.36,0.52), vec3(0.11,0.58,0.70), smoothstep(-0.7,0.3,t)); c = mix(c, vec3(0.42,0.80,0.86), smoothstep(0.3,1.1,t+fr*0.3)); c = mix(c, vec3(0.60,0.85,0.93), fr*0.6);
            c += vec3(1.0,0.97,0.85)*pow(az,8.0)*smoothstep(0.78,0.97,fract(vH.y*9.0+uTime*0.17))*0.75*(0.3+fr);` : `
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
