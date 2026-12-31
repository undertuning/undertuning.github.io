/**
 * Conexión del ranking global (Supabase). Vacío = el juego usa el ranking local.
 * La clave "anon"/"publishable" es pública por diseño: solo permite llamar las funciones de servidor/ranking.sql.
 */
export const NUBE = { url: '', clave: '' };
