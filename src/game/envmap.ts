import { BackSide, BoxGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, PointLight, Scene, SphereGeometry, Texture, WebGLRenderer } from 'three';

export type Ambiente = 'atardecer' | 'noche' | 'garaje' | 'dia';
const cache = new Map<Ambiente, Texture>();

/** Entorno mínimo que reflejan los coches: cielo por bandas y paneles de color. Se calcula una vez. */
export function entorno(r: WebGLRenderer, k: Ambiente): Texture {
  const c = cache.get(k); if (c) return c;
  const s = new Scene(), dome = new SphereGeometry(20, 12, 10).toNonIndexed(), P = dome.getAttribute('position'), col: number[] = [], q = new Color();
  const pal = { atardecer: ['#3a2c3c', '#ffb070', '#e58aa0', '#a27ac0'], noche: ['#0b0810', '#3a2550', '#1c1836', '#141430'], garaje: ['#0a0810', '#2a1c40', '#17142c', '#0e0e22'], dia: ['#6a6258', '#d8ecf4', '#8cc8ee', '#4a98dc'] }[k];
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i) / 20; q.set(pal[y < -0.05 ? 0 : y < 0.18 ? 1 : y < 0.5 ? 2 : 3]); col.push(q.r, q.g, q.b);
  }
  dome.setAttribute('color', new (P.constructor as never as new (a: Float32Array, n: number) => typeof P)(new Float32Array(col), 3));
  s.add(new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const panel = (c: string, i: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  if (k === 'atardecer') { panel('#ffd080', 5, 7, 4, 0, 2, 17); panel('#ffc6c0', 1.2, 12, 4, -4, 12, -9); panel('#c9a0ff', 1.2, 8, 5, 12, 8, 3); }
  else if (k === 'dia') { panel('#fff6dc', 6, 6, 6, -9, 13, 11); panel('#ffffff', 1.4, 14, 5, 8, 12, -6); panel('#e8f4ff', 1, 12, 4, -12, 7, -8); }
  else {
    panel('#ffcf96', 5, 4, 2, -7, 12, 5); panel('#ffcf96', 4, 3, 2, 8, 12, -6); panel('#ff3fc4', 3.2, 3, 8, 14, 5, 3); panel('#35c8ff', 3, 7, 3, -14, 5, -4); panel('#9a55ff', 2.6, 8, 2.5, 3, 5, -15); panel('#ff8a4a', 2, 3, 5, -9, 4, 13);
    panel('#b7bcff', 1.3, 12, 7, 0, 18, 0);
  }
  const g = new PMREMGenerator(r), t = g.fromScene(s, 0.02).texture; g.dispose(); cache.set(k, t);
  s.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); } });
  void BoxGeometry; return t;
}

/** Luces reales: solo afectan a los coches; el escenario ya trae su luz horneada. */
export class LucesCoche extends Group {
  hemi = new HemisphereLight(); key = new DirectionalLight(); fill = new DirectionalLight(); neon = [new PointLight(0xffffff, 0, 14, 1.4), new PointLight(0xffffff, 0, 14, 1.4)];
  constructor(k: Ambiente) {
    super();
    if (k === 'dia') {
      this.hemi.color.set('#d4e8ff'); this.hemi.groundColor.set('#8a7f72'); this.hemi.intensity = 2.3; this.key.color.set('#fff2d6'); this.key.intensity = 2.9; this.key.position.set(-5, 7, 7); this.fill.color.set('#cfe4ff'); this.fill.intensity = 0.9; this.fill.position.set(5, 5, -7);
    } else if (k === 'atardecer') {
      this.hemi.color.set('#d9a6d8'); this.hemi.groundColor.set('#4a3550'); this.hemi.intensity = 1.5;
      this.key.color.set('#ffb46a'); this.key.intensity = 2.3; this.key.position.set(-3, 1.8, 9);
      this.fill.color.set('#ffd2cc'); this.fill.intensity = 1.5; this.fill.position.set(4, 7, -8);
    } else {
      this.hemi.color.set('#a9a6dd'); this.hemi.groundColor.set('#2a1c38'); this.hemi.intensity = k === 'garaje' ? 2.2 : 2.0;
      this.key.color.set('#ffd9ae'); this.key.intensity = 1.9; this.key.position.set(-4, 8, 3);
      this.fill.color.set('#8fa6ff'); this.fill.intensity = 0.9; this.fill.position.set(5, 5, -6);
    }
    this.add(this.hemi, this.key, this.key.target, this.fill, this.fill.target);
    if (k !== 'atardecer') this.add(...this.neon);
  }
  sigue(x: number, y: number, z: number, off: [number, number, number][]) {
    for (const [i, l] of [this.key, this.fill].entries()) { l.target.position.set(x, y, z); l.position.set(x + off[i][0], y + off[i][1], z + off[i][2]); }
  }
}
