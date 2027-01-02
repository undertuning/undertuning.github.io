import {
  AdditiveBlending, Color, DoubleSide, FrontSide, GLSL3, MeshBasicMaterial, ShaderMaterial, Texture, Vector3, Vector4,
} from 'three';
import { glowTexture, groundTexture, worldTextures } from './textures';

/** Ambiente compartido (niebla direccional: más cálida hacia el sol). Colores en sRGB directo. */
export const env = {
  uFogA: { value: new Vector3(0.45, 0.28, 0.45) },
  uFogB: { value: new Vector3(1, 0.7, 0.4) },
  uFog: { value: new Vector3(60, 420, 1) }, // inicio, fin, máximo
  uSun: { value: new Vector3(0, 0.05, 1) },
  uTime: { value: 0 },
  uLunaD: { value: new Vector3(-0.4, 0.55, 0.62).normalize() }, uLunaC: { value: new Vector3() }, uAmb: { value: new Vector3() }, uAmbU: { value: new Vector3() }, uLluvia: { value: 0 }, uNoche: { value: 1 }, uVidA: { value: new Vector3(0.34, 0.17, 0.4) }, uVidB: { value: new Vector3(0.09, 0.11, 0.3) }, // luz de luna: de dónde viene y su color; luz que se suma a todo y qué tanto llueve
  uLuz: { value: new Vector4(0, -99, 0, 1) }, uLuzC: { value: new Vector3() }, // la lumbre: posición, alcance y color
};
/** Una sola luz de fuego en escena: la del escape, la del motor en llamas o la de una explosión; gana la más fuerte. */
export const lumbre = {
  fuerza: 0, limpia() { this.fuerza = 0; env.uLuzC.value.set(0, 0, 0); env.uLuz.value.y = -99; },
  suma(x: number, y: number, z: number, alcance: number, r: number, g: number, b: number) { const f = (r + g + b) * alcance; if (f <= this.fuerza) return; this.fuerza = f; env.uLuz.value.set(x, y, z, alcance); env.uLuzC.value.set(r, g, b); },
};
export const LUMBRE_GLSL = /* glsl */ `uniform vec4 uLuz; uniform vec3 uLuzC; vec3 lumbre(vec3 w){ vec3 d = w - uLuz.xyz; float q = max(0.0, 1.0 - dot(d, d) / (uLuz.w * uLuz.w)); return uLuzC * q * q * q; }`;

export const FOG_GLSL = /* glsl */ `
uniform vec3 uFogA, uFogB, uFog, uSun;
vec3 fogged(vec3 col, vec3 w){
  vec3 d = w - cameraPosition; float l = length(d); d /= l;
  float s = pow(max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)), 0.0), 9.0);
  float f = smoothstep(uFog.x, uFog.y, l) * uFog.z;
  return mix(col, mix(uFogA, uFogB, s), f);
}`;

/** Trazo del puente en una textura: el vértice lo lee para doblar un módulo recto. aK = primera muestra del módulo. */
export const trazo = { uPath: { value: null as Texture | null } };
export const TRAZO_W = 128;
const DOBLA = /* glsl */ `in float aK; uniform highp sampler2D uPath;
  vec4 tr(int i){ return texelFetch(uPath, ivec2(i % ${TRAZO_W}, i / ${TRAZO_W}), 0); }
  vec4 dobla(vec3 p){ float q = aK + p.z * 0.25, i = floor(q); vec4 m = mix(tr(int(i)), tr(int(i) + 1), q - i); return vec4(m.x + p.x * cos(m.w), m.y + p.y, m.z - p.x * sin(m.w), 1.0); }`;

let cache: {
  tex: ReturnType<typeof worldTextures>; ground: Texture; glow: Record<string, Texture>;
} | null = null;
export const assets = () => (cache ??= {
  tex: worldTextures(512), ground: groundTexture(512),
  glow: { round: glowTexture('round'), cone: glowTexture('cone'), under: glowTexture('under'), beam: glowTexture('beam'), shadow: glowTexture('shadow'), pisa: glowTexture('pisa') },
});

/** Material único del escenario: luz horneada en color × textura en capas. */
export function worldMaterial(mirror = false, dim = 1, dobla = false): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { ...env, ...trazo, uTex: { value: assets().tex }, uDim: { value: dim } },
    side: mirror ? DoubleSide : FrontSide,
    vertexShader: /* glsl */ `
      in vec3 color; in vec4 uvl; out vec3 vC; out vec3 vUv; out vec3 vW; ${dobla ? DOBLA : ''}
      void main(){
        vC = color; vUv = uvl.xyz; vec4 w = ${dobla ? 'dobla(position)' : 'modelMatrix * vec4(position, 1.0)'};
        ${mirror ? 'w.y = min(2.0 * uvl.w - w.y, uvl.w) - 0.05;' : ''}
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      in vec3 vC; in vec3 vUv; in vec3 vW; out vec4 o; uniform sampler2DArray uTex; uniform float uDim; uniform vec3 uAmb;
      ${FOG_GLSL}${LUMBRE_GLSL}
      void main(){
        vec3 c = vC;
        if (vUv.z < 8.5) c += uAmb * (0.25 + 1.5 * vC);
        if (vUv.z < 14.5) {
          vec4 t = texture(uTex, vUv);
          if (t.a < 0.38) discard;
          c *= t.rgb * 1.22;
        }
        ${mirror ? '' : 'c += (c * 1.5 + 0.1) * lumbre(vW);'}
        o = vec4(fogged(c, vW) * uDim, 1.0);
      }`,
  });
}

/**
 * Asfalto. uv = metros. En la ciudad es semitransparente: debajo se dibuja el
 * escenario espejado, así los charcos reflejan el neón de verdad sin otra pasada.
 */
export function groundMaterial(o: { wet?: boolean; lines?: 'bridge' | 'none'; tint?: number } = {}): ShaderMaterial {
  const m = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { ...env, ...trazo, uTex: { value: assets().ground }, uWet: { value: o.wet ? 1 : 0 }, uTint: { value: new Color(o.tint ?? 0xffffff).convertLinearToSRGB() } },
    transparent: !!o.wet,
    vertexShader: /* glsl */ `
      in vec3 color; in vec4 uvl; out vec3 vC; out vec4 vUv; out vec3 vW; ${o.lines === 'bridge' ? DOBLA : ''}
      void main(){ vC = color; vUv = uvl; vec4 w = ${o.lines === 'bridge' ? 'dobla(position)' : 'modelMatrix * vec4(position,1.0)'}; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      in vec3 vC; in vec4 vUv; in vec3 vW; out vec4 o; uniform sampler2D uTex; uniform float uWet, uLluvia, uTime; uniform vec3 uTint, uAmb, uLunaC;
      ${FOG_GLSL}${LUMBRE_GLSL}
      float line(float x, float w){ float f = fwidth(x); return 1.0 - smoothstep(w - f, w + f, abs(x)); }
      void main(){
        vec3 T = texture(uTex, vW.xz / 21.0).rgb;
        float g = texture(uTex, vW.zx / 6.3).g;
        float g2 = texture(uTex, vW.xz / 1.9).g;
        vec3 c = (vC + uAmb * 0.8) * uTint * (0.40 + 0.42 * T.g + 0.36 * g + 0.46 * g2);
        c *= 1.0 - 0.42 * T.b;
        ${o.lines === 'bridge' ? /* glsl */ `
        // uv.x = distancia lateral d, uv.y = avance s
        float d = vUv.x, s = vUv.y, a = abs(d);
        float lane = (a - 2.0) / 3.6, near = fract(lane + 0.5) - 0.5;
        float tracks = exp(-pow((abs(fract(lane) - 0.5) - 0.24) * 9.0, 2.0));
        c *= 1.0 - 0.16 * tracks * (0.5 + 0.5 * T.g) * step(2.0, a) * step(a, 16.4);
        float wear = 0.72 + 0.4 * g;
        float dash = step(fract(s / 12.0), 0.36) * step(2.5, a) * step(a, 15.8);
        float mk = line(near * 3.6, 0.11) * dash;
        mk = max(mk, line(a - 1.95, 0.1)); mk = max(mk, line(a - 16.45, 0.12));
        c = mix(c, vec3(0.93, 0.83, 0.80) * (0.55 + 0.6 * vC.r), clamp(mk * wear, 0.0, 1.0) * 0.85);
        vec3 V = normalize(vW - cameraPosition); float gl = pow(max(dot(normalize(V.xz), normalize(uSun.xz)), 0.0), 14.0);
        float gz = pow(1.0 - abs(V.y), 7.0);
        c += vec3(1.0, 0.56, 0.26) * gl * gz * 0.55 * (0.55 + 0.6 * g);` : ''}
        ${o.wet ? /* glsl */ `
        // uv = (lateral, avance, tipo): tipo 1 = calle con raya central, 0 = liso
        if (vUv.z > 1.5) { // doble sentido: doble amarilla al centro y rayas entre carriles
          float am = line(abs(vUv.x) - 0.2, 0.07), mk = line(abs(vUv.x) - 4.15, 0.07) * step(fract(vUv.y / 9.0), 0.4); mk = max(mk, line(abs(vUv.x) - vUv.w, 0.07));
          c = mix(c, vec3(0.80, 0.77, 0.80) * (0.35 + 1.1 * vC), mk * (0.5 + 0.6 * g) * 0.8); c = mix(c, vec3(1.0, 0.62, 0.16) * (0.4 + 1.1 * vC), am * (0.6 + 0.5 * g) * 0.9);
        } else if (vUv.z > 0.5) {
          float mk = line(vUv.x, 0.09) * step(fract(vUv.y / 9.0), 0.4);
          mk = max(mk, line(abs(vUv.x) - vUv.w, 0.07));
          c = mix(c, vec3(0.80, 0.77, 0.80) * (0.35 + 1.1 * vC), mk * (0.5 + 0.6 * g) * 0.8);
        }
        vec3 lu = lumbre(vW); c += (c * 2.6 + 0.16 * (0.4 + g2)) * lu;
        float p = smoothstep(0.32 - 0.16 * uLluvia, 0.62 - 0.24 * uLluvia, T.r + (g - 0.5) * 0.25);
        vec3 V = normalize(vW - cameraPosition); float fr = pow(1.0 - abs(V.y), 3.0);
        c *= 1.0 - 0.5 * p; c += vC * vC * smoothstep(0.56, 0.72, g2) * (1.0 - p) * fr * 0.9;
        float lm = length(vW.xz - cameraPosition.xz); vec3 R = reflect(V, normalize(vec3((g2 - 0.5) * 0.10 * (1.0 - 0.7 * p) + sin(vW.z * 1.7 + uTime * 1.1) * 0.012, 1.0, (g - 0.5) * 0.09 * (1.0 - 0.7 * p)))); // la luna deja su estela en lo mojado
        float es = max(dot(R, normalize(uSun)), 0.0); c += uLunaC * (pow(es, 260.0) * (1.2 + 4.5 * p) + pow(es, 26.0) * (0.25 + 0.5 * p)) * smoothstep(1.0, 9.0, lm);
        if (uLluvia > 0.0 && lm < 26.0) { float an = 0.0; for (int k = 0; k < 2; k++) { vec2 q = vW.xz * (1.25 + float(k) * 0.8) + float(k) * 7.3, id = floor(q), f = fract(q) - 0.5; float h1 = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5), h2 = fract(h1 * 91.7), tt = fract(uTime * 1.5 + h1); f -= (vec2(h1, h2) - 0.5) * 0.45; an += (1.0 - tt) * smoothstep(0.045, 0.0, abs(length(f) - tt * 0.3)); } c += vec3(0.30, 0.31, 0.46) * an * (0.25 + 0.75 * p) * (1.0 - smoothstep(12.0, 26.0, lm)) * (0.35 + vC.r + vC.b); }
        float a = mix(0.955 - 0.2 * fr * (0.5 + g), 0.8 - 0.56 * fr, p); a -= 0.12 * uLluvia * fr * (1.0 - p); a = max(a, min(1.0, max(lu.r, max(lu.g, lu.b)) * 1.2));
        o = vec4(fogged(c, vW), a);` : 'c += (c * 1.3 + 0.12) * lumbre(vW); o = vec4(fogged(c, vW), 1.0);'}
      }`,
  });
  return m;
}

export const glowMaterial = (tex: string, opacity = 1) => new MeshBasicMaterial({
  map: assets().glow[tex], blending: AdditiveBlending, transparent: true, depthWrite: false, opacity, fog: false, side: DoubleSide,
});

/** Halos y conos de luz horneados en una sola malla aditiva por zona. */
export function haloMaterial(tex = 'round', dobla = false): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...env, ...trazo, uTex: { value: assets().glow[tex] } },
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `in vec3 color; in vec4 uvl; out vec3 vC; out vec2 vUv; out vec3 vW; ${dobla ? DOBLA : ''}
      void main(){ vC=color; vUv=uvl.xy; vec4 w=${dobla ? 'dobla(position)' : 'vec4(position,1.0)'};
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      ${dobla ? '' : 'w=modelMatrix*w;'} vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `in vec3 vC; in vec2 vUv; in vec3 vW; out vec4 o; uniform sampler2D uTex; uniform vec3 uFog;
      void main(){ float a = texture(uTex, vUv).a; float l = distance(vW, cameraPosition);
        o = vec4(vC * a * (1.0 - smoothstep(uFog.x, uFog.y, l) * uFog.z) * smoothstep(1.0, 6.0, l), 1.0); }`,
  });
}

/**
 * Piso de las pistas por tramos: uv.x = distancia al centro, uv.y = avance, uv.z = qué es (2 bulevar, 3 carretera de montaña, 4 arena,
 * 5 concreto de estacionamiento, 6 banqueta) y uv.w = medio ancho de rodada, o qué tan mojada está la arena.
 */
export function pisoTrazo(): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...env, uTex: { value: assets().ground } },
    vertexShader: 'in vec3 color; in vec4 uvl; out vec3 vC, vW; out vec4 vU; void main(){ vC = color; vU = uvl; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      in vec3 vC, vW; in vec4 vU; out vec4 o; uniform sampler2D uTex; uniform float uTime, uNoche; uniform vec3 uLunaC; ${FOG_GLSL}${LUMBRE_GLSL}
      float line(float x, float w){ float f = fwidth(x); return 1.0 - smoothstep(w - f, w + f, abs(x)); }
      void main(){
        vec3 T = texture(uTex, vW.xz / 21.0).rgb; float g = texture(uTex, vW.zx / 6.3).g, g2 = texture(uTex, vW.xz / 1.9).g, a = abs(vU.x), k = vU.z; vec3 V = normalize(vW - cameraPosition), c; float fr = pow(1.0 - abs(V.y), 3.0), es = max(dot(reflect(V, normalize(vec3((g2 - 0.5) * 0.3, 1.0, (g - 0.5) * 0.3))), normalize(uSun)), 0.0);
        if (k < 3.5) { // asfalto
          c = vC * (0.42 + 0.4 * T.g + 0.34 * g + 0.44 * g2) * (1.0 - 0.34 * T.b); c *= 1.0 - 0.12 * exp(-pow((a - 1.5) * 1.6, 2.0)) * (0.5 + 0.5 * T.g); float wear = 0.62 + 0.5 * g; vec3 B = vec3(0.95, 0.93, 0.90) * (0.2 + 0.95 * vC), A = vec3(1.0, 0.68, 0.16) * (0.25 + 1.0 * vC);
          if (k < 2.5) { float mk = max(line(a - 4.15, 0.07) * step(fract(vU.y / 9.0), 0.4), line(a - vU.w + 0.35, 0.07)); c = mix(c, B, mk * wear * 0.85); c = mix(c, A, line(a - 0.2, 0.07) * wear * 0.95); }
          else { c = mix(c, B, max(line(vU.x, 0.07) * step(fract(vU.y / 12.0), 0.35), line(a - vU.w + 0.45, 0.09)) * wear * 0.9); }
          c += uLunaC * pow(es, 30.0) * 0.5 * fr;
        } else if (k < 4.5) { // arena: surcos de llanta, ondas del viento y orilla mojada
          float on = sin(vU.y * 2.6 + sin(vU.x * 0.7) * 1.6 + g * 3.0), ro = exp(-pow((a - 2.4) * 1.3, 2.0)) + 0.7 * exp(-pow((a - 5.6) * 1.2, 2.0)); c = vC * (0.8 + 0.16 * T.g + 0.2 * g + 0.2 * g2 + 0.035 * on * (1.0 - vU.w)); c *= 1.0 - 0.15 * ro * (0.5 + 0.5 * g) * (1.0 - vU.w); c *= 1.0 - 0.1 * ro * step(0.6, fract(vU.y * 2.2 + floor(a))) * (1.0 - vU.w);
          c = mix(c, c * vec3(0.52, 0.50, 0.55), vU.w); c += uLunaC * (pow(es, 60.0) * 1.3 + pow(es, 8.0) * 0.25) * vU.w;
        } else if (k < 5.5) { // concreto pulido
          c = vC * (0.74 + 0.16 * T.g + 0.16 * g + 0.12 * g2); c *= 1.0 - 0.24 * max(line(fract(vU.y / 5.0) - 0.5, 0.012), 0.0); c *= 1.0 - 0.3 * smoothstep(0.55, 0.8, T.b); c = mix(c, vec3(1.0, 0.74, 0.16) * (0.2 + vC), line(a - vU.w + 0.3, 0.08) * (0.6 + 0.4 * g)); vec2 q = vec2(vU.x, fract(vU.y / 16.0) * 16.0 - 5.0); float fl = step(abs(q.x), 0.16) * step(0.0, q.y) * step(q.y, 2.2) + step(abs(q.x), (4.0 - q.y) * 0.32) * step(2.2, q.y) * step(q.y, 4.0); c = mix(c, vec3(0.95) * (0.2 + vC), min(1.0, fl) * (0.55 + 0.4 * g)); c += vC * fr * 0.55 * g2;
        } else c = vC * (0.72 + 0.16 * T.g + 0.2 * g2) * (1.0 - 0.3 * max(line(fract(vU.y / 2.0) - 0.5, 0.01), line(fract(vU.x / 2.0) - 0.5, 0.01)));
        c += (c * 1.4 + 0.12) * lumbre(vW); o = vec4(fogged(c, vW), 1.0);
      }`,
  });
}
/** Lámina de agua que sube y baja por la arena, con su espuma. uv.x = metros desde el borde seco, uv.y = avance. */
export function olaMaterial(mar: [number, number, number], espuma: [number, number, number]): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...env, uMar: { value: new Vector3(...mar) }, uEsp: { value: new Vector3(...espuma) }, uTex: { value: assets().ground } },
    vertexShader: 'in vec4 uvl; out vec3 vW; out vec2 vU; void main(){ vU = uvl.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      in vec3 vW; in vec2 vU; out vec4 o; uniform float uTime; uniform vec3 uMar, uEsp, uLunaC; uniform sampler2D uTex; ${FOG_GLSL}
      void main(){
        float n = texture(uTex, vW.xz / 17.0).g, m = texture(uTex, vW.zx / 5.0 + uTime * 0.02).g, s = vU.y; float f = uTime * 0.62 + sin(s * 0.021) * 2.2 + n * 1.3, lam = 0.5 + 0.5 * sin(f), b = 2.0 + 6.5 * (1.0 - lam) + 1.6 * sin(s * 0.11 + uTime * 0.3) + n * 1.6;
        float d = vU.x - b, dentro = smoothstep(0.0, 0.35, d), esp = exp(-abs(d) * (sin(f + 1.57) > 0.0 ? 1.1 : 2.2)) * smoothstep(0.25, 0.6, m + 0.25), ola = 0.0; for (int i = 0; i < 3; i++) { float q = fract(uTime * 0.075 + float(i) / 3.0 + n * 0.1 + sin(s * 0.013 + float(i)) * 0.07), x = 46.0 - 36.0 * q, w = 0.5 + 1.6 * q; ola += smoothstep(w, 0.0, abs(vU.x - x - sin(s * 0.06 + float(i) * 2.0) * 1.6)) * smoothstep(0.0, 0.25, q) * smoothstep(1.0, 0.86, q) * (0.45 + 0.55 * smoothstep(0.35, 0.6, m)); }
        vec3 V = normalize(vW - cameraPosition); float fr = pow(1.0 - abs(V.y), 3.0); vec3 c = mix(uMar * 1.35, uMar, smoothstep(0.0, 16.0, d)) + uLunaC * pow(max(dot(reflect(V, normalize(vec3((m - 0.5) * 0.25, 1.0, (n - 0.5) * 0.25))), normalize(uSun)), 0.0), 40.0) * 0.9; float a = dentro * mix(0.42, 0.94, smoothstep(0.0, 9.0, d)) * (0.8 + 0.2 * fr), e = min(1.0, esp * 0.9 + ola * step(0.5, d)); c = mix(c, uEsp, e); a = max(a, e * 0.92); a = max(a, smoothstep(-5.0, 0.0, d) * (1.0 - dentro) * 0.16);
        o = vec4(fogged(c, vW), a * smoothstep(60.0, 50.0, vU.x));
      }`,
  });
}
