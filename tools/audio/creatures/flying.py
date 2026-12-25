"""Winged creatures. See build.py for what each part is, kit.py for the tools."""
from kit import *

# ------------------------------------------------------------ tools of this file (spirits.py borrows them)
def level(x, a=.25): return x * (a / (np.sqrt(np.mean(x ** 2)) + 1e-9))


def reed(x, f, q=1.5):
    """A resonance with steep sides, so that air sounds like a place and not like static."""
    return sweep(sweep(x, f, q), f, q)


def body(x, r, what, f, ring, wet=1.):
    """x heard through a solid: a breath in a brass lamp, a voice in a stone chest. wet 0..1."""
    y = level(signal.fftconvolve(x, modal(r, what, f, ring, 0)), np.sqrt(np.mean(x ** 2)))
    return mix((0, 1 - wet, x), (0, wet, y))


def ticks(r, d, rate, loose=.5):
    """Bare impulses, `rate` a second (number or curve), unevenly spaced and unevenly strong. Feed them to body()."""
    f = np.broadcast_to(np.asarray(rate, float), n_(d)); o = np.zeros(n_(d)); i = 0.
    while i < len(o):
        o[int(i)] = r.uniform(.25, 1) * r.choice([1, -1]); i += SR / max(f[int(i)], 1) * (1 + loose * r.uniform(-.9, 1.1))
    return o


def creak(r, d, rate, f=420, what='wood', ring=.05, loose=.25):
    """Two surfaces that stick and slip: timber, a stone hinge, a shell joint."""
    x = lp(ticks(r, d, rate, loose), 5000)
    return norm(mix((0, 1, body(x, r, what, f, ring)), (0, .6, body(x, r, what, f * 1.37, ring * .7))))


def grain(r, lo, hi, d): return bp(noise(r, d), lo, hi, 2) * swell(d, .35, 1.2, 1.8)


def rustle(r, d, count, lo=900, hi=3200, shape=lambda u: 1 - u, big=.03):
    """Leaves, petals, feathers, cloth: soft dry touches, none of them a click."""
    return norm(scatter(r, d, count, lambda q: grain(q, lo * q.uniform(.7, 1.3), hi * q.uniform(.7, 1.2), big * q.uniform(.5, 1.6)), shape))


def rip(r, d, f0=1900, f1=700, rate=170):
    """A claw through cloth and hide: many threads parting, dropping in pitch."""
    x = np.abs(lp(ticks(r, d, rate, 1.), 900)); x = x / (x.max() + 1e-9) + .12
    return norm(reed(noise(r, d) * x, curve(d, (0, f0), (1, f1)), 1.) * swell(d, .18, 1, 1.4))


def flute(r, d, f0, breath=.4, flutter=0.):
    """A blown pipe or a pure-throated bird. Its edge tone is half air, and it never sits still."""
    f = np.broadcast_to(np.asarray(f0, float), n_(d)) * (1 + .008 * slow(r, d, 9) + .012 * slow(r, d, 30))
    a = 1 + .35 * slow(r, d, 12)
    tone = sine(f) * a + .32 * sine(2 * f) * (1 + .6 * slow(r, d, 16)) + .12 * sine(3 * f) * (1 + slow(r, d, 20))
    air = level(reed(noise(r, d), f, 6) + .7 * reed(noise(r, d), 2 * f, 5) + .12 * reed(noise(r, d), 3.1 * f, 2), .5)
    x = (1 - breath) * tone * .7 + breath * air * 1.5
    return level(tremble(x, 21, flutter, r, .4) if flutter else x)


def pluck(r, f, ring=.6, soft=2500):
    """A gut or wire string (santur, small harp)."""
    d = ring * 1.3; x = np.zeros(n_(d)); k = max(2, int(SR / f)); x[:k] = lp(noise(r, d), soft)[:k]
    x[:k] -= x[:k].mean(); g = 10 ** (-3 / (f * ring)); a = np.zeros(k + 2); a[0] = 1; a[k] = a[k + 1] = -g / 2
    return norm(signal.lfilter([1.], a, x) * env(d, .001, 0, 1.2))


def fwoomp(r, d, f0=300, f1=1100, flap_hz=17):
    """Gas catching: a soft push of air that flutters out."""
    x = sweep(pink(r, d), curve(d, (0, f0), (.18, f1), (1, f0 * .8)), .8, 'lp') * env(d, .012, d * .08, 2)
    return norm(tremble(x, curve(d, (0, flap_hz * 1.6), (1, flap_hz * .6)), .6, r, .8))


class roc:
    """It hunts elephants: a scream like torn copper over wings that move the whole air. It falls as a tree does."""

    def scream(s, r, d, top=1150):
        a = voice(r, d, curve(d, (0, top * .7), (.12, top), (.5, top * .86), (1, top * .45)), (('e', 0), ('a', .3), ('e', 1)), .62, .9, .35, .3, .5, 46, 1.1)
        return drive(a * env(d, .02, d * .25, 1.7), 2.2)

    def strike(s, r, v):
        grip = mix(*[(i * .018, 1 - i * .12, crack(r, 1500 + 500 * i, .05, .5)) for i in range(4)])
        return room(mix((0, 1., thump(r, 66, .4, 2.6, .6, 1100)), (0, .7, grip), (.02, .55, flap(r, .36, 420, 1.)), (.05, .5, s.scream(r, .36, 1000 + 160 * v))), r, .2)

    def hit(s, r, v):
        return mix((0, .8, flap(r, .22, 500, .7)), (0, .6, thump(r, 100, .14, 1.8, .8, 1500)), (.02, .85, s.scream(r, .3, 1350 - 170 * v)))

    def cast(s, r):
        L = .91
        dive = whoosh(r, L + .06, 260, 2600, 700, 2.2, .93)
        return room(mix((0, .9, flap(r, .34, 380, 1)), (.27, .7, flap(r, .28, 460, 1)), (.1, 1., s.scream(r, .8, 1250)), (0, .8, dive),
                        (L, 1.7, thump(r, 52, .6, 3, .8, 1500)), (L, .9, mix(*[(i * .02, 1, crack(r, 1300 + 400 * i, .06, .7)) for i in range(4)])),
                        (L + .04, .6, wash(r, .8, 700, 1900, 300, .1))), r, .25)

    def death(s, r):
        fallw = pitch(whoosh(r, .5, 1500, 700, 250, 1.6, .6), 1)
        creak = mix(*[(t, .5, crack(r, 700 + 300 * i, .05, 1)) for i, t in enumerate((.12, .22, .3, .36, .41))])
        return room(mix((0, 1., s.scream(r, .95, 1200)), (0, .6, creak), (.2, .7, fallw), (.62, 1.7, thump(r, 46, .7, 2.4, .8, 900)),
                        (.64, .5, flap(r, .4, 350, .9)), (.7, .35, scatter(r, 1., 26, lambda q: whoosh(q, .09, 1800, 3200, 1500, 1.2), lambda u: (1 - u) ** 1.2))), r, .28)


class anzu:
    """The storm-bird with a lion's head, and the baked clay he stole. Lion's chest, cracked sky, small dry tablets."""

    def roar(s, r, d, top=230, end=95):
        f = curve(d, (0, top * .6), (.16, top), (.45, top * .82), (1, end))
        chest = voice(r, d, f, (('m', 0), ('a', .18), ('a', .5), ('o', 1)), 1.35, .55, .5, .1, .45, 27, 1.15)
        beak = voice(r, d, f * 3.02, (('e', 0), ('a', .3), ('o', 1)), .7, .4, 0, .1, .3, 41, 1.6)
        return lp(mix(chest, (0, .38, beak)), 3000) * env(d, .025, d * .22, 1.5)

    def clay(s, r, f=None): return modal(r, 'stone', f or r.uniform(620, 1500), r.uniform(.025, .05), .15, .06)

    def bolt(s, r):     # crooked: the sky splits in uneven steps
        at = np.cumsum([0, .021, .034, .014, .043]); return mix(*[(t, 1 - .13 * i, mix((0, 1, crack(r, f, .022, .5)), (0, .5, modal(r, 'stone', f * .33, .04, .2)))) for i, (t, f) in enumerate(zip(at, (2300, 1500, 1900, 1150, 850)))])

    def strike(s, r, v):
        return room(mix((0, 1.6, s.bolt(r)), (.13, .4 * v, s.bolt(r)), (.1, .5, thunder(r, .4, .2)), (.05 + .04 * v, .85 - .3 * v, s.roar(r, .42 - .16 * v, 200 + 95 * v, 100 + 40 * v)),
                        (.05, .5, scatter(r, .35, 6, s.clay))), r, .07, .3)

    def hit(s, r, v):
        return mix((0, .8, flap(r, .17, 420, .6)), (0, .4, s.clay(r, 540 + 170 * v)), (.015, 1.3, s.roar(r, .32, 290 - 60 * v, 130)), (.05, .3, rustle(r, .3, 12, 700, 2400)))

    def cast(s, r):
        L = .6
        suck = backwards(wash(r, .5, 350, 2300, 500, .12))
        stolen = scatter(r, .55, 26, s.clay, lambda u: .15 + u * u)       # wedge after wedge comes loose, faster
        growl = voice(r, .6, curve(.6, (0, 85), (1, 150)), (('m', 0), ('o', 1)), 1.4, .8, .5, .35, .7, 24) * swell(.6, .92, 1.3, 1)
        snap = mix((0, 1, crack(r, 1250, .07, .9)), (0, .9, modal(r, 'stone', 430, .12)), (.022, .7, modal(r, 'stone', 610, .08)), (.05, .5, modal(r, 'stone', 890, .06)))
        return room(mix((0, .5, stolen), (.1, .5, suck), (0, 1., growl), (L, 2.6, snap), (L, 1.4, thunder(r, 1.1, .8)), (L + .02, 1.1, s.roar(r, .8, 250, 80)),
                        (L + .1, .35, scatter(r, .6, 14, s.clay))), r, .24, .4)

    def death(s, r):
        flood = scatter(r, 1.1, 46, s.clay, lambda u: np.sin(min(1, u * 1.15) * np.pi) ** .8)
        gasp = voice(r, .7, curve(.7, (0, 88), (1, 52)), (('o', 0), ('m', 1)), 1.4, .8, .4, .6, .6, 19) * swell(.7, .2, 1, 1.6)
        return room(mix((0, .6, s.bolt(r)), (0, 1.35, s.roar(r, .75, 260, 62)), (.27, .9, thump(r, 82, .22, 2, .8, 1300)), (.31, .6, thump(r, 95, .16, 2, .7, 1500)),
                        (.1, .85, flood), (.52, .9, thump(r, 62, .4, 2.2, .7, 1000)), (.5, .7, flap(r, .34, 330, .8)), (.62, .55, flap(r, .28, 300, .5)),
                        (.7, .75, gasp), (.75, .25, thunder(r, 1.2, 0))), r, .3, .5)


class garuda:
    """King of birds: a clear two-note cry out of a man's chest, ankle bells and gold, four claws that burn."""

    def cry(s, r, d, top=980, up=False):
        c = ((0, top * .62), (.1, top), (.38, top * .96), (.5, top * .74), (1, top * (.9 if up else .5)))
        a = voice(r, d, curve(d, *c), (('i', 0), ('a', .3), ('e', .55), ('a', 1)), .6, .2, .0, .06, 0, 30, 1.6, .012)
        b = voice(r, d, curve(d, *[(x, y * .5) for x, y in c]), (('e', 0), ('a', .4), ('o', 1)), 1.0, .4, .2, .1, .2, 33, 1.5)
        return hp(mix((0, 1, a), (0, .6, b)), 380) * env(d, .018, d * .35, 1.4)

    def bells(s, r, d, count, shape=lambda u: 1 - u): return norm(scatter(r, d, count, lambda q: modal(q, 'coin', q.uniform(1050, 1900), q.uniform(.05, .12), .05), shape))

    def claws(s, r, v, gap=.034): return mix(*[(i * gap * (1 + .3 * (i % 2)), 1 - .13 * i, rip(r, .075, (2300, 1700)[v] - 180 * i, (800, 1100)[v], 150)) for i in range(4)])

    def strike(s, r, v):
        return room(mix((0, .7, thump(r, 125 - 14 * v, .12, 1.8, .7, 1700)), (0, 1.5, s.claws(r, v)), (.05, .85 - .25 * v, s.cry(r, .3, 900 + 190 * v)), (.02, .4, s.bells(r, .3, 8))), r, .08)

    def hit(s, r, v):
        return mix((0, .7, flap(r, .15, 560, .5)), (0, .4, s.bells(r, .2, 6)), (.012, .95, s.cry(r, .24, 1080 - 230 * v)), (.03, .25, rustle(r, .25, 10, 900, 2600)))

    def cast(s, r):
        L = .6
        air = whoosh(r, L + .03, 330, 1900, 1200, 2.6, .95)
        beat = mix((0, .9, flap(r, .2, 480, .6)), (.17, .6, flap(r, .12, 620, .3)))
        snake = hiss(r, .5, curve(.5, (0, 2200), (1, 3000)), 1.6, .5, 27) * swell(.5, .9, 1.2, 1)
        spine = mix(*[(t, 1 - i * .11, modal(r, 'bone', f, .07, .5, .05)) for i, (t, f) in enumerate(((0, 330), (.03, 470), (.075, 390), (.11, 560), (.17, 450)))])
        return room(mix((0, .8, beat), (.12, .75, s.cry(r, .42, 1050)), (0, .85, air), (.1, .3, snake), (L, 1.5, thump(r, 72, .4, 2.8, .9, 1600)), (L, 1.2, spine),
                        (L + .01, .6, s.claws(r, 0)), (L, .5, s.bells(r, .8, 18)), (L + .16, .8, s.cry(r, .7, 760)), (L + .05, .6, fire(r, .9, 22, 1.2) * env(.9, .03))), r, .24, .35)

    def death(s, r):
        fold = mix(*[(t, g, flap(r, .3, f, .4)) for t, g, f in ((.38, .8, 420), (.55, .7, 340), (.7, .4, 280))])
        up = fire(r, 1.1, 40, 1.) * swell(1.1, .3, 1.2, 1.5)
        lift = whoosh(r, 1., 350, 900, 2100, 1.3, .4)
        return room(mix((0, 1.3, s.cry(r, .85, 1000)), (.0, .3, s.bells(r, .3, 8)), (.4, 1., thump(r, 80, .26, 2.2, .8, 1400)), (.4, .5, s.bells(r, .35, 12)), (0, .8, fold),
                        (.3, 1.2, up), (.35, .4, lift), (.85, .35, s.cry(r, .5, 560)), (.95, .22, s.bells(r, .8, 7))), r, .3, .5)


class huma:
    """It never lands. A reed flute's breath, silk plumes, and a gold circlet that settles on a head. No weight anywhere."""

    def crown(s, r, f=620, ring=.4):    # a thin ring laid down: it touches, tips, and lies still
        return mix(*[(t, g, modal(r, 'coin', f * k, ring * g, .06, .012)) for t, g, k in ((0, 1, 1), (.055, .55, 1.12), (.095, .4, 1.0), (.122, .28, 1.12), (.14, .18, 1.0))])

    def silk(s, r, d, f=1500, peak=.3): return norm(level(reed(pink(r, d), curve(d, (0, f * .5), (peak, f), (1, f * .4)), 1.6)) * swell(d, peak, 1.2, 1.7))

    def strike(s, r, v):
        f = (660, 742)[v]
        return room(mix((0, 1., s.crown(r, f, .3 - .08 * v)), (0, .35 + .5 * v, s.silk(r, .25, 1100 - 300 * v, .08)), (.03, 1.3, flute(r, .34, curve(.34, *(((0, f * 1.5), (.3, f * 1.78), (1, f * 1.2)), ((0, f * .75), (.35, f), (.5, f * 1.33), (1, f * 1.3)))[v]), .3) * env(.34, .02, .06, 1.7))), r, .12, .35, 2500)

    def hit(s, r, v):
        d = .26
        return room(mix((0, .9, s.silk(r, .22, 1300, .06)), (0, .3, modal(r, 'coin', 820 - 130 * v, .1, .05)),
                        (.004, 1.5, flute(r, d, curve(d, (0, 1250 - 200 * v), (.25, 1500 - 420 * v), (1, 800)), .3, .5) * env(d, .008, .03, 1.8))), r, .08, .2, 2500)

    def cast(s, r):
        L = .6
        phrase = flute(r, 1.5, curve(1.5, (0, 392), (.12, 440), (.24, 440), (.3, 587), (.39, 660), (.44, 880), (.62, 870), (.72, 784), (1, 660)), .42) * swell(1.5, .42, .8, 1.5)
        low = flute(r, 1.4, curve(1.4, (0, 220), (.35, 330), (1, 327)), .6) * swell(1.4, .42, 1.2, 1.4)
        wing = mix((0, .6, s.silk(r, .5, 700, .6)), (.33, 1.2, s.silk(r, .75, 1100, .37)), (.95, .5, s.silk(r, .6, 800, .4)))
        gold = mix((0, 1, s.crown(r, 587, .9)), (.01, .6, s.crown(r, 880, .7)), (.05, .5, shimmer(r, .7, (880, 1174, 1320), .3, 9, 'coin')))
        return cave(mix((0, 1.5, phrase), (0, 1.1, low), (0, .9, wing), (L, 1.1, gold)), r, .2)

    def death(s, r):
        turn = np.sin(PI2 * 1.76 * t_(1.15)) * np.linspace(1, .3, n_(1.15))         # it comes down turning, and the note turns with it
        fall = flute(r, 1.15, curve(1.15, (0, 990), (.12, 1180), (.5, 700), (.8, 450), (1, 392)) * (1 + .09 * turn), .5) * env(1.15, .02, .3, 1.3) * (1 + .4 * turn)
        plumes = mix(*[(t, g, s.silk(r, .3, f, .4)) for t, g, f in ((0, .9, 1700), (.2, .7, 1300), (.42, .7, 1000), (.62, .8, 700))])
        roll = mix(*[(t, g, modal(r, 'coin', 640 * k, .2 * g + .06, .04, .01)) for t, g, k in zip(.66 + np.cumsum([0, .17, .13, .1, .075, .055, .04, .03, .022]), np.linspace(.7, .12, 9), [1, 1.1] * 5)])
        return cave(mix((0, 1.6, fall), (0, .8, plumes), (0, .55, roll), (.7, .45, rustle(r, .7, 14, 600, 1900, big=.05)), (.75, .6, flute(r, .8, curve(.8, (0, 330), (1, 294)), .8) * swell(.8, .3, 1.2, 1.5))), r, .26)


class lamassu:
    """A gatepost carved from one block. Nothing in him is soft: slabs, chisel chips, grit, and a chant inside the stone."""

    def slab(s, r, f=170, g=1.):      # tons of limestone set down: an edge first, then the face, with grit under it
        return mix((0, .6, modal(r, 'stone', f * 2.3, .09, .4)), (.012, 1, thump(r, f * .42, .3, 1.7, 1, 1300)), (.012, .9, modal(r, 'stone', f * 1.5, .16, .5, .05)), (.028, .5, modal(r, 'stone', f * 3.1, .07, .4)),
                   (.02, .5 * g, s.grit(r, .22, 34)))

    def grit(s, r, d, count, lo=700, hi=2300): return norm(scatter(r, d, count, lambda q: modal(q, 'stone', q.uniform(lo, hi), q.uniform(.012, .035), .3, .08), lambda u: (1 - u) ** 1.5))

    def grind(s, r, d, f=300):
        x = body(level(ticks(r, d, curve(d, (0, 60), (.7, 130), (1, 90)), .9) + .02 * lp(noise(r, d), 2500)), r, 'stone', f, .05)
        return level(fit(x, d) * (1 + .5 * slow(r, d, 14)))

    def chant(s, r, d, f): return level(fit(body(voice(r, d, f, (('u', 0), ('o', .4), ('u', 1)), 1.9, .35, .3, .3, 0, 30, 1.5, .01), r, 'stone', 360, .09, .55), d))

    def strike(s, r, v):
        flag = mix(*[(t, g, modal(r, 'stone', f * (1 + .18 * v), .1, .5, .05)) for t, g, f in ((0, 1, 330), (.006, .8, 255), (.03 + .015 * v, .7, 470), (.052 + .03 * v, .55, 395), (.09, .35, 610))])   # flagstones jump and drop back
        return room(mix((0, .55, s.slab(r, 185 + 25 * v, .4)), (0, 1.5, flag), (.115 + .05 * v, .6, modal(r, 'stone', 290 - 30 * v, .1, .4)), (.12, .35, s.grit(r, .36, 10))), r, .06, .3, 2500)

    def hit(s, r, v):   # he does not flinch; the chisel skids and chips fall
        return mix((0, 1, modal(r, 'stone', 760 + 260 * v, .07, .6)), (0, .7, modal(r, 'stone', 300 + 40 * v, .1, .2)), (.02 + .02 * v, .5, modal(r, 'stone', 1180 - 230 * v, .05, .4)),
                   (.05, .6, s.grit(r, .34, 9 + 4 * v)), (.03, .5, s.grind(r, .16, 420) * env(.16, .02)))

    def cast(s, r):
        L = .54
        leaves = s.grind(r, L, 260) * swell(L, .85, .9, 1.2)
        shut = mix((0, 1.3, s.slab(r, 150)), (.035, 1., s.slab(r, 190)))
        hall = sum(s.chant(r, 1.35, f) for f in (98, 147, 196)) * env(1.35, .03, .25, 1.6)
        return room(mix((0, 1.2, leaves), (.1, .5, s.chant(r, .5, curve(.5, (0, 82), (1, 98))) * swell(.5, .95, 1.4, 1)), (L, 1.7, shut), (L + .01, .62, hall), (L + .06, .3, s.grit(r, .9, 26))), r, .4, .8, 3000)

    def death(s, r):
        seams = mix(*[(t, g, mix((0, 1, crack(r, f, .05, .0)), (0, .9, modal(r, 'stone', f * .4, .07, .3)))) for t, g, f in ((0, .9, 1500), (.09, .5, 2100), (.15, .6, 1300), (.23, .7, 1800), (.27, .8, 1100), (.3, .6, 1500))])
        groan = s.chant(r, .75, curve(.75, (0, 104), (.3, 98), (1, 50))) * env(.75, .05, .2, 1.4)
        fallen = mix(*[(t, g, s.slab(r, f)) for t, g, f in ((.4, 1.1, 185), (.46, .7, 240), (.62, 1.5, 135), (.74, .5, 260), (.9, .35, 310))])
        dust = level(lp(pink(r, 1.1), 1500)) * swell(1.1, .15, 1, 2)
        return room(mix((0, 1.4, seams), (.03, .9, groan), (.1, .7, s.grind(r, .5, 330) * swell(.5, .7)), (0, 1.1, fallen), *[(t, .9, modal(r, 'stone', f, .12, .4, .05)) for t, f in ((.4, 410), (.425, 545), (.62, 350), (.64, 470), (.67, 620), (.9, 520))], (.62, .22, dust), (.5, .9, s.grit(r, 1.35, 34, 480, 1700))), r, .1, .5, 3000)


class pazuzu:
    """King of the wind demons: a dry sick wind that turns, with a wheezing throat in it and a shell sting on a leather body."""

    def gyre(s, r, d, turns=6, lo=350, hi=1100):    # a whirlwind passes the ear again and again; turns a second, number or curve
        w = np.broadcast_to(np.asarray(turns, float), n_(d)) * (1 + .25 * slow(r, d, 5)); near = .5 + .5 * np.sin(PI2 * np.cumsum(w) / SR - 1.5)
        x = reed(pink(r, d), lo + (hi - lo) * near, 2.2) * (.15 + near) + .35 * reed(pink(r, d), (lo + (hi - lo) * near) * 1.9, 5) * near
        return level(x)

    def wheeze(s, r, d, f, mouth=(('u', 0), ('a', .4), ('i', 1))): return lp(voice(r, d, f, mouth, 1.05, .95, .3, .55, .55, 23, 1., .05), 2600)

    def sting(s, r, v=0): return mix((0, 1, modal(r, 'bone', 620 + 160 * v, .045, .5)), (.02, .6, modal(r, 'bone', 930 - 120 * v, .03, .4)), (0, .8, crack(r, 1100, .04, .3)))

    def strike(s, r, v):
        return room(mix((0, 2.2, s.sting(r, v)), (0, .5, thump(r, 135, .09, 1.7, 1, 1300)), (.05, .5, creak(r, .22, curve(.22, (0, 60), (1, 18)), 700, 'bone', .03)), (.01, 1.7, s.gyre(r, .5, curve(.5, (0, 13 - 4 * v), (1, 6)), 420, 1500 - 300 * v) * env(.5, .02, .08, 1.7)),
                        (.05, .8, s.wheeze(r, .34, curve(.34, (0, 170 + 50 * v), (1, 95))) * env(.34, .03))), r, .05)

    def hit(s, r, v):   # a leather bag is punctured
        d = .36
        leak = tremble(reed(noise(r, d), curve(d, (0, 1300), (.3, 1800 - 500 * v), (1, 600)) * (1 + .12 * slow(r, d, 18)), 5), 34, .8, r, .6)
        return mix((0, .9, thump(r, 140 - 20 * v, .1, 1.6, 1, 1100)), (.008, 1., level(leak) * env(d, .01)), (.02, 1.2, s.wheeze(r, .28, curve(.28, (0, 250 - 60 * v), (1, 120)), (('i', 0), ('u', 1)) if v else (('a', 0), ('i', 1))) * env(.28, .015)))

    def cast(s, r):
        L = .6
        d = .5; inhale = level(sweep(pink(r, d), curve(d, (0, 350), (1, 1700)), 1.8)) * swell(d, .85, 1.3, .8)
        rasp = s.wheeze(r, d, curve(d, (0, 120), (1, 260)), (('u', 0), ('i', 1))) * swell(d, .8, 1.5, 1)
        gale = s.gyre(r, 1.45, curve(1.45, (0, 9), (.4, 5), (1, 3)), 300, 1300) * env(1.45, .012, .22, 1.3)
        moan = s.wheeze(r, 1.1, curve(1.1, (0, 210), (.2, 165), (.6, 180), (1, 85)), (('a', 0), ('o', .3), ('a', .55), ('u', 1))) * env(1.1, .02, .2, 1.4)
        sand = level(bp(noise(r, 1.1), 1400, 4200)) * env(1.1, .01, .1, 1.8) * (1 + .6 * slow(r, 1.1, 18))
        return room(mix((0, .8, inhale), (.02, .5, rasp), (L, .9, thump(r, 90, .25, 2, 1, 1000)), (L, 2.1, gale), (L + .01, 1.2, moan), (L, .5, sand)), r, .22, .5, 2500)

    def death(s, r):
        d = 1.15; out = s.gyre(r, d, curve(d, (0, 4), (.5, 9), (1, 17)), 380, 1200) * curve(d, (0, .4), (.3, 1), (.6, .8), (1, 0))
        out = sweep(out, curve(d, (0, 700), (.4, 900), (1, 2600)), .6)            # it unwinds upwards and thins
        cry = s.wheeze(r, .62, curve(.62, (0, 190), (.35, 320), (.7, 270), (1, 110)), (('u', 0), ('a', .4), ('i', 1))) * env(.62, .04, .22, 1.2)
        husk = mix((0, 1, thump(r, 105, .18, 1.6, 1, 900)), (.0, .7, modal(r, 'bone', 410, .06)), (.07, .6, modal(r, 'bone', 560, .05)), (.1, .5, thump(r, 135, .1, 1.5, 1, 1000)), (.16, .4, modal(r, 'bone', 690, .04)), (.27, .25, modal(r, 'bone', 520, .04)))
        return room(mix((0, 1.9, level(out)), (0, 1.2, cry), (.56, 1.4, husk), (.6, .3, rustle(r, .7, 24, 500, 1700, big=.02)), (.95, .3, s.wheeze(r, .5, curve(.5, (0, 110), (1, 70)), (('u', 0), ('m', 1))) * swell(.5, .3))), r, .24, .45, 2600)


class peri:
    """Quick and lovely. A small voice close to the ear, petals, a harp the size of a hand, wings that whirr. Nothing heavy."""

    def ah(s, r, d, f, mouth=(('a', 0), ('e', 1)), breath=.45): return voice(r, d, f, mouth, .62, .05, 0, breath * .5, 0, 30, 1.9, .012)

    def petals(s, r, d, n, shape=lambda u: 1 - u): return rustle(r, d, n, 800, 2600, shape, .035)

    def whirr(s, r, d, hz, f=900):      # a moth's wing: each beat a small puff
        hz = np.broadcast_to(np.asarray(hz, float), n_(d)); beat = np.clip(np.sin(PI2 * np.cumsum(hz * (1 + .1 * slow(r, d, 9))) / SR), 0, 1) ** 1.5
        return level(sweep(pink(r, d), f * (1 + .5 * beat), 1.1) * beat)

    def pop(s, r, f=520): return bubble(r, f, .05)       # a bud that opens

    def strike(s, r, v):
        notes = ((740, 988, 1109), (988, 831, 659))[v]
        return room(mix((0, 1., s.pop(r, 560 + 120 * v)), (0, .7, s.petals(r, .3, 16)), *[(.012 + .042 * i, .75, pluck(r, n, .28, 3000)) for i, n in enumerate(notes)],
                        (.05, .8, s.ah(r, .17, curve(.17, (0, 520 + 90 * v), (.5, 640), (1, 560 - 80 * v)), (('i', 0), ('a', 1))) * env(.17, .02))), r, .08, .2, 3000)

    def hit(s, r, v):
        d = .16 + .05 * v
        return room(mix((0, 1.1, s.pop(r, 640 - 150 * v)), (0, .6, pluck(r, (1319, 1175)[v], .09, 4000)), (.03, .6, s.petals(r, .26, 14)), (.035, 1.1, s.ah(r, d, curve(d, (0, 560 + 130 * v), (.18, 760 + 60 * v), (1, 430)), (('a', 0), ('o', 1)) if v else (('e', 0), ('a', 1)), .55) * env(d, .008, .03, 1.8)),
                        (.01, .3, pluck(r, (587, 466)[v], .2, 1500))), r, .06, .2)

    def cast(s, r):
        L = .4
        hush = s.whirr(r, L, curve(L, (0, 16), (1, 46)), 700) * swell(L, .8, 1, 1.6)
        laugh = mix(*[(i * .105 + .012 * (i % 2), 1 - i * .17, s.ah(r, .1, curve(.1, (0, f * .92), (.3, f), (1, f * .74)), (('i', 0), ('e', 1)), .4) * env(.1, .012, .02, 1.6)) for i, f in enumerate((720, 830, 760, 650))])
        open_ = mix(*[(i * .028, .8 - .06 * i, pluck(r, n, .7, 3500)) for i, n in enumerate((494, 740, 988, 1109, 1480))])
        return room(mix((0, .7, hush), (.18, .5, whoosh(r, .24, 600, 2300, 1500, 2, .9)), (L, .8, s.pop(r, 430)), (L, 1.3, open_), (L, 1.2, s.whirr(r, .7, curve(.7, (0, 30), (1, 13)), 1000) * env(.7, .01, .1, 1.6)),
                        (L + .17, .95, laugh), (L + .02, .45, s.petals(r, .9, 24))), r, .26, .45)

    def death(s, r):
        sigh = s.ah(r, .85, curve(.85, (0, 600), (.12, 690), (.4, 520), (.75, 440), (1, 330)), (('a', 0), ('a', .3), ('o', .7), ('u', 1)), .5) * env(.85, .03, .15, 1.4)
        close = mix((0, .7, s.whirr(r, .4, curve(.4, (0, 28), (1, 7)), 650) * env(.4, .02)), (.3, .5, s.petals(r, .15, 9)))
        swirl = rustle(r, 1.45, 95, 700, 2300, lambda u: np.sin(min(1, u * 1.1) * np.pi) ** .7, .045)
        harp = mix(*[(t, .6 - .05 * i, pluck(r, n, .7, 2200)) for i, (t, n) in enumerate(((.04, 988), (.27, 831), (.43, 740), (.66, 554), (.98, 494), (1.4, 370)))])
        return room(mix((0, 1.3, sigh), (0, .9, close), (.24, .85, swirl), (0, .8, harp)), r, .32, .6)


class simurgh:
    """Old, warm, enormous and kind. She coos deep like a crane, her train rattles as a peacock's does, five soft copper eyes open."""

    def coo(s, r, d, f, trill=.45):
        a = voice(r, d, f, (('u', 0), ('o', .35), ('u', 1)), 1.15, .12, .15, .1, trill, 19, 2.0, .015)
        return lp(mix((0, .85, a), (0, .35, flute(r, d, np.asarray(f) * 2, .3))), 1700)

    def train(s, r, d, hz=26, f=1100):      # hundreds of quills shaken together
        x = tremble(level(reed(pink(r, d), f * (1 + .25 * slow(r, d, 6)), 1.3)), hz, .97, r, .25)
        return level(x * (1 + .4 * slow(r, d, 40)))

    def eyes(s, r, notes, gap=.03, ring=.4): return mix(*[(i * gap, 1 - .1 * i, mix((0, 1, modal(r, 'bronze', n, ring, .04, .008)), (0, .5, pluck(r, n / 2, ring, 1400)))) for i, n in enumerate(notes)])

    def strike(s, r, v):
        n = ((392, 494, 587, 740, 880), (880, 659, 587, 440, 392))[v]
        return room(mix((0, .5, flap(r, .14, 520, 0)), *[(i * .045, 1.1 - .1 * i, pluck(r, k / 2, .45, 2600)) for i, k in enumerate(n)], (0, 1.2, s.train(r, .42, curve(.42, (0, 24), (1, 13)), 1900) * env(.42, .006, .05, 1.6)),
                        (.02, 1.3, s.coo(r, .36, curve(.36, (0, 260 + 60 * v), (.35, 390 - 40 * v), (1, 270))) * env(.36, .03, .08, 1.5))), r, .08, .3, 2000)

    def hit(s, r, v):
        d = .3
        return mix((0, .8, flap(r, .2, 380, .5)), (.0, .9, s.train(r, .28, 30 + 8 * v, 900) * env(.28, .008)), (.01, 1.6, s.coo(r, d, curve(d, (0, 430 - 70 * v), (.2, 520 - 110 * v), (1, 240)), .6) * env(d, .012, .03, 1.7)))

    def cast(s, r):
        L = .6
        call = s.coo(r, .72, curve(.72, (0, 196), (.35, 262), (.75, 392), (1, 392))) * swell(.72, .82, 1.1, 1.2)
        warm = sum(voice(r, 1.35, f * (1 + r.uniform(-.006, .006)), (('u', 0), ('o', .2), ('a', .4), ('u', 1)), 1.0, .08, 0, .3, 0, 30, 2, .012) for f in (196, 294, 392, 494)) * env(1.35, .03, .25, 1.4)
        return cave(mix((0, .55, flap(r, .4, 330, .3)), (.05, .9, s.train(r, .6, curve(.6, (0, 13), (1, 30))) * swell(.6, .9, 1.3, 1)), (0, 1.4, call), (L, 1.1, s.eyes(r, (392, 494, 587, 784, 988), .045, 1.)),
                        (L, .75, warm), (L, .8, flap(r, .35, 420, .4)), (L + .05, .6, s.train(r, .9, curve(.9, (0, 26), (1, 9)), 900) * env(.9, .02, 0, 1.6))), r, .22)

    def death(s, r):
        glide = s.coo(r, 1., curve(1., (0, 440), (.14, 523), (.45, 370), (.75, 262), (1, 175)), .5) * env(1., .03, .3, 1.3)
        feather = mix((0, 1., fwoomp(r, .5, 350, 1500, 13)), (.05, .9, fire(r, .95, 11, .8) * swell(.95, .25, 1, 1.4)), (.08, .5, modal(r, 'bronze', 587, .9, .0, .006)), (.14, .35, modal(r, 'bronze', 784, .8, 0, .006)))
        return cave(mix((0, 1.6, glide), (0, .9, s.train(r, .55, curve(.55, (0, 24), (1, 12))) * env(.55, .03, .1, 1.3)), (.46, .85, thump(r, 88, .28, 1.7, .6, 900)), (.44, .8, flap(r, .34, 320, .4)), (.6, .6, flap(r, .3, 270, .2)),
                        (.62, .5, s.train(r, .4, curve(.4, (0, 14), (1, 6)), 800) * env(.4, .02)), (.78, .85, feather)), r, .22)
