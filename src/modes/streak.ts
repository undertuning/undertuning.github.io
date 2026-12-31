/** Racha diaria pura: solo compara fechas AAAA-MM-DD en hora de Ciudad de México. */
export interface Racha { dias: number; mejor: number; ultimo: string }
export const RACHA0: Racha = { dias: 0, mejor: 0, ultimo: '' };
const num = (f: string) => { const [a, m, d] = f.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, d) / 864e5); };
export const diasEntre = (a: string, b: string) => num(b) - num(a);
/** Se llama al terminar el tramo del día. Mismo día no suma; saltarse un día reinicia en 1. */
export function registra(r: Racha, hoy: string): Racha {
  if (r.ultimo === hoy) return r; const d = r.ultimo ? diasEntre(r.ultimo, hoy) : 99; if (d < 0) return r; // reloj movido hacia atrás
  const dias = d === 1 ? r.dias + 1 : 1; return { dias, mejor: Math.max(r.mejor, dias), ultimo: hoy };
}
/** Racha que se muestra: 0 si ya se perdió. */
export const vigente = (r: Racha, hoy: string) => (r.ultimo && diasEntre(r.ultimo, hoy) <= 1 && diasEntre(r.ultimo, hoy) >= 0 ? r.dias : 0);
/** Las piezas de racha se ganan con la mejor racha: no se pierden. */
export const desbloqueada = (r: Racha, dias: number) => r.mejor >= dias;
