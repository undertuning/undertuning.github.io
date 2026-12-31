// Convierte los GLB de Tripo en coches ligeros: node convierte.mjs <carpeta con los .glb>
// Salida: public/autos/<id>.bin (cuerpo con 3 niveles de detalle + rueda), <id>.webp (color 1024) y <id>-m.webp (máscaras 512).
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { leeGLB } from './lee.mjs';

/** largo en metros, color de pintura original y cajas de luces [|x| min, max, y min, max, regla] en unidades del modelo (largo = 1). */
const A = {
  ronin_s: { l: 4.45, pl: 0.108, p: [200, 203, 215], tol: 46, del: [[0.09, 0.152, 0.132, 0.168, 'claro']], tra: [[0.08, 0.15, 0.152, 0.178, 'rojo']] },
  bufalo_69: { l: 4.75, pl: 0.119, p: [236, 78, 22], tol: 70, del: [[0.098, 0.17, 0.122, 0.158, 'claro']], tra: [[0.05, 0.165, 0.138, 0.162, 'oscuro']] },
  kuro_gt: { l: 4.5, pl: 0.107, p: [34, 34, 36], tol: 20, del: [[0.07, 0.175, 0.117, 0.152, 'medio']], tra: [[0.05, 0.158, 0.145, 0.172, 'todo']], limpia: [[-0.025, 0.025, 0.168, 0.2, -1]] },
  sakura_r: { l: 4.35, pl: 0.114, p: [250, 180, 12], tol: 75, del: [[0.11, 0.185, 0.112, 0.132, 'gris']], tra: [[0.08, 0.2, 0.162, 0.2, 'oscuro']] },
  kaiju_gt: { l: 4.5, pl: 0.115, p: [27, 143, 203], tol: 70, del: [[0.085, 0.172, 0.12, 0.156, 'gris']], tra: [[0.072, 0.178, 0.158, 0.2, 'rojo']] },
  kitsune_h: { l: 4.05, pl: 0.203, p: [96, 200, 52], tol: 75, del: [[0.1, 0.205, 0.142, 0.192, 'gris']], tra: [[0.125, 0.21, 0.16, 0.245, 'rojo']], limpia: [[-0.02, 0.02, 0.2, 0.235, 1], [-0.012, 0.012, 0.222, 0.245, -1]] },
  shogun_evo: { l: 4.35, pl: 0.114, p: [138, 30, 180], tol: 70, del: [[0.078, 0.19, 0.135, 0.175, 'claro'], [0.11, 0.168, 0.068, 0.118, 'claro']], tra: [[0.125, 0.2, 0.162, 0.21, 'rojo']] },
  cometa_67: { l: 4.6, pl: 0.118, p: [28, 48, 92], tol: 38, del: [[0.15, 0.2, 0.118, 0.162, 'claro'], [0.07, 0.108, 0.118, 0.16, 'claro']], tra: [[0.05, 0.158, 0.144, 0.162, 'pardo']] },
};
const src = process.argv[2], out = new URL('../../public/autos/', import.meta.url).pathname; mkdirSync(out, { recursive: true }); await S.ready;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ficha = {};

for (const [id, c] of Object.entries(A)) {
  const g = leeGLB(`${src}/${id}.glb`), { pos, uv } = g; let { idx } = g;
  if (id === 'sakura_r') for (let i = 0; i < pos.length; i += 3) { const x = pos[i]; pos[i] = pos[i + 2]; pos[i + 2] = -x; } // venía de lado
  // --- 1. ruedas: piezas sueltas que caben en un cilindro; las pegadas a la carrocería se recortan
  const K = new Map(), w = new Int32Array(pos.length / 3); for (let i = 0; i < w.length; i++) { const k = `${Math.round(pos[i * 3] * 2e4)},${Math.round(pos[i * 3 + 1] * 2e4)},${Math.round(pos[i * 3 + 2] * 2e4)}`; if (!K.has(k)) K.set(k, i); w[i] = K.get(k); }
  const P = Int32Array.from(w, (_, i) => i), f = (a) => { while (P[a] !== a) a = P[a] = P[P[a]]; return a; }; for (let i = 0; i < idx.length; i += 3) { const a = f(w[idx[i]]); P[f(w[idx[i + 1]])] = a; P[f(w[idx[i + 2]])] = f(a); }
  const C = new Map(); for (let i = 0; i < idx.length; i += 3) { const r = f(w[idx[i]]); let q = C.get(r); if (!q) C.set(r, (q = { a: [9, 9, 9], b: [-9, -9, -9], t: [] })); q.t.push(i); for (let k = 0; k < 3; k++) for (let d = 0; d < 3; d++) { const v = pos[idx[i + k] * 3 + d]; q.a[d] = Math.min(q.a[d], v); q.b[d] = Math.max(q.b[d], v); } }
  const esR = (q) => q.b[1] < 0.172 && q.b[2] - q.a[2] < 0.175 && Math.abs((q.a[2] + q.b[2]) / 2) > 0.22 && Math.abs((q.a[2] + q.b[2]) / 2) < 0.35 && Math.max(Math.abs(q.a[0]), Math.abs(q.b[0])) > 0.12 && Math.abs((q.a[1] + q.b[1]) / 2 - 0.077) < 0.022;
  const R = [...C.values()].filter(esR), eje = [1, -1].map((s) => { const t = R.filter((q) => (q.a[2] + q.b[2]) * s > 0 && q.b[1] - q.a[1] > 0.125); return t.length ? { z: (t[0].a[2] + t[0].b[2]) / 2, R: (t[0].b[1] - t[0].a[1]) / 2, y: (t[0].a[1] + t[0].b[1]) / 2, xo: Math.max(...t.map((q) => Math.max(q.b[0], -q.a[0]))), xi: Math.min(...t.filter((q) => q.a[0] * q.b[0] > 0).map((q) => Math.min(Math.abs(q.a[0]), Math.abs(q.b[0])))) } : null; });
  if (!eje[0]) eje[0] = { ...eje[1], z: 0.2772 }; // Kuro: ejes delanteros fundidos con la carrocería
  const quita = new Set(R.flatMap((q) => q.t)), rueda = [], cuerpo = [];
  for (let i = 0; i < idx.length; i += 3) { if (quita.has(i)) continue; const e = eje[pos[idx[i] * 3 + 2] > 0 ? 0 : 1]; let d = true; for (let k = 0; k < 3 && d; k++) { const v = idx[i + k] * 3; if (Math.hypot(pos[v + 2] - e.z, pos[v + 1] - e.y) > e.R + 0.0012 || Math.abs(pos[v]) < e.xi - 0.004) d = false; } if (d) quita.add(i); else cuerpo.push(idx[i], idx[i + 1], idx[i + 2]); }
  // rueda modelo: la del lado +X con más detalle suelto
  const lado = (del) => { const o = []; for (const q of R) if (q.a[2] > 0 === del) for (const i of q.t) if ([0, 1, 2].every((k) => pos[idx[i + k] * 3] > 0.1)) o.push(idx[i], idx[i + 1], idx[i + 2]); return o; }, [rd, rt] = [lado(true), lado(false)], er = eje[rd.length > rt.length ? 0 : 1]; rueda.push(...(rd.length > rt.length ? rd : rt));
  const esc = c.l, wx = (er.xo + er.xi) / 2;

  // --- 2. compacta y simplifica
  const compacta = (I, off, k) => { const m = new Map(), v = [], t = [], o = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) { const a = I[i], q = `${Math.round((pos[a * 3] - off[0]) * k * 2000)},${Math.round((pos[a * 3 + 1] - off[1]) * k * 2000)},${Math.round((pos[a * 3 + 2] - off[2]) * k * 2000)},${Math.round(uv[a * 2] * 2048)},${Math.round(uv[a * 2 + 1] * 2048)}`; let n = m.get(q); if (n === undefined) { m.set(q, (n = v.length / 3)); v.push((pos[a * 3] - off[0]) * k, (pos[a * 3 + 1] - off[1]) * k, (pos[a * 3 + 2] - off[2]) * k); t.push(uv[a * 2], uv[a * 2 + 1]); } o[i] = n; } const L = []; for (let i = 0; i < o.length; i += 3) if (o[i] !== o[i + 1] && o[i + 1] !== o[i + 2] && o[i] !== o[i + 2]) L.push(o[i], o[i + 1], o[i + 2]); return { v: Float32Array.from(v), t: Float32Array.from(t), i: Uint32Array.from(L) }; };
  const simp = (m, tris, err) => { let [i, e] = S.simplifyWithAttributes(m.i, m.v, 3, m.t, 2, [0.35, 0.35], null, tris * 3, err, ['Permissive', 'Prune']); if (i.length > tris * 3 * 1.35) [i, e] = S.simplify(m.i, m.v, 3, tris * 3, 0.2, ['Permissive', 'Prune']); return [i, e]; };
  const B = compacta(cuerpo, [0, 0, 0], esc), lods = [[8000, 0.02], [3000, 0.05], [1100, 0.12]].map(([n, e]) => simp(B, n, e)), Rm = compacta(rueda, [wx, er.y, er.z], esc), rl = [[900, 0.03], [260, 0.12]].map(([n, e]) => simp(Rm, n, e));
  const poda = (m, L) => { const u = new Map(), v = [], t = []; const O = L.map((I) => Uint16Array.from(I, (a) => { let n = u.get(a); if (n === undefined) { u.set(a, (n = u.size)); v.push(m.v[a * 3], m.v[a * 3 + 1], m.v[a * 3 + 2]); t.push(m.t[a * 2], m.t[a * 2 + 1]); } return n; })); return { v, t, O, n: u.size }; }, Bp = poda(B, lods.map((x) => x[0])), Rp = poda(Rm, rl.map((x) => x[0]));

  // --- 3. texturas: posición 3D de cada texel -> máscaras (R pintura, G focos, B vidrio)
  const N = 1024, col = await sharp(g.color).resize(N, N, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer(), T = new Float32Array(N * N * 3).fill(NaN), nm = new Float32Array(N * N);
  for (let i = 0; i < idx.length; i += 3) { const [a, b, d] = [idx[i], idx[i + 1], idx[i + 2]], U = [a, b, d].map((q) => [uv[q * 2] * N, uv[q * 2 + 1] * N]), D = (U[1][0] - U[0][0]) * (U[2][1] - U[0][1]) - (U[2][0] - U[0][0]) * (U[1][1] - U[0][1]); if (Math.abs(D) < 1e-9) continue; const q = [a, b, d].map((k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]), n = [(q[1][1] - q[0][1]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][1] - q[0][1]), (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]), (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0])], nl = Math.hypot(...n) || 1;
    for (let y = Math.floor(Math.min(...U.map((u) => u[1])) - 1); y <= Math.max(...U.map((u) => u[1])) + 1; y++) for (let x = Math.floor(Math.min(...U.map((u) => u[0])) - 1); x <= Math.max(...U.map((u) => u[0])) + 1; x++) { if (x < 0 || y < 0 || x >= N || y >= N) continue; const px = x + 0.5, py = y + 0.5, l1 = ((px - U[0][0]) * (U[2][1] - U[0][1]) - (U[2][0] - U[0][0]) * (py - U[0][1])) / D, l2 = ((U[1][0] - U[0][0]) * (py - U[0][1]) - (px - U[0][0]) * (U[1][1] - U[0][1])) / D; if (l1 < -0.15 || l2 < -0.15 || l1 + l2 > 1.15) continue; const o = (y * N + x) * 3; for (let k = 0; k < 3; k++) T[o + k] = q[0][k] + (q[1][k] - q[0][k]) * l1 + (q[2][k] - q[0][k]) * l2; nm[y * N + x] = n[1] / nl; } }
  const lum = (o) => col[o] * 0.3 + col[o + 1] * 0.59 + col[o + 2] * 0.11, gris = (o) => Math.max(col[o], col[o + 1], col[o + 2]) - Math.min(col[o], col[o + 1], col[o + 2]);
  const regla = { claro: (o) => lum(o) > 150 && gris(o) < 60, medio: (o) => lum(o) > 85, gris: (o) => gris(o) < 42 && lum(o) > 62, rojo: (o) => col[o] > 88 && col[o] > col[o + 1] * 1.55, oscuro: (o) => lum(o) < 105 && gris(o) < 60, pardo: (o) => lum(o) < 150 && col[o] > col[o + 2] * 1.12, todo: () => true };
  // color real de la pintura: promedio de lo que cae cerca del dado
  let s = [0, 0, 0, 0]; for (let o = 0; o < col.length; o += 3) if (T[o] === T[o] && T[o + 1] > 0.1 && Math.hypot(col[o] - c.p[0], col[o + 1] - c.p[1], col[o + 2] - c.p[2]) < c.tol * 0.45) { for (let k = 0; k < 3; k++) s[k] += col[o + k]; s[3]++; } const pin = s.slice(0, 3).map((v) => v / s[3]), M = Buffer.alloc(N * N * 3), cnt = [0, 0, 0];
  for (let i = 0; i < N * N; i++) { const o = i * 3, x = T[o], y = T[o + 1], z = T[o + 2]; if (x !== x) continue;
    for (const q of c.limpia ?? []) if (x > q[0] && x < q[1] && y > q[2] && y < q[3] && z * q[4] > (q[4] > 0 ? 0.2 : 0.42) && !(id === 'kitsune_h' && q[4] > 0 && lum(o) < 30)) { const t = id === 'kitsune_h' && q[4] > 0 ? [22, 23, 25] : pin; for (let k = 0; k < 3; k++) col[o + k] = t[k]; }
    // distancia tolerante a sombras: compara también contra la pintura oscurecida
    const L = lum(o) / (pin[0] * 0.3 + pin[1] * 0.59 + pin[2] * 0.11), kk = clamp(L, 0.55, 1.2), e = Math.hypot(col[o] - pin[0] * kk, col[o + 1] - pin[1] * kk, col[o + 2] - pin[2] * kk), bajo = y < 0.045 && nm[i] < -0.6; let p = bajo ? 0 : clamp((c.tol - e) / (c.tol * 0.45), 0, 1), luz = 0, v = 0;
    if (id === 'kuro_gt' && (L < 0.6 || L > 1.55 || y < 0.032)) p = 0; if (id === 'ronin_s' && L < 0.62) p = 0;
    const ax = Math.abs(x); for (const q of z > 0.3 ? c.del : z < -0.36 ? c.tra : []) if (ax > q[0] && ax < q[1] && y > q[2] && y < q[3] && regla[q[4]](o) && (q[4] === 'todo' || p < 0.5 || id === 'ronin_s')) luz = 1;
    if (luz) p = 0; else if (y > 0.185 && gris(o) < 26 && lum(o) > 52 && lum(o) < 128 && p < 0.4 && ax < 0.19 && z < 0.24 && z > -0.47) v = 1; if (v) p = 0;
    M[o] = p * 255; M[o + 1] = luz * 255; M[o + 2] = v * 255; cnt[0] += p; cnt[1] += luz; cnt[2] += v; }
  let zp = 0; for (let i = 0; i < N * N; i++) if (Math.abs(T[i * 3]) < 0.035 && Math.abs(T[i * 3 + 1] - c.pl) < 0.018) zp = Math.min(zp, T[i * 3 + 2]);
  // dilata 3 px en los huecos del atlas para que los mipmaps no sangren negro
  for (let r = 0; r < 3; r++) { const C0 = Buffer.from(col), M0 = Buffer.from(M), T0 = Float32Array.from(T); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const o = (y * N + x) * 3; if (T0[o] === T0[o]) continue; for (const q of [-3, 3, -N * 3, N * 3]) if (T0[o + q] === T0[o + q]) { for (let k = 0; k < 3; k++) { col[o + k] = C0[o + q + k]; M[o + k] = M0[o + q + k]; T[o + k] = T0[o + q + k]; } break; } } }
  const cw = await sharp(col, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 80, effort: 6 }).toBuffer(), mw = await sharp(M, { raw: { width: N, height: N, channels: 3 } }).resize(512, 512).webp({ quality: 72, effort: 6 }).toBuffer(); writeFileSync(`${out}${id}.webp`, cw); writeFileSync(`${out}${id}-m.webp`, mw);

  // --- 4. binario: cabecera JSON + int16 posición (mm/2) + uint16 uv + uint16 índices
  const cab = JSON.stringify({ v: 1, n: Bp.n, i: Bp.O.map((x) => x.length), rn: Rp.n, ri: Rp.O.map((x) => x.length) }).padEnd(120), i16 = (v) => Buffer.from(Int16Array.from(v, (x) => Math.round(clamp(x, -8, 8) * 4000)).buffer), u16 = (v) => Buffer.from(Uint16Array.from(v, (x) => Math.round(clamp(x, 0, 1) * 65535)).buffer), bi = Buffer.concat([Buffer.from(cab), i16(Bp.v), u16(Bp.t), ...Bp.O.map((x) => Buffer.from(x.buffer)), i16(Rp.v), u16(Rp.t), ...Rp.O.map((x) => Buffer.from(x.buffer))]); writeFileSync(`${out}${id}.bin`, bi);
  let alto = 0, zf = 0, zt = 0; for (let i = 0; i < Bp.v.length; i += 3) { if (Math.abs(Bp.v[i]) < 0.55) alto = Math.max(alto, Bp.v[i + 1]); } for (let i = 0; i < Bp.v.length; i += 3) if (Math.abs(Bp.v[i]) < 0.3 && Bp.v[i + 1] < 0.8) { zf = Math.max(zf, Bp.v[i + 2]); zt = Math.min(zt, Bp.v[i + 2]); }
  const r3 = (v) => +(v * esc).toFixed(3), cen = (q) => [r3((q[0] + q[1]) / 2), r3((q[2] + q[3]) / 2)]; ficha[id] = { pintura: '#' + pin.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''), ejes: [r3(eje[0].z), r3(eje[1].z)], radio: r3(er.R), via: [r3((eje[0].xo + eje[0].xi) / 2), r3((eje[1].xo + eje[1].xi) / 2)], ancho: r3(er.xo - er.xi), del: cen(c.del[0]), tra: cen(c.tra[0]), placa: [r3(c.pl), r3(zp)], zf: +zf.toFixed(3), zt: +zt.toFixed(3), alto: +alto.toFixed(3), largo: esc };
  console.log(id.padEnd(11), 'cuerpo', Bp.O.map((x) => x.length / 3).join('/'), 'vert', Bp.n, 'rueda', Rp.O.map((x) => x.length / 3).join('/'), 'KB', [bi, cw, mw].map((b) => Math.round(b.length / 1024)).join('+'), 'masc%', cnt.map((v) => (v / N / N * 100).toFixed(1)).join('/'), JSON.stringify(ficha[id]));
}
writeFileSync(`${out}fichas.json`, JSON.stringify(ficha, null, 1));
