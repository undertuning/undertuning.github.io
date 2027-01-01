import { expect, test } from 'vitest';
import { CarSim, INPUT0 } from '../src/car/physics';
import { PASO } from '../src/modes/race';
import { BridgeTrack } from '../src/track/bridgeTrack';

test('soltar y volver a pisar truena el escape; acelerar normal y salir de un frenado, no', () => {
  const tr = new BridgeTrack(), s = new CarSim(), p = tr.salida(0), ev: string[] = []; s.coloca(p.x, p.y, p.z, p.yaw);
  const anda = (seg: number, i: Partial<ReturnType<typeof INPUT0>>) => { for (let t = 0; t < seg; t += PASO) { s.step(PASO, { ...INPUT0(), ...i }, tr); for (const e of s.ev) ev.push(e.t); s.ev.length = 0; } }, n = (t: string) => ev.filter((x) => x === t).length;
  anda(4, { gas: 1 }); expect(n('pisa') + n('suelta')).toBe(0); anda(0.25, {}); expect(n('suelta')).toBe(1); anda(0.3, { gas: 1 }); expect(n('pisa')).toBe(1);
  anda(0.3, { freno: 1 }); anda(0.5, { gas: 1 }); expect(n('pisa')).toBe(1);
});
