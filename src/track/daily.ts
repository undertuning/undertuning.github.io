import { hashString, mulberry32, pick } from '../game/rng';
import type { TrackId } from './types';

export const ZONA = 'America/Mexico_City';
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' });
/** AAAA-MM-DD en Ciudad de México, sin importar la zona del teléfono. */
export const fechaMX = (d: Date = new Date()) => fmt.format(d);

export interface Tramo { id: string; fecha: string; pista: TrackId; nombre: string; s0: number; largo: number; desde: number; hasta: number; semilla: number; densidad: number }
const A = ['Marea', 'Brisa', 'Faro', 'Neón', 'Cromo', 'Ámbar', 'Salitre', 'Trueno', 'Humo', 'Relámpago', 'Cobre', 'Luna'], Bn = ['del Muelle', 'de Medianoche', 'sin Freno', 'del Norte', 'de Barrio', 'a Fondo', 'bajo Lluvia', 'en Contra', 'de Madrugada', 'del Puerto'];
const CIUDAD: [number, number][] = [[0, 3], [1, 4], [2, 5], [0, 4], [1, 5], [2, 6], [3, 6], [0, 6]];

/** Mismo día, mismo tramo, mismo tráfico, en todos los teléfonos. */
export function tramoDe(fecha: string): Tramo {
  const semilla = hashString(`undertuning:${fecha}`), r = mulberry32(semilla), pista: TrackId = r() < 0.5 ? 'puente' : 'ciudad', nombre = `${pick(r, A)} ${pick(r, Bn)}`;
  const s0 = 120 + Math.floor(r() * 9) * 260, largo = 4800 + Math.floor(r() * 5) * 600, [desde, hasta] = pick(r, CIUDAD);
  return { id: `dia-${fecha}`, fecha, pista, nombre, s0, largo, desde, hasta, semilla, densidad: Math.round((0.8 + r() * 0.5) * 100) / 100 };
}
export const tramoLibre = (pista: TrackId): Tramo => ({ id: `libre-${pista}`, fecha: '', pista, nombre: pista === 'puente' ? 'Puente Infinito' : 'Ciudad Callejera', s0: 120, largo: 9600, desde: 0, hasta: 6, semilla: 2026, densidad: 1 });

/** Reto compartido: ?reto=dia-2026-12-30~83450~Nombre */
export interface Reto { tramo: string; tiempo: number; nombre: string }
export function leeReto(q: string): Reto | null {
  const v = new URLSearchParams(q).get('reto'); if (!v) return null; const [t, ms, n = 'Alguien'] = v.split('~'), k = Number(ms); if (!/^(dia-\d{4}-\d\d-\d\d|libre-(puente|ciudad))$/.test(t) || !(k > 5000 && k < 1.2e6)) return null; return { tramo: t, tiempo: k / 1000, nombre: n.replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 16) || 'Alguien' };
}
export const tramoPorId = (id: string): Tramo => (id.startsWith('dia-') ? tramoDe(id.slice(4)) : tramoLibre(id === 'libre-puente' ? 'puente' : 'ciudad'));
