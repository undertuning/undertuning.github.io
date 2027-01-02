import { datos } from '../services/guardado';
import { normaliza, type Setup } from './setup';

/** Tuneos guardados: dos espacios por coche. */
const firma = (s: Setup) => JSON.stringify([s.piezas, s.vinilColor, s.placa, s.ajuste]);
export const coche = (s: Setup = datos.setup) => s.piezas.carroceria;
export const espacios = (c: string) => datos.tuneos?.[c] ?? { act: 0 as 0 | 1, s: [null, null] as [Setup | null, Setup | null] };
/** ¿Hay cambios que se perderían al cambiar de coche? */
export const sinGuardar = () => datos.tuneoBase !== firma(datos.setup) && !espacios(coche()).s.some((q) => q && firma(q) === firma(datos.setup));
/** Marca el estado actual como punto de partida: recién puesto o recién guardado. */
export function marca() { datos.tuneoBase = firma(datos.setup); }
export function guardaEn(i: 0 | 1) { const c = coche(), e = espacios(c); e.s[i] = structuredClone(datos.setup); e.act = i; (datos.tuneos ??= {})[c] = e; marca(); }
/** Primer espacio libre; si los dos están llenos, el que estaba puesto. */
export const espacioLibre = (c: string): 0 | 1 => { const e = espacios(c); return !e.s[0] ? 0 : !e.s[1] ? 1 : e.act; };
/** Tuneo con el que regresa un coche: el último puesto o, si no hay, ninguno. */
export function regresa(c: string): Setup | null { const e = espacios(c), q = e.s[e.act] ?? e.s[0] ?? e.s[1]; return q ? normaliza(q) : null; }
