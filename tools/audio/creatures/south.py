"""West and southern Africa. See build.py for what each part is, kit.py for the tools."""
from kit import *
from flying import level, reed, body, ticks, grain, rustle, rip, pluck
from beasts import hollow, slips, scales, slap, splash, gulp, hall, draw_in


# ------------------------------------------------------------ this file's own materials
def gliss(x, bend):
    """Play a sound at a changing speed: bend is a list of (when, speed) points. A string let slack, a thing falling away."""
    n = len(x); s = np.interp(np.linspace(0, 1, n), *zip(*bend)); at = np.cumsum(s)
    return np.interp(at, np.arange(n), x, right=0.)


def cavern(x, r, wet=.24, size=.9, dark=1800):
    """kit's cave without the boom: only what lies above 260 Hz comes back off the walls."""
    y = room(hp(x, 260), r, wet, size, dark)
    return mix(y, x - hp(x, 260))


class anansi:
    """A spider and an old storyteller. Eight quick dry feet, silk that is a harp string when it is tight (the Akan seperewa),
    hornets in a gourd, and a small cracked chuckle. At the end the box of stories is open and they all go out."""

    NOTES = (294, 330, 392, 440, 523, 587, 698, 784)

    def foot(s, r, f=900): return mix((0, 1, modal(r, 'wood', f * r.uniform(.85, 1.2), .014, .25)), (0, .7, grain(r, 700, 2400, .012)))

    def feet(s, r, d, n, shape=lambda u: 1., f=900):
        """Legs in fours: a quick uneven ripple, a breath, another."""
        o = []
        for i in range(n):
            u = (i + .75 * (i % 4) * -.35 + r.uniform(-.12, .12)) / n; u = min(1, max(0, u))
            o.append((u * d, max(.05, shape(u)) * r.uniform(.6, 1), s.foot(r, f * (1.25, 1., 1.12, .85)[i % 4])))
        return norm(mix(*o))

    def thread(s, r, f, ring=.35, bend=((0, 1.05), (.12, 1.), (1, .985)), soft=2200):
        return norm(gliss(pluck(r, f, ring, soft), bend))

    def gourd(s, r, f=360): return mix((0, 1, norm(hollow(noise(r, .09) * env(.09, .0008, .001, 5), (f, f * 1.9, f * 3.1), .02, .3))), (0, .5, modal(r, 'wood', f * 1.45, .05, .2)))

    def hornets(s, r, d, f=230, n=3):
        """Each one comes past the ear by itself, up and then down, wings tearing."""
        o = np.zeros(n_(d))
        for i in range(n):
            c = r.uniform(.12, .55); u = np.linspace(0, 1, n_(d)); near = np.exp(-((u - c) / .16) ** 2)
            hz = f * r.uniform(.85, 1.25) * (1.12 - .24 / (1 + np.exp(-(u - c) * 16))) * (1 + .05 * slow(r, d, 30))
            ph = np.cumsum(hz) / SR; w = np.clip(np.sin(PI2 * ph), 0, 1) ** 1.6 - .3
            o += (w + .35 * noise(r, d) * np.clip(w, 0, 1)) * near * r.uniform(.6, 1)
        return norm(hollow(o, (520, 980, 1700), .004, .6))

    def chuckle(s, r, f=250, n=4, gap=.1):
        o = []; t = 0.
        for i in range(n):
            d = .085 + .02 * (i == n - 1); g = 1 - .16 * i
            x = voice(r, d, curve(d, (0, f * 1.18), (.4, f), (1, f * .74)) * (1 - .05 * i), (('e', 0), ('a', .4), ('u', 1)), .72, .5, .3, .35, .4, 41, 1.35) * env(d, .01, .015, 1.6)
            o.append((t, g, x)); t += gap * (1 + .16 * i) * r.uniform(.9, 1.1)
        return mix(*o)

    def strike(s, r, v):
        return mix((0, 1., s.gourd(r, 350 + 90 * v)), (.004, .45, s.foot(r, 700)), (.012, .85, s.hornets(r, .34 + .05 * v, 215 + 45 * v, 3 + v)), (.05 + .03 * v, .4, s.thread(r, (440, 587)[v], .2)),
                   (.14, .35, s.feet(r, .16, 5)))

    def hit(s, r, v):
        ouch = voice(r, .15, curve(.15, (0, 330 - 50 * v), (.3, 430 - 60 * v), (1, 230)), (('e', 0), ('a', .4), ('e', 1)), .7, .5, .2, .3, .3, 40, 1.3) * env(.15, .008, .02, 1.5)
        bell = modal(r, 'coin', 1050 + 90 * v, .07, .1)
        return mix((0, .8, slap(r, .05, 800, .1)), (0, .9, s.thread(r, (392, 330)[v], .3, ((0, 1.3), (.25, .9), (1, .55)))), (.015, .9, ouch), (.06, .8, s.feet(r, .2, 8 + 2 * v, lambda u: 1 - .6 * u, 820 + 160 * v)), (.12 + .05 * v, .22, bell))

    def cast(s, r):
        L = .55
        spool = hollow(ticks(r, L, curve(L, (0, 45), (.6, 110), (1, 210)), .35), (640, 1150, 1900), .006, .15) * np.linspace(.15, 1, n_(L)) ** 1.3
        climb = mix(*[(.04 + .47 * (i / 7) ** .8, .35 + .06 * i, s.thread(r, s.NOTES[i], .16)) for i in range(7)])
        # the web goes tight all at once: eight strings struck as one hand crosses them, then they shiver
        strum = mix(*[(i * .009, 1 - .05 * i, s.thread(r, f, 1.3, ((0, 1.16), (.05, 1.), (1, .99)), 2600)) for i, f in enumerate((196, 294, 392, 440, 587, 784))])
        strum = tremble(strum, curve(len(strum) / SR, (0, 23), (1, 9)), .45, r, .5)
        cloth = norm(reed(noise(r, .16), curve(.16, (0, 1700), (1, 520)), 1.)) * env(.16, .001, .01, 2.6)
        tale = mix(*[(t, .5, s.thread(r, f, .4)) for t, f in ((0, 587), (.13, 523), (.24, 440), (.42, 392))])
        return hall(mix((0, .8, s.feet(r, L - .02, 20, lambda u: .35 + .65 * u)), (0, .45, spool), (0, .55, climb), (L, 1.5, strum), (L, 1., cloth), (L, .55, thump(r, 130, .12, 1.8, .7, 1300)),
                        (L + .02, .5, s.feet(r, .3, 9, lambda u: 1 - u)), (L + .27, 1.7, s.chuckle(r, 235, 4)), (L + .7, 1., tale)), r, .16, .3)

    def death(s, r):
        haul = norm(hollow(slips(r, .34, curve(.34, (0, 40), (1, 260)), .3), (520, 910, 1500), .012, .1)) * np.linspace(.4, 1, n_(.34))
        cry = voice(r, .32, curve(.32, (0, 260), (.5, 470), (1, 520)), (('o', 0), ('e', .5), ('a', 1)), .7, .55, .2, .35, .3, 36, 1.3) * swell(.32, .55, .8, .9)
        snap = mix((0, 1, crack(r, 1500, .04, .5)), (0, 1.1, s.thread(r, 520, .4, ((0, 1.6), (.2, .8), (1, .3)))))
        box = mix((0, 1, modal(r, 'wood', 310, .1, .4)), (.03, .7, modal(r, 'wood', 390, .07, .2)), (0, .6, thump(r, 120, .1, 1.6, .7, 1100)))
        def tale(q):        # one story leaving: a breath with a syllable's shape in it, and no word
            d = q.uniform(.13, .26); f = q.uniform(210, 420); w = q.permutation(['a', 'e', 'o', 'i', 'u'])
            return voice(q, d, curve(d, (0, f), (.5, f * q.uniform(1.05, 1.3)), (1, f * 1.1)), ((w[0], 0), (w[1], .5), (w[2], 1)), .8, .15, 0, .75, .2, 25, 1.4) * swell(d, .4, 1, 1.2)
        tales = scatter(r, .95, 15, tale, lambda u: .35 + .65 * np.sin(np.pi * u ** .7), .4)
        harp = mix(*[(t, g, s.thread(r, f, .5)) for t, g, f in ((0, .7, 294), (.1, .8, 392), (.19, .8, 440), (.33, .9, 587), (.42, .7, 523), (.6, .7, 698), (.78, .5, 784), (.98, .35, 880))])
        return hall(mix((0, 1.1, haul), (.01, 1.1, cry), (0, .5, s.feet(r, .3, 12)), (.35, 1.3, snap), (.39, 1.3, box), (.46, 1., tales), (.45, .85, harp),
                        (.8, .7, slap(r, .06, 520, .1)), (.81, .6, thump(r, 135, .1, 1.6, .8, 1000)), (.84, .55, s.feet(r, .3, 8, lambda u: (1 - u) ** 1.5, 700))), r, .24, .5)


class buffalo:
    """A sorceress in a buffalo's hide. The outside is a wall of meat, a grunt like a cough, and horns hung with cowries that
    hiss and click like a rattle. Inside it, always, a low clear woman's voice; when the hide falls that is all that is left."""

    def cowries(s, r, d, n, shape=lambda u: 1 - u):
        """Small porcelain shells on a string: hollow little clicks, never one alone."""
        return norm(scatter(r, d, n, lambda q: mix((0, 1, modal(q, 'bone', q.uniform(950, 1750), q.uniform(.012, .028), .2, .06)), (.006, .5, modal(q, 'glass', q.uniform(1300, 1900), .014, .1))), shape))

    def grunt(s, r, d, *f0, mouth=(('u', 0), ('o', .25), ('r', .7), ('u', 1))):
        """Two rough folds and a wet nose: closer to a cough than to a moo."""
        x = voice(r, d, curve(d, *f0), mouth, 1.35, .9, .7, .3, .75, 19, 1.0, .04)
        return norm(drive(x, 3))

    def woman(s, r, d, *f0, vowel=(('u', 0), ('a', .45), ('o', 1)), air=.28):
        t = t_(d); f = curve(d, *f0) * (1 + .013 * np.clip(t / d * 2 - .5, 0, 1) * np.sin(PI2 * 5.3 * t + .7 * slow(r, d, 3)))
        return voice(r, d, f, vowel, .86, .12, 0, air, .05, 20, 1.55, .012)

    def hoof(s, r, f=100): return mix((0, 1, thump(r, f, .11, 1.8, 1, 1500)), (0, .55, norm(bp(noise(r, .05), 380, 1300) * env(.05, .001, .002, 3))), (.018, .35, modal(r, 'wood', 340 * r.uniform(.85, 1.2), .035, .2)))

    def hide(s, r, d=.12): return norm(bp(noise(r, d), 220, 950) * env(d, .001, .006, 3))

    def strike(s, r, v):
        boss = mix((0, 1, modal(r, 'bone', 250 + 45 * v, .07, .3)), (0, .9, s.hide(r)), (.0, .7, thump(r, 95, .17, 2.1, 1, 1300)))
        toss = level(reed(pink(r, .2), curve(.2, (0, 420), (1, 1150)), 1.2)) * env(.2, .02, .02, 1.6)
        return mix((0, 1.4, boss), (.01, .8, toss), (.025, 1.15, s.cowries(r, .36, 20 + 6 * v, lambda u: (1 - u) ** .7)), (.045, .85, s.grunt(r, .2 + .03 * v, (0, 92 + 14 * v), (.25, 138 + 22 * v), (1, 70)) * env(.2 + .03 * v, .012, .03, 1.7)))

    def hit(s, r, v):
        snort = tremble(norm(hollow(noise(r, .2), (330, 720, 1250), .004, .25)), curve(.2, (0, 31), (1, 16)), .8, r, .5) * env(.2, .012, .03, 1.7)
        a = mix((0, 1.1, s.hide(r, .09)), (0, .5, thump(r, 118 - 12 * v, .1, 1.7, 1, 1200)), (.012, .95, s.cowries(r, .26, 14, lambda u: (1 - u) ** .8)))
        voice_ = s.grunt(r, .2, (0, 150), (.3, 120), (1, 82)) * env(.2, .012, .03, 1.6)
        return mix((0, 1, a), (.05, 1. - .55 * v, voice_), (.05, .3 + .6 * v, snort))

    def cast(s, r):
        L = .62
        hum = s.woman(r, .6, (0, 185), (.45, 208), (.8, 277), (1, 311), vowel=(('m', 0), ('u', .4), ('o', .8), ('a', 1)), air=.2) * np.linspace(.35, 1, n_(.6))
        near = [(.2 + .4 * (i / 11) ** .8 + r.uniform(-.012, .012), .2 + .5 * i / 11, s.hoof(r, r.uniform(90, 120))) for i in range(12)]
        away = [(L + .05 + .85 * (i / 19) ** 1.05 + r.uniform(-.018, .018), .8 * (1 - i / 20) ** 1.1, s.hoof(r, r.uniform(88, 125))) for i in range(20)]
        call = s.woman(r, .95, (0, 311), (.12, 415), (.45, 392), (.75, 349), (1, 277), vowel=(('a', 0), ('a', .5), ('o', .8), ('u', 1))) * env(.95, .02, .3, 1.4)
        roar = s.grunt(r, .7, (0, 105), (.2, 160), (.6, 125), (1, 66), mouth=(('o', 0), ('a', .25), ('o', .7), ('u', 1))) * env(.7, .015, .18, 1.5)
        return hall(mix((0, .95, hum), *near, (.15, .4, s.cowries(r, .45, 24, lambda u: .2 + .8 * u)), (L, 1.8, mix(s.hoof(r, 74), (.012, .8, s.hoof(r, 92)), (0, .7, s.hide(r, .16)))),
                        (L, .7, modal(r, 'bone', 240, .1, .3)), (L + .01, 1.05, roar), (L + .03, 1.15, call), *away, (L + .02, .7, s.cowries(r, .9, 44, lambda u: (1 - u) ** 1.3))), r, .2, .4)

    def death(s, r):
        last = s.grunt(r, .5, (0, 140), (.2, 172), (.6, 110), (1, 58), mouth=(('o', 0), ('a', .3), ('o', .6), ('u', 1))) * env(.5, .02, .12, 1.4)
        slump = mix((0, 1, thump(r, 72, .35, 2, 1, 1000)), (0, 1, s.hide(r, .22)), (.05, .6, rustle(r, .35, 12, 260, 900, big=.09)))
        free = s.woman(r, 1.3, (0, 233), (.16, 311), (.4, 349), (.62, 466), (.8, 440), (1, 415), vowel=(('m', 0), ('u', .15), ('o', .35), ('a', .6), ('a', .85), ('u', 1)), air=.34) * swell(1.3, .55, .8, 1.3)
        second = s.woman(r, .9, (0, 311), (.5, 349), (1, 311), vowel=(('u', 0), ('o', .5), ('u', 1)), air=.6) * swell(.9, .5)
        spill = mix((0, 1, s.cowries(r, .6, 48, lambda u: (1 - u) ** .7)), (.55, .5, s.cowries(r, .5, 9, lambda u: 1 - u)))
        return hall(mix((0, 1.2, last), (.31, .75, s.hoof(r, 95)), (.36, .5, s.hoof(r, 104)), (.56, 1.3, slump), (.31, .95, spill), (.3, 1.6, free), (.75, .55, second)), r, .3, .6)


class grootslang:
    """An elephant's head on a serpent's body, in a hole full of diamonds. A trunk that blares and cracks like old brass, tusks
    of ivory, a hide that drags like millstones, hard bright stones hopping away; all of it in a deep cave."""

    def blare(s, r, d, *f0, wet=.5):
        """A trunk: lips buzzing at the end of two metres of pipe. It jumps to its note, splits, and flutters out."""
        n = n_(d); f = curve(d, *f0) * (1 + .02 * slow(r, d, 9) + .012 * slow(r, d, 45)); ph = np.cumsum(f) / SR
        push = .55 + .45 * swell(d, .3, .6, 1.) + .1 * slow(r, d, 14); o = np.zeros(n)
        for h in range(1, 15):
            o += np.sin(PI2 * h * ph + 1.3 * np.sin(h) + .35 * h ** .5 * slow(r, d, 40)) * push ** (h * .32) / h ** .55 * np.clip((SR * .45 - f * h) / 900, 0, 1)
        o = o / (o.std() + 1e-9); half = np.sin(PI2 * ph / 2) * np.clip(slow(r, d, 8) + .3, 0, 1)
        o = o * (1 + .5 * half) + wet * lp(noise(r, d), 5000) * (.4 + np.clip(np.sin(PI2 * ph), 0, 1))
        return level(lp(hollow(o, (470, 830, 1350, 2100), .004, .35), 4300) * (1 + .3 * slow(r, d, 28)))

    def belly(s, r, d, f=68): return level(hollow(slips(r, d, f, .06), (210, 390, 640), .02, .05))       # what elephants say to each other through the ground

    def gems(s, r, d, n, shape=lambda u: 1 - u, lo=1250, hi=2300):
        """Rough stones as big as eggs: each hops two or three times, closer and closer."""
        def one(q):
            f = q.uniform(lo, hi); g = q.uniform(.05, .11)
            return mix(*[(g * (1 - .55 ** i) / .45, .62 ** i, mix((0, 1, modal(q, 'glass', f * q.uniform(.98, 1.02), .045, .1)), (0, .8, modal(q, 'stone', f * .46, .022, .1)))) for i in range(3)])
        return lp(norm(scatter(r, d, n, one, shape)), 5200, 1)

    def coil(s, r, d, hz=(16, 34)):
        """The body goes by: big plates over rock."""
        return norm(hollow(lp(slips(r, d, curve(d, (0, hz[0]), (.5, hz[1]), (1, hz[0] * .7)), .45), 2600) + .03 * pink(r, d), (260, 445, 760), .022, .25))

    def tusks(s, r, f=300): return mix((0, 1, modal(r, 'bone', f, .13, .3, .01)), (.011, .85, modal(r, 'bone', f * 1.19, .11, .2, .01)), (0, .4, crack(r, 1000, .03)))

    def strike(s, r, v):
        toot = s.blare(r, .27, (0, 300 + 60 * v), (.15, 470 + 70 * v), (.6, 440 + 40 * v), (1, 270)) * env(.27, .02, .05, 1.5)
        return hall(mix((0, 1.4, s.tusks(r, 300 + 60 * v)), (0, .5, thump(r, 90, .15, 2, .7, 1100)), (.02, .75, s.gems(r, .2, 4 + v)), (.05, .85, toot)), r, .16, .45, 2600)

    def hit(s, r, v):
        d = .26; puff = level(hollow(noise(r, d), (360 - 40 * v, 690, 1180), .006, .1)) * tremble(env(d, .012, .03, 1.6), curve(d, (0, 27), (1, 13)), .8)
        knock = mix((0, 1, modal(r, 'stone', 230 + 50 * v, .07, .3)), (0, .8, thump(r, 105, .13, 1.8, .8, 1000)), (.03, .4, modal(r, 'stone', 410, .05, .2)))
        return hall(mix((0, 1.1, knock), (.03, 1.1, puff), (.04, .3 + .5 * v, s.blare(r, .18, (0, 330), (.3, 390), (1, 240)) * env(.18, .02, .02)), (.05, .6, s.gems(r, .2, 4 + v))), r, .14, .4, 2400)

    def cast(s, r):
        L = .6
        floor = s.coil(r, L, (14, 52)) * np.linspace(.2, 1, n_(L)) ** 1.2
        inn = level(reed(pink(r, L - .06), curve(L - .06, (0, 330), (1, 1150)), 1.6)) * np.linspace(.05, 1, n_(L - .06)) ** 1.5
        bite = mix((0, 1.2, s.tusks(r, 235)), (0, 1.1, thump(r, 70, .4, 2.6, 1, 1100)), (.01, .8, scatter(r, .35, 14, lambda q: modal(q, 'stone', q.uniform(260, 700), .07, .3), lambda u: (1 - u) ** 1.5)))
        cry = s.blare(r, .85, (0, 380), (.1, 560), (.35, 520), (.65, 400), (1, 215)) * env(.85, .02, .22, 1.3)
        down = mix(*[(t, g, x) for t, g, x in ((0, 1, cry), (.36, .42, lp(cry, 1400)), (.7, .22, lp(cry, 850)))])       # it goes on down the shaft, darker every time
        drop = mix(*[(t, g, lp(s.gems(r, .05, 1, lambda u: 1, 1100, 1900), c)) for t, g, c in ((.12, 1, 5000), (.24, .9, 4300), (.4, .7, 3400), (.55, .6, 2700), (.8, .45, 2100), (1.05, .35, 1700))])
        return cavern(mix((0, .75, floor), (0, .7, inn), (.08, .5, s.belly(r, .5, 62) * swell(.5, .9)), (L, 1.7, bite), (L + .03, .85, down), (L + .05, 1.25, drop), (L + .25, .4, s.coil(r, .8, (30, 12)) * swell(.8, .3))), r, .22)

    def death(s, r):
        cry = s.blare(r, .56, (0, 340), (.12, 610), (.4, 660), (.62, 540), (.75, 600), (1, 260), wet=.6) * env(.56, .025, .24, 1.2)
        up = s.gems(r, .3, 14, lambda u: .3 + .7 * u, 1300, 2500)
        rain = s.gems(r, .85, 30, lambda u: np.sin(np.pi * min(1, .15 + u)) ** .7 + .05, 1050, 2300)
        last = mix((0, 1, thump(r, 64, .45, 2.1, 1, 900)), (0, .7, modal(r, 'stone', 190, .16, .3)), (.04, .7, scatter(r, .3, 12, lambda q: modal(q, 'stone', q.uniform(240, 620), .06, .3), lambda u: 1 - u)))
        return cavern(mix((0, 1.35, cry), (.18, .9, up), (.35, .7, s.coil(r, .6, (44, 14)) * swell(.6, .4)), (.45, .8, s.belly(r, .7, curve(.7, (0, 74), (1, 38))) * env(.7, .05, .2)), (.62, 1.35, rain), (.92, 1.2, last)), r, .24)


class hai_uri:
    """Lean, dry, on one foot. It whistles through its teeth; the half nobody sees answers, with the air only. Moth-cocoon
    rattles at the one ankle, a bowstring tendon that throws it over the bushes, thorn and sand."""

    def whistle(s, r, d, *f0, air=.35):
        """Teeth and breath: a thin tone that slides and is never quite there."""
        f = curve(d, *f0) * (1 + .012 * slow(r, d, 11) + .008 * slow(r, d, 40)); a = 1 + .4 * slow(r, d, 16)
        tone = sine(f) * a + .16 * sine(2 * f) * (1 + slow(r, d, 20))
        wind_ = level(reed(noise(r, d), f, 7), .6) + level(reed(noise(r, d), f * 1.5, 2), .16)
        return level((1 - air) * tone + air * 1.5 * wind_, .22)

    def rattle(s, r, d=.12, n=12, f=1500):
        """Dry cocoons with grit in them, tied in a row: a papery shh with grains in it."""
        return norm(scatter(r, d, n, lambda q: mix((0, 1, grain(q, f * .55, f * 1.7, .014)), (0, .35, modal(q, 'wood', q.uniform(700, 1150), .01, .1))), lambda u: (1 - u) ** .8))

    def twang(s, r, f=170, up=1.):
        """A tendon let go: the note jumps, and the wood of the bow with it."""
        return norm(hollow(gliss(pluck(r, f, .3, 1800), ((0, 1.5 * up), (.15, 1.05), (1, .96))), (430, 870), .006, .9))

    def hop(s, r, k=1.): return mix((0, 1, thump(r, 135 * k, .07, 1.6, 1, 1200)), (0, .8, norm(bp(noise(r, .05), 350, 1500) * env(.05, .001, .004, 3))), (.012, .75, s.rattle(r, .12, 11, 1450 * k)))

    def claws(s, r, f=1500, gap=.022): return mix(*[(i * gap, 1 - .12 * i, rip(r, .085, f * (1 - .16 * i), f * .42, 210)) for i in range(3)])

    def ghost(s, r, d, f0, f1): return level(reed(pink(r, d), curve(d, (0, f0), (1, f1)), 1.3)) * swell(d, .3, 1, 1.6)

    def sand(s, r, d): return level(bp(noise(r, d), 700, 2600)) * (1 + .7 * slow(r, d, 24))

    def strike(s, r, v):
        return mix((0, 1.1, s.claws(r, 1500 + 250 * v, .02 + .008 * v)), (0, .85, s.hop(r, 1 + .12 * v)), (.0, .5, s.twang(r, 165 + 45 * v)),
                   *[(.11 + .035 * i, .55, s.ghost(r, .11, 520 + 90 * i, 1250 + 150 * i)) for i in range(3)], (.07, .38, s.whistle(r, .2, (0, 900 + 160 * v), (1, 1300 + 120 * v)) * env(.2, .02, .04, 1.5)))

    def hit(s, r, v):
        tock = mix((0, 1, modal(r, 'wood', 420 + 80 * v, .045, .4)), (0, .7, norm(bp(noise(r, .06), 420, 1700) * env(.06, .001, .003, 3))))
        return mix((0, 1.8, tock), (0, .5, s.rattle(r, .16, 14, 1300)), (.02, .75, s.ghost(r, .26, 1500 - 300 * v, 480)), (.03, .6, s.whistle(r, .24, (0, 1420 - 200 * v), (.25, 1560 - 260 * v), (1, 720)) * env(.24, .012, .04, 1.5)), (.13 + .03 * v, .42, s.hop(r, 1.15)))

    def cast(s, r):
        L = .52
        draw = norm(hollow(slips(r, L - .04, curve(L - .04, (0, 30), (1, 120)), .25), (380, 760, 1250), .014, .08)) * np.linspace(.2, 1, n_(L - .04)) ** 1.2
        one = s.whistle(r, L, (0, 820), (.5, 880), (1, 1175)) * np.linspace(.3, 1, n_(L))
        seen = s.whistle(r, .8, (0, 1175), (.15, 1320), (.5, 1175), (1, 990)) * env(.8, .01, .2, 1.4)
        unseen = s.whistle(r, .8, (0, 1175), (.15, 880), (.55, 784), (1, 660), air=.75) * env(.8, .01, .25, 1.3)
        let = mix((0, 1, s.twang(r, 147, 1.1)), (.012, .8, s.twang(r, 196, .9)), (0, .9, thump(r, 112, .13, 2, 1, 1300)), (0, .8, s.rattle(r, .2, 22)))
        return hall(mix((0, .7, s.hop(r)), (.24, .75, s.hop(r, 1.08)), (.03, .55, draw), (0, .55, one), (L, 1.6, let), (L, .8, s.ghost(r, .4, 1300, 420)), (L + .02, .6, seen), (L + .02, .75, unseen),
                        # one foot, and beside it another that has no weight
                        (L + .3, .75, s.hop(r)), (L + .41, .5, s.rattle(r, .14, 12, 1050)), (L + .62, .6, s.hop(r, 1.1)), (L + .72, .4, s.rattle(r, .14, 12, 1100)), (L + .95, .35, s.hop(r, 1.05)), (L + 1.04, .25, s.rattle(r, .14, 10, 1100))), r, .14, .3)

    def death(s, r):
        call = s.whistle(r, .5, (0, 990), (.25, 1480), (.6, 1250), (1, 880)) * env(.5, .015, .16, 1.3)
        both = mix((0, 1, s.whistle(r, .95, (0, 880), (.3, 988), (.7, 880), (1, 587), air=.4) * swell(.95, .3)), (.0, 1, s.whistle(r, .95, (0, 587), (.3, 659), (.7, 587), (1, 440), air=.5) * swell(.95, .35)))
        down = mix((0, 1, thump(r, 105, .18, 1.9, 1, 1200)), (.01, .8, modal(r, 'wood', 360, .05, .3)), (.0, .9, s.rattle(r, .3, 34, 1350)), (.05, .5, rustle(r, .25, 14, 500, 1700, big=.03)))
        blown = s.sand(r, 1.15) * swell(1.15, .3, 1.3, 1.4); blown = sweep(blown, curve(1.15, (0, 800), (.4, 1900), (1, 900)), .8)
        slack = gliss(s.twang(r, 175), ((0, 1), (.4, .7), (1, .35)))
        return hall(mix((0, .9, s.hop(r)), (.19, .85, s.hop(r, 1.1)), (.38, .7, s.hop(r, .94)), (.02, .8, call), (.42, 1.35, both), (.5, .6, slack), (.56, 1.5, down), (.45, 1.2, level(blown, .16))), r, .2, .35)


class ijapa:
    """The tortoise, old, greedy and pleased with himself. A hollow domed shell that has been broken and mended, a hard little
    walking stick, a slow dry creak of a voice; indoors, the same voice in a pot. At the end the old cracks open again."""

    def shell(s, r, f=310, ring=.09):
        """The dome: a horn plate over a hollow, with a loose seam that buzzes back."""
        x = noise(r, ring * 2) * env(ring * 2, .0006, .002, 6)
        return norm(mix((0, 1, hollow(x, (f, f * 1.62, f * 2.45, f * 3.7), ring * .5, .12) * env(ring * 2, .0006, ring * .3, 2)), (.009, .3, modal(r, 'bone', f * 2.9, .02, .2)), (.017, .18, modal(r, 'bone', f * 2.7, .015, .2))))

    def stick(s, r, f=620): return mix((0, 1, modal(r, 'wood', f, .04, .5, .01)), (0, .35, crack(r, f * 2.4, .012)))

    def plate(s, r, f=800): return norm(mix((0, 1, modal(r, 'bone', f, .035, .3, .05)), (0, .6, hollow(noise(r, .04) * env(.04, .0006, 0, 4), (f * .6, f * 1.4), .008, .2))))

    def croak(s, r, d, *f0, mouth=(('e', 0), ('r', .5), ('u', 1))):
        """So slow in the throat that you can nearly count it."""
        k = lp(slips(r, d, curve(d, *f0), .22), 2600) + .012 * noise(r, d) * (1 + slow(r, d, 30))
        at = [a for _, a in mouth]; form = lambda i, g: np.interp(np.linspace(0, 1, n_(d)), at, [VOWELS[w][i] * g for w, _ in mouth]) * (1 + .06 * slow(r, d, 14))
        x = sweep(k, form(0, 1.05), 5) + .7 * sweep(k, form(1, 1.05), 7) + .12 * sweep(k, form(2, .9), 6)
        v = voice(r, d, curve(d, *[(a, b * 1.9) for a, b in f0]), mouth, .95, .6, .4, .3, .5, 27, 1.3)
        return level(level(x) * .8 + v * .7)

    def strike(s, r, v):
        return mix((0, 1.4, s.stick(r, 560 + 130 * v)), (0, .6, s.shell(r, 390 + 50 * v, .05)), (0, .3, thump(r, 135, .08, 1.6, .7, 1200)), (.075 + .035 * v, .5, s.stick(r, 720 - 60 * v)), (.08, .8, s.croak(r, .24, (0, 52 + 14 * v), (.3, 84), (1, 44)) * env(.24, .02, .06, 1.5)))

    def hit(s, r, v):
        return mix((0, 1.6, s.shell(r, 345 + 50 * v, .13)), (.038, .7, s.plate(r, 900 - 150 * v)), (.07, .55, s.croak(r, .17, (0, 95 - 20 * v), (1, 48), mouth=(('a', 0), ('o', .5), ('u', 1))) * env(.17, .012, .03, 1.6)), (.1, .55, s.plate(r, 1050 - 90 * v)), (.15 + .03 * v, .4, s.plate(r, 980)), (.215, .25, s.plate(r, 1010)))

    def cast(s, r):
        L = .52
        rows = [(.13 + .0125 * i, .3 + .02 * i, s.plate(r, 1020 - 14 * i)) for i in range(8)] + [(.27 + .015 * i, .5 + .03 * i, s.plate(r, 760 - 12 * i)) for i in range(6)] + [(.405, .7, s.plate(r, 560)), (.43, .8, s.plate(r, 520))]
        gasp = level(reed(noise(r, .3), curve(.3, (0, 1300), (1, 500)), 1.4)) * swell(.3, .8, 1.2, .5)
        lid = mix((0, 1.3, s.shell(r, 205, .22)), (0, .9, thump(r, 84, .25, 2, .9, 1100)), (.004, .6, modal(r, 'wood', 270, .12, .4)), (.05, .5, s.shell(r, 330, .08)))
        inside = lambda *a, d=.3: norm(lp(hollow(s.croak(r, d, *a), (235, 410, 690), .02, .25), 1500)) * env(d, .03, .1, 1.4)
        smug = mix(*[(t, g, inside((0, f), (.4, f * 1.25), (1, f * .7), d=.17)) for t, g, f in ((0, .8, 62), (.15, .95, 70), (.33, .75, 57), (.6, .45, 46))])
        return hall(mix((0, .8, s.stick(r, 600)), (.02, .55, s.croak(r, .28, (0, 48), (.6, 80), (1, 60)) * env(.28, .02, .1)), *rows, (.2, .6, gasp), (L, 2., lid), (L + .3, .9, smug), (L + .13, .3, s.stick(r, 480)), (L + .2, .22, s.stick(r, 440))), r, .16, .3, 2600)

    def death(s, r):
        rock = [(t, g, s.shell(r, f, .06)) for t, g, f in ((0, .9, 300), (.11, .6, 340), (.2, .6, 305))]
        groan = s.croak(r, .5, (0, 60), (.35, 105), (1, 40), mouth=(('u', 0), ('a', .4), ('u', 1))) * env(.5, .03, .2, 1.2)
        seams = [(.23 + .19 * (i / 6) ** .7 + r.uniform(0, .01), .4 + .06 * i, mix((0, 1, crack(r, r.uniform(1000, 1900), .03, .4)), (0, .6, s.plate(r, r.uniform(700, 1100))))) for i in range(7)]
        burst = mix((0, 1.5, s.shell(r, 230, .16)), (0, 1, crack(r, 1100, .08, .8)), (0, .9, thump(r, 92, .22, 2.1, 1, 1300)))
        def shard(q):       # a piece of the shell comes down on its edge and hops
            f = q.uniform(480, 1000); g = q.uniform(.045, .09); return mix((0, 1, s.plate(q, f)), (g, .55, s.plate(q, f * 1.04)), (g * 1.6, .3, s.plate(q, f * 1.07)))
        shards = scatter(r, .5, 17, shard, lambda u: np.sin(np.pi * min(1, .2 + .8 * u)))
        # the biggest one lands like a bowl and rocks itself still
        t = 0.; bowl = []; gap = .13
        while gap > .024: bowl.append((t, .25 + 5 * gap, s.shell(r, 420 - 500 * gap, .045))); t += gap; gap *= .84
        sigh = level(reed(noise(r, .5), curve(.5, (0, 900), (1, 380)), 1.6)) * swell(.5, .25, 1, 1.5)
        return hall(mix(*rock, (.02, .75, groan), *seams, (.48, 1.6, burst), (.58, 1.35, shards), (.86, 1.25, mix(*bowl)), (.88, .5, thump(r, 110, .14, 1.7, .8, 900)), (.7, .4, sigh)), r, .18, .35, 3000)


class kholumolumo:
    """A stomach with a mouth on it. Everything goes in: air, stones, blows. Loose lips, blunt teeth, a gullet that shuts like a
    door, and a belly as big as a hut with the noise of its dinner in it. When it is cut open, the village walks out."""

    BELLY = (190, 345, 540)

    def lips(s, r, f=520, d=.12):
        """A very wide mouth clapping shut on air."""
        x = sweep(noise(r, d), curve(d, (0, f * 2.4), (.3, f), (1, f * .6)), 1.6) * env(d, .001, .008, 3)
        return norm(mix((0, 1, norm(x)), (0, .9, bubble(r, f * .62, .08)), (.012, .3, modal(r, 'bone', 520, .025, .2)), (.02, .25, modal(r, 'bone', 610, .02, .2))))

    def drum(s, r, k=1., ring=.13):       # a full belly, struck: tight skin over porridge
        d = ring * 2; x = noise(r, d) * env(d, .002, .004, 6)
        return norm(hollow(x, [f * k for f in s.BELLY], ring * .6, .06) * env(d, .002, ring * .4, 1.8) * (1 + .5 * np.sin(PI2 * 13 * t_(d))))

    def gurgle(s, r, d, a=300, b=620):
        """Dinner turning over: a few slow large bubbles in a wet pipe."""
        x = sweep(lp(slips(r, d, curve(d, (0, 17), (.5, 30), (1, 14)), .5), 1800), np.interp(np.linspace(0, 1, n_(d)), np.linspace(0, 1, 9), r.uniform(a, b, 9)), 5)
        return fit(norm(mix((0, 1, norm(x)), (0, .5, bubbles(r, d, int(14 * d) + 1, 230, 520, lambda u: 1)))), d)

    def throat(s, r, d, *f0, mouth=(('u', 0), ('o', .4), ('u', 1))):
        return voice(r, d, curve(d, *f0), mouth, 1.3, .5, .6, .2, .45, 15, 1., .05)

    def strike(s, r, v):
        return mix((0, 1.4, s.lips(r, 520 + 110 * v)), (0, .5, thump(r, 100, .13, 1.9, .6, 900)), (.07, 1., gulp(r, .24, 560 - 90 * v, .8)), (.17, .55, s.drum(r, 1.25 - .15 * v)))

    def hit(s, r, v):   # the blow goes in, the flesh shuts over it, and something comes up
        inn = draw_in(norm(sweep(pink(r, .13), curve(.13, (0, 1100), (1, 330)), 2.5) * env(.13, .002, 0, 1.6)))
        d = .21; burp = s.throat(r, d, (0, 66 + 16 * v), (.35, 104 + 14 * v), (1, 58), mouth=(('u', 0), ('o', .35), ('a' if v else 'r', .6), ('u', 1))) * swell(d, .3, .8, 1.3)
        burp = mix((0, 1, burp), (.03, .3, bubbles(r, .16, 5, 300, 620)))
        return mix((0, 1.3, s.drum(r, 1.2 + .22 * v, .1)), (0, .8, slap(r, .06, 620, .2)), (.05, .5, inn), (.16, .8, burp))

    def cast(s, r):
        L = .58; g = L - .03
        inn = sweep(pink(r, g) + .3 * noise(r, g), curve(g, (0, 300), (.6, 700), (1, 1500)), 2.2) + .8 * sweep(pink(r, g), curve(g, (0, 190), (1, 420)), 3)
        inn = norm(inn * np.linspace(.08, 1, n_(g)) ** 1.4 * (1 + .45 * np.sin(PI2 * np.cumsum(curve(g, (0, 5), (1, 17))) / SR)))
        loose = scatter(r, g, 26, lambda q: mix((0, 1, modal(q, 'stone', q.uniform(420, 1100), .02, .2)) if q.uniform() < .6 else (0, 1, grain(q, 700, 2200, .04))), lambda u: u ** .8)
        shut = mix((0, 1.4, s.lips(r, 430, .16)), (0, .8, thump(r, 84, .26, 2.4, .7, 1100)), (.03, 1.1, s.drum(r, .95, .2)))
        after = s.throat(r, .6, (0, 62), (.35, 86), (1, 50), mouth=(('m', 0), ('o', .4), ('m', 1))) * swell(.6, .35, .9, 1.4)
        return hall(mix((0, .95, inn), (0, .5, loose), (.05, .6, s.throat(r, g - .05, (0, 60), (1, 118), mouth=(('u', 0), ('a', 1))) * np.linspace(.1, 1, n_(g - .05))),
                        (L, 1.6, shut), (L + .13, 1.2, gulp(r, .4, 480, 1)), (L + .42, .7, s.drum(r, 1.05)), (L + .38, .6, s.gurgle(r, .75) * env(.75, .05, .2, 1.4)), (L + .62, 1., after)), r, .14, .35, 2200)

    def person(s, r):
        """Somebody, a long way in and now out: a glad breath of a voice, no words."""
        d = r.uniform(.16, .34); f = r.choice([165, 196, 247, 294, 349, 392]) * r.uniform(.95, 1.06); big = .8 if f > 280 else .92
        a, b = r.permutation(['a', 'e', 'o'])[:2]
        return voice(r, d, curve(d, (0, f * .9), (.35, f * r.uniform(1.12, 1.4)), (1, f * .92)), ((a, 0), (b, .5), (a, 1)), big, .2, 0, .3, .08, 20, 1.4) * swell(d, .35, .8, 1.3)

    def death(s, r):
        moan = s.throat(r, .42, (0, 84), (.4, 132), (1, 70), mouth=(('u', 0), ('a', .5), ('o', 1))) * env(.42, .02, .16, 1.3)
        slit = norm(mix((0, 1, rip(r, .24, 620, 1250, 95)), (0, .5, norm(scales(r, .22, curve(.22, (0, 80), (1, 190)), 420, 1200)))))
        out = level(sweep(pink(r, .55), curve(.55, (0, 1000), (.2, 620), (1, 260)), 1.1)) * env(.55, .02, .06, 1.8)
        crowd = scatter(r, 1.0, 14, s.person, lambda u: np.sin(np.pi * min(1, .12 + .82 * u)) ** .7, .45)
        cow = lambda f, d: voice(r, d, curve(d, (0, f * .8), (.3, f), (.8, f * .95), (1, f * .75)), (('m', 0), ('u', .3), ('o', .6), ('u', 1)), 1.35, .3, .3, .12, .1, 22, 1.2) * swell(d, .4, .8, 1.2)
        feet = scatter(r, 1., 30, lambda q: mix((0, 1, thump(q, q.uniform(125, 160), .05, 1.5, 1, 1300)), (0, .4, grain(q, 500, 1500, .03))), lambda u: .4 + .6 * np.sin(np.pi * u))
        clonk = mix(*[(t, g, mix((0, 1, modal(r, 'wood', f, .06, .2)), (.03, .4, modal(r, 'wood', f * 1.2, .04, .2)))) for t, g, f in ((0, 1, 470), (.21, .8, 560), (.37, .9, 480), (.62, .7, 550), (.8, .5, 475))])
        empty = mix((0, 1, s.drum(r, .8, .2)), (0, .8, thump(r, 82, .25, 1.8, .7, 800)), (.03, .7, norm(tremble(level(lp(noise(r, .4), 900)), 11, .8, r, .4) * env(.4, .01, .02, 2))))
        return hall(mix((0, 1.3, moan), (0, .7, s.gurgle(r, .3)), (.09, 1.15, slit), (.27, .5, out), (.28, .7, splash(r, .3, 900, 8)), (.36, 1.75, crowd), (.36, .4, feet), (.52, 1., cow(150, .5)), (1.0, .7, cow(182, .45)),
                        (.44, 1., clonk), (.88, .75, empty)), r, .2, .4, 3400)


class ninki:
    """The thing in the Gambia river: a horse's head on a crocodile's hide, and sick air. It whinnies as if through a mouthful
    of mud. Mud sucks and lets go, reeds knock, gas comes up. When it has gone under, the frogs begin again."""

    def neigh(s, r, d, top, end, shake=11., deep=.17, mouth=(('i', 0), ('e', .3), ('a', .6), ('o', 1))):
        """A horse's laugh: it starts high and comes down in shudders, wetter as it goes."""
        t = t_(d); u = t / d; w = np.sin(PI2 * np.cumsum(shake * (1.15 - .4 * u)) / SR)
        f = (top + (end - top) * u ** .8) * (1 + deep * w * np.clip(u * 4, 0, 1))
        x = voice(r, d, f, mouth, 1.05, .36, .3, .2, .3, 33, 1.05, .03) * (.55 + .45 * w)
        mud = sweep(x, 700 + 420 * slow(r, d, 16), 2.2)
        return level(x * .85 + level(mud) * .32)

    def snort(s, r, d, f=700):     # lips flapping, and what flies off them
        x = hollow(noise(r, d), (f * .55, f, f * 1.8), .005, .2) * env(d, .012, d * .2, 1.5)
        return norm(mix((0, 1, tremble(norm(x), curve(d, (0, 26), (1, 12)), .9, r, .4)), (.02, .4, bubbles(r, d, int(40 * d), 380, 1000))))

    def suck(s, r, d=.2, f=300):
        """A foot out of deep mud."""
        x = sweep(lp(slips(r, d, curve(d, (0, 60), (1, 150)), .4), 2400) * 4 + pink(r, d), curve(d, (0, f), (.7, f * 1.9), (1, f * 3.2)), 5) * np.linspace(.2, 1, n_(d))
        return norm(mix((0, 1, norm(x)), (d, 1., bubble(r, f * 1.7, .05)), (d, .5, slap(r, .05, f * 2.3, .4))))

    def mud(s, r, f=480, d=.16): return norm(mix((0, 1, slap(r, d, f, .4)), (0, .5, norm(lp(noise(r, d), 700) * env(d, .002, .01, 2.5))), (.05, .4, scatter(r, .22, 7, lambda q: slap(q, .03, q.uniform(500, 900), .5)))))

    def reeds(s, r, d, n, shape=lambda u: 1 - u):
        """Dry hollow stems against each other, and their long leaves."""
        return norm(mix((0, .8, scatter(r, d, n, lambda q: body(grain(q, 500, 2000, .01), q, 'wood', q.uniform(430, 900), .03), shape)), (0, 1., rustle(r, d, n, 700, 2100, shape, .05))))

    def frog(s, r, f=560, d=.13, hz=46):
        x = np.clip(np.sin(PI2 * np.cumsum(np.full(n_(d), float(hz))) / SR), 0, 1) ** 3 * (sine(f * (1 + .05 * slow(r, d, 20)) * curve(d, (0, .86), (.6, 1.06), (1, .97))) + .8 * lp(noise(r, d), 3 * f))
        return norm(hollow(x, (f, f * 2.3), .002, .5) * swell(d, .55, .7, .7))

    def strike(s, r, v):
        jaws = mix((0, 1, modal(r, 'wood', 330 + 60 * v, .06, .4)), (.007, .7, modal(r, 'bone', 520 + 70 * v, .035, .3)))
        return mix((0, 1.5, s.mud(r, 520 + 110 * v)), (0, 1.5, jaws), (.04, .5, s.reeds(r, .3, 9 + 3 * v)), (.06, .75, s.neigh(r, .33, 430 + 80 * v, 235, 13) * env(.33, .02, .08, 1.4)))

    def hit(s, r, v):
        hide = mix((0, 1, slap(r, .07, 640 - 90 * v, .3)), (0, .8, norm(scales(r, .07, 260, 420, 1100))), (0, .5, thump(r, 125, .09, 1.7, .6, 1100)))
        voice_ = s.neigh(r, .24, 640 - 170 * v, 330 - 60 * v, 16, .1) * env(.24, .012, .05, 1.5) if not v else s.snort(r, .26, 640)
        return mix((0, 1.1, hide), (.03, .85, voice_), (.12, .32, s.suck(r, .11, 330 + 60 * v)))

    def cast(s, r):
        L = .62
        fill = level(hollow(noise(r, L - .05), (420, 900), .003, .5)); fill = sweep(fill, curve(L - .05, (0, 380), (1, 1100)), 1.4) * np.linspace(.1, 1, n_(L - .05)) ** 1.3
        d = 1.35; push = curve(d, (0, .7), (.07, 1), (.3, .72), (.45, .85), (.7, .4), (1, 0))
        fog = lp(noise(r, d), 2000) * (1 + .8 * slow(r, d, 26)) + .25 * noise(r, d) * np.clip(slow(r, d, 60), 0, 1)
        fog = level(sweep(fog, np.clip(curve(d, (0, 900), (.1, 1350), (.5, 720), (1, 420)) * (1 + .28 * slow(r, d, 12)), 150, 4000), 1.1)) * push
        gut = level(tremble(s.neigh(r, .8, 190, 95, 8, .1, (('a', 0), ('o', .4), ('u', 1))), curve(.8, (0, 24), (1, 13)), .7, r, .4)) * env(.8, .015, .2, 1.4)
        plop = mix((0, 1, s.mud(r, 400, .2)), (0, .8, bubble(r, 300, .11)), (.0, .7, thump(r, 92, .2, 2, .6, 900)))
        boil = scatter(r, 1.35, 34, lambda q: bubble(q, np.exp(q.uniform(np.log(260), np.log(820))), q.uniform(.04, .1)), lambda u: np.sin(np.pi * min(1, .15 + u * .8)) ** .8)
        return hall(mix((0, .7, fill), (0, .75, bubbles(r, L, 20, 260, 800, lambda u: .2 + .8 * u)), (.02, .5, s.snort(r, .2, 560)), (.12, .3, s.reeds(r, .45, 14, lambda u: u)),
                        (L, 1.5, plop), (L, 1.7, fog), (L + .01, 1.25, gut), (L + .1, 1., boil), (L + .1, .3, s.reeds(r, .8, 22))), r, .14, .35, 2600)

    def death(s, r):
        cry = s.neigh(r, .6, 760, 260, 11.5, .2) * env(.6, .02, .26, 1.2)
        drown = s.neigh(r, .45, 260, 130, 8, .1, (('o', 0), ('u', 1))); drown = sweep(drown, curve(.45, (0, 1500), (1, 300)), .8, 'lp') * swell(.45, .3)
        d = .62; rise = level(sweep(pink(r, d), curve(d, (0, 260), (.5, 800), (1, 300)), 1.2) * (1 + .6 * slow(r, d, 14))) * swell(d, .55, 1, 1.3)
        churn = scatter(r, .7, 32, lambda q: bubble(q, np.exp(q.uniform(np.log(230), np.log(700))), q.uniform(.04, .11)), lambda u: np.sin(np.pi * min(1, .1 + .9 * u)))
        shut = mix((0, 1, splash(r, .4, 1300, 14)), (0, 1, s.mud(r, 380, .2)), (.02, .9, gulp(r, .36, 430, 1)), (0, .7, thump(r, 80, .28, 2, .5, 800)))
        frogs = mix(*[(t, g, s.frog(r, f, dd, h)) for t, g, f, dd, h in ((0, .5, 610, .12, 48), (.2, .75, 480, .16, 37), (.36, .7, 625, .12, 49), (.55, .9, 470, .17, 36), (.66, .5, 760, .1, 58))])
        return hall(mix((0, 1.35, cry), (.05, .5, s.suck(r, .26, 280)), (.34, .9, rise), (.36, .8, churn), (.48, .7, drown), (.44, .55, s.reeds(r, .6, 26, lambda u: np.sin(np.pi * u) + .05)), (.78, 1.5, shut), (1.18, 1.1, frogs), (1.15, .3, bubbles(r, .6, 6, 260, 480))), r, .2, .4, 2800)


class sasabonsam:
    """High in the trees, upside down, on iron feet. Hooks that bite wood and squeal in it, wings of old leather, a branch that
    complains; and the night cry of the forest: hard croaks that climb one over another until they break into a scream."""

    def iron(s, r, f=290, ring=.16):
        """A hand-forged hook: dull, cracked, two notes that quarrel."""
        x = mix((0, 1, modal(r, 'coin', f, ring, .35, .03)), (0, .7, modal(r, 'bronze', f * 1.09, ring * .7, .1, .05)), (.0, .5, crack(r, 1300, .02)))
        return norm(lp(x, 3300))

    def bite(s, r, f=290): return mix((0, 1, s.iron(r, f)), (0, .9, modal(r, 'wood', f * .92, .06, .5)), (0, .6, norm(bp(noise(r, .05), 350, 1300) * env(.05, .001, .003, 3))))

    def wrench(s, r, d=.2, f0=620, f1=980):
        """Iron dragged through hard wood: a squeal with splinters in it."""
        x = hollow(slips(r, d, curve(d, (0, 130), (1, 260)), .3), (f0, f0 * 1.52), .012, .05)
        x = level(x) + level(sweep(noise(r, d) * np.clip(slow(r, d, 90), 0, 1), curve(d, (0, f0), (1, f1)), 4))
        return norm(mix((0, 1, norm(x * swell(d, .3, .8, 1.4))), (.02, .5, scatter(r, d, 7, lambda q: crack(q, q.uniform(900, 1900), .015, .4)))))

    def croaks(s, r, times, f0, f1, d=.085, last=None):
        o = []; n = len(times)
        for i, (t, g) in enumerate(times):
            f = f0 * (f1 / f0) ** (i / max(1, n - 1)); k = d if not (last and i == n - 1) else last
            x = voice(r, k, curve(k, (0, f * .8), (.3, f * 1.15), (1, f * .72)), (('o', 0), ('a', .3), ('r', 1)), 1.0, .5, .35, .14, .8, 47, .95, .03) * env(k, .006, k * .3, 1.5)
            o.append((t, g, norm(drive(x, 2))))
        return mix(*o)

    def wing(s, r, d=.17, f=330):
        """Leather, not feathers: it cracks open like a wet sheet and drags."""
        x = bp(pink(r, d), f * .7, f * 4) * env(d, .012, .01, 2.2); snap = norm(bp(noise(r, .03), 500, 1600) * env(.03, .001, .001, 3))
        return norm(mix((0, 1, norm(x)), (.014, .55, snap), (0, .35, thump(r, 105, d * .7, 1.6, .2, 700))))

    def bough(s, r, d, a=22, b=60): return norm(hollow(lp(slips(r, d, curve(d, (0, a), (1, b)), .25), 3000), (215, 385, 690, 1120), .02, .06))

    def bat(s, r):
        """One small bat: leather fluttering, going by."""
        d = r.uniform(.14, .3); hz = r.uniform(17, 28); f = r.uniform(750, 1500); u = np.linspace(0, 1, n_(d))
        x = bp(noise(r, d), f, f * 1.9) * np.clip(np.sin(PI2 * hz * t_(d) + r.uniform(0, 6)), 0, 1) ** 1.5 * swell(d, .4, .9, 1.1)
        return norm(x)

    def strike(s, r, v):
        gap = .032 + .014 * v
        return mix((0, 1.2, s.bite(r, 280 + 50 * v)), (gap, 1., s.bite(r, 335 + 45 * v)), (.085, .75, s.wrench(r, .19, 560 + 130 * v, 1000)), (.09, .8, s.croaks(r, ((0, .8), (.09, 1)), 150 + 25 * v, 200 + 30 * v)), (.05, .4, s.wing(r, .16)))

    def hit(s, r, v):
        # the wing takes it, or the iron foot does
        cry = s.croaks(r, ((0, 1), (.1, .7)), 270, 190, .1) if not v else s.croaks(r, ((0, .7), (.075, 1)), 165, 205, .08)
        iron = mix((.012, .8, s.iron(r, 470, .14)), (.1, .5, s.iron(r, 510, .1))) if not v else mix((0, 1.5, s.iron(r, 345, .2)), (.03, .8, s.wrench(r, .13, 700, 520)), (.15, .6, s.iron(r, 398, .12)))
        return mix((0, .9 - .3 * v, slap(r, .06, 640, .1)), (0, .9 - .3 * v, s.wing(r, .17, 300 + 60 * v)), (0, 1, iron), (.03 + .03 * v, .85 - .15 * v, cry))

    def cast(s, r):
        L = .6; go = .41
        hang = mix((0, .9, s.bough(r, go, 14, 34) * swell(go, .75, .8, .6)), (.05, .5, s.iron(r, 370, .08)), (.24, .4, s.iron(r, 330, .08)), (0, .35, rustle(r, .4, 14, 600, 1900, lambda u: .4 + .6 * u)))
        drop = level(sweep(pink(r, L - go), curve(L - go, (0, 1500), (1, 480)), 1.8)) * np.linspace(.35, 1, n_(L - go)) ** 1.4
        flutter_ = tremble(drop, 38, .6, r, .3)
        feet = mix((0, 1.1, s.bite(r, 235)), (.022, 1., s.bite(r, 282)), (0, 1.1, thump(r, 78, .3, 2.3, 1, 1200)), (.0, .7, crack(r, 1000, .07, .8)))
        climb = s.croaks(r, tuple((.13 * i * (1 - .035 * i), .55 + .1 * i) for i in range(5)), 150, 440, .1, .46)
        debris = mix((0, .7, rustle(r, 1.1, 44, 500, 1800, lambda u: (1 - u) ** 1.1, .04)), (.03, .7, scatter(r, .5, 12, lambda q: mix((0, 1, modal(q, 'wood', q.uniform(330, 800), .04, .3)), (0, .5, crack(q, 1100, .02))), lambda u: (1 - u) ** 1.4)))
        return hall(mix((0, 1., hang), (go, .9, s.iron(r, 420, .12)), (go, 1.2, flutter_), (L, 1.9, feet), (L + .05, .5, s.wrench(r, .22, 520, 800)), (L + .1, 1.2, climb), (L + .02, .6, debris)), r, .2, .4, 3000)

    def death(s, r):
        beat = [(.0 + .072 * i * (1 + .03 * i), 1 - .07 * i, s.wing(r, .1, 330 + 20 * (i % 2))) for i in range(7)]
        cry = s.croaks(r, ((0, .7), (.075, .85), (.15, 1), (.22, 1.1)), 230, 560, .075, .36)
        low = voice(r, .5, curve(.5, (0, 190), (1, 70)), (('a', 0), ('o', .5), ('u', 1)), 1.1, .9, .6, .3, .85, 26, 1.) * env(.5, .04, .1, 1.6)
        bats = scatter(r, .85, 17, s.bat, lambda u: np.sin(np.pi * min(1, .1 + .85 * u)) ** .8, .45)
        chits = scatter(r, .8, 9, lambda q: norm(sweep(noise(q, .025), curve(.025, (0, 2300), (1, 1500)), 7) * env(.025, .003, .004, 2)), lambda u: np.sin(np.pi * u))
        fall_ = mix((0, 1, thump(r, 84, .28, 2, 1, 1000)), (0, .8, s.wing(r, .22, 260)), (.01, 1.5, s.iron(r, 392, .34)), (.085, 1.1, s.iron(r, 470, .28)), (.17, .7, s.iron(r, 398, .2)), (.225, .45, s.iron(r, 474, .15)), (.265, .3, s.iron(r, 396, .12)))
        return hall(mix((0, 1., mix(*beat)), (.01, 1.25, cry), (.5, .8, low), (.3, 1.2, bats), (.35, .3, chits), (.5, .5, s.bough(r, .3, 60, 18) * env(.3, .01, .05)), (.55, .35, rustle(r, 1., 26, 500, 1700, lambda u: 1 - u, .045)), (.88, 1.45, fall_)), r, .2, .45, 3000)
