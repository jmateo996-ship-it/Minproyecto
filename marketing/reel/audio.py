"""Banda sonora original del reel, sintetizada por código (sin samples ni derechos de terceros).
Tráiler épico en re menor a 120 bpm (un compás = 2 s), con los golpes sincronizados con los cortes de timeline.json:
  0–4 s  gancho: taiko + campanas con el tema     4–12 s ostinato que va creciendo
  12–18 s subida con taikos y redoble → silencio → 18 s DROP «LA ARRASTRA» (batería, bajo, melodía de metales)
  28–32 s respiro emotivo (el huevo)               32–35,2 s subida final → 35,2 s gran golpe y campana del logo
python3 marketing/reel/audio.py → out/audio.wav"""
import json, os, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 44100
DUR = TL['duration']
N = int(SR * DUR)
BEAT = 0.5; BAR = 4 * BEAT
rng = np.random.default_rng(11)
shots = {s['id']: s for s in TL['shots']}

def mf(m): return 440.0 * 2 ** ((m - 69) / 12)

class Bus:
    def __init__(self): self.x = np.zeros((N, 2))
    def add(self, sig, t0, gain=1.0, pan=0.0):
        i = int(round(t0 * SR))
        if i >= N or i + len(sig) <= 0: return
        if i < 0: sig = sig[-i:]; i = 0
        sig = sig[: N - i]
        if sig.ndim == 1:
            self.x[i:i + len(sig), 0] += sig * gain * np.sqrt(0.5 * (1 - pan))
            self.x[i:i + len(sig), 1] += sig * gain * np.sqrt(0.5 * (1 + pan))
        else:
            self.x[i:i + len(sig)] += sig * gain

def lp(x, fc, order=2):  # paso bajo por FFT (rápido y sin scipy)
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (1 / np.sqrt(1 + (f / fc) ** (2 * order)))[:, None] if x.ndim == 2 else 1 / np.sqrt(1 + (f / fc) ** (2 * order))
    return np.fft.irfft(X, n=len(x), axis=0)

def hp(x, fc, order=2):
    return x - lp(x, fc, order)

def adsr(n, a, d, s, r, hold):
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = np.clip((t - hold) / max(r, 1e-4), 0, 1)
    return e * (1 - rel)

def saw(f, n, ph=0.0):
    return 2 * ((np.arange(n) / SR * f + ph) % 1) - 1

# ---------------- instrumentos ----------------
def pad_note(m, dur, bus, t0, gain):
    n = int((dur + 1.2) * SR); env = adsr(n, 0.35, 1.0, 1.0, 1.1, dur)
    for ch, det in ((0, (-0.11, 0.07, 0.0)), (1, (0.12, -0.06, 0.03))):
        s = sum(saw(mf(m + d / 1.0), n, rng.random()) for d in det) / 3
        s += 0.2 * np.sin(2 * np.pi * mf(m - 12) * np.arange(n) / SR)
        sig = np.zeros((n, 2)); sig[:, ch] = s * env
        bus.add(sig, t0, gain)

def pluck(m, t0, bus, gain, pan=0.0, dec=0.22):
    n = int(SR * (dec * 5)); t = np.arange(n) / SR
    s = (0.6 * saw(mf(m), n) + 0.4 * np.sign(np.sin(2 * np.pi * mf(m) * t))) * np.exp(-t / dec) * np.minimum(1, t / 0.002)
    bus.add(s, t0, gain, pan)

def musicbox(m, t0, bus, gain, pan=0.0):
    n = int(SR * 2.5); t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * mf(m) * t) + 0.3 * np.sin(2 * np.pi * mf(m) * 2.01 * t) * np.exp(-t / 0.3) + 0.15 * np.sin(2 * np.pi * mf(m) * 3.98 * t) * np.exp(-t / 0.15))
    bus.add(s * np.exp(-t / 0.7) * np.minimum(1, t / 0.003), t0, gain, pan)

def lead(m, t0, dur, bus, gain):  # metales sintéticos con vibrato
    n = int((dur + 0.4) * SR); t = np.arange(n) / SR
    vib = 1 + 0.007 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - 0.25) / 0.3, 0, 1)
    out = np.zeros((n, 2))
    for ch, d in ((0, -0.08), (1, 0.08)):
        ph = np.cumsum(mf(m + d) * vib) / SR
        s = 0.55 * (2 * (ph % 1) - 1) + 0.45 * (2 * ((ph * 1.0 + 0.5) % 1) - 1) * 0.5 + 0.35 * np.sin(2 * np.pi * ph * 0.5)
        out[:, ch] = s
    env = adsr(n, 0.05, 0.4, 0.8, 0.25, dur)
    bus.add(out * env[:, None], t0, gain)

def bass(m, t0, dur, bus, gain):
    n = int((dur + 0.05) * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * mf(m) * t) + 0.35 * np.tanh(3 * np.sin(2 * np.pi * mf(m) * t)) + 0.2 * saw(mf(m), n)
    bus.add(s * adsr(n, 0.005, 0.25, 0.7, 0.05, dur), t0, gain)

def taiko(t0, bus, gain=1.0, pitch=1.0, pan=0.0):
    n = int(SR * 1.4); t = np.arange(n) / SR
    f = (48 + 70 * np.exp(-t * 18)) * pitch
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.42)
    s += 0.5 * lp(rng.standard_normal(n), 900) * np.exp(-t / 0.05)
    bus.add(np.tanh(1.8 * s), t0, gain, pan)

def kick(t0, bus, gain=1.0):
    n = int(SR * 0.6); t = np.arange(n) / SR
    f = 150 * np.exp(-t * 35) + 46
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22) + 0.3 * rng.standard_normal(n) * np.exp(-t / 0.004)
    bus.add(np.tanh(1.5 * s), t0, gain)

def snare(t0, bus, gain=1.0, pan=0.0, dec=0.12):
    n = int(SR * 0.45); t = np.arange(n) / SR
    s = 0.8 * hp(rng.standard_normal(n), 1200) * np.exp(-t / dec) + 0.6 * np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.05)
    bus.add(s, t0, gain, pan)

def hat(t0, bus, gain=0.3, pan=0.0, dec=0.035):
    n = int(SR * 0.2); t = np.arange(n) / SR
    bus.add(hp(rng.standard_normal(n), 7000) * np.exp(-t / dec), t0, gain, pan)

def bell(f0, t0, bus, gain=0.5, dur=4.0, pan=0.0):
    n = int(SR * dur); t = np.arange(n) / SR; s = np.zeros(n)
    for ratio, amp, dec in [(0.5, 0.6, 3.0), (1.0, 1.0, 2.2), (1.19, 0.5, 1.6), (1.5, 0.35, 1.3), (2.0, 0.45, 1.0), (2.51, 0.25, 0.7), (3.01, 0.18, 0.5), (4.17, 0.1, 0.3)]:
        s += amp * np.sin(2 * np.pi * f0 * ratio * t + rng.random() * 6) * np.exp(-t / (dec * dur / 4))
    bus.add(s * np.minimum(1, t / 0.003) / 3, t0, gain, pan)

def boom(t0, bus, gain=1.0):  # impacto de tráiler
    n = int(SR * 3.0); t = np.arange(n) / SR
    f = 70 * np.exp(-t * 3) + 28
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.9) + 0.6 * lp(rng.standard_normal(n), 400) * np.exp(-t / 0.25)
    bus.add(np.tanh(2 * s), t0, gain)

def riser(t0, t1, bus, gain=0.4):
    n = int(SR * (t1 - t0)); t = np.arange(n) / SR; x = t / (t1 - t0)
    nz = rng.standard_normal(n); lo, hi = lp(nz, 600), hp(nz, 2500)
    s = (lo * (1 - x) + hi * x) * x ** 2.2
    s += 0.25 * np.sin(2 * np.pi * np.cumsum(150 + 1100 * x ** 2) / SR) * x ** 2
    bus.add(s, t0, gain)

def whoosh(t0, bus, gain=0.3):
    n = int(SR * 0.4); t = np.arange(n) / SR
    bus.add(lp(rng.standard_normal(n), 2500) * np.sin(np.pi * t / 0.4) ** 3, t0 - 0.25, gain)

def echo_ping(t0, bus):
    n = int(SR * 0.7); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (1500 + 900 * np.exp(-t * 9)) * t) * np.exp(-t / 0.16)
    for dt, g, p in [(0, 0.45, 0), (0.18, 0.3, -0.7), (0.36, 0.18, 0.7), (0.54, 0.1, -0.5)]:
        bus.add(s, t0 + dt, g, p)

# ---------------- partitura ----------------
CH = {'Dm': (50, 53, 57, 38), 'Bb': (50, 53, 58, 34), 'F': (53, 57, 60, 41), 'C': (52, 55, 60, 36),
      'Gm': (50, 55, 58, 31), 'A': (52, 57, 61, 33)}
BARS = ['Dm', 'Dm', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'A', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'F', 'Gm', 'A', 'Dm', 'Dm']
DROP, BRK, FIN = 18.0, 28.0, 35.2

pads, plk, ld, bs, dr, perc, bells_, fx = (Bus() for _ in range(8))

for b, name in enumerate(BARS):
    t0 = b * BAR; c = CH[name]
    if t0 >= FIN: break
    # colchón de cuerdas: siempre, más abierto en el drop
    for m in c[:3]: pad_note(m, BAR if t0 + BAR <= FIN else FIN - t0, pads, t0, 0.16 if t0 < 12 else 0.2)
    # ostinato a semicorcheas (entra a los 4 s, crece hasta el drop)
    if 4 <= t0 < BRK or 32 <= t0:
        tones = [c[0] + 12, c[1] + 12, c[2] + 12, c[0] + 24]
        pat = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 1, 2]
        g = 0.08 + 0.1 * min(1, (t0 - 4) / 12) if t0 < DROP else 0.16
        for k, p in enumerate(pat):
            tt = t0 + k * BAR / 16
            if tt >= FIN or 17.75 <= tt < DROP: continue
            pluck(tones[p], tt, plk, g * (1.25 if k % 4 == 0 else 1), pan=-0.35 if k % 2 else 0.35, dec=0.12)
    # bajo
    if 12 <= t0 < BRK or 32 <= t0 < FIN:
        for k in range(8):
            tt = t0 + k * BEAT / 2
            if 17.75 <= tt < DROP or tt >= FIN: continue
            if t0 >= DROP or k % 2 == 0: bass(c[3], tt, BEAT / 2 * 0.9, bs, 0.5 if t0 >= DROP else 0.35)

# batería: intro y subida con taikos; drop con patrón de tráiler
taiko(0.0, perc, 1.3); boom(0.0, fx, 0.8)
for tt in [1.5, 2.0, 3.5, 5.5, 7.5, 9.5, 11.5]: taiko(tt, perc, 0.75, 1.0, -0.2)
for tt in [3.0, 3.25, 7.0, 7.25, 11.0, 11.25]: taiko(tt, perc, 0.55, 1.35, 0.3)
for k in range(int((DROP - 12) / (BEAT / 2))):  # 12–18: taikos a corcheas que crecen
    tt = 12 + k * BEAT / 2
    if tt >= 17.75: break
    taiko(tt, perc, 0.35 + 0.5 * (tt - 12) / 6 * (1.2 if k % 4 == 0 else 0.8), 1.0 + 0.3 * (k % 2), 0.25 * (-1) ** k)
t = 16.0; step = BEAT / 2  # redoble que acelera hacia el drop
while t < 17.7:
    snare(t, dr, 0.2 + 0.4 * (t - 16) / 1.7, 0.1, dec=0.08); t += step; step = max(0.045, step * 0.86)
for b in range(int((BRK - DROP) / BAR)):  # drop
    t0 = DROP + b * BAR
    for o in (0, 1.5, 2.0, 3.25):
        kick(t0 + o * BEAT, dr, 1.0)
    for o in (1, 3): snare(t0 + o * BEAT, dr, 0.75); taiko(t0 + o * BEAT, perc, 0.45, 1.4)
    for k in range(8): hat(t0 + k * BEAT / 2, dr, 0.18 if k % 2 else 0.1, 0.3)
    taiko(t0, perc, 0.9)
    if b % 2 == 1:
        for k in range(4): taiko(t0 + 3 * BEAT + k * BEAT / 4, perc, 0.4 + 0.12 * k, 1.2 + 0.1 * k, (-1) ** k * 0.4)
t = 32.0; step = BEAT / 2  # subida final
while t < FIN - 0.05:
    snare(t, dr, 0.18 + 0.5 * (t - 32) / 3.2, -0.1, dec=0.08); t += step; step = max(0.04, step * 0.93)
for tt in np.arange(32.0, FIN - 0.1, BEAT): taiko(tt, perc, 0.6 + 0.3 * (tt - 32) / 3.2, 1.0)

# melodías
for tt, m in [(0.0, 74), (0.75, 69), (1.5, 77), (2.5, 76), (3.0, 74)]:  # tema en campanas (gancho)
    bell(mf(m - 12), tt, bells_, 0.38, 4.5)
mel = [  # metales en el drop (compás, pulso, nota, duración en pulsos)
    (0, 0, 69, 1), (0, 1, 74, 1), (0, 2, 77, 1.5), (0, 3.5, 76, 0.5),
    (1, 0, 77, 1), (1, 1, 74, 1), (1, 2, 70, 2),
    (2, 0, 72, 1), (2, 1, 77, 1), (2, 2, 81, 1.5), (2, 3.5, 79, 0.5),
    (3, 0, 79, 1), (3, 1, 76, 1), (3, 2, 72, 2),
    (4, 0, 74, 1), (4, 1, 77, 1), (4, 2, 81, 1), (4, 3, 86, 1)]
for b, beat, m, d in mel:
    lead(m, DROP + b * BAR + beat * BEAT, d * BEAT, ld, 0.17)
    lead(m - 12, DROP + b * BAR + beat * BEAT, d * BEAT, ld, 0.1)
for tt, m in [(28.0, 74), (28.5, 77), (29.0, 82), (29.5, 81), (30.0, 77), (31.0, 72), (31.5, 74)]:  # respiro: caja de música
    musicbox(m, tt, bells_, 0.25, 0.2 * np.sin(tt * 3))
# final: acorde de re menor, campana grande y tema
for m in (50, 53, 57, 62): pad_note(m, 3.2, pads, FIN, 0.2)
boom(FIN, fx, 1.2); taiko(FIN, perc, 1.3, 0.8); bell(mf(38), FIN, bells_, 0.8, 6)
for tt, m in [(FIN, 74), (FIN + 0.75, 69), (FIN + 1.5, 77), (FIN + 2.5, 74)]: bell(mf(m), tt, bells_, 0.3, 3.5, 0.2)
lead(62, FIN, 2.5, ld, 0.12); lead(74, FIN, 2.5, ld, 0.1)

# efectos sincronizados con la imagen
for sid in ['iru', 'eco', 'rota', 'verdad', 'arrastra', 'm1', 'm2', 'm3', 'm4', 'badajo', 'huevo', 'final']:
    whoosh(shots[sid]['t0'], fx, 0.28)
for s in TL['shots']:
    for e in s.get('echoAt', []): echo_ping(e, fx)
    for c in s.get('caps', []):
        if 'shake' in c: boom(c['shake'], fx, 1.0); bell(mf(45), c['shake'], bells_, 0.4, 5)
bell(233, 12.4, bells_, 0.35, 3, -0.3); bell(247, 12.42, bells_, 0.3, 3, 0.3)
riser(15.6, 17.75, fx, 0.4); riser(30.4, FIN, fx, 0.3)

# ---------------- mezcla ----------------
t = np.arange(N) / SR
# compresión lateral: el bombo «empuja» el colchón, el bajo y el ostinato en el drop
duck = np.ones(N)
for b in range(int((BRK - DROP) / BAR)):
    for o in (0, 1.5, 2.0, 3.25):
        tk = DROP + b * BAR + o * BEAT; m = t >= tk
        duck[m] = np.minimum(duck[m], 1 - 0.55 * np.exp(-(t[m] - tk) / 0.13))
gap = np.where((t >= 17.75) & (t < DROP), 0.0, 1.0)  # silencio dramático antes de «LA ARRASTRA»
gap = np.convolve(gap, np.ones(200) / 200, mode='same')

pads_x = lp(pads.x, 1600) * (duck * gap)[:, None]
plk_x = lp(plk.x, 3200) * (duck * gap)[:, None]
bs_x = lp(bs.x, 500) * (duck * gap)[:, None]
ld_x = lp(ld.x, 3000)
mix = pads_x + plk_x + bs_x + ld_x + dr.x * 0.9 + perc.x * 0.9 + bells_.x + fx.x * 0.85

def reverb(x, secs, damp):
    n = int(SR * secs); tt = np.arange(n) / SR
    ir = np.stack([rng.standard_normal(n), rng.standard_normal(n)], 1) * np.exp(-tt / (secs / 5))[:, None]
    ir = lp(ir, damp); ir /= np.sqrt((ir ** 2).sum(0))
    L = 1 << int(np.ceil(np.log2(len(x) + n)))
    y = np.fft.irfft(np.fft.rfft(x, L, axis=0) * np.fft.rfft(ir, L, axis=0), L, axis=0)[: len(x)]
    return y
send = pads_x * 0.5 + plk_x * 0.5 + ld_x * 0.8 + bells_.x * 0.8 + dr.x * 0.3 + perc.x * 0.25 + fx.x * 0.3
mix += reverb(send, 2.6, 4000) * 0.45
mix = hp(mix, 38)
fade = np.minimum(1, t / 0.02) * np.clip((DUR - 0.15 - t) / 2.5, 0, 1) ** 0.7
mix *= fade[:, None]
mix /= np.max(np.abs(mix)) + 1e-9
mix = np.tanh(mix * 1.8) / np.tanh(1.8) * 0.93
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
with wave.open(os.path.join(HERE, 'out', 'audio.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('audio.wav', DUR, 's')
