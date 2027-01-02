import { describe, expect, it } from 'vitest';
import { Carrera, PASO } from '../src/modes/race';
import { Bot } from '../src/modes/bot';
import { INPUT0 } from '../src/car/physics';
import { TrazoTrack } from '../src/track/trazoTrack';
import { mueblesT, trazo } from '../src/track/trazoLayout';
import { setupAleatorio } from '../src/tuning/setup';
const corre = (id: 'costa' | 'sierra', hab: number, dificultad?: 'facil' | 'medio' | 'dificil') => {
  const tr = new TrazoTrack(id), c = new Carrera({ modo: 'carrera4', track: tr, tramo: 't', semilla: 7, dificultad, jugador: { nombre: 'yo', setup: setupAleatorio(1, { carroceria: 'auto_kaiju_gt' }) }, rivales: [0.8, 0.7, 0.6].map((h, i) => ({ nombre: 'b' + i, setup: setupAleatorio(i + 3), habilidad: h, bot: true })) }), b = new Bot(c.yo.sim, tr, hab, 5, 2); let g = 0, off = 0, res = 0;
  for (let i = 0; i < 90 * 400 && c.estado !== 'fin'; i++) { c.step(PASO, c.t < 0 ? INPUT0() : b.step(PASO, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0)); for (const q of c.corredores) { for (const e of q.sim.ev) if (e.t === 'golpe' && e.f > 5) g++; q.sim.ev.length = 0; } for (const a of c.avisos) if (a.t === 'rescate') res++; c.avisos.length = 0; const y = c.yo.sim; if (!y.suelo) off++; if (b.atorado > 1.6) { c.rescata(); b.alRescatar(); } }
  return { t: +c.t.toFixed(1), estado: c.estado, g, off: +(off / 90).toFixed(1), res, fin: c.corredores.map((q) => (q.fin ? +q.fin.toFixed(1) : Math.round(q.avance))), dano: Math.round(c.yo.sim.dano.vida) };
};
describe('pistas por tramos', () => {
  it('el ancho siempre deja pasar cuatro coches en la salida y dos en lo más angosto', () => { for (const id of ['costa', 'sierra'] as const) { const t = trazo(id); expect(Math.min(...t.road)).toBeGreaterThan(5); expect(t.pared[10]).toBeGreaterThan(7); } });
  it('ningún mueble estorba la rodada en pavimento', () => { const t = trazo('costa'); for (const m of mueblesT('costa')) if (t.zona[Math.round(m.s / 2)] !== 'playa') expect(Math.abs(t.camino.proyecta(m.x, m.z, Math.round(m.s / 2)).d)).toBeGreaterThan(t.road[Math.round(m.s / 2)] - 0.2); });
  it('los bots terminan Costa Neón', () => { const r = corre('costa', 0.85); expect(r.estado).toBe('fin'); }, 120000);
  it('los bots terminan Sierra Colmillo', () => { const r = corre('sierra', 0.85); expect(r.estado).toBe('fin'); }, 120000);
});
