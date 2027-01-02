import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3, type BufferGeometry } from 'three';
import { MeshBuilder, L as CAPA, type RGB } from '../game/meshbuilder';

/** Letrero de curva: dónde está su base, hacia dónde mira y hacia qué lado manda. `muro`: atornillado a la pared, sin patas. */
export interface Letrero { x: number; y: number; z: number; yaw: number; dir: 1 | -1; t: number; muro?: boolean }
interface Tirado { i: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; eje: Vector3; a: number; w: number; piso: number; quieto: boolean }

const AN = 256, AL = 176, CUADROS = 4, W = 2.3, H = 1.58;
/** Tira de cuatro cuadros: tres con la luz corriendo de un galón al siguiente y uno apagado y tronado. */
function dibuja() {
  const c = document.createElement('canvas'); c.width = AN * CUADROS; c.height = AL; const x = c.getContext('2d')!;
  for (let f = 0; f < CUADROS; f++) {
    const roto = f === 3, X = f * AN; x.save(); x.translate(X, 0); x.beginPath(); x.rect(0, 0, AN, AL); x.clip(); const g = x.createLinearGradient(0, 0, 0, AL); g.addColorStop(0, '#251a10'); g.addColorStop(1, '#100a12'); x.fillStyle = g; x.fillRect(0, 0, AN, AL); x.lineJoin = x.lineCap = 'round';
    const traza = (u: number, k: number) => { x.beginPath(); x.moveTo(u - 26, 88 - 48 * k); x.lineTo(u + 18, 88); x.lineTo(u - 26, 88 + 48 * k); };
    // marco de neón
    const marco = () => { x.beginPath(); x.roundRect(12, 12, AN - 24, AL - 24, 18); }; for (const [w, col, bl] of roto ? [[5, '#4a3a2c', 0]] as const : [[9, 'rgba(255,120,20,.55)', 16], [4.5, '#ffb347', 0]] as const) { marco(); x.shadowBlur = bl; x.shadowColor = '#ff7a14'; x.strokeStyle = col; x.lineWidth = w; x.stroke(); } x.shadowBlur = 0;
    for (let i = 0; i < 3; i++) { const u = 66 + i * 64, on = i === f; if (roto) { traza(u, 1); x.strokeStyle = '#1b1210'; x.lineWidth = 26; x.stroke(); x.strokeStyle = i === 1 ? '#8a6a2a' : '#55452f'; x.lineWidth = 15; x.stroke(); continue; }
      traza(u, 1); x.shadowBlur = on ? 26 : 12; x.shadowColor = '#ff8a14'; x.strokeStyle = on ? '#ff8a1c' : '#a34f10'; x.lineWidth = 30; x.stroke(); x.shadowBlur = 0; traza(u, 1); x.strokeStyle = on ? '#ffd21f' : '#e59a12'; x.lineWidth = 19; x.stroke(); traza(u, 1); x.strokeStyle = on ? '#fffbd6' : '#ffd75a'; x.lineWidth = on ? 9 : 5; x.stroke(); }
    if (roto) { x.strokeStyle = 'rgba(235,225,210,.65)'; x.lineWidth = 1.6; for (const [a, b] of [[104, 70], [188, 118]]) for (let k = 0; k < 9; k++) { const q = k * 0.7 + a, r = 26 + ((k * 37) % 50); x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(q) * r * 0.5 + 4, b + Math.sin(q) * r * 0.5); x.lineTo(a + Math.cos(q) * r, b + Math.sin(q) * r); x.stroke(); } }
    x.restore();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.repeat.set(1 / CUADROS, 1); t.anisotropy = 4; return t;
}
function resplandor() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d')!; x.scale(1, 0.5); const g = x.createRadialGradient(64, 64, 6, 64, 64, 63); g.addColorStop(0, 'rgba(255,170,60,.75)'); g.addColorStop(0.45, 'rgba(255,120,20,.24)'); g.addColorStop(1, 'rgba(255,100,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; }

/** Letreros de neón de las curvas. Solo dibujo: están pegados al muro, así que tumbarlos no cambia el choque ni los tiempos. */
export class Flechas {
  group = new Group(); rotos = new Map<number, Tirado>(); private cuerpo: InstancedMesh; private patas: InstancedMesh; private cara: InstancedMesh; private caraRota: InstancedMesh; private halo: InstancedMesh; private tex = dibuja(); private texR: CanvasTexture; private texH = resplandor(); private mats: MeshBasicMaterial[]; private t = 0; private hx = 1e9; private hz = 0; private cerca: number[] = [];
  private M = new Matrix4(); private N = new Matrix4(); private q = new Quaternion(); private up = new Vector3(0, 1, 0); private p = new Vector3(); private s = new Vector3();
  constructor(private L: Letrero[], luz: number, private vista = 170) {
    this.tex.offset.x = 0; this.texR = this.tex.clone(); this.texR.offset.x = 3 / CUADROS; const K: RGB = [0.13, 0.11, 0.17], F: RGB = [0.3, 0.27, 0.36], n = Math.max(1, L.length), b = new MeshBuilder(), c = new MeshBuilder();
    b.box(0, 0, -0.06, W + 0.16, H + 0.16, 0.12, K); for (const s of [1, -1]) { b.box(0, s * (H / 2 + 0.05), 0.02, W + 0.2, 0.09, 0.14, F); b.box(s * (W / 2 + 0.05), 0, 0.02, 0.09, H + 0.1, 0.14, F); } b.box(0.5, -0.1, -0.16, 0.5, 0.4, 0.14, F); b.box(-0.5, 0.25, -0.16, 0.9, 0.1, 0.1, F);
    for (const s of [0.72, -0.72]) { c.box(s, -1.24, -0.1, 0.12, 1.0, 0.12, F); c.box(s, -1.7, -0.06, 0.34, 0.1, 0.5, [0.95, 0.7, 0.16], CAPA.HAZARD); c.bar([s, -0.7, -0.14], [s, -1.66, -0.62], 0.08, K); }
    const pinta = (m: MeshBuilder): BufferGeometry => { m.bake((_a, _b, _c, nx, ny, nz, o) => { o[0] = o[1] = o[2] = luz * (0.72 + 0.24 * ny + 0.1 * nx + 0.08 * nz); }); return m.geometry(); };
    const mc = new MeshBasicMaterial({ vertexColors: true }), mf = new MeshBasicMaterial({ map: this.tex, side: DoubleSide }), mr = new MeshBasicMaterial({ map: this.texR, side: DoubleSide, color: new Color(luz, luz, luz) }), mh = new MeshBasicMaterial({ map: this.texH, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }); this.mats = [mc, mf, mr, mh];
    const plano = new PlaneGeometry(W, H); plano.translate(0, 0, 0.065); const h = new PlaneGeometry(W * 2.1, H * 2.2); h.translate(0, 0, 0.12); const mk = (g: BufferGeometry, m: MeshBasicMaterial, k = n) => { const i = new InstancedMesh(g, m, k); i.count = 0; i.frustumCulled = false; this.group.add(i); return i; };
    this.cuerpo = mk(pinta(b), mc); this.patas = mk(pinta(c), mc); this.cara = mk(plano, mf); this.caraRota = mk(plano, mr); this.halo = mk(h, mh); this.halo.renderOrder = 3;
  }
  private matriz(i: number) { const l = this.L[i], r = this.rotos.get(i), c = (l.muro ? 0 : 1.79) * l.t; this.q.setFromAxisAngle(this.up, l.yaw); this.M.compose(this.p.set(l.x, l.y + c, l.z), this.q, this.s.set(l.t, l.t, l.t)); if (r) { this.M.setPosition(0, 0, 0); this.N.makeRotationAxis(r.eje, r.a); this.M.premultiply(this.N); this.M.setPosition(r.x, r.y, r.z); } return this.M; }
  private llena() {
    let a = 0, v = 0, r = 0, p = 0; for (const i of this.cerca) { const m = this.matriz(i), l = this.L[i], rt = this.rotos.has(i); this.cuerpo.setMatrixAt(a++, m); if (!l.muro) this.patas.setMatrixAt(p++, m); if (l.dir < 0) m.multiply(this.N.makeScale(-1, 1, 1)); if (rt) this.caraRota.setMatrixAt(r++, m); else { this.cara.setMatrixAt(v, m); this.halo.setMatrixAt(v++, m); } }
    for (const [m, n] of [[this.cuerpo, a], [this.patas, p], [this.cara, v], [this.halo, v], [this.caraRota, r]] as const) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  }
  /** Deja todos de pie otra vez. */
  restaura() { this.rotos.clear(); this.hx = 1e9; }
  /** ¿Algún letrero de pie queda dentro de la caja del coche? Lo tumba y devuelve dónde. Despacio aguantan. */
  golpea(x: number, y: number, z: number, yaw: number, vx: number, vz: number): { x: number; y: number; z: number } | null {
    const v = Math.hypot(vx, vz); if (v < 7) return null; const sn = Math.sin(yaw), cs = Math.cos(yaw);
    for (const i of this.cerca) { const l = this.L[i]; if (this.rotos.has(i) || Math.abs(l.y - y) > 2.6) continue; const dx = l.x - x, dz = l.z - z, f = dx * sn + dz * cs, r = dx * cs - dz * sn; if (Math.abs(f) > 2.7 || Math.abs(r) > 1.5) continue; const c = (l.muro ? 0 : 1.79) * l.t, k = Math.min(1, v / 40); this.rotos.set(i, { i, x: l.x, y: l.y + c, z: l.z, vx: vx * (0.45 + Math.random() * 0.3), vy: 2.5 + k * 5, vz: vz * (0.45 + Math.random() * 0.3), eje: new Vector3(vz / v, (Math.random() - 0.5) * 0.9, -vx / v).normalize(), a: 0, w: 3 + k * 8, piso: l.y - (l.muro ? 1.05 : 0) + 0.12, quieto: false }); return { x: l.x, y: l.y + c, z: l.z }; }
    return null;
  }
  update(dt: number, x: number, z: number, suelo: (x: number, z: number, y: number) => number) {
    this.t += dt; const f = Math.floor(this.t * 5) % 3; this.tex.offset.x = f / CUADROS; let mov = false;
    for (const r of this.rotos.values()) { if (r.quieto || dt <= 0) continue; mov = true; r.vy -= 15 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.a += r.w * dt; const p = suelo(r.x, r.z, r.y) + 0.14 + Math.abs(Math.cos(r.a)) * 0.55; if (r.y < p) { r.y = p; r.vy = r.vy < -1.5 ? -r.vy * 0.3 : 0; const k = Math.exp(-3.6 * dt); r.vx *= k; r.vz *= k; r.w *= Math.exp(-2 * dt); const meta = Math.round((r.a - 1.5708) / Math.PI) * Math.PI + 1.5708; if (Math.hypot(r.vx, r.vz) < 3) { r.w = 0; r.a += (meta - r.a) * (1 - Math.exp(-8 * dt)); if (Math.abs(meta - r.a) < 0.01 && Math.hypot(r.vx, r.vz) < 0.15) r.quieto = true; } } }
    if (Math.hypot(x - this.hx, z - this.hz) > 12) { this.hx = x; this.hz = z; this.cerca = []; for (let i = 0; i < this.L.length; i++) { const l = this.L[i]; if (Math.hypot(l.x - x, l.z - z) < this.vista) this.cerca.push(i); } mov = true; } if (mov) this.llena();
  }
  get cuantos() { return this.L.length; }
  dispose() { for (const m of this.group.children as InstancedMesh[]) { m.geometry.dispose(); m.dispose(); } for (const m of this.mats) m.dispose(); this.tex.dispose(); this.texR.dispose(); this.texH.dispose(); }
}
