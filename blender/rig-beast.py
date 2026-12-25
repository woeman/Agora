# The "beast" plan for rig-creature.py: a lion with a pharaoh's head, a crocodile, a buffalo, a river serpent and their like (blender/creatures/README.md).
# It is read into rig-creature.py after the "quad" plan and uses its names; it does not run by itself.
# --- beasts with a character of their own: the same four legs as "quad", with weight, snakes' necks, crocodiles' jaws and deaths that end on the ground
class Beast(Quad):
    def turn(s, p, a, t=None, lift=.05, when=(0, 1)):   # swings the whole creature round by a, the feet stepping round with it
        p.body = add(p.body, (0, a, 0)); c = V(*style('pivot', (0, 0)), 0)
        for i, (k, leg) in enumerate(LEG.items()):
            d = yaw(a) @ (leg.stand - c) + c - leg.stand; f = p.feet.get(k) or p.foot(k).feet[k]; f['d'] = add(f['d'], tuple(d)); f['yaw'] = a
            if t is not None: q = bump(t, *when) ; f['d'] = add(f['d'], (0, 0, lift * S_ * q * (1 if i in (0, 3) else .55)))
        return p
    def snake(s, p, names, fn):   # single bones along the neck or spine
        p.bones = getattr(p, 'bones', {})
        for i, n in enumerate(names): p.bones[n] = add(p.bones.get(n, (0, 0, 0)), fn(i, len(names)))
        return p
    def whip(s, p, t, amp, side=1, a=.26, b=.44, lift=0.):   # a tail drawn to one side, then lashed across, the tip last
        for k, (bs, c) in CHAINS.items():
            if not k.startswith('tail'): continue
            def f(i, n, w=c.get('lash', 1.)):
                q = t - .10 * (i / n); u = keys(q, (0, 0), (a, 1), (b, 0), (1, 0)); g = keys(q, (0, 0), (a, 0), (b, 1), (b + .14, .85), (.95, 0)); return (lift / n * max(u, g), side * amp * w / n * (u * .8 - g) * (.6 + .8 * i / n), 0)
            p.chains[k] = f
        return p
    def idle(s, t):     # slow breath in the ribs, the weight going from foot to foot, the head a little behind it
        p = Pose(); w = TAU * t; br = math.sin(2 * w); sw = math.sin(w); m = style('calm', 1.); nk = style('idle_neck', 1.)
        p.move = (.004 * S_ * math.sin(w + 1), .010 * S_ * sw * m, -.008 * S_ + .005 * S_ * br); p.body = (.006 * br, .012 * math.sin(w + .5), .014 * sw * m); p.spine = (.020 * br, .03 * math.sin(w + .4) * m, -.010 * sw)
        p.neck = (.035 * nk * math.sin(2 * w - .8), .10 * nk * math.sin(w - .3), 0); p.head = (.03 * nk * math.sin(2 * w - 1.5), .09 * nk * math.sin(w - .8), .025 * nk * math.sin(w - .4)); p.jaw = style('idle_jaw', .05) * (.6 + .5 * br)
        a = style('coil', 0)
        if a: s.snake(p, NECK, lambda i, n: (.5 * a * math.sin(2 * w - i * 1.1), a * math.sin(w - i * .9), 0)); s.snake(p, SPINE[1:], lambda i, n: (0, .45 * a * math.sin(w + 1.6 - i * .8), 0))
        return tails(p, t, 1, 1 if style('slow_tail', 0) else 2)
    def walk(s, t):     # hips and shoulders each go forward with their own leg, the spine bends between them, the head stays level
        p = Pose(); st = style('stride', .36) * S_; ph = s.phases(); lead = TAU * (t + ph['hind_leg_L']); fore = TAU * (t + ph['front_leg_L']); A, B = style('hips', .07), style('shoulders', .06); a = style('walk_sway', 1.)
        step_cycle(p, t, ph, st, style('duty', .6), style('lift', .09) * S_, style('fold', .5), style('toe_off', .5))
        sp = style('spread', 0)
        if sp:
            for k in LEG: q = (t + ph[k]) % 1; p.feet[k]['d'] = add(p.feet[k]['d'], (0, (sp if '_L' in k else -sp) * S_ * math.sin(math.pi * max(0, (q - style('duty', .6)) / (1 - style('duty', .6)))), 0))
        hip, sh = -A * math.cos(lead - .25), -B * math.cos(fore - .25); heavy = style('bob', .010) * S_
        p.move = (.4 * heavy * math.sin(2 * lead), .012 * S_ * a * math.sin(lead - .3), -style('walk_low', .015) * S_ + heavy * math.cos(2 * lead - .9)); roll_ = style('walk_roll', .03)
        p.body = (.012 * math.sin(2 * lead + .5), hip, roll_ * math.sin(lead - .3)); p.spine = (.014 * math.sin(2 * fore), sh - hip, roll_ * .8 * (math.sin(fore - .3) - math.sin(lead - .3))); n = style('nod', .04)
        p.neck = (style('walk_neck', -.05) + n * math.sin(2 * fore + .4), -.75 * sh + style('head_swing', 0) * math.sin(fore), 0); p.head = (-.6 * n * math.sin(2 * fore + .1), -.2 * sh, -roll_ * .5 * math.sin(fore - .3)); p.jaw = style('walk_jaw', .05)
        c = style('coil', 0)
        if c: s.snake(p, NECK, lambda i, n_: (.45 * c * math.sin(2 * lead - i * 1.0), 1.5 * c * math.sin(lead + .6 - i * 1.0), 0))
        return tails(p, t, style('walk_tail', 1.2), 1, style('walk_tail_lift', .1))
    def watch(s, t):
        p = Pose(); y = keys(t, (0, 0), (.18, 1), (.42, 1), (.62, -1), (.84, -1), (1, 0)); z = keys(t - .035, (0, 0), (.18, 1), (.42, 1), (.62, -1), (.84, -1), (.965, 0)); k = style('look', 1.)
        p.head = (.02 * abs(y), .22 * y * k, -.05 * y * k); p.neck = (.05 * abs(z), .30 * z * k, 0); p.spine = (0, .08 * z, 0); p.body = (0, .02 * z, .012 * z); p.move = (0, .014 * S_ * z, -.008 * S_ * abs(z)); p.jaw = style('idle_jaw', .05); return tails(p, t, 1.1, 2)
    def flinch(s, t, side=0):   # knocked back at once, then the slow gathering up again
        p = Pose(); k = keys(t, (0, 0), (.2, 1), (.38, .8), (1, 0)); q = keys(t, (0, 0), (.3, 1), (1, 0)); f = style('hurt', 1.)
        p.move = (-.055 * S_ * k * f, -side * .02 * S_ * k, -.035 * S_ * q); p.body = (.03 * k * f, side * .04 * k, side * .05 * k); p.spine = (.05 * k * f, side * .10 * k, side * .04 * k)
        p.neck = (.16 * k * f, side * .20 * q, 0); p.head = (.14 * q * f, side * .15 * k, side * -.14 * q); p.jaw = style('gape', .5) * .7 * q; return tails(p, t, 1.4, 1, .3 * k)
    def bite(s, t, side=0, shake=0.):   # sinks back on the haunches, launches, and the jaw claps shut at full reach
        p = Pose(); b = keys(t, (0, 0), (.22, 1), (.35, 0), (1, 0)); g = keys(t, (0, 0), (.23, 0), (.36, 1), (.56, .92), (1, 0)); d = style('lunge', 1.); G_ = style('gape', .5); dip = style('strike', -.3); sh = shake * math.sin(TAU * 3.2 * (t - .4)) * bump(t, .38, .86)
        p.move = ((-.08 * b + .15 * g) * S_ * d, side * .02 * S_ * g, (-.055 * b - .015 * g) * S_); p.body = (.05 * b - .05 * g, side * (.12 * g - .08 * b), sh * .2); p.spine = (.06 * b - .07 * g, side * (.14 * g - .10 * b) + sh * .35, 0)
        rec = style('recoil', .26); p.neck = (rec * b + dip * .7 * g, side * (.24 * g - .24 * b) + sh * .7, 0); p.head = (.16 * b + dip * .3 * g + .06 * bump(t, .36, .6), side * .12 * g + sh * .5, side * -.18 * g + sh * .9)
        p.jaw = keys(t, (0, 0), (.24, G_), (.33, G_ * 1.05), (.385, style('shut', -.08)), (.60, style('shut', -.08)), (.8, .05), (1, 0))
        k = FRONT[0 if side >= 0 else 1]; p.foot(k, (.12 * S_ * g * d, 0, .07 * S_ * bump(t, .18, .37) + .03 * S_ * bump(t, .58, .92)), 0, .5 * bump(t, .18, .37)); return tails(p, t, 1.4, 1.5, .4 * b)
    def bite_l(s, t): return s.bite(t, 1)
    def bite_r(s, t): return s.bite(t, -1)
    def thrash(s, t): return s.bite(t, .5, style('shake', .30))   # holds on and tears
    def gulp(s, t):     # the great swallow: the mouth yawns open, comes down over the prey, and the throat works it back
        p = Pose(); b = keys(t, (0, 0), (.27, 1), (.42, 0), (1, 0)); g = keys(t, (0, 0), (.28, 0), (.43, 1), (.55, .8), (.8, 0), (1, 0)); sw = bump(t, .56, .92); G_ = style('gape', .5) * 1.25
        p.move = ((-.05 * b + .12 * g) * S_ * style('lunge', 1.), 0, (-.03 * b - .03 * g) * S_); p.body = (.08 * b - .06 * g, 0, 0); p.spine = (.09 * b - .08 * g + .04 * sw, 0, 0); p.neck = (.24 * b - .22 * g + .16 * sw, 0, 0); p.head = (.24 * b - .16 * g + .20 * sw, 0, .05 * math.sin(TAU * 3 * t) * sw)
        p.jaw = keys(t, (0, 0), (.22, G_), (.38, G_ * 1.05), (.45, style('shut', -.08)), (.56, style('shut', -.08)), (.64, .14), (.72, style('shut', -.08)), (.80, .10), (1, 0))
        p.foot(FRONT[1], (.08 * S_ * g, 0, .06 * S_ * bump(t, .22, .43))); return tails(p, t, 1.3, 1.5, .4 * b)
    def gore(s, t, side):   # nose to the ground on one side, then the horn (or tusk) is hooked up and across
        p = Pose(); u = keys(t, (0, 0), (.27, 1), (.40, 0), (1, 0)); g = keys(t, (0, 0), (.28, 0), (.42, 1), (.56, .85), (1, 0)); d = style('lunge', 1.); lo = style('horns_down', .42)
        p.move = ((-.06 * u + .15 * g) * S_ * d, side * .02 * S_ * (g - u), (-.055 * u + .0 * g) * S_); p.body = (-.07 * u + .05 * g, side * (-.08 * u + .11 * g), side * .04 * (u - g)); p.spine = (-.07 * u + .06 * g, side * (-.10 * u + .14 * g), 0)
        p.neck = (-lo * u + .22 * g, side * (-.26 * u + .15 * g), 0); p.head = (-lo * .6 * u + .16 * g, side * (-.10 * u + .04 * g), side * (.34 * u - .52 * g)); p.jaw = .12 * g
        k = FRONT[0 if side > 0 else 1]; p.foot(k, (.13 * S_ * g * d, 0, .06 * S_ * bump(t, .22, .42) + .03 * S_ * bump(t, .6, .95)), 0, .4 * bump(t, .22, .42)); return tails(p, t, 1.6, 1.5, .5 * g)
    def gore_l(s, t): return s.gore(t, 1)
    def gore_r(s, t): return s.gore(t, -1)
    def ram(s, t):      # head tucked, two driving steps, the brow first
        p = Pose(); u = keys(t, (0, 0), (.24, 1), (.42, 0), (1, 0)); g = keys(t, (0, 0), (.24, 0), (.42, 1), (.58, .8), (1, 0)); lo = style('horns_down', .42); jolt = bump(t, .41, .58)
        p.move = ((-.10 * u + .22 * g - .03 * jolt) * S_, 0, (-.05 * u - .03 * g) * S_); p.body = (-.05 * u - .04 * g, 0, 0); p.spine = (-.06 * u - .05 * g + .06 * jolt, 0, 0); p.neck = (-lo * .8 * u - lo * .55 * g + .10 * jolt, 0, 0); p.head = (-lo * .7 * max(u, g) + .28 * jolt, 0, 0)
        for i, k in enumerate(FRONT): p.foot(k, (.17 * S_ * g, 0, .08 * S_ * bump(t, .22 + .05 * i, .37 + .05 * i) + .03 * S_ * bump(t, .62 + .06 * i, .9 + .06 * i)), 0, .5 * bump(t, .22 + .05 * i, .37 + .05 * i))
        for i, k in enumerate(HIND): p.foot(k, (.09 * S_ * g, 0, .04 * S_ * bump(t, .28 + .05 * i, .42 + .05 * i) + .02 * S_ * bump(t, .66 + .06 * i, .9 + .06 * i)))
        return tails(p, t, 1.6, 1.5, .8 * g)
    def dig(s, t, n=3, bellow=1.):    # head low, one forefoot raking the ground back again and again, then the head thrown up
        p = Pose(); lo = keys(t, (0, 0), (.16, 1), (.66, 1), (.80, -.45), (.90, -.35), (1, 0)); on = keys(t, (0, 0), (.08, 1), (.64, 1), (.72, 0), (1, 0)); h = style('horns_down', .42); k = FRONT[1]
        q = max(0., min(1., (t - .06) / .60)) * n % 1. if .06 < t < .66 else 0.; fw = keys(q, (0, 0), (.42, 1), (.52, 1), (.92, -1), (1, 0)) * on; up = bump(q, 0, .5) * on
        p.move = ((-.03 * abs(lo) + .012 * fw) * S_, .022 * S_ * on, -.03 * S_ * max(0, lo)); p.body = (-.05 * max(0, lo) + .04 * max(0, -lo), 0, .025 * on + .012 * fw); p.spine = (-.05 * lo, 0, 0)
        p.neck = (-h * .75 * lo, .05 * fw, 0); p.head = (-h * .45 * lo + .03 * fw, 0, .07 * fw + .05 * math.sin(TAU * 5 * t) * bellow * bump(t, .70, .98)); p.jaw = style('gape', .5) * bellow * bump(t, .68, .99)
        p.foot(k, ((.15 * fw - .02 * on) * S_, 0, (.15 * up + .004 * on) * S_), -.55 * max(0, -fw) * on - .25 * up, .5 * up); return tails(p, t, 1.6, 2, .5 * on)
    def pounce(s, t):   # both forepaws off the ground together and down on the prey
        p = Pose(); c = keys(t, (0, 0), (.20, 1), (.32, 0), (1, 0)); r = keys(t, (0, 0), (.20, 0), (.32, 1), (.44, .25), (.50, 0), (1, 0)); g = keys(t, (0, 0), (.22, 0), (.44, 1), (.62, .95), (1, 0)); d = style('lunge', 1.)
        p.move = ((-.10 * c + .20 * g) * S_ * d, 0, (-.09 * c + .03 * r - .05 * g * (1 - r)) * S_); p.body = (-.05 * c + .26 * r - .06 * g * (1 - r), 0, 0); p.spine = (-.07 * c + .14 * r - .06 * g, 0, 0); p.neck = (.10 * c - .10 * r - .04 * g, 0, 0); p.head = (.06 * c - .08 * r - .05 * g, 0, 0); p.jaw = style('gape', .5) * r
        for i, k in enumerate(FRONT): o = .025 * i; b = keys(t - o, (0, 0), (.20, 0), (.33, 1), (.45, 0), (1, 0)); p.foot(k, ((.26 * g) * S_ * d, (-.01 if '_L' in k else .01) * S_ * b, (.26 * b + .04 * bump(t - o, .64, .95)) * S_), -.45 * b, .45 * b, 0)
        return tails(p, t, 1.4, 1.5, .5 * r)
    def lash(s, t, side=1):   # turns its flank and brings the tail round
        p = Pose(); u = keys(t, (0, 0), (.24, 1), (.42, 0), (1, 0)); g = keys(t, (0, 0), (.25, 0), (.44, 1), (.60, .92), (1, 0)); A = style('lash_turn', .55)
        p.move = (0, 0, (-.03 * u - .02 * g) * S_); p.spine = (0, side * (-.16 * u + .34 * g), 0); p.neck = (0, side * (-.12 * u + .30 * g), 0); p.head = (0, side * (-.05 * u + .20 * g), 0); p.jaw = style('gape', .5) * .5 * max(u, g)
        s.turn(p, side * (.30 * u - g) * A, t, .05, (.22, .46)); [f.update(d=add(f['d'], (0, 0, .035 * S_ * bump(t, .62, .98)))) for i, f in enumerate(p.feet.values()) if i in (0, 3)]
        return s.whip(tails(p, t, 1, 1), t, style('lash', 1.9), side, .24, .44, style('lash_lift', -.3))
    def lash_r(s, t): return s.lash(t, -1)
    def serpent(s, t, side=0):   # the neck folds back on itself and is thrown out straight, the head level all the way
        p = Pose(); u = keys(t, (0, 0), (.25, 1), (.36, 0), (1, 0)); g = keys(t, (0, 0), (.26, 0), (.37, 1), (.50, .92), (1, 0)); C, R = style('coil_back', .9), style('reach', 1.25); n = len(NECK)
        p.move = ((-.06 * u + .11 * g) * S_, 0, (-.03 * u - .02 * g) * S_); p.body = (.03 * u - .03 * g, side * (.05 * g), 0); p.spine = (.05 * u - .05 * g, side * (-.08 * u + .10 * g), 0)
        s.snake(p, NECK, lambda i, m: ((C / m * u * (1.7 if i < m / 2 else -1.5)) - R / m * g * (1.4 if i < m * .6 else .3), side * (-.26 * u + .22 * g) / m * 2, 0)); tilt = sum(p.bones[b][0] for b in NECK); p.head = (-tilt * .92 + .10 * u - .04 * g, side * -.05 * u, side * -.15 * g)
        p.jaw = keys(t, (0, 0), (.25, style('gape', .5)), (.34, style('gape', .5)), (.39, style('shut', -.05)), (.55, 0), (1, 0)); p.foot(FRONT[0 if side >= 0 else 1], (.08 * S_ * g, 0, .05 * S_ * bump(t, .2, .38) + .02 * S_ * bump(t, .6, .92))); return tails(p, t, 1.6, 1.5, 0)
    def serpent_l(s, t): return s.serpent(t, 1.)
    def serpent_r(s, t): return s.serpent(t, -1.)
    def hypnosis(s, t): # rises tall, the neck weaving slowly from side to side, and leans in over its prey
        p = Pose(); r = keys(t, (0, 0), (.24, 1), (.62, 1), (.76, 0), (1, 0)); g = keys(t, (0, 0), (.62, 0), (.76, 1), (.88, .9), (1, 0)); w = math.sin(TAU * 1.6 * t) * keys(t, (0, 0), (.2, 1), (.6, 1), (.74, 0), (1, 0)); n = len(NECK)
        p.move = ((-.05 * r + .06 * g) * S_, 0, -.02 * S_ * g); p.body = (.05 * r - .03 * g, 0, 0); p.spine = (.10 * r - .06 * g, .05 * w, 0)
        s.snake(p, NECK, lambda i, m: (.22 / m * r - .75 / m * g, .55 * w / m * math.cos(i * .7), 0)); p.head = (-.18 * r + .55 * g, -.30 * w, .10 * w); p.jaw = style('gape', .5) * keys(t, (0, 0), (.3, .25), (.62, .35), (.74, 1.1), (.88, .9), (1, 0)); return tails(p, t, 1.6, 2, .2)
    def roar(s, t):     # taunt: weight back, the head sinks, then the call with the whole chest behind it
        p = Pose(); c = keys(t, (0, 0), (.2, 1), (.36, 0), (1, 0)); r = keys(t, (0, 0), (.2, 0), (.38, 1), (.74, 1), (1, 0)); sh = math.sin(TAU * 7 * t) * r; up = style('roar', .5)
        p.move = ((-.03 * c + .035 * r) * S_, 0, (-.05 * c - .01 * r) * S_); p.body = (-.04 * c + .05 * r, 0, .008 * sh); p.spine = (-.06 * c + .10 * r, 0, 0); p.neck = (-.18 * c + up * .6 * r, .02 * sh, 0); p.head = (-.10 * c + up * .45 * r, .02 * sh, .02 * sh); p.jaw = style('gape', .5) * (r + .05 * sh)
        return tails(p, t, 1 + .4 * r, 2, .3 * r)
    def summon(s, t):   # a guardian's judgement: rises, chest high and one paw lifted, then the paw comes down and the gaze with it
        p = s.stamp(t); p.head = mul(p.head, .7); return p
    def salute(s, t): p = super().salute(t); p.jaw = 0.; return p
    def fall_side(s, t):    # the near legs go, it rolls onto its flank, the ribs take the weight, the head comes down last
        p = Pose(); side = style('fall_to', 1); a = keys(t, (0, 0), (.30, 1), (.55, .85), (1, .3)); t2 = max(0., min(1., (t - .20) / .42)); r = t2 * t2 * (1.6 - .6 * t2); after = bump(t, .60, .84); h = keys(t, (0, 0), (.45, 0), (.74, 1), (1, 1)); L_ = keys(t, (0, 0), (.30, 0), (.78, 1), (1, 1)); W = style('half_width', .2)
        p.move = (.02 * S_ * a, side * style('fall_slide', .16) * S_ * r, -.12 * S_ * a * (1 - r)); p.body = (-.12 * a * (1 - r), side * -.08 * r, side * (style('fall_roll', 1.50) * r - .07 * after)); p.spine = (-.06 * a + .02 * r, side * .10 * h, side * .10 * (r - h))
        nd = style('fall_neck', .3); p.neck = (-.20 * a * (1 - r) - .10 * h, side * (nd * h - .16 * r * (1 - h)), 0); p.head = (-.10 * h, side * nd * .5 * h, side * -style('fall_head_roll', 0) * h); p.jaw = style('gape', .5) * (.7 * bump(t, .1, .6) + style('slack', .35) * h)
        for k in LEG:
            near = (side > 0) == ('_L' in k); fr = k in FRONT; free = ease((t - .22) / .30) if near else ease((t - .30) / .30); dr = 0 if near else side * style('droop', .22)
            p.foot(k, ((.05 if fr else .04) * S_ * L_ * (1 if near else -.6) + .05 * S_ * a * fr, (side * .05 * a * near + dr * L_) * S_, (style('curl', .10) * L_ + .03 * bump(t, .55, .85) + style('tuck', 0) * near * keys(t, (0, 0), (.22, 0), (.42, 1), (.58, 1), (.8, 0), (1, 0))) * S_), -.55 * L_, .25 * L_, free)
        for k, (b, c) in CHAINS.items(): p.chains[k] = (lambda c: lambda i, n: (.10 * a * math.sin(3 * t + i) - c.get('drop', .2) * h / n, side * -c.get('flop', .5) * h / n * (1 - .5 * i / n), 0))(c)
        return p
    def fall_belly(s, t):   # the legs slide out from under it, the belly lands, then the head, the tail last
        p = Pose(); a = keys(t, (0, 0), (.42, 1), (1, 1)); h = keys(t, (0, 0), (.28, 0), (.62, 1), (1, 1)); up = bump(t, 0, .34); after = bump(t, .60, .82); b = style('belly', .10); q = style('splay_out', .07); lean = style('lean_over', .06)
        p.move = (.02 * S_ * a, 0, -b * S_ * (a - .12 * bump(t, .42, .60))); p.body = (.06 * up + style('belly_pitch', 0) * a, 0, lean * h); p.spine = (.08 * up - style('belly_spine', .03) * a, .10 * h, lean * .6 * h); nd = style('fall_neck', .3)
        if style('coil', 0):
            ls = style('lay_spine', ()); s.snake(p, SPINE[1:], lambda i, n: ((ls[i] if i < len(ls) else 0) * a, 0, 0)); m = style('lay', (0,)); s.snake(p, NECK, lambda i, n: (m[min(i, len(m) - 1)] * h + .25 / n * up, style('lay_turn', .1) * h, 0)); p.head = (style('lay_head', 0) * h + .2 * up - .05 * after, .12 * h, .22 * h)
        else: p.neck = (.22 * up - nd * .7 * h + .05 * after, .14 * h, 0); p.head = (.16 * up - nd * .3 * h, .10 * h, .10 * h)
        p.jaw = style('gape', .5) * (.8 * up + style('slack', .3) * h)
        for k in LEG: m = 1 if '_L' in k else -1; p.foot(k, ((.05 if k in FRONT else -.05) * S_ * a * style('slide_out', 1.), m * q * S_ * a, .02 * S_ * bump(t, .08, .40)))
        for k, (b_, c) in CHAINS.items(): p.chains[k] = (lambda c: lambda i, n: (.3 * up / n - c.get('drop', .2) * h / n, .10 * math.sin(5 * t - i) * (1 - h) + c.get('flop', .5) * h / n, 0))(c)
        return p
    CLIPS = {**Quad.CLIPS, 'taunt': ('roar', 1.7), 'attack': ('bite', .95), 'attack2': ('rake', 1.), 'attack3': ('slam', .95), 'attack4': ('hook', 1.), 'cast': ('howl', 1.4), 'death': ('fall_side', 1.6)}
PLANS['beast'] = Beast

# "soften": places where the skin of two parts runs together (a groin, an armpit) and the weights should fade over a hand's breadth, not an inch
for r_ in SET.get('soften', []):
    k_ = np.clip(1.6 * (1 - np.linalg.norm((UNIQ - V(*r_['at'])) / V(*(r_['radius'] if isinstance(r_['radius'], list) else [r_['radius']] * 3)), axis=1)), 0, 1)[:, None] * (UWEIGHT.max(1, keepdims=True) < 1.01)
    k_[np.isin(MAIN, r_.get('keep', []))] = 0
    for _ in range(r_.get('n', 250)): UWEIGHT = UWEIGHT + k_ * (NEXT @ UWEIGHT - UWEIGHT) * .9
if SET.get('soften'):
    keep_ = np.argsort(-UWEIGHT, 1)[:, :4]; M_ = np.zeros_like(UWEIGHT); np.put_along_axis(M_, keep_, np.take_along_axis(UWEIGHT, keep_, 1), 1); M_[M_ < .01] = 0; UWEIGHT = M_ / M_.sum(1, keepdims=True); MAIN = np.array(NAMES)[UWEIGHT.argmax(1)]

def mush():   # The look of a "delta mush" (every pose smoothed like living skin, with the sculpted detail put back on top) worked out for poses from every
    # clip, then the four plain weights a game can draw are fitted to it, and what they still miss in the standing pose is corrected in the shape itself.
    global UWEIGHT, UNIQ, REST, LEN, BIG, MAIN
    n_it, nv, nb = style('mush', 24), len(UNIQ), len(NAMES); solid_ = UWEIGHT.max(1) > .999; hard = np.zeros(nv, bool)
    for r in SET.get('regions', []):
        if r.get('rigid'): hard |= in_region(UNIQ, r) & solid_
    hard |= jaws(); free = (~hard)[:, None].astype(float); N = NEXT
    def flat(X, n=n_it):
        for _ in range(n): X = X + free * .6 * (N @ X - X)
        return X
    soft_w = flat(UWEIGHT.copy(), 12); cand = np.argsort(-soft_w, 1)[:, :7]; detail = UNIQ - flat(UNIQ.copy()); rows = np.arange(nv)[:, None]
    picks = [(c, i, 5. if c['name'] == 'idle' and i == 0 else 1.) for c in BAKED for i in np.unique(np.linspace(0, c['n'], {'idle': 3, 'walk': 9, 'death': 9}.get(c['name'], 6)).astype(int))]
    AA = np.zeros((nv, 7, 7)); Ab = np.zeros((nv, 7)); keep_ = []
    for c, i, w in picks:
        G, pos = {}, {}
        for b in ORDER:
            B = BONES[b]
            if B.parent is None: G[b] = c['local'][i][b]; pos[b] = c['root'][i]
            else: G[b] = G[B.parent] @ c['local'][i][b]; pos[b] = pos[B.parent] + G[B.parent] @ (B.head - BONES[B.parent].head)
        GG = np.array([G[b] for b in NAMES]); off = np.array([pos[b] - G[b] @ BONES[b].head for b in NAMES]); X = np.einsum('bij,vj->vbi', GG, UNIQ) + off[None]
        P = np.einsum('vb,vbi->vi', UWEIGHT, X); R = np.einsum('vb,bij->vij', soft_w, GG); U, _, Vt = np.linalg.svd(R); R = U @ Vt; T = flat(P.copy()) + np.einsum('vij,vj->vi', R, detail); T[hard] = P[hard]
        Y = X[rows, cand] - T[:, None]; AA += w * np.einsum('vai,vbi->vab', Y, Y)   # with the weights summing to one, only the offsets from the target matter
        if c['name'] in ('idle', 'walk'): keep_.append((GG, off, T, w * (3 if c['name'] == 'idle' else 1)))
    old = UWEIGHT[rows, cand]; old /= old.sum(1, keepdims=True) + 1e-12; reg = style('mush_hold', 2e-4) * len(picks) * S_ * S_
    def fit(allowed, w):
        H = AA + reg * np.eye(7); g = reg * old
        for _ in range(160):   # pairs of weights trade with each other, so the sum stays one and none goes below nothing
            grad = np.einsum('vab,vb->va', H, w) - g; grad_a = np.where(allowed, grad, 9e9); lo = grad_a.argmin(1); grad_b = np.where(allowed & (w > 1e-9), grad, -9e9); hi = grad_b.argmax(1); r = np.arange(nv)
            curve = H[r, lo, lo] + H[r, hi, hi] - 2 * H[r, lo, hi] + 1e-12; step = np.clip((grad[r, hi] - grad[r, lo]) / curve, 0, w[r, hi]); step[lo == hi] = 0; w[r, lo] += step; w[r, hi] -= step
        return w
    w = fit(np.ones((nv, 7), bool), old.copy()); top = np.argsort(-w, 1)[:, :4]; ok = np.zeros((nv, 7), bool); np.put_along_axis(ok, top, True, 1); w = np.where(ok, w, 0); w /= w.sum(1, keepdims=True); w = fit(ok, w); w[w < .01] = 0; w /= w.sum(1, keepdims=True)
    new = np.zeros((nv, nb)); np.put_along_axis(new, cand, w, 1); new[hard] = UWEIGHT[hard]; before = strain(); UWEIGHT = new
    fix, tot = np.zeros((nv, 3)), 0.
    for GG, off, T, w_ in keep_:
        M = np.einsum('vb,bij->vij', UWEIGHT, GG); P = np.einsum('vij,vj->vi', M, UNIQ) + UWEIGHT @ off; M = M + 1e-6 * np.eye(3); det = np.abs(np.linalg.det(M)); fix += w_ * np.where(det[:, None] > .2, np.linalg.solve(M, (T - P)[:, :, None])[:, :, 0], 0); tot += w_
    fix = fix / tot * free; size_ = np.linalg.norm(fix, axis=1, keepdims=True); fix *= np.minimum(1, 1.4 * (N @ size_) / (size_ + 1e-9)); fix = flat(fix, style('mush_even', 0)) * free; long_ = np.linalg.norm(fix, axis=1, keepdims=True); fix *= np.minimum(1, .06 * S_ / (long_ + 1e-9)); print(f'RELAX mush: shape corrected by up to {long_.max() / S_:.3f} heights')
    me = OB.data; loops = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get('vector', loops); loops = loops.reshape(-1, 3); at = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', at); at = TWIN[at]
    def bent(X):   # the plain smooth normal at each point: how it turns is how the sculpted one must turn
        f = np.cross(X[FACES[:, 1]] - X[FACES[:, 0]], X[FACES[:, 2]] - X[FACES[:, 0]]); n = np.zeros_like(X); [np.add.at(n, FACES[:, q], f) for q in range(3)]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    n0, n1 = bent(UNIQ), bent(UNIQ + fix); ax = np.cross(n0, n1)[at]; co = np.sum(n0 * n1, 1)[at][:, None]; loops = np.where(co > -.5, loops * co + np.cross(ax, loops) + ax * np.sum(ax * loops, 1, keepdims=True) / np.maximum(1 + co, .3), n1[at]); loops /= np.linalg.norm(loops, axis=1, keepdims=True) + 1e-12
    UNIQ = UNIQ + fix; REST = UNIQ[TWIN]; me.vertices.foreach_set('co', REST.ravel()); me.update(); me.normals_split_custom_set(loops.tolist()); LEN = np.linalg.norm(UNIQ[EDGE[:, 0]] - UNIQ[EDGE[:, 1]], axis=1); BIG = LEN > .004 * S_; MAIN = np.array(NAMES)[UWEIGHT.argmax(1)]
    print(f'RELAX mush: edges pulled over 2x, {int((before > 2).sum())} before and {int((strain() > 2).sum())} after')
    throat()

def throat():   # a mouth that was sculpted shut has nothing behind the lips: a dark red gullet is hung from the cut edge ("throat": where it ends, inside the neck)
    global UWEIGHT, UNIQ, REST, TWIN, FACES, EDGE, LEN, BIG, MAIN
    J = SET.get('mouth') or {}
    if 'throat' not in J: return
    E_ = np.concatenate([FACES[:, [0, 1]], FACES[:, [1, 2]], FACES[:, [2, 0]]]); E_ = E_[E_[:, 0] != E_[:, 1]]; _, first, cnt = np.unique(np.sort(E_, 1), axis=0, return_index=True, return_counts=True); rim = E_[first[cnt == 1]]; rim = rim[in_region(UNIQ, {'box': J['box']})[rim].all(1)]
    n = len(UNIQ); _, comp = csgraph.connected_components(sparse.coo_matrix((np.ones(len(rim)), (rim[:, 0], rim[:, 1])), shape=(n, n)), directed=False); size_ = np.bincount(comp[rim[:, 0]], minlength=comp.max() + 1); big = size_[comp[rim[:, 0]]] >= 12
    print('THROAT', len(rim), 'edges round the hole,', int(big.sum()), 'of them the lips'); lip = np.unique(rim); slot = -np.ones(n, int); slot[lip] = np.arange(len(lip)); end = np.zeros((len(lip), 3)); mine = np.zeros(len(lip), bool); mine[slot[np.unique(rim[big])]] = True
    for i, v in enumerate(lip): end[i] = V(*J['throat']) if mine[i] else UNIQ[lip[comp[lip] == comp[v]]].mean(0)
    head = np.zeros(len(NAMES)); head[NAMES.index('head')] = 1; S = J.get('rings', [.06, .22, .45, .72, 1.]); up = np.sign(UWEIGHT[lip, NAMES.index('head')] - UWEIGHT[lip, NAMES.index('jaw')]); P, W = [], []
    for q in S:
        P.append(UNIQ[lip] + (end - UNIQ[lip]) * q * [1, 1 if q > .3 else .8, 1] + V(0, 0, 1) * (up * mine * J.get('vault', .02) * S_ * math.sin(math.pi * q))[:, None]); k = min(1., q * q * 1.2); W.append(np.where(mine[:, None], UWEIGHT[lip] * (1 - k) + head * k, UWEIGHT[lip]))
    ring = [lip] + [n + i * len(lip) + np.arange(len(lip)) for i in range(len(S))]; me = OB.data; nv0 = len(me.vertices); a, b = slot[rim[:, 1]], slot[rim[:, 0]]
    quads = [np.stack([ring[i][a], ring[i][b], ring[i + 1][b], ring[i + 1][a]], 1) for i in range(len(S))]; twin = -np.ones(n, int); twin[TWIN] = np.arange(len(TWIN))   # the lips get points of their own, so the seam stays sharp
    nodes = [x for x in me.materials[0].node_tree.nodes if x.type == 'TEX_IMAGE']; node = next((x for x in nodes if any(l.to_socket.name == 'Base Color' for l in x.outputs[0].links)), nodes[0]); im = np.array(Image.open(io.BytesIO(node.image.packed_file.data)).convert('RGB')).astype(float); mean = ndimage.uniform_filter(im, (9, 9, 0)); rough = np.abs(im - mean).sum(2); rough = ndimage.uniform_filter(rough, 9)
    def paint(c): r_, c_ = np.unravel_index((np.abs(mean - np.array(c)).sum(2) + rough).argmin(), rough.shape); print('  paint', c, mean[r_, c_].round()); return ((c_ + .5) / im.shape[1], 1 - (r_ + .5) / im.shape[0])
    paints = [paint(c) for c in J.get('paint', [[104, 50, 44], [80, 34, 30], [54, 22, 20], [32, 14, 12], [18, 8, 8]])]
    import bmesh
    old = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get('vector', old); old = old.reshape(-1, 3); cut = n + len(S) * len(lip); U_ = np.concatenate([UNIQ] + P); f_all = np.concatenate(quads); mv = np.concatenate([lip, np.arange(n, cut)]); where = -np.ones(cut, int); where[mv] = nv0 + np.arange(len(mv))
    lay = me.uv_layers.active.name; nl, np_ = len(me.loops), len(me.polygons); me.vertices.add(len(mv)); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); co[nv0:] = U_[mv]; me.vertices.foreach_set('co', co.ravel())
    me.loops.add(4 * len(f_all)); me.polygons.add(len(f_all)); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); vi[nl:] = where[f_all].ravel(); me.loops.foreach_set('vertex_index', vi); st = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_start', st); st[np_:] = nl + 4 * np.arange(len(f_all)); me.polygons.foreach_set('loop_start', st)
    uv = me.uv_layers[lay].data; tone = np.repeat(np.arange(len(S)), 4 * len(rim)); [setattr(uv[nl + i], 'uv', paints[min(t, len(paints) - 1)]) for i, t in enumerate(tone)]; me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    fn = np.cross(U_[f_all[:, 2]] - U_[f_all[:, 0]], U_[f_all[:, 3]] - U_[f_all[:, 1]]); vn = np.zeros_like(U_); [np.add.at(vn, f_all[:, q], fn) for q in range(4)]; vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    me.normals_split_custom_set(np.concatenate([old, vn[f_all.ravel()]]).tolist()); UNIQ = U_; TWIN = np.concatenate([TWIN, mv]); REST = UNIQ[TWIN]; UWEIGHT = np.concatenate([UWEIGHT] + W); keep = np.argsort(-UWEIGHT, 1)[:, :4]; M_ = np.zeros_like(UWEIGHT); np.put_along_axis(M_, keep, np.take_along_axis(UWEIGHT, keep, 1), 1); UWEIGHT = M_ / M_.sum(1, keepdims=True)
    FACES = np.concatenate([FACES, f_all[:, :3], f_all[:, [0, 2, 3]]]); EDGE = np.unique(np.sort(np.concatenate([FACES[:, [0, 1]], FACES[:, [1, 2]], FACES[:, [2, 0]]]), 1), axis=0); LEN = np.linalg.norm(UNIQ[EDGE[:, 0]] - UNIQ[EDGE[:, 1]], axis=1); BIG = LEN > .004 * S_; MAIN = np.array(NAMES)[UWEIGHT.argmax(1)]

def jaws():   # upper and lower teeth pass each other, so no box can part them: each point belongs to the jaw it is nearer to over the skin
    global UWEIGHT, FACES, EDGE, LEN, BIG
    J = SET.get('mouth')
    if not J: return np.zeros(len(UNIQ), bool)
    (xa, za), (xb, zb) = J['line']; line = za + (UNIQ[:, 0] - xa) * (zb - za) / (xb - xa); h = UNIQ[:, 2] - line; inside = in_region(UNIQ, {'box': J['box']}); band = J.get('band', .04)
    G = sparse.coo_matrix((np.r_[LEN, LEN] + 1e-6, (np.r_[EDGE[:, 0], EDGE[:, 1]], np.r_[EDGE[:, 1], EDGE[:, 0]])), shape=(len(UNIQ),) * 2).tocsr()
    near = [csgraph.dijkstra(G, directed=False, indices=np.where(inside & (s_ * h > band))[0], min_only=True) for s_ in (1, -1)]; lower = near[1] < near[0]
    a, b = J['hinge']; k = np.clip((UNIQ[:, 0] - a) / (b - a), 0, 1); k = (k * k * (3 - 2 * k) * inside)[:, None]; hot = np.zeros_like(UWEIGHT); hot[np.arange(len(UNIQ)), np.where(lower, NAMES.index('jaw'), NAMES.index('head'))] = 1
    UWEIGHT = UWEIGHT * (1 - k) + hot * k; UWEIGHT /= UWEIGHT.sum(1, keepdims=True); sure = k[:, 0] > .999
    if J.get('part'):   # where the lips or the tips of the teeth were sculpted stuck together, the few faces that join them are taken out
        f = lower[FACES]; gone = (f.any(1) & ~f.all(1)) & (UNIQ[FACES][:, :, 0].min(1) > J['part'])
        if gone.any():
            import bmesh
            triangles(OB); bm = bmesh.new(); bm.from_mesh(OB.data); bm.faces.ensure_lookup_table(); poly = np.array([t.polygon_index for t in OB.data.loop_triangles]); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.unique(poly[gone])], context='FACES_ONLY'); bm.to_mesh(OB.data); bm.free(); print('CUT', int(gone.sum()), 'triangles between the jaws')
            FACES = FACES[~gone]; EDGE = np.unique(np.sort(np.concatenate([FACES[:, [0, 1]], FACES[:, [1, 2]], FACES[:, [2, 0]]]), 1), axis=0); LEN = np.linalg.norm(UNIQ[EDGE[:, 0]] - UNIQ[EDGE[:, 1]], axis=1); BIG = LEN > .004 * S_
    return sure
EDGE = np.unique(np.sort(np.concatenate([FACES[:, [0, 1]], FACES[:, [1, 2]], FACES[:, [2, 0]]]), 1), axis=0); LEN = np.linalg.norm(UNIQ[EDGE[:, 0]] - UNIQ[EDGE[:, 1]], axis=1); BIG = LEN > .004 * S_
MOUTH = jaws()
