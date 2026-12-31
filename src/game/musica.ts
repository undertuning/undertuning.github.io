import { archivo } from '../services/canciones';

/** Música original, compuesta en tools/musica. */
export type Pista = 'asfalto' | 'corriente' | 'turno' | 'ciudad' | 'puente' | 'menu';
/** Lo que se pide: la lista del jugador, o un tema fijo (carreras). */
export type Pedido = 'lista' | Pista;
export const CANCIONES: { id: Pista; nombre: string; estilo: string }[] = [
  { id: 'asfalto', nombre: 'Asfalto 808', estilo: 'Rap electrónico, bajo pesado' }, { id: 'corriente', nombre: 'Corriente Alterna', estilo: 'Electro rap de club' }, { id: 'turno', nombre: 'Doble Turno', estilo: 'Rap con sintetizadores' },
  { id: 'ciudad', nombre: 'Callejón', estilo: 'Phonk rápido' }, { id: 'puente', nombre: 'Marea Alta', estilo: 'Electrónica' }, { id: 'menu', nombre: 'Noche en el Patio', estilo: 'Relajada' },
];
export const LISTA0: string[] = ['asfalto', 'corriente', 'turno'];
/** Duración exacta de una vuelta. El archivo trae un poco más a cada lado para que el bucle no se note. */
const V = (bpm: number) => (16 * 240) / bpm, VUELTA: Record<Pista, number> = { asfalto: V(142), corriente: V(128), turno: V(100), menu: V(90), puente: V(124), ciudad: V(140) }, INICIO = 0.3;
interface Voz { g: GainNode; calla(seg: number): void; pausa?(b: boolean): void }

/**
 * Reproductor con fundido entre temas. Los del juego se decodifican y dan vueltas sin corte; las canciones del
 * jugador van por un <audio>, que las lee de a poco: decodificar cuatro minutos ocuparía unos 90 MB.
 */
export class Musica {
  private g: GainNode; private act: Voz | null = null; private quiere: Pedido | null = null; private buf: { id: string; b: Promise<AudioBuffer> } | null = null; private vol = 0.5; private baja = 1;
  private lista: string[] = [...LISTA0]; private id: string | null = null; private turno = 0; private reloj = 0; private fallas = 0; alCambiar: () => void = () => {};
  constructor(private c: AudioContext, salida: AudioNode) { this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(salida); }
  /** Tema que suena ahora. */
  get suena() { return this.act ? this.id : null; }
  volumen(v: number) { const antes = this.vol; this.vol = v; this.pon(); if (v <= 0) this.corta(); else if (antes <= 0 || !this.act) this.arranca(); }
  /** 1 = normal; menos cuando el motor manda. */
  atenua(k: number) { if (k === this.baja) return; this.baja = k; this.pon(); }
  duerme(b: boolean) { this.act?.pausa?.(b); }
  private pon() { this.g.gain.setTargetAtTime(this.vol * this.vol * 1.1 * this.baja, this.c.currentTime, 0.25); }
  private corta(seg = 0.7) { clearTimeout(this.reloj); this.turno++; const a = this.act; if (!a) return; this.act = null; a.calla(seg); }
  ponLista(l: string[]) { this.lista = l.length ? [...l] : [...LISTA0]; if (this.quiere === 'lista' && this.id && !this.lista.includes(this.id)) this.salta(1); else if (this.quiere === 'lista' && this.act) this.programa(); }
  toca(p: Pedido | null) { if (p === this.quiere) return; const antes = this.quiere; this.quiere = p; if (!p) { this.corta(); this.id = null; this.alCambiar(); return; } if (p !== 'lista') this.id = p; else if (antes !== 'lista') this.id = this.lista[Math.floor(Math.random() * this.lista.length)]; this.arranca(); }
  /** Siguiente o anterior de la lista. */
  salta(d: number) { if (this.quiere !== 'lista') return; const n = this.lista.length, i = this.lista.indexOf(this.id ?? ''); this.id = this.lista[i < 0 ? 0 : (i + d + n) % n]; this.arranca(); }
  /** Pone ya una canción, esté o no en la lista. */
  pone(id: string) { if (this.quiere !== 'lista') return; this.id = id; this.arranca(); }
  private programa() { clearTimeout(this.reloj); const v = VUELTA[this.id as Pista]; if (this.quiere === 'lista' && v && this.lista.length > 1) this.reloj = window.setTimeout(() => this.salta(1), Math.max(2, Math.round(80 / v)) * v * 1000); }
  private falla(t: number) { if (t !== this.turno) return; if (this.quiere === 'lista' && ++this.fallas < this.lista.length) this.salta(1); else this.alCambiar(); }
  private arranca() {
    const id = this.id; this.corta(); if (!id || this.vol <= 0) { this.alCambiar(); return; } const t = this.turno, g = this.c.createGain(); g.gain.value = 0; g.connect(this.g); const listo = (v: Voz) => { this.act = v; this.fallas = 0; g.gain.setTargetAtTime(1, this.c.currentTime, 0.35); this.programa(); this.alCambiar(); }, apaga = (seg: number) => g.gain.setTargetAtTime(0, this.c.currentTime, seg / 3);
    if (id.startsWith('mia:')) void archivo(id).then((f) => {
      if (t !== this.turno) return; if (!f) { this.falla(t); return; } const a = new Audio(), u = URL.createObjectURL(f), n = this.c.createMediaElementSource(a); n.connect(g); a.src = u; a.loop = this.lista.length < 2; a.onended = () => { if (t === this.turno) this.salta(1); }; const quita = () => { a.onerror = a.onended = null; a.pause(); a.removeAttribute('src'); a.load(); n.disconnect(); g.disconnect(); URL.revokeObjectURL(u); }; a.onerror = () => { quita(); this.falla(t); };
      a.play().then(() => { if (t !== this.turno) { quita(); return; } listo({ g, calla: (s) => { apaga(s); setTimeout(quita, s * 1600); }, pausa: (b) => { if (b) a.pause(); else void a.play().catch(() => {}); } }); }, () => { quita(); this.falla(t); });
    }); else {
      if (this.buf?.id !== id) this.buf = { id, b: fetch(`./musica/${id}.m4a`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((a) => this.c.decodeAudioData(a)) };
      this.buf.b.then((b) => { if (t !== this.turno) return; const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = INICIO; s.loopEnd = INICIO + VUELTA[id as Pista]; s.connect(g); s.start(0, INICIO); listo({ g, calla: (q) => { apaga(q); s.stop(this.c.currentTime + q * 1.6); } }); }, () => { this.buf = null; this.falla(t); });
    }
  }
}
