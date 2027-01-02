import { Vector2, Vector4 } from 'three';
import { contorno } from './cofre';
import { dentroFibra } from './fibraGlsl';

/** Zonas que se pueden pasar a fibra de carbono. El bit es su lugar en `ajuste.carbono`. */
export const ZONAS = [
  { bit: 1, id: 'cofre', nombre: 'Cofre' }, { bit: 2, id: 'techo', nombre: 'Techo' }, { bit: 4, id: 'cajuela', nombre: 'Cajuela y alerón' },
  { bit: 8, id: 'espejos', nombre: 'Espejos' }, { bit: 16, id: 'delantera', nombre: 'Defensa delantera' }, { bit: 32, id: 'trasera', nombre: 'Defensa trasera' },
] as const;
type N4 = [number, number, number, number];
/**
 * Dónde está cada zona, medido en el plano de cada coche (tools/banco/planta.html), en unidades del modelo (largo = 1).
 * techo: z atrás, z adelante, medio ancho. cajuela: z atrás, z adelante, medio ancho y altura desde la que todo es alerón. espejos: desde qué x, desde qué altura y entre qué z.
 */
const DONDE: Record<string, { techo: [number, number, number]; cajuela: N4; espejos: N4 | null }> = {
  ronin_s: { techo: [-0.196, 0.045, 0.127], cajuela: [-0.475, -0.404, 0.157, 0.2], espejos: [0.1745, 0.184, 0.045, 0.125] },
  sakura_r: { techo: [-0.228, 0.01, 0.135], cajuela: [-0.47, -0.372, 0.13, 9], espejos: [0.187, 0.186, 0.02, 0.09] },
  kuro_gt: { techo: [-0.25, 0.035, 0.117], cajuela: [-0.5, -0.386, 0.142, 0.222], espejos: [0.171, 0.186, 0.04, 0.115] },
  kaiju_gt: { techo: [-0.235, 0.022, 0.122], cajuela: [-0.5, -0.386, 0.142, 0.222], espejos: [0.165, 0.19, 0.04, 0.115] },
  kitsune_h: { techo: [-0.322, 0.045, 0.125], cajuela: [-0.395, -0.322, 0.155, 0.27], espejos: [0.195, 0.224, 0.055, 0.135] },
  shogun_evo: { techo: [-0.27, 0.065, 0.126], cajuela: [-0.5, -0.392, 0.17, 0.235], espejos: [0.178, 0.212, 0.08, 0.165] },
  bufalo_69: { techo: [-0.238, 0.065, 0.133], cajuela: [-0.492, -0.338, 0.152, 9], espejos: [0.1765, 0.188, 0.03, 0.1] },
  cometa_67: { techo: [-0.203, 0.062, 0.148], cajuela: [-0.487, -0.408, 0.135, 9], espejos: [0.17, 0.192, 0.01, 0.08] },
  raijin_x: { techo: [-0.27, -0.015, 0.118], cajuela: [-0.478, -0.402, 0.14, 9], espejos: null },
};
export const zonasDe = (id: string | undefined) => ZONAS.filter((z) => id && (z.id !== 'espejos' || DONDE[id]?.espejos));

export interface FibraUniforms { /** Cofre, techo, cajuela y espejos: 1 si van en fibra. */ uCar: { value: Vector4 }; /** Hilo (rgb) y tejido: 0 sarga, 1 forjado, 2 al tono. */ uTej: { value: Vector4 }; uCoA: { value: Vector2[] }; uCoB: { value: Vector2[] }; uTec: { value: Vector4 }; uCaj: { value: Vector4 }; uEsp: { value: Vector4 }; /** Pieza entera en fibra (defensas). */ uTodo: { value: number } }
const OCHO = () => Array.from({ length: 8 }, () => new Vector2(99, 99));
export const fibraCero = (): FibraUniforms => ({ uCar: { value: new Vector4() }, uTej: { value: new Vector4(0.011, 0.012, 0.015, 0) }, uCoA: { value: OCHO() }, uCoB: { value: OCHO() }, uTec: { value: new Vector4() }, uCaj: { value: new Vector4() }, uEsp: { value: new Vector4(99, 99, 0, 0) }, uTodo: { value: 0 } });
/** Deja listas las medidas de un coche. Solo hace falta al cambiar de coche. */
export function mideFibra(u: FibraUniforms, id: string, largo: number) {
  const D = DONDE[id]; if (!D) return; const C = contorno(id, largo); [u.uCoA, u.uCoB].forEach((q, k) => { const c: [number, number][] = C[k] ?? [[99, 99], [100, 99], [99, 100]]; for (let i = 0; i < 8; i++) { const [x, z] = c[Math.min(i, c.length - 1)]; q.value[i].set(x === 0 ? -0.05 : x, C[k] && k && z <= c[0][1] ? z - 0.02 : z); } }); // las orillas del centro y la unión de las dos partes se enciman para que no quede raya
  u.uTec.value.set(...D.techo, 0.225).multiplyScalar(largo); u.uCaj.value.set(...D.cajuela).multiplyScalar(largo); if (D.espejos) u.uEsp.value.set(...D.espejos).multiplyScalar(largo); else u.uEsp.value.set(99, 99, 0, 0);
}
export const pideFibra = (u: FibraUniforms, bits: number) => u.uCar.value.set(bits & 1 ? 1 : 0, bits & 2 ? 1 : 0, bits & 4 ? 1 : 0, bits & 8 ? 1 : 0);
export const FIBRA_GLSL = dentroFibra;
