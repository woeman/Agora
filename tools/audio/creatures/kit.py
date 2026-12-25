"""The workshop for the creatures' sounds: small physical models, all drawn from numbers, no recordings.

Everything returns a mono float array at SR. Lay layers on a timeline with mix((seconds, gain, sound), ...).
Every random choice comes from the Generator you pass in (`r`), so a render is the same every time.

  voice    a throat: vocal folds, roughness, breath and a mouth that opens. Roars, growls, screeches, moans, bellows.
  hiss     a snake, steam, spray
  modal    a struck solid: bell, bronze, stone, wood, glass, bone, chain
  scatter  many small copies of a sound: rubble, coins, quills, leaves, sparks
  thump    a weight landing;  whoosh  something moving through air;  crack  a snap or a split
  bubbles, wash, rumble, wind, fire, thunder, zap, swarm, heart, choir
  shape tools: env, swell, curve, lp, hp, bp, sweep, drive, tremble, pitch, backwards, gate, room, cave
"""
import numpy as np
from scipy import signal

SR = 32000
PI2 = 2 * np.pi


def n_(d): return max(1, int(round(d * SR)))
def t_(d): return np.arange(n_(d)) / SR


# ------------------------------------------------------------ shapes
def curve(d, *points):
    """A line through (when 0..1, value) points, smoothed. curve(1,(0,200),(.2,420),(1,90))"""
    x, y = zip(*points)
    u = np.linspace(0, 1, n_(d))
    c = np.interp(u, x, y)
    k = min(n_(d) // 3, n_(.02))
    if k > 2:
        w = np.hanning(k); w /= w.sum()
        c = np.convolve(np.pad(c, (k, k), 'edge'), w, 'same')[k:-k]
    return c


def env(d, attack=.004, hold=0., power=3.):
    """Quick up, then an exponential-like fall to nothing at d."""
    n = n_(d); a = min(n_(attack), n); h = min(n_(hold) if hold else 0, n - a)
    e = np.ones(n)
    e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    m = n - a - h
    if m > 0: e[a + h:] = np.linspace(1, 0, m) ** power
    return e


def swell(d, peak=.5, up=1.6, down=1.6):
    u = np.linspace(0, 1, n_(d))
    return np.where(u < peak, (u / max(peak, 1e-6)) ** up, ((1 - u) / max(1 - peak, 1e-6)) ** down)


def fit(x, d):
    n = n_(d); return x[:n] if len(x) >= n else np.pad(x, (0, n - len(x)))


def mix(*layers):
    """(start seconds, gain, sound) layers, or bare sounds that start at 0."""
    ls = [l if isinstance(l, tuple) else (0., 1., l) for l in layers]
    o = np.zeros(max(int(max(0, s) * SR) + len(x) for s, _, x in ls))
    for s, g, x in ls:
        i = int(max(0, s) * SR); o[i:i + len(x)] += g * x
    return o


def norm(x, peak=1.): return x * (peak / (np.max(np.abs(x)) + 1e-9))


# ------------------------------------------------------------ filters
def _f(f): return float(np.clip(f, 20, SR / 2 * .96))
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, _f(f), 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, _f(f), 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, order=2): return signal.sosfilt(signal.butter(order, [_f(lo), max(_f(hi), _f(lo) * 1.05)], 'band', fs=SR, output='sos'), x)


def sweep(x, f, q=2., kind='bp'):
    """A resonant filter whose centre follows f (number, or an array as long as x)."""
    f = np.broadcast_to(np.asarray(f, float), x.shape)
    out = np.zeros_like(x); blk = 128; ramp = np.linspace(0, 1, blk)
    zi = [0., 0.]
    # state-variable filter, coefficients refreshed every 128 samples and run by lfilter with carried state
    z = np.zeros(2)
    for i in range(0, len(x), blk):
        w = PI2 * _f(f[i]) / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
        if kind == 'bp': b = [al, 0, -al]
        elif kind == 'lp': b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
        else: b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
        a = [1 + al, -2 * c, 1 - al]
        b = np.array(b) / a[0]; a = np.array(a) / a[0]
        out[i:i + blk], z = signal.lfilter(b, a, x[i:i + blk], zi=z)
    return out


def drive(x, k=2.): return np.tanh(x * k) / np.tanh(k)


def tremble(x, hz, depth=.5, r=None, rough=0.):
    """Amplitude flutter. 5 Hz is a sob, 30 a growl, 70 a rattle. hz may be an array."""
    f = np.broadcast_to(np.asarray(hz, float), x.shape).copy()
    if r is not None and rough: f = f * (1 + rough * slow(r, len(x) / SR, 25))
    return x * (1 - depth * (.5 + .5 * np.sin(PI2 * np.cumsum(f) / SR)))


def pitch(x, ratio):
    """Faster and higher (>1) or slower and lower (<1), like a tape."""
    n = max(2, int(len(x) / ratio)); return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)


def backwards(x): return x[::-1].copy()


def stutter(x, r, hz=24, depth=1.):
    k = max(2, int(len(x) / SR * hz)); g = r.uniform(1 - depth, 1, k)
    return x * np.repeat(g, int(np.ceil(len(x) / k)))[:len(x)]


# ------------------------------------------------------------ raw stuff
def noise(r, d): return r.standard_normal(n_(d))


def pink(r, d):
    n = n_(d); X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); f[0] = 1
    y = np.fft.irfft(X / np.sqrt(np.maximum(f, 20)), n); return y / (y.std() + 1e-9)


def slow(r, d, hz):
    """A smooth wandering line, about -1..1, that changes about hz times a second."""
    k = max(4, int(d * hz) + 3); y = r.standard_normal(k) * .5
    return np.interp(np.linspace(0, k - 1, n_(d)), np.arange(k), y)


def sine(f, d=None):
    if d is not None: f = np.full(n_(d), float(f))
    return np.sin(PI2 * np.cumsum(f) / SR)


# ------------------------------------------------------------ throats
VOWELS = {  # formants of a man-sized throat, Hz
    'a': (730, 1090, 2440, 3400), 'o': (450, 800, 2500, 3300), 'u': (310, 760, 2240, 3200),
    'e': (530, 1840, 2480, 3500), 'i': (280, 2250, 2900, 3600), 'r': (400, 1200, 1600, 3000), 'm': (250, 1000, 2100, 3000)}


def voice(r, d, f0, mouth=(('o', 0), ('a', .4), ('o', 1)), size=1., rough=.4, sub=.0, breath=.25, growl=0., growl_hz=32, tone=1.4, wobble=.02):
    """An animal's or a spirit's voice.
    f0     pitch in Hz: a number or curve(d, ...). A bull 70-120, a lion 90-200, an eagle 900-2500, a child 300.
    mouth  vowels over time; ('m',0) shut to ('a',.4) wide.   size  1 a man, 2 a horse (deeper mouth), .4 a bird.
    rough  0 pure, 1 torn (jitter and shimmer).  sub  adds the octave below, as a roar does.  breath  air in it.
    growl  0..1 flutter of the false folds at growl_hz.   tone  higher is duller (spectral tilt)."""
    n = n_(d); f = np.broadcast_to(np.asarray(f0, float), n).copy()
    f *= 1 + wobble * slow(r, d, 7) + rough * .06 * slow(r, d, 60)
    top = max(1, int(min(60, SR * .45 / max(f.max(), 1))))

    def folds(f, seed):
        # a pulse train as a sum of harmonics, alias free; each harmonic drifts by itself, or it buzzes like a machine
        ph = np.cumsum(f) / SR; o = np.zeros(n)
        for h in range(1, top + 1):
            loose = rough * min(1.6, .12 * h) * slow(r, d, 35 + 6 * h)
            o += np.sin(PI2 * (h * ph + loose * .5) + h * h * .37 + seed) / h ** tone * np.clip((SR * .45 - f * h) / 800, 0, 1)
        if sub:
            for h in range(1, min(24, top) + 1, 2): o += sub * np.sin(PI2 * h * ph / 2 + h + seed) / h ** tone
        return o, ph
    src, ph = folds(f, 0)
    if rough > .3: src = src + rough * .7 * folds(f * (1.035 + .05 * rough * (1 + slow(r, d, 6))), 2)[0]   # a torn voice is two at once
    src /= src.std() + 1e-9
    src *= 1 + rough * .7 * slow(r, d, 90)
    puff = np.clip(np.sin(PI2 * ph), 0, 1) ** 2
    torn = lp(noise(r, d), 4500) * (.25 + 1.5 * puff); torn /= torn.std() + 1e-9
    src = src * (1 - .55 * rough) + torn * .55 * rough      # roughness is mostly air torn by the folds
    if growl: src = tremble(src, growl_hz, growl, r, .5)
    air = hp(noise(r, d), 500) * (.6 + .4 * puff)
    src = src * (1 - breath) + air * breath * 1.2
    out = np.zeros(n)
    xs = [p for _, p in mouth]
    for k, (gain, q) in enumerate(((1., 5), (.7, 7), (.4, 8), (.25, 8))):
        fm = np.interp(np.linspace(0, 1, n), xs, [VOWELS[v][k] for v, _ in mouth]) / size
        out += gain * sweep(src, np.clip(fm, 60, SR * .45), q)
    out += .12 * lp(src, 500 / size)
    out = lp(out, 7500 / size ** .3, 1)
    return out / (np.sqrt(np.mean(out ** 2)) + 1e-9) * .25


def hiss(r, d, f=5000, q=1.2, flutter=0., hz=40):
    x = sweep(noise(r, d), f if np.ndim(f) else np.full(n_(d), float(f)), q)
    x = x / (x.std() + 1e-9) * .25
    return tremble(x, hz, flutter, r, .4) if flutter else x


# ------------------------------------------------------------ solids
SOLID = {  # (ratio, loudness, ring) partials
    'bell': ((.5, .5, 1.2), (1, 1, 1), (1.2, .5, .7), (1.5, .35, .6), (2, .5, .5), (2.7, .25, .35), (4.1, .15, .2)),
    'bronze': ((1, 1, 1), (1.47, .7, .8), (2.09, .6, .65), (2.56, .5, .5), (3.4, .4, .35), (4.9, .3, .25), (6.7, .2, .15)),
    'blade': ((1, .6, 1), (2.76, .8, .8), (5.4, .7, .5), (8.93, .5, .3), (13.3, .3, .2)),
    'stone': ((1, 1, 1), (1.63, .8, .7), (2.35, .6, .5), (3.71, .5, .35), (5.2, .35, .2)),
    'wood': ((1, 1, 1), (2.57, .5, .5), (4.6, .25, .3), (7.1, .12, .2)),
    'glass': ((1, 1, 1), (2.32, .7, .8), (4.25, .5, .6), (6.63, .35, .4), (9.4, .2, .3)),
    'bone': ((1, 1, 1), (2.1, .7, .6), (3.3, .5, .4), (5.9, .25, .2)),
    'coin': ((1, .8, 1), (1.51, .7, .9), (2.23, .8, .7), (3.05, .5, .5), (4.2, .3, .3)),
}


def modal(r, what, f, ring, click=.3, loose=.02):
    """Strike a solid. f is its lowest note, ring how long it sounds (stone .1, wood .12, bronze 1, coin .25)."""
    d = ring * 1.6 + .02; t = t_(d); o = np.zeros(len(t))
    for ratio, g, k in SOLID[what]:
        hz = f * ratio * (1 + r.uniform(-loose, loose))
        if hz < SR * .46: o += g * np.sin(PI2 * hz * t + r.uniform(0, 6)) * np.exp(-t * 6.9 / (ring * 1.6 * k))
    o *= np.minimum(1, t / .0008)
    if click:
        c = noise(r, min(d, .012)); o[:len(c)] += click * hp(c, 1500) * np.linspace(1, 0, len(c)) ** 2
    return norm(o)


def scatter(r, d, count, make, shape=lambda u: 1 - u, spread=.6, start=0.):
    """`count` small sounds from make(r) thrown over d seconds; shape(0..1) says how likely and loud over time."""
    parts = []
    while len(parts) < count:
        u = r.uniform()
        w = max(0., float(shape(u)))
        if r.uniform() <= w: parts.append((start + u * d, (.35 + .65 * w) * (1 - spread * r.uniform()), make(r)))
    return mix(*parts)


def thump(r, f=60, d=.3, drop=2.2, slap=.3, slap_hz=900):
    """A weight coming down. drop: how far above f it begins."""
    t = t_(d); hz = f * (1 + (drop - 1) * np.exp(-t * 30))
    ph = PI2 * np.cumsum(hz) / SR
    # overtones carry the weight on a phone, whose speaker plays nothing below about 300 Hz
    o = .7 * np.sin(ph) * env(d, .002, 0, 2.5) + (.5 * np.sin(3 * ph) + .45 * np.sin(5.1 * ph) + .3 * np.sin(7.3 * ph)) * env(d, .001, 0, 7)
    o = drive(o, 2)
    s = lp(noise(r, min(.09, d)), slap_hz); s *= env(len(s) / SR, .001, 0, 3) / (s.std() + 1e-9) * .4
    o[:len(s)] += slap * s
    return norm(o)


def crack(r, f=2500, d=.05, body=0.):
    x = bp(noise(r, d), f * .5, f * 1.8) * env(d, .0004, 0, 5)
    x = norm(x)
    return norm(mix(x, (0, body, modal(r, 'wood', f * .18, .08)))) if body else x


def whoosh(r, d, f0=400, f1=1800, f2=500, q=1.4, peak=.55):
    """Something passing: the pitch of the air goes f0, f1 at its peak, f2."""
    x = sweep(pink(r, d), curve(d, (0, f0), (peak, f1), (1, f2)), q)
    return norm(x * swell(d, peak, 2, 1.6))


# ------------------------------------------------------------ weather, water, fire
def wind(r, d, lo=300, hi=900, q=3.):
    f = lo + (hi - lo) * np.clip(.5 + .5 * slow(r, d, 3), 0, 1)
    x = sweep(pink(r, d), f, q) + .5 * sweep(pink(r, d), f * 1.7, q)
    return x / (x.std() + 1e-9) * .25


def rumble(r, d, f=90): x = lp(pink(r, d), f, 3); x = x / (x.std() + 1e-9) * .25; return drive(x, 2)


def thunder(r, d=1.4, near=1.):
    c = mix(*[(r.uniform(0, .12), r.uniform(.4, 1), crack(r, r.uniform(1200, 4000), .06)) for _ in range(9)])
    roll = lp(pink(r, d), 260) * env(d, .01, 0, 1.6) * (1 + .7 * slow(r, d, 9)); roll = norm(roll)
    return norm(mix((0, near, c), (.02, .9, roll)))


def zap(r, d=.25, f=110, bright=.6):
    """An electric arc."""
    ph = np.cumsum(f * (1 + .5 * slow(r, d, 60))) / SR
    x = np.sign(np.sin(PI2 * ph)) * (.4 + .6 * np.abs(slow(r, d, 180))) + bright * hp(noise(r, d), 3000) * (r.uniform(size=n_(d)) > .5)
    return norm(hp(stutter(x, r, 50, .9), 250) * env(d, .001, d * .2, 1.6))


def bubble(r, f=None, d=None):
    f = f or r.uniform(350, 1500); d = d or .02 + 25 / f * r.uniform(.6, 1.4)
    t = t_(d); return np.sin(PI2 * np.cumsum(f * (1 + .9 * t / d)) / SR) * env(d, .002, 0, 2.2)


def bubbles(r, d, count=30, lo=300, hi=1400, shape=lambda u: 1 - u):
    return norm(scatter(r, d, count, lambda q: bubble(q, np.exp(q.uniform(np.log(lo), np.log(hi)))), shape))


def wash(r, d, f0=600, f1=2600, f2=350, peak=.35):
    """A wave: rises, breaks, runs out."""
    x = lp(pink(r, d) + .5 * noise(r, d), 9000)
    x = sweep(x, curve(d, (0, f0), (peak, f1), (1, f2)), .7, 'lp') * swell(d, peak, 1.6, 1.5)
    return norm(x * (1 + .35 * slow(r, d, 30)))


def fire(r, d, crackle=30, low=1.):
    """Flames: a soft flapping roar with sparks in it."""
    x = lp(pink(r, d), 700) * (1 + .8 * slow(r, d, 14)); x = x / (x.std() + 1e-9) * .25 * low
    if crackle: x = mix(x, (0, .5, scatter(r, d * .95, max(1, int(crackle * d)), lambda q: crack(q, q.uniform(1800, 6000), .012), lambda u: 1)))
    return fit(x, d)


def swarm(r, d, count=6, lo=160, hi=260, bright=1.2):
    """Wings of insects, or many small voices at once."""
    o = np.zeros(n_(d))
    for _ in range(count):
        f = r.uniform(lo, hi) * (1 + .06 * slow(r, d, 8)); ph = np.cumsum(f) / SR + r.uniform()
        o += ((ph % 1) * 2 - 1) * (.6 + .4 * slow(r, d, 5))
    return norm(lp(hp(o, lo), 4000 * bright))


def choir(r, d, notes, vowel='a', size=1., breath=.2):
    """Several voices on notes given in Hz, each a little out."""
    return norm(sum(voice(r, d, f * (1 + r.uniform(-.006, .006)), ((vowel, 0), (vowel, 1)), size, .08, 0, breath, wobble=.012) for f in notes for _ in range(2)))


def shimmer(r, d, notes, ring=.5, count=14, what='glass', shape=lambda u: 1 - u * .6):
    """A sprinkle of small ringing notes."""
    return norm(scatter(r, d, count, lambda q: modal(q, what, q.choice(notes) * q.choice([1, 1, 2]), ring * q.uniform(.6, 1.2), .05), shape))


def flap(r, d=.22, f=320, weight=.5):
    """One beat of a wing. weight 0 a sparrow, 1 a Roc."""
    x = lp(pink(r, d), f * 3) * swell(d, .3, 1.2, 2); x = norm(x)
    return norm(mix(x, (d * .2, weight, thump(r, 70 - 25 * weight, d * .8, 1.6, .1))))


# ------------------------------------------------------------ rooms
def room(x, r, wet=.18, size=.25, dark=4500):
    """A stone court. size is roughly how long it rings, in seconds."""
    d = size * 1.8; ir = noise(r, d) * np.exp(-t_(d) * 6.9 / d); ir[:n_(.008)] = 0
    ir = lp(ir, dark); ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    y = signal.fftconvolve(x, ir)
    return fit(x, len(y) / SR) + wet * y


def cave(x, r, wet=.4): return room(x, r, wet, .9, 1800)
