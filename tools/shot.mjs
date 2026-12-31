// Uso: node tools/shot.mjs <url> <salida.png> [ancho] [alto] [esperaMs]
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
const [url, out, w = 1600, h = 900, wait = 500] = process.argv.slice(2);
const exe = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => { if (m.type() !== 'debug') console.log(`[${m.type()}]`, m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto(url); await p.waitForFunction('window.ready===true', null, { timeout: 90000 }).catch((e) => console.log('timeout', e.message));
await p.waitForTimeout(+wait); await p.screenshot({ path: out }); console.log(await p.title()); await b.close();
