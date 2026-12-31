// Mide el trabajo de JavaScript por cuadro con la CPU frenada (como un teléfono modesto) y busca picos.
// Uso: npm run dev en otra terminal y node tools/tirones.mjs [freno=6]
import { abre, carreraLista } from './lib.mjs';
const K = +(process.argv[2] ?? 6);
for (const pista of ['puente', 'ciudad']) {
  const { b, x, p } = await abre({ datos: { v: 1, ajustes: { tutorial: true, calidad: process.env.Q ?? 'alto' }, racha: {}, packs: [] } }); await p.evaluate((o) => { document.querySelector('[data-4]').click(); document.querySelector(`.op[data-o=${o}]`).click(); document.querySelector('[data-ir]').click(); }, pista); await carreraLista(p); const c = await x.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: K });
  const r = await p.evaluate(async () => { const a = window.__ut, B = a.claseBot, q = a.carrera, pl = new B(q.yo.sim, q.cfg.track, 0.7, 9, q.cfg.track.id === 'puente' ? 7.4 : 0), ms = [], rd = []; a.pruebas = true; const rr = a.r.render; let tr = 0; a.r.render = () => { const t = performance.now(); a.vista.scene.updateMatrixWorld(); tr = performance.now() - t; };
    for (let k = 0; k < 60 * 28; k++) { const o = pl.step(1 / 60, q.yo.avance, q.trafico, q.corredores.map((s) => s.sim), 0); a.ent.lee = () => o; const t = performance.now(); a.cuadro(1 / 60); ms.push(performance.now() - t); if (k % 120 === 0) await new Promise((s) => setTimeout(s)); } a.r.render = rr; const s = [...ms].sort((m, n) => m - n), at = (f) => +s[Math.floor(s.length * f)].toFixed(1); window.__ms = ms; void rd; return { mediana: at(0.5), p95: at(0.95), p99: at(0.99), max: +s[s.length - 1].toFixed(1), 'picos>16ms': ms.filter((m) => m > 16).length, 'picos>33ms': ms.filter((m) => m > 33).length }; });
  console.log(pista.padEnd(7), `CPU ÷${K}`, JSON.stringify(r)); if (process.env.PICOS) console.log(await p.evaluate(() => window.__ms.map((m, i) => [i, +m.toFixed(1)]).filter((z) => z[1] > 12).map((z) => z.join(":")).join(" "))); await b.close();
}
