"""The Nile's creatures, and four from the north. See build.py for what each part is, kit.py for the tools."""
from kit import *
from flying import level, reed, body, ticks, grain, rustle, rip, flute
from beasts import hollow, slips, splash, slap, gulp, hall


# ------------------------------------------------------------ this file's own materials
def sand(r, d, lo=700, hi=2600, shape=None):
    """Grains running: thousands of soft ones, in little rushes, never an even hiss."""
    x = noise(r, d) * np.clip(np.abs(lp(noise(r, d), 240)) * 9, 0, 2.5) * (1 + .7 * slow(r, d, 16))
    x = lp(bp(x, lo, hi, 1), hi * 1.3, 1)
    return norm(x * (env(d, .02, .05, 1.8) if shape is None else shape))


def linen(r, d, f=900, tight=1.7, weave=150):
    """A length of old cloth drawn fast over itself. The weave ticks; it rises as it pulls tight."""
    w = np.abs(lp(ticks(r, d, weave, .8), 1100)); w = w / (w.max() + 1e-9) + .22
    x = reed(pink(r, d) * w, curve(d, (0, f * .6), (.7, f * tight), (1, f * 1.1)), .9)
    return norm(x * swell(d, .68, 1.5, 1.1))


def clap_(r, f=700):
    """The end of a bandage cracking against something: air, not wood."""
    x = sweep(noise(r, .07), curve(.07, (0, f * 2.4), (.3, f), (1, f * .6)), 1.) * env(.07, .0008, .003, 4)
    return norm(mix(norm(x), (.009, .45, grain(r, f * .6, f * 1.8, .05) * 2)))


def link(r, f): return lp(mix(modal(r, 'blade', f, .07, .3, .05), (0, .7, modal(r, 'bone', f * .8, .03, .3))), 3600, 1)


def chain(r, d, count, lo=380, hi=820, shape=lambda u: 1 - u):
    """Iron links as thick as a wrist: dull, uneven, each knocking on the next."""
    return norm(scatter(r, d, count, lambda q: mix(link(q, q.uniform(lo, hi)), (q.uniform(.012, .03), .6, link(q, q.uniform(lo, hi)))), shape))


def mail(r, d, count=30, shape=lambda u: 1 - u):
    """A rotten mail shirt: hundreds of small rings with rust between them, so they chink and do not ring."""
    rings = scatter(r, d, count, lambda q: lp(modal(q, 'coin', q.uniform(750, 1700), q.uniform(.012, .03), .5, .08), 3300, 1), shape)
    return norm(mix(norm(rings), (0, .25, scatter(r, d, count // 2, lambda q: grain(q, 900, 2400, .02), shape))))


def hoof(r, f=430, iron=.3, weight=.6):
    """A shod hoof on hard ground: a hollow horn cup, a nail of iron, the leg behind it."""
    return norm(mix((0, 1, modal(r, 'wood', f, .05, .3, .05)), (0, .6, modal(r, 'bone', f * 1.52, .03, 0, .05)), (0, weight, thump(r, 105, .1, 1.9, .7, 1300)),
                    (.002, iron, lp(modal(r, 'blade', f * 2.1, .05, 0), 3800))))


def heart(r, f=74, wet=.35):
    """One beat, lub and dub, from close by: two soft wet valves."""
    def v(g, k): return mix((0, 1, lp(thump(r, k, .13, 1.6, .3, 600), 1300)), (0, .8, norm(sweep(pink(r, .09), curve(.09, (0, k * 7), (1, k * 3.6)), 3) * swell(.09, .2, 1, 2))), (.02, wet, bubble(r, k * 6)))
    return norm(mix((0, 1, v(1, f)), (.105, .7, v(.7, f * 1.25))))


def teeth(r, n=9, lo=520, hi=1250, span=.045, meet=.8):
    """Two long rows of teeth closing: a run of clacks from the hinge to the snout, too quick to count."""
    return norm(mix(*[(span * (i / n) ** meet + r.uniform(0, .004), r.uniform(.5, 1), modal(r, 'bone', lo * (hi / lo) ** (i / n) * r.uniform(.9, 1.1), .03, .5, .05)) for i in range(n)]))


def canine(r, d, f, shape, size=.7, rough=.12, breath=.14, vowels=(('u', 0), ('o', .3), ('u', 1))):
    """A dog's open throat. The howl of anything between a jackal and the end of the world."""
    return voice(r, d, f, vowels, size, rough, 0, breath, .12, 23, 1.7, .012) * shape


# ------------------------------------------------------------ the Nile
class ammit:
    """Squat, greedy, always hungry. A hippo's wheezing laugh behind a crocodile's teeth, a heart that will not stop, and
    the swallow. No water anywhere: this happens in a hall. At the end every heart comes back up."""

    def honk(s, r, d, f=118, open_='a'):        # a hippo: the nose first, then the barrel
        x = voice(r, d, curve(d, (0, f * .8), (.2, f * 1.35), (.6, f * 1.1), (1, f * .75)), (('m', 0), (open_, .3), ('o', .7), ('m', 1)), 1.35, .5, .6, .12, .4, 29, 1.05)
        return hollow(x, (330, 560, 1050), .008, .7) * .8 * env(d, .02, d * .35, 1.5)

    def laugh(s, r, n, gap=.105, f=125, fall=.93):
        return mix(*[(i * gap * r.uniform(.92, 1.08), .9 ** i, s.honk(r, gap * .98, f * fall ** i * r.uniform(.97, 1.03), 'a' if i % 2 else 'o')) for i in range(n)])

    def strike(s, r, v):
        chew = mix((0, 1.5, teeth(r, 10, 470, 1150, .05)), (.0, .8, thump(r, 105, .13, 2, .8, 1000)), (.02, .5, slap(r, .07, 620, .7)))
        return mix((0, 1., chew), (.13 + .02 * v, .55, teeth(r, 6, 560, 980, .03)), (.045, .85, s.honk(r, .3 - .07 * v, 128 + 26 * v)), (.27, .6 * v, s.honk(r, .13, 128)))

    def hit(s, r, v):       # fat over hide, and an insulted grunt
        fat = tremble(norm(hollow(noise(r, .2), (260 + 40 * v, 470 + 70 * v), .014, .15)) * env(.2, .002, .015, 1.8), curve(.2, (0, 24), (1, 13)), .8)
        return mix((0, .9, fat), (0, .4, slap(r, .06, 760, .2)), (.025, 1., s.honk(r, .17 + .05 * v, 165 - 35 * v, 'e' if v else 'a')), (.05, .25, teeth(r, 4, 700, 1100, .06)))

    def cast(s, r):
        L = .52
        beats = mix((0, .55, heart(r, 78)), (.255, .85, heart(r, 84)))
        maw = voice(r, L, curve(L, (0, 62), (1, 118)), (('m', 0), ('o', .5), ('a', 1)), 1.4, .7, .5, .45, .75, 22) * np.linspace(.05, 1, n_(L)) ** 1.6
        torn = mix((0, 1, rip(r, .13, 1500, 500, 80)), (0, .7, slap(r, .1, 520, 1)))
        return hall(mix((0, 1, beats), (0, .9, maw), (L, 1.7, teeth(r, 13, 400, 1150, .055)), (L, 1.3, thump(r, 84, .24, 2.2, .8, 1000)), (L + .01, .9, torn),
                        (L + .2, .5, heart(r, 92)), (L + .43, .45, heart(r, 104)), (L + .62, 1.25, gulp(r, .32, 560, .9)), (L + .98, .9, s.laugh(r, 4, .115, 118))), r, .2, .35)

    def death(s, r):
        heave = voice(r, .5, curve(.5, (0, 92), (.35, 215), (.7, 180), (1, 78)), (('m', 0), ('a', .3), ('a', .7), ('o', 1)), 1.4, .75, .6, .2, .55, 26, 1.05) * env(.5, .03, .14, 1.3)
        up = mix(*[(.17 + i * .075 + r.uniform(0, .018), .95 - .07 * i, mix((0, .9, bubble(r, 330 * 1.13 ** i, .05)), (.012, .8, heart(r, 88 + 9 * i, .5)))) for i in range(8)])      # each lighter than the last
        wind_ = voice(r, .75, curve(.75, (0, 96), (.2, 88), (1, 49)), (('o', 0), ('u', .6), ('m', 1)), 1.5, .7, .5, .55, .8, curve(.75, (0, 24), (1, 9))) * env(.75, .03, .2, 1.4)
        fall = mix((0, 1, thump(r, 66, .4, 2, .8, 900)), (.02, .7, slap(r, .13, 420, .4)), (.05, .45, teeth(r, 7, 430, 900, .09)), (.11, .5, thump(r, 82, .2, 1.7, .6, 700)))
        return hall(mix((0, 1.1, heave), (0, 1.1, up), (.66, .75, wind_), (.86, 1.35, fall), (1.32, .4, heart(r, 70)), (1.68, .2, heart(r, 62))), r, .25, .4, 3000)


class bennu:
    """The heron on the first mound. A reed pipe of a voice with a crack in it, long legs in still water, big slow wings, and
    a warmth that comes up under everything. She burns like cinnamon bark and something small taps in the ash."""

    def kraak(s, r, d, f=390):      # what a heron really says
        x = voice(r, d, curve(d, (0, f * 1.1), (.25, f * 1.25), (1, f * .8)), (('a', 0), ('e', .4), ('o', 1)), .62, .5, .3, .15, .6, 48, 1.3)
        return lp(x, 3300) * env(d, .008, d * .3, 1.6)

    def pipe(s, r, d, *f): return lp(flute(r, d, curve(d, *f), .42, .12), 4200)

    def ripple(s, r, d, n=6, lo=520, hi=1250, shape=lambda u: 1 - u):
        return norm(scatter(r, d, n, lambda q: mix(bubble(q, q.uniform(lo, hi), .06), (.035, .4, bubble(q, q.uniform(lo, hi) * 1.2, .04))), shape))

    def strike(s, r, v):
        stab = mix((0, 1, modal(r, 'bone', 980 + 150 * v, .025, .3)), (0, .7, crack(r, 1500, .02)), (.004, .55, bubble(r, 640 + 120 * v, .07)))
        return mix((0, 1.2, stab), (.0, .4, thump(r, 135, .09, 1.7, .5, 1300)), (.015, .8, fire_puff(r, .34, 330, 900)), (.03, .75, s.kraak(r, .16, 370 + 60 * v)),
                   (.1 + .03 * v, .6, s.pipe(r, .32, (0, 660 + 80 * v), (.2, 784 + 96 * v), (1, 740 + 90 * v)) * swell(.32, .2, 1, 1.5)), (.06, .3, s.ripple(r, .35, 5)))

    def hit(s, r, v):
        return mix((0, .8, flap(r, .19, 480 + 90 * v, .35)), (.012, 1., s.kraak(r, .19, 470 - 80 * v)), (.03, .4, rustle(r, .3, 12, 700, 2000, big=.05)), (.1, .35 * v, s.pipe(r, .16, (0, 700), (1, 560)) * swell(.16, .2)))

    def cast(s, r):
        L = .6; d = L + .02
        first = norm(sweep(pink(r, d), curve(d, (0, 220), (1, 1300)), .9, 'lp')) * np.linspace(.03, 1, n_(d)) ** 2
        hum = sum(voice(r, 1.7, f * curve(1.7, (0, .84), (.33, 1), (.7, 1), (1, .94)), (('u', 0), ('o', .3), ('a', .45), ('u', 1)), 1., .06, 0, .4, 0, 30, 1.7, .02) * (1 + .9 * slow(r, 1.7, 5)) for f in (220, 330, 440, 495)) * curve(1.7, (0, .02), (.2, .15), (L / 1.7, 1), (.6, .55), (1, 0))
        call = mix((0, 1, s.pipe(r, .62, (0, 587), (.09, 880), (.55, 892), (1, 860)) * env(.62, .02, .22, 1.5)), (.5, .7, s.pipe(r, .75, (0, 860), (.12, 1175), (.4, 1165), (1, 980)) * env(.75, .05, .15, 1.7)))
        return hall(mix((0, .55, s.ripple(r, .7, 9, 420, 1000, lambda u: .4 + .6 * u)), (0, .7, first), (0, .8, hum), (.12, .4, flap(r, .3, 330, .4)), (.36, .5, flap(r, .26, 380, .4)),
                        (L, 1.7, fire_puff(r, .8, 380, 1500)), (L, .8, flap(r, .34, 430, .8)), (L, .95, call), (L + .15, .4, s.ripple(r, 1.1, 14, 500, 1300))), r, .34, .8)

    def death(s, r):
        last = mix((0, 1, s.pipe(r, .5, (0, 740), (.15, 1100), (.5, 1040), (1, 620)) * env(.5, .015, .15, 1.3)), (0, .5, s.kraak(r, .3, 420)))
        d = 1.05
        blaze = lp(pink(r, d), 1500) * (1 + .8 * slow(r, d, 15)) * curve(d, (0, 0), (.08, .05), (.3, 1), (.62, .8), (.85, .2), (1, 0))
        bark = scatter(r, .95, 34, lambda q: mix(crack(q, q.uniform(900, 2600), .02, .8), (0, .5, modal(q, 'wood', q.uniform(420, 900), .025))), lambda u: np.sin(np.pi * min(1, u * 1.1)) ** .7, start=.08)
        egg = mix(*[(t, g, mix(modal(r, 'bone', 1050 + 90 * i, .03, .1), (0, .5, modal(r, 'glass', 700, .05, 0)))) for i, (t, g) in enumerate(((0, .6), (.13, .8), (.2, 1.)))])
        chick = mix((0, 1, s.pipe(r, .1, (0, 1150), (.4, 1700), (1, 1450)) * swell(.1, .3, 1, 1)), (.16, .8, s.pipe(r, .13, (0, 1250), (.5, 1850), (1, 1350)) * swell(.13, .35, 1, 1.2)))
        warm = sum(voice(r, .9, f * curve(.9, (0, .8), (.4, 1), (1, .9)), (('u', 0), ('o', .5), ('u', 1)), 1., .05, 0, .5, 0, 30, 1.8, .02) * (1 + .9 * slow(r, .9, 6)) for f in (294, 440)) * swell(.9, .35, 1, 1.5)
        return hall(mix((0, .95, last), (0, .6, flap(r, .28, 420, .6)), (.2, .45, flap(r, .26, 360, .5)), (.02, 1.2, norm(blaze)), (0, .7, norm(bark)), (.8, .5, sand(r, .4, 500, 1500)),
                        (.92, .28, warm), (1.12, .6, egg), (1.42, .6, chick)), r, .28, .5)


def fire_puff(r, d, f0, f1):
    """Warm air pushed out in front of a light. Soft at the edges, alive inside."""
    x = sweep(pink(r, d), curve(d, (0, f0), (.2, f1), (1, f0)), .9, 'lp') * env(d, .01, d * .1, 2) * (1 + .5 * slow(r, d, 22))
    return norm(x)


class jackal:
    """The warden of the hall: lean, upright, exact. A thin high desert howl, a clipped bark, an ebony staff shod in bronze,
    the pans of the scales ticking to rest. He leaves by a stone door, and the sand goes after him."""

    def bark(s, r, d, f=430):
        return voice(r, d, curve(d, (0, f * .75), (.18, f * 1.45), (.45, f * 1.25), (1, f * .7)), (('o', 0), ('a', .25), ('o', 1)), .68, .28, .15, .22, .15, 40, 1.35) * env(d, .006, d * .2, 1.8)

    def howl(s, r, d, top=720, end=.8):
        f = curve(d, (0, top * .5), (.1, top * .93), (.16, top * 1.06), (.3, top), (.6, top * 1.02), (.72, top * 1.12), (1, top * end)) * (1 + .012 * np.sin(PI2 * 5.6 * t_(d)))
        return canine(r, d, f, env(d, .04, d * .4, 1.4), .62)

    def staff(s, r, f=310): return norm(mix((0, 1, modal(r, 'wood', f, .1, .35)), (0, .5, lp(modal(r, 'bronze', f * 2.4, .22, .1), 3200)), (0, .5, thump(r, 110, .1, 1.8, .6, 1500))))

    def pan(s, r, f=690, ring=.4): return lp(modal(r, 'bronze', f, ring, .12), 3800, 1)

    def strike(s, r, v):        # the sickle: a drawn edge, then the bark
        edge = norm(reed(noise(r, .2), curve(.2, (0, 1300 + 300 * v), (.3, 2300), (1, 900)), 2.4) * env(.2, .003, .01, 2.4))
        ring = lp(modal(r, 'blade', 530 + 90 * v, .16, .2), 3400)
        return mix((0, .8, edge), (0, .55, ring), (0, .6, crack(r, 1100, .035, .9)), (.03, 1., s.bark(r, .16, 400 + 70 * v)), (.19, .55 * v, s.bark(r, .12, 420)))

    def hit(s, r, v):
        collar = mix(*[(i * .021 + r.uniform(0, .008), .8 - .14 * i, s.pan(r, 820 + 170 * i + 90 * v, .07)) for i in range(4)])
        return mix((0, .8, collar), (0, .5, slap(r, .05, 800, 0)), (.02, .95, s.bark(r, .14, 520 - 110 * v)), (.12, .35 * (1 - v), s.bark(r, .1, 380)))

    def cast(s, r):
        L = .58
        sway = [(t, g, mix((0, 1, s.pan(r, f, .13)), (0, .5, modal(r, 'wood', 640, .02)))) for t, g, f in ((.02, .3, 690), (.15, .4, 775), (.27, .45, 690), (.375, .5, 775), (.465, .5, 690))]
        breath_ = voice(r, L, curve(L, (0, 150), (1, 205)), (('m', 0), ('u', 1)), .9, .2, .2, .5, .3, 27) * swell(L, .94, 1.5, 1)
        doom = mix((0, 1.4, s.staff(r, 265)), (0, 1.1, thump(r, 72, .4, 2.3, .8, 1200)), (.0, .9, s.pan(r, 345, .7)), (.02, .6, s.pan(r, 517, .45)), (.045, .55, modal(r, 'stone', 330, .1)))
        return hall(mix(*sway, (.0, .5, heart(r, 82)), (.29, .65, heart(r, 82)), (0, .6, breath_), (L, 1.4, doom), (L + .1, .95, s.howl(r, 1.25, 660, .74)), (L + .2, .25, sand(r, .5))), r, .36, .8)

    def death(s, r):
        d = .5
        door = level(fit(body(ticks(r, d, curve(d, (0, 40), (.5, 120), (1, 55)), .8) + .015 * noise(r, d), r, 'stone', 235, .06), d)) * swell(d, .55, .9, 1)
        shut = mix((0, 1, modal(r, 'stone', 215, .16, .3)), (.0, 1, thump(r, 70, .35, 1.9, .9, 1100)), (.02, .7, modal(r, 'stone', 420, .1)))
        inside = lp(cave(s.howl(r, 1.05, 560, .5), r, .9), 1500)
        return hall(mix((0, 1.15, s.howl(r, .85, 790, .62)), (.1, 1.3, door), (.4, .5, sand(r, .75, 600, 2100, swell(.75, .4, 1, 1.3))), (.52, .6, s.staff(r, 300)), (.63, .4, s.staff(r, 330)), (.69, .28, s.staff(r, 350)),
                        (.73, 1.3, shut), (.8, .5, inside)), r, .3, .7, 3200)


class mummy:
    """Linen, sand and a mouth that was sewn shut. Everything he does is cloth; what voice he has comes through nine layers
    of it. When he comes undone there is a bird in there."""

    def moan(s, r, d, *f):
        x = voice(r, d, curve(d, *f), (('m', 0), ('u', .35), ('m', 1)), 1.05, .55, .25, .55, .35, 17, 1.4)
        return lp(hollow(x, (360, 620, 980), .006, .6), 1500) * .55

    def wrap(s, r, n, a, b, f=620):     # turn after turn, each quicker and tighter
        o = []; t = 0
        for i in range(n):
            d = a * (b / a) ** (i / max(1, n - 1)); o.append((t, .4 + .6 * (i + 1) / n, linen(r, d * 1.35, f * 1.09 ** i, 1.8))); t += d
        return mix(*o)

    def strike(s, r, v):
        return mix((0, 1.3, clap_(r, 640 + 160 * v)), (0, .45, thump(r, 125, .1, 1.7, .5, 900)), (.03, .75, linen(r, .2, 560 + 120 * v)), (.15 + .03 * v, .8, clap_(r, 900 - 180 * v)), (.05, .7, s.moan(r, .36, (0, 128 + 24 * v), (.3, 150), (1, 98))), (.1, .25, sand(r, .3, 600, 1900)))

    def hit(s, r, v):       # a beaten carpet; the other time a wrapping tears
        if v:
            tear = norm(rip(r, .17, 850, 1700, 75) * (1 + .6 * slow(r, .17, 40)))
            return mix((0, .9, tear), (0, .7, clap_(r, 480)), (.1, .35, clap_(r, 900)), (.04, .6, s.moan(r, .22, (0, 128), (.3, 150), (1, 104))), (.1, .3, sand(r, .25, 700, 2000)))
        puff = norm(lp(noise(r, .16), 950) * env(.16, .002, .008, 3))
        return mix((0, 1.1, puff), (0, .5, modal(r, 'wood', 260, .06, 0)), (.02, .5, sand(r, .3, 700, 2100, env(.3, .01, .02, 2.2))), (.035, .8, s.moan(r, .25, (0, 175), (.3, 190), (1, 120))))

    def cast(s, r):
        L = .5
        lock = mix((0, 1.1, clap_(r, 560)), (0, 1, modal(r, 'stone', 610, .09, .3)), (.004, .55, lp(modal(r, 'glass', 830, .28, 0), 3000)), (0, 1, thump(r, 88, .22, 2.1, .7, 900)))
        strain = norm(hollow(lp(slips(r, .7, curve(.7, (0, 85), (1, 22)), .4), 3000), (520, 860, 1350), .007, .15)) * env(.7, .01, .1, 1.6)
        return hall(mix((0, 1.1, s.wrap(r, 6, .125, .055)), (.05, .4, s.moan(r, L, (0, 90), (1, 140)) * swell(L, .9)), (L, 1.8, lock), (L + .04, .55, strain), (L + .06, 1., s.moan(r, 1., (0, 116), (.15, 138), (.6, 124), (1, 84)) * env(1., .05, .3, 1.4)),
                        (L + .1, .3, sand(r, .8, 600, 1800))), r, .2, .35, 2600)

    def ba(s, r):       # small, warm, and out of the window before you see it
        wings_ = mix(*[(i * .088 + r.uniform(0, .01), .8 * .9 ** i, flap(r, .085, 620 + 45 * i, .05)) for i in range(9)])
        call = mix((0, 1, lp(flute(r, .2, curve(.2, (0, 620), (.4, 830), (1, 780)), .5), 3000) * swell(.2, .3, 1, 1.3)), (.24, .8, lp(flute(r, .34, curve(.34, (0, 740), (.25, 990), (1, 930)), .55), 3000) * swell(.34, .2, 1, 1.6)))
        return mix((0, .5, wings_), (.12, 1., call))

    def death(s, r):
        turns = [(t, .5 + .5 * np.sin(1 + i * 2.1) ** 2, .075 + .022 * i, 1200 * .86 ** i) for i, t in enumerate((0, .065, .14, .225, .325, .44, .575))]      # unwinding: each turn slaps the floor, slower and slacker
        spin = mix(*[(t, g, linen(r, d, f, 1.5, 110)) for t, g, d, f in turns], *[(t + d * .8, .9 * g, clap_(r, f * .8)) for t, g, d, f in turns])
        sag = mix((0, 1, norm(lp(noise(r, .3), 900) * env(.3, .01, .02, 2.6))), (.02, .6, modal(r, 'bone', 380, .05, .2)), (.075, .5, modal(r, 'bone', 470, .04, .2)), (.0, .4, thump(r, 95, .14, 1.6, .4, 700)))
        return hall(mix((0, 1.7, s.moan(r, .55, (0, 170), (.25, 260), (1, 90)) * env(.55, .015, .12, 1.4)), (0, .85, spin), (.5, .12, sand(r, .8, 600, 1900, swell(.8, .35, 1, 1.7))), (.72, 1.1, sag), (.5, 1.5, s.ba(r))), r, .2, .5)


class scarab:
    """A shell you could drum on. Enamel over gold: hard, bright and hollow, with a file-on-comb chirr and wings that whirr
    under it. The sun he pushes has weight, and turns over as it comes."""

    def shell(s, r, f=520, ring=.12): return norm(mix((0, 1, modal(r, 'bronze', f, ring, .2)), (0, .9, modal(r, 'wood', f * .72, .05, .4)), (0, .35, lp(modal(r, 'glass', f * 2.2, ring * .5, 0), 4500))))

    def chirr(s, r, d, rate=95, f=1150):        # a leg drawn over ridges, stroke and return
        x = ticks(r, d, np.broadcast_to(np.asarray(rate, float), n_(d)), .12)
        return level(fit(hollow(lp(x, 5000), (f, f * 1.62, f * .55), .0035, .05), d) * (.35 + .65 * np.abs(np.sin(PI2 * 7.5 * t_(d) + .6))))

    def whirr(s, r, d, hz=62):      # wing cases open: a loose, leathery flutter
        x = tremble(pink(r, d) + .4 * swarm(r, d, 3, 85, 110, .5), hz, .95, r, .25)
        return norm(hollow(x, (430, 760, 1300), .004, .5) * swell(d, .3, 1, 1.4))

    def feet(s, r, d, n, shape=lambda u: 1 - u): return norm(scatter(r, d, n, lambda q: mix(modal(q, 'bone', q.uniform(900, 1900), .012, .2), (.018, .6, modal(q, 'bone', q.uniform(900, 1900), .012, .2))), shape))

    def roll(s, r, d, turns):       # a heavy ball: each turn has the same lump in it
        ph = np.cumsum(np.broadcast_to(turns, n_(d))) / SR
        x = bp(pink(r, d), 200, 900, 1) + .8 * bp(noise(r, d), 700, 1500, 1) * np.abs(slow(r, d, 60))
        return norm(x * (.3 + .7 * np.clip(np.sin(PI2 * ph), 0, 1) ** 2 + .4 * np.clip(np.sin(PI2 * ph + 2.2), 0, 1) ** 6))

    def strike(s, r, v):
        if v:       # the horn, from below: a rising scrape along enamel, and the cases clap shut
            lift = norm(hollow(lp(slips(r, .16, curve(.16, (0, 130), (1, 330)), .2), 4500), (620, 1080, 1750), .008, .05) * env(.16, .003, .05, 1.2))
            return mix((0, .9, s.shell(r, 640, .08)), (0, .5, thump(r, 125, .1, 1.8, .6, 1400)), (0, .7, lift), (.13, .9, s.shell(r, 430, .14)), (.17, .55, s.chirr(r, .22, 150, 1300) * env(.22, .02, .05, 1.5)))
        return mix((0, 1.2, s.shell(r, 455, .13)), (0, .6, thump(r, 105, .13, 2, .6, 1400)), (.035, .5, s.shell(r, 690, .06)), (.03, .5, s.whirr(r, .28, 58)), (.07, .8, s.chirr(r, .3, 105) * env(.3, .02, .1, 1.4)))

    def hit(s, r, v):       # it glances off
        skid = norm(reed(noise(r, .14), curve(.14, (0, 1200), (1, 2500 - 500 * v)), 3) * env(.14, .002, .01, 2))
        return mix((0, 1.2, s.shell(r, 800 + 190 * v, .1)), (.004, .35, skid), (.05 + .02 * v, .45, s.shell(r, 1150 - 100 * v, .05)), (.05, .75, s.chirr(r, .22, 150 - 35 * v, 1300 - 250 * v) * env(.22, .01, .06, 1.5)))

    def cast(s, r):
        L = .66
        ball = s.roll(r, L + .02, curve(L + .02, (0, 2.5), (.5, 6), (1, 17))) * np.linspace(.12, 1, n_(L + .02)) ** 1.3
        crush = mix((0, .95, thump(r, 66, .4, 2.4, .9, 1500)), (0, 1.1, s.shell(r, 330, .4)), (.0, .7, crack(r, 900, .08, .8)), (.03, .7, modal(r, 'stone', 380, .1)), (.075, .5, modal(r, 'stone', 510, .08)))
        on_ = s.roll(r, .85, curve(.85, (0, 12), (1, 3))) * env(.85, .02, .1, 1.5)
        sizzle = norm(scatter(r, 1.1, 60, lambda q: grain(q, 900, 2800, .02), lambda u: (1 - u) ** 1.3))
        return hall(mix((0, 1.1, ball), (0, .5, s.feet(r, L, 22, lambda u: .3 + .7 * u)), (.05, .4, s.chirr(r, .5, curve(.5, (0, 60), (1, 135))) * swell(.5, .9)), (L, 1.8, crush), (L + .02, .55, fire_puff(r, .9, 380, 1300)),
                        (L + .1, .5, on_), (L + .1, .25, sizzle), (L + .3, .5, s.whirr(r, .5, curve(.5, (0, 70), (1, 40))))), r, .2, .4)

    def death(s, r):
        fail = s.whirr(r, .55, curve(.55, (0, 78), (.6, 48), (1, 17)))
        d = .62; g = curve(d, (0, 1), (1, .53))      # the sun goes down: a gong whose note sinks with it
        gong = sum(a * np.sin(PI2 * np.cumsum(330 * k * g * (1 + .004 * slow(r, d, 8))) / SR + k) * np.exp(-t_(d) * b) for k, a, b in ((1, 1, 1.5), (1.47, .7, 2.5), (2.09, .55, 3.5), (2.56, .4, 5), (3.4, .3, 7))) * env(d, .03, .3, 1.2)
        rock = mix(*[(t, g_, s.shell(r, 400 + 14 * i, .07)) for i, (t, g_) in enumerate(((0, 1.2), (.13, .6), (.22, .45), (.29, .33), (.34, .24), (.375, .16)))])   # on his back, rocking to rest
        small = scatter(r, 1.25, 85, lambda q: modal(q, 'bone', q.uniform(1000, 2300), .01, .15), lambda u: np.sin(np.pi * min(1, .08 + u * .95)) ** 1.1)
        return hall(mix((0, .9, s.shell(r, 560, .16)), (0, 1.1, fail), (.04, .6, s.chirr(r, .4, curve(.4, (0, 170), (1, 45)), 1000) * env(.4, .01, .15, 1.4)), (.1, .5, norm(gong)), (.62, 1.2, rock), (.62, .9, thump(r, 80, .26, 2, .6, 900)),
                        (.5, .5, norm(small))), r, .2, .4)


class sobek:
    """The river with teeth. Enormous and unhurried: jaws that shut like a boat's hull, a bellow so low the water dances on
    his back, and always the Nile around him."""

    def clop(s, r, f=300, g=1.35):        # bone, but with a long hollow mouth behind it
        x = mix((0, 1, modal(r, 'wood', f, .1, .5)), (0, .8, modal(r, 'bone', f * 1.9, .05, .3)), (0, .75, thump(r, 78, .2, 2.2, .9, 1400)))
        return norm(mix(norm(x), (.004, .5 * g, norm(hollow(noise(r, .12) * env(.12, .002, 0, 4), (f * 1.1, f * 2.3), .02, 0)))))

    def bellow(s, r, d, f=58, deep=1.):      # the note is felt; what is heard is throat, and drops leaping off his back
        x = voice(r, d, curve(d, (0, f * .8), (.3, f * 1.2), (1, f * .8)), (('u', 0), ('o', .35), ('u', 1)), 1.45, .6, .4, .2, .85, curve(d, (0, 17), (.4, 24), (1, 13)), .95)
        return drive(hollow(x, (290, 470, 820), .012, .5) * .9, 1.6) * env(d, .04, d * .3, 1.4)

    def dance(s, r, d, n): return norm(scatter(r, d, n, lambda q: mix(bubble(q, q.uniform(700, 1700), .025), (0, .3, grain(q, 1200, 2600, .012))), lambda u: np.sin(np.pi * u) ** .6))

    def roll(s, r, d, hz, f=1100):      # over and over in the shallows
        x = lp(pink(r, d) + .4 * noise(r, d), 5000); t = t_(d); w = .5 + .5 * np.sin(PI2 * hz * t - .6)
        return norm(sweep(x, 260 + f * w ** 1.4, 1., 'lp') * (.25 + .75 * w) * env(d, .01, d * .35, 1.4))

    def strike(s, r, v):
        return mix((0, 1.5, s.clop(r, 285 + 45 * v)), (.0, .45, splash(r, .22, 1500, 6)), (.04, .7, s.roll(r, .5 - .06 * v, 5.5 + 2 * v)), (.06, .65, s.bellow(r, .4, 66 + 10 * v)), (.12, .3, s.dance(r, .35, 9)))

    def hit(s, r, v):       # a plank struck, a snort of spray
        snort = norm(reed(noise(r, .2), curve(.2, (0, 700 + 150 * v), (.2, 1100), (1, 480)), 1.1) * swell(.2, .16, 1, 1.9)) * (1 + .5 * slow(r, .2, 50))
        return mix((0, 1.6, modal(r, 'wood', 330 + 75 * v, .08, .4)), (0, .9, slap(r, .07, 620, .5)), (.03, .5, snort), (.03, .42, hp(s.bellow(r, .28, 84 - 12 * v), 220)), (.07, .4, s.dance(r, .26, 7 + 2 * v)))

    def cast(s, r):
        L = .55
        rise = norm(sweep(pink(r, L), curve(L, (0, 200), (1, 1200)), 1, 'lp') * np.linspace(.08, 1, n_(L)) ** 1.8)
        shut = mix((0, 1.6, s.clop(r, 235)), (.012, .9, s.clop(r, 320)), (.0, 1., splash(r, .8, 2100, 26)))
        under = sweep(s.bellow(r, .85, 62), curve(.85, (0, 2200), (.5, 900), (1, 260)), .8, 'lp')
        return hall(mix((0, .8, rise), (0, .55, bubbles(r, L, 24, 220, 700, lambda u: .2 + .8 * u)), (.04, .75, s.bellow(r, L, 54) * np.linspace(.3, 1, n_(L))), (.1, .3, s.dance(r, .45, 14)), (L, 1.8, shut),
                        (L + .16, 1.2, under), (L + .34, .7, s.roll(r, 1.05, curve(1.05, (0, 4.5), (1, 2.2)), 800)), (L + .55, .6, bubbles(r, .9, 26, 200, 620))), r, .22, .45, 3000)

    def death(s, r):
        last = s.bellow(r, .62, 74)
        flood = wash(r, 1.5, 300, 1500, 260, .3)
        d = 1.0; sink = sweep(s.bellow(r, d, 50), curve(d, (0, 1200), (1, 240)), .9, 'lp')
        lotus = mix(*[(.24 + i * .1 + r.uniform(0, .03), .5, mix(bubble(r, 620 * k, .09), (.02, .35, lp(modal(r, 'glass', 620 * k, .22, 0), 2200)))) for i, k in enumerate((1, 1.125, 1.5, 1.335, 1.68))])     # opening one by one
        return hall(mix((0, 1.35, last), (0, .35, s.dance(r, .6, 18)), (.02, .95, flood), (.2, .7, lotus), (.69, 1.4, thump(r, 58, .5, 2, .7, 800)), (.69, .9, splash(r, .75, 1300, 20)), (.7, 1., sink),
                        (1.0, .7, norm(scatter(r, .95, 30, lambda q: bubble(q, np.exp(q.uniform(np.log(200), np.log(560)))), lambda u: (1 - u) ** .8)))), r, .3, .7, 2600)


class sphinx:
    """Sandstone, not marble: every blow is dull and sheds grains. A lioness breathes inside it, and a voice, neither man nor
    woman, that only asks. The answer is a seal pressed over your mouth."""

    def block(s, r, f=250):     # laid, not dropped: soft stone, all face and no ring
        x = mix((0, 1, modal(r, 'stone', f, .05, .1, .05)), (.007, .6, modal(r, 'stone', f * 1.45, .035, .1, .05)), (0, 1, thump(r, 88, .17, 1.8, .9, 700)))
        return norm(mix(norm(lp(x, 1900)), (.008, .6, sand(r, .14, 400, 1500, env(.14, .003, .01, 2.5)))))

    def purr(s, r, d, f=88, hz=25):
        return voice(r, d, f, (('m', 0), ('o', .4), ('m', 1)), 1.25, .55, .3, .55, .85, hz, 1.2) * swell(d, .3, 1, 1.4)

    def ask(s, r, d, *f):       # two throats an octave apart, saying the same thing
        c = curve(d, *f); m = (('o', 0), ('e', .22), ('a', .4), ('u', .62), ('i', .85), ('u', 1))
        return .75 * voice(r, d, c, m, 1.1, .15, .1, .22, .08, 30, 1.25, .012) + .5 * voice(r, d, c * 2.01, m, .95, .1, 0, .35, 0, 30, 1.5, .012)

    def strike(s, r, v):
        if v:       # claws first, dragged down the stone, and then the weight
            claws = mix(*[(i * .014, 1 - .12 * i, rip(r, .13, 1250 - 110 * i, 620, 70)) for i in range(4)])
            return mix((0, 1.1, lp(claws, 2400)), (0, .8, lp(modal(r, 'stone', 560, .04, .3), 2200)), (.085, 1.1, s.block(r, 270)), (.1, .5, sand(r, .4, 800, 2100, swell(.4, .2, 1, 1.4))), (.05, .7, s.purr(r, .3, 140, 36)))
        return mix((0, 1.2, hp(s.block(r, 275), 170)), (0, .6, lp(modal(r, 'stone', 410, .06, .3), 2400)), (.055, .6, hp(s.block(r, 390), 200)), (.03, .5, sand(r, .34, 700, 2100, env(.34, .015, .02, 2.2))), (.04, .75, s.purr(r, .34, 108, 30)))

    def hit(s, r, v):       # a chisel in soft stone, and a trickle
        tap = mix((0, 1, lp(modal(r, 'stone', 520 + 120 * v, .04, .3), 2400)), (.05 + .015 * v, .3, lp(modal(r, 'stone', 760, .03, .2), 2400)))
        run = sand(r, .4, 800, 2500, swell(.4, .25, 1, 1.4))
        return mix((0, 1.2, tap), (0, .4, thump(r, 120, .08, 1.6, .7, 900)), (.03, .4, run), (.03, .5, s.purr(r, .22, 135 - 20 * v, 34)))

    def cast(s, r):
        L = .6
        q = s.ask(r, L + .01, (0, 165), (.18, 196), (.36, 185), (.55, 220), (.78, 247), (1, 392))
        q = q * curve(L + .01, (0, .15), (.1, .8), (.17, .35), (.25, .9), (.33, .4), (.42, 1), (.5, .45), (.6, 1), (.68, .5), (.8, 1), (1, 1.15))      # syllables, and the voice lifts at the end of the question
        seal = mix((0, 1.6, s.block(r, 215)), (0, .8, modal(r, 'stone', 320, .12, .3)), (.02, .6, lp(modal(r, 'bronze', 262, .5, .05), 1600)))
        gag = lp(voice(r, .75, curve(.75, (0, 210), (.2, 240), (.45, 200), (1, 175)), (('m', 0), ('m', 1)), 1., .2, 0, .15, .2, 14, 1.5) * tremble(np.ones(n_(.75)), 4.6, .8) * env(.75, .03, .3, 1.4), 900)
        writing = scatter(r, .55, 12, lambda q_: lp(modal(q_, 'stone', q_.uniform(520, 980), .02, .4), 2600), lambda u: .3 + .7 * u)
        return hall(mix((0, 1.05, q), (0, .35, writing), (L, 1.9, seal), (L + .1, .9, gag), (L + .05, .35, sand(r, 1.1, 600, 1900)), (L + .5, .5, s.purr(r, .8, 78, 22))), r, .34, .9, 2800)

    def death(s, r):
        d = 1.6
        sigh = s.ask(r, 1., (0, 196), (.2, 220), (.5, 175), (1, 98)) * env(1., .08, .3, 1.5)
        run = sand(r, d, 500, 2100, curve(d, (0, 0), (.13, .1), (.35, .6), (.55, 1), (.75, .5), (1, 0)))
        settle = mix((.46, .5, s.block(r, 330)), (.6, .65, s.block(r, 270)), (.72, .55, s.block(r, 300)), (.92, 1.5, s.block(r, 190)), (.95, .9, thump(r, 62, .4, 1.7, .5, 600)), (1.1, .35, s.block(r, 350)))
        desert = level(reed(pink(r, 1.6), curve(1.6, (0, 380), (.45, 760), (.7, 540), (1, 330)) * (1 + .1 * slow(r, 1.6, 3)), 3.2)) * swell(1.6, .7, 1.5, 1.2)
        return hall(mix((0, .55, s.purr(r, .5, 92, 24)), (.02, 1.0, sigh), (.1, .85, run), (0, 1.1, settle), (.45, .8, desert)), r, .3, .9, 2600)


# ------------------------------------------------------------ the north
class banshee:
    """She does not scream: she keens. A woman's voice over an empty glen that climbs, breaks and sobs its way down, with a
    second one a little behind it. All air and grief; she has nothing to knock with."""

    def keen(s, r, d, *f, sob=5.2, size=.9):
        t = t_(d); wob = 1 + .022 * np.sin(PI2 * np.cumsum(sob * (1 + .25 * slow(r, d, 4))) / SR) * np.clip(t / (.35 * d), 0, 1)
        c = curve(d, *f) * wob; m = (('u', 0), ('o', .2), ('a', .45), ('o', .7), ('u', 1))
        a = voice(r, d, c, m, size, .1, 0, .3, 0, 30, 1.75, .014)
        b = voice(r, d, np.roll(c, n_(.035)) * 1.009, m, size * 1.08, .05, 0, .55, 0, 30, 1.9, .02)       # herself, a moment ago
        b[:n_(.035)] = 0
        return lp(a + .5 * b, 2700)

    def air(s, r, d, lo=380, hi=1100): return level(reed(pink(r, d), lo + (hi - lo) * np.clip(.5 + .5 * slow(r, d, 5), 0, 1), 3.5))

    def shroud(s, r, d=.24): return norm(tremble(sweep(pink(r, d), curve(d, (0, 420), (.4, 900), (1, 350)), 1) * swell(d, .3, 1, 1.5), 16, .6, r, .6))

    def strike(s, r, v):
        d = .44; gust = level(reed(pink(r, .2), curve(.2, (0, 1500), (1, 520)), 2)) * env(.2, .002, .02, 2)
        if v: x = mix((0, 1, s.keen(r, .17, (0, 700), (.3, 830), (1, 640)) * env(.17, .005, .05, 1.4)), (.155, .85, s.keen(r, .3, (0, 760), (.2, 690), (1, 392), sob=8) * env(.3, .02, .05, 1.6)))       # two sobs
        else: x = s.keen(r, d, (0, 640), (.12, 590), (.45, 494), (1, 415)) * env(d, .005, .03, 2)
        return hall(mix((0, 1, x), (0, .9, gust), (.02, .35, s.shroud(r))), r, .14, .3, 2500)

    def hit(s, r, v):       # the breath goes out of her, or is caught
        if v:
            catch = level(reed(noise(r, .1), curve(.1, (0, 600), (1, 1500)), 2)) * swell(.1, .5, .7, 1.2)
            return mix((0, 1.1, catch), (.05, .9, s.keen(r, .13, (0, 560), (.5, 740), (1, 690)) * env(.13, .006, .03, 1.5)), (.19, .5, s.keen(r, .16, (0, 620), (1, 470)) * env(.16, .01, .03, 1.5)), (0, .5, s.shroud(r, .2)))
        gust = level(reed(noise(r, .15), curve(.15, (0, 1300), (1, 560)), 1.8)) * env(.15, .002, .02, 2)
        return mix((0, 1.1, gust), (0, .5, s.shroud(r, .22)), (0, 1, s.keen(r, .28, (0, 800), (.3, 640), (1, 370), sob=9) * env(.28, .004, .02, 1.9)))

    def cast(s, r):
        L = .56
        breath_in = level(reed(noise(r, L), curve(L, (0, 420), (1, 1250)), 2.2)) * np.linspace(.02, 1, n_(L)) ** 1.7
        hum = s.keen(r, L, (0, 294), (.5, 311), (1, 440)) * swell(L, .85, 1.3, 1)
        # one long line, broken where the breath fails: the cry, the turn, three sobs, and what is left
        line = mix((0, 1.35, s.keen(r, .47, (0, 740), (.08, 930), (.42, 760), (.6, 850), (1, 500)) * env(.47, .005, .05, 1.2)),
                   (.5, .85, s.keen(r, .32, (0, 466), (.3, 784), (1, 440), sob=6.5) * env(.32, .03, .1, 1.2)), (.83, .65, s.keen(r, .2, (0, 494), (.35, 698), (1, 415)) * env(.2, .02, .04, 1.5)),
                   (1.02, .5, s.keen(r, .18, (0, 440), (.35, 622), (1, 370)) * env(.18, .02, .04, 1.5)), (1.19, .42, s.keen(r, .34, (0, 466), (.25, 523), (1, 311), sob=4) * env(.34, .03, .06, 1.5)))
        low = s.keen(r, 1.3, (0, 392), (.12, 523), (.4, 440), (1, 262), sob=4.3, size=1.) * env(1.3, .1, .2, 1.7)
        gust = level(reed(pink(r, .5), curve(.5, (0, 1500), (1, 480)), 1.8)) * env(.5, .003, .04, 2)
        return hall(mix((0, .55, breath_in), (0, .5, hum), (L, 1.1, line), (L + .04, .16, low), (L, 1.9, gust), (L + .1, .2, s.air(r, 1.3) * swell(1.3, .3))), r, .17, .9, 2200)

    def death(s, r):
        fall = mix((0, 1.2, s.keen(r, .36, (0, 590), (.2, 900), (.6, 760), (1, 494)) * env(.36, .008, .12, 1.3)), (.37, .9, s.keen(r, .28, (0, 494), (.3, 740), (1, 392), sob=7) * env(.28, .02, .06, 1.4)),
                   (.67, .75, s.keen(r, .55, (0, 494), (.15, 554), (1, 208), sob=4.5) * env(.55, .03, .1, 1.4)))
        far = [(t, g, lp(s.keen(r, .5, (0, f), (.25, f * 1.25), (1, f * .72)), 1500) * swell(.5, .25, 1, 1.5)) for t, g, f in ((.95, .4, 494), (1.25, .28, 415), (1.52, .2, 370))]       # the glen answers
        cloak = mix(*[(t, g, s.shroud(r, .3)) for t, g in ((.3, .6), (.47, .7), (.64, .5))])
        return hall(mix((0, 1.1, fall), *far, (0, .6, cloak), (.4, .3, s.air(r, 1.5, 300, 850) * swell(1.5, .4, 1, 1.5))), r, .17, 1., 2200)


class draugr:
    """Dead, but heavy as an ox. Rust, frozen turf and a voice that has been under a hill: a slow croak, one knock at a time.
    Where the mummy is dry and soft, this is cold, iron and full of ice."""

    def croak(s, r, d, a=34, b=22, f=(420, 330)):        # vocal fry: you can count it
        x = lp(slips(r, d, curve(d, (0, a), (1, b)), .18), 2600) + .012 * noise(r, d)
        y = sweep(x, curve(d, (0, f[0]), (.3, f[0] * 1.35), (1, f[1])), 5) + .7 * sweep(x, curve(d, (0, f[0] * 2.5), (1, f[1] * 2.7)), 7) + .3 * sweep(x, 2150., 7)
        air = level(reed(noise(r, d), curve(d, (0, 700), (1, 480)), 1.6))
        return level(norm(y) + .3 * air) * env(d, .02, d * .35, 1.4)

    def ice(s, r, d, n, shape=lambda u: 1 - u): return norm(scatter(r, d, n, lambda q: mix(crack(q, q.uniform(1100, 2700), .015), (0, .7, lp(modal(q, 'glass', q.uniform(520, 1300), .035, 0, .08), 3500))), shape))

    def axe(s, r, f=400): return norm(mix((0, 1, lp(modal(r, 'blade', f, .11, .5, .05), 3000)), (0, .8, modal(r, 'bone', f * .85, .05, .4)), (0, .9, thump(r, 82, .2, 2, .9, 1100))))

    def board(s, r, f=190):      # a limewood shield, rotten at the rim, with an iron boss
        return norm(mix((0, 1, modal(r, 'wood', f * 1.7, .08, .4)), (0, .7, modal(r, 'wood', f * 2.6, .05, .2)), (.006, .6, lp(modal(r, 'bronze', f * 2.9, .09, .2), 2400)), (0, .8, thump(r, 92, .16, 1.9, .8, 900))))

    def strike(s, r, v):        # the axe; or the shield, and a grunt
        if v: return mix((0, 1.5, s.board(r)), (.075, .7, s.board(r, 235)), (.02, .55, mail(r, .2, 14)), (.11, 1., s.croak(r, .27, 62, 24, (560, 330))))
        return mix((0, 1.5, s.axe(r, 390)), (.045, .6, lp(modal(r, 'blade', 520, .13, .1), 2600)), (.01, .4, mail(r, .28, 16)), (.05, .85, s.croak(r, .4, 38, 24)), (.03, .4, s.ice(r, .25, 7)))

    def hit(s, r, v):       # rings burst off the shirt; or he cracks, being frozen through
        if v: return mix((0, 1.1, crack(r, 1000, .05, 1)), (0, .9, modal(r, 'glass', 540, .07, .2)), (.03, .7, s.ice(r, .3, 12)), (0, .5, thump(r, 105, .1, 1.7, .6, 900)), (.07, .75, s.croak(r, .2, 30, 48, (380, 520))))
        return mix((0, 1.1, mail(r, .24, 26, lambda u: (1 - u) ** 2)), (0, .8, thump(r, 98, .12, 1.8, .7, 900)), (0, .5, modal(r, 'bone', 380 + 90 * v, .04, .3)), (.04, .8, s.croak(r, .26, 55 - 14 * v, 30, (520 - 80 * v, 380))))

    def cast(s, r):
        L = .5; d = 1.05
        creep = s.ice(r, L, 34, lambda u: .1 + .9 * u ** 1.5)
        grip = mix((0, 1.2, thump(r, 78, .28, 2.2, .8, 1000)), (0, 1.1, crack(r, 1150, .07, 1)), (.012, .8, modal(r, 'glass', 420, .1, .2)), (.03, .7, modal(r, 'bone', 300, .07)), (.0, .5, mail(r, .2, 16)))
        x = lp(slips(r, d, curve(d, (0, 18), (1, 52)), .2), 2600) + .05 * noise(r, d)       # the breath runs backwards: it is taking yours
        drain = level(sweep(x, curve(d, (0, 330), (1, 900)), 3) + .6 * sweep(x, curve(d, (0, 900), (1, 1900)), 4)) * swell(d, .82, 1.1, 1)
        return hall(mix((0, .75, creep), (0, .6, s.croak(r, L, 20, 38)), (L, 1.8, grip), (L + .09, 1.15, drain), (L + .35, .45, heart(r, 66, .1)), (L + .68, .3, heart(r, 58, .1)), (L + 1.08, .8, s.croak(r, .38, 30, 20, (360, 280)))), r, .26, .6, 2600)

    def death(s, r):
        sigh = s.croak(r, .95, 44, 9, (470, 270))
        crash = mix((0, 1.2, thump(r, 62, .4, 2.1, .9, 1000)), (0, 1., mail(r, .5, 60, lambda u: (1 - u) ** 1.6)), (.015, .6, s.axe(r, 330)), (.09, .5, thump(r, 80, .2, 1.8, .7, 900)))
        helm = mix(*[(t, g, lp(mix(modal(r, 'bronze', 455 + 9 * i, .16, .2), (0, .5, modal(r, 'bone', 610, .03))), 2600)) for i, (t, g) in enumerate(((0, .9), (.17, .7), (.3, .55), (.4, .45), (.475, .36), (.53, .28), (.57, .2)))])
        return hall(mix((0, 1.05, sigh), (.05, .5, mail(r, .3, 14, lambda u: u)), (.38, 1.6, crash), (.55, .7, helm), (.42, .6, s.ice(r, 1.1, 30, lambda u: (1 - u) ** 1.3)), (.6, .3, sand(r, .8, 300, 1100))), r, .24, .45, 2800)


class fenrir:
    """A wolf the size of a hall, and the chain. The jackal is thin and high; this has a chest you could stand up in. The howl
    starts where others end, and iron drags after everything he does."""

    def snarl(s, r, d, f=95, top=1.5, rough=.75):
        x = voice(r, d, curve(d, (0, f), (.18, f * top), (.55, f * top * .85), (1, f * .8)), (('i', 0), ('a', .22), ('a', .5), ('o', 1)), 1.4, rough, .55, .15, .6, 28, 1.)
        return lp(drive(x, 1.6), 3000) * env(d, .012, d * .25, 1.5)

    def howl(s, r, d, f=235, end=.55):
        c = curve(d, (0, f * .6), (.14, f), (.24, f * 1.3), (.6, f * 1.24), (.8, f), (1, f * end))
        m = (('u', 0), ('o', .3), ('o', .6), ('u', 1))
        return (voice(r, d, c, m, 1.25, .3, .3, .16, .2, 19, 1.2, .015) + .35 * voice(r, d, c * 1.5, m, 1.15, .2, 0, .3, 0, 30, 1.6)) * env(d, .06, d * .4, 1.4)

    def bite(s, r, f=360): return norm(mix((0, 1, modal(r, 'bone', f, .05, .5)), (.008, .8, modal(r, 'bone', f * 1.35, .04, .4)), (0, 1, thump(r, 78, .22, 2.2, .8, 1100)), (.01, .7, rip(r, .14, 1300, 420, 85))))

    def strike(s, r, v):
        return mix((0, 1.5, s.bite(r, 330 + 60 * v)), (.025, .95, s.snarl(r, .4 - .08 * v, 98 + 28 * v)), (.06, .8, chain(r, .36, 8 + 2 * v)))

    def hit(s, r, v):
        collar = mix((0, 1, link(r, 420 + 90 * v)), (.0, .6, lp(modal(r, 'bronze', 505 + 80 * v, .12, .2), 2600)), (.035, .6, link(r, 560)), (.08, .45, link(r, 470)))
        yelp = canine(r, .15, curve(.15, (0, 330), (.25, 560 - 90 * v), (1, 250)), env(.15, .006, .03, 1.5), 1.15, .35, .15, (('o', 0), ('a', .3), ('u', 1)))
        if v: return mix((0, 1.2, collar), (0, .5, thump(r, 95, .1, 1.7, .6, 800)), (.03, .9, s.snarl(r, .27, 88, 1.25, .8) * tremble(np.ones(n_(.27)), 24, .7)), (.13, .4, chain(r, .15, 4, 430, 760)))
        return mix((0, 1.1, collar), (0, .5, thump(r, 95, .1, 1.7, .6, 800)), (.012, 1.1, yelp), (.16, .5, s.snarl(r, .14, 105, 1.2)))

    def cast(s, r):
        L = .5
        pull = norm(hollow(lp(slips(r, L, curve(L, (0, 16), (1, 75)), .35), 4000), (410, 690, 1240), .012, .1)) * np.linspace(.15, 1, n_(L)) ** 1.2
        grr = voice(r, L, curve(L, (0, 62), (1, 112)), (('m', 0), ('i', .5), ('e', 1)), 1.5, .85, .6, .2, .85, curve(L, (0, 21), (1, 34)), 1.) * np.linspace(.15, 1, n_(L))
        snap = mix((0, 1.4, link(r, 330)), (0, 1, modal(r, 'bronze', 240, .3, .3)), (0, .9, crack(r, 1300, .06, .9)), (.0, .9, thump(r, 74, .3, 2.4, .8, 1200)), (.03, .8, chain(r, .5, 16, 360, 900, lambda u: (1 - u) ** 1.7)))
        return hall(mix((0, .8, pull), (0, .7, chain(r, L, 9, 400, 800, lambda u: .3 + .7 * u)), (0, .85, grr), (L, 1.7, snap), (L + .04, 1.3, s.snarl(r, .5, 125, 1.75)), (L + .38, 1.05, s.howl(r, 1.2, 262, .7))), r, .3, .8, 3000)

    def death(s, r):
        cry = s.howl(r, .85, 330, .3)
        breath_ = voice(r, .7, curve(.7, (0, 70), (1, 44)), (('o', 0), ('u', 1)), 1.6, .8, .4, .75, .6, curve(.7, (0, 20), (1, 8))) * swell(.7, .25, 1, 1.6)
        body_ = mix((0, 1.1, thump(r, 60, .4, 2.2, .9, 1200)), (.13, .6, thump(r, 74, .24, 1.8, .8, 900)), (.0, .5, rustle(r, .35, 16, 300, 1100, big=.07)))
        links = mix(*[(t, g, mix(link(r, f), (.02, .5, link(r, f * 1.2)))) for t, g, f in ((0, 1, 360), (.045, .8, 430), (.1, .9, 390), (.17, .7, 480), (.23, .75, 410), (.32, .6, 450), (.4, .5, 380), (.53, .45, 500), (.7, .35, 420), (.93, .25, 370))])
        return hall(mix((.0, 1.6, cry), (0, .7, link(r, 380)), (.12, .5, chain(r, .4, 6)), (.5, .85, body_), (.5, 1.7, links), (1.0, .4, breath_)), r, .28, .8, 2600)


class sleipnir:
    """Eight hooves, so never a clop: a ripple, two horses' gallop in one. A stallion's whinny shaken from the chest, breath in
    big nostrils, silver rings in the mane. He goes down among his own feet, and then you hear him still, on the road to Hel."""

    def run(s, r, d, stride, g=lambda u: 1., f=430, far=0.):
        """Two four-beat gallops, one half a stride behind the other. stride in seconds, a number or (first, last)."""
        a, b = stride if isinstance(stride, tuple) else (stride, stride); o = []; t = 0.
        while t < d:
            T = a + (b - a) * t / d
            for i, k in enumerate((0, .1, .19, .3, .5, .59, .7, .8)):
                w = t + k * T + r.uniform(-.006, .006)
                if 0 <= w < d: o.append((w, g(w / d) * (1, .7, .8, .95, .75, .6, .85, .65)[i], hoof(r, f * (1, 1.12, .92, 1.2, 1.05, .88, 1.16, .97)[i], .25, .55)))
            t += T
        x = mix(*o); return lp(x, 4500 - 3300 * far)

    def whinny(s, r, d, top=880, end=.4, shake=11.5):
        t = t_(d); q = np.sin(PI2 * np.cumsum(curve(d, (0, shake * 1.15), (1, shake * .75)) * (1 + .15 * slow(r, d, 6))) / SR); w = curve(d, (0, .1), (.2, 1), (1, 1))
        f = curve(d, (0, top * .55), (.12, top), (.4, top * .88), (1, top * end)) * (1 + .09 * q * w)
        x = voice(r, d, f, (('i', 0), ('e', .2), ('a', .55), ('o', 1)), 1.15, .38, .3, .18, .1, 40, 1.25)
        return lp(x * (1 - .55 * w * (.5 - .5 * q)), 3200) * env(d, .02, d * .35, 1.4)

    def blow(s, r, d=.3):       # lips and nostrils
        x = level(reed(pink(r, d) + .4 * noise(r, d), curve(d, (0, 520), (.2, 900), (1, 420)), 1.1))
        return norm(tremble(x, curve(d, (0, 34), (1, 19)), .85, r, .5) * swell(d, .18, 1, 1.5))

    def rings(s, r, d, n, shape=lambda u: 1 - u): return norm(scatter(r, d, n, lambda q: lp(modal(q, 'bell', q.choice((1175, 1320, 1568, 1760)), .12, .05, .015), 4000), shape))

    def strike(s, r, v):       # both forefeet, both pairs of them
        kick = mix(*[(t, g, hoof(r, f * (1 + .12 * v), .4, .9)) for t, g, f in ((0, 1.2, 350), (.028 + .012 * v, .9, 430), (.085, 1.05, 380), (.118 + .015 * v, .8, 470))])
        return mix((0, 1.5, kick), (.03, .5, s.blow(r, .26)) if v else (.04, 1.3, s.whinny(r, .32, 640, .6)), (.03, .25, s.rings(r, .3, 5)))

    def hit(s, r, v):
        squeal = s.whinny(r, .26, 760 - 170 * v, .6, 14)
        return mix((0, .8, slap(r, .06, 640, 0)), (0, .5, thump(r, 110, .1, 1.7, .5, 900)), (.02, .95, squeal), (.02, .4, s.rings(r, .22, 5)), (.13, .5, hoof(r, 400 + 60 * v)), (.175, .4, hoof(r, 470)))

    def cast(s, r):
        L = .6
        come = s.run(r, L, (.36, .24), lambda u: .15 + .85 * u ** 1.4)
        land = mix(*[(t, g, hoof(r, f, .4, 1)) for t, g, f in ((0, 1.3, 330), (.02, 1, 400), (.045, .9, 360), (.07, .8, 450))])
        go = s.run(r, 1.2, (.25, .29), lambda u: (1 - u) ** 1.3)
        gale = whoosh(r, 1.1, 350, 1300, 420, 1.2, .5)
        return hall(mix((0, 1, come), (.12, .25, s.blow(r, .28)), (.2, .2, gale), (L, 1.6, land), (L, .7, thump(r, 70, .3, 2.1, .6, 1000)), (L + .015, 2.6, s.whinny(r, .95, 930, .42)), (L + .12, .5, go), (L, .3, s.rings(r, .8, 14))), r, .12, .4)

    def death(s, r):
        stumble = mix(*[(t, g, hoof(r, f, .3, .7)) for t, g, f in ((0, .8, 420), (.05, .7, 500), (.13, .9, 380), (.17, .6, 460), (.27, .8, 350), (.36, .7, 430), (.4, .9, 330), (.52, .6, 480), (.6, .4, 400))])
        down = mix((0, 1.3, thump(r, 58, .5, 2.1, .8, 900)), (.03, .6, slap(r, .12, 420, 0)), (.14, .7, thump(r, 74, .25, 1.8, .6, 800)))
        away = s.run(r, 1.05, (.27, .32), lambda u: .9 * (1 - u) ** .8, 400, .85)
        return hall(mix((0, 2.1, s.whinny(r, .8, 900, .3, 10)), (0, .8, stumble), (.45, 1.15, down), (.47, .35, s.rings(r, .6, 12, lambda u: (1 - u) ** 1.5)), (.74, .45, s.blow(r, .4)), (1.0, 1., hp(away, 240))), r, .13, .6, 2600)
