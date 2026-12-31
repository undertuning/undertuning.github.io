import { PerspectiveCamera, Vector3 } from 'three';
import type { CarSim } from '../car/physics';
import { damp, wrapAngle } from './rng';

/** Cámara trasera con resorte: retrasa el giro, abre el campo con la velocidad y tiembla en choques. */
export class CamaraCarrera {
  cam = new PerspectiveCamera(62, 1, 0.4, 2600); private yaw = 0; private y = 0; private fov = 62; private shake = 0; private t = 0; private mira = new Vector3(); atras = false; primera = true; private aire = 0; private hunde = 0; private tira = 0; private ladea = 0; /** 1 al encender el turbo: la cámara se queda atrás y se abre. */ empuje = 0; private hundeV = 0; mirando = new Vector3(); vibra = true;
  aspecto(w: number, h: number) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  /** Al caer, la cámara se hunde un poco y regresa. */
  cae(f: number) { this.hundeV -= Math.min(3.4, f * 0.3); }
  golpe(f: number) { this.shake = Math.min(1, this.shake + f / 22); }
  sigue(q: CarSim, dt: number, pose: { x: number; y: number; z: number; yaw: number } = q) {
    const c = { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, vx: q.vx, vz: q.vz, vel: q.vel, rapidez: q.rapidez, suelo: q.suelo, vuela: q.enAire > 0.1 && !q.volcado, nPonchadas: q.nPonchadas };
    const v = c.rapidez, vert = this.cam.aspect < 0.8, mov = v > 3 ? Math.atan2(c.vx, c.vz) : c.yaw, obj = c.yaw + wrapAngle(mov - c.yaw) * 0.55 * (c.vel < -1 ? 0 : 1);
    if (this.primera) { this.yaw = obj; this.y = c.y; this.primera = false; }
    this.yaw += wrapAngle(obj - this.yaw) * (1 - Math.exp(-6.5 * dt)); this.aire = damp(this.aire, c.vuela ? 1 : 0, c.vuela ? 4 : 3, dt); this.y = damp(this.y, c.y, 12 - 7.5 * this.aire, dt); const hh = Math.min(dt, 0.033); this.hundeV += (-150 * this.hunde - 15 * this.hundeV) * hh; this.hunde += this.hundeV * hh; this.t += dt; this.shake = Math.max(0, this.shake - dt * 2.4);
    const k = v / 69, m = this.vibra ? 1 : 0; // al acelerar el coche se le escapa un poco a la cámara; al frenar se le viene encima
    this.tira = damp(this.tira, Math.max(-0.65, Math.min(0.5, q.accel * 0.042)), 3.2, dt); this.ladea = damp(this.ladea, Math.max(-0.045, Math.min(0.045, q.yawRate * q.vel * 0.0025)) * m, 4, dt);
    const dist = (vert ? 7.3 : 5.2) + (this.empuje = Math.max(0, this.empuje - dt * 0.9)) * 0.7 + k * 0.7 + this.tira + this.aire * 0.9, alto = (vert ? 3.05 : 1.9) + k * 0.08 + this.aire * 0.2 + this.hunde, a = this.atras ? this.yaw + Math.PI : this.yaw;
    const f0 = (vert ? 71 : 59) + k ** 1.5 * 19 + this.aire * 5 + (q.tTurbo > 0 ? 9 : 0); this.fov = damp(this.fov, f0, 4, dt); if (Math.abs(this.cam.fov - this.fov) > 0.02) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    const sh = this.vibra ? this.shake * this.shake * 0.32 + (c.suelo ? k * k * 0.017 : 0) + (c.nPonchadas && v > 5 ? 0.02 : 0) : 0, sx = Math.sin(this.t * 47) * sh, sy = Math.sin(this.t * 61 + 1) * sh;
    this.cam.position.set(c.x - Math.sin(a) * dist + Math.cos(a) * sx, this.y + alto + sy, c.z - Math.cos(a) * dist - Math.sin(a) * sx);
    this.mira.set(c.x + Math.sin(a) * 6, this.y + (vert ? 0.35 : 0.88), c.z + Math.cos(a) * 6); this.cam.lookAt(this.mira); this.cam.rotateZ(this.atras ? -this.ladea : this.ladea); this.mirando.copy(this.mira);
  }
}
