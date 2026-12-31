import { Color, DoubleSide, MeshStandardMaterial, Vector3 } from 'three';

export interface CarUniforms {
  uPaint: { value: Color }; uVinylCol: { value: Color }; uRim: { value: Color }; uFlip: { value: Color };
  uVinyl: { value: number }; uPaintKind: { value: Vector3 }; // metal, rugosidad, perla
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

/** Un solo material por coche: pintura, vinil, fibra de carbono, rines, metal y rayones. */
export function carMaterial(u: CarUniforms): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, flatShading: true, side: DoubleSide, metalness: 0.4, roughness: 0.4 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 uvl; varying vec2 vMk; varying vec3 vLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMk = uvl.zw; vLoc = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vMk; varying vec3 vLoc; uniform vec3 uPaint, uVinylCol, uRim, uFlip, uPaintKind; uniform int uVinyl; float gMk, gScr;
${VINYL}`)
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 vc = pow(vColor.rgb, vec3(2.2)); gMk = floor(vMk.x + 0.5); gScr = 0.0;
        if (gMk < 0.5) diffuseColor.rgb = vc;
        else if (gMk < 1.5) {
          vec3 pc = mix(uPaint, uVinylCol, vinylMask(vLoc, uVinyl));
          diffuseColor.rgb = vc * pc;
        } else if (gMk < 2.5) {
          vec2 q = vLoc.xz * 34.0 + vLoc.y * 20.0; vec2 c = floor(q); float tw = mod(c.x + c.y, 2.0);
          float aa = clamp(1.0 - fwidth(q.x + q.y) * 0.9, 0.0, 1.0);
          float th = mix(fract(q.x), fract(q.y), tw);
          diffuseColor.rgb = vec3(0.012, 0.012, 0.015) + vec3(0.075, 0.078, 0.088) * mix(0.4, tw * 0.6 + th * 0.35, aa);
        } else if (gMk < 3.5) diffuseColor.rgb = vc * uRim;
        else diffuseColor.rgb = vc;
        if (vMk.y > 0.01) {
          vec2 sc = vec2((vLoc.z + vLoc.x) * 5.0 + vLoc.y * 3.1, (vLoc.y * 1.0 - vLoc.z * 0.16 + vLoc.x * 0.22) * 58.0);
          vec2 sd = floor(vec2(sc.x + fract(sin(floor(sc.y) * 91.7) * 437.5) * 3.0, sc.y)); // rayones largos, inclinados y desfasados
          float n1 = fract(sin(dot(sd, vec2(12.98, 78.23))) * 43758.5);
          gScr = step(1.0 - vMk.y * 0.34, n1) * step(gMk, 2.5) * step(0.5, gMk);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.29), gScr * 0.75) * (1.0 - 0.35 * vMk.y);
        }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = gMk < 0.5 ? 0.75 : gMk < 1.5 ? mix(uPaintKind.y, 0.7, gScr) : gMk < 2.5 ? 0.28 : gMk < 3.5 ? 0.38 : 0.35;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = gMk < 0.5 ? 0.0 : gMk < 1.5 ? uPaintKind.x : gMk < 2.5 ? 0.35 : gMk < 3.5 ? 0.55 : 0.8;`)
      .replace('#include <lights_physical_fragment>', `
        if (gMk > 0.5 && gMk < 1.5) { float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); diffuseColor.rgb = mix(diffuseColor.rgb, uFlip, fr * uPaintKind.z); }
        #include <lights_physical_fragment>`);
  };
  m.customProgramCacheKey = () => 'undertuning-car-1';
  return m;
}
