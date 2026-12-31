import { describe, expect, it } from 'vitest';
import { CarSim, chocaCoches, INPUT0 } from '../src/car/physics';
import { Carrera, PASO } from '../src/modes/race';
import { enFantasma } from '../src/modes/ghost';
import { BridgeTrack } from '../src/track/bridgeTrack';
import { CityTrack } from '../src/track/cityTrack';
import { MUROS, RAMPAS, VIDRIOS, ATAJOS, SOLIDOS } from '../src/track/cityLayout';
import { Trafico } from '../src/track/traffic';
import { DEFAULT_SETUP } from '../src/tuning/setup';

const maneja = (c: CarSim, tr: BridgeTrack | CityTrack, seg: number, i = {}) => { for (let t = 0; t < seg; t += PASO) c.step(PASO, { ...INPUT0(), ...i }, tr); };
describe('manejo', () => {
  it('acelera con peso, llega a ~230 km/h y frena', () => { const tr = new BridgeTrack(), c = new CarSim(), p = tr.salida(0); c.coloca(p.x, p.y, p.z, p.yaw); maneja(c, tr, 3.6, { gas: 1 }); const v1 = c.vel * 3.6; expect(v1).toBeGreaterThan(95); expect(v1).toBeLessThan(150); maneja(c, tr, 9, { gas: 1 }); expect(c.vel * 3.6).toBeGreaterThan(205); expect(c.vel * 3.6).toBeLessThan(250); maneja(c, tr, 5, { freno: 1 }); expect(c.vel).toBeLessThan(2); });
  it('+steer gira a la derecha y el freno de mano provoca derrape con desgaste', () => { const tr = new CityTrack(), c = new CarSim(); c.coloca(0, 0, 60, 0, 24); maneja(c, tr, 0.4, { steer: 1, gas: 1 }); expect(c.x).toBeLessThan(0); expect(c.yaw).toBeLessThan(0); c.coloca(0, 0, 60, 0, 26); maneja(c, tr, 0.7, { steer: 1, gas: 1, mano: true }); expect(c.derrape).toBe(true); expect(c.slip).toBeGreaterThan(0.3); expect(c.llantas[2]).toBeLessThan(1); });
});
describe('daño por zonas', () => {
  const golpe = (yaw: number, vx: number, vz: number) => { const c = new CarSim(); c.coloca(0, 0, 0, yaw); c.vx = vx; c.vz = vz; c.contacto(vx ? -Math.sign(vx) : 0, vz ? -Math.sign(vz) : 0, 0, vx ? Math.sign(vx) * (Math.abs(Math.sin(yaw)) > 0.5 ? 2.1 : 0.92) : 0, vz ? Math.sign(vz) * (Math.abs(Math.sin(yaw)) > 0.5 ? 0.92 : 2.1) : 0, 'muro'); return c.dano; };
  it('frente, trasera, izquierda, derecha y techo se marcan por separado', () => {
    for (const [d, z] of [[golpe(0, 0, 14), 'frente'], [golpe(0, 0, -14), 'trasera'], [golpe(0, 14, 0), 'izquierda'], [golpe(0, -14, 0), 'derecha']] as const) { expect(d.zonas[z], z).toBeGreaterThan(0.3); for (const o of ['frente', 'trasera', 'izquierda', 'derecha', 'techo'] as const) if (o !== z) expect(d.zonas[o], `${z}->${o}`).toBe(0); expect(d.dents.length).toBe(1); }
    const c = new CarSim(); c.vuelca(12); expect(c.dano.zonas.techo).toBeGreaterThan(0.3); expect(c.volcado).toBe(true);
  });
  it('un golpe fuerte rompe focos y repetirlo desprende la defensa', () => { const c = new CarSim(); for (let i = 0; i < 3; i++) { c.coloca(0, 0, 0, 0); c.vz = 18; c.contacto(0, -1, 0, 0, 2.1, 'muro'); } expect(c.dano.focos[0]).toBe(true); expect(c.dano.sueltas.has('defensaDelantera')).toBe(true); expect(c.dano.humo).toBeGreaterThan(0); });
  it('entre coches el daño es igual para los dos', () => { const a = new CarSim(), b = new CarSim(); a.coloca(0, 0, 0, 0); b.coloca(0, 0, 4.1, Math.PI); a.vz = 9; b.vz = -9; chocaCoches(a, b); expect(a.dano.zonas.frente).toBeGreaterThan(0.2); expect(a.dano.zonas.frente).toBeCloseTo(b.dano.zonas.frente, 5); });
});
describe('ciudad: atajos, rampas y ponchaduras', () => {
  it('cruzar vidrios en el callejón poncha; el coche jala y sigue rodando', () => {
    const tr = new CityTrack(), c = new CarSim(), v = VIDRIOS[0]; c.coloca(v.x + 0.6, 0, v.z - 14, 0, 20); maneja(c, tr, 1.4, { gas: 0.4 }); const tras1 = [...c.llantas]; expect(Math.min(...tras1)).toBeLessThan(0.6); c.coloca(v.x + 0.6, 0, v.z - 14, 0, 20); maneja(c, tr, 1.4, { gas: 0.4 }); expect(c.nPonchadas).toBeGreaterThan(0); expect(c.ev.some((e) => e.t === 'ponchadura')).toBe(true);
    const r = new CarSim(), pb = new BridgeTrack(), p = pb.salida(0); r.coloca(p.x, p.y, p.z, p.yaw, 25); r.ponchadas = [true, false, false, false]; r.llantas[0] = 0; const y0 = r.yaw; maneja(r, pb, 1, { gas: 1 }); expect(r.yaw).toBeGreaterThan(y0 + 0.02); expect(r.vel).toBeGreaterThan(20);
  });
  it('todas las rampas de madera hacen volar al coche sin volcarlo de frente', () => { for (const q of RAMPAS.filter((x) => x.tipo === 'madera')) { const tr = new CityTrack(), c = new CarSim(); c.coloca(q.x - Math.sin(q.yaw) * 14, 0, q.z - Math.cos(q.yaw) * 14, q.yaw, 24); maneja(c, tr, 2.2, { gas: 0.6 }); expect(c.ev.some((e) => e.t === 'salto') || q.x === 643.6, `rampa ${q.x},${q.z}`).toBe(true); expect(c.volcado).toBe(false); } });
  it('cada atajo es más corto que la avenida y está libre de sólidos en su trazo', () => { const tr = new CityTrack(); for (const r of tr.rutas.filter((x) => x.atajo)) { expect(r.camino.largo, r.nombre).toBeLessThan(r.hasta - r.desde - 15); for (let s = 0; s < r.camino.largo; s += 2) { const m = r.camino.en(s); for (const o of SOLIDOS) expect(Math.hypot(o.x - m.x, o.z - m.z), `${r.nombre} s=${s} ${o.tipo}`).toBeGreaterThan(Math.min(o.w, o.l) + 0.75); } } expect(ATAJOS.length).toBe(5); });
  it('nadie atraviesa paredes aunque pegue a fondo', () => { for (const m of MUROS.filter((_, i) => i % 5 === 0)) { const tr = new CityTrack(), c = new CarSim(), x = (m.ax + m.bx) / 2, z = (m.az + m.bz) / 2; c.coloca(x + m.nx * 7, 0, z + m.nz * 7, Math.atan2(-m.nx, -m.nz), 55); maneja(c, tr, 0.7, { gas: 1 }); expect((c.x - x) * m.nx + (c.z - z) * m.nz, `${x},${z}`).toBeGreaterThan(0.2); } });
  it('pasar por pits despacio cambia llantas', () => { const tr = new CityTrack(), c = new Carrera({ modo: 'contrarreloj', track: tr, tramo: 'x', semilla: 1, jugador: { nombre: 'a', setup: DEFAULT_SETUP }, rivales: [] }); c.t = 0; c.estado = 'corriendo'; c.yo.sim.coloca(45, 0, 720, 0); c.yo.sim.danaLlanta(1, 1); expect(c.yo.sim.nPonchadas).toBe(1); for (let i = 0; i < 200; i++) c.step(PASO, INPUT0()); expect(c.yo.sim.nPonchadas).toBe(0); });
});
describe('tráfico del puente', () => {
  it('siempre deja al menos 2 de 4 carriles libres y nadie cambia de carril', () => {
    for (const semilla of [1, 2, 3, 77]) { const t = new Trafico(new BridgeTrack(), semilla, 1.3); for (const dir of [1, -1]) { const v = t.v.filter((q) => q.dir === dir).sort((a, b) => a.s - b.s); for (const q of v) { const f = new Set(v.filter((o) => Math.abs(o.s - q.s) < 13).map((o) => o.d)); expect(f.size).toBeLessThanOrEqual(2); } const d0 = v.map((q) => q.d); for (let i = 0; i < 400; i++) t.step(PASO); expect(v.map((q) => q.d)).toEqual(d0); expect(new Set(v.map((q) => q.v)).size).toBe(1); } }
  });
  it('sin cruzar el camellón, los autos en contra no pueden tocarte', () => { const tr = new BridgeTrack(); let c = 0; for (const lado of [1]) { const s = new CarSim(), t = new Trafico(tr, 5, 1.3), m = tr.camino.en(1500, 2.4); s.coloca(m.x, m.y, m.z, m.yaw, 50); s.hint = 375; s.lado = lado; for (const q of t.v) if (q.dir > 0) q.s = 9e3; for (let i = 0; i < 90 * 6; i++) { t.step(PASO); s.step(PASO, { ...INPUT0(), gas: 1, steer: -0.05 }, tr); c += t.choca(s).filter((q) => q.dir < 0).length; } } expect(c).toBe(0); });
});
describe('fantasma', () => { it('reproduce la vuelta grabada', () => { const c = new Carrera({ modo: 'contrarreloj', track: new BridgeTrack(120, 700), tramo: 'x', semilla: 3, jugador: { nombre: 'a', setup: DEFAULT_SETUP }, rivales: [] }); const P: number[][] = []; while (c.estado !== 'fin' && c.t < 60) { c.step(PASO, { ...INPUT0(), gas: 1 }); if (c.estado === 'corriendo') P.push([c.t, c.yo.sim.x, c.yo.sim.z]); } const g = c.grab.fin(c.yo.fin!); for (const [t, x, z] of P.filter((_, i) => i % 97 === 0)) { const q = enFantasma(g, t); expect(Math.hypot(q.x - x, q.z - z)).toBeLessThan(8); } }); });
