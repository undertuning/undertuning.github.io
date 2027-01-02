import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DataTexture, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LinearMipmapLinearFilter, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3, Vector4 } from 'three';
import fichas from '../../public/trafico/fichas.json';
import { L, MeshBuilder, RGB } from '../game/meshbuilder';
import { glowMaterial, haloMaterial } from '../game/materials';
import { MEDIDAS, type Veh } from '../track/traffic';
import { LUMBRE_COCHE, reflejo } from './carMaterial';

/** Vehículos civiles en 3D, sin marca: sedán, compacto, camioneta, van y camión (mismo orden que `Tipo`). Los convierte tools/piezas/civiles.mjs. */
const IDS = ['sedan', 'compacto', 'pickup', 'van', 'camion'] as const;
interface Ficha { largo: number; ancho: number; alto: number; /** Centro de faros y calaveras: |x|, y. */ del: number[]; tra: number[]; /** Altura donde empiezan los vidrios. */ cint: number; /** Ruedas: z delantera, z trasera y radio. */ rue: number[] }
const F = fichas as Record<(typeof IDS)[number], Ficha>;
interface Civil { lod: BufferGeometry[]; /** Retratos de lado, arriba, frente y atrás: color y máscaras. */ tx: [Texture, Texture] }
let pedido: Promise<Civil[]> | null = null;

const tex = async (u: string, srgb: boolean) => { const t = await new TextureLoader().loadAsync(u); t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; return t; };
/** Sin conexión: una caja pintada con las medidas del choque. El tráfico nunca puede ser invisible. */
function reserva(t: number): Civil {
  const [l, w] = MEDIDAS[t], h = F[IDS[t]].alto, g = new BoxGeometry(w * 2, h - 0.25, l * 2, 4, 3, 8); g.translate(0, h / 2 + 0.12, 0); const n = g.getAttribute('normal'), na = new Int8Array(n.count * 4); for (let i = 0; i < n.count; i++) { na[i * 4] = n.getX(i) * 127; na[i * 4 + 1] = n.getY(i) * 127; na[i * 4 + 2] = n.getZ(i) * 127; na[i * 4 + 3] = 110; } const A = new BufferAttribute(na, 4, true); g.setAttribute('normal', A); g.setAttribute('na', A);
  const px = (a: number[], s: boolean) => { const q = new DataTexture(new Uint8Array(a), 1, 1); if (s) q.colorSpace = SRGBColorSpace; q.needsUpdate = true; return q; }; const u: [Texture, Texture] = [px([204, 204, 204, 255], true), px([255, 0, 0, 255], false)]; return { lod: [g, g, g], tx: u };
}
async function baja(t: number): Promise<Civil> {
  const id = IDS[t]; for (let k = 0; k < 2; k++) try {
    const [r, ...T] = await Promise.all([fetch(`./trafico/${id}.bin`), tex(`./trafico/${id}.webp`, true), tex(`./trafico/${id}-m.webp`, false)]); if (!r.ok) throw new Error(String(r.status)); const b = await r.arrayBuffer(), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 0, 80))) as { l: [number, number][] }; let o = 80;
    const lod = h.l.map(([n, i]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(new Int16Array(b, o, n * 3), (v) => v / 8000), 3)); o += n * 6; o += (4 - (o % 4)) % 4; const A = new BufferAttribute(new Int8Array(b, o, n * 4), 4, true); g.setAttribute('normal', A); g.setAttribute('na', A); o += n * 4; g.setAttribute('uv', new BufferAttribute(new Uint16Array(b, o, n * 2), 2, true)); o += n * 4; g.setIndex(new BufferAttribute(new Uint16Array(b, o, i), 1)); o += i * 2; o += (4 - (o % 4)) % 4; return g; });
    return { lod, tx: [T[0], T[1]] };
  } catch (e) { console.warn(`No se pudo bajar ${id}`, e); } return reserva(t);
}
/** Una sola descarga para toda la sesión (~2 MB); se pide desde el menú para que la carrera no espere. */
export function cargaTrafico(): Promise<Civil[]> { return (pedido ??= Promise.all([0, 1, 2, 3, 4].map(baja))); }

/** Tres golpes por vehículo, en su propio marco (x, y, z, fuerza): la lámina se hunde y se arruga en el vértice, sin copiar geometría. */
const ABOLLA = /* glsl */ `
attribute vec4 gA, gB, gC, na; attribute float gR; uniform vec3 uCaja; varying float vGol, vAo, vViva, vRod; varying vec3 vLo;
float azar(vec3 p){ return 0.5 + 0.5 * sin(dot(p, vec3(15.0, 21.0, 12.0)) + 1.6 * sin(p.y * 19.0)) * cos(dot(p, vec3(-10.0, 14.0, 23.0))); } // pliegues de lámina, no picos
vec3 hunde(vec3 p, vec4 g, vec3 o, inout float m){ if (g.w < 0.02) return p; float R = 0.62 + g.w * 0.75, d = length((o - g.xyz) * vec3(1.0, 0.72, 1.0)), w = 1.0 - smoothstep(0.0, R, d); if (w <= 0.0) return p; vec2 e = abs(g.xz) / uCaja.xz; vec3 n = e.y > e.x ? vec3(0.0, 0.0, -sign(g.z)) : vec3(-sign(g.x), 0.0, 0.0); float h = azar(o), k = azar(o.zxy);
  p += n * w * (0.5 + 0.7 * h) * g.w * 0.62; p.y += (k - 0.42) * w * g.w * 0.26; p += (vec3(k, h, azar(o.yzx)) - 0.5) * w * g.w * 0.2; m = max(m, w * g.w); return p; }
vec3 abolla(vec3 o){ vGol = 0.0; vec3 p = hunde(o, gA, o, vGol); p = hunde(p, gB, o, vGol); return hunde(p, gC, o, vGol); }
float viva(vec3 o){ if (gC.w < 0.0) return 0.0; float k = 1.0; for (int i = 0; i < 3; i++) { vec4 g = i == 0 ? gA : i == 1 ? gB : gC; if (g.w > 0.3 && abs(g.z) > uCaja.z * 0.8 && g.z * o.z > 0.0 && (abs(g.x) < 0.35 || g.x * o.x > 0.0)) k = 0.0; } return k; }`;
/** Escala del retrato de costado dentro del atlas (la misma cuenta que en civiles.mjs): con ella se gira el dibujo de cada rueda. */
function escala(g: BufferGeometry) { const p = g.getAttribute('position'), m = [0, 0, 0]; for (let i = 0; i < p.count; i++) { m[0] = Math.max(m[0], Math.abs(p.getX(i))); m[1] = Math.max(m[1], Math.abs(p.getY(i))); m[2] = Math.max(m[2], Math.abs(p.getZ(i))); } const S = Math.min(1004 / (m[2] * 2), 496 / (m[0] * 2), 970 / (2 * m[1] + 2 * m[0])); return new Vector2(S / 1024, (10 + m[1] * S + 7) / 1024); }
function material([color, masc]: [Texture, Texture], t: number, noche: boolean, g0: BufferGeometry): MeshLambertMaterial {
  const f = F[IDS[t]], m = new MeshLambertMaterial({ map: color }), u = { uMasc: { value: masc }, uCaja: { value: new Vector3(f.ancho, 1, f.largo) }, uDel: { value: new Vector4(f.del[0], f.del[1], f.cint, noche ? 1 : 0.45) }, uRue: { value: new Vector3(...f.rue) }, uEsc: { value: escala(g0) }, ...reflejo };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${ABOLLA}`).replace('#include <begin_vertex>', 'vec3 transformed = abolla(position); vAo = na.w; vRod = gR; vLo = position; vViva = viva(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGol, vAo, vViva, vRod; varying vec3 vLo; uniform vec3 uRue; uniform vec2 uEsc; uniform sampler2D uMasc; uniform vec4 uDel; uniform vec3 uCielo, uSuelo, uLuzC; uniform vec4 uLuz; vec3 gMk; float gBr;')
      .replace('#include <map_fragment>', `{ vec2 uv = vMapUv; if (uv.y < uEsc.y) { vec2 c = vec2(vLo.z > 0.0 ? uRue.x : uRue.y, uRue.z), p = vec2(vLo.z, vLo.y) - c; if (dot(p, p) < uRue.z * uRue.z * 0.72) { float a = cos(vRod), b = sin(vRod); vec2 q = vec2(p.x * a - p.y * b, p.x * b + p.y * a) - p; uv += vec2(q.x, -q.y) * uEsc.x; } } diffuseColor *= textureGrad(map, uv, dFdx(vMapUv), dFdy(vMapUv)); }`)
      .replace('#include <color_fragment>', `gMk = texture2D(uMasc, vMapUv).rgb; { vec3 tx = diffuseColor.rgb; float p = gMk.r; diffuseColor.rgb = mix(tx, vColor.rgb * (tx.r / 0.604), p) * mix(0.42, 1.0, min(1.0, vAo * 2.1)) * (1.0 - 0.5 * min(1.0, vGol * 1.3)); float lu = dot(tx, vec3(0.33)); gBr = p * 0.5 + (1.0 - p) * step(uDel.z, vLo.y) * (1.0 - smoothstep(0.1, 0.22, lu)) * 1.5; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vGol > 0.02) normal = normalize(mix(normal, normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), min(1.0, vGol * 3.0)));')
      .replace('#include <emissivemap_fragment>', `{ vec2 q = vec2(abs(vLo.x) - uDel.x, vLo.y - uDel.y); float foco = 1.0 - smoothstep(0.03, 0.085, length(q)); totalEmissiveRadiance += vViva * (gMk.g * (vec3(0.34, 0.31, 0.25) + foco * vec3(2.2, 1.95, 1.5)) + gMk.b * vec3(0.95, 0.045, 0.03)) * uDel.w; }`)
      .replace('#include <opaque_fragment>', `{ vec3 N = normalize((vec4(normal, 0.0) * viewMatrix).xyz), V = normalize((vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz), R = reflect(-V, N); float fr = 0.06 + 0.5 * pow(1.0 - max(dot(V, N), 0.0), 3.0); outgoingLight += mix(uSuelo, uCielo, smoothstep(-0.1, 0.7, R.y)) * fr * gBr * (1.0 - min(1.0, vGol * 2.0)); }${LUMBRE_COCHE}\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'civil-3'; return m;
}
/** Luz en el aire y en el piso: un resplandor chico pegado al foco y el haz sobre el asfalto. */
function resplandor(t: number): BufferGeometry {
  const f = F[IDS[t]], b = new MeshBuilder(), H = (x: number, y: number, z: number, q: number, c: RGB, s: number) => b.quad([x - q * s, y - q, z], [x + q * s, y - q, z], [x + q * s, y + q, z], [x - q * s, y + q, z], c, L.EMIS);
  for (const s of [1, -1]) { H(s * f.del[0], f.del[1], f.largo + 0.02, 0.2, [0.6, 0.54, 0.38], 1); H(s * f.tra[0], f.tra[1], -f.largo - 0.02, 0.2, [0.62, 0.09, 0.05], -1); } b.quad([-1.7, 0.06, f.largo + 0.3], [1.7, 0.06, f.largo + 0.3], [2.2, 0.06, f.largo + 7.4], [-2.2, 0.06, f.largo + 7.4], [0.42, 0.32, 0.16], L.EMIS); return b.geometry();
}

export type Parado = Pick<Veh, 'tipo' | 'color' | 'x' | 'y' | 'z' | 'yaw' | 'gol'> & Partial<Pick<Veh, 'pitch' | 'roll' | 'rod' | 'luz'>>;
/** Direccionales de un lado, en caja unitaria: se escalan al vehículo. */
function direccional(): BufferGeometry { const b = new MeshBuilder(), H = (z: number, s: number) => { const q = 0.27; b.quad([0.92 - q * s, 0.72 - q, z], [0.92 + q * s, 0.72 - q, z], [0.92 + q * s, 0.72 + q, z], [0.92 - q * s, 0.72 + q, z], [1.5, 0.62, 0.06], L.EMIS); }; for (const s of [1, -1]) { H(1.02, s); H(-1.02, s); } return b.geometry(); }
const MAX = 30, CERO = new Matrix4().makeScale(0, 0, 0);
interface Lote { m: InstancedMesh; g: InstancedBufferAttribute[]; r: InstancedBufferAttribute; n: number; /** Trae golpes escritos del cuadro anterior. */ suc: boolean; ahora: boolean }
export class TraficoModel {
  group = new Group(); /** Hasta dónde se ve completo y hasta dónde el nivel medio, en metros. */ cortes: [number, number] = [34, 95]; private ms: Lote[][] = []; private ls: InstancedMesh[] = []; private dir!: InstancedMesh; private piso: InstancedMesh; private o = new Object3D(); private c = new Color(); private M = new Matrix4();
  constructor(modelos: Civil[], noche: boolean) {
    const ml = haloMaterial(), sm = glowMaterial('shadow') as MeshBasicMaterial; sm.blending = 1; sm.color.set(0x120a18); sm.opacity = 0.7; const pg = new PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); this.piso = new InstancedMesh(pg, sm, MAX * 3); this.piso.frustumCulled = false; this.piso.renderOrder = 3; this.piso.count = 0; this.group.add(this.piso);
    modelos.forEach((c, t) => {
      const mat = material(c.tx, t, noche, c.lod[0]); this.ms.push(c.lod.map((g0, k) => { const g = new BufferGeometry(); for (const k of ['position', 'normal', 'na', 'uv']) g.setAttribute(k, g0.getAttribute(k)); g.setIndex(g0.index); const at = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage)); ['gA', 'gB', 'gC'].forEach((n, i) => g.setAttribute(n, at[i])); const r = new InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(DynamicDrawUsage); g.setAttribute('gR', r); const m = new InstancedMesh(g, mat, MAX); m.setColorAt(0, this.c.set(0xffffff)); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0; this.group.add(m); return { m, g: at, r, n: 0, suc: false, ahora: false }; }));
      const l = new InstancedMesh(resplandor(t), ml, MAX); l.renderOrder = 5; l.frustumCulled = false; l.count = 0; this.ls.push(l); this.group.add(l);
    });
    this.dir = new InstancedMesh(direccional(), ml, MAX); this.dir.renderOrder = 5; this.dir.frustumCulled = false; this.dir.count = 0; this.group.add(this.dir); this.o.rotation.order = 'YXZ';
  }
  /** Dibuja uno de cada uno para dejar listos texturas, búferes y shader antes de la salida. */
  calienta() { for (const q of [...this.ms.flat().map((t) => t.m), ...this.ls, this.piso, this.dir]) { q.visible = true; if (!q.count) { q.setMatrixAt(0, CERO); q.count = 1; } } }
  /** `quietos` = estacionados: sin luces. */
  update(v: Veh[], x: number, z: number, lejos: number, quietos: Parado[] = [], y?: number) {
    for (const t of this.ms) for (const q of t) { q.n = 0; q.ahora = false; } const nl = [0, 0, 0, 0, 0], prende = (performance.now() / 400) % 1 < 0.55; let np = 0, nd = 0; const [c0, c1] = this.cortes;
    for (const [lista, luz] of [[v, true], [quietos, false]] as [Parado[], boolean][]) for (const q of lista) {
      const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d > lejos * lejos) continue; const dy = luz || y === undefined ? 0 : Math.abs(q.y - y); if (dy > 5.6 || (y !== undefined && !luz && d > 8100)) continue; /* en otro piso o lejos dentro del edificio */ const k = y !== undefined && !luz ? (dy < 2.5 && d < 144 ? 0 : dy < 2.5 && d < 1600 ? 1 : 2) : d < c0 * c0 ? 0 : d < c1 * c1 ? 1 : 2, m = this.ms[q.tipo][k]; if (m.n >= MAX) continue;
      this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.pitch ?? 0, q.yaw, q.roll ?? 0); this.o.updateMatrix(); m.m.setMatrixAt(m.n, this.o.matrix); m.m.setColorAt(m.n, this.c.set(q.color));
      for (let i = 0; i < 3; i++) { const g = q.gol[i]; if (g) { m.g[i].setXYZW(m.n, g.x, g.y, g.z, g.f); m.ahora = true; } else if (m.suc) m.g[i].setW(m.n, 0); } if (!luz) { m.g[2].setXYZW(m.n, 0, 0, 0, -1); m.ahora = true; } m.r.setX(m.n, q.rod ?? 0); m.n++; // -1 = estacionado, luces apagadas
      const l = this.ls[q.tipo]; if (luz && nl[q.tipo] < MAX) l.setMatrixAt(nl[q.tipo]++, q.gol.some((g) => g.f > 0.45) ? CERO : this.o.matrix);
      if (q.luz && prende && nd < MAX) { const f = F[IDS[q.tipo]]; this.M.makeScale(-q.luz * f.ancho, 1, f.largo); this.M.premultiply(this.o.matrix); this.dir.setMatrixAt(nd++, this.M); }
      if (d < 22500 && np < MAX * 3) { const f = F[IDS[q.tipo]]; this.M.makeScale(f.ancho * 2.9, 1, f.largo * 2.5); this.M.premultiply(this.o.matrix); this.M.elements[13] += 0.05; this.piso.setMatrixAt(np++, this.M); }
    }
    for (const t of this.ms) for (const q of t) { const a = q.m.count; q.m.count = q.n; q.m.visible = q.n > 0; if (q.n || a) { q.m.instanceMatrix.needsUpdate = true; q.m.instanceColor!.needsUpdate = true; q.r.needsUpdate = true; } if (q.ahora || q.suc) { for (const g of q.g) { if (!q.ahora) (g.array as Float32Array).fill(0); g.needsUpdate = true; } q.suc = q.ahora; } }
    this.ls.forEach((l, t) => { l.count = nl[t]; l.visible = nl[t] > 0; l.instanceMatrix.needsUpdate = true; }); this.dir.count = nd; this.dir.visible = nd > 0; this.dir.instanceMatrix.needsUpdate = true; this.piso.count = np; this.piso.instanceMatrix.needsUpdate = true;
  }
}
