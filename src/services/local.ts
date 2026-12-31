import { mulberry32, hashString } from '../game/rng';
import { PACKS, pieza, PIEZAS } from '../tuning/catalog';
import { setupAleatorio, type Setup } from '../tuning/setup';
import { desbloqueada } from '../modes/streak';
import type { AutoMeet } from '../modes/lobbyScene';
import { datos, guarda } from './guardado';
import type { EntitlementsProvider, EntradaRanking, LeaderboardProvider, MultiplayerProvider, Participante, Sala } from './tipos';

const F = (o: Record<string, string>) => o as never;
/** Rivales locales con nombre y coche propios. Siempre se muestran con la etiqueta BOT. */
export const BOTS: Participante[] = ([
  ['Nadia Volta', 'NADIA', 0.86, { carroceria: 'body_kitsune', pintura: 'paint_cian', neon: 'neon_magenta', colorRines: 'rincolor_magenta', rines: 'rin_seis', spoiler: 'spoiler_medio', cofre: 'cofre_carbono', vinil: 'vinil_nada', vidrios: 'vidrio_oscuro' }],
  ['Beto Turbina', 'BETO 7', 0.62, { carroceria: 'body_kitsune', pintura: 'paint_amarillo', neon: 'neon_verde', colorRines: 'rincolor_verde', rines: 'rin_cinco', spoiler: 'spoiler_gt', cofre: 'cofre_liso', vinil: 'vinil_nada', vidrios: 'vidrio_oscuro' }],
  ['Ciro Medianoche', 'CIRO', 0.74, { carroceria: 'body_torii', pintura: 'paint_morado', neon: 'neon_naranja', colorRines: 'rincolor_naranja', rines: 'rin_seis', spoiler: 'spoiler_medio', cofre: 'cofre_carbono', vinil: 'vinil_nada', vidrios: 'vidrio_oscuro' }],
  ['Lupe Rebufo', 'LUPE', 0.7, { carroceria: 'body_torii', pintura: 'paint_verde', neon: 'neon_verde', cofre: 'cofre_carbono', spoiler: 'spoiler_gt', vinil: 'vinil_nada', rines: 'rin_malla' }],
  ['Iker Salitre', 'IKER', 0.55, { carroceria: 'body_kitsune', pintura: 'paint_turquesa', neon: 'neon_cian', cofre: 'cofre_toma', spoiler: 'spoiler_cola', vinil: 'vinil_tajo' }],
  ['Mara Diésel', 'MARA', 0.8, { carroceria: 'body_torii', pintura: 'paint_grafito', neon: 'neon_naranja', cofre: 'cofre_carbono_toma', spoiler: 'spoiler_gt', vinil: 'vinil_nada', colorRines: 'rincolor_bronce' }],
  ['Teo Guardarriel', 'TEO', 0.45, { carroceria: 'body_kitsune', pintura: 'paint_naranja', neon: 'neon_cian', spoiler: 'spoiler_medio', vinil: 'vinil_franjas', cofre: 'cofre_liso' }],
  ['Ximena Croma', 'XIME', 0.78, { carroceria: 'body_kitsune', pintura: 'paint_perla', neon: 'neon_morado', cofre: 'cofre_carbono', spoiler: 'spoiler_gt', vinil: 'vinil_nada' }],
  ['Rulo Banqueta', 'RULO', 0.5, { carroceria: 'body_torii', pintura: 'paint_rojo', neon: 'neon_magenta', spoiler: 'spoiler_cola', vinil: 'vinil_mitad' }],
  ['Dafne Octano', 'DAFNE', 0.83, { carroceria: 'body_kitsune', pintura: 'paint_plata', neon: 'neon_morado', spoiler: 'spoiler_gt', vinil: 'vinil_facetas', cofre: 'cofre_toma' }],
] as [string, string, number, Record<string, string>][]).map(([nombre, placa, habilidad, f], i) => ({ id: `bot-${i}`, nombre, habilidad, bot: true, setup: setupAleatorio(hashString(nombre), F(f), placa) }));

export class MultijugadorLocal implements MultiplayerProvider {
  readonly enLinea = false; readonly nombre = 'Local con bots';
  async creaSala(o: { modo: 'versus' | 'carrera4'; plazas: number; semilla: number }): Promise<Sala> {
    const r = mulberry32(o.semilla), b = [...BOTS.slice(0, o.modo === 'carrera4' && o.semilla % 3 === 0 ? 3 : BOTS.length)].sort(() => r() - 0.5).slice(0, o.plazas - 1);
    return { id: `local-${o.semilla}`, modo: o.modo, participantes: b, esperaSalida: async () => 0, enviaEstado: () => {}, alRecibir: () => () => {}, salir: () => {} };
  }
  async lobby(): Promise<AutoMeet[]> { return BOTS.map((b) => ({ nombre: b.nombre, setup: b.setup, bot: true })); }
}
export class RankingLocal implements LeaderboardProvider {
  readonly enLinea = false;
  async envia(t: string, e: EntradaRanking) { const a = (datos.ranking[t] ??= []); a.push({ nombre: e.nombre, tiempo: e.tiempo, fecha: e.fecha }); a.sort((x, y) => x.tiempo - y.tiempo); a.splice(3); const ks = Object.keys(datos.ranking); if (ks.length > 40) delete datos.ranking[ks[0]]; guarda(); }
  /** Tiempos de bots deterministas alrededor del ritmo esperado del tramo. */
  async top(t: string, base: number, n = 8) {
    const r = mulberry32(hashString(t)), b: EntradaRanking[] = BOTS.map((x) => ({ nombre: x.nombre, tiempo: base * (1.09 - 0.12 * x.habilidad + (r() - 0.5) * 0.03), bot: true, fecha: '' }));
    const yo = (datos.ranking[t] ?? []).slice(0, 1).map((e) => ({ ...e, nombre: datos.ajustes.nombre, bot: false, yo: true })); return [...b, ...yo].sort((x, y) => x.tiempo - y.tiempo).slice(0, n);
  }
}
/** Vitrina demo: "comprar" solo marca el pack en este teléfono. No hay cobro ni pasarela. */
export class DerechosDemo implements EntitlementsProvider {
  readonly cobroReal = false; private cb: (() => void)[] = [];
  tiene(id: string) { const p = pieza(id); if (!p) return false; if (p.origen === 'gratis') return true; if (p.origen === 'racha') return desbloqueada(datos.racha, p.dias ?? 1); return datos.packs.includes(p.pack!); }
  async compra(id: string) { const p = PACKS.find((x) => x.id === id); if (!p) return { ok: false, mensaje: 'Ese pack no existe.' }; if (!datos.packs.includes(id)) { datos.packs.push(id); guarda(); } this.cb.forEach((f) => f()); return { ok: true, mensaje: `${p.nombre}: ${PIEZAS.filter((x) => x.pack === id).length} piezas listas. Demo, no se cobró nada.` }; }
  alCambiar(cb: () => void) { this.cb.push(cb); }
}
export const multijugador: MultiplayerProvider = new MultijugadorLocal(); export const ranking: LeaderboardProvider = new RankingLocal(); export const derechos: EntitlementsProvider = new DerechosDemo();
export type { Setup };
