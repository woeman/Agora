"""Saga II, the Drowned Shrine: a flooded sanctuary, cold light from above, lamps in the arcades and a full gallery.
python3 shrine.py <desk|phone> <height> <samples> <out.exr> [crop]"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
SRC = os.environ.get('SAGA_SRC', '/home/user/w')


def wetstone(name, light, dark, moss=.6, tide=.55, scale=1., rough=.55, island=.45):
    """Limestone that has stood in water for centuries: dark and shining below the tide line, green where it stays damp."""
    k = Nodes(name); P = k.P; p = k.sep(P); z = p[2]; up = k.sep(k.geo.outputs['Normal'])[2]
    a = k.noise(1.1 * scale, 7, .6); b = k.noise(7 * scale, 9, .68, distort=.08); c = k.noise(34 * scale, 5, .7)
    col = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', a, .55), k.math('MULTIPLY', b, .45)), .32, .68), dark, light); isl = k.geo.outputs['Random Per Island']
    col = k.mix(island, col, k.mix(isl, tuple(x * .6 for x in dark), tuple(x * 1.15 for x in light)))
    st = k.ramp(k.noise(2.0 * scale, 7, .65, stretch=(1, 1, .16)), .48, .76); col = k.mix(k.math('MULTIPLY', st, .7), col, (.035, .045, .038))
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .25; near = ao.outputs['AO']; col = k.mix(k.ramp(near, .85, .25, 0, .75), col, (.018, .024, .020))
    pit = k.ramp(k.voronoi(16 * scale), .02, .2); pith = k.mix(k.ramp(k.noise(3 * scale, 4), .45, .62), (1, 1, 1), pit); cr = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.9 * scale, 3), .5, .6), .6), (1, 1, 1), k.ramp(k.voronoi(1.35 * scale, 'DISTANCE_TO_EDGE', vec=k.warp(P, 2.5, .35)), .0, .016))
    col = k.mix(1, col, k.mix(.75, (1, 1, 1), cr), 'MULTIPLY')
    g = k.math('MULTIPLY', k.ramp(k.math('ADD', k.noise(1.3, 9, .7), k.math('ADD', k.math('MULTIPLY', up, .14), k.ramp(near, .9, .3, 0, .12))), .54, .66), moss)
    green = k.mix(k.noise(11, 5), (.018, .040, .010), (.075, .115, .030)); col = k.mix(g, col, green)
    lim = k.math('ADD', tide, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.9, 5), .5), .45)); wet = k.ramp(k.math('SUBTRACT', z, lim), .10, -.10)
    slime = k.math('MULTIPLY', k.ramp(k.math('ABSOLUTE', k.math('SUBTRACT', k.math('SUBTRACT', z, lim), -.05)), .16, .02), .6); col = k.mix(k.math('MULTIPLY', wet, .55), col, k.mix(.4, col, (.010, .020, .020))); col = k.mix(slime, col, (.030, .055, .022))
    r = k.math('ADD', k.math('SUBTRACT', rough, k.math('MULTIPLY', wet, .30)), k.math('ADD', k.math('MULTIPLY', g, .35), k.math('MULTIPLY', k.math('SUBTRACT', c, .5), .3)), clamp=True)
    n = k.bump(a, .30, .10); n = k.bump(b, .6, .035, n); n = k.bump(pith, .5, .02, n); n = k.bump(cr, .8, .02, n); n = k.bump(k.math('MULTIPLY', g, k.noise(60, 4, .7)), .8, .03, n); n = k.bump(c, .5, .009, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .45, 'Normal': n}))


def build():
    s = start(); light_groups('day', 'fire'); s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 3
    sky((0, 0, 1), strength=1.05, sun=0, zenith=(.20, .46, .52), horizon=(.10, .22, .26), power=.8)
    def shaft(at, to, power, angle, blend, colour, size=.4, ripple=0.):
        l = bpy.data.lights.new('shaft', 'SPOT'); l.energy = power; l.spot_size = angle; l.spot_blend = blend; l.color = colour; l.shadow_soft_size = size
        o = bpy.data.objects.new('shaft', l); s.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.lightgroup = 'day'
        if ripple:  # light come through moving water: a net of bright lines
            l.use_nodes = True; t = l.node_tree; em = [n for n in t.nodes if n.type == 'EMISSION'][0]; tc = t.nodes.new('ShaderNodeTexCoord'); no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 26; mx = t.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = (.05,) * 3
            t.links.new(tc.outputs['Normal'], no.inputs['Vector']); t.links.new(no.outputs[1], mx.inputs[0]); t.links.new(tc.outputs['Normal'], mx.inputs[2]); vo = t.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = ripple; t.links.new(mx.outputs[0], vo.inputs['Vector'])
            mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 0; mr.inputs[2].default_value = .16; mr.inputs[3].default_value = 2.6; mr.inputs[4].default_value = .55; t.links.new(vo.outputs['Distance'], mr.inputs[0]); t.links.new(mr.outputs[0], em.inputs['Strength'])
    shaft((-9, -6, 27), (0, .3, 0), 36000, .47, .85, (.74, .95, .95), .4, 60); shaft((7, 32, 22), (0, 13, 0), 42000, .55, .8, (.55, .92, .95), .6); shaft((10, 2, 24), (-6, 3, 3), 16000, .40, .8, (.60, .90, .95), .4, 50)

    pale = wetstone('pale', (.50, .54, .48), (.34, .38, .33), moss=.10, tide=-.4, rough=.42, island=.35)
    way = wetstone('way', (.38, .39, .33), (.20, .22, .18), moss=.45, tide=.2, rough=.5)
    trim = wetstone('trim', (.36, .37, .31), (.21, .22, .18), moss=.35, tide=.02, rough=.5, scale=1.3)
    wall = wetstone('wall', (.46, .46, .38), (.25, .26, .21), moss=.75, tide=.75); carved = wetstone('carved', (.56, .54, .44), (.34, .335, .27), moss=.45, tide=.65, scale=1.4)
    bed = stone('bed', (.14, .16, .12), (.05, .065, .05), dust=0, pits=.3, island=.6, edge=0); bronze = metal('bronze', (.40, .26, .11), (.05, .13, .10), .36, .8); black = plain('basalt', (.03, .034, .036), .3)
    R = rng(21)

    court_floor(pale, trim)
    # the drowned pavement under a hand's depth of water
    C, S, A = [], [], []
    for x in np.arange(-12.5, 12.6, 1.12):
        for y in np.arange(-15, 26, 1.02):
            if abs(x) < 4.3 and abs(y) < 5.0: continue
            C.append((x + (int(y * 2) % 2) * .5 + R.normal(0, .03), y + R.normal(0, .03), -.42 + R.normal(0, .035) - .16 * (R.random() < .12))); S.append((1.07 * R.uniform(.8, 1.0), .98 * R.uniform(.85, 1.), .24)); A.append(R.normal(0, .035))
    blocks('sunk-floor', C, S, way, rot=A, wear=.035, bump=.012, cuts=(5, 5, 3), seed=3, chip=.6)
    mesh('bed', [(-60, -40, -.55), (60, -40, -.55), (60, 90, -.55), (-60, 90, -.55)], [(0, 1, 2, 3)], bed)
    mesh('water', [(-60, -40, -.075), (60, -40, -.075), (60, 90, -.075), (-60, 90, -.075)], [(0, 1, 2, 3)], water('pool', (.36, .70, .66), rough=.09, wave=.55, scale=2.2, depth=1.0), index=1)
    # stepping blocks and drowned steps before the court
    C, S = [], []
    for i in range(4):
        y0 = -5.35 - i * .55; z = .0 - .13 * (i + 1) + .06; w = 3.4 + .25 * i; cu = np.sort(np.concatenate([[-w, w], np.linspace(-w, w, 6)[1:-1] + R.normal(0, .15, 4)]))
        for a, b_ in zip(cu[:-1], cu[1:]): C.append(((a + b_) / 2, y0, z - .1 + R.normal(0, .012))); S.append((b_ - a - .02, .62, .22))
    blocks('front', C, S, way, wear=.035, bump=.010, cuts=(8, 5, 3), seed=6, chip=.7)
    blocks('margin', [(sx * 4.32, y, -.13) for sx in (-1, 1) for y in np.arange(-4.6, 5., .92)] + [(x, sy * 4.98, -.13) for sy in (-1, 1) for x in np.arange(-4.1, 4.2, .91)], [(.78, .90, .2)] * 22 + [(.89, .58, .2)] * 20, way, wear=.03, bump=.010, cuts=(5, 5, 3), seed=16, chip=.6)

    # both arcades, the tiers above them, and their crowd
    elders = senators(SRC + '/gt'); lamps = []; ys = (-4.75, -1.55, 1.65, 4.85); ow, sp = 1.12, 1.95
    # chosen seats: a spectator at (x, y), feet hidden behind the row in front
    def sit(x, y, z, turn): instance(elders[int(R.integers(len(elders)))], (x + R.normal(0, .05), y + R.normal(0, .08), z + R.normal(0, .06)), (0, R.normal(0, .04), turn + R.normal(0, .20)), R.uniform(.92, 1.0))
    def balustrade(pts, frame_y, name, sd):
        """pts: positions along the rail; frame_y True when the rail runs along y."""
        prof = [(.09, 0), (.10, .04), (.055, .08), (.085, .20), (.075, .27), (.04, .37), (.075, .41), (.085, .46)]; o = lathe(name, prof, carved, 16); o.location = (0, 0, -700)
        for p in pts: instance(o, p, (0, 0, R.uniform(0, 6)), 1.)
    for sx in (-1, 1):
        # piers, arches and the wall over them
        for i, y in enumerate((-6.35, -3.15, .05, 3.25, 6.45)):
            for k in range(6): blocks('pier', [(sx * 6.45, y, -.25 + k * .38)], (.92 + .10 * (k == 0), .96, .37), carved, wear=.03, bump=.010, cuts=(5, 5, 4), seed=200 + i * 7 + k + sx, chip=.6)
            blocks('capital', [(sx * 6.42, y, 1.99), (sx * 6.42, y, 2.14)], [(1.04, 1.10, .13), (1.14, 1.20, .14)], carved, wear=.03, bump=.008, cuts=(6, 6, 3), seed=230 + i + sx)
            blocks('shaft', [(sx * 5.98, y, 3.0)], (.22, .42, 1.65), carved, wear=.04, bump=.010, cuts=(4, 5, 10), seed=240 + i + sx)
        for i, y in enumerate(ys):
            arch_ring('arch', sx * 6.42, y, 2.18, ow + .02, 0, math.pi, carved, (.32, .98, .36), 'y', seed=300 + i + 9 * sx, n=13)
            inner = lambda u: 0
            brick = []
            for zz in np.arange(2.30, 3.95, .27):
                for yy in np.arange(y - 1.6, y + 1.6, .53):
                    yc = yy + .26 + (.26 if int(round((zz - 2.3) / .27)) % 2 else 0)
                    if yc > y + 1.62 or (yc - y) ** 2 + (zz - 2.18) ** 2 < (ow + .32) ** 2: continue
                    brick.append((sx * (6.45 + R.normal(0, .01)), yc, zz))
            blocks('spandrel', brick, (.80, .515, .26), wall, wear=.025, bump=.010, cuts=(4, 4, 3), seed=320 + i + sx, chip=.6)
            # lamp
            x, z = sx * 6.02, 1.42; lamps.append((x, y, z)); tube('chain', [(sx * 6.4, y, 2.95), (sx * 6.1, y, 2.6), (x, y, z + .24)], .013, bronze, 6)
            lathe('cap', [(.02, .30), (.06, .24), (.17, .17), (.18, .14), (.02, .15)], bronze, 24).location = (x, y, z); lathe('base', [(.02, -.16), (.13, -.15), (.14, -.11), (.02, -.10)], bronze, 24).location = (x, y, z)
            for q in range(6): a = q * 1.047; tube('bar', [(x + .13 * math.cos(a), y + .13 * math.sin(a), z - .13), (x + .145 * math.cos(a), y + .145 * math.sin(a), z), (x + .13 * math.cos(a), y + .13 * math.sin(a), z + .15)], .009, bronze, 5)
        blocks('cornice', [(sx * 6.36, y, 4.02) for y in np.arange(-6.6, 6.9, .94)], (1.24, .925, .20), carved, wear=.035, bump=.010, cuts=(6, 6, 3), seed=350 + sx, chip=.6)
        balustrade([(sx * 5.92, y, 4.12) for y in np.arange(-6.5, 6.8, .335)], True, 'baluster', 1)
        blocks('rail', [(sx * 5.92, y, 4.65) for y in np.arange(-6.3, 6.9, 1.32)], (.30, 1.31, .14), carved, wear=.025, bump=.008, cuts=(4, 8, 3), seed=355 + sx, chip=.5)
        blocks('newel', [(sx * 5.92, y, 4.45) for y in np.arange(-6.9, 7.1, 2.75)], (.36, .36, .74), carved, wear=.03, bump=.008, cuts=(4, 4, 5), seed=357 + sx)
        for t in range(3):
            x, z = 6.55 + t * .95, 4.12 + t * .48
            blocks('tier', [(sx * (x + .62), y, z - .55 + .38) for y in np.arange(-6.4, 6.9, 1.05)], (1.02, 1.04, 1.1), wall, wear=.03, bump=.010, cuts=(5, 6, 5), seed=360 + t + sx, chip=.5)
            for y in np.arange(-6.2, 6.6, .74):
                if R.random() < .07: continue
                sit(sx * (x - .02 + .1), y + .2 * (t % 2), z - .62 + .12, -sx * math.pi / 2 + sx * .15)
        # the wall behind them, with slit windows of cold light
        blocks('high-wall', [(sx * 9.75, y, z) for z in np.arange(3.2, 8.2, .52) for y in np.arange(-7, 8, 1.15) if not (6.2 < z < 7.4 and abs(((y + 1.0) % 2.3) - .9) < .3)], (.7, 1.135, .51), wall, wear=.035, bump=.014, cuts=(4, 5, 4), seed=370 + sx, chip=.6)
        # behind the arches: a dim aisle
        blocks('aisle', [(sx * 9.2, y, z) for z in np.arange(-.2, 3.8, .52) for y in np.arange(-7, 8, 1.15)], (.6, 1.135, .51), wall, wear=.035, bump=.014, cuts=(3, 5, 4), seed=374 + sx)
    # the altar: steps out of the water, and the cracked tomb
    C, S = [], []
    for i in range(5):
        y0 = 5.45 + i * .42; z = .16 * (i + 1); w = 2.55; cu = np.sort(np.concatenate([[-w, w], np.linspace(-w, w, 5)[1:-1] + R.normal(0, .1, 3)]))
        for a, b_ in zip(cu[:-1], cu[1:]): C.append(((a + b_) / 2, y0 + .5, z - .12 + R.normal(0, .006))); S.append((b_ - a - .012, 1., .24))
    for x in np.arange(-2.7, 2.8, 1.08):
        for y in (7.85, 8.75): C.append((x, y, .70 + R.normal(0, .006))); S.append((1.065, .89, .24))
    blocks('steps', C, S, carved, wear=.03, bump=.009, cuts=(8, 5, 3), seed=6, chip=.7); blocks('dais', [(sx * 2.95, y, z) for sx in (-1, 1) for y in (7.7, 8.6) for z in (-.1, .28, .62)], (.62, .88, .37), wall, wear=.03, bump=.010, cuts=(5, 5, 4), seed=62, chip=.6)
    tomb = wetstone('tomb', (.62, .60, .50), (.40, .39, .32), moss=.25, tide=-1, scale=1.6)
    blocks('tomb', [(-.98, 8.35, 1.20), (.96, 8.33, 1.19)], [(1.86, 1.0, .78), (1.90, 1.0, .77)], tomb, wear=.05, bump=.016, cuts=(12, 7, 7), seed=63, chip=0); o = blocks('lid', [(-1.0, 8.33, 1.70), (.98, 8.40, 1.67)], [(1.98, 1.16, .24), (2.0, 1.16, .24)], tomb, rot=[.015, -.05], wear=.05, bump=.018, cuts=(12, 8, 4), seed=64, chip=0)
    blocks('panel', [(x, 7.83, 1.20) for x in (-1.5, -.5, .5, 1.5)], (.74, .06, .52), carved, wear=.025, bump=.012, cuts=(9, 3, 8), seed=65); rubble('chips', 40, lambda R: (R.normal(0, .5), 7.75 - abs(R.normal(0, .5))), tomb, (.03, .16), 4, lambda x, y: .82 if y > 7.3 else .4)
    # the box behind the altar: three arches, a rail, tiers and people
    for i, x in enumerate((-3.9, -1.3, 1.3, 3.9)):
        blocks('box-pier', [(x, 9.75, z) for z in np.arange(-.1, 2.1, .37)], (.62, .72, .36), carved, wear=.03, bump=.010, cuts=(4, 5, 4), seed=400 + i, chip=.6); blocks('box-cap', [(x, 9.7, 2.12)], (.84, .9, .16), carved, wear=.03, bump=.008, cuts=(5, 5, 3), seed=404 + i)
    for i, x in enumerate((-2.6, 0, 2.6)): arch_ring('box-arch', x, 9.72, 2.18, 1.12, 0, math.pi, carved, (.30, .80, .32), 'x', seed=410 + i, n=13)
    CC = [(x, 9.75, z) for z in np.arange(2.3, 3.6, .27) for x in np.arange(-4.7, 4.8, .56) if all((x - c) ** 2 + (z - 2.18) ** 2 > 1.36 ** 2 for c in (-2.6, 0, 2.6))]; blocks('box-wall', CC, (.545, .62, .26), wall, wear=.025, bump=.010, cuts=(4, 4, 3), seed=420, chip=.6)
    blocks('box-cornice', [(x, 9.62, 3.66) for x in np.arange(-4.6, 4.7, .92)], (.90, 1.0, .18), carved, wear=.03, bump=.009, cuts=(6, 5, 3), seed=421, chip=.6); balustrade([(x, 9.28, 3.75) for x in np.arange(-4.8, 4.9, .31)], False, 'box-baluster', 2); blocks('box-rail', [(x, 9.28, 4.28) for x in np.arange(-4.4, 4.5, 1.26)], (1.25, .28, .14), carved, wear=.025, bump=.008, cuts=(8, 4, 3), seed=422, chip=.5)
    for t in range(3):
        y, z = 9.85 + t * .92, 3.72 + t * .52; blocks('box-tier', [(x, y + .72, z - .20) for x in np.arange(-4.7, 4.8, 1.05)], (1.04, 1.0, 1.1), wall, wear=.03, bump=.010, cuts=(6, 5, 5), seed=430 + t)
        for x in np.arange(-4.6, 4.7, .70):
            if R.random() > .05: sit(x + .2 * (t % 2), y + .08, z - .52, -x * .045)
    # winged bulls half drowned either side
    lam = load(SRC + '/lamassu2.glb'); src = lam.data.materials[0]; m = statue_from(src, None); t = m.node_tree; pb = [n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    so = pb.inputs['Base Color'].links[0].from_socket; g = t.nodes.new('ShaderNodeMix'); g.data_type = 'RGBA'; g.blend_type = 'MULTIPLY'; g.inputs[0].default_value = 1; q = [i for i in g.inputs if i.type == 'RGBA']; t.links.new(so, q[0]); q[1].default_value = (.72, .84, .74, 1); t.links.new([o for o in g.outputs if o.type == 'RGBA'][0], pb.inputs['Base Color']); pb.inputs['Roughness'].default_value = .55
    lam.data.materials.clear(); lam.data.materials.append(m); lo = min(v[2] for v in lam.bound_box); lam.location = (0, 0, -900)
    for sx in (-1, 1):
        instance(lam, (sx * 4.45, 7.0, .92 - lo * 1.62), (0, 0, math.radians(-90 - 30 * sx)), (1.62, 1.62 * -sx, 1.62)); blocks('plinth', [(sx * 4.45, 7.0, -.02), (sx * 4.45, 7.0, .43), (sx * 4.45, 7.0, .85)], [(1.65, 2.5, .34), (1.38, 2.25, .70), (1.6, 2.45, .16)], carved, wear=.035, bump=.010, cuts=(8, 10, 5), seed=440 + sx, chip=.6)
    # the great arch, and the drowned nave beyond it
    arch_ring('great', 0, 13.6, 3.9, 6.6, -.05, math.pi + .05, carved, (.62, 1.1, .8), 'x', seed=7); arch_ring('great2', 0, 14.1, 3.9, 7.4, -.05, math.pi + .05, wall, (.62, .9, .8), 'x', seed=8)
    for sx in (-1, 1): blocks('great-pier', [(sx * 6.9, 13.8, z) for z in np.arange(-.2, 4.1, .55)], (1.7, 1.5, .54), wall, wear=.05, bump=.015, cuts=(6, 6, 5), seed=450 + sx, chip=.6); blocks('great-wall', [(sx * x, 14.0, z) for x in np.arange(8.4, 13, 1.2) for z in np.arange(-.2, 11, .55)], (1.185, 1.1, .54), wall, wear=.04, bump=.015, cuts=(5, 5, 4), seed=452 + sx, chip=.6)
    for j, y in enumerate((19, 25, 32, 40)):
        for sx in (-1, 1):
            for x in (3.2, 7.0):
                h = 5.6 + R.normal(0, .5) - (2.4 if R.random() < .25 else 0); o = lathe('column', [(.72, -.5), (.70, .1), (.55, .25), (.52, 2.5), (.48, h - .5), (.60, h - .2), (.70, h)], wall, 28, .03, j + int(x)); o.location = (sx * x, y, 0)
        for x in (-5.1, 0, 5.1): arch_ring('nave', x, y, 5.6, 1.75 if x else 3.0, .02, math.pi - .02, carved, (.5, .8, .5), 'x', seed=460 + j * 3 + int(x))
    # fallen blocks lying in the water, weed trailing from the stone
    rubble('fallen', 46, lambda R: (R.choice((-1, 1)) * R.uniform(4.9, 5.7) if R.random() < .5 else R.uniform(-9, 9), R.uniform(-5, 8) if R.random() < .5 else -R.uniform(6.5, 12)), wall, (.12, .62), 5, lambda x, y: -.40)
    weed = Nodes('weed'); wc = weed.mix(weed.geo.outputs['Random Per Island'], (.020, .050, .012), (.085, .135, .035)); weed = weed.finish(weed.principled(**{'Base Color': wc, 'Roughness': .5}))
    V, F = [], []
    def strand(x, y, z, L, dx, dy):
        n = max(4, int(L / .07)); px, py, pz = x, y, z
        for q in range(n):
            pz -= L / n; px += R.normal(0, .010) + dx * .02 * math.exp(-q * .5); py += R.normal(0, .010) + dy * .02 * math.exp(-q * .5)
            for _ in range(2):
                a = R.uniform(0, 6.28); r = R.uniform(.022, .05); u = np.array([math.cos(a) * r, math.sin(a) * r, -r * R.uniform(.3, 1.1)]); w = np.array([-math.sin(a) * r * .5, math.cos(a) * r * .5, 0]); c = np.array([px, py, pz]); v = len(V); V.extend([c, c + u * .5 + w, c + u, c + u * .5 - w]); F.append((v, v + 1, v + 2, v + 3))
    for sx in (-1, 1):
        for cl in range(16):
            y0 = R.uniform(-6.6, 6.8); 
            for _ in range(int(R.uniform(6, 22))): strand(sx * 5.72, y0 + R.normal(0, .22), 3.95, abs(R.normal(.3, .45)) + .1, -sx, 0)
    for cl in range(11):
        x0 = R.uniform(-4.8, 4.8)
        for _ in range(int(R.uniform(5, 18))): strand(x0 + R.normal(0, .2), 9.10, 3.6, abs(R.normal(.25, .35)) + .1, 0, -1)
    mesh('weed', V, F, weed, index=0)
    # lamps
    glass = glow('lamp', (1., .52, .16), 26); lamps += [(-2.75, 5.35, 1.0), (2.75, 5.35, 1.0)]
    for i, (x, y, z) in enumerate(lamps):
        lathe('flame-glass', [(.0, -.09), (.055, -.06), (.06, 0), (.0, .11)], glass, 16).location = (x, y, z); lamp((x * .985, y - .02, z), 95, (1., .60, .27), .07)
        if i >= 8:
            blocks('lamp-post', [(x, y, .36)], (.24, .24, 1.0), carved, wear=.03, bump=.008, cuts=(4, 4, 6), seed=500 + i); lathe('cap', [(.02, .30), (.06, .24), (.17, .17), (.18, .14), (.02, .15)], bronze, 24).location = (x, y, z)
            for q in range(6): a = q * 1.047; tube('bar', [(x + .13 * math.cos(a), y + .13 * math.sin(a), z - .13), (x + .145 * math.cos(a), y + .145 * math.sin(a), z), (x + .13 * math.cos(a), y + .13 * math.sin(a), z + .15)], .009, bronze, 5)
    # small lights along the rails, for the crowd's faces
    for sx in (-1, 1):
        for y in (-6.9, -4.15, -1.4, 1.35, 4.1, 6.85): lathe('rail-lamp', [(.0, .0), (.05, .02), (.055, .08), (.0, .16)], glass, 14).location = (sx * 5.92, y, 4.84); lamp((sx * 6.0, y, 5.05), 34, (1., .62, .30), .06)
    for x in (-4.85, -1.62, 1.62, 4.85): lathe('rail-lamp', [(.0, .0), (.05, .02), (.055, .08), (.0, .16)], glass, 14).location = (x, 9.28, 4.36); lamp((x, 9.3, 4.6), 34, (1., .62, .30), .06)
    return s


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('drowned-shrine', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
