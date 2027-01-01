import { modeloDe, piezaDe, type Setup } from '../tuning/setup';
import { cargaModelo } from './modelos';
import { cargaPartes } from './partes';
import { cargaRin } from './rines';

/** Baja lo que un coche necesita antes de armarlo: su carrocería, sus defensas y sus rines. `cerca` = rines completos (tu coche, garaje y meet). */
export async function cargaCoche(s: Setup, cerca: boolean): Promise<void> { const id = modeloDe(s), r = piezaDe(s, 'rines'); await Promise.all([id ? cargaModelo(id) : null, cargaPartes(s), cargaRin(r.fabrica && !id ? 'seis' : r.forma!, cerca)]); }
