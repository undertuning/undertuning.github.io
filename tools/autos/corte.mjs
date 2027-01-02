/**
 * Por dónde se separan las defensas, en unidades del modelo (largo = 1). Sigue la unión real: debajo de los faros o
 * las calaveras y hasta el paso de rueda. arriba(z) = altura del borde; atras(y) = hasta dónde llega hacia el centro.
 */
const tramo = (P) => (v) => { if (v <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (v <= P[i][0]) { const [a, b] = P[i - 1], [c, d] = P[i]; return b + ((d - b) * (v - a)) / (c - a); } return P[P.length - 1][1]; };
export const CORTE = {
  kaiju_gt: { del: { arriba: tramo([[0.39, 0.118], [0.45, 0.1205]]), atras: tramo([[0.06, 0.357], [0.095, 0.386]]) }, tra: { arriba: tramo([[0.4, 0.1435], [0.46, 0.1455]]), atras: tramo([[0.07, 0.362], [0.11, 0.402]]) } },
  ronin_s: { del: { arriba: tramo([[0.44, 0.0885], [0.468, 0.1115]]), atras: tramo([[0, 0.358]]) }, tra: { arriba: tramo([[0.44, 0.0985], [0.456, 0.1365]]), atras: tramo([[0, 0.345]]) } },
  shogun_evo: { del: { arriba: tramo([[0.4, 0.1365], [0.46, 0.1378]]), atras: tramo([[0.07, 0.38], [0.1, 0.405]]) }, tra: { arriba: tramo([[0.4, 0.148], [0.47, 0.1505]]), atras: tramo([[0.06, 0.37], [0.1, 0.4]]) } },
  bufalo_69: { del: { arriba: tramo([[0, 0.1215]]), atras: tramo([[0.06, 0.43], [0.1, 0.446]]) }, tra: { arriba: tramo([[0, 0.127]]), atras: tramo([[0, 0.456]]) } },
  kuro_gt: { del: { arriba: tramo([[0.39, 0.1165], [0.45, 0.118]]), atras: tramo([[0.03, 0.345], [0.055, 0.35], [0.08, 0.372], [0.118, 0.388]]) }, tra: { arriba: tramo([[0.4, 0.1265], [0.47, 0.128]]), atras: tramo([[0.03, 0.355], [0.055, 0.357], [0.08, 0.376], [0.115, 0.395]]) } },
  sakura_r: { del: { arriba: tramo([[0.4, 0.0985], [0.46, 0.104]]), atras: tramo([[0.04, 0.383], [0.09, 0.387]]) }, tra: { arriba: tramo([[0.4, 0.1405], [0.47, 0.1435]]), atras: tramo([[0, 0.368]]) } },
  kitsune_h: { del: { arriba: tramo([[0.39, 0.144], [0.46, 0.1445]]), atras: tramo([[0.05, 0.377], [0.09, 0.378], [0.13, 0.392]]) }, tra: { arriba: tramo([[0.41, 0.15], [0.47, 0.1535]]), atras: tramo([[0.05, 0.397], [0.1, 0.402], [0.125, 0.414], [0.14, 0.42]]) } },
  raijin_x: { del: { arriba: tramo([[0.38, 0.137], [0.45, 0.1342]]), atras: tramo([[0.03, 0.379], [0.06, 0.379], [0.1, 0.373], [0.137, 0.354]]) }, tra: { arriba: tramo([[0.4, 0.1415], [0.5, 0.1412]]), atras: tramo([[0.05, 0.367], [0.1, 0.361], [0.12, 0.352], [0.1415, 0.34]]) } },
  cometa_67: { del: { arriba: tramo([[0, 0.1172]]), atras: tramo([[0.065, 0.395], [0.1, 0.4], [0.106, 0.405]]) }, tra: { arriba: tramo([[0, 0.1415]]), atras: tramo([[0, 0.452]]) } },
};
/** Dos medidas con signo: positivas las dos = es defensa. s = 1 delantera, -1 trasera; l = largo en metros; g = holgura en metros. */
export const dentro = (c, s, l, g = 0) => [(x, y, z) => c.arriba((z * s) / l) * l - g - y, (x, y, z) => z * s - c.atras(y / l) * l - g];
/** Parte una malla por una superficie f = 0. Devuelve [adentro, afuera]; los vértices nuevos se agregan a m. */
export function parte(m, I, f) {
  const v = m.v, t = m.t, d = new Map(), F = (i) => { let q = d.get(i); if (q === undefined) { q = f(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]); if (Math.abs(q) < 2e-4) q = 2e-4; d.set(i, q); } return q; }, E = new Map(), si = [], no = [];
  const medio = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; let n = E.get(k); if (n !== undefined) return n; if (a > b) [a, b] = [b, a]; const u = F(a) / (F(a) - F(b)); n = v.length / 3; for (let j = 0; j < 3; j++) v.push(v[a * 3 + j] + (v[b * 3 + j] - v[a * 3 + j]) * u); for (let j = 0; j < 2; j++) t.push(t[a * 2 + j] + (t[b * 2 + j] - t[a * 2 + j]) * u); E.set(k, n); return n; };
  for (let i = 0; i < I.length; i += 3) { const T = [I[i], I[i + 1], I[i + 2]], S = T.map((q) => F(q) > 0), n = S.filter(Boolean).length; if (n === 3) { si.push(...T); continue; } if (!n) { no.push(...T); continue; } const k = S.findIndex((q) => q === (n === 1)), a = T[k], b = T[(k + 1) % 3], c = T[(k + 2) % 3], ab = medio(a, b), ac = medio(a, c), [solo, par] = n === 1 ? [si, no] : [no, si]; solo.push(a, ab, ac); par.push(ab, b, c, ab, c, ac); }
  return [si, no];
}
/** Separa las dos defensas de un nivel de detalle. */
export function separa(m, I, c, l) { const o = {}; let R = [...I]; for (const [k, s] of [['del', 1], ['tra', -1]]) { const [f, g] = dentro(c[k], s, l), [a, r1] = parte(m, R, f), [b, r2] = parte(m, a, g); o[k] = b; R = [...r1, ...r2]; } o.cuerpo = R; return o; }
