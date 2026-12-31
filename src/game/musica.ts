/** Música original, compuesta en tools/musica. */
export type Pista = 'menu' | 'puente' | 'ciudad';
/** Duración exacta de una vuelta. El archivo trae un poco más a cada lado para que el bucle no se note. */
const VUELTA: Record<Pista, number> = { menu: (16 * 240) / 90, puente: (16 * 240) / 124, ciudad: (16 * 240) / 140 }, INICIO = 0.3;

/** Reproductor en bucle con fundido entre temas. Descarga cada uno la primera vez que hace falta. */
export class Musica {
  private g: GainNode; private act: { s: AudioBufferSourceNode; g: GainNode } | null = null; private quiere: Pista | null = null; private bufs = new Map<Pista, Promise<AudioBuffer>>(); private vol = 0.5; private baja = 1;
  constructor(private c: AudioContext, salida: AudioNode) { this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(salida); }
  volumen(v: number) { this.vol = v; this.pon(); if (v <= 0) this.corta(); else if (!this.act && this.quiere) { const q = this.quiere; this.quiere = null; void this.toca(q); } }
  /** 1 = normal; menos cuando el motor manda. */
  atenua(k: number) { if (k === this.baja) return; this.baja = k; this.pon(); }
  private pon() { this.g.gain.setTargetAtTime(this.vol * this.vol * 1.1 * this.baja, this.c.currentTime, 0.25); }
  private corta(seg = 0.7) { const a = this.act; if (!a) return; this.act = null; a.g.gain.setTargetAtTime(0, this.c.currentTime, seg / 3); a.s.stop(this.c.currentTime + seg * 1.6); }
  async toca(p: Pista | null) {
    if (p === this.quiere) return; this.quiere = p; if (!p) { this.corta(); return; } if (this.vol <= 0) return; let b = this.bufs.get(p); if (!b) { this.bufs.clear(); b = fetch(`./musica/${p}.m4a`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((a) => this.c.decodeAudioData(a)); this.bufs.set(p, b); }
    let buf: AudioBuffer; try { buf = await b; } catch { this.bufs.delete(p); return; } if (this.quiere !== p) return; this.corta(); const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = buf; s.loop = true; s.loopStart = INICIO; s.loopEnd = INICIO + VUELTA[p]; g.gain.value = 0; g.gain.setTargetAtTime(1, this.c.currentTime, 0.35); s.connect(g).connect(this.g); s.start(0, INICIO); this.act = { s, g };
  }
}
