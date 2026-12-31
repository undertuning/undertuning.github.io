export type Zona = 'frente' | 'trasera' | 'izquierda' | 'derecha' | 'techo';
export const ZONAS: Zona[] = ['frente', 'trasera', 'izquierda', 'derecha', 'techo'];
export interface Dent { x: number; y: number; z: number; dx: number; dy: number; dz: number; r: number; depth: number }
export type Desprendible = 'defensaDelantera' | 'defensaTrasera' | 'spoiler';

/** Umbral de golpe (m/s contra la superficie) para que algo se marque. */
export const HIT_MIN = 2.2;

/** Estado de daño de un coche. Igual para todos: no lee ninguna pieza de tuning. */
export class Damage {
  zonas: Record<Zona, number> = { frente: 0, trasera: 0, izquierda: 0, derecha: 0, techo: 0 };
  dents: Dent[] = [];
  /** Focos rotos: delantero izq, delantero der, trasero izq, trasero der. */
  focos = [false, false, false, false];
  sueltas = new Set<Desprendible>();
  /** Lo que le queda al coche, de 100 a 0. Igual para todos: ni el coche ni las piezas lo cambian. */
  vida = 100; muerto = false;
  get fuego() { return this.vida < 20; }
  /** Bajo 35 el motor ya no entrega todo. */
  get fuerza() { return this.vida < 35 ? 0.88 : 1; }
  /** El fuego consume el coche: unos 20 s para llegar a la meta o a los pits. Devuelve true en el instante en que muere. */
  arde(dt: number) { if (this.muerto) return false; if (this.fuego) this.vida = Math.max(0, this.vida - dt); if (this.vida > 0) return false; this.muerto = true; this.version++; return true; }
  /** Pits: apaga el fuego y devuelve el motor a un estado decente. La lámina se queda golpeada. */
  arregla() { if (!this.muerto) this.vida = Math.max(this.vida, 70); }
  version = 0;

  /** p = punto local, (dx,dz) = dirección local hacia adentro, f = velocidad normal del golpe. */
  hit(px: number, py: number, pz: number, dx: number, dy: number, dz: number, f: number): Zona | null {
    if (f < HIT_MIN) return null;
    const zona: Zona = dy < -0.7 ? 'techo' : Math.abs(dz) * 1.0 > Math.abs(dx) ? (dz < 0 ? 'frente' : 'trasera') : dx < 0 ? 'izquierda' : 'derecha';
    const e = f - HIT_MIN; this.vida = Math.max(0, this.vida - Math.min(17, 0.36 * e ** 1.15));
    this.zonas[zona] = Math.min(1, this.zonas[zona] + 0.03 + e / 26);
    const depth = Math.min(0.26, 0.025 + e * 0.0105);
    this.dents.push({ x: px, y: py, z: pz, dx, dy, dz, r: 0.42 + Math.min(0.55, e * 0.035), depth });
    if (f > 7) {
      const izq = px > -0.35, der = px < 0.35;
      if (zona === 'frente') { if (izq) this.focos[0] = true; if (der && (f > 11 || !izq)) this.focos[1] = true; }
      if (zona === 'trasera') { if (izq) this.focos[2] = true; if (der && (f > 11 || !izq)) this.focos[3] = true; }
    }
    if (f > 13 && zona === 'frente' && this.zonas.frente > 0.7) this.sueltas.add('defensaDelantera');
    if (f > 13 && zona === 'trasera' && this.zonas.trasera > 0.7) { this.sueltas.add('defensaTrasera'); if (f > 17) this.sueltas.add('spoiler'); }
    if (zona === 'techo' && f > 8) this.sueltas.add('spoiler');
    this.version++;
    return zona;
  }
  /** 0 sin humo, 1 humo negro. */
  get humo() { return this.vida < 65 ? Math.min(1, (65 - this.vida) / 40) : 0; }
  get total() { return ZONAS.reduce((s, z) => s + this.zonas[z], 0) / 5; }
  reset() {
    for (const z of ZONAS) this.zonas[z] = 0;
    this.dents = []; this.focos = [false, false, false, false]; this.sueltas.clear(); this.vida = 100; this.muerto = false; this.version++;
  }
}
