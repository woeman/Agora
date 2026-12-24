"""Saga V, the Ishtar Gate. python3 ishtar.py <desk|phone> <height> <samples> <out.exr> [x0,y0,x1,y1]"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
SRC = os.environ.get('SAGA_SRC', '/home/user/w')

def glazed():
    """Will's own Meshy gate, given glazed brick courses, chips, dust and age."""
    g = load(SRC + '/gate.glb'); src = g.data.materials[0]
    img = [n.image for n in src.node_tree.nodes if n.type == 'TEX_IMAGE']; bsdf = [n for n in src.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    base = bsdf.inputs['Base Color'].links[0].from_node.image
    k = Nodes('glaze'); uv = k.n('UVMap'); tx = k.n('TexImage', image=base); k.link(uv.outputs[0], tx.inputs[0]); col = tx.outputs[0]
    p = k.sep(k.P); w = k.n('CombineXYZ'); k.link(k.math('ADD', p[0], k.math('MULTIPLY', p[1], 1.0)), w.inputs[0]); k.link(p[2], w.inputs[1])
    br = k.n('TexBrick'); k.link(w.outputs[0], br.inputs[0]); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = .30; br.inputs['Row Height'].default_value = .092
    br.inputs['Mortar Size'].default_value = .0065; br.inputs['Mortar Smooth'].default_value = .4; br.inputs[1].default_value = (0, 0, 0, 1); br.inputs[2].default_value = (1, 1, 1, 1); br.inputs['Bias'].default_value = 0
    joint = br.outputs[1]; tone = br.outputs[0]
    hsv = k.n('HueSaturation'); k.link(col, hsv.inputs['Color']); k.link(k.ramp(tone, 0, 1, .55, 1.35), hsv.inputs['Value']); k.link(k.ramp(k.noise(2.1, 5), .3, .7, .475, .515), hsv.inputs['Hue']); hsv.inputs['Saturation'].default_value = 1.12
    col = k.mix(.0, hsv.outputs[0], col)
    sp = k.n('SeparateColor'); k.link(tx.outputs[0], sp.inputs[0]); blue = k.ramp(k.math('SUBTRACT', sp.outputs[2], sp.outputs[0]), .02, .14)
    deep = k.mix(k.ramp(k.noise(.7, 5), .35, .65), (.006, .040, .155), (.016, .105, .27)); deep = k.mix(k.math('MULTIPLY', tone, .55), deep, (.03, .16, .33))
    col = k.mix(k.math('MULTIPLY', blue, .82), col, deep)
    body = k.mix(k.noise(9, 5), (.30, .18, .095), (.47, .32, .19))                # the bare clay under the glaze
    z = p[2]
    chipn = k.math('ADD', k.math('MULTIPLY', k.noise(1.4, 9, .72), .62), k.math('MULTIPLY', tone, .16))
    low = k.ramp(z, 4.2, .9, 0, .085); chips = k.ramp(k.math('ADD', chipn, low), .492, .512)
    col = k.mix(k.math('MULTIPLY', chips, .9), col, body)
    col = k.mix(k.math('MULTIPLY', joint, .8), col, (.12, .085, .055))
    run = k.ramp(k.noise(1.7, 7, .65, stretch=(1, 1, .12)), .50, .78, 0, .5); col = k.mix(run, col, (.33, .25, .165))
    dustz = k.math('MULTIPLY', k.ramp(k.math('ADD', z, k.math('MULTIPLY', k.noise(1.2, 5), 1.6)), 3.4, 1.2), .72); col = k.mix(dustz, col, (.50, .36, .22))
    up = k.sep(k.geo.outputs['Normal'])[2]; col = k.mix(k.ramp(up, .5, .9, 0, .85), col, (.50, .36, .22))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .3; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .55), col, (.03, .025, .03))
    r = k.math('ADD', k.ramp(k.noise(5, 6, .7), .3, .7, .16, .42), k.math('ADD', k.math('MULTIPLY', chips, .5), k.math('MULTIPLY', dustz, .5)), clamp=True)
    n = k.bump(k.math('MULTIPLY', joint, -1), .55, .012); n = k.bump(k.math('MULTIPLY', chips, -1), .6, .015, n); n = k.bump(tone, .22, .02, n); n = k.bump(k.noise(26, 4, .6), .16, .01, n)
    k.finish(k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .55, 'Normal': n}))
    g.data.materials.clear(); g.data.materials.append(k.m)
    s = 5.75; g.scale = (6.9, 5.6, s); lo = min(v[2] for v in g.bound_box); g.location = (0, 11.2, .86 - lo * s); g.name = 'gate'
    # the model's modern-looking grille under the arch goes, so the street shows through
    import bmesh
    bm = bmesh.new(); bm.from_mesh(g.data); sx, sy, sz = g.scale; ox, oy, oz = g.location
    out = [f for f in bm.faces if all(abs(v.co.x * sx + ox) < 1.12 and 12.6 < v.co.y * sy + oy < 14.4 and 1.2 < v.co.z * sz + oz < 5.1 for v in f.verts)]
    print('grille faces', len(out)); bmesh.ops.delete(bm, geom=out, context='FACES'); bm.to_mesh(g.data); bm.free()
    return g

def friezes():
    """A band of white rosettes in raised glazed brick across each tower, over the model's round openings (they read as eyes)."""
    blue = stone('blue brick', (.028, .145, .31), (.012, .075, .215), stain=(.24, .17, .10), scale=1.6, rough=.30, dust=.2, pits=.25, island=.75, crack=.15, edge=.25)
    gold = stone('gold brick', (.78, .40, .07), (.55, .22, .03), stain=(.20, .12, .06), scale=2, rough=.35, dust=.12, pits=.25, island=.6, crack=.1, edge=.2)
    white = stone('white glaze', (.70, .64, .52), (.44, .37, .27), stain=(.26, .17, .10), scale=3, rough=.4, dust=.25, pits=.6, island=.2, crack=.5, edge=.3)
    clay = plain('mortar', (.13, .095, .062))
    y = 8.70
    for cx in (-3.82, 3.82):
        w = 1.40
        brick_wall('frieze', (cx - w, y), (cx + w, y), 9.36, 10.38, .26, blue, brick=(.30, .092), seed=60 + int(cx), jitter=.003, wear=.006)
        for z in (9.31, 10.36): brick_wall('fillet', (cx - w - .03, y - .03), (cx + w + .03, y - .03), z, z + .10, .28, gold, brick=(.24, .095), seed=70 + int(cx), jitter=.002, wear=.008)
        mesh('mortar', [(cx - w, y - .118, 9.36), (cx + w, y - .118, 9.36), (cx + w, y - .118, 10.38), (cx - w, y - .118, 10.38)], [(0, 1, 2, 3)], clay)
        V, F, K = [], [], []
        for q in range(5):
            x = cx + (q - 2) * .54; z = 9.86
            for a in np.arange(12) * math.pi / 6:   # petals: low domes, wider at the tip
                b = len(V); c, s_ = math.cos(a), math.sin(a); n = 14; V.append((x + c * .145, y - .165, z + s_ * .145))
                for ring, h in ((.6, -.157), (1., -.128)):
                    for t in np.arange(n) * 2 * math.pi / n:
                        u = .145 + .075 * ring * math.cos(t); v = .038 * ring * math.sin(t) * (1 + .35 * math.cos(t)); V.append((x + c * u - s_ * v, y + h, z + s_ * u + c * v))
                F += [(b, b + 1 + i, b + 1 + (i + 1) % n) for i in range(n)] + [(b + 1 + i, b + 1 + n + i, b + 1 + n + (i + 1) % n, b + 1 + (i + 1) % n) for i in range(n)]
            K.append((x, z))
        mesh('petals', V, F, white, smooth=True)
        for i, (x, z) in enumerate(K):
            o = lathe('heart', [(.064, 0), (.06, .022), (.038, .042), (.01, .048)], gold, 24); o.location = (x, y - .13, z); o.rotation_euler = (math.pi / 2, 0, 0)


def build():
    s = start(); light_groups('day', 'fire')
    sky((-.62, -.70, .50), strength=.75, sun=4.6, size=.012, colour=(1., .80, .56), zenith=(.13, .27, .56), horizon=(.86, .70, .50))
    gate = glazed(); friezes()
    pale = stone('pale', (.80, .70, .54), (.63, .53, .39), stain=(.24, .17, .11), scale=1.0, rough=.82, dust=.30, pits=.45, island=.38, crack=.30, edge=.3)
    way = stone('way', (.55, .44, .30), (.355, .27, .18), scale=.9, dust=.85, pits=1., island=.5, sandy=-.10, crack=.7)
    trim = stone('trim', (.50, .39, .26), (.33, .25, .165), scale=1.3, dust=.5, pits=.9, island=.5, sandy=-.2)
    mud = stone('mud', (.50, .345, .205), (.335, .215, .125), stain=(.17, .10, .06), scale=1.2, rough=.95, dust=.5, pits=.7, island=.7, crack=.2, edge=.2, sandy=.25)
    statue = stone('statue', (.60, .49, .345), (.36, .275, .18), scale=2.4, dust=.5, pits=.5, island=0, crack=.35, edge=.25)
    dune = sand()
    R = rng(4)

    # the ground: a swept hollow round the court, dunes beyond, drifts against the walls
    def ground(x, y):
        edge = np.maximum(np.maximum(np.abs(x) - 9.2, 0), np.maximum(-y - 10.5, 0)); k = 1 - np.exp(-(edge / 7.) ** 2)
        d = 1.5 * fbm(x * .055 + 3, y * .055, octaves=4, seed=9) + .9 * np.abs(value_noise(x * .11, y * .07 + x * .02, seed=4))
        far = np.clip((y - 14) / 30, 0, 1); d = d * (1 - far) + far * .3
        near = -.34 + .07 * fbm(x * .35, y * .35, octaves=4, seed=2)
        return near + k * (d + .35) + .012 * fbm(x * 2.2, y * 2.2, octaves=3, seed=8)
    terrain('dunes', -46, 46, -16, 52, 620, 460, ground, dune, index=0)
    terrain('plain', -700, 700, 45, 1300, 60, 40, lambda x, y: .1 + 2.5 * np.maximum(0, value_noise(x * .01, y * .01, seed=3)), dune)

    court_floor(pale, trim)
    # processional paving either side, before and behind the floor: big uneven slabs with sand in the joints
    C, S = [], []
    def lay(x0, x1, y0, y1, w):
        y = y0
        while y < y1 - .05:
            d = min(R.uniform(.75, 1.25), y1 - y); x = x0
            if y1 - y - d < .3: d = y1 - y
            while x < x1 - .05:
                e = min(R.uniform(.8, 1.5) * w, x1 - x)
                if x1 - x - e < .3: e = x1 - x
                C.append((x + e / 2, y + d / 2, -.125 + R.normal(0, .010))); S.append((e - .03, d - .03, .16)); x += e
            y += d
    for sx in (-1, 1): lay(*((3.95, 5.95) if sx > 0 else (-5.95, -3.95)), -5.6, 7.0, 1.)
    lay(-3.95, 3.95, 4.72, 5.3, 1.1); lay(-3.95, 3.95, -5.6, -4.72, 1.1)
    blocks('paving', C, S, way, wear=.022, bump=.007, cuts=(6, 6, 3), seed=3, chip=.5)
    joint_bed(-5.97, 5.97, -5.62, 7.02, dune, z=-.088)
    # steps up to the gate, and down to the sand
    C, S = [], []
    for i in range(6):
        y0 = 5.32 + i * .42; z = .15 * (i + 1); n = 7
        cuts = np.sort(np.concatenate([[-4.5, 4.5], np.linspace(-4.5, 4.5, n + 1)[1:-1] + R.normal(0, .13, n - 1)]))
        for a, b_ in zip(cuts[:-1], cuts[1:]): C.append(((a + b_) / 2, y0 + .5, z - .1 + R.normal(0, .004))); S.append((b_ - a - .012, 1.0, .2))
    for i in range(5):
        y0 = -5.62 - i * .46; z = -.045 - .15 * (i + 1) + .05; w = 4.6 + .12 * i; n = 7
        cuts = np.sort(np.concatenate([[-w, w], np.linspace(-w, w, n + 1)[1:-1] + R.normal(0, .15, n - 1)]))
        for a, b_ in zip(cuts[:-1], cuts[1:]): C.append(((a + b_) / 2, y0 - .15, z - .1 + R.normal(0, .005))); S.append((b_ - a - .014, .78, .2))
    blocks('steps', C, S, way, wear=.024, bump=.007, cuts=(8, 5, 3), seed=6, chip=.6)
    # threshold and the way through the arch
    C, S = [], []; lay2 = []
    for j in range(26):
        y = 7.85 + j * 1.0; x = -5.6 if y < 8.6 else -2.0; xe = -x
        while x < xe - .05:
            e = min(R.uniform(.8, 1.5), xe - x); e = xe - x if xe - x - e < .3 else e
            C.append((x + e / 2, y, .80 + R.normal(0, .008))); S.append((e - .025, .975, .2)); x += e
    blocks('threshold', C, S, way, wear=.022, bump=.007, cuts=(6, 6, 3), seed=9, chip=.5)
    mesh('fill', [(-5.7, 7.4, .72), (5.7, 7.4, .72), (5.7, 40, .72), (-5.7, 40, .72)], [(0, 1, 2, 3)], dune)

    # flanking city wall and towers of sun-dried brick, worn along the top
    def worn(L, h, sd): return lambda u: h - .16 * abs(value_noise(np.array([u * .8]), np.array([sd * 3.1]), seed=sd)[0]) - (.0 if (u % 1.5) < .85 else .5)
    for sx in (-1, 1):
        x0 = sx * 6.4
        brick_wall('wall', (x0, 10.1), (sx * 40, 10.1), -.3, 5.6, .9, mud, brick=(.40, .125), seed=20 + sx, top=worn(35, 5.35, 5 + sx), missing=.004)
        mesh('core', [(x0, 9.72, -.3), (sx * 40, 9.72, -.3), (sx * 40, 9.72, 4.4), (x0, 9.72, 4.4), (x0, 11.5, 4.4), (sx * 40, 11.5, 4.4)], [(0, 1, 2, 3), (3, 2, 5, 4)], mud)
        for tx in (12.2, 21.5, 31):
            for a, b_ in (((sx * tx - 1.5, 9.0), (sx * tx + 1.5, 9.0)), ((sx * tx - 1.5, 10.4), (sx * tx - 1.5, 9.0)), ((sx * tx + 1.5, 9.0), (sx * tx + 1.5, 10.4))):
                brick_wall('tower', a, b_, -.3, 7.2, .4, mud, brick=(.40, .125), seed=int(tx) + sx, top=worn(3, 6.9, int(tx)), missing=.004)
            mesh('cap', [(sx * tx - 1.4, 9.1, 6.2), (sx * tx + 1.4, 9.1, 6.2), (sx * tx + 1.4, 12, 6.2), (sx * tx - 1.4, 12, 6.2)], [(0, 1, 2, 3)], mud)
        # wooden beam ends along the wall
        blocks('beams', [(sx * x, 9.55, 4.05) for x in np.arange(7.2, 34, .85) if min(abs(x - t) for t in (12.2, 21.5, 31)) > 1.7], (.13, .5, .13), stone('timber', (.20, .125, .07), (.10, .06, .035), dust=.2, pits=.3, edge=0), wear=.02, cuts=(3, 3, 3), seed=2)

    # Babylon beyond: flat roofs and the ziggurat, softened by the haze added in grade.py
    far_m = plaster('far', (.66, .50, .33), (.50, .36, .22), sandy=-1)
    dark = plain('windows', (.05, .035, .025))
    C, S, D, DS = [], [], [], []
    for i in range(420):
        y = R.uniform(24, 120); x = R.uniform(-1.05, 1.05) * (y + 18)
        if abs(x) < 3.5 and y < 60: continue
        h = R.uniform(1.6, 4.4) * (1 + (y - 24) / 260); w, d = R.uniform(2.6, 6.5, 2); C.append((x, y, h / 2 - .2)); S.append((w, d, h))
        if R.random() < .5: C.append((x + R.uniform(-.8, .8), y + .5, h + .5)); S.append((w * .45, d * .5, 1.4))
        for q in range(int(w)): D.append((x - w / 2 + .8 + q, y - d / 2 - .01, h * R.uniform(.5, .75))); DS.append((.28, .1, .42))
        for q in range(int(w / .7)): C.append((x - w / 2 + .35 + q * .7, y - d / 2 + .12, h - .05)); S.append((.34, .24, .42))
    blocks('city', C, S, far_m, wear=.04, bump=.02, cuts=(3, 3, 3), seed=12); blocks('holes', D, DS, dark, wear=.01, bump=0, cuts=(1, 1, 1))
    C, S = [], []; zy = 118; b0 = 44; z = 0
    for i, h in enumerate((9, 6.4, 5.4, 4.8, 4.4, 5.2)):
        w = b0 - i * 6.6; C.append((0, zy, z + h / 2)); S.append((w, w, h))
        for q in np.arange(-w / 2 + 1, w / 2, 2.4): C.append((q, zy - w / 2, z + h / 2 - .1)); S.append((1.1, .7, h * .98))
        z += h
    for i in range(46): C.append((0, zy - 23 - 22 + i * .62, i * .33 / 2)); S.append((5, .7, .33 * i + .2))
    blocks('ziggurat', C, S, far_m, wear=.25, bump=.08, cuts=(5, 5, 4), seed=13)

    # still water either side of the court, in stone basins, holding the sky
    wet = stone('wet', (.42, .34, .24), (.25, .19, .13), scale=1.2, dust=.2, damp=.16, pits=.8, island=.5)
    bed = stone('bed', (.34, .36, .26), (.17, .20, .145), dust=0, pits=.2, island=0, crack=0, edge=0)
    pool = water('pool', (.42, .74, .70), wave=.10, depth=1.3)
    for sx in (-1, 1):
        a, b_, y0, y1 = 6.55, 9.35, -5.2, 6.6; C, S = [], []
        for y in np.arange(y0, y1, .98):
            for x in (a, b_): C.append((sx * x, y + .49, -.08 + R.normal(0, .008))); S.append((.46, .955, .5))
        for x in np.arange(a + .23, b_ - .23, .85):
            for y in (y0 - .22, y1 + .1): C.append((sx * (x + .42), y, -.08)); S.append((.83, .46, .5))
        blocks('rim', C, S, wet, wear=.04, bump=.01, cuts=(6, 6, 5), seed=30 + sx, chip=.6)
        q = lambda z: [(sx * a, y0, z), (sx * b_, y0, z), (sx * b_, y1, z), (sx * a, y1, z)]
        mesh('bed', q(-.62), [(0, 1, 2, 3)], bed); mesh('pool', q(-.03), [(0, 1, 2, 3) if sx > 0 else (3, 2, 1, 0)], pool, index=1)
        # reeds at the far corners
        reed = plain('reed', (.17, .22, .07), .6)
        V, F = [], []
        for i in range(330):
            cy = [y1 - .4, y0 + .5, 2.2][i % 3]; x = sx * (b_ - .28 - abs(R.normal(0, .22))); y = cy + R.normal(0, .3); h = R.uniform(.5, 1.35); lx, ly = R.normal(0, .22, 2); w = .012; v = len(V)
            V += [(x - w, y, -.4), (x + w, y, -.4), (x + lx * .4 + w, y + ly * .4, h * .6), (x + lx * .4 - w, y + ly * .4, h * .6), (x + lx, y + ly, h)]; F += [(v, v + 1, v + 2, v + 3), (v + 3, v + 2, v + 4)]
        mesh('reeds', V, F, reed, index=2)

    # the winged bulls, on plinths beside the steps
    lam = load(SRC + '/lamassu2.glb'); src = lam.data.materials[0]; lam.data.materials.clear(); lam.data.materials.append(statue_from(src, statue))
    lo = min(v[2] for v in lam.bound_box)
    for sx in (-1, 1):
        d = instance(lam, (sx * 5.35, 6.35, .92 - lo * 1.62), (0, 0, math.radians(-90 - 34 * sx)), (1.62, 1.62 * -sx, 1.62)); 
        blocks('plinth', [(sx * 5.35, 6.35, .02), (sx * 5.35, 6.35, .5), (sx * 5.35, 6.35, .86)], [(1.75, 2.7, .3), (1.5, 2.45, .72), (1.7, 2.65, .16)], trim, wear=.04, bump=.008, cuts=(8, 10, 5), seed=40 + sx)
    lam.location = (0, 0, -900)

    # palms
    tree = palm_kit(3)
    for i, (x, y, h, l) in enumerate([(-10.6, 4.6, 6.4, (-.5, .3)), (-11.9, 2.7, 5.2, (-1.1, -.2)), (-10.4, -2.2, 5.8, (-.7, -.3)), (10.7, 5.1, 6.9, (.7, .1)), (12.4, 3.6, 5.4, (1.2, .2)), (10.6, -.9, 5.3, (.6, -.5)), (-15.5, 7., 6.2, (.4, 0)), (16.4, 7.2, 6.6, (-.4, .2)), (-18, -1.5, 5.5, (-.6, 0)), (19, .5, 6., (.6, 0)), (-7.6, 26, 7, (.3, 0)), (9, 28, 7.5, (-.3, 0)), (15, 30, 7, (0, 0)), (-17, 31, 7, (0, 0))]):
        tree((x, y, float(ground(np.array([x * 1.]), np.array([y * 1.]))[0]) - .05), h, l, 1.0 + .12 * (i % 3), i * 1.3, i)

    # fallen stone and shards along the edges
    def side(R): sx = R.choice((-1, 1)); return sx * (6.1 + abs(R.normal(0, .12)) if R.random() < .4 else 9.9 + abs(R.normal(0, 2.2))), R.uniform(-8, 8.5)
    gz = lambda x, y: float(ground(np.array([x]), np.array([y]))[0])
    rubble('rubble', 260, side, trim, (.03, .26), 5, gz); rubble('shards', 120, lambda R: (R.choice((-1, 1)) * R.uniform(5.2, 9), 9.2 - abs(R.normal(0, .5))), mud, (.04, .3), 7, gz)

    # storage jars left against the wall and by the basins
    clay = stone('clay', (.55, .30, .17), (.36, .18, .10), scale=3, dust=.35, pits=.2, island=0, crack=.1, edge=.1)
    for i, (x, y, s_) in enumerate([(-7.6, 8.75, 1.), (-8.25, 8.55, .8), (-7.95, 8.1, .62), (7.5, 8.8, .9), (8.1, 8.6, 1.05), (9.3, 8.5, .75), (-10.1, -4.6, .9), (-10.6, -4.1, .7), (10.2, 6.9, .8)]):
        j = lathe('jar', [(.05, 0), (.17, .04), (.30, .28), (.33, .52), (.25, .78), (.12, .90), (.11, .98), (.16, 1.04), (.13, 1.04), (.09, .95), (.02, .8)], clay, 44, .05, i)
        j.scale = (s_, s_, s_); j.location = (x, y, gz(x, y) - .06); j.rotation_euler = (R.normal(0, .05), R.normal(0, .05), i)
    # four bronze fire bowls
    bronze = metal('bronze', (.42, .27, .11), (.09, .13, .10), .38, .6)
    coal = glow('coal', (1, .22, .03), 7)
    for sx in (-1, 1):
        for p, g in (((sx * 3.25, 8.2), .9), ((sx * 5.45, -5.25), 0)):
            o = lathe('bowl', [(.02, .98), (.12, 1.0), (.34, 1.1), (.46, 1.26), (.48, 1.36), (.44, 1.36), (.40, 1.27), (.02, 1.2)], bronze, 48); o.location = (*p, g)
            for q in range(3):
                a = q * 2.094 + .5; tube('leg', [(p[0] + .36 * math.cos(a), p[1] + .36 * math.sin(a), g - .05), (p[0] + .2 * math.cos(a), p[1] + .2 * math.sin(a), g + .55), (p[0] + .33 * math.cos(a), p[1] + .33 * math.sin(a), g + 1.14)], [.03, .024, .03], bronze, 8)
            c = rubble('coals', 40, lambda R: (p[0] + R.normal(0, .15), p[1] + R.normal(0, .15)), coal, (.05, .13), 3, lambda x, y, g=g: g + 1.24); 
            lamp((*p, g + 1.78), 55, radius=.16)
    return s


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('ishtar-gate', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
