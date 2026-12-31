// Graba los temas a public/musica. Uso: npm run dev, y en otra terminal: node tools/musica/graba.mjs   (necesita ffmpeg)
import { execFileSync, spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { abre } from '../lib.mjs';
const { b, p } = await abre({});
const cuales = process.argv.slice(2); for (const t of cuales.length ? cuales : ['menu', 'puente', 'ciudad', 'asfalto', 'corriente', 'turno']) {
  const r = await p.evaluate(async (t) => { const m = await import('/tools/musica/compon.ts'), q = await m.dibuja(t), una = m.duracion(t), H = q.sampleRate, a = Math.round((una - 0.3) * H), n = Math.round((una + 0.8) * H), L = q.getChannelData(0).subarray(a, a + n), R = q.getChannelData(1).subarray(a, a + n); let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const k = 0.89 / pk, o = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[i * 2] = L[i] * k * 32767; o[i * 2 + 1] = R[i] * k * 32767; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { una, pk, b: btoa(s) }; }, t);
  const w = `/tmp/ut-${t}.pcm`; writeFileSync(w, Buffer.from(r.b, 'base64')); const E = ['-f', 's16le', '-ar', '44100', '-ac', '2', '-i', w], mide = spawnSync('ffmpeg', ['-hide_banner', ...E, '-af', 'volumedetect', '-f', 'null', '-']).stderr.toString(), dB = Math.min(-0.5, -18.5 - +/mean_volume: ([-\d.]+)/.exec(mide)[1]); /* mismo volumen para todas, sin comprimir */ execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...E, '-af', `volume=${dB}dB`, '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', `public/musica/${t}.m4a`]); rmSync(w); console.log(t, r.una.toFixed(3), 's, pico', r.pk.toFixed(2));
}
await b.close();
