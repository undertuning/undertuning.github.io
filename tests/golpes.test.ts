import { describe, expect, it } from 'vitest';
import { CarSim, chocaCoches, INPUT0 } from '../src/car/physics';
import { Bot, PERFIL, type Dificultad } from '../src/modes/bot';
import { Carrera, PASO } from '../src/modes/race';
import { NudoTrack } from '../src/track/nudoTrack';
import type { Track } from '../src/track/types';
import { DEFAULT_SETUP, setupAleatorio } from '../src/tuning/setup';

const plano = { suelo: () => ({ h: 0, borde: false, gx: 0, gz: 0 }), colisiona() {} } as unknown as Track;
/** Un coche a v m/s recibe a otro por su izquierda; dz = qué tan atrás le pega. */
function pega(v: number, lat: number, dz: number, contra = false) {
  const a = new CarSim(), b = new CarSim(); a.coloca(0, 0, 0, 0, v); b.coloca(1.8, 0, dz, 0, v); b.vx = -lat; let max = 0;
  for (let t = 0; t < 2.5; t += PASO) { chocaCoches(a, b); b.coloca(50, 0, -50, 0); a.step(PASO, { ...INPUT0(), gas: 1, steer: contra && t > 0.3 ? Math.max(-1, Math.min(1, a.yaw * 2.5 + a.yawRate * 0.5)) : 0 }, plano); max = Math.max(max, Math.abs(a.yaw)); }
  return { a, max };
}
describe('golpes entre coches', () => {
  it('atrás y de costado saca la cola, y contravolantear la salva', () => { const s = pega(40, 4, -3), c = pega(40, 4, -3, true); expect(s.a.toque).toBe('cola'); expect(s.max).toBeGreaterThan(0.5); expect(Math.abs(s.a.yaw)).toBeGreaterThan(0.5); expect(Math.abs(c.a.yaw)).toBeLessThan(0.15); expect(c.a.rapidez).toBeGreaterThan(35); });
  it('a media puerta avienta de lado sin girarlo', () => { const { a, max } = pega(40, 4, -0.3); expect(a.toque).toBe('lado'); expect(a.x).toBeLessThan(-0.9); expect(a.x).toBeGreaterThan(-4); expect(max).toBeLessThan(0.05); });
  it('un roce o un golpe casi parado no cruza a nadie', () => { expect(pega(40, 1, -3).a.toques).toBe(0); expect(pega(5, 4, -3).max).toBeLessThan(0.1); });
  it('el que pega sale menos movido que el que recibe', () => { const a = new CarSim(), b = new CarSim(); a.coloca(0, 0, 0, 0, 40); b.coloca(1.8, 0, -3, 0, 40); b.vx = -5; chocaCoches(a, b); expect(Math.abs(a.yawRate)).toBeGreaterThan(3 * Math.abs(b.yawRate)); });
});
describe('dificultad', () => {
  const corre = (dificultad: Dificultad, semilla: number) => { const t = new NudoTrack(), c = new Carrera({ modo: 'carrera4', track: t, tramo: 't', semilla, dificultad, jugador: { nombre: 'a', setup: DEFAULT_SETUP }, rivales: [0.55, 0.7, 0.85].map((habilidad, i) => ({ nombre: `b${i}`, setup: setupAleatorio(i), habilidad, bot: true })) }), p = new Bot(c.yo.sim, t, 0.7, 9, 2); p.perfil = PERFIL.medio; let choques = 0; while (c.corredores.some((q) => q.fin === null && !q.fuera) && c.t < 200 && !c.perdio) { if (c.t < 1) p.atorado = 0; if (p.atorado > 2.2) { c.rescata(); p.alRescatar(); } c.step(PASO, p.step(PASO, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0)); for (const q of c.corredores) { if (q === c.yo) choques += q.sim.ev.filter((e) => e.t === 'toque').length; q.sim.ev = []; } } return { primero: Math.min(...c.corredores.slice(1).map((q) => q.fin ?? 999)), intentos: c.corredores.slice(1).reduce((s, q) => s + q.bot!.cuenta.intentos, 0), vivos: c.corredores.filter((q) => q.fin !== null).length, choques }; };
  it('cada nivel corre más rápido y busca más el golpe que el anterior', () => { const R = (['facil', 'medio', 'dificil'] as const).map((d) => [3, 8, 21].map((s) => corre(d, s))), m = (i: number, k: 'primero' | 'intentos') => R[i].reduce((s, q) => s + q[k], 0) / 3; console.log(JSON.stringify(R)); expect(m(0, 'primero')).toBeGreaterThan(m(1, 'primero') + 2); expect(m(1, 'primero')).toBeGreaterThan(m(2, 'primero') + 2); expect(m(2, 'intentos')).toBeGreaterThan(m(0, 'intentos') * 1.5); for (const q of R.flat()) expect(q.vivos).toBeGreaterThanOrEqual(3); }, 60000);
  it('un bot solo termina El Nudo casi sin golpes, aunque el tráfico se le cierre', () => { for (const s of [3, 8, 21]) { const t = new NudoTrack(), c = new Carrera({ modo: 'contrarreloj', track: t, tramo: 't', semilla: s, jugador: { nombre: 'a', setup: DEFAULT_SETUP }, rivales: [] }), b = new Bot(c.yo.sim, t, 0.9, s, 2); while (c.yo.fin === null && c.t < 120) { if (b.atorado > 2.2) { c.rescata(); b.alRescatar(); } c.step(PASO, b.step(PASO, c.yo.avance, c.trafico, [c.yo.sim], 0)); } expect(c.yo.sim.dano.vida).toBeGreaterThan(85); expect(c.yo.fin).not.toBeNull(); } });
});
