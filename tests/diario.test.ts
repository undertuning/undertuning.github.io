import { describe, expect, it } from 'vitest';
import { fechaMX, leeReto, tramoDe, tramoPorId } from '../src/track/daily';
import { CityTrack } from '../src/track/cityTrack';
import { BridgeTrack } from '../src/track/bridgeTrack';
import { Trafico } from '../src/track/traffic';

describe('tramo del día', () => {
  it('usa el día de Ciudad de México, no el del teléfono', () => {
    expect(fechaMX(new Date('2026-12-31T05:59:59Z'))).toBe('2026-12-30'); expect(fechaMX(new Date('2026-12-31T06:00:01Z'))).toBe('2026-12-31');
  });
  it('misma fecha, mismo tramo; fechas distintas varían', () => {
    expect(tramoDe('2026-12-30')).toEqual(tramoDe('2026-12-30')); const T = Array.from({ length: 60 }, (_, i) => tramoDe(fechaMX(new Date(Date.UTC(2027, 0, 1 + i, 18)))));
    expect(new Set(T.map((t) => t.semilla)).size).toBe(60); expect(new Set(T.map((t) => t.pista)).size).toBe(2); expect(tramoPorId('dia-2027-01-05')).toEqual(tramoDe('2027-01-05'));
  });
  it('un año de tramos cabe en las pistas y repite tráfico idéntico', () => {
    for (let i = 0; i < 365; i++) {
      const t = tramoDe(fechaMX(new Date(Date.UTC(2027, 0, 1 + i, 18)))), p = t.pista === 'puente' ? new BridgeTrack(t.s0, t.largo) : new CityTrack(t.desde, t.hasta);
      expect(p.largo).toBeGreaterThan(900); expect(p.s0 + p.largo).toBeLessThan(p.camino.largo - 60); for (let k = 1; k < p.checkpoints.length; k++) expect(p.checkpoints[k]).toBeGreaterThan(p.checkpoints[k - 1]);
      if (i % 40 === 0) { const a = new Trafico(p, t.semilla, t.densidad), b = new Trafico(p, t.semilla, t.densidad); expect(a.v.map((q) => [q.s, q.d, q.tipo])).toEqual(b.v.map((q) => [q.s, q.d, q.tipo])); }
    }
  });
  it('lee retos válidos y descarta basura', () => {
    expect(leeReto('?reto=dia-2026-12-30~83450~Ana')).toEqual({ tramo: 'dia-2026-12-30', tiempo: 83.45, nombre: 'Ana' }); expect(leeReto('?reto=dia-2026-12-30~83450~%3Cimg%20src%3Dx%3E')!.nombre).toBe('img srcx');
    for (const q of ['', '?reto=x', '?reto=otro~9000~A', '?reto=libre-puente~abc~A', '?reto=libre-puente~10~A']) expect(leeReto(q)).toBeNull();
  });
});
