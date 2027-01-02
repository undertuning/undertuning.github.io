import { BufferAttribute, BufferGeometry, Matrix4, Sphere, Vector3 } from 'three';

export type V3 = [number, number, number];
export type RGB = [number, number, number];

/** Capas de la textura compartida del mundo (ver textures.ts). */
export const L = {
  PLAIN: 0, BRICK: 1, BLOCK: 2, SHUTTER: 3, WOOD: 4, RAIL: 5, CHAIN: 6, CONCRETE: 7, HAZARD: 8, /** Letreros encendidos con palabras en japonés (ver textures.ts). */ KANA: 9, EMIS: 15,
} as const;

export const hex = (h: number): RGB => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
];

type Bake = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: RGB) => void;

/** Arreglo Float32 que crece solo: la mitad de memoria que un number[] y sin basura para el recolector. */
export class Buf {
  a: Float32Array; length = 0;
  constructor(cap = 3072) { this.a = new Float32Array(cap); }
  push(...v: number[]) { if (this.length + v.length > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.length + v.length)); b.set(this.a); this.a = b; } for (let i = 0; i < v.length; i++) this.a[this.length++] = v[i]; }
}

/**
 * Acumulador de triángulos sueltos con color por vértice. Todo el escenario se
 * funde en pocas mallas y la luz se hornea en el color: cero luces en tiempo real.
 */
export class MeshBuilder {
  p = new Buf();
  c = new Buf();
  u = new Buf(4096);
  /** Omite la cara trasera (-Z) de las cajas: útil para todo lo que va pegado a un muro. */
  sinEspalda = false;
  private m: Matrix4 | null = null;
  private v = new Vector3();
  jitter = 0.05;
  private seed = 1;

  get tris() { return this.p.length / 9; }

  setMatrix(m: Matrix4 | null) { this.m = m; return this; }
  /** Transformación simple: posición + giro en Y (y escala uniforme). */
  place(x: number, y: number, z: number, yaw = 0, s = 1) {
    this.m = new Matrix4().makeRotationY(yaw).scale(new Vector3(s, s, s)).setPosition(x, y, z);
    return this;
  }
  reset() { this.m = null; return this; }

  private rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private vert(a: V3, c: RGB, k: number, u: number, v: number, l: number) {
    if (this.m) {
      this.v.set(a[0], a[1], a[2]).applyMatrix4(this.m);
      this.p.push(this.v.x, this.v.y, this.v.z);
    } else this.p.push(a[0], a[1], a[2]);
    this.c.push(c[0] * k, c[1] * k, c[2] * k);
    this.u.push(u, v, l, 0);
  }

  tri(a: V3, b: V3, d: V3, c: RGB, layer: number = L.PLAIN, uv?: [number, number, number, number, number, number]) {
    const k = layer >= L.KANA ? 1 : 1 + (this.rnd() - 0.5) * 2 * this.jitter;
    const t = uv ?? [0, 0, 1, 0, 1, 1];
    this.vert(a, c, k, t[0], t[1], layer);
    this.vert(b, c, k, t[2], t[3], layer);
    this.vert(d, c, k, t[4], t[5], layer);
  }

  /** Cuadrilátero a-b-c-d (antihorario visto de frente). uv en metros si se da tamaño. */
  quad(a: V3, b: V3, c: V3, d: V3, col: RGB, layer: number = L.PLAIN, us = 1, vs = 1, u0 = 0, v0 = 0) {
    this.tri(a, b, c, col, layer, [u0, v0, u0 + us, v0, u0 + us, v0 + vs]);
    this.tri(a, c, d, col, layer, [u0, v0, u0 + us, v0 + vs, u0, v0 + vs]);
  }

  /** Panel subdividido para que la luz horneada tenga gradiente. scale = metros por repetición. */
  panel(o: V3, du: V3, dv: V3, col: RGB, layer: number, nu: number, nv: number, scale: number) {
    const lu = Math.hypot(...du) / scale, lv = Math.hypot(...dv) / scale;
    const P = (i: number, j: number): V3 => [
      o[0] + (du[0] * i) / nu + (dv[0] * j) / nv,
      o[1] + (du[1] * i) / nu + (dv[1] * j) / nv,
      o[2] + (du[2] * i) / nu + (dv[2] * j) / nv,
    ];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col, layer,
        lu / nu, lv / nv, (lu * i) / nu, (lv * j) / nv);
    }
  }

  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, col: RGB,
    layer: number = L.PLAIN, opt: { top?: RGB; noBottom?: boolean; scale?: number; taper?: number } = {}) {
    const x = sx / 2, y = sy / 2, z = sz / 2, t = 1 - (opt.taper ?? 0), s = opt.scale ?? 1;
    const A: V3 = [cx - x, cy - y, cz + z], B: V3 = [cx + x, cy - y, cz + z];
    const C: V3 = [cx + x * t, cy + y, cz + z * t], D: V3 = [cx - x * t, cy + y, cz + z * t];
    const E: V3 = [cx - x, cy - y, cz - z], F: V3 = [cx + x, cy - y, cz - z];
    const G: V3 = [cx + x * t, cy + y, cz - z * t], H: V3 = [cx - x * t, cy + y, cz - z * t];
    this.quad(A, B, C, D, col, layer, sx / s, sy / s);
    if (!this.sinEspalda) this.quad(F, E, H, G, col, layer, sx / s, sy / s);
    this.quad(B, F, G, C, col, layer, sz / s, sy / s);
    this.quad(E, A, D, H, col, layer, sz / s, sy / s);
    this.quad(D, C, G, H, opt.top ?? col, layer, sx / s, sz / s);
    if (!opt.noBottom) this.quad(E, F, B, A, col, layer, sx / s, sz / s);
  }

  /** Barra de sección cuadrada entre dos puntos (tubos, cables, postes). */
  bar(a: V3, b: V3, w: number, col: RGB, layer: number = L.PLAIN, w2 = w, sides = 4) {
    const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const up = Math.abs(d.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const r = new Vector3().crossVectors(d, up).normalize();
    const q = new Vector3().crossVectors(r, d).normalize();
    const ring = (o: V3, k: number): V3[] => Array.from({ length: sides }, (_, i) => {
      const t = ((i + 0.5) / sides) * Math.PI * 2, c = Math.cos(t) * k * 0.7071, s = Math.sin(t) * k * 0.7071;
      return [o[0] + r.x * c + q.x * s, o[1] + r.y * c + q.y * s, o[2] + r.z * c + q.z * s];
    });
    const A = ring(a, w), B = ring(b, w2);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(A[j], A[i], B[i], B[j], col, layer);
    }
  }

  cyl(cx: number, y0: number, cz: number, r0: number, r1: number, h: number, n: number, col: RGB,
    layer: number = L.PLAIN, cap: RGB | null = col) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      const A: V3 = [cx + Math.sin(a) * r0, y0, cz + Math.cos(a) * r0], B: V3 = [cx + Math.sin(b) * r0, y0, cz + Math.cos(b) * r0];
      const C: V3 = [cx + Math.sin(b) * r1, y0 + h, cz + Math.cos(b) * r1], D: V3 = [cx + Math.sin(a) * r1, y0 + h, cz + Math.cos(a) * r1];
      this.quad(A, B, C, D, col, layer, 1 / n, h);
      if (cap) this.tri(D, C, [cx, y0 + h, cz], cap, layer);
    }
  }

  /** Icosaedro irregular: bolsas de basura, nubes, copas, humo. */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col: RGB | ((n: V3) => RGB),
    seed = 1, rough = 0.18, detail = 0) {
    const t = (1 + Math.sqrt(5)) / 2;
    let vs: V3[] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    let fs = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const norm = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
    vs = vs.map(norm);
    for (let k = 0; k < detail; k++) {
      const nf: number[][] = [], cache = new Map<string, number>();
      const mid = (a: number, b: number) => {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        let i = cache.get(key);
        if (i === undefined) {
          i = vs.length;
          vs.push(norm([(vs[a][0] + vs[b][0]) / 2, (vs[a][1] + vs[b][1]) / 2, (vs[a][2] + vs[b][2]) / 2]));
          cache.set(key, i);
        }
        return i;
      };
      for (const [a, b, c] of fs) {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }
      fs = nf;
    }
    const pts = vs.map((v, i): V3 => {
      const s = Math.sin(i * 91.7 + seed * 47.3) * 43758.5; const k = 1 + (s - Math.floor(s) - 0.5) * 2 * rough;
      return [cx + v[0] * rx * k, cy + v[1] * ry * k, cz + v[2] * rz * k];
    });
    for (const [a, b, c] of fs) {
      const n = norm([vs[a][0] + vs[b][0] + vs[c][0], vs[a][1] + vs[b][1] + vs[c][1], vs[a][2] + vs[b][2] + vs[c][2]]);
      this.tri(pts[a], pts[b], pts[c], typeof col === 'function' ? col(n) : col);
    }
  }

  append(o: MeshBuilder, m?: Matrix4) {
    const v = this.v;
    for (let i = 0; i < o.p.length; i += 3) {
      v.set(o.p.a[i], o.p.a[i + 1], o.p.a[i + 2]);
      if (m) v.applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
    }
    for (let i = 0; i < o.c.length; i++) this.c.push(o.c.a[i]);
    for (let i = 0; i < o.u.length; i++) this.u.push(o.u.a[i]);
  }

  /** Multiplica el color por la luz calculada en cada vértice (salvo emisivos). */
  bake(fn: Bake) {
    const p = this.p.a, c = this.c.a, u = this.u.a, out: RGB = [0, 0, 0];
    for (let i = 0; i < this.p.length; i += 9) {
      if (u[(i / 3) * 4 + 2] > 8.5) continue;
      const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2];
      const bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 9; k += 3) {
        fn(p[i + k], p[i + k + 1], p[i + k + 2], nx, ny, nz, out);
        c[i + k] *= out[0]; c[i + k + 1] *= out[1]; c[i + k + 2] *= out[2];
      }
    }
    return this;
  }

  /** Guarda la altura del suelo por vértice; el reflejo en charcos la usa como espejo. */
  setGround(h: (x: number, z: number) => number) {
    for (let i = 0, j = 3; i < this.p.length; i += 3, j += 4) this.u.a[j] = h(this.p.a[i], this.p.a[i + 2]);
    return this;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.p.a.slice(0, this.p.length), 3));
    const col = new Uint8Array(this.c.length);
    for (let i = 0; i < col.length; i++) col[i] = Math.max(0, Math.min(255, this.c.a[i] * 255));
    g.setAttribute('color', new BufferAttribute(col, 3, true));
    g.setAttribute('uvl', new BufferAttribute(this.u.a.slice(0, this.u.length), 4));
    if (this.p.length) g.computeBoundingSphere(); else g.boundingSphere = new Sphere();
    this.p = new Buf(9); this.c = new Buf(9); this.u = new Buf(12);
    return g;
  }
}
