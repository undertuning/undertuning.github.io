import {
  CanvasTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, Texture, UnsignedByteType,
} from 'three';
import { KANA, PALABRAS } from './kana';
import { mulberry32 } from './rng';

/** Dónde está cada palabra en la capa de letreros: x, y, ancho y alto de 0 a 1. Las primeras 8 son verticales; las otras, horizontales. */
export const LETRERO: [number, number, number, number][] = PALABRAS.map((_, i) => (i < 8 ? [i / 8, 0, 1 / 8, 0.5] : [((i - 8) % 2) / 2, 0.5 + Math.floor((i - 8) / 2) / 6, 0.5, 1 / 6]));

/** Todas las texturas se dibujan por código: 0 KB de descarga y nunca pasan de 512 px. */
const cv = (w: number, h = w) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};
const g = (v: number, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

function facets(x: CanvasRenderingContext2D, S: number, n: number, amp: number, seed: number) {
  const r = mulberry32(seed), k = S / n;
  const P = Array.from({ length: n + 1 }, () => Array.from({ length: n + 1 }, () => [0, 0]));
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    P[i][j] = [(i + (r() - 0.5) * 0.7) * k, (j + (r() - 0.5) * 0.7) * k];
  }
  for (let i = 0; i <= n; i++) { // bordes iguales: la textura se repite sin costura
    P[n][i] = [P[0][i][0] + S, P[0][i][1]];
  }
  for (let i = 0; i <= n; i++) P[i][n] = [P[i][0][0], P[i][0][1] + S];
  const tri = (a: number[], b: number[], c: number[], v: number) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      x.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      x.beginPath(); x.moveTo(a[0] + ox, a[1] + oy); x.lineTo(b[0] + ox, b[1] + oy); x.lineTo(c[0] + ox, c[1] + oy); x.fill();
    }
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    tri(P[i][j], P[i + 1][j], P[i + 1][j + 1], (r() - 0.55) * amp);
    tri(P[i][j], P[i + 1][j + 1], P[i][j + 1], (r() - 0.55) * amp);
  }
}

function bricks(x: CanvasRenderingContext2D, S: number, rows: number, cols: number, seed: number, mortar: number) {
  const r = mulberry32(seed), h = S / rows, w = S / cols, m = 3;
  x.fillStyle = g(mortar); x.fillRect(0, 0, S, S);
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const ox = (j % 2) * w * 0.5, q = mulberry32(seed + j * 97 + ((i + cols) % cols) * 13);
    let v = 178 + (q() - 0.5) * 62;
    if (q() < 0.12) v += 34; if (q() < 0.1) v -= 42;
    const X = i * w + ox + m / 2, Y = j * h + m / 2, W = w - m, H = h - m;
    x.fillStyle = g(v); x.fillRect(X, Y, W, H);
    x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(X, Y, W, 3);
    x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(X, Y + H - 3, W, 3);
    if (q() < 0.5) { x.fillStyle = 'rgba(0,0,0,.08)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + W, Y + H); x.lineTo(X, Y + H); x.fill(); }
  }
  void r;
}

export function worldTextures(size = 512): DataArrayTexture {
  const S = size, N = 10, data = new Uint8Array(S * S * 4 * N);
  const paint: ((x: CanvasRenderingContext2D) => void)[] = [
    (x) => { x.fillStyle = g(214); x.fillRect(0, 0, S, S); facets(x, S, 5, 0.12, 3); },
    (x) => bricks(x, S, 12, 5, 11, 84),
    (x) => bricks(x, S, 6, 3, 23, 110),
    (x) => {
      for (let i = 0; i < 16; i++) {
        const y = (i * S) / 16, h = S / 16, k = x.createLinearGradient(0, y, 0, y + h);
        k.addColorStop(0, g(120)); k.addColorStop(0.25, g(226)); k.addColorStop(0.75, g(178)); k.addColorStop(1, g(96));
        x.fillStyle = k; x.fillRect(0, y, S, h + 1);
      }
    },
    (x) => {
      const r = mulberry32(9);
      for (let i = 0; i < 6; i++) {
        const X = (i * S) / 6, w = S / 6; x.fillStyle = g(165 + r() * 60); x.fillRect(X, 0, w, S);
        x.fillStyle = g(60); x.fillRect(X, 0, 5, S);
        for (let k = 0; k < 5; k++) { x.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; x.fillRect(X + 8 + r() * (w - 16), 0, 2 + r() * 5, S); }
      }
    },
    (x) => {
      x.clearRect(0, 0, S, S); x.fillStyle = g(200);
      for (let i = 0; i < 8; i++) x.fillRect((i * S) / 8 + S / 16 - S / 90, 0, S / 45, S);
      x.fillRect(0, 0, S, S / 18); x.fillRect(0, S - S / 18, S, S / 18);
    },
    (x) => {
      x.clearRect(0, 0, S, S); x.strokeStyle = g(200); x.lineWidth = S / 85;
      for (let i = -12; i < 24; i++) {
        x.beginPath(); x.moveTo((i * S) / 12, 0); x.lineTo((i * S) / 12 + S, S); x.stroke();
        x.beginPath(); x.moveTo((i * S) / 12, S); x.lineTo((i * S) / 12 + S, 0); x.stroke();
      }
    },
    (x) => {
      x.fillStyle = g(205); x.fillRect(0, 0, S, S); facets(x, S, 4, 0.26, 31);
      const r = mulberry32(5);
      for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.022})`; x.fillRect(r() * S, 0, 3 + r() * 16, S); }
    },
    (x) => {
      x.fillStyle = g(38); x.fillRect(0, 0, S, S); x.fillStyle = g(250);
      for (let i = -4; i < 8; i += 2) { x.beginPath(); x.moveTo((i * S) / 4, 0); x.lineTo(((i + 1) * S) / 4, 0); x.lineTo(((i + 3) * S) / 4, S); x.lineTo(((i + 2) * S) / 4, S); x.fill(); }
    },
  ];
  paint.push((x) => { // palabras de letrero: fondo encendido con letra oscura, o al revés
    PALABRAS.forEach((w, i) => { const [u, v, a, h] = LETRERO[i], X = u * S, Y = v * S, W = a * S, H = h * S, osc = i % 3 === 1, n = w.length; x.fillStyle = g(osc ? 34 : 232); x.fillRect(X, Y, W, H); x.strokeStyle = g(osc ? 250 : 120); x.lineWidth = S / 170; x.strokeRect(X + S / 110, Y + S / 110, W - S / 55, H - S / 55); x.fillStyle = g(osc ? 252 : 26);
      const vert = i < 8, k = vert ? Math.min(W * 0.8, (H * 0.9) / n) : Math.min(H * 0.78, (W * 0.9) / n); [...w].forEach((c, j) => { const p = KANA[c]; if (!p) return; x.save(); if (vert) { x.translate(X + W / 2, Y + H / 2 + (j - (n - 1) / 2) * k); if (c === 'ー') x.rotate(Math.PI / 2); } else x.translate(X + W / 2 + (j - (n - 1) / 2) * k, Y + H / 2); x.scale(k / 104, k / 104); x.translate(-50, -50); x.fill(new Path2D(p)); x.restore(); }); });
  });
  paint.forEach((f, i) => {
    const [, x] = cv(S);
    x.save(); f(x); x.restore();
    data.set(x.getImageData(0, 0, S, S).data, i * S * S * 4);
  });
  const t = new DataArrayTexture(data, S, S, N);
  t.format = RGBAFormat; t.type = UnsignedByteType;
  t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Canales: R = charcos, G = grano del asfalto, B = grietas y parches. */
export function groundTexture(size = 512): Texture {
  const S = size, [c, x] = cv(S), r = mulberry32(77);
  const layer = (draw: (x: CanvasRenderingContext2D) => void) => { const [, y] = cv(S); y.fillStyle = '#000'; y.fillRect(0, 0, S, S); draw(y); return y.getImageData(0, 0, S, S).data; };
  const wrap = (f: (ox: number, oy: number) => void) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) f(a, b); };
  const pud = layer((y) => {
    y.fillStyle = '#fff'; y.filter = 'blur(3px)';
    for (let i = 0; i < 19; i++) {
      const px = r() * S, py = r() * S, R = S * (0.018 + r() * 0.05), k = 9, ph = r() * 6, st = 1 + r() * 1.2;
      const pts = Array.from({ length: k }, (_, j) => { const a = (j / k) * 6.283 + ph, q = R * (0.55 + r() * 0.7); return [Math.cos(a) * q * st, Math.sin(a) * q]; });
      wrap((ox, oy) => { y.beginPath(); pts.forEach((p, j) => (j ? y.lineTo(px + ox + p[0], py + oy + p[1]) : y.moveTo(px + ox + p[0], py + oy + p[1]))); y.fill(); });
    }
  });
  const grain = layer((y) => {
    y.fillStyle = '#808080'; y.fillRect(0, 0, S, S); facets(y, S, 9, 0.3, 41);
    for (let i = 0; i < 9000; i++) { y.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.18)'; y.fillRect(r() * S, r() * S, 1.6, 1.6); }
  });
  const crack = layer((y) => {
    for (let i = 0; i < 7; i++) {
      const px = r() * S * 0.8, py = r() * S * 0.8; y.fillStyle = 'rgba(255,255,255,.35)';
      y.beginPath(); y.moveTo(px, py); y.lineTo(px + 30 + r() * 60, py + r() * 20); y.lineTo(px + 40 + r() * 50, py + 40 + r() * 40); y.lineTo(px + r() * 14, py + 30 + r() * 30); y.fill();
    }
    y.strokeStyle = '#fff'; y.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      let px = 40 + r() * (S - 80), py = 40 + r() * (S - 80), a = r() * 6.28; y.beginPath(); y.moveTo(px, py);
      for (let k = 0; k < 7; k++) { a += (r() - 0.5) * 1.5; px += Math.cos(a) * 16; py += Math.sin(a) * 16; y.lineTo(px, py); } y.stroke();
    }
  });
  const im = x.createImageData(S, S);
  for (let i = 0; i < im.data.length; i += 4) { im.data[i] = pud[i]; im.data[i + 1] = grain[i]; im.data[i + 2] = crack[i]; im.data[i + 3] = 255; }
  x.putImageData(im, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8;
  return t;
}

export function glowTexture(kind: 'round' | 'cone' | 'under' | 'beam' | 'shadow' | 'pisa'): Texture {
  const S = 128, [c, x] = cv(S), im = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = (i + 0.5) / S * 2 - 1, v = (j + 0.5) / S * 2 - 1; let a = 0;
    if (kind === 'round') { const d = Math.hypot(u, v); a = Math.max(0, 1 - d); a = a * a * (0.55 + 0.45 * a); }
    if (kind === 'cone') { const t = (v + 1) / 2, w = 0.12 + t * 0.85; a = Math.max(0, 1 - Math.abs(u) / w) * (1 - t) ** 1.4 * 0.8; }
    if (kind === 'under' || kind === 'shadow') { // rectángulo redondeado difuminado, del tamaño del coche
      const d = Math.hypot(Math.max(0, Math.abs(u) - 0.42), Math.max(0, Math.abs(v) - 0.52)); a = Math.max(0, 1 - d / 0.5);
      if (kind === 'shadow') a = Math.min(1, a * 1.7) * 0.86;
      else { const q = Math.hypot(Math.max(0, Math.abs(u) - 0.2) / 0.8, Math.max(0, Math.abs(v) - 0.34) / 0.66), t = Math.max(0, 1 - q); a = t * t * (3 - 2 * t) * 0.92; } // charco de luz sin borde
    }
    if (kind === 'pisa') for (const sx of [-0.6, 0.6]) for (const sv of [-0.68, 0.68]) a = Math.max(a, Math.exp(-(((u - sx) / 0.19) ** 2 + ((v - sv) / 0.17) ** 2))); // donde pisa cada llanta
    if (kind === 'beam') { // dos conos de faro que se abren hacia adelante (v = -1 lejos)
      const t = (1 - v) / 2;
      for (const s of [-1, 1]) { const w = 0.1 + t * 0.5, dx = Math.abs(u - s * (0.16 + t * 0.16)) / w; a += Math.max(0, 1 - dx * dx) * Math.min(1, t * 9) * (1 - t) ** 1.3 * 0.75; }
    }
    const k = (j * S + i) * 4, A = Math.min(1, a) * 255;
    im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = A;
  }
  x.putImageData(im, 0, 0);
  return new CanvasTexture(c);
}
