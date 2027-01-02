// Graba tomas verticales del juego, cuadro por cuadro: node tools/video/graba.mjs <guion.json> <carpeta> [--foto] [id,id]
// Cada toma queda en su propio archivo; tools/video/monta.py las junta con textos, voz y música.
import { spawn } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { abre, carreraLista, manual } from '../lib.mjs';
const [guion, out, ...o] = process.argv.slice(2), foto = o.includes('--foto'), solo = o.find((q) => !q.startsWith('--'))?.split(','), T = JSON.parse(readFileSync(guion, 'utf8')).filter((t) => (!solo || solo.includes(t.id)) && (foto || !existsSync(`${out}/${t.id}.mp4`))), FPS = 30; mkdirSync(out, { recursive: true });
/** Vive en la página: prepara una toma y dibuja un cuadro cada vez que se le pide. */
const DIRECTOR = () => {
  const A = window.__ut, L = (a, b, k) => a + (b - a) * k, V = (a, b, k) => a.map((v, i) => L(v, (b ?? a)[i], k)), suave = (k) => k * k * (3 - 2 * k); let S = null;
  const pinta = (esc, cam) => { A.r.render(esc, cam); return A.r.domElement.toDataURL('image/jpeg', 0.94); };
  const setup = (p = {}, aj = {}) => { const s = structuredClone(A.gar?.auto.setup ?? A.carrera.yo.setup); Object.assign(s.piezas, p); Object.assign(s.ajuste, aj); return s; };
  window.toma = async (t) => {
    if (t.gar) { S = { t, k: 0, hechos: new Set(), pre: [] }; for (const q of t.cambios ?? []) { const s = setup(Object.assign({}, ...(t.cambios ?? []).filter((z) => z.a <= q.a).map((z) => z.p)), q.aj); await A.cargaCoche(s, true); S.pre.push([q.a, s]); } if (t.cambios?.[0]?.a === 0) { A.gar.pon(S.pre[0][1]); S.hechos.add(0); } for (let i = 0; i < 20; i++) A.gar.update(1 / 30); return; }
    const c = A.carrera, v = A.vista, tr = c.cfg.track, s = c.yo.sim; v.borroso = true; S = { t, k: 0 }; c.estado = 'corriendo'; c.t = Math.max(c.t, 1); s.dano.reset(); s.reparaLlantas(); const cam = tr.camino;
    const pon = (q, sv, d, vel) => { const m = cam.en(sv + tr.s0, d); q.sim.coloca(m.x, m.y, m.z, m.yaw, vel); q.sim.hint = Math.round((sv + tr.s0) / cam.paso); q.avance = q.max = sv; q.cp = tr.checkpoints.filter((z) => z < sv).length; q.fin = null; q.fuera = false; q.sim.dano.reset(); q.bot?.alRescatar(); };
    if (t.xz) { s.coloca(t.xz[0], 0, t.xz[1], t.xz[2], t.v ?? 26); s.hint = cam.proyecta(t.xz[0], t.xz[1]).i; c.yo.avance = c.yo.max = s.hint * cam.paso - tr.s0; } else pon(c.yo, t.s - (t.v ?? 45) * (t.calienta ?? 1), t.d ?? 2, t.v ?? 45);
    c.corredores.slice(1).forEach((q, i) => { const r = t.riv?.[i]; if (q.bot) q.bot.perfil = null; if (r) pon(q, t.s - (t.v ?? 45) * (t.calienta ?? 1) + r[0], r[1], t.v ?? 45); else pon(q, Math.min(tr.largo - 60, t.s > tr.largo / 2 ? 40 + i * 12 : tr.largo - 300 + i * 12), i * 3, 20); if (r && r[2]) q.bot.habilidad = r[2]; });
    for (const q of c.trafico.v) if (Math.hypot(q.x - s.x, q.z - s.z) < (t.limpia ?? 45)) q.s += 500; S.b = new A.claseBot(s, tr, t.hab ?? 0.95, 7, t.d ?? 2); S.b.carril = null; if (t.ruta) S.b.ruta = tr.rutas[t.ruta]; S.luz = 0;
    if (!t.xz) for (let i = 0; i < 90 * (t.calienta ?? 1); i++) { paso(c, s); if (i % 3 === 2 && i > 90 * (t.calienta ?? 1) - 60) v.frame(1 / 30); } else for (let i = 0; i < 6; i++) v.frame(1 / 30);
    for (const q of c.corredores) q.sim.ev.length = 0; S.p = { x: s.x, y: s.y, z: s.z, yaw: s.yaw };
    for (const [x, z, r] of t.barre ?? []) v.escena.constructor && c.cfg.track.tirada && (() => { const e = v.escena; e.basura.forEach((b) => b.idx.forEach((i) => { const o = e.bM; if (Math.hypot(o[i * 16 + 12] - x, o[i * 16 + 14] - z) < r) c.cfg.track.tirada.add(i); })); e.refresca(); })(); if (t.mundo) S.f = t.mundo; if (t.fija) { const [ds, d, h] = t.fija, m = cam.en(Math.min(cam.largo - 4, s.hint * cam.paso + ds), d); S.f = [m.x, m.y + h, m.z]; }
  };
  const paso = (c, s) => { const t = S.t, e = S.seg ?? 0; let i = t.recto ? { steer: 0, gas: 1, freno: 0, mano: false } : { ...S.b.step(1 / 90, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0) }; for (const a of t.accion ?? []) if (e >= a.a && e < a.b) { if (a.in) i = { ...i, ...a.in }; if (a.turbo) { s.carga = 1; i.turbo = true; a.turbo = 0; } if (a.truena) { s.ev.push({ t: 'suelta', f: 1 }); a.truena = 0; } if (a.pit) { a.pit = 0; const o = c.corredores[1], [fx, fz] = s.f; o.sim.coloca(s.x + fz * 2.05 - fx * 2.9, s.y, s.z - fx * 2.05 - fz * 2.9, s.yaw); o.sim.hint = s.hint; o.sim.vx = s.vx - fz * 4.5; o.sim.vz = s.vz + fx * 4.5; o.avance = o.max = c.yo.avance; } } c.step(1 / 90, i); };
  window.cuadro = async (n) => {
    const t = S.t, e = n / 30, k = Math.min(1, e / t.dur), kk = t.lineal ? k : suave(k); S.seg = e;
    if (t.gar) { const g = A.gar; for (const [a, s] of S.pre) if (e >= a && !S.hechos.has(a)) { S.hechos.add(a); g.pon(s); } if (t.llama && t.llama.some((z) => Math.abs(e - z) < 0.017)) g.llama(1); g.pausa = 9; g.update(1 / 30); g.giro.rotation.y = L(t.yaw[0], t.yaw[1], kk); g.giro.updateMatrixWorld(true); const c = A.cam; c.clearViewOffset(); c.aspect = innerWidth / innerHeight; c.fov = t.fov ?? 44; c.position.set(...V(t.cam[0], t.cam[1], kk)); c.lookAt(...V(t.mira, t.mira2, kk)); c.updateProjectionMatrix(); return pinta(A.scene, c); }
    const c = A.carrera, v = A.vista, s = c.yo.sim, lento = t.lento ?? 1; S.acc = (S.acc ?? 0) + 3 * lento; while (S.acc >= 1) { S.acc--; paso(c, s); } v.frame(lento / 30); c.avisos.length = 0; const q = v.cam.cam, P = S.p, al = 1 - Math.exp(-(t.sigue ?? 9) / 30), da = Math.atan2(Math.sin(s.yaw - P.yaw), Math.cos(s.yaw - P.yaw)); P.yaw += da * al; P.x = s.x; P.z = s.z; P.y += (s.y - P.y) * 0.5;
    if (t.juego) { v.pinta(); return A.r.domElement.toDataURL('image/jpeg', 0.94); }
    q.clearViewOffset(); q.aspect = innerWidth / innerHeight; q.fov = L(...(t.fov2 ? [t.fov ?? 58, t.fov2] : [t.fov ?? 58, t.fov ?? 58]), kk); const M = (o) => { const sn = Math.sin(P.yaw), cs = Math.cos(P.yaw); return [P.x + cs * o[0] + sn * o[2], P.y + o[1], P.z - sn * o[0] + cs * o[2]]; }, tb = (t.tiembla ?? 0.012) * Math.min(1, s.rapidez / 30); const pos = S.f ?? M(V(t.cam[0], t.cam[1], kk)); q.position.set(pos[0] + Math.sin(n * 2.1) * tb, pos[1] + Math.sin(n * 2.7) * tb, pos[2]); q.lookAt(...M(V(t.mira ?? [0, 0.6, 0], t.mira2, kk))); if (t.gira) q.rotateZ(t.gira); q.updateProjectionMatrix(); q.updateMatrixWorld();
    return pinta(v.scene, q);
  };
};
const G = new Map(); for (const t of T) { const k = `${t.pista ?? 'garaje'}|${t.coche}|${t.clima ?? 'luna'}`; (G.get(k) ?? G.set(k, []).get(k)).push(t); }
for (const [k, L] of G) {
  const [pista, coche, clima] = k.split('|'), { b, p, errores } = await abre({ movil: false, w: 1080, h: 1920, datos: { v: 1, ajustes: { tutorial: true, calidad: 'alto', clima }, racha: { dias: 0, mejor: 0, ultimo: '' }, packs: ['todo'], setup: { piezas: { carroceria: coche, pintura: 'paint_fabrica', rines: 'rin_fabrica', colorRines: 'rincolor_fabrica', neon: 'neon_apagado', ...(L[0].piezas ?? {}) } } } }); await manual(p); await p.evaluate(DIRECTOR);
  if (pista === 'garaje') { await p.evaluate(() => { window.__ut.garaje(); window.__ut.pruebas = true; }); await p.waitForTimeout(2500); } else { await p.evaluate((q) => { window.__ut.prefiere('carrera4', q); document.querySelector('[data-ir]').click(); }, pista); await carreraLista(p); await p.evaluate(() => { window.__ut.pruebas = true; window.__ut.estado = 'video'; }); }
  await p.addStyleTag({ content: '#ui{display:none!important}' });
  for (const t of L) {
    const t0 = Date.now(); await p.evaluate((t) => window.toma(t), t); const n = Math.round(t.dur * FPS);
    if (foto) { const F = t.fotos ?? [0.5]; let j = 0; for (let i = 0; i < n; i++) { const u = await p.evaluate((i) => window.cuadro(i), i); if (i === Math.floor(F[j] * n)) writeFileSync(`${out}/${t.id}-${j++}.jpg`, Buffer.from(u.split(',')[1], 'base64')); if (j >= F.length) break; } }
    else { const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '15', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', `${out}/_${t.id}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] }), fin = new Promise((r) => ff.on('close', r)); for (let i = 0; i < n; i++) { const u = await p.evaluate((i) => window.cuadro(i), i); if (!ff.stdin.write(Buffer.from(u.split(',')[1], 'base64'))) await new Promise((r) => ff.stdin.once('drain', r)); } ff.stdin.end(); if ((await fin) === 0) renameSync(`${out}/_${t.id}.mp4`, `${out}/${t.id}.mp4`); }
    console.log(t.id, n, 'cuadros', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  if (errores.length) console.log(k, errores.join('\n').slice(0, 1200)); await b.close();
}
