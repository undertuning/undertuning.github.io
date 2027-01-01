import { expect, test } from 'vitest';
import { CarSim } from '../src/car/physics';
import { PASO } from '../src/modes/race';
import { BridgeTrack } from '../src/track/bridgeTrack';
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
  const { T: U, q } = choca(), d = { ...T.v[0], id: 999, s: q.s - 60, d: q.d, dir: 1 as const, v: 25, vact: 25, golpeado: false, gol: [], tipo: 0 as const, ox: 0, oz: 0, oyaw: 0 }; U.v = [q, d]; for (let t = 0; t < 12; t += PASO) U.step(PASO); if (Math.abs(q.ox) < 1.2) expect(d.s).toBeLessThan(q.s - 3.5);
});
