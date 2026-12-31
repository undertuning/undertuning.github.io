import { pieza, piezasDe, SLOTS, Slot } from './catalog';
import { mulberry32, pick } from '../game/rng';

/** Lo que lleva puesto un coche: un id por slot, color del vinil y texto de placa. */
export interface Setup { piezas: Record<Slot, string>; vinilColor: string; placa: string; ajuste: Ajuste }
/** Medidas de rin y suspensión. Son apariencia: la física no las lee. */
export interface Ajuste { diamD: number; diamT: number; offD: number; offT: number; altura: number; camber: number }
export const AJUSTE0: Ajuste = { diamD: 17, diamT: 17, offD: 20, offT: 20, altura: 0, camber: 0 };
/** [mínimo, máximo, paso]. Diámetro en pulgadas, offset ET en mm (menos = más salido), altura en mm, camber en grados. */
export const RANGO: Record<keyof Ajuste, [number, number, number]> = { diamD: [15, 19, 1], diamT: [15, 19, 1], offD: [-15, 45, 1], offT: [-15, 45, 1], altura: [-50, 40, 1], camber: [-10, 0, 0.5] };

export const DEFAULT_SETUP: Setup = {
  piezas: {
    carroceria: 'body_kitsune', pintura: 'paint_rojo', vinil: 'vinil_nada', defensaDelantera: 'def_del_calle', defensaTrasera: 'def_tra_calle',
    faldones: 'faldon_calle', cofre: 'cofre_liso', spoiler: 'spoiler_medio', espejos: 'espejo_serie', rines: 'rin_seis', colorRines: 'rincolor_plata',
    llantas: 'llanta_calle', focosDelanteros: 'foco_del_filo', focosTraseros: 'foco_tra_bloque', tinteFocos: 'tinte_foco_blanco', tinteTraseros: 'tinte_tra_rojo',
    vidrios: 'vidrio_oscuro', escape: 'escape_simple', neon: 'neon_cian', matricula: 'placa_blanca', motor: 'motor_l4', flama: 'flama_naranja',
  },
  vinilColor: '#ffffff', placa: 'UT-2026', ajuste: { ...AJUSTE0 },
};

export const limpiaPlaca = (t: string) => t.toUpperCase().replace(/[^A-Z0-9Ñ -]/g, '').slice(0, 8);

/** Acepta datos viejos o corruptos: cada slot inválido vuelve al de serie. */
export function normaliza(s: unknown): Setup {
  const o = (s ?? {}) as Partial<Setup>, out: Setup = structuredClone(DEFAULT_SETUP);
  for (const k of SLOTS) { const id = o.piezas?.[k]; if (id && pieza(id)?.slot === k) out.piezas[k] = id; }
  ajustaFabrica(out);
  if (typeof o.vinilColor === 'string' && /^#[0-9a-f]{6}$/i.test(o.vinilColor)) out.vinilColor = o.vinilColor;
  for (const k of Object.keys(RANGO) as (keyof Ajuste)[]) { const v = o.ajuste?.[k]; if (typeof v === 'number' && Number.isFinite(v)) out.ajuste[k] = Math.max(RANGO[k][0], Math.min(RANGO[k][1], v)); }
  if (typeof o.placa === 'string') out.placa = limpiaPlaca(o.placa) || DEFAULT_SETUP.placa;
  return out;
}

export function setupAleatorio(seed: number, fijo: Partial<Record<Slot, string>> = {}, placa = 'BOT'): Setup {
  const r = mulberry32(seed), s = structuredClone(DEFAULT_SETUP);
  for (const k of SLOTS) s.piezas[k] = fijo[k] ?? pick(r, piezasDe(k).filter((p) => !p.fabrica && !p.modelo)).id;
  if (!fijo.vinil && r() < 0.5) s.piezas.vinil = 'vinil_nada';
  if (!fijo.neon && s.piezas.neon === 'neon_apagado') s.piezas.neon = 'neon_cian';
  s.vinilColor = pick(r, ['#ffffff', '#111118', '#ffb640', '#18cdf0', '#ff4fa3']); s.placa = placa; s.ajuste = { diamD: 16 + Math.floor(r() * 4), diamT: 17 + Math.floor(r() * 3), offD: Math.round(20 - r() * 24), offT: Math.round(16 - r() * 28), altura: Math.round(-r() * 38), camber: -Math.round(r() * 5) };
  return s;
}
export const piezaDe = (s: Setup, k: Slot) => pieza(s.piezas[k])!;

export const modeloDe = (s: Setup) => piezaDe(s, 'carroceria').modelo;
/** "Original" solo existe en coches con modelo propio; en los demás vuelve a una pieza normal. */
export function ajustaFabrica(s: Setup) { if (modeloDe(s)) return s; if (piezaDe(s, 'pintura').fabrica) s.piezas.pintura = DEFAULT_SETUP.piezas.pintura; if (piezaDe(s, 'rines').fabrica) s.piezas.rines = DEFAULT_SETUP.piezas.rines; return s; }
