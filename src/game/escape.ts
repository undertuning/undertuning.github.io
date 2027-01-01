import { Color, Matrix4, Vector3 } from 'three';
import { lumbre } from './materials';
import { Nube } from './particulas';

export interface Boca { x: number; y: number; z: number; r: number; /** Hacia dónde apunta, en radianes: 0 atrás, positivo hacia +x. */ giro?: number }

/**
 * Fuego del escape: núcleo blanco azulado en la boca y flama deshilachada que cambia de forma cada cuadro.
 * Además prende una luz de verdad: pinta la defensa, el piso mojado y el humo que tenga cerca.
 */
export class FuegoEscape {
  private nube = new Nube(90); malla = this.nube.malla; private v = new Vector3(); private d = new Vector3(); private c = new Color();
  empieza(_dt: number) { this.nube.empieza(); }
  /** marco = matriz de la carrocería; k = fuerza 0..1; turbo 0..1; grande 0..1 = explosión al volver a pisar. */
  pon(marco: Matrix4, bocas: Boca[], k: number, turbo: number, color: Color, vel: number, grande = 0) {
    if (k <= 0.03) return; const c = this.c.copy(color).convertLinearToSRGB(), R = Math.random, pares = bocas.length > 2; let sx = 0, sy = 0, sz = 0;
    for (const b of bocas) {
      const gi = b.giro ?? 0; this.v.set(b.x, b.y, b.z).applyMatrix4(marco); this.d.set(Math.sin(gi), 0.03, -Math.cos(gi)).transformDirection(marco); const { x, y, z } = this.v, { x: dx, y: dy, z: dz } = this.d;
      const L = (0.36 + 0.36 * k + turbo * 0.62 + grande * 0.55 + Math.min(0.14, vel * 0.0025)) * (0.84 + 0.32 * R()) * (pares ? 0.85 : 1), A = b.r * (3.1 + k * 1.5 + turbo * 0.8 + grande * 2.1), n = pares ? 5 : 6 + Math.round(grande * 2); sx += x + dx * L * 0.5; sy += y; sz += z + dz * L * 0.5;
      const pon = (q: number, s: number, t: number, a: number, cr: number, cg: number, cb: number, j = 0) => this.nube.pon({ x: x + dx * q + (R() - 0.5) * j, y: y + dy * q + (R() - 0.5) * j + q * q * 0.06, z: z + dz * q + (R() - 0.5) * j, s, t, giro: R() * 6.28, cara: Math.floor(R() * 4), fuego: true, r: cr, g: cg, b: cb, a, piso: -99, alto: 1 });
      pon(L * 0.45, A * 5.2, 0.02, 0.1 * k, c.r * 0.9, c.g * 0.6, c.b * 0.6); // resplandor en el aire
      for (let i = 0; i < n; i++) { const u = (i + 0.3 + R() * 0.4) / n; pon(u * L, A * (1 + Math.sin(u * 2.6) * 1.05) * (0.85 + R() * 0.35), 0.1 + u * u * 0.72, Math.min(0.82, 0.3 + k * 0.5) * (1 - u * 0.25), c.r, c.g, c.b, A * 0.32 * u); }
      for (let i = 0; i < 3; i++) pon((0.03 + i * 0.075) * (1 + turbo * 1.1), A * (1.05 - i * 0.2), 0.02, (0.9 - i * 0.24) * (0.5 + 0.5 * k), 0.42, 0.68, 1.25); // núcleo caliente, pegado a la boca
    }
    const n = bocas.length, f = k * (0.78 + 0.34 * R()) * (1 + grande * 0.45 + turbo * 0.15); lumbre.suma(sx / n, sy / n + 0.06, sz / n, 2.9 + grande * 1.3 + turbo * 0.4, c.r * 1.12 * f, c.g * 0.92 * f, c.b * 0.8 * f);
  }
  termina(ojo?: { x: number; y: number; z: number }) { this.nube.termina(ojo); }
  muestra(on: boolean) { this.nube.muestra(on); }
  dispose() { this.nube.dispose(); }
}
