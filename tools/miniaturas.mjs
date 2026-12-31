// Fotografía cada coche con fondo transparente para el garaje. Uso: npm run dev, y en otra terminal: node tools/miniaturas.mjs
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { URL0, exe } from './lib.mjs';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'] }), p = await b.newPage({ viewport: { width: 480, height: 270 } });
for (const c of JSON.parse(readFileSync('src/tuning/catalog.json', 'utf8')).piezas.filter((q) => q.slot === 'carroceria')) {
  await p.goto(`${URL0}tools/banco/mini.html?id=${c.id}`); await p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  const d = await p.evaluate(() => { const q = document.querySelector('canvas'), k = document.createElement('canvas'); k.width = 240; k.height = 135; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, 240, 135); return k.toDataURL('image/webp', 0.82); });
  const n = `public/autos/mini-${c.modelo ?? c.forma}.webp`; writeFileSync(n, Buffer.from(d.split(',')[1], 'base64')); console.log(n);
}
await b.close();
