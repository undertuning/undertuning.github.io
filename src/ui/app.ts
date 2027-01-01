import { PerspectiveCamera, Scene, Vector2, WebGLRenderer, SRGBColorSpace } from 'three';
import { audio } from '../game/audio';
import { entorno, LucesCoche } from '../game/envmap';
import { Entrada } from '../game/input';
import { apura, RaceView } from '../game/raceView';
import { svgTrazo } from './trazo';
import { Vitrina } from './vitrina';
import { clamp, damp } from '../game/rng';
import { cargarManifest } from '../car/glb';
import { cargaModelo } from '../car/modelos';
import { cargaCoche } from '../car/carga';
import { cargaTrafico } from '../car/trafficModel';
import { nivelInicial, Ritmo } from '../game/ritmo';
import { Damage } from '../car/damage';
import { Carrera, type Modo, type Rival } from '../modes/race';
import { AutoMeet, LobbyScene, PASO_FILA } from '../modes/lobbyScene';
import { registra, vigente } from '../modes/streak';
import { datos, guarda, guardaFantasma, leeFantasma } from '../services/guardado';
import { alcance, hayNube, mandaPendientes, mandaTiempo, tablaGeneral, tablaTramo, visita, type TablaNube } from '../services/nube';
import { derechos, multijugador, ranking } from '../services/local';
import { BridgeTrack } from '../track/bridgeTrack';
import { CityTrack } from '../track/cityTrack';
import { NudoTrack } from '../track/nudoTrack';
import { fechaMX, tramoDe, tramoLibre, type Tramo } from '../track/daily';
import { nombrePista, PISTAS, type TrackId } from '../track/types';
import { PACKS, pieza, PIEZAS, SECCIONES, SLOTS_FIJOS, type Pieza, type Slot } from '../tuning/catalog';
import { GarageScene } from '../tuning/garageScene';
import { AJUSTE0, ajustaFabrica, limpiaPlaca, modeloDe, piezaDe, RANGO, type Ajuste, type Setup } from '../tuning/setup';
import { especificacion, mide } from '../car/especificaciones';
import { convieneGirar, editor, esquema, gira, mandosBase, puedeGirar } from './controles';
import { ICONO, miniatura } from './iconos';
import { conectaMusica, MARCO_MUSICA } from './musica';
import LOGO from './logo.svg?raw';
import { $, esc, h, reloj } from './dom';
import { Hud } from './hud';

const MARCA = `<div class="marca">${LOGO}</div>`;
/** El gas automático es solo para pantallas táctiles; con teclado se acelera a mano. */
const PRUEBA = new URLSearchParams(location.search).has('prueba'), INTRO = new URLSearchParams(location.search).has('intro'), VIT = new URLSearchParams(location.search).has('vitrina');
const MODOS = [{ id: 'carrera4', nombre: 'Carrera de 4', lema: 'Tres bots con coche propio' }, { id: 'versus', nombre: 'Versus', lema: 'Uno contra uno' }, { id: 'contrarreloj', nombre: 'Contrarreloj', lema: 'Tú, el tráfico y el reloj' }, { id: 'fantasma', nombre: 'Contra tu fantasma', lema: 'Persigue tu mejor vuelta' }] as const;
const puedePantalla = () => !!document.documentElement.requestFullscreen, pantalla = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else if (TACTIL()) await gira(); else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* el navegador no quiso */ } };
const TACTIL = () => matchMedia('(pointer: coarse)').matches;
const SUB: Partial<Record<Slot, string>> = { carroceria: 'Carrocería', defensaDelantera: 'Delantera', defensaTrasera: 'Trasera', faldones: 'Faldones', escape: 'Escape', rines: 'Diseño', colorRines: 'Color', llantas: 'Tipo', cara: 'Franja', frenos: 'Discos', caliper: 'Caliper', focosDelanteros: 'Delanteros', focosTraseros: 'Traseros', tinteFocos: 'Tinte luz', tinteTraseros: 'Tinte atrás', cofre: 'Cofre', espejos: 'Espejos' };
/** Encuadre por categoría: [giro del coche, altura, distancia, altura de mira]. */
const ZOOM: Record<string, [number, number, number, number]> = { Coche: [0.65, 1.5, 6.6, 0.6], Pintura: [0.65, 1.7, 7, 0.6], Vinilos: [1.25, 1.5, 6.4, 0.6], Rines: [1.1, 0.8, 4.2, 0.4], Llantas: [1.1, 0.8, 4.2, 0.4], Frenos: [0.92, 0.7, 4, 0.38], Ajuste: [0.95, 0.75, 5.2, 0.42], Motor: [0.3, 1.5, 5.6, 0.6], Escape: [2.6, 0.8, 4.6, 0.45], Llamas: [2.6, 0.8, 5, 0.45], Defensas: [0.4, 1.1, 5.4, 0.45], Spoilers: [2.55, 1.9, 5.6, 0.8], Cofres: [0.25, 2.7, 5.2, 0.6], 'Fibra de carbono': [0.45, 2.6, 5.4, 0.6], Vidrios: [0.8, 1.9, 5.6, 0.8], Focos: [0.3, 1, 4.6, 0.55], Neón: [0.8, 1.2, 6.8, 0.4], Matrícula: [3.14, 1, 4.4, 0.55] };

export class App {
  r: WebGLRenderer; scene = new Scene(); cam = new PerspectiveCamera(42, 1, 0.3, 2600); ui: HTMLElement; ent = new Entrada(); cuadro: (dt: number) => void = () => {}; estado = 'inicio';
  private gar: GarageScene | null = null; lob: LobbyScene | null = null; vista: RaceView | null = null; carrera: Carrera | null = null; private hud: Hud | null = null; private pausa = false; private t0 = 0; private dano: Damage | null = null; private luces: LucesCoche | null = null;
  /** Centro del hueco libre del menú, en fracción del ancho; 0.5 = sin correr. */ private hueco = 0.5; private orb = { y: 1.7, d: 7, m: 0.6, ty: 1.7, td: 7, tm: 0.6, yaw: 0 }; private demo: Setup | null = null; private wake: { release(): Promise<void> } | null = null;
  // rendimiento
  ritmo: Ritmo; pruebas = false; private verFps = new URLSearchParams(location.search).has('fps') ? h('<div class="fps num"></div>') : null;

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.ui = ui; if (!datos.mandos) { datos.mandos = mandosBase(); datos.ajustes.autoGas = true; } this.r = new WebGLRenderer({ canvas, antialias: datos.ajustes.calidad === 'alto' || (datos.ajustes.calidad === 'auto' && datos.ajustes.nivel !== 0), powerPreference: 'high-performance', stencil: false }); this.r.outputColorSpace = SRGBColorSpace; this.r.info.autoReset = true; this.ritmo = new Ritmo(2, true, (n) => { if (datos.ajustes.calidad === 'auto') { datos.ajustes.nivel = n; guarda(); } this.tam(); this.vista?.calidad(n); }); this.aplicaAjustes(); this.tam(); addEventListener('resize', () => this.tam());
    addEventListener('pointerdown', () => audio.inicia(), { passive: true }); addEventListener('keydown', () => audio.inicia()); document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.ajusta(0, true); audio.duerme(true); if (this.estado === 'carrera') this.pausar(); } else { audio.ajusta(datos.ajustes.volumen, datos.ajustes.silencio); audio.duerme(false); } }); this.gestos(canvas);
    this.ent.alAccion = (a) => { if (this.estado !== 'carrera') return; if (a === 'pausa') this.pausa ? this.seguir() : this.pausar(); if (a === 'rescate' && !this.pausa) this.carrera?.rescata(); };
  }
  async arranca(tocado = false) {
    if (tocado) { audio.inicia(); this.girado = true; }
    this.ui.replaceChildren(h(`<div class="carga">${MARCA}<div class="bar"><i style="width:20%"></i></div></div>`)); await document.fonts?.ready; await Promise.all([document.fonts?.load('800 italic 40px "Barlow Condensed"'), document.fonts?.load('600 20px "Barlow Condensed"'), document.fonts?.load('20px Knewave'), document.fonts?.load('20px "Sedgwick Ave Display"')]).catch(() => {}); await Promise.all([cargarManifest(), cargaCoche(datos.setup, true)]); if (tocado || (PRUEBA && !INTRO)) this.inicio(); else this.portada(); setInterval(() => void this.late(), 60000); let nf = 0;
    const loop = (t: number) => { requestAnimationFrame(loop); if (this.pruebas || document.hidden) return; const dt = this.ritmo.tic(t, this.estado === 'carrera' && !this.pausa); if (!dt) return; this.cuadro(dt); if (++nf % 45 === 0) this.muestraFps(); }; requestAnimationFrame(loop);
  }
  // ------------------------------------------------------------- pantalla y calidad
  private gpu() { const g = this.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); }
  private calAct = ''; private aplicaAjustes() { const a = datos.ajustes; audio.ajusta(a.volumen, a.silencio); audio.musicaVol(a.musica); audio.musicaLista(a.lista); audio.tipoMotor(piezaDe(datos.setup, 'motor').forma!); this.ent.autoGas = a.autoGas && TACTIL(); if (a.calidad === this.calAct) return; if (this.calAct) delete a.nivel; this.calAct = a.calidad; const n = navigator as { deviceMemory?: number; hardwareConcurrency?: number }; this.ritmo.configura(a.calidad === 'alto' ? 2 : a.calidad === 'rendimiento' ? 0 : a.nivel ?? nivelInicial(this.gpu(), n.deviceMemory, n.hardwareConcurrency), a.calidad === 'auto'); }
  tam() { const w = innerWidth, hh = innerHeight, tope = datos.ajustes.calidad === 'alto' ? 2 : [1, 1.35, 1.75][this.ritmo.nivel]; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, tope)); this.r.setSize(w, hh, false); this.cam.aspect = w / hh; this.cam.updateProjectionMatrix(); if (this.estado === 'inicio') this.centra(); this.vista?.cam.aspecto(w, hh); }
  private muestraFps() { if (!this.verFps) return; const q = this.ritmo; this.verFps.textContent = `${Math.round(q.fps)} de ${Math.round(q.meta)} fps, ${q.tirones} tirones, nivel ${['ligero', 'medio', 'alto'][q.nivel]}, ${this.r.info.render.calls} dibujos, ${Math.round(this.r.info.render.triangles / 1000)}k tri, ×${this.r.getPixelRatio().toFixed(2)}`; if (!this.verFps.isConnected) document.body.append(this.verFps); }
  private limpia() { this.nVit++; const fondo = !!this.vit; this.vit = null; if (fondo) this.tam(); apura(); this.ui.replaceChildren(); this.gar?.dispose(); this.gar = null; this.lob?.dispose(); this.lob = null; this.vista?.dispose(); this.vista = null; this.hud = null; this.scene = new Scene(); this.ent.activa = false; this.ent.suelta(); audio.motor(0, 0, 0, 0, false); }
  aviso(t: string) { this.ui.querySelector('.aviso')?.remove(); const e = h(`<div class="aviso" role="status">${esc(t)}</div>`); this.ui.append(e); setTimeout(() => e.remove(), 2600); }
  private ambiente(k: 'garaje' | 'noche') { this.luces = new LucesCoche(k); this.scene.add(this.luces); this.scene.environment = entorno(this.r, k); this.scene.environmentIntensity = k === 'noche' ? 1.35 : 1.1; }

  // ------------------------------------------------------------- escena de garaje (fondo de menús)
  private ponGaraje() {
    if (this.gar) return; this.limpia(); this.gar = new GarageScene(datos.setup); this.scene.add(this.gar.group); this.ambiente('garaje'); if (this.dano) this.gar.auto.syncDamage(this.dano);
    this.cuadro = (dt) => { const g = this.gar!, o = this.orb, v = this.cam.aspect < 0.8, k = v ? 1.42 : 1; g.update(dt); o.y = damp(o.y, o.ty, 6, dt); o.d = damp(o.d, o.td, 6, dt); o.m = damp(o.m, o.tm, 6, dt); const baja = this.estado === 'garaje' ? (v ? -0.55 : -0.35) : v ? -0.35 : 0, lado = !v && this.estado !== 'garaje' && this.estado !== 'inicio' ? -1.5 : 0; this.cam.fov = v ? 59 : 42; this.cam.position.set(lado, o.y, Math.min(9.7, o.d * k)); this.cam.lookAt(lado, o.m + baja, 0); if (this.estado === 'inicio' && !v) this.cam.setViewOffset(innerWidth, innerHeight, (0.5 - this.hueco) * innerWidth, this.hueco < 0.5 ? -innerHeight * 0.06 : 0, innerWidth, innerHeight); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.r.render(this.scene, this.cam); };
  }
  private gestos(c: HTMLCanvasElement) {
    const P = new Map<number, [number, number]>(); let mov = 0, d0 = 0;
    c.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); mov = 0; d0 = 0; });
    c.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; mov += Math.abs(dx) + Math.abs(dy); P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) this.orb.td = clamp(this.orb.td * (d0 / d), 3.4, 9); d0 = d; return; }
      if (this.gar) { this.gar.giro.rotation.y += dx * 0.009; this.gar.pausa = 4; this.orb.ty = clamp(this.orb.ty + dy * 0.012, 0.45, 4.6); } if (this.lob) { this.lobX = clamp(this.lobX - dx * 0.02, -(this.lob.autos.length - 1) * PASO_FILA, 0); this.lobAuto = false; } });
    const fin = (e: PointerEvent) => { P.delete(e.pointerId); if (e.type === 'pointerup' && mov < 9 && this.lob) { const i = this.lob.toca(new Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), this.cam); if (i >= 0) this.ficha(i); } }; c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('wheel', (e) => { this.orb.td = clamp(this.orb.td + e.deltaY * 0.004, 3.4, 9); }, { passive: true });
  }

  // ------------------------------------------------------------- inicio
  /** Portada: el primer toque enciende el sonido (los navegadores no dejan antes). */
  private portada() { this.estado = 'inicio'; this.ponGaraje(); audio.musica('lista'); const e = h(`<button class="toque" aria-label="Empezar"><h1 aria-label="Undertuning">${MARCA}</h1><p>Toca para empezar</p></button>`); this.ui.replaceChildren(e); e.onclick = () => { audio.inicia(); audio.boton(); this.inicio(); }; }
  inicio() {
    setTimeout(() => void cargaTrafico(), 2500); // se baja mientras eliges, para que la carrera no espere
    this.estado = 'inicio'; this.demo = null; if (!this.vit) { this.ponGaraje(); this.gar!.pon(datos.setup); } Object.assign(this.orb, { ty: 1.7, td: 7, tm: 0.6 }); const hoy = fechaMX(), t = tramoDe(hoy), m = datos.mejores[t.id], dias = vigente(datos.racha, hoy);
    const c = datos.setup.piezas.carroceria, f = mide(c), I = (k: string) => `<i class="ic">${ICONO[k]}</i>`; audio.musica('lista'); audio.musicaBaja(1);
    const e = h(`<div class="inicio"><div class="cab"><h1 aria-label="Undertuning">${MARCA}</h1><div class="lado"><div class="chicos"><button class="racha" data-r aria-label="Racha de ${dias} días">${I('fuego')}<span class="num">${dias}</span></button>${puedePantalla() ? `<button class="redondo solo-tactil" data-pc aria-label="Pantalla completa">${ICONO.pantalla}</button>` : ''}</div><div class="linea oculto" data-gente></div></div></div>
      <div class="cuerpo"><nav class="menu">
        <button data-g>${I('coche')}<span>Garaje<small>${esc(pieza(c)!.nombre)}, ${f.vmax} km/h</small></span></button><button data-l>${I('meet')}<span>Meet<small>Bajo el puente</small></span></button><button data-k>${I('trofeo')}<span>Ranking</span></button><button data-mu>${I('nota')}<span>Música</span></button><button data-t>${I('tienda')}<span>Tienda</span></button><button data-a>${I('ajustes')}<span>Ajustes</span></button></nav>
      <section class="salida"><button class="dia" data-dia>${I('fuego')}<div><small>Tramo de hoy, ${nombrePista(t.pista)}</small><h2>${esc(t.nombre)}</h2></div><div>${m ? `<small>Tu mejor</small><div class="num">${reloj(m)}</div>` : '<div class="corre">Correr</div>'}</div></button>
        <div class="sel" data-sm><button data-d="-1" aria-label="Modo anterior">${ICONO.izq}</button><div data-modo></div><button data-d="1" aria-label="Modo siguiente">${ICONO.der}</button></div>
        <div class="sel pista" data-sp><button data-d="-1" aria-label="Pista anterior">${ICONO.izq}</button><div data-pista></div><button data-d="1" aria-label="Pista siguiente">${ICONO.der}</button></div>
        <button class="largada" data-ir><span>Correr</span>${ICONO.avanza}</button></section></div></div>`);
    this.ui.replaceChildren(e); this.centra(); const on = (q: string, f: () => void) => { const b = $(e, q); if (b) b.onclick = () => { audio.inicia(); audio.boton(); f(); }; };
    on('[data-dia]', () => this.corre('contrarreloj', t)); on('[data-l]', () => void this.meet()); on('[data-g]', () => this.garaje()); on('[data-t]', () => this.tienda()); on('[data-k]', () => void this.tabla()); on('[data-a]', () => this.ajustes()); on('[data-mu]', () => { conectaMusica(this.hoja(MARCO_MUSICA), (t) => this.aviso(t)); }); on('[data-r]', () => this.verRacha()); on('[data-pc]', () => void pantalla()); void this.late();
    const gira2 = (q: string, L: readonly { id: string }[], k: 'modo' | 'pista') => $(e, q).querySelectorAll<HTMLElement>('button').forEach((b) => (b.onclick = () => { audio.inicia(); audio.boton(); const n = L.length, i = L.findIndex((x) => x.id === datos.ajustes[k]); datos.ajustes[k] = L[(i + +b.dataset.d! + n) % n].id; guarda(); this.pintaSalida(); })); gira2('[data-sm]', MODOS, 'modo'); gira2('[data-sp]', PISTAS, 'pista');
    $(e, '[data-ir]').onclick = () => { audio.inicia(); audio.boton(); const o = this.eleccion(); if (o.modo === 'fantasma') { if (!leeFantasma(`libre-${o.pista}`)) { this.aviso('Aún no tienes vuelta grabada aquí. Corre una vez en Contrarreloj.'); return; } void this.corre('versus', tramoLibre(o.pista), true); } else void this.corre(o.modo, tramoLibre(o.pista)); }; this.pintaSalida(); this.haceVitrina();
  }
  /** Acostado, el coche se para en el hueco entre el menú y las tarjetas, a la distancia que quepa completo. */
  private centra() {
    const m = this.ui.querySelector('.menu'), t = this.ui.querySelector('.salida'); this.hueco = 0.5; if (!m || !t || innerWidth < innerHeight) return; const a = m.getBoundingClientRect().right, b = t.getBoundingClientRect().left, w = Math.max(0.16, (b - a) / innerWidth); if (b < innerWidth * 0.4) return;
    this.hueco = clamp((a * 0.55 + b * 0.45) / innerWidth, 0.3, 0.55); this.orb.td = clamp(4.3 / (w * 0.768 * (innerWidth / innerHeight)), 6.6, 9.7); this.orb.tm = 0.7; if (this.gar && this.gar.pausa < 6) { this.gar.giro.rotation.y = 0.5; this.gar.pausa = 6; }
  }
  private eleccion() { const a = datos.ajustes; return { modo: (MODOS.some((m) => m.id === a.modo) ? a.modo : 'carrera4') as (typeof MODOS)[number]['id'], pista: (PISTAS.some((p) => p.id === a.pista) ? a.pista : 'nudo') as TrackId }; }
  /** Deja elegido un modo y una pista en el menú. */
  prefiere(modo: string, pista: string) { datos.ajustes.modo = modo; datos.ajustes.pista = pista; guarda(); this.pintaSalida(); }
  private pintaSalida() {
    const e = this.ui.querySelector<HTMLElement>('.salida'); if (!e) return; const o = this.eleccion(), M = MODOS.find((q) => q.id === o.modo)!, P = PISTAS.find((q) => q.id === o.pista)!, mej = datos.mejores[`libre-${o.pista}`], tr = this.pista(tramoLibre(o.pista));
    $(e, '[data-modo]').innerHTML = `<small>Modo</small><b>${M.nombre}</b><small>${M.lema}</small>`; $(e, '[data-pista]').innerHTML = `${svgTrazo(o.pista)}<div><b>${P.nombre}</b><small>${(tr.largo / 1000).toFixed(1)} km. ${P.lema}</small><small class="mej">${mej ? `Tu mejor: <span class="num">${reloj(mej)}</span>` : 'Sin tiempo todavía'}</small></div>`;
  }
  // --- carrera en vivo de fondo
  private vit: Vitrina | null = null; private nVit = 0; private vitOk = true;
  private haceVitrina() {
    if (this.vit || !this.vitOk || this.ritmo.nivel === 0 || (PRUEBA && !VIT) || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const n = ++this.nVit;
    setTimeout(async () => {
      if (n !== this.nVit || this.estado !== 'inicio') return; const v = new Vitrina(this.r, structuredClone(datos.setup), Math.min(this.ritmo.nivel, 1) as 1); v.vista.cam.aspecto(innerWidth, innerHeight);
      try { await v.prepara(); } catch (e) { console.warn('Sin carrera de fondo', e); this.vitOk = false; if (n === this.nVit) v.vista.dispose(); return; } if (n !== this.nVit || this.estado !== 'inicio') { v.vista.dispose(); return; }
      const velo = h('<div class="fundido"></div>'); document.body.append(velo); await new Promise((ok) => setTimeout(ok, 260)); setTimeout(() => velo.classList.add('ido'), 60); setTimeout(() => velo.remove(), 700); if (n !== this.nVit || this.estado !== 'inicio') { v.vista.dispose(); return; }
      this.gar?.dispose(); this.gar = null; this.scene = new Scene(); this.vit = v; this.vista = v.vista; let t0 = 0, nc = -25, suma = 0, k = 0; const base = this.r.getPixelRatio(), M = [1, 0.8, 0.64, 0.5];
      // todos los cuadros que dé la pantalla; si el teléfono no alcanza, primero baja la resolución del fondo y no la fluidez
      this.cuadro = (dt) => { const t = performance.now(), d = t - t0; t0 = t; if (d < 200 && ++nc > 0) suma += d; if (nc >= 45) { if (suma / nc > (1000 / this.ritmo.meta) * 1.1 && k < M.length - 1) { this.r.setPixelRatio(base * M[++k]); if (k === 2) v.vista.sinEspejo(); this.r.setSize(innerWidth, innerHeight, false); } nc = -8; suma = 0; } v.cuadro(dt); };
    }, PRUEBA ? 200 : 1100);
  }

  private hoja(html: string): HTMLElement { const v = h('<div class="velo"></div>'), e = h(`<div class="hoja" role="dialog">${html}</div>`), cierra = () => { v.remove(); e.remove(); }; v.onclick = cierra; this.ui.append(v, e); const x = $(e, '[data-x]'); if (x) x.onclick = cierra; return e; }
  private verRacha() { const hoy = fechaMX(), d = vigente(datos.racha, hoy); this.hoja(`<div class="fila"><h2>Racha: ${d} ${d === 1 ? 'día' : 'días'}</h2><button class="x" data-x>Cerrar</button></div><p>Termina el tramo del día para sumar. El día cambia a medianoche en Ciudad de México. Tu mejor racha: ${datos.racha.mejor}. Lo que ganas no se pierde.</p><table>${PIEZAS.filter((p) => p.origen === 'racha').sort((a, b) => a.dias! - b.dias!).map((p) => `<tr class="${derechos.tiene(p.id) ? 'yo' : ''}"><td>${esc(p.nombre)}</td><td class="tenue">${p.categoria}</td><td>${derechos.tiene(p.id) ? 'Tuya' : `${p.dias} días`}</td></tr>`).join('')}</table>`); }
  private async tabla(ini = 'dia') {
    const op = (o: string, n: string, k: string) => `<button class="op" data-o="${o}"><i class="ic">${ICONO[k]}</i><h3>${n}</h3></button>`, e = this.hoja(`<div class="fila"><h2>Ranking</h2><button class="x" data-x>Cerrar</button></div><div class="ops rk">${op('dia', 'Hoy', 'fuego')}${op('nudo', 'El Nudo', 'carrera')}${op('puente', 'Puente', 'carrera')}${op('ciudad', 'Ciudad', 'luz')}${hayNube ? op('global', 'Global', 'trofeo') : ''}</div><p class="alcance oculto" data-al></p><table data-tb></table><p class="tenue" data-pie></p>`); let act = '';
    const S = (ms: number) => `${(ms / 1000).toFixed(2)} s`, auto = (c: string | null) => (c && pieza(c) ? `<small class="tenue">${esc(pieza(c)!.nombre)}</small>` : '');
    const local = async (t: Tramo, nota: string) => { $(e, '[data-tb]').innerHTML = (await ranking.top(t.id, this.baseDe(t), 11)).map((x, i) => `<tr class="${x.yo ? 'yo' : ''}"><td class="num">${i + 1}</td><td>${esc(x.nombre)} ${x.bot ? '<span class="tagbot">BOT</span>' : ''}</td><td class="num">${reloj(x.tiempo)}</td></tr>`).join(''); $(e, '[data-pie]').textContent = nota; };
    const pinta = async (k: string) => {
      act = k; e.querySelectorAll<HTMLElement>('.op').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.o === k))); const t = k === 'dia' ? tramoDe(fechaMX()) : tramoLibre((k === 'global' ? 'puente' : k) as TrackId), al = $(e, '[data-al]'); al.classList.add('oculto');
      if (!hayNube) { await local(t, 'Por ahora vive en este teléfono. Los nombres con etiqueta BOT son tiempos simulados.'); return; } $(e, '[data-tb]').innerHTML = '<tr><td class="tenue">Buscando tiempos…</td></tr>'; $(e, '[data-pie]').textContent = '';
      try {
        const d = k === 'global' ? await tablaGeneral() : await tablaTramo(t.id); if (act !== k || !e.isConnected) return; const p0 = d.filas[0]; let ant = 0;
        $(e, '[data-tb]').innerHTML = d.filas.map((f) => { const corte = f.puesto > ant + 1 ? '<tr class="corte"><td colspan="3">···</td></tr>' : ''; ant = f.puesto; return `${corte}<tr class="${f.yo ? 'yo' : ''}"><td class="num p${f.puesto}">${f.puesto}</td><td>${esc(f.nombre)}${f.yo ? ' (tú)' : ''} ${auto(f.coche)}</td><td class="num">${k === 'global' ? `${f.puntos} pts` : `${reloj(f.ms / 1000)}${f.puesto > 1 ? `<small class="tenue">+${S(f.ms - p0.ms)}</small>` : ''}`}</td></tr>`; }).join('') || '<tr><td>Nadie ha corrido este tramo. Sé el primero.</td></tr>';
        if (k !== 'global') { const x = alcance(d, S); al.textContent = x; al.classList.toggle('oculto', !x); } $(e, '[data-pie]').textContent = k === 'global' ? `${d.total} jugadores. 1000 puntos al mejor de cada pista; los demás, según qué tan cerca queden.` : `${d.total} ${d.total === 1 ? 'jugador' : 'jugadores'} con tiempo. Son personas, no bots.`;
      } catch { if (act === k && e.isConnected) await local(t, 'Sin conexión con el ranking global. Estos son los de tu teléfono y de los bots.'); }
    };
    e.querySelectorAll<HTMLElement>('.op').forEach((b) => (b.onclick = () => { audio.boton(); void pinta(b.dataset.o!); })); await pinta(ini);
  }
  /** Cuánta gente ha entrado y cuánta hay ahora. */
  private gente: { total: number; ahora: number } | null = null; private tGente = 0;
  private pintaGente() { const q = this.ui.querySelector<HTMLElement>('[data-gente]'), g = this.gente; if (q && g) { q.innerHTML = `<b>${g.ahora} en línea</b> <span>${g.total} ${g.total === 1 ? 'jugador' : 'jugadores'} en total</span>`; q.classList.remove('oculto'); } }
  private async late() { if (!hayNube || document.hidden || Date.now() - this.tGente < 45000) { this.pintaGente(); return; } this.tGente = Date.now(); try { this.gente = await visita(); this.pintaGente(); await mandaPendientes(); } catch { /* sin conexión */ } }
  private pideNombre(): Promise<void> { return new Promise((ok) => { const e = h(`<div class="centro nom"><h2>¿Cómo te llamas?</h2><p>Con este nombre sales en el ranking. Usa un apodo; todos lo pueden ver.</p><input type="text" maxlength="14" placeholder="Tu apodo" aria-label="Tu apodo"><button class="btn pri" data-s>Guardar</button><button class="liga" data-n>Ahora no</button></div>`), i = $(e, 'input') as unknown as HTMLInputElement, fin = () => { e.remove(); ok(); }; $(e, '[data-s]').onclick = () => { const n = i.value.replace(/[^\p{L}\p{N} _.-]/gu, '').trim(); if (!n) { i.focus(); return; } datos.ajustes.nombre = n; guarda(); fin(); }; $(e, '[data-n]').onclick = fin; this.ui.append(e); }); }
  /** Tras la meta: manda el tiempo y dice a quién te falta alcanzar. */
  private async enLinea(id: string, t: number, cont: HTMLElement) {
    if (!hayNube) return; if (datos.ajustes.nombre === 'Tú') await this.pideNombre(); if (datos.ajustes.nombre === 'Tú') { cont.textContent = 'Ponte un nombre en Ajustes para salir en el ranking.'; return; } cont.textContent = 'Enviando tu tiempo…'; let d: TablaNube | null = await mandaTiempo(id, t); if (d) try { d = await tablaTramo(id, 1); } catch { /* queda la respuesta del envío */ } if (!cont.isConnected) return; if (!d) { cont.textContent = 'Sin conexión. Tu tiempo se enviará después.'; return; }
    const S = (ms: number) => `${(ms / 1000).toFixed(2)} s`, yo = d.filas.find((f) => f.yo); cont.innerHTML = yo ? `<b class="num">${yo.puesto}º</b><div><span>de ${d.total} en el mundo${yo.ms < Math.round(t * 1000) ? `, con tu mejor de ${reloj(yo.ms / 1000)}` : ''}</span><strong>${esc(alcance(d, S))}</strong></div>` : ''; cont.classList.add('listo'); cont.onclick = () => void this.tabla(id.startsWith('dia') ? 'dia' : id.slice(6));
  }
  private baseDe(t: Tramo) { const tr = this.pista(t); return tr.id === 'puente' ? 6 + tr.largo / 55.5 : 5 + tr.largo / (tr.id === 'nudo' ? 36 : 30.5); }
  /** Abre el editor de botones encima de lo que haya. */
  private acomoda() { editor(this.ui, () => { this.ent.autoGas = datos.ajustes.autoGas && TACTIL(); this.hud?.mandos.coloca(); this.aviso('Botones guardados.'); }); }
  private ajustes() {
    const a = datos.ajustes, e = this.hoja(`<div class="fila"><h2>Ajustes</h2><button class="x" data-x>Cerrar</button></div><label class="aj">Tu nombre <input type="text" maxlength="14" value="${esc(a.nombre)}" style="width:55%" data-n></label><label class="aj">Volumen <input type="range" min="0" max="1" step="0.05" value="${a.volumen}" data-v></label><label class="aj">Música <input type="range" min="0" max="1" step="0.05" value="${a.musica}" data-mu></label><label class="aj">Silencio <input type="checkbox" ${a.silencio ? 'checked' : ''} data-s></label><label class="aj solo-tactil">Botones <select data-esq><option value="sencillo">Sencillo: acelera solo</option><option value="completo">Completo: con gas</option></select></label><button class="btn solo-tactil" data-ed>Acomodar botones</button><label class="aj">Vibración <input type="checkbox" ${a.vibracion ? 'checked' : ''} data-b></label><label class="aj">Desenfoque de velocidad <input type="checkbox" ${a.borroso ? 'checked' : ''} data-bo></label><label class="aj">Gráficos <select data-c><option value="auto">Automático</option><option value="alto">Alto</option><option value="rendimiento">Rendimiento</option></select></label><p class="tenue">Los gráficos no cambian los tiempos. <span class="num">${Math.round(this.ritmo.fps)}</span> fps ahora.</p><button class="btn" data-tu>Ver los controles en la próxima carrera</button>`);
    ($(e, '[data-c]') as unknown as HTMLSelectElement).value = a.calidad; const I = (q: string) => $(e, q) as unknown as HTMLInputElement, lee = () => { a.nombre = I('[data-n]').value.replace(/[<>&~]/g, '').trim() || 'Tú'; a.volumen = +I('[data-v]').value; a.musica = +I('[data-mu]').value; a.silencio = I('[data-s]').checked; a.vibracion = I('[data-b]').checked; a.borroso = I('[data-bo]').checked; a.calidad = I('[data-c]').value as never; this.aplicaAjustes(); this.tam(); guarda(); }; e.oninput = lee; e.onchange = lee; const q = $(e, '[data-esq]') as unknown as HTMLSelectElement; q.value = (datos.mandos ??= mandosBase()).esquema; q.onchange = () => { esquema(q.value as 'sencillo'); this.ent.autoGas = a.autoGas && TACTIL(); this.aviso('Listo. Puedes acomodarlos a tu gusto.'); }; $(e, '[data-ed]').onclick = () => { ($(e, '[data-x]') as HTMLButtonElement).click(); this.acomoda(); }; $(e, '[data-tu]').onclick = () => { a.tutorial = false; guarda(); this.aviso('Listo. Saldrán al arrancar.'); };
  }

  // ------------------------------------------------------------- garaje
  /** Categorías útiles para el coche puesto: los de kit propio no cambian defensas, cofre ni alerón. */
  private lista(c: string) { const m = modeloDe(this.demo ?? datos.setup); return PIEZAS.filter((p) => p.categoria === c && !(m ? SLOTS_FIJOS.includes(p.slot) : p.fabrica)); }
  /** Datos medidos con la física de la carrera; la barra compara contra los demás coches. */
  private stats(id: string) {
    const f = mide(id), T = PIEZAS.filter((p) => p.slot === 'carroceria').map((p) => mide(p.id)), fila = (n: string, k: keyof typeof f, v: string, inv = false) => { const L = T.map((q) => q[k]), a = Math.min(...L), b = Math.max(...L), q = (f[k] - a) / (b - a || 1); return `<dt>${n}</dt><dd><i><b style="transform:scaleX(${(0.18 + 0.82 * (inv ? 1 - q : q)).toFixed(3)})"></b></i><span>${v}</span></dd>`; };
    return `<h3>${esc(pieza(id)!.nombre)}</h3><p class="firma">${esc(especificacion(id).tipo)}</p><dl>${fila('Punta', 'vmax', `${f.vmax} km/h`)}${fila('0 a 100', 'a100', `${f.a100.toFixed(2)} s`, true)}${fila('Frenado', 'freno', `${f.freno.toFixed(1)} m`, true)}${fila('Agarre', 'agarre', `${f.agarre.toFixed(2)} g`)}${fila('Derrape', 'derrape', `${f.derrape} de 10`)}</dl>`;
  }
  /** Controles de medidas: diámetro, offset, altura y camber. Se ven al momento. */
  private medidas() {
    const A = datos.setup.ajuste, U: [keyof Ajuste, string, (v: number) => string][] = [['diamD', 'Rin delantero', (v) => `${v}"`], ['diamT', 'Rin trasero', (v) => `${v}"`], ['offD', 'Offset delantero', (v) => `ET ${v}`], ['offT', 'Offset trasero', (v) => `ET ${v}`], ['altura', 'Altura', (v) => `${v > 0 ? '+' : ''}${v} mm`], ['camber', 'Camber', (v) => `${v}°`]];
    const e = h(`<div class="medidas">${U.map(([k, n]) => `<label><span>${n}<b data-b="${k}"></b></span><input type="range" min="${RANGO[k][0]}" max="${RANGO[k][1]}" step="${RANGO[k][2]}" data-m="${k}"></label>`).join('')}<div class="pie"><button class="btn" data-cero>De serie</button><small class="tenue">Menos ET saca el rin. Solo cambia la apariencia.</small></div></div>`);
    const lee = () => { for (const [k, , t] of U) { const i = $(e, `[data-m=${k}]`) as unknown as HTMLInputElement, v = datos.setup.ajuste[k]; i.value = String(k.startsWith('off') ? RANGO[k][0] + RANGO[k][1] - v : v); $(e, `[data-b=${k}]`).textContent = t(v); } }; void A;
    e.querySelectorAll<HTMLInputElement>('input').forEach((i) => (i.oninput = () => { const k = i.dataset.m as keyof Ajuste, q = structuredClone(datos.setup), v = k.startsWith('off') ? RANGO[k][0] + RANGO[k][1] - +i.value : +i.value; if (q.ajuste[k] === v) return; q.ajuste[k] = v; this.pon(q); lee(); })); $(e, '[data-cero]').onclick = () => { audio.boton(); const q = structuredClone(datos.setup); q.ajuste = { ...AJUSTE0 }; this.pon(q); lee(); }; lee(); return e;
  }
  garaje(cat: string = 'Coche') {
    this.estado = 'garaje'; this.ponGaraje(); audio.musica('lista'); audio.musicaBaja(0.8); const s = (): Setup => this.demo ?? datos.setup, e = h(`<div class="taller"><div class="barra"><button class="x" data-x>Salir</button><h2>Garaje</h2><button class="btn pri ${this.dano ? '' : 'oculto'}" data-rep>Reparar gratis</button><button class="x ${this.dano ? 'oculto' : ''}" data-tienda>Tienda</button></div><div class="stats" data-st></div><nav class="secc" role="tablist"></nav><div class="gar"><div class="cats"></div><div class="piezas" data-pz></div></div></div>`); this.ui.replaceChildren(e);
    const hay = (c: string) => c === 'Ajuste' || this.lista(c).length > 0, pinta = (c: string, enfoca = true) => {
      const X = SECCIONES.filter((q) => q.cats.some(hay)); let act = X.find((q) => q.cats.includes(c as never)); if (!act) act = X[0]; if (!hay(c)) c = act.cats.find(hay)!; cat = c;
      const nav = $(e, '.secc'), clave = X.map((q) => q.id).join(); if (nav.dataset.k !== clave) { nav.dataset.k = clave; nav.innerHTML = X.map((q) => `<button role="tab" data-c="${q.id}">${ICONO[q.icono]}<span>${q.id}</span></button>`).join(''); nav.querySelectorAll<HTMLElement>('button').forEach((b) => (b.onclick = () => { audio.boton(); pinta(X.find((q) => q.id === b.dataset.c)!.cats.find(hay)!); })); } nav.querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.c === act!.id)));
      const sub = act.cats.filter(hay), cs = $(e, '.cats'); cs.classList.toggle('oculto', sub.length < 2); cs.innerHTML = sub.map((q) => `<button data-c="${q}" aria-pressed="${q === c}">${q}</button>`).join(''); cs.querySelectorAll<HTMLElement>('button').forEach((b) => (b.onclick = () => { audio.boton(); pinta(b.dataset.c!); }));
      if (enfoca) { const [g, y, d, m] = ZOOM[c]; Object.assign(this.orb, { ty: y, td: d, tm: m }); this.gar!.giro.rotation.y = g; this.gar!.pausa = c === 'Coche' ? 2 : 8; }
      const st = $(e, '[data-st]'); st.classList.toggle('oculto', c !== 'Coche'); if (c === 'Coche') st.innerHTML = this.stats(s().piezas.carroceria);
      const pz = $(e, '[data-pz]'), x = pz.scrollLeft; pz.innerHTML = ''; pz.dataset.t = c; if (c === 'Ajuste') { pz.append(this.medidas()); return; } const L = this.lista(c), slots = [...new Set(L.map((p) => p.slot))], colRin = piezaDe(s(), 'colorRines').color!;
      if (c === 'Matrícula') { const f = h(`<div class="campo"><span>Texto de tu placa</span><input type="text" maxlength="8" value="${esc(s().placa)}" aria-label="Texto de la placa" autocapitalize="characters"></div>`), i = $(f, 'input') as unknown as HTMLInputElement; i.onchange = () => { const q = structuredClone(datos.setup); q.placa = limpiaPlaca(i.value) || 'UT-2026'; i.value = q.placa; this.pon(q); }; pz.append(f); }
      if (c === 'Vinilos') { const f = h(`<div class="campo corto"><span>Color</span><input type="color" value="${s().vinilColor}" aria-label="Color del vinil"></div>`), i = $(f, 'input') as unknown as HTMLInputElement; i.oninput = () => { const q = structuredClone(datos.setup); q.vinilColor = i.value; this.pon(q); }; pz.append(f); }
      if (c === 'Llantas' && s().piezas.cara !== 'cara_nada') { const f = h(`<div class="campo franja"><label>Ancho<input type="range" min="${RANGO.franja[0]}" max="${RANGO.franja[1]}" step="2" data-f="franja"></label><label>Posición<input type="range" min="0" max="100" step="2" data-f="franjaP"></label></div>`); f.querySelectorAll<HTMLInputElement>('input').forEach((i) => { const k = i.dataset.f as 'franja'; i.value = String(s().ajuste[k]); i.oninput = () => { const q = structuredClone(datos.setup); q.ajuste[k] = +i.value; this.pon(q); }; }); pz.append(f); }
      for (const sl of slots) { if (slots.length > 1) pz.append(h(`<div class="sub">${SUB[sl] ?? sl}</div>`)); for (const p of L.filter((q) => q.slot === sl)) { const tiene = derechos.tiene(p.id), puesto = s().piezas[sl] === p.id, pie = tiene ? '' : p.origen === 'racha' ? `Racha ${p.dias}` : `$${p.precioMXN} demo`, b = h(`<button class="pz ${tiene ? '' : 'no'}" aria-pressed="${puesto}" data-id="${p.id}"><i>${miniatura(p, colRin)}</i><span>${esc(p.nombre)}</span>${pie ? `<small>${pie}</small>` : ''}</button>`); b.onclick = async () => { await this.elige(p); if (p.slot === 'motor') { audio.tipoMotor(p.forma!); audio.prueba((k) => this.gar?.llama(k)); } if (p.slot === 'flama') { audio.petardeo(); this.gar?.llama(1); } if (p.slot === 'escape') this.gar?.llama(1); if (this.estado === 'garaje' && e.isConnected) pinta(cat, false); }; pz.append(b); } }
      if (enfoca) { const on = pz.querySelector<HTMLElement>('.pz[aria-pressed=true]'); pz.scrollLeft = on ? Math.max(0, on.offsetLeft - pz.clientWidth / 2 + 50) : 0; } else pz.scrollLeft = x;
    };
    $(e, '[data-x]').onclick = () => { audio.callaPrueba(); this.quitaDemo(); this.inicio(); }; $(e, '[data-tienda]').onclick = () => { this.quitaDemo(); this.inicio(); this.tienda(); }; $(e, '[data-rep]').onclick = (ev) => { this.dano = null; this.gar!.auto.repair(); this.gar!.auto.syncDamage(new Damage()); this.gar!.pon(datos.setup); (ev.target as HTMLElement).classList.add('oculto'); $(e, '[data-tienda]').classList.remove('oculto'); audio.checkpoint(); this.aviso('Como nuevo. Reparar siempre es gratis.'); }; pinta(cat);
  }
  private pon(q: Setup) { datos.setup = q; audio.tipoMotor(piezaDe(q, 'motor').forma!); this.demo = null; guarda(); this.gar?.pon(q); if (this.dano) this.gar?.auto.syncDamage(this.dano); }
  private quitaDemo() { if (this.demo) { this.demo = null; this.gar?.pon(datos.setup); } }
  private nElige = 0;
  private async elige(p: Pieza) {
    audio.boton(); if (p.modelo && !(await cargaModelo(p.modelo))) { this.aviso('No se pudo descargar ese coche. Revisa tu conexión.'); return; }
    const q = structuredClone(datos.setup); q.piezas[p.slot] = p.id; if (p.slot === 'carroceria') { if (p.modelo) { q.piezas.pintura = 'paint_fabrica'; q.piezas.rines = 'rin_fabrica'; q.piezas.colorRines = 'rincolor_fabrica'; q.piezas.vinil = 'vinil_nada'; } else ajustaFabrica(q); }
    if (p.slot === 'rines' || p.slot === 'carroceria') { const n = ++this.nElige; await cargaCoche(q, true); if (n !== this.nElige || !this.gar) return; } // si tocas varios rines seguidos, gana el último
    if (derechos.tiene(p.id)) { this.pon(q); return; } this.demo = q; this.gar!.pon(q); // se prueba sin quedársela
    if (p.origen === 'racha') this.aviso(`Solo prueba. Llega a ${p.dias} días de racha para quedártela.`); else { const k = PACKS.find((x) => x.id === p.pack)!; this.aviso(`Solo prueba. Viene en ${k.nombre}, en la tienda.`); }
  }
  private tienda() {
    const e = this.hoja(`<div class="fila"><h2>Tienda</h2><button class="x" data-x>Cerrar</button></div><p>Vitrina de demostración: los precios son de ejemplo y no se cobra nada. Todo es apariencia; ninguna pieza cambia velocidad, agarre ni resistencia.</p><div class="packs" data-l></div>`);
    const pinta = () => { const l = $(e, '[data-l]'); l.innerHTML = ''; for (const p of PACKS) { const t = datos.packs.includes(p.id), b = h(`<div class="pack"><div><h3>${esc(p.nombre)}</h3><span class="tenue">${esc(p.descripcion)}</span></div><div style="text-align:right"><div class="num">$${p.precioMXN} MXN</div></div><div class="tenue">${PIEZAS.filter((q) => q.pack === p.id).map((q) => esc(q.nombre)).join(', ')}</div><button class="btn ${t ? '' : 'pri'}" ${t ? 'disabled' : ''}>${t ? 'Activado' : 'Activar demo'}</button></div>`); $(b, '.btn').onclick = async () => { const r = await derechos.compra(p.id); audio.checkpoint(); this.aviso(r.mensaje); pinta(); }; l.append(b); } }; pinta();
  }

  // ------------------------------------------------------------- meet
  lobX = 0; private lobV = 0; lobAuto = true;
  async meet() {
    this.limpia(); this.estado = 'lobby'; this.cuadro = () => {}; this.ui.replaceChildren(h(`<div class="carga">${MARCA}<h2>Meet</h2></div>`)); const l: AutoMeet[] = [{ nombre: datos.ajustes.nombre, setup: datos.setup, bot: false, yo: true }, ...(await multijugador.lobby())]; await Promise.all(l.map((x) => cargaCoche(x.setup, !!x.yo))); if (this.estado !== 'lobby') return; this.lob = new LobbyScene(l); this.scene.add(this.lob.group); this.ambiente('noche'); audio.ambiente('mar'); audio.musica('lista'); audio.musicaBaja(1); this.lobX = this.lobV = 0; this.lobAuto = true; let dir = -1, esp = 2.5;
    this.cuadro = (dt) => { const v = this.cam.aspect < 0.8; if (this.lobAuto) { esp -= dt; if (esp < 0) { this.lobX += dir * dt * 0.9; if (this.lobX < -(l.length - 3) * PASO_FILA) dir = 1; if (this.lobX > 0) { dir = -1; this.lobX = 0; esp = 2; } } } this.lobV = damp(this.lobV, this.lobX, 5, dt); this.encuadraMeet(v); this.lob?.enfoca(this.lobV); this.t += dt; this.r.render(this.scene, this.cam); };
    const e = h(`<div style="position:absolute;inset:0;pointer-events:none!important"><div class="barra" style="pointer-events:auto"><button class="x" data-x>Salir</button><h2>Meet</h2><button class="btn pri" data-f>Foto</button></div></div>`); this.ui.replaceChildren(e); $(e, '[data-x]').onclick = () => this.inicio(); $(e, '[data-f]').onclick = () => void this.foto(); this.ficha(0);
  }
  private t = 0; private fy = 1.5;
  encuadraMeet(v: boolean) { const x = this.lobV; this.cam.fov = v ? 62 : 50; if (v) { const f = !!this.ui.querySelector('.ficha'); this.fy = damp(this.fy, f ? -0.35 : 1.5, 5, 0.016); this.cam.position.set(x + 2.7, 2.6, 8.4); this.cam.lookAt(x - 1.15, this.fy, -1.5); } else { this.cam.position.set(x + 2.75, 2.45, 7.2); this.cam.lookAt(x - 4.2, 1.95, -2.2); } this.cam.updateProjectionMatrix(); }
  private ficha(i: number) {
    const a = this.lob?.autos[i]; if (!a) return; this.ui.querySelector('.ficha')?.remove(); const s = a.d.setup, n = (k: Slot) => esc(piezaDe(s, k).nombre), f = h(`<div class="ficha"><div class="fila"><h2>${esc(a.d.nombre)} ${a.d.bot ? '<span class="tagbot">BOT</span>' : ''}</h2><button class="x" data-c>Ocultar</button></div><dl><dt>Coche</dt><dd>${n('carroceria')}, placa ${esc(s.placa)}</dd><dt>Datos</dt><dd>${mide(s.piezas.carroceria).vmax} km/h, 0 a 100 en ${mide(s.piezas.carroceria).a100.toFixed(1)} s</dd><dt>Pintura</dt><dd>${n('pintura')}${piezaDe(s, 'vinil').patron ? `, vinil ${n('vinil')}` : ''}</dd><dt>Rines</dt><dd>${n('rines')} en ${n('colorRines')}</dd>${modeloDe(s) ? '<dt>Kit</dt><dd>Propio del coche</dd>' : `<dt>Cofre</dt><dd>${n('cofre')}</dd><dt>Alerón</dt><dd>${n('spoiler')}</dd>`}<dt>Neón</dt><dd>${n('neon')}</dd></dl>${a.d.yo ? '<div class="fila"><button class="btn" data-g>Cambiar piezas</button><button class="btn pri" data-f>Presumir</button></div>' : ''}</div>`); this.ui.append(f); $(f, '[data-c]').onclick = () => f.remove(); if (a.d.yo) { $(f, '[data-g]').onclick = () => this.garaje(); $(f, '[data-f]').onclick = () => void this.foto(); } this.lobX = a.x; this.lobAuto = false;
  }
  /** Foto de la escena con pie de firma; comparte el archivo o lo descarga. */
  async foto() {
    this.r.render(this.scene, this.cam); const g = this.r.domElement, c = document.createElement('canvas'); c.width = g.width; c.height = g.height; const x = c.getContext('2d')!, u = c.width / Math.max(1, innerWidth), k = Math.min(1.4, Math.max(1, innerWidth / 700)) * u; x.drawImage(g, 0, 0); const H = 74 * k; x.fillStyle = 'rgba(22,14,34,.88)'; x.beginPath(); x.moveTo(0, c.height - H); x.lineTo(c.width, c.height - H); x.lineTo(c.width, c.height); x.lineTo(0, c.height); x.fill(); x.fillStyle = '#ffb24a'; x.font = `${31 * k}px Knewave`; x.textBaseline = 'middle'; x.fillText('UNDERTUNING', 18 * k, c.height - H / 2); x.fillStyle = '#f6e9dc'; x.textAlign = 'right'; x.font = `600 ${21 * k}px "Barlow Condensed"`; x.fillText(`${datos.ajustes.nombre}, ${datos.setup.placa}`, c.width - 18 * k, c.height - H / 2);
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92)); if (!b) { this.aviso('No se pudo crear la foto.'); return null; } const f = new File([b], 'undertuning.jpg', { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: 'UNDERTUNING', text: 'Mi coche en UNDERTUNING' }); return b; } catch (e) { if ((e as Error).name === 'AbortError') return b; } } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); this.aviso('Foto descargada.'); return b;
  }

  // ------------------------------------------------------------- carrera
  private pista(t: Tramo) { return t.pista === 'puente' ? new BridgeTrack(t.s0, t.largo) : t.pista === 'nudo' ? new NudoTrack() : new CityTrack(t.desde, t.hasta); }
  private ult: { modo: Modo; t: Tramo; fant: boolean; rivales: Rival[] } | null = null;
  private girado = false;
  /** Aviso antes de la primera carrera: en horizontal se ve más pista y los botones quedan mejor. */
  private pideGiro() {
    return new Promise<void>((ok) => { const e = h(`<div class="centro giro" role="dialog"><svg viewBox="0 0 120 120" aria-hidden="true"><g class="tel"><rect x="38" y="16" width="44" height="88" rx="8" fill="#160e22" stroke="#ffb24a" stroke-width="6"/><circle cx="60" cy="93" r="3.4" fill="#ffb24a"/></g></svg><h2>Se juega mejor en horizontal</h2><p>Ves más pista y los botones te quedan a la mano. Gira tu teléfono; si no cambia, quita el bloqueo de rotación.</p>${puedeGirar() ? '<button class="btn pri" data-gi>Girar pantalla</button>' : ''}<button class="btn" data-ve>Seguir en vertical</button><button class="liga" data-no>No volver a avisar</button></div>`), fin = () => { removeEventListener('resize', mira); e.remove(); ok(); }, mira = () => { if (innerWidth > innerHeight) fin(); }; addEventListener('resize', mira); this.ui.append(e); const g = $(e, '[data-gi]'); if (g) g.onclick = async () => { if (await gira()) fin(); else this.aviso('Tu teléfono no lo permite. Gíralo a mano.'); }; $(e, '[data-ve]').onclick = fin; $(e, '[data-no]').onclick = () => { datos.avisoGiro = true; guarda(); fin(); }; });
  }
  async corre(modo: Modo, t: Tramo, fant = false, rev?: Rival[]) {
    if (convieneGirar() && !datos.avisoGiro && !this.girado) { this.girado = true; await this.pideGiro(); }
    this.limpia(); this.estado = 'carga'; const L = h(`<div class="carga">${svgTrazo(t.pista, 'grande')}<h2>${esc(t.nombre)}</h2><p class="tenue">${modo === 'contrarreloj' ? 'Contrarreloj' : modo === 'versus' ? 'Versus' : 'Carrera de 4'}, ${nombrePista(t.pista)}</p><div class="bar"><i></i></div></div>`); this.ui.replaceChildren(L); L.style.setProperty('--p', '0'); this.cuadro = () => {}; await new Promise((ok) => setTimeout(ok, 30)); this.dano = null;
    const semilla = modo === 'contrarreloj' ? t.semilla : (Date.now() & 0xffffff); let riv: Rival[] = rev ?? []; if (!rev && modo !== 'contrarreloj' && !fant) { const sala = await multijugador.creaSala({ modo, plazas: modo === 'versus' ? 2 : 4, semilla }); riv = sala.participantes.map((p) => ({ nombre: p.nombre, setup: p.setup, habilidad: p.habilidad, bot: p.bot })); await sala.esperaSalida(); }
    const f = modo === 'contrarreloj' || fant ? leeFantasma(t.id) : null; this.ult = { modo, t, fant, rivales: riv }; const c = (this.carrera = new Carrera({ modo, track: this.pista(t), tramo: t.id, semilla: modo === 'contrarreloj' || fant ? t.semilla : semilla, densidad: t.densidad, jugador: { nombre: datos.ajustes.nombre, setup: datos.setup }, rivales: riv, fantasma: f }));
    const v = new RaceView(this.r, c, this.ritmo.nivel); v.vibracion = datos.ajustes.vibracion; v.borroso = datos.ajustes.borroso && !matchMedia('(prefers-reduced-motion: reduce)').matches; v.cam.vibra = !matchMedia('(prefers-reduced-motion: reduce)').matches; v.cam.aspecto(innerWidth, innerHeight); await v.prepara((p) => { ($(L, 'i') as HTMLElement).style.width = `${p * 100}%`; L.style.setProperty('--p', String(p)); }); this.vista = v; audio.ambiente(t.pista === 'puente' ? 'mar' : 'ciudad'); audio.musica(datos.ajustes.musicaCarrera ? 'lista' : t.pista === 'puente' ? 'corriente' : 'asfalto'); audio.musicaBaja(0.62);
    if (!rev && v.cam.vibra && (!PRUEBA || INTRO)) await this.presenta(v, t.nombre); if (this.vista !== v) return;
    this.hud = new Hud(c, this.ent, { pausa: () => this.pausar(), rescate: () => c.rescata() }); this.ui.replaceChildren(this.hud.el); this.estado = 'carrera'; this.ent.activa = true; this.pausa = false; this.ritmo.reinicia(); this.cuadro = (dt) => this.corriendo(dt); try { this.wake = await (navigator as never as { wakeLock?: { request(k: string): Promise<never> } }).wakeLock?.request('screen') ?? null; } catch { this.wake = null; } if (!datos.ajustes.tutorial) this.tutorial();
  }
  private tFin = 0; private na = 0;
  /** Presentación de los participantes. Un toque o una tecla la salta; al reintentar no se repite. */
  private presenta(v: RaceView, tramo: string) {
    return new Promise<void>((ok) => {
      const E = v.elenco, e = h(`<div class="intro"><div class="franja"></div><div class="quien"></div><div class="franja abajo"><span>Toca para saltar</span></div></div>`), q = $(e, '.quien'); this.ui.replaceChildren(e); this.estado = 'intro'; let t = 0, ult = -1, listo = false, nf = 0;
      const fin = () => { if (listo) return; listo = true; removeEventListener('keydown', salta); audio.motor(0, 0, 0, 0, false); v.frame(0); this.cuadro = () => {}; ok(); }, salta = () => { if (t > 0.25) fin(); }; e.addEventListener('pointerdown', salta); addEventListener('keydown', salta);
      this.cuadro = (dt) => {
        if (this.vista !== v) { fin(); return; } t += Math.min(dt, 0.05); v.frame(dt); const r = v.presenta(t);
        if (r.i !== ult) { ult = r.i; const c = E[r.i]; q.innerHTML = c ? `<div class="ficho"><b class="num">${r.i + 1}</b><div><h2>${esc(c.nombre)}</h2><p class="firma">${esc(piezaDe(c.setup, 'carroceria').nombre)}</p><small>${c === this.carrera!.yo ? 'Tú' : 'BOT'}</small></div></div>` : `<div class="ficho sola"><h2>${esc(tramo)}</h2></div>`; }
        if (!(nf++ % 2)) { const g = r.i < E.length ? Math.max(0, Math.sin(Math.min(1, r.u * 1.5) * Math.PI)) : 0.15; audio.motor(0.16 + g * 0.62, g, 0, 0, true); } this.r.render(v.scene, v.cam.cam); if (r.fin) fin();
      };
    });
  }
  corriendo(dt: number) {
    const c = this.carrera!, v = this.vista!, H = this.hud!; if (!this.pausa) {
      const i = this.ent.lee(); c.update(dt, i); v.cam.atras = this.ent.atras; const s = c.yo.sim; if (!(this.na++ % 3)) { if (audio.motor(s.rpm, i.gas, s.rapidez, s.slip, !s.dano.muerto, s.marcha, s.tTurbo > 0 ? 1 : 0) === 'corte') v.chispazo(); }
      for (const a of c.avisos) {
        if (a.t === 'cuenta' && a.n <= 3) { audio.cuenta(a.n); H.pop(`<div class="num g">${a.n > 0 ? a.n : 'YA'}</div>`, 0.9); } if (a.t === 'cp') { audio.checkpoint(); H.pop(`<div class="num m">Control ${a.i}</div><div class="n">${reloj(a.tiempo)}</div>`); } if (a.t === 'estilo') { audio.estilo(a.combo); H.pop(`<div class="num m">+${a.pts}</div><div class="n">${a.contra ? 'Rebase en contra' : 'Rebase cercano'}${a.combo > 1 ? ` ×${a.combo}` : ''}</div>`, 1); }
        if (a.t === 'vuelo') { audio.estilo(2); H.pop(`<div class="num m">+${a.pts}</div><div class="n">Salto de ${a.s.toFixed(1)} s</div>`, 1.1); } if (a.t === 'atajo') H.pop(`<div class="num m">Atajo</div><div class="n">${esc(a.nombre)}. Cuidado con los vidrios.</div>`, 1.8); if (a.t === 'pits') { audio.checkpoint(); H.pop('<div class="num m">Como nuevo</div><div class="n">Llantas y motor</div>'); } if (a.t === 'rescate') H.pop('<div class="n">De vuelta a la pista</div>', 0.9); if (a.t === 'fuego') H.pop('<div class="num m">¡Se está quemando!</div><div class="n">Llega a la meta o entra a pits</div>', 2.6); if (a.t === 'fuera') H.pop(`<div class="n">${esc(a.nombre)} quedó fuera</div>`, 1.6); if (a.t === 'perdio') { this.ent.activa = false; this.ent.suelta(); H.mandos.el.classList.add('oculto'); H.pop('<div class="num m">Coche destruido</div>', 2.4); this.tFin = 2.7; } if (a.t === 'meta') { audio.meta(); H.pop('<div class="num g">META</div>', 2.4); this.tFin = 2.6; }
      } c.avisos.length = 0; for (const e of c.yo.sim.ev) if (e.t === 'ponchadura') H.pop('<div class="num m">Ponchadura</div><div class="n">Sigue hasta la meta o pasa por pits</div>', 2); if (c.estado === 'fin' && this.tFin > 0 && (this.tFin -= dt) <= 0) { if (c.perdio) this.derrota(); else this.resultados(); return; }
    } v.frame(this.pausa ? 0 : dt); H.update(dt); v.pinta();
  }
  pausar() { if (this.pausa || this.estado !== 'carrera' || this.carrera?.estado === 'fin') return; this.pausa = true; this.ent.suelta(); audio.motor(0, 0, 0, 0, false); const e = h('<div class="centro" data-pp><h2>Pausa</h2><button class="btn pri" data-s>Seguir</button><button class="btn" data-r>Reiniciar</button><button class="btn" data-q>Rescatar coche</button><button class="btn solo-tactil" data-ed>Acomodar botones</button><button class="btn" data-x>Salir</button></div>'); this.ui.append(e); $(e, '[data-s]').onclick = () => this.seguir(); $(e, '[data-ed]').onclick = () => this.acomoda(); $(e, '[data-r]').onclick = () => this.repite(); $(e, '[data-q]').onclick = () => { this.carrera!.rescata(); this.seguir(); }; $(e, '[data-x]').onclick = () => this.sal(() => this.inicio()); }
  seguir() { this.pausa = false; this.ui.querySelector('[data-pp]')?.remove(); }
  private sal(f: () => void) { void this.wake?.release(); this.wake = null; f(); }
  private repite() { const u = this.ult!; void this.corre(u.modo, u.t, u.fant, u.rivales); }
  private tutorial() {
    this.pausa = true; const t = matchMedia('(pointer: coarse)').matches, e = h(`<div class="tuto" data-pp><div class="txt"><h2>Así se maneja</h2>${t ? `<p>${datos.ajustes.autoGas ? 'El coche acelera solo. Toca Soltar para dejar el gas: al quitar el dedo vuelve a pisar y truena el escape.' : 'Mantén Gas para acelerar.'} Gira con las flechas. Pon el pulgar entre Freno y Derrape para usar los dos a la vez, o deslízalo de uno al otro.</p>` : '<p>Flechas o WASD para manejar. Espacio derrapa, Shift es turbo. Suelta el gas y písalo otra vez para tronar el escape. R rescata, C mira atrás, Esc pausa.</p>'}<p>Pasa cerca del tráfico sin tocarlo para sumar estilo. Cuida la barra de vida: con muchos golpes el coche humea, se incendia y pierdes.</p><button class="btn pri" data-s>Entendido</button>${t ? '<button class="btn" data-ed>Acomodar botones</button>' : ''}</div></div>`); this.ui.append(e); const ed = $(e, '[data-ed]'); if (ed) ed.onclick = () => this.acomoda(); $(e, '[data-s]').onclick = () => { datos.ajustes.tutorial = true; guarda(); this.seguir(); };
  }
  /** Cámara que rodea al coche mientras se ve la hoja final. */
  private orbita() {
    const c = this.carrera!, v = this.vista!; let a = 0; this.cuadro = (dt) => { a += dt * 0.25; c.update(dt, { steer: 0, gas: 0, freno: 0.5, mano: false }); c.avisos.length = 0; v.frame(dt); const s = c.yo.sim, k = v.cam.cam; k.position.set(s.x + Math.sin(a + 2.4 + s.yaw) * 6.4, s.y + 2.1, s.z + Math.cos(a + 2.4 + s.yaw) * 6.4); k.lookAt(s.x + (k.aspect < 0.8 ? 0 : Math.cos(a + 2.4 + s.yaw) * -1.9), s.y - (k.aspect < 0.8 ? 1.75 : -0.3), s.z + (k.aspect < 0.8 ? 0 : Math.sin(a + 2.4 + s.yaw) * 1.9)); this.r.render(v.scene, k); };
  }
  private derrota() {
    const c = this.carrera!, tr = c.cfg.track, pct = Math.max(0, Math.min(99, Math.round((c.yo.max / tr.largo) * 100))); this.estado = 'resultados'; this.ent.activa = false; audio.motor(0, 0, 0, 0, false); audio.musicaBaja(0.35); audio.derrota(); datos.carreras++; datos.estilo += c.estilo; guarda(); this.dano = c.yo.sim.dano;
    const e = h(`<div class="res"><div class="caja"><div><h2 class="perdiste">Perdiste</h2><p class="firma">Tu coche quedó destruido al ${pct} % del tramo</p></div><div class="datos"><div><span class="num">${c.golpes}</span>golpes</div><div><span class="num">${c.yo.cp}/${tr.checkpoints.length}</span>controles</div><div><span class="num">${c.estilo.toLocaleString('es-MX')}</span>estilo</div></div><div class="fila"><button class="btn pri" data-r>Reintentar</button><button class="btn" data-x>Volver al inicio</button></div></div></div>`); this.ui.replaceChildren(e); $(e, '[data-r]').onclick = () => { this.dano = null; this.repite(); }; $(e, '[data-x]').onclick = () => this.sal(() => this.inicio()); this.orbita();
  }
  resultados() {
    const c = this.carrera!, u = this.ult!, t = c.yo.fin!, id = u.t.id, prev = datos.mejores[id], rec = prev === undefined || t < prev, dia = id === `dia-${fechaMX()}`, antes = datos.racha.dias; this.estado = 'resultados'; this.ent.activa = false; audio.motor(0, 0, 0, 0, false); datos.carreras++; datos.estilo += c.estilo;
    if (rec) { datos.mejores[id] = t; guardaFantasma(id, c.grab.fin(t)); } if (dia) datos.racha = registra(datos.racha, fechaMX()); guarda(); void ranking.envia(id, { nombre: datos.ajustes.nombre, tiempo: t, bot: false, fecha: fechaMX() }); this.dano = c.yo.sim.dano.total > 0.01 ? c.yo.sim.dano : null;
    const T = c.tabla(), pos = T.findIndex((x) => x.yo) + 1, titulo = u.modo === 'contrarreloj' ? (rec ? 'Nuevo récord' : 'Llegaste') : pos === 1 ? 'Ganaste' : `Lugar ${pos}`, fantD = u.fant && c.cfg.fantasma ? t - c.cfg.fantasma.t : null;
    const e = h(`<div class="res"><div class="caja"><div><h2>${titulo}</h2><div class="num gran">${reloj(t)}</div>${prev !== undefined ? `<div class="rec">${rec ? `Mejoraste ${(prev - t).toFixed(2)} s` : `A ${(t - prev).toFixed(2)} s de tu mejor`}</div>` : ''}${fantD !== null ? `<div class="rec">${fantD < 0 ? 'Le ganaste a tu fantasma' : 'Tu fantasma llegó antes'}</div>` : ''}${dia && datos.racha.dias !== antes ? `<div class="rec">Racha: ${datos.racha.dias} ${datos.racha.dias === 1 ? 'día' : 'días'}</div>` : ''}</div>
      <button class="mundo" data-mundo></button><div class="datos"><div><span class="num">${c.estilo.toLocaleString('es-MX')}</span>estilo</div><div><span class="num">${c.rebases}</span>rebases</div><div><span class="num">${c.golpes}</span>golpes</div><div><span class="num">${c.atajos.size}</span>atajos</div></div>${T.length > 1 ? `<table>${T.map((x, i) => `<tr class="${x.yo ? 'yo' : ''}"><td class="num">${i + 1}</td><td>${esc(x.nombre)} ${x.bot ? '<span class="tagbot">BOT</span>' : ''}</td><td class="num">${x.fuera ? 'Fuera' : `${reloj(x.t)}${x.estimado ? ' aprox.' : ''}`}</td></tr>`).join('')}</table>` : ''}
      <div class="fila"><button class="btn pri" data-r>${u.modo === 'versus' ? 'Revancha' : 'Otra vez'}</button><button class="btn" data-g>${this.dano ? 'Reparar gratis' : 'Garaje'}</button></div><div class="fila"><button class="btn" data-x>Inicio</button></div></div></div>`); this.ui.replaceChildren(e);
    $(e, '[data-r]').onclick = () => this.repite(); $(e, '[data-g]').onclick = () => this.sal(() => this.garaje()); $(e, '[data-x]').onclick = () => this.sal(() => this.inicio());
    this.orbita(); void this.enLinea(id, t, $(e, '[data-mundo]'));
  }
}
