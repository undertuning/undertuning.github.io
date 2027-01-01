import { Vector4 } from 'three';

/** Focos de cada coche importado, medidos sobre el modelo: centro |x|, centro y, medio ancho y medio alto en metros, y su dibujo por dentro. */
export interface Foco { a: [number, number, number, number]; /** Segundo foco delantero. */ b?: [number, number, number, number]; t: [number, number, number, number]; /** 1 proyectores, 2 redondo, 3 tira. */ d: number; /** 1 marco LED, 2 aros, 3 tres barras, 4 rejilla, 5 vertical, 6 bloque. */ e: number }
export const FOCOS: Record<string, Foco> = {
  ronin_s: { a: [0.54, 0.669, 0.131, 0.077], t: [0.505, 0.747, 0.122, 0.033], d: 1, e: 1 },
  bufalo_69: { a: [0.706, 0.653, 0.075, 0.075], b: [0.545, 0.655, 0.072, 0.075], t: [0.5, 0.708, 0.25, 0.05], d: 2, e: 4 },
  kuro_gt: { a: [0.557, 0.594, 0.217, 0.05], t: [0.47, 0.713, 0.232, 0.06], d: 1, e: 2 },
  sakura_r: { a: [0.641, 0.527, 0.12, 0.037], t: [0.607, 0.789, 0.242, 0.08], d: 3, e: 6 },
  kaiju_gt: { a: [0.569, 0.633, 0.176, 0.056], t: [0.559, 0.813, 0.207, 0.071], d: 1, e: 1 },
  kitsune_h: { a: [0.629, 0.683, 0.173, 0.079], t: [0.675, 0.829, 0.127, 0.134], d: 1, e: 5 },
  shogun_evo: { a: [0.6, 0.674, 0.204, 0.061], b: [0.533, 0.417, 0.085, 0.093], t: [0.706, 0.807, 0.13, 0.075], d: 1, e: 6 },
  cometa_67: { a: [0.746, 0.642, 0.056, 0.071], b: [0.393, 0.654, 0.07, 0.079], t: [0.466, 0.687, 0.2, 0.026], d: 2, e: 3 },
};
export const v4 = (q?: number[]) => new Vector4(...((q ?? [0, 0, 0, 0]) as [number, number, number, number]));

/**
 * Dibuja el foco por dentro: la luz nace en el proyector, el aro o la tira, y se apaga antes del borde. `col` es la carcasa,
 * `luz` lo que emite. q va de -1 a 1 dentro del foco, con +x hacia la orilla del coche; p conserva la proporción (1 = medio alto).
 */
export const LUCES_GLSL = /* glsl */ `
float lleno(float d, float r){ float f = fwidth(d) + 0.02; return 1.0 - smoothstep(r - f, r + f, d); }
float aro(float d, float r, float g){ return lleno(abs(d - r), g); }
float caja(vec2 p, vec2 b){ vec2 d = abs(p) - b; return max(d.x, d.y); }
void faro(vec2 q, float a, float est, vec3 tono, out vec3 col, out vec3 luz){
  vec2 p = vec2(q.x * a, q.y); float pliegue = 0.5 + 0.5 * sin(q.y * 9.0 + q.x * 2.0); col = vec3(0.05, 0.055, 0.065) + 0.05 * pliegue; luz = vec3(0.0);
  if (est > 1.5 && est < 2.5) { float d = length(q), n = atan(q.y, q.x), f = 0.5 + 0.5 * cos(n * 14.0); col = mix(vec3(0.2, 0.21, 0.24) + 0.16 * f, vec3(0.62, 0.64, 0.68), aro(d, 0.94, 0.07)); luz = tono * (1.25 * exp(-d * d * 16.0) + 0.34 * exp(-d * d * 3.2) * (0.55 + 0.45 * f)) * lleno(d, 0.84); return; }
  if (est > 2.5) { float n = a * 0.9, k = clamp(floor(q.x * 2.0 + 2.0), 0.0, 3.0), c = (k - 1.5) * 0.5 * a; float d = caja(p - vec2(c, 0.05), vec2(0.17 * a, 0.5)); col = mix(col, vec3(0.3), lleno(abs(d), 0.05)); luz = tono * 1.1 * lleno(d, 0.0) * (0.55 + 0.45 * exp(-q.y * q.y * 5.0)); return; }
  float s = a * 0.44, r = min(0.66, a * 0.42); vec2 c1 = p - vec2(s, 0.06), c2 = p - vec2(-s, 0.06); float d1 = length(c1) / r, d2 = length(c2) / r, d = min(d1, d2);
  col = mix(col, vec3(0.42, 0.44, 0.48), aro(d, 0.94, 0.08)); col = mix(col, vec3(0.03, 0.035, 0.05), lleno(d, 0.84)); luz = tono * (1.35 * exp(-d * d * 7.0) + 0.16 * exp(-d * d * 2.0)) * lleno(d, 0.84);
  float tira = lleno(caja(vec2(q.x, q.y + 0.78), vec2(0.86, 0.085)), 0.0); luz += tono * 0.8 * tira;
}
void calavera(vec2 q, float a, float est, vec3 tono, float fr, out vec3 col, out vec3 luz){
  vec2 p = vec2(q.x * a, q.y); float mica = 0.82 + 0.18 * sin(p.x * 26.0); col = vec3(0.16, 0.012, 0.012) * mica; luz = vec3(0.0); float on = 0.0, base = 0.1, br = 0.0;
  if (est < 1.5) { float b = caja(p, vec2(a - 0.34, 0.6)); on = lleno(abs(b), 0.1); float x = fract(p.x * 2.2); br = lleno(caja(p, vec2(a - 0.72, 0.24)), 0.0) * smoothstep(0.08, 0.2, x) * (1.0 - smoothstep(0.8, 0.92, x)); col = mix(col, vec3(0.03), lleno(caja(p, vec2(a - 0.55, 0.38)), 0.0) * 0.7); }
  else if (est < 2.5) { float s = a * 0.5, r = min(0.84, a * 0.44); float d = min(length(p - vec2(s, 0.0)), length(p - vec2(-s, 0.0))) / r; col = mix(vec3(0.025, 0.02, 0.022), col, lleno(d, 1.0)); col = mix(col, vec3(0.34, 0.34, 0.37), aro(d, 0.99, 0.045)); on = aro(d, 0.7, 0.13); br = lleno(d, 0.34); }
  else if (est < 3.5) { float k = q.x * 1.5 + 1.5, x = fract(k); col = mix(vec3(0.03), col, smoothstep(0.04, 0.08, x) * (1.0 - smoothstep(0.92, 0.96, x))); float b = smoothstep(0.12, 0.17, x) * (1.0 - smoothstep(0.83, 0.88, x)) * lleno(abs(q.y), 0.74); on = b * (0.55 + 0.45 * smoothstep(0.35, 0.5, 0.5 - abs(x - 0.5) + 0.25)); br = b; }
  else if (est < 4.5) { float y = fract((q.y + 1.0) * 1.5), x = fract((q.x + 1.0) * 3.0), b = lleno(max(abs(q.x), abs(q.y)), 0.9); on = b * smoothstep(0.14, 0.24, y) * (1.0 - smoothstep(0.74, 0.84, y)); br = on * smoothstep(0.05, 0.1, x) * (1.0 - smoothstep(0.9, 0.95, x)); col = mix(vec3(0.03), col, on); }
  else if (est < 5.5) { float c = length((q - vec2(0.0, 0.42)) * vec2(a, 1.0)) / 0.44; on = aro(c, 0.74, 0.14) * step(-0.02, q.y); br = lleno(c, 0.36); float am = lleno(abs(q.y + 0.26), 0.15) * lleno(abs(q.x), 0.8), bl = lleno(abs(q.y + 0.64), 0.15) * lleno(abs(q.x), 0.8); col = mix(col, vec3(0.62, 0.24, 0.02) * mica, am); col = mix(col, vec3(0.6, 0.6, 0.62) * mica, bl); on += lleno(abs(abs(q.x) - 0.9), 0.05) * 0.8; }
  else { float bl = lleno(caja(q - vec2(-0.66, -0.36), vec2(0.24, 0.36)), 0.0), am = lleno(caja(q - vec2(0.8, 0.0), vec2(0.14, 0.72)), 0.0); float b = lleno(caja(q - vec2(0.08, 0.5), vec2(0.5, 0.17)), 0.0) + lleno(caja(q - vec2(0.2, -0.36), vec2(0.38, 0.17)), 0.0); on = b; br = lleno(abs(q.y - 0.07), 0.07) * lleno(abs(q.x - 0.1), 0.52); col = mix(col, vec3(0.6, 0.6, 0.63) * mica, bl); col = mix(col, vec3(0.62, 0.22, 0.02) * mica, am); }
  on = clamp(on, 0.0, 1.0); float f = (fr - 1.0) / 1.4; vec3 viva = mix(tono, vec3(1.0, 0.36, 0.26) * max(tono.r, 0.4), 0.16 + 0.3 * f); luz = viva * (on * (0.72 + 0.6 * f) + br * (0.16 + 1.15 * f)) + tono * (0.07 + 0.2 * f);
}`;
