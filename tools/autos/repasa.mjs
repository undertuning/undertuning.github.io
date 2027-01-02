/** Repasa la máscara de pintura de un coche ya convertido: lo que conserva el color original del modelo fuera de la máscara también se pinta.
 *  node repasa.mjs kaiju_gt raijin_x   (después de convierte.mjs) */
import sharp from 'sharp'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/autos'), F = JSON.parse(readFileSync(`${D}/fichas.json`));
const hsv = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, M ? d / M : 0, M]; };
for (const id of process.argv.slice(2)) {
  const p = F[id].pintura, H = hsv(...(typeof p === 'string' ? [1, 3, 5].map((i) => parseInt(p.slice(i, i + 2), 16)) : p))[0], c = await sharp(`${D}/${id}.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true }), m = await sharp(`${D}/${id}-m.webp`).resize(c.info.width, c.info.height).removeAlpha().raw().toBuffer(); let n = 0; const W = c.info.width, A = c.info.height, S = new Uint8Array(W * A);
  for (let i = 0; i < W * A; i++) { const o = i * 3, [h, s, v] = hsv(c.data[o], c.data[o + 1], c.data[o + 2]), d = Math.abs(((h - H + 540) % 360) - 180); if (m[o] < 150 && m[o + 2] < 90 && s > 0.3 && v > 26 && d < 26) { S[i] = 1; n++; } }
  for (let y = 1; y < A - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, o = i * 3; if (S[i] || ((S[i - 1] || S[i + 1] || S[i - W] || S[i + W]) && m[o + 2] < 90)) { m[o] = 255; } }
  await sharp(m, { raw: { width: W, height: A, channels: 3 } }).resize(512, 512, { kernel: 'lanczos3' }).webp({ quality: 82 }).toFile(`${D}/${id}-m.webp`); console.log(id, 'tono', Math.round(H), 'puntos', n, 'de', W * A);
}
