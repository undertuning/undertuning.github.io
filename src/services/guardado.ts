import { DEFAULT_SETUP, normaliza, type Setup } from '../tuning/setup';
import type { Mandos } from '../ui/controles';
import type { Dificultad } from '../modes/bot';
import type { Clima, Hora } from '../track/clima';
import type { Fantasma } from '../modes/ghost';
import { RACHA0, type Racha } from '../modes/streak';

export interface Ajustes { volumen: number; musica: number; silencio: boolean; calidad: 'auto' | 'alto' | 'rendimiento'; /** Nivel gráfico aprendido en este teléfono. */ nivel?: 0 | 1 | 2; autoGas: boolean; vibracion: boolean; /** Desenfoque de las orillas a alta velocidad. */ borroso: boolean; /** Canciones que se turnan fuera de carrera. */ lista: string[]; musicaCarrera: boolean; /** Noche de las calles; 'azar' cambia en cada carrera. */ clima: 'azar' | Clima; /** Hora en Costa Neón y Sierra Colmillo. */ hora: 'azar' | Hora; /** Última elección en el menú. */ modo: string; pista: string; /** Qué tan duro corren los bots. */ dificultad: Dificultad; tutorial: boolean; nombre: string }
export interface Datos { v: 1; /** La Ciudad Callejera cambió de trazo en la 0.12: los tiempos viejos ya no son comparables. */ trazoCiudad?: 2; mandos?: Mandos; /** Dos tuneos guardados por coche y cuál está puesto. */ tuneos?: Record<string, { act: 0 | 1; s: [Setup | null, Setup | null] }>; /** Cómo estaba el tuneo al ponerlo o guardarlo: si ya no coincide, hay cambios sin guardar. */ tuneoBase?: string; /** El jugador pidió no volver a preguntar: se guarda solo. */ tuneoSolo?: boolean; avisoGiro?: boolean; /** Clave secreta del ranking y tiempos por mandar. */ clave?: string; pendientes?: Record<string, number>; setup: Setup; ajustes: Ajustes; racha: Racha; packs: string[]; mejores: Record<string, number>; estilo: number; carreras: number; ranking: Record<string, { nombre: string; tiempo: number; fecha: string }[]> }
const K = 'undertuning.v1', G = 'undertuning.fantasma.';
const base = (): Datos => ({ v: 1, trazoCiudad: 2, setup: structuredClone(DEFAULT_SETUP), ajustes: { volumen: 0.7, musica: 0.6, silencio: false, calidad: 'auto', autoGas: false, vibracion: true, borroso: true, lista: ['asfalto', 'corriente', 'turno'], musicaCarrera: false, modo: 'carrera4', pista: 'nudo', dificultad: 'medio', clima: 'azar', hora: 'azar', tutorial: false, nombre: 'Tú' }, racha: { ...RACHA0 }, packs: [], mejores: {}, estilo: 0, carreras: 0, ranking: {} });

function lee(): Datos {
  const b = base();
  try { const d = JSON.parse(localStorage.getItem(K) ?? 'null'); if (d && d.v === 1) { if (d.trazoCiudad !== 2) { delete d.mejores?.['libre-ciudad']; delete d.pendientes?.['libre-ciudad']; localStorage.removeItem(G + 'libre-ciudad'); } return { ...b, ...d, ajustes: { ...b.ajustes, ...d.ajustes }, racha: { ...b.racha, ...d.racha }, setup: normaliza(d.setup), trazoCiudad: 2 }; } } catch { /* almacenamiento bloqueado: se juega sin guardar */ }
  return b;
}
export const datos: Datos = lee();
export function guarda() { try { localStorage.setItem(K, JSON.stringify(datos)); } catch { /* sin espacio o privado */ } }
export function guardaFantasma(tramo: string, f: Fantasma) {
  try { const ks = Object.keys(localStorage).filter((k) => k.startsWith(G)); if (ks.length > 7) ks.slice(0, ks.length - 7).forEach((k) => localStorage.removeItem(k)); localStorage.setItem(G + tramo, JSON.stringify(f)); } catch { /* sin espacio */ }
}
export function leeFantasma(tramo: string): Fantasma | null { try { const f = JSON.parse(localStorage.getItem(G + tramo) ?? 'null'); return f && Array.isArray(f.q) && f.q.length >= 8 ? f : null; } catch { return null; } }
