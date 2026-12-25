"""Three from Arabia and Persia: half a man, a white demon, a serpent king. See build.py for what each part is, kit.py for the tools."""
from kit import *


def through(x, notes, ring=.01, dry=.4):
    """A sound heard through a chest, a skull or a room of its own: resonances at `notes` Hz."""
    o = np.zeros_like(x)
    for i, f in enumerate(notes):
        k = np.exp(-2.3 / (ring * SR)); w = PI2 * f / SR
        y = signal.lfilter([1, 0, -1], [1, -2 * k * np.cos(w), k * k], x); o += y / (y.std() + 1e-9) / (1 + .5 * i)
    return norm(o / (o.std() + 1e-9) + dry * x / (x.std() + 1e-9))


def closing(x, *points, q=.8):
    """A lid coming down on a sound (or lifting off it): low-pass at curve points in Hz."""
    c = curve(len(x) / SR, *points); return sweep(x, np.interp(np.linspace(0, 1, len(x)), np.linspace(0, 1, len(c)), c), q, 'lp')


def hall(x, r, wet=.18, size=.25, dark=4500):
    """kit's room, but only what lies above 300 Hz reaches the walls, so blows stay clean and tails stay clear."""
    y = room(hp(x, 300), r, wet, size, dark)
    return mix(y, x - hp(x, 300))


def cloth(r, d, f=1300):
    x = bp(pink(r, d), f * .4, f * 2.2) * np.clip(.35 + slow(r, d, 38), 0, None); return norm(x)


class nasnas:
    """Half a person. One bare foot, one hand, half a mouth: every word starts and is not finished, every blow comes in two
    unequal halves with a gap down the middle where the rest of it should be. Dry skin, a rag, and dust."""

    def half(s, r, d, *f0, vowel=(('a', 0), ('e', .5), ('i', 1)), cut=.62):
        """A light human voice that stops as if a door shut on it."""
        x = voice(r, d, curve(d, *f0), vowel, .82, .4, .0, .42, .12, 23, 1.3, .05)
        k = int(len(x) * cut); g = np.zeros(len(x)); g[:k] = 1; e = min(n_(.012), k); g[k - e:k] = np.linspace(1, 0, e); g[:n_(.012)] *= np.linspace(0, 1, n_(.012))
        return x * g

    def shade(s, r, d, *f0, vowel=(('i', 0), ('e', .5), ('a', 1))):
        """The other half, which is not there: the same voice with only the breath left."""
        return hp(voice(r, d, curve(d, *f0), vowel, .9, .15, 0, .82, .0, 20, 1.5, .06), 450) * swell(d, .35, 1, 1.4)

    def palm(s, r, f=1000, d=.05):
        return norm(sweep(noise(r, d), curve(d, (0, f * 1.5), (1, f * .7)), 1.5) * env(d, .0006, .002, 4))

    def foot(s, r, k=1.):
        return mix((0, 1, thump(r, 125 * k, .09, 1.7, .9, 1500)), (0, .6, s.palm(r, 620 * k, .04)), (.02, .3, cloth(r, .09) * env(.09, .01)))

    def strike(s, r, v):
        gap = .11
        return mix((0, 1, s.palm(r, 950 + 200 * v)), (0, .55, modal(r, 'wood', 380 + 60 * v, .05)), (.0, .35, thump(r, 130, .1, 1.7, .4, 1200)),
                   (gap, .62, s.palm(r, 1350 + 200 * v, .04)), (gap, .3, modal(r, 'wood', 640 + 60 * v, .04)), (.02, .3, cloth(r, .2) * env(.2, .01)),
                   (.03, .55, s.half(r, .16, (0, 270 + 40 * v), (1, 350 + 30 * v))), (gap + .06, .38, s.shade(r, .3, (0, 400 + 40 * v), (1, 300))))

    def hit(s, r, v):
        return mix((0, .8, s.palm(r, 760 + 160 * v, .06)), (0, .4, modal(r, 'bone', 460 + 60 * v, .04)), (.015, .85, s.half(r, .22, (0, 420 - 50 * v), (.6, 300 - 30 * v), (1, 250), vowel=(('o', 0), ('a', .3), ('e', 1)), cut=.6)),
                   (.17 + .02 * v, .5, s.foot(r, 1.1)), (.32, .32, s.foot(r, 1.25)))

    def cast(s, r):
        L = .6
        rip = sum(bp(noise(r, .5), f, f * 1.7) for f in (600, 1300)); d = .5
        rip = norm(rip * np.clip(slow(r, d, 70) + .2, 0, None) * np.linspace(.1, 1, n_(d)) ** 1.6)
        # two voices start as one, a unison, and slide off each other
        a = voice(r, d + .06, curve(d + .06, (0, 230), (.5, 240), (1, 330)), (('m', 0), ('e', .5), ('a', 1)), .85, .35, 0, .35, .2, 23, 1.3, .03) * np.linspace(.2, 1, n_(d + .06))
        b = voice(r, d + .06, curve(d + .06, (0, 230), (.5, 222), (1, 176)), (('m', 0), ('o', .5), ('a', 1)), .95, .35, 0, .45, .2, 19, 1.3, .03) * np.linspace(.2, 1, n_(d + .06))
        pop = mix((0, 1, bubble(r, 420, .06)), (0, 1, s.palm(r, 850, .06)), (0, .7, modal(r, 'wood', 300, .08)), (0, .6, thump(r, 95, .18, 2, .5, 1100)))
        word = ((0, 300), (.4, 370), (1, 280))
        return hall(mix((0, .35, s.foot(r)), (.1, .65, rip), (.04, .55, a), (.04, .5, b), (L, 1.7, pop), (L + .06, .4, cloth(r, .3) * env(.3, .01)),
                        (L + .16, .9, s.foot(r, 1.05)), (L + .25, .75, s.foot(r, .86)),                       # now there are two feet
                        (L + .36, .8, s.half(r, .26, *word)), (L + .36 + .2, .75, s.shade(r, .34, *word)), (L + .85, .45, s.foot(r, 1.1)), (L + .92, .4, s.foot(r, .9))), r, .2)

    def death(s, r):
        gasp = s.half(r, .2, (0, 300), (1, 440), cut=.7)
        call = s.half(r, .34, (0, 460), (.4, 380), (1, 200), vowel=(('a', 0), ('o', .6), ('u', 1)), cut=.8)
        other = s.shade(r, .95, (0, 210), (.35, 330), (1, 620), vowel=(('u', 0), ('a', .3), ('i', 1)))
        dust = norm(lp(noise(r, .5), 1700)) * env(.5, .03, .02, 2.4)
        return hall(mix((0, .8, gasp), (.02, .7, s.foot(r)), (.19, .85, s.foot(r, 1.15)), (.2, .85, call), (.33, .6, s.foot(r, .95)),
                        (.54, 1.2, mix(thump(r, 98, .2, 2, .9, 1500), (0, .8, s.palm(r, 560, .09)), (.02, .5, modal(r, 'bone', 420, .06)))), (.55, .5, cloth(r, .3) * env(.3, .01)), (.56, .3, dust),
                        (.6, .35, s.palm(r, 900, .04)), (.6, .75, other), (.92, .3, scatter(r, .5, 7, lambda q: modal(q, 'wood', q.uniform(500, 900), .03), lambda u: 1 - u))), r, .26)


class whitediv:
    """A mountain with hair on it. A huge slow chest in a cave, an iron club, and the dark: when he strikes, the top goes off
    every sound as if a lid came down. At his death the lid lifts."""

    def chest(s, r, d, *f0, mouth=(('u', 0), ('o', .3), ('a', .55), ('o', 1)), breath=.45, growl=.45):
        x = voice(r, d, curve(d, *f0), mouth, 1.55, .6, .7, breath, growl, curve(d, (0, 17), (1, 11)), 1.1)
        return through(x, (270, 460, 820), .007, 1.) * .55

    def club(s, r, k=1., ring=.45):
        iron = mix((0, 1, modal(r, 'bronze', 236 * k, ring, .2, .04)), (0, .55, modal(r, 'bronze', 251 * k, ring * .8, 0, .05)))
        return mix((0, .7, thump(r, 82 * k, .24, 2.5, .9, 1500)), (0, 1.1, lp(iron, 2400)), (0, .8, modal(r, 'stone', 330 * k, .07)))

    def lid(s, r, d, top=3200, end=260):
        """The light going: air that is shut away."""
        return norm(sweep(pink(r, d), curve(d, (0, top), (.25, top * .35), (1, end)), 1., 'lp') * env(d, .004, d * .1, 1.5))

    def strike(s, r, v):
        club = mix((0, 1, thump(r, 96, .15, 2.2, .8, 1500)), (0, 1.5, s.club(r, 1.12 + .16 * v, .6)))
        rubble = scatter(r, .3, 8, lambda q: modal(q, 'stone', q.uniform(400, 950), .05), lambda u: (1 - u) ** 1.4)
        x = mix((0, 1, club), (.02, .6, rubble), (.07, 1.5, s.chest(r, .5, (0, 100 + 16 * v), (.3, 122 + 16 * v), (1, 70), mouth=(('o', 0), ('a', .3), ('u', 1))) * env(.5, .05, .1, 1.5)))
        return hall(closing(x, (0, 12000), (.05, 6000), (.22, 1500), (.6, 620), (1, 420)), r, .16, .4, 1200)

    def hit(s, r, v):
        fur = norm(lp(noise(r, .13), 850 + 200 * v) * env(.13, .003, .01, 2.4))
        return mix((0, 1, fur), (0, .4, thump(r, 92, .14, 1.7, .4, 900)), (.03, .95, s.chest(r, .4, (0, 128 - 18 * v), (.2, 140 - 20 * v), (.5, 100), (1, 84), mouth=(('m', 0), ('a', .25), ('u', 1)), breath=.6) * env(.4, .03, .05, 1.8)),
                   (.02, .22, cloth(r, .3, 1500) * env(.3, .02)))

    def cast(s, r):
        L = .53
        heave = s.chest(r, L, (0, 70), (.7, 130), (1, 155), growl=.65) * np.linspace(.15, 1, n_(L)) ** 1.1
        swing = whoosh(r, .3, 240, 900, 380, 1.3, .85)
        d = 1.5
        night = norm(closing(pink(r, d) + .3 * noise(r, d), (0, 3600), (.12, 900), (.4, 330), (1, 230)) * env(d, .004, .25, 1.4) * (1 + .4 * slow(r, d, 6)))
        blind = sum(np.roll(fit(voice(r, .5, curve(.5, (0, f), (1, f * .8)), (('a', 0), ('i', .5), ('u', 1)), 1., .1, 0, .9) * swell(.5, .4), d), n_(t)) for t, f in ((.18, 160), (.42, 190), (.7, 140)))
        return hall(mix((0, .9, heave), (L - .27, .6, swing), (L, 1.6, s.club(r, .92, .9)), (L, .6, night), (L + .05, 1.4, s.chest(r, 1.1, (0, 120), (.2, 138), (1, 58)) * env(1.1, .05, .3, 1.5)),
                        (L, .32, lp(blind, 2600)), (L + .02, .5, scatter(r, .8, 24, lambda q: modal(q, 'stone', q.uniform(350, 900), .05), lambda u: (1 - u) ** 1.7))), r, .34, .7, )

    def death(s, r):
        reel = s.chest(r, .5, (0, 120), (.3, 190), (1, 105), mouth=(('o', 0), ('a', .35), ('o', 1))) * env(.5, .03, .15, 1.3)
        out = 1.05
        dark = norm(closing(pink(r, out), (0, 240), (.5, 700), (1, 2600)) * swell(out, .55, 1.1, 1.3))
        sigh = s.chest(r, .95, (0, 98), (.3, 88), (1, 50), mouth=(('o', 0), ('u', .5), ('m', 1)), breath=.75, growl=.6) * swell(.95, .2, 1, 1.5)
        dawn = choir(r, 1.3, (220, 277, 330, 440), 'a', .95, .45) * swell(1.3, .28, 1.4, 1.4)
        return hall(mix((0, 1.2, reel), (.05, .4, dark), (.3, .5, mix(modal(r, 'bronze', 236, .6, .2), (.09, .5, modal(r, 'bronze', 240, .4, .2)), (.16, .3, modal(r, 'bronze', 243, .3, .2)))),   # the club, let go
                        (.40, .9, thump(r, 84, .24, 2.1, .8, 1200)), (.56, 1.5, thump(r, 62, .45, 2.3, .8, 1000)), (.57, .6, scatter(r, .7, 22, lambda q: modal(q, 'stone', q.uniform(300, 850), .05), lambda u: (1 - u) ** 1.6)),
                        (.6, 1.1, sigh), (.5, .75, dawn)), r, .32, .7)


class zahhak:
    """A king with a snake on each shoulder. The king hardly speaks and never shouts; the snakes, one shrill and one coarse,
    talk across each other and bite by turns. Under them, iron: the chain that waits for him on Damavand."""

    def snake(s, r, d, which, *shape):
        """which 0: thin, quick, spitting. which 1: fat, slow, with gravel in it."""
        f = (2500, 1350)[which]; pts = shape or ((0, .8), (.35, 1.15), (1, .7))
        x = sweep(noise(r, d), curve(d, *[(u, f * m) for u, m in pts]), 1.5) + (.5 if which else .2) * sweep(noise(r, d), curve(d, *[(u, f * .42 * m) for u, m in pts]), 4)
        return norm(tremble(x, (61, 27)[which] * curve(d, (0, .8), (.4, 1.2), (1, .7)), (.45, .8)[which], r, .5))

    def fang(s, r, which):
        f = (760, 520)[which]
        return mix((0, 1, crack(r, f * 1.9, .03, .8)), (.0, .7, modal(r, 'bone', f, .035, .4)), (.004, .6, norm(bp(noise(r, .05), f * .7, f * 2) * env(.05, .001, .003, 3))))

    def king(s, r, d, *f0, mouth=(('m', 0), ('o', .35), ('a', .6), ('m', 1)), breath=.2):
        return through(voice(r, d, curve(d, *f0), mouth, 1.05, .22, .25, breath, .18, 19, 1.15, .015), (480, 900), .004, 1.6) * .5

    def link(s, r, k=1., ring=.12):
        return lp(mix((0, 1, modal(r, 'bronze', 520 * k, ring, .4, .08)), (.006, .6, modal(r, 'bronze', 700 * k, ring * .7, .2, .08))), 3600)

    def chain(s, r, d, count, shape=lambda u: 1., k=1.):
        """Links following each other over an edge: evenly enough to count, not evenly enough to be a machine."""
        return norm(mix(*[(d * (i + r.uniform(-.3, .3)) / count + .002 * count, (.4 + .6 * r.uniform()) * max(0, float(shape(i / count))), s.link(r, k * r.uniform(.72, 1.25), .07)) for i in range(count)]))

    def strike(s, r, v):
        a, b = (0, 1) if v == 0 else (1, 0)
        return mix((0, 1, s.fang(r, a)), (.06, .85, s.fang(r, b)), (0, .4, thump(r, 112, .13, 1.8, .4, 1100)), (.01, .5, s.snake(r, .26, a) * env(.26, .008, .03, 1.8)), (.07, .5, s.snake(r, .3, b) * env(.3, .01, .04, 1.8)),
                   (.1, .17, s.chain(r, .2, 4)), (.08, .42, s.king(r, .32, (0, 112), (.4, 124 + 8 * v), (1, 96)) * swell(.32, .3, 1, 1.4)))

    def hit(s, r, v):
        return mix((0, .8, norm(bp(noise(r, .07), 350, 1300) * env(.07, .001, .004, 3))), (0, .65, s.link(r, .9 + .2 * v)), (.045, .35, s.chain(r, .16, 4)),
                   (.02, .33, s.snake(r, .3, 1 - v, (0, 1.2), (.2, 1.35), (1, .7)) * env(.3, .01, .03, 1.7)), (.13, .25, s.snake(r, .28, v) * env(.28, .02, .03, 1.7)),
                   (.02, 1.15, s.king(r, .34, (0, 150 + 14 * v), (.25, 162 + 14 * v), (1, 112), mouth=(('a', 0), ('o', .4), ('m', 1))) * env(.34, .02, .05, 1.7)))

    def cast(s, r):
        L = .58; d = L
        def weave(phase): return np.clip(.55 + .45 * np.sin(PI2 * (2.4 * t_(d) + 3 * t_(d) ** 2) + phase), 0, 1) * np.linspace(.15, 1, n_(d)) ** 1.2
        chant = s.king(r, .62, (0, 98), (.3, 98), (.36, 116), (.62, 116), (.7, 131), (1, 147), mouth=(('m', 0), ('a', .22), ('o', .36), ('a', .55), ('i', .72), ('a', 1))) * np.linspace(.4, 1, n_(.62))
        bites = mix((0, 1.5, s.fang(r, 1)), (0, .8, s.fang(r, 0)), (.107, 1.1, s.fang(r, 0)), (.214, .9, s.fang(r, 1)))
        return hall(mix((0, .75, s.snake(r, d, 0, (0, .55), (1, 1.2)) * weave(0)), (0, .75, s.snake(r, d, 1, (0, .6), (1, 1.3)) * weave(np.pi)), (0, 1.1, chant),
                        (L, 1.6, bites), (L, 1.1, thump(r, 84, .28, 2.1, .6, 1200)), (L + .02, .75, s.snake(r, .5, 1) * env(.5, .01, .06, 1.6)), (L + .12, .6, s.snake(r, .6, 0) * env(.6, .01, .06, 1.7)),
                        (L + .1, .9, s.king(r, .95, (0, 147), (.3, 131), (1, 87), mouth=(('a', 0), ('o', .4), ('m', 1))) * env(.95, .05, .2, 1.5)), (L + .3, .25, s.chain(r, .7, 9, lambda u: 1 - u))), r, .26, .5)

    def death(s, r):
        run = s.chain(r, .17, 11, lambda u: .5 + .5 * u, 1.15)
        yank = mix((0, 1, s.link(r, .62, .45)), (.013, .8, s.link(r, .8, .3)), (.03, .7, s.link(r, .7, .35)), (0, .8, crack(r, 1000, .05, .6)))
        shout = s.king(r, .46, (0, 150), (.2, 245), (.6, 205), (1, 120), mouth=(('o', 0), ('a', .25), ('a', .7), ('o', 1)), breath=.3) * env(.46, .015, .15, 1.3)
        writhe = lambda w, d: s.snake(r, d, w, (0, 1), (.2, 1.4), (.4, .8), (.6, 1.3), (1, .5)) * swell(d, .3, .7, 1.3) * np.clip(.65 + .5 * np.sin(PI2 * 6 * t_(d) + 2 * w), 0, 1.2)
        drag = s.chain(r, .85, 17, lambda u: 1 - .6 * u, .8)
        return hall(mix((0, .55, run), (.17, 1., yank), (.17, 1.1, shout), (.04, .5, writhe(0, .62)), (.02, .55, writhe(1, .72)), (.40, .6, s.link(r, .66, .3)),
                        (.52, 1.4, thump(r, 72, .36, 2.2, .8, 1200)), (.52, .6, s.link(r, .5, .5)), (.62, .55, drag), (.66, .7, s.king(r, .8, (0, 118), (1, 62), mouth=(('o', 0), ('u', .5), ('m', 1)), breath=.55) * env(.8, .05, .1, 1.4)),
                        (.95, .22, s.snake(r, .55, 0, (0, .9), (1, .45)) * swell(.55, .2)), (1.5, .5, s.link(r, .58, .4))), r, .28, .5)
