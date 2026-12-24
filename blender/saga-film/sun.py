"""Saga IV, the Sun Court: Hammurabi's senate in a palace courtyard at mid-morning. python3 sun.py <desk|phone> <height> <samples> <out.exr> [crop]"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
SRC = os.environ.get('SAGA_SRC', '/home/user/w')

def diorite(name):
    k = Nodes(name); a = k.noise(3, 7, .6); col = k.mix(a, (.045, .047, .050), (.115, .115, .112)); sp = k.ramp(k.noise(95, 3, .7), .6, .75); col = k.mix(k.math('MULTIPLY', sp, .5), col, (.16, .16, .155))
    up = k.sep(k.geo.outputs['Normal'])[2]; col = k.mix(k.math('MULTIPLY', k.ramp(up, .5, .95), .5), col, (.42, .32, .20))
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': k.ramp(a, .3, .7, .24, .46), 'Normal': k.bump(k.noise(40, 4), .12, .006)}))

def frieze(name):
    """A band of blue glazed brick with gold rosettes."""
    k = Nodes(name); p = k.sep(k.P); u = k.math('ADD', p[0], p[1]); fu = k.math('SUBTRACT', k.math('FRACT', k.math('MULTIPLY', u, 1 / .52)), .5); at = k.attr('v')
    dx = k.math('MULTIPLY', fu, .52); dy = k.math('MULTIPLY', k.math('SUBTRACT', at, .5), .46); r = k.math('SQRT', k.math('ADD', k.math('MULTIPLY', dx, dx), k.math('MULTIPLY', dy, dy))); th = k.math('ARCTAN2', dy, dx)
    pet = k.math('ADD', .115, k.math('MULTIPLY', k.math('ABSOLUTE', k.math('COSINE', k.math('MULTIPLY', th, 5))), .045)); flower = k.ramp(k.math('SUBTRACT', r, pet), .006, -.006); eye = k.ramp(r, .042, .034)
    col = k.mix(k.noise(4, 6), (.010, .055, .19), (.02, .12, .30)); col = k.mix(flower, col, (.72, .64, .46)); col = k.mix(eye, col, (.62, .36, .07))
    edge = k.ramp(k.math('ABSOLUTE', k.math('SUBTRACT', at, .5)), .40, .42); col = k.mix(edge, col, (.60, .37, .09))
    chip = k.ramp(k.noise(2.2, 9, .72), .60, .62); col = k.mix(chip, col, (.42, .28, .165)); col = k.mix(k.math('MULTIPLY', k.noise(1.2, 6), .30), col, (.48, .36, .22))
    n = k.bump(flower, .6, .02); n = k.bump(k.math('MULTIPLY', chip, -1), .6, .015, n); n = k.bump(k.noise(18, 4), .2, .01, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': k.mixv(chip, .22, .9), 'Normal': n}))


def build():
    s = start(); light_groups('day', 'fire')
    sky((-.52, -.52, .68), strength=.85, sun=5.0, size=.010, colour=(1., .86, .66), zenith=(.16, .32, .62), horizon=(.84, .74, .58))
    pale = stone('pale', (.80, .70, .54), (.63, .53, .39), stain=(.24, .17, .11), rough=.82, dust=.25, pits=.45, island=.38, crack=.30, edge=.3)
    way = stone('way', (.58, .47, .33), (.39, .30, .20), scale=.9, dust=.55, island=.5, sandy=-.13, crack=.7)
    trim = stone('trim', (.52, .41, .28), (.35, .27, .18), scale=1.3, dust=.4, pits=.9, island=.5)
    desk = stone('desk', (.66, .55, .40), (.47, .37, .255), scale=1.4, dust=.2, pits=.5, island=.45, crack=.4)
    statue = stone('statue', (.6, .49, .345), (.36, .275, .18), scale=2.4)
    wall = plaster('wall', (.74, .60, .42), (.58, .44, .29)); dune = sand(); black = diorite('diorite'); blue = frieze('frieze')
    timber = stone('timber', (.22, .135, .075), (.10, .06, .035), scale=2, dust=.12, pits=.2, edge=0, crack=.2)
    gold = metal('gold', (.86, .55, .17), (.28, .16, .06), .26, .35); bronze = metal('bronze', (.42, .27, .11), (.09, .13, .10), .38, .6)
    R = rng(8)
    gz = lambda x, y: -.34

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
    lay(3.95, 5.4, -5.6, 5.5, 1.); lay(-5.4, -3.95, -5.6, 5.5, 1.); lay(-3.95, 3.95, 4.72, 5.5, 1.1); lay(-3.95, 3.95, -5.6, -4.72, 1.1)
    lay(-14, 14, -13.5, -8.2, 1.3, -.95)
    blocks('paving', C, S, way, wear=.02, bump=.006, cuts=(6, 6, 3), seed=3, chip=.5); joint_bed(-5.42, 5.42, -5.62, 5.52, dune, z=-.088); joint_bed(-5.5, 5.5, -13.6, -5.6, dune, z=-.905)
    # front steps
    C, S = [], []
    for i in range(6):
        y0 = -5.62 - i * .44; z = -.14 * (i + 1) - .045; w = 5.4; cuts = np.sort(np.concatenate([[-w, w], np.linspace(-w, w, 9)[1:-1] + R.normal(0, .15, 7)]))
        for a, b_ in zip(cuts[:-1], cuts[1:]): C.append(((a + b_) / 2, y0 - .15, z - .1 + R.normal(0, .004))); S.append((b_ - a - .012, .78, .2))
    # dais steps
    for i in range(5):
        y0 = 5.4 + i * .40; z = .17 * (i + 1); w = 2.7; cuts = np.sort(np.concatenate([[-w, w], np.linspace(-w, w, 5)[1:-1] + R.normal(0, .1, 3)]))
        for a, b_ in zip(cuts[:-1], cuts[1:]): C.append(((a + b_) / 2, y0 + .5, z - .1 + R.normal(0, .003))); S.append((b_ - a - .010, 1., .2))
    for x in np.arange(-3.6, 3.7, 1.2):
        for y in np.arange(7.7, 9.9, 1.0): C.append((x, y, .77 + R.normal(0, .004))); S.append((1.185, .985, .2))
    blocks('steps', C, S, way, wear=.022, bump=.006, cuts=(8, 5, 3), seed=6, chip=.5)
    C, S = [], []
    for sx in (-1, 1):
        for k_ in range(3):
            for q in range(2): C.append((sx * (3.05 + q * .82), 7.32, .10 + k_ * .285)); S.append((.80, .3, .275))
    blocks('dais-face', C, S, desk, wear=.02, bump=.006, cuts=(6, 4, 4), seed=61)

    # the two banks of the senate: stone desks in front, a higher row behind, then the wall
    elders = senators(SRC + '/gt')
    papyrus = plain('papyrus', (.66, .54, .34), .85); clay = stone('claytab', (.52, .34, .20), (.38, .23, .13), scale=5, dust=.1, pits=.2, crack=0, edge=0); red = plain('wax', (.32, .03, .02), .45)
    for sx in (-1, 1):
        for x, top, ht, w, sd in ((5.72, .80, .92, .62, 1), (7.55, 1.62, 1.2, .62, 2)):
            C, S = [], []
            for y in np.arange(-4.9, 5.0, .99):  # the front in two courses, then a projecting slab
                C += [(sx * x, y + .5, top - .19 - ht * .25), (sx * (x + .02), y + .1 + .5, top - .19 - ht * .72)]; S += [(w * .84, .975, ht * .46), (w * .92, .975, ht * .5)]
            blocks('desk', C, S, desk, wear=.022, bump=.006, cuts=(5, 7, 5), seed=sd * 7 + sx, chip=.4)
            blocks('top', [(sx * x, -4.4 + i * 1.6 + .5, top - .08) for i in range(6)], (w * 1.14, 1.585, .15), desk, wear=.022, bump=.005, cuts=(6, 10, 3), seed=sd * 9 + sx, chip=.5)
            fl = top - 1.02  # their floor sits low, so the row reads as seated
            mesh('terrace', [(sx * (x + .2), -5, fl + .95 - .5), (sx * (x + 1.8), -5, fl + .95 - .5), (sx * (x + 1.8), 5.4, fl + .95 - .5), (sx * (x + .2), 5.4, fl + .95 - .5)], [(0, 1, 2, 3)], trim)
            for i, y in enumerate(np.arange(-4.2, 5.0, 1.12)):
                if R.random() < .06: continue
                e = elders[int(R.integers(len(elders)))]; t = -sx * math.pi / 2 + R.normal(0, .22) + sx * (.12 if y > 0 else -.02)
                instance(e, (sx * (x + .72 + R.normal(0, .05)), y + R.normal(0, .10), fl - .02 + R.normal(0, .05)), (0, R.normal(0, .03), t), R.uniform(.98, 1.06))
                # what lies on the desk
                o = lathe('scroll', [(.02, 0), (.026, .02), (.026, .40), (.02, .42)], papyrus, 12); o.rotation_euler = (math.pi / 2, 0, R.uniform(-.5, .5)); o.location = (sx * (x - .05), y + .25, top + .022)
                P_ = np.array([(-.17, -.24), (.17, -.24), (.17, .24), (-.17, .24)]); a = R.normal(0, .25); P_ = P_ @ np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
                if R.random() < .75: mesh('sheet', [(sx * (x + .06) + q[0], y - .05 + q[1], top + .004 + .012 * (j % 2)) for j, q in enumerate(P_)], [(0, 1, 2, 3)], papyrus)
                if R.random() < .5: blocks('tablet', [(sx * (x + R.normal(0, .08)), y - .42, top + .025)], (.15, .21, .05), clay, rot=R.uniform(-.6, .6), wear=.02, bump=.003, seed=i)
                if R.random() < .3: q = lathe('cup', [(.02, 0), (.05, .01), (.055, .08), (.05, .11), (.043, .11), (.04, .03)], bronze, 20); q.location = (sx * (x + .12), y + .5, top)
        # end piers
        for x, h, y in ((5.72, 1.02, -5.15), (7.55, 1.85, -5.15), (5.72, 1.02, 5.2), (7.55, 1.85, 5.2)):
            blocks('pier', [(sx * x, y, h / 2 - .1), (sx * x, y, h + .02)], [(.72, .55, h + .1), (.86, .68, .14)], desk, wear=.03, bump=.008, cuts=(6, 6, 7), seed=int(x * 9) + sx)
        # wall behind, with pilasters
        blocks('side-wall', [(sx * 9.45, .2, 1.6)], (.5, 11.4, 4.2), wall, wear=.05, bump=.03, cuts=(5, 60, 24), seed=70 + sx)
        blocks('pilaster', [(sx * 9.15, y, 1.65) for y in np.arange(-5, 5.8, 2.1)], (.24, .55, 4.1), wall, wear=.03, bump=.01, cuts=(4, 6, 20), seed=72 + sx)
        blocks('coping', [(sx * 9.42, y, 3.78) for y in np.arange(-5, 5.9, 1.05)], (.78, 1.03, .16), trim, wear=.03, bump=.008, cuts=(5, 6, 3), seed=74 + sx)
        blocks('merlon', [(sx * 9.45, y, 4.05) for y in np.arange(-5.2, 5.9, .92)], (.42, .5, .42), wall, wear=.04, bump=.012, cuts=(4, 4, 4), seed=76 + sx)

    # the rear wall: three niches with the law stones, a gallery above
    zt = 5.55
    def niche(x, z): return any(abs(x - c) < w and z < h for c, w, h in ((0, 1.18, 4.75), (-3.35, .98, 3.75), (3.35, .98, 3.75)))
    blocks('back', [(sx * x, 9.95, zt / 2 - .1) for sx in (-1, 1) for x in (1.77, 7.5)], [(1.18, .7, zt + .2), (6.35, .7, zt + .2)] * 2, wall, wear=.04, bump=.02, cuts=(14, 5, 24), seed=80)
    blocks('back-top', [(0, 9.95, 5.18), (-3.35, 9.95, 4.70), (3.35, 9.95, 4.70)], [(2.36, .7, .85), (1.98, .7, 1.85), (1.98, .7, 1.85)], wall, wear=.02, bump=.01, cuts=(10, 5, 8), seed=81)
    blocks('back-in', [(0, 10.45, 2.6)], (9.5, .3, 5.5), wall, wear=.02, bump=.02, cuts=(20, 3, 14), seed=82)
    blocks('jambs', [(c + sg * (w + .02), 9.62, h / 2 + .35) for c, w, h in ((0, 1.18, 4.5), (-3.35, .98, 3.5), (3.35, .98, 3.5)) for sg in (-1, 1)], [(.26, .5, h + .1) for h in (4.5, 4.5, 3.5, 3.5, 3.5, 3.5)], desk, wear=.025, bump=.007, cuts=(5, 5, 18), seed=83)
    blocks('lintels', [(0, 9.6, 4.86), (-3.35, 9.6, 3.88), (3.35, 9.6, 3.88)], [(3.0, .6, .32), (2.5, .6, .3), (2.5, .6, .3)], desk, wear=.03, bump=.008, cuts=(14, 5, 4), seed=84)
    def band(x0, x1, y, z0, z1):
        n = 2; mesh('band', [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], blue, attrs={'v': [0, 0, 1, 1]})
    band(-10.6, 10.6, 9.585, 5.06, 5.52)
    for sx in (-1, 1): band(min(sx * 4.75, sx * 10.6), max(sx * 4.75, sx * 10.6), 9.585, 1.35, 1.81)
    blocks('cornice', [(x, 9.86, 5.64) for x in np.arange(-10.5, 10.6, 1.05)], (1.03, .95, .20), trim, wear=.03, bump=.008, cuts=(6, 5, 3), seed=85)
    blocks('balcony', [(x, 9.58, 6.02) for x in np.arange(-10.6, 10.7, .62)], (.40, .20, .58), desk, wear=.03, bump=.008, cuts=(4, 4, 5), seed=86); blocks('rail', [(x, 9.58, 6.36) for x in np.arange(-10.4, 10.6, 1.3)], (1.28, .32, .13), desk, wear=.02, bump=.006, cuts=(7, 4, 3), seed=87)
    mesh('gallery', [(-11, 9.5, 5.72), (11, 9.5, 5.72), (11, 13, 5.72), (-11, 13, 5.72)], [(0, 1, 2, 3)], way)
    for i, x in enumerate([-8.6, -7.5, -6.6, -5.2, -4.3, -3.3, -1.6, 1.4, 2.5, 3.7, 4.6, 6.1, 7.0, 8.3]):
        instance(elders[int(R.integers(len(elders)))], (x + R.normal(0, .1), 10.05 + abs(R.normal(0, .15)), 5.72), (0, 0, R.normal(0, .2) - x * .05), R.uniform(.98, 1.05))
    # flanking towers
    for sx in (-1, 1):
        blocks('tower', [(sx * 10.6, 10.4, 3.6), (sx * 10.6, 10.4, 7.3)], [(2.4, 2.4, 7.4), (2.65, 2.65, .22)], wall, wear=.05, bump=.03, cuts=(12, 12, 30), seed=90 + sx)
        blocks('crown', [(sx * 10.6 + a, 10.4 + b_, 7.65) for a, b_ in ((-1, -1.05), (0, -1.05), (1, -1.05), (-1, 0), (1, 0), (-1, 1.05), (0, 1.05), (1, 1.05))], (.5, .5, .5), wall, wear=.05, bump=.015, cuts=(4, 4, 4), seed=92 + sx)

    # the carved law stones: the reliefs already made for this arena, set in slabs of polished diorite
    old = load(SRC + '/gt/s-sun-court.glb'); bm = bmesh.new(); bm.from_mesh(old.data); names = [m.name for m in old.data.materials]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not names[f.material_index].startswith('law-relief')], context='FACES'); bm.to_mesh(old.data); bm.free(); old.location.y = .0; old.scale.z = .88; old.location.z = 1.2 - 1.4 * .88
    lm = [m for m in old.data.materials if m.name.startswith('law-relief')][0]; pb = [n for n in lm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]; t = lm.node_tree
    for l in list(pb.inputs['Metallic'].links) + list(pb.inputs['Roughness'].links): t.links.remove(l)
    pb.inputs['Metallic'].default_value = 0; pb.inputs['Roughness'].default_value = .36
    if pb.inputs['Base Color'].links:
        so = pb.inputs['Base Color'].links[0].from_socket; g = t.nodes.new('ShaderNodeHueSaturation'); g.inputs['Saturation'].default_value = .3; g.inputs['Value'].default_value = 2.6; t.links.new(so, g.inputs['Color']); t.links.new(g.outputs[0], pb.inputs['Base Color'])
    def slab(cx, w, h, y=9.33):
        a = np.linspace(0, math.pi, 28); pts = [(-w, .9)] + [(-w * math.cos(q), h - w * .62 + w * .62 * math.sin(q)) for q in a] + [(w, .9)]; n = len(pts); V = [(cx + p[0], y - .06, p[1]) for p in pts] + [(cx + p[0], y + .28, p[1]) for p in pts]
        o = mesh('slab', V, [tuple(range(n))[::-1]] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], black); o.location.y = .06
        blocks('foot', [(cx, y + .06, .98)], (w * 2.3, .7, .28), black, wear=.03, bump=.003, cuts=(8, 5, 4), seed=3)
    slab(0, .92, 4.60); slab(-3.35, .74, 3.72); slab(3.35, .74, 3.72)

    # the judge's throne, the seal desk
    blocks('throne', [(0, 8.55, 1.12), (0, 8.55, 1.42), (0, 8.95, 1.75), (-.52, 8.5, 1.55), (.52, 8.5, 1.55), (0, 8.0, .96)], [(1.1, .95, .5), (.95, .82, .12), (1.1, .2, 1.4), (.16, .85, .34), (.16, .85, .34), (.8, .45, .18)], black, wear=.03, bump=.003, cuts=(7, 6, 7), seed=5)
    blocks('cushion', [(0, 8.5, 1.53)], (.78, .7, .13), cloth('cushion', (.34, .03, .03), (.42, .10, .06), trans=0), wear=.06, bump=.008, cuts=(6, 6, 4), seed=5)
    for sx in (-1, 1): o = lathe('finial', [(.0, 0), (.07, .02), (.09, .10), (.05, .17), (.07, .22), (.0, .3)], gold, 24); o.location = (sx * .5, 8.95, 2.44)
    blocks('lectern', [(1.5, 8.0, 1.2), (1.5, 8.0, 1.62)], [(.28, .28, .7), (.72, .5, .08)], bronze, wear=.02, bump=.002, cuts=(4, 4, 6), seed=6); blocks('law', [(1.5, 7.98, 1.69)], (.4, .3, .06), clay, wear=.02, bump=.003, seed=7)
    # carpet from the throne down the steps
    rug = Nodes('rug'); p = rug.sep(rug.P); ax = rug.math('ABSOLUTE', p[0]); col = rug.mix(rug.noise(3, 6), (.25, .022, .02), (.36, .05, .035)); col = rug.mix(rug.math('MULTIPLY', rug.ramp(ax, .52, .54), rug.ramp(ax, .66, .64)), col, (.55, .38, .13))
    dia = rug.math('ADD', rug.math('PINGPONG', p[0], .22), rug.math('PINGPONG', rug.math('ADD', p[1], p[2]), .22)); col = rug.mix(rug.math('MULTIPLY', rug.math('MULTIPLY', rug.ramp(dia, .19, .20), rug.ramp(dia, .25, .24)), rug.ramp(ax, .5, .48)), col, (.06, .07, .15)); col = rug.mix(rug.math('MULTIPLY', rug.noise(1.6, 6), .3), col, (.45, .34, .2))
    rug = rug.finish(rug.principled(**{'Base Color': col, 'Roughness': .95, 'Normal': rug.bump(rug.noise(150, 2), .4, .004)}))
    prof = [(7.75, .885)] + [q for i in (4, 3, 2, 1, 0) for q in ((5.4 + i * .40 + .02, .17 * (i + 1) + .012), (5.4 + i * .40 - .022, .17 * (i + 1) - .02), (5.4 + i * .40 - .03, .17 * i + .03))] + [(4.95, .006)]
    V = [(x, y, z + .004 * math.sin(x * 9 + y * 5)) for y, z in prof for x in np.linspace(-.74, .74, 13)]; F = [(j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i) for j in range(len(prof) - 1) for i in range(12)]; mesh('rug', V, F, rug, smooth=False)

    # winged bulls at the foot of the dais
    lam = load(SRC + '/lamassu2.glb'); src = lam.data.materials[0]; lam.data.materials.clear(); lam.data.materials.append(statue_from(src, statue)); lo = min(v[2] for v in lam.bound_box)
    for sx in (-1, 1):
        instance(lam, (sx * 4.55, 7.15, 1.0 - lo * 1.5), (0, 0, math.radians(-90 - 30 * sx)), (1.5, 1.5 * -sx, 1.5))
        blocks('plinth', [(sx * 4.55, 7.15, .04), (sx * 4.55, 7.15, .5), (sx * 4.55, 7.15, .93)], [(1.6, 2.5, .3), (1.35, 2.25, .74), (1.55, 2.45, .16)], desk, wear=.03, bump=.008, cuts=(8, 10, 5), seed=40 + sx)
    lam.location = (0, 0, -900)

    # fire bowls either side of the throne
    coal = glow('coal', (1, .22, .03), 7)
    for sx in (-1, 1):
        px, py, g = sx * 2.35, 7.95, .87
        blocks('stand', [(px, py, g + .3)], (.62, .62, .62), black, wear=.03, bump=.003, cuts=(5, 5, 5), seed=3); o = lathe('bowl', [(.02, .62), (.14, .63), (.22, .70), (.44, .86), (.47, .95), (.43, .95), (.38, .87), (.02, .80)], bronze, 48); o.location = (px, py, g)
        rubble('coals', 40, lambda R: (px + R.normal(0, .15), py + R.normal(0, .15)), coal, (.05, .13), 3, lambda x, y: g + .84); lamp((px, py, g + 1.35), 60, radius=.16)

    # awnings: heavy cloth on timber poles
    crimson, cream = cloth('crimson', (.36, .030, .028), (.42, .10, .07), trans=.35), cloth('cream', (.66, .56, .40), (.56, .44, .28), trans=.4)
    pole = lambda a, b_: tube('pole', [a, tuple((np.array(a) + np.array(b_)) / 2 + .01), b_], [.055, .05, .045], timber, 10, 0)
    for sx, m1, m2 in ((-1, crimson, cream), (1, cream, crimson)):
        awning('sail', [(sx * 9.3, 2.1, 5.0), (sx * 6.35, 2.3, 4.25), (sx * 6.35, 6.2, 4.35), (sx * 9.3, 6.4, 5.1)], m1, .5, 3 + sx)
        awning('sail2', [(sx * 9.4, -5.4, 4.9), (sx * 8.0, -5.2, 4.45), (sx * 8.0, -1.6, 4.5), (sx * 9.4, -1.4, 4.95)], m2, .3, 7 + sx)
        for x, y, z, b0 in ((6.35, 2.3, 4.3, .0), (6.35, 6.2, 4.4, .0), (8.0, -5.2, 4.5, .4), (8.0, -1.6, 4.55, .4)): pole((sx * (x + .02), y, b0), (sx * x, y, z))
    # standards beside the gallery
    flag = banner_mat('flag')
    for sx in (-1, 1):
        banner('banner', sx * 6.17 - .55, sx * 6.17 + .55, 9.55, 2.15, 5.0, flag, 11 + sx); tube('rod', [(sx * 5.5, 9.48, 5.02), (sx * 6.2, 9.48, 5.02), (sx * 6.85, 9.48, 5.02)], .035, gold, 10)

    # beyond the walls: palms, roofs and haze
    def ground(x, y): return -1. + .10 * fbm(x * .3, y * .3, octaves=4, seed=2) + 1.1 * np.clip((np.abs(x) - 14) / 10, 0, 1) * np.abs(value_noise(x * .1, y * .1, seed=5))
    terrain('ground', -60, 60, -26, 70, 420, 340, ground, dune); terrain('plain', -700, 700, 60, 1300, 40, 30, lambda x, y: x * 0 - .6, dune)
    tree = palm_kit(3)
    for i, (x, y, h, l) in enumerate([(12.6, 6.2, 7.2, (.6, .2)), (14.1, 3.2, 6.4, (1., -.2)), (12.2, .2, 6.0, (.5, .1)), (13.5, -4, 5.6, (.7, 0)), (-12.5, 5.5, 6.9, (-.5, .2)), (-14.3, 2.0, 6.2, (-.9, 0)), (-12.3, -2.2, 5.9, (-.4, -.2)), (13.6, 14.5, 8.6, (.4, 0)), (-13.8, 15.5, 8.4, (-.4, 0)), (8.4, 15.5, 8.2, (.3, .3)), (-7.4, 16, 8.4, (-.3, .3)), (3.2, 18, 8.0, (0, .3)), (16, 21, 7.5, (0, 0)), (-17, 24, 7.5, (0, 0)), (-2.8, 25, 8, (.3, 0))]): tree((x, y, -1.05), h, l, 1.05 + .1 * (i % 3), i * 1.3, i)
    far = plaster('far', (.66, .52, .36), (.52, .39, .25), sandy=-1); dark = plain('windows', (.05, .035, .025)); C, S, D, DS = [], [], [], []
    for i in range(300):
        y = R.uniform(19, 110); x = R.uniform(-1.1, 1.1) * (y + 16); h = R.uniform(1.8, 4.6); w, d = R.uniform(2.6, 6.5, 2); C.append((x, y, h / 2 - 1)); S.append((w, d, h))
        if R.random() < .5: C.append((x + R.uniform(-.8, .8), y + .5, h - .4)); S.append((w * .45, d * .5, 1.4))
        for q in range(int(w)): D.append((x - w / 2 + .8 + q, y - d / 2 - .01, h * R.uniform(.5, .75) - 1)); DS.append((.28, .1, .42))
    blocks('city', C, S, far, wear=.05, bump=.03, cuts=(5, 5, 4), seed=12); blocks('holes', D, DS, dark, wear=.01, bump=0, cuts=(1, 1, 1))
    rubble('grit', 160, lambda R: (R.choice((-1, 1)) * R.uniform(3, 13), -R.uniform(8.4, 13)), trim, (.02, .12), 5, lambda x, y: -.87)
    # jars by the dais
    pot = stone('pot', (.55, .30, .17), (.36, .18, .10), scale=3, dust=.25, pits=.2, island=0, crack=.1, edge=.1)
    for i, (x, y, s_) in enumerate([(-6.3, 8.6, 1.15), (-7.0, 8.8, .9), (-6.75, 8.1, .7), (6.4, 8.7, 1.), (7.1, 8.5, 1.15), (6.0, 8.2, .65)]):
        j = lathe('jar', [(.05, 0), (.17, .04), (.30, .28), (.33, .52), (.25, .78), (.12, .90), (.11, .98), (.16, 1.04), (.13, 1.04), (.09, .95), (.02, .8)], pot, 44, .05, i); j.scale = (s_,) * 3; j.location = (x, y, -.06); j.rotation_euler = (0, 0, i)
    mesh('rear-floor', [(-10, 5.4, -.06), (10, 5.4, -.06), (10, 9.8, -.06), (-10, 9.8, -.06)], [(0, 1, 2, 3)], way)
    return s


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('sun-court', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
