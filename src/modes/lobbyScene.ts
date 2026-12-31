import { Color, Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Raycaster, ShaderMaterial, Vector2, Vector3, Camera } from 'three';
import { L, MeshBuilder, RGB, V3, hex, mix, mul } from '../game/meshbuilder';
import { env, glowMaterial, groundMaterial, haloMaterial, worldMaterial } from '../game/materials';
import { mulberry32, pick, range } from '../game/rng';
import { CarModel } from '../car/carModel';
import type { Setup } from '../tuning/setup';
import { Luces } from '../track/bakedLights';
import { halo } from '../track/facade';
import { Cielo, Mar } from '../track/sky';

export interface AutoMeet { nombre: string; setup: Setup; bot: boolean; yo?: boolean }
export const PASO_FILA = 3.55;
const HOR = hex(0x9d928c), HOR2 = hex(0x86807f);

/** Persona sencilla: piernas, torso, brazos, cabeza sin rostro y pelo. */
function persona(b: MeshBuilder, x: number, z: number, yaw: number, r: () => number, pose: number) {
  const piel = pick(r, [hex(0xd9a27e), hex(0xb57a56), hex(0x8a5a3e), hex(0xe6b896)]), ropa = pick(r, [hex(0xa03a42), hex(0x3a5f92), hex(0x4a4a56), hex(0x6a4a34), hex(0xb0788a), hex(0x3a7a5a), hex(0xcfc8c0)]), jean = pick(r, [hex(0x2f3f60), hex(0x23242f), hex(0x3f4a5c)]), pelo = pick(r, [hex(0x33221a), hex(0x1c1820), hex(0x6a4326)]), h = range(r, 0.95, 1.04);
  b.place(x, 0.02, z, yaw, h); for (const s of [1, -1]) { b.box(s * 0.1, 0.42, pose === 1 ? s * 0.05 : 0, 0.16, 0.84, 0.18, jean, 0, { taper: -0.08 }); b.box(s * 0.1, 0.04, 0.05, 0.13, 0.08, 0.28, hex(0xd9d4d0)); }
  b.box(0, 1.14, 0, 0.4, 0.62, 0.24, ropa, 0, { taper: -0.14 }); b.box(0, 1.5, 0, 0.13, 0.12, 0.13, piel); b.blob(0, 1.68, 0.01, 0.125, 0.16, 0.14, piel, 2, 0.04); b.blob(0, 1.75, -0.03, 0.145, 0.12, 0.155, pelo, 5, 0.08);
  for (const s of [1, -1]) { const S: V3 = [s * 0.27, 1.4, 0]; if (pose === 0) { b.bar(S, [s * 0.3, 1.1, 0.02], 0.13, ropa); b.bar([s * 0.3, 1.1, 0.02], [s * 0.29, 0.82, 0.08], 0.1, piel); } else if (pose === 1) { b.bar(S, [s * 0.32, 1.13, 0.06], 0.13, ropa); b.bar([s * 0.32, 1.13, 0.06], [-s * 0.1, 1.17, 0.2], 0.11, piel); } else { b.bar(S, [s * 0.33, 1.13, 0.05], 0.13, ropa); b.bar([s * 0.33, 1.13, 0.05], [s * 0.24, 1.3, 0.3], 0.1, piel); } }
  b.reset();
}

export class LobbyScene {
  group = new Group(); autos: { m: CarModel; d: AutoMeet; x: number }[] = []; private mar: Mar; private mats: ShaderMaterial[] = []; private ray = new Raycaster(); luces: Luces;
  constructor(lista: AutoMeet[]) {
    env.uFogA.value.set(0.17, 0.15, 0.34); env.uFogB.value.set(0.24, 0.24, 0.46); env.uFog.value.set(70, 640, 0.85); env.uSun.value.set(-0.08, 0.3, -1).normalize();
    const cielo = new Cielo('puerto', new Vector3(0, 0, 1)); this.mar = new Mar('noche', -1.9); this.group.add(cielo, this.mar); this.mar.sigue(0, 0);
    const luz = (this.luces = new Luces((nx, ny, nz, _y, o) => { const u = ny * 0.5 + 0.5, m = Math.max(0, nx * 0.4 + ny * 0.45 - nz * 0.75); o[0] = 0.17 + 0.07 * u + 0.1 * m; o[1] = 0.15 + 0.08 * u + 0.13 * m; o[2] = 0.23 + 0.14 * u + 0.24 * m; }));
    const w = new MeshBuilder(), g = new MeshBuilder(), h = new MeshBuilder(), r = mulberry32(99), N = lista.length, X0 = 16, X1 = -N * PASO_FILA - 46;
    // piso y cajones
    for (let x = X1; x < X0 + 14; x += 2.4) for (let z = -5.2; z < 30; z += 2.4) g.quad([x, 0, z + 2.4], [x + 2.4, 0, z + 2.4], [x + 2.4, 0, z], [x, 0, z], hex(0x565058));
    for (let i = -1; i <= N + 6; i++) { const x = -i * PASO_FILA + 1.45, a = -0.36, l = 5.6, dx = Math.sin(a) * l, dz = Math.cos(a) * l; w.quad([x + dx - 0.09, 0.03, -2.9 + dz], [x + dx + 0.09, 0.03, -2.9 + dz], [x + 0.09, 0.03, -2.9], [x - 0.09, 0.03, -2.9], hex(0xc9c0c0)); }
    // muro del malecón
    for (let x = X1; x < X0 + 12; x += 3.4) { const t = 0.9 + r() * 0.2, c = mul(HOR, t); w.box(x + 1.7, 0.46, -5.3, 3.3, 0.92, 0.5, c, L.CONCRETE, { scale: 3, taper: 0.0 }); w.box(x + 1.7, -0.9, -5.7, 3.4, 2.2, 0.5, HOR2, L.CONCRETE, { scale: 3 }); }
    for (let x = X1; x < X0 + 12; x += 2.4) w.box(x + 1.2, 0.07, -4.5, 2.4, 0.14, 1.1, hex(0x7d7480), L.CONCRETE, { scale: 3 });
    // puente: tablero sobre la fila con curva al fondo
    const tab = (x: number, off: number): [number, number] => { const q = Math.max(0, -x - 34); return [x + off * 0, -5.2 + off - q * q * 0.0075]; }, sec: [number, number][] = [[-5.4, 8.9], [-4.6, 7.7], [-3.1, 7.6], [-3.1, 8.2], [3.1, 8.2], [3.1, 7.6], [4.6, 7.7], [5.4, 8.9], [5.4, 10.1], [5.1, 10.1]];
    for (let x = 26; x > -128; x -= 5) for (let k = 0; k < sec.length - 1; k++) { const P = (X: number, q: [number, number]): V3 => { const [px, pz] = tab(X, q[0]); return [px, q[1], pz]; }, a = P(x, sec[k]), b = P(x - 5, sec[k]), c = P(x - 5, sec[k + 1]), d = P(x, sec[k + 1]); w.quad(b, a, d, c, k > 6 ? HOR : HOR2, L.CONCRETE, 1.2, 0.5, x / 4, k); }
    for (let x = 26; x > -128; x -= 5) { const p = (X: number, y: number): V3 => { const [a, b] = tab(X, 5.25); return [a, y, b]; }; w.bar(p(x, 11.1), p(x - 5, 11.1), 0.1, hex(0x6a6270)); w.bar(p(x, 10.65), p(x - 5, 10.65), 0.07, hex(0x6a6270)); for (const o of [0, 2.5]) w.bar(p(x - o, 10), p(x - o, 11.1), 0.09, hex(0x6a6270)); }
    const pil = [-3.5, -19.5, -35.5, -51.5, -68, -86, -104]; for (const x of pil) { const [, z] = tab(x, 0), c = HOR; w.box(x, 3.0, z - 1.5, 2.3, 7.2, 1.9, c, L.CONCRETE, { scale: 4 }); w.box(x, 6.95, z - 0.4, 2.5, 1.15, 8.6, c, L.CONCRETE, { scale: 4 }); w.quad([x - 1.25, 6.38, z + 3.9], [x - 1.15, 5.4, z - 0.4], [x + 1.15, 5.4, z - 0.4], [x + 1.25, 6.38, z + 3.9], mul(c, 0.9), L.CONCRETE); for (const s of [1, -1]) w.tri(s > 0 ? [x + 1.2, 5.4, z - 0.4] : [x - 1.2, 6.38, z + 3.9], s > 0 ? [x + 1.24, 6.38, z - 0.4] : [x - 1.24, 6.38, z - 0.4], s > 0 ? [x + 1.2, 6.38, z + 3.9] : [x - 1.2, 5.4, z - 0.4], c); luz.pon(x + 1.5, 4.4, z + 3.2, [1, 0.72, 0.42], 1.15, 11); luz.pon(x - 2.6, 4.4, z + 1.5, [1, 0.72, 0.42], 0.8, 8); }
    // segundo ramal a la izquierda
    for (let k = 0; k < 16; k++) { const P = (t: number, o: number, y: number): V3 => { const a = 0.15 + t * 0.075, R = 74; return [-30 - Math.sin(a) * (R + o), y, 78 - Math.cos(a) * (R + o)]; }; for (const [o0, y0, o1, y1] of [[-5, 11, -5, 9.4], [-5, 9.4, -3, 8.4], [-3, 8.4, 3, 8.4], [3, 8.4, 5, 9.4], [5, 9.4, 5, 11]]) { w.quad(P(k, o0, y0), P(k + 1, o0, y0), P(k + 1, o1, y1), P(k, o1, y1), HOR2, L.CONCRETE, 1.4, 0.5, k, 0); w.quad(P(k + 1, o0, y0), P(k, o0, y0), P(k, o1, y1), P(k + 1, o1, y1), HOR2, L.CONCRETE, 1.4, 0.5, k, 0); } if (k % 4 === 1) { const p = P(k, 0, 0); w.box(p[0], 4, p[2], 2.4, 9, 2.4, HOR2, L.CONCRETE, { scale: 4 }); w.box(p[0], 8, p[2], 6, 1.2, 3, HOR2, L.CONCRETE, { scale: 4 }); } }
    // luminarias altas
    for (const x of [-26, -47, -72]) { const [, z] = tab(x, 5.2); w.bar([x, 10, z], [x, 16, z], 0.2, hex(0x5a5264)); w.bar([x, 16, z], [x + 2, 16.5, z + 0.6], 0.14, hex(0x5a5264)); w.box(x + 2.4, 16.5, z + 0.7, 0.9, 0.14, 0.4, [1, 0.88, 0.55], L.EMIS); halo(h, x + 2.4, 16.4, z + 0.8, 1.8, [0.6, 0.42, 0.2]); }
    // focos colgantes entre pilares
    const foco = (p: V3) => { w.cyl(p[0], p[1] - 0.12, p[2], 0.045, 0.045, 0.13, 5, hex(0x2a2530)); w.blob(p[0], p[1] - 0.25, p[2], 0.115, 0.14, 0.115, [1, 0.93, 0.66], 1, 0.02); const n = w.u.length; for (let k = n - 20 * 3 * 4 + 2; k < n; k += 4) w.u.a[k] = L.EMIS; halo(h, p[0], p[1] - 0.25, p[2] + 0.02, 0.75, [0.62, 0.44, 0.2]); };
    const guir = (a: V3, b: V3, n: number, f: number) => { let p = a; for (let k = 1; k <= n; k++) { const t = k / n, q: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * f, a[2] + (b[2] - a[2]) * t]; w.bar(p, q, 0.05, hex(0x231d28), 0, 0.05, 3); if (k < n) { foco(q); if (k % 2) luz.pon(q[0], q[1] - 0.4, q[2] + 0.4, [1, 0.76, 0.44], 0.55, 7.5); } p = q; } };
    guir([13, 6.4, -4.3], [pil[0] + 1.2, 5.6, -5.6], 9, 0.9); for (let i = 0; i < 5; i++) guir([pil[i] - 1.2, 5.6, tab(pil[i], 0)[1] - 0.5], [pil[i + 1] + 1.2, 5.6, tab(pil[i + 1], 0)[1] - 0.5], 11, 1.05);
    // puerto al fondo: muelle, contenedores, grúas, ciudad y puente colgante
    const F = new MeshBuilder(), K = hex(0x2c2a48), punto = (x: number, y: number, z: number, c: RGB, s = 0.8) => { F.box(x, y, z, s, s, s, c, L.EMIS); halo(h, x, y, z + 1, s * 4.5, mul(c, 0.5)); };
    F.box(-120, -0.6, -118, 190, 3.2, 26, hex(0x393450)); F.box(-120, 2.4, -124, 180, 3, 16, hex(0x2e2b46)); for (let i = 0; i < 46; i++) { const x = -205 + r() * 172; for (let k = 0; k < 1 + r() * 3.2; k++) F.box(x, 2.2 + k * 2.5, -109 - r() * 5, 6, 2.4, 2.6, mul(pick(r, [hex(0xa8402e), hex(0x2c5f8a), hex(0x3a7a5a), hex(0xb07a2c), hex(0x8a8a96)]), 0.62)); }
    for (let i = 0; i < 26; i++) { const x = -330 + r() * 250, z = -170 - r() * 60, wd = 9 + r() * 12, hh = 10 + r() * 26; F.box(x, hh / 2, z, wd, hh, 9, mul(K, 0.8 + r() * 0.5)); for (let y = 4; y < hh - 2; y += 3.6) for (let q = -2; q <= 2; q++) if (r() < 0.4) F.quad([x + q * wd * 0.18 - 0.8, y, z + 4.6], [x + q * wd * 0.18 + 0.8, y, z + 4.6], [x + q * wd * 0.18 + 0.8, y + 1.6, z + 4.6], [x + q * wd * 0.18 - 0.8, y + 1.6, z + 4.6], [0.95, 0.8, 0.5], L.EMIS); }
    for (let i = 0; i < 9; i++) punto(-200 + i * 21 + r() * 8, 11 + r() * 3, -104, [1, 0.86, 0.6], 0.7);
    const grua = (x: number, z: number, s: number, c: RGB) => { const B = (a: V3, b: V3, q = 1.1) => F.bar([x + a[0] * s, a[1] * s, z + a[2] * s], [x + b[0] * s, b[1] * s, z + b[2] * s], q * s, c); for (const X of [-5, 5]) for (const Z of [-4, 4]) B([X, 0, Z], [X, 22, Z]); for (const Z of [-4, 4]) { B([-5, 12, Z], [5, 12, Z]); B([-5, 22, Z], [5, 22, Z]); B([-5, 0, Z], [5, 12, Z], 0.7); } for (const X of [-5, 5]) B([X, 22, -4], [X, 22, 4]); B([-13, 23, 0], [6, 23, 0], 1.6); B([5, 23, 0], [17, 41, 0], 1.6); B([0, 23, 0], [2, 33, 0]); B([2, 33, 0], [15, 38, 0], 0.4); B([2, 33, 0], [-12, 23.5, 0], 0.4); punto(x + 17 * s, 41.6 * s, z, [1, 0.25, 0.2], 0.5); };
    grua(-58, -104, 0.95, hex(0x8f3f3c)); grua(-18, -150, 0.95, hex(0x55426a)); grua(12, -215, 0.8, hex(0x463c62));
    { const z = -330, C2 = hex(0x3d3b66); F.box(20, -0.6, -205, 90, 3, 14, hex(0x2c2a48)); for (let i = 0; i < 9; i++) punto(-20 + i * 11, 3.4, -198, [1, 0.8, 0.5], 0.7); for (const x of [-5, 65]) { for (const s of [-5, 5]) { F.box(x + s, 28, z, 3.4, 58, 4, C2); } for (const y of [16, 34, 54]) F.box(x, y, z, 12, 2.6, 3, C2); punto(x - 5, 58.5, z, [1, 0.25, 0.2], 0.9); punto(x + 5, 58.5, z, [1, 0.25, 0.2], 0.9); } for (let x = -80; x < 150; x += 10) { const y = 14 + Math.sin(((x + 80) / 230) * Math.PI) * 5; F.box(x + 5, y, z, 10.4, 2, 5, C2); const cab = (X: number) => { const d = Math.min(Math.abs(X + 5), Math.abs(X - 65)) / 35; return 17 + 39 * Math.min(1, (1 - Math.min(1, d)) ** 2 + (d > 1 ? 0 : 0)); }; F.bar([x, cab(x), z], [x + 10, cab(x + 10), z], 0.8, C2); F.bar([x, y, z], [x, cab(x), z], 0.4, C2); if (x % 30 === 10) punto(x, y + 2, z, [1, 0.85, 0.6], 0.7); } }
    { let p: V3 | null = null; for (let i = 0; i < 22; i++) { const q: V3 = [-420 + i * 26, 12 + Math.abs(Math.sin(i * 1.7)) * 20 + (i % 5) * 3, -400]; if (p) F.quad([p[0], -4, -400], [q[0], -4, -400], q, p, mul(K, 0.85)); p = q; } }
    // luna creciente facetada
    const moon = new MeshBuilder(), R = 34, n = 9; const pt = (t: number, inn: boolean): V3 => { const a = -1.75 + t * 3.5; return inn ? [Math.cos(a) * R * 0.86 - R * 0.42, Math.sin(a) * R * 0.88, 0] : [Math.cos(a) * R, Math.sin(a) * R, (t > 0.3 && t < 0.7 ? 5 : 0)]; }; for (let k = 0; k < n; k++) { const a = pt(k / n, false), b = pt((k + 1) / n, false), c = pt((k + 1) / n, true), d = pt(k / n, true); const s = 0.86 + ((k * 7) % 5) * 0.035; moon.tri(d, a, b, [0.86 * s, 0.94 * s, 1 * s], L.EMIS); moon.tri(d, b, c, [0.78 * s, 0.88 * s, 0.98 * s], L.EMIS); }
    const mw = worldMaterial(), mg = groundMaterial({}), mh = haloMaterial(); mw.side = 2; this.mats = [mw, mg, mh]; const mm = new Mesh(moon.geometry(), new MeshBasicMaterial({ vertexColors: true, fog: false, side: 2 })); mm.position.set(-70, 228, -760); mm.scale.setScalar(1.2); mm.lookAt(0, 0, 0); mm.rotateZ(-0.62); const mg2 = new Mesh(new PlaneGeometry(330, 330), glowMaterial('round', 0.4)); (mg2.material as MeshBasicMaterial).color.set('#7fb4ff'); mg2.position.copy(mm.position).multiplyScalar(1.02); mg2.lookAt(0, 0, 0); mg2.renderOrder = -7; mm.renderOrder = -6; this.group.add(mg2, mm);
    // gente
    for (let i = 0; i < N; i++) { const x = -i * PASO_FILA, q = r(); if (i > 0 && q < 0.75) persona(w, x + 1.75, -2.0 - r() * 1.4, range(r, -0.7, 0.9), r, Math.floor(r() * 3)); if (q < 0.4) persona(w, x + 0.9, -3.3, range(r, -2, 2), r, 2); if (i > 3 && q > 0.55) persona(w, x + 2.6, 3.0 + r(), range(r, 2.2, 4), r, Math.floor(r() * 3)); }
    // coches
    lista.forEach((d, i) => { const m = new CarModel(d.setup, true), x = -i * PASO_FILA; m.detalle(i ? 1 : 0); m.root.position.set(x, 0, 0); m.root.rotation.y = -0.36; m.setNoche(0.0); m.update(0, 0, i % 3 === 0 ? 0.3 : 0, [false, false, false, false], 0, 0); this.group.add(m.root); this.autos.push({ m, d, x }); const c = new Color().set((d.setup.piezas.neon && neonHex(d.setup)) || '#000').convertLinearToSRGB(); luz.pon(x - 0.9, 0.5, 2.6, [c.r, c.g, c.b], 0.55, 5.5); luz.pon(x - 1.8, 0.9, 4.6, [0.85, 0.9, 1], 0.5, 5); });
    for (let i = 0; i < 9; i++) luz.pon(6 - i * 11, 6, 9, [1, 0.74, 0.46], 0.75, 12);
    w.bake(luz.hornea); g.bake(luz.hornea); F.bake((_x, y, _z, a, b, c, o) => { const u = 0.55 + 0.25 * b + 0.12 * c + 0.1 * a; o[0] = u; o[1] = u; o[2] = u * 1.12; void y; });
    for (const [b, m, ro] of [[g, mg, -1], [w, mw, 0], [F, mw, 0], [h, mh, 5]] as [MeshBuilder, ShaderMaterial, number][]) { const q = new Mesh(b.geometry(), m); q.renderOrder = ro; q.frustumCulled = false; this.group.add(q); }
    void mix;
  }
  /** Más detalle solo en los coches cercanos a la cámara. */
  enfoca(x: number) { for (const a of this.autos) { const d = Math.abs(a.x - x); a.m.detalle(d < 2 ? 0 : d < 13 ? 1 : 2); } }
  toca(ndc: Vector2, cam: Camera): number { this.ray.setFromCamera(ndc, cam); let b = -1, d = 1e9; this.autos.forEach((a, i) => { const h = this.ray.intersectObject(a.m.body, true)[0]; if (h && h.distance < d) { d = h.distance; b = i; } }); return b; }
  dispose() { this.autos.forEach((a) => a.m.dispose()); this.mats.forEach((m) => m.dispose()); this.group.traverse((o: Object3D) => { const m = o as Mesh; if (m.geometry) m.geometry.dispose(); }); }
}
import { piezaDe } from '../tuning/setup';
const neonHex = (s: Setup) => piezaDe(s, 'neon').color!;
