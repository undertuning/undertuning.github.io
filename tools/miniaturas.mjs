// Fotografía cada coche con fondo transparente para el garaje. Uso: npm run dev, y en otra terminal: node tools/miniaturas.mjs
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { URL0, exe } from './lib.mjs';
const solo = process.argv[2]; // 'autos', 'rines' o 'defensas'; nada = todo
const PZ = JSON.parse(readFileSync('src/tuning/catalog.json', 'utf8')).piezas;
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'] }), p = await b.newPage({ viewport: { width: 480, height: 270 } });
if (!solo || solo === 'autos') for (const c of PZ.filter((q) => q.slot === 'carroceria' && (!process.argv[3] || q.id === process.argv[3]))) {
  await p.goto(`${URL0}tools/banco/mini.html?id=${c.id}`); await p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  const d = await p.evaluate(() => { const q = document.querySelector('canvas'), k = document.createElement('canvas'); k.width = 240; k.height = 135; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, 240, 135); return k.toDataURL('image/webp', 0.82); });
  const n = `public/autos/mini-${c.modelo ?? c.forma}.webp`; writeFileSync(n, Buffer.from(d.split(',')[1], 'base64')); console.log(n);
  if (c.origen === 'racha') { await p.setViewportSize({ width: 960, height: 540 }); await p.goto(`${URL0}tools/banco/mini.html?id=${c.id}&g=2`); await p.waitForFunction('window.ready===true', null, { timeout: 90000 }); const g = await p.evaluate(() => { const q = document.querySelector('canvas'), k = document.createElement('canvas'); k.width = 560; k.height = 315; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, 560, 315); return k.toDataURL('image/webp', 0.86); }); writeFileSync(`public/autos/premio-${c.modelo}.webp`, Buffer.from(g.split(',')[1], 'base64')); await p.setViewportSize({ width: 480, height: 270 }); }
}
if (!solo || solo === 'rines') for (const c of PZ.filter((q) => q.slot === 'rines' && !q.fabrica)) {
  await p.goto(`${URL0}tools/banco/rueda.html?v=mini&f=${c.forma}`); await p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  const d = await p.evaluate(() => { const q = document.querySelector('canvas'), k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, 128, 128); return k.toDataURL('image/webp', 0.85); });
  writeFileSync(`public/rines/mini-${c.forma}.webp`, Buffer.from(d.split(',')[1], 'base64')); console.log(c.forma);
}
if (!solo || solo === 'defensas') for (const c of PZ.filter((q) => q.auto)) {
  const l = c.slot === 'faldones' ? 'fal' : c.slot === 'defensaDelantera' ? 'del' : 'tra'; if (process.argv[3] && l !== process.argv[3]) continue; await p.goto(`${URL0}tools/banco/defensa.html?mini=${l}&auto=${l === 'fal' ? 'kaiju_gt' : c.auto}&${l}=${c.forma}`); await p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  const d = await p.evaluate(() => { const q = document.querySelector('canvas'), k = document.createElement('canvas'); k.width = 180; k.height = 120; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, 180, 120); return k.toDataURL('image/webp', 0.85); });
  writeFileSync(`public/autos/piezas/mini-${c.id}.webp`, Buffer.from(d.split(',')[1], 'base64')); console.log(c.id);
}
await b.close();
