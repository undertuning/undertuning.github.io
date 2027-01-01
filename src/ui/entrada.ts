import LOGO from './logo.svg?raw';
import { $, h } from './dom';
import { gira } from './controles';

const P = new URLSearchParams(location.search), UA = navigator.userAgent;
/** Navegadores metidos en otra app (Instagram, Facebook, TikTok…): casi ninguno deja pantalla completa. */
export const enApp = (ua: string) => /Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok|Snapchat|Twitter|Line\/|Pinterest|; wv\)/i.test(ua);
/** Dirección que saca el juego del navegador de la app y lo abre en el del teléfono. */
export function afuera(ua: string, url: string): { texto: string; href: string } | null {
  const sin = url.replace(/^https?:\/\//, ''); if (/Android/i.test(ua)) return { texto: 'Abrir en Chrome', href: `intent://${sin}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end` };
  return /iPhone|iPad|iPod/i.test(ua) ? { texto: 'Abrir en Safari', href: `x-safari-https://${sin}` } : null;
}
const visto = () => { try { const v = localStorage.getItem('ut.consejo'); localStorage.setItem('ut.consejo', '1'); return !!v; } catch { return true; } };
const acostado = () => innerWidth > innerHeight, tactil = () => matchMedia('(pointer: coarse)').matches;

/**
 * Teléfono que no deja girar por código (iPhone y casi todos los navegadores dentro de otra app): el juego corre en un
 * marco interno ya acostado. Adentro todo mide y se toca en horizontal; si el teléfono gira de verdad, el marco se endereza.
 */
function marco() {
  document.body.classList.add('acostado'); document.getElementById('c')?.remove(); document.getElementById('ui')?.remove(); const q = new URLSearchParams(location.search); q.set('dentro', '1');
  const f = document.createElement('iframe'); f.title = 'UNDERTUNING'; f.allow = 'autoplay; fullscreen; vibrate; screen-wake-lock'; f.src = `${location.pathname}?${q}${location.hash}`; document.body.append(f); f.onload = () => f.contentWindow?.focus();
}
/** 'marco' = ya se abrió acostado en un marco y aquí no hay que arrancar nada. 'tocado' = ya hubo un toque, el audio puede sonar. */
export async function entrada(ui: HTMLElement): Promise<'directo' | 'tocado' | 'marco'> {
  const instalada = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches, puede = !!document.documentElement.requestFullscreen, app = enApp(UA), sal = app ? afuera(UA, location.origin + location.pathname) : null;
  if (!tactil() || P.has('dentro') || (P.has('prueba') && !P.has('entrada')) || (acostado() && (instalada || (!puede && !app && visto())))) return 'directo'; const ios = !puede && !app && !instalada;
  return new Promise((ok) => {
    const e = h(`<div class="toque entrada"><h1 class="marca" aria-label="Undertuning">${LOGO}</h1><button class="btn pri" data-si><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>${puede ? 'Jugar en pantalla completa' : acostado() ? 'Jugar' : 'Jugar en horizontal'}</span></button>${sal ? `<a class="btn" data-fuera href="${sal.href}">${sal.texto}</a><p>Estás dentro de otra app. En ${sal.texto.slice(9)} se ve más grande y corre mejor. Si el botón no responde, abre el menú de esta ventana y elige abrir en el navegador.</p>` : ios ? '<p>¿Lo quieres sin la barra de Safari? Toca Compartir, elige Agregar a inicio y ábrelo desde ese ícono.</p>' : ''}<button class="liga" data-no>Seguir así</button></div>`); ui.replaceChildren(e);
    let ya = false; const fin = (v: 'tocado' | 'marco') => { if (ya) return; ya = true; e.remove(); if (v === 'marco') marco(); ok(v); };
    $(e, '[data-si]').onclick = async () => { ($(e, '[data-si]') as HTMLButtonElement).disabled = true; const r = await Promise.race([gira(), new Promise<boolean>((s) => setTimeout(() => s(false), 1800))]); fin(r || acostado() ? 'tocado' : 'marco'); }; $(e, '[data-no]').onclick = () => fin('tocado');
  });
}
