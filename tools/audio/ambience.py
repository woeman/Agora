# TITLE AMBIENCE: the agora at dusk, made entirely in code (numpy + scipy, written out with ffmpeg).
#   python3 -I tools/audio/ambience.py audio/music/title.mp3 [seconds=64] [seed=7]
# Layers: a slow breeze, a distant crowd murmuring, a fountain, Mediterranean birdsong (sparrow chirps, a finch trill,
# a blackbird-ish warble, a collared dove's coo-COO-coo) and far cicadas, with a soft lyre underneath (Karplus-Strong,
# D Dorian). Every layer wraps around the loop end, so the file loops seamlessly: it is the loop plus 0.5 s of its own
# start, which is what js/score.js expects (REC_TRACKS.title.L must equal the loop length).
import sys, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
L = float(sys.argv[2]) if len(sys.argv) > 2 else 64.0
rng = np.random.default_rng(int(sys.argv[3]) if len(sys.argv) > 3 else 7)
N = int(L * SR); PAD = int(6 * SR)
out = np.zeros((N + PAD, 2)); layers = {}
def take(name): layers[name] = out.copy(); out[:] = 0

def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def pink(n):
    w = rng.standard_normal(n); f = np.fft.rfft(w); k = np.arange(len(f)); k[0] = 1
    return np.fft.irfft(f / np.sqrt(k), n)
def smooth_noise(n, rate, lo=0, hi=1):  # a slow random curve, periodic over n samples
    m = max(4, int(n / SR * rate)); pts = rng.uniform(lo, hi, m)
    t = np.arange(n) / n * m; i = t.astype(int); f = t - i; f = (1 - np.cos(np.pi * f)) / 2
    return pts[i % m] * (1 - f) + pts[(i + 1) % m] * f
def place(sig, t, pan=0.0, gain=1.0):  # add a mono event at time t (s), equal-power pan -1..1
    i = int(t * SR) % N; a = (pan + 1) * np.pi / 4
    n = min(len(sig), len(out) - i); out[i:i + n, 0] += sig[:n] * np.cos(a) * gain; out[i:i + n, 1] += sig[:n] * np.sin(a) * gain
def bed(x, gain, width=.6):  # a continuous stereo layer: x is (n, 2) or mono, length N (already periodic)
    if x.ndim == 1: x = np.stack([x, x], 1)
    out[:N] += x * gain
def loop_noise(fn, n=N):  # filtered noise made periodic by crossfading its own tail into its head
    x = fn(n + SR); f = np.linspace(0, 1, SR)
    x[:SR] = x[:SR] * np.sqrt(f) + x[n:n + SR] * np.sqrt(1 - f); return x[:n]
env = lambda n, a, r: np.minimum(1, np.minimum(np.arange(n) / max(1, a * SR), (n - np.arange(n)) / max(1, r * SR)))

# --- breeze: pink noise, low-passed, swelling slowly, wider in stereo
for ch in range(2):
    b = loop_noise(lambda n: lp(pink(n), 700, 2)); b /= np.abs(b).max()
    out[:N, ch] += b * (.10 + .14 * smooth_noise(N, .12)) * 1.3
take('breeze')
# --- distant crowd: many voices as band-passed noise with syllable-rate wobble, heavily low-passed
crowd = np.zeros(N)
for v in range(14):
    x = loop_noise(lambda n: bp(rng.standard_normal(n), 250 + v * 40, 1100 + v * 60))
    syl = smooth_noise(N, rng.uniform(3, 5.5), 0, 1) ** 2 * smooth_noise(N, .15, .2, 1)
    crowd += x * syl
crowd = lp(crowd, 1400, 2); crowd /= np.abs(crowd).max()
bed(np.stack([crowd, np.roll(crowd, int(.013 * SR))], 1), .32)
take('crowd')
# --- fountain: bright trickle plus droplets
tr = loop_noise(lambda n: bp(rng.standard_normal(n), 1200, 4800)); tr /= np.abs(tr).max()
bed(np.stack([tr * .9, tr * .5], 1) * (.6 + .4 * smooth_noise(N, 2)[:, None]), .03)
for _ in range(int(L * 6)):
    f0 = rng.uniform(900, 2600); n = int(.03 * SR); t = np.arange(n) / SR
    d = np.sin(2 * np.pi * (f0 + 9000 * t) * t) * np.exp(-t * 140)
    place(d, rng.uniform(0, L), -.5 + rng.uniform(-.2, .2), .008)
take('fountain')
# --- cicadas, far off: pulsed high band noise, fading in and out
for ch, ph in ((0, 0), (1, .37)):
    c = loop_noise(lambda n: bp(rng.standard_normal(n), 4300, 6800, 3)); c /= np.abs(c).max()
    t = np.arange(N) / SR; puls = (.6 + .4 * np.sin(2 * np.pi * 38 * t + ph)) * (.5 + .5 * np.sin(2 * np.pi * 7.1 * t)) ** 2
    out[:N, ch] += c * puls * smooth_noise(N, .05, 0, 1) ** 2 * .08
take('cicadas')

# --- birds
def chirp(f0, f1, dur, harm=.15):
    n = int(dur * SR); t = np.arange(n) / SR; f = f0 + (f1 - f0) * (t / dur) ** .7
    ph = 2 * np.pi * np.cumsum(f) / SR; e = np.sin(np.pi * np.minimum(1, t / dur)) ** 1.5
    return (np.sin(ph) + harm * np.sin(2 * ph)) * e
def sparrow():  # 2-5 quick "chip"s
    s = [];
    for _ in range(rng.integers(2, 6)):
        f = rng.uniform(3200, 4800); s.append(chirp(f, f * rng.uniform(.7, .85), rng.uniform(.04, .07))); s.append(np.zeros(int(rng.uniform(.06, .12) * SR)))
    return np.concatenate(s)
def finch():  # a rattling trill that descends, with a flourish
    s = []; f = rng.uniform(5200, 6200); k = rng.integers(10, 18)
    for i in range(k):
        s.append(chirp(f, f * .75, .028, .1)); s.append(np.zeros(int(.022 * SR))); f *= .985
    s.append(chirp(f * 1.1, f * .6, .14)); return np.concatenate(s)
def warbler():  # a fluting, wandering phrase (blackbird-like)
    s = []; base = rng.uniform(1700, 2400)
    for i in range(rng.integers(4, 8)):
        a = base * 2 ** (rng.integers(-3, 6) / 12); b = a * 2 ** (rng.integers(-4, 5) / 12); d = rng.uniform(.09, .24)
        n = int(d * SR); t = np.arange(n) / SR; f = a + (b - a) * t / d + 60 * np.sin(2 * np.pi * 24 * t)
        s.append(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 1.2); s.append(np.zeros(int(rng.uniform(.02, .08) * SR)))
    return np.concatenate(s)
def dove():  # coo-COO-coo, soft and hollow
    s = []
    for d, g, p in ((.28, .6, 0), (.55, 1, .12), (.32, .7, -.05)):
        n = int(d * SR); t = np.arange(n) / SR; f = 520 * 2 ** (p) * (1 - .06 * t / d)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) + .25 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        s.append(lp(x, 1200) * np.sin(np.pi * t / d) ** 2 * g); s.append(np.zeros(int(.14 * SR)))
    return np.concatenate(s)
t = 1.0
while t < L - .5:  # the chorus of small birds, never too busy
    kind = rng.choice(['sparrow', 'finch', 'warbler'], p=[.5, .25, .25])
    sig = {'sparrow': sparrow, 'finch': finch, 'warbler': warbler}[kind]()
    place(hp(sig, 1200), t, rng.uniform(-.85, .85), {'sparrow': .05, 'finch': .035, 'warbler': .045}[kind] * rng.uniform(.5, 1))
    t += rng.uniform(.8, 3.2)
for t in np.arange(rng.uniform(3, 7), L, 15.0):  # a dove every ~15 s, off to the left
    place(dove(), t + rng.uniform(-1.5, 1.5), -.55, .05)
take('birds')

# --- the lyre: sparse plucks in D Dorian, a gentle eight-bar phrase repeated with small variations
def pluck(f, dur=3.5, bright=.5):
    n = int(dur * SR); p = max(2, int(SR / f)); buf = rng.uniform(-1, 1, p); buf = lp(buf, 900 + 2500 * bright, 2); buf -= buf.mean()
    y = np.zeros(n); y[:p] = buf
    for i in range(p, n): y[i] = .997 * .5 * (y[i - p] + y[i - p - 1])
    return y * np.exp(-np.arange(n) / SR * .9)
D = 146.83; sc = [0, 2, 3, 5, 7, 9, 10]
def note(deg, octv=1): return D * 2 ** (octv + (sc[deg % 7] + 12 * (deg // 7)) / 12)
beat = 60 / 72; bars = int(L / (beat * 4)); lyre = np.zeros((N + PAD, 2))
phrase = [(0, 4, 1), (2, 2, 1), (4, 2, 1), (3, 4, 1), (2, 2, .7), (1, 2, .7), (0, 6, 1), (-3, 2, .8)]  # (degree, beats, gain)
tb = 0.0
while tb < bars * 4:
    for deg, nb, g in phrase:
        if tb >= bars * 4: break
        dv = deg + (rng.choice([0, 0, 0, 2, -1]) if g < 1 else 0)
        x = pluck(note(dv), 4.0, rng.uniform(.05, .25)) * g * rng.uniform(.7, 1)
        i = int((tb * beat + rng.uniform(-.03, .03)) * SR) % N; n = min(len(x), len(lyre) - i); pan = .25 * np.sin(tb)
        lyre[i:i + n, 0] += x[:n] * (1 - pan) * .5; lyre[i:i + n, 1] += x[:n] * (1 + pan) * .5
        if nb >= 4:  # a low drone note under the long ones
            y = pluck(note(dv - 7, 0), 5.0, .2) * .6; n = min(len(y), len(lyre) - i); lyre[i:i + n] += y[:n, None] * .4
        tb += nb
    tb += 4  # a bar of rest between phrases
layers['lyre'] = lp(lyre.T, 2000, 2).T

# --- mix: wrap each layer's tail round the loop, then set it to a target loudness (RMS dBFS over the loop)
TARGET = {'birds': -32, 'lyre': -27, 'breeze': -35, 'crowd': -37, 'fountain': -47, 'cicadas': -47}
y = np.zeros((N, 2))
for k, v in layers.items():
    v[:PAD] += v[N:N + PAD]; v = v[:N]; r = np.sqrt(np.mean(v ** 2)) + 1e-12
    y += v * 10 ** (TARGET[k] / 20) / r; print('%-9s rms %.1f dB -> %d' % (k, 20 * np.log10(r), TARGET[k]))
ir_n = int(2.2 * SR); ir = rng.standard_normal((ir_n, 2)) * np.exp(-np.arange(ir_n) / SR * 3.2)[:, None]; ir[:int(.01 * SR)] = 0
wet = np.stack([fftconvolve(np.concatenate([y[-ir_n:, c], y[:, c]]), ir[:, c])[ir_n:ir_n + N] for c in range(2)], 1)  # circular: the hall wraps too
y = y + wet / np.abs(wet).max() * np.abs(y).max() * .22
y = lp(hp(y.T, 40), 9000).T
y /= np.abs(y).max() / .8
y = np.concatenate([y, y[:SR // 2]])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', sys.argv[1]], input=y.astype(np.float64).tobytes(), check=True)
print('wrote', sys.argv[1], 'loop', L, 's')
