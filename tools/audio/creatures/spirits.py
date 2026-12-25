"""Jinn, a ghoul, and the gate guardians. See build.py for what each part is, kit.py for the tools; the jinn who share
one body or one arm are in jinn.py."""
from kit import *
from flying import level, reed, body, ticks, creak, rustle, rip, fwoomp


class djinn:
    """Smokeless fire in a brass lamp: soft flames with no crackle, a whisper heard down the spout, a lid that rings."""

    def brass(s, r, x, f=470, wet=.75): return body(x, r, 'bronze', f, .16, wet)

    def lid(s, r, f=690, ring=.35):     # a small lid rocks on its rim
        return mix(*[(t, g, modal(r, 'bronze', f * k, ring * (.4 + .6 * g), .12, .01)) for t, g, k in ((0, 1, 1), (.07, .5, 1.05), (.125, .32, 1), (.165, .2, 1.05), (.195, .12, 1))])

    def whisper(s, r, d, f, mouth): return level(fit(s.brass(r, voice(r, d, f, mouth, 1.05, .3, 0, .62, 0, 30, 1.6, .03), 520, .5), d))

    def lick(s, r, d, f0, f1): return level(reed(pink(r, d), curve(d, (0, f0), (.2, f1), (1, f0 * .7)) * (1 + .1 * slow(r, d, 16)), 2.2) * env(d, .008, d * .1, 1.9) * (1 + .8 * slow(r, d, 24)))

    def strike(s, r, v):
        f = (560, 640)[v]
        return room(hp(mix((0, .35, fwoomp(r, .16, 380, 1200, 21)), (0, 1.5 + .4 * v, modal(r, 'bronze', f, .3 - .12 * v, .2)), (.15 * v, .6 * v, s.lid(r, 760, .25)), *[(t, 1.3 - .15 * i, s.lick(r, .17, k * .5, k)) for i, (t, k) in enumerate(zip((0, .07, .135, .19), ((700, 930, 1240, 1560), (1700, 1000, 640, 430))[v]))],
                        (.06, .6, s.whisper(r, .3, curve(.3, (0, 190 + 60 * v), (1, 130)), (('i', 0), ('a', .5), ('u', 1))) * env(.3, .03))), 420, 4), r, .05)

    def hit(s, r, v):   # a flame in a draught: it ducks, flutters, stands up again
        d = .36 - .06 * v; gut = curve(d, *(((0, 1), (.2, .25), (.38, .9), (.52, .35), (.7, .6), (1, 0)), ((0, 1), (.3, .6), (.45, .1), (.62, .75), (1, 0)))[v])
        return mix((0, 1.5, level(reed(pink(r, d), curve(d, *(((0, 900), (.2, 420), (.4, 800), (1, 380)), ((0, 560), (.35, 1500), (.6, 900), (1, 1250)))[v]), 2.2)) * gut), (0, .8, modal(r, 'bronze', 830 - 180 * v, .16, .1)), (0, .4, thump(r, 150, .08, 1.5, 1, 900)),
                   (.02, .75, s.whisper(r, .28, curve(.28, (0, 270 - 90 * v), (1, 150 + 80 * v)), (('u', 0), ('i', 1)) if v else (('a', 0), ('u', 1))) * env(.28, .015)))

    def cast(s, r):
        L = .48
        rub = level(reed(noise(r, .4), curve(.4, (0, 700), (.25, 1100), (.5, 700), (.75, 1300), (1, 900)), 1.2)) * (.3 + .7 * np.abs(np.sin(PI2 * 2.4 * t_(.4))))
        out = s.lick(r, .4, 300, 900) [::-1]
        leaps = mix(*[(t, g, mix((0, 1, fwoomp(r, .42, 360 * k, 1300 * k, 19)), (0, .6, modal(r, 'bronze', 466 * k, .5, .1)), (.02, .9, s.lick(r, .4, 380 * k, 1200 * k)))) for t, g, k in ((0, 1.25, 1), (.17, .75, 1.19), (.33, .6, 1.41))])
        spell = s.whisper(r, 1., curve(1., (0, 150), (.3, 220), (.6, 185), (1, 110)), (('u', 0), ('a', .25), ('i', .5), ('a', .7), ('u', 1))) * env(1., .03, .3, 1.5)
        return room(mix((0, .55, s.brass(r, rub, 610)), (.05, .9, out), (L, 1.6, leaps), (L, .7, spell), (L + .95, .2, s.lid(r, 720))), r, .24, .5, 3000)

    def death(s, r):
        gasp = s.whisper(r, .42, curve(.42, (0, 170), (.4, 310), (1, 240)), (('u', 0), ('a', .4), ('i', 1))) * swell(.42, .4, 1, 1.5)
        d = .58; spin = np.sin(PI2 * np.cumsum(curve(d, (0, 4), (1, 19))) / SR)     # drawn in: it turns faster, and the lamp fills
        drawn = level(reed(pink(r, d), curve(d, (0, 420), (.5, 800), (1, 2300)) * (1 + .22 * spin), 2.2) * (1 + .7 * spin)) * swell(d, .86, 1.2, .8)
        shut = mix((0, 1, modal(r, 'bronze', 520, .8, .3)), (0, .5, thump(r, 150, .1, 1.5, .8, 1500)), (.09, .7, s.lid(r, 700, .5)))
        rock = mix(*[(t, g, modal(r, 'bronze', 395 * k, .35, .05, .01)) for t, g, k in ((.27, .4, 1), (.45, .3, 1.06), (.6, .2, 1), (.72, .13, 1.06), (.81, .08, 1))])
        return room(mix((0, 1.3, gasp), (0, .7, s.lick(r, .4, 380, 1000)), (.1, 1.5, s.brass(r, drawn, 480, .5)), (.67, 1.25, shut), (.67, .9, rock), (.8, .5, s.whisper(r, .7, curve(.7, (0, 140), (1, 90)), (('o', 0), ('u', 1))) * swell(.7, .25))), r, .22, .5)


class ghoul:
    """An ivory mask that giggles, with something wet behind it. Yelps like a hyena, long nails, a drag across the floor."""

    def yip(s, r, d, f, top=1.6):       # a hyena's voice flips up and falls back
        return voice(r, d, curve(d, (0, f), (.3, f * top), (.55, f * top * .92), (1, f * .7)), (('u', 0), ('a', .35), ('e', .7), ('o', 1)), .8, .5, .25, .12, .35, 38, 1.3) * env(d, .012, d * .25, 1.5)

    def gurgle(s, r, d, f=95): return level(voice(r, d, f, (('o', 0), ('u', .5), ('o', 1)), 1.1, .9, .4, .3, .85, 21) + .5 * fit(bubbles(r, d, int(34 * d) + 2, 260, 700, lambda u: 1), d))

    def nails(s, r, d, rate=70, f=900): return level(fit(body(ticks(r, d, rate, .8), r, 'bone', f, .022), d))

    def mask(s, r, f=520): return mix((0, 1, modal(r, 'bone', f, .06, .3)), (.028, .4, modal(r, 'bone', f * 1.3, .04, .3)))

    def strike(s, r, v):
        rake = mix(*[(i * .016, 1 - .1 * i, rip(r, .15 + .03 * v, 1500 - 160 * i + 250 * v, 420 + 200 * v, 95)) for i in range(4)])
        wet = bubbles(r, .16, 9, 300, 900)
        return mix((0, 1.4, rake), (0, .6, thump(r, 130, .1, 1.7, 1, 1000)), (.02, .35, wet), (.06, .8, s.yip(r, .19, 300 + 70 * v)), (.23, .5, s.yip(r, .13, 360 - 60 * v, 1.4)))

    def hit(s, r, v):
        return mix((0, 1.3, s.mask(r, 470 + 130 * v)), (.01, 1., s.yip(r, .2, 430 - 90 * v, 1.5)), (.14, .5, s.gurgle(r, .2, 110) * env(.2, .02)), (0, .3, rustle(r, .2, 7, 500, 1500, big=.05)))

    def cast(s, r):
        L = .47
        hum = voice(r, .4, curve(.4, (0, 196), (.3, 220), (.45, 247), (.75, 220), (1, 208)), (('m', 0), ('m', 1)), 1., .05, 0, .12, 0, 30, 1.8, .012) * swell(.4, .5, .7, .7)
        steps = mix((.03, .7, modal(r, 'wood', 300, .05, .3)), (.21, .8, modal(r, 'wood', 270, .05, .3)))       # a friendly traveller with a stick
        rake = mix(*[(i * .022, 1 - .1 * i, rip(r, .2, 1700 - 170 * i, 400, 90)) for i in range(4)])
        snarl = voice(r, .55, curve(.55, (0, 160), (.15, 330), (1, 105)), (('i', 0), ('a', .2), ('o', 1)), .95, .85, .5, .2, .6, 31, 1.1) * env(.55, .012, .12, 1.5)
        giggle = mix(*[(t, g, s.yip(r, .12, f, 1.45)) for t, g, f in ((0, .8, 390), (.13, .9, 430), (.25, .7, 400), (.38, .55, 350), (.53, .35, 300))])
        return room(mix((0, .9, hum), (0, .6, steps), (L, 1.8, rake), (L, 1.1, thump(r, 100, .22, 2.2, .9, 1200)), (L, .7, s.mask(r, 430)), (L, 1.5, snarl), (L + .42, .85, giggle)), r, .16, .4)

    def death(s, r):
        shriek = voice(r, .5, curve(.5, (0, 330), (.25, 640), (.6, 560), (1, 190)), (('u', 0), ('a', .3), ('i', .7), ('o', 1)), .85, .75, .3, .2, .5, 36, 1.2) * env(.5, .015, .15, 1.3)
        d = .8; drag = s.nails(r, d, curve(d, (0, 55), (.4, 110), (.7, 60), (1, 130)), 760) * curve(d, (0, .4), (.15, 1), (.35, .35), (.5, 1), (.8, .9), (1, 0))
        drag = sweep(drag, curve(d, (0, 3200), (.6, 1800), (1, 420)), .7, 'lp')      # pulled under: the light and the treble go
        below = voice(r, .85, curve(.85, (0, 240), (.25, 290), (1, 78)), (('a', 0), ('o', .4), ('u', 1)), 1.05, .85, .4, .25, .6, 24) * env(.85, .04, .3, 1.2)
        below = sweep(below, curve(.85, (0, 3000), (.5, 1300), (1, 300)), .8, 'lp')
        return cave(mix((0, 1.3, shriek), (.37, 1., thump(r, 98, .2, 1.8, 1, 1100)), (.375, .8, s.mask(r, 400)), (.45, .5, s.mask(r, 560)), (.43, 1.6, drag), (.5, 1.1, below),
                        (1.18, .7, thump(r, 90, .3, 1.5, .4, 500)), (1.2, .4, bubbles(r, .5, 12, 260, 620))), r, .2)


class girtablilu:
    """The scorpion at the sunrise gate: many hard feet, a shell that clacks, pincers, a bronze sun. A soldier's short bark."""

    def feet(s, r, d, rate=34, f=880): return level(fit(mix((0, 1, body(ticks(r, d, rate, .45), r, 'bone', f, .018)), (0, .6, body(ticks(r, d, rate, .6), r, 'wood', f * 1.5, .012))), d))

    def pincer(s, r, f=700): return mix((0, .7, modal(r, 'wood', f, .035, .5)), (.024, 1, modal(r, 'bone', f * .82, .05, .5)))

    def bark(s, r, d, f): return voice(r, d, f, (('o', 0), ('a', .25), ('u', 1)), 1.12, .45, .2, .15, .2, 29, 1.3) * env(d, .012, d * .2, 1.7)

    def sun(s, r, f=262, ring=1.4): return mix((0, 1, modal(r, 'bronze', f, ring, .05, .012)), (.004, .6, modal(r, 'bronze', f * 1.012, ring * .8, 0, .012)), (0, .35, modal(r, 'bell', f * 2, ring * .5, 0)))

    def strike(s, r, v):    # the sting goes in like an awl through a shield; the feet dance back
        thock = mix((0, 1, modal(r, 'wood', 420 + 90 * v, .07, .8)), (0, .7, thump(r, 145, .09, 2, 1, 1800)), (.012, .5, modal(r, 'bone', 1050 - 150 * v, .03, .3)))
        return mix((0, 1.5, thock), (.045, .45, s.bark(r, .2, curve(.2, (0, 150 + 25 * v), (.3, 190), (1, 110)))), (.07, 1.1, s.feet(r, .26, curve(.26, (0, 60 - 14 * v), (1, 28)), 900 + 150 * v) * env(.26, .01)),
                   (.17 + .05 * v, .3, bubble(r, 560)), (.27, .2, bubble(r, 720)))

    def hit(s, r, v):
        return mix((0, 1, modal(r, 'bone', 360 + 70 * v, .07, .7)), (0, .5, modal(r, 'bronze', 780 - 90 * v, .13, .1)), (.05 + .03 * v, .9, s.pincer(r, 640)), (.1 + .05 * v, .8, s.pincer(r, 740)),
                   (.02, .35, s.bark(r, .16, 165 - 20 * v)), (.12, .5, s.feet(r, .16, 40) * env(.16, .01)))

    def cast(s, r):
        L = .6
        march = s.feet(r, .56, curve(.56, (0, 16), (1, 52)), 760) * swell(.56, .95, .7, 1)
        hinge = fit(creak(r, .5, curve(.5, (0, 30), (.6, 75), (1, 120)), 390, 'bronze', .1), .55) * swell(.55, .85, 1.1, 1)
        bars = mix(*[(t, g, mix((0, 1, modal(r, 'bronze', f, .3, .4)), (0, .5, modal(r, 'wood', f * .8, .08, .3)))) for t, g, f in ((0, 1, 330), (.05, .7, 415), (.115, .55, 370))])
        return room(mix((0, .8, march), (0, .5, hinge), (L, 1.6, bars), (L, 1.1, thump(r, 84, .28, 2.1, .9, 1400)), (L, 1.2, s.sun(r)), (L + .03, .7, s.bark(r, .45, curve(.45, (0, 130), (.3, 175), (1, 105)))), (L + .16, .4, s.pincer(r, 560)), (L + .25, .35, s.pincer(r, 620))), r, .26, .6, 3200)

    def death(s, r):
        cry = voice(r, .4, curve(.4, (0, 190), (.3, 270), (1, 120)), (('o', 0), ('a', .3), ('u', 1)), 1.1, .7, .3, .2, .4, 31) * env(.4, .015, .1, 1.4)
        tail = mix(*[(.37 + t, g, mix((0, 1, modal(r, 'bone', f, .06, .6)), (0, .5, thump(r, f * .32, .1, 1.7, .8, 1300)))) for t, g, f in ((0, 1.1, 330), (.04, .8, 410), (.075, .65, 480), (.105, .55, 560), (.13, .8, 640))])
        curl = creak(r, .5, curve(.5, (0, 70), (.5, 34), (1, 12)), 620, 'bone', .03)
        d = 1.5; dusk = fit(s.sun(r, 330, 1.7), d); dusk = pitch(dusk, 1); wane = np.cumsum(curve(d, (0, 1.06), (.4, .93), (1, .78)) * 1.); dusk = np.interp(np.minimum(wane, len(dusk) - 1), np.arange(len(dusk)), dusk)
        return room(mix((0, 1.3, cry), (0, 1.1, s.feet(r, .36, curve(.36, (0, 30), (1, 70)), 820)), (.05, .75, dusk * swell(d, .12, 1, 1.2)), (0, 1.3, tail), (.27, .6, thump(r, 90, .2, 1.8, .8, 1200)),
                        (.5, .7, curl), (.95, .4, s.pincer(r, 520)), (1.2, .22, s.pincer(r, 470)), (1.05, .3, s.feet(r, .5, curve(.5, (0, 18), (1, 5)), 700))), r, .22, .5, 3200)


class humbaba:
    """Keeper of the Cedar Forest, half a tree. Hollow trunks, green boughs that groan and split, needles, a voice in a log."""

    def log(s, r, f=190, ring=.16): return mix((0, 1, modal(r, 'wood', f, ring, .25, .03)), (.004, .5, modal(r, 'wood', f * 1.41, ring * .7, .1, .03)))

    def needles(s, r, d, n, shape=lambda u: (1 - u) ** 1.2): return rustle(r, d, n, 700, 2300, shape, .05)

    def split(s, r, f=900): return mix((0, 1, crack(r, f * 1.5, .035, .2)), (0, .9, modal(r, 'wood', f * .5, .05, .5)), (.018, .5, crack(r, f, .03, .3)))

    def throat(s, r, d, f, mouth=(('u', 0), ('o', .4), ('u', 1))): return level(fit(body(voice(r, d, f, mouth, 1.7, .7, .45, .15, .6, 17, 1.4), r, 'wood', 230, .09, .45), d))

    def strike(s, r, v):
        return room(mix((0, 1.3, s.log(r, 215 + 45 * v)), (0, .35, thump(r, 96, .14, 2, .6, 900)), (.004, .8, s.split(r, 800 + 250 * v)), (.06 + .02 * v, .6, s.split(r, 1100 - 250 * v)), (.03 + .05 * v, .8, s.log(r, 300 - 60 * v)), (.08, .6, s.needles(r, .45, 20)),
                        (.05, .45, s.throat(r, .32, curve(.32, (0, 78 + 12 * v), (1, 60))) * env(.32, .03))), r, .1, .3, 2200)

    def hit(s, r, v):   # an axe, and the shudder up the trunk
        sh = creak(r, .26, curve(.26, (0, 46), (1, 15)), 300 + 60 * v, 'wood', .05)
        return mix((0, 1.4, modal(r, 'wood', 380 + 110 * v, .07, .7)), (0, .7, s.log(r, 175 + 20 * v, .12)), (.04, .7, sh * env(len(sh) / SR, .01)), (.05, .3, s.needles(r, .28, 9)), (.03, .5, s.throat(r, .25, 88 - 14 * v) * env(.25, .03)))

    def cast(s, r):
        L = .5
        seven = mix(*[(t, .5 + .07 * i, s.log(r, f, .22)) for i, (t, f) in enumerate(zip((0, .09, .17, .245, .315, .38, .44), (196, 233, 262, 311, 349, 415, 466)))])     # seven lights, seven trunks
        rise = creak(r, .46, curve(.46, (0, 14), (1, 80)), 340, 'wood', .06)
        roar = s.throat(r, 1., curve(1., (0, 70), (.18, 112), (.5, 98), (1, 55)), (('u', 0), ('a', .2), ('o', .6), ('u', 1))) * env(1., .02, .25, 1.4)
        wood = mix((0, 1, s.log(r, 150, .35)), (0, .8, s.log(r, 262, .3)), (.02, .6, s.split(r, 800)), (.07, .5, s.split(r, 1050)))
        return room(mix((0, .9, seven), (0, .4, rise), (L, 1.8, wood), (L, 1.2, thump(r, 68, .4, 2.4, .8, 1100)), (L, 1.4, roar), (L + .02, .7, s.needles(r, 1.1, 70))), r, .22, .5, 2400)

    def death(s, r):
        lean = creak(r, .5, curve(.5, (0, 9), (.5, 30), (1, 115)), 270, 'wood', .08, .4)
        lights = mix(*[(.06 + i * .066, .5 - .04 * i, modal(r, 'wood', f, .2, .02, .02)) for i, f in enumerate((587, 523, 440, 392, 330, 294, 247))])
        air = level(reed(pink(r, .4), curve(.4, (0, 300), (1, 1000)), 1.)) * swell(.4, .92, 2.2, 1)
        crash = mix((0, .8, thump(r, 62, .4, 2.2, .8, 900)), (0, 1.2, s.log(r, 158, .4)), (.02, 1., s.log(r, 235, .3)), (.03, 1.1, s.split(r, 700)), (.085, .9, s.split(r, 1000)), (.15, .8, s.split(r, 820)), (.17, .6, s.log(r, 330, .15)), (.2, .5, s.log(r, 160, .2)), (.29, .3, s.split(r, 1150)))
        return room(mix((0, 1.7, lean), (.24, .7, s.split(r, 760)), (.33, .8, s.split(r, 620)), (0, 1., lights), (.02, .8, s.throat(r, .8, curve(.8, (0, 92), (.4, 104), (1, 48)), (('o', 0), ('a', .3), ('u', 1))) * env(.8, .05, .25, 1.4)),
                        (.17, .7, air), (.545, 1.8, crash), (.58, .6, s.needles(r, 1.4, 90, lambda u: (1 - u) ** 1.6)), (1.1, .25, s.log(r, 240, .12)), (1.28, .16, s.log(r, 290, .1))), r, .1, .5, 2200)


class ifrit:
    """A grudge in iron fetters: real fire that spits, dragging chain, a hoarse human rage. When he goes, only ash."""

    def chain(s, r, d, n, shape=lambda u: 1 - u, f=520):
        return norm(scatter(r, d, n, lambda q: mix((0, 1, modal(q, 'coin', q.uniform(f, f * 1.9), q.uniform(.035, .09), .35, .1)), (.009, .5, modal(q, 'bronze', q.uniform(f * .6, f), .05, .2, .1))), shape))

    def rage(s, r, d, f, mouth=(('o', 0), ('a', .3), ('o', 1)), g=.45): return level(drive(lp(voice(r, d, f, mouth, 1.18, .55, .35, .08, g, 44, 1.1), 3000) * 2, 1.5))

    def blaze(s, r, d, crackle=40): return level(mix((0, 1, fire(r, d, 0, 1.)), (0, .6, level(reed(pink(r, d), 800 + 300 * slow(r, d, 6), 1.3) * np.clip(.55 + .9 * slow(r, d, 15), .05, 2))),
                                                     (0, .45, scatter(r, d * .95, max(1, int(crackle * d)), lambda q: crack(q, q.uniform(1100, 3000), .014), lambda u: 1))))

    def strike(s, r, v):
        lash = mix((0, 1, crack(r, 1500 + 400 * v, .045, .3)), (.013, .6, crack(r, 1000, .05, .2)))
        run = mix(*[(t, .5 + .5 * np.sin(2.6 * i / 7 + .4), mix((0, 1, modal(r, 'coin', (470, 390)[v] * (1 + .09 * (i % 3)), .07, .3, .05)), (.006, .6, modal(r, 'bronze', (330, 270)[v], .05, .2, .06)))) for i, t in enumerate(np.cumsum(np.linspace(*((.05, .02), (.022, .055))[v], 8)))])
        return mix((0, 1.8, lash), (0, .6, thump(r, 125, .1, 2, 1, 1300)), (0, 1.1, run), (.02, .7, fwoomp(r, .36, 300, 850, 15)), (.06, .5, scatter(r, .32, 11, lambda q: crack(q, q.uniform(1100, 2800), .013))), (.04, .8, s.rage(r, .24, curve(.24, (0, 150 + 45 * v), (.3, 200 - 10 * v), (1, 110))) * env(.24, .015)))

    def hit(s, r, v):   # rocked; then he growls back
        return mix((0, .9, thump(r, 120, .11, 1.8, 1, 1200)), (0, .8, s.chain(r, .14, 6, f=600 - 140 * v)), (.01, .9, s.rage(r, .15, curve(.15, (0, 210 - 40 * v), (1, 130)), (('a', 0), ('o', 1))) * env(.15, .01)),
                   (.17, .8, s.rage(r, .28, curve(.28, (0, 82 + 14 * v), (.7, 105), (1, 96)), (('m', 0), ('e', 1)), .8) * swell(.28, .5, 1, 1.3)), (.01, .3, scatter(r, .3, 12, lambda q: crack(q, q.uniform(1200, 3000), .014))))

    def cast(s, r):
        L = .54
        breath = level(reed(pink(r, .46), curve(.46, (0, 420), (1, 1500)), 1.3)) * swell(.46, .85, 1.3, .7)
        strain = s.chain(r, .5, 15, lambda u: u ** 1.5, 430)
        # rage comes in heaves, and each one brings the fetters up short
        heave = lambda d, a, b: s.rage(r, d, curve(d, (0, a * .7), (.2, a), (.6, a * .85), (1, b)), (('o', 0), ('a', .25), ('e', .7), ('o', 1))) * env(d, .018, d * .25, 1.4)
        roar = mix((0, 1, heave(.42, 268, 150)), (.4, .75, heave(.34, 225, 120)), (.74, .5, heave(.42, 175, 80)))
        jerk = mix(*[(t, g, mix((0, 1, modal(r, 'bronze', 300, .16, .4)), (0, .8, s.chain(r, .16, 9, f=430)))) for t, g in ((0, 1.2), (.37, .9), (.71, .6))])
        gust = level(reed(pink(r, 1.3), curve(1.3, (0, 500), (.05, 1400), (1, 330)), 1.1)) * env(1.3, .008, .03, 2.6) * (1 + .5 * slow(r, 1.3, 15))
        return room(mix((0, .7, breath), (0, .8, strain), (L, 2., thump(r, 84, .35, 2.6, 1, 1600)), (L, 1.3, jerk), (L, .8, gust), (L, 1.6, roar), (L + .03, .5, s.blaze(r, 1.3, 55) * env(1.3, .02, .3, 1.4))), r, .18, .4, 3000)

    def death(s, r):
        cry = s.rage(r, .55, curve(.55, (0, 180), (.3, 300), (.7, 250), (1, 95)), (('o', 0), ('a', .25), ('a', .6), ('o', 1))) * env(.55, .02, .18, 1.3)
        up = s.blaze(r, .62, 60) * swell(.62, .3, 1, 1.4)
        fetters = mix((0, 1, s.chain(r, .26, 20, f=430)), (.17, .8, s.chain(r, .22, 13, f=380)), (.0, .7, thump(r, 96, .2, 1.8, .9, 1200)), (.42, .35, s.chain(r, .2, 4, f=480)))
        d = 1.25; ash = level(reed(pink(r, d), curve(d, (0, 1100), (.3, 1500), (1, 650)), .7)) * swell(d, .15, 1, 1.9) * (1 + .5 * slow(r, d, 9))
        sigh = voice(r, .8, curve(.8, (0, 118), (1, 66)), (('a', 0), ('o', .4), ('u', 1)), 1.18, .8, 0, .8, .2, 20) * swell(.8, .2, 1, 1.7)
        return room(mix((0, 1.6, cry), (0, .9, up), (.37, 1.7, fetters), (.48, .75, ash), (.62, .8, sigh), (.55, .35, scatter(r, 1.4, 26, lambda q: crack(q, q.uniform(900, 2400), .016), lambda u: (1 - u) ** 1.4))), r, .22, .5, 2800)


class kusarikku:
    """The bull-man of the doorway. A clear, sad bull's low, hollow horns, a copper bell at his neck, doorposts of bound reed."""

    def bell(s, r, g=1.): return g * mix((0, 1, modal(r, 'wood', 545, .09, .2, .01)), (0, .8, modal(r, 'coin', 812, .13, .1, .01)), (.045, .3, modal(r, 'coin', 812, .08, .1, .01)))

    def low(s, r, d, f, mouth=(('m', 0), ('u', .25), ('o', .6), ('m', 1))): return voice(r, d, f, mouth, 1.45, .22, .3, .08, .12, 24, 1.15, .02)

    def horns(s, r, f=290): return mix((0, 1, modal(r, 'bone', f, .1, .5)), (.02, .7, modal(r, 'bone', f * 1.26, .08, .4)), (0, .4, body(level(noise(r, .03)), r, 'wood', f * 1.5, .06)))

    def reeds(s, r, d, n): return norm(scatter(r, d, n, lambda q: mix((0, 1, crack(q, q.uniform(900, 2100), .018)), (0, .7, modal(q, 'wood', q.uniform(420, 980), .025, .1))), lambda u: (1 - u) ** 1.5))

    def strike(s, r, v):
        return room(mix((0, 1.3, s.horns(r, 285 + 70 * v)), (0, .8, thump(r, 104, .16, 2, .8, 1300)), (.035, .75, s.bell(r)), (.16, .6 * v, s.bell(r)), (.04, .9 - .2 * v, s.low(r, .36 - .1 * v, curve(.36 - .1 * v, *(((0, 128), (.35, 190), (1, 120)), ((0, 176), (1, 98)))[v]), (('m', 0), ('o', .3), ('u', 1)) if not v else (('a', 0), ('u', 1))) * env(.36 - .1 * v, .025, .04, 1.6))), r, .07)

    def hit(s, r, v):   # he shakes it off his horns; the bell cannot keep still
        blow = level(reed(noise(r, .16), curve(.16, (0, 1100), (1, 480)), .8)) * env(.16, .01) * (1 + .6 * np.sin(PI2 * 33 * t_(.16)))
        return mix((0, .9, thump(r, 125, .1, 1.7, .9, 1200)), (0, .6, s.horns(r, 380 - 60 * v)), (.03, .65, s.bell(r)), (.13 + .03 * v, .5, s.bell(r)), (.24, .32, s.bell(r)), (.03, .9, blow), (.04, .7, s.low(r, .3, curve(.3, (0, 165 - 25 * v), (1, 112)), (('u', 0), ('m', 1))) * env(.3, .02)))

    def cast(s, r):
        L = .4
        scrape = lambda q: mix((0, 1, rip(q, .11, 700, 1300, 130)), (.0, .5, modal(q, 'stone', 480, .04)))
        gallop = mix(*[(t, g, mix((0, 1, thump(r, 118, .08, 1.8, 1, 1700)), (0, .4, s.bell(r)))) for t, g in ((.2, .5), (.27, .65), (.335, .8))])
        door = mix((0, 1, modal(r, 'wood', 165, .22, .5)), (.006, .8, modal(r, 'wood', 247, .18, .3)), (0, .9, s.horns(r, 300)), (.03, .7, s.reeds(r, .4, 22)))
        bellow = s.low(r, 1.05, curve(1.05, (0, 120), (.18, 205), (.5, 190), (.8, 150), (1, 98)), (('m', 0), ('o', .15), ('a', .4), ('o', .7), ('m', 1))) * env(1.05, .03, .3, 1.3)
        return room(mix((0, .6, scrape(r)), (.12, .7, scrape(r)), (0, 1., gallop), (L, 1.7, door), (L, 1.5, thump(r, 78, .34, 2.4, .9, 1400)), (L + .03, 1.25, bellow), (L + .02, .6, s.bell(r)), (L + .19, .4, s.bell(r)), (L + .4, .22, s.bell(r))), r, .16, .4, 2800)

    def death(s, r):
        last = s.low(r, 1.1, curve(1.1, (0, 150), (.12, 196), (.35, 175), (.6, 140), (1, 74)), (('o', 0), ('a', .15), ('o', .5), ('u', .8), ('m', 1))) * env(1.1, .03, .35, 1.2)
        knee = lambda f: mix((0, 1, thump(r, f, .18, 1.9, .9, 1200)), (0, .4, modal(r, 'bone', f * 3.3, .06)), (.02, .4, s.bell(r)))
        posts = mix(*[(t, g, mix((0, 1, modal(r, 'wood', f, .2, .4)), (0, 1, s.reeds(r, .5, 34)), (0, .5, thump(r, 100, .2, 1.8, .7, 1100)))) for t, g, f in ((.585, 1, 210), (.64, .75, 262))])
        return room(mix((0, 1.35, last), (.15, .7, knee(108)), (.37, .9, knee(94)), (.3, .3, creak(r, .28, curve(.28, (0, 20), (1, 90)), 480, 'wood', .04)), (0, 1.3, posts), (.65, 1.2, thump(r, 66, .4, 2, .8, 900)),
                        (.7, .6, s.bell(r)), (.86, .4, s.bell(r)), (1.05, .25, s.bell(r)), (1.3, .13, s.bell(r))), r, .2, .5, 2600)


class marid:
    """The proudest of the jinn, and the sea stands up for him: slapped water, weight of a wave, a deep calm voice under it."""

    def slap(s, r, f=1): # flat water struck: a hard sheet, then the hole closing
        x = mix((0, 1, level(bp(noise(r, .07), 350 * f, 2200 * f)) * env(.07, .001, .006, 2.5) * 3), (.028, .8, bubble(r, 270 * f, .09)), (.05, .55, bubble(r, 410 * f, .06)), (.075, .4, bubble(r, 350 * f, .07)))
        return norm(x)

    def drops(s, r, d, n, shape=lambda u: 1 - u): return bubbles(r, d, n, 420, 1500, shape)

    def surf(s, r, d, pts, peak):       # foam is a million small bubbles, so the hiss is lumpy and dark
        x = sweep(lp(pink(r, d), 3500), curve(d, *pts), .8, 'lp') * (1 + .5 * slow(r, d, 45)) * (1 + .4 * slow(r, d, 8))
        return norm(mix((0, 1, norm(x) * swell(d, peak, 1.5, 1.8)), (0, .35, scatter(r, d, int(60 * d), lambda q: bubble(q, q.uniform(280, 900)), lambda u: (u / peak if u < peak else (1 - u) / (1 - peak)) ** 1.3))))

    def speak(s, r, d, f, mouth=(('u', 0), ('o', .4), ('a', .6), ('u', 1))):       # a throat full of water
        x = voice(r, d, f, mouth, 1.5, .18, .35, .1, .0, 30, 1.25, .015); return level(sweep(x, 800 + 500 * slow(r, d, 11), 1.6) + .5 * lp(x, 900))

    def strike(s, r, v):
        return room(mix((0, 1.5, s.slap(r, 1 + .25 * v)), (0, .6, thump(r, 92, .2, 1.8, .5, 800)), (.01, .75, s.surf(r, .55, ((0, 1500 + 500 * v), (.3, 1100), (1, 320)), .06 + .05 * v)), (.16, .5, s.drops(r, .4, 13)),
                        (.05, .6, s.speak(r, .4, curve(.4, (0, 98 + 18 * v), (.4, 124 - 8 * v), (1, 88))) * env(.4, .04, .08, 1.6))), r, .08)

    def hit(s, r, v):
        return mix((0, 1.3, s.slap(r, 1.35 - .35 * v)), (.05, .8, s.drops(r, .36, 12 + 5 * v)), (.03, 1., s.speak(r, .34, curve(.34, (0, 128 - 18 * v), (.5, 112), (1, 104)), (('m', 0), ('u', .5), ('m', 1))) * swell(.34, .25, 1, 1.5)))

    def cast(s, r):
        L = .54
        draw = backwards(s.surf(r, .56, ((0, 1600), (.4, 700), (1, 260)), .08))
        lift = s.speak(r, .55, curve(.55, (0, 82), (1, 147)), (('m', 0), ('o', 1))) * swell(.55, .9, 1.2, 1)
        fall = mix((0, 1, s.slap(r, .8)), (.018, .8, s.slap(r, 1.1)), (.05, .6, s.slap(r, .95)))
        shout = s.speak(r, .95, curve(.95, (0, 131), (.2, 175), (.55, 147), (1, 82))) * env(.95, .03, .28, 1.4)
        return room(mix((0, .75, draw), (.0, 1., lift), (L, 2.2, fall), (L, 1.4, thump(r, 66, .5, 2.2, .6, 900)), (L, 1.4, s.surf(r, 1.35, ((0, 2300), (.15, 1900), (.5, 800), (1, 260)), .07)), (L + .02, 1.2, shout), (L + .4, .4, s.drops(r, 1., 30))), r, .16, .5, 2500)

    def death(s, r):
        word = s.speak(r, 1.1, curve(1.1, (0, 123), (.15, 165), (.45, 147), (.75, 110), (1, 65)), (('u', 0), ('a', .25), ('o', .6), ('m', 1))) * env(1.1, .05, .35, 1.2)
        ring = mix((0, 1, s.slap(r, .75)), (.03, .7, s.slap(r, 1.)), (.1, .5, s.slap(r, .9)))
        run = s.surf(r, 1.35, ((0, 1500), (.2, 1700), (.55, 800), (1, 300)), .16)
        suck = mix(*[(t, g, bubble(r, f, .1)) for t, g, f in ((1.05, .5, 300), (1.17, .6, 260), (1.27, .5, 330), (1.42, .4, 280), (1.62, .3, 390), (1.8, .22, 520))])
        return room(mix((0, 1.5, word), (.17, 1.2, ring), (.17, .7, thump(r, 78, .35, 1.9, .5, 800)), (.14, 1.35, run), (.45, .4, s.drops(r, 1.1, 24)), (0, .7, suck)), r, .2, .6, 2300)
