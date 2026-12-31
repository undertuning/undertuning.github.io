import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
export const URL0 = process.env.URL0 ?? 'http://localhost:5173/';
export const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
export async function abre({ movil = true, w = movil ? 390 : 1280, h = movil ? 844 : 720, dpr = 1, q = 'prueba=1', datos } = {}) {
  const gpu = process.env.GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ executablePath: exe, headless: !process.env.VER, args: [...gpu, '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] });
  const x = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: movil, isMobile: movil, locale: 'es-MX' }), p = await x.newPage(), errores = [];
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver Message/.test(m.text()))) errores.push(`[${m.type()}] ${m.text().slice(0, 600)}`); }); p.on('pageerror', (e) => errores.push('[pageerror] ' + e.stack)); p.on('requestfailed', (r) => !r.url().startsWith('blob:') && errores.push('[red] ' + r.url()));
  if (datos) await p.addInitScript((d) => { if (!localStorage.getItem('undertuning.v1')) localStorage.setItem('undertuning.v1', JSON.stringify(d)); }, { avisoGiro: true, ...datos });
  await p.goto(`${URL0}?${q}`); await p.waitForFunction(() => window.__ut?.estado === 'inicio' && document.querySelector('.inicio'), null, { timeout: 120000 });
  return { b, x, p, errores };
}
/** Congela el bucle normal y avanza el juego a mano: pruebas repetibles aunque el render sea lento. */
export const manual = (p) => p.evaluate(() => { const a = window.__ut; a.pruebas = true; a.pinta1 = () => a.cuadro(0.0001); });
export const carreraLista = (p) => p.waitForFunction(() => window.__ut.estado === 'carrera', null, { timeout: 180000 });
