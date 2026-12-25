"""Beasts, serpents and the great dragons. See build.py for what each part is, kit.py for the tools."""
from kit import *


# ------------------------------------------------------------ this file's own materials
def hollow(x, notes, ring=.05, dry=.25):
    """Play a sound through a body: resonances at `notes` Hz that ring for `ring` seconds. A hull, a gullet, a pot."""
    o = np.zeros_like(x)
    for i, f in enumerate(notes):
        k = np.exp(-1 / (ring * SR / (1 + .3 * i) / 2.3)); w = PI2 * f / SR
        y = signal.lfilter([1, 0, -1], [1, -2 * k * np.cos(w), k * k], x); o += y / (y.std() + 1e-9) / (1 + .45 * i)
    return norm(o / (o.std() + 1e-9) + dry * x / (x.std() + 1e-9))


def slips(r, d, rate, uneven=.35):
    """Something dragged that sticks and slips: a train of tiny knocks. rate, in knocks a second, may be a curve(d, ...)."""
    n = n_(d); rate = np.broadcast_to(np.asarray(rate, float), n); o = np.zeros(n); i = 0.
    while i < n:
        o[int(i)] = r.uniform(.45, 1) * r.choice([1, 1, -1]); i += SR / rate[int(i)] * max(.3, 1 + uneven * r.standard_normal())
    return o


def creak(r, d, rate, notes, ring=.018, uneven=.18):
    """Timber, rope or a tight skin under load. The rate glides; the body it speaks through does not."""
    x = lp(slips(r, d, rate, uneven), 5000) + .004 * noise(r, d)
    return hollow(x, notes, ring, .1)


def scales(r, d, rate, lo, hi, tick=.012):
    """A long body drawn over the ground: each plate ticks as it passes, each at its own pitch."""
    n = n_(d); rate = np.broadcast_to(np.asarray(rate, float), n); at = np.flatnonzero(slips(r, d, rate, .45)); o = np.zeros(n + n_(tick * 3))
    for i in at:
        f = np.exp(r.uniform(np.log(lo), np.log(hi))); c = bp(noise(r, tick), f * .75, f * 1.3) * env(tick, .0008, 0, 3)
        o[i:i + len(c)] += c / (np.max(np.abs(c)) + 1e-9) * r.uniform(.3, 1)
    return norm(o[:n])


def slap(r, d=.09, f=900, wet=.5):
    """Flesh on flesh: no note, a flat smack, and the wet coming off it."""
    x = sweep(noise(r, d), curve(d, (0, f * 1.7), (.25, f), (1, f * .45)), 1.1) * env(d, .0008, .004, 3)
    return norm(mix(norm(x), (.008, wet, bubbles(r, d * 1.4, 7, f * .6, f * 1.8))))


def splash(r, d=.4, f=2400, drops=18):
    """Water struck: the smack, the sheet thrown up, the drops coming back."""
    x = sweep(noise(r, d), curve(d, (0, f), (.15, f * .7), (1, f * .25)), .6, 'lp') * env(d, .002, .01, 2.4) * (1 + .5 * slow(r, d, 45))
    return norm(mix(norm(hp(x, 160)), (d * .2, .5, bubbles(r, d * .9, drops, 420, 1700, lambda u: (1 - u) ** .7))))


def gulp(r, d=.2, f=620, wet=.6):
    """A swallow: the throat closes on something and it goes down."""
    x = sweep(pink(r, d) + 2.5 * lp(slips(r, d, 95, .2), 3000) * 6, curve(d, (0, f), (.35, f * 1.35), (1, f * .35)), 6) * env(d, .012, d * .2, 1.6)
    return norm(mix(norm(x), (d * .55, wet, bubble(r, f * .55, d * .5))))


def hall(x, r, wet=.18, size=.25, dark=4500):
    """kit's room, but only what lies above 300 Hz reaches the walls, so blows stay clean and tails stay clear."""
    y = room(hp(x, 300), r, wet, size, dark)
    return mix(y, x - hp(x, 300))


def draw_in(x, d=None):
    """Any sound sucked in instead of let go: it grows out of nothing and is cut."""
    y = backwards(x); f = min(len(y), n_(.004)); y[-f:] *= np.linspace(1, 0, f); return y


def gold(r, d, count, lo=620, hi=1500, shape=lambda u: 1 - u):
    """Old thick coins and cups, not small change."""
    return norm(scatter(r, d, count, lambda q: lp(modal(q, 'coin', q.uniform(lo, hi), q.uniform(.05, .16), .15, .05), 5200, 1), shape))


def bricks(r, d, count, lo=420, hi=1100, shape=lambda u: 1 - u):
    """Fired and glazed clay: a hard clink with a dry, short body under it."""
    return norm(scatter(r, d, count, lambda q: tile(q, np.exp(q.uniform(np.log(lo), np.log(hi)))), shape))


def tile(r, f=700, ring=.05):
    return norm(mix(modal(r, 'stone', f, ring, .35, .05), (0, .35, modal(r, 'glass', f * 1.9, ring * 1.5, 0, .04)), (0, .5, crack(r, f * 1.6, .018))))


class karkadann:
    """A war rhinoceros, all hide, horn and lungs. The horn rips upward and knocks; he huffs through a nose like a
    bellows; the voice is a bull's with a squeal caught in it. He dies knees first, then the flank, like a wall."""

    def huff(s, r, d, f=1000):
        x = hollow(noise(r, d), (f * .42, f, f * 1.9), .004, .3) * env(d, .012, d * .15, 1.8)
        return tremble(norm(x), curve(d, (0, 44), (1, 22)), .65, r, .5)       # wet nostrils flap

    def bellow(s, r, d, *f0):
        return voice(r, d, curve(d, *f0), (('m', 0), ('o', .2), ('a', .5), ('u', 1)), 1.6, .75, .5, .3, .5, 27, 1.2)

    def strike(s, r, v):
        horn = mix((0, 1, modal(r, 'bone', 390 + 70 * v, .11, .5)), (0, .6, modal(r, 'wood', 255 + 40 * v, .1)))
        rip = scales(r, .15, curve(.15, (0, 90), (1, 260)), 500, 1500 + 300 * v)
        return hall(mix((0, .4, thump(r, 112 - 6 * v, .15, 2.1, .6, 1700)), (0, 1.3, horn), (.004, .75, rip * env(.15, .004, .05, 1.5)),
                        (.05, .55, s.huff(r, .24, 850 + 200 * v)), (.06, 1.0, s.bellow(r, .34, (0, 135), (.3, 215 + 35 * v), (1, 95)) * env(.34, .03, .05))), r, .12)

    def hit(s, r, v):
        hide = norm(bp(noise(r, .1), 260, 1100) * env(.1, .001, .005, 3))
        return mix((0, 1, hide), (0, .5, thump(r, 105, .14, 1.8, .6, 1500)), (0, .25, modal(r, 'wood', 300 + 60 * v, .06)),
                   (.035, .8, s.huff(r, .2, 1200 - 260 * v)), (.05, .55 + .25 * v, s.bellow(r, .28, (0, 150 + 40 * v), (.3, 190 + 30 * v), (1, 110)) * env(.28, .02, .03)))

    def cast(s, r):
        L = .55
        hooves = [(t, .3 + .75 * t / L, mix(thump(r, 96, .11, 1.9, .9, 2000), (0, .5, modal(r, 'stone', r.uniform(380, 520), .04)), (.012, .25, scales(r, .05, 200, 500, 1500))))
                  for t in (0, .035, .15, .185, .285, .315, .40, .43, .495)]
        horn = mix((0, 1, modal(r, 'bone', 330, .2, .6)), (0, .6, modal(r, 'wood', 220, .16)), (0, .9, crack(r, 1500, .07, .6)))
        return hall(mix(*hooves, (.02, .6, s.huff(r, .16, 900)), (.2, .6, s.huff(r, .14, 1100)), (.3, 1.1, s.bellow(r, .85, (0, 105), (.3, 215), (.55, 190), (1, 80)) * swell(.85, .3, 1.2, 1.5)),
                        (L, 1.5, thump(r, 66, .4, 2.8, .9, 1900)), (L, 1.1, horn),
                        (L + .03, .7, scatter(r, .7, 26, lambda q: modal(q, 'stone', q.uniform(420, 1300), .05), lambda u: (1 - u) ** 1.6)),
                        (L + .62, .5, s.huff(r, .3, 760))), r, .2)

    def death(s, r):
        cry = s.bellow(r, .62, (0, 190), (.18, 230), (.5, 140), (1, 70)) * env(.62, .02, .12, 1.4)
        dust = norm(lp(noise(r, .9), 1500) * env(.9, .03, .05, 2.2))
        breath = s.huff(r, .55, 620) * swell(.55, .25)
        return hall(mix((0, .95, cry), (.1, .55, thump(r, 92, .15, 2, .8, 1500)), (.2, .7, thump(r, 86, .17, 2, .8, 1300)), (.2, .4, modal(r, 'bone', 300, .07)),
                        (.39, 1.6, thump(r, 60, .45, 2.4, .9, 1200)), (.39, .8, norm(bp(noise(r, .16), 250, 1300) * env(.16, .001, .01, 2.5))),
                        (.41, .7, scatter(r, .7, 30, lambda q: modal(q, 'stone', q.uniform(330, 1000), .05), lambda u: (1 - u) ** 2)),
                        (.41, .35, dust), (.85, .75, breath)), r, .22)


class apep:
    """The desert night with the sun in its gullet. Dry clay-coloured scales, a hiss like sand poured on coals, and a
    throat that is always swallowing. His sounds go in; only when he dies does something come out, and it is a gong of light."""

    def throat(s, r, d, f=1500, flutter=30):
        """Sand and gullet: hiss through a long neck, with a dry click in it."""
        x = hollow(pink(r, d) + .8 * noise(r, d), (f * .36, f * .8, f * 1.5), .003, .35)
        return tremble(x, flutter, .55, r, .6)

    def strike(s, r, v):
        ember = lp(fire(r, .3, 40, 1.2), 2600)
        return mix((0, 1.4, crack(r, 1150 + 250 * v, .045, .9)), (0, .9, modal(r, 'bone', 300 + 45 * v, .06)), (.02, .7, gulp(r, .21 + .03 * v, 760 - 130 * v, .5)),
                   (0, .55, norm(ember) * env(.3, .003, .02, 2.6)), (.12, .5, s.throat(r, .3, 1500 - 200 * v, 24) * env(.3, .05, .02, 1.6)))

    def hit(s, r, v):
        husk = scatter(r, .16, 13, lambda q: modal(q, 'stone', q.uniform(420, 980), .03, .25, .06), lambda u: (1 - u) ** 1.2)
        return mix((0, 1.2, norm(husk)), (0, .7, crack(r, 700 + 200 * v, .05, .9)), (.05, .5, s.throat(r, .3, 1500 - 350 * v, 30 - 9 * v) * swell(.3, .3, 1, 1.6)), (.02, .45, gulp(r, .16, 700 + 180 * v, .5)),
                   (.09, .35, scales(r, .24, curve(.24, (0, 110), (1, 45)), 600, 1700) * env(.24, .02)))

    def cast(s, r):
        L = .6
        d = L - .02
        sun = norm(sweep(fire(r, d, 45, 1.6), curve(d, (0, 500), (.6, 1500), (1, 2900)), .8, 'lp') * np.linspace(.12, 1, n_(d)) ** 1.5)
        glow = choir(r, d, (196, 294, 392), 'a', 1.1, .3) * np.linspace(0, 1, n_(d)) ** 1.6
        after = .9
        dark = lp(choir(r, after, (98, 146.8, 155.6), 'u', 1.5, .5), 900) * env(after, .08, .2, 1.4)
        return hall(mix((0, .8, sun), (0, .45, glow), (.1, .3, scales(r, .48, curve(.48, (0, 40), (1, 150)), 600, 1500)),
                        (L - .005, 2.2, crack(r, 1000, .06, 1)), (L, 1.2, modal(r, 'bone', 290, .1)), (L, 1.2, thump(r, 80, .28, 2.2, .7, 1100)), (L + .03, 1.1, gulp(r, .3, 560, .35)),
                        (L + .16, .75, dark), (L + .35, .6, s.throat(r, .8, 1050, 15) * swell(.8, .25, 1, 1.6))), r, .28)

    def death(s, r):
        gag = mix(*[(t, .5 + .5 * r.uniform(), gulp(r, .1, r.uniform(560, 900), .2)) for t in (.07, .14, .2, .265)])
        retch = voice(r, .42, curve(.42, (0, 105), (.6, 175), (1, 120)), (('u', 0), ('o', .4), ('a', 1)), 1.5, 1., .2, .55, .8, 19) * swell(.42, .6, 1, 1)
        light = choir(r, 1.25, (196, 294, 392, 494), 'a', 1., .22) * swell(1.25, .32, 1.1, 1.5)
        gong = mix((0, 1, modal(r, 'bronze', 294, 1.3, 0)), (0, .6, modal(r, 'bronze', 392, 1.1, 0)))
        burst = norm(sweep(fire(r, .7, 40, 1.4), curve(.7, (0, 700), (.2, 3200), (1, 800)), .7, 'lp') * env(.7, .03, .08, 1.7))
        coils = mix(*[(t, g, mix(thump(r, 82, .2, 2, .7, 1100), (0, .5, scales(r, .14, 170, 500, 1300)))) for t, g in ((.66, 1.), (.76, .6), (.89, .45), (1.05, .3))])
        return hall(mix((0, .9, gag), (0, .8, retch), (.27, 1.1, burst), (.28, .85, light), (.3, .5, gong), coils, (.7, .4, s.throat(r, .8, 900, 12) * env(.8, .05, .1, 1.5))), r, .28)


class bahamut:
    """The fish who carries the bull, the ruby, the angel and the world. A whale's throat, heard through his own fat; wet
    skin like a drumhead; and on his back the whole pile of rock, which shifts a moment after he does."""

    def song(s, r, d, *f0):
        x = voice(r, d, curve(d, *f0), (('u', 0), ('o', .45), ('u', 1)), 1.35, .22, .25, .2, .15, 9, 1.1, .03)
        return hollow(x, (310, 540, 880), .012, .8) * .5

    def pile(s, r, d, count, k=1.):
        return norm(scatter(r, d, count, lambda q: mix(modal(q, 'stone', q.uniform(230, 620) * k, .07, .2, .06), (0, .18, bp(noise(q, .05), 200, 900) * env(.05, .001))), lambda u: (1 - u) ** 1.2))

    def strike(s, r, v):
        flank = hollow(noise(r, .3) * env(.3, .001, .003, 6), (215 + 25 * v, 325 + 40 * v, 545), .13, .05)
        return hall(mix((0, 1, flank * env(.3, .001, .05, 1.5)), (0, .7, slap(r, .1, 620, .4)), (.055, 1.0, s.pile(r, .32, 6 + 2 * v, 1.2)),
                        (.03, .2, wash(r, .4, 500, 1000, 260, .15)), (.05, 1.1, s.song(r, .42, (0, 200 - 30 * v), (.35, 290 - 40 * v), (1, 150)) * env(.42, .05, .05, 1.6))), r, .16)

    def hit(s, r, v):
        skin = hollow(noise(r, .16) * env(.16, .001, .002, 7), (290 + 50 * v, 470 + 70 * v, 760), .035, .2)
        return mix((0, 1, skin * env(.16, .001, .02, 2)), (0, .45, slap(r, .07, 800, .7)), (.07, .5, s.pile(r, .2, 4 + v, 1.25)),
                   (.03, .9, s.song(r, .38, (0, 300 + 60 * v), (.25, 390 + 40 * v), (1, 210)) * env(.38, .03, .05, 1.8)))

    def cast(s, r):
        L = .55
        grind = hollow(slips(r, L, curve(L, (0, 26), (1, 85)), .4) + .03 * noise(r, L), (260, 430, 720, 1150), .016, .3) * np.linspace(.2, 1, n_(L)) ** 1.2
        ring = mix(*[(i * .21, .8 ** i, wash(r, .55, 420, 1500 - 300 * i, 260, .2)) for i in range(3)])
        body = hollow(noise(r, .5) * env(.5, .001, .006, 6), (150, 300, 480, 790), .1, .15) * env(.5, .001, .06, 1.6)
        return hall(mix((0, .6, grind), (0, .9, s.song(r, L + .1, (0, 120), (.75, 260), (1, 300)) * swell(L + .1, .8, 1, 1)),
                        (L, 1.5, body), (L, .8, thump(r, 66, .4, 2.5, .8, 1300)), (L + .02, 1.1, s.pile(r, .5, 15)), (L + .03, .3, ring),
                        (L + .3, .7, s.song(r, 1.1, (0, 230), (.3, 285), (.6, 190), (1, 150)) * swell(1.1, .3, 1.2, 1.4))), r, .26)

    def death(s, r):
        last = s.song(r, .62, (0, 210), (.35, 390), (.6, 360), (1, 170)) * swell(.62, .4, .8, 1.4)
        ruby = shimmer(r, .3, (784, 988, 1175), .3, 9, 'glass', lambda u: .4 + .6 * u)
        world = mix(*[(t, g, mix(modal(r, 'stone', f, .13, .3, .05), (0, .7, norm(bp(noise(r, .14), 180, 1100) * env(.14, .001, .01, 3)))))
                      for t, g, f in ((0, 1.3, 210), (.09, .9, 280), (.17, 1.1, 240), (.29, .7, 330), (.40, .8, 260), (.56, .45, 370), (.74, .35, 310))])
        return hall(mix((0, .8, last), (.02, .22, ruby), (.478, 1.4, thump(r, 58, .5, 2.3, .8, 1000)), (.478, 1.1, world), (.5, 1.2, s.pile(r, 1.15, 40, 1.15)),
                        (.52, .2, norm(rumble(r, 1.2, 420)) * env(1.2, .02, .2, 1.8)), (.5, .12, wash(r, 1.1, 400, 1200, 250, .12))), r, .3)


class fafnir:
    """A dwarf who became a dragon to lie on gold. Still a dwarf's voice in there, far down, grudging and hoarse; iron-hard
    scales; a furnace; and every time he moves, heavy old coins."""

    def growl(s, r, d, *f0, breath=.3):
        x = voice(r, d, curve(d, *f0), (('r', 0), ('a', .3), ('r', .65), ('o', 1)), 1.3, .85, .7, breath, .75, curve(d, (0, 36), (1, 21)), 1.15)
        return drive(x, 1.6)

    def claw(s, r, d, f):
        """A talon through iron and leather: a rasp that slows as it bites."""
        return hollow(slips(r, d, curve(d, (0, 420), (1, 130)), .5) + .05 * noise(r, d), (f, f * 1.62, f * 2.3), .006, .4) * env(d, .002, d * .3, 1.6)

    def strike(s, r, v):
        rake = mix(*[(i * .021, 1 - .13 * i, s.claw(r, .14, (640, 780, 700, 900)[i] * (1 + .12 * v))) for i in range(4)])
        return hall(mix((0, 1.25, rake), (0, .6, thump(r, 110, .15, 2.1, .7, 1500)), (.05, .55, gold(r, .45, 11 + 3 * v)),
                        (.04, .55, s.growl(r, .42, (0, 82 + 10 * v), (.3, 104 + 12 * v), (1, 62)) * env(.42, .03, .08, 1.6))), r, .12)

    def hit(s, r, v):
        plate = mix((0, 1, lp(modal(r, 'bronze', 330 + 80 * v, .13, .4, .05), 3200)), (.012, .6, lp(modal(r, 'bronze', 450 + 60 * v, .09, .3, .05), 3200)))
        return mix((0, .8, plate), (0, .6, crack(r, 900, .05, .6)), (.05, .25, gold(r, .25, 5 + 2 * v)),
                   (.025, .95, s.growl(r, .32, (0, 150 - 20 * v), (.25, 170 - 25 * v), (1, 88), breath=.4) * env(.32, .015, .05, 1.7)))

    def cast(s, r):
        L = .58
        lungs = norm(sweep(pink(r, L), curve(L, (0, 350), (.8, 1100), (1, 1500)), 1.6) * np.linspace(.1, 1, n_(L)) ** 1.4)
        def blast(d, top): return norm(sweep(fire(r, d, 38, 1.8), curve(d, (0, top * .5), (.08, top * .75), (1, 300)), 1.6, 'lp') * env(d, .012, d * .2, 1.6) * (.55 + .45 * np.sin(PI2 * np.cumsum(17 * (1 + .5 * slow(r, d, 9))) / SR)))
        def stomp(k): return mix((0, 1, thump(r, 72 * k, .3, 2.3, .9, 1500)), (0, .4, modal(r, 'stone', 330 * k, .07)), (.03, .95, gold(r, .45, 13)))
        return hall(mix((0, .7, lungs), (.05, .6, s.growl(r, L, (0, 62), (1, 118)) * swell(L, .85, 1.2, 1)), (L - .1, .5, scatter(r, .1, 3, lambda q: crack(q, 1500, .02), lambda u: 1)),
                        (L, 2.3, stomp(1)), (L, .9, crack(r, 1100, .07, 1)), (L, .75, blast(.55, 2300)), (L + .01, 1.3, s.growl(r, .75, (0, 165), (.12, 172), (1, 78)) * env(.75, .015, .06, 1.6)),
                        (L + .36, .75, stomp(1.1)), (L + .36, .4, blast(.4, 1700)), (L + .7, .55, stomp(1.05)), (L + .7, .3, blast(.5, 1400))), r, .22)

    def death(s, r):
        sword = mix((0, 1, lp(modal(r, 'blade', 420, .5, .2, .01), 4200)), (0, .8, s.claw(r, .12, 1100)))
        roar = s.growl(r, .56, (0, 120), (.2, 235), (.6, 170), (1, 80)) * env(.56, .02, .2, 1.3)
        wheeze = voice(r, .8, curve(.8, (0, 105), (.4, 92), (1, 58)), (('o', 0), ('e', .3), ('m', 1)), 1.05, .7, .1, .75, .6, 13) * swell(.8, .2, 1, 1.5)
        spill = gold(r, 1.35, 95, 520, 1500, lambda u: (1 - u) ** .8 * min(1, .3 + 5 * u))
        cup = mix(*[(t, g, modal(r, 'coin', f, .3, .1)) for t, g, f in ((0, .8, 540), (.13, .55, 552), (.22, .4, 560), (.285, .3, 566), (.33, .22, 570))])   # one that rolls and settles
        return hall(mix((0, .35, s.growl(r, .1, (0, 100), (1, 130))), (.08, .55, sword), (.09, 1., roar), (.478, 1.3, thump(r, 64, .42, 2.3, .8, 1300)), (.48, .5, modal(r, 'bronze', 190, .3)),
                        (.5, .85, spill), (.95, .3, cup), (.62, .7, wheeze), (.5, .3, norm(fire(r, .7, 18)) * env(.7, .02))), r, .2)


class falak:
    """The serpent under everything, with nothing inside him. All he does is backwards: sounds rise out of silence and are
    cut off, whispers run the wrong way, and what he touches falls inward. The light he has eaten rings in him, faintly."""

    def hole(s, r, d, f0=900, f1=170, q=3.2):
        """A hole with things circling it: the pitch falls while the turning gets faster."""
        x = sweep(pink(r, d) + .4 * noise(r, d), curve(d, (0, f0), (.4, f0 * .5), (1, f1)), q) + .5 * sweep(pink(r, d), curve(d, (0, f0 * 2.6), (1, f1 * 2)), q)
        return norm(tremble(x, curve(d, (0, 9), (1, 26)), .75))

    def whisper(s, r, d, *f0):
        """A voice turned round, nearly all breath."""
        return backwards(voice(r, d, curve(d, *f0), (('a', 0), ('i', .35), ('u', .7), ('o', 1)), 1.25, .35, .3, .72, .25, 17) * env(d, .01, d * .1, 1.7))

    def stars(s, r, d, count, shape): return lp(shimmer(r, d, (1047, 1245, 1397, 1661), .22, count, 'glass', shape), 4200, 1)

    def strike(s, r, v):
        inn = norm(draw_in(lp(noise(r, .1), 2600) * env(.1, .001, 0, 2.5)))
        pop = norm(mix(bubble(r, 260 + 60 * v, .09), (0, .6, crack(r, 700, .04))))
        return mix((0, .55, inn[-n_(.05):]), (.045, 1.1, pop), (.05, .95, s.hole(r, .5, 1300 - 250 * v, 190) * env(.5, .004, .06, 1.7)), (.09, .16, s.stars(r, .28, 5 + v, lambda u: 1 - u)),
                   (.1, .4, s.whisper(r, .3, (0, 120), (1, 190 + 30 * v))))

    def hit(s, r, v):
        return mix((0, .6, crack(r, 850 - 200 * v, .05, .5)), (0, .32, s.stars(r, .22, 7, lambda u: (1 - u) ** 1.5)), (.0, .6, s.hole(r, .3, 700 + 200 * v, 260) * env(.3, .004, .02, 1.8)),
                   (.04, .9, s.whisper(r, .3 + .04 * v, (0, 210 - 50 * v), (.5, 260 - 40 * v), (1, 330 - 60 * v))))

    def cast(s, r):
        L = .6; g = L - .05                      # it stops for a twentieth of a second before it opens
        inhale = norm(draw_in(s.hole(r, g, 2400, 260, 2.2) * env(g, .002, .05, 1.5)))
        opening = mix((0, 1.2, thump(r, 60, .7, 3.6, .3, 700)), (0, 1., hollow(noise(r, .8) * env(.8, .002, .01, 4), (175, 262, 415, 622), .22, .1) * env(.8, .002, .1, 1.5)))
        turning = s.hole(r, 1.35, 1250, 150, 4) * env(1.35, .01, .35, 1.4)
        return hall(mix((0, .85, inhale), (0, .75, s.whisper(r, g, (0, 90), (.5, 140), (1, 200))), (.05, .12, s.stars(r, g - .1, 12, lambda u: .2 + .8 * u)),
                        (L, 1.25, opening), (L, 1.05, turning), (L + .15, .14, s.stars(r, .9, 13, lambda u: 1 - u)), (L + .3, .5, s.whisper(r, .7, (0, 150), (1, 85)))), r, .28, .8, 2000)

    def death(s, r):
        E = .74
        spin = sweep(pink(r, E) + .5 * noise(r, E), curve(E, (0, 280), (.5, 640), (1, 2300)), 2.6)
        spin = norm(tremble(spin, curve(E, (0, 5), (.5, 13), (1, 42)), .85) * np.linspace(.25, 1, n_(E)) ** 1.1)
        eaten = s.whisper(r, E, (0, 420), (.4, 230), (1, 105))
        cry = voice(r, .5, curve(.5, (0, 170), (.4, 260), (1, 520)), (('o', 0), ('a', .4), ('i', 1)), 1.3, .7, .4, .5, .5, 25) * swell(.5, .3, 1, 1.3)
        close = mix((0, 1, bubble(r, 330, .12)), (0, .9, crack(r, 900, .05, .8)), (0, .8, thump(r, 80, .3, 2.6, .3, 700)))
        left = mix((0, .5, modal(r, 'glass', 1047, .9, 0)), (.05, .35, modal(r, 'glass', 1397, .8, 0)), (.05, .4, s.stars(r, .8, 9, lambda u: (1 - u) ** 1.3)))
        return hall(mix((0, .9, spin), (0, .8, cry), (.02, .85, eaten), (.1, .14, s.stars(r, E - .15, 18, lambda u: .2 + .8 * u)), (E + .02, 1.7, close), (E + .05, .3, left)), r, .22, .8, 2400)


class jormungandr:
    """The ring round the world, out of the cold north sea. He is a ship's cable as thick as the ship: everything he does
    strains and groans before it gives. Ice on him; and a voice like a lur blown across a fjord."""

    def horn(s, r, d, *f0):
        x = voice(r, d, curve(d, *f0), (('u', 0), ('o', .3), ('o', .7), ('u', 1)), 1.15, .3, .55, .16, .2, 14, .95, .015)
        return hollow(x, (420, 640, 1010), .006, .9) * .45

    def cable(s, r, d, a, b, k=1.):
        return creak(r, d, curve(d, (0, a), (.7, b), (1, b * .7)), (340 * k, 610 * k, 980 * k, 1500 * k), .013, .16)

    def ice(s, r, d, count, shape=lambda u: (1 - u) ** 1.4):
        return norm(scatter(r, d, count, lambda q: mix(crack(q, q.uniform(1100, 2200), .02), (0, .5, modal(q, 'glass', q.uniform(620, 1300), .05, 0, .08))), shape))

    def strike(s, r, v):
        squeeze = s.cable(r, .36, 32 + 8 * v, 88 + 14 * v, 1 + .14 * v) * swell(.36, .25, .5, 1.2)
        return hall(mix((0, .3, splash(r, .3, 1500 + 300 * v, 2)), (0, .55, thump(r, 96, .18, 2.2, .7, 1200)), (0, .8, modal(r, 'wood', 270 + 40 * v, .13)), (.0, 1.2, squeeze), (0, .6, s.ice(r, .25, 7)),
                        (.12, .45, s.horn(r, .42, (0, 118 + 14 * v), (.4, 132 + 14 * v), (1, 98)) * swell(.42, .3, 1, 1.4))), r, .18)

    def hit(s, r, v):
        return hall(mix((0, .25, splash(r, .2, 1500 - 300 * v, 1)), (0, .9, s.ice(r, .16, 8)), (0, .9, modal(r, 'wood', 240 + 40 * v, .1)), (.02, .7, s.cable(r, .3, 95, 34, 1.1 - .15 * v) * env(.3, .01, .03, 1.4)),
                        (.03, .95, s.horn(r, .42, (0, 130 + 25 * v), (.2, 147 + 25 * v), (1, 98)) * env(.42, .05, .06, 1.7))), r, .14)

    def cast(s, r):
        L = .6
        tide = norm(wash(r, L + .5, 260, 2100, 350, .56))
        coil = mix((0, .5, s.cable(r, .3, 14, 40, .85) * swell(.3, .8, 1, 1)), (.2, .9, s.cable(r, .42, 30, 190) * swell(.42, .9, 1.2, 1)))
        snap = mix((0, 1, crack(r, 900, .09, 1)), (.02, .8, crack(r, 650, .08, 1)), (.055, .5, crack(r, 1200, .05, 1)), (0, .7, s.ice(r, .5, 20)))
        return hall(mix((0, .3, tide), (0, 1.3, coil), (.06, .55, s.horn(r, .56, (0, 73), (.5, 98), (1, 147)) * np.linspace(.2, 1, n_(.56))),
                        (L, 1.1, thump(r, 72, .36, 2.4, .8, 1200)), (L, 1.8, snap), (L + .02, .4, splash(r, .7, 1700, 3)), (L + .1, .75, s.cable(r, .6, 70, 16, .85) * env(.6, .01, .1, 1.3)),
                        (L + .08, 1.35, s.horn(r, 1.25, (0, 147), (.25, 147), (.5, 110), (1, 98)) * env(1.25, .06, .4, 1.5))), r, .3)

    def death(s, r):
        roar = s.horn(r, .5, (0, 160), (.3, 247), (1, 130)) * env(.5, .03, .15, 1.4)
        mast = s.cable(r, .36, 24, 210, .8) * np.linspace(.3, 1, n_(.36)) ** 1.3
        settle = mix(*[(t, g, mix(thump(r, 90, .16, 1.8, .7, 1200), (0, .7, s.cable(r, .15, 60, 25, .9) * env(.15, .01)))) for t, g in ((.2, .7), (.34, .5), (.5, .32))])
        return hall(mix((0, 1.05, lp(thunder(r, .95, 1.), 4200)), (.05, .85, roar), (.17, 1.2, mast), (.523, 1.7, thump(r, 54, .6, 2.4, .9, 1000)),
                        (.523, 1., mix(crack(r, 700, .1, 1), (.03, .7, crack(r, 500, .1, 1)))), (.53, .75, splash(r, 1.1, 1800, 8)), (.55, .5, s.ice(r, .9, 26)), (.523, .9, settle),
                        (.7, .5, s.horn(r, .95, (0, 98), (.4, 87), (1, 65)) * swell(.95, .2, 1, 1.4))), r, .3)


class kraken:
    """No bones and no voice: a bag of water with a beak in it. Slaps, suckers letting go one after another, ink, belches of
    gas. He dies like a ship he drowned: timbers, a bell, the whirlpool, the last air coming up."""

    def suckers(s, r, d, count, lo=420, hi=1300, up=False):
        """Each one lets go with a small wet pop, in a row, bigger to smaller."""
        o = []
        for i in range(count):
            u = i / max(1, count - 1); f = (hi * (lo / hi) ** u if not up else lo * (hi / lo) ** u) * r.uniform(.9, 1.1)
            pop = mix(bubble(r, f, .028 + 6 / f), (0, .5, norm(bp(noise(r, .012), f, f * 2.6) * env(.012, .0005))))
            o.append((d * (u ** .85) + r.uniform(0, .35) * d / count, r.uniform(.4, 1), pop))
        return norm(mix(*o))

    def belch(s, r, d, rate=(30, 14), f=(520, 300)):
        """Gas through the mantle: a flutter with water in it, not a voice."""
        x = lp(slips(r, d, curve(d, (0, rate[0]), (1, rate[1])), .3), 2200) + .012 * noise(r, d)
        x = sweep(x, curve(d, (0, f[0]), (.3, f[0] * 1.3), (1, f[1])), 4) + .6 * sweep(x, curve(d, (0, f[0] * 2.3), (1, f[1] * 2.1)), 5)
        return norm(norm(x) * swell(d, .25, .8, 1.3))

    def strike(s, r, v):
        return mix((0, 1., slap(r, .12, 800 + 140 * v, .5)), (.035, .55, slap(r, .08, 620, .5)), (.0, .5, thump(r, 100, .16, 2, .5, 900)),
                   (.09, .62, s.suckers(r, .3, 9 + v, 460, 1500, bool(v))), (.05, .35, s.belch(r, .35, (34, 18), (430 + 60 * v, 300))))

    def hit(s, r, v):
        ink = norm(hollow(noise(r, .24), (700 + 150 * v, 1300 + 200 * v), .003, .4) * swell(.24, .15, .8, 1.8))
        jelly = tremble(hollow(noise(r, .3), (330 + 60 * v, 560 + 90 * v), .02, .1) * env(.3, .003, .02, 1.6), curve(.3, (0, 19), (1, 10)), .95)
        return mix((0, .9, slap(r, .08, 560 + 90 * v, .8)), (0, 1., jelly), (.05, .13, ink), (.05, .85, s.suckers(r, .22, 4 + v, 380, 900, not v)), (.08, .4, s.belch(r, .3 + .05 * v, (26 + 12 * v, 12), (600 - 150 * v, 380))))

    def cast(s, r):
        L = .33
        rush = norm(sweep(pink(r, L + .03), curve(L + .03, (0, 260), (1, 1500)), 1.1, 'lp') * np.linspace(.1, 1, n_(L + .03)) ** 1.6)
        drag = norm(sweep(pink(r, .8), curve(.8, (0, 1200), (.5, 600), (1, 350)), 1.2) * swell(.8, .25, 1, 1.4) * (1 + .5 * slow(r, .8, 18)))
        beak = mix(modal(r, 'bone', 430, .06, .6), (.004, .7, crack(r, 1100, .04, .6)))
        return hall(mix((0, .75, rush), (0, .45, bubbles(r, L, 22, 260, 900, lambda u: .3 + .7 * u)), (L, 1.7, slap(r, .15, 850, .7)), (L, 1.1, thump(r, 84, .26, 2.3, .6, 1000)),
                        (L + .05, .75, s.suckers(r, .28, 9, 380, 1200, True)), (L + .2, .6, drag), (L + .3, .5, s.belch(r, .6, (22, 38), (380, 560))),
                        (L + .86, .8, beak), (L + .92, .6, s.suckers(r, .45, 8, 400, 900)), (L + .4, .5, bubbles(r, 1., 30, 260, 800))), r, .16)

    def death(s, r):
        hull = mix((0, .9, creak(r, .5, curve(.5, (0, 19), (.6, 60), (1, 33)), (290, 470, 830), .024)), (.34, .7, creak(r, .55, curve(.55, (0, 48), (1, 15)), (240, 400, 690), .026)))
        bell = lp(mix((0, 1, modal(r, 'bell', 392, .8, .1)), (.47, .55, modal(r, 'bell', 392, .8, .1, 0))), 1700)
        d = 1.15
        pool = sweep(pink(r, d) + .4 * noise(r, d), curve(d, (0, 380), (.35, 950), (1, 210)), 1.3)
        pool = norm(tremble(pool, curve(d, (0, 4), (.6, 9), (1, 15)), .7) * swell(d, .45, .9, 1.4))
        air = scatter(r, 1.25, 60, lambda q: bubble(q, np.exp(q.uniform(np.log(210), np.log(760)))), lambda u: np.sin(np.pi * min(1, .12 + u * .88)) ** .8)
        down = gulp(r, .42, 420, 1)
        return hall(mix((0, .8, slap(r, .14, 520, .8)), (.02, .55, s.belch(r, .6, (40, 13), (640, 330))), (.04, 1.15, hull), (.12, .55, bell), (.08, .5, pool), (.15, .75, norm(air)),
                        (.34, .35, splash(r, .5, 1700, 14)), (.9, .42, down), (1.3, .7, s.suckers(r, .5, 6, 300, 640))), r, .24)


class manticore:
    """A lion with a man's face, and the voice Ctesias gave it: pipes and trumpet together, sung through a snarl. Three rows
    of teeth close one after another; the tail is a bundle of dry spines."""

    def cry(s, r, d, *f0, snarl=.45):
        """Two reeds a rough fifth apart in one human mouth."""
        lo = voice(r, d, curve(d, *f0), (('e', 0), ('a', .3), ('e', .7), ('o', 1)), .92, .55, .3, .2, snarl, 29, 1.05)
        hi = voice(r, d, 1.47 * curve(d, *f0), (('i', 0), ('a', .35), ('e', 1)), .8, .5, 0, .2, snarl * .6, 37, 1.2)
        return .75 * lo + .35 * hi

    def spines(s, r, d, count, shape=lambda u: 1 - u):
        """Dry quills knocking on one another: hollow, light, woody."""
        return norm(scatter(r, d, count, lambda q: modal(q, 'wood', q.uniform(700, 1500), .028, .35, .08), shape))

    def teeth(s, r, k=1., gap=.035):
        return mix(*[(i * gap, 1 - .15 * i, mix(modal(r, 'bone', f * k, .045, .5, .03), (0, .4, crack(r, f * 2.2 * k, .02)))) for i, f in enumerate((520, 690, 880))])

    def strike(s, r, v):
        return hall(mix((0, 1., s.teeth(r, 1 + .1 * v, .035 + .006 * v)), (0, .45, slap(r, .08, 700, .6)), (.0, .4, thump(r, 110, .14, 2, .4, 1200)),
                        (.05, .85, s.cry(r, .36, (0, 215 + 30 * v), (.25, 290 + 20 * v), (1, 170), snarl=.7) * env(.36, .02, .06, 1.7))), r, .1)

    def hit(s, r, v):
        return mix((0, .75, s.spines(r, .2, 15 + 3 * v, lambda u: (1 - u) ** 1.3)), (0, .6, slap(r, .06, 900 - 150 * v, .2)),
                   (.025, .95, s.cry(r, .3, (0, 340 - 60 * v), (.2, 420 - 50 * v), (1, 235)) * env(.3, .012, .04, 1.8)))

    def cast(s, r):
        L = .47
        rattle = s.spines(r, L, 40, lambda u: .1 + .9 * u ** 1.5)
        def shot(k): return mix((0, 1, norm(whoosh(r, .11, 1700 * k, 1000 * k, 420 * k, 2.6, .08))), (0, 1.2, modal(r, 'wood', 480 * k, .07, .4)), (.045, .8, mix(slap(r, .06, 760 * k, .2), (0, .6, modal(r, 'wood', 330 * k, .09, .3)))))
        shots = mix((0, 1.4, shot(1)), (.058, 1.1, shot(1.12)), (.116, 1., shot(.92)))
        return hall(mix((0, .7, rattle), (.02, .8, s.cry(r, L, (0, 130), (.6, 190), (1, 260), snarl=.8) * np.linspace(.15, 1, n_(L)) ** 1.2), (L, 1.6, shots), (L, .8, thump(r, 90, .2, 2, .5, 1100)),
                        (L + .05, .95, s.cry(r, .85, (0, 300), (.18, 415), (.5, 370), (1, 200), snarl=.3) * env(.85, .03, .2, 1.5)), (L + .3, .28, s.spines(r, .8, 14))), r, .22)

    def death(s, r):
        moan = s.cry(r, .3, (0, 250), (1, 200), snarl=.6) * env(.3, .02, .12, 1.2)
        sting = mix((0, 1, crack(r, 1300, .04, .8)), (.005, .9, slap(r, .08, 640, .7)))
        shriek = s.cry(r, .5, (0, 300), (.12, 520), (.4, 450), (1, 190), snarl=.35) * env(.5, .01, .12, 1.4)
        rattle = voice(r, .75, curve(.75, (0, 150), (.4, 120), (1, 84)), (('a', 0), ('e', .4), ('m', 1)), .95, .8, 0, .7, .8, curve(.75, (0, 24), (1, 9))) * swell(.75, .2, 1, 1.5)
        return hall(mix((0, .8, moan), (.12, .5, thump(r, 105, .14, 2, .7, 1300)), (.2, .5, thump(r, 95, .14, 2, .7, 1200)), (.3, 1.2, sting), (.32, 1.05, shriek),
                        (.523, 1.3, thump(r, 68, .35, 2.3, .8, 1200)), (.535, .95, s.spines(r, .95, 70, lambda u: (1 - u) ** 1.3)), (.74, .75, rattle)), r, .2)


class mushussu:
    """Marduk's dragon off the Ishtar Gate: small, quick and proud, a snake's head on a body of glazed brick. Clinks where
    others thud; a chirring, rolled voice, more bird than dragon; and at the end he is a wall again, and it comes down."""

    def chirr(s, r, d, *f0):
        x = voice(r, d, curve(d, *f0), (('e', 0), ('i', .3), ('e', .6), ('r', 1)), .62, .35, .15, .35, .85, curve(d, (0, 30), (1, 42)), 1.35)
        return lp(x, 4200)

    def sip(s, r, d, f=2300): return hiss(r, d, curve(d, (0, f), (.3, f * 1.15), (1, f * .7)), 1.1, .4, 52)

    def strike(s, r, v):
        fangs = mix((0, 1, tile(r, 830 + 90 * v, .045)), (.034 + .012 * v, .85, tile(r, 1010 - 60 * v, .04)))
        return hall(mix((0, 1.7, fangs), (0, .9, crack(r, 1000, .04, .9)), (.05, .4, bricks(r, .3, 6 + 2 * v, 700, 1500)), (.03, .55, s.sip(r, .24, 2100) * env(.24, .015, .03, 2)),
                        (.05, .6, s.chirr(r, .3, (0, 330 + 50 * v), (.35, 430 + 40 * v), (1, 290)) * env(.3, .02, .05, 1.6))), r, .14, .18)

    def hit(s, r, v):
        chip = mix((0, 1, tile(r, 560 + 130 * v, .07)), (.018, .5, tile(r, 940, .035)))
        return mix((0, 1, chip), (.05, .5, bricks(r, .3, 7 + v, 620, 1500, lambda u: (1 - u) ** 1.2)), (.03, .7, s.chirr(r, .24, (0, 520 - 80 * v), (.2, 600 - 90 * v), (1, 360)) * env(.24, .012, .03, 1.8)))

    def cast(s, r):
        L = .433
        steps = [(t, .35 + .5 * t / L, mix(tile(r, f, .05), (0, .5, thump(r, 130, .06, 1.6, .6, 1800)))) for t, f in ((0, 520), (.12, 585), (.225, 660), (.32, 740))]
        gate = mix((0, 1, thump(r, 82, .3, 2.2, .8, 1600)), (0, 1, tile(r, 440, .16)), (.012, .8, tile(r, 660, .13)), (.026, .7, tile(r, 880, .1)))
        venom = norm(fire(r, .9, 60, .25)) * env(.9, .04, .1, 1.6)
        return hall(mix(*steps, (.05, .8, s.sip(r, L - .04, 1900) * np.linspace(.05, 1, n_(L - .04)) ** 1.5), (.08, .6, s.chirr(r, L - .06, (0, 230), (1, 470)) * np.linspace(.2, 1, n_(L - .06))),
                        (L, 1.5, gate), (L + .01, 1., s.chirr(r, .55, (0, 470), (.2, 560), (1, 300)) * env(.55, .015, .12, 1.6)), (L + .05, .5, bricks(r, .6, 15, 560, 1500)),
                        (L + .1, .45, s.sip(r, .9, 1500) * env(.9, .05, .1, 1.7)), (L + .1, .25, venom)), r, .3, .4)

    def death(s, r):
        lay = mix(*[(i * .037, .7 + .06 * i, tile(r, 470 * 1.13 ** i, .06)) for i in range(5)])
        cry = s.chirr(r, .24, (0, 560), (.5, 480), (1, 380)) * env(.24, .01, .1, .8)          # cut off: he is brick now
        lean = hollow(slips(r, .16, curve(.16, (0, 45), (1, 170)), .4), (480, 760, 1250), .01, .2) * np.linspace(.3, 1, n_(.16))
        fall = [(.44 + i * .05 + r.uniform(0, .02), g, mix((0, 1, tile(r, r.uniform(330, 560), .09)), (0, .8, thump(r, 105, .12, 1.8, .9, 1700)), (.01, .5, crack(r, 1100, .06, .6))))
                for i, g in enumerate((1., 1.25, 1.1, 1., .75, .5))]
        dust = norm(lp(noise(r, 1.), 1400)) * env(1., .05, .08, 2)
        spin = mix(*[(t, g, tile(r, 910, .05)) for t, g in ((0, .6), (.11, .45), (.19, .33), (.245, .24), (.28, .18))])
        return hall(mix((0, .8, lay), (0, .85, cry), (.31, .5, lean), *fall, (.46, .8, bricks(r, 1.05, 52, 420, 1300, lambda u: (1 - u) ** 1.6)), (.5, .22, dust), (1.18, .5, spin)), r, .28, .35)


class tiamat:
    """The first salt sea, and a mother. Moving water with women's voices in it, too many and too close together, that sing
    rather than roar. Cut in two, half of her goes up and half goes down."""

    def many(s, r, d, chord, bend, vowel=(('u', 0), ('a', .4), ('o', 1)), breath=.35):
        """Voices on `chord` Hz, each late or early, each bending its own way along `bend`."""
        o = np.zeros(n_(d))
        for f in chord:
            late = r.uniform(0, .05); b = [(min(1, max(0, u + late * (0 < u < 1))), f * m * (1 + r.uniform(-.012, .012))) for u, m in bend]
            o += voice(r, d, curve(d, *b), vowel, r.uniform(.84, 1.02), .18, .12, breath, .0, 20, 1.25, .025) * (.7 + .3 * slow(r, d, 5))
        return hollow(o, (520, 930, 1480), .004, 1.6) * .6

    def surge(s, r, d, f=2300, peak=.12):
        x = wash(r, d, f * .35, f, f * .16, peak); return norm(x + .35 * hollow(x, (380, 640), .02, 0))

    def strike(s, r, v):
        # a crown of water stands up: three throats of it, one after another, each higher, and she calls over it
        crown = mix(*[(t, g, gulp(r, .15, f * (1 + .1 * v), 1.2)) for t, g, f in ((0, 1, 430), (.055, .7, 560), (.12, .5, 700))])
        call = s.many(r, .5, (370 - 76 * v, 392 - 81 * v, 554 - 114 * v), ((0, .84), (.22, 1.16), (.5, 1.1), (1, .8)), (('u', 0), ('a', .25), ('o', 1)), .2)
        return hall(mix((0, .9, slap(r, .09, 950 - 150 * v, .8)), (0, 1.7, crown), (0, .5, splash(r, .2, 2400, 4)), (.14, .55, scales(r, .4, curve(.4, (0, 320), (1, 60)), 900, 2400) * env(.4, .03, .05, 1.4)), (.05, 1., call * env(.5, .05, .1, 1.5)),
                        (.18, .8, bubbles(r, .42, 11, 520, 1500, lambda u: 1 - u * .8))), r, .2)

    def hit(s, r, v):
        cry = s.many(r, .44, ((466, 494, 698) if v else (392, 415, 587)), ((0, .9), (.15, 1.22), (.4, 1.02), (1, .72)), (('o', 0), ('a', .2), ('u', 1)), .2)
        return hall(mix((0, .9, splash(r, .16, 2600 + 400 * v, 3)), (0, 1.1, tile(r, 480 + 70 * v, .06)), (.03, .35, scales(r, .32, curve(.32, (0, 260), (1, 70)), 900, 2300)), (.02, 1.15, cry * env(.44, .02, .05, 1.7))), r, .16)

    def cast(s, r):
        L = .6
        ebb = norm(draw_in(s.surge(r, L, 1300, .05)))
        shingle = scales(r, L, curve(L, (0, 160), (1, 420)), 700, 1900) * np.linspace(.8, .1, n_(L))
        rise = s.many(r, L + .04, (220, 233, 330, 349), ((0, .72), (.6, .96), (1, 1.15)), (('m', 0), ('u', .4), ('a', 1)), .2) * np.linspace(.05, 1, n_(L + .04)) ** 1.3
        # not one long roar but breakers, each running out before the next
        def breaker(d, f): return s.surge(r, d, f, .06) * env(d, .004, .03, 2)
        sea = mix((0, 1.3, breaker(.5, 2500)), (0, 1., splash(r, .4, 2300, 14)), (.33, .7, breaker(.5, 1900)), (.72, .5, breaker(.6, 1500)), (.3, .4, bubbles(r, 1.05, 20, 380, 1200)),
                  *[(t, g, scales(r, .3, curve(.3, (0, 180), (1, 420)), 900, 2300) * swell(.3, .5, 1, 1)) for t, g in ((.14, .55), (.5, .5), (.95, .4))])     # pebbles dragged back
        song = s.many(r, 1.45, (330, 349, 440, 466, 659), ((0, 1.06), (.12, 1.2), (.35, 1.02), (.55, 1.1), (1, .8)), (('a', 0), ('o', .3), ('a', .55), ('u', 1)), .2) * env(1.45, .04, .45, 1.3)
        return hall(mix((0, .4, ebb), (0, .35, shingle), (0, 1.2, rise), (L, 1.3, sea), (L, 1.1, thump(r, 66, .35, 2.4, .7, 1200)), (L, .9, gulp(r, .3, 420, 1.2)), (L + .02, 1.7, song)), r, .3, .5)

    def death(s, r):
        cut = norm(sweep(noise(r, .34), curve(.34, (0, 700), (.7, 2300), (1, 1500)), 1.6) * swell(.34, .55, .8, 1.2)) + .5 * fit(scales(r, .3, curve(.3, (0, 120), (1, 420)), 700, 1900), .34)
        cry = s.many(r, .36, (311, 330, 466), ((0, .9), (.4, 1.2), (1, 1.1)), (('o', 0), ('a', .3), ('a', 1))) * env(.36, .03, .2, .9)
        sky = s.many(r, 1.45, (311, 330, 415), ((0, 1.1), (.3, 1.4), (1, 2.05)), (('a', 0), ('o', .4), ('u', 1)), .5) * env(1.45, .06, .25, 1.6)
        ground = s.many(r, 1.2, (233, 220, 156), ((0, 1.25), (.35, .85), (1, .5)), (('a', 0), ('o', .4), ('m', 1)), .3) * env(1.2, .06, .25, 1.5)
        return hall(mix((.02, .6, cut), (0, 1., cry), (.3, 1., sky), (.3, 1.25, ground), (.52, .6, s.surge(r, 1.2, 1900, .08)), (.52, .9, thump(r, 64, .4, 2.2, .7, 900)),
                        (.55, .6, splash(r, .7, 1900, 24)), (.5, .1, shimmer(r, 1.2, (1245, 1661, 1865), .4, 14)), (1.1, .45, bubbles(r, .7, 16, 300, 900))), r, .34, .55)
