"""The Horizon: Giza, from the ruined temple at the Sphinx's feet, five times in one night. python3 horizon.py <desk|phone>[1-5] <height> <samples> <out.exr> [crop]

We look west: the Sphinx faces us, with a pyramid at each shoulder. Act 1 midnight, 2 the moon going down, 3 the first grey,
4 the sun on the pyramids' tips, 5 sunrise full in the Sphinx's face. From act 3 groundwater stands where two slabs of the
floor are gone. The Sphinx's head is Will's own Meshy sculpt read as distances from its middle (sphinx-head.npz), then broken
and weathered here; everything else is built below.
"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
from blackland import sheet, edit
from sealeddoor import limestone, rubble, cut_wall, table, smooth, clay_mat

# where the light that models the champions comes from, act by act. The arenas' modules must use the same
SUNS = {1: (-.52, -.42, .74), 2: (.36, .70, .62), 3: (.16, -.70, .70), 4: (.42, -.76, .50), 5: (.46, -.80, .385)}
SKY = {  # strength of the sky, zenith, horizon | strength of the light, its width, colour
    1: (.115, (.10, .17, .46), (.20, .27, .50), 1.05, .012, (.62, .76, 1.)),
    2: (.15, (.09, .13, .40), (.24, .24, .42), .62, .016, (.80, .84, 1.)),
    3: (.42, (.24, .33, .62), (.66, .60, .66), .42, .9, (.86, .88, 1.)),
    4: (.62, (.24, .34, .66), (1., .66, .56), .85, .8, (1., .82, .74)),
    5: (.55, (.24, .42, .80), (.92, .74, .56), 4.6, .012, (1., .72, .42)),
}
FIRES = [(-6.9, 5.6, 1.18, .95), (6.9, 5.6, 1.18, .95), (-7.1, -3.4, 1.18, .9), (7.1, -3.4, 1.18, .9)]     # x, y, height of the coals, height of the flame
ACT = 1
WHICH = 'desk'
BIG = 1.12           # how much larger the Sphinx is built than it is drawn below: the whole face clears the bars at the top of the planning screen


# ------------------------------------------------------------------ the Sphinx
def head_shape():
    """The sculpt's head as a wall of distances, without its cobra and beard, its nose broken off, and forty-five centuries of wind on it."""
    import cv2
    d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sphinx-head.npz')); R, A, E = d['R'].astype(np.float32), d['A'], d['E']; ny, nx = R.shape; J, I = np.mgrid[0:ny, 0:nx].astype(np.float32)
    def patch(mask, soft=7):    # fill a hole from what lies round it
        m = cv2.dilate(mask.astype(np.uint8), np.ones((9, 9), np.uint8)); f = R.copy(); f[m > 0] = np.nan; known = np.isfinite(f); f = np.where(known, f, 0).astype(np.float32); w = known.astype(np.float32); out, ww = f.copy(), w.copy()
        for s in (3, 7, 15, 31, 61): a, b = cv2.GaussianBlur(f, (0, 0), s), cv2.GaussianBlur(w, (0, 0), s); q = (ww < .5) & (b > .06); out[q] = (a / np.maximum(b, 1e-6))[q]; ww[q] = 1
        k = cv2.GaussianBlur(m.astype(np.float32), (0, 0), soft); k = np.clip(k * 1.6, 0, 1); return R * (1 - k) + cv2.GaussianBlur(out, (0, 0), 3) * k
    fan = 85 * np.clip((J - 395) / 40, 0, 1) + 48 * np.clip(1 - np.abs(J - 352) / 45, 0, 1) + 30
    R = patch((np.abs(I - 551) < fan) & (J > 334) & (J < 470)); R = patch((np.abs(I - 548) < 42) & (J > 16) & (J < 141))
    nose = (np.abs(I - 549) < 14 + 16 * np.clip((292 - J) / 50, 0, 1)) & (J > 226) & (J < 300); flat = patch(nose, 5); chip = .010 * fbm(I * .05, J * .05, octaves=5, seed=5); R = np.where(nose, np.minimum(R, flat + .012 + chip), R); R = cv2.GaussianBlur(R, (0, 0), 1.2)
    for w in (4, ): R = np.maximum(R, .12)
    x = R * np.cos(E)[:, None] * np.sin(A)[None]; y = -R * np.cos(E)[:, None] * np.cos(A)[None]; z = R * np.sin(E)[:, None]
    # weathering: soft beds cut back, hard ones left proud, and the whole surface pitted. The neck has lost the most
    bed = fbm(x * .5, z * 17, octaves=5, seed=7, gain=.6); face = np.exp(-((I - 549) / 170) ** 2) * (J > 140); low = np.clip((150 - J) / 80, 0, 1)
    R = R + .0085 * bed * (1 - .72 * face) - .020 * np.maximum(0, bed) * low + .0055 * fbm(x * 9, y * 9 + 3, z * 9, octaves=5, seed=9) - .010 * np.clip(fbm(x * 6 + 5, y * 6, z * 6, octaves=4, seed=11) - .28, 0, 1) * 3 * (1 - .6 * face)
    x = R * np.cos(E)[:, None] * np.sin(A)[None]; y = -R * np.cos(E)[:, None] * np.cos(A)[None]; z = R * np.sin(E)[:, None]
    return x, y, z

def sphinx(rock, brick, granite, at=(0., 19.0), size=6.9):
    X, Y, Z = head_shape(); ny, nx = X.shape; keep = 70     # what is below this belongs to the collar
    V = np.stack([X * size + at[0], Y * size + at[1], Z * size + 7.15], -1); V = np.concatenate([V, V[:, :1]], 1)
    sheet('head', V[keep:, :, 0], V[keep:, :, 1], V[keep:, :, 2], rock)
    # neck, breast and back: bedded rock, one long loaf, deeply cut where the beds are soft
    a = np.linspace(-math.pi, math.pi, 1500); e = np.linspace(-1.1, math.pi / 2, 640); A, E = np.meshgrid(a, e)
    def loaf(name, c, half, p, seed, cut):
        d = np.stack([np.sin(A) * np.cos(E), -np.cos(A) * np.cos(E), np.sin(E)]); r = (sum(np.abs(d[i] / half[i]) ** p for i in range(3))) ** (-1 / p); x, y, z = (c[i] + r * d[i] for i in range(3))
        w = z + .05 * fbm(x * .35, y * .35, octaves=3, seed=seed + 7); bed = fbm(x * .07 + y * .05, w * 3.1, octaves=6, seed=seed, gain=.66); deep = np.clip(fbm(x * .12, w * 1.15 + 4, octaves=3, seed=seed + 8) * 2.4 - .5, 0, 1); soft_ = (.5 + .5 * np.tanh(bed * 4.5)) * (.35 + .65 * deep) + .55 * deep; soft_ = soft_ * (.7 + .5 * fbm(x * .5, y * .5, z * .8, octaves=4, seed=seed + 9)); fis = np.exp(-(np.abs(fbm(x * .42, y * .42, z * .10, octaves=4, seed=seed + 1)) / .016) ** 2)
        r = r - cut * soft_ - .075 * fis * np.clip(fbm(x * .5, y * .5, z * .7, octaves=3, seed=seed + 5) * 3, 0, 1) + .20 * fbm(x * .55, y * .55, z * .55, octaves=5, seed=seed + 2) + .03 * fbm(x * 3.2, y * 3.2, z * 5, octaves=4, seed=seed + 3); x, y, z = (c[i] + r * d[i] for i in range(3)); return sheet(name, x, y, z, rock)
    loaf('breast', (at[0], at[1] + 8.0, .6), (3.45, 8.7, 4.55), 3.8, 21, .30); loaf('neck', (at[0], at[1] + .95, 4.0), (2.05, 1.85, 2.9), 2.3, 25, .15); loaf('collar', (at[0], at[1] + .72, 5.95), (1.52, 1.30, 1.45), 2.6, 27, .08)
    for sg in (-1, 1): loaf('haunch', (at[0] + sg * 3.3, at[1] + 15, .4), (2.2, 4.2, 4.2), 2.6, 28 + sg, .35)
    # the forelegs, cased in small limestone blocks, repaired more often than anyone has counted
    R = rng(31); C, S, W = [], [], []
    for sg in (-1, 1):
        cx = at[0] + sg * 2.45; y0, y1 = 11.35, 19.4; k = 0; z = -.05
        while z < 1.62:
            h = R.uniform(.105, .145); t = max(0., (z + h / 2 - .95) / .95); inset = .62 * (1 - math.sqrt(max(0, 1 - min(1, t) ** 2.2))) + .05 * (k % 2 == 0); hw = 1.12 - inset; k += 1
            # outline: up one side, round the toes, down the other
            P = [(cx - hw, y1)] ; P += [(cx - hw, y) for y in np.arange(y1, y0 + 1.0, -.1)]
            for u in np.linspace(0, 1, 90): toe = .16 * abs(math.sin(u * math.pi * 4)) ** .6 * (1 - .5 * t); q = math.pi * (1 - u); P.append((cx + hw * math.copysign(abs(math.cos(q)) ** .55, math.cos(q)), y0 + inset + 1.0 - (1.0 + toe) * abs(math.sin(q)) ** .55))
            P += [(cx + hw, y) for y in np.arange(y0 + 1.0, y1, .1)]; P = np.array(P); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s = R.uniform(0, .3)
            while s < L[-1] - .1:
                l = R.uniform(.19, .42); m = np.array([np.interp(s + l / 2, L, P[:, i]) for i in (0, 1)]); n0 = np.array([np.interp(s + .02, L, P[:, i]) for i in (0, 1)]); n1 = np.array([np.interp(min(L[-1], s + l), L, P[:, i]) for i in (0, 1)]); yaw = math.atan2(*(n1 - n0)[::-1])
                if R.random() > .012: C.append((m[0], m[1], z + h / 2)); S.append((l - .009, .32, h - .008)); W.append(yaw + R.normal(0, .012))
                s += l
            z += h
        X, Y = np.meshgrid(np.linspace(-1.04, 1.04, 70), np.linspace(y0 + .12, y1, 220)); sheet('top', cx + X, Y, 1.60 + .20 * (1 - np.abs(X) ** 4) - .5 * smooth((y0 + .6 - Y) / .5) + .05 * fbm(X * 2, Y * 1.4, octaves=5, seed=33 + sg), rock)
    blocks('paws', C, S, brick, rot=W, wear=.022, bump=.012, cuts=(5, 4, 4), seed=34, chip=.5)
    # the slab a prince set up between them. The wind has had the writing
    blocks('stela', [(at[0], 17.35, 1.15)], [(1.45, .34, 2.6)], granite, wear=.05, bump=.02, cuts=(18, 6, 28), seed=36)
    blocks('altar', [(at[0], 14.6, .10), (at[0], 14.6, .42)], [(1.7, 1.5, .3), (1.2, 1.0, .5)], brick, wear=.05, bump=.02, cuts=(9, 9, 5), seed=37)


# ------------------------------------------------------------------ the pyramids
def pyramid(name, at, half, high, mat, casing=None, crown=0., seed=1, flat=0., n=720):
    """Courses of stone in steps, ragged where the casing was carried off for Cairo. crown: the share of the height that still has its casing."""
    u = np.linspace(-1, 1, n + 1); U, W = np.meshgrid(u, u); m = np.maximum(np.abs(U), np.abs(W)); courses = high / .56; x, y = at[0] + U * half, at[1] + W * half; sideways = np.where(np.abs(U) > np.abs(W), y, x)
    h = (1 - m) * courses; h = h + .55 * fbm(sideways * .22, h * .16, octaves=5, seed=seed) + .9 * np.clip(fbm(x * .06, y * .06, h * .05, octaves=4, seed=seed + 1), 0, 1); q = np.floor(h); f = h - q
    top = courses * (1 - flat); step = q + smooth(np.clip((f - .52) / .30, 0, 1)); z = np.minimum(step, top + .4 * fbm(x * .5, y * .5, octaves=3, seed=seed + 2)); worn = np.zeros_like(z)
    if crown: edge = courses * (1 - crown) + 2.6 * fbm(sideways * .16, h * .05, octaves=5, seed=seed + 3); c = smooth((h - edge) / 1.0); slab = (1 - m) * courses + 1.3 + .16 * fbm(x * .5, y * .5, h * .4, octaves=5, seed=seed + 4); z = z * (1 - c) + slab * c; worn = c
    return sheet(name, x, y, at[2] + z * high / courses, mat, {'casing': worn})

def pyramid_mat():
    k = Nodes('pyramid'); p = k.sep(k.P); up = k.sep(k.geo.outputs['Normal'])[2]; a = k.noise(.05, 7, .62); b = k.noise(.45, 8, .7); c = k.noise(3.2, 5, .72)
    col = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', a, .5), k.math('MULTIPLY', b, .5)), .36, .64), (.36, .265, .165), (.60, .465, .305)); col = k.mix(k.math('MULTIPLY', k.ramp(c, .48, .70), .5), col, (.22, .155, .095)); col = k.mix(k.math('MULTIPLY', k.ramp(up, .5, .9), .45), col, (.66, .51, .33))
    v = k.voronoi(1.5, 'DISTANCE_TO_EDGE', vec=k.warp(k.P, 1.4, .2)); col = k.mix(k.math('MULTIPLY', k.ramp(v, .05, .0), .5), col, (.14, .10, .062))
    case = k.mix(k.ramp(k.noise(.35, 8, .68, stretch=(1, 1, .35)), .40, .68), (.72, .62, .47), (.42, .32, .215)); col = k.mix(k.attr('casing'), col, case)
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .8; col = k.mix(k.ramp(ao.outputs['AO'], .85, .3, 0, .6), col, (.09, .062, .04))
    n = k.bump(b, .5, .35); n = k.bump(c, .6, .10, n); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .94, 'Specular IOR Level': .15, 'Normal': n}))


# ------------------------------------------------------------------ the ground
W, BACK = 8.9, 10.2
def ground(x, y):
    """Sand over rock: swept thin round the pavement, banked against the walls, rising west behind the Sphinx."""
    e = np.maximum(np.abs(x) - 4.05, np.abs(y) - 4.8); near = smooth(e / 1.2)
    z = -.15 + near * (.10 + .10 * fbm(x * .35, y * .35, octaves=5, seed=41) + .025 * fbm(x * 1.6, y * 1.6, octaves=5, seed=42)) + .28 * smooth((np.abs(x) - 5.8) / 2.2) * (.7 + .5 * fbm(x * .4, y * .3, octaves=4, seed=43))
    return z + .06 * smooth((y - 9) / 3) + .55 * smooth((y - 19) / 14)
def plateau(x, y):
    """Above the ditch the Sphinx was cut out of: rock and drifted sand, level, climbing slowly to the pyramids."""
    t = np.maximum(0, y - 20); z = 2.7 + 1.0 * smooth((y - 4) / 14) + .030 * t + .9 * fbm(x * .035, y * .035, octaves=5, seed=45) * smooth((np.maximum(np.abs(x) - 11, y - 40)) / 14) + .18 * fbm(x * .5, y * .5, octaves=5, seed=46) + .05 * np.abs(fbm(x * 1.8, y * 1.8, octaves=4, seed=47))
    d = y * .55 - 6 + np.abs(x) * .8; return z - 3.4 * smooth((3.5 - y) / 9.) * 1. - 0 * d

def mirror(name):
    """Groundwater, very still: seen from the player's seat it holds the Sphinx's head upside down."""
    k = Nodes(name); h = k.math('ADD', k.math('MULTIPLY', k.noise(2.6, 3, .5, stretch=(.7, 1.6, 1)), .010), k.math('MULTIPLY', k.noise(13, 3, .55, stretch=(.8, 1.5, 1)), .0010)); n = k.bump(h, .5, 1.)
    bed = k.mix(k.noise(6, 6, .7), (.070, .050, .030), (.16, .115, .070)); col = k.mix(k.ramp(k.math('ADD', k.attr('shallow'), k.math('MULTIPLY', k.math('SUBTRACT', k.noise(9, 5, .7), .5), .3)), .2, .95), (.010, .013, .013), bed)
    d = k.n('BsdfDiffuse'); k.link(col, d.inputs[0]); g = k.n('BsdfGlossy'); g.inputs['Roughness'].default_value = .02; k.link(n, g.inputs['Normal']); fr = k.n('Fresnel'); fr.inputs[0].default_value = 1.333; k.link(n, fr.inputs['Normal']); m = k.n('MixShader')
    k.link(k.math('ADD', k.math('MULTIPLY', fr.outputs[0], 3.2), .10, clamp=True), m.inputs[0]); k.t.links.new(d.outputs[0], m.inputs[1]); k.t.links.new(g.outputs[0], m.inputs[2]); return k.finish(m)

def slab_mat(name, wet=False):
    k = Nodes(name); isl = k.geo.outputs['Random Per Island']; a = k.noise(.9, 8, .64); b = k.noise(6, 8, .70); c = k.noise(55, 4, .74); f = k.math('ADD', k.math('MULTIPLY', a, .5), k.math('MULTIPLY', b, .5))
    col = k.mix(k.ramp(f, .38, .62), (.34, .255, .165), (.68, .565, .405)); col = k.mix(.42, col, k.mix(isl, (.36, .275, .180), (.74, .625, .460))); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(2.2, 8, .72), .52, .70), .5), col, (.26, .185, .12)); col = k.mix(k.math('MULTIPLY', k.ramp(c, .52, .70), .5), col, (.22, .155, .10))
    pit = k.ramp(k.voronoi(17, vec=k.warp(k.P, 7, .06)), .05, .22); pm = k.mix(k.ramp(k.noise(2.6, 5, .7), .44, .60), (1, 1, 1), pit); col = k.mix(.45, col, pm, 'MULTIPLY')
    ck = k.ramp(k.voronoi(.75, 'DISTANCE_TO_EDGE', vec=k.warp(k.P, 5., .16)), .0, .0050); ckm = k.mix(k.ramp(k.noise(.7, 3), .56, .62), (1, 1, 1), ck); col = k.mix(.75, col, ckm, 'MULTIPLY')
    col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(1.1, 9, .72), .45, .60), .85), col, k.mix(k.noise(30, 4, .7), (.44, .31, .185), (.62, .465, .295)))      # sand trodden into it
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .12; col = k.mix(k.ramp(ao.outputs['AO'], .85, .3, 0, .75), col, (.075, .050, .032))
    r = k.math('SUBTRACT', .88, k.math('MULTIPLY', b, .10))
    if wet: p = k.sep(k.P); d = k.math('SUBTRACT', k.math('MAXIMUM', k.math('ABSOLUTE', p[0]), k.math('SUBTRACT', k.math('ABSOLUTE', p[1]), .75)), k.math('MULTIPLY', k.math('SUBTRACT', k.noise(3.4, 6, .7), .5), .55)); q = k.ramp(d, .92, .60); col = k.mix(k.math('MULTIPLY', q, .60), col, k.mix(.62, col, (.03, .022, .014))); r = k.math('SUBTRACT', r, k.math('MULTIPLY', q, .42))
    n = k.bump(a, .3, .05); n = k.bump(b, .5, .020, n); n = k.bump(pm, .6, .012, n); n = k.bump(ckm, .7, .012, n); n = k.bump(c, .5, .005, n); return k.finish(k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .28, 'Normal': n}))

def pavement():
    """The temple's own floor, relaid by feet: a slab to each of the game's squares. Two of them went down the hole in Act III."""
    R = rng(51); wet = ACT >= 3; dust = sand('dust', ripples=.2); m = slab_mat('slab', wet); C, S, A = [], [], []
    for r in range(8):
        for c in range(7):
            if wet and c == 3 and r in (3, 4): continue
            C.append((c - 3, (r - 3.5) + (.25 if r >= 4 else -.25), -.115 + R.normal(0, .0025))); S.append((.978 - abs(R.normal(0, .004)), .978 - abs(R.normal(0, .004)), .23)); A.append(R.normal(0, .0025))
    for c in range(7):
        if not (wet and c == 3): C.append((c - 3, 0, -.118)); S.append((.978, .476, .23)); A.append(0)
    x = -5.9     # the slabs round it are the builders': big, uneven, and going under the sand
    for (xa, xb, ya, yb) in ((-5.6, -3.52, -6.2, 6.2), (3.52, 5.6, -6.2, 6.2), (-3.5, 3.5, 4.27, 6.2), (-3.5, 3.5, -6.2, -4.27)):
        y = ya
        while y < yb - .2:
            d = min(yb - y, R.uniform(.8, 1.5)); x = xa
            while x < xb - .2: l = min(xb - x, R.uniform(.8, 1.7)); C.append((x + l / 2, y + d / 2, -.128 + R.normal(0, .008))); S.append((l - .022, d - .022, .23)); A.append(0); x += l
            y += d
    blocks('paving', C, S, m, rot=A, wear=.020, bump=.0045, cuts=(9, 9, 4), seed=52, chip=.35); mesh('under', [(-5.6, -6.2, -.030), (5.6, -6.2, -.030), (5.6, 6.2, -.030), (-5.6, 6.2, -.030)], [(0, 1, 2, 3)], dust) if not wet else None
    if wet:
        for xs, ys in (((-5.6, -.52), (-6.2, 6.2)), ((.52, 5.6), (-6.2, 6.2)), ((-.52, .52), (1.27, 6.2)), ((-.52, .52), (-6.2, -1.27))): mesh('under', [(xs[0], ys[0], -.030), (xs[1], ys[0], -.030), (xs[1], ys[1], -.030), (xs[0], ys[1], -.030)], [(0, 1, 2, 3)], dust)
        X, Y = np.meshgrid(np.arange(-.56, .561, .012), np.arange(-1.30, 1.301, .012)); d = np.minimum(.50 - np.abs(X), 1.24 - np.abs(Y)) + .10 * fbm(X * 3, Y * 2, octaves=4, seed=54)
        sheet('pool', X, Y, np.full_like(X, -.085), mirror('pool'), {'shallow': 1 - smooth(d / .22)}, index=1)
        rubble('fallen', 26, lambda R: (R.choice((-1, 1)) * R.uniform(.36, .50), R.uniform(-1.2, 1.2)), m, (.05, .16), 55, lambda x, y: -.11)

def temple(mat):
    """What is left of the temple: megaliths of the Sphinx's own rock, eaten back in bands."""
    R = rng(61); C, S, A = [], [], []
    def run(x0, y0, x1, y1, tall, deep=1.35):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); s = 0
        while s < L - .5:
            l = min(L - s, R.uniform(1.25, 2.5)); z = -.25
            for j in range(tall(s / L, R)): h = R.uniform(.62, .95); C.append((x0 + math.cos(a) * (s + l / 2) + R.normal(0, .05), y0 + math.sin(a) * (s + l / 2) + R.normal(0, .05), z + h / 2)); S.append((l - .05, deep * R.uniform(.82, 1.1), h - .03)); A.append(a + R.normal(0, .02)); z += h
            s += l
    side = lambda t, R: 1 + (R.random() < .45 + .6 * t) + (R.random() < 1.1 * max(0, t - .40)) + (R.random() < .8 * max(0, t - .62))
    run(-8.1, -9.5, -8.2, 9.6, side); run(8.1, -9.5, 8.2, 9.6, side); run(-9.8, 10.0, -4.7, 10.0, lambda t, R: 1 + (R.random() < .75 - .5 * t)); run(4.7, 10.0, 9.8, 10.0, lambda t, R: 1 + (R.random() < .25 + .5 * t))
    for x, y, a in ((-6.35, 8.3, .1), (6.5, 8.2, -.2), (-6.45, 1.5, .05), (6.5, .9, .3)): C.append((x, y, .12)); S.append((1.1, 1.0, .75)); A.append(a)
    o = blocks('temple', C, S, mat, rot=A, wear=.055, bump=.035, cuts=(26, 18, 16), seed=62, chip=.9)
    def worn(x, y, z): bed = fbm(x * .15 + y * .1, z * 3.6, octaves=5, seed=63, gain=.6); k = 1 - .055 * np.clip(bed + .3, 0, 1.2) - .02; hole = .10 * np.clip(fbm(x * 1.4, y * 1.4, z * 2.2, octaves=4, seed=64) - .25, 0, 1); cx = np.where(np.abs(x) > 7.2, np.sign(x) * 8.15, x); cy = np.where(np.abs(y - 10) < .9, 10., y); return cx + (x - cx) * (k - hole * 2), cy + (y - cy) * (k - hole * 2), z + .02 * fbm(x * 2, y * 2, octaves=4, seed=65) * (z > .3)
    edit(o, worn)


def neighbours(mat, granite, hz):
    """Beside the ditch: Khafre's valley temple on the left, all square pillars; on the right the brick rooms of the people who did the lifting."""
    R = rng(121); C, S, A, G, T = [], [], [], [], []
    def wall(x0, y0, x1, y1, tall, deep=1.5):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); s = 0
        while s < L - .4:
            l = min(L - s, R.uniform(1.4, 2.8)); x, y = x0 + math.cos(a) * (s + l / 2), y0 + math.sin(a) * (s + l / 2); z = hz(x, y) - .5
            for j in range(max(0, tall + int(round(R.normal(-.2, .75))))): h = R.uniform(.75, 1.05); C.append((x + R.normal(0, .05), y + R.normal(0, .05), z + h / 2)); S.append((l - .05, deep * R.uniform(.85, 1.1), h - .03)); A.append(a + R.normal(0, .015)); z += h
            s += l
    for a, b, c, d, t in ((-14.2, -3, -14.2, 15, 2), (-31, -4, -31, 15, 3), (-14.2, 15, -31, 15, 4), (-14.6, -3.4, -30, -4, 1), (-19.5, 3, -19.5, 11, 2), (-26, 2, -26, 11, 3)): wall(a, b, c, d, t)
    for i in range(3):
        for j in range(5):
            x, y = -21 - i * 1.9, 1.2 + j * 2.5
            if R.random() < .82: h = R.uniform(1.6, 3.4) if R.random() < .3 else 3.5; G.append((x, y, hz(x, y) + h / 2 - .3)); T.append((.95, .95, h))
    for j in range(4): G.append((-22.9, 2.45 + j * 2.5, hz(-22.9, 2.4 + j * 2.5) + 3.6)); T.append((.95, 2.46, .85)) if j != 1 else G.pop()
    G.append((-17.6, 5.2, hz(-17.6, 5.2) + .25)); T.append((2.6, .9, .8))
    o = blocks('valley', C, S, mat, rot=A, wear=.07, bump=.045, cuts=(20, 14, 12), seed=122, chip=.9); blocks('pillars', G, T, granite, wear=.05, bump=.022, cuts=(10, 10, 22), seed=123, chip=.5)
    brick = plaster('mudbrick', (.40, .285, .180), (.24, .165, .100))
    for i in range(5):
        for j in range(6):
            x, y = 14.6 + i * 3.1 + R.normal(0, .15), -3 + j * 3.0 + R.normal(0, .15); w, d = 3.1, 3.0
            for (a, b) in (((x, y), (x + w, y)), ((x, y), (x, y + d))):
                if R.random() < .14: continue
                z = min(hz(*a), hz(*b)) - .3; q = R.uniform(.25, 1.25); brick_wall(f'room{i}{j}', a, b, z, z + q + .9, .36, brick, (.38, .13), seed=130 + i * 6 + j, top=lambda u, z=z, q=q, k=i * 7 + j: z + .35 + q + .55 * float(fbm(np.array([u * .7]), np.array([k * 3.1]), octaves=3, seed=131)[0]), jitter=.012, wear=.018, missing=.02)


# ------------------------------------------------------------------ the scene
def build():
    s = start(); light_groups('day', 'fire'); R = rng(7); st, zen, hor, power, wide, tone = SKY[ACT]
    sky(SUNS[ACT], strength=st, sun=power, size=wide, colour=tone, zenith=zen, horizon=hor, power=.42)
    if ACT == 4:    # the sun itself has only reached the tops: the ground behind us still shades everything lower
        l = bpy.data.lights.new('first', 'SUN'); l.energy = 5.5; l.color = (1., .50, .26); l.angle = .01; o = bpy.data.objects.new('first', l); s.collection.objects.link(o); o.rotation_euler = Vector((.30, -.95, .055)).normalized().to_track_quat('Z', 'Y').to_euler(); o.lightgroup = 'day'
        mesh('night', [(-900, -120, -5), (900, -120, -5), (900, -120, 38), (-900, -120, 38)], [(0, 1, 2, 3)], plain('night', (.2, .2, .25)))
    rock = limestone('rock', light=(.62, .48, .315), dark=(.37, .265, .165), foot=.25, flint=0, chisel=.35); temple_ = limestone('temple', light=(.60, .47, .315), dark=(.33, .24, .155), foot=.1, flint=0, chisel=.5); head = limestone('headrock', light=(.60, .465, .31), dark=(.42, .31, .20), foot=None, flint=0, chisel=.18, strata=.8)
    casing = stone('casing', (.70, .575, .405), (.46, .355, .235), stain=(.24, .165, .10), dust=.35, island=.45, pits=.7, crack=.3); granite = stone('granite', (.30, .205, .165), (.150, .105, .088), stain=(.07, .05, .042), rough=.66, dust=.75, pits=1., island=.6); ground_ = sand('sand', ripples=.7); chip = limestone('chip', light=(.70, .565, .39), dark=(.44, .33, .215), strata=0, flint=0, chisel=.3)
    clay = clay_mat('clay', (.235, .100, .052), (.46, .235, .130)); pale = clay_mat('pale', (.40, .285, .180), (.66, .52, .36))

    pavement(); x = np.r_[np.arange(-11.6, 11.61, .045)]; y = np.arange(-13, 56, .045); X, Y = np.meshgrid(x, y); Z = ground(X, Y); inside = np.maximum(np.abs(X) - 5.2, np.abs(Y) - 5.8) + .35 * fbm(X * .7, Y * .7, octaves=5, seed=71); Z = Z - .30 * smooth(-inside / .5); sheet('sand', X, Y, Z, ground_)
    gz = table(ground, -11, 11, -13, 56, .05); temple(temple_)
    old = set(bpy.data.objects); sphinx(head, casing, granite)
    for o in set(bpy.data.objects) - old: o.matrix_world = Matrix.Translation((0, 10.6 - 11.35 * BIG, -.05)) @ Matrix.Scale(BIG, 4) @ o.matrix_world

    # ---- the ditch it was cut out of, and the desert above
    for sg in (-1, 1): cut_wall(f'ditch{sg}', (sg * 10.9, -12), (0, 1), 65, lambda s, sg=sg: plateau(np.full_like(s, sg * 13.), s - 12) + .25, rock, None, (sg, 0), step=.06, seed=72 + sg, amp=2.4)
    cut_wall('ditchback', (-12, 52), (1, 0), 24, lambda s: plateau(s - 12, np.full_like(s, 54.)) + .2, rock, None, (0, 1), step=.08, seed=75, amp=2.)
    def land(name, x0, x1, y0, y1, d, skip=None):
        X, Y = np.meshgrid(np.arange(x0, x1 + d, d), np.arange(y0, y1 + d, d)); ny, nx = X.shape; i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel(); Q = np.stack([i, i + 1, i + nx + 1, i + nx], -1)
        if skip: Q = Q[~skip(X.ravel()[i] + d / 2, Y.ravel()[i] + d / 2)]
        return mesh(name, np.stack([X, Y, plateau(X, Y)], -1).reshape(-1, 3), Q, ground_, smooth=True)
    land('land', -46, 46, -14, 70, .11, lambda x, y: (np.abs(x) < 11.6) & (y < 52.8)); land('far', -330, 330, 69.8, 420, .8); land('west', -330, -45.8, -14, 70, .8); land('east', 45.8, 330, -14, 70, .8); hz = table(plateau, -45, 45, -14, 70, .1)

    pm = pyramid_mat(); at = lambda turn, far: (far * math.sin(math.radians(turn)), -21 + far * math.cos(math.radians(turn)))     # so many degrees from straight ahead
    left, right = (-26, 25.5) if WHICH == 'desk' else (-12.6, 13.6)     # a tall screen sees less to the sides, so its pyramids stand closer in
    pyramid('khafre', (*at(left, 228), 6.), 29.5, 38.5, pm, crown=.20, seed=81); kx, ky = at(right, 270); pyramid('khufu', (kx, ky, 5.), 37, 46, pm, seed=86, flat=.055)
    for i, (x, y, b) in enumerate(((kx - 46, ky - 66, 6.5), (kx - 33, ky - 67, 6.), (kx - 20.5, ky - 68, 5.6))): pyramid(f'queen{i}', (x, y, plateau(np.array([x * 1.]), np.array([y * 1.]))[0] - .6), b, b * .95, pm, seed=90 + i, flat=.22, n=220)
    C, S = [], []      # streets of flat stone tombs between them
    for i in range(70): x, y = R.uniform(8, 60), R.uniform(80, 178); w, d, h = R.uniform(2.2, 4.2), R.uniform(1.6, 2.6), R.uniform(.7, 1.5); C.append((x, y, float(plateau(np.array([x]), np.array([y]))[0]) + h / 2 - .2)); S.append((w, d, h))
    blocks('mastabas', C, S, chip, wear=.12, bump=.08, cuts=(7, 6, 5), seed=95, chip=.6)

    # ---- fire, stones, and what the diggers left
    coals = glow('coals', (1., .30, .07), 1.5)
    for i, (x, y, z, h) in enumerate(FIRES):
        g0 = gz(x, y) - .05; q = z - g0; lathe('stand', [(.02, 0), (.32, .0), (.33, .06), (.24, .16), (.145, .42 * q), (.13, .62 * q), (.18, .80 * q), (.21, .82 * q), (.02, .82 * q)], pale, 48, .02, i).location = (x, y, g0)
        o = lathe('bowl', [(.02, .0), (.12, .01), (.30, .09), (.41, .22), (.425, .28), (.40, .285), (.37, .22), (.28, .13), (.02, .11)], clay, 56, .02, i + 5); o.location = (x, y, z - .20)
        rubble('coal', 60, lambda R: (lambda a, r: (x + r * math.cos(a), y + r * math.sin(a)))(R.uniform(0, 6.3), .33 * R.random() ** .5), coals, (.03, .10), 40 + i, lambda a, b: z - .02); lamp((x, y, z + .42), {1: 115, 2: 140, 3: 80, 4: 55, 5: 30}[ACT], (1., .47, .15), .16)
    for x, y, p in ((-1.9, 14.0, 46), (1.9, 14.0, 46)):     # two lamps at the slab light the breast from below
        lathe('lamp', [(.02, 0), (.16, .01), (.21, .07), (.19, .075), (.14, .04), (.02, .03)], clay, 30, .02, 9).location = (x * .55, y, gz(x * .55, y) + .02); lamp((x * .55, y - .1, gz(x * .55, y) + .35), p * {1: 4.2, 2: 6.5, 3: 1.6, 4: .8, 5: .25}[ACT], (1., .50, .17), .10)
    if ACT < 4:     # watch fires on the plateau
        for x, y in ((-24, 58), (19, 66), (33, 84)): z = float(plateau(np.array([x * 1.]), np.array([y * 1.]))[0]); rubble('watch', 30, lambda R: (x + R.normal(0, .3), y + R.normal(0, .3)), glow('watch', (1., .42, .12), 14.), (.1, .4), 97, lambda a, b: z); lamp((x, y, z + 1.4), 900, (1., .46, .15), .5)
    rubble('grit', 700, lambda R: next((x, y) for x, y in ((R.uniform(-7.6, 7.6), R.uniform(-10, 9)) for _ in range(999)) if max(abs(x) - 5.0, abs(y) - 5.6) > 0), chip, (.015, .13), 105, gz); rubble('foot', 420, lambda R: (R.choice((-1, 1)) * (7.3 - abs(R.normal(0, .5))), R.uniform(-11, 9.4)), chip, (.04, .34), 106, gz)
    rubble('ditch', 900, lambda R: (R.choice((-1, 1)) * (10.4 - abs(R.normal(0, 1.1))), R.uniform(10.5, 36)), chip, (.05, .5), 107, gz); rubble('breast', 240, lambda R: (R.normal(0, 3.4), 18.9 - abs(R.normal(0, .7))), chip, (.04, .3), 108, gz); rubble('plateau', 14000, lambda R: next((x, y) for x, y in ((R.uniform(-40, 40), R.uniform(-10, 68)) for _ in range(99)) if (abs(x) > 12 or y > 54) and fbm(np.array([x * .16]), np.array([y * .16]), octaves=4, seed=99)[0] > R.uniform(-.35, .45)), chip, (.03, .26), 109, hz)
    neighbours(temple_, granite, hz)
    jar = [(.03, 0), (.13, .03), (.27, .26), (.31, .50), (.25, .76), (.125, .90), (.115, 1.0), (.155, 1.06), (.13, 1.065), (.09, .97), (.02, .8)]
    for i, (x, y, q, m) in enumerate(((-6.6, 6.9, .8, clay), (-7.0, 6.6, .6, pale), (6.7, 7.0, .75, pale), (6.6, -1.6, .7, clay), (6.95, -1.95, .5, pale), (-6.7, -5.2, .7, pale))): o = lathe('jar', jar, m, 40, .04, 110 + i); o.location = (x, y, gz(x, y) - .04); o.scale = (q, q, q)


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    if which[-1].isdigit(): ACT = int(which[-1]); which = which[:-1]
    WHICH = which
    if WHICH == 'phone': BIG = 1.32     # a tall screen has the room
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('horizon', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
