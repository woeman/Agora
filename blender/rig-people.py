# The two-legged characters that are keyed by hand, one class each: "mummy", "warden" (the jackal) and "elder" (Ijapa and his staff).
# rig-creature.py runs this file inside itself when a settings file asks for one of these plans, so everything there is to hand.
#
# A clip here is a table of keys. Each channel is a list of (time 0..1, value); None means "as it stands". Angles are in degrees.
#   move                 the hips, in heights (forward, left, up)
#   body spine neck head (nose up, turn left, lean left)
#   L R                  each wrist, from its shoulder, in arm lengths and riding with the chest: (forward, outward, up)
#   Lp Rp                which way the elbow points; Lh Rh the hand: (bend back, turn, lean, roll of the forearm); Lc Rc curl of the fingers
#   fL fR                each foot, in heights, and its pitch: (forward, left, up, toes up); free = how far the legs ride with the hips
#   cL cR                the same foot offset while the legs ride with the hips; rest = how firmly the body is laid on the floor
D2R = math.pi / 180

def flow(t, ks):   # runs smoothly through the keys, stops where two are alike, never overshoots
    T = [k[0] for k in ks]; Y = np.array([k[1] for k in ks], float); n = len(ks)
    if t <= T[0] or n == 1: return Y[0]
    if t >= T[-1]: return Y[-1]
    i = max(j for j in range(n - 1) if T[j] <= t); h = np.diff(T); d = np.diff(Y, axis=0) / h[:, None]
    def slope(j):
        if j in (0, n - 1): return np.zeros(Y.shape[1])
        a, b = d[j - 1], d[j]; w1, w2 = 2 * h[j] + h[j - 1], h[j] + 2 * h[j - 1]; ok = a * b > 0
        return np.where(ok, (w1 + w2) / (w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1)), 0)
    u = (t - T[i]) / h[i]; m0, m1 = slope(i) * h[i], slope(i + 1) * h[i]
    return (2*u**3 - 3*u*u + 1) * Y[i] + (u**3 - 2*u*u + u) * m0 + (3*u*u - 2*u**3) * Y[i + 1] + (u**3 - u*u) * m1

def twist_about(R, ax):   # the part of a turn that is about one axis
    q = quat(R); v = np.array([q.x, q.y, q.z]) @ ax; return 2 * math.atan2(v, q.w) if q.w >= 0 else 2 * math.atan2(-v, -q.w)

def place_hand(ps, k, G, pos):   # the collar bone, upper arm, forearm and hand that bring a wrist to where it is wanted
    h = ps.hands[k]; m = 1 if k.endswith('_L') else -1; bs = ARMS[k]; J = [BONES[b].head for b in bs[:3]]; u0, f0 = J[1] - J[0], J[2] - J[1]; a, b = np.linalg.norm(u0), np.linalg.norm(f0); C = G[CHEST]; mir = V(1, m, 1)
    def target(sh): return sh + C @ (V(*h['at']) * mir) * (a + b)
    col = k + '_collar'; Gc = C; sh = pos[CHEST] + C @ (J[0] - BONES[CHEST].head); t = target(sh); grip = None
    if 'staff' in h:   # the hand is set by the staff it holds: planted on the ground, or carried
        s = h['staff']; grip = pyr(*(x * D2R for x in s['tilt'])); foot = V(*SET['staff_tip']); p = foot + V(*s['tip']) * S_ + grip @ (J[2] - foot); t = t * (1 - s['plant']) + p * s['plant']
    if col in BONES:
        pos[col] = pos[CHEST] + C @ (BONES[col].head - BONES[CHEST].head); Gc = slerp(np.eye(3), between(C @ (J[2] - J[0]), t - sh), h.get('collar', .22)) @ C; G[col] = Gc; sh = pos[col] + Gc @ (J[0] - BONES[col].head)
    v = t - sh; d = max(abs(a - b) + .02, min(np.linalg.norm(v), (a + b) * .997)); n = v / np.linalg.norm(v); q = C @ (V(*h['pole']) * mir); q = q - n * (q @ n); q /= np.linalg.norm(q) + 1e-9
    x = (d * d + a * a - b * b) / (2 * d); y = math.sqrt(max(0, a * a - x * x)); e = n * x + q * y; w = n * d
    Gu = between(Gc @ u0, e) @ Gc; Gf = between(Gu @ f0, w - e) @ Gu; ax = f0 / b; hd = h['hand']; pron = m * hd[3] * D2R
    local = axis_rot(ax, pron) @ pyr(hd[0] * D2R, m * hd[1] * D2R, m * hd[2] * D2R); Gh = Gf @ local
    if grip is not None: Gh = grip; pron = twist_about(Gf.T @ Gh, ax)
    Gf = Gf @ axis_rot(ax, pron * .5)
    for bn, g, p in zip(bs, (Gu, Gf, Gh), (sh, sh + e, sh + w)): G[bn], pos[bn] = g, p
    if len(bs) > 3: G[bs[3]] = Gh @ pitch(-h.get('curl', 0) * D2R * h.get('curl_sign', 1)) if 'curl_axis' not in SET else Gh @ axis_rot(V(*SET['curl_axis']) * V(m, 1, m), h.get('curl', 0) * D2R); pos[bs[3]] = pos[bs[2]] + Gh @ (BONES[bs[3]].head - J[2])

class Keyed(Biped):
    STAND = {}
    ZERO = dict(move=(0, 0, 0), body=(0, 0, 0), spine=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), L=(.15, .3, -.9), R=(.15, .3, -.9), Lp=(-1, .3, 0), Rp=(-1, .3, 0), Lh=(0, 0, 0, 0), Rh=(0, 0, 0, 0), Lc=(0,), Rc=(0,),
                fL=(0, 0, 0, 0), fR=(0, 0, 0, 0), cL=(0, 0, 0), cR=(0, 0, 0), free=(0,), rest=(0,), jaw=(0,), sway=(1,))
    def base(s, k): return s.STAND.get(k, s.ZERO.get(k))
    def pose(s, t, turns=1, **ch):
        val = {}
        for k in {**s.ZERO, **s.STAND, **ch}:
            ks = ch.get(k); b = s.base(k)
            if ks is None: val[k] = np.array(b, float)
            elif isinstance(ks, list): val[k] = flow(t, [(q[0], b if q[1] is None else q[1]) for q in ks])
            else: val[k] = np.array(ks, float)
        return s.build(t, val, turns)
    def build(s, t, v, turns=1):
        p = Pose(); p.move = tuple(v['move'] * S_); p.body, p.spine, p.neck, p.head = [tuple(v[k] * D2R) for k in ('body', 'spine', 'neck', 'head')]; p.jaw = v['jaw'][0] * D2R; p.rest = float(v['rest'][0]); p.hands = {}; fr = float(v['free'][0])
        for q in 'LR':
            f, c = v['f' + q], v['c' + q]; p.foot('leg_' + q, tuple(f[:3] * S_), f[3] * D2R, 0, fr); p.feet['leg_' + q]['dc'] = tuple(c * S_)
            if 'arm_' + q in ARMS: p.hands['arm_' + q] = dict(at=v[q], pole=v[q + 'p'], hand=v[q + 'h'], curl=float(v[q + 'c'][0]))
        return tails(p, t, float(v['sway'][0]), turns)
    def steps(s, v, t, L, R):   # each foot: (stride, share of the time on the ground, lift, push off at the toe, when it lands)
        for q, (st, duty, lift, toe, land) in (('L', L), ('R', R)):
            u = (t - land) % 1.
            if u < duty: k = u / duty; v['f' + q] = V(st * (.5 - k), 0, 0, -toe * ease((k - .7) / .3))
            else:
                k = (u - duty) / (1 - duty); a = 1 - duty   # leaves and lands at the speed of the ground, so nothing jerks
                x = -.5 - k * a / duty + (1 + a / duty) * ease(k); v['f' + q] = V(st * x, 0, lift * math.sin(math.pi * k) ** 1.1, -toe * (1 - ease(k / .55)) + toe * .35 * math.sin(math.pi * max(0, (k - .45) / .55)))
        return v
    def topple(s, deg, heel): h = V(heel, 0, 0); r = BONES['root'].head; return tuple((h + pitch(deg * D2R) @ (r - h) - r) / S_)   # where the hips go when it falls stiff about its heels
    def val(s, **k): return {q: np.array(k.get(q, s.base(q)), float) for q in {**s.ZERO, **s.STAND, **k}}

class Mummy(Keyed):   # three thousand years stiff: heavy arms, one leg that drags, movements that start late and stop dead
    STAND = dict(body=(-2, 0, -1), spine=(-7, 0, 2), neck=(-4, 0, 0), head=(-3, 0, 7), move=(0, 0, .010), L=(.30, .20, -.88), R=(.20, .26, -.92), Lp=(-1, .5, 0), Rp=(-1, .5, 0), Lc=(14,), Rc=(20,), Lh=(-6, 0, 0, 0), Rh=(-10, 0, 0, 0))
    def idle(s, t):
        w = TAU * t; b = math.sin(w); c = math.sin(2 * w); tw = bump(t, .60, .66) - .7 * bump(t, .655, .72)   # a slow list from side to side, and once a round the neck jerks
        return s.build(t, s.val(move=(0, .010 * b, .009 + .002 * c), body=(-2, 0, -1 + 1.3 * b), spine=(-7 + 1.4 * c, 2 * b, 2 - 1.8 * b), neck=(-4 - .8 * c, 0, 0), head=(-3 + 3 * tw, 3 * math.sin(w - .6) + 6 * tw, 7 - 2.5 * b - 9 * tw),
            L=(.30 + .02 * b, .20 + .01 * c, -.88), R=(.20 - .025 * b, .26 + .01 * c, -.92), Lc=(14 + 5 * c,), Rc=(20 - 6 * b,)))
    def walk(s, t):   # the left foot steps, the body heaves over it, and the right is hauled along the ground behind
        w = TAU * t; r = math.sin(w - .5); v = s.val(); s.steps(v, t, (.32, .60, .042, 24, 0), (.32, .64, .012, 32, .5))
        v['fR'][3] += -5 * bump((t - .16) % 1, 0, .34)
        v.update(move=V(.004 * math.cos(2 * w), .026 * r, -.006 + .010 * math.cos(2 * w - 1.6)), body=V(-6 + 2 * math.cos(w), -5 * math.cos(w), 5.5 * r), spine=V(-10 - 4 * math.cos(w - .6), 12 * math.cos(w - .4), 2 - 8 * r), neck=V(2, -2 * math.cos(w - .6), 0), head=V(2 + 3 * math.cos(w - 1.2), -2 * math.cos(w - .8), 7 + 4 * math.sin(w - 1.3)),
            L=V(.86 + .05 * math.sin(w - .8), .02, -.20 + .06 * math.cos(w - 1.2)), Lp=V(-.2, .7, -1), Lh=V(-14 + 6 * math.cos(w - 1.6), 0, 0, 0), Lc=V(10 + 8 * math.sin(w)), R=V(.20 + .16 * math.cos(w - .9), .22, -.90), Rh=V(-8 + 7 * math.cos(w - 1.8), 0, 0, 0), sway=V(1.2))
        return s.build(t, v, 1)
    def watch(s, t):   # the head turns, stops, and only then does the rest of him follow
        return s.pose(t, head=[(0, None), (.12, (-3, 32, 4)), (.40, (-3, 24, 3)), (.52, (-3, -30, 9)), (.80, (-3, -22, 8)), (1, None)], neck=[(0, None), (.12, (-4, 14, 0)), (.42, (-4, 10, 0)), (.54, (-4, -14, 0)), (.82, (-4, -8, 0)), (1, None)],
            spine=[(0, None), (.10, None), (.26, (-7, 15, 1)), (.48, (-7, 13, 1)), (.68, (-7, -15, 4)), (.84, (-7, -11, 3)), (1, None)], body=[(0, None), (.14, None), (.3, (-2, 4, 1)), (.5, (-2, 3, 1)), (.7, (-2, -4, -3)), (1, None)], move=[(0, None), (.3, (0, .012, -.008)), (.5, (0, .010, -.008)), (.7, (0, -.012, -.008)), (1, None)],
            L=[(0, None), (.3, (.36, .22, -.85)), (.7, (.24, .22, -.9)), (1, None)], R=[(0, None), (.3, (.14, .28, -.92)), (.7, (.34, .26, -.86)), (1, None)])
    def taunt(s, t):   # both arms come up like dead weight, the head cracks back, a dry shudder
        sh = math.sin(TAU * 11 * t) * bump(t, .3, .82)
        p = dict(spine=[(0, None), (.2, (-20, 0, 2)), (.42, (12, 0, 0)), (.72, (11, 0, 0)), (1, None)], neck=[(0, None), (.2, (-10, 0, 0)), (.42, (12, 0, 0)), (.72, (12, 0, 0)), (1, None)], head=[(0, None), (.2, (-14, 0, 10)), (.42, (16 + 2 * sh, 2 * sh, -6 + 3 * sh)), (.72, (14 + 2 * sh, 2 * sh, -8 + 3 * sh)), (1, None)],
            move=[(0, None), (.2, (.0, 0, -.030)), (.42, (.012, 0, -.010)), (.72, (.012, 0, -.010)), (1, None)], fL=[(0, None), (.2, (.0, 0, 0, 0)), (.32, (.05, .01, .025, 0)), (.42, (.09, .01, 0, 0)), (.78, (.09, .01, 0, 0)), (.9, (.04, 0, .02, 0)), (1, None)])
        for q in 'LR': p.update({q: [(0, None), (.2, (.34, .10, -.86)), (.42, (.44, .72, -.22 + .015 * sh)), (.72, (.46, .70, -.20 + .015 * sh)), (1, None)], q + 'p': [(0, None), (.42, (-.6, .2, -1)), (.72, (-.6, .2, -1)), (1, None)], q + 'c': [(0, None), (.42, (-14,)), (.72, (-10,)), (1, None)], q + 'h': [(0, None), (.42, (12, 0, 0, 30)), (.72, (12, 0, 0, 30)), (1, None)]})
        return s.pose(t, **p)
    def display(s, t):   # one arm lifted, slowly, to point out who disturbed him
        return s.pose(t, R=[(0, None), (.14, (.4, .22, -.84)), (.36, (.96, .06, .06)), (.66, (.97, .04, .09)), (1, None)], Rp=[(0, None), (.36, (-.2, .5, -1)), (.66, (-.2, .5, -1)), (1, None)], Rc=[(0, None), (.36, (4,)), (.66, (4,)), (1, None)], Rh=[(0, None), (.36, (6, 0, 0, 0)), (.66, (6, 0, 0, 0)), (1, None)],
            spine=[(0, None), (.36, (-4, 14, 0)), (.66, (-4, 16, 0)), (1, None)], head=[(0, None), (.3, (-4, -8, 6)), (.66, (-7, -10, 9)), (1, None)], neck=[(0, None), (.36, (0, -8, 0)), (.66, (0, -8, 0)), (1, None)], L=[(0, None), (.4, (.2, .26, -.92)), (.66, (.2, .26, -.92)), (1, None)], move=[(0, None), (.36, (.016, 0, -.010)), (.66, (.018, 0, -.010)), (1, None)])
    CROSS = dict(L=(.42, -.52, -.17), R=(.54, -.50, -.09), Lp=(.1, .5, -1), Rp=(.1, .5, -1))   # the burial pose, arms crossed on the breast
    def salute(s, t):
        c = s.CROSS; p = {k: [(0, None), (.30, c[k]), (.68, c[k]), (1, None)] for k in ('Lp', 'Rp')}
        p.update(L=[(0, None), (.16, (.58, .10, -.62)), (.32, c['L']), (.68, c['L']), (.85, (.55, .12, -.66)), (1, None)], R=[(0, None), (.18, (.66, .10, -.50)), (.36, c['R']), (.68, c['R']), (.85, (.6, .12, -.62)), (1, None)])
        return s.pose(t, spine=[(0, None), (.3, (2, 0, 0)), (.5, (-20, 0, 0)), (.66, (-20, 0, 0)), (1, None)], body=[(0, None), (.3, None), (.5, (-8, 0, 0)), (.66, (-8, 0, 0)), (1, None)], neck=[(0, None), (.5, (-8, 0, 0)), (.66, (-8, 0, 0)), (1, None)], head=[(0, None), (.3, (0, 0, 0)), (.5, (-10, 0, 0)), (.66, (-10, 0, 0)), (1, None)], move=[(0, None), (.5, (-.02, 0, -.014)), (.66, (-.02, 0, -.014)), (1, None)], **p)
    def club(s, t):    # one arm hauled up stiff, then dropped with the whole back behind it
        return s.pose(t, R=[(0, None), (.12, (.5, .4, -.6)), (.25, (.42, .34, .80)), (.29, (.44, .30, .82)), (.37, (.90, -.04, -.12)), (.42, (.74, -.12, -.55)), (.56, (.70, -.12, -.60)), (1, None)], Rp=[(0, None), (.25, (.1, 1, -.1)), (.37, (-.1, 1, -.4)), (.56, (-.3, 1, -.3)), (1, None)], Rh=[(0, None), (.25, (24, 0, 0, 0)), (.38, (-14, 0, 0, 0)), (.56, (-18, 0, 0, 0)), (1, None)], Rc=[(0, None), (.25, (0,)), (.37, (34,)), (.56, (34,)), (1, None)],
            L=[(0, None), (.25, (.60, .14, -.58)), (.38, (.05, .42, -.84)), (.56, (.05, .40, -.86)), (1, None)], spine=[(0, None), (.25, (9, -20, 6)), (.29, (9, -21, 6)), (.38, (-24, 19, -3)), (.56, (-26, 18, -3)), (1, None)], body=[(0, None), (.25, (3, -8, 0)), (.38, (-9, 8, 0)), (.56, (-9, 8, 0)), (1, None)], head=[(0, None), (.25, (4, 14, 4)), (.38, (14, -10, 8)), (.56, (14, -10, 8)), (1, None)],
            move=[(0, None), (.25, (-.035, -.005, -.008)), (.38, (.085, .012, -.045)), (.56, (.088, .012, -.048)), (1, None)], fL=[(0, None), (.20, None), (.29, (.09, .005, .045, 6)), (.37, (.165, .01, 0, 0)), (.62, (.165, .01, 0, 0)), (.80, (.07, 0, .03, 0)), (.95, None), (1, None)], fR=[(0, None), (.29, None), (.40, (0, 0, 0, -24)), (.60, (0, 0, 0, -24)), (.84, None), (1, None)])
    def backhand(s, t):    # the left arm swung flat across him like a beam
        return s.pose(t, L=[(0, None), (.12, (.55, .05, -.5)), (.26, (.46, -.55, .02)), (.30, (.46, -.55, .04)), (.37, (.93, .20, .02)), (.43, (.42, .86, .02)), (.56, (.26, .92, -.04)), (.78, (.2, .6, -.7)), (1, None)], Lp=[(0, None), (.26, (.3, .8, -.8)), (.37, (-.2, .2, -1)), (.56, (-.8, 0, -.6)), (1, None)], Lh=[(0, None), (.26, (-10, 0, 0, 0)), (.40, (10, 0, 0, 0)), (.56, (14, 0, 0, 0)), (1, None)], Lc=[(0, None), (.3, (44,)), (.56, (40,)), (1, None)],
            R=[(0, None), (.26, (-.10, .44, -.84)), (.40, (.42, .34, -.70)), (.56, (.40, .34, -.72)), (1, None)], spine=[(0, None), (.26, (-9, -30, 0)), (.30, (-9, -31, 0)), (.42, (-7, 30, 5)), (.56, (-7, 32, 5)), (1, None)], body=[(0, None), (.26, (-2, -10, 0)), (.42, (-3, 11, 0)), (.56, (-3, 11, 0)), (1, None)], head=[(0, None), (.26, (0, 18, 6)), (.42, (0, -16, 4)), (.56, (0, -16, 4)), (1, None)], neck=[(0, None), (.26, (0, 12, 0)), (.42, (0, -12, 0)), (.56, (0, -12, 0)), (1, None)],
            move=[(0, None), (.26, (-.025, -.020, -.012)), (.40, (.055, .025, -.034)), (.56, (.055, .027, -.034)), (1, None)], fL=[(0, None), (.2, None), (.29, (.06, .02, .035, 4)), (.37, (.11, .03, 0, 0)), (.62, (.11, .03, 0, 0)), (.8, (.05, .01, .025, 0)), (.95, None), (1, None)], fR=[(0, None), (.3, None), (.42, (0, 0, 0, -18)), (.6, (0, 0, 0, -18)), (.84, None), (1, None)])
    def hammer(s, t):    # both fists above the head, and down
        p = {}
        for q in 'LR': p.update({q: [(0, None), (.12, (.62, .05, -.42)), (.26, (.44, -.06, .82)), (.30, (.40, -.06, .84)), (.38, (.90, -.26, -.10)), (.43, (.70, -.26, -.56)), (.57, (.68, -.26, -.60)), (1, None)], q + 'p': [(0, None), (.26, (.2, 1, -.1)), (.38, (0, 1, -.3)), (.57, (-.2, 1, -.2)), (1, None)], q + 'c': [(0, None), (.26, (50,)), (.57, (50,)), (1, None)], q + 'h': [(0, None), (.26, (16, 0, 0, 0)), (.38, (-10, 0, 0, 0)), (.57, (-12, 0, 0, 0)), (1, None)]})
        return s.pose(t, spine=[(0, None), (.26, (14, 0, 0)), (.30, (15, 0, 0)), (.39, (-30, 0, 0)), (.57, (-32, 0, 0)), (1, None)], body=[(0, None), (.26, (5, 0, 0)), (.39, (-12, 0, 0)), (.57, (-12, 0, 0)), (1, None)], neck=[(0, None), (.26, (4, 0, 0)), (.39, (8, 0, 0)), (.57, (8, 0, 0)), (1, None)], head=[(0, None), (.26, (4, 0, 2)), (.39, (16, 0, 4)), (.57, (14, 0, 4)), (1, None)],
            move=[(0, None), (.12, (-.01, 0, -.02)), (.26, (-.030, 0, .0)), (.39, (.075, 0, -.060)), (.57, (.075, 0, -.064)), (1, None)], fR=[(0, None), (.2, None), (.30, (.07, -.01, .045, 6)), (.38, (.14, -.01, 0, 0)), (.62, (.14, -.01, 0, 0)), (.8, (.06, 0, .03, 0)), (.95, None), (1, None)], fL=[(0, None), (.3, None), (.42, (0, 0, 0, -22)), (.6, (0, 0, 0, -22)), (.84, None), (1, None)], **p)
    def throttle(s, t):    # both hands straight out for the throat, then a wrench to the side
        p = {}
        for q, m in (('L', 1), ('R', -1)): p.update({q: [(0, None), (.12, (.35, .30, -.72)), (.24, (.28, .34, -.38)), (.37, (.95, -.20, .10)), (.46, (.93, -.22, .10)), (.60, (.72, -.24, .0)), (1, None)], q + 'p': [(0, None), (.24, (-.6, .8, -.6)), (.37, (-.1, 1, -.7)), (.6, (-.1, 1, -.6)), (1, None)], q + 'c': [(0, None), (.24, (-14,)), (.34, (-10,)), (.42, (56,)), (.6, (56,)), (1, None)], q + 'h': [(0, None), (.24, (18, 0, 0, 0)), (.37, (8, 0, 0, 0)), (.6, (4, 0, 0, 0)), (1, None)]})
        return s.pose(t, spine=[(0, None), (.24, (2, 0, 0)), (.37, (-18, 0, 0)), (.46, (-16, 10, 0)), (.60, (-12, 26, 6)), (1, None)], body=[(0, None), (.24, (2, 0, 0)), (.37, (-10, 0, 0)), (.60, (-8, 8, 0)), (1, None)], head=[(0, None), (.24, (4, 0, 8)), (.37, (16, 0, -4)), (.60, (12, -12, 12)), (1, None)], move=[(0, None), (.24, (-.030, 0, -.022)), (.37, (.095, 0, -.036)), (.60, (.080, .01, -.034)), (1, None)],
            fL=[(0, None), (.18, None), (.28, (.09, 0, .035, 4)), (.37, (.17, 0, 0, 0)), (.64, (.17, 0, 0, 0)), (.82, (.07, 0, .03, 0)), (.96, None), (1, None)], fR=[(0, None), (.28, None), (.40, (0, 0, 0, -26)), (.62, (0, 0, 0, -26)), (.86, None), (1, None)], **p)
    def curse(s, t):    # folds into the burial pose, then breaks out of it and lets the tomb out
        c = s.CROSS; sh = math.sin(TAU * 12 * t) * bump(t, .36, .76); p = {}
        for q in 'LR': p.update({q: [(0, None), (.10, (.62, .08, -.55)), (.21, c[q]), (.29, c[q]), (.40, (.78, .30, .30 + .012 * sh)), (.66, (.80, .34, .34 + .012 * sh)), (.84, (.5, .3, -.5)), (1, None)], q + 'p': [(0, None), (.21, c[q + 'p']), (.29, c[q + 'p']), (.42, (-.1, .8, -1)), (.66, (-.1, .8, -1)), (1, None)], q + 'h': [(0, None), (.21, (0, 0, 0, 0)), (.42, (36, 0, 0, 0)), (.66, (38, 0, 0, 0)), (1, None)], q + 'c': [(0, None), (.21, (10,)), (.42, (-16,)), (.66, (-16,)), (1, None)]})
        return s.pose(t, spine=[(0, None), (.21, (-16, 0, 0)), (.29, (-20, 0, 0)), (.41, (8, 0, 0)), (.66, (10, 0, 0)), (1, None)], neck=[(0, None), (.25, (-12, 0, 0)), (.41, (6, 0, 0)), (.66, (8, 0, 0)), (1, None)], head=[(0, None), (.25, (-16, 0, 0)), (.41, (8, sh, 2 * sh)), (.66, (12, sh, 2 * sh)), (1, None)], body=[(0, None), (.25, (-3, 0, 0)), (.41, (-2, 0, 0)), (.66, (-1, 0, 0)), (1, None)],
            move=[(0, None), (.25, (-.02, 0, -.030)), (.41, (.045, 0, -.012)), (.66, (.045, 0, -.010)), (1, None)], fL=[(0, None), (.26, None), (.33, (.05, 0, .03, 3)), (.40, (.09, 0, 0, 0)), (.72, (.09, 0, 0, 0)), (.85, (.04, 0, .025, 0)), (.97, None), (1, None)], sway=[(0, (1,)), (.4, (2.4,)), (.7, (2,)), (1, (1,))], **p)
    def jolt(s, t, m=1):   # he does not flinch; he is knocked, all of a piece
        return s.pose(t, move=[(0, None), (.2, (-.035, -.010 * m, -.012)), (.4, (-.030, -.010 * m, -.014)), (1, None)], body=[(0, None), (.2, (5, 5 * m, 2 * m)), (1, None)], spine=[(0, None), (.2, (3, 14 * m, 3 * m)), (.42, (-3, 9 * m, 3)), (1, None)], neck=[(0, None), (.2, (6, 0, 0)), (1, None)], head=[(0, None), (.16, (-12, 0, 4)), (.30, (18, 10 * m, -12 * m)), (1, None)],
            L=[(0, None), (.24, (.62, .30, -.55)), (.5, (.48, .28, -.74)), (1, None)], R=[(0, None), (.24, (.55, .36, -.58)), (.5, (.42, .32, -.78)), (1, None)], **{'fR' if m > 0 else 'fL': [(0, None), (.12, (-.03, 0, .02, 0)), (.26, (-.06, 0, 0, 0)), (.6, (-.06, 0, 0, 0)), (.8, (-.03, 0, .015, 0)), (1, None)]})
    def hit(s, t): return s.jolt(t, 1)
    def hit2(s, t): return s.jolt(t, -1)
    def death(s, t):   # goes rigid, tips over backwards like the lid of a coffin, and the arms fold themselves over the breast
        a = flow(t, [(0, (0,)), (.14, (-4,)), (.24, (0,)), (.60, (90,)), (.67, (86.5,)), (.74, (90,)), (1, (90,))])[0]
        if a > 0 and t < .6: a = 90 * max(0, (t - .24) / .36) ** 2.1
        q = 1 - ease(t / .2); mv = s.topple(max(a, 0), -.13); v = {}
        c = dict(L=(.35, -.54, -.24), R=(.44, -.52, -.16)); f = ease((t - .22) / .1)
        for k in 'LR': v.update({k: [(0, None), (.14, (.52, .34, -.66)), (.34, (.60, .40, -.38)), (.58, (.66, .36, -.30)), (.68, (.46, .10, -.50)), (.82, c[k]), (1, c[k])], k + 'p': [(0, None), (.34, (-.5, 1, -.5)), (.66, (-.2, 1, -.6)), (.82, (-.15, 1, -.5)), (1, (-.15, 1, -.5))], k + 'h': [(0, None), (.4, (14, 0, 0, 0)), (.82, (-4, 0, 0, 0)), (1, (-4, 0, 0, 0))], k + 'c': [(0, None), (.3, (-10,)), (.82, (16,)), (1, (16,))]})
        z = (0, 0, 0)
        return s.pose(t, move=[(0, tuple(np.array(mv) + V(0, 0, -.006) * q))], body=[(0, (a - 2 * q, 0, -1 * q))], spine=[(0, None), (.14, (8, 0, 0)), (.35, z), (1, z)], neck=[(0, None), (.14, (8, 0, 0)), (.45, (-10, 0, 0)), (.60, (4, 0, 0)), (.7, z), (1, z)], head=[(0, None), (.12, (14, 0, -8)), (.45, (-14, 0, 0)), (.60, (6, 0, 0)), (.70, (0, 0, 0)), (.82, (0, 0, 0)), (1, (0, 12, 3))],
            free=[(0, (f,))], rest=[(0, (f,))], cL=[(0, z), (.62, z), (.8, (0, -.03, 0)), (1, (0, -.03, 0))], cR=[(0, z), (.40, (.012, 0, .012)), (.60, z), (.8, (0, .03, 0)), (1, (0, .03, 0))], sway=[(0, (1,)), (.6, (1,)), (.8, (0,)), (1, (0,))], **v)
    CLIPS = {**Biped.CLIPS, 'idle': ('idle', 4.4), 'walk': ('walk', 1.), 'attack': ('club', 1.1), 'attack2': ('backhand', 1.1), 'attack3': ('hammer', 1.15), 'attack4': ('throttle', 1.1), 'cast': ('curse', 1.5), 'death': ('death', 1.5), 'watch': ('watch', 3.), 'taunt': ('taunt', 1.9), 'display': ('display', 2.4), 'salute': ('salute', 2.1), 'hit': ('hit', .47), 'hit2': ('hit2', .53)}
PLANS['mummy'] = Mummy

class Warden(Keyed):   # the jackal of the tombs: straight-backed, sure and unhurried, every gesture part of a rite
    STAND = dict(body=(0, 0, 0), spine=(1, 0, 0), neck=(2, 0, 0), head=(-3, 0, 0), move=(0, 0, .004), L=(.16, .24, -.93), R=(.16, .24, -.93), Lp=(-1, .5, 0), Rp=(-1, .5, 0), Lc=(8,), Rc=(8,), Lh=(-4, 0, 0, 0), Rh=(-4, 0, 0, 0))
    def ears(s, p, t, *at):   # an ear flicks at each of these moments
        for q, u, d in at:
            f = bump(t, u, u + d) - .5 * bump(t, u + d * .7, u + d * 1.5); p.chains['ear_' + q] = lambda i, n, f=f, m=(1 if q == 'L' else -1): (-.16 * f, m * .30 * f, 0)
        return p
    def still_ears(s, p):
        for q in 'LR': p.chains.setdefault('ear_' + q, lambda i, n: (0, 0, 0))
        return p
    def idle(s, t):
        w = TAU * t; b = math.sin(2 * w); c = math.sin(w); look = flow(t, [(0, (0,)), (.10, (0,)), (.17, (1,)), (.38, (1,)), (.45, (-.7,)), (.62, (-.7,)), (.70, (0,)), (1, (0,))])[0]
        p = s.build(t, s.val(move=(0, .005 * c, .003 + .0025 * b), body=(0, 0, .5 * c), spine=(1 + 1.6 * b, 1.5 * look, -.5 * c), neck=(2 - .8 * b, 6 * look, 0), head=(-3 - .6 * b, 10 * look, -2 * look), L=(.16 + .012 * b, .24 + .014 * b, -.93), R=(.16 + .012 * b, .24 + .014 * b, -.93), Lc=(8 + 3 * b,), Rc=(8 - 3 * b,)), 1)
        return s.ears(s.still_ears(p), t, ('L', .12, .07), ('R', .42, .07), ('L', .80, .06))
    def walk(s, t):   # a procession of one: long even strides, the head carried level, the hands quiet
        w = TAU * t; c = math.cos(w - .25); v = s.val(); s.steps(v, t, (.40, .58, .045, 26, 0), (.40, .58, .045, 26, .5))
        v.update(move=V(0, .009 * math.sin(w - .3), -.022 + .008 * math.cos(2 * w - 2.2)), body=V(-3, -6 * c, 1.6 * math.sin(w - .3)), spine=V(-1 + .8 * math.sin(2 * w), 11 * c, -2 * math.sin(w - .3)), neck=V(3, -2.5 * c, 0), head=V(0, -2.5 * c, .3),
            L=V(.18 - .30 * c, .20, -.93 + .05 * abs(c)), R=V(.18 + .30 * c, .20, -.93 + .05 * abs(c)), Lh=V(-4 + 8 * math.cos(w - 1), 0, 0, 0), Rh=V(-4 - 8 * math.cos(w - 1), 0, 0, 0))
        return s.still_ears(s.build(t, v, 1))
    def watch(s, t):   # the ears find it first, then the eyes, then the shoulders
        p = s.pose(t, head=[(0, None), (.08, None), (.20, (-2, 24, 3)), (.42, (-2, 22, 3)), (.56, (-6, -22, -7)), (.82, (-6, -20, -7)), (1, None)], neck=[(0, None), (.08, None), (.21, (2, 15, 0)), (.43, (2, 14, 0)), (.57, (0, -14, 0)), (.83, (0, -12, 0)), (1, None)], spine=[(0, None), (.12, None), (.26, (1, 9, 0)), (.45, (1, 9, 0)), (.62, (0, -11, 0)), (.84, (0, -9, 0)), (1, None)],
            body=[(0, None), (.28, (0, 3, 0)), (.46, (0, 3, 0)), (.64, (0, -3, 0)), (1, None)], move=[(0, None), (.28, (0, .010, .002)), (.46, (0, .010, .002)), (.64, (.004, -.010, .002)), (.84, (.004, -.010, .002)), (1, None)], R=[(0, None), (.6, (.24, .20, -.90)), (.84, (.24, .20, -.90)), (1, None)])
        return s.ears(s.still_ears(p), t, ('L', .02, .09), ('R', .44, .09), ('R', .70, .06))
    def taunt(s, t):   # one hand shows the way down
        return s.still_ears(s.pose(t, R=[(0, None), (.16, (.45, .45, -.45)), (.34, (.88, .10, .22)), (.46, (.90, .06, .20)), (.58, (.86, .04, -.44)), (.76, (.86, .04, -.46)), (1, None)], Rp=[(0, None), (.34, (-.3, 1, -.6)), (.76, (-.3, 1, -.6)), (1, None)], Rh=[(0, None), (.34, (14, 0, 0, 0)), (.46, (14, 0, 0, 0)), (.58, (-16, 0, 0, 0)), (.76, (-16, 0, 0, 0)), (1, None)], Rc=[(0, None), (.34, (-6,)), (.76, (0,)), (1, None)],
            L=[(0, None), (.34, (-.10, .34, -.90)), (.76, (-.10, .34, -.90)), (1, None)], spine=[(0, None), (.34, (7, 10, 0)), (.46, (7, 10, 0)), (.58, (-4, 13, 0)), (.76, (-4, 13, 0)), (1, None)], neck=[(0, None), (.34, (6, -6, 0)), (.58, (-6, -7, 0)), (.76, (-6, -7, 0)), (1, None)], head=[(0, None), (.34, (4, -4, 0)), (.58, (-12, -5, 0)), (.76, (-12, -5, 0)), (1, None)],
            move=[(0, None), (.34, (.0, 0, .004)), (.58, (.022, 0, -.008)), (.76, (.022, 0, -.008)), (1, None)], fL=[(0, None), (.42, None), (.50, (.05, 0, .025, 3)), (.58, (.09, 0, 0, 0)), (.80, (.09, 0, 0, 0)), (.90, (.04, 0, .02, 0)), (1, None)]))
    def display(s, t):   # he is the balance: both hands out as the pans, one sinks, the other sinks, they come level
        k = flow(t, [(0, (0,)), (.22, (0,)), (.36, (1,)), (.52, (-1,)), (.66, (0,)), (1, (0,))])[0]; r = flow(t, [(0, (0,)), (.24, (1,)), (.74, (1,)), (1, (0,))])[0]; b = {q: s.base(q) for q in 'LR'}
        mix = lambda a, z: np.array(a, float) * (1 - r) + np.array(z, float) * r
        return s.still_ears(s.pose(t, L=mix(b['L'], (.50, .66, -.22 + .26 * k)), R=mix(b['R'], (.50, .66, -.22 - .26 * k)), Lp=mix(s.base('Lp'), (-.5, .3, -1)), Rp=mix(s.base('Rp'), (-.5, .3, -1)), Lh=mix(s.base('Lh'), (16, 0, 0, 78)), Rh=mix(s.base('Rh'), (16, 0, 0, 78)), Lc=mix((8,), (2,)), Rc=mix((8,), (2,)),
            spine=mix(s.base('spine'), (3, 0, -6 * k)), head=mix(s.base('head'), (-4, 7 * k, 4 * k)), neck=mix(s.base('neck'), (2, 5 * k, 0)), body=(0, 0, 0)))
    def salute(s, t):   # the closed hand to the breast, and a slow bow from the hips
        c = (.40, -.52, -.24); p = (-.1, .7, -1)
        return s.still_ears(s.pose(t, R=[(0, None), (.14, (.62, .20, -.52)), (.28, c), (.70, c), (.86, (.58, .20, -.58)), (1, None)], Rp=[(0, None), (.28, p), (.70, p), (1, None)], Rc=[(0, None), (.28, (62,)), (.70, (62,)), (1, None)], Rh=[(0, None), (.28, (0, 0, 0, 0)), (.7, (0, 0, 0, 0)), (1, None)], L=[(0, None), (.5, (.24, .20, -.92)), (.68, (.24, .20, -.92)), (1, None)],
            body=[(0, None), (.30, None), (.48, (-13, 0, 0)), (.66, (-13, 0, 0)), (.86, None), (1, None)], spine=[(0, None), (.28, (4, 0, 0)), (.48, (-15, 0, 0)), (.66, (-15, 0, 0)), (.88, (3, 0, 0)), (1, None)], neck=[(0, None), (.30, None), (.50, (-8, 0, 0)), (.66, (-8, 0, 0)), (1, None)], head=[(0, None), (.30, None), (.50, (-12, 0, 0)), (.66, (-12, 0, 0)), (1, None)], move=[(0, None), (.30, None), (.48, (-.035, 0, -.006)), (.66, (-.035, 0, -.006)), (1, None)]))
    LUNGE = dict(fL=[(0, None), (.16, None), (.28, (.10, 0, .035, 6)), (.36, (.20, .005, 0, 0)), (.60, (.20, .005, 0, 0)), (.80, (.08, 0, .03, 0)), (.95, None), (1, None)], fR=[(0, None), (.26, None), (.38, (0, 0, 0, -26)), (.60, (0, 0, 0, -26)), (.84, None), (1, None)])
    def spear(s, t):    # the straight hand: drawn back to the ribs, driven through
        return s.still_ears(s.pose(t, R=[(0, None), (.12, (.30, .28, -.72)), (.25, (-.12, .30, -.40)), (.29, (-.13, .30, -.38)), (.37, (.98, -.22, .06)), (.52, (.97, -.23, .06)), (.70, (.55, .10, -.50)), (1, None)], Rp=[(0, None), (.25, (-1, .5, -.1)), (.37, (-.3, 1, -.6)), (.52, (-.3, 1, -.6)), (1, None)], Rh=[(0, None), (.25, (6, 0, 0, 0)), (.37, (0, 0, 0, 0)), (.52, (0, 0, 0, 0)), (1, None)], Rc=[(0, None), (.25, (-6,)), (.52, (-6,)), (1, None)],
            L=[(0, None), (.25, (.80, -.06, -.06)), (.37, (.02, .36, -.42)), (.52, (.0, .36, -.44)), (1, None)], Lp=[(0, None), (.25, (-.3, 1, -.6)), (.37, (-1, .6, -.2)), (.52, (-1, .6, -.2)), (1, None)], Lh=[(0, None), (.25, (24, 0, 0, 0)), (.37, (0, 0, 0, 0)), (1, None)], Lc=[(0, None), (.25, (-4,)), (.37, (50,)), (.52, (50,)), (1, None)],
            spine=[(0, None), (.25, (2, -26, 0)), (.29, (2, -27, 0)), (.37, (-8, 26, 0)), (.52, (-8, 27, 0)), (1, None)], body=[(0, None), (.25, (0, -10, 0)), (.37, (-5, 13, 0)), (.52, (-5, 13, 0)), (1, None)], neck=[(0, None), (.25, (2, 14, 0)), (.37, (4, -16, 0)), (.52, (4, -16, 0)), (1, None)], head=[(0, None), (.25, (-4, 18, 0)), (.37, (2, -18, 0)), (.52, (2, -18, 0)), (1, None)],
            move=[(0, None), (.25, (-.030, 0, -.020)), (.37, (.100, 0, -.042)), (.52, (.102, 0, -.043)), (1, None)], **s.LUNGE))
    def reap(s, t):    # open claws drawn level across, right to left
        return s.still_ears(s.pose(t, R=[(0, None), (.12, (.35, .55, -.45)), (.25, (.02, .88, .12)), (.29, (.0, .90, .14)), (.35, (.82, .42, .08)), (.40, (.82, -.42, -.06)), (.52, (.48, -.66, -.18)), (.72, (.5, -.05, -.62)), (1, None)], Rp=[(0, None), (.25, (-1, .1, -.6)), (.36, (-.4, .8, -.7)), (.52, (.1, 1, -.6)), (1, None)], Rh=[(0, None), (.25, (20, 0, 0, 0)), (.37, (4, 0, 0, 0)), (.52, (-10, 0, 0, 0)), (1, None)], Rc=[(0, None), (.25, (-10,)), (.38, (22,)), (.52, (26,)), (1, None)],
            L=[(0, None), (.25, (.42, .10, -.72)), (.40, (-.25, .46, -.76)), (.52, (-.25, .46, -.76)), (1, None)], spine=[(0, None), (.25, (3, -30, 3)), (.29, (3, -31, 3)), (.40, (-7, 30, -2)), (.52, (-7, 33, -2)), (1, None)], body=[(0, None), (.25, (0, -11, 0)), (.40, (-4, 13, 0)), (.52, (-4, 14, 0)), (1, None)], neck=[(0, None), (.25, (2, 16, 0)), (.40, (2, -16, 0)), (.52, (2, -16, 0)), (1, None)], head=[(0, None), (.25, (-4, 20, 0)), (.40, (0, -20, 0)), (.52, (0, -20, 0)), (1, None)],
            move=[(0, None), (.25, (-.022, -.012, -.014)), (.38, (.078, .010, -.036)), (.52, (.080, .012, -.037)), (1, None)], fL=[(0, None), (.16, None), (.28, (.08, .01, .035, 6)), (.36, (.15, .02, 0, 0)), (.60, (.15, .02, 0, 0)), (.80, (.06, .01, .03, 0)), (.95, None), (1, None)], fR=s.LUNGE['fR']))
    def verdict(s, t):    # one hand raised to the sky and held a beat, then the sentence falls
        return s.still_ears(s.pose(t, R=[(0, None), (.12, (.55, .40, -.35)), (.24, (.30, .34, .86)), (.31, (.28, .32, .88)), (.38, (.92, -.12, .02)), (.43, (.78, -.22, -.50)), (.56, (.74, -.22, -.54)), (1, None)], Rp=[(0, None), (.24, (.1, 1, -.2)), (.38, (-.1, 1, -.5)), (.56, (-.3, 1, -.4)), (1, None)], Rh=[(0, None), (.24, (12, 0, 0, 0)), (.38, (-8, 0, 0, 0)), (.56, (-14, 0, 0, 0)), (1, None)], Rc=[(0, None), (.24, (-8,)), (.38, (14,)), (.56, (18,)), (1, None)],
            L=[(0, None), (.24, (.46, -.10, -.62)), (.40, (.02, .42, -.84)), (.56, (.02, .42, -.84)), (1, None)], spine=[(0, None), (.24, (11, -14, 4)), (.31, (12, -15, 4)), (.41, (-18, 14, -2)), (.56, (-19, 14, -2)), (1, None)], body=[(0, None), (.24, (2, -5, 0)), (.41, (-9, 7, 0)), (.56, (-9, 7, 0)), (1, None)], neck=[(0, None), (.24, (-2, 8, 0)), (.41, (6, -9, 0)), (.56, (6, -9, 0)), (1, None)], head=[(0, None), (.24, (-10, 8, 0)), (.41, (8, -8, 0)), (.56, (8, -8, 0)), (1, None)],
            move=[(0, None), (.24, (-.022, 0, .004)), (.31, (-.022, 0, .004)), (.41, (.088, 0, -.050)), (.56, (.090, 0, -.052)), (1, None)], **s.LUNGE))
    def rise(s, t):    # low, off the other foot, the left claw ripping upward
        return s.still_ears(s.pose(t, L=[(0, None), (.25, (-.36, .34, -.80)), (.29, (-.37, .34, -.79)), (.36, (.82, .12, -.36)), (.41, (.74, .06, .52)), (.52, (.58, .14, .66)), (.72, (.55, .25, -.30)), (1, None)], Lp=[(0, None), (.25, (-1, .6, .2)), (.40, (-.1, 1, -.6)), (.52, (-.1, 1, -.4)), (1, None)], Lh=[(0, None), (.25, (-10, 0, 0, 0)), (.38, (20, 0, 0, 0)), (.52, (22, 0, 0, 0)), (1, None)], Lc=[(0, None), (.25, (4,)), (.40, (30,)), (.52, (34,)), (1, None)],
            R=[(0, None), (.25, (.60, .02, -.52)), (.41, (-.15, .44, -.72)), (.52, (-.15, .44, -.72)), (1, None)], spine=[(0, None), (.25, (-16, 24, 3)), (.29, (-16, 25, 3)), (.41, (9, -22, 0)), (.52, (10, -24, 0)), (1, None)], body=[(0, None), (.25, (-8, 9, 0)), (.41, (1, -10, 0)), (.52, (1, -10, 0)), (1, None)], neck=[(0, None), (.25, (8, -12, 0)), (.41, (-2, 12, 0)), (.52, (-2, 12, 0)), (1, None)], head=[(0, None), (.25, (10, -16, 0)), (.41, (-2, 16, 0)), (.52, (-2, 16, 0)), (1, None)],
            move=[(0, None), (.25, (-.010, 0, -.066)), (.40, (.075, 0, -.012)), (.52, (.078, 0, -.010)), (1, None)], fR=[(0, None), (.18, None), (.28, (.08, 0, .035, 6)), (.36, (.17, -.005, 0, 0)), (.60, (.17, -.005, 0, 0)), (.80, (.07, 0, .03, 0)), (.95, None), (1, None)], fL=[(0, None), (.28, None), (.40, (0, 0, 0, -28)), (.60, (0, 0, 0, -28)), (.84, None), (1, None)]))
    def rite(s, t):    # gathers the soul at the breast, lifts it, and sends it on with both palms
        p = {}; sh = math.sin(TAU * 8 * t) * bump(t, .40, .74)
        for q in 'LR': p.update({q: [(0, None), (.14, (.52, -.14, -.52)), (.24, (.46, -.24, -.16)), (.34, (.40, .36, .74)), (.39, (.46, .34, .70)), (.47, (.92, .16, .06 + .008 * sh)), (.68, (.93, .18, .08 + .008 * sh)), (.84, (.52, .20, -.55)), (1, None)], q + 'p': [(0, None), (.24, (-.4, 1, -.5)), (.36, (0, 1, -.7)), (.47, (-.3, 1, -.7)), (.68, (-.3, 1, -.7)), (1, None)], q + 'h': [(0, None), (.14, (20, 0, 0, 60)), (.24, (30, 0, 0, 60)), (.36, (40, 0, 0, 20)), (.47, (58, 0, 0, 0)), (.68, (60, 0, 0, 0)), (1, None)], q + 'c': [(0, None), (.24, (14,)), (.47, (-8,)), (.68, (-8,)), (1, None)]})
        return s.still_ears(s.pose(t, spine=[(0, None), (.20, (-9, 0, 0)), (.37, (12, 0, 0)), (.47, (-7, 0, 0)), (.68, (-7, 0, 0)), (1, None)], body=[(0, None), (.20, (-2, 0, 0)), (.37, (2, 0, 0)), (.47, (-6, 0, 0)), (.68, (-6, 0, 0)), (1, None)], neck=[(0, None), (.20, (-7, 0, 0)), (.37, (8, 0, 0)), (.47, (2, 0, 0)), (.68, (2, 0, 0)), (1, None)], head=[(0, None), (.20, (-12, 0, 0)), (.37, (8, 0, 0)), (.47, (0, 0, 0)), (.68, (-1, 0, 0)), (1, None)],
            move=[(0, None), (.20, (-.012, 0, -.030)), (.37, (-.015, 0, .004)), (.47, (.070, 0, -.030)), (.68, (.072, 0, -.030)), (1, None)], fL=[(0, None), (.34, None), (.41, (.09, 0, .03, 4)), (.47, (.16, 0, 0, 0)), (.72, (.16, 0, 0, 0)), (.86, (.07, 0, .028, 0)), (.97, None), (1, None)], fR=[(0, None), (.38, None), (.48, (0, 0, 0, -18)), (.70, (0, 0, 0, -18)), (.88, None), (1, None)], sway=[(0, (1,)), (.47, (1.8,)), (1, (1,))], **p))
    def recoil(s, t, m=1):   # gives a step and no more; the face comes straight back to you
        a, b = ('L', 'R') if m > 0 else ('R', 'L')
        return s.still_ears(s.pose(t, move=[(0, None), (.22, (-.038, -.008 * m, -.022)), (.45, (-.034, -.006 * m, -.020)), (1, None)], spine=[(0, None), (.20, (9, 13 * m, 2 * m)), (.5, (-2, 6 * m, 0)), (1, None)], body=[(0, None), (.2, (3, 5 * m, 0)), (1, None)], neck=[(0, None), (.18, (9, 4 * m, 0)), (.45, (0, -6 * m, 0)), (1, None)], head=[(0, None), (.18, (10, 10 * m, -8 * m)), (.45, (-6, -8 * m, 0)), (1, None)],
            **{a: [(0, None), (.24, (.58, .12, -.42)), (.5, (.50, .12, -.52)), (1, None)], a + 'p': [(0, None), (.24, (-.6, 1, -.5)), (1, None)], a + 'c': [(0, None), (.24, (24,)), (1, None)], b: [(0, None), (.24, (.10, .46, -.80)), (1, None)], 'f' + b: [(0, None), (.12, (-.04, 0, .022, 0)), (.26, (-.08, 0, 0, 0)), (.60, (-.08, 0, 0, 0)), (.80, (-.035, 0, .018, 0)), (1, None)]}))
    def hit(s, t): return s.recoil(t, 1)
    def hit2(s, t): return s.recoil(t, -1)
    def death(s, t):   # one knee, both knees, the head bowed as if in prayer, and then he lies down on his side
        z = (0, 0, 0); f = flow(t, [(0, (0,)), (.36, (0,)), (.62, (1,)), (1, (1,))])[0]; r = [(0, (0,)), (.30, (0,)), (.40, (.4,)), (.55, (1,)), (1, (1,))]
        k = (-.245, 0, .030, -72); lie = (-.19, 0, .22)
        return s.still_ears(s.pose(t, move=[(0, None), (.12, (-.02, 0, -.05)), (.30, (-.045, 0, -.235)), (.40, (-.04, .03, -.24)), (.64, (-.02, .20, -.42)), (1, (-.02, .20, -.42))], body=[(0, None), (.12, (4, 0, 0)), (.30, (0, 0, 2)), (.40, (-4, 0, 14)), (.62, (-4, 0, 82)), (.68, (-4, 0, 79)), (.74, (-4, 0, 81)), (1, (-4, 0, 81))],
            spine=[(0, None), (.12, (9, 6, 0)), (.30, (-14, 0, 0)), (.42, (-18, 0, 6)), (.62, (-16, 0, -6)), (.8, (-14, 0, -4)), (1, (-14, 0, -4))], neck=[(0, None), (.12, (8, 0, 0)), (.32, (-16, 0, 0)), (.60, (-6, 0, -4)), (.72, (-6, 0, 14)), (1, (-6, 0, 14))], head=[(0, None), (.12, (12, 0, -5)), (.32, (-22, 0, 0)), (.60, (-6, 0, -6)), (.72, (-4, 0, 14)), (1, (-4, 0, 14))],
            fL=[(0, None), (.14, None), (.30, k), (1, k)], fR=[(0, None), (.06, None), (.14, (-.12, 0, .03, -30)), (.24, k), (1, k)], free=[(0, (f,))], cL=[(0, lie), (.42, lie), (.6, (-.18, -.075, .20)), (.8, (-.15, -.075, .15)), (1, (-.15, -.075, .15))], cR=[(0, lie), (.42, lie), (.62, (-.12, .075, .22)), (.8, (-.06, .095, .20)), (1, (-.06, .095, .20))], rest=r,
            L=[(0, None), (.14, (.50, .10, -.55)), (.32, (.30, .10, -.86)), (.50, (.66, .40, -.30)), (.64, (.78, .02, .50)), (1, (.78, .02, .50))], Lp=[(0, None), (.5, (-.4, .4, -1)), (.64, (.3, -.2, -1)), (1, (.3, -.2, -1))], Lc=[(0, None), (.7, (16,)), (1, (16,))], Lh=[(0, None), (.7, (0, 0, 0, 0)), (1, (0, 0, 0, 0))],
            R=[(0, None), (.12, (.42, -.40, -.38)), (.32, (.40, -.44, -.36)), (.46, (.52, -.20, -.50)), (.66, (.62, -.62, -.22)), (.74, (.58, -.74, -.24)), (1, (.58, -.74, -.24))], Rp=[(0, None), (.12, (-.2, 1, -.6)), (.6, (-.2, 1, -.6)), (1, (-.2, 1, -.6))], Rc=[(0, None), (.7, (18,)), (1, (18,))], Rh=[(0, None), (.7, (-14, 0, 0, 0)), (1, (-14, 0, 0, 0))], sway=[(0, (1,)), (.7, (0,)), (1, (0,))]))
    CLIPS = {**Biped.CLIPS, 'idle': ('idle', 4.8), 'walk': ('walk', .96), 'attack': ('spear', .95), 'attack2': ('reap', 1.), 'attack3': ('verdict', 1.1), 'attack4': ('rise', 1.), 'cast': ('rite', 1.6), 'death': ('death', 1.5), 'watch': ('watch', 2.8), 'taunt': ('taunt', 2.), 'display': ('display', 3.), 'salute': ('salute', 2.1), 'hit': ('hit', .45), 'hit2': ('hit2', .5)}
PLANS['warden'] = Warden

class Elder(Keyed):   # Ijapa: old, slow and never in a hurry, his weight on the staff and one eye on what you own
    ZERO = {**Keyed.ZERO, 'tip': (0, 0, 0), 'tilt': (0, 0, 0), 'plant': (1,)}   # the staff: where its foot stands, how it leans, and 1 = on the ground, 0 = carried by the hand
    STAND = dict(body=(-2, 0, 0), spine=(0, 0, 0), neck=(-3, 0, 0), head=(2, 4, 4), move=(0, 0, -.004), L=(.24, .20, -.86), Lp=(-1, .5, 0), Lc=(12,), Lh=(0, 0, 0, 0), R=(.50, .36, -.36), Rp=(-.5, 1, -.6), tilt=(0, 0, 0))
    def build(s, t, v, turns=1):
        p = super().build(t, v, turns); p.hands['arm_R'].update(staff=dict(tip=tuple(v['tip']), tilt=tuple(v['tilt']), plant=float(np.clip(v['plant'][0], 0, 1))), collar=.12); p.hands['arm_L']['collar'] = .12; return p
    def idle(s, t):    # breathes into the staff; the neck creeps out, he has a look, and draws it in again
        w = TAU * t; b = math.sin(2 * w); c = math.sin(w); out = flow(t, [(0, (0,)), (.10, (0,)), (.30, (1,)), (.52, (1,)), (.66, (0,)), (1, (0,))])[0]; look = flow(t, [(0, (0,)), (.28, (0,)), (.38, (1,)), (.47, (-.6,)), (.60, (0,)), (1, (0,))])[0]
        drum = max(0, math.sin(TAU * 7 * t)) * bump(t, .70, .95)
        return s.build(t, s.val(move=(.006 * c, -.008 * c, -.005 + .0025 * b), body=(-2 + .7 * b, 1.0 * c, -.9 * c), neck=(-3 + 9 * out - .8 * b, 7 * look, 0), head=(2 - 10 * out, 4 + 12 * look, 4 + 7 * look), L=(.24 + .015 * b, .20 + .01 * b, -.86), Lc=(12 + 14 * drum + 3 * b,), tilt=(1.2 * c, 0, -.6 * c)), 1)
    def walk(s, t):    # staff and left foot together, a heave, then the right foot catches up
        w = TAU * t; r = math.sin(w - .45); v = s.val(); s.steps(v, t, (.23, .64, .040, 14, 0), (.23, .64, .040, 14, .5)); st = .23; u = (t - .97) % 1.
        if u < .62: k = u / .62; tip = V(st * (.5 - k), 0, 0)
        else: k = (u - .62) / .38; tip = V(st * (-.5 - k * .38 / .62 + (1 + .38 / .62) * ease(k)), 0, .050 * math.sin(math.pi * k))
        v.update(tip=tip, tilt=V(tip[0] * S_ * 48, 0, -2 * r), move=V(.006 * math.cos(2 * w), .030 * r, -.016 + .010 * math.cos(2 * w - 1.9)), body=V(-5 + 1.8 * math.cos(2 * w - 2.6), -5 * math.cos(w - .3), 5.5 * r), spine=V(0, 3 * math.cos(w - .3), -1.5 * r),
            neck=V(1 - 4 * math.cos(2 * w - 1.6), 1.5 * math.cos(w), 0), head=V(4 + 3 * math.cos(2 * w - 2.2), 2 + 1.5 * math.cos(w), 3 - 3 * r), L=V(.22 - .24 * math.cos(w - .4), .18, -.88), Lh=V(-6 * math.cos(w - 1.2), 0, 0, 0), sway=V(1.2))
        return s.build(t, v, 1)
    def watch(s, t):   # neck low and far out to one side, then the other, the rest of him pretending to be asleep
        return s.pose(t, neck=[(0, None), (.20, (-9, 20, 0)), (.42, (-7, 22, 0)), (.60, (2, -20, 0)), (.82, (3, -22, 0)), (1, None)], head=[(0, None), (.20, (9, 14, 12)), (.32, (7, 20, 14)), (.42, (8, 18, 12)), (.60, (-2, -16, -12)), (.72, (-4, -22, -14)), (.82, (-2, -20, -12)), (1, None)], body=[(0, None), (.24, (-3, 3, 1.5)), (.42, (-3, 3, 1.5)), (.64, (-1, -3, -1.5)), (.82, (-1, -3, -1.5)), (1, None)],
            move=[(0, None), (.24, (.008, .010, -.008)), (.42, (.008, .010, -.008)), (.64, (.002, -.012, -.005)), (.82, (.002, -.012, -.005)), (1, None)], L=[(0, None), (.6, (.34, .16, -.82)), (.82, (.34, .16, -.82)), (1, None)], tilt=[(0, None), (.24, (1, 0, 1)), (.64, (0, 0, -2)), (.82, (0, 0, -2)), (1, None)])
    def taunt(s, t):   # raps the staff twice and laughs down his nose, the whole shell shaking
        z = (0, 0, 0); k = math.sin(TAU * 8.5 * t) * bump(t, .40, .92)
        return s.pose(t, tip=[(0, z), (.09, (0, 0, .055)), (.15, z), (.24, (0, 0, .065)), (.30, z), (1, z)], move=[(0, None), (.09, (0, 0, .002)), (.16, (.006, 0, -.012)), (.24, (0, 0, .002)), (.31, (.008, 0, -.014)), (.45, (-.008, 0, -.006 + .004 * k)), (.85, (-.008, 0, -.006 + .004 * k)), (1, None)], body=[(0, None), (.31, (-4, 0, 0)), (.46, (4 + 1.2 * k, 0, 0)), (.85, (4 + 1.2 * k, 0, 0)), (1, None)],
            neck=[(0, None), (.30, (-6, 0, 0)), (.46, (10 + 2 * k, 0, 0)), (.85, (10 + 2 * k, 0, 0)), (1, None)], head=[(0, None), (.30, (-2, 0, 0)), (.46, (8 + 3 * k, 8, 10)), (.66, (8 + 3 * k, -6, -8)), (.85, (8 + 3 * k, 4, 8)), (1, None)], L=[(0, None), (.46, (.54, -.14, -.52)), (.85, (.54, -.14, -.52 + .012 * k)), (1, None)], Lp=[(0, None), (.46, (-.6, 1, -.4)), (.85, (-.6, 1, -.4)), (1, None)], Lc=[(0, None), (.46, (24,)), (.85, (24,)), (1, None)])
    def display(s, t):   # the staff goes up over his head, as if the prize were already his
        z = (0, 0, 0)
        return s.pose(t, plant=[(0, (1,)), (.06, (1,)), (.24, (0,)), (.76, (0,)), (.92, (1,)), (1, (1,))], tip=[(0, z), (.06, z), (.24, (.02, 0, .16)), (.76, (.02, 0, .16)), (.92, z), (1, z)], R=[(0, None), (.12, (.60, .36, -.20)), (.34, (.52, .36, .66)), (.50, (.52, .34, .70)), (.68, (.52, .36, .66)), (.84, (.62, .36, -.10)), (1, None)], tilt=[(0, None), (.34, (4, 0, 8)), (.50, (-8, 0, 4)), (.68, (4, 0, 8)), (1, None)],
            body=[(0, None), (.34, (5, 6, 2)), (.68, (5, 6, 2)), (1, None)], neck=[(0, None), (.34, (13, -4, 0)), (.68, (13, -4, 0)), (1, None)], head=[(0, None), (.34, (8, -6, -6)), (.52, (8, 8, 6)), (.68, (8, -4, -4)), (1, None)], move=[(0, None), (.34, (-.012, .010, .004)), (.68, (-.012, .010, .004)), (1, None)], L=[(0, None), (.34, (.42, .62, -.40)), (.68, (.42, .64, -.38)), (1, None)], Lp=[(0, None), (.34, (-.8, .3, -1)), (.68, (-.8, .3, -1)), (1, None)], Lh=[(0, None), (.34, (14, 0, 0, 40)), (.68, (14, 0, 0, 40)), (1, None)], Lc=[(0, None), (.34, (-6,)), (.68, (-6,)), (1, None)])
    def salute(s, t):   # a low and thoroughly insincere bow, looking up before it is over
        return s.pose(t, body=[(0, None), (.32, (-17, 0, 0)), (.64, (-17, 0, 0)), (1, None)], move=[(0, None), (.32, (-.035, 0, -.024)), (.64, (-.035, 0, -.024)), (1, None)], neck=[(0, None), (.30, (-10, 0, 0)), (.46, (-10, 0, 0)), (.58, (6, 0, 0)), (.70, (6, 0, 0)), (1, None)], head=[(0, None), (.30, (-14, 0, 0)), (.46, (-14, 0, 0)), (.58, (14, 6, 12)), (.70, (12, 6, 12)), (1, None)],
            L=[(0, None), (.16, (.62, .20, -.46)), (.32, (.58, -.30, -.36)), (.66, (.58, -.30, -.36)), (.84, (.52, .16, -.62)), (1, None)], Lp=[(0, None), (.32, (-.3, 1, -.7)), (.66, (-.3, 1, -.7)), (1, None)], Lc=[(0, None), (.32, (10,)), (.66, (10,)), (1, None)], tilt=[(0, None), (.32, (-5, 0, 0)), (.64, (-5, 0, 0)), (1, None)])
    CARRY = dict(plant=[(0, (1,)), (.04, (1,)), (.17, (0,)), (.72, (0,)), (.93, (1,)), (1, (1,))], tip=[(0, (0, 0, 0)), (.04, (0, 0, 0)), (.17, (0, 0, .10)), (.72, (0, 0, .12)), (.93, (0, 0, 0)), (1, (0, 0, 0))])
    LUNGE = dict(fL=[(0, None), (.16, None), (.28, (.07, 0, .035, 5)), (.36, (.13, 0, 0, 0)), (.60, (.13, 0, 0, 0)), (.80, (.05, 0, .028, 0)), (.95, None), (1, None)], fR=[(0, None), (.28, None), (.39, (0, 0, 0, -14)), (.60, (0, 0, 0, -14)), (.84, None), (1, None)])
    def crack(s, t):    # the knob of the staff brought down on your head
        return s.pose(t, R=[(0, None), (.12, (.50, .34, .05)), (.25, (.30, .34, .66)), (.29, (.28, .34, .68)), (.37, (.84, .40, .12)), (.42, (.82, .42, -.14)), (.55, (.81, .42, -.16)), (.74, (.60, .34, .04)), (1, None)], tilt=[(0, None), (.12, (18, 0, 0)), (.25, (52, 4, 0)), (.29, (54, 4, 0)), (.37, (-52, 6, 0)), (.42, (-84, 8, 0)), (.47, (-78, 8, 0)), (.55, (-82, 8, 0)), (.76, (-26, 2, 0)), (1, None)],
            body=[(0, None), (.25, (7, -9, 2)), (.29, (7, -9, 2)), (.40, (-14, 11, -1)), (.55, (-14, 11, -1)), (1, None)], spine=[(0, None), (.25, (2, -6, 0)), (.40, (-4, 7, 0)), (.55, (-4, 7, 0)), (1, None)], neck=[(0, None), (.25, (-8, 8, 0)), (.40, (10, -8, 0)), (.55, (10, -8, 0)), (1, None)], head=[(0, None), (.25, (4, 8, 4)), (.40, (8, -8, 2)), (.55, (8, -8, 2)), (1, None)],
            move=[(0, None), (.25, (-.030, 0, -.006)), (.39, (.065, .008, -.034)), (.55, (.066, .008, -.035)), (1, None)], L=[(0, None), (.25, (.46, .30, -.62)), (.40, (-.05, .34, -.84)), (.55, (-.05, .34, -.84)), (1, None)], **s.CARRY, **s.LUNGE)
    def poke(s, t):    # levelled under the arm, and shoved
        return s.pose(t, R=[(0, None), (.12, (.45, .36, -.20)), (.25, (.02, .64, -.26)), (.29, (.0, .64, -.26)), (.37, (.86, .38, -.04)), (.54, (.85, .38, -.04)), (.74, (.60, .32, -.28)), (1, None)], tilt=[(0, None), (.12, (-50, 0, 0)), (.25, (-86, -6, 0)), (.29, (-86, -6, 0)), (.37, (-86, 8, 0)), (.54, (-85, 8, 0)), (.76, (-30, 2, 0)), (1, None)],
            body=[(0, None), (.25, (2, -14, 0)), (.29, (2, -15, 0)), (.38, (-9, 13, 0)), (.54, (-9, 13, 0)), (1, None)], spine=[(0, None), (.25, (0, -8, 0)), (.38, (-2, 8, 0)), (.54, (-2, 8, 0)), (1, None)], neck=[(0, None), (.25, (-5, 11, 0)), (.38, (8, -9, 0)), (.54, (8, -9, 0)), (1, None)], head=[(0, None), (.25, (2, 11, 5)), (.38, (6, -10, -4)), (.54, (6, -10, -4)), (1, None)],
            move=[(0, None), (.25, (-.036, 0, -.014)), (.38, (.075, 0, -.030)), (.54, (.076, 0, -.030)), (1, None)], L=[(0, None), (.25, (.62, .05, -.40)), (.40, (-.02, .40, -.80)), (.54, (-.02, .40, -.80)), (1, None)], **s.CARRY, **s.LUNGE)
    def ram(s, t):    # head in, and the whole house comes forward
        z = (0, 0, 0)
        return s.pose(t, body=[(0, None), (.24, (9, 0, 0)), (.28, (9, 0, 0)), (.38, (-25, 5, 0)), (.44, (-22, 5, 0)), (.54, (-23, 5, 0)), (1, None)], neck=[(0, None), (.20, (-14, 0, 0)), (.38, (-16, 0, 0)), (.54, (-14, 0, 0)), (1, None)], head=[(0, None), (.20, (-10, 0, 0)), (.38, (4, 0, 0)), (.54, (6, 0, 0)), (1, None)], move=[(0, None), (.24, (-.055, 0, -.030)), (.28, (-.056, 0, -.030)), (.38, (.115, 0, -.050)), (.54, (.112, 0, -.050)), (1, None)],
            L=[(0, None), (.24, (.46, .16, -.66)), (.38, (-.36, .34, -.70)), (.54, (-.32, .34, -.72)), (1, None)], tip=[(0, z), (.16, z), (.28, (.07, -.02, .03)), (.36, (.13, -.03, 0)), (.62, (.13, -.03, 0)), (.80, (.05, -.01, .03)), (.94, z), (1, z)], tilt=[(0, None), (.24, (10, 0, 0)), (.38, (10, 0, 4)), (.54, (10, 0, 4)), (1, None)], fL=[(0, None), (.16, None), (.28, (.08, 0, .040, 5)), (.36, (.16, 0, 0, 0)), (.60, (.16, 0, 0, 0)), (.80, (.06, 0, .03, 0)), (.95, None), (1, None)], fR=[(0, None), (.28, None), (.39, (0, 0, 0, -18)), (.60, (0, 0, 0, -18)), (.84, None), (1, None)])
    def sweep(s, t):    # low and level, at the ankles
        return s.pose(t, R=[(0, None), (.12, (.40, .55, -.30)), (.25, (.10, .86, -.30)), (.29, (.08, .87, -.30)), (.36, (.78, .42, -.38)), (.42, (.80, -.24, -.40)), (.55, (.66, -.46, -.36)), (.76, (.58, .20, -.36)), (1, None)], tilt=[(0, None), (.12, (-60, -30, 0)), (.25, (-98, -78, 0)), (.29, (-98, -80, 0)), (.36, (-104, -12, 0)), (.42, (-102, 34, 0)), (.55, (-98, 58, 0)), (.76, (-38, 24, 0)), (1, None)],
            body=[(0, None), (.25, (-2, -16, 2)), (.29, (-2, -17, 2)), (.41, (-9, 15, -1)), (.55, (-9, 18, -1)), (1, None)], spine=[(0, None), (.25, (0, -8, 0)), (.41, (0, 9, 0)), (.55, (0, 11, 0)), (1, None)], neck=[(0, None), (.25, (0, 13, 0)), (.41, (5, -12, 0)), (.55, (5, -13, 0)), (1, None)], head=[(0, None), (.25, (2, 12, 4)), (.41, (4, -10, 4)), (.55, (4, -12, 4)), (1, None)],
            move=[(0, None), (.25, (-.020, -.014, -.020)), (.40, (.045, .012, -.040)), (.55, (.046, .014, -.040)), (1, None)], L=[(0, None), (.25, (.52, .06, -.56)), (.42, (-.10, .52, -.72)), (.55, (-.12, .54, -.72)), (1, None)], **s.CARRY, **s.LUNGE)
    def bargain(s, t):    # strikes the ground with the staff, and the open hand draws the spell out of it and offers it to you
        z = (0, 0, 0); sh = math.sin(TAU * 9 * t) * bump(t, .28, .74)
        return s.pose(t, tip=[(0, z), (.06, z), (.17, (0, 0, .13)), (.20, (0, 0, .135)), (.265, z), (1, z)], tilt=[(0, None), (.17, (3, 0, 0)), (.27, (-3, 0, 0)), (.5, (-7, 0, 2 + sh)), (.7, (-7, 0, 2 + sh)), (1, None)], L=[(0, None), (.17, (.42, .36, -.50)), (.28, (.40, .34, -.30)), (.36, (.36, .42, .22)), (.46, (.88, .02, .16 + .01 * sh)), (.68, (.90, .04, .18 + .01 * sh)), (.84, (.52, .20, -.46)), (1, None)], Lp=[(0, None), (.30, (-.6, .8, -1)), (.46, (-.3, .8, -1)), (.68, (-.3, .8, -1)), (1, None)], Lh=[(0, None), (.30, (12, 0, 0, 30)), (.46, (22, 0, 0, 60)), (.68, (22, 0, 0, 60)), (1, None)], Lc=[(0, None), (.30, (26,)), (.46, (-10,)), (.68, (-10,)), (1, None)],
            body=[(0, None), (.17, (6, 0, 0)), (.27, (-7, 0, 0)), (.36, (3, 6, 0)), (.47, (-8, -9, 0)), (.68, (-8, -9, 0)), (1, None)], neck=[(0, None), (.17, (9, 0, 0)), (.28, (-9, 0, 0)), (.47, (11, 4, 0)), (.68, (11, 4, 0)), (1, None)], head=[(0, None), (.17, (8, 0, 0)), (.28, (-12, 0, 0)), (.47, (6, 6, 8 + 2 * sh)), (.68, (6, 4, 8 + 2 * sh)), (1, None)], move=[(0, None), (.17, (-.012, 0, .004)), (.27, (.010, 0, -.026)), (.36, (-.004, 0, -.014)), (.47, (.042, 0, -.022)), (.68, (.042, 0, -.022)), (1, None)],
            fL=[(0, None), (.32, None), (.40, (.05, 0, .028, 3)), (.46, (.09, 0, 0, 0)), (.72, (.09, 0, 0, 0)), (.86, (.04, 0, .025, 0)), (.97, None), (1, None)], sway=[(0, (1,)), (.46, (2,)), (1, (1,))])
    def duck(s, t, m=1):    # the head goes in; the shell takes it
        return s.pose(t, neck=[(0, None), (.20, (-24, -4 * m, 0)), (.48, (-20, -4 * m, 0)), (1, None)], head=[(0, None), (.20, (20, 0, -5 * m)), (.48, (16, 0, 4 * m)), (1, None)], body=[(0, None), (.20, (6, 6 * m, 4 * m)), (.48, (1, 3 * m, 0)), (1, None)], move=[(0, None), (.20, (-.034, -.012 * m, -.024)), (.48, (-.026, -.008 * m, -.026)), (1, None)], L=[(0, None), (.22, (.62, .02, -.34)), (.5, (.54, .04, -.46)), (1, None)], Lp=[(0, None), (.22, (-.5, 1, -.6)), (1, None)], Lc=[(0, None), (.22, (30,)), (1, None)], tilt=[(0, None), (.22, (6, 0, 3 * m)), (.5, (3, 0, 0)), (1, None)])
    def hit(s, t): return s.duck(t, 1)
    def hit2(s, t): return s.duck(t, -1)
    def death(s, t):   # over he goes, on to the shell, rocks there like an upturned bowl, and is still
        z = (0, 0, 0); a = 0. if t < .16 else 96 * min(1., (t - .16) / .36) ** 1.9; rk = flow(t, [(0, (0,)), (.50, (0,)), (.58, (10,)), (.69, (-7,)), (.80, (4,)), (.90, (-1.5,)), (1, (0,))])[0]; bk = flow(t, [(0, (0,)), (.50, (0,)), (.58, (9,)), (.68, (-5,)), (.80, (2,)), (1, (0,))])[0]
        f = ease((t - .16) / .14); q = 1 - ease(t / .16); mv = s.topple(a, -.28); lead = flow(t, [(0, (0,)), (.10, (7,)), (.22, (0,)), (1, (0,))])[0] * (1 - f)
        return s.pose(t, move=[(0, tuple(np.array(mv) + V(-.02 * bump(t, .02, .3), 0, -.004 * q)))], body=[(0, (a + bk + lead - 2 * q, 0, rk))], neck=[(0, None), (.12, (12, 0, 0)), (.36, (-20, 0, 0)), (.54, (10, 4, 0)), (.70, (-2, 6, 0)), (1, (4, 8, 0))], head=[(0, None), (.12, (14, 0, 0)), (.36, (-10, 0, 0)), (.54, (16, 0, 6)), (.72, (10, 10, 12)), (1, (12, 14, 16))],
            free=[(0, (f,))], rest=[(0, (f,))], cL=[(0, z), (.36, (.10, 0, .10)), (.52, (.18, .02, .16)), (.62, (.08, .03, .08)), (.74, (.12, .04, .10)), (.9, (.03, .06, .05)), (1, (.03, .06, .05))], cR=[(0, z), (.36, (.06, 0, .04)), (.52, (.14, -.02, .12)), (.62, (.18, -.03, .15)), (.74, (.12, -.05, .10)), (.9, (.05, -.08, .06)), (1, (.05, -.08, .06))],
            L=[(0, None), (.12, (.50, .60, -.40)), (.36, (.74, .50, -.14)), (.54, (.84, .34, -.02)), (.72, (.34, .80, -.05)), (.86, (.02, .88, -.14)), (1, (-.02, .90, -.16))], Lp=[(0, None), (.4, (-.6, .5, -1)), (1, (-.6, .5, -1))], Lc=[(0, None), (.5, (-6,)), (1, (18,))],
            plant=[(0, (1,)), (.10, (1,)), (.26, (0,)), (1, (0,))], tip=[(0, z), (.26, (-.02, 0, .04)), (1, (-.02, 0, .04))], R=[(0, None), (.26, (.62, .30, -.18)), (.54, (.72, .20, -.10)), (.72, (.44, .40, -.44)), (.86, (.30, .56, -.62)), (1, (.28, .57, -.64))], tilt=[(0, None), (.12, (4, 0, 0)), (.26, (14, 0, 0)), (.52, (84, 0, 0)), (.62, (98, 0, 4)), (.74, (98, -4, 0)), (.86, (104, -14, 0)), (1, (105, -14, 0))], sway=[(0, (1,)), (.8, (0,)), (1, (0,))])
    CLIPS = {**Biped.CLIPS, 'idle': ('idle', 5.6), 'walk': ('walk', 1.3), 'attack': ('crack', 1.1), 'attack2': ('poke', 1.05), 'attack3': ('ram', 1.15), 'attack4': ('sweep', 1.15), 'cast': ('bargain', 1.7), 'death': ('death', 1.7), 'watch': ('watch', 3.4), 'taunt': ('taunt', 2.2), 'display': ('display', 2.6), 'salute': ('salute', 2.4), 'hit': ('hit', .5), 'hit2': ('hit2', .56)}
PLANS['elder'] = Elder
