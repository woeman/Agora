import sys, os, random
sys.path.insert(0, os.path.dirname(__file__))
from comp import *

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/snd_out'
TMP = OUT + '/tmp'; os.makedirs(TMP, exist_ok=True)
ONLY = sys.argv[2:] or None
DR = dict(bd=36, sn=38, crash=49, crash2=57, tri=81, tri_m=80, wb=76, wb2=77, tam=52, sus=55)
MS = dict(hit=50, ghost=53, alt=57, buzz=48)   # marching snare kit

STEMS = dict(
    str=dict(db=0, send=.36, eq=[('hp', 110, 0), ('peak', 350, -3, 1.2), ('peak', 3600, -2.5, 1.4), ('highshelf', 10000, 2)]),
    lo=dict(db=-1, send=.28, eq=[('peak', 120, -1.5, 1.0), ('peak', 330, -4, 1.2), ('hp', 32, 0)]),
    brass=dict(db=0, send=.40, eq=[('hp', 80, 0), ('peak', 400, -3.5, 1.2), ('peak', 2900, -3, 1.4), ('highshelf', 9000, 1.5)]),
    winds=dict(db=-6, send=.42, eq=[('hp', 150, 0), ('peak', 3400, -4, 1.5), ('highshelf', 7000, -3)]),
    choir=dict(db=-1, send=.62, eq=[('hp', 120, 0), ('peak', 420, -2.5, 1.2), ('highshelf', 6000, -3)]),
    perc=dict(db=-4, send=.46, eq=[('peak', 70, 2, 1), ('peak', 300, -4, 1.2), ('peak', 3000, -2, 1.5)]),
    kit=dict(db=-9, send=.50, eq=[('hp', 140, 0), ('peak', 3300, -4, 1.5), ('highshelf', 9000, -2)]),
    cym=dict(db=-8, send=.50, eq=[('hp', 300, 0), ('highshelf', 8000, -3)]),
    keys=dict(db=-7, send=.32, eq=[('hp', 120, 0), ('peak', 3000, -4, 1.5), ('lp', 7000, 0)]),
)


def chord(root, kind='M'):
    r = P(root)
    iv = dict(M=[0, 4, 7], m=[0, 3, 7], d7=[0, 4, 7, 10], m7=[0, 3, 7, 10], dim=[0, 3, 6], sus=[0, 5, 7], m6=[0, 3, 7, 9])[kind]
    return [r + i for i in iv]


def voice(ch, lo, hi):
    return [p for p in range(P(lo), P(hi) + 1) if any((p - c) % 12 == 0 for c in ch)]


def roll(s, name, beat, dur, p, v0=40, v1=100, step=.125):
    k = int(dur / step)
    for i in range(k): s.n(name, beat + i * step, step * 1.4, p, v0 + (v1 - v0) * (i / max(1, k - 1)) ** 1.5)


def timp_note(root):
    """pick a timpani pitch for a chord root inside the drum range (D2..A3)"""
    p = root
    while p > P('A3'): p -= 12
    while p < P('D2'): p += 12
    return p


# ================================================================ (retired title) Overture of Self-Importance (D major march)
def march():
    s = Song(104, seed=11)
    s.inst('hn', 'horn', 0, vol=118, pan=50, stem='brass', swell=.45)
    s.inst('tpt', 'trumpet', 1, vol=96, pan=74, stem='brass', swell=.3)
    s.inst('tbn', 'trombone', 2, vol=100, pan=84, stem='brass')
    s.inst('tuba', 'tuba', 3, vol=104, pan=64, stem='lo')
    s.inst('vln', 'vlnslow', 4, vol=96, pan=36, stem='str', swell=.5)
    s.inst('vla', 'vlaslow', 5, vol=90, pan=58, stem='str', swell=.5)
    s.inst('cel', 'celpizz', 6, vol=110, pan=76, stem='lo')
    s.inst('cb', 'cbpizz', 7, vol=110, pan=70, stem='lo')
    s.inst('picc', 'piccolo', 8, vol=60, pan=90, stem='winds')
    s.inst('bsn', 'bassoon', 10, vol=124, pan=40, stem='winds')
    s.inst('ob', 'oboe', 11, vol=110, pan=24, stem='winds')
    s.inst('timp', 'timp', 12, vol=118, stem='perc', jit=.004)
    s.inst('bdr', 'bdrum', 13, vol=115, stem='perc', jit=.003)
    s.inst('glock', 'glock', 14, vol=70, pan=96, stem='keys')
    s.inst('choir', 'choir', 15, vol=82, stem='choir', swell=.6)
    s.inst('sn', 'march', 9, drum=True, vol=100, pan=60, stem='kit', jit=.004)
    s.inst('cym', 'orch', 9, drum=True, vol=110, stem='cym', jit=.002)
    prog = [('D3', 'M'), ('G2', 'M'), ('D3', 'M'), ('A2', 'M'), ('B2', 'm'), ('G2', 'M'), ('E3', 'd7'), ('A2', 'M'),
            ('D3', 'M'), ('F#2', 'm'), ('G2', 'M'), ('E3', 'm'), ('A2', 'M'), ('A2', 'd7'), ('D3', 'M'), ('A2', 'M')]
    mel = [
        [('A4', 1.5), ('A4', .5), ('D5', 1), ('F#5', 1)], [('G5', 1.5), ('F#5', .5), ('E5', 1), ('D5', 1)],
        [('F#5', 1.5), ('E5', .5), ('D5', 1), ('A4', 1)], [('B4', .5), ('C#5', .5), ('D5', .5), ('E5', .5), ('E5', 2)],
        [('F#5', 1.5), ('F#5', .5), ('B5', 1), ('A5', 1)], [('G5', 1.5), ('F#5', .5), ('E5', 1), ('G5', 1)],
        [('E5', 1), ('G#5', 1), ('B5', 1.5), ('A5', .5)], [('A5', 3), (None, 1)],
        [('D5', 1.5), ('D5', .5), ('F#5', 1), ('A5', 1)], [('F#5', 1.5), ('E5', .5), ('C#5', 1), ('A4', 1)],
        [('B4', 1.5), ('D5', .5), ('G5', 1), ('B5', 1)], [('A5', .5), ('G5', .5), ('F#5', .5), ('E5', .5), ('G5', 2)],
        [('F#5', 1.5), ('A5', .5), ('D6', 2)], [('C#6', 1), ('B5', 1), ('A5', 1), ('G5', 1)],
        [('F#5', 1.5), ('E5', .5), ('D5', 2)], [(None, 4)],
    ]
    for bar, ((r, k), m) in enumerate(zip(prog, mel)):
        b = bar * 4; ch = chord(r, k); root = ch[0]; big = bar >= 8
        dyn = [0, 4, 8, 4][bar % 4] + (10 if big else 0)
        s.seq('hn', b, [(P(p) - 12 if p else None, d) for p, d in m], vel=88 + dyn, leg=.94, phrase=8)
        if big or 4 <= bar < 8: s.seq('tpt', b, [(p, d) for p, d in m], vel=70 + dyn, leg=.86, phrase=8)
        if bar >= 12: s.seq('picc', b, [(P(p) + 12 if p else None, d) for p, d in m], vel=58, leg=.8)
        # oom (tuba, pizz basses) - pah (trombones), sustained upper strings
        s.n('tuba', b, .7, root - 12, 86 + dyn); s.n('tuba', b + 2, .7, root - 5, 78 + dyn)
        s.n('cb', b, .5, root - 12, 96); s.n('cb', b + 2, .5, root - 5, 88)
        s.n('cel', b, .5, root, 84); s.n('cel', b + 2, .5, root + 7, 76)
        for off in (1, 3): s.n('tbn', b + off, .42, voice(ch, 'D3', 'D4')[:3], 66 + dyn)
        s.n('vln', b, 3.95, voice(ch, 'A4', 'A5'), 70 + dyn)
        s.n('vla', b, 3.95, voice(ch, 'D4', 'F#4'), 64 + dyn)
        if big: s.n('choir', b, 3.95, voice(ch, 'C4', 'D5'), 62 + dyn)
        tp = timp_note(root)
        s.n('timp', b, .7, tp, 92 + dyn); s.n('timp', b + 2, .5, timp_note(root + 7), 66 + dyn)
        s.n('bdr', b, 1, 36, 92 + dyn); s.n('bdr', b + 2, 1, 36, 70 + dyn)
        # field drum: the classic march cadence
        for t, v in ((1, 86), (2.5, 56), (2.75, 64), (3, 88)): s.n('sn', b + t, .2, MS['hit'] if v > 80 else s.rnd.choice([MS['ghost'], MS['alt']]), v + dyn + s.rnd.choice([-8, -3, 0, 4]))
        for t in (1.5, 3.5): s.n('sn', b + t, .2, MS['ghost'], 40)
        if bar in (0, 8, 12): s.n('cym', b, 2, DR['crash'], 100)
        if bar in (3, 7, 11): s.n('glock', b + 2, .5, ch[-1] + 24, 76)
    # the woodwinds comment in the gaps: a self-satisfied oboe trill, then a bassoon scurrying back to its seat
    b = 7 * 4 + 3
    for i in range(8): s.n('ob', b + i * .125, .12, 'A5' if i % 2 == 0 else 'B5', 74 + i * 3)
    b = 15 * 4
    for i, p in enumerate(['A2', 'B2', 'C#3', 'D3', 'E3', 'F#3', 'G3', 'G#3', 'A3']): s.n('bsn', b + .25 + i * .33, .24, p, 96 + i * 2)
    roll(s, 'sn', b + 2, 2, MS['buzz'], 30, 96); roll(s, 'timp', b + 2, 2, P('A2'), 30, 104)
    return make_loop(s, 'march', OUT, 16, TMP, kbps=112, stems=STEMS, rms=.15, rt=2.6)


# ================================================================ TITLE: Thoughts Taking Wing (G major, light 3/4, airy)
def title():
    s = Song(150, bpb=3, seed=31)
    s.inst('fl', 'flute', 0, vol=112, pan=44, stem='air', swell=.5)
    s.inst('cl', 'clarinet', 1, vol=100, pan=84, stem='air', swell=.4)
    s.inst('picc', 'piccolo', 2, vol=70, pan=96, stem='air')
    s.inst('ob', 'oboe', 3, vol=96, pan=24, stem='air', swell=.4)
    s.inst('harp', 'harp', 4, vol=100, pan=100, stem='keys2', jit=.006)
    s.inst('cel', 'celesta', 5, vol=90, pan=30, stem='keys2', jit=.004)
    s.inst('glock', 'glock', 6, vol=70, pan=90, stem='keys2', jit=.003)
    s.inst('vln', 'vlnslow', 7, vol=92, pan=36, stem='str', swell=.6)
    s.inst('vla', 'vlaslow', 8, vol=84, pan=60, stem='str', swell=.6)
    s.inst('vpz', 'vlnpizz', 10, vol=96, pan=70, stem='str')
    s.inst('cbz', 'cbpizz', 11, vol=104, pan=64, stem='lo')
    s.inst('hn', 'horn', 12, vol=96, pan=50, stem='brass', swell=.6)
    s.inst('bsn', 'bassoon', 13, vol=118, pan=40, stem='air')
    s.inst('kit', 'orch', 9, drum=True, vol=80, stem='cym', jit=.003)
    A = [('G2', 'M'), ('D3', 'M'), ('E3', 'm'), ('C3', 'M'), ('G2', 'M'), ('A2', 'm'), ('D3', 'M'), ('D3', 'd7'),
         ('G2', 'M'), ('B2', 'd7'), ('E3', 'm'), ('C3', 'M'), ('A2', 'm'), ('D3', 'M'), ('G2', 'M'), ('G2', 'M')]
    B = [('C3', 'M'), ('D3', 'M'), ('B2', 'm'), ('E3', 'm'), ('A2', 'm'), ('D3', 'M'), ('G2', 'M'), ('E3', 'd7'),
         ('A2', 'm'), ('D3', 'M'), ('B2', 'm'), ('E3', 'm'), ('C3', 'M'), ('D3', 'M'), ('G2', 'M'), ('D3', 'd7')]
    prog = A + B
    # a soaring waltz tune: two-bar cells that climb, float on a long note, and drift down
    cells = [[(0, 2), (2, 1)], [(4, 3)], [(5, 1), (4, 1), (2, 1)], [(4, 2), (None, 1)],
             [(7, 1.5), (6, .5), (4, 1)], [(2, 3)], [(1, 1), (2, 1), (4, 1)], [(5, 3)]]
    sc = [P('G4') + i for i in (0, 2, 4, 5, 7, 9, 11)]
    deg = lambda d, base: base[d % 7] + 12 * (d // 7)
    for bar, (r, k) in enumerate(prog):
        b = bar * 3; ch = chord(r, k); root = ch[0]; second = bar >= 16
        # harp: rippling arpeggio in eighths across the bar
        arp = voice(ch, 'D4', 'D6')
        for i in range(6): s.n('harp', b + i * .5, .9, arp[[0, 2, 4, 3, 1, 2][i] % len(arp)] + (12 if i == 2 else 0), 54 + (10 if i == 0 else 0))
        # light pizzicato oom-pa-pa
        s.n('cbz', b, .4, root, 72)
        for t in (1, 2): s.n('vpz', b + t, .25, voice(ch, 'D4', 'D5')[:2], 44)
        # airy high strings holding the harmony
        if bar % 2 == 0: s.n('vln', b, 5.9, voice(ch, 'D5', 'D6')[:2], 40 + (6 if second else 0))
        if second and bar % 4 == 0: s.n('hn', b, 5.8, voice(ch, 'B3', 'D4')[:1], 44)
        # sparkles
        for k2, tt in enumerate((0, 1.5) if bar % 2 else (2,)):
            s.n('cel', b + tt, .8, voice(ch, 'G5', 'G6')[(bar + k2) % 3], 56)
        if bar % 4 == 3: s.n('glock', b + 2.5, .6, voice(ch, 'D6', 'D7')[0], 60)
        if bar % 8 == 0: s.n('kit', b, 1.5, DR['tri'], 38)
    # melody: flute first time, oboe + flute an octave apart the second time, clarinet answers in the gaps
    for ph in range(4):
        base = [p + (12 if ph == 3 else 0) for p in sc]
        shift = [0, 0, 2, 0][ph]
        for ci, cell in enumerate(cells):
            b = (ph * 8 + ci) * 3; beat = b
            for d, ln in cell:
                if d is not None:
                    p = deg(d + shift, base)
                    s.n('fl', beat, ln * .95, p, 96 + (6 if ln >= 2 else 0))
                    if ph >= 2: s.n('ob', beat, ln * .95, p - 12, 70)
                beat += ln
            if ci in (3, 7):  # clarinet answer in the held bar
                for j, dd in enumerate([4, 5, 7] if ci == 3 else [7, 5, 4]):
                    s.n('cl', b + 1 + j * .5, .45, deg(dd, sc) - 12, 72)
    # the joke: a tiny bassoon hiccup before the loop starts again, and a piccolo who cannot resist a trill
    s.n('bsn', 31 * 3 + 2, .25, 'D3', 92); s.n('bsn', 31 * 3 + 2.5, .25, 'D2', 96)
    for i in range(10): s.n('picc', 15 * 3 + 1 + i * .1, .09, 'D7' if i % 2 == 0 else 'E7', 52 + i * 2)
    for i, p in enumerate(voice(chord('D3', 'd7'), 'D4', 'D7')): s.n('harp', 31 * 3 + i * .06, .5, p, 70)
    stems = dict(STEMS, str=dict(db=-7, send=.5, eq=[('hp', 250, 0), ('peak', 3600, -3, 1.4)]), lo=dict(db=-2, send=.3, eq=[('hp', 60, 0), ('peak', 250, -4, 1)]), brass=dict(db=-6, send=.5, eq=[('hp', 120, 0)]), air=dict(db=0, send=.62, eq=[('hp', 150, 0), ('peak', 3400, -3, 1.5), ('highshelf', 9000, -1)]),
                 keys2=dict(db=-2, send=.5, eq=[('hp', 120, 0), ('peak', 3000, -2.5, 1.5), ('highshelf', 6000, -4)]))
    return make_loop(s, 'title', OUT, 32, TMP, kbps=112, stems=stems, rms=.11, rt=2.8)



# ================================================================ SHOP: The Footnote Bazaar (G minor, baroque-sneaky)
def shop():
    s = Song(98, seed=5)
    s.inst('hpsi', 'harpsichord', 0, vol=82, pan=40, stem='keys', jit=.006)
    s.inst('vpz', 'vlnpizz', 1, vol=106, pan=30, stem='str')
    s.inst('vapz', 'vlapizz', 2, vol=100, pan=80, stem='str')
    s.inst('cbz', 'cbpizz', 3, vol=112, pan=64, stem='lo')
    s.inst('czp', 'celpizz', 4, vol=106, pan=70, stem='lo')
    s.inst('bsn', 'bassoon', 5, vol=124, pan=54, stem='winds', swell=.3)
    s.inst('clar', 'clarinet', 6, vol=108, pan=86, stem='winds', swell=.3)
    s.inst('fl', 'flute', 7, vol=96, pan=26, stem='winds', swell=.3)
    s.inst('ob', 'oboe', 8, vol=100, pan=18, stem='winds', swell=.3)
    s.inst('pad', 'vlnslow', 10, vol=70, pan=64, stem='str', swell=.6)
    s.inst('harp', 'harp', 11, vol=90, pan=104, stem='keys')
    s.inst('kit', 'orch', 9, drum=True, vol=80, stem='kit', jit=.004)
    A = [('G2', 'm'), ('C3', 'm'), ('F2', 'M'), ('A#2', 'M'), ('D#2', 'M'), ('C3', 'm'), ('D3', 'M'), ('D3', 'd7')]
    B = [('G2', 'm'), ('D#2', 'M'), ('A#2', 'M'), ('F2', 'M'), ('C3', 'm'), ('A2', 'dim'), ('D3', 'd7'), ('G2', 'm')]
    prog = A + B + A + B
    sc = sorted({p + 12 * o for p in [7, 9, 10, 0, 2, 3, 5, 6] for o in range(2, 8)})
    rhythms = [[.5, .5, .5, .5, 1, 1], [1, .5, .5, 1.5, .5], [.5, .5, 1, .5, .5, 1], [.75, .25, .5, .5, 1, 1], [.5, .5, .5, .5, .5, .5, 1]]

    def tune(name, bar0, nbars, lo, hi, vel, seed, stacc=.5):
        rnd = random.Random(seed); cur = None; lo, hi = P(lo), P(hi)
        for i in range(nbars):
            bar = bar0 + i; r, k = prog[bar]; ch = chord(r, k)
            rh = rhythms[(seed + i) % len(rhythms)] if i % 4 != 3 else [1, 1, 2]
            pool = [p for p in sc if lo <= p <= hi]
            for j, d in enumerate(rh):
                pos = sum(rh[:j]); strong = pos % 2 == 0
                if cur is None: cur = pool[len(pool) // 2]
                if strong:
                    cands = [p for p in range(lo, hi + 1) if any((p - c) % 12 == 0 for c in ch)]
                    cur = min(cands, key=lambda p: abs(p - cur) + rnd.random() * 3)
                else:
                    idx = min(range(len(pool)), key=lambda q: abs(pool[q] - cur))
                    cur = pool[max(0, min(len(pool) - 1, idx + rnd.choice([-1, 1, 1, -2, 2])))]
                last = i % 4 == 3 and j == len(rh) - 1
                s.n(name, bar * 4 + pos, d * (.95 if last else stacc), cur, vel + (8 if strong else 0) + [0, 3, 6, 2][i % 4])

    for bar, (r, k) in enumerate(prog):
        b = bar * 4; ch = chord(r, k); root = ch[0]
        arp = voice(ch, 'G3', 'D5')
        pat = [arp[0], arp[2 % len(arp)], arp[1], arp[3 % len(arp)], arp[0], arp[2 % len(arp)], arp[1], arp[-1]]
        thin = (bar // 8) % 2 == 1
        for i, p in enumerate(pat):
            if thin and i % 2: continue
            s.n('hpsi', b + i * .5, .42 if not thin else .9, p, 58 + (10 if i % 2 == 0 else 0) + s.rnd.choice([-6, 0, 4]))
        s.n('hpsi', b, 1.8, root, 70)
        walk = [root, root + 7, root + 12, root + 7] if bar % 2 == 0 else [root, root + (3 if k in ('m', 'dim') else 4), root + 7, root + 5]
        for i, p in enumerate(walk): s.n('cbz', b + i, .4, p - 12 if p - 12 >= P('E1') else p, 96 if i == 0 else 78)
        s.n('czp', b, .4, root, 74); s.n('czp', b + 2, .4, root + 7, 68)
        if (bar // 8) % 2 == 1: s.n('pad', b, 3.95, voice(ch, 'G3', 'D5'), 50)
        s.n('kit', b + 1, .2, DR['wb'], 44); s.n('kit', b + 3, .2, DR['wb2'], 40)
        if bar % 2 == 1: s.n('kit', b + 3.5, .4, DR['tri'], 40)
        s.n('vpz', b + .5, .3, voice(ch, 'D4', 'D5')[:2], 64); s.n('vapz', b + 2.5, .3, voice(ch, 'G3', 'G4')[:2], 60)
    tune('bsn', 0, 8, 'A#2', 'D4', 92, 1)
    tune('clar', 8, 8, 'G4', 'A#5', 84, 2)
    tune('ob', 16, 8, 'D5', 'D6', 84, 3)
    tune('fl', 16, 8, 'G5', 'G6', 52, 3)
    tune('bsn', 24, 4, 'G2', 'C4', 92, 4)
    tune('fl', 28, 4, 'D5', 'D6', 76, 5)
    for bar in (7, 15, 23, 31):
        r, k = prog[bar]
        for i, p in enumerate(voice(chord(r, k), 'C4', 'E6')): s.n('harp', bar * 4 + 2 + i * .08, .6, p, 66)
    return make_loop(s, 'shop', OUT, 32, TMP, kbps=96, stems=STEMS, rms=.12, rt=1.9)


# ================================================================ BATTLE: Clash of Minds (D minor)
BATTLE_PROG = [('D3', 'm'), ('A#2', 'M'), ('C3', 'M'), ('A2', 'M'), ('D3', 'm'), ('A#2', 'M'), ('G2', 'm'), ('A2', 'M'),
               ('F2', 'M'), ('C3', 'M'), ('D3', 'm'), ('A#2', 'M'), ('G2', 'm'), ('A2', 'M'), ('D3', 'm'), ('A2', 'd7')]
BATTLE_MEL = [
    [('D4', 1.5), ('A4', .5), ('A4', 2)], [('A#4', 1), ('A4', .5), ('G4', .5), ('F4', 1), ('D4', 1)],
    [('E4', 1.5), ('G4', .5), ('C5', 1), ('A#4', .5), ('A4', .5)], [('A4', 2), ('G4', .5), ('F4', .5), ('E4', 1)],
    [('D5', 1.5), ('C5', .5), ('A4', 2)], [('A#4', 1), ('D5', 1), ('F5', 1.5), ('E5', .5)],
    [('D5', 1), ('A#4', 1), ('G4', 1), ('A#4', 1)], [('A4', 2), ('C#5', 1), ('E5', 1)],
    [('F5', 1.5), ('E5', .5), ('C5', 2)], [('E5', 1), ('D5', .5), ('C5', .5), ('G4', 2)],
    [('A4', .5), ('A#4', .5), ('C5', .5), ('D5', .5), ('F5', 2)], [('F5', 1.5), ('G5', .5), ('F5', 1), ('D5', 1)],
    [('G5', 1.5), ('F5', .5), ('D5', 1), ('A#4', 1)], [('C#5', 1), ('E5', 1), ('A5', 2)],
    [('F5', 1.5), ('E5', .5), ('D5', 2)], [('E5', .5), ('C#5', .5), ('A4', 1), (None, 2)],
]


def battle(name='battle', bpm=136, tr=0, final=False):
    s = Song(bpm, seed=21 + tr)
    s.inst('hn', 'horn', 0, vol=120, pan=46, stem='brass', swell=.5)
    s.inst('tpt', 'trumpet', 1, vol=98, pan=78, stem='brass', swell=.35)
    s.inst('tbn', 'trombone', 2, vol=106, pan=88, stem='brass')
    s.inst('tuba', 'tuba', 3, vol=100, stem='lo')
    s.inst('vln', 'vlnfast', 4, vol=96, pan=30, stem='str', jit=.005)
    s.inst('vla', 'vlafast', 5, vol=96, pan=56, stem='str', jit=.005)
    s.inst('cel', 'celfast', 6, vol=112, pan=74, stem='lo', jit=.005)
    s.inst('cb', 'cbfast', 7, vol=112, pan=66, stem='lo', jit=.005)
    s.inst('pad', 'vlnslow', 8, vol=86, pan=40, stem='str', swell=.6)
    s.inst('trem', 'vlntrem', 10, vol=90, pan=40, stem='str', swell=.7)
    s.inst('choir', 'choir', 11, vol=100 if final else 88, stem='choir', swell=.7)
    s.inst('timp', 'timp', 12, vol=122, stem='perc', jit=.003)
    s.inst('bdr', 'bdrum', 13, vol=120, stem='perc', jit=.003)
    s.inst('bsn', 'bassoon', 14, vol=124, pan=30, stem='winds')
    s.inst('picc', 'piccolo', 15, vol=72, pan=96, stem='winds')
    s.inst('kit', 'orch', 9, drum=True, vol=96, stem='kit', jit=.003)
    if final: s.inst('organ', 'organ', 15, vol=70, stem='choir')  # replaces piccolo on the final round
    T = lambda p: P(p) + tr
    acc3 = [0, 1.5, 3]
    for half in range(2):
        for i, ((r, k), m) in enumerate(zip(BATTLE_PROG, BATTLE_MEL)):
            bar = half * 16 + i; b = bar * 4
            ch = [c + tr for c in chord(r, k)]; root = ch[0]
            calm = half == 0 and 8 <= i < 12 and not final     # a breath: tremolo, no drums but timpani
            hot = (half == 1) or final
            dyn = [0, 3, 6, 9][i % 4] + (8 if hot else 0) - (14 if calm else 0)
            ost = [root, root, root + 12, root, root + 7, root, root + 12, root + (10 if k in ('m', 'd7') else 7)]
            for j, p in enumerate(ost):
                acc = j * .5 in acc3
                v = (s.rnd.choice([98, 104, 110]) if acc else s.rnd.choice([54, 60, 66, 72, 78])) + dyn * .5
                ln = .38 if acc else s.rnd.choice([.22, .26, .3])
                s.n('cel', b + j * .5, ln, p, v); s.n('cb', b + j * .5, ln, p - 12, v - 8)
                if not calm: s.n('vla', b + j * .5, .26, p + 12, v - 14)
            if hot:
                hi = voice(ch, P('D5') + tr, P('D6') + tr)
                for j in range(16): s.n('vln', b + j * .25, .17, hi[(j * 2 + j // 4) % len(hi)], (86 if j % 4 == 0 else 58) + dyn * .4)
            elif calm:
                s.n('trem', b, 3.95, voice(ch, P('A4') + tr, P('A5') + tr), 70)
            else:
                s.n('pad', b, 3.95, voice(ch, P('A4') + tr, P('A5') + tr), 66 + dyn)
            s.seq('hn', b, [(T(p) if p else None, d) for p, d in m], vel=88 + dyn, leg=.95, phrase=10)
            if hot: s.seq('tpt', b, [(T(p) + 12 if p else None, d) for p, d in m], vel=74 + dyn, leg=.86, phrase=8)
            elif not calm: s.seq('tpt', b, [(T(p) if p else None, d) for p, d in m], vel=58 + dyn, leg=.86)
            if not calm:
                for t in acc3:
                    s.n('tbn', b + t, .34, voice(ch, P('A2') + tr, P('A3') + tr)[:3], 84 + dyn)
                    s.n('tuba', b + t, .34, root - 12, 84 + dyn)
            if hot or i >= 8: s.n('choir', b, 3.95, voice(ch, P('A3') + tr, P('D5') + tr), 70 + dyn)
            if final: s.n('organ', b, 3.95, [root - 12] + voice(ch, P('G3') + tr, P('G4') + tr), 70)
            tp = timp_note(root)
            for t in acc3: s.n('timp', b + t, .45, tp, (108 if t == 0 else 92) + dyn * .5 - (20 if calm else 0))
            if not calm:
                s.n('bdr', b, 1, 36, 104 + dyn * .5)
                if hot: s.n('bdr', b + 3, 1, 36, 84)
                for j in (2, 6): s.n('kit', b + j * .5, .2, DR['sn'], 80 + dyn)
                if hot:
                    for j in range(8): s.n('kit', b + j * .5 + .25, .12, DR['sn'], 34)
            if i % 4 == 0 and not calm: s.n('kit', b, 2, DR['crash'] if i % 8 == 0 else DR['crash2'], 100)
            if calm and i == 11: roll(s, 'kit', b, 4, DR['sus'], 20, 90, .125)
        # tongue-in-cheek: the bassoon and the piccolo get the last word of every phrase
        b = (half * 16 + 15) * 4 + 2
        s.seq('bsn', b, [(T('A2'), .25), (T('C#3'), .25), (T('E3'), .25), (T('A3'), .25)], vel=104, leg=.6)
        if not final: s.seq('picc', b + 1, [(T('A6'), .125), (T('G#6'), .125), (T('A6'), .125), (T('E6'), .125), (T('C#6'), .25), (T('A5'), .25)], vel=74, leg=.7)
        roll(s, 'kit', b, 2, DR['sn'], 30, 100)
        roll(s, 'timp', b, 2, timp_note(T('A2')), 40, 116)
    return make_loop(s, name, OUT, 32, TMP, kbps=112, stems=STEMS, rms=.16, rt=2.3)


def final():
    return battle('final', 146, 2, True)


# ================================================================ STINGS
def victory():
    s = Song(112, seed=3)
    s.inst('tpt', 'trumpet', 0, vol=114, pan=72, stem='brass', swell=.3)
    s.inst('hn', 'horn', 1, vol=118, pan=44, stem='brass', swell=.4)
    s.inst('tbn', 'trombone', 2, vol=108, pan=88, stem='brass', swell=.3)
    s.inst('vln', 'vlnslow', 3, vol=100, pan=34, stem='str', swell=.5)
    s.inst('vla', 'vlaslow', 4, vol=96, pan=60, stem='str', swell=.5)
    s.inst('timp', 'timp', 5, vol=122, stem='perc')
    s.inst('choir', 'choir', 6, vol=100, stem='choir', swell=.6)
    s.inst('glock', 'glock', 7, vol=80, pan=96, stem='keys')
    s.inst('tuba', 'tuba', 8, vol=104, stem='lo')
    s.inst('harp', 'harp', 10, vol=96, pan=104, stem='keys')
    s.inst('cb', 'cbslow', 11, vol=110, stem='lo')
    s.inst('kit', 'orch', 9, drum=True, vol=110, stem='cym')
    t = 1 / 3
    s.seq('tpt', 0, [('D5', t), ('D5', t), ('D5', t), ('A5', 1.5), (None, .5)], vel=106, leg=.85)
    s.seq('tpt', 3, [('F#5', t), ('G5', t), ('A5', t), ('D6', 4)], vel=112, leg=.97)
    s.n('hn', 0, 1, voice(chord('D4'), 'D4', 'A4'), 88); s.n('hn', 1, 2, voice(chord('A3'), 'C#4', 'A4'), 96)
    s.n('hn', 3, 1, voice(chord('G3'), 'D4', 'B4'), 92); s.n('hn', 4, 4, voice(chord('D3'), 'D4', 'A4'), 108)
    s.n('tbn', 4, 4, voice(chord('D3'), 'D3', 'A3'), 104)
    s.n('vln', 4, 4.5, voice(chord('D3'), 'D5', 'D6'), 100); s.n('vla', 4, 4.5, voice(chord('D3'), 'F#4', 'D5'), 96)
    s.n('choir', 4, 4.5, voice(chord('D3'), 'A3', 'D5'), 100)
    s.n('tuba', 1, 2, 'A1', 96); s.n('tuba', 4, 4, 'D2', 108); s.n('cb', 4, 4.5, 'D2', 100)
    roll(s, 'timp', 2, 2, P('A2'), 40, 118)
    s.n('timp', 4, 1, 'D2', 127)
    s.n('kit', 4, 3, DR['crash'], 118); s.n('kit', 4, 3, DR['crash2'], 96)
    for i, p in enumerate(voice(chord('D4'), 'D4', 'D7')): s.n('harp', 3.4 + i * .05, .6, p, 88)
    s.n('glock', 4, 1, 'D6', 96); s.n('glock', 4.5, 1, 'A6', 86)
    s.n('kit', 9.2, .5, DR['tri'], 56)   # one smug triangle after everyone has stopped
    return make_sting(s, 'victory', OUT, 9.6, TMP, fade=.6, stems=STEMS, rms=.14, tail_s=.9)


def defeat():
    s = Song(66, seed=4)
    s.inst('vln', 'vlnslow', 0, vol=100, pan=36, stem='str', swell=.6)
    s.inst('vla', 'vlaslow', 1, vol=96, pan=60, stem='str', swell=.6)
    s.inst('cel', 'celslow', 2, vol=108, pan=76, stem='lo', swell=.6)
    s.inst('ob', 'oboe', 3, vol=112, pan=44, stem='winds', swell=.5)
    s.inst('choir', 'choir', 4, vol=86, stem='choir', swell=.6)
    s.inst('timp', 'timp', 5, vol=112, stem='perc')
    s.inst('bsn', 'bassoon', 6, vol=124, pan=54, stem='winds')
    s.inst('tbn', 'trombone', 7, vol=96, pan=84, stem='brass', swell=.4)
    s.inst('kit', 'orch', 9, drum=True, vol=90, stem='cym')
    s.n('vln', 0, 1, voice(chord('G2', 'm'), 'D4', 'D5'), 80); s.n('vln', 1, 1, voice(chord('A2', 'd7'), 'C#4', 'C#5'), 84)
    s.n('vln', 2, 3, voice(chord('D3', 'm'), 'D4', 'F5'), 86)
    s.n('vla', 0, 1, 'A#3', 76); s.n('vla', 1, 1, 'A3', 78); s.n('vla', 2, 3, 'A3', 80)
    s.n('cel', 0, 1, 'G2', 90); s.n('cel', 1, 1, 'A2', 92); s.n('cel', 2, 3, 'D2', 96)
    s.n('choir', 2, 3, voice(chord('D3', 'm'), 'A3', 'A4'), 84)
    s.seq('ob', 0, [('A#4', .75), ('A4', .25), ('G4', .5), ('E4', .5), ('F4', 1.5), ('E4', .5), ('D4', 1)], vel=96, leg=.96)
    s.seq('tbn', 0, [('D3', 1), ('C#3', 1), ('D3', 3)], vel=76, leg=.98)
    s.n('timp', 2, 1.5, 'D2', 100); roll(s, 'timp', 0, 2, P('A2'), 24, 76)
    s.n('kit', 2, 3, DR['tam'], 66)
    s.n('bsn', 5.0, .3, 'D2', 108)    # the bassoon has the last word
    return make_sting(s, 'defeat', OUT, 5.4, TMP, fade=.5, stems=STEMS, rms=.12, tail_s=.9)


CUES = dict(title=title, march=march, shop=shop, battle=battle, final=final, victory=victory, defeat=defeat)
if __name__ == '__main__':
    for k, f in CUES.items():
        if (ONLY and k not in ONLY) or (not ONLY and k == 'march'): continue
        d = f(); print(f'{k}: {d:.1f}s  {os.path.getsize(f"{OUT}/{k}.mp3") // 1024} KB', flush=True)
