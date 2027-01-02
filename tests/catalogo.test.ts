import { describe, expect, it } from 'vitest';
import { CATEGORIAS, PACKS, PIEZAS, SLOTS, piezasDe } from '../src/tuning/catalog';
import { DEFAULT_SETUP, normaliza, setupAleatorio } from '../src/tuning/setup';
import { SHAPES } from '../src/car/shapes';
import { esRin3D } from '../src/car/rines';
import { existsSync } from 'node:fs';
import { CORTADOS, formaDefensa } from '../src/car/partes';
import { BODIES } from '../src/car/bodySpec';

describe('catálogo de tuning', () => {
  it('ids únicos, slot y categoría válidos, origen coherente', () => {
    expect(new Set(PIEZAS.map((p) => p.id)).size).toBe(PIEZAS.length);
    for (const p of PIEZAS) {
      expect(SLOTS, p.id).toContain(p.slot); expect(CATEGORIAS as readonly string[], p.id).toContain(p.categoria); expect(['gratis', 'racha', 'pack']).toContain(p.origen); expect(['comun', 'raro', 'epico']).toContain(p.rareza);
      if (p.origen === 'pack') { expect([19, 29, 49]).toContain(p.precioMXN); expect(PACKS.map((k) => k.id)).toContain(p.pack); } else expect(p.precioMXN).toBe(0); if (p.origen === 'racha') expect(p.dias).toBeGreaterThan(0);
    }
  });
  it('ninguna pieza declara un campo que afecte el manejo o la resistencia', () => {
    const ok = new Set(['id', 'nombre', 'slot', 'categoria', 'precioMXN', 'rareza', 'origen', 'dias', 'nuevo', 'pack', 'forma', 'color', 'color2', 'acabado', 'patron', 'opacidad', 'glb', 'modelo', 'fabrica', 'auto']); for (const p of PIEZAS) for (const k of Object.keys(p)) expect(ok.has(k), `${p.id}.${k}`).toBe(true);
  });
  it('cumple el mínimo jugable y cada slot tiene pieza gratis', () => {
    const n = (s: string) => piezasDe(s as never).length; expect(n('pintura')).toBeGreaterThanOrEqual(8); expect(n('rines')).toBeGreaterThanOrEqual(4); expect(n('colorRines')).toBeGreaterThanOrEqual(4); for (const s of ['defensaDelantera', 'defensaTrasera', 'cofre']) expect(n(s)).toBeGreaterThanOrEqual(3); expect(piezasDe('spoiler').filter((p) => p.forma !== 'ninguno').length).toBeGreaterThanOrEqual(3); expect(n('vidrios')).toBe(4); for (const s of SLOTS) expect(piezasDe(s).some((p) => p.origen === 'gratis'), s).toBe(true);
  });
  it('toda forma del catálogo tiene malla', () => {
    for (const p of PIEZAS) if (p.forma) { if (p.slot === 'carroceria') expect(BODIES[p.forma], p.id).toBeTruthy(); else if (p.slot === 'rines') { if (!p.fabrica) { expect(esRin3D(p.forma), p.id).toBe(true); for (const f of ['.bin', '-l.bin']) expect(existsSync(`public/rines/${p.forma}${f}`), p.id + f).toBe(true); expect(existsSync(`public/rines/mini-${p.forma}.webp`), p.id).toBe(true); } } else if (p.auto === 'todos') { const b = p.forma.replace('_carbono', ''); for (const a of CORTADOS) expect(existsSync(`public/autos/piezas/${a}-fal-${b}.bin`), `${a} ${p.id}`).toBe(true); for (const f of ['', '-m']) expect(existsSync(`public/autos/piezas/faldon-${p.forma}${f}.webp`), p.id).toBe(true); expect(existsSync(`public/autos/piezas/mini-${p.id}.webp`), p.id).toBe(true); } else if (p.auto || (p.fabrica && p.slot.startsWith('defensa'))) { const l = p.slot === 'defensaDelantera' ? 'del' : 'tra'; for (const a of p.auto ? [p.auto] : CORTADOS) expect(existsSync(`public/autos/piezas/${a}-${l}-${p.forma}.bin`), `${a} ${p.id}`).toBe(true); if (p.auto) { expect(CORTADOS.has(p.auto), p.id).toBe(true); expect(existsSync(`public/autos/piezas/mini-${p.id}.webp`), p.id).toBe(true); } } else if (p.slot !== 'llantas' && p.slot !== 'motor' && p.slot !== 'frenos') expect(SHAPES[p.slot]?.[p.forma], p.id).toBeTruthy(); }
  });
  it('una defensa a la medida solo se usa en su coche', () => {
    const s = structuredClone(DEFAULT_SETUP); s.piezas.carroceria = 'auto_kaiju_gt'; s.piezas.defensaDelantera = 'del_kaiju_fauces'; expect(formaDefensa(s, 'defensaDelantera')).toBe('fauces'); s.piezas.carroceria = 'auto_ronin_s'; expect(formaDefensa(s, 'defensaDelantera')).toBe('serie');
    s.piezas.carroceria = 'body_kitsune'; expect(normaliza(s).piezas.defensaDelantera).toBe('def_del_calle'); for (let i = 0; i < 40; i++) expect(setupAleatorio(i).piezas.defensaDelantera.startsWith('def_del_')).toBe(true);
  });
  it('un guardado corrupto vuelve a piezas de serie', () => {
    expect(normaliza(null)).toEqual(DEFAULT_SETUP); const s = normaliza({ piezas: { cofre: 'rin_seis', pintura: 'no-existe', spoiler: 'spoiler_gt' }, placa: '<b>hola</b> mundo largo', vinilColor: 'rojo' }); expect(s.piezas.cofre).toBe(DEFAULT_SETUP.piezas.cofre); expect(s.piezas.spoiler).toBe('spoiler_gt'); expect(s.placa).toMatch(/^[A-Z0-9Ñ -]{1,8}$/); expect(setupAleatorio(7)).toEqual(setupAleatorio(7));
  });
});
