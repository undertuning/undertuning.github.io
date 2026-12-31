import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Carrera, Config, PASO } from '../src/modes/race';
import { BridgeTrack } from '../src/track/bridgeTrack';
import { CityTrack } from '../src/track/cityTrack';
import { NudoTrack } from '../src/track/nudoTrack';
import { DEFAULT_SETUP, setupAleatorio } from '../src/tuning/setup';
import { Bot } from '../src/modes/bot';
import { CarSim } from '../src/car/physics';

const cfg = (track: BridgeTrack | CityTrack | NudoTrack, n = 3, setup = DEFAULT_SETUP): Config => ({ modo: 'carrera4', track, tramo: 't', semilla: 5, jugador: { nombre: 'Yo', setup }, rivales: Array.from({ length: n }, (_, i) => ({ nombre: `B${i}`, setup: setupAleatorio(i), habilidad: 0.5 + i * 0.2, bot: true })) });

/** Corre la carrera completa con un piloto automático también en el coche del jugador. */
export function corre(track: BridgeTrack | CityTrack | NudoTrack, hab = 0.8, setup = DEFAULT_SETUP, max = 400) {
  const c = new Carrera(cfg(track, 3, setup)), piloto = new Bot(c.yo.sim, track, hab, 99, track.id === 'puente' ? 7.4 : 0); let golpes = 0, maxF = 0;
  while (c.corredores.some((x) => x.fin === null) && c.t < max) { const i = piloto.step(PASO, c.yo.avance, c.trafico, c.corredores.map((q) => q.sim), 0); if (piloto.atorado > 2.2 && c.estado === 'corriendo') { c.rescata(); piloto.alRescatar(); } c.step(PASO, i); for (const q of c.corredores) { for (const e of q.sim.ev) if (e.t === 'golpe') { golpes++; maxF = Math.max(maxF, e.f); } q.sim.ev = []; } }
  return { c, golpes, maxF };
}
describe('carreras completas sin dibujar', () => {
  it('Puente Infinito: los 4 llegan y el sprint dura entre 2.5 y 4 minutos', () => {
    const { c, golpes, maxF } = corre(new BridgeTrack()); const T = c.corredores.map((x) => x.fin);
    console.log('puente', T.map((t) => t?.toFixed(1)), 'golpes', golpes, 'max', maxF.toFixed(1)); for (const t of T) { expect(t).not.toBeNull(); expect(t!).toBeGreaterThan(150); expect(t!).toBeLessThan(240); }
  });
  it('Ciudad Callejera: los 4 llegan a la meta', () => {
    const { c, golpes, maxF } = corre(new CityTrack()); console.log('ciudad', c.corredores.map((x) => x.fin?.toFixed(1) ?? `X@${x.avance.toFixed(0)} ${x.sim.x.toFixed(0)},${x.sim.z.toFixed(0)}`), 'largo', c.cfg.track.largo.toFixed(0), 'golpes', golpes, 'max', maxF.toFixed(1)); for (const x of c.corredores) expect(x.fin).not.toBeNull();
  });
  it('El Nudo: los 4 llegan a la meta', () => { const { c, golpes } = corre(new NudoTrack()); console.log('nudo', c.corredores.map((x) => x.fin?.toFixed(1) ?? `X@${x.avance.toFixed(0)}`), 'golpes', golpes); for (const x of c.corredores) { expect(x.fin).not.toBeNull(); expect(x.fin!).toBeGreaterThan(65); expect(x.fin!).toBeLessThan(130); } });
  it('el tuning no cambia ni un milímetro la física', () => {
    const OTRO = setupAleatorio(12345); OTRO.piezas.carroceria = DEFAULT_SETUP.piezas.carroceria;
    const a = corre(new BridgeTrack(120, 1500), 0.8, DEFAULT_SETUP), b = corre(new BridgeTrack(120, 1500), 0.8, OTRO); expect(a.c.yo.fin).toBe(b.c.yo.fin); expect(a.c.yo.sim.x).toBe(b.c.yo.sim.x);
    for (const f of ['src/car/physics.ts', 'src/car/damage.ts', 'src/modes/bot.ts', 'src/track/traffic.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/from '.*tuning/); void CarSim;
  });
});
