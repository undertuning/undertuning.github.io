import { describe, expect, it } from 'vitest';
import { ESPECIFICACIONES, mide } from '../src/car/especificaciones';
import { Bot } from '../src/modes/bot';
import { Carrera, PASO } from '../src/modes/race';
import { BridgeTrack } from '../src/track/bridgeTrack';
import { CityTrack } from '../src/track/cityTrack';
import { NudoTrack } from '../src/track/nudoTrack';
import { TrazoTrack } from '../src/track/trazoTrack';
import { PIEZAS } from '../src/tuning/catalog';
import { DEFAULT_SETUP } from '../src/tuning/setup';
import { toca, type Caja } from '../src/ui/controles';

const vuelta = (id: string, p: string) => { const tr = p === 'puente' ? new BridgeTrack() : p === 'ciudad' ? new CityTrack() : p === 'nudo' ? new NudoTrack() : new TrazoTrack(p as 'costa'), s = structuredClone(DEFAULT_SETUP); s.piezas.carroceria = id; const c = new Carrera({ modo: 'contrarreloj', track: tr, tramo: 't', semilla: 5, densidad: 0.01, jugador: { nombre: 'y', setup: s }, rivales: [] }), b = new Bot(c.yo.sim, tr, p === 'puente' ? 1 : 0.6, 9, p === 'puente' ? 7.4 : 0); (b as unknown as { r: () => number }).r = () => 1; while (c.yo.fin === null && c.t < 300 && !c.perdio) { const i = b.step(PASO, c.yo.avance, c.trafico, [c.yo.sim], 0); if (b.atorado > 2.2) c.rescata(); c.step(PASO, i); c.yo.sim.ev.length = 0; } return c.yo.fin!; };
describe('coches', () => {
  const ids = PIEZAS.filter((p) => p.slot === 'carroceria').map((p) => p.id);
  it('todos tienen especificación, ninguno se vende y sus datos salen de la física', () => { for (const id of ids) { expect(ESPECIFICACIONES[id], id).toBeDefined(); expect(['gratis', 'racha']).toContain(PIEZAS.find((p) => p.id === id)!.origen); const f = mide(id); expect(f.vmax).toBeGreaterThan(235); expect(f.vmax).toBeLessThan(262); expect(f.a100).toBeGreaterThan(2); expect(f.freno).toBeLessThan(26); } expect(mide('auto_cometa_67').vmax).toBeGreaterThan(mide('auto_kitsune_h').vmax); expect(mide('auto_shogun_evo').a100).toBeLessThan(mide('auto_kuro_gt').a100); expect(mide('auto_kitsune_h').freno).toBeLessThan(mide('auto_bufalo_69').freno); });
  it('ninguno domina: promediando las cinco pistas quedan a menos de 2 % entre sí', () => { const r = ids.map(() => 0); for (const t of ['puente', 'ciudad', 'nudo', 'costa', 'sierra']) { const v = ids.map((i) => vuelta(i, t)), m = v.reduce((a, b) => a + b) / v.length; v.forEach((q, i) => { r[i] += q / m / 5; }); } console.log("equilibrio", (Math.max(...r) / Math.min(...r)).toFixed(4)); expect(Math.max(...r) / Math.min(...r)).toBeLessThan(1.02); }, 60000);
});
describe('botones táctiles', () => {
  const B: Caja[] = [{ id: 'iz', x0: 0, x1: 90, y0: 0, y1: 120 }, { id: 'de', x0: 98, x1: 188, y0: 0, y1: 120 }, { id: 'freno', x0: 500, x1: 590, y0: 0, y1: 120 }, { id: 'mano', x0: 594, x1: 700, y0: 0, y1: 120 }];
  it('un dedo entre freno y derrape oprime los dos', () => { expect(toca(B, 592, 60).sort()).toEqual(['freno', 'mano']); expect(toca(B, 540, 60)).toEqual(['freno']); expect(toca(B, 660, 60)).toEqual(['mano']); });
  it('izquierda y derecha nunca a la vez; fuera de los botones no hay nada', () => { expect(toca(B, 92, 60)).toEqual(['iz']); expect(toca(B, 97, 60)).toEqual(['de']); expect(toca(B, 350, 60)).toEqual([]); });
});
