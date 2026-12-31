import type { Setup } from '../tuning/setup';
import type { AutoMeet } from '../modes/lobbyScene';

/**
 * Contratos con el exterior. Hoy los cumple una implementación local con bots;
 * mañana un backend (salas, presencia, ranking, pagos) se conecta aquí sin tocar el juego.
 */
export interface Participante { id: string; nombre: string; setup: Setup; bot: boolean; habilidad: number }
/** Estado mínimo que una sala real tendría que retransmitir (~10 Hz). */
export interface EstadoCoche { t: number; x: number; y: number; z: number; yaw: number; vx: number; vz: number; steer: number; llantas: number[]; zonas: number[]; fin: number | null }
export interface Sala {
  id: string; modo: 'versus' | 'carrera4'; participantes: Participante[];
  /** Milisegundos hasta la salida acordada: en red será la hora del servidor. */
  esperaSalida(): Promise<number>;
  enviaEstado(e: EstadoCoche): void; alRecibir(cb: (id: string, e: EstadoCoche) => void): () => void; salir(): void;
}
export interface MultiplayerProvider { readonly enLinea: boolean; readonly nombre: string; creaSala(o: { modo: 'versus' | 'carrera4'; plazas: number; semilla: number }): Promise<Sala>; lobby(): Promise<AutoMeet[]> }
export interface EntradaRanking { nombre: string; tiempo: number; bot: boolean; fecha: string; yo?: boolean }
export interface LeaderboardProvider { readonly enLinea: boolean; envia(tramo: string, e: EntradaRanking): Promise<void>; top(tramo: string, base: number, n?: number): Promise<EntradaRanking[]> }
export interface EntitlementsProvider { readonly cobroReal: boolean; tiene(piezaId: string): boolean; compra(packId: string): Promise<{ ok: boolean; mensaje: string }>; alCambiar(cb: () => void): void }
