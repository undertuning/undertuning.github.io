// Capturas comparativas contra referencias/. Antes: npm run dev (puerto 5173).
// Las del banco usan las mismas mallas, luces y materiales del juego, posadas en el ángulo de cada referencia.
import { mkdirSync, readFileSync } from 'node:fs';
import { abre, carreraLista, manual, URL0 } from './lib.mjs';
const OUT = 'docs/capturas'; mkdirSync(OUT, { recursive: true });
const SOLO = process.argv[2]; // 'menus' repite solo las pantallas de menú
const V = SOLO ? [] : [
  ['01-puente', '01-puente-infinito', 'puente.html?', 'fov=74&d=8.4&d1=6.4&h=6.4'],
  ['02-callejon-choque', '02-callejon-choque', 'ciudad.html?cx=110.4&cz=427.5&ya=2.55&x=109.2&z=420.6&lx=109.6&lz=440&fov=68&st=.5&h=2.2&lh=1.5&dmg=1&hm=1', 'x=109.4&z=419.2&fov=76&lh=0.9'],
  ['03-callejon-derrape', '03-callejon-derrape', 'ciudad.html?cx=219.5&cz=330&ya=-0.62&x=222.6&z=323.2&lx=218.6&lz=345&neon=neon_morado&sp=spoiler_gt&h=2.3&dmg=1&hm=1&fov=60', 'x=221.2&z=321.4&lx=219.2&fov=74&lh=0.9'],
  ['04-lobby', '04-lobby-bajo-puente', 'meet.html?x=2.9&h=2.45&z=7.4&lx=-4.4&lh=2.0&lz=-2.2', 'x=2.4&z=8.6&lx=-1.6&lh=1.6&fov=66'],
];
const { b, errores } = await abre({ movil: false }); let mal = [];
const foto = async (u, w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => mal.push(e.message)); await p.goto(u, { waitUntil: 'commit', timeout: 120000 }); await p.waitForFunction('window.ready===true', null, { timeout: 120000 }); await p.waitForTimeout(200); const s = await p.screenshot({ type: 'jpeg', quality: 90 }); await p.close(); return s; };
const junta = async (ref, juego, w, h, out) => { const p = await b.newPage({ viewport: { width: w * 2 + 12, height: h + 40 } }), I = (d) => `data:image/jpeg;base64,${d.toString('base64')}`; await p.setContent(`<style>body{margin:0;background:#160e22;color:#f6e9dc;font:600 19px Arial;display:grid;grid-template-columns:${w}px ${w}px;gap:0 12px}img{width:${w}px;height:${h}px;object-fit:cover;display:block}p{margin:9px 12px}</style><p>Referencia</p><p>Juego</p><img src="${I(ref)}"><img src="${I(juego)}">`); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/${out}.jpg`, type: 'jpeg', quality: 84 }); await p.close(); };
for (const [n, ref, q, mov] of V) {
  const R = readFileSync(`referencias/${ref}.jpg`), [pag, qs] = q.split('?'); await junta(R, await foto(`${URL0}tools/banco/${q}`, 1280, 720), 960, 540, `${n}-escritorio`);
  const u = new URLSearchParams(qs); for (const [k, v] of new URLSearchParams(mov)) u.set(k, v); await junta(R, await foto(`${URL0}tools/banco/${pag}?${u}`, 390, 844), 390, 844, `${n}-movil`); console.log('lista', n);
}
await b.close();
// En juego, con HUD: el piloto automático lleva el coche del jugador
if (!SOLO) for (const [nom, movil, w, h] of [['movil', true, 390, 844], ['horizontal', true, 844, 390], ['escritorio', false, 1280, 720]]) for (const [pista, T] of [['puente', 34], ['ciudad', 21]]) {
  const { b, p, errores } = await abre({ movil, w, h, dpr: movil ? 2 : 1, datos: { v: 1, ajustes: { tutorial: true, calidad: 'alto' }, racha: {}, packs: [] } }); await manual(p); await p.evaluate((o) => { document.querySelector('[data-4]').click(); document.querySelector(`.op[data-o=${o}]`).click(); document.querySelector('[data-ir]').click(); }, pista); await carreraLista(p);
  await p.evaluate((T) => { const a = window.__ut, c = a.carrera, B = a.claseBot, pl = new B(c.yo.sim, c.cfg.track, 0.7, 9, c.cfg.track.id === 'puente' ? 7.4 : 0); for (let t = 0; t < T; t += 1 / 90) { const i = pl.step(1 / 90, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0); a.ent.lee = () => i; c.step(1 / 90, i); if (T - t < 1.5) { if (Math.round(t * 90) % 3 === 0) { a.vista.frame(1 / 30); a.hud.update(1 / 30); } } else for (const q of c.corredores) q.sim.ev.length = 0; } a.r.render(a.vista.scene, a.vista.cam.cam); }, T);
  await p.screenshot({ path: `${OUT}/juego-${pista}-${nom}.jpg`, type: 'jpeg', quality: 86 }); mal.push(...errores); await b.close();
}
for (const [nom, movil, w, h] of [['movil', true, 390, 844], ['escritorio', false, 1280, 720]]) { const { b, p, errores } = await abre({ movil, w, h, dpr: movil ? 2 : 1 }); const J = async (n) => { await p.evaluate(() => { const a = window.__ut; a.pruebas = true; for (let i = 0; i < 9; i++) a.cuadro(0.3); a.r.getContext().finish(); }); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${n}-${nom}.jpg`, type: 'jpeg', quality: 86 }); await p.evaluate(() => { window.__ut.pruebas = false; }); }; await J('inicio'); await p.click('[data-g]'); await p.click('.secc [data-c="Rines"]'); await J('garaje'); await p.click('.barra [data-x]'); await p.click('[data-l]'); await p.waitForSelector('.ficha', { timeout: 60000 }); await J('meet'); mal.push(...errores); await b.close(); }
mal.push(...errores); console.log(mal.length ? 'ERRORES EN CONSOLA:\n' + mal.join('\n') : 'Consola sin errores ni avisos'); process.exit(mal.length ? 1 : 0);
