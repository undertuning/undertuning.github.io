import { Color, DoubleSide, FrontSide, Material, MeshLambertMaterial, MeshStandardMaterial, Texture, Vector3, Vector2, Vector4 } from 'three';
import { env } from '../game/materials';
import { LUCES_GLSL } from './luces';
import { FIBRA_GLSL, type FibraUniforms } from './fibra';

export interface CarUniforms {
  uPaint: { value: Color }; uVinylCol: { value: Color }; uRim: { value: Color }; uNeon: { value: Color }; uFlip: { value: Color }; /** Franja de la llanta: color y si va; centro y medio ancho en la cara (0 rin, 1 piso). */ uCara: { value: Vector4 }; uCaraG: { value: Vector3 };
  uVinyl: { value: number }; /** Ruedas ponchadas: izquierda y derecha de adelante, izquierda y derecha de atrás. */ uPon: { value: Vector4 }; uPaintKind: { value: Vector3 }; // metal, rugosidad, perla
}

const VINYL = /* glsl */ `
float vinylMask(vec3 p, int k){
  float a = abs(p.x); float r = 0.0; float f = fwidth(p.z) + 0.004;
  if (k == 1) { r = smoothstep(0.075-f,0.075,a) * (1.0-smoothstep(0.235,0.235+f,a)); }
  else if (k == 2) { float t = p.z + p.y * 1.15; float s = smoothstep(0.62-f,0.62,t)*(1.0-smoothstep(0.98,0.98+f,t)); s += smoothstep(1.08-f,1.08,t)*(1.0-smoothstep(1.16,1.16+f,t)); s += smoothstep(0.44-f,0.44,t)*(1.0-smoothstep(0.52,0.52+f,t)); r = s; }
  else if (k == 3) { float t = clamp((-p.z + 0.25 + (p.y - 0.6) * 0.9) / 1.7, 0.0, 1.0); r = t; }
  else if (k == 4) { vec2 q = vec2(p.z, p.y + a * 0.75) * 4.2; vec2 c = floor(q); vec2 e = fract(q); float s = step(e.x, e.y); float h = fract(sin(dot(c + s * 17.0, vec2(12.98, 78.23))) * 43758.5); r = step(0.62 - 0.35 * smoothstep(0.6, -1.9, p.z), h); }
  else if (k == 5) { float z = abs(fract(p.z * 1.05) - 0.5) * 2.0; float c = 0.50 + (z - 0.5) * 0.24 + p.z * -0.05; float w = 0.055 + 0.03 * smoothstep(1.5, -1.8, p.z); r = (1.0 - smoothstep(w, w + 0.006, abs(p.y - c))) * step(0.62, a); }
  else if (k == 6) { r = 1.0 - smoothstep(0.56, 0.56 + 0.008, p.y - 0.06 * p.z); }
  return clamp(r, 0.0, 1.0);
}`;

const RAYON = /* glsl */ `
float rayon(vec3 p, float d){ vec2 sc = vec2((p.z + p.x) * 5.0 + p.y * 3.1, (p.y - p.z * 0.16 + p.x * 0.22) * 58.0);
  vec2 sd = floor(vec2(sc.x + fract(sin(floor(sc.y) * 91.7) * 437.5) * 3.0, sc.y)); return step(1.0 - d * 0.34, fract(sin(dot(sd, vec2(12.98, 78.23))) * 43758.5)); }
// reflejo de cielo y paneles sin textura de entorno: lo usan los coches rivales y el modo ligero
vec3 brillo(vec3 V, vec3 N){ vec3 R = reflect(-V, N); float fr = 0.06 + 0.5 * pow(1.0 - max(dot(V, N), 0.0), 3.0); float up = smoothstep(-0.1, 0.7, R.y); return (mix(uSuelo, uCielo, up) + uCielo * smoothstep(0.72, 0.86, R.y) * 0.9) * fr; }`;
export const reflejo = { uCielo: { value: new Color(0.35, 0.3, 0.55) }, uSuelo: { value: new Color(0.06, 0.04, 0.08) }, uLuz: env.uLuz, uLuzC: env.uLuzC };
/** Luz del fuego sobre la lámina, en el marco de la cámara. Va antes de <opaque_fragment>. */
export const LUMBRE_COCHE = /* glsl */ `{ vec3 l = (viewMatrix * vec4(uLuz.xyz, 1.0)).xyz + vViewPosition; float d = length(l), q = max(0.0, 1.0 - d * d / (uLuz.w * uLuz.w)), nl = max(0.0, dot(normal, l / max(d, 0.01))) * 0.85 + 0.08; vec3 C = uLuzC * uLuzC; outgoingLight += (diffuseColor.rgb * 2.4 + 0.05) * C * q * q * nl; }`;

export interface ModeloUniforms extends FibraUniforms { uMapa: { value: Texture | null }; uMasc: { value: Texture | null }; uFabrica: { value: number }; uLumRef: { value: number }; uVidrio: { value: Vector4 }; uFoco: { value: Vector4 }; uLuzD: { value: Color }; uLuzT: { value: Color }; uFreno: { value: number }; /** Focos medidos: cajas, contornos y desde dónde cuentan. */ uFA: { value: Vector4 }; uFB: { value: Vector4 }; uFT: { value: Vector4 }; uFZ: { value: Vector4 }; /** Tira que une las calaveras. */ uBarra: { value: Vector4 }; /** Mica ahumada: adelante y atrás, de 0 a 1. */ uHumo: { value: Vector2 }; /** Franjas de serie: medidas adelante y atrás, y [tono, z del cambio, 0, encendido]. */ uFranjaD: { value: Vector4 }; uFranjaT: { value: Vector4 }; uFranjaC: { value: Vector4 }; uPD: { value: Vector2[] }; uPT: { value: Vector2[] }; /** Rin de fábrica: x = pintado, y = luz media del metal, z = metal gris, w = letras blancas. */ uRin: { value: Vector4 } }

/** Franja de color o letras en la cara de la llanta. vMk.w va de 1 en el rin a 2 en el piso. */
const FRANJA = (letras: string) => `if (vLoc.x > 0.02 && vMk.w < 1.985) { float sw = vMk.w - 1.0, fw = fwidth(sw) + 0.01; vec3 tono = mix(vec3(0.74), uCara.rgb, uCara.a); if (${letras}) { float l = fract(atan(vLoc.z, vLoc.y) * 0.4775 + 0.5), b = smoothstep(0.46, 0.5, sw) * (1.0 - smoothstep(0.78, 0.82, sw)); diffuseColor.rgb = mix(diffuseColor.rgb, tono, b * step(l, 0.42) * step(0.24, fract(l * 19.0))); } else if (uCara.a > 0.5) { float b = 1.0 - smoothstep(uCaraG.y - fw, uCaraG.y + fw, abs(sw - uCaraG.x)); diffuseColor.rgb = mix(diffuseColor.rgb, tono, b); } }`;
/**
 * Dibujo de la llanta, trazado sobre su posición: piso de semislick (dos canales al centro y ranuras en V que miran al frente),
 * hombro con muescas y costado con costillas finas y un aro. `hul` es cuánto de este punto es hule.
 */
const LLANTA = (hul: string) => /* glsl */ `{ float hu = ${hul}, rl = length(vLoc.yz), ax = abs(vLoc.x), gi = atan(vLoc.y, vLoc.z) * 0.1591549, pz = length(fwidth(vLoc.yz)) / (6.2832 * max(rl, 0.05)) + 1e-5, px = fwidth(ax) + 1e-5;
  float piso = smoothstep(1.9, 1.97, vMk.w), t = gi * 34.0 - ax * 7.5, c = fract(t), par = mod(floor(t), 2.0), fw = pz * 34.0 + px * 7.5, ve = clamp(1.25 - fw * 2.2, 0.0, 1.0);
  float desde = mix(0.03, 0.058, par), v1 = (1.0 - smoothstep(0.11 - fw, 0.11 + fw, abs(c - 0.5))) * smoothstep(desde - px, desde + px, ax), ca = 1.0 - smoothstep(0.0042 - px, 0.0042 + px, abs(ax - 0.022)); float canal = max(v1 * ve, ca);
  float filo = (1.0 - smoothstep(0.05, 0.05 + fw + 0.03, abs(abs(c - 0.5) - 0.16))) * smoothstep(desde, desde + 0.008, ax) * ve, uso = 0.5 + 0.5 * sin(gi * 400.0 + ax * 90.0);
  vec3 P0 = vec3(0.05, 0.05, 0.054) * (0.92 + 0.16 * uso * ve) + 0.05 * filo * (1.0 - canal); P0 = mix(P0, vec3(0.006), canal);
  float w = vMk.w, k = fract(gi * 120.0), vc2 = clamp(1.2 - pz * 260.0, 0.0, 1.0), cost = (1.0 - smoothstep(0.28, 0.42, abs(k - 0.5))) * smoothstep(1.36, 1.4, w) * (1.0 - smoothstep(1.5, 1.54, w)) * vc2, mue = (1.0 - smoothstep(0.12 - fw, 0.12 + fw, abs(c - 0.5))) * smoothstep(1.8, 1.86, w) * ve, an = 1.0 - smoothstep(0.012, 0.03, abs(w - 1.6));
  vec3 C0 = diffuseColor.rgb * (1.0 + 0.55 * cost + 0.7 * an); C0 = mix(C0, vec3(0.007), mue); diffuseColor.rgb = mix(diffuseColor.rgb, mix(C0, P0, piso), hu); }`;
/**
 * Un solo material por coche: pintura, vinil, fibra, rines, metal y rayones.
 * ligero = Lambert con reflejo simulado (rivales y teléfonos modestos); mu = coche con textura propia.
 */
export function carMaterial(u: CarUniforms, ligero = false, mu?: ModeloUniforms, rueda = false): Material {
  const suave = rueda && !mu, side = mu || suave ? FrontSide : DoubleSide; // los rines traen sus normales: curvas lisas y filos marcados
  const m = ligero ? new MeshLambertMaterial({ vertexColors: !mu, flatShading: !suave, side }) : new MeshStandardMaterial({ vertexColors: !mu, flatShading: !suave, side, metalness: 0.4, roughness: 0.4 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, reflejo, mu ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 uvl; varying vec4 vMk; varying vec3 vLoc; varying float vAlt;' + (mu ? ' varying vec3 vVista;' : '') + (rueda ? ' uniform vec4 uPon; varying float vPon;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (rueda ? 'vPon = 0.0;\n#ifdef USE_INSTANCING\n{ vec3 cw = instanceMatrix[3].xyz; vPon = cw.z > 0.0 ? (cw.x > 0.0 ? uPon.x : uPon.y) : (cw.x > 0.0 ? uPon.z : uPon.w); }\n#endif\n' : '') + (mu ? 'vVista = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position; ' : '') + 'vMk = uvl; vLoc = position; vAlt = position.y;\n#ifdef USE_INSTANCING\nvAlt = (instanceMatrix * vec4(position, 1.0)).y;\n#endif');
    const color = mu ? /* glsl */ `
        vec3 tx = texture2D(uMapa, vMk.xy).rgb, mk = smoothstep(0.3, 0.62, texture2D(uMasc, vMk.xy).rgb) * vMk.z; gP = mk.r; gV = mk.b; gScr = 0.0; float lm = dot(tx, vec3(0.3, 0.59, 0.11)), lr = lm / uLumRef; gR = 0.0;
        vec3 pc = mix(uPaint * clamp(mix(1.0, lr, 0.65), 0.35, 1.5), tx, uFabrica); pc = mix(pc, uVinylCol * clamp(lr, 0.5, 1.2), vinylMask(vLoc, uVinyl)); diffuseColor.rgb = mix(tx, pc, gP);
        if (uFranjaC.w > 0.5) { vec4 fj = vLoc.z < uFranjaC.y ? uFranjaT : uFranjaD; float ax = abs(vLoc.x), fw = fwidth(vLoc.x) * 0.7 + 0.0006; float f = smoothstep(fj.x - fw, fj.x + fw, ax) * (1.0 - smoothstep(fj.y - fw, fj.y + fw, ax)) + smoothstep(fj.z - fw, fj.z + fw, ax) * (1.0 - smoothstep(fj.w - fw, fj.w + fw, ax)); f *= mk.g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(uFranjaC.x), f); } // franjas de serie, trazadas sobre la posición
        diffuseColor.rgb = mix(diffuseColor.rgb, uVidrio.rgb, gV * uVidrio.a); gC = 0.0;
        if (vMk.z > 0.5 && uCar.x + uCar.y + uCar.z + uCar.w + uTodo > 0.5) { vec3 nb = normalize(cross(dFdx(vLoc), dFdy(vLoc))); gC = (uTodo > 0.5 ? gP : zonaFibra(vLoc, abs(nb.y))) * (1.0 - step(0.3, gV)); if (gC > 0.01) { diffuseColor.rgb = mix(diffuseColor.rgb, fibra(vLoc, nb, normalize(vVista), uPaint), gC); gP = max(gP, gC); } }
        float lado = vLoc.x > 0.0 ? 1.0 : 0.0; float vivo = vLoc.z > 0.0 ? mix(uFoco.y, uFoco.x, lado) : mix(uFoco.w, uFoco.z, lado); gLuz = vec3(0.0); gL = 0.0;
        if (vMk.z > 0.5 && (vLoc.z > uFZ.x - 0.01 || vLoc.z < uFZ.y + 0.01)) { // focos: contorno exacto, empaque, pared y fondo hundido; la mica va al ras de la carrocería
          float ax = abs(vLoc.x), sg = vLoc.x < 0.0 ? -1.0 : 1.0; bool del = vLoc.z > 0.0, red = del && uFZ.z > 1.5 && uFZ.z < 2.5; vec2 P2 = vec2(ax, vLoc.y); vec4 R = del ? uFA : uFT; bool segundo = del && uFB.z > 0.0 && distance(P2, uFB.xy) - uFB.z < (red ? distance(P2, uFA.xy) - uFA.z : poli(P2, uPD)); if (segundo) R = uFB;
          float d = segundo || red ? distance(P2, R.xy) - R.z : del ? max(poli(P2, uPD), uFZ.x - vLoc.z) : max(poli(P2, uPT), vLoc.z - uFZ.y); float cri = dentro(d, 0.0);
          if (cri > 0.01) {
            vec3 V = normalize(vVista); vec2 Q = P2 - clamp(vec2(V.x * sg, V.y) * (del ? 0.034 : 0.026) / max(abs(V.z), 0.35), vec2(-0.05), vec2(0.05)); float di = segundo || red ? distance(Q, R.xy) - R.z : del ? poli(Q, uPD) : poli(Q, uPT);
            vec3 cc, ll; vec2 q = (Q - R.xy) / R.zw; if (del) faro(q, R.z / R.w, segundo ? 2.0 : uFZ.z, di, uLuzD, cc, ll); else calavera(q, R.z / R.w, uFZ.w, di, uLuzT, uFreno, cc, ll);
            float fondo = dentro(di, 0.002), hondo = smoothstep(0.0, 0.03, -di), marco = 1.0 - dentro(d, 0.0055); cc = mix(del ? vec3(0.07, 0.075, 0.085) : vec3(0.06, 0.006, 0.007), cc * (0.45 + 0.55 * hondo), fondo); ll *= fondo; cc = mix(cc, vec3(0.012), marco); ll *= 1.0 - marco; { float hm = del ? uHumo.x : uHumo.y; cc *= 1.0 - 0.8 * hm; ll *= 1.0 - 0.62 * hm; }
            diffuseColor.rgb = mix(diffuseColor.rgb, cc * (0.35 + 0.65 * vivo), cri); gLuz = ll * cri * vivo; gL = cri; gP *= 1.0 - cri; gV = max(gV, cri * 0.85 * (1.0 - marco)); }
        }
        if (vMk.z > 0.5 && vLoc.z < uBarra.w && abs(vLoc.x) < uBarra.x && abs(vLoc.y - uBarra.y) < uBarra.z * 2.2) { // tira de luz entre las dos calaveras
          float by = abs(vLoc.y - uBarra.y) / uBarra.z, fy = fwidth(by) + 0.02, caja2 = 1.0 - smoothstep(2.0 - fy, 2.0 + fy, by), tira = 1.0 - smoothstep(0.75 - fy, 0.95 + fy, by), fb = (uFreno - 1.0) / 1.4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.008, 0.01), caja2); gP *= 1.0 - caja2; gV = max(gV, caja2 * 0.8); gL = max(gL, caja2);
          gLuz += uLuzT * tira * (0.85 + 0.75 * fb) * (1.0 - 0.5 * uHumo.y) * 0.5 * (uFoco.z + uFoco.w); }
        if (vMk.z < 0.5) { // rueda de fábrica: vMk.w = 1.0 donde acaba el metal; los huecos oscuros entre rayos se calan para ver el freno
          float metal = 1.0 - smoothstep(1.16, 1.34, vMk.w), claro = smoothstep(0.05, 0.2, lm); gR = metal * claro; if (metal > 0.9 && vMk.w < 0.93 && lm < 0.045) discard; vec3 hule = vec3(min(lm, 0.045));
          vec3 orig = mix(tx, vec3(lm) * vec3(0.99, 1.0, 1.03), uRin.z), pint = mix(vec3(min(lm, 0.1)), uRim * clamp(lm / uRin.y, 0.3, 1.35), claro); diffuseColor.rgb = mix(hule, mix(orig, pint, uRin.x), metal);
          ${rueda ? 'if (vPon > 0.5 && vMk.w > 1.02) discard; // ponchada: rueda en el puro rin\n' : ''}${LLANTA('1.0 - metal')}
          ${FRANJA('uRin.w > 0.5')}
        } else if (vMk.w > 0.01) { gScr = rayon(vLoc, vMk.w) * gP; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.29), gScr * 0.75) * (1.0 - 0.35 * vMk.w); }` : /* glsl */ `
        vec3 vc = pow(vColor.rgb, vec3(2.2)); gMk = floor(vMk.z + 0.5); gC = 0.0; gScr = 0.0; gV = 0.0; gL = 0.0; gP = gMk > 0.5 && gMk < 1.5 ? 1.0 : 0.0;
        if (gMk < 0.5) diffuseColor.rgb = vc;
        else if (gMk < 1.5) diffuseColor.rgb = vc * mix(uPaint, uVinylCol, vinylMask(vLoc, uVinyl));
        else if (gMk < 2.5) {
          vec2 q = vLoc.xz * 34.0 + vLoc.y * 20.0; vec2 c = floor(q); float tw = mod(c.x + c.y, 2.0); float aa = clamp(1.0 - fwidth(q.x + q.y) * 0.9, 0.0, 1.0); float th = mix(fract(q.x), fract(q.y), tw);
          diffuseColor.rgb = vec3(0.012, 0.012, 0.015) + vec3(0.075, 0.078, 0.088) * mix(0.4, tw * 0.6 + th * 0.35, aa);
        } else if (gMk < 3.5) diffuseColor.rgb = vc * uRim; else diffuseColor.rgb = vc;
        ${rueda ? `if (vMk.w > 1.0) { if (vPon > 0.5) discard; ${LLANTA('1.0')} ${FRANJA('uCaraG.z > 0.5')} }` : ''}
        if (${rueda ? 'false' : 'vMk.w > 0.01'}) { gScr = rayon(vLoc, vMk.w) * step(gMk, 2.5) * step(0.5, gMk); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.29), gScr * 0.75) * (1.0 - 0.35 * vMk.w); }`;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vMk; varying vec3 vLoc; varying float vAlt; uniform vec4 uCara; uniform vec3 uCaraG; uniform vec3 uPaint, uVinylCol, uRim, uNeon, uFlip, uPaintKind, uCielo, uSuelo, uLuzC; uniform vec4 uLuz; uniform int uVinyl; float gMk, gScr, gP, gV, gL, gR, gC;${rueda ? ' varying float vPon;' : ''}
${mu ? 'uniform sampler2D uMapa, uMasc; uniform float uFabrica, uLumRef, uFreno; uniform vec4 uVidrio, uFoco, uRin; uniform vec3 uLuzD, uLuzT; uniform vec4 uFA, uFB, uFT, uFZ, uBarra; uniform vec2 uHumo; uniform vec4 uFranjaD, uFranjaT, uFranjaC; uniform vec2 uPD[8], uPT[8]; varying vec3 vVista; vec3 gLuz;' + LUCES_GLSL + FIBRA_GLSL : ''}
${VINYL}${RAYON}`)
      .replace('#include <color_fragment>', color)
      .replace('#include <emissivemap_fragment>', mu ? 'totalEmissiveRadiance += gLuz;' : '')
      .replace('#include <roughnessmap_fragment>', mu ? 'float roughnessFactor = mix(mix(0.62, mix(uPaintKind.y, 0.7, gScr), gP), 0.1, gV); roughnessFactor = mix(mix(roughnessFactor, 0.36, gR), 0.2, gC * (1.0 - gScr));' : 'float roughnessFactor = gMk < 0.5 ? 0.75 : gMk < 1.5 ? mix(uPaintKind.y, 0.7, gScr) : gMk < 2.5 ? 0.28 : gMk < 3.5 ? 0.38 : 0.35;')
      .replace('#include <metalnessmap_fragment>', mu ? 'float metalnessFactor = mix(mix(0.12, uPaintKind.x, gP) * (1.0 - gV) + gR * 0.3, 0.18, gC);' : 'float metalnessFactor = gMk < 0.5 ? 0.0 : gMk < 1.5 ? uPaintKind.x : gMk < 2.5 ? 0.35 : gMk < 3.5 ? 0.55 : 0.8;')
      .replace(ligero ? '#include <lights_lambert_fragment>' : '#include <lights_physical_fragment>', `
        if (gP > 0.5) { float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); diffuseColor.rgb = mix(diffuseColor.rgb, uFlip, fr * uPaintKind.z * (1.0 - gC)); }
        ${ligero ? '#include <lights_lambert_fragment>' : '#include <lights_physical_fragment>'}`)
      .replace('#include <opaque_fragment>', `{ float nb = 1.0 - smoothstep(0.08, 0.6, vAlt), ny = (vec4(normal, 0.0) * viewMatrix).y; outgoingLight += uNeon * nb * nb * clamp(0.62 - ny, 0.0, 1.3) * (${suave ? '(gMk < 0.5 ? 0.012 : 0.04)' : '0.06'} + 0.42 * diffuseColor.rgb); }
        ${ligero ? `{ vec3 vN = normalize((vec4(normal, 0.0) * viewMatrix).xyz), vV = normalize((vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz); outgoingLight += brillo(vV, vN) * (${mu ? 'max(max(gP, gR * 0.8), gV * 1.5) + 0.15' : 'gMk < 0.5 ? 0.15 : 1.0'}) * (1.0 - gScr); }` : ''}
        ${LUMBRE_COCHE}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `undertuning-car-14-${ligero ? 'l' : 's'}-${mu ? 'm' : 'p'}${rueda ? 'r' : ''}`;
  return m;
}
