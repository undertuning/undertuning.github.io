import type { RGB } from '../game/meshbuilder';

export interface Luz { x: number; y: number; z: number; r: number; g: number; b: number; rad: number }
/** Rejilla de luces puntuales para hornear el color de los vértices y para teñir a los coches. */
export class Luces {
  todas: Luz[] = []; private m = new Map<string, Luz[]>(); private C = 16;
  constructor(public amb: (nx: number, ny: number, nz: number, y: number, o: RGB) => void) {}
  pon(x: number, y: number, z: number, c: RGB, k: number, rad: number) {
    const l: Luz = { x, y, z, r: c[0] * k, g: c[1] * k, b: c[2] * k, rad }; this.todas.push(l); const C = this.C;
    for (let i = Math.floor((x - rad) / C); i <= Math.floor((x + rad) / C); i++) for (let j = Math.floor((z - rad) / C); j <= Math.floor((z + rad) / C); j++) { const q = `${i},${j}`; let a = this.m.get(q); if (!a) this.m.set(q, (a = [])); a.push(l); }
  }
  cerca(x: number, z: number) { return this.m.get(`${Math.floor(x / this.C)},${Math.floor(z / this.C)}`); }
  hornea = (x: number, y: number, z: number, nx: number, ny: number, nz: number, o: RGB) => {
    this.amb(nx, ny, nz, y, o); const a = this.cerca(x, z); if (!a) return;
    for (const l of a) {
      const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, q = d2 / (l.rad * l.rad); if (q >= 1) continue;
      const d = Math.sqrt(d2) || 1, nl = (nx * dx + ny * dy + nz * dz) / d, k = (1 - q) ** 2 * (0.22 + 0.9 * Math.max(0, nl)); o[0] += l.r * k; o[1] += l.g * k; o[2] += l.b * k;
    }
  };
}
