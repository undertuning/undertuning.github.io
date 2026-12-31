import { Group, Mesh, MeshStandardMaterial, Object3D } from 'three';
import type { Slot } from '../tuning/catalog';

/**
 * Sustitución de slots por GLB (Tripo). public/models/manifest.json lista los archivos:
 *   { "cofre_carbono": "cofre_carbono.glb" }   clave = id de pieza del catálogo
 * Si la pieza no está en la lista se usa la malla procedural. Origen del modelo = ancla del slot.
 */
let manifest: Record<string, string> = {};
const loaded = new Map<string, Object3D>();

export async function cargarManifest(): Promise<void> {
  try {
    const r = await fetch('./models/manifest.json');
    if (r.ok) manifest = await r.json();
  } catch { manifest = {}; }
  const ids = Object.keys(manifest);
  if (!ids.length) return;
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const ld = new GLTFLoader();
  await Promise.all(ids.map(async (id) => {
    try { loaded.set(id, (await ld.loadAsync(`./models/${manifest[id]}`)).scene); }
    catch (e) { console.warn(`GLB no disponible para ${id}, se usa la pieza procedural`, e); }
  }));
}

export const tieneGLB = (id: string) => loaded.has(id);

/** Clona el GLB; los materiales llamados "Pintura" toman el color del coche. */
export function clonaGLB(id: string, slot: Slot, pintura: string): Object3D | null {
  const src = loaded.get(id); if (!src) return null;
  const g = new Group(); g.name = `glb_${slot}`; const c = src.clone(true);
  c.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh) {
      const mat = (m.material as MeshStandardMaterial).clone();
      mat.flatShading = true; if (/pintura|paint/i.test(mat.name)) mat.color.set(pintura); m.material = mat;
    }
  });
  g.add(c); return g;
}
