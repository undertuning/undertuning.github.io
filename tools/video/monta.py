# Junta las tomas con textos, voz, música y efectos: python3 tools/video/monta.py <n> <carpeta de tomas> <voz.mp3> <salida.mp4>
import json, math, os, subprocess, sys, wave
import numpy as np
n, tomas, voz, sal = int(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
AQ = os.path.dirname(os.path.abspath(__file__)); RA = os.path.join(AQ, '..', '..'); TMP = tomas.rstrip('/') + '-tmp'; os.makedirs(TMP, exist_ok=True)
W, O, C, M, V = 'FFFFFF', 'FFB24A', '35D9EE', 'FF4FB8', '4DFFB0'
bgr = lambda h: f'&H{h[4:6]}{h[2:4]}{h[0:2]}&'
t_ = lambda s: f'{int(s // 3600)}:{int(s % 3600 // 60):02d}:{s % 60:05.2f}'
EV = []
def ev(a, b, txt, capa=1): EV.append(f'Dialogue: {capa},{t_(a)},{t_(b)},K,,0,0,0,,{txt}')
def cap(a, b, txt, c=W, s=150, y=1310, r=-3, x=540):
    """Texto que salta al decirse. Cada renglón puede traer su color: 'HOLA|MUNDO:O'."""
    L = [q.rsplit(':', 1) if q[-2:-1] == ':' else [q, None] for q in txt.split('|')]; col = {'O': O, 'C': C, 'M': M, 'W': W, 'V': V}
    s = int(min(s * 1.3, 1690 / max(len(q) for q, _ in L)))
    for i, (q, k) in enumerate(L):
        Y = y + (i - (len(L) - 1) / 2) * s * 1.02; ev(a, b, '{\\an5\\pos(%d,%d)\\fs%d\\frz%.1f\\1c%s\\bord%d\\3c&H220E16&\\shad%d\\4c&H220E16&\\4a&H30&\\fscx55\\fscy55\\t(0,90,\\fscx114\\fscy114)\\t(90,170,\\fscx100\\fscy100)}%s' % (x, Y, s, r, bgr(col.get(k, c)), max(8, s // 13), max(4, s // 24), q), 2)
def placa(a, b, x, y, w, h, c, r=-3, al='00'):
    ev(a, b, '{\\an5\\pos(%d,%d)\\frz%.1f\\1c%s\\1a&H%s&\\bord0\\shad0\\fscx0\\t(0,110,\\fscx100)\\p1}m 40 0 l %d 0 %d %d 0 %d{\\p0}' % (x, y, r, bgr(c), al, w, w - 40, h, h), 1)
def rotulo(a, b, txt, c=M, y=1290, s=170, sub=None):
    s0 = s; s = int(min(s * 1.3, 1690 / len(txt))); an = min(1020, int(len(txt) * s * 0.5) + 150); placa(a, b, 548, y + 12, an, int(s * 1.16), '160E22'); placa(a, b, 540, y, an, int(s * 1.16), c); cap(a + 0.03, b, txt, W, s / 1.3, y + 4)
    if sub: cap(a + 0.16, b, sub, O, 78, y + int(s * 0.98))
def fin(a, b):
    url = 'undertuning.github.io'; placa(a, b, 540, 1130, 1000, 148, 'F6E9DC', 0); k0 = a + 0.25
    for i in range(1, len(url) + 1): x = b if i == len(url) else k0 + (i) * 0.045; ev(k0 + (i - 1) * 0.045, x, '{\\an5\\pos(540,1134)\\fs84\\1c%s\\bord0\\shad0}%s' % (bgr('160E22'), url[:i] + ('' if i == len(url) else '_')), 3)
    cap(a + 1.0, b, 'GRATIS:O|EN TU NAVEGADOR', W, 96, 1330, -2)
lista = {1: '1a 1b 1c 1d 1e 1f 1g 1h 1i 1j 1k 1l 1m 1n 1o 1p 1q 1r 1z', 2: '2a 2b 2c 2d 2e 2f 2g 2h 2i 2j 2k0 2k1 2k2 2z', 3: '3a0 3a1 3a2 3a3 3c1 3d1 3c2 3d2 3c3 3d3 3c4 3d4 3c5 3d5 3e 3f 3g 3z', 4: '1a 1b 1c0 1c1 1c2 1c3 1d 1e0 1e1 1e2 1f 1g 1z', 5: open(f'{tomas}/orden.txt').read() if n > 4 else ''}[min(n, 5)].split()
GX = [] # efectos: (segundo, tipo, fuerza)
if n == 1:
    mus = 'asfalto'; cap(0.05, 0.98, 'ESTO CORRE', W, 165); cap(0.96, 1.9, 'EN TU|CELULAR:O', W, 185); cap(1.95, 2.62, '¡GRATIS!', V, 210, r=-6); cap(2.72, 4.1, 'SIN DESCARGAR|NADA:M', W, 140); cap(4.18, 5.55, '3:O|PISTAS', W, 250)
    rotulo(5.6, 6.6, 'EL NUDO', M); cap(6.65, 7.2, 'CURVAS', C, 190); cap(7.24, 8.55, 'PUENTES|QUE SE CRUZAN:C', W, 130); cap(8.62, 9.9, 'COCHES|DE FRENTE:O', W, 160); rotulo(9.98, 11.25, 'CIUDAD', '8F5BFF', sub='CALLEJERA'); cap(11.3, 12.15, 'CALLEJONES', C, 150); cap(12.2, 12.84, 'RAMPAS', O, 200); cap(12.9, 13.8, 'ATAJOS', V, 200); cap(13.9, 15.5, 'AGUAS CON|LOS VIDRIOS:M', W, 145)
    rotulo(15.6, 17.0, 'PUENTE', 'FF7A3C', sub='INFINITO'); cap(17.5, 18.15, '¡A FONDO!', O, 200, r=-6); cap(18.25, 19.3, 'Y A|ESQUIVAR:C', W, 170); cap(19.4, 20.3, 'LOS BOTS', W, 180); cap(20.36, 20.95, 'FÁCIL', V, 220); cap(21.0, 21.4, 'MEDIO', O, 220); cap(21.44, 22.35, 'DIFÍCIL', 'FF4F5F', 230, r=-7); cap(22.5, 23.85, 'TE PEGAN|ATRÁS:M', W, 165); cap(23.9, 25.2, 'PARA CRUZARTE', O, 130); cap(25.3, 26.7, '¿EN CUÁL|CORRES:O|PRIMERO?', W, 150); f0 = 26.8; GX += [(23.4, 'golpe', 1), (17.45, 'turbo', 1)]
if n == 5: mus = 'turno'; exec(open(f'{tomas}/textos.py').read()) # video con su propia canción: los textos vienen junto a las tomas
if n == 6: mus = 'corriente'; exec(open(f'{tomas}/textos.py').read()) # con voz: los textos también vienen junto a las tomas
if n == 4:
    mus = 'turno'; cap(0.08, 2.24, 'NUEVA|ACTUALIZACIÓN:O', W, 130); cap(2.55, 3.3, 'TABLERO', C, 190, 560); cap(3.36, 4.2, 'REVOLUCIONES', W, 130, 560); cap(4.24, 4.9, 'VELOCIDAD', O, 165, 560); cap(5.1, 6.75, 'Y TURBO', M, 190, 560)
    cap(7.04, 8.1, 'EL NITRO', V, 190, 480); cap(8.2, 9.8, 'ES UN|TANQUE:V', W, 165, 480); cap(10.05, 11.75, 'DEL COLOR DE|TU FLAMA:O', W, 140, 480); cap(12.0, 12.85, '¿Y EL COFRE?', W, 145); cap(12.96, 13.95, '¡SE ABRE!', O, 205, r=-6)
    cap(14.08, 15.22, '4 CILINDROS', W, 150); cap(15.28, 15.86, '6', C, 300); cap(15.92, 16.6, 'V8', O, 300); cap(16.68, 17.58, 'ROTATIVO', M, 190); cap(17.7, 18.96, 'DEFENSAS|NUEVAS:C', W, 165); cap(19.04, 20.92, '2 TUNEOS|POR COCHE:O', W, 125, 330); cap(21.04, 21.6, 'OJO', 'FF4F5F', 250); cap(21.7, 23.85, 'EL TRÁFICO|CAMBIA DE|CARRIL:M', W, 140); f0 = 24.1
    GX += [(8.9, 'turbo', 0.5), (11.0, 'turbo', 1), (13.0, 'pieza', 1), (15.28, 'pieza', 1), (15.9, 'pieza', 1), (16.7, 'pieza', 1), (19.5, 'pieza', 0.7), (20.2, 'pieza', 0.7), (22.9, 'turbo', 0.5)]
if n == 2:
    mus = 'corriente'; cap(0.15, 1.85, 'ASÍ ARMO|UN COCHE:O', W, 180); cap(1.95, 3.35, 'DEFENSA|DELANTERA:C', W, 150); cap(3.44, 3.95, '¡ESTA!', V, 230, r=-7); cap(4.02, 5.6, 'Y ATRÁS|A JUEGO:O', W, 165); cap(5.8, 6.6, 'RINES', M, 230, 1400); cap(6.68, 7.62, 'MODELO', W, 180, 1420); cap(7.68, 8.3, 'MEDIDA', O, 180, 1420); cap(8.38, 9.02, 'COLOR', C, 200, 1420); cap(9.1, 10.2, 'PINTURA', W, 190); cap(10.28, 11.05, 'ESTE NO', 'FF4F5F', 180); cap(11.12, 12.0, 'TAMPOCO', 'FF4F5F', 180); cap(12.14, 13.0, '¡ESTE SÍ!', V, 210, r=-7); cap(13.1, 14.05, 'NEÓN|ABAJO:M', W, 180); cap(14.12, 15.35, 'CLARO|QUE SÍ:O', W, 170); cap(15.55, 16.75, 'LE METEMOS|ESCAPE:O', W, 140); cap(16.85, 17.5, 'ESCUCHA', C, 190); cap(18.6, 19.45, '¡TRUENA!', O, 220, r=-7)
    cap(19.6, 20.3, 'OJO', 'FF4F5F', 250); cap(20.4, 21.1, 'NADA DE ESTO', W, 140); cap(21.15, 22.4, 'TE HACE|MÁS RÁPIDO:O', W, 150); cap(22.6, 24.0, 'GANA EL QUE|MANEJA:V', W, 150); cap(24.2, 25.4, '¿CÓMO LO|ARMARÍAS:M|TÚ?', W, 150); f0 = 25.45; GX += [(t, 'pieza', 0.7) for t in (3.43, 4.83, 6.65, 7.6, 8.25, 10.25, 11.05, 12.1, 13.35, 16.3)] + [(17.64 + a + b, 'trueno', k) for a in (0.02, 0.67, 1.27) for b, k in ((0, 1), (0.13, 0.7), (0.24, 0.85), (0.4, 0.6))]
if n == 3:
    mus = 'turno'; cap(0.2, 1.1, '8 COCHES', W, 210); cap(1.15, 2.2, '¡GRATIS!', V, 220, r=-6)
    for a, b, N, c, x, y in ((2.2, 3.4, 'KAIJU GT', M, 'HECHO PARA', 0), (5.05, 6.25, 'KITSUNE H', '2FB4C8', '', 0), (8.75, 10.4, 'BÚFALO 69', 'E2483C', '', 0), (12.55, 14.1, 'COMETA 67', '6A4FE0', '', 0), (15.55, 16.7, 'SHOGUN EVO', '2F9A6A', '', 0)): rotulo(a + 0.04, b, N, c, 1380, 150 if len(N) < 10 else 138)
    cap(3.5, 5.0, 'HECHO PARA|DERRAPAR:O', W, 150); cap(6.28, 6.95, 'CHIQUITO', W, 180); cap(7.1, 8.7, 'FRENA|TARDÍSIMO:C', W, 165); cap(10.45, 11.25, 'MUCHA|FUERZA:O', W, 175); cap(11.3, 12.5, 'POQUITO|FRENO:M', W, 165); cap(14.2, 15.5, 'EL QUE MÁS|CORRE:O', W, 160); cap(16.85, 18.15, 'SALE|DISPARADO:V', W, 165); cap(18.35, 20.15, 'NINGUNO GANA|POR SÍ SOLO:O', W, 125); cap(20.2, 21.2, 'GANA EN RECTA', V, 128); cap(21.3, 22.5, 'PIERDE EN CURVA', M, 120); cap(22.7, 23.85, '¿TU FAVORITO?', O, 135, 960); cap(23.95, 25.45, '¿CUÁL FALTA?', C, 135, 960); f0 = 25.5; GX += [(t, 'pieza', 0.6) for t in (0.02, 0.55, 1.1, 1.65, 2.2, 5.05, 8.75, 12.55, 15.55)] + [(11.5, 'turbo', 0.8), (16.75, 'turbo', 1)]
if n == 3 and not os.path.exists(f'{tomas}/3g.mp4'): # los ocho en cuadrícula, entrando uno por uno
    ids = ['KAIJU GT', 'RONIN S', 'SHOGUN EVO', 'SAKURA R', 'KITSUNE H', 'KURO GT', 'BÚFALO 69', 'COMETA 67']; fl = ''.join(f'[{i}:v]trim=end_frame=1,crop=1060:940:10:620,scale=534:474,loop=-1:1,trim=duration=2.8,setpts=PTS-STARTPTS,drawtext=fontfile={TMP}/../font/Knewave.ttf:text={t}:fontsize=52:fontcolor=white:borderw=5:bordercolor=0x160e22:x=(w-tw)/2:y={'18' if i < 4 else 'h-66'}[c{i}];' for i, t in enumerate(ids)); pr = 'b'; fl += f'color=0x160e22:s=1080x1920:r=30:d=2.8[b];'
    for i in range(8): fl += f'[{pr}][c{i}]overlay={3 + (i % 2) * 540}:{3 + (i // 2) * 480}:enable=gte(t\\,{i * 0.07:.2f})[o{i}];'; pr = f'o{i}'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *sum((['-i', f'{tomas}/3g{i}.mp4'] for i in range(8)), []), '-filter_complex', fl + f'[{pr}]format=yuv420p[v]', '-map', '[v]', '-r', '30', '-frames:v', '83', '-c:v', 'libx264', '-crf', '15', '-preset', 'veryfast', f'{tomas}/_3g.mp4'], check=True); os.rename(f'{tomas}/_3g.mp4', f'{tomas}/3g.mp4')
dur = lambda f: float(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
D = [dur(f'{tomas}/{i}.mp4') for i in lista]; cortes = np.cumsum([0] + D); T = float(cortes[-1]); fin(f0, T); print('cortes', [round(float(c), 2) for c in cortes], 'fin', f0)
open(f'{TMP}/t.ass', 'w').write('[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: K,Knewave,150,&H00FFFFFF,&H00FFFFFF,&H00220E16,&H60220E16,0,0,0,0,100,100,1,0,1,10,5,5,0,0,0,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n' + '\n'.join(EV) + '\n')
open(f'{TMP}/l.txt', 'w').write(''.join(f"file '{os.path.abspath(tomas)}/{i}.mp4'\n" for i in lista))
# --- efectos de sonido sintetizados: cortes, piezas que encajan, turbo, truenos del escape y golpe
SR = 44100; N = int(T * SR) + SR; fx = np.zeros(N); rg = np.random.default_rng(5)
def baja(x, fc): # filtro de un polo por bloques en frecuencia
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / (1 + (f / fc) ** 4) ** 0.5, len(x))
def banda(x, a, b): return baja(x, b) - baja(x, a)
def mete(t, s, k): i = max(0, int(t * SR)); m = min(len(s), N - i); fx[i:i + m] += s[:m] * k
def ruido(d): return rg.standard_normal(int(d * SR))
def paso(): d = 0.26; x = np.linspace(0, 1, int(d * SR)); return banda(ruido(d), 500, 5200) * np.sin(np.pi * x) ** 2
def pieza(): d = 0.16; x = np.arange(int(d * SR)) / SR; return banda(ruido(d), 1500, 9000) * np.exp(-x * 60) + 0.6 * np.sin(2 * np.pi * 420 * x) * np.exp(-x * 45) + 0.5 * np.sin(2 * np.pi * 1310 * x) * np.exp(-x * 38)
def trueno(): d = 0.3; x = np.arange(int(d * SR)) / SR; s = baja(ruido(d), 2600) * np.exp(-x * 34) * 2.2 + np.sin(2 * np.pi * (70 + 90 * np.exp(-x * 30)) * x) * np.exp(-x * 20) * 1.3; return np.tanh(s * 1.6)
def turbo(): d = 0.9; x = np.linspace(0, 1, int(d * SR)); return banda(ruido(d), 700, 7000) * (x ** 0.4) * (1 - x) ** 1.2 * 1.4 + 0.25 * np.sin(2 * np.pi * np.cumsum(900 + 2600 * x) / SR) * (1 - x) ** 2 * x
def golpe(): d = 0.5; x = np.arange(int(d * SR)) / SR; return np.tanh((baja(ruido(d), 1800) * np.exp(-x * 16) * 2 + np.sin(2 * np.pi * 60 * x) * np.exp(-x * 10) * 1.6) * 1.3)
for c in cortes[1:-1]: mete(c - 0.13, paso(), 0.3)
for t, q, k in GX: mete(t, {'pieza': pieza, 'trueno': trueno, 'turbo': turbo, 'golpe': golpe}[q](), k * {'pieza': 0.35, 'trueno': 0.8, 'turbo': 0.5, 'golpe': 0.8}[q])
fx = np.tanh(fx * 0.9) * 0.55; w = wave.open(f'{TMP}/fx.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((fx * 32767).astype('<i2').tobytes()); w.close()
fa = f"[0:v]ass={TMP}/t.ass:fontsdir={TMP}/../font[a];[4:v]scale=820:-1[lg];[a][lg]overlay=(W-w)/2:590:enable='gte(t\\,{f0 + 0.05:.2f})'[v];[1:a]aresample=44100,loudnorm=I=-15:TP=-1.5:LRA=7,asplit[vo][k];[2:a]aresample=44100,volume=0.5,afade=t=out:st={T - 1.2:.2f}:d=1.2[mu];[mu][k]sidechaincompress=threshold=0.04:ratio=5:attack=15:release=260[md];[vo]aformat=channel_layouts=stereo[vs];[3:a]aformat=channel_layouts=stereo[fs];[vs][md][fs]amix=inputs=3:duration=longest:normalize=0,alimiter=limit=0.93,atrim=0:{T:.3f}[au]"
if n == 5: fa = f"[0:v]ass={TMP}/t.ass:fontsdir={TMP}/../font[a];[4:v]scale=820:-1[lg];[a][lg]overlay=(W-w)/2:590:enable='gte(t\\,{f0 + 0.05:.2f})'[v];[1:a]aresample=44100,loudnorm=I=-14:TP=-1.2:LRA=9[au]"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{TMP}/l.txt', '-i', voz, '-stream_loop', '-1', '-i', f'{RA}/public/musica/{mus}.m4a', '-i', f'{TMP}/fx.wav', '-i', f'{TMP}/../logo.png', '-filter_complex', fa, '-map', '[v]', '-map', '[au]', '-c:v', 'libx264', '-b:v', '9M', '-maxrate', '14M', '-bufsize', '20M', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', f'{T:.3f}', sal + '.tmp.mp4'], check=True); os.replace(sal + '.tmp.mp4', sal); print(sal, round(T, 2), 's', round(os.path.getsize(sal) / 1e6, 1), 'MB')
