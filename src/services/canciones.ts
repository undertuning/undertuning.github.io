/** Canciones propias del jugador. Se guardan en este aparato (IndexedDB) y nunca se envían a ningún lado. */
export interface Cancion { id: string; nombre: string; peso: number }
export const TOPE_CANCIONES = 12, TOPE_PESO = 25 * 1048576;
let bd: Promise<IDBDatabase> | null = null;
const abre = () => (bd ??= new Promise((ok, no) => { const r = indexedDB.open('undertuning', 1); r.onupgradeneeded = () => { r.result.createObjectStore('canciones', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { bd = null; no(r.error); }; }));
const usa = async <T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => { const d = await abre(); return new Promise<T>((ok, no) => { const t = d.transaction('canciones', modo), r = f(t.objectStore('canciones')); t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error ?? r.error); }); };

export async function canciones(): Promise<Cancion[]> { try { return (await usa<(Cancion & { blob: Blob })[]>('readonly', (s) => s.getAll())).map(({ id, nombre, peso }) => ({ id, nombre, peso })); } catch { return []; } }
export async function archivo(id: string): Promise<Blob | null> { try { return (await usa<{ blob: Blob } | undefined>('readonly', (s) => s.get(id)))?.blob ?? null; } catch { return null; } }
export const quita = (id: string) => usa('readwrite', (s) => s.delete(id));
/** ¿Este navegador puede tocarla? Se prueba con el archivo real, no con la extensión. */
const suena = (f: Blob) => new Promise<boolean>((ok) => { const a = document.createElement('audio'), u = URL.createObjectURL(f), fin = (v: boolean) => { clearTimeout(t); URL.revokeObjectURL(u); ok(v); }, t = setTimeout(() => fin(false), 8000); a.preload = 'metadata'; a.onloadedmetadata = () => fin(a.duration > 1); a.onerror = () => fin(false); a.src = u; });
/** Guarda un archivo. Lanza un mensaje para el jugador si no se puede. */
export async function agrega(f: File, hay: number): Promise<Cancion> {
  if (hay >= TOPE_CANCIONES) throw new Error(`Caben ${TOPE_CANCIONES} canciones. Quita una para agregar otra.`); if (f.size > TOPE_PESO) throw new Error(`"${f.name}" pesa más de 25 MB.`); if (!(await suena(f))) throw new Error(`"${f.name}" no se puede tocar en este navegador. Prueba con MP3 o M4A.`);
  const c = { id: `mia:${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, nombre: f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 60) || 'Sin nombre', peso: f.size };
  try { await usa('readwrite', (s) => s.put({ ...c, blob: new Blob([f], { type: f.type || 'audio/mpeg' }) })); } catch { throw new Error('No hay espacio para guardarla en este aparato.'); } return c;
}
