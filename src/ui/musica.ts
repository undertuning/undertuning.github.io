import { audio } from '../game/audio';
import { CANCIONES, LISTA0 } from '../game/musica';
import { agrega, canciones, quita, type Cancion } from '../services/canciones';
import { datos, guarda } from '../services/guardado';
import { $, esc, h } from './dom';
import { ICONO } from './iconos';

export const MARCO_MUSICA = `<div class="fila"><h2>Música</h2><button class="x" data-x>Cerrar</button></div>
  <div class="tocando"><button data-ant aria-label="Anterior">${ICONO.antes}</button><div><small>Suena ahora</small><b data-son></b></div><button data-sig aria-label="Siguiente">${ICONO.despues}</button></div>
  <label class="aj">Volumen <input type="range" min="0" max="1" step="0.05" data-mv></label>
  <div class="temas" data-temas></div>
  <button class="btn pri" data-mas>Agregar canciones</button><input type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.aac,.flac" multiple hidden data-f>
  <p class="tenue">Las marcadas se van turnando en el menú, el garaje y el meet. Las que agregues se quedan guardadas solo en este aparato.</p>
  <label class="aj">Usar mi lista también en carreras <input type="checkbox" data-mc></label>`;

/** Lista de música: tocar para oír, marcar para que entre al turno, y agregar canciones propias. */
export function conectaMusica(e: HTMLElement, aviso: (t: string) => void) {
  const a = datos.ajustes, I = (q: string) => $(e, q) as unknown as HTMLInputElement; let mias: Cancion[] = []; const nombre = (id: string | null) => CANCIONES.find((c) => c.id === id)?.nombre ?? mias.find((c) => c.id === id)?.nombre;
  const guardaLista = (l: string[]) => { a.lista = l; guarda(); audio.musicaLista(l); };
  const marca = () => { if (!e.isConnected) { audio.alCambiarMusica = () => {}; return; } const s = audio.musicaSuena; $(e, '[data-son]').textContent = a.musica <= 0 || a.silencio ? 'En silencio' : nombre(s) ?? 'Cargando'; e.querySelectorAll<HTMLElement>('.tema').forEach((t) => t.classList.toggle('on', t.dataset.id === s)); };
  const pinta = () => {
    const l = $(e, '[data-temas]'), fila = (id: string, n: string, det: string, mia: boolean) => `<div class="tema" data-id="${id}"><button class="toca" aria-label="Oír ${esc(n)}"><i>${ICONO.nota}</i><span><b>${esc(n)}</b><small>${esc(det)}</small></span></button>${mia ? `<button class="quita" aria-label="Quitar ${esc(n)}">${ICONO.quita}</button>` : ''}<input type="checkbox" aria-label="En mi lista" ${a.lista.includes(id) ? 'checked' : ''}></div>`;
    l.innerHTML = mias.map((c) => fila(c.id, c.nombre, `Tuya, ${(c.peso / 1048576).toFixed(1)} MB`, true)).join('') + CANCIONES.map((c) => fila(c.id, c.nombre, c.estilo, false)).join('');
    l.querySelectorAll<HTMLElement>('.tema').forEach((t) => {
      const id = t.dataset.id!; $(t, '.toca').onclick = () => { audio.inicia(); audio.musicaPone(id); marca(); }; const c = $(t, 'input') as unknown as HTMLInputElement; c.onchange = () => { const n = c.checked ? [...a.lista, id] : a.lista.filter((x) => x !== id); if (!n.length) { c.checked = true; aviso('Deja al menos una canción.'); return; } guardaLista(n); marca(); };
      const q = t.querySelector<HTMLElement>('.quita'); if (q) q.onclick = async () => { const n = a.lista.filter((x) => x !== id), sonaba = audio.musicaSuena === id; guardaLista(n.length ? n : [...LISTA0]); if (sonaba) audio.musicaSalta(1); try { await quita(id); } catch { aviso('No se pudo quitar.'); } mias = await canciones(); pinta(); };
    }); marca();
  };
  const v = I('[data-mv]'); v.value = String(a.musica); v.oninput = () => { a.musica = +v.value; audio.musicaVol(a.musica); guarda(); marca(); }; const mc = I('[data-mc]'); mc.checked = a.musicaCarrera; mc.onchange = () => { a.musicaCarrera = mc.checked; guarda(); };
  $(e, '[data-ant]').onclick = () => { audio.inicia(); audio.musicaSalta(-1); }; $(e, '[data-sig]').onclick = () => { audio.inicia(); audio.musicaSalta(1); };
  const f = I('[data-f]'), mas = $(e, '[data-mas]') as HTMLButtonElement; mas.onclick = () => f.click(); f.onchange = async () => {
    const L = [...(f.files ?? [])]; f.value = ''; if (!L.length) return; mas.disabled = true; mas.textContent = 'Agregando'; let ult = '', err = ''; for (const x of L) try { const c = await agrega(x, mias.length); mias.push(c); a.lista = [...a.lista, c.id]; ult = c.id; } catch (z) { err = (z as Error).message; }
    mas.disabled = false; mas.textContent = 'Agregar canciones'; guardaLista(a.lista); mias = await canciones(); if (!e.isConnected) return; pinta(); if (ult) audio.musicaPone(ult); if (err) aviso(err);
  };
  audio.alCambiarMusica = marca; pinta(); void canciones().then((m) => { mias = m; if (e.isConnected) pinta(); });
}
