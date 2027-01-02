import { Vector2, Vector4 } from 'three';
import F from './focos.json';

type Lado = { p?: number[][]; a?: number[]; b?: number[]; z: number };
/** Dibujo por dentro. Delanteros: 1 dos proyectores con línea de día, 2 redondo, 3 tira, 4 tres cuadros apilados. Traseros: 1 contorno LED, 2 dos aros, 3 tres bloques, 4 persiana, 5 vertical, 6 contorno con ámbar, 7 contorno con aros, 8 garras inclinadas, 9 doble línea con puntos. */
const DIBUJO: Record<string, [number, number]> = { ronin_s: [1, 1], bufalo_69: [2, 4], kuro_gt: [1, 2], sakura_r: [3, 7], kaiju_gt: [1, 8], kitsune_h: [1, 5], shogun_evo: [1, 6], cometa_67: [2, 3], raijin_x: [4, 9] };
export interface Foco { /** Contornos en metros. */ pd: Vector2[]; pt: Vector2[]; /** Cajas: centro y medio tamaño. */ a: Vector4; b: Vector4; t: Vector4; /** z mínima delantera, z máxima trasera, dibujo delantero y trasero. */ z: Vector4 }
/** Tira de luz que une las dos calaveras: hasta qué x llega, altura, medio grueso y z desde donde cuenta, en unidades del modelo. */
const BARRA: Record<string, [number, number, number, number]> = { sakura_r: [0.093, 0.1835, 0.0042, 0.4] };
export const barraDe = (id: string, l: number) => { const b = BARRA[id]; return b ? new Vector4(b[0] * l, b[1] * l, b[2] * l, -b[3] * l) : new Vector4(0, 0, 0, -99); };
/** Arma los contornos de un coche a su tamaño real. */
export function focoDe(id: string, l: number): Foco {
  const f = (F as unknown as Record<string, { del: Lado; tra: Lado }>)[id], pol = (q?: number[][]) => Array.from({ length: 8 }, (_, i) => { const v = q ? q[Math.min(i, q.length - 1)] : [9, 9]; return new Vector2(v[0] * l, v[1] * l); });
  const caja = (q: number[][]) => { const x = q.map((v) => v[0]), y = q.map((v) => v[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y); return new Vector4(a + b, c + d, b - a, d - c).multiplyScalar(l / 2); }, cir = (q?: number[]) => (q ? new Vector4(q[0], q[1], q[2], q[2]).multiplyScalar(l) : new Vector4());
  return { pd: pol(f.del.p), pt: pol(f.tra.p), a: f.del.p ? caja(f.del.p) : cir(f.del.a), b: cir(f.del.b), t: caja(f.tra.p!), z: new Vector4(f.del.z * l, -f.tra.z * l, ...DIBUJO[id]) };
}
export const v4 = (q?: number[]) => new Vector4(...((q ?? [0, 0, 0, 0]) as [number, number, number, number]));

/**
 * Dibuja el foco por dentro: la luz nace en el proyector, el aro o la tira, y se apaga antes del borde. `col` es la carcasa,
 * `luz` lo que emite. q va de -1 a 1 dentro del foco, con +x hacia la orilla del coche; p conserva la proporción (1 = medio alto).
 */
export const LUCES_GLSL = /* glsl */ `
float lleno(float d, float r){ float f = fwidth(d) + 0.02; return 1.0 - smoothstep(r - f, r + f, d); }
float aro(float d, float r, float g){ return lleno(abs(d - r), g); }
float caja(vec2 p, vec2 b){ vec2 d = abs(p) - b; return max(d.x, d.y); }
/** Distancia con signo a un contorno convexo: negativa adentro. */
float poli(vec2 p, vec2 P[8]){ float d = -9.0; for (int i = 0; i < 8; i++) { vec2 a = P[i], e = P[i == 7 ? 0 : i + 1] - a; float l = length(e); if (l > 1e-4) d = max(d, dot(p - a, vec2(e.y, -e.x)) / l); } return d; }
float banda(float d, float c, float g){ float f = fwidth(d) * 0.8 + 0.0008; return 1.0 - smoothstep(g - f, g + f, abs(d - c)); }
float dentro(float d, float m){ float f = fwidth(d) * 0.8 + 0.0008; return 1.0 - smoothstep(-m - f, -m + f, d); }
/** q: -1 a 1 dentro de la caja del foco; a: proporción; d: distancia a la orilla del fondo, en metros. */
void faro(vec2 q, float a, float est, float d0, vec3 tono, out vec3 col, out vec3 luz){
  vec2 p = vec2(q.x * a, q.y); float pliegue = 0.5 + 0.5 * sin(q.y * 9.0 + q.x * 2.0); col = vec3(0.035, 0.038, 0.046) + 0.03 * pliegue; luz = vec3(0.0);
  if (est > 1.5 && est < 2.5) { float d = length(q), n = atan(q.y, q.x), f = 0.5 + 0.5 * cos(n * 14.0); col = mix(vec3(0.2, 0.21, 0.24) + 0.16 * f, vec3(0.62, 0.64, 0.68), aro(d, 0.94, 0.07)); luz = tono * (1.25 * exp(-d * d * 16.0) + 0.34 * exp(-d * d * 3.2) * (0.55 + 0.45 * f)) * lleno(d, 0.84); return; }
  float bajo = smoothstep(0.25, -0.15, q.y);
  if (est > 3.5) { float d = 9.0, r = 0.0; for (int i = 0; i < 3; i++) { float cy = i == 0 ? 0.62 : i == 1 ? -0.07 : -0.69; vec2 e = p - vec2(i == 0 ? 0.05 * a : 0.02, cy); vec2 b = abs(e) - vec2(0.17, 0.12); float k = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.07; if (k < d) { d = k; r = length(e); } }
    float f = fwidth(d) + 0.006; col = mix(col, vec3(0.34, 0.36, 0.4), 1.0 - smoothstep(0.035 - f, 0.035 + f, abs(d - 0.012))); luz = tono * (1.5 * exp(-r * r * 60.0) + 0.3 * exp(-r * r * 12.0)) * (1.0 - smoothstep(-f, f, d)) + tono * 1.05 * (1.0 - smoothstep(0.02 - f, 0.02 + f, abs(d - 0.012))); return; }
  if (est > 2.5) { float n = clamp(floor(q.x * 2.0 + 2.0), 0.0, 3.0), c = (n - 1.5) * 0.46 * a; float d = caja(p - vec2(c, 0.02), vec2(0.15 * a, 0.3)); col = mix(col, vec3(0.26), lleno(abs(d), 0.05) * dentro(d0, 0.004)); luz = tono * (1.1 * lleno(d, 0.0) * dentro(d0, 0.006) + 0.75 * banda(d0, -0.0075, 0.0022) * bajo); return; }
  float s = a * 0.4, r = min(0.56, a * 0.3); vec2 c1 = p - vec2(s, 0.04), c2 = p - vec2(-s, 0.04); float d1 = length(c1) / r, d2 = length(c2) / r, d = min(d1, d2), corta = dentro(d0, 0.012);
  col = mix(col, vec3(0.46, 0.48, 0.52), aro(d, 0.94, 0.08) * corta); col = mix(col, vec3(0.03, 0.035, 0.05), lleno(d, 0.84) * corta); luz = tono * (1.35 * exp(-d * d * 7.0) + 0.16 * exp(-d * d * 2.0)) * lleno(d, 0.84) * corta;
  luz += tono * (0.95 * banda(d0, -0.0125, 0.0036) + 0.1 * exp(-abs(d0 + 0.0125) * 130.0)) * bajo;
}
void calavera(vec2 q, float a, float est, float d0, vec3 tono, float fr, out vec3 col, out vec3 luz){
  vec2 p = vec2(q.x * a, q.y); float mica = 0.82 + 0.18 * sin(p.x * 26.0); col = vec3(0.13, 0.009, 0.01) * mica; luz = vec3(0.0); float on = 0.0, br = 0.0, linea = banda(d0, -0.0155, 0.0042) + 0.16 * exp(-abs(d0 + 0.0155) * 110.0);
  if (est < 1.5) { on = linea; float x = fract(p.x * 2.4); br = dentro(d0, 0.033) * lleno(abs(q.y), 0.34) * smoothstep(0.1, 0.2, x) * (1.0 - smoothstep(0.8, 0.9, x)); col = mix(col, vec3(0.022), dentro(d0, 0.026) * 0.75); }
  else if (est < 2.5) { float s = a * 0.47, r = min(0.72, a * 0.4); float d = min(length(p - vec2(s, 0.0)), length(p - vec2(-s, 0.0))) / r; col = mix(vec3(0.02, 0.016, 0.018), col, lleno(d, 1.0)); col = mix(col, vec3(0.3, 0.3, 0.33), aro(d, 0.99, 0.045)); on = aro(d, 0.7, 0.13) + 0.1 * exp(-abs(d - 0.7) * 7.0) * lleno(d, 1.0); br = lleno(d, 0.34); }
  else if (est < 3.5) { float k = q.x * 1.5 + 1.5, x = fract(k); col = mix(vec3(0.03), col, smoothstep(0.04, 0.08, x) * (1.0 - smoothstep(0.92, 0.96, x))); float b = smoothstep(0.1, 0.15, x) * (1.0 - smoothstep(0.85, 0.9, x)) * dentro(d0, 0.0085); on = b * (0.55 + 0.45 * smoothstep(0.35, 0.5, 0.5 - abs(x - 0.5) + 0.25)); br = b; }
  else if (est < 4.5) { float y = fract((q.y + 1.0) * 1.5), x = fract((q.x + 1.0) * 3.0), b = dentro(d0, 0.009); on = b * smoothstep(0.16, 0.26, y) * (1.0 - smoothstep(0.72, 0.82, y)); br = on * smoothstep(0.05, 0.1, x) * (1.0 - smoothstep(0.9, 0.95, x)); col = mix(vec3(0.022), col, on); }
  else if (est < 5.5) { float c = length((q - vec2(0.02, 0.22)) * vec2(a, 1.0)) / 0.36, den = dentro(d0, 0.026); on = linea + aro(c, 0.74, 0.14); br = lleno(c, 0.36); float am = lleno(abs(q.y + 0.34), 0.11) * den, bl = lleno(abs(q.y + 0.64), 0.11) * den; col = mix(col, vec3(0.6, 0.22, 0.02) * mica, am); col = mix(col, vec3(0.55, 0.55, 0.58) * mica, bl); }
  else if (est < 6.5) { float den = dentro(d0, 0.027), am = den * smoothstep(0.42, 0.45, q.x), lis = den * (1.0 - smoothstep(0.34, 0.37, q.x)); on = linea + lis * (lleno(abs(q.y - 0.3), 0.13) + lleno(abs(q.y + 0.1), 0.13)); br = lis * lleno(abs(q.y - 0.1), 0.05); col = mix(col, vec3(0.62, 0.22, 0.02) * mica, am); col = mix(col, vec3(0.55, 0.55, 0.58) * mica, lis * lleno(abs(q.y + 0.5), 0.13)); }
  else if (est > 7.5 && est < 8.5) { float u = q.x * a * 1.05 + q.y * 0.55, k = fract(u), gr = 0.17 + 0.06 * q.y, b = (1.0 - smoothstep(gr, gr + 0.035, abs(k - 0.5))) * dentro(d0, 0.012), nucleo = (1.0 - smoothstep(0.03, 0.075, abs(k - 0.5))) * dentro(d0, 0.02); col = mix(vec3(0.022, 0.012, 0.014), col * 1.2, b); on = b * 0.5 + nucleo * 0.5; br = b; }
  else if (est > 8.5) { float den = dentro(d0, 0.01), l1 = lleno(abs(q.y - 0.42), 0.13), l2 = lleno(abs(q.y + 0.42), 0.13), pt = fract(p.x * 2.1), ro = lleno(length(vec2((pt - 0.5) / 2.1, q.y * 1.0)), 0.13); col = mix(vec3(0.03, 0.012, 0.014), col, max(max(l1, l2), ro)); on = den * (l1 + l2); br = den * ro; }
  else { float s = a * 0.36, r = min(0.5, a * 0.22); float d = min(length(p - vec2(s, 0.0)), length(p - vec2(-s, 0.0))) / r; col = mix(col, vec3(0.022), dentro(d0, 0.026) * 0.7); col = mix(col, vec3(0.3, 0.3, 0.33), aro(d, 1.02, 0.05)); on = linea + aro(d, 0.72, 0.15); br = lleno(d, 0.36); }
  on = clamp(on, 0.0, 1.0); float f = (fr - 1.0) / 1.4; vec3 viva = mix(tono, vec3(1.0, 0.36, 0.26) * max(tono.r, 0.4), 0.16 + 0.3 * f); luz = viva * (on * (0.72 + 0.6 * f) + br * (0.16 + 1.15 * f)) + tono * (0.05 + 0.18 * f);
}`;
