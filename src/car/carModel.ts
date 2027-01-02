import { fibraCero, mideFibra, pideFibra } from './fibra';
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Euler, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  MeshLambertMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector2, Vector3, Vector4,
} from 'three';
import { MeshBuilder, L } from '../game/meshbuilder';
import { glowMaterial, haloMaterial } from '../game/materials';
import { hash3 } from '../game/rng';
import { Setup, modeloDe, piezaDe } from '../tuning/setup';
import type { Slot } from '../tuning/catalog';
import { BODIES, TRACK_X, WHEEL_R, WHEEL_Y, WHEEL_Z } from './bodySpec';
import { BodyGrid, buildShell, mkOut, SHAPES } from './shapes';
import { CORTADOS, type Defensa, faldonDe, formaDefensa, formaFaldon, geoParte, type Parte, parteDe } from './partes';
import { esRin3D, fondoRin, radioForma, ruedaRin } from './rines';
import { carMaterial, CarUniforms, ModeloUniforms } from './carMaterial';
import { geoCuerpo, modelo, Modelo, ESCAPES, RINES, radioRin, ruedaFabrica } from './modelos';
import { caliper, discoFreno } from './frenos';
import { CofreAbierto } from './cofre';
import FRANJAS from './franjas.json';
import { barraDe, focoDe, v4 } from './luces';
import type { Damage, Dent, Desprendible } from './damage';
import { clonaGLB, tieneGLB } from './glb';
import type { Boca } from '../game/escape';

const ACABADO: Record<string, [number, number, number]> = { brillante: [0.25, 0.3, 0], metalizado: [0.62, 0.34, 0], mate: [0.1, 0.78, 0], perla: [0.45, 0.28, 0.85] };
const E = new Euler(), Q = new Quaternion(), QC = new Quaternion(), V = new Vector3(), M0 = new Matrix4(), M1 = new Matrix4(), M2 = new Matrix4();
/** Qué tan adentro va el freno en los rines de fábrica, para quedar detrás de los rayos. */
const FONDO: Record<string, number> = { ronin_s: -0.05, bufalo_69: -0.03, kuro_gt: -0.055, sakura_r: -0.015, kaiju_gt: -0.05, kitsune_h: -0.05, shogun_evo: -0.045, cometa_67: -0.025, raijin_x: -0.05 };
/** Lo más que gira el dibujo de la llanta, en rad/s: más rápido, la pantalla la mostraría quieta o en reversa. */
const GIRO_MAX = 26;
/** Cara exterior y radio del rin, medidos en la propia malla: ahí va el disco borroso. */
const caras = new WeakMap<BufferGeometry, [number, number]>();
function caraDe(g: BufferGeometry, R: number): [number, number] {
  let c = caras.get(g); if (!c) { const p = g.getAttribute('position'); let x = 0; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getY(i), p.getZ(i)) < R * 0.62) x = Math.max(x, p.getX(i)); caras.set(g, (c = [x + 0.006, R * 0.71])); } return c;
}
/** Rin visto a velocidad: anillos suaves en vez de rayos. */
function discoGeo(): BufferGeometry {
  const A: [number, number][] = [[0, 0.5], [0.16, 0.62], [0.24, 0.3], [0.6, 0.36], [0.9, 0.42], [0.95, 0.85], [1, 0.8]], n = 28, p: number[] = [], c: number[] = [];
  for (let k = 0; k < A.length - 1; k++) for (let i = 0; i < n; i++) { const P = (q: number, j: number) => { const a = ((i + j) / n) * Math.PI * 2; p.push(0, Math.sin(a) * A[q][0], Math.cos(a) * A[q][0]); c.push(A[q][1], A[q][1], A[q][1]); }; P(k, 0); P(k + 1, 1); P(k + 1, 0); if (k) { P(k, 0); P(k, 1); P(k + 1, 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals(); return g;
}
let discoG: BufferGeometry | null = null;
const BOCAS: Record<string, Boca[]> = { simple: [{ x: 0.5, y: 0.245, z: -2.31, r: 0.065 }], doble: [{ x: 0.52, y: 0.245, z: -2.3, r: 0.05 }, { x: -0.52, y: 0.245, z: -2.3, r: 0.05 }], titanio: [{ x: 0.48, y: 0.3, z: -2.35, r: 0.085 }] };

/** Anclas por slot. Un GLB se cuelga aquí con su propio origen en (0,0,0) del ancla. */
export const ANCLAS: Partial<Record<Slot, [number, number, number]>> = {
  carroceria: [0, 0, 0], defensaDelantera: [0, 0.33, 2.0], defensaTrasera: [0, 0.35, -2.0], faldones: [0, 0.16, 0], cofre: [0, 0.8, 1.4],
  spoiler: [0, 0.96, -2.0], espejos: [0, 0.98, 0.42], focosDelanteros: [0, 0.6, 2.0], focosTraseros: [0, 0.75, -2.1], escape: [0.5, 0.24, -2.2], matricula: [0, 0.55, -2.24], neon: [0, 0.12, 0],
};

interface Deformable { mesh: Mesh; base: Float32Array }

function geo(mb: MeshBuilder, normals = false): BufferGeometry {
  const g = mb.geometry(); if (normals) g.computeVertexNormals(); return g;
}

const VACIO = Array.from({ length: 8 }, () => new Vector2(9, 9));
/** Placa dibujada en canvas: marco, tornillos y texto editable. */
function placaTexture(txt: string, bg: string, fg: string): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, 256, 128); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, 240, 112);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 72px "Barlow Condensed", Arial Narrow, sans-serif'; x.fillText(txt, 128, 74, 216);
  x.font = '600 17px "Barlow Condensed", Arial Narrow, sans-serif'; x.fillText('U N D E R', 128, 26);
  for (const p of [22, 234]) { x.beginPath(); x.arc(p, 24, 5, 0, 7); x.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Sombra y luces pegadas al piso: se dibujan en su mismo lugar de la pantalla pero con la profundidad de un plano 2.5 cm más alto, para que un desnivel chico no las corte en triángulos ni tapen la base de la llanta. */
const pegado = (ras: boolean) => (sh: { vertexShader: string }) => { sh.vertexShader = `#define ALZA ${ras ? '0.0' : '0.025'}\n` + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 mb = mvPosition; float hc = cameraPosition.y - (modelMatrix * vec4(transformed, 1.0)).y; mb.xyz *= 1.0 - min(0.2, ALZA / max(0.15, hc)); gl_Position = projectionMatrix * mb; }'); };


export class CarModel {
  root = new Group();
  body = new Group(); // se inclina con la suspensión
  anclas: Partial<Record<Slot, Object3D>> = {};
  /** Las 4 ruedas en un solo dibujo; cada una con su giro y su dirección. */
  private ruedas!: InstancedMesh; private rx = [TRACK_X, TRACK_X]; private rz: number[] = WHEEL_Z; ry = WHEEL_Y; private rs = [1, 1]; private ruedasT: InstancedMesh | null = null; private cuerpo: Mesh | null = null; private mod: Modelo | undefined; private nivel = -1;
  private def: Deformable[] = []; private disco!: InstancedMesh; private caraR: [number, number][] = []; private cerca = true; private nr = -1; /** Radio del rin, adelante y atrás: sobre él rueda una llanta ponchada. */ aro = [0.25, 0.25];
  private lights!: Mesh; private lightCol!: Float32Array;
  private glow!: Mesh; private beam!: Mesh; private shadow!: Mesh; private pisa!: Mesh;
  private u: CarUniforms; private mu: ModeloUniforms; private mat: Material; private matM: Material; private matR: Material; private matF: Material; private matD: MeshLambertMaterial; private matC: MeshLambertMaterial; private disF!: InstancedMesh; private pin!: InstancedMesh; private rr = [0.24, 0.24]; private xf = [0, 0]; private haceR: ((lod: number) => [BufferGeometry, BufferGeometry | null]) | null = null; private glassMat: MeshStandardMaterial;
  private aplicados = 0; private lastVersion = -1; private ultDano: Damage | null = null; private rot = 0; private pieces: Partial<Record<Desprendible, Object3D>> = {};
  /** Defensas puestas cuando el coche viene cortado, con sus propios uniforms si traen textura. */ private partes: { malla: Mesh; p: Parte; mu: ModeloUniforms | null }[] = [];
  private own: { dispose(): void }[] = [];
  noche = 1;

  /** ligero: material barato, para rivales y teléfonos modestos. */
  constructor(public setup: Setup, private ligero = false) {
    this.u = {
      uPaint: { value: new Color() }, uVinylCol: { value: new Color() }, uRim: { value: new Color() }, uFlip: { value: new Color() },
      uNeon: { value: new Color(0) }, uCara: { value: new Vector4(0, 0, 0, 0) }, uCaraG: { value: new Vector3(0.5, 0.15, 0) }, uVinyl: { value: 0 }, uPon: { value: new Vector4(0, 0, 0, 0) }, uPaintKind: { value: new Vector3(0.3, 0.3, 0) },
    };
    this.mu = { uMapa: { value: null }, uMasc: { value: null }, uFabrica: { value: 1 }, uLumRef: { value: 0.5 }, uVidrio: { value: new Vector4(0, 0, 0, 0.5) }, uFoco: { value: new Vector4(1, 1, 1, 1) }, uLuzD: { value: new Color() }, uLuzT: { value: new Color() }, uFreno: { value: 1 }, uFA: { value: v4() }, uFB: { value: v4() }, uFT: { value: v4() }, uFZ: { value: v4([99, -99, 1, 1]) }, uBarra: { value: v4([0, 0, 1, -99]) }, uHumo: { value: new Vector2() }, uPD: { value: VACIO }, uPT: { value: VACIO }, uFranjaD: { value: v4() }, uFranjaT: { value: v4() }, uFranjaC: { value: v4() }, uRin: { value: new Vector4(0, 0.5, 1, 0) }, ...fibraCero() };
    this.mat = carMaterial(this.u, ligero); this.matM = carMaterial(this.u, ligero, this.mu); this.matR = carMaterial(this.u, ligero, undefined, true); this.matF = carMaterial(this.u, ligero, this.mu, true); this.matD = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 }); this.matC = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2 });
    this.glassMat = new MeshStandardMaterial({ color: 0x101018, transparent: true, opacity: 0.85, roughness: 0.08, metalness: 0.2, flatShading: true, envMapIntensity: 1.5 });
    this.root.add(this.body); this.build();
  }

  /** Cambiar de pieza reconstruye el coche; cambiar un color solo toca uniforms. */
  apply(s: Setup) {
    const g3 = (q: Setup) => ['carroceria', 'defensaDelantera', 'defensaTrasera', 'faldones', 'cofre', 'spoiler', 'espejos', 'rines', 'llantas', 'focosDelanteros', 'focosTraseros', 'escape', 'matricula', 'tinteFocos', 'tinteTraseros', 'neon'].map((k) => q.piezas[k as Slot]).join() + (q.ajuste.carbono >> 4) + q.placa + q.ajuste.diamD + '/' + q.ajuste.diamT;
    const same = g3(s) === g3(this.setup); this.setup = structuredClone(s);
    if (same) this.colors(); else { this.dispose(); this.build(); }
  }

  private off = [0, 0]; private camber = 0; private baja = 0;
  private colors() {
    const s = this.setup, A = s.ajuste; this.off = [(20 - A.offD) * 0.0016, (20 - A.offT) * 0.0016]; this.camber = (-A.camber * Math.PI) / 180; this.baja = -A.altura / 1000; const p = piezaDe(s, 'pintura'), k = ACABADO[p.acabado ?? 'brillante'];
    this.u.uPaint.value.set(p.color!); this.u.uFlip.value.set(p.color2 ?? p.color!); this.u.uPaintKind.value.set(...k);
    this.u.uVinyl.value = piezaDe(s, 'vinil').patron ?? 0; this.u.uVinylCol.value.set(s.vinilColor); this.u.uRim.value.set(piezaDe(s, 'colorRines').color!); this.u.uNeon.value.set(piezaDe(s, 'neon').color!); (this.disco.material as MeshLambertMaterial).color.copy(piezaDe(s, 'rines').fabrica && piezaDe(s, 'colorRines').fabrica ? (this.mod?.id === 'shogun_evo' ? new Color(0.75, 0.16, 0.04) : new Color(0.5, 0.5, 0.54)) : this.u.uRim.value).lerp(new Color(0.3, 0.3, 0.33), 0.25);
    const ca = piezaDe(s, 'cara'), cc = new Color(ca.color!); this.u.uCara.value.set(cc.r, cc.g, cc.b, ca.id === 'cara_nada' ? 0 : 1); { const g = A.franja / 200, k = g + (A.franjaP / 100) * (1 - 2 * g); this.u.uCaraG.value.set(k, g, piezaDe(s, 'llantas').forma === 'letras' ? 1 : 0); } this.matC.color.set(piezaDe(s, 'caliper').color!); this.disF.geometry = discoFreno(piezaDe(s, 'frenos').forma!);
    const v = piezaDe(s, 'vidrios'); this.glassMat.color.set(v.color!); this.glassMat.opacity = v.opacidad ?? 0.8;
    if (this.mod) { const q = RINES[this.mod.id]; this.mu.uRin.value.set(piezaDe(s, 'colorRines').fabrica ? 0 : 1, q.luz, q.gris ? 1 : 0, piezaDe(s, 'llantas').forma === 'letras' ? 1 : 0); }
    if (this.mod) { const t = piezaDe(s, 'tejido'), h = new Color(t.color!); pideFibra(this.mu, A.carbono); this.mu.uTej.value.set(h.r, h.g, h.b, t.forma === 'forjado' ? 1 : t.forma === 'tono' ? 2 : 0); for (const q of this.partes) if (q.mu) q.mu.uTodo.value = A.carbono & (q.malla.name === 'defensaDelantera' ? 16 : q.malla.name === 'defensaTrasera' ? 32 : 0) ? 1 : 0; }
    if (this.mod) { const o = v.opacidad ?? 0.8, c = new Color(v.color!), f = new Color(this.mod.f.pintura); this.mu.uFabrica.value = p.fabrica ? 1 : 0; this.mu.uLumRef.value = f.r * 0.3 + f.g * 0.59 + f.b * 0.11; this.mu.uVidrio.value.set(c.r, c.g, c.b, 0.25 + o * 0.7); if (p.fabrica) { this.u.uPaint.value.copy(f); this.u.uFlip.value.copy(f); } }
  }

  private build() {
    const s = this.setup, G = new BodyGrid(BODIES[piezaDe(s, 'carroceria').forma!] ?? BODIES.kitsune), mod = (this.mod = modelo(modeloDe(s))), F = mod?.f;
    for (const [k, p] of Object.entries(ANCLAS)) { const a = new Group(); a.name = `ancla_${k}`; a.position.set(...p); this.body.add(a); this.anclas[k as Slot] = a; }
    const main = mkOut();
    const usa = (slot: Slot) => {
      const id = s.piezas[slot]; if (!tieneGLB(id)) return false;
      const g = clonaGLB(id, slot, piezaDe(s, 'pintura').color!); if (g) this.anclas[slot]!.add(g); return !!g;
    };
    if (mod) {
      mideFibra(this.mu, mod.id, mod.f.largo); this.mu.uMapa.value = mod.color; this.mu.uMasc.value = mod.masc; this.cuerpo = new Mesh(geoCuerpo(mod), this.matM); this.cuerpo.name = 'carroceria'; this.body.add(this.cuerpo); this.track(this.cuerpo); this.nivel = -1; this.partes = [];
      if (CORTADOS.has(mod.id)) for (const k of ['defensaDelantera', 'defensaTrasera', 'faldones'] as const) {
        const fa = formaFaldon(s), p = k === 'faldones' ? fa && faldonDe(mod.id, fa) : parteDe(mod.id, k, formaDefensa(s, k)); if (!p) continue; const bit = k === 'defensaDelantera' ? 16 : k === 'defensaTrasera' ? 32 : 0, mu: ModeloUniforms | null = !p.color && s.ajuste.carbono & bit ? { ...this.mu, uCar: { value: v4() }, uTodo: { value: 1 } } : p.color ? { ...this.mu, uMapa: { value: p.color }, uMasc: { value: p.masc! }, uFabrica: { value: 0 }, uLumRef: { value: p.ref }, uFA: { value: v4() }, uFB: { value: v4() }, uFT: { value: v4() }, uFZ: { value: v4([99, -99, 1, 1]) }, uBarra: { value: v4([0, 0, 1, -99]) }, uPD: { value: VACIO }, uPT: { value: VACIO }, uFranjaC: { value: v4() }, uCar: { value: v4() }, uTodo: { value: 0 } } : null, mt = mu ? carMaterial(this.u, this.ligero, mu) : this.matM; if (mu) this.own.push(mt);
        const m = new Mesh(geoParte(p), mt); m.name = k; this.body.add(m); this.track(m); if (k !== 'faldones') this.pieces[k] = m; this.partes.push({ malla: m, p, mu });
      }
      this.detalle(0);
    } else {
    if (!usa('carroceria')) buildShell(G, main);
    for (const slot of ['faldones', 'espejos', 'escape', 'focosDelanteros', 'focosTraseros', 'cofre'] as Slot[]) {
      if (!usa(slot)) SHAPES[slot][piezaDe(s, slot).forma!]?.(G, main);
    }
    const addSolid = (mb: MeshBuilder, name: string) => {
      const m = new Mesh(geo(mb, true), this.mat); m.name = name; this.body.add(m); this.track(m); return m;
    };
    addSolid(main.solid, 'carroceria');
    for (const slot of ['defensaDelantera', 'defensaTrasera', 'spoiler'] as Desprendible[]) {
      if (usa(slot)) { this.pieces[slot] = this.anclas[slot]!; continue; }
      const o = mkOut(); SHAPES[slot][piezaDe(s, slot).forma!]?.(G, o); if (o.solid.tris) this.pieces[slot] = addSolid(o.solid, slot);
    }
    const glass = new Mesh(geo(main.glass, true), this.glassMat); glass.name = 'vidrios'; glass.renderOrder = 3; this.body.add(glass); this.track(glass);
    }

    // focos: color propio × tinte; se apagan por esquina al romperse
    const tf = new Color(piezaDe(s, 'tinteFocos').color!).convertLinearToSRGB(), tr = new Color(piezaDe(s, 'tinteTraseros').color!).convertLinearToSRGB();
    this.mu.uHumo.value.set(piezaDe(s, 'tinteFocos').opacidad ?? 0, piezaDe(s, 'tinteTraseros').opacidad ?? 0); if (mod) { const q = focoDe(mod.id, mod.f.largo); this.mu.uBarra.value.copy(barraDe(mod.id, mod.f.largo)); this.mu.uFA.value.copy(q.a); this.mu.uFB.value.copy(q.b); this.mu.uFT.value.copy(q.t); this.mu.uFZ.value.copy(q.z); this.mu.uPD.value = q.pd; this.mu.uPT.value = q.pt; const fj = (FRANJAS as unknown as Record<string, { d: number[]; t: number[]; zt: number; tono: number }>)[mod.id], L = mod.f.largo; this.mu.uFranjaC.value.set(fj?.tono ?? 0, (fj?.zt ?? 0) * L, 0, fj ? 1 : 0); if (fj) { this.mu.uFranjaD.value.copy(v4(fj.d)).multiplyScalar(L); this.mu.uFranjaT.value.copy(v4(fj.t)).multiplyScalar(L); } }
    const lb = main.lights; this.mu.uLuzD.value.set(piezaDe(s, 'tinteFocos').color!); this.mu.uLuzT.value.setRGB(0.9, 0.05, 0.03).multiply(new Color(piezaDe(s, 'tinteTraseros').color!));
    if (F) for (const [i, z] of F.ejes.entries()) { const w = F.via[i] - F.ancho * 0.45; if (i) lb.box(0, F.radio * 1.42, z, w * 2, F.radio * 1.05, F.radio * 2.0, [0.03, 0.03, 0.035], L.EMIS); else for (const k of [1, -1]) lb.box(k * w * 0.86, F.radio * 1.42, z, w * 0.28, F.radio * 1.05, F.radio * 2.0, [0.03, 0.03, 0.035], L.EMIS); } // fondo del paso de rueda
    for (let i = 0; i < lb.p.length; i += 3) { const c = lb.p.a[i + 2] > 0 ? tf : tr; lb.c.a[i] *= c.r; lb.c.a[i + 1] *= c.g; lb.c.a[i + 2] *= c.b; }
    // neón inferior: no se ven tubos, solo su luz en el piso y subiendo por la parte baja de la carrocería (uNeon)
    const nc = new Color(piezaDe(s, 'neon').color!).convertLinearToSRGB(), on = nc.r + nc.g + nc.b > 0.05;
    const lg = geo(lb), src = lg.getAttribute('color'); this.lightCol = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) { const c = new Color(src.getX(i), src.getY(i), src.getZ(i)).convertSRGBToLinear(); c.toArray(this.lightCol, i * 3); }
    lg.setAttribute('color', new BufferAttribute(this.lightCol.slice(), 3));
    const lm = new MeshBasicMaterial({ vertexColors: true, fog: false, side: 2 }); this.lights = new Mesh(lg, lm); this.lights.name = 'focos'; this.body.add(this.lights); this.track(this.lights); this.own.push(lm);

    // placas
    const pl = piezaDe(s, 'matricula'), pt = placaTexture(s.placa, pl.color!, pl.color2!), pm = new MeshStandardMaterial({ map: pt, roughness: 0.6 }); this.own.push(pt, pm);
    const p1 = new Mesh(new PlaneGeometry(0.42, 0.2), pm), p2 = new Mesh(new PlaneGeometry(0.36, 0.17), pm);
    p1.position.set(0, 0.6, G.g[G.last][2][2] - 0.02); p1.rotation.y = Math.PI; p2.position.set(0, 0.42, G.g[0][2][2] + 0.05);
    if (F) { p1.position.set(0, F.placa[0], F.placa[1] - 0.012); p1.scale.setScalar(0.92); const q = this.partes.find((x) => x.malla.name === 'defensaTrasera'); if (q?.p.placa) p1.position.set(0, q.p.placa[0], q.p.placa[1] - 0.012); (F.placa[0] > 0.7 ? this.body : q?.malla ?? this.body).add(p1); /* la placa alta va en la cajuela, no en la defensa */ } else { this.pieces.defensaTrasera?.add(p1); this.pieces.defensaDelantera?.add(p2); }

    // ruedas: delantera izq/der, trasera izq/der
    const fab = !!mod && !!piezaDe(s, 'rines').fabrica; let wm = this.matR, wg: BufferGeometry, wt: BufferGeometry | null = null; this.haceR = null;
    if (fab) { const LL = piezaDe(s, 'llantas').forma!, A = s.ajuste; this.haceR = (lod) => [ruedaFabrica(mod, lod, LL, A.diamD), A.diamT !== A.diamD ? ruedaFabrica(mod, lod, LL, A.diamT) : null]; this.nr = this.ligero ? 1 : 0; [wg, wt] = this.haceR(this.nr); wm = this.matF; } else {
      const f0 = piezaDe(s, 'rines').forma!, forma = esRin3D(f0) ? f0 : 'seis', LL = piezaDe(s, 'llantas').forma!, A = s.ajuste; this.haceR = (lod) => [ruedaRin(forma, LL, A.diamD, lod), A.diamT !== A.diamD ? ruedaRin(forma, LL, A.diamT, lod) : null]; this.nr = this.ligero ? 1 : 0; [wg, wt] = this.haceR(this.nr);
      if (tieneGLB(s.piezas.rines)) clonaGLB(s.piezas.rines, 'rines', '#fff')!.traverse((o) => { const m = o as Mesh; if (m.isMesh) { wg = m.geometry; wm = m.material as Material; } });
    }
    this.rx = F?.via ?? [TRACK_X, TRACK_X]; this.rz = F?.ejes ?? WHEEL_Z; this.ry = F?.radio ?? WHEEL_Y; this.rs = fab ? [1, 1] : [Math.min(1.12, (F?.ancho ?? 0.25) / 0.25), this.ry / WHEEL_Y];
    this.ruedas = new InstancedMesh(wg, wm, 4); this.ruedas.name = 'ruedas'; this.ruedas.instanceMatrix.setUsage(DynamicDrawUsage); this.ruedas.frustumCulled = false; this.root.add(this.ruedas); this.ruedasT = null;
    if (wt) { this.ruedas.count = 2; const t = (this.ruedasT = new InstancedMesh(wt, wm, 2)); t.name = 'ruedasT'; t.instanceMatrix.setUsage(DynamicDrawUsage); t.frustumCulled = false; this.root.add(t); } // dos medidas de rin: un dibujo por eje

    // freno: el disco gira con la rueda, el caliper se queda quieto
    const LL = piezaDe(s, 'llantas').forma!, rad = (d: number) => (fab ? radioRin(mod, LL, d) : radioForma(LL, d) * this.rs[1]); const kr = fab ? 0.96 : 0.89; this.aro = [rad(s.ajuste.diamD), rad(s.ajuste.diamT)]; this.rr = [rad(s.ajuste.diamD) * kr, rad(s.ajuste.diamT) * kr]; { const f0 = piezaDe(s, 'rines').forma!, f = esRin3D(f0) ? f0 : 'seis'; this.xf = fab ? [FONDO[mod.id] ?? 0, FONDO[mod.id] ?? 0] : [s.ajuste.diamD, s.ajuste.diamT].map((d) => fondoRin(f, radioForma(LL, d)) * this.rs[0] - 0.088); } this.disF = new InstancedMesh(discoFreno(piezaDe(s, 'frenos').forma!), this.matD, 4); this.disF.name = 'frenos'; this.pin = new InstancedMesh(caliper(), this.matC, 4); this.pin.name = 'calipers'; for (const q of [this.disF, this.pin]) { q.instanceMatrix.setUsage(DynamicDrawUsage); q.frustumCulled = false; this.root.add(q); }
    // calcomanías de suelo: sombra, neón y faros
    const flat = (tex: string, w: number, l: number, y: number, ro: number) => {
      const g = new PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); const m = glowMaterial(tex); this.own.push(m, g); m.onBeforeCompile = pegado(this.ras); m.customProgramCacheKey = () => `pegado${this.ras}`; this.calcas.push(m);
      const q = new Mesh(g, m); q.position.y = y; q.renderOrder = ro; this.root.add(q); return q;
    };
    this.shadow = flat('shadow', 2.9, 6.2, 0.018, 3); const sm = this.shadow.material as MeshBasicMaterial; sm.blending = 1; sm.color.set(0x120a18); sm.opacity = 0.66;
    this.pisa = flat('pisa', this.rx[0] / 0.6 * 2, ((this.rz[0] - this.rz[1]) / 0.68), 0.02, 3); this.pisa.position.z = (this.rz[0] + this.rz[1]) / 2; const pm2 = this.pisa.material as MeshBasicMaterial; pm2.blending = 1; pm2.color.set(0x060309); pm2.opacity = 0.85;
    this.glow = flat('under', 5, 7.8, 0.014, 2); (this.glow.material as MeshBasicMaterial).color.copy(new Color(piezaDe(s, 'neon').color!)); this.glow.visible = on; (this.glow.material as MeshBasicMaterial).opacity = 0.72;
    this.beam = flat('beam', 9, 17, 0.03, 2); this.beam.rotation.y = Math.PI; this.beam.position.z = 10.6; (this.beam.material as MeshBasicMaterial).color.set(piezaDe(s, 'tinteFocos').color!); (this.beam.material as MeshBasicMaterial).opacity = 0.4;
    const dm = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: 2 }); this.own.push(dm); this.disco = new InstancedMesh((discoG ??= discoGeo()), dm, 4); this.disco.name = 'disco'; this.disco.frustumCulled = false; this.disco.renderOrder = 2; this.disco.visible = false; this.disco.instanceMatrix.setUsage(DynamicDrawUsage); this.root.add(this.disco); this.caraR = [caraDe(wg, this.ry), caraDe(wt ?? wg, this.ry)];
    this.colors(); this.setNoche(this.noche); this.update(0, 0, 0, [false, false, false, false], 0, 0);
  }

  /** Abre la tapa del cofre: devuelve el recorte con su hueco para el motor. Quien lo abre, lo cierra antes de cambiar piezas. */
  cofre(): CofreAbierto | null { const m = this.cuerpo ?? (this.body.getObjectByName('carroceria') as Mesh | undefined); if (!m) return null; const c = new CofreAbierto([m], this.mod?.id, this.mod?.f.largo ?? 4.4); this.body.add(c.grupo); return c; }
  /** Nivel de detalle del cuerpo (0 = completo) y de las ruedas; `lujo` = ruedas completas aunque el teléfono vaya en ligero, para las tomas de cerca. Solo cambia qué índices se dibujan: no sube nada a la GPU. */
  detalle(n: number, lujo = false) { const nr = lujo ? 0 : n > 1 ? 2 : this.ligero ? 1 : n; if (this.haceR && this.nr !== nr) { const [a, b] = this.haceR(nr); this.ruedas.geometry = a; if (this.ruedasT && b) this.ruedasT.geometry = b; } this.nr = nr; this.cerca = n < 2; if (!this.mod || !this.cuerpo || n === this.nivel) return; this.nivel = n; this.cuerpo.geometry.setDrawRange(...this.mod.niveles[Math.min(n, this.mod.niveles.length - 1)]); for (const q of this.partes) q.malla.geometry.setDrawRange(...q.p.niveles[Math.min(n, q.p.niveles.length - 1)]); }

  /** 1 = noche (faros marcados), 0 = atardecer. */
  setNoche(n: number) { this.noche = n; this.beam.visible = n > 0.1; (this.beam.material as MeshBasicMaterial).opacity = 0.42 * n; }
  setFaros(on: boolean) { this.beam.visible = on && this.noche > 0.1; }
  /** Sombra larga del atardecer: se estira en contra del sol. */
  /** Sobre un piso plano y quieto (taller, meet) las calcas van casi al ras: más arriba tapan la base de la llanta y parece hundida. */
  private ras = false; private calcas: Material[] = [];
  alRas() { if (!this.ras) { this.ras = true; for (const m of this.calcas) { m.onBeforeCompile = pegado(true) as never; m.customProgramCacheKey = () => 'pegadotrue'; m.needsUpdate = true; } } this.shadow.position.y = 0.008; this.glow.position.y = 0.006; this.pisa.position.y = 0.011; }
  /** La sombra y el neón se quedan en el piso cuando el coche vuela: es lo que deja leer la altura. */
  apoya(alt: number, pitch: number, roll: number) {
    const a = Math.max(0, alt), k = 1 + a * 0.1; this.shadow.position.y = 0.05 - alt; this.pisa.position.y = 0.055 - alt; this.pisa.rotation.set(pitch, 0, roll); (this.pisa.material as MeshBasicMaterial).opacity = 0.85 * Math.max(0, 1 - a * 2.2); this.glow.position.y = 0.045 - alt; this.beam.position.y = 0.05 - alt; this.shadow.rotation.set(pitch, 0, roll); this.glow.rotation.set(pitch, 0, roll);
    this.shadow.scale.set(k, 1, this.largoS * k); this.glow.scale.set(k, 1, k); (this.shadow.material as MeshBasicMaterial).opacity = 0.66 / (1 + a * 0.35); (this.glow.material as MeshBasicMaterial).opacity = 0.72 / (1 + a * 0.6);
  }
  private largoS = 1;
  sombra(dx: number, dz: number, largo: number) { this.largoS = largo; this.shadow.scale.set(1, 1, largo); this.shadow.position.x = dx; this.shadow.position.z = dz; }

  private track(m: Mesh) { this.def.push({ mesh: m, base: (m.geometry.getAttribute('position').array as Float32Array).slice() }); }

  /** Aplica golpes nuevos moviendo vértices; con flatShading las normales salen solas. */
  syncDamage(d: Damage, soltar?: (o: Object3D, slot: Desprendible) => void) {
    if (d === this.ultDano && d.version === this.lastVersion) return;
    if (this.aplicados && (d !== this.ultDano || d.dents.length < this.aplicados)) this.repair();
    this.ultDano = d; this.lastVersion = d.version;
    for (; this.aplicados < d.dents.length; this.aplicados++) for (const m of this.def) this.cola.push([d.dents[this.aplicados], m]); if (!soltar) this.abolla(1e9);
    this.focos(d.focos);
    for (const s of d.sueltas) { const o = this.pieces[s]; if (o && o.visible) { if (soltar) soltar(o, s); o.visible = false; } }
  }
  /** Los golpes se marcan por partes en cuadros seguidos (menos de 0.1 s): deformar todo de una vez da un tirón. */
  private cola: [Dent, { mesh: Mesh; base: Float32Array }][] = [];
  abolla(tope = 9000) { let n = 0; while (this.cola.length && n < tope) { const [k, m] = this.cola.shift()!; n += m.base.length / 3; this.dent(k, m); } }
  private dent(k: Dent, { mesh, base }: { mesh: Mesh; base: Float32Array }) {
    {
      const P = mesh.geometry.getAttribute('position') as BufferAttribute, a = P.array as Float32Array, U = mesh.geometry.getAttribute('uvl') as BufferAttribute; let ch = false, i0 = 1e9, i1 = 0; const R2 = k.r * k.r;
      for (let i = 0; i < a.length; i += 3) {
        const x = base[i], y = base[i + 1], z = base[i + 2], qx = x - k.x, qy = (y - k.y) * 0.8, qz = z - k.z, q2 = (qx * qx + qy * qy + qz * qz) / R2; if (q2 >= 1) continue;
        const w = (1 - q2) ** 1.4, h = hash3(x, y, z), n = hash3(z, x, y) - 0.5, m = k.depth * w * (0.55 + 0.9 * h); ch = true; if (i < i0) i0 = i; i1 = i;
        let nx = a[i] + k.dx * m + n * k.depth * w * 0.35, ny = a[i + 1] + k.dy * m + (h - 0.5) * k.depth * w * 0.5, nz = a[i + 2] + k.dz * m + n * k.depth * w * 0.3;
        if (k.dz < -0.5 && y > 0.62 && z > 0.8) ny += m * 0.75 * h; // el cofre se levanta y se arruga
        const ex = nx - x, ey = ny - y, ez = nz - z, l = Math.hypot(ex, ey, ez), M = 0.4; if (l > M) { nx = x + (ex / l) * M; ny = y + (ey / l) * M; nz = z + (ez / l) * M; }
        a[i] = nx; a[i + 1] = ny; a[i + 2] = nz;
        if (U) U.setW(i / 3, Math.min(1, U.getW(i / 3) + w * Math.min(1, k.depth * 5)));
      }
      if (ch) { const v0 = i0 / 3, nv = (i1 - i0) / 3 + 1; P.addUpdateRange(i0, nv * 3); P.needsUpdate = true; if (U) { U.addUpdateRange(v0 * U.itemSize, nv * U.itemSize); U.needsUpdate = true; } }
    }
  }
  private focos(b: boolean[]) {
    this.mu.uFoco.value.set(b[0] ? 0 : 1, b[1] ? 0 : 1, b[2] ? 0 : 1, b[3] ? 0 : 1);
    const base = this.def.find((d) => d.mesh === this.lights)!.base, g = this.lights.geometry, P = g.getAttribute('position'), C = g.getAttribute('color') as BufferAttribute, c = C.array as Float32Array;
    for (let i = 0; i < P.count; i++) {
      const y = base[i * 3 + 1], z = P.getZ(i), left = P.getX(i) > 0, k = y < 0.3 || this.mod ? 1 : b[(z > 0 ? 0 : 2) + (left ? 0 : 1)] ? 0.04 : 1;
      c[i * 3] = this.lightCol[i * 3] * k; c[i * 3 + 1] = this.lightCol[i * 3 + 1] * k; c[i * 3 + 2] = this.lightCol[i * 3 + 2] * k;
    }
    C.needsUpdate = true;
    (this.beam.material as MeshBasicMaterial).opacity = 0.42 * this.noche * (b[0] && b[1] ? 0 : b[0] || b[1] ? 0.55 : 1);
  }
  repair() {
    this.cola = [];
    for (const { mesh, base } of this.def) {
      for (const n of ['position', 'uvl']) (mesh.geometry.getAttribute(n) as BufferAttribute | undefined)?.clearUpdateRanges();
      (mesh.geometry.getAttribute('position').array as Float32Array).set(base); mesh.geometry.getAttribute('position').needsUpdate = true;
      const U = mesh.geometry.getAttribute('uvl') as BufferAttribute; if (U) { for (let i = 0; i < U.count; i++) U.setW(i, 0); U.needsUpdate = true; }
    }
    for (const o of Object.values(this.pieces)) if (o) o.visible = true;
    this.aplicados = 0;
  }

  /** steer en rad, v en m/s, tires = ponchada por rueda. */
  update(dt: number, v: number, steer: number, flat: boolean[], roll: number, pitch: number, heave = 0, eje?: { roll: number; pitch: number; y: number; cae: number[] }) {
    const wr = v / this.ry; this.rot = (this.rot + Math.max(-GIRO_MAX, Math.min(GIRO_MAX, wr)) * dt) % (Math.PI * 200);
    const bo = Math.max(0, Math.min(0.82, (Math.abs(wr) - 24) * 0.022)), dm = this.disco.material as MeshLambertMaterial; this.disco.visible = bo > 0.02 && this.cerca; dm.opacity = bo;
    this.u.uPon.value.set(flat[0] ? 1 : 0, flat[1] ? 1 : 0, flat[2] ? 1 : 0, flat[3] ? 1 : 0); const cae = [this.ry - this.aro[0], this.ry - this.aro[1]]; this.disF.visible = this.pin.visible = this.cerca; for (let i = 0; i < 4; i++) {
      const f = flat[i], d = i < 2 ? 0 : 1, izq = i % 2 === 0; E.set(0, (izq ? 0 : Math.PI) + (d ? 0 : steer), 0); Q.setFromEuler(E); if (this.camber) { E.set(0, 0, (izq ? 1 : -1) * this.camber); QC.setFromEuler(E); Q.premultiply(QC); } E.set((izq ? 1 : -1) * this.rot + (f ? Math.sin(this.rot * 2) * 0.05 : 0), 0, 0); M1.makeRotationFromEuler(E); // el giro va primero, la dirección después
      V.set((izq ? 1 : -1) * (this.rx[d] + this.off[d]), (f ? this.aro[d] + Math.abs(Math.sin(this.rot * 3)) * 0.008 : this.ry) + (eje ? eje.cae[i] : 0), this.rz[d]); if (eje) { E.set(eje.pitch, 0, eje.roll); QC.setFromEuler(E); V.applyQuaternion(QC); V.y += eje.y; Q.premultiply(QC); } M0.makeScale(this.rs[0], this.rs[1], this.rs[1]); M1.multiply(M0); M0.makeRotationFromQuaternion(Q); M0.multiply(M1).setPosition(V); if (this.ruedasT && d) this.ruedasT.setMatrixAt(i - 2, M0); else this.ruedas.setMatrixAt(i, M0);
      if (this.disF.visible) { const rr = this.rr[d]; M0.makeRotationFromQuaternion(Q).setPosition(V); M2.makeTranslation(this.xf[d], 0, 0); M0.multiply(M2); M1.makeRotationX((izq ? 1 : -1) * this.rot); M2.makeScale(1, rr, rr); M1.multiply(M2); M1.premultiply(M0); this.disF.setMatrixAt(i, M1); M2.makeScale(1, rr, izq ? rr : -rr); M0.multiply(M2); this.pin.setMatrixAt(i, M0); }
      if (this.disco.visible) { const [cx, cr] = this.caraR[d]; M1.makeScale(1, cr, cr); M1.setPosition(cx * this.rs[0], 0, 0); M0.makeRotationFromQuaternion(Q).setPosition(V).multiply(M1); this.disco.setMatrixAt(i, M0); }
    }
    if (this.cerca) this.disF.instanceMatrix.needsUpdate = this.pin.instanceMatrix.needsUpdate = true; this.ruedas.instanceMatrix.needsUpdate = true; if (this.disco.visible) this.disco.instanceMatrix.needsUpdate = true; if (this.ruedasT) this.ruedasT.instanceMatrix.needsUpdate = true;
    const sink = (cae[0] + cae[1]) * 0.5 / 1.6, hunde = (((flat[0] ? 1 : 0) + (flat[1] ? 1 : 0)) * cae[0] + ((flat[2] ? 1 : 0) + (flat[3] ? 1 : 0)) * cae[1]) / 4, r = ((flat[1] ? 1 : 0) + (flat[3] ? 1 : 0) - (flat[0] ? 1 : 0) - (flat[2] ? 1 : 0)) * sink, p = ((flat[0] ? 1 : 0) + (flat[1] ? 1 : 0) - (flat[2] ? 1 : 0) - (flat[3] ? 1 : 0)) * sink * 0.5;
    this.body.rotation.z = roll + r; this.body.rotation.x = pitch + p; this.body.position.y = heave - this.baja - hunde;
  }
  /** Coche translúcido para el fantasma: sin sombra, faros ni choque. */
  /** Bocas del escape en el marco de la carrocería. */
  get bocas(): Boca[] { const E = this.partes.find((x) => x.p.bocas)?.p.bocas; if (this.mod) return (E ?? ESCAPES[this.mod.id]).map(([x, y, z, r, giro]) => ({ x, y, z, r, giro })); const d = BOCAS[piezaDe(this.setup, 'escape').forma!] ?? BOCAS.simple; return d; }
  get colorPintura() { return this.u.uPaint.value; }
  fantasma() {
    for (const m of [this.mat, this.matM, this.matR, this.matF, this.matD, this.matC, this.glassMat]) { m.transparent = true; m.opacity = 0.34; m.depthWrite = false; }
    const l = this.lights.material as MeshBasicMaterial; l.transparent = true; l.opacity = 0.5; this.shadow.visible = this.pisa.visible = this.beam.visible = false; (this.glow.material as MeshBasicMaterial).opacity = 0.4;
  }
  freno(on: boolean) { const v = on ? 2.4 : 1; if (this.mu.uFreno.value === v) return; this.mu.uFreno.value = v; if (!this.mod) (this.lights.material as MeshBasicMaterial).color.setScalar(on ? 1.25 : 1); }

  dispose() { this.calcas = [];
    this.body.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.geometry.dispose(); }); this.own.forEach((o) => o.dispose()); this.own = [];
    this.body.clear(); this.root.clear(); this.root.add(this.body); this.cuerpo = null; this.mod = undefined; this.def = []; this.pieces = {}; this.anclas = {}; this.aplicados = 0; this.lastVersion = -1;
  }
}
