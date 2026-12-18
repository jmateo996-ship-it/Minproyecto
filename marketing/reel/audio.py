"""Banda sonora original del reel (sintetizada, sin samples): dron, pasos del gigante, campanas, eco, riser y tambores.
python3 marketing/reel/audio.py → out/audio.wav (lee los tiempos de timeline.json)"""
import json, os, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 44100
DUR = TL['duration']
N = int(SR * DUR)
L = np.zeros(N); Rr = np.zeros(N)
rng = np.random.default_rng(7)

def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def add(sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N: return
    sig = sig[: N - i]
    L[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 - pan))
    Rr[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 + pan))

def bell(f0, dur=4.0, gain=0.5, t0=0.0, pan=0.0):
    n = int(SR * dur); t = np.arange(n) / SR
    s = np.zeros(n)
    for ratio, amp, dec in [(0.5, 0.6, 3.0), (1.0, 1.0, 2.2), (1.19, 0.55, 1.6), (1.5, 0.4, 1.3), (2.0, 0.5, 1.0), (2.51, 0.3, 0.7), (3.01, 0.2, 0.5), (4.17, 0.12, 0.3)]:
        s += amp * np.sin(2 * np.pi * f0 * ratio * t + rng.random() * 6) * np.exp(-t / (dec * dur / 4))
    s *= np.minimum(1, t / 0.003)
    add(s / 3.2, t0, gain, pan)

def boom(t0, gain=0.9):  # paso de Kayra: golpe grave con barrido de tono
    n = int(SR * 1.6); t = np.arange(n) / SR
    f = 55 * np.exp(-t * 2.2) + 32
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.45)
    s += 0.25 * rng.standard_normal(n) * np.exp(-t / 0.04)
    add(np.tanh(s * 1.6), t0, gain)

def kick(t0, gain=0.7):
    n = int(SR * 0.5); t = np.arange(n) / SR
    f = 120 * np.exp(-t * 30) + 45
    add(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18), t0, gain)

def snare(t0, gain=0.35):
    n = int(SR * 0.3); t = np.arange(n) / SR
    s = rng.standard_normal(n) * np.exp(-t / 0.07) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)
    add(s, t0, gain, pan=0.1)

def echo_ping(t0):  # el eco de Iru: ping con repeticiones que se alejan
    n = int(SR * 0.9); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (1400 + 900 * np.exp(-t * 8)) * t) * np.exp(-t / 0.18)
    for k, (dt, g, p) in enumerate([(0, 0.5, 0), (0.18, 0.32, -0.6), (0.36, 0.2, 0.6), (0.54, 0.12, -0.5), (0.72, 0.07, 0.5)]):
        add(s, t0 + dt, g, p)

def riser(t0, t1, gain=0.4):
    n = int(SR * (t1 - t0)); t = np.arange(n) / SR; x = t / (t1 - t0)
    noise = rng.standard_normal(n)
    # filtro paso bajo móvil sencillo: media de ventana decreciente
    out = np.zeros(n); acc = 0.0
    for i in range(0, n, 256):
        a = 0.02 + 0.6 * x[i]
        seg = noise[i:i + 256]
        y = np.empty_like(seg)
        for j, v in enumerate(seg):
            acc += a * (v - acc); y[j] = acc
        out[i:i + 256] = y
    tone = np.sin(2 * np.pi * np.cumsum(200 + 900 * x ** 2) / SR) * 0.3
    add((out + tone) * x ** 2, t0, gain)

def whoosh(t0, gain=0.25):
    n = int(SR * 0.35); t = np.arange(n) / SR
    s = rng.standard_normal(n) * np.sin(np.pi * t / 0.35) ** 2
    s = np.convolve(s, np.ones(12) / 12, mode='same')
    add(s, t0 - 0.2, gain)

# dron: quintas graves con pulso lento (respiración del gigante)
t = np.arange(N) / SR
drone = sum(a * np.sin(2 * np.pi * f * t + ph) for f, a, ph in [(55, 0.5, 0), (82.4, 0.3, 1), (110.3, 0.18, 2), (164.6, 0.08, 3)])
drone *= 0.6 + 0.4 * np.sin(2 * np.pi * t / 4.5) ** 2
fade = np.minimum(1, t / 0.4) * np.clip((DUR - 0.3 - t) / 1.5, 0, 1)
L += drone * 0.12 * fade; Rr += drone * 0.12 * fade

shots = {s['id']: s for s in TL['shots']}
# pasos de Kayra al inicio (el gancho entra con un golpe en el fotograma 0)
for k, tb in enumerate([0.0, 1.35, 2.7, 4.05]):
    boom(tb, 1.0 if k == 0 else 0.8)
bell(196, 5, 0.35, 0.0)
# campana en cada corte; tono distinto según la toma
notes = {'iru': 293.7, 'eco': 329.6, 'rota': 220, 'verdad': 261.6, 'arrastra': 174.6, 'badajo': 196, 'huevo': 392, 'final': 146.8, 'logo': 130.8}
for sid, f0 in notes.items():
    s = shots[sid]; whoosh(s['t0']); bell(f0, 4.5, 0.42, s['t0'], pan=0.15)
for s in TL['shots']:
    for e in s.get('echoAt', []): echo_ping(e)
    for c in s.get('caps', []):
        if 'shake' in c: boom(c['shake'], 1.0); bell(110, 6, 0.55, c['shake'])
# riser hacia «LA ARRASTRA»
riser(16.9, 18.0, 0.35)
# la Campana se rompe: golpe metálico disonante
bell(233, 3, 0.5, 12.4, -0.3); bell(247, 3, 0.4, 12.42, 0.3)
# montaje de jefes: tambores a 130 bpm, acento en cada corte
t0, t1 = shots['m1']['t0'], shots['m4']['t1']; beat = 60 / 130
x = t0
while x < t1 - 0.05:
    i = round((x - t0) / beat * 2)
    if i % 2 == 0: kick(x, 0.8)
    if i % 4 == 2: snare(x, 0.4)
    x += beat / 2
for sid in ['m1', 'm2', 'm3', 'm4']:
    s = shots[sid]; whoosh(s['t0']); bell({'m1': 196, 'm2': 220, 'm3': 174.6, 'm4': 261.6}[sid], 2.5, 0.3, s['t0'])
# tensión final y gran campana en el logo
riser(30.2, 31.8, 0.3)
for k in range(8): kick(31.8 + k * 0.42, 0.45 + k * 0.05)
boom(35.2, 1.1); bell(98, 6, 0.7, 35.2); bell(196, 5, 0.3, 35.25)

mix = np.stack([L, Rr], 1)
# reverberación barata: varias líneas de retardo realimentadas
rev = np.zeros_like(mix)
for d, g in [(0.083, 0.35), (0.131, 0.3), (0.197, 0.25), (0.271, 0.2), (0.389, 0.15)]:
    k = int(d * SR); rev[k:] += mix[:-k] * g
mix = mix + rev[:, ::-1] * 0.6
mix /= np.max(np.abs(mix)) + 1e-9
mix = np.tanh(mix * 1.4) / np.tanh(1.4) * 0.89
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
with wave.open(os.path.join(HERE, 'out', 'audio.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('audio.wav', DUR, 's')
