/** Cosas de la banqueta que ceden con un golpe. Abajo de `vn` (m/s) aguantan como pared; arriba se rompen y te quitan `masa` de la velocidad contra ellas. */
export type Cede = 'poste' | 'bolardo' | 'maquinas' | 'botes' | 'yatai' | 'contenedor' | 'caja' | 'sombrilla' | 'valla';
export const CEDE: Record<Cede, { vn: number; masa: number }> = { poste: { vn: 9, masa: 0.2 }, bolardo: { vn: 4, masa: 0.06 }, maquinas: { vn: 8, masa: 0.26 }, botes: { vn: 2, masa: 0.06 }, yatai: { vn: 4, masa: 0.13 }, contenedor: { vn: 8, masa: 0.3 }, caja: { vn: 3, masa: 0.1 }, sombrilla: { vn: 1.5, masa: 0.04 }, valla: { vn: 3, masa: 0.08 } };
/** Qué es cada mueble. El número al azar decide lo mismo aquí que en el dibujo. */
export function cedeDe(tipo: string, v: number): Cede | null {
  if (tipo === 'poste' || tipo === 'farola') return 'poste'; if (tipo === 'bolardo' || tipo === 'caja' || tipo === 'sombrilla' || tipo === 'valla') return tipo;
  return tipo === 'contenedor' ? (v <= 0.24 ? 'contenedor' : v < 0.56 ? 'maquinas' : v < 0.8 ? 'botes' : 'yatai') : null;
}
