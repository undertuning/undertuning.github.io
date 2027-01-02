/** Fibra de carbono trazada sobre la posición de la lámina: no gasta texturas y se ve nítida de cerca. */
export const dentroFibra = /* glsl */ `
uniform vec4 uCar, uTej, uTec, uCaj, uEsp; uniform vec2 uCoA[8], uCoB[8]; uniform float uTodo;
/* cuánto de este punto va en fibra */
float zonaFibra(vec3 p, float ny){ float ax = abs(p.x), z = 0.0, f = fwidth(ax) + 0.001, g = fwidth(p.z) + 0.001; vec2 q = vec2(ax, p.z);
  if (uCar.x > 0.5) z = max(z, dentro(min(poli(q, uCoA), poli(q, uCoB)), 0.0) * step(0.22, ny));
  if (uCar.y > 0.5) z = max(z, smoothstep(uTec.x - g, uTec.x + g, p.z) * (1.0 - smoothstep(uTec.y - g, uTec.y + g, p.z)) * (1.0 - smoothstep(uTec.z - f, uTec.z + f, ax)) * step(uTec.w, p.y));
  if (uCar.z > 0.5) { float en = smoothstep(uCaj.x - g, uCaj.x + g, p.z) * (1.0 - smoothstep(uCaj.y - g, uCaj.y + g, p.z)); z = max(z, en * max(step(0.25, ny) * step(uTec.w * 0.74, p.y) * (1.0 - smoothstep(uCaj.z - f, uCaj.z + f, ax)), step(uCaj.w, p.y))); }
  if (uCar.w > 0.5) z = max(z, step(uEsp.x, ax) * step(uEsp.y, p.y) * step(uEsp.z, p.z) * step(p.z, uEsp.w));
  return z; }
float azar2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 fibra(vec3 p, vec3 n, vec3 V, vec3 pint){ vec3 a = abs(n); vec2 u; vec3 ex, ey; if (a.y >= max(a.x, a.z) * 0.75) { u = p.xz; ex = vec3(1, 0, 0); ey = vec3(0, 0, 1); } else if (a.x > a.z) { u = p.zy; ex = vec3(0, 0, 1); ey = vec3(0, 1, 0); } else { u = p.xy; ex = vec3(1, 0, 0); ey = vec3(0, 1, 0); }
  vec3 hilo = uTej.w > 1.5 ? pint * 0.34 + 0.004 : uTej.rgb; float vx = dot(V, ex), vy = dot(V, ey);
  if (uTej.w > 0.5 && uTej.w < 1.5) { // forjado: hojuelas al azar, cada una con su propio brillo
    vec2 s = u * 21.0, c = floor(s); float d = 9.0, h = 0.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 o = c + vec2(float(i), float(j)); float r = azar2(o), t = r * 6.283; vec2 k = s - o - 0.5 - 0.42 * vec2(cos(r * 40.0), sin(r * 71.0)); k = vec2(k.x * cos(t) + k.y * sin(t), (k.y * cos(t) - k.x * sin(t)) * 2.1); float e = max(abs(k.x), abs(k.y)) + r * 0.25; if (e < d) { d = e; h = r; } }
    float b = pow(abs(cos(h * 6.283 + vx * 3.0 + vy * 2.0)), 2.0); return hilo * (0.35 + 1.1 * h) + vec3(0.1, 0.105, 0.115) * b * (0.35 + 0.65 * h); }
  vec2 s = u * 62.0, c = floor(s), f = fract(s); float px = max(fwidth(s.x), fwidth(s.y)), lej = smoothstep(0.18, 0.6, px), urd = step(mod(c.x + c.y, 4.0), 1.5); // sarga 2x2
  float tr = mix(f.x, f.y, urd), lomo = 1.0 - pow(abs(tr - 0.5) * 2.0, 2.0) * 0.55, br = mix(1.0 - 0.75 * abs(vy), 1.0 - 0.75 * abs(vx), urd); br *= br;
  if (uTej.w < 0.5) hilo = mix(vec3(0.011, 0.012, 0.015), hilo, urd); // el hilo de color va en un solo sentido, sobre negro
  float fino = 0.9 + 0.2 * sin(tr * 25.0); vec3 A = hilo * 0.55 + (hilo * 1.5 + vec3(0.05, 0.052, 0.058)) * br * lomo * fino, B = hilo * 0.9 + vec3(0.02); return mix(A, B, lej); }`;
