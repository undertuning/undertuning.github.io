import { describe, expect, it } from 'vitest';
import { desbloqueada, RACHA0, registra, vigente } from '../src/modes/streak';

describe('racha', () => {
  it('suma en días seguidos, incluso al cambiar de año', () => { let r = registra(RACHA0, '2026-12-30'); expect(r.dias).toBe(1); r = registra(r, '2026-12-31'); r = registra(r, '2027-01-01'); expect(r).toEqual({ dias: 3, mejor: 3, ultimo: '2027-01-01' }); });
  it('el mismo día no suma dos veces', () => { const r = registra(RACHA0, '2026-12-30'); expect(registra(r, '2026-12-30')).toBe(r); });
  it('saltarse un día reinicia, pero conserva la mejor y lo ganado', () => { let r = { dias: 5, mejor: 5, ultimo: '2026-12-20' }; expect(vigente(r, '2026-12-21')).toBe(5); expect(vigente(r, '2026-12-22')).toBe(0); r = registra(r, '2026-12-23'); expect(r).toEqual({ dias: 1, mejor: 5, ultimo: '2026-12-23' }); expect(desbloqueada(r, 5)).toBe(true); expect(desbloqueada(r, 6)).toBe(false); });
  it('atrasar el reloj no regala días', () => { const r = { dias: 2, mejor: 2, ultimo: '2026-12-30' }; expect(registra(r, '2026-12-29')).toBe(r); });
});
