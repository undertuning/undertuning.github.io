import type { CarSim } from '../car/physics';

export type TrackId = 'nudo' | 'puente' | 'ciudad' | 'costa' | 'sierra';
export const PISTAS: { id: TrackId; nombre: string; lema: string }[] = [{ id: 'nudo', nombre: 'El Nudo', lema: 'Curvas, puentes que se cruzan y doble sentido' }, { id: 'puente', nombre: 'Puente Infinito', lema: 'Recta, tráfico en contra y rebufo' }, { id: 'ciudad', nombre: 'Ciudad Callejera', lema: 'Callejones, rampas y atajos' }, { id: 'costa', nombre: 'Costa Neón', lema: 'Siete pisos en derrape y meta en la playa' }, { id: 'sierra', nombre: 'Sierra Colmillo', lema: 'Montaña larga para conocer tu coche' }];
export const nombrePista = (id: TrackId) => PISTAS.find((p) => p.id === id)!.nombre;
/** `gx`,`gz`: pendiente cuando se pisa una rampa; así las llantas saben con qué velocidad las empuja hacia arriba. */
export interface Suelo { h: number; borde: boolean; gx?: number; gz?: number; /** 1 = pavimento seco; la arena y el pasto agarran menos. */ agarre?: number }
export interface Muestra { x: number; y: number; z: number; yaw: number; k: number }

/** Contrato entre la pista (lógica pura) y el resto del juego. */
export interface Track {
  id: TrackId; nombre: string; largo: number;
  camino: Camino;
  /** Avance de cada checkpoint a lo largo del camino principal; el último es la meta. */
  checkpoints: number[];
  suelo(x: number, z: number, y: number, c?: CarSim): Suelo;
  colisiona(c: CarSim, dt: number): void;
  /** Avance efectivo (cuenta también los atajos). */
  avance(c: CarSim): number;
  salida(slot: number): { x: number; y: number; z: number; yaw: number };
  /** Posición segura para rescate cerca del avance s. */
  rescate(s: number, c: CarSim): { x: number; y: number; z: number; yaw: number };
  enPits(c: CarSim): boolean;
  /** Anchos del tramo, donde cambian: rodada, pared y techo. */ ancho?(s: number): { road: number; pared: number; techo: number }; /** Agarre del piso a lo largo del camino. */ agarre?(s: number): number; /** Único tramo con tráfico. */ zonaTrafico?: [number, number];
  /** Muebles ya tumbados en esta carrera, por su número. */ rotos?: Set<number>; reinicia?(): void;
  /** Rutas que puede tomar un bot entre checkpoints. */
  rutas: Ruta[];
  /** Tráfico: carriles de cada sentido y calles que cruzan por arriba o por abajo. Sin esto, uno por sentido. */
  carriles?: { propio: number[]; contra: number[] }; cruces?: Camino[];
}
export interface Ruta { id: string; nombre: string; atajo: boolean; desde: number; hasta: number; camino: Camino; ancho: number }

/** Polilínea densa con avance s y distancia lateral d (+d = derecha). */
export class Camino {
  X: Float32Array; Y: Float32Array; Z: Float32Array; A: Float32Array; K: Float32Array; n: number; largo: number;
  constructor(public paso: number, pts: { x: number; y: number; z: number }[]) {
    const n = (this.n = pts.length); this.largo = (n - 1) * paso;
    this.X = new Float32Array(n); this.Y = new Float32Array(n); this.Z = new Float32Array(n); this.A = new Float32Array(n); this.K = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.X[i] = pts[i].x; this.Y[i] = pts[i].y; this.Z[i] = pts[i].z; }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); this.A[i] = Math.atan2(this.X[b] - this.X[a], this.Z[b] - this.Z[a]); }
    for (let i = 1; i < n; i++) { let d = this.A[i] - this.A[i - 1]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; this.A[i] = this.A[i - 1] + d; }
    for (let i = 1; i < n - 1; i++) this.K[i] = (this.A[i + 1] - this.A[i - 1]) / (2 * paso);
  }
  /** Punto a distancia s. Con `o` reutiliza el objeto: se llama miles de veces por segundo y crear basura provoca pausas. */
  en(s: number, d = 0, o: Muestra = { x: 0, y: 0, z: 0, yaw: 0, k: 0 }): Muestra {
    const q = Math.max(0, Math.min(this.n - 1.0001, s / this.paso)), i = Math.floor(q), j = i + 1, t = q - i, { X, Y, Z, A, K } = this;
    const yaw = A[i] + (A[j] - A[i]) * t; o.x = X[i] + (X[j] - X[i]) * t - Math.cos(yaw) * d; o.y = Y[i] + (Y[j] - Y[i]) * t; o.z = Z[i] + (Z[j] - Z[i]) * t + Math.sin(yaw) * d; o.yaw = yaw; o.k = K[i] + (K[j] - K[i]) * t; return o;
  }
  /** Solo la altura en s. */
  alto(s: number) { const q = Math.max(0, Math.min(this.n - 1.0001, s / this.paso)), i = Math.floor(q); return this.Y[i] + (this.Y[i + 1] - this.Y[i]) * (q - i); }
  /** Solo la curvatura en s. */
  curva(s: number) { const q = Math.max(0, Math.min(this.n - 1.0001, s / this.paso)), i = Math.floor(q); return this.K[i] + (this.K[i + 1] - this.K[i]) * (q - i); }
  /** Proyección; con pista previa busca solo alrededor. La altura desempata donde el camino pasa sobre sí mismo. */
  proyecta(x: number, z: number, hint = -1, y?: number): { s: number; d: number; i: number; dist: number } {
    let a = 0, b = this.n - 2; if (hint >= 0) { a = Math.max(0, hint - 8); b = Math.min(this.n - 2, hint + 8); }
    let bi = a, bd = 1e18, bt = 0;
    for (let i = a; i <= b; i++) {
      const ex = this.X[i + 1] - this.X[i], ez = this.Z[i + 1] - this.Z[i], l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - this.X[i]) * ex + (z - this.Z[i]) * ez) / l2)), dx = x - this.X[i] - ex * t, dz = z - this.Z[i] - ez * t, d = dx * dx + dz * dz + (y === undefined ? 0 : 9 * (y - this.Y[i]) ** 2);
      if (d < bd) { bd = d; bi = i; bt = t; }
    }
    const yaw = this.A[bi] + (this.A[bi + 1] - this.A[bi]) * bt, cx = this.X[bi] + (this.X[bi + 1] - this.X[bi]) * bt, cz = this.Z[bi] + (this.Z[bi + 1] - this.Z[bi]) * bt;
    return { s: (bi + bt) * this.paso, d: -(x - cx) * Math.cos(yaw) + (z - cz) * Math.sin(yaw), i: bi, dist: Math.sqrt(bd) };
  }
}

/** Convierte puntos sueltos en camino denso a paso constante. */
export function densifica(p: [number, number][], paso: number, h: (x: number, z: number) => number): Camino {
  const out: { x: number; y: number; z: number }[] = [{ x: p[0][0], z: p[0][1], y: h(p[0][0], p[0][1]) }]; let rest = paso;
  for (let i = 1; i < p.length; i++) {
    let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue; const ux = (bx - ax) / l, uz = (bz - az) / l;
    while (l >= rest) { ax += ux * rest; az += uz * rest; l -= rest; out.push({ x: ax, z: az, y: h(ax, az) }); rest = paso; }
    rest -= l;
  }
  return new Camino(paso, out);
}

/** Redondea las esquinas de una polilínea con arcos de radio r. */
export function redondea(p: [number, number][], r: number | number[], seg = 10): [number, number][] {
  const o: [number, number][] = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], [cx, cz] = p[i + 1], l1 = Math.hypot(ax - bx, az - bz), l2 = Math.hypot(cx - bx, cz - bz);
    const R = Math.min(Array.isArray(r) ? r[i] ?? 10 : r, l1 * 0.48, l2 * 0.48), u: [number, number] = [(ax - bx) / l1, (az - bz) / l1], v: [number, number] = [(cx - bx) / l2, (cz - bz) / l2];
    for (let k = 0; k <= seg; k++) { const t = k / seg, a = (1 - t) ** 2, b = t * t, m = 2 * t * (1 - t); o.push([(bx + u[0] * R) * a + bx * m + (bx + v[0] * R) * b, (bz + u[1] * R) * a + bz * m + (bz + v[1] * R) * b]); }
  }
  o.push(p[p.length - 1]); return o;
}
