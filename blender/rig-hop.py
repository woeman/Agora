# The "hop" plan: a creature with one leg and one arm (the Hai-uri). rig-creature.py runs this file inside itself, twice:
# first for the skin (HOP_STAGE 1: which patch of skin is leg, stump, cloth, pelt or hair), then, after rig-people.py, for the clips (stage 2).
# The clips use the keys of rig-people.py, and a few more:
#   stump nub     the cut-off thigh and shoulder: (swing forward, turn, lift outward), in degrees
#   flare         cloth and hair thrown out by a fall (degrees); air = how far the toes hang
#   whole pivot   a turn of the finished pose as one piece, about a point on the ground (forward, left, up in heights from the ball of the foot): spins and the topple
# A leap is (take-off, landing, from x, to x, height, crouch before, squash after): the foot stays exactly where it stands until it leaves the ground.
if HOP_STAGE == 1:
    _parts = {}
    def part_of(P):   # each point of the skin belongs to the seed it can reach over the surface soonest
        if len(P) in _parts: return _parts[len(P)]
        T, _ = triangles(OB); tree = __import__('scipy.spatial', fromlist=['x']).cKDTree(P); same = tree.query(REST)[1]; F = same[T]
        e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.unique(np.sort(e[e[:, 0] != e[:, 1]], 1), axis=0); d = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1) + 1e-6
        G = sparse.coo_matrix((np.r_[d, d], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(P),) * 2).tocsr(); names, best, lab = list(SET['parts']), np.full(len(P), np.inf), np.full(len(P), '', dtype=object); taken = np.zeros(len(P), bool)
        seeds = {}
        for n in names:
            m = np.zeros(len(P), bool)
            for r in SET['parts'][n]: m |= in_region(P, r)
            seeds[n] = m & ~taken; taken |= m
        for n in names:
            if not seeds[n].any(): print('WARNING no seed for the part', n); continue
            q = csgraph.dijkstra(G, directed=False, indices=np.where(seeds[n])[0], min_only=True); m = q < best; best[m] = q[m]; lab[m] = n
        if 'hair' in SET:   # hair lies on the back: only its colour tells it from the skin
            r = SET['hair']; me = OB.data; node = next(n for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)); im = np.array(Image.open(io.BytesIO(node.image.packed_file.data)).convert('RGB')).astype(float); H, W = im.shape[:2]
            uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); at = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', at); c = im[np.clip(((1 - uv[:, 1] % 1) * H).astype(int), 0, H - 1), np.clip((uv[:, 0] % 1 * W).astype(int), 0, W - 1)]
            tint = np.zeros(len(P)); n = np.zeros(len(P)); np.add.at(tint, same[at], (c[:, 0] - c[:, 2]) / (c[:, 0] + 1)); np.add.at(n, same[at], 1); tint /= np.maximum(n, 1); A = G.copy(); A.data[:] = 1; A = sparse.diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())) @ A
            for _ in range(4): tint = .5 * tint + .5 * (A @ tint)
            m = in_region(P, r) & (tint > r['tint']); lab[m] = 'hair'
        print('RELAX parts:', {n: int((lab == n).sum()) for n in sorted(set(lab))}); _parts[len(P)] = lab; return lab
    def hop_skin():
        names, inv, Tq, P, W, N = skin(); lab = part_of(P); sm = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1)); fixed = np.zeros(len(P), bool)
        for c in SET['drapes']:   # cloth and stump: handed from bone to bone down their length, whatever they happen to touch
            q = lab == c['part']; Q = P[q]; side = np.ones(len(Q))
            if 'across' in c: a, b = c['across']; side = sm((Q[:, 1] - a) / (b - a))
            if c.get('first', True): W[q] = 0
            bones, (hw, z) = c['bones'], (c.get('blend', .06), c['at'])
            down = [sm((zz + hw - Q[:, 2]) / (2 * hw)) for zz in z] + [np.zeros(len(Q))]; W[np.ix_(q, [names.index(c.get('hip', 'spine_01'))])] += (side * (1 - down[0]))[:, None]
            for i, b in enumerate(bones): W[q, names.index(b)] += side * (down[i] - down[i + 1])
            fixed |= q
        W /= W.sum(1, keepdims=True); hold = W.copy()
        for _ in range(style('seam', 10)): W = .5 * W + .5 * (N @ W); W[fixed] = .6 * W[fixed] + .4 * hold[fixed]
        keep = np.argsort(-W, 1)[:, :4]; M = np.zeros_like(W); np.put_along_axis(M, keep, np.take_along_axis(W, keep, 1), 1); M[M < .01] = 0; return names, inv, Tq, P, M / M.sum(1, keepdims=True), N

if HOP_STAGE == 2:
    still_solve = solve
    def solve(ps, drop=0., raw=False):   # the finished pose may be turned as one piece about a point on the ground
        G, pos, m = still_solve(ps, drop, raw); W = getattr(ps, 'whole', None)
        if W is None: return G, pos, m
        W, c, slip = W; return {n: W @ g for n, g in G.items()}, {n: c + slip + W @ (p - c) for n, p in pos.items()}, m
    LEGN = next(iter(LEG)); FOOT_ = LEG[LEGN]
    class Hop(Keyed):
        STAND = dict(body=(-3, 0, -3), spine=(-3, 0, -2), neck=(-2, 0, 1), head=(3, 0, 3), move=(-.012, -.020, -.030), R=(.30, .52, -.66), Rp=(-1, .55, -.2), Rh=(6, 0, 0, 0), Rc=(6,))
        ZERO = {**Keyed.ZERO, 'stump': (0, 0, 0), 'nub': (0, 0, 0), 'flare': (0,), 'air': (0,), 'whole': (0, 0, 0), 'pivot': (0, 0, 0), 'mane': (0, 0, 0)}
        def build(s, t, v, turns=1):
            p = super().build(t, v, turns); f = v['fR']; p.feet[LEGN]['yaw'] = 0
            if np.abs(v['whole']).max() > 1e-9: p.whole = (pyr(*(v['whole'] * D2R)), FOOT_.stand + V(*(f[:2] * S_), 0) * (1 - float(v['free'][0])) + v['pivot'] * S_, V(0, 0, 0))
            pt = float(f[3]); p.bones = {'toes': (-pt * D2R * (1 if pt < 0 else .3) * (1 - .5 * min(1, float(v['air'][0]))) - .5 * float(v['air'][0]), 0, 0), 'nub': tuple(v['nub'] * D2R * V(1, 1, -1))}
            fl = float(v['flare'][0]) * D2R; w = TAU * t
            # the cloth gives way to the thigh in front of it and to the hock behind it
            G, pos, _ = still_solve(p, 0., True); R = G['root']; o = pos['root']; b = [R.T @ (pos[n] - o) + BONES['root'].head for n in LEGS[LEGN]]; r0 = [BONES[n].head for n in LEGS[LEGN]]
            def push(top, at, thick, rest):   # how far forward a strip hung at `top` must swing to stay clear of a joint
                d = max(.12, top[1] - at[1]); return math.atan2(at[0] + thick - top[0], d) - rest
            soft = lambda x: .5 * (x + math.sqrt(x * x + .006))
            kn = lambda q: (q[1][0], q[1][2]); hk = lambda q: (q[2][0], q[2][2]); c = SET['cloth']
            fr = push(c['front'], kn(b), .10, push(c['front'], kn(r0), .10, 0)); bk = push(c['back'], hk(b), -.09, 0); bk = -soft(-(bk + .02)) ; th = math.atan2(b[1][0] - b[0][0], b[0][2] - b[1][2]) - math.atan2(r0[1][0] - r0[0][0], r0[0][2] - r0[1][2])
            fr = max(-.25, min(1.5, fr if fr > 0 else fr * .35)); bk = max(-1.3, bk); st = v['stump'] * D2R; lean = -(p.body[0]) * .55; roll_ = -p.body[2] * .5
            def extra(k, fn):
                if k in p.chains: old = p.chains[k]; p.chains[k] = lambda i, n: add(old(i, n), fn(i, n))
            extra('flap', lambda i, n: ((fr * (.92, .08, 0.)[i] + max(0, fl) * (.5, .35, .25)[i] + (lean if i == 0 and fr < .1 else 0)), 0, roll_ * .3 * (i == 0)))
            extra('pelt_R', lambda i, n: ((bk * (.8, .15, .05)[i] - max(0, fl) * (.7, .4, .3)[i] + (lean if i == 0 and bk > -.12 else 0)), 0, roll_ * .3 * (i == 0)))
            extra('pelt_L', lambda i, n: ((bk * (.5, .1, .05)[i] + min(0, st[0]) * .75 * (i == 0) - max(0, fl) * (.8, .4, .3)[i] + (lean if i == 0 and bk > -.12 else 0)), 0, (roll_ * .3 - max(0, st[2]) * .30) * (i == 0)))
            extra('stump', lambda i, n: (st[0], st[1], -st[2]))
            mn = v['mane'] * D2R; extra('mane', lambda i, n: tuple((V(-fl * .9 - max(0, -p.head[0] - p.neck[0]) * .25, -.35 * (p.head[1] + p.neck[1]), 0) + mn) / n))
            return p
        def leap(s, v, t, *jumps):
            z = [(0., 0.)]; hx = [(0., 0.)]; fx = 0.; y = 0.
            for a, b, x0, x1, h, d0, d1 in jumps:
                g = b - a; m = (a + b) / 2; pre = min(.16, a - z[-1][0] - .01) if len(z) > 1 else min(.16, a); z += [(a - pre, 0.), (a - pre * .38, -d0), (a, .012), (m, h), (b, 0.), (b + .05, -d1), (b + .17, -.12 * d1 if b < .9 else 0.), (b + .26, 0.)]
                hx += [(a - pre, x0), (a - pre * .38, x0 - .010), (m, (x0 + x1) / 2 + .02 * np.sign(x1 - x0)), (b, x1), (b + .10, x1)]
                if t >= b: fx = x1
                elif t <= a: fx = x0 if t > a - .5 and fx != x1 else fx
                if a < t < b:
                    q = (t - a) / g; u = math.sin(math.pi * q); fx = x0 + (x1 - x0) * ease(q); v['fR'][2] += (h * 1.05 + .035) * u ** 1.15; v['fR'][3] += -34 * (1 - ease(q / .45)) * ease(q / .12 + .55) + 10 * math.sin(math.pi * max(0, (q - .5) / .5)); v['air'] = V(ease(q / .3) * (1 - ease((q - .7) / .3)))
                    v['flare'] = v['flare'] + max(0, (q - .35) / .65) * 26 * h / .12 * (1 - .5 * ease((q - .85) / .15))
                elif t <= a and t > a - pre * .38: v['fR'][3] += -34 * ease((t - a + pre * .38) / (pre * .38)) * .55
                elif t >= b: v['flare'] = v['flare'] + 15 * h / .12 * math.exp(-(t - b) / .05)
                y = 0.
            def tidy(ks):
                o = []
                for k in sorted(ks, key=lambda q: q[0]):
                    if 0 <= k[0] <= 1 and (not o or k[0] - o[-1][0] > .004): o.append(k)
                return o
            v['fR'][0] += fx; z, hx = tidy(z + [(1., 0.)]), tidy(hx + [(1., 0.)]); v['move'][2] += flow(t, [(a, (b,)) for a, b in z])[0]; v['move'][0] += flow(t, [(a, (b,)) for a, b in hx])[0]; return v
        def at(s, t, **ch):   # the keyed channels at one moment
            return {k: (flow(t, [(q[0], s.base(k) if q[1] is None else q[1]) for q in ch[k]]) if isinstance(ch.get(k), list) else np.array(ch.get(k, s.base(k)), float)) for k in {**s.ZERO, **s.STAND, **ch}}
        # --- standing
        def idle(s, t):   # never quite still: the weight rolls about over the one foot, the stump and the arm pay it back, and once a round he nearly loses it
            w = TAU * t; a, b, c = math.sin(w), math.sin(2 * w + .5), math.sin(3 * w + 1.1); k = bump(t, .56, .80); wb = k * math.sin(TAU * 5.2 * (t - .56)); m = s.STAND['move']
            v = s.at(t); v['move'] = V(m[0] + .010 * b, m[1] + .013 * a - .010 * wb, m[2] + .007 * c - .018 * k); v['body'] = V(-3 + 1.6 * b, 2.5 * a, -3 - 3.2 * a + 5.5 * wb); v['spine'] = V(-3 - 1.5 * b + 1.5 * c - 3 * k, -3 * a, -2 + 4.2 * a - 7 * wb); v['neck'] = V(-2 + .8 * c, 3 * math.sin(w + .8), 1 - 1.0 * a); v['head'] = V(3 - 1.0 * c + 3 * k, 6 * math.sin(w + .5), 3 + 2.0 * a + 2 * wb)
            v['R'] = V(.30 + .05 * b + .06 * k, .52 + .08 * a + .20 * k + .10 * wb, -.66 + .05 * c + .26 * k + .12 * wb); v['Rc'] = V(6 + 8 * math.sin(2 * w - .4) - 14 * k); v['Rh'] = V(6 + 5 * c + 12 * k, 0, 4 * a, 0); v['stump'] = V(4 * b - 10 * k + 6 * wb, 0, 3 + 4 * a + 12 * k - 7 * wb); v['nub'] = V(2 * b, 0, 2 * c + 6 * k); v['fR'][3] = 0; return s.build(t, v, 1)
        def walk(s, t):   # two hops to the round, the second a little higher, each one squash, spring, hang and land
            v = s.at(t); h2 = 1 if t < .5 else 0; u = (t * 2) % 1.; duty = .46; st = style('stride', .40); H = .080 * (1.16 if h2 == 0 else .92); w = TAU * t; Hp = .080 * (1.16 if h2 else .92)
            # a hop starts at the landing; the hips fall into the leg and are thrown out of it at the speed they flew with
            dg = lambda hh: 4 * hh * duty / ((1 - duty) * math.pi)
            if u < duty: q = u / duty; z = -(dg(Hp) * (1 - ease(q)) + dg(H) * ease(q)) * math.sin(math.pi * q); vz = -math.cos(math.pi * q)
            else: q = (u - duty) / (1 - duty); z = 4 * H * q * (1 - q); vz = 1 - 2 * q
            sq = max(0, -z) / .09; x = z / H if z > 0 else 0.
            if u < duty: q = u / duty; v['fR'][:] = V(st * (.5 - q), 0, 0, -42 * ease((q - .62) / .38)); v['air'] = V(0.)
            else:
                q = (u - duty) / (1 - duty); a = (1 - duty) / duty; e = -.5 - q * a + (1 + a) * ease(q); v['fR'][:] = V(st * e, 0, (H * .62 + .050) * math.sin(math.pi * q) ** 1.25, -42 * (1 - ease(q / .5)) + 12 * math.sin(math.pi * max(0, (q - .45) / .55))); v['air'] = V(ease(q / .3) * (1 - ease((q - .65) / .35)))
            ph = TAU * u; lag = lambda d: math.cos(ph - d); m = s.STAND['move']; al = math.sin(w)   # +1 as it lands
            v['move'] = V(m[0] + .020 + .014 * math.sin(ph + .5), m[1] + .006 * al, m[2] - .004 + z); v['body'] = V(-9 + 5.5 * math.cos(ph - 3.6), 3 * al, -3 + 2.0 * al); v['spine'] = V(-6 - 6.5 * lag(1.0), -5 * al, -2 - 2.5 * al); v['neck'] = V(3 + 3.5 * lag(1.5), 2 * al, 1); v['head'] = V(7 + 5.0 * lag(1.8), 2 * al, 3 + 2 * al)
            v['stump'] = V(4 + 24 * lag(2.6), 0, 5 + 5 * lag(1.2)); v['nub'] = V(6 * lag(2.2), 0, 5 * lag(1.4)); v['R'] = V(.34 - .30 * lag(2.9), .46 + .12 * lag(3.6), -.62 - .20 * lag(1.1)); v['Rp'] = V(-1, .6, -.1); v['Rc'] = V(12 + 14 * lag(1.6)); v['Rh'] = V(4 + 16 * lag(1.7), 0, 0, 0); v['flare'] = V(max(0, 11 * math.cos(ph - .35) + 4)); v['mane'] = V(-6 * lag(.5), 0, 0); v['sway'] = V(1.)
            return s.build(t, v, 2)
        def watch(s, t):   # leans out one way until he should fall, hops round on the spot, and leans the other way
            v = s.at(t, head=[(0, None), (.12, (2, 26, 10)), (.36, (0, 28, 14)), (.52, (2, -26, -6)), (.82, (4, -24, -10)), (1, None)], neck=[(0, None), (.14, (-4, 14, 4)), (.38, (-6, 14, 6)), (.54, (-4, -12, -4)), (.84, (-4, -10, -4)), (1, None)], spine=[(0, None), (.2, (-7, 10, 8)), (.38, (-8, 12, 9)), (.56, (-6, -12, -8)), (.82, (-7, -12, -9)), (1, None)], body=[(0, None), (.2, (-5, 4, 4)), (.38, (-5, 4, 5)), (.56, (-4, -4, -9)), (.82, (-4, -4, -10)), (1, None)],
                move=[(0, None), (.2, (-.01, -.030, -.040)), (.38, (-.01, -.032, -.042)), (.56, (-.01, -.004, -.040)), (.82, (-.01, -.002, -.044)), (1, None)], R=[(0, None), (.2, (.10, .84, -.30)), (.38, (.08, .86, -.24)), (.56, (.52, .30, -.50)), (.64, (.58, .10, .20)), (.80, (.58, .08, .24)), (1, None)], Rp=[(0, None), (.4, (-.8, .3, -1)), (.6, (-.4, 1, -.7)), (.8, (-.4, 1, -.7)), (1, None)], Rh=[(0, None), (.2, (20, 0, 0, 0)), (.38, (24, 0, 0, 0)), (.64, (10, 0, 0, 40)), (.8, (10, 0, 0, 40)), (1, None)], Rc=[(0, None), (.2, (-8,)), (.38, (-8,)), (.64, (10,)), (.8, (10,)), (1, None)],
                stump=[(0, None), (.2, (-8, 0, 0)), (.38, (-10, 0, 0)), (.56, (-4, 0, 22)), (.82, (-6, 0, 26)), (1, None)], whole=[(0, (0, 0, 0)), (.40, (0, 0, 0)), (.47, (0, -14, 0)), (.86, (0, -14, 0)), (.93, (0, 0, 0)), (1, (0, 0, 0))])
            return s.build(t, s.leap(v, t, (.40, .47, 0, 0, .022, .03, .035), (.86, .93, 0, 0, .018, .02, .02)), 2)
        def taunt(s, t):   # three mocking hops on the spot, arm thrown wide, the head cocked over a different way each time
            k = flow(t, [(0, (0,)), (.12, (1,)), (.80, (1,)), (1, (0,))])[0]; beat = [(.14, .255), (.355, .47), (.57, .70)]; n = flow(t, [(0, (0,)), (.20, (-1,)), (.30, (-1,)), (.42, (1,)), (.52, (1,)), (.64, (-1,)), (.74, (-1,)), (.9, (0,)), (1, (0,))])[0]
            fl = sum(bump(t, a - .02, b + .05) for a, b in beat); v = s.at(t); mx = lambda c, z: s.base(c) * (1 - k) + np.array(z, float) * k if isinstance(s.base(c), np.ndarray) else np.array(s.base(c), float) * (1 - k) + np.array(z, float) * k
            v['head'] = mx('head', (9, 10 * n, 17 * n)); v['neck'] = mx('neck', (4, 5 * n, 6 * n)); v['spine'] = mx('spine', (4 + 4 * fl, 9 * n, -5 * n)); v['body'] = mx('body', (0, 6 * n, -3 - 4 * n)); v['R'] = mx('R', (.34 + .1 * n, .86, .02 + .34 * fl)); v['Rp'] = mx('Rp', (-.6, .1, -1)); v['Rh'] = mx('Rh', (26, 0, 0, 50 + 25 * n)); v['Rc'] = mx('Rc', (-12 + 24 * (1 - fl),)); v['stump'] = mx('stump', (16 * n + 10, 0, 14 * fl)); v['nub'] = mx('nub', (0, 0, 16 * fl)); v['whole'] = V(0, 9 * n * k, 0)
            return s.build(t, s.leap(v, t, (.14, .255, 0, 0, .055, .05, .05), (.355, .47, 0, 0, .055, .04, .05), (.57, .70, 0, 0, .085, .06, .065)), 2)
        def display(s, t):   # up on the claws of one foot, arm and stump spread, and he holds it, to show that he can
            sh = math.sin(TAU * 6 * t) * bump(t, .28, .74)
            v = s.at(t, move=[(0, None), (.14, (-.02, -.022, -.085)), (.34, (.012, -.018, .022)), (.68, (.012, -.018, .024)), (.84, (-.012, -.02, -.055)), (1, None)], fR=[(0, None), (.16, None), (.34, (0, 0, 0, -30)), (.68, (0, 0, 0, -31)), (.82, None), (1, None)], spine=[(0, None), (.14, (-14, 0, 0)), (.36, (9, -8, -3)), (.68, (10, -10, -4)), (1, None)], body=[(0, None), (.14, (-7, 0, -3)), (.36, (2, -5, -6)), (.68, (2, -6, -7 + .6 * sh)), (1, None)], neck=[(0, None), (.36, (5, 5, 0)), (.68, (6, 6, 0)), (1, None)], head=[(0, None), (.14, (-8, 0, 0)), (.38, (9, 10, 6)), (.68, (10, 12, 8)), (1, None)],
                R=[(0, None), (.14, (.40, .10, -.70)), (.36, (.20, .62, .72)), (.68, (.18, .64, .74)), (1, None)], Rp=[(0, None), (.36, (-.5, 1, -.2)), (.68, (-.5, 1, -.2)), (1, None)], Rh=[(0, None), (.14, (-10, 0, 0, 0)), (.38, (24, 0, 0, 20)), (.68, (26, 0, 0, 20)), (1, None)], Rc=[(0, None), (.14, (34,)), (.40, (-14,)), (.68, (-12,)), (1, None)], stump=[(0, None), (.14, (18, 0, 0)), (.38, (-22, 0, 34)), (.68, (-24, 0, 36)), (1, None)], nub=[(0, None), (.38, (0, 0, 22)), (.68, (0, 0, 22)), (1, None)])
            return s.build(t, v, 2)
        def salute(s, t):   # a courtier's bow with too much arm in it, the stump swung up behind, and a wobble on the way back
            wb = math.sin(TAU * 4.5 * (t - .64)) * bump(t, .64, .96)
            v = s.at(t, body=[(0, None), (.14, (3, 0, -3)), (.38, (-30, 0, -4)), (.60, (-31, 0, -4)), (.80, (0, 0, -3)), (1, None)], spine=[(0, None), (.14, (4, 0, 0)), (.38, (-20, -8, 0)), (.60, (-20, -8, 0)), (.80, (2, 0, -2)), (1, None)], neck=[(0, None), (.38, (6, 0, 0)), (.60, (10, 2, 0)), (1, None)], head=[(0, None), (.36, (-14, 0, 0)), (.48, (-10, 0, 4)), (.58, (22, 6, 12)), (.68, (16, 4, 10)), (1, None)], move=[(0, None), (.38, (-.075, -.022, -.050)), (.60, (-.075, -.022, -.050)), (.80, (0, -.02, -.02)), (1, None)],
                R=[(0, None), (.14, (.60, .30, .30)), (.26, (.62, -.16, -.10)), (.40, (.10, .88, -.10)), (.60, (.04, .90, .06)), (.80, (.2, .7, -.4)), (1, None)], Rp=[(0, None), (.26, (-.2, 1, -.6)), (.40, (-.8, .3, -1)), (.6, (-.8, .3, -1)), (1, None)], Rh=[(0, None), (.14, (20, 0, 0, 60)), (.26, (0, 0, 0, 40)), (.42, (22, 0, 0, 70)), (.6, (22, 0, 0, 70)), (1, None)], Rc=[(0, None), (.26, (14,)), (.42, (-8,)), (.6, (-8,)), (1, None)], stump=[(0, None), (.38, (-46, 0, 10)), (.60, (-48, 0, 10)), (.82, (4, 0, 4)), (1, None)])
            v['body'] = v['body'] + V(0, 0, 4 * wb); v['spine'] = v['spine'] + V(0, 0, -6 * wb); v['R'] = v['R'] + V(0, .06 * wb, .16 * wb); v['stump'] = v['stump'] + V(0, 0, 9 * wb); return s.build(t, v, 2)
        # --- fighting
        BACK = (.66, .82)
        def rake(s, t):   # one hop in, and the claws drawn down across from the right shoulder to the left hip
            v = s.at(t, R=[(0, None), (.10, (.22, .66, -.40)), (.26, (-.30, .66, .58)), (.30, (-.28, .66, .62)), (.36, (.72, .34, .42)), (.41, (.84, -.36, -.14)), (.48, (.46, -.60, -.52)), (.58, (.40, -.58, -.56)), (.78, (.40, .30, -.62)), (1, None)], Rp=[(0, None), (.26, (-.8, .6, -.5)), (.37, (-.3, 1, -.3)), (.48, (.2, 1, .0)), (.58, (.1, 1, 0)), (1, None)], Rh=[(0, None), (.26, (34, 0, 0, 0)), (.36, (20, 0, 0, 20)), (.44, (-18, 0, 0, 20)), (.58, (-22, 0, 0, 10)), (1, None)], Rc=[(0, None), (.26, (-16,)), (.38, (4,)), (.48, (34,)), (.6, (30,)), (1, None)],
                spine=[(0, None), (.26, (6, -24, -8)), (.30, (6, -25, -8)), (.40, (-18, 24, 8)), (.50, (-22, 30, 8)), (.60, (-20, 28, 6)), (.82, (-8, 4, 0)), (1, None)], body=[(0, None), (.26, (3, -12, -3)), (.40, (-10, 13, -2)), (.60, (-10, 14, -2)), (.82, (-4, 2, -3)), (1, None)], neck=[(0, None), (.28, (0, 13, 2)), (.42, (6, -14, 0)), (.60, (6, -14, 0)), (1, None)], head=[(0, None), (.28, (0, 17, 6)), (.42, (14, -18, -4)), (.60, (12, -18, -4)), (1, None)], stump=[(0, None), (.26, (18, 0, 4)), (.40, (-34, 0, 18)), (.60, (-28, 0, 14)), (.80, (10, 0, 6)), (1, None)], nub=[(0, None), (.28, (14, 0, 0)), (.42, (-14, 0, 8)), (.6, (-10, 0, 6)), (1, None)])
            return s.build(t, s.leap(v, t, (.21, .345, 0, .24, .050, .070, .080), (*s.BACK, .24, 0, .040, .040, .035)), 1.5)
        def pounce(s, t):   # folds down on the leg like a spring, goes up with the arm over his head, and comes down behind the claws
            v = s.at(t, R=[(0, None), (.14, (-.30, .50, -.62)), (.22, (-.40, .50, -.56)), (.33, (.16, .34, .88)), (.38, (.30, .24, .90)), (.45, (.92, .02, .02)), (.51, (.70, -.10, -.62)), (.62, (.62, -.10, -.68)), (.8, (.36, .4, -.62)), (1, None)], Rp=[(0, None), (.22, (-1, .4, .2)), (.34, (-.1, 1, .1)), (.45, (-.2, 1, -.3)), (.62, (-.4, 1, -.1)), (1, None)], Rh=[(0, None), (.22, (-10, 0, 0, 0)), (.37, (36, 0, 0, 0)), (.46, (-6, 0, 0, 0)), (.54, (-24, 0, 0, 0)), (.62, (-22, 0, 0, 0)), (1, None)], Rc=[(0, None), (.22, (30,)), (.36, (-16,)), (.46, (6,)), (.54, (36,)), (.64, (32,)), (1, None)],
                spine=[(0, None), (.18, (-22, 0, 0)), (.33, (14, -9, 0)), (.38, (14, -9, 0)), (.47, (-24, 10, 0)), (.62, (-28, 12, 0)), (.82, (-8, 3, 0)), (1, None)], body=[(0, None), (.18, (-12, 0, -3)), (.34, (7, -5, -3)), (.46, (-14, 6, -3)), (.62, (-15, 6, -3)), (.82, (-4, 0, -3)), (1, None)], neck=[(0, None), (.18, (8, 0, 0)), (.36, (-4, 0, 0)), (.48, (10, 0, 0)), (.62, (10, 0, 0)), (1, None)], head=[(0, None), (.18, (18, 0, 0)), (.36, (-10, 3, 0)), (.48, (18, -4, 0)), (.62, (16, -4, 0)), (1, None)], stump=[(0, None), (.18, (34, 0, 0)), (.32, (-34, 0, 12)), (.40, (10, 0, 14)), (.48, (30, 0, 10)), (.62, (14, 0, 8)), (1, None)], nub=[(0, None), (.36, (-10, 0, 20)), (.48, (12, 0, 0)), (1, None)])
            return s.build(t, s.leap(v, t, (.22, .455, 0, .31, .165, .150, .155), (.72, .87, .31, 0, .045, .035, .035)), 1.5)
        def spin(s, t):   # a hop that turns right round, and the stump comes over the top of it like a club
            v = s.at(t, whole=[(0, (0, 0, 0)), (.10, (0, 10, 0)), (.20, (0, 30, 0)), (.25, (0, 24, 0)), (.375, (-4, -100, -7)), (.52, (0, -318, -3)), (.60, (0, -360, 0)), (1, (0, -360, 0))], stump=[(0, None), (.20, (-26, 0, 0)), (.31, (22, 0, 62)), (.375, (34, 0, 86)), (.46, (20, 0, 76)), (.62, (-10, 0, 18)), (.80, (6, 0, 6)), (1, None)], nub=[(0, None), (.36, (0, 0, 22)), (.48, (0, 0, 16)), (.66, (0, 0, 0)), (1, None)],
                R=[(0, None), (.20, (.56, -.34, -.34)), (.32, (.20, .82, -.14)), (.40, (.02, .94, .04)), (.52, (-.06, .92, -.10)), (.66, (.30, .74, -.36)), (1, None)], Rp=[(0, None), (.2, (-.1, 1, -.6)), (.38, (-.8, .3, -1)), (.6, (-.8, .3, -1)), (1, None)], Rh=[(0, None), (.38, (16, 0, 0, 0)), (.6, (12, 0, 0, 0)), (1, None)], Rc=[(0, None), (.20, (28,)), (.38, (-8,)), (.6, (-8,)), (1, None)], spine=[(0, None), (.20, (-14, 20, 0)), (.375, (-5, -12, -16)), (.50, (-6, -10, -10)), (.64, (-9, -4, 0)), (1, None)], body=[(0, None), (.20, (-7, 6, -3)), (.375, (0, 0, -15)), (.50, (-2, 0, -10)), (.64, (-6, 0, -3)), (1, None)],
                neck=[(0, None), (.20, (0, -10, 0)), (.33, (0, 16, 0)), (.42, (0, 0, 0)), (.46, (0, -16, 0)), (.62, (0, 0, 0)), (1, None)], head=[(0, None), (.20, (6, -22, 0)), (.32, (4, 38, 0)), (.41, (4, 14, 0)), (.46, (4, -36, 0)), (.60, (6, 0, 0)), (1, None)])
            return s.build(t, s.leap(v, t, (.25, .55, 0, .06, .115, .095, .090), (.76, .88, .06, 0, .028, .025, .025)), 1.5)
        def scythe(s, t):   # down on his haunch until the hand is at the ankles, and one flat stroke from right to left
            v = s.at(t, move=[(0, None), (.22, (-.055, -.020, -.150)), (.28, (-.055, -.020, -.160)), (.40, (-.010, -.020, -.180)), (.56, (-.012, -.018, -.176)), (.78, (-.02, -.02, -.06)), (1, None)], body=[(0, None), (.24, (-20, -12, -6)), (.29, (-20, -13, -6)), (.42, (-26, 12, -4)), (.56, (-26, 14, -4)), (.8, (-8, 2, -3)), (1, None)], spine=[(0, None), (.24, (-18, -20, -10)), (.29, (-18, -21, -10)), (.42, (-26, 20, 4)), (.56, (-26, 25, 5)), (.8, (-8, 4, 0)), (1, None)], neck=[(0, None), (.26, (14, 12, 0)), (.42, (18, -12, 0)), (.56, (18, -13, 0)), (1, None)], head=[(0, None), (.26, (18, 16, 4)), (.42, (22, -14, -4)), (.56, (22, -16, -4)), (1, None)],
                R=[(0, None), (.12, (.10, .70, -.55)), (.24, (-.20, .90, -.30)), (.29, (-.20, .91, -.30)), (.35, (.52, .66, -.52)), (.40, (.78, .02, -.60)), (.46, (.56, -.52, -.56)), (.56, (.42, -.60, -.58)), (.76, (.40, .20, -.66)), (1, None)], Rp=[(0, None), (.24, (-.8, .2, .6)), (.38, (-.4, .9, .5)), (.56, (0, 1, .4)), (1, None)], Rh=[(0, None), (.24, (10, 0, 0, 0)), (.40, (8, 0, 0, 0)), (.56, (-8, 0, 0, 0)), (1, None)], Rc=[(0, None), (.24, (-14,)), (.38, (2,)), (.48, (26,)), (.56, (24,)), (1, None)],
                stump=[(0, None), (.24, (14, 0, 10)), (.42, (-52, 0, 26)), (.56, (-50, 0, 24)), (.8, (-4, 0, 6)), (1, None)], nub=[(0, None), (.42, (-12, 0, 14)), (.56, (-12, 0, 14)), (1, None)], fR=[(0, None), (.14, None), (.24, (0, 0, 0, -14)), (.42, (0, 0, 0, -20)), (.58, (0, 0, 0, -18)), (.78, None), (1, None)])
            return s.build(t, v, 1.5)
        def unseen(s, t):   # "The Unseen Half": a hop turns the side that is not there towards you, and over the missing shoulder he beckons
            k = flow(t, [(0, (0,)), (.24, (0,)), (.32, (1,)), (.70, (1,)), (.80, (0,)), (1, (0,))])[0]; bk = math.sin(TAU * (t - .32) / .125 - 1.2) * k; sh = math.sin(TAU * 9 * t) * k
            v = s.at(t, whole=[(0, (0, 0, 0)), (.10, (0, 0, 0)), (.14, (0, 8, 0)), (.225, (0, -76, 0)), (.76, (0, -80, 0)), (.86, (0, 0, 0)), (1, (0, 0, 0))], body=[(0, None), (.24, (-2, 0, 3)), (.34, (0, -4, 8)), (.70, (0, -4, 9)), (.86, (-5, 0, -3)), (1, None)], spine=[(0, None), (.12, (-10, 0, 0)), (.34, (4, 4, 10)), (.52, (3, 8, 12)), (.70, (4, 4, 11)), (.86, (-8, 0, 0)), (1, None)], neck=[(0, None), (.24, (0, 26, 2)), (.34, (2, 32, 4)), (.70, (2, 32, 4)), (.84, (0, 4, 0)), (1, None)], head=[(0, None), (.20, (2, 34, 0)), (.32, (-4, 46, 4)), (.70, (-4, 46, 6)), (.84, (4, 4, 2)), (1, None)],
                move=[(0, None), (.32, (-.004, -.034, -.046)), (.52, (-.004, -.036, -.060)), (.70, (-.004, -.034, -.046)), (1, None)], R=[(0, None), (.12, (.44, .30, -.50)), (.24, (.62, .02, .06)), (.34, (.52, -.66, .30)), (.70, (.52, -.68, .32)), (.80, (.62, .10, .0)), (1, None)], Rp=[(0, None), (.24, (.1, 1, -.6)), (.34, (.7, .7, -.8)), (.70, (.7, .7, -.8)), (.82, (0, 1, -.6)), (1, None)], Rh=[(0, None), (.24, (10, 0, 0, 40)), (.34, (12, 0, 0, 120)), (.70, (12, 0, 0, 120)), (.84, (6, 0, 0, 0)), (1, None)], stump=[(0, None), (.24, (0, 0, 14)), (.34, (12, 0, 34)), (.70, (10, 0, 36)), (.86, (0, 0, 4)), (1, None)], nub=[(0, None), (.34, (0, 0, 20)), (.70, (0, 0, 20)), (.84, (0, 0, 0)), (1, None)], sway=[(0, (1,)), (.4, (2.6,)), (.7, (2.4,)), (1, (1,))])
            v['Rc'] = V(6 * (1 - k) + k * (22 + 34 * bk)); v['Rh'] = v['Rh'] + V(-16 * bk, 0, 0, 0); v['R'] = v['R'] + V(0, .03 * bk, .03 * bk); v['nub'] = v['nub'] + V(0, 0, 5 * bk); v['stump'] = v['stump'] + V(5 * bk, 0, sh); v['flare'] = v['flare'] + 5 * k
            return s.build(t, s.leap(v, t, (.13, .23, 0, 0, .060, .055, .050), (.765, .865, 0, 0, .045, .035, .040)), 2)
        def knock(s, t, m=1):   # knocked off his balance, and only a hop backwards saves it
            v = s.at(t, body=[(0, None), (.18, (9, 9 * m, 5 * m)), (.5, (2, 4 * m, -2)), (1, None)], spine=[(0, None), (.16, (13, 16 * m, 5 * m)), (.5, (-8, 5 * m, -4 * m)), (1, None)], neck=[(0, None), (.18, (8, 6 * m, 0)), (1, None)], head=[(0, None), (.14, (-14, 4 * m, 0)), (.30, (14, 12 * m, -12 * m)), (.6, (4, 4 * m, 4)), (1, None)], R=[(0, None), (.22, (.50, .70, .10)), (.46, (.34, .82, -.10)), (1, None)], Rp=[(0, None), (.3, (-.7, .3, -1)), (.5, (-.7, .3, -1)), (1, None)], Rc=[(0, None), (.2, (-14,)), (.5, (-8,)), (1, None)], stump=[(0, None), (.22, (34, 0, 18 + 8 * m)), (.55, (-10, 0, 12)), (1, None)], nub=[(0, None), (.2, (0, 0, 18)), (1, None)])
            a = -.055; v = s.leap(v, t, (.12, .36, 0, a, .030, .015, .050)); back = flow(t, [(0, (0,)), (.62, (0,)), (.94, (-a,)), (1, (-a,))])[0]; lift = bump(t, .62, .94); v['fR'][0] += back; v['fR'][2] += .022 * lift; v['move'][2] += .012 * lift; v['move'][0] = s.STAND['move'][0] - .040 * bump(t, .02, .92); v['fR'][3] -= 12 * bump(t, .60, .80); return s.build(t, v, 1)
        def hit(s, t): return s.knock(t, 1)
        def hit2(s, t): return s.knock(t, -1)
        def death(s, t):   # two failing hops to stay up, then over he goes on the side that has nothing to catch him with
            z = (0, 0, 0); a = 0. if t < .30 else 90 * min(1., (t - .30) / .27) ** 2.0; rk = flow(t, [(0, (0,)), (.57, (0,)), (.64, (-6,)), (.72, (1.5,)), (.80, (0,)), (1, (0,))])[0]; f = ease((t - .34) / .16); tr = flow(t, [(0, (0,)), (.40, (0,)), (.57, (-26,)), (.80, (-80,)), (1, (-84,))])[0]
            v = s.at(t, body=[(0, None), (.10, (8, -10, -10)), (.22, (-10, 4, 4)), (.32, (-4, 0, 8)), (.55, (0, 0, 0)), (1, z)], spine=[(0, None), (.09, (13, -14, -8)), (.22, (-18, 8, 5)), (.34, (-6, 0, 8)), (.54, (-4, -4, -16)), (.66, (4, -4, 4)), (.80, (0, -2, 1)), (1, (0, -2, 1))], neck=[(0, None), (.10, (12, 0, 0)), (.24, (-8, 0, 0)), (.54, (-6, 0, -14)), (.64, (4, 0, 8)), (.8, (10, -6, 2)), (1, (11, -8, 2))], head=[(0, None), (.10, (18, 0, -8)), (.24, (-10, 0, 6)), (.54, (-4, 0, -18)), (.64, (4, 0, 10)), (.80, (9, -16, 4)), (1, (10, -26, 4))],
                R=[(0, None), (.10, (.40, .82, .20)), (.22, (.70, .50, .10)), (.34, (.30, .86, .30)), (.50, (.24, .60, .70)), (.62, (.40, .70, .20)), (.78, (-.22, .86, .16)), (.84, (-.17, .87, .14)), (.90, (-.27, .87, .10)), (1, (-.27, .87, .08))], Rp=[(0, None), (.4, (-.6, .4, -1)), (.8, (.1, -.1, -1)), (1, (.1, -.1, -1))], Rh=[(0, None), (.4, (20, 0, 0, 0)), (.8, (-6, 0, 0, 50)), (1, (-6, 0, 0, 50))], Rc=[(0, None), (.30, (-14,)), (.60, (-8,)), (.85, (22,)), (1, (26,))], stump=[(0, None), (.10, (24, 0, 24)), (.22, (-20, 0, 14)), (.40, (20, 0, 30)), (.58, (14, 0, 0)), (.75, (6, 0, -4)), (1, (6, 0, -4))], nub=[(0, None), (.4, (0, 0, 24)), (.6, z), (1, z)],
                move=[(0, None), (.32, (0, .0, -.05)), (.55, (0, -.02, -.03)), (1, (0, -.02, -.03))], cR=[(0, z), (.36, z), (.52, (.02, -.03, .10)), (.62, (.07, -.03, .17)), (.78, (-.085, -.02, .080)), (.84, (-.070, -.02, .080)), (.90, (-.095, -.025, .075)), (1, (-.095, -.025, .072))], sway=[(0, (1,)), (.6, (1,)), (.85, (0,)), (1, (0,))])
            if t < .34: v = s.leap(v, t, (.07, .16, 0, -.05, .030, .02, .045), (.215, .30, -.05, .01, .028, .02, .05))
            else: v['fR'][0] = .01 * (1 - f); v['move'][0] += 0.
            v['free'] = V(f); v['fR'][3] += -30 * f; W = roll((a + rk) * D2R) @ yaw(tr * D2R); p = s.build(t, v, 1); c = FOOT_.stand + V(.0, .045, 0); p.whole = (W, c, V(-.02, -.26, 0) * S_ * ease((t - .33) / .27))   # the foot shoots out from under him
            if f > 0:   # on the ground the cloth lies down on the body instead of hanging from it
                for k in ('flap', 'pelt_R', 'pelt_L'):
                    if k in p.chains: old = p.chains[k]; p.chains[k] = (lambda old: lambda i, n: tuple(c * (1 - f) for c in old(i, n)))(old)
            return p
        CLIPS = {**Biped.CLIPS, 'idle': ('idle', 4.6), 'walk': ('walk', 1.27), 'attack': ('rake', 1.1), 'attack2': ('pounce', 1.2), 'attack3': ('spin', 1.25), 'attack4': ('scythe', 1.1), 'cast': ('unseen', 1.9), 'death': ('death', 1.8), 'watch': ('watch', 3.4), 'taunt': ('taunt', 2.1), 'display': ('display', 2.6), 'salute': ('salute', 2.3), 'hit': ('hit', .5), 'hit2': ('hit2', .56)}
    PLANS['hop'] = Hop
