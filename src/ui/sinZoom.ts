/**
 * Safari de iPhone ignora user-scalable=no: dos toques rápidos o dos dedos agrandan la página y el juego queda inservible.
 * Aquí se cancelan esos gestos y, si aun así se coló un zoom, la página regresa sola a su tamaño.
 */
export function sinZoom(doc: Document = document) {
  const no = (e: Event) => { if (e.cancelable) e.preventDefault(); }, F = { passive: false, capture: true } as const, libre = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('input, select, textarea, a');
  for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) doc.addEventListener(n, no, F);
  // en los mandos de carrera ningún toque es de la página; los botones escuchan punteros, que siguen llegando
  doc.addEventListener('touchstart', (e) => { if ((e.target as HTMLElement).closest?.('.mandos') || (e.touches.length > 1 && !libre(e.target))) no(e); }, F);
  doc.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || (e as TouchEvent & { scale?: number }).scale !== undefined && (e as TouchEvent & { scale?: number }).scale !== 1) no(e); }, F);
  let ult = 0, x = 0, y = 0; doc.addEventListener('touchend', (e) => {
    const t = e.timeStamp, q = e.changedTouches[0], cerca = q && Math.hypot(q.clientX - x, q.clientY - y) < 60, doble = t - ult < 380 && cerca; ult = t; if (q) { x = q.clientX; y = q.clientY; }
    if (!doble || libre(e.target) || !e.cancelable) return; e.preventDefault(); (e.target as HTMLElement).closest?.('button')?.click(); // el segundo toque de un botón sí cuenta
  }, F);
  const vv = window.visualViewport, meta = doc.querySelector<HTMLMetaElement>('meta[name=viewport]'); if (!vv || !meta) return; const base = meta.content; let espera = 0;
  vv.addEventListener('resize', () => { if (vv.scale < 1.02 || espera || (doc.activeElement as HTMLElement | null)?.tagName === 'INPUT') return; espera = window.setTimeout(() => { meta.content = `${base}, shrink-to-fit=no`; requestAnimationFrame(() => { meta.content = base; window.scrollTo(0, 0); espera = 0; }); }, 60); });
}
