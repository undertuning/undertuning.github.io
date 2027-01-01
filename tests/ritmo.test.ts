import { describe, expect, it } from 'vitest';
import { nivelInicial, Ritmo } from '../src/game/ritmo';

/** Teléfono simulado: pantalla de `hz` y un costo por cuadro (ms) según el nivel gráfico. */
function corre(hz: number, costo: [number, number, number], nivel: 0 | 1 | 2 = 2, seg = 40, tiron = 0) {
  const r = new Ritmo(nivel, true, () => {}), v = 1000 / hz; let t = 1000, sim = 0, ult = 0; const pres: number[] = [], t0 = t; let n = 0;
  while (t < t0 + seg * 1000) { const d = r.tic(t, true); let c = 0.2; if (d) { sim += d; if (ult) pres.push(t - ult); ult = t; c = costo[r.nivel]; if (tiron && ++n % tiron === 0) c += 40; } t += Math.max(1, Math.ceil(c / v - 0.001)) * v; }
  const fin = pres.slice(-200), media = fin.reduce((a, b) => a + b, 0) / fin.length; return { r, fps: 1000 / media, var: Math.max(...fin) - Math.min(...fin), sim, real: (t - t0) / 1000 };
}
describe('ritmo de cuadros', () => {
  it('teléfono holgado: 60 parejos y no toca la calidad', () => { const x = corre(60, [5, 7, 11]); expect(x.fps).toBeCloseTo(60, 0); expect(x.r.nivel).toBe(2); expect(x.var).toBeLessThan(1); });
  it('pantalla de 120 Hz: se queda en 60 estables', () => { const x = corre(120, [4, 6, 11]); expect(x.fps).toBeCloseTo(60, 0); expect(x.r.nivel).toBe(2); expect(x.var).toBeLessThan(1); });
  it('le falta poco: baja un nivel y recupera 60', () => { const x = corre(60, [6, 12, 22]); expect(x.r.nivel).toBe(1); expect(x.fps).toBeCloseTo(60, 0); });
  it('teléfono lento: fija 30 parejos en vez de brincar', () => { const x = corre(60, [20, 24, 30]); expect(x.fps).toBeCloseTo(30, 0); expect(x.var).toBeLessThan(1); });
  it('si bajar calidad no ayuda, la devuelve', () => { const x = corre(60, [20, 20, 20]); expect(x.r.nivel).toBe(2); expect(x.fps).toBeCloseTo(30, 0); });
  it('90 Hz sin alcanzar: 45 parejos con calidad media o mejor', () => { const x = corre(90, [9, 13, 18]); expect(x.fps).toBeCloseTo(45, 0); expect(x.r.nivel).toBeGreaterThan(0); });
  it('el reloj del juego sigue al reloj real aunque haya tirones', () => { for (const x of [corre(60, [5, 7, 11], 2, 40, 90), corre(60, [20, 24, 30]), corre(120, [4, 6, 11])]) expect(Math.abs(x.sim - x.real)).toBeLessThan(0.15); });
  it('la primera apuesta depende del equipo', () => { expect(nivelInicial('ANGLE (Qualcomm, Adreno (TM) 740)', 8, 8)).toBe(2); expect(nivelInicial('Mali-G52 MC2', 4, 8)).toBe(1); expect(nivelInicial('Mali-G57 MC2', 2, 8)).toBe(0); expect(nivelInicial('PowerVR Rogue GE8320', 3, 8)).toBe(0); expect(nivelInicial('Apple GPU', undefined, 6)).toBe(2); });
});
it('un teléfono que quedó en ligero pero corre parejo recupera calidad', () => { const x = corre(60, [6, 9, 13], 0, 60); expect(x.r.nivel).toBe(2); expect(x.fps).toBeCloseTo(60, 0); });
it('pantalla limitada a 30 por ahorro de batería: 30 parejos con buena calidad', () => { const x = corre(30, [6, 9, 13], 0, 120); expect(x.r.nivel).toBe(2); expect(x.fps).toBeCloseTo(30, 0); });
it('si el nivel de arriba no alcanza, regresa y no insiste', () => { const x = corre(60, [6, 12, 22], 0, 90); expect(x.r.nivel).toBe(1); expect(x.fps).toBeCloseTo(60, 0); });
