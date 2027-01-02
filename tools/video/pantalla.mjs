// Graba la pantalla tal como se ve en el celular, con botones y relojes: node tools/video/pantalla.mjs <guion.json> <carpeta> [--foto] [id,id]
// Cada toma: { id, dur, pista|ui, coche, piezas, cam: [[x, y, ancho], [x, y, ancho]] en puntos de pantalla, accion: [{a, js}] }
import { spawn } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'; import { abre, carreraLista, manual } from '../lib.mjs';
const [guion, out, ...o] = process.argv.slice(2), foto = o.includes('--foto'), solo = o.find((q) => !q.startsWith('--'))?.split(','), T = JSON.parse(readFileSync(guion, 'utf8')).filter((t) => (!solo || solo.includes(t.id)) && (foto || !existsSync(`${out}/${t.id}.mp4`))); mkdirSync(out, { recursive: true });
const W = 390, H = (W * 16) / 9, L = (a, b, k) => a + (b - a) * k, suave = (k) => k * k * (3 - 2 * k);
for (const t of T) {
  const t0 = Date.now(), { b, p, errores } = await abre({ movil: true, w: W, h: Math.round(H), dpr: t.dpr ?? 3, datos: { v: 1, ajustes: { tutorial: true, calidad: 'alto', clima: t.clima ?? 'luna', ...(t.ajustes ?? {}) }, racha: t.racha ?? { dias: 0, mejor: 0, ultimo: '' }, packs: ['todo'], ...(t.datos ?? {}), setup: { piezas: { carroceria: t.coche ?? 'auto_kaiju_gt', ...(t.piezas ?? {}) } } } });
  if (t.pista) {
    await manual(p); await p.evaluate((q) => { window.__ut.prefiere('carrera4', q); document.querySelector('[data-ir]').click(); }, t.pista); await carreraLista(p).catch((e) => { console.log(errores.join('\n').slice(0, 1500)); throw e; });
    await p.evaluate((t) => { const A = window.__ut, c = A.carrera, tr = c.cfg.track, cam = tr.camino; c.t = 1; c.estado = 'corriendo'; const B = new A.claseBot(c.yo.sim, tr, t.hab ?? 0.95, 7, t.d ?? 2), R = A.r.render; A.r.render = () => {}; const carga = { k: t.carga ?? 0.5 }; window.__carga = carga; A.ent.ultimo = () => ({ gas: 1 });
      if (t.s) { const s = c.yo.sim, m = cam.en(t.s + tr.s0, t.d ?? 2); s.coloca(m.x, m.y, m.z, m.yaw, t.v ?? 40); s.hint = Math.round((t.s + tr.s0) / cam.paso); c.yo.avance = c.yo.max = t.s; c.yo.cp = tr.checkpoints.filter((z) => z < t.s).length; c.corredores.slice(1).forEach((q, i) => { const r = t.riv?.[i] ?? [-60 - i * 20, 2], m = cam.en(t.s + tr.s0 + r[0], r[1]); q.sim.coloca(m.x, m.y, m.z, m.yaw, t.v ?? 40); q.sim.hint = Math.round((t.s + tr.s0 + r[0]) / cam.paso); q.avance = q.max = t.s + r[0]; }); }
      for (const q of c.trafico.v) if (Math.hypot(q.x - c.yo.sim.x, q.z - c.yo.sim.z) < (t.limpia ?? 110)) q.s += 500; window.__turbo = 0; A.ent.lee = () => { const i = { ...B.step(1 / 30, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0) }; i.turbo = false; if (window.__turbo) { i.turbo = true; window.__turbo = 0; } return i; };
      window.__paso = () => { if (carga.sube) carga.k = Math.min(1, carga.k + carga.sube / 30); if (!carga.libre) c.yo.sim.carga = carga.k; A.cuadro(1 / 30); }; for (let i = 0; i < 30 * (t.calienta ?? 2); i++) window.__paso(); A.r.render = R; A.cuadro(1 / 60); }, t);
  } else if (t.ir) { for (const j of [].concat(t.ir)) { await p.evaluate(j); await p.waitForTimeout(900); } await p.evaluate(() => { window.__ut.pruebas = true; window.__paso = () => window.__ut.cuadro?.(1 / 30); }); }
  const n = Math.round(t.dur * 30), F = t.fotos ?? [0.1, 0.5, 0.9], hechos = new Set(); let ff, fin, j = 0;
  if (!foto) { ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-', '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-crf', '15', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', `${out}/_${t.id}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] }); fin = new Promise((r) => ff.on('close', r)); }
  // el recorte cambia de tamaño en cada cuadro; se agranda la página y no el recorte, para que todos los cuadros midan lo mismo
  for (let i = 0; i < n; i++) {
    for (const [k, a] of (t.accion ?? []).entries()) if (i / 30 >= a.a && !hechos.has(k)) { hechos.add(k); await p.evaluate(a.js); }
    await p.evaluate(() => window.__paso()); if (foto && i !== Math.floor(F[j] * n)) continue;
    const C = t.cam ?? [[0, 0, W], [0, 0, W]], u = suave(Math.min(1, i / (n - 1) / (t.llega ?? 1))), w = L(C[0][2], C[1][2], u), x = L(C[0][0], C[1][0], u), y = L(C[0][1], C[1][1], u), e = W / w;
    await p.evaluate(([x, y, e]) => { const d = document.documentElement; d.style.transformOrigin = '0 0'; d.style.transform = e === 1 && !x && !y ? '' : `scale(${e}) translate(${-x}px,${-y}px)`; }, [x, y, e]);
    const q = await p.screenshot({ type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: W, height: Math.round(H) } });
    if (foto) { writeFileSync(`${out}/${t.id}-${j++}.jpg`, q); if (j >= F.length) break; } else if (!ff.stdin.write(q)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  if (!foto) { ff.stdin.end(); if ((await fin) === 0) renameSync(`${out}/_${t.id}.mp4`, `${out}/${t.id}.mp4`); } console.log(t.id, n, 'cuadros', ((Date.now() - t0) / 1000).toFixed(0), 's', errores.join('\n').slice(0, 800)); await b.close();
}
