"""Sound effects: physical-ish synthesis for impacts, GM renders for musical cues. Writes mp3s to OUT/sfx."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from comp import *
import numpy as np

OUT = (sys.argv[1] if len(sys.argv) > 1 else '/tmp/snd_out') + '/sfx'
TMP = OUT + '/tmp'; os.makedirs(TMP, exist_ok=True)
SR = 44100
rng = np.random.default_rng(11)


def t_(d): return np.arange(int(d * SR)) / SR


def env(d, a=.002, k=20.0):
    t = t_(d); e = np.exp(-t * k)
    na = max(1, int(a * SR)); e[:na] *= np.linspace(0, 1, na)
    return e


def noise(d): return rng.standard_normal(int(d * SR))


def biquad(x, kind, f, q=.707):
    w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    if kind == 'lp': b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    elif kind == 'hp': b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    else: b = [al, 0, -al]
    a = [1 + al, -2 * c, 1 - al]
    b = np.array(b) / a[0]; a = np.array(a) / a[0]
    y = np.zeros_like(x); x1 = x2 = y1 = y2 = 0.0
    for i in range(len(x)):
        xi = x[i]; yi = b[0] * xi + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2
        x2, x1, y2, y1 = x1, xi, y1, yi; y[i] = yi
    return y


def sweep_bp(x, f0, f1, q=2.0, blk=256):
    """band-pass whose centre glides f0->f1 (block-wise)"""
    y = np.zeros_like(x); n = len(x)
    for s in range(0, n, blk):
        f = f0 * (f1 / f0) ** (s / n)
        y[s:s + blk] = biquad(np.concatenate([x[max(0, s - 64):s], x[s:s + blk]]), 'bp', f, q)[-len(x[s:s + blk]):]
    return y


def chirp(f0, f1, d, k=18.0):
    t = t_(d); f = f1 + (f0 - f1) * np.exp(-t * k)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def pad(x, d):
    n = int(d * SR); return np.pad(x, (0, max(0, n - len(x))))[:n] if len(x) < n else x


def mix(*parts):
    n = max(len(p) for p in parts); o = np.zeros(n)
    for p in parts: o[:len(p)] += p
    return o


def room(x, wet=.12, d=.35):
    """small early-reflection room so dry hits sit in the arena"""
    o = np.copy(np.pad(x, (0, int(d * SR))))
    for dl, g in ((.011, .5), (.019, .4), (.029, .33), (.043, .25), (.061, .18), (.083, .12)):
        k = int(dl * SR); o[k:k + len(x)] += x * g * wet * 3
    return o


def stereo(x, width=.0, pan=0.0):
    l = x * (1 - max(0, pan)); r = x * (1 + min(0, pan))
    if width:
        k = int(.0007 * SR); r = np.concatenate([np.zeros(k), r])[:len(l)] * (1 - width * .2) + r * width * .2
    return np.stack([l, r], 1)


def save(name, x, peak=.9):
    if x.ndim == 1: x = stereo(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    fade = min(len(x), int(.004 * SR)); x[-fade:] *= np.linspace(1, 0, fade)[:, None]
    w = f'{TMP}/{name}.wav'; writewav(w, x); enc(w, f'{OUT}/{name}.mp3', 96)


def sat(x, k=2.0): return np.tanh(x * k) / np.tanh(k)


# ---------------------------------------------------------------- punches (melee)
def punch(v):
    r = np.random.default_rng(100 + v)
    d = .32
    body = chirp(150 + 25 * v, 52, d, 22) * env(d, .001, 15) * 1.0               # chest thump
    smack = biquad(r.standard_normal(int(.05 * SR)), 'bp', 1600 + 500 * v, 1.1) * env(.05, .0005, 90) * 1.4  # skin slap
    crack = biquad(r.standard_normal(int(.012 * SR)), 'hp', 3500) * env(.012, .0002, 300) * .7
    cloth = biquad(r.standard_normal(int(.09 * SR)), 'bp', 700, .8) * env(.09, .01, 35) * .35
    sub = np.sin(2 * np.pi * 48 * t_(.22)) * env(.22, .003, 14) * .45
    x = mix(pad(cloth, d), crack, smack, body, sub)
    return room(sat(x, 1.6), .1)


def thud(v):
    """projectile landing: books, scrolls, flasks of argument"""
    r = np.random.default_rng(200 + v)
    d = .3
    body = chirp(210 + 40 * v, 70, d, 26) * env(d, .001, 18) * .8
    paper = biquad(r.standard_normal(int(.14 * SR)), 'bp', 2400 + 700 * v, .7) * env(.14, .001, 30) * .55
    tick = biquad(r.standard_normal(int(.01 * SR)), 'hp', 5000) * env(.01, .0002, 400) * .5
    x = mix(tick, paper, body)
    return room(sat(x, 1.3), .12)


def whoosh(v):
    r = np.random.default_rng(300 + v)
    d = .26 + .05 * v
    n = r.standard_normal(int(d * SR))
    e = np.sin(np.linspace(0, np.pi, len(n))) ** 1.6
    x = sweep_bp(n, 500 + 150 * v, 2600 + 400 * v, 2.2) * e
    tone = np.sin(2 * np.pi * np.cumsum(np.linspace(380, 700, len(n))) / SR) * e * .05
    st = np.stack([x * np.linspace(1.1, .7, len(x)), x * np.linspace(.7, 1.1, len(x))], 1)
    return st + tone[:, None]


def ko():
    d = 1.1
    body = chirp(110, 38, d, 9) * env(d, .002, 5.5) * 1.0
    drop = biquad(noise(.5), 'lp', 400) * env(.5, .002, 9) * .8
    dust = biquad(noise(.9), 'bp', 900, .5) * env(.9, .05, 4.5) * .2
    slap = biquad(noise(.04), 'bp', 1300, 1) * env(.04, .0005, 80) * .9
    return room(sat(mix(slap, drop, body, dust), 1.4), .15, .6)


def click(v):
    """UI: a firm little wooden tick"""
    r = np.random.default_rng(400 + v)
    d = .07
    k = biquad(r.standard_normal(int(d * SR)), 'bp', 1900 + 600 * v, 5) * env(d, .0003, 85)
    lo = np.sin(2 * np.pi * (520 + 80 * v) * t_(d)) * env(d, .0005, 70) * .4
    return mix(k, lo)


def coin():
    d = .55; t = t_(d)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in ((2093, .5, 9), (3140, .35, 12), (4410, .25, 16), (5900, .12, 22)))
    x2 = np.roll(x, int(.07 * SR)) * .7; x2[:int(.07 * SR)] = 0
    tick = biquad(noise(.006), 'hp', 6000) * env(.006, .0001, 500) * .6
    return mix(tick, x * env(d, .0005, 5), x2 * env(d, .0005, 5))


def place():
    d = .14
    knock = chirp(260, 140, d, 30) * env(d, .0008, 40) * .8
    wood = biquad(noise(d), 'bp', 900, 3.5) * env(d, .0005, 45) * .7
    return room(mix(wood, knock), .1)


def paper():
    d = .35
    n = noise(d); g = (np.abs(biquad(noise(d), 'lp', 40)) * 8) ** 1.5
    return biquad(n, 'hp', 2500) * g * env(d, .02, 9) * .7


# ---------------------------------------------------------------- musical sfx via GM
def gm_cue(name, build, beats, bpm=120, fade=.3, rms=.16):
    s = Song(bpm); build(s)
    return make_sting(s, name, OUT, beats, TMP, fade=fade, rms=rms, kbps=96)


def b_combine(s):
    s.inst('harp', 'harp', 0, vol=105, pan=90); s.inst('glock', 'glock', 1, vol=95, pan=40)
    s.inst('brass', 'brass', 2, vol=110); s.inst('str', 'strings', 3, vol=90)
    s.inst('kit', 'orch', 9, vol=110, drum=True); s.inst('choir', 'choir', 4, vol=85)
    for i, p in enumerate([62, 66, 69, 74, 78, 81, 86, 90]): s.n('harp', i * .07, .6, p, 92)
    s.n('brass', .6, .25, [62, 66, 69], 100); s.n('brass', .9, 1.6, [62, 66, 69, 74], 118)
    s.n('str', .9, 1.6, [50, 62, 66, 69, 74], 96); s.n('choir', .9, 1.6, [62, 66, 69], 90)
    s.n('glock', .9, 1, 86, 110); s.n('glock', 1.15, 1, 93, 90)
    s.n('kit', .9, 1, 49, 100); s.n('kit', .9, .4, 81, 80)


def b_wrong(s):
    s.inst('bsn', 'bassoon', 0, vol=127); s.inst('pizz', 'pizz', 1, vol=110)
    s.n('bsn', 0, .22, 'A#2', 112); s.n('bsn', .3, .45, 'A2', 108); s.n('pizz', .3, .3, 'A1', 90)


def b_buy(s):
    s.inst('pizz', 'pizz', 0, vol=115); s.inst('harp', 'harp', 1, vol=100, pan=90)
    s.n('pizz', 0, .3, [62, 69], 100); s.n('harp', .12, .5, 74, 90); s.n('harp', .2, .5, 81, 80)


def b_horn(s):  # the debate is called to order
    s.inst('brass', 'brass', 0, vol=115); s.inst('timp', 'timp', 1, vol=120)
    s.inst('tpt', 'trumpet', 2, vol=110, pan=74); s.inst('kit', 'orch', 9, vol=110, drum=True)
    t = 1 / 3
    s.seq('tpt', 0, [('A4', t), ('A4', t), ('A4', t), ('D5', 1.2)], vel=112, leg=.85)
    s.n('brass', 1, 1.2, [50, 57, 62, 66], 118); s.n('timp', 0, .3, 'A2', 90); s.n('timp', 1, 1, 'D2', 127)
    s.n('kit', 1, 1.5, 49, 110); s.n('kit', 1, .5, 36, 120)


def b_reveal(s):  # a new round / motion is read out
    s.inst('timp', 'timp', 0, vol=115); s.inst('choir', 'choir', 1, vol=100)
    s.inst('bells', 'bells', 2, vol=100); s.inst('str', 'strings', 3, vol=90)
    for i in range(12): s.n('timp', i * .083, .12, 'D2', 40 + i * 6)
    s.n('timp', 1, 1, 'D2', 120); s.n('choir', .6, 1.6, [57, 62, 66], 96); s.n('str', .9, 1.3, [50, 57, 62, 69], 90)
    s.n('bells', 1, 1.5, 74, 100)


def b_rally(s):
    s.inst('horn', 'horn', 0, vol=120); s.inst('kit', 'orch', 9, vol=100, drum=True)
    s.n('horn', 0, .3, 'A3', 100); s.n('horn', .33, .7, 'D4', 112); s.n('kit', .33, .4, 38, 90)


def b_levelup(s):  # "Study" levels the school up
    s.inst('harp', 'harp', 0, vol=105, pan=80); s.inst('brass', 'brass', 1, vol=105)
    s.inst('glock', 'glock', 2, vol=90)
    for i, p in enumerate([67, 71, 74, 79, 83]): s.n('harp', i * .06, .5, p, 90)
    s.n('brass', .35, 1, [55, 62, 67, 71], 108); s.n('glock', .35, 1, 91, 100)


if __name__ == '__main__':
    for v in range(3): save(f'punch{v}', punch(v), .95)
    for v in range(3): save(f'thud{v}', thud(v), .85)
    for v in range(3): save(f'whoosh{v}', whoosh(v), .5)
    for v in range(2): save(f'click{v}', click(v), .6)
    save('ko', ko(), .95); save('coin', coin(), .6); save('place', place(), .75); save('paper', paper(), .55)
    gm_cue('combine', b_combine, 2.6, fade=.5)
    gm_cue('wrong', b_wrong, .8, fade=.15, rms=.18)
    gm_cue('buy', b_buy, .7, fade=.2)
    gm_cue('horn', b_horn, 2.3, 100, fade=.5)
    gm_cue('reveal', b_reveal, 2.3, 100, fade=.6)
    gm_cue('rally', b_rally, 1.1, fade=.2)
    gm_cue('levelup', b_levelup, 1.6, fade=.4)
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.mp3'): print(f, os.path.getsize(f'{OUT}/{f}'))
