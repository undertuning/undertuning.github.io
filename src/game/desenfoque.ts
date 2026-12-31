import { AdditiveBlending, BoxGeometry, Color, FramebufferTexture, InstancedMesh, LinearFilter, Mesh, MeshBasicMaterial, Object3D, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, type WebGLRenderer } from 'three';

/**
 * Desenfoque de velocidad: copia el cuadro ya dibujado y lo vuelve a pintar corrido desde el punto de fuga,
 * solo hacia las orillas. El coche y el camino al frente quedan nítidos. No usa un segundo dibujo de la escena.
 */
export class Desenfoque {
  private tex: FramebufferTexture | null = null; private tam = new Vector2(); private esc = new Scene(); private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private v = new Vector3(); private k = 0; private mat: ShaderMaterial; private tomas = 0;
  constructor() {
    this.mat = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, defines: { N: 8 },
      uniforms: { uT: { value: null }, uC: { value: new Vector2(0.5, 0.5) }, uE: { value: new Vector2(0.5, 0.3) }, uR: { value: new Vector2(0.2, 0.2) }, uA: { value: 1 }, uK: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vU; uniform sampler2D uT; uniform vec2 uC, uE, uR; uniform float uA, uK;
        void main(){ vec2 d = vU - uC; float l = length(d * vec2(min(uA, 1.4), 1.0)), e = length((vU - uE) / uR);
          float a = smoothstep(0.16, 0.7, l) * smoothstep(0.95, 1.5, e) * min(1.0, uK * 2.2); if (a < 0.02) discard;
          float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 c = vec3(0.0);
          for (int i = 0; i < N; i++) c += texture2D(uT, vU - d * uK * 0.08 * (float(i) + j) / float(N)).rgb;
          gl_FragColor = vec4(c / float(N), a); }`,
    });
    const m = new Mesh(new PlaneGeometry(2, 2), this.mat); m.frustumCulled = false; this.esc.add(m);
  }
  /** vel en m/s; pose = coche del jugador; tomas = muestras por pixel (0 lo apaga). */
  pinta(r: WebGLRenderer, c: PerspectiveCamera, vel: number, pose: { x: number; y: number; z: number }, dx: number, dz: number, tomas: number) {
    const q = Math.max(0, Math.min(1, (vel - 18) / 46)), obj = tomas ? q * (0.35 + 0.65 * q) : 0; this.k += (obj - this.k) * 0.12; if (this.k < 0.03 || !tomas) return;
    if (tomas !== this.tomas) { this.tomas = tomas; this.mat.defines.N = tomas; this.mat.needsUpdate = true; }
    r.getDrawingBufferSize(this.tam); if (!this.tex || this.tex.image.width !== this.tam.x || this.tex.image.height !== this.tam.y) { this.tex?.dispose(); this.tex = new FramebufferTexture(this.tam.x, this.tam.y); this.tex.minFilter = this.tex.magFilter = LinearFilter; }
    r.copyFramebufferToTexture(this.tex); const u = this.mat.uniforms, p = this.v; u.uT.value = this.tex; u.uK.value = this.k; u.uA.value = c.aspect;
    p.set(c.position.x + dx * 200, c.position.y - 6, c.position.z + dz * 200).project(c); if (p.z < 1) u.uC.value.set(p.x / 2 + 0.5, p.y / 2 + 0.5);
    p.set(pose.x, pose.y + 0.62, pose.z); const D = Math.max(2, p.distanceTo(c.position)), h = 1 / (D * Math.tan((c.fov * Math.PI) / 360)); p.project(c); u.uE.value.set(p.x / 2 + 0.5, p.y / 2 + 0.5); u.uR.value.set((1.35 * h) / c.aspect / 2, (1.1 * h) / 2);
    const a = r.autoClear, i = r.info.autoReset; r.autoClear = false; r.info.autoReset = false; r.render(this.esc, this.cam); r.autoClear = a; r.info.autoReset = i;
  }
  dispose() { this.tex?.dispose(); this.mat.dispose(); }
}

/** Polvo suspendido que pasa a los lados: con él se lee la velocidad aun donde el camino es liso. */
export class Viento {
  malla: InstancedMesh; private p: { x: number; y: number; z: number }[] = []; private o = new Object3D(); private c = new Color(); private n = 30;
  constructor(private noche: boolean) { this.malla = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }), this.n); this.malla.frustumCulled = false; this.malla.renderOrder = 7; this.malla.setColorAt(0, this.c); for (let i = 0; i < this.n; i++) this.p.push({ x: 1e6, y: 0, z: 0 }); }
  update(cam: { x: number; y: number; z: number }, vx: number, vz: number, piso: number) {
    const v = Math.hypot(vx, vz), k = Math.max(0, Math.min(1, (v - 26) / 36)); this.malla.count = k > 0 ? this.n : 0; if (!k) return; const ux = vx / v, uz = vz / v, yaw = Math.atan2(ux, uz); this.o.rotation.set(0, yaw, 0); this.o.scale.set(0.01, 0.01, 0.15 + v * 0.016);
    this.p.forEach((q, i) => {
      let a = (q.x - cam.x) * ux + (q.z - cam.z) * uz; if (a < -2 || a > 70) { a = 24 + Math.random() * 44; const l = (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 7); q.x = cam.x + ux * a + uz * l; q.z = cam.z + uz * a - ux * l; q.y = piso + 0.25 + Math.random() * 4.2; }
      this.o.position.set(q.x, q.y, q.z); this.o.updateMatrix(); this.malla.setMatrixAt(i, this.o.matrix); const b = k * Math.min(1, (70 - a) / 26) * Math.max(0, Math.min(1, (a - 4) / 8)) * (this.noche ? 0.15 : 0.13); this.malla.setColorAt(i, this.c.setRGB(b, b * 0.93, b * (this.noche ? 1.08 : 0.85)));
    }); this.malla.instanceMatrix.needsUpdate = true; this.malla.instanceColor!.needsUpdate = true;
  }
}
