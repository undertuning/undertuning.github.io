import { datos, guarda } from './guardado';
import { NUBE } from './nube.config';

export interface FilaNube { puesto: number; nombre: string; ms: number; puntos: number; coche: string | null; yo: boolean }
export interface TablaNube { total: number; filas: FilaNube[] }
export interface Gente { total: number; ahora: number }

/** Clave secreta de este teléfono: identifica tus tiempos sin pedir cuenta ni correo. */
function clave(): string { if (!datos.clave) { const b = crypto.getRandomValues(new Uint8Array(18)); datos.clave = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); guarda(); } return datos.clave; }
/** `?nube=` solo existe para las pruebas automáticas contra un servidor local. */
const Q = new URLSearchParams(location.search), base = Q.has('prueba') && /^http:\/\/localhost:\d+$/.test(Q.get('nube') ?? '') ? Q.get('nube')! : NUBE.url.replace(/\/$/, '');
export const hayNube = !!base;

async function rpc<T>(f: string, a: Record<string, unknown>): Promise<T> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try { const r = await fetch(`${base}/rest/v1/rpc/${f}`, { method: 'POST', signal: c.signal, headers: { apikey: NUBE.clave, 'Content-Type': 'application/json' }, body: JSON.stringify(a) }); if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { message?: string } | null)?.message ?? `error ${r.status}`); return (await r.json()) as T; } finally { clearTimeout(t); }
}
const coche = () => datos.setup.piezas.carroceria;
export const tablaTramo = (tramo: string, n = 20) => rpc<TablaNube>('tabla_tramo', { p_tramo: tramo, p_clave: clave(), p_n: n });
export const tablaGeneral = (n = 20) => rpc<TablaNube>('tabla_general', { p_clave: clave(), p_n: n });
export const visita = () => rpc<Gente>('visita', { p_clave: clave(), p_nombre: datos.ajustes.nombre, p_coche: coche() });

/** Manda un tiempo; sin internet lo guarda y lo reintenta en la próxima visita. */
export async function mandaTiempo(tramo: string, seg: number): Promise<TablaNube | null> {
  const ms = Math.round(seg * 1000);
  try { return await rpc<TablaNube>('manda_tiempo', { p_clave: clave(), p_nombre: datos.ajustes.nombre, p_tramo: tramo, p_ms: ms, p_coche: coche() }); }
  catch (e) { if (e instanceof TypeError || (e as Error).name === 'AbortError' || /demasiado/.test((e as Error).message)) { const p = (datos.pendientes ??= {}); p[tramo] = Math.min(p[tramo] ?? 1e9, ms); guarda(); } return null; }
}
export async function mandaPendientes() { for (const [t, ms] of Object.entries(datos.pendientes ?? {})) { delete datos.pendientes![t]; guarda(); await mandaTiempo(t, ms / 1000); return; } }

/** Frase con la distancia al de adelante o al de atrás. */
export function alcance(t: TablaNube, seg: (ms: number) => string): string {
  const i = t.filas.findIndex((f) => f.yo); if (i < 0) return ''; const yo = t.filas[i], a = t.filas.find((f) => f.puesto === yo.puesto - 1), d = t.filas.find((f) => f.puesto === yo.puesto + 1);
  if (a) return `Te faltan ${seg(yo.ms - a.ms)} para alcanzar a ${a.nombre}`; if (d) return `Vas primero, ${seg(d.ms - yo.ms)} adelante de ${d.nombre}`; return 'Vas primero. Reta a alguien a ganarte';
}
