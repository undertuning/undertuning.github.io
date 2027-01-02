import raw from './catalog.json';

export const SLOTS = [
  'carroceria', 'pintura', 'vinil', 'defensaDelantera', 'defensaTrasera', 'faldones', 'cofre', 'spoiler', 'espejos', 'rines', 'colorRines',
  'llantas', 'focosDelanteros', 'focosTraseros', 'tinteFocos', 'tinteTraseros', 'vidrios', 'escape', 'neon', 'matricula', 'motor', 'flama', 'frenos', 'caliper', 'cara', 'tejido',
] as const;
export type Slot = (typeof SLOTS)[number];
export const CATEGORIAS = ['Coche', 'Pintura', 'Vinilos', 'Rines', 'Llantas', 'Frenos', 'Ajuste', 'Motor', 'Escape', 'Llamas', 'Defensas', 'Faldones', 'Spoilers', 'Cofres', 'Fibra de carbono', 'Vidrios', 'Focos', 'Neón', 'Matrícula'] as const;
/** Secciones del garaje, cada una con su ícono. `Ajuste` son los controles de rin y suspensión, no piezas. */
/** Seis secciones. Todo lo de una sección va en una sola tira: las categorías son atajos que la recorren, no pestañas aparte. */
export const SECCIONES: { id: string; icono: string; cats: (typeof CATEGORIAS)[number][] }[] = [
  { id: 'Coche', icono: 'coche', cats: ['Coche'] }, { id: 'Pintura', icono: 'pintura', cats: ['Pintura', 'Vinilos', 'Vidrios', 'Matrícula'] }, { id: 'Kit', icono: 'kit', cats: ['Defensas', 'Faldones', 'Spoilers', 'Cofres', 'Fibra de carbono'] },
  { id: 'Rines', icono: 'rin', cats: ['Rines', 'Llantas', 'Frenos', 'Ajuste'] }, { id: 'Luces', icono: 'luz', cats: ['Focos', 'Neón'] }, { id: 'Motor', icono: 'motor', cats: ['Motor', 'Escape', 'Llamas'] },
];
export type Origen = 'gratis' | 'racha' | 'pack';

export interface Pieza {
  id: string; nombre: string; slot: Slot; categoria: string; precioMXN: number;
  rareza: 'comun' | 'raro' | 'epico'; origen: Origen; dias?: number; pack?: string;
  /** Apariencia, según el slot. Nada de esto lo lee la física. */
  forma?: string; color?: string; color2?: string; acabado?: string; patron?: number; opacidad?: number;
  /** Coche con modelo propio en public/autos/. */
  modelo?: string;
  /** Pieza hecha a la medida de un solo coche (id de su modelo), o 'todos' si trae una malla para cada uno. */
  auto?: string;
  /** Conserva el aspecto original del modelo; solo aplica a coches con modelo propio. */
  fabrica?: boolean;
  /** Novedad por anunciar (ver ESTRENO). */
  nuevo?: boolean;
  /** Archivo GLB en public/models/ que sustituye la forma procedural. */
  glb?: string;
}
export interface Pack { id: string; nombre: string; precioMXN: number; descripcion: string }

/** Novedades listas pero todavía sin anunciar: con false no salen en ningún lado. */
export const ESTRENO = false;
export const PIEZAS = (raw.piezas as Pieza[]).filter((p) => ESTRENO || !p.nuevo);
export const PACKS = raw.packs as Pack[];
const byId = new Map(PIEZAS.map((p) => [p.id, p]));
export const pieza = (id: string) => byId.get(id);
export const piezasDe = (slot: Slot) => PIEZAS.filter((p) => p.slot === slot);

/** Slots con forma 3D: los que se pueden sustituir por un GLB. */
export const SLOTS_3D: Slot[] = ['carroceria', 'defensaDelantera', 'defensaTrasera', 'faldones', 'cofre', 'spoiler', 'espejos', 'rines', 'llantas', 'focosDelanteros', 'focosTraseros', 'escape'];

/** Slots que ya vienen integrados en un coche con modelo propio y no se cambian. */
export const SLOTS_FIJOS: Slot[] = ['defensaDelantera', 'defensaTrasera', 'faldones', 'cofre', 'spoiler', 'espejos', 'focosDelanteros', 'focosTraseros', 'escape'];
