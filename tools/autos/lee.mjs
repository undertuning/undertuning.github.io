import { readFileSync } from 'node:fs';
/** Lee un GLB de una sola malla: posiciones, uv, índices e imágenes. */
export function leeGLB(f) {
  const d = readFileSync(f), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), b0 = 28 + n, bv = j.bufferViews, p = j.meshes[0].primitives[0];
  const T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, C = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const lee = (i) => { const a = j.accessors[i], v = bv[a.bufferView], K = T[a.componentType], c = C[a.type], st = v.byteStride ?? K.BYTES_PER_ELEMENT * c, o = b0 + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), r = new K(a.count * c); for (let k = 0; k < a.count; k++) { const s = new K(d.buffer.slice(d.byteOffset + o + k * st, d.byteOffset + o + k * st + K.BYTES_PER_ELEMENT * c)); r.set(s, k * c); } return r; };
  const img = (t) => { if (t === undefined) return null; const v = bv[j.images[j.textures[t].source ?? 0].bufferView]; return d.subarray(b0 + (v.byteOffset ?? 0), b0 + (v.byteOffset ?? 0) + v.byteLength); }, m = j.materials[0], q = m.pbrMetallicRoughness;
  return { pos: lee(p.attributes.POSITION), uv: lee(p.attributes.TEXCOORD_0), idx: Uint32Array.from(lee(p.indices)), color: img(q.baseColorTexture?.index), mr: img(q.metallicRoughnessTexture?.index) };
}
