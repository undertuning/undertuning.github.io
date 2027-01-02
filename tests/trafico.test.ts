import { expect, test } from 'vitest';
import { CarSim } from '../src/car/physics';
import { PASO } from '../src/modes/race';
import { BridgeTrack } from '../src/track/bridgeTrack';
import { NudoTrack } from '../src/track/nudoTrack';
import { Trafico } from '../src/track/traffic';

const choca = () => { const tr = new BridgeTrack(), T = new Trafico(tr, 7), q = T.v.find((v) => v.dir > 0 && v.s > 400)!, c = new CarSim(), m = tr.camino.en(q.s - 3.6, q.d); c.coloca(m.x, m.y, m.z, m.yaw, 50); for (let i = 0; i < 40 && !q.gol.length; i++) { T.choca(c); c.x += c.vx * PASO; c.z += c.vz * PASO; T.step(PASO); } return { tr, T, q, c }; };
test('un coche de tráfico chocado se queda abollado', () => { const { q } = choca(); expect(q.golpeado).toBe(true); expect(q.gol.length).toBe(1); expect(q.gol[0].z).toBeLessThan(0); expect(q.gol[0].f).toBeGreaterThan(0.3); });
test('sigue chocado mientras alguien lo pueda ver y se repara cuando ya pasaron todos', () => {
  const { tr, T, q, c } = choca(), otro = new CarSim(), pon = (s: CarSim, ds: number) => { const m = tr.camino.en(q.s + ds, 7.4); s.coloca(m.x, m.y, m.z, m.yaw, 30); };
  pon(c, 300); pon(otro, -250); T.restaura([c, otro]); expect(q.gol.length).toBe(1); // el último todavía viene
  pon(otro, 60); T.restaura([c, otro]); expect(q.golpeado).toBe(true); // apenas lo pasó
  pon(otro, 220); T.restaura([c, otro]); expect(q.golpeado).toBe(false); expect(q.gol.length).toBe(0); expect([q.ox, q.oz, q.oyaw]).toEqual([0, 0, 0]);
});
test('hay cinco tipos de vehículos y los que vienen atrás de un accidente hacen fila', () => {
  const T = new Trafico(new BridgeTrack(), 3); expect(new Set(T.v.map((q) => q.tipo)).size).toBe(5);
  const { T: U, q } = choca(), d = { ...T.v[0], id: 999, s: q.s - 60, d: q.d, dd: q.d, va: q.d, dir: 1 as const, v: 25, vact: 25, golpeado: false, gol: [], tipo: 0 as const, ox: 0, oz: 0, oyaw: 0 }; U.v = [q, d]; for (let t = 0; t < 12; t += PASO) U.step(PASO); if (Math.abs(q.ox) < 1.2) expect(d.s).toBeLessThan(q.s - 3.5);
});

const gente = (t: string) => { const tr = t === 'puente' ? new BridgeTrack() : new NudoTrack(), T = new Trafico(tr, 11), c = new CarSim(); return { tr, T, c }; };
test('el tráfico reacciona: cambia de carril con direccional, se orilla y algunos se cierran con tiempo de esquivarlos', () => {
  for (const t of ['puente', 'nudo']) { const { tr, T, c } = gente(t); let s = 300, cambios = 0, sinAviso = 0, cierres = 0, peor = 9; const d0 = T.v.map((q) => q.dd), luz = T.v.map(() => 0);
    for (let i = 0; i < 90 * 40 && s < tr.camino.largo - 400; i++) { s += 50 * PASO; const d = t === 'puente' ? 7.4 : 2, m = tr.camino.en(s, d); c.coloca(m.x, m.y, m.z, m.yaw, 50); T.step(PASO, false, [c]); T.v.forEach((q, k) => { if (q.luz) luz[k] += PASO; if (Math.abs(q.dd - d0[k]) > 1.5) { cambios++; if (luz[k] < 0.25 && Math.abs(q.s - s) < 400) sinAviso++; const ds = q.s - s; if (q.dir > 0 && q.animo === 'bravo' && Math.abs(q.dd - d) < 2 && ds > 0 && ds < 60) { cierres++; peor = Math.min(peor, ds / Math.max(1, 50 - q.vact)); } d0[k] = q.dd; } if (!q.luz) luz[k] = 0; }); }
    expect(cambios).toBeGreaterThan(3); expect(sinAviso).toBe(0); if (cierres) expect(peor).toBeGreaterThan(0.55); }
});
test('ningún vehículo golpeado queda flotando ni atraviesa el barandal', () => {
  for (const t of ['puente', 'nudo']) { const { tr, T, c } = gente(t); let n = 0; for (const q of T.v.filter((v) => v.dir > 0 && !v.cam && v.s > 300).slice(0, 14)) { const m = tr.camino.en(q.s - 3.4, q.d + 0.7); c.coloca(m.x, m.y, m.z, m.yaw, 55); for (let i = 0; i < 90 * 3; i++) { if (i < 30) { T.choca(c); c.x += c.vx * PASO; c.z += c.vz * PASO; } T.step(PASO); } if (!q.golpeado) continue; n++; const h = tr.suelo(q.x, q.z, q.y + 0.4).h; expect(Math.abs(h - q.y)).toBeLessThan(0.45); } expect(n).toBeGreaterThan(4); }
});
