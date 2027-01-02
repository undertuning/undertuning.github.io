import type { Track } from '../track/types';
import { CAR, CarSim, INPUT0, type Especificacion } from './physics';

/**
 * Carácter de cada coche. Están equilibrados: lo que uno gana en punta lo pierde en curva
 * (tests/especificaciones.test.ts vigila que ninguno se escape). Ninguna pieza ni pack toca estos números.
 * Factores sobre el coche base: vmax, aceleración, frenos, agarre y facilidad para cruzarlo.
 */
export const ESPECIFICACIONES: Record<string, Especificacion & { tipo: string }> = {
  auto_ronin_s: { tipo: 'Equilibrado, fácil de cruzar', vmax: 0.995, acel: 1, freno: 1, agarre: 1, derrape: 1.35 },
  auto_sakura_r: { tipo: 'Ligero, vive en las curvas', vmax: 0.99, acel: 1, freno: 1.05, agarre: 1.043, derrape: 1.05 },
  auto_kuro_gt: { tipo: 'Gran turismo, estable a fondo', vmax: 1.015, acel: 0.97, freno: 1.03, agarre: 0.995, derrape: 0.7 },
  auto_kaiju_gt: { tipo: 'Hecho para derrapar', vmax: 0.995, acel: 1.03, freno: 0.97, agarre: 0.99, derrape: 1.5 },
  auto_kitsune_h: { tipo: 'Compacto, frena tardísimo', vmax: 0.985, acel: 1.02, freno: 1.12, agarre: 1.07, derrape: 0.65 },
  auto_shogun_evo: { tipo: 'Rally: sale disparado', vmax: 0.985, acel: 1.1, freno: 1.02, agarre: 1.02, derrape: 0.85 },
  auto_bufalo_69: { tipo: 'Músculo: mucha fuerza, poco freno', vmax: 1.005, acel: 1.09, freno: 0.89, agarre: 0.96, derrape: 1.25 },
  auto_cometa_67: { tipo: 'La punta más alta', vmax: 1.025, acel: 0.97, freno: 0.92, agarre: 0.965, derrape: 1.1 },
  auto_raijin_x: { tipo: 'Cupé japonés, parejo en todo', vmax: 1.008, acel: 1, freno: 1, agarre: 1, derrape: 1.2 },
  body_kitsune: { tipo: 'Base neutra para armar a tu gusto', vmax: 1, acel: 1, freno: 1, agarre: 1, derrape: 1 },
  body_torii: { tipo: 'Cuadrado y firme', vmax: 1.005, acel: 0.98, freno: 1.05, agarre: 1.005, derrape: 0.85 },
};
export const especificacion = (carroceria: string) => ESPECIFICACIONES[carroceria] ?? ESPECIFICACIONES.body_kitsune;

export interface Ficha { vmax: number; a100: number; freno: number; agarre: number; derrape: number }
const PLANA = { suelo: () => ({ h: 0, borde: false }), colisiona() {} } as unknown as Track, hechas = new Map<string, Ficha>();
/** Mide al coche con la misma física de la carrera, en una recta plana. Nada de números inventados. */
export function mide(id: string): Ficha {
  const ya = hechas.get(id); if (ya) return ya; const esp = especificacion(id), P = 1 / 90, nuevo = (v = 0) => { const c = new CarSim(esp); c.coloca(0, 0, 0, 0, v); return c; };
  let c = nuevo(), t = 0, a100 = 0; while (t < 45) { c.step(P, { ...INPUT0(), gas: 1 }, PLANA); t += P; if (!a100 && c.vel >= 100 / 3.6) a100 = t; } const vmax = c.vel * 3.6;
  c = nuevo(100 / 3.6); const z = c.z; while (c.vel > 0.4) c.step(P, { ...INPUT0(), freno: 1 }, PLANA); const freno = c.z - z;
  c = nuevo(30); let g = 0; for (let i = 0; i < 90; i++) { c.step(P, { ...INPUT0(), steer: 1, gas: 0.6 }, PLANA); g = Math.max(g, (Math.abs(c.yawRate) * c.rapidez) / 9.81); }
  const f = { vmax: Math.round(vmax), a100: +a100.toFixed(2), freno: +freno.toFixed(1), agarre: +g.toFixed(2), derrape: Math.round(1 + ((esp.derrape - 0.65) / 0.85) * 9) }; hechas.set(id, f); void CAR; return f;
}
