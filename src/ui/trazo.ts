import { BridgeTrack } from '../track/bridgeTrack';
import { caminoCiudad } from '../track/cityLayout';
import { caminoNudo } from '../track/nudoLayout';
import { trazo as porTramos } from '../track/trazoLayout';
import type { Camino, TrackId } from '../track/types';

const hechos = new Map<TrackId, { d: string; alto: string; vb: string }>();
/** Dibujo de la pista visto desde arriba. `alto` son los tramos en puente: van encima, con orilla, para leer qué cruza a qué. */
function trazo(id: TrackId) {
  let t = hechos.get(id); if (t) return t; const c: Camino = id === 'nudo' ? caminoNudo() : id === 'ciudad' ? caminoCiudad() : id === 'costa' || id === 'sierra' ? porTramos(id).camino : new BridgeTrack().camino, k = Math.max(3, Math.round((id === 'puente' ? 40 : id === 'sierra' ? 16 : 8) / c.paso)), P: [number, number, number][] = []; for (let i = 0; i < c.n; i += k) P.push([c.X[i], c.Z[i], c.Y[i]]);
  const lim = (j: 0 | 1) => { const v = P.map((p) => p[j]); return [Math.min(...v), Math.max(...v)]; }, [x0, x1] = lim(0), [z0, z1] = lim(1), gira = z1 - z0 > x1 - x0, W = gira ? z1 - z0 : x1 - x0, H = gira ? x1 - x0 : z1 - z0, e = Math.min(150 / W, 78 / Math.max(H, 1)), pt = ([x, z]: number[]) => (gira ? [(z - z0) * e, (x - x0) * e] : [(x1 - x) * e, (z1 - z) * e]).map((v) => (v + 7).toFixed(1)).join(' ');
  let alto = '', en = false; if (id === 'nudo') for (const p of P) { const a = p[2] > 3; if (a) alto += `${en ? 'L' : 'M'}${pt(p)}`; en = a; } t = { d: `M${P.map(pt).join('L')}`, alto, vb: `0 0 ${(W * e + 14).toFixed(0)} ${(H * e + 14).toFixed(0)}` }; hechos.set(id, t); return t;
}
export function svgTrazo(id: TrackId, clase = '') { const t = trazo(id); return `<svg class="trazo ${clase}" viewBox="${t.vb}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="orilla" d="${t.d}"/><path class="via" pathLength="1" d="${t.d}"/>${t.alto ? `<path class="orilla" d="${t.alto}"/><path class="via alto" d="${t.alto}"/>` : ''}</svg>`; }
