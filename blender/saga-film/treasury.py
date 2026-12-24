"""Saga III, the Buried Treasury: a vault under the sand, broken open, lit by one shaft of day and by fire on gold.
python3 treasury.py <desk|phone> <height> <samples> <out.exr> [crop]"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
SRC = os.environ.get('SAGA_SRC', '/home/user/w')


def coin_mesh(n, height, R, seed):
    """A heap of coins on a mound: height(x, y) gives the ground; each coin lies along the slope, tumbled a little."""
    k = 14; a = np.linspace(0, 2 * np.pi, k, endpoint=False); r, t = .062, .007
    ring = lambda q, z: np.stack([q * np.cos(a), q * np.sin(a), np.full(k, z)], -1)
    V = np.concatenate([ring(r, -t), ring(r, t), ring(r * .84, t), ring(r * .80, t * .55), [[0, 0, t * .7]], ring(r * .84, -t)]); m = len(V); j = np.arange(k); q = (j + 1) % k
    quads = np.concatenate([np.stack([b * k + j, b * k + q, (b + 1) * k + q, (b + 1) * k + j], -1) for b in range(3)]); fan = np.stack([3 * k + j, 3 * k + q, np.full(k, 4 * k), np.full(k, 4 * k)], -1)
    P, N = [], []
    x, y = R
    e = .03; z = height(x, y); gx = (height(x + e, y) - z) / e; gy = (height(x, y + e) - z) / e; g = rng(seed)
    nrm = np.stack([-gx, -gy, np.ones_like(gx)], -1) + g.normal(0, .34, (len(x), 3)); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    h = np.cross(nrm, g.normal(0, 1, (len(x), 3))); h /= np.linalg.norm(h, axis=1, keepdims=True); b = np.cross(nrm, h); s = g.uniform(.85, 1.25, len(x))[:, None, None]
    pos = np.stack([x, y, z + g.uniform(-.004, .03, len(x))], -1)
    W = (V[None, :, 0:1] * h[:, None] + V[None, :, 1:2] * b[:, None] + V[None, :, 2:3] * nrm[:, None]) * s + pos[:, None]
    F = np.concatenate([quads, fan]); F = (F[None] + (np.arange(len(x)) * m)[:, None, None]).reshape(-1, 4)
    return W.reshape(-1, 3), F


def coins(name, x, y, height, mat, seed=0):
    V, F = coin_mesh(len(x), height, (x, y), seed); tri = F[:, 2] == F[:, 3]
    a = mesh(name, V, F[~tri], mat); mesh(name + '-top', V, F[tri][:, :3], mat); return a


def build():
    s = start(); light_groups('day', 'fire'); s.cycles.max_bounces = 7; s.cycles.glossy_bounces = 4
    sky((0, 0, 1), strength=.70, sun=0, zenith=(.26, .40, .66), horizon=(.40, .44, .54))
    l = bpy.data.lights.new('dusk', 'SUN'); l.energy = 1.5; l.color = (1., .50, .26); l.angle = .02; o = bpy.data.objects.new('dusk', l); s.collection.objects.link(o); o.rotation_euler = Vector((-.62, .70, .20)).to_track_quat('Z', 'Y').to_euler(); o.lightgroup = 'day'  # the last of the sunset over the dunes
    # one great shaft of late sun through the fallen roof, spilling over the floor
    def shaft(at, to, power, angle, blend, colour, size=.5):
        l = bpy.data.lights.new('shaft', 'SPOT'); l.energy = power; l.spot_size = angle; l.spot_blend = blend; l.color = colour; l.shadow_soft_size = size
        o = bpy.data.objects.new('shaft', l); s.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.lightgroup = 'day'
    shaft((-13, -9, 27), (0, .2, 0), 46000, .47, .85, (1., .83, .58)); shaft((9, 30, 26), (5.5, 3.5, 0), 30000, .26, .7, (1., .80, .55))

    pale = stone('pale', (.80, .70, .54), (.63, .53, .39), stain=(.24, .17, .11), rough=.80, dust=.25, pits=.45, island=.38, crack=.35, edge=.3)
    way = stone('way', (.50, .41, .30), (.32, .25, .175), scale=.9, dust=.45, island=.5, sandy=-.13, crack=.7)
    trim = stone('trim', (.46, .37, .26), (.30, .235, .16), scale=1.3, dust=.4, pits=.9, island=.5, damp=.02)
    carved = stone('carved', (.58, .47, .33), (.40, .315, .21), scale=1.4, dust=.3, pits=.6, island=.45, crack=.45, damp=.15)
    mud = stone('mud', (.44, .30, .18), (.28, .18, .105), stain=(.13, .08, .05), scale=1.2, rough=.95, dust=.4, pits=.7, island=.75, crack=.2, edge=.2, damp=.35)
    dune = sand(); gold = metal('gold', (.95, .62, .19), (.35, .19, .06), .20, .35); old = metal('oldgold', (.80, .48, .14), (.20, .13, .06), .30, .6, 2)
    bronze = metal('bronze', (.42, .27, .11), (.09, .13, .10), .38, .6); silver = metal('silver', (.72, .70, .64), (.12, .11, .10), .26, .5); black = plain('basalt', (.045, .045, .048), .42)
    lap = Nodes('lapis'); q = lap.mix(lap.noise(4, 7, .6), (.012, .045, .20), (.03, .12, .36)); q = lap.mix(lap.ramp(lap.noise(26, 5, .7), .64, .70), q, (.62, .42, .14)); lap = lap.finish(lap.principled(**{'Base Color': q, 'Roughness': .24, 'Normal': lap.bump(lap.noise(12, 4), .12, .01)}))
    timber = stone('timber', (.20, .12, .065), (.085, .05, .03), scale=2.2, dust=.15, pits=.2, edge=0, crack=.3)
    clay = stone('clay', (.50, .27, .15), (.32, .16, .09), scale=3, dust=.3, pits=.2, island=0, crack=.15, edge=.1)
    R = rng(12)

    court_floor(pale, trim)
    C, S = [], []
    def lay(x0, x1, y0, y1, w, z=-.125):
        y = y0
        while y < y1 - .05:
            d = min(R.uniform(.75, 1.2), y1 - y); d = y1 - y if y1 - y - d < .3 else d; x = x0
            while x < x1 - .05:
                e = min(R.uniform(.8, 1.4) * w, x1 - x); e = x1 - x if x1 - x - e < .3 else e
                C.append((x + e / 2, y + d / 2, z + R.normal(0, .008))); S.append((e - .025, d - .025, .16)); x += e
            y += d
    lay(3.95, 5.3, -5.6, 5.6, 1.); lay(-5.3, -3.95, -5.6, 5.6, 1.); lay(-3.95, 3.95, 4.72, 5.6, 1.1); lay(-3.95, 3.95, -5.6, -4.72, 1.1); lay(-10.5, 10.5, -14, -8.0, 1.3, -.95)
    blocks('paving', C, S, way, wear=.022, bump=.007, cuts=(6, 6, 3), seed=3, chip=.55); joint_bed(-5.32, 5.32, -5.62, 5.62, dune, z=-.088); joint_bed(-5.2, 5.2, -14.1, -5.6, dune, z=-.905)
    C, S = [], []
    for i in range(6):
        y0 = -5.62 - i * .44; z = -.14 * (i + 1) - .045; w = 5.3; cu = np.sort(np.concatenate([[-w, w], np.linspace(-w, w, 9)[1:-1] + R.normal(0, .15, 7)]))
        for a, b_ in zip(cu[:-1], cu[1:]): C.append(((a + b_) / 2, y0 - .15, z - .1 + R.normal(0, .006))); S.append((b_ - a - .012, .78, .2))
    for i in range(5):
        y0 = 5.5 + i * .40; z = .17 * (i + 1); w = 2.5; cu = np.sort(np.concatenate([[-w, w], np.linspace(-w, w, 5)[1:-1] + R.normal(0, .1, 3)]))
        for a, b_ in zip(cu[:-1], cu[1:]): C.append(((a + b_) / 2, y0 + .5, z - .1 + R.normal(0, .004))); S.append((b_ - a - .010, 1., .2))
    for x in np.arange(-3., 3.1, 1.2):
        for y in np.arange(7.8, 10.6, 1.0): C.append((x, y, .77 + R.normal(0, .005))); S.append((1.185, .985, .2))
    blocks('steps', C, S, way, wear=.024, bump=.007, cuts=(8, 5, 3), seed=6, chip=.6)
    blocks('dais-face', [(sx * (2.95), 7.42, .12 + k * .285) for sx in (-1, 1) for k in range(3)], (1.0, .3, .275), carved, wear=.025, bump=.008, cuts=(6, 4, 4), seed=61)

    mesh('rear-floor', [(-5.4, 5.55, -.07), (5.4, 5.55, -.07), (5.4, 9.9, -.07), (-5.4, 9.9, -.07)], [(0, 1, 2, 3)], way)
    # the flooded channels either side, black and still, with gold on their beds
    bed = stone('bed', (.22, .20, .15), (.10, .10, .08), dust=0, pits=.3, island=0, edge=0); pool = water('pool', (.40, .66, .62), wave=.07, depth=.9)
    for sx in (-1, 1):
        q = lambda z: [(sx * 5.3, -5.8, z), (sx * 7.3, -5.8, z), (sx * 7.3, 9.4, z), (sx * 5.3, 9.4, z)]
        mesh('bed', q(-.60), [(0, 1, 2, 3)], bed); mesh('pool', q(-.13), [(0, 1, 2, 3) if sx > 0 else (3, 2, 1, 0)], pool, index=1)
        blocks('edge', [(sx * 5.36, y, -.30) for y in np.arange(-5.3, 5.6, .99)], (.30, .97, .48), trim, wear=.03, bump=.008, cuts=(4, 7, 5), seed=33 + sx)
        blocks('sill', [(sx * 7.45, y, -.12) for y in np.arange(-5.5, 9.6, .99)], (.50, .97, .60), trim, wear=.035, bump=.010, cuts=(4, 7, 5), seed=35 + sx, chip=.6)
        blocks('front sill', [(sx * (5.55 + i * .72), -5.92, -.36) for i in range(4)], (.70, .46, .66), trim, wear=.035, bump=.010, cuts=(6, 5, 5), seed=37 + sx, chip=.6)
        x, y = sx * R.uniform(5.5, 7.2, 500), R.uniform(-5.6, 9, 500); coins('sunk', x, y, lambda x, y: x * 0 - .585, old, 5)

    # side walls of brick, each with three arched treasure cells
    cells = (-3.35, .55, 4.45); open_w, spring = 1.32, 1.75
    def hole(u, z, sx=1):  # u runs from y = -6.2 upward
        y = -6.2 + u
        return any(abs(y - c) < open_w + .05 and (z < spring or (y - c) ** 2 + (z - spring) ** 2 < (open_w + .3) ** 2) for c in cells)
    for sx in (-1, 1):
        ragged = lambda u, sx=sx: 4.55 + .55 * float(fbm(np.array([u * .45]), np.array([sx * 4.]), octaves=4, seed=8)[0]) + max(0, (u - 12.4)) * .7 - (1.9 * math.exp(-((u - 10.2) / 1.5) ** 2) if sx > 0 else 0)
        brick_wall('side', (sx * 7.75, -6.2), (sx * 7.75, 9.8), -.4, 6.4, .55, mud, brick=(.40, .125), seed=20 + sx, top=ragged, hole=hole, missing=.006, jitter=.010)
        for i, c in enumerate(cells):
            arch_ring('ring', sx * 7.62, c, spring, open_w + .16, 0, math.pi, carved, (.34, .74, .36), 'y', seed=i + 5 * (sx + 2), n=13)
            blocks('jamb', [(sx * 7.62, c + sg * (open_w + .16), .16 + k * .42) for sg in (-1, 1) for k in range(4)], (.74, .36, .41), carved, wear=.03, bump=.01, cuts=(5, 4, 4), seed=50 + i + sx, chip=.6)
            # the cell itself: a dark brick box
            bx = sx * 10.7
            mesh('cell', [(sx * 7.9, c - 1.6, .1), (bx, c - 1.6, .1), (bx, c + 1.6, .1), (sx * 7.9, c + 1.6, .1), (sx * 7.9, c - 1.6, 3.4), (bx, c - 1.6, 3.4), (bx, c + 1.6, 3.4), (sx * 7.9, c + 1.6, 3.4)], [(0, 1, 2, 3), (1, 2, 6, 5), (0, 1, 5, 4), (3, 2, 6, 7), (4, 5, 6, 7)], mud)
        # the front end of the vault, a broken cross wall holding the dune back
        brick_wall('front', (sx * 7.5, -6.25), (sx * 13.5, -6.25), -1.2, 5.2, .6, mud, brick=(.40, .125), seed=26 + sx, top=lambda u, sx=sx: 4.75 - .16 * u + .5 * float(fbm(np.array([u * .6]), np.array([sx * 9.]), octaves=4, seed=2)[0]), missing=.01, jitter=.012)
        # ribs of the fallen vault, springing from the wall and broken off short
        for i, y in enumerate((-5.4, -1.4, 2.5, 6.4)):
            end = (.62, .50, .74, 1.02)[i] - (.16 if sx > 0 else 0) * (i % 2); a0, a1 = (math.pi, math.pi - end) if sx < 0 else (0, end)
            arch_ring('rib', 0, y, 3.5, 7.7, a0, a1, mud, (.36, .62, .52), 'x', seed=60 + i + 9 * sx)
            blocks('pier', [(sx * 7.35, y, z) for z in np.arange(-.1, 3.7, .40)], (.44, .74, .395), carved, wear=.03, bump=.010, cuts=(4, 5, 4), seed=80 + i + sx, chip=.6)
            blocks('corbel', [(sx * 7.28, y, 3.62)], (.72, .92, .26), carved, wear=.04, bump=.010, cuts=(5, 6, 4), seed=88 + i + sx)
        # courses of the vault between ribs, a tattered skin
        for i, (y0, y1, end) in enumerate(((-5.2, -1.6, .34), (-1.2, 2.3, .30), (2.7, 6.2, .44), (6.6, 9.7, .85))):
            CC, SS = [], []; 
            for j in range(int(end * 7.9 / .16)):
                a = j * .16 / 7.9; w = 1 - .45 * abs(fbm(np.array([j * .5]), np.array([i * 3. + sx]), octaves=3, seed=4)[0]) * j * .06
                for y in np.arange(y0, y1, .42):
                    lim = end * (.62 + .55 * float(value_noise(np.array([y * .9]), np.array([i + 7. * sx]), seed=6)[0]))
                    if a > max(.12, lim): continue
                    CC.append((sx * 7.95 * math.cos(a), y + .21 * (j % 2), 3.5 + 7.95 * math.sin(a))); SS.append((.30, .40, .150))
            blocks('skin', CC, SS, mud, rot=0, wear=.012, bump=.006, cuts=(3, 4, 3), seed=95 + i + sx)

    # the end wall under its great arch, and the dark way in
    def endhole(u, z): x = -8 + u; return abs(x) < 1.75 and (z < 3.55 or x * x + (z - 3.55) ** 2 < 1.95 ** 2)
    brick_wall('end', (-8, 10.3), (8, 10.3), -.4, 11.4, .6, mud, brick=(.40, .125), seed=31, top=lambda u: 3.5 + math.sqrt(max(0, 7.75 ** 2 - (u - 8) ** 2)) - .0, hole=endhole, missing=.004, jitter=.010)
    arch_ring('great', 0, 9.9, 3.5, 7.7, 0, math.pi, carved, (.55, .8, .55), 'x', seed=3)
    arch_ring('door', 0, 9.95, 3.55, 2.0, 0, math.pi, carved, (.40, .7, .46), 'x', seed=4, n=15)
    blocks('door-jamb', [(sg * 2.0, 9.95, .98 + k * .47) for sg in (-1, 1) for k in range(6)], (.50, .72, .46), carved, wear=.03, bump=.01, cuts=(4, 5, 4), seed=90, chip=.5)
    mesh('beyond', [(-2.4, 10.5, .85), (2.4, 10.5, .85), (2.4, 16, .85), (-2.4, 16, .85), (-2.4, 10.5, 6), (2.4, 10.5, 6), (2.4, 16, 6), (-2.4, 16, 6)], [(0, 1, 2, 3), (0, 3, 7, 4), (1, 2, 6, 5), (3, 2, 6, 7), (4, 5, 6, 7)], mud)
    blocks('ledge', [(x, 10.0, 6.35) for x in np.arange(-6.6, 6.7, 1.1)], (1.07, .42, .22), carved, wear=.03, bump=.01, cuts=(6, 4, 3), seed=92)

    # the sand that buried it, heaped outside and pouring through the broken corner on the right
    def outside(x, y):
        d = np.maximum(np.abs(x) - 8.0, y - 10.6); top = 4.3 + .9 * fbm(x * .16, y * .16, octaves=4, seed=3) + .055 * np.maximum(0, y - 8); top = np.where(y > 9, np.maximum(top, 3.5 + np.sqrt(np.maximum(0, 60 - np.minimum(x * x, 60))) * .98), top)
        front = np.clip((-y - 6.4) / 3.5, 0, 1); front = front * front * (3 - 2 * front); top = top * (1 - front) + front * np.minimum(top, -.95 + .62 * np.maximum(0, np.abs(x) - 8.6))
        return np.where(d > 0, top + .10 * fbm(x * 1.2, y * 1.2, octaves=3, seed=5), -3)
    for sx in (-1, 1): terrain('over', sx * 8.02, sx * 34, -26, 30, 170, 260, outside, dune)
    terrain('apron', -34, 34, -26, -5.6, 300, 120, lambda x, y: -.98 + .05 * fbm(x * .8, y * .8, octaves=4, seed=6) + .55 * np.maximum(0, np.abs(x) - 6.6 + .35 * fbm(x * .5, y * .5, octaves=3, seed=9)) ** 1.15 * np.clip((y + 12.5) / 5, 0, 1), dune)
    terrain('over-back', -34, 34, 10.65, 60, 260, 170, outside, dune)
    def fall(x, y):
        c = np.hypot((x - 8.6) * .82, (y - 4.0) * .9); z = 3.6 - c * .88 + .12 * fbm(x * 1.1, y * 1.1, octaves=4, seed=7) - .10 * np.abs(value_noise(np.arctan2(y - 4, x - 8.6) * 7, c * .3, seed=3)); return z - .05
    terrain('fall', 4.9, 10.5, -.8, 9.2, 220, 300, lambda x, y: np.where(fall(x, y) > -.16, fall(x, y), -2), dune)

    # hoards of gold
    piles = []
    def heap(cx, cy, r, h, n, seed, z0=.1, mat=gold, sq=1.):
        g = rng(seed); H = lambda x, y: z0 + h * np.maximum(0, 1 - ((x - cx) ** 2 + ((y - cy) / sq) ** 2) / r ** 2) ** 1.25 + .05 * fbm(x * 3, y * 3, octaves=3, seed=seed) * (((x - cx) ** 2 + ((y - cy) / sq) ** 2) < r * r)
        terrain('mound', cx - r, cx + r, cy - r * sq, cy + r * sq, 40, 40, lambda x, y: H(x, y) - .012 - 1.6 * np.clip((np.hypot(x - cx, (y - cy) / sq) / r - .97) * 7, 0, 1), old)  # the rim falls away steeply, so no square base shows
        a = g.uniform(0, 2 * np.pi, n); q = r * np.sqrt(g.random(n)) * (1 + .22 * (g.random(n) ** 6)); coins('coins', cx + q * np.cos(a), cy + q * np.sin(a) * sq, H, mat, seed); piles.append((cx, cy, r, H)); return H
    heaps = []
    for sx in (-1, 1):
        for i, c in enumerate(cells):
            if sx > 0 and i == 2: continue
            heaps.append((sx, c, heap(sx * 8.35, c + R.normal(0, .15), 1.32, 1.25 + R.uniform(-.2, .3), 2600, 10 + i + 5 * sx)))
    for sx in (-1, 1):
        heaps.append((sx, 8.6, heap(sx * 5.9, 8.75, 1.25, .95, 2300, 30 + sx, -.1))); heap(sx * 1.55, 9.35, .62, .42, 700, 34 + sx, .87); heap(sx * 2.75, 8.7, .55, .32, 520, 36 + sx, .87)
    heap(-6.75, -4.95, .82, .85, 1000, 41, -.20)
    g = rng(77); a = g.uniform(0, 1, 420); side = g.choice((-1, 1), 420); coins('stray', side * (3.98 + 1.25 * a ** .5), g.uniform(-5.3, 5.5, 420), lambda x, y: x * 0 - .035, gold, 8)
    coins('stair', g.uniform(-2.3, 2.3, 130), g.uniform(5.55, 7.7, 130), lambda x, y: .175 + np.floor((y - 5.5) / .4) * .17, gold, 9)

    # what lies in the hoards
    vase = [(.05, 0), (.13, .02), (.09, .09), (.22, .26), (.30, .48), (.24, .70), (.11, .82), (.10, .95), (.17, 1.03), (.14, 1.03), (.08, .94), (.02, .7)]
    ewer = [(.12, 0), (.15, .02), (.05, .10), (.07, .18), (.19, .32), (.20, .46), (.10, .60), (.06, .74), (.09, .84), (.07, .84), (.04, .74), (.02, .5)]
    cup = [(.10, 0), (.11, .015), (.03, .05), (.03, .16), (.09, .20), (.13, .30), (.14, .38), (.125, .38), (.11, .30), (.02, .22)]
    dish = [(.02, 0), (.16, .01), (.30, .05), (.37, .10), (.35, .105), (.28, .06), (.02, .025)]
    kit = [lathe('vase', vase, gold, 44, .015), lathe('ewer', ewer, gold, 40), lathe('cup', cup, gold, 36), lathe('dish', dish, old, 48, .01), lathe('vase-s', vase, silver, 44), lathe('jar', [(.05, 0), (.17, .04), (.30, .28), (.33, .52), (.25, .78), (.12, .90), (.11, .98), (.16, 1.04), (.13, 1.04), (.09, .95), (.02, .8)], clay, 44, .04)]
    for o in kit: o.location = (0, 0, -700)
    for sx, c, H in heaps:
        cx, cy = (sx * 8.35, c) if abs(c) < 8 else (sx * 5.9, 8.75)
        for q in range(8):
            a, d = R.uniform(0, 6.28), R.uniform(.15, .95); x, y = cx + d * math.cos(a), cy + d * math.sin(a); z = float(H(np.array([x]), np.array([y]))[0]); o = kit[int(R.choice([0, 1, 2, 2, 3, 3, 4]))]; lie = R.random() < .55
            instance(o, (x, y, z - .05), (R.uniform(1.0, 1.5) if lie else R.normal(0, .15), R.normal(0, .2), R.uniform(0, 6.3)), R.uniform(.75, 1.15))
    def chest(at, turn, sc=1., lid=1.15, full=True):
        grp = []; w, d, h = .95, .58, .46; pk = [(0, -d / 2, h / 2), (0, d / 2, h / 2), (-w / 2, 0, h / 2), (w / 2, 0, h / 2), (0, 0, .03)]
        grp.append(blocks('box', pk, [(w, .06, h), (w, .06, h), (.06, d, h), (.06, d, h), (w, d, .06)], timber, wear=.012, bump=.004, cuts=(6, 3, 5), seed=3))
        grp.append(blocks('straps', [(x, -d / 2 - .035, h / 2) for x in (-.33, 0, .33)] + [(0, -d / 2 - .035, h - .04), (0, -d / 2 - .035, .05)], [(.07, .025, h + .02)] * 3 + [(w + .03, .025, .06)] * 2, old, wear=.008, bump=.002, seed=4)); grp.append(blocks('lock', [(0, -d / 2 - .06, h - .10)], (.14, .04, .17), gold, wear=.012, bump=.002, seed=5))
        n = 12; V, F = [], []
        for i in range(n + 1):
            a = math.pi * i / n; yy, zz = -math.cos(a) * d / 2, math.sin(a) * d * .42
            for xx in (-w / 2, w / 2): V += [(xx, yy, zz), (xx, yy * .9, zz * .88)]
        for i in range(n): b0 = i * 4; F += [(b0, b0 + 2, b0 + 6, b0 + 4), (b0 + 1, b0 + 5, b0 + 7, b0 + 3), (b0, b0 + 4, b0 + 5, b0 + 1), (b0 + 2, b0 + 3, b0 + 7, b0 + 6)]
        V = np.array(V); lidm = Matrix.Translation((0, d / 2, h)) @ Matrix.Rotation(-lid, 4, 'X') @ Matrix.Translation((0, -d / 2, 0)); V = np.array([lidm @ Vector(p) for p in V]); grp.append(mesh('lid', V, F, timber))
        for xx in (-.33, 0, .33):
            P = [lidm @ Vector((xx, -math.cos(math.pi * i / 14) * (d / 2 + .012), math.sin(math.pi * i / 14) * (d * .42 + .012))) for i in range(15)]; grp.append(tube('hoop', P, .022, old, 6))
        o = join(grp, 'chest'); o.location = at; o.rotation_euler = (0, 0, turn); o.scale = (sc,) * 3
        if full:
            g2 = rng(int(abs(at[0] * 31 + at[1] * 7))); m = 330; u, v = g2.uniform(-.42, .42, m), g2.uniform(-.24, .24, m); HH = lambda x, y: .40 + .14 * np.maximum(0, 1 - (x / .5) ** 2 - (y / .3) ** 2)
            Vv, Ff = coin_mesh(m, HH, (u, v), 3); tri = Ff[:, 2] == Ff[:, 3]
            for part in (Ff[~tri], Ff[tri][:, :3]): c = mesh('chest-coins', Vv, part, gold); c.location = at; c.rotation_euler = (0, 0, turn); c.scale = (sc,) * 3
        return o
    for at, turn, sc in (((-5.05, 6.2, -.05), .55, 1.15), ((5.0, 6.35, -.05), -.45, 1.1), ((-2.2, 8.25, .87), .4, 1.), ((2.3, 8.2, .87), -.45, .95), ((-7.35, -1.35, .18), 1.35, 1.), ((7.35, -1.4, .18), -1.3, 1.05), ((-7.2, 2.45, .18), 1.75, .95)): chest(at, turn, sc)
    # cut stones scattered through the gold
    def gem(name, c): 
        k = Nodes(name); g3 = k.principled(**{'Base Color': c, 'Roughness': .05, 'IOR': 1.7, 'Transmission Weight': .35, 'Specular IOR Level': .9}); return k.finish(g3)
    gems = [gem('ruby', (.55, .01, .03)), gem('emerald', (.01, .36, .12)), gem('sapphire', (.02, .07, .55)), gem('amethyst', (.28, .05, .45))]
    base = []
    for m in gems:
        a = np.linspace(0, 2 * np.pi, 8, endpoint=False); V = [(0, 0, -.06)] + [(.06 * math.cos(q), .06 * math.sin(q), 0) for q in a] + [(.036 * math.cos(q + .39), .036 * math.sin(q + .39), .03) for q in a]
        F = [(0, 1 + (i + 1) % 8, 1 + i) for i in range(8)] + [(1 + i, 1 + (i + 1) % 8, 9 + i) for i in range(8)] + [(1 + (i + 1) % 8, 9 + (i + 1) % 8, 9 + i) for i in range(8)] + [tuple(range(9, 17))]; o = mesh('gem', V, F, m); o.location = (0, 0, -700); base.append(o)
    for cx, cy, r, H in piles:
        for q in range(int(16 * r)):
            a, d = R.uniform(0, 6.28), r * R.random() ** .5 * .95; x, y = cx + d * math.cos(a), cy + d * math.sin(a); instance(base[int(R.integers(4))], (x, y, float(H(np.array([x]), np.array([y]))[0]) + .03), tuple(R.uniform(0, 6.3, 3)), R.uniform(.7, 1.35))

    # six relic stands along the channels, rising out of the water
    relief = SRC + '/lamassu2.glb'
    lam = load(relief); src = lam.data.materials[0]; stone_m = statue_from(src, None); lam.data.materials.clear(); lam.data.materials.append(stone_m); lo = min(v[2] for v in lam.bound_box); lam.location = (0, 0, -900)
    gl = bpy.data.objects.new('gold-bull', lam.data.copy()); s.collection.objects.link(gl); gl.data.materials.clear(); gl.data.materials.append(gold); gl.location = (0, 0, -900)
    for sx in (-1, 1):
        for i, y in enumerate((-3.35, .55, 3.1 if sx > 0 else 4.45)):
            x = sx * 6.25
            blocks('stand', [(x, y, -.32), (x, y, .20), (x, y, .72)], [(.98, .98, .5), (.70, .70, .62), (.88, .88, .16)], [carved, black, carved][1] if i == 1 else carved, wear=.025, bump=.005, cuts=(6, 6, 5), seed=100 + i + sx)
            blocks('inlay', [(x, y - .355, .20), (x - sx * .355, y, .20)], [(.50, .02, .34), (.02, .50, .34)], lap, wear=.006, bump=.001, seed=7); blocks('beading', [(x, y, .56), (x, y, -.06)], (.76, .76, .05), gold, wear=.012, bump=.002, cuts=(5, 5, 3), seed=8)
            t = .80
            if i == 0: instance(gl, (x, y, t - lo * .50), (0, 0, math.radians(-90 - 40 * sx)), .50)
            elif i == 1: o = lathe('grail', [(.16, 0), (.18, .03), (.06, .10), (.05, .28), (.12, .36), (.25, .52), (.29, .74), (.265, .74), (.22, .54), (.02, .42)], gold, 56); o.location = (x, y, t); o = lathe('rim', [(.288, .60), (.30, .63), (.288, .66)], lap, 56); o.location = (x, y, t)
            else:  # a cylinder seal on its cradle, and the crown beside it
                o = lathe('seal', [(.0, 0), (.15, .0), (.16, .03), (.14, .05), (.14, .55), (.16, .57), (.15, .60), (.0, .60)], lap, 48); o.location = (x, y, t); lathe('cap', [(.0, .60), (.12, .60), (.10, .66), (.03, .70), (.0, .70)], gold, 32).location = (x, y, t)

    # winged bulls either side of the dais
    for sx in (-1, 1):
        instance(lam, (sx * 4.35, 8.55, 1.0 - lo * 1.5), (0, 0, math.radians(-90 - 30 * sx)), (1.5, 1.5 * -sx, 1.5))
        blocks('plinth', [(sx * 4.35, 8.55, .04), (sx * 4.35, 8.55, .5), (sx * 4.35, 8.55, .93)], [(1.6, 2.4, .3), (1.35, 2.2, .74), (1.55, 2.35, .16)], carved, wear=.03, bump=.008, cuts=(8, 10, 5), seed=40 + sx)

    # the Tablet of Destinies on its altar
    blocks('altar', [(0, 9.0, 1.1), (0, 9.0, 1.62)], [(1.5, .9, .6), (1.75, 1.1, .16)], black, wear=.03, bump=.003, cuts=(8, 6, 5), seed=9); blocks('altar-gold', [(0, 9.0, 1.50), (0, 9.0, .88)], (1.56, .96, .06), gold, wear=.012, bump=.002, cuts=(8, 6, 3), seed=9)
    tab = load(SRC + '/gt/s-buried-treasury.glb'); names = [m.name for m in tab.data.materials]; bm = bmesh.new(); bm.from_mesh(tab.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not names[f.material_index].startswith('tablet-glow')], context='FACES'); bm.to_mesh(tab.data); bm.free()
    co = np.array([v.co[:] for v in tab.data.vertices]); mid = (co.min(0) + co.max(0)) / 2; tab.data.transform(Matrix.Translation(-Vector(mid))); k = 1.62; hz = (co[:, 2].max() - co[:, 2].min()) * k; wx = (co[:, 0].max() - co[:, 0].min()) * k
    tab.scale = (k, k, k); tab.rotation_euler = (-.12, 0, 0); tab.location = (0, 8.90, 1.70 + hz / 2 + .10); tab.lightgroup = 'fire'
    tm = [m for m in tab.data.materials if m.name.startswith('tablet-glow')][0]; pb = [n for n in tm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]; pb.inputs['Emission Strength'].default_value = 4.5
    if not pb.inputs['Emission Color'].links: pb.inputs['Emission Color'].default_value = (1, .7, .25, 1)
    blocks('tablet-body', [(0, 9.0, 1.70 + hz / 2 + .10)], (wx * 1.10, .16, hz * 1.07), lap, wear=.05, bump=.004, cuts=(8, 4, 10), seed=4).rotation_euler = (0, 0, 0)
    blocks('tablet-frame', [(sg * wx * .57, 8.96, 1.70 + hz / 2 + .08) for sg in (-1, 1)] + [(0, 8.96, 1.75), (0, 8.96, 1.70 + hz + .20)], [(.10, .22, hz + .24)] * 2 + [(wx * 1.24, .24, .11)] * 2, gold, wear=.03, bump=.002, cuts=(5, 4, 8), seed=5)
    lamp((0, 7.9, 2.9), 150, (1., .68, .30), .5); lamp((0, 11.6, 2.6), 160, (.35, .55, 1.), .8)

    # fire: two bowls by the dais, two at the front, and hanging lamps in the cells
    coal = glow('coal', (1, .22, .03), 4)
    for px, py, g_ in ((-1.75, 7.85, .87), (1.75, 7.85, .87), (-4.75, -5.15, -.05), (4.75, -5.15, -.05)):
        blocks('bowl-stand', [(px, py, g_ + .3)], (.52, .52, .62), black, wear=.03, bump=.003, cuts=(5, 5, 5), seed=3); o = lathe('bowl', [(.02, .62), (.14, .63), (.22, .70), (.42, .86), (.45, .95), (.41, .95), (.36, .87), (.02, .80)], bronze, 48); o.location = (px, py, g_)
        rubble('coals', 40, lambda R: (px + R.normal(0, .14), py + R.normal(0, .14)), coal, (.05, .13), 3, lambda x, y: g_ + .84); lamp((px, py, g_ + 1.8), 250, (1., .60, .27), .2)
    glass = glow('lamp', (1., .50, .14), 22)
    for sx in (-1, 1):
        for i, c in enumerate(cells):
            x, z = sx * 7.55, 2.35
            tube('chain', [(x, c, 3.1), (x, c, 2.8), (x, c, z + .2)], .012, bronze, 6); o = lathe('lantern', [(.02, .20), (.10, .16), (.12, .13), (.02, .13)], bronze, 24); o.location = (x, c, z); o = lathe('lantern-b', [(.02, -.14), (.11, -.13), (.12, -.10), (.02, -.09)], bronze, 24); o.location = (x, c, z)
            for q in range(6): a = q * 1.047; tube('bar', [(x + .11 * math.cos(a), c + .11 * math.sin(a), z - .12), (x + .125 * math.cos(a), c + .125 * math.sin(a), z), (x + .11 * math.cos(a), c + .11 * math.sin(a), z + .14)], .008, bronze, 5)
            o = lathe('flame-glass', [(.0, -.07), (.045, -.05), (.05, 0), (.0, .09)], glass, 16); o.location = (x, c, z); o.lightgroup = 'fire'; lamp((x - sx * .05, c, z), 120, (1., .58, .24), .06); lamp((sx * 9.3, c, 2.5), 130, (1., .60, .26), .2)

    # fallen masonry
    gzz = lambda x, y: -.05
    rubble('fallen', 26, lambda R: (R.choice((-1, 1)) * R.uniform(5.5, 7.1), R.uniform(-5.5, 8)), mud, (.12, .62), 5, lambda x, y: -.45); rubble('fallen2', 60, lambda R: (R.uniform(5.2, 7.4), R.uniform(1.2, 7)), mud, (.06, .42), 6, lambda x, y: max(-.2, float(fall(np.array([x]), np.array([y]))[0])))
    rubble('crumbs', 150, lambda R: (R.choice((-1, 1)) * R.uniform(4.0, 5.3), R.uniform(-5.5, 5.5)), mud, (.015, .09), 7, gzz); rubble('front', 70, lambda R: (R.uniform(-9, 9), -R.uniform(8.3, 13)), mud, (.03, .4), 8, lambda x, y: -.87)
    # clay jars by the front piers
    for i, (x, y, z_) in enumerate([(-5.6, 7.1, -.1), (-6.2, 6.6, -.15), (5.75, 7.5, -.1), (-6.6, -7.2, -.95), (6.5, -7.3, -.95), (7.2, -7.7, -.9)]): instance(kit[5], (x, y, z_), (R.normal(0, .06), R.normal(0, .06), i), R.uniform(.7, 1.1))
    return s


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('buried-treasury', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
