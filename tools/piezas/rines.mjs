// GLB de Tripo → rines del juego: node rines.mjs <carpeta con los .glb>
// Salida: public/rines/<id>.bin (de cerca, ~8,000 triángulos) y <id>-l.bin (dos niveles ligeros, para rivales y de lejos). Radio = 1, cara hacia +x, labio en x = 0.
import { mkdirSync, writeFileSync } from 'node:fs';
import { lee } from './lee.mjs';
import { filos, i16, ind, simplifica, sombra, suelda } from './malla.mjs';
const src = process.argv[2], out = new URL('../../public/rines/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const IDS = process.argv[3]?.split(',') ?? ['seis', 'siete', 'aspa', 'rally', 'doble', 'malla', 'turbina', 'copo', 'estrella', 'ye'], ficha = {};
for (const id of IDS) {
  const g0 = await lee(`${src}/${id}.glb`), a = [9, 9, 9], b = [-9, -9, -9]; g0.pos.forEach((v, i) => { a[i % 3] = Math.min(a[i % 3], v); b[i % 3] = Math.max(b[i % 3], v); }); const cy = (a[1] + b[1]) / 2, cz = (a[2] + b[2]) / 2, R = (b[1] - a[1] + b[2] - a[2]) / 4;
  for (let i = 0; i < g0.pos.length; i += 3) { g0.pos[i] = (g0.pos[i] - b[0]) / R; g0.pos[i + 1] = (g0.pos[i + 1] - cy) / R; g0.pos[i + 2] = (g0.pos[i + 2] - cz) / R; }
  const g = suelda(g0.pos, g0.idx), P = g.pos, lod = [10000, 2400, 620].map((n, k) => simplifica(g, n, [0.01, 0.05, 0.2][k])), oc = simplifica(g, 1500, 0.1);
  // fondo: qué tan atrás llegan los rayos, medido entre el centro y el barril; ahí detrás va el freno
  const xs = []; for (let i = 0; i < P.length; i += 3) { const r = Math.hypot(P[i + 1], P[i + 2]); if (r > 0.3 && r < 0.72) xs.push(P[i]); } xs.sort((p, q) => p - q); const fondo = xs[Math.floor(xs.length * 0.02)], cara = xs[Math.floor(xs.length * 0.985)];
  const blo = lod.map((I) => { const m = filos(g, I, 40), ao = sombra(m, g, oc, 0.55); const n4 = Buffer.alloc((m.pos.length / 3) * 4); for (let i = 0; i < ao.length; i++) { n4.writeInt8(m.nor[i * 3], i * 4); n4.writeInt8(m.nor[i * 3 + 1], i * 4 + 1); n4.writeInt8(m.nor[i * 3 + 2], i * 4 + 2); n4.writeUInt8(ao[i], i * 4 + 3); } const p = i16(m.pos, 16000); return { n: m.pos.length / 3, i: m.idx.length, b: Buffer.concat([p, Buffer.alloc((4 - (p.length % 4)) % 4), n4, ind(m.idx)]) }; });
  const pon = (f, L) => { const b = Buffer.concat([Buffer.from(JSON.stringify({ v: 1, l: L.map((q) => [q.n, q.i]) }).padEnd(80)), ...L.map((q) => q.b)]); writeFileSync(out + f, b); return Math.round(b.length / 1024); };
  ficha[id] = { fondo: +fondo.toFixed(3), cara: +cara.toFixed(3) }; console.log(id.padEnd(9), 'tri', blo.map((q) => q.i / 3).join('/'), 'vert', blo.map((q) => q.n).join('/'), 'KB', pon(`${id}.bin`, blo.slice(0, 1)), pon(`${id}-l.bin`, blo.slice(1)), JSON.stringify(ficha[id]), 'ancho', ((b[0] - a[0]) / R).toFixed(2));
}
if (IDS.length > 5) writeFileSync(`${out}fichas.json`, JSON.stringify(ficha));
