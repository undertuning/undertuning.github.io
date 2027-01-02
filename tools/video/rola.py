# Canciones cómicas originales para los videos, hechas con síntesis: python3 rola.py <tacos|estereo> <salida.wav> [intro] [cuerpo] [final]
import sys, wave, numpy as np
cual, sal = sys.argv[1], sys.argv[2]; INT, CUE, FIN = [float(x) for x in (sys.argv[3:6] + ['2.5', '16', '2.6'][len(sys.argv) - 3:])]; SR = 44100; rg = np.random.default_rng(3); T = INT + CUE + FIN; N = int(T * SR) + SR; L = np.zeros(N); R = np.zeros(N)
f = lambda m: 440 * 2 ** ((m - 69) / 12)
def mete(t, s, k=1, p=0): i = int(t * SR); m = min(len(s), N - i); L[i:i + m] += s[:m] * k * (1 - max(0, p)); R[i:i + m] += s[:m] * k * (1 + min(0, p))
def env(n, a, d, r=0.03): x = np.arange(n) / SR; e = np.minimum(1, x / a) * np.exp(-x / d); q = int(r * SR); e[-q:] *= np.linspace(1, 0, q); return e
def osc(fr, d, arm): x = np.arange(int(d * SR)) / SR; return sum(a * np.sin(2 * np.pi * fr * k * x + k) for k, a in arm), x
def baja(x, fc): F = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / (1 + (q / fc) ** 4) ** 0.5, len(x))
def tuba(m, d): x = np.arange(int(d * SR)) / SR; fr = f(m) * (1 + 0.06 * np.exp(-x * 40)); ph = 2 * np.pi * np.cumsum(fr) / SR; s = np.sin(ph) + 0.55 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph) + 0.12 * np.sin(4 * ph); return np.tanh(s * 1.1) * env(len(x), 0.012, 0.35)
def acordeon(ms, d):  # tres lengüetas apenas desafinadas: el trémolo típico
    o = 0
    for m in ms:
        for c in (-7, 0, 8):
            s, x = osc(f(m) * 2 ** (c / 1200), d, [(1, 1), (2, 0.6), (3, 0.5), (4, 0.3), (5, 0.28), (6, 0.16), (7, 0.14), (9, 0.08)]); o = o + s
    n = len(o); e = np.minimum(1, np.arange(n) / SR / 0.018); q = int(0.03 * SR); e[-q:] *= np.linspace(1, 0, q); return baja(o * e / (len(ms) * 3), 5200)
def kazoo(m, d, sube=0): x = np.arange(int(d * SR)) / SR; fr = f(m) * 2 ** (sube * np.exp(-x * 22) / 12) * (1 + 0.012 * np.sin(2 * np.pi * 6.2 * x)); ph = np.cumsum(fr) / SR; s = (ph % 1) * 2 - 1; s = s + 0.4 * np.sign(np.sin(2 * np.pi * ph * 2)); F = np.fft.rfft(s); q = np.fft.rfftfreq(len(s), 1 / SR); H = np.exp(-((q - 950) / 420) ** 2) + 0.7 * np.exp(-((q - 2300) / 600) ** 2) + 0.16; return np.fft.irfft(F * H, len(s)) * env(len(x), 0.015, 1.4) * 0.9
def marimba(m, d=0.4): x = np.arange(int(d * SR)) / SR; return (np.sin(2 * np.pi * f(m) * x) + 0.45 * np.sin(2 * np.pi * f(m) * 3.9 * x) * np.exp(-x * 30)) * np.exp(-x * 9)
def bombo(): x = np.arange(int(0.25 * SR)) / SR; return np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-x * 42)) / SR) * np.exp(-x * 14)
def tarola(k=1): x = np.arange(int(0.16 * SR)) / SR; z = rg.standard_normal(len(x)); return ((z - baja(z, 1400)) * np.exp(-x * 34) * 0.7 + np.sin(2 * np.pi * 190 * x) * np.exp(-x * 40) * 0.6) * k
def guiro(): x = np.arange(int(0.11 * SR)) / SR; z = rg.standard_normal(len(x)); return (z - baja(z, 2600)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 85 * x))) * np.exp(-x * 9) * 0.5
def palma(): o = np.zeros(int(0.14 * SR)); [o.__setitem__(slice(int(d * SR), None), o[int(d * SR):] + (lambda z: (z - baja(z, 900)) * np.exp(-np.arange(len(z)) / SR * 60))(rg.standard_normal(len(o) - int(d * SR)))) for d in (0, 0.011, 0.021)]; return o * 0.5
def cencerro(): x = np.arange(int(0.18 * SR)) / SR; return (np.sign(np.sin(2 * np.pi * 562 * x)) + np.sign(np.sin(2 * np.pi * 845 * x))) * np.exp(-x * 20) * 0.28
def boing(sube=1): d = 0.34; x = np.arange(int(d * SR)) / SR; fr = (150 + 260 * (x / d if sube else 1 - x / d)) * (1 + 0.16 * np.sin(2 * np.pi * 24 * x)); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-x * 7) * np.minimum(1, x / 0.005)
def plaf(): x = np.arange(int(0.13 * SR)) / SR; z = rg.standard_normal(len(x)); return baja(z, 700) * np.exp(-x * 30) * 2.2
def silbato(d=0.5, sube=1): x = np.arange(int(d * SR)) / SR; fr = 500 + 1300 * (x / d if sube else 1 - x / d); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.minimum(1, x / 0.03) * np.minimum(1, (d - x) / 0.04) * 0.5
def motor(d): x = np.arange(int(d * SR)) / SR; ph = np.cumsum(28 + 3 * np.sin(2 * np.pi * 0.9 * x)) / SR; s = np.sin(2 * np.pi * ph) + 0.8 * np.sin(4 * np.pi * ph) + 0.6 * np.sin(6 * np.pi * ph) + baja(rg.standard_normal(len(x)), 160) * 2; return baja(np.tanh(s), 420) * np.minimum(1, x / 0.1) * np.minimum(1, (d - x) / 0.05)
B = 0.5; t0 = INT; n = int(round(CUE / B))
mete(0, motor(INT), 0.2)
for t in (0, 0.8, 1.5): mete(t, plaf(), 0.35)
if cual == 'tacos': # polka: tuba en el tiempo, acordeón a contratiempo
    AC = {'C': (48, 43, [64, 67, 72]), 'G': (43, 50, [65, 67, 71]), 'F': (41, 48, [65, 69, 72])}; PR = 'C C G G G G C C F F C C G G C C'.split()
    ME = [76, 79, 76, 72, 76, 79, 76, 0, 74, 77, 74, 71, 74, 77, 74, 0, 71, 74, 77, 74, 79, 77, 74, 71, 72, 76, 79, 76, 72, 0, 67, 0, 81, 81, 77, 72, 81, 79, 77, 0, 79, 79, 76, 72, 79, 77, 76, 0, 74, 76, 77, 74, 71, 67, 69, 71, 72, 0, 67, 0, 72, 0, 0, 0]
    for i in range(n):
        a, b, ch = AC[PR[(i // 2) % 16]] if False else AC[PR[(i // 1) % 16]]; t = t0 + i * B; mete(t, tuba(a if i % 2 == 0 else b, 0.42), 0.55); mete(t, bombo(), 0.5); mete(t + B / 2, acordeon(ch, 0.14), 0.42, -0.25); mete(t + B / 2, tarola(), 0.3); mete(t + B / 2, guiro(), 0.4, 0.4); mete(t + B * 0.75, guiro(), 0.22, 0.4); mete(t, boing(i % 2), 0.17, 0.2 if i % 2 else -0.2)
    for i in range(n * 2):
        m = ME[i % 32] if False else ME[i % 64]
        if m: d = 0.46 if ME[(i + 1) % 64] == 0 else 0.235; mete(t0 + i * B / 2, acordeon([m], d), 0.62, 0.15); mete(t0 + i * B / 2, acordeon([m - 12], d), 0.2, 0.15)
else: # rebote: bajo saltarín, kazoo y marimba
    BA = [41, 0, 53, 41, 0, 44, 48, 0, 39, 0, 51, 39, 0, 43, 46, 0]; ME = [65, 0, 0, 68, 0, 72, 0, 0, 70, 0, 68, 0, 65, 0, 0, 0, 63, 0, 0, 67, 0, 70, 0, 0, 68, 0, 67, 0, 63, 0, 60, 0, 65, 0, 0, 68, 0, 72, 0, 75, 77, 0, 75, 0, 72, 0, 0, 0, 70, 0, 68, 0, 67, 0, 63, 0, 65, 0, 65, 0, 65, 0, 0, 0]
    for i in range(n):
        t = t0 + i * B; mete(t, bombo(), 0.8); mete(t, boing(i % 2), 0.2, 0.25 if i % 2 else -0.25)
        if i % 2: mete(t, palma(), 0.6)
        mete(t + B / 2, cencerro(), 0.3, 0.35)
        for k in range(4): mete(t + k * B / 4, guiro(), 0.13 if k % 2 else 0.2, -0.3)
    for i in range(n * 4):
        b = BA[(i // 1) % 16]; t = t0 + i * B / 4
        if b: mete(t, tuba(b, 0.2), 0.6)
        m = ME[(i // 2) % 64] if i % 2 == 0 else 0
        if m: mete(t, kazoo(m, 0.3, -2), 0.75, 0.1); mete(t, marimba(m + 12), 0.28, -0.2)
mete(t0 - 0.5, silbato(0.5), 0.35)
# remate
t = t0 + CUE; q = (lambda m, d: acordeon([m, m + 4], d)) if cual == 'tacos' else (lambda m, d: kazoo(m, d, -2)); S = [(0, 72), (0.5, 67), (0.75, 67), (1.0, 69), (1.5, 67), (2.5, 71), (3.0, 72)]; b0 = 0 if cual == 'tacos' else 5
for a, m in S: mete(t + a * 0.5, q(m + b0 - (0 if cual == 'tacos' else 12), 0.3 if a < 3 else 0.7), 0.8); mete(t + a * 0.5, tuba(m + b0 - 36, 0.3), 0.55)
for a in (2.5, 3.0): mete(t + a * 0.5, bombo(), 0.9); mete(t + a * 0.5, palma(), 0.6)
mete(t + 1.9, boing(1), 0.4)
M = np.stack([L, R], 1)[:int(T * SR)]; M = np.tanh(M * 1.15); M *= 0.89 / np.abs(M).max(); w = wave.open(sal, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((M * 32767).astype('<i2').tobytes()); w.close(); print(sal, round(T, 2), 's')
