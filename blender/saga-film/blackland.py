"""The Black Land: Elephantine at Aswan, first gold light on the Nile. python3 blackland.py <desk|phone> <height> <samples> <out.exr> [crop]

A field of drying silt on a terrace of mud brick and sandstone. Left, a stair nilometer cut in the granite; right, young barley
and a small sandstone kiosk; behind, the river, its polished boulders, reed boats and the desert cliff of the west bank.
"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
from scipy.spatial import cKDTree

SUN = (.80, -.40, .47)      # towards the sun: low, from the front right. The arena's module must use the same
NILE = -1.75                # the river's level; the field is 0
ONE = lambda f: (lambda x, y: float(f(np.array([x * 1.]), np.array([y * 1.]))[0]))


# ------------------------------------------------------------------ materials
def silt(name, dark=(.056, .043, .033), dry=(.195, .152, .112), field=False):
    """Nile mud: near black where it is damp, grey brown where it has dried and lifted."""
    k = Nodes(name); a = k.noise(.8, 7, .62); b = k.noise(9, 8, .68); c = k.noise(60, 5, .72)
    f = k.math('ADD', k.math('MULTIPLY', a, .62), k.math('MULTIPLY', b, .38))
    d = k.ramp(f, .36, .66)
    if not field:
        d = k.math('ADD', k.math('MULTIPLY', d, .62), k.math('MULTIPLY', k.attr('tint'), .30)); d = k.math('ADD', d, k.math('MULTIPLY', k.attr('ridge'), .55), clamp=True)
    col = k.mix(d, dark, dry); col = k.mix(k.math('MULTIPLY', k.ramp(c, .48, .72), .42), col, tuple(min(1, x * 1.35) for x in dry)); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(34, 4), .56, .70), .45), col, dark)
    if not field: col = k.mix(k.math('MULTIPLY', k.attr('crack'), .93), col, (.012, .009, .007))
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .06; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .55), col, (.018, .013, .010))
    n = k.bump(b, .45, .03); n = k.bump(k.noise(26, 6, .7), .5, .012, n); n = k.bump(k.noise(130, 3, .75), .45, .004, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': k.ramp(d, .1, .6, .62, .95), 'Specular IOR Level': .28, 'Normal': n}))


def granite(name, polish=1., cut=False):
    """Aswan granite: rose and grey crystals under a dark, river-polished skin; a pale line where the flood stands."""
    k = Nodes(name); P = k.P; z = k.sep(P)[2]
    cr = k.voronoi(46, out='Color', vec=k.warp(P, 30, .02)); g = k.sep(cr)[0]
    rock = k.mix(k.ramp(g, .25, .55), (.205, .145, .118), (.36, .255, .205)); rock = k.mix(k.ramp(g, .80, .82), rock, (.055, .05, .05)); rock = k.mix(k.ramp(k.sep(cr)[1], .84, .86), rock, (.44, .385, .33))
    rock = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.7, 6), .35, .7), .5), rock, (.20, .155, .13))
    big = k.noise(.55, 6, .58); fine = k.noise(5, 8, .66)
    skin = k.ramp(k.math('ADD', k.math('MULTIPLY', big, .7), k.math('MULTIPLY', fine, .3)), .60 if cut else .36, .76 if cut else .52)
    if cut: skin = k.math('MULTIPLY', skin, .55)
    else: skin = k.math('SUBTRACT', 1, k.math('MULTIPLY', k.math('SUBTRACT', 1, skin), .62))
    col = k.mix(k.math('MULTIPLY', skin, .90), rock, k.mix(k.noise(2.4, 6), (.036, .032, .031), (.098, .084, .076)))
    if cut: col = k.mix(.55, col, k.mix(k.geo.outputs['Random Per Island'], (.45, .42, .40), (1.0, .97, .93)), 'MULTIPLY')
    if cut: ed = k.ramp(k.noise(4, 5, .65), .30, .62, .35, 1.); col = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', k.attr('grime'), ed), .85), col, (.040, .030, .022)); col = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', k.attr('lip'), ed), .55), col, (.46, .37, .30))
    # rain streaks and lichen-grey bloom
    st = k.ramp(k.noise(2.6, 6, .62, stretch=(1, 1, .16)), .52, .76); col = k.mix(k.math('MULTIPLY', st, .5), col, (.034, .028, .026) if not cut else (.10, .075, .06))
    lim = k.math('ADD', NILE + .30, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.9, 4), .5), .22)); q = k.math('SUBTRACT', z, lim)
    band = k.math('MULTIPLY', k.ramp(q, -.16, -.02), k.ramp(q, .22, .02)); col = k.mix(k.math('MULTIPLY', band, .55), col, (.40, .345, .27))
    wet = k.ramp(q, -.14, -.24); col = k.mix(wet, col, (.020, .018, .015))
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .5; col = k.mix(k.ramp(ao.outputs['AO'], .75, .2, 0, .6), col, (.028, .022, .018))
    up = k.sep(k.geo.outputs['Normal'])[2]; dust = k.math('MULTIPLY', k.ramp(up, .72, .98), k.ramp(k.noise(1.7, 6, .65), .46, .68, 0, .32)); col = k.mix(dust, col, (.36, .28, .195))
    r = k.mixv(skin, .74, .74 - .40 * polish); r = k.math('ADD', k.math('MULTIPLY', r, k.math('SUBTRACT', 1, wet)), k.math('MULTIPLY', wet, .10)); r = k.math('ADD', r, k.math('MULTIPLY', k.math('SUBTRACT', fine, .5), .30), clamp=True)
    n = k.bump(big, .2, .08); n = k.bump(fine, .28 if not cut else .45, .02, n); n = k.bump(k.math('MULTIPLY', k.noise(70, 4, .7), k.math('SUBTRACT', 1.25, skin)), .3, .006, n)
    if cut: n = k.bump(k.noise(13, 4, .6, stretch=(1, 1, .35)), .55, .025, n)
    if cut:
      seam = k.ramp(k.voronoi(.42, 'DISTANCE_TO_EDGE', vec=k.warp(P, 1.2, .8)), .0, .012); col = k.mix(.7, col, k.mix(.8, (1, 1, 1), seam), 'MULTIPLY'); n = k.bump(seam, .7, .03, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .5, 'Normal': n}))


def nile(name='nile'):
    """The river at dawn: slick calm lanes between ruffled ones."""
    k = Nodes(name); ruff = k.ramp(k.noise(.075, 5, .6, stretch=(.55, 1.8, 1)), .42, .66, .12, .9)
    w1 = k.noise(.9, 4, .55, stretch=(.75, 2.0, 1), distort=.3); w2 = k.noise(4.2, 4, .6, stretch=(.7, 1.9, 1), distort=.2); w3 = k.noise(17, 3, .6, stretch=(.7, 1.6, 1))
    h = k.math('ADD', k.math('MULTIPLY', w1, .085), k.math('ADD', k.math('MULTIPLY', w2, .030), k.math('MULTIPLY', w3, .0065)))
    n = k.bump(k.math('MULTIPLY', h, ruff), .55, 1.)
    p = k.sep(k.P); col = k.mix(k.noise(.10, 4), (.016, .040, .042), (.030, .056, .046)); near = k.ramp(p[1], 17, 8); col = k.mix(k.math('MULTIPLY', near, .75), col, (.045, .046, .026))
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': k.mixv(ruff, .015, .07), 'IOR': 1.333, 'Specular IOR Level': .9, 'Normal': n}))


def measure(name):
    """A pale dressed slab whose cut notches have filled with dark silt."""
    k = Nodes(name); z = k.sep(k.P)[2]; a = k.noise(1.6, 7, .62); col = k.mix(a, (.40, .325, .225), (.62, .525, .385)); col = k.mix(k.ramp(k.noise(3, 6, .6, stretch=(1, 1, .2)), .50, .75, 0, .6), col, (.23, .165, .11))
    col = k.mix(k.math('MULTIPLY', k.attr('crack'), .92), col, (.040, .028, .020)); wet = k.ramp(k.math('SUBTRACT', z, k.math('ADD', NILE + .30, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(1.2, 4), .5), .3))), .10, -.10); col = k.mix(k.math('MULTIPLY', wet, .7), col, (.05, .045, .03))
    n = k.bump(k.noise(7, 6, .65), .4, .012); n = k.bump(k.noise(70, 4, .7), .3, .004, n); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .8, 'Specular IOR Level': .25, 'Normal': n}))


def leafy(name, young, old, tip=None, trans=.35, rough=.5):
    k = Nodes(name); isl = k.geo.outputs['Random Per Island']; oi = k.n('ObjectInfo').outputs['Random']
    f = k.math('ADD', k.math('MULTIPLY', isl, .65), k.math('MULTIPLY', oi, .35)); col = k.mix(f, young, old)
    col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.7, 5), .40, .66), .45), col, tuple(x * .62 for x in young))
    if tip: col = k.mix(k.math('MULTIPLY', k.ramp(k.attr('t'), .55, 1.), k.ramp(isl, .3, .9)), col, tip)
    col = k.mix(k.ramp(k.attr('t'), .30, .0, 0, .65), col, tuple(x * .35 for x in old))
    b = k.principled(**{'Base Color': col, 'Roughness': rough, 'Specular IOR Level': .35}); t = k.n('BsdfTranslucent'); k.link(k.mix(.4, col, tuple(min(1, x * 1.7) for x in young)), t.inputs[0])
    m = k.n('MixShader'); m.inputs[0].default_value = trans; k.t.links.new(b.outputs[0], m.inputs[1]); k.t.links.new(t.outputs[0], m.inputs[2]); return k.finish(m)


def straw_mat():
    k = Nodes('straw'); isl = k.geo.outputs['Random Per Island']
    col = k.mix(isl, (.30, .205, .085), (.64, .485, .25)); col = k.mix(k.ramp(isl, .72, .98, 0, .7), col, (.15, .105, .06))
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .55, 'Specular IOR Level': .4}))


def reedwork(name, light=(.52, .40, .20), dark=(.27, .185, .085)):
    """Bound papyrus stems: long fibres, sun-bleached above, dark with water below."""
    k = Nodes(name); o = k.n('TexCoord').outputs['Object']; z = k.sep(o)[2]
    fib = k.noise(16, 4, .6, vec=o, stretch=(.10, 1.4, 1.4)); f2 = k.noise(48, 3, .7, vec=o, stretch=(.06, 1.2, 1.2)); col = k.mix(k.ramp(fib, .34, .66), dark, light); col = k.mix(k.math('MULTIPLY', k.noise(1.5, 5, vec=o), .5), col, tuple(x * .7 for x in light)); col = k.mix(k.math('MULTIPLY', k.ramp(f2, .5, .68), .6), col, tuple(x * .45 for x in dark))
    col = k.mix(k.ramp(z, .14, .0, 0, .8), col, (.055, .040, .022))
    n = k.bump(fib, .9, .03); n = k.bump(f2, .9, .010, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .72, 'Specular IOR Level': .25, 'Normal': n}))


def cliffs(name):
    """The west bank: drifted gold sand under banded sandstone."""
    k = Nodes(name); p = k.sep(k.P); up = k.sep(k.geo.outputs['Normal'])[2]
    band = k.noise(.55, 5, .62, stretch=(.035, .035, 1.)); rock = k.mix(k.ramp(band, .36, .62), (.30, .200, .125), (.60, .445, .290)); rock = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.16, 7, .7, stretch=(1, 1, .18)), .5, .7), .6), rock, (.20, .135, .09))
    drift = k.math('ADD', up, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.05, 7, .6), .5), .55)); sandc = k.mix(k.noise(.03, 6), (.62, .44, .255), (.74, .555, .34))
    col = k.mix(k.ramp(drift, .78, .93), rock, sandc); green = k.ramp(k.math('SUBTRACT', p[2], k.math('MULTIPLY', k.noise(.08, 5), 2.2)), .35, -.35); col = k.mix(k.math('MULTIPLY', green, k.ramp(p[1], 150, 128)), col, (.075, .098, .035))
    n = k.bump(band, .8, 1.4); n = k.bump(k.noise(.35, 8, .68), .8, 1.2, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .95, 'Specular IOR Level': .1, 'Normal': n}))


# ------------------------------------------------------------------ geometry
def edit(o, f):
    """Move an object's points: f(x, y, z) in its own coordinates."""
    me = o.data; v = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); w = np.stack(f(*v.T), -1).astype(np.float32); me.vertices.foreach_set('co', w.ravel()); me.update(); return o


def cells(x, y, step, seed, jitter=.46, warp=.10):
    """Cracked mud: distance to the nearest crack and a number for each plate."""
    R = rng(seed); a, b = np.meshgrid(np.arange(x.min() - 3 * step, x.max() + 3 * step, step), np.arange(y.min() - 3 * step, y.max() + 3 * step, step)); a = a + (np.arange(a.shape[0]) % 2)[:, None] * step * .5
    S = np.stack([a.ravel(), b.ravel()], -1) + R.uniform(-jitter, jitter, (a.size, 2)) * step
    w = warp * step; f = 2.4 / step; px = x + w * fbm(x * f, y * f, octaves=4, seed=seed + 1) * 1.6; py = y + w * fbm(x * f, y * f, octaves=4, seed=seed + 2) * 1.6
    q = np.stack([px.ravel(), py.ravel()], -1); d, i = cKDTree(S).query(q, k=2); e = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.linalg.norm(S[i[:, 0]] - S[i[:, 1]], axis=1) + 1e-9)
    return e.reshape(x.shape), R.random(len(S))[i[:, 0]].reshape(x.shape), d[:, 0].reshape(x.shape)


COLS = [c - 3.5 for c in range(8)]; ROWS = [s * (.25 + r) for r in range(5) for s in (-1, 1)]

def field_height(x, y):
    """The fighting floor: level silt, cracked in plates, with the old field boundaries pressed in along the game's own squares."""
    wx = x + .014 * fbm(x * 1.7, y * 2.3, octaves=3, seed=31); wy = y + .014 * fbm(x * 2.3 + 9, y * 1.7, octaves=3, seed=32)
    gx = np.min([np.abs(wx - c) for c in COLS], 0); gy = np.min([np.abs(wy - r) for r in ROWS], 0)
    inx = (np.abs(y) < 4.36) & (np.abs(x) < 3.62); g = np.where(inx, np.minimum(np.where(np.abs(y) < 4.3, gx, 9), np.where(np.abs(x) < 3.56, gy, 9)), 9.)
    keep = .72 + .28 * fbm(x * 1.1, y * 1.1, octaves=3, seed=33)
    groove = np.exp(-(g / .026) ** 2) * keep; ridge = np.exp(-((g - .070) / .030) ** 2) * keep
    e1, id1, _ = cells(x, y, .44, 41); e2, id2, _ = cells(x, y, .155, 47, warp=.14)
    dry = np.clip(.5 + .9 * fbm(x * .55 + 4, y * .55, octaves=4, seed=35), 0, 1)      # where it has dried furthest
    w1 = .0055 + .0085 * dry * (.6 + .4 * fbm(x * 2, y * 2, octaves=2, seed=36)); w2 = .0040 * np.clip(dry * 1.7 - .45, 0, 1)
    c1 = 1 - np.clip((e1 - w1 * .55) / (w1 * .9), 0, 1); c2 = np.where(w2 > .0008, 1 - np.clip((e2 - w2 * .5) / (w2 * .9 + 1e-6), 0, 1), 0); c1 = c1 ** .8
    crack = np.maximum(c1, c2 * .85)
    curl = .0065 * dry * (np.exp(-np.maximum(e1 - w1, 0) / .035) + .6 * np.exp(-np.maximum(e2 - w2, 0) / .016))
    # a few old footfalls and hoof marks, pressed when it was wet
    R = rng(77); dent = np.zeros_like(x)
    for _ in range(110):
        a, b, t, s = R.uniform(-3.6, 3.6), R.uniform(-4.4, 4.4), R.uniform(0, 6.3), R.uniform(.8, 1.15); m = (np.abs(x - a) < .25) & (np.abs(y - b) < .25)
        u = (x[m] - a) * math.cos(t) + (y[m] - b) * math.sin(t); v = -(x[m] - a) * math.sin(t) + (y[m] - b) * math.cos(t); r = np.sqrt((u / (.085 * s)) ** 2 + (v / (.055 * s)) ** 2); dent[m] += -.011 * np.exp(-r ** 4) + .004 * np.exp(-((r - 1.25) / .25) ** 2)
    z = -.004 + .0045 * fbm(x * 1.4, y * 1.4, octaves=4, seed=37) + .0028 * fbm(x * 9, y * 9, octaves=3, seed=38) + .005 * (id1 - .5) * dry + curl - .034 * crack - .020 * groove + .010 * ridge + dent
    return np.minimum(z, .012), {'crack': crack, 'tint': id1 * .7 + id2 * .3, 'ridge': np.clip(ridge * .9 + curl * 60 + (np.abs(y) < .25) * .12, 0, 1)}


def sheet(name, X, Y, Z, mat, attrs=None, index=0):
    ny, nx = X.shape; i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel()
    return mesh(name, np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + nx + 1, i + nx], -1), mat, smooth=True, index=index, attrs={a: v.ravel() for a, v in (attrs or {}).items()})


def boulder(name, seed, mat, n=56):
    """A river-worn granite boulder: full, smooth and slightly flattened, split here and there along a joint. About 1 in radius."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=4); bpy.data.objects.remove(bpy.context.object)
    V, Q = _lattice_unit(n); p = V * 2; d = p / np.linalg.norm(p, axis=1, keepdims=True); R = rng(seed)
    e = R.uniform(2.3, 3.1); r = (np.abs(d) ** e).sum(1) ** (-1 / e)                     # between a ball and a rounded block
    o = R.uniform(0, 50, 3); r = r * (1 + .17 * fbm(d[:, 0] * .95 + o[0], d[:, 1] * .95 + o[1], d[:, 2] * .95 + o[2], 2, seed) + .035 * fbm(d[:, 0] * 3 + o[0], d[:, 1] * 3, d[:, 2] * 3 + o[2], 3, seed + 3))
    v = d * r[:, None]
    for _ in range(int(R.integers(0, 3))):   # joints, opened and rounded by the water
        a = R.normal(0, 1, 3); a[2] *= .35; a /= np.linalg.norm(a); s = v @ a - R.uniform(-.35, .35); v = v - d * (.075 * np.exp(-(np.abs(s) / .055) ** 1.4))[:, None]
    for _ in range(2):                       # a flank taken off flat
        a = R.normal(0, 1, 3); a /= np.linalg.norm(a); s = v @ a; lim = R.uniform(.74, .95); over = np.maximum(0, s - lim); v = v - a * (over * .72)[:, None]
    ob = mesh(name, v, Q, mat, smooth=True); ob.location = (0, 0, -600); return ob


def _lattice_unit(n):
    import stage; key = ('u', n)
    if key not in stage._cache: stage._cache[key] = stage._lattice(n, n, n)
    return stage._cache[key]


def blades(name, roots, heights, lean, width, mat, seg=4, droop=.5, seed=0, index=2, yaw=None):
    """Grass: one curved strip per blade. roots (n,3), heights (n), lean (n,2)."""
    R = rng(seed); n = len(roots); t = np.linspace(0, 1, seg + 1)[None, :, None]; h = heights[:, None, None]; L = lean[:, None, :]
    c = roots[:, None, :] + np.concatenate([L * h * t ** 1.8, h * (t - droop * np.linalg.norm(L, axis=2, keepdims=True) * t ** 3)], -1)
    a = (R.uniform(0, np.pi, n) if yaw is None else yaw)[:, None]; side = np.stack([np.cos(a), np.sin(a), a * 0], -1); w = (np.broadcast_to(width, (n,)))[:, None, None] * (np.sin(np.pi * np.clip(.22 + .78 * t, 0, 1)) ** .6 * (1 - t ** 6) + .04)
    V = np.stack([c - side * w, c + side * w], 2).reshape(-1, 3); m = 2 * (seg + 1); b = (np.arange(n) * m)[:, None] + (np.arange(seg) * 2)[None]; b = b.ravel()
    return mesh(name, V, np.stack([b, b + 1, b + 3, b + 2], -1), mat, smooth=True, index=index, attrs={'t': np.broadcast_to(t, (n, seg + 1, 2)).reshape(-1)})


def barley_kit(mat, count=5):
    """Square metres of young barley, sown broadcast in loose rows, to be laid side by side."""
    out = []
    for i in range(count):
        R = rng(300 + i); n = 150; row = R.integers(0, 4, n); x = (row + .5) / 4 - .5 + R.normal(0, .026, n); y = R.uniform(-.55, .55, n); roots, H, L, W = [], [], [], []
        for a, b in zip(x, y):
            h = R.normal(.56, .11); q = int(R.integers(4, 7)); az = R.uniform(0, 6.28)
            for j in range(q):
                aa = az + j * 2.4 + R.normal(0, .3); s = R.uniform(.12, .78) * (1 if j else .3); roots.append((a, b, -.03)); H.append(h * R.uniform(.62, 1.08)); L.append((math.cos(aa) * s, math.sin(aa) * s)); W.append(R.uniform(.0055, .0105))
        o = blades('barley', np.array(roots), np.array(H), np.array(L), np.array(W), mat, 4, .55, 310 + i); o.location = (0, 0, -700); out.append(o)
    return out


def papyrus_kit(green, count=3):
    """Clumps of papyrus: three-sided stems, each with its mop of threads."""
    out = []
    for i in range(count):
        R = rng(500 + i); parts = []; rr, rh, rl, rw = [], [], [], []
        for j in range(34):
            a = R.uniform(0, 6.28); r = .42 * math.sqrt(R.random()); h = R.uniform(1.35, 2.75); le = np.array([math.cos(a), math.sin(a)]) * (.10 + .42 * r) * h + R.normal(0, .10, 2); t = np.linspace(0, 1, 9)
            P = np.stack([r * math.cos(a) + le[0] * t ** 1.7, r * math.sin(a) + le[1] * t ** 1.7, h * t - .10], -1); o = tube('stem', P, np.interp(t, [0, 1], [.017, .007]), green, 5, 2); o.data.attributes.new('t', 'FLOAT', 'POINT').data.foreach_set('value', np.repeat(.25 + .6 * t, 5).astype(np.float32)); parts.append(o)
            if R.random() < .12: continue
            for q in range(62):   # the umbel
                aa, s = R.uniform(0, 6.28), R.uniform(.1, 1.5); rr.append(P[-1]); rh.append(R.uniform(.20, .34) / math.sqrt(1 + s * s) * 1.25); rl.append((math.cos(aa) * s, math.sin(aa) * s)); rw.append(.0032)
        parts.append(blades('umbel', np.array(rr), np.array(rh), np.array(rl), np.array(rw), green, 4, .42, 520 + i)); o = join(parts, 'papyrus'); o.pass_index = 2; o.location = (0, 0, -750); out.append(o)
    return out


def reed_kit(green, count=3):
    out = []
    for i in range(count):
        R = rng(600 + i); n = 330; a = R.uniform(0, 6.28, n); r = .5 * np.sqrt(R.random(n)); h = R.uniform(.55, 1.75, n) * (1.15 - .6 * r); L = np.stack([np.cos(a), np.sin(a)], -1) * (r * .55)[:, None] + R.normal(0, .13, (n, 2))
        o = blades('reeds', np.stack([r * np.cos(a), r * np.sin(a), -.15 + 0 * r], -1), h, L, R.uniform(.006, .013, n), green, 5, .5, 610 + i); o.location = (0, 0, -760); out.append(o)
    return out


def reed_boat(name, at, turn, L=5.2, W=.62, seed=0, mats=None, tilt=0.):
    """A papyrus skiff: lashed bundles swept up at both ends."""
    reed, cord = mats; R = rng(seed); t = np.linspace(-1, 1, 44); out = []
    sheer = lambda u: .15 * np.abs(u) ** 2 + .98 * np.clip(np.abs(u) - .52, 0, 1) ** 1.75 / .48 ** 1.75 * np.where(u > 0, 1., .62)
    wide = lambda u: np.clip(1 - np.abs(u) ** 2.6, 0, 1) ** .8 * .90 + .05
    B_ = [(-.80, .20, .115), (-.48, .07, .135), (-.16, .02, .145), (.16, .02, .145), (.48, .07, .135), (.80, .20, .115), (-.92, .34, .085), (.92, .34, .085)]
    for a, z0, r in B_:
        y = a * W * wide(t); x = t * L / 2 * (1 - .06 * np.clip(np.abs(t) - .7, 0, 1)); z = z0 * (.35 + .65 * wide(t)) + sheer(t); rad = r * (.30 + .70 * wide(t)) * (1 + .03 * R.normal(0, 1, len(t))); out.append(tube('bundle', np.stack([x, y, z], -1), rad, reed, 16))
    for u in np.linspace(-.88, .88, 15):     # lashings, drawn tight round the whole hull
        u = u + R.normal(0, .012); w = W * float(wide(np.array(u))); s = float(sheer(np.array(u))); f = .35 + .65 * float(wide(np.array(u))); q = np.linspace(0, 1, 40)
        prof = np.array([[a * w, z0 * f + s, r * (.30 + .70 * float(wide(np.array(u))))] for a, z0, r in B_[:6]]); th = np.linspace(0, 2 * np.pi, 48)
        S = np.stack([(prof[:, 0][:, None] + np.cos(th) * prof[:, 2][:, None]), (prof[:, 1][:, None] + np.sin(th) * prof[:, 2][:, None])], -1).reshape(-1, 2)
        from scipy.spatial import ConvexHull
        H = S[ConvexHull(S).vertices]; H = np.concatenate([H, H[:1]]); c = H.mean(0); H = c + (H - c) * 1.012; seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(H, axis=0), axis=1))]; qq = np.linspace(0, seg[-1], 40); hy, hz = np.interp(qq, seg, H[:, 0]), np.interp(qq, seg, H[:, 1])
        dz = float(sheer(np.array(u + .02)) - sheer(np.array(u - .02))) / (.02 * L); out.append(tube('lash', np.stack([np.full(40, u * L / 2) - (hz - s) * dz * .8, hy, hz], -1), .017, cord, 6))
    o = join(out, name); o.location = at; o.rotation_euler = (0, tilt, turn); return o


def wooden_boat(name, at, turn, mats, L=8.4, W=1.15):
    """A small cargo boat of short planks, with a reed-mat cabin and two steering oars. No mast."""
    wood, mat_, cord = mats; nu, nv = 60, 13; u = np.linspace(-1, 1, nu); s = np.linspace(-1, 1, nv); U, S = np.meshgrid(u, s, indexing='ij')
    wd = np.clip(1 - np.abs(U) ** 2.3, 0, 1) ** .72 * .96 + .04; sheer = .20 * U ** 2 + .95 * np.clip(np.abs(U) - .62, 0, 1) ** 1.7 / .38 ** 1.7 * np.where(U > 0, 1, .8)
    def shell(k_, lift):
        y = np.sin(S * 1.35) / math.sin(1.35) * W * wd * k_; z = .62 * (np.abs(S) ** 2.1) * (.35 + .65 * wd) + sheer + lift; return np.stack([U * L / 2, y, z], -1).reshape(-1, 3)
    i = np.arange((nu - 1) * nv).reshape(nu - 1, nv)[:, :-1].ravel(); F = np.stack([i, i + nv, i + nv + 1, i + 1], -1); out = [mesh('hull', shell(1, 0), F, wood, smooth=True), mesh('inner', shell(.93, .06), F[:, ::-1], wood, smooth=True)]
    e = shell(1, 0).reshape(nu, nv, 3)
    for q in (0, -1): out.append(tube('gunwale', e[:, q] + np.array([0, 0, .01]), .055, wood, 8))
    for v in (3, 5, 7, 9): out.append(tube('strake', (e[:, v] + np.array([0, 0, -.012])), .016, wood, 5))
    C = [(x, 0, .52 + .20 * (x / (L / 2)) ** 2) for x in np.arange(-3.0, 3.05, .26)]; Sz = [(.24, 2 * W * .90 * float(np.clip(1 - abs(x / (L / 2)) ** 2.3, 0, 1) ** .72), .05) for x, _, _ in C]; out.append(blocks('deck', C, Sz, wood, wear=.012, bump=.004, cuts=(3, 6, 2), seed=21))
    # cabin: a bowed roof of matting on light poles
    a = np.linspace(0, math.pi, 22); X, A = np.meshgrid(np.linspace(-1.25, .85, 24), a, indexing='ij'); Z = .58 + 1.02 * np.sin(A) ** .62; Y = -.80 * np.cos(A); Z = Z + .018 * fbm(X * 3, A * 3, octaves=3, seed=4)
    j = np.arange(23 * 22).reshape(23, 22)[:, :-1].ravel(); out.append(mesh('cabin', np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([j, j + 22, j + 23, j + 1], -1), mat_, smooth=True))
    for x in (-1.25, -.2, .85): out.append(tube('hoop', np.stack([np.full(22, x), -.82 * np.cos(a), .58 + 1.045 * np.sin(a) ** .62], -1), .026, wood, 7))
    for sg in (-1, 1):
        P = np.array([(-3.0, sg * .80, 1.55), (-3.6, sg * .95, .85), (-4.4, sg * 1.12, -.10)]); out.append(tube('oar', P, .034, wood, 8)); out.append(blocks('blade', [(0, 0, 0)], (.95, .05, .26), wood, wear=.02, bump=.002, cuts=(5, 2, 4), seed=5)); out[-1].data.transform(Matrix.Translation(P[2] + np.array([-.22, .04 * sg, -.24])) @ Matrix.Rotation(-.86, 4, 'Y')); out.append(tube('post', [(-3.02, sg * .72, .6), (-3.02, sg * .76, 1.62)], .04, wood, 8))
    o = join(out, name); o.location = at; o.rotation_euler = (0, 0, turn); return o


# ------------------------------------------------------------------ the scene
TX = 5.36                       # the terrace's edge
STAIR = (-8.75, -6.10, -1.4)      # the nilometer: x from, x to, y of the first step
def ground(x, y):
    """Fields below the terrace, falling to the river behind it."""
    side = -.62 + .06 * fbm(x * .5, y * .5, octaves=4, seed=2) + .016 * fbm(x * 3, y * 3, octaves=3, seed=8)
    bank = np.clip((y - 6.4 - .5 * fbm(x * .3, y * .3, octaves=3, seed=5)) / 5.2, 0, 1); bank = bank * bank * (3 - 2 * bank); lift = np.clip((np.abs(x) - 13) / 14, 0, 1) * .9
    z = side + lift * (1 - bank) + bank * (NILE - .75 - side)
    # the irrigation ditch along the right-hand field, and the low banks between plots
    d = x - 6.35 - .10 * np.sin(y * .7); z = z - .26 * np.exp(-(d / .22) ** 2) * (y < 6) + .10 * np.exp(-((np.abs(d) - .42) / .14) ** 2) * (y < 6)
    for b in (-3.1, 1.35): z = z + .15 * np.exp(-((y - b - .08 * np.sin(x * .9)) / .17) ** 2) * (np.abs(x) > 6.8) * (bank < .01)
    # the stair's shaft is cut out of it
    x0, x1, y0 = STAIR; cut = (x > x0 - .28) & (x < x1 + .28) & (y > y0 + .1); return np.where(cut, np.minimum(z, NILE - 1.0), z)


def build():
    s = start(); light_groups('day', 'fire')
    sky(SUN, strength=.62, sun=5.4, size=.011, colour=(1., .775, .50), zenith=(.15, .29, .56), horizon=(.95, .72, .47), power=.46)
    R = rng(8); gz = ONE(ground)
    earth = silt('earth', field=True, dark=(.055, .039, .027), dry=(.165, .118, .077)); mud = stone('mudbrick', (.40, .285, .180), (.235, .160, .098), stain=(.11, .075, .048), scale=1.4, rough=.95, dust=.35, pits=.8, island=.75, crack=.35, edge=.25)
    ston = stone('sandstone', (.47, .350, .222), (.285, .200, .122), stain=(.13, .092, .06), scale=1.5, rough=.92, dust=.15, pits=1., island=.62, crack=.7, edge=.35); temple = stone('temple', (.58, .440, .285), (.40, .290, .178), stain=(.17, .118, .075), scale=1.35, rough=.92, dust=.15, pits=1.2, island=.65, crack=.75, edge=.3, damp=NILE + .5)
    rock = granite('granite', .62); hewn = granite('hewn', .5, cut=True); wood = stone('wood', (.30, .205, .125), (.15, .098, .058), scale=2.4, dust=.10, pits=.2, edge=.2, crack=.2, island=.5); straw = straw_mat(); cord = plain('cord', (.34, .25, .135), .9)

    # ---- the fighting floor
    X, Y = np.meshgrid(np.arange(-3.80, 3.801, .0115), np.arange(-4.62, 4.621, .0115)); Z, at = field_height(X, Y); sheet('field', X, Y, Z, silt('silt'), at)
    def stalks(name, n, area, z, seed, size=(.04, .24)):
        R = rng(seed); xy = np.array([area(R) for _ in range(n)]); L = size[0] + (size[1] - size[0]) * R.random(n) ** 2.2; a = R.uniform(0, np.pi, n); t = np.linspace(-.5, .5, 4)[None]; bend = R.normal(0, .035, n)[:, None] * L[:, None] * (1 - 4 * t * t)
        cx = xy[:, :1] + np.cos(a)[:, None] * t * L[:, None] - np.sin(a)[:, None] * bend; cy = xy[:, 1:] + np.sin(a)[:, None] * t * L[:, None] + np.cos(a)[:, None] * bend; w = R.uniform(.0022, .0048, n)[:, None]
        zz = np.array([z(p[0], p[1]) for p in xy])[:, None] + R.uniform(.003, .012, n)[:, None] + R.normal(0, .004, (n, 1)) * t * 2
        P = np.stack([np.stack([cx - np.sin(a)[:, None] * -w * s_, cy + np.cos(a)[:, None] * -w * s_, zz + (s_ == 0) * w * .9], -1) for s_ in (-1, 0, 1)], 2).reshape(-1, 3); b = (np.arange(n) * 12)[:, None, None] + (np.arange(3) * 3)[None, :, None] + np.arange(2)[None, None]; b = b.ravel(); mesh(name, P, np.stack([b, b + 1, b + 4, b + 3], -1), straw, smooth=True)
    clump = lambda x, y: fbm(np.array([x * .9 + 3]), np.array([y * .9]), octaves=3, seed=61)[0]
    def on_floor(R):
        while True:
            x, y = R.uniform(-3.7, 3.7), R.uniform(-4.5, 4.5)
            if clump(x, y) > R.uniform(-.55, .85): return x, y
    stalks('straw', 2600, on_floor, lambda x, y: -.002, 62, (.03, .20))
    # ---- the terrace: a sandstone kerb, mud-brick paving, a sandstone coping
    C, S, A = [], [], []
    def run(a, b, fixed, axis, w, h, z, lo=.42, hi=1.25):
        p = a
        while p < b - .02:
            l = min(R.uniform(lo, hi), b - p); l = b - p if b - p - l < .35 else l; m = p + l / 2; j = R.normal(0, .020)
            C.append((m, fixed + j, z + R.normal(0, .012)) if axis == 'x' else (fixed + j, m, z + R.normal(0, .012))); S.append((l - .018, w, h) if axis == 'x' else (w, l - .018, h)); A.append(R.normal(0, .018)); p += l
    for sg in (-1, 1): run(-4.86, 4.86, sg * 3.90, 'y', .34, .20, -.062); run(-3.72, 3.72, sg * 4.70, 'x', .34, .20, -.062)
    for sg in (-1, 1): run(-6.35, 6.55, sg * TX, 'y', .50, .30, -.10)
    run(-5.10, 5.10, 6.30, 'x', .52, .30, -.10); run(-5.10, -2.3, -6.10, 'x', .52, .30, -.10); run(2.3, 5.10, -6.10, 'x', .52, .30, -.10); run(-2.3, 2.3, -6.06, 'x', .60, .30, -.115)
    blocks('kerb', C, S, ston, rot=A, wear=.026, bump=.022, cuts=(18, 11, 8), seed=12, chip=.6)
    C, S, A = [], [], []
    def pave(x0, x1, y0, y1, along):
        l, w = .37, .185
        for i in range(int(round((y1 - y0) / (w if along else l)))):
            for j in range(-1, int((x1 - x0) / (l if along else w)) + 2):
                y = y0 + (i + .5) * (w if along else l); x = x0 + (j + .5 + (.5 * (i % 2) if along else 0)) * (l if along else w); y = y if along else y + (.5 * l if j % 2 else 0)
                sx, sy = (l, w) if along else (w, l); a, b_ = max(x0, x - sx / 2), min(x1, x + sx / 2); c, d = max(y0, y - sy / 2), min(y1, y + sy / 2)
                if b_ - a < .06 or d - c < .06 or R.random() < .035: continue
                sag = .018 * fbm(np.array([x * .7]), np.array([y * .7]), octaves=3, seed=14)[0]; C.append(((a + b_) / 2, (c + d) / 2, -.085 + sag + R.normal(0, .0055))); S.append((b_ - a - .014, d - c - .014, .12)); A.append(R.normal(0, .018))
    for sg in (-1, 1): pave(*((4.08, 5.10) if sg > 0 else (-5.10, -4.08)), -5.84, 6.04, False)
    pave(-4.08, 4.08, 4.88, 6.04, True); pave(-4.08, 4.08, -5.80, -4.88, True)
    blocks('paving', C, S, mud, rot=A, wear=.020, bump=.007, cuts=(5, 4, 3), seed=15, chip=.6)
    def drift(x, y):   # dust and silt lying in the joints, and blown over the stones in tongues
        o = np.maximum(np.abs(x) - 3.72, np.abs(y) - 4.52); f = fbm(x * 1.1, y * 1.1, octaves=6, seed=16); kerb = np.exp(-((o - .18) / .20) ** 4); edge = np.maximum(np.exp(-((np.abs(x) - TX) / .28) ** 4), np.exp(-((np.abs(y) - 6.2) / .30) ** 4))
        return np.where(o < .015, -.2, -.050 + .042 * f + (.030 + .035 * f) * kerb + (.030 + .040 * f) * edge)
    terrain('joints', -TX - .22, TX + .22, -6.32, 6.52, 520, 600, drift, earth)
    kz = lambda x, y: -.018 if max(abs(x) - 3.7, abs(y) - 4.5) > 0 else 0
    def on_terrace(R):
        while True:
            x, y = R.uniform(-5.4, 5.4), R.uniform(-6.2, 6.3); o = max(abs(x) - 3.7, abs(y) - 4.5)
            if o > 0 and R.random() < math.exp(-o * 1.3) + .06: return x, y
    stalks('straw2', 1500, on_terrace, lambda x, y: .042 if max(abs(x) - 4.07, abs(y) - 4.87) < 0 or abs(x) > 5.12 or abs(y) > 6.05 else -.018, 63)
    # its faces: courses of mud brick on a sandstone footing
    for sg in (-1, 1): brick_wall('face', (sg * TX, -6.3), (sg * TX, 6.5), -1.15, -.25, .42, mud, brick=(.37, .125), seed=20 + sg, jitter=.012, wear=.016, missing=.02)
    for a, b_ in ((-5.5, -2.3), (2.3, 5.5)): brick_wall('face', (a, -6.12), (b_, -6.12), -1.1, -.25, .42, mud, brick=(.37, .125), seed=24, jitter=.012, wear=.016, missing=.02)
    # worn steps down to the path between the plots
    C, S = [], []
    for i in range(4):
        w = 2.28; cu = np.sort(np.r_[-w, w, np.linspace(-w, w, 5)[1:-1] + R.normal(0, .16, 3)])
        for a, b_ in zip(cu[:-1], cu[1:]): C.append(((a + b_) / 2, -6.52 - i * .42, -.19 - .15 * i - .10 + R.normal(0, .006))); S.append((b_ - a - .014, .60, .24))
    o = blocks('steps', C, S, ston, wear=.035, bump=.010, cuts=(12, 8, 5), seed=26, chip=.6); edit(o, lambda x, y, z: (x, y, z - .030 * np.exp(-(x / .85) ** 2)))
    for sg in (-1, 1): blocks('cheek', [(sg * 2.52, -6.95, -.34 - .0), (sg * 2.52, -7.85, -.52)], [(.42, 1.10, .62), (.42, .74, .44)], ston, wear=.05, bump=.014, cuts=(6, 12, 7), seed=27 + sg)

    # ---- the ground
    terrain('bank', -44, 44, -16, 15, 700, 460, ground, earth)
    terrain('path', -2.25, 2.25, -16, -7.6, 150, 260, lambda x, y: -.575 + .035 * fbm(x * 1.1, y * 1.1, octaves=4, seed=28) + .02 * np.cos(x * 2.6), earth)

    # ---- barley: plots either side, and in front
    green = leafy('barley', (.095, .165, .040), (.245, .285, .095), tip=(.50, .44, .19), trans=.38); kit = barley_kit(green); hide = []
    def plot(x0, x1, y0, y1, thin=0.):
        for x in np.arange(x0 + .46, x1 - .3, .92):
            for y in np.arange(y0 + .46, y1 - .3, .92):
                q = x + R.normal(0, .06), y + R.normal(0, .06); v = float(fbm(np.array([x * .33]), np.array([y * .33]), octaves=2, seed=71)[0])
                if R.random() < thin + .03 + max(0, -v - .22) * 1.1: continue
                h = 1 + .42 * v + R.normal(0, .09); instance(kit[int(R.integers(len(kit)))], (*q, gz(*q)), (0, 0, R.choice((0, math.pi)) + R.normal(0, .05)), (1.03, 1.03, h), 2)
    for y0, y1 in ((-10.6, -3.35), (-2.85, 1.1), (1.62, 5.4)): plot(6.85, 21, y0, y1)
    for y0, y1 in ((-10.6, -7.2), (-6.7, -3.9)): plot(-20, -5.85, y0, y1)
    for sg in (-1, 1): plot(*((2.95, 7.) if sg > 0 else (-5.9, -2.95)), -10.8, -6.65)

    # ---- granite: twelve boulders, turned and scaled into a shore
    kin = [boulder(f'b{i}', 800 + i, rock) for i in range(14)]; used = [0]
    def put(x, y, r, z=None, sq=(1, 1, .82), turn=None):
        q = R.uniform(.88, 1.14, 3) * np.array(sq) * r; z = (gz(x, y) if z is None else z) + q[2] * R.uniform(.22, .5); used[0] += 1
        return instance(kin[used[0] % len(kin)], (x, y, z), (R.normal(0, .16), R.normal(0, .16), R.uniform(0, 6.28) if turn is None else turn), tuple(q))
    # left: the outcrop the stair is cut through
    for a in [(-10.6, -.6, 1.35, -.7), (-11.3, 2.4, 1.9, -.9), (-10.6, 5.6, 1.7, -1.1), (-12.9, 1.2, 1.9, -.7), (-13.6, 4.4, 2.6, -.9), (-11.6, 8.4, 2.2, -1.9), (-9.9, 7.5, 1.15, -1.0), (-14.8, 8.2, 2.9, -1.8), (-10.2, 10.6, 1.5, -2.2), (-12.9, 11.8, 2.1, -2.3), (-9.7, 2.0, .75, .1), (-9.75, 4.3, .8, .15), (-16.8, 2.6, 2.4, -.7), (-17.5, 6.5, 3.2, -1.), (-9.75, -2.5, .72, -.7), (-12.1, -2.0, .9, -.65), (-8.3, 11.8, 1.0, -2.3), (-7.0, 10.6, .85, -2.2), (-6.4, 12.3, .7, -2.2), (-9.3, 13.6, 1.3, -2.3)]: put(min(a[0], -9.05 - 1.22 * a[2]) if a[1] < 10 else a[0], a[1], a[2], a[3])
    # right of the landing, and along the far side of the kiosk
    for a in [(4.9, 11.6, .8, -2.2), (4.6, 13.2, .6, -2.2), (14.4, 9.6, 1.5, -1.6), (16.2, 10.8, 2.3, -2.2), (8.0, 14.6, 1.0, -2.3), (18.5, 7.5, 2.4, -1.), (13.8, 13.8, 1.6, -2.3)]: put(*a)
    # the river's own: islets of them, low and smooth
    for cx, cy, n, r in ((-16, 24, 9, 2.0), (-8.5, 33, 6, 1.7), (13.5, 24, 8, 1.8), (22, 34, 10, 2.8), (3.2, 47, 7, 2.2), (-26, 46, 12, 3.2), (-13, 63, 9, 3.), (19, 66, 9, 3.4), (36, 52, 10, 3.6)):
        for i in range(n):
            a = R.uniform(0, 6.28); q = R.random() ** .6; r_ = r * R.uniform(.35, 1.) * (1.15 - .5 * q); put(cx + math.cos(a) * q * r * 2.6, cy + math.sin(a) * q * r * 1.3, r_, NILE - .55 * r_, (1.15, .95, .78))
    for i in range(46):
        x = R.uniform(-14, 14); y = R.uniform(9.0, 12.8); 
        if abs(x) < 2.4: continue
        put(x, y, R.uniform(.12, .42), NILE - .25)

    # ---- the nilometer
    marl = measure('measure')
    x0, x1, y0 = STAIR; wd = x1 - x0; xm = (x0 + x1) / 2
    C, S = [], []
    for i in range(13): C.append((xm, y0 + i * .46 + .30, -.10 - .205 * i - .25 + R.normal(0, .004))); S.append((wd + .1, .70, .50))
    o = blocks('nil-steps', C, S, hewn, wear=.022, bump=.008, cuts=(30, 26, 7), seed=33, chip=.4); m = len(o.data.vertices) // 13; q = np.zeros(m * 13 * 3, np.float32); o.data.vertices.foreach_get('co', q); f = (q[1::3] - np.repeat(np.arange(13), m) * .46 - y0 - .19) / .46
    for a, v in (('grime', np.clip(1 - f / .38, 0, 1)), ('lip', np.clip((f - .74) / .14, 0, 1))): o.data.attributes.new(a, 'FLOAT', 'POINT').data.foreach_set('value', v)
    edit(o, lambda x, y, z: (x, y, z - .060 * np.exp(-((x - xm - .10) / .50) ** 2) - .014 * np.exp(-((x - xm) / 1.0) ** 2) + .012 * fbm(x * 2, y * 2, octaves=3, seed=34)))
    # the measured wall, cut smooth: plain notches, seven to the cubit
    yy, zz = np.meshgrid(np.arange(y0 - .9, 10.2, .014), np.arange(-3.0, .62, .012)); top = .46 + .07 * fbm(yy * .8, yy * 0, octaves=4, seed=43); D = .020 * fbm(yy * 1.2, zz * 1.2, octaves=4, seed=44) + .008 * fbm(yy * 9, zz * 3.2, octaves=3, seed=45)
    joint = np.minimum(np.abs((zz + 3) % .74 - .37) , 9); D = D - .020 * np.exp(-(joint / .010) ** 2)
    course = np.floor((zz + 3 - .37) / .74); vj = np.abs((yy + course * .83) % 1.9 - .95); D = D - .020 * np.exp(-(vj / .010) ** 2); scale = np.zeros_like(yy)
    for yc in (.9, 3.1, 5.3):    # let-in slabs of pale stone: seven notches to the cubit, the seventh long
        D = np.where((np.abs(yy - yc) < .46) & (zz < .30), -.09, D); ya, za = np.meshgrid(np.arange(yc - .44, yc + .441, .008), np.arange(-2.6, .28, .006)); G = .006 * fbm(ya * 3, za * 3, octaves=4, seed=46 + int(yc)); base = G.copy(); wob = .006 * fbm(ya * 5, za * 0 + yc, octaves=2, seed=48)
        for q in range(36):
            z_ = .17 - q * .0749; big = q % 7 == 0; l1 = yc + (.33 if big else .02); G -= .030 * np.exp(-((za + wob - z_) / (.017 if big else .0115)) ** 4) * np.clip((ya - yc + .33) / .012, 0, 1) * np.clip((l1 - ya) / .012, 0, 1)
        G -= .026 * np.exp(-((ya - yc + .33) / .013) ** 4) * (za < .19); G -= .06 * np.clip((np.abs(ya - yc) - .425) / .015, 0, 1); sheet('scale', x0 + .035 + G, ya, za, marl, {'crack': np.clip((base - G) / .026, 0, 1) * (np.abs(ya - yc) < .42)})
    sheet('gauge', x0 + D, yy, np.minimum(zz, top), hewn)
    blocks('gauge-top', [(x0 - .36, y0 - .9 + .56 + i * 1.12, .40 + R.normal(0, .03)) for i in range(11)], (.74, 1.10, .30), hewn, wear=.05, bump=.022, cuts=(8, 12, 5), seed=46, chip=.6)
    blocks('near-wall', [(x1 + .20, y0 - .3 + 6.0, -1.66)], (.42, 12.6, 2.95), hewn, wear=.05, bump=.025, cuts=(5, 90, 24), seed=47); blocks('near-cap', [(x1 + .16, y0 - .35 + i * 1.02, -.09 + R.normal(0, .012)) for i in range(12)], (.52, 1.0, .24), hewn, wear=.045, bump=.016, cuts=(7, 11, 5), seed=48, chip=.6)
    blocks('sill', [(xm - .68, y0 - .42, -.20), (xm + .66, y0 - .40, -.21), (xm - .62, y0 - 1.35, -.33), (xm + .74, y0 - 1.38, -.315), (xm + .1, y0 - 2.2, -.45)], [(1.34, .92, .3), (1.30, .94, .3), (1.42, .9, .3), (1.22, .92, .3), (1.9, .7, .3)], hewn, wear=.05, bump=.015, cuts=(12, 11, 5), seed=49, chip=.5)
    blocks('back-wall', [(x0 - .55, y0 - .55, -.25)], (.9, .5, 1.2), hewn, wear=.08, bump=.04, cuts=(10, 8, 12), seed=50)

    # ---- the river and the west bank
    mesh('nile', [(-700, .3, NILE), (700, .3, NILE), (700, 400, NILE), (-700, 400, NILE)], [(0, 1, 2, 3)], nile(), index=1)
    def west(x, y):
        t = y - 118 - 9 * fbm(x * .012, y * 0, octaves=3, seed=91); beach = np.clip(t / 26, 0, 1) * 2.0; slope = np.clip((t - 26) / 90, 0, 1); crest = 25 + 7 * fbm(x * .011 + 2, y * 0 + 1, octaves=4, seed=92) - 12 * np.clip((x - 40) / 160, 0, 1)
        gully = np.abs(fbm(x * .035, y * .012, octaves=5, seed=93)); base = beach + slope ** 1.35 * crest * .55; cl = np.clip((t - 88 - 26 * gully + 8 * fbm(x * .05, y * .02, octaves=3, seed=95)) / 13, 0, 1); steps = cl + .035 * np.sin(cl * 31)
        return NILE - .3 + base + steps * crest * .45 + 1.1 * fbm(x * .06, y * .06, octaves=5, seed=94) * slope
    rockface = cliffs('west'); terrain('west', -420, 420, 100, 420, 900, 420, west, rockface); wz = ONE(west)
    # doors of old tombs, high in the cliff
    dark = plain('dark', (.03, .022, .016), 1.); 
    far = leafy('far', (.050, .078, .024), (.085, .110, .038), trans=.1, rough=.8)
    kitf = []
    for i in range(4):
        R3 = rng(910 + i); n = 1500; d = R3.normal(0, 1, (n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d[:, 2] = np.abs(d[:, 2]) * .9 - .1; q = d * (.62 + .42 * fbm(d[:, 0] * 2.2 + i * 9, d[:, 1] * 2.2, d[:, 2] * 2.2, 3, 70 + i))[:, None] * R3.uniform(.8, 1.06, (n, 1))
        a = R3.normal(0, 1, (n, 3)); a /= np.linalg.norm(a, axis=1, keepdims=True); b_ = np.cross(a, d + 1e-3); b_ /= np.linalg.norm(b_, axis=1, keepdims=True); w = R3.uniform(.05, .11, (n, 1)); V = np.stack([q - a * w * 1.5, q + b_ * w * .6, q + a * w * 1.5, q - b_ * w * .6], 1).reshape(-1, 3)
        o = mesh('bush', V, np.arange(n * 4).reshape(-1, 4), far); o.location = (0, 0, -820); kitf.append(o)
    for i in range(900):
        x = R.uniform(-190, 190); y = 122 + 9 * float(fbm(np.array([x * .012]), np.array([0.]), octaves=3, seed=91)[0]) + abs(R.normal(3, 5)); s_ = R.uniform(.6, 1.7) * (1.25 + .8 * float(fbm(np.array([x * .05]), np.array([3.]), octaves=3, seed=96)[0])); instance(kitf[i % 4], (x, y, wz(x, y) + s_ * .45), (0, 0, R.uniform(0, 6.28)), (s_ * 1.3, s_, s_ * R.uniform(.6, 1.1)))
    
    # ---- palms
    olive = ((.050, .078, .030), (.150, .175, .080)); trees = [palm_kit(3, 62, 1., olive), palm_kit(11, 52, 1., olive)]
    for i, (x, y, h, l) in enumerate([(12.9, 6.3, 5.6, (.75, .35)), (14.3, 7.6, 6.9, (.3, .4)), (10.3, 15.6, 7.2, (-.6, .3)), (19.5, 5.5, 6.4, (.4, .6)), (-13.2, 9.6, 6.4, (.55, .5)), (-15.9, 5.4, 5.6, (-.9, .4)), (-19.5, 9.5, 7.0, (-.4, .4)), (-10.4, 12.4, 5.0, (-.9, .5)), (22.5, 10, 7, (.3, .5)), (-23.5, 4, 6.2, (.3, .5)), (10.4, -12.2, 4.4, (0, 0))]):
        trees[i % 2]((x, y, gz(x, y) - .05), h, l, 1.0 + .10 * (i % 3), i * 1.3, i)
    for i in range(30):
        x = (-62, -58, -30, 14, 40, 44, 49, 85)[i % 8] + R.normal(0, 4.5); y = R.uniform(124, 136); trees[i % 2]((x, y, wz(x, y) - .2), R.uniform(6, 11), (R.normal(0, .8), .3), R.uniform(1.2, 1.7), i * 2.1, 100 + i) if i < 20 else None

    # ---- papyrus and reeds at the water's edge
    pap = papyrus_kit(leafy('papyrus', (.105, .180, .040), (.200, .255, .075), tip=(.36, .33, .12), trans=.3)); ree = reed_kit(leafy('reed', (.120, .185, .048), (.235, .255, .085), tip=(.45, .36, .17), trans=.3))
    for x, y, s_ in [(-4.9, 9.7, .95), (-4.0, 10.5, 1.05), (-5.6, 11.2, 1.1), (4.2, 9.8, 1.0), (4.9, 10.2, 1.05), (3.6, 10.9, .85), (-15.5, 13.2, 1.1), (15.2, 13.5, 1.1), (17.2, 13.2, 1.15), (-3.3, 9.9, .75), (13.3, 15.2, 1.)]: instance(pap[int(R.integers(3))], (x, y, max(gz(x, y), NILE - .3)), (0, 0, R.uniform(0, 6.28)), s_ * R.uniform(.9, 1.1), 2)
    for i in range(74):
        x = R.uniform(-20, 20); y = R.uniform(9.0, 11.6)
        if abs(x) < 2.1 or -9 < x < -6.5: continue
        instance(ree[int(R.integers(3))], (x, y, max(gz(x, y), NILE - .2)), (0, 0, R.uniform(0, 6.28)), R.uniform(.5, .95), 2)
    for i in range(34): # tufts on the ditch and the terrace foot
        x, y = (R.choice((5.85, 6.85)) + R.normal(0, .06), R.uniform(-9, 5.5)) if i % 3 else (R.uniform(-6.0, -5.75), R.uniform(-6, -2.0)); instance(ree[i % 3], (x, y, gz(x, y)), (0, 0, R.uniform(0, 6.28)), R.uniform(.16, .36), 2)

    def waste(R):
        while True:
            x, y = R.uniform(-30, 30), R.uniform(-11, 9.5)
            if abs(x) > 6.2 and not (-9.6 < x < -5.8 and y > -3.2) and not (6.2 < x < 21.2 and y < 5.6) and not (-20 < x and x < 0 and y < -3.7) and not (5.8 < x < 13.5 and y > 7.5): return x, y
    for i in range(330):
        x, y = waste(R)
        if fbm(np.array([x * .35]), np.array([y * .35]), octaves=2, seed=72)[0] < R.uniform(-.5, .4): continue
        instance(ree[int(R.integers(3))], (x, y, gz(x, y)), (0, 0, R.uniform(0, 6.28)), (lambda q: (q * 1.5, q * 1.5, q))(R.uniform(.12, .42)), 2)
    rubble('waste', 900, waste, mud, (.03, .24), 88, gz); rubble('waste-stone', 160, waste, rock, (.06, .5), 89, gz)
    for x, y, r in ((-16.5, -1.6, 1.0), (-18.6, .4, 1.6), (-20.5, 3.4, 2.2), (-15.2, -.4, .7), (22.6, 3.5, 1.7), (23.8, .6, 1.2), (24.6, 6.4, 2.4), (16.8, 7.0, 1.1)): put(x, y, r)

    # ---- boats
    reed = reedwork('reedwork'); reed_boat('skiff', (-.6, 12.0, NILE - .10), .20, 5.4, .62, 1, (reed, cord)); reed_boat('skiff2', (-3.6, 19.6, NILE - .10), 2.72, 5.0, .58, 2, (reed, cord)); wooden_boat('barge', (5.6, 27., NILE - .32), .16, (wood, reedwork('matting', (.46, .35, .20), (.25, .18, .09)), cord))
    tube('pole', [(-1.8, 11.74, NILE + .50), (.6, 12.24, NILE + .56)], .024, wood, 8)

    # ---- the kiosk, on its own quay at the right
    kx0, kx1, ky0, ky1, kz_ = 6.7, 11.9, 8.9, 13.3, .22
    C, S = [], []
    for q in range(6):
        z = kz_ - .21 - q * .42; xx = kx0 - .75 - (q % 2) * .4
        while xx < kx1 + .7: l = R.uniform(.8, 1.35); C.append((xx + l / 2, ky0 - .62 + .02 * q * -1 + R.normal(0, .006), z)); S.append((l - .012, .7, .408)); xx += l
        yy_ = ky0 - .3
        while yy_ < ky1 + .5: l = R.uniform(.8, 1.35); C.append((kx0 - .72 + R.normal(0, .006), yy_ + l / 2, z)); S.append((.7, l - .012, .408)); yy_ += l
    for x in np.arange(kx0 - .1, kx1 + .6, 1.05):
        for y in np.arange(ky0 - .1, ky1 + .6, 1.05): C.append((x + .1, y + .1, kz_ - .12)); S.append((1.035, 1.035, .24))
    blocks('quay', C, S, temple, wear=.034, bump=.018, cuts=(12, 10, 7), seed=81, chip=.7)
    colx = np.linspace(kx0, kx1, 4); coly = np.linspace(ky0, ky1, 3); hc = 3.05
    def column(x, y, h, sd, cap=True):
        r = .275; out = []; n = 5
        for j in range(n):
            a, b_ = j * h / n, (j + 1) * h / n; f = lambda z: r * (1.0 - .10 * z / h) * (1 - .10 * math.exp(-z / .16)); o = lathe('drum', [(f(a) - .022, a + .004), (f(a), a + .035), (f((a + b_) / 2), (a + b_) / 2), (f(b_), b_ - .035), (f(b_) - .022, b_ - .004)], temple, 48, .040, sd * 10 + j); out.append(o)
        out.append(lathe('base', [(.02, -.0), (.40, .0), (.42, .06), (.40, .13), (.30, .15), (.02, .15)], temple, 40, .015, sd))
        if cap:
            o = lathe('bell', [(.245, h), (.262, h + .05), (.245, h + .09), (.262, h + .13), (.250, h + .17), (.285, h + .30), (.36, h + .45), (.475, h + .56), (.49, h + .60), (.30, h + .60), (.02, h + .60)], temple, 96, .012, sd)
            def petals(X_, Y_, Z_): a = np.arctan2(Y_, X_); t = np.clip((Z_ - h - .17) / .40, 0, 1); k_ = 1 + t * (.050 * np.cos(a * 8) + .024 * np.cos(a * 16 + 1.57)); return X_ * k_, Y_ * k_, Z_ - .02 * t * (np.cos(a * 8) < 0)
            out.append(edit(o, petals)); out.append(blocks('abacus', [(0, 0, h + .71)], (.52, .52, .24), temple, wear=.02, bump=.006, cuts=(6, 6, 4), seed=sd))
        o = join(out, 'column'); o.location = (x, y, kz_); o.rotation_euler = (0, 0, sd * .7); return o
    posts = [(x, y) for x in colx for y in (coly[0], coly[2])] + [(x, coly[1]) for x in (colx[0], colx[3])]
    for i, (x, y) in enumerate(posts): column(x, y, hc, i + 1)
    # screen walls between the columns, each with its rolled cornice; the front bay stands open
    C, S = [], []; CC, CS, CA = [], [], []
    def screen(xa, ya, xb, yb):
        d = np.array([xb - xa, yb - ya]); L = np.linalg.norm(d); alongx = abs(d[0]) > .1; m = np.array([(xa + xb) / 2, (ya + yb) / 2])
        for j in range(4):
            for q in (-1, 1): off = q * (L - .5) / 4 * (1 + .0 * j) + (.12 if j % 2 else -.12); w = (L - .5) / 2 + (-.24 if (j % 2) == (q > 0) else .24) * .5 * 2 * .5; p = (m[0] + off, m[1]) if alongx else (m[0], m[1] + off); C.append((*p, kz_ + .19 + j * .37)); S.append((w, .30, .358) if alongx else (.30, w, .358))
        CC.append((*m, kz_ + 4 * .37 + .15)); CS.append((L - .46, .34, .28) if alongx else (.34, L - .46, .28))
    for i in range(3):
        if i != 1: screen(colx[i], coly[0], colx[i + 1], coly[0])
        screen(colx[i], coly[2], colx[i + 1], coly[2])
    for sx in (0, 3):
        for j in range(2): screen(colx[sx], coly[j], colx[sx], coly[j + 1])
    blocks('screens', C, S, temple, wear=.016, bump=.006, cuts=(9, 9, 6), seed=83, chip=.35)
    for i, (c, z) in enumerate(zip(CC, CS)):
        o = blocks('roll', [(0, 0, 0)], z, temple, wear=.012, bump=.005, cuts=(12, 12, 9), seed=90 + i); ax = 1 if z[0] > z[1] else 0
        def flare(X_, Y_, Z_, ax=ax): t = np.clip((Z_ + .10) / .24, 0, 1) ** 2.2; q = [X_, Y_]; q[ax] = q[ax] + np.sign(q[ax]) * .11 * t; return q[0], q[1], Z_
        edit(o, flare); o.location = c
    # architrave and the great hollow cornice; one corner has fallen
    zt = kz_ + hc + .83
    def beam(xa, ya, xb, yb, sd, skip=()):
        alongx = abs(xb - xa) > .1; L = abs(xb - xa) + abs(yb - ya); n = max(2, int(round(L / 1.7)))
        for j in range(n):
            if j in skip: continue
            t = (j + .5) / n; p = (xa + (xb - xa) * t, ya + (yb - ya) * t); l = L / n + (.5 if j in (0, n - 1) else 0) * 0
            blocks('architrave', [(p[0], p[1], zt + .24)], (l - .012, .56, .47) if alongx else (.56, l - .012, .47), temple, wear=.035, bump=.018, cuts=(18, 18, 9), seed=sd * 10 + j, chip=.6)
            o = blocks('cavetto', [(0, 0, 0)], (l - .012, .60, .52) if alongx else (.60, l - .012, .52), temple, wear=.030, bump=.030, cuts=(22, 22, 16), seed=sd * 10 + j + 5, chip=.7)
            def flare(X_, Y_, Z_): t_ = np.clip((Z_ + .20) / .34, 0, 1) ** 2.4; q = [X_, Y_]; a_ = 1 if alongx else 0; q[a_] = q[a_] + np.sign(q[a_]) * .24 * t_; return q[0], q[1], Z_
            edit(o, flare); o.location = (p[0], p[1], zt + .47 + .27)
    beam(kx0 - .28, coly[0], kx1 + .28, coly[0], 1, (3,)); beam(kx0 - .28, coly[2], kx1 + .28, coly[2], 2); beam(colx[0], coly[0] + .28, colx[0], coly[2] - .28, 3); beam(colx[3], coly[0] + .28, colx[3], coly[2] - .28, 4, (0,))
    rubble('fallen', 16, lambda R: (R.uniform(12.6, 14.2), R.uniform(6.6, 8.2)), temple, (.2, .75), 84, gz)

    # ---- things left on the terrace, clear of the podiums
    clay = stone('clay', (.50, .275, .155), (.33, .165, .09), scale=3, dust=.3, pits=.2, island=0, crack=.1, edge=.1); pale = stone('marl', (.60, .50, .35), (.44, .35, .235), scale=3, dust=.25, pits=.2, island=0, crack=.1, edge=.1)
    jar = [(.03, 0), (.13, .03), (.27, .26), (.31, .50), (.25, .76), (.125, .90), (.115, 1.0), (.155, 1.06), (.13, 1.065), (.09, .97), (.02, .8)]; bowl = [(.02, 0), (.09, .01), (.20, .09), (.25, .17), (.235, .175), (.18, .10), (.02, .035)]
    for i, (x, y, s_, m, p) in enumerate([(-4.72, 5.62, .85, clay, jar), (-4.12, 5.72, .64, pale, jar), (-4.85, 5.02, .52, clay, jar), (4.72, 5.62, .92, pale, jar), (4.12, 5.74, .60, clay, jar), (-4.38, 5.25, .8, clay, bowl), (4.78, 4.98, .9, pale, bowl), (-4.78, -5.42, .62, clay, jar)]):
        o = lathe('jar', p, m, 48, .045, i); o.scale = (s_,) * 3; o.location = (x, y, -.028); o.rotation_euler = (R.normal(0, .03), R.normal(0, .03), i)
    for i, (x, y) in enumerate([(4.72, -5.30), (4.84, -4.70)]):   # baskets, one of cut straw
        P = []; th = np.linspace(0, 2 * np.pi * 15, 900); zc = th / (2 * np.pi) * .021; rad = .17 + .10 * np.sin(np.clip(zc / .32, 0, 1) * 1.9); o = tube('basket', np.stack([x + rad * np.cos(th), y + rad * np.sin(th), zc - .01], -1), .0145, cord, 6)
        o = lathe('fill', [(.02, .25), (.14, .24), (.235, .20)], earth if i else straw, 30); o.location = (x, y, 0)
    hoe = [tube('haft', [(5.02, -3.4, -.01), (4.90, -2.85, .03), (4.80, -2.2, .015)], .021, wood, 8), blocks('blade', [(5.02, -3.44, .02)], (.34, .13, .035), wood, rot=.9, wear=.012, bump=.002, seed=9), tube('tie', [(4.90, -3.25, .035), (4.96, -3.12, .05), (5.02, -3.25, .04)], .009, cord, 6)]
    for i, (x, y, a) in enumerate([(-4.82, 3.75, 1.45), (-4.70, 3.40, 1.7)]):   # sheaves
        n = 260; t = R.normal(0, .05, (n, 2)); L = R.uniform(.55, .85, n); d = np.array([math.cos(a), math.sin(a)]); e = np.array([-d[1], d[0]]); V, F = [], []
        for j in range(n):
            for q, f in enumerate((-.5, .0, .5)):
                sp = 1 + 1.0 * abs(f) * 2; c = np.array([x, y]) + d * f * L[j] + e * t[j, 0] * sp; z_ = .055 + t[j, 1] * sp * .75 - .02 * abs(f); z_ = max(z_, -.015); V += [(*(c - e * .003), z_), (*(c + e * .003), z_ + .002)]
            v = j * 6; F += [(v, v + 1, v + 3, v + 2), (v + 2, v + 3, v + 5, v + 4)]
        mesh('sheaf', V, F, straw); th = np.linspace(0, 2 * np.pi, 20); tube('band', np.stack([x + e[0] * .062 * np.cos(th), y + e[1] * .062 * np.cos(th), .055 + .05 * np.sin(th)], -1), .012, cord, 6)
    # stones and clods along every edge
    def foot(R): sx = R.choice((-1, 1)); return (sx * (5.68 + abs(R.normal(0, .16))), R.uniform(-7, 6)) if R.random() < .6 else (R.uniform(-6, 6), 6.7 + abs(R.normal(0, .5)))
    rubble('clods', 170, foot, mud, (.02, .15), 85, gz); rubble('grit', 150, lambda R: (R.choice((-1, 1)) * R.uniform(4.1, 5.1), R.uniform(-5.7, 6)), mud, (.008, .035), 86, lambda x, y: -.024); rubble('path-stones', 90, lambda R: (R.uniform(-2.3, 2.3), R.uniform(-10, -7.9)), ston, (.02, .13), 87, lambda x, y: -.58)
    return s


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('black-land', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
