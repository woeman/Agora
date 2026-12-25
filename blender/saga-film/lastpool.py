"""The Last Pool: the Guelta d'Archei in the Ennedi, Chad. python3 lastpool.py <desk|phone> <height> <samples> <out.exr> [crop]

A pavement of jointed sandstone on the floor of a canyon, with one natural basin of black water in the middle of it. The walls are
real relief: buttresses between vertical joints, beds with their own cross-bedding, spalled hollows, flared feet and a scoured,
stained waterline. One shaft of sun comes in over the unseen front of the canyon; everything else is lit by what the rock throws back.
"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, gaussian_filter1d

SUN = (.34, -.58, .74)      # towards the sun: high, from the front right. The arena's module must use the same
POOL = -.045                # the little pool in the floor; the floor is 0
GUELTA = -1.05              # the long pool behind
DETAIL = float(os.environ.get('DETAIL', 1))
F32 = np.float32
smooth = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))


def line_noise(q, seed):
    """One-dimensional noise with sharp little steps, for bedding."""
    return value_noise(q, np.full_like(q, .37), seed=seed)


# ------------------------------------------------------------------ materials
def quick(k, full, plain_colour):
    """Light that has already bounced off something sees only the rock's average colour, which halves the rendering time."""
    d = k.n('BsdfDiffuse'); k.link(plain_colour, d.inputs[0]); m = k.n('MixShader'); k.t.links.new(k.n('LightPath').outputs['Is Diffuse Ray'], m.inputs[0]); k.t.links.new(full.outputs[0], m.inputs[1]); k.t.links.new(d.outputs[0], m.inputs[2]); return k.finish(m)


def cliff(name, obj=False, pale=0.):
    """Ennedi sandstone: orange where it is fresh, wine red with age, and black varnish let down from the ledges."""
    k = Nodes(name); P = k.n('TexCoord').outputs['Object'] if obj else k.P; z = k.sep(k.P)[2]
    a = k.noise(.23, 6, .6, vec=P); b = k.noise(2.1, 8, .66, vec=P); c = k.noise(26, 6, .72, vec=P); lam = k.attr('lam')
    f = k.math('ADD', k.math('MULTIPLY', a, .6), k.math('MULTIPLY', b, .4))
    col = k.mix(k.ramp(f, .34, .66), (.40, .150, .058), (.62, .315, .140))
    col = k.mix(k.math('MULTIPLY', k.ramp(k.attr('tone'), .0, 1.), .55), col, (.70, .42, .215))
    # bedding: each lamina its own shade
    l1 = k.noise(5.5, 5, .68, vec=k.warp(P, .7, .35), stretch=(.10, .10, 1.)); l2 = k.noise(24, 4, .7, vec=k.warp(P, .7, .35), stretch=(.06, .06, 1.))
    col = k.mix(k.math('MULTIPLY', k.ramp(k.math('ADD', k.math('MULTIPLY', l1, .6), k.math('MULTIPLY', lam, .4)), .42, .64), .40), col, (.255, .088, .042))
    col = k.mix(k.math('MULTIPLY', k.ramp(l2, .54, .70), .30), col, (.76, .50, .28))
    fresh = k.attr('fresh'); col = k.mix(k.math('MULTIPLY', fresh, .60), col, k.mix(b, (.62, .33, .15), (.80, .53, .31)))
    if pale: col = k.mix(pale, col, k.mix(b, (.60, .40, .235), (.76, .56, .36)))
    # varnish curtains, fine streaks inside the broad ones
    s1 = k.noise(1.5, 6, .62, vec=P, stretch=(1, 1, .055), distort=.12); s2 = k.noise(6.5, 5, .66, vec=P, stretch=(1, 1, .035), distort=.10)
    v = k.math('ADD', k.math('MULTIPLY', k.attr('varn'), 1.), k.math('ADD', k.math('MULTIPLY', k.math('SUBTRACT', s1, .5), 1.25), k.math('MULTIPLY', k.math('SUBTRACT', s2, .5), 1.05)))
    vv = k.math('MULTIPLY', k.ramp(v, .38, .78), k.math('SUBTRACT', 1, k.math('MULTIPLY', k.ramp(c, .52, .74), .45)))
    col = k.mix(k.math('MULTIPLY', vv, .90), col, k.mix(b, (.040, .024, .022), (.105, .052, .040)))
    wash = k.math('MULTIPLY', k.ramp(s1, .60, .78), .42 if not obj else .1); col = k.mix(wash, col, (.74, .50, .30))    # pale salts washed down between
    # the clean, flood-scoured foot, then the black tide-mark
    if not obj:
        q = k.math('SUBTRACT', z, k.math('ADD', GUELTA + .62, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.55, 5), .5), .75)))
        scour = k.math('MULTIPLY', k.ramp(q, 1.15, .25), .62); col = k.mix(scour, col, k.mix(b, (.50, .30, .165), (.70, .475, .29)))
        tide = k.ramp(q, .10, -.10); col = k.mix(k.math('MULTIPLY', tide, .93), col, k.mix(k.noise(3.2, 6, .7, stretch=(1, 1, 2.5)), (.018, .013, .011), (.085, .056, .038)))
        line = k.math('MULTIPLY', k.ramp(q, .05, .10), k.ramp(q, .21, .13)); col = k.mix(k.math('MULTIPLY', line, .5), col, (.72, .60, .44))
    col = k.mix(k.math('MULTIPLY', k.attr('crev'), .8), col, (.050, .022, .015))
    up = k.sep(k.geo.outputs['Normal'])[2]; dust = k.math('MULTIPLY', k.ramp(up, .62, .95), k.ramp(k.noise(1.3, 6, .65), .34, .62, .10, .75)); col = k.mix(dust, col, k.mix(b, (.58, .375, .205), (.72, .51, .31)))
    n = k.bump(k.math('ADD', l1, k.math('MULTIPLY', b, .6)), .55, .085); n = k.bump(l2, .55, .028, n); n = k.bump(c, .50, .020, n); n = k.bump(k.noise(120, 3, .75, vec=P), .35, .004, n)
    r = k.math('SUBTRACT', .90, k.math('MULTIPLY', vv, .28))
    return quick(k, k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .32, 'Normal': n}), k.mix(k.ramp(k.attr('varn'), .25, 1.), (.60, .285, .125), (.20, .085, .045)))


def pavement(name):
    """The floor: scoured pale sandstone with the bedding showing as flowing lines, sand in its joints, dark round the water."""
    k = Nodes(name); P = k.P; a = k.noise(.5, 6, .6); b = k.noise(5.5, 8, .68); c = k.noise(48, 5, .74)
    col = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', a, .55), k.math('MULTIPLY', b, .45)), .34, .66), (.330, .168, .086), (.485, .280, .150))
    t = k.attr('tone'); col = k.mix(.60, col, k.mix(t, (.59, .50, .46), (1., 1., 1.)), 'MULTIPLY'); vn = k.math('MULTIPLY', k.ramp(k.math('ADD', k.math('MULTIPLY', a, .7), k.math('ADD', k.math('MULTIPLY', b, .35), k.math('MULTIPLY', t, -.10))), .50, .64), .50); col = k.mix(vn, col, k.mix(b, (.135, .062, .040), (.255, .125, .078)))
    fl = k.attr('flake'); col = k.mix(k.math('MULTIPLY', k.ramp(fl, .5, 1.), .30), col, (.62, .40, .23))
    col = k.mix(k.math('MULTIPLY', k.attr('chip'), .62), col, (.075, .036, .022)); col = k.mix(k.math('MULTIPLY', k.ramp(fl, .5, 0.), .35), col, (.24, .115, .062)); col = k.mix(k.math('MULTIPLY', k.ramp(t, .72, 1.), .3), col, (.66, .47, .29))
    lam = k.attr('lam'); col = k.mix(k.math('MULTIPLY', k.ramp(lam, .50, .82), .30), col, (.265, .125, .064)); col = k.mix(k.math('MULTIPLY', k.ramp(lam, .36, .16), .16), col, (.70, .52, .335))
    # iron stain and old water marks
    st = k.ramp(k.noise(.95, 7, .66, distort=.4), .54, .70); col = k.mix(k.math('MULTIPLY', st, .42), col, (.185, .082, .045)); col = k.mix(k.math('MULTIPLY', k.ramp(c, .55, .72), .35), col, (.17, .092, .052))
    pit = k.ramp(k.voronoi(21, vec=k.warp(P, 4, .10)), .05, .26); pm = k.ramp(k.noise(1.9, 5), .52, .66); pith = k.mix(pm, (1, 1, 1), pit); col = k.mix(.55, col, pith, 'MULTIPLY')
    j = k.attr('joint'); col = k.mix(k.math('MULTIPLY', j, .94), col, (.030, .015, .009))
    hair = k.ramp(k.voronoi(.85, 'DISTANCE_TO_EDGE', vec=k.warp(P, 1.6, .5)), .0, .007); hm = k.ramp(k.noise(.8, 4), .50, .58); hair_h = k.math('SUBTRACT', 1, k.math('MULTIPLY', hm, k.math('SUBTRACT', 1, hair))); hair = k.mix(hm, (1, 1, 1), hair); col = k.mix(.8, col, hair, 'MULTIPLY')
    sandc = k.mix(k.noise(1.1, 7, .62), (.365, .205, .102), (.515, .320, .175)); grains = k.noise(150, 3, .75); sandc = k.mix(k.math('MULTIPLY', k.ramp(grains, .5, .72), .35), sandc, (.22, .115, .058)); sandc = k.mix(k.math('MULTIPLY', k.ramp(c, .56, .74), .35), sandc, (.24, .125, .062)); sd = k.attr('sand')
    edge = k.ramp(k.math('ADD', sd, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(13, 6, .7), .5), .75)), .40, .60); col = k.mix(edge, col, sandc)
    wet = k.attr('wet'); w = k.ramp(k.math('ADD', wet, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(12, 7, .74), .5), .9)), .36, .56)
    crust = k.attr('crust'); col = k.mix(k.math('MULTIPLY', k.ramp(k.math('ADD', crust, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(11, 6, .7), .5), .7)), .45, .95), .20), col, (.60, .45, .30))
    col = k.mix(k.math('MULTIPLY', w, .86), col, k.mix(b, (.060, .034, .020), (.130, .082, .046)))
    n = k.bump(b, .60, .035); n = k.bump(lam, .55, .012, n); n = k.bump(k.noise(17, 6, .72), .55, .016, n); n = k.bump(k.math('ADD', hair_h, k.math('MULTIPLY', edge, 1.), clamp=True), .6, .015, n); n = k.bump(k.math('MULTIPLY', k.noise(6.5, 5, .62), edge), .8, .060, n); n = k.bump(pith, .7, .014, n); n = k.bump(k.math('MULTIPLY', k.noise(30, 4, .7), w), .5, .010, n); n = k.bump(k.mix(edge, c, k.math('MULTIPLY', grains, .6)), .70, .010, n)
    r = k.math('SUBTRACT', .88, k.math('MULTIPLY', w, .52))
    return quick(k, k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': k.math('ADD', .25, k.math('MULTIPLY', w, .3)), 'Normal': n}), k.mix(0., (.50, .295, .155), (0, 0, 0)))


def black_water(name, small=False):
    """Still water, black with age, that carries the walls and the sky. The shallows at the edge show the drowned rock."""
    k = Nodes(name); s = 3.2 if small else .9
    h = k.math('ADD', k.math('MULTIPLY', k.noise(s, 4, .5, stretch=(.8, 1.7, 1), distort=.2), .020 if small else .060), k.math('MULTIPLY', k.noise(s * 5, 3, .55, stretch=(.8, 1.6, 1)), .0022 if small else .010))
    ruff = k.ramp(k.noise(.16, 4, .6, stretch=(1, 1.6, 1)), .44, .62, .15, 1.) if not small else .55
    n = k.bump(k.math('MULTIPLY', h, ruff), .5, 1.)
    if small:    # the water leans the least bit towards the bend, so the sunlit cliff and its skyline lie in the far half and the sky in the near one
        y = k.math('ADD', k.sep(k.P)[1], k.math('MULTIPLY', k.math('SUBTRACT', k.noise(2.2, 3), .5), .55)); lean = k.n('CombineXYZ'); k.link(k.ramp(y, -.75, 1.45, .01, .235), lean.inputs[1]); ad = k.n('VectorMath', operation='ADD'); k.link(n, ad.inputs[0]); k.link(lean.outputs[0], ad.inputs[1]); nz = k.n('VectorMath', operation='NORMALIZE'); k.link(ad.outputs[0], nz.inputs[0]); n = nz.outputs[0]
    sh = k.attr('shallow'); bed = k.mix(k.noise(6, 6, .7), (.030, .019, .010), (.085, .052, .026)); col = k.mix(k.ramp(k.math('ADD', sh, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(9, 5, .7), .5), .35)), .15, .9), (.0055, .0085, .0095), bed)
    d = k.n('BsdfDiffuse'); k.link(col, d.inputs[0]); g = k.n('BsdfGlossy'); g.inputs['Roughness'].default_value = .025 if small else .035; g.inputs[0].default_value = (1, 1, 1, 1); k.link(n, g.inputs['Normal'])
    if small: k.link(k.mix(k.ramp(y, -.2, .75), (1, 1, 1), (.62, .47, .38)), g.inputs[0])
    fr = k.n('Fresnel'); fr.inputs[0].default_value = 1.333; k.link(n, fr.inputs['Normal']); m = k.n('MixShader')
    k.link(k.math('ADD', k.math('MULTIPLY', fr.outputs[0], 4.0 if small else 1.7), .08 if small else .02, clamp=True), m.inputs[0]); k.t.links.new(d.outputs[0], m.inputs[1]); k.t.links.new(g.outputs[0], m.inputs[2]); return k.finish(m)


# ------------------------------------------------------------------ the walls
def cells(x, y, step, seed, jitter=.46):
    """Broken plates: distance to the nearest edge, a number for each plate, and the plate's own centre."""
    R = rng(seed); a, b = np.meshgrid(np.arange(x.min() - 3 * step, x.max() + 3 * step, step), np.arange(y.min() - 3 * step, y.max() + 3 * step, step)); a = a + (np.arange(a.shape[0]) % 2)[:, None] * step * .5
    S = np.stack([a.ravel(), b.ravel()], -1) + R.uniform(-jitter, jitter, (a.size, 2)) * step
    d, i = cKDTree(S).query(np.stack([x.ravel(), y.ravel()], -1), k=2, workers=2); e = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.linalg.norm(S[i[:, 0]] - S[i[:, 1]], axis=1) + 1e-9)
    return e.reshape(x.shape).astype(F32), i[:, 0].reshape(x.shape), S


def spans(q, total, lo, hi, R):
    """Cut a line into uneven lengths: which piece q falls in, how far through it, and the piece's length."""
    e = [-3.]
    while e[-1] < total + 3: e.append(e[-1] + lo + (hi - lo) * R.random() ** 1.4)
    e = np.array(e); i = np.clip(np.searchsorted(e, q) - 1, 0, len(e) - 2); w = e[i + 1] - e[i]; return i, np.clip((q - e[i]) / w, 0, 1), w


def curve(P, ds):
    P = np.array(P, float); t = np.linspace(0, len(P) - 1, (len(P) - 1) * 60 + 1); i = np.minimum(t.astype(int), len(P) - 2); f = (t - i)[:, None]
    p0, p1, p2, p3 = P[np.maximum(i - 1, 0)], P[i], P[i + 1], P[np.minimum(i + 2, len(P) - 1)]
    C = .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; q = np.arange(0, s[-1], ds); return np.stack([np.interp(q, s, C[:, j]) for j in range(C.shape[1])], -1), q


def wall(name, path, mat, seed, high=26., ds=.05, side=1, lean=.10, major=(4.2, 8.5), bulge=1.5, foot=GUELTA - .6, flare=1.1, slants=(), varnish=0., top=(.75, 1.), scale=1., low=None):
    """A canyon wall along path [(x, y), ...]; side=1 if the canyon lies to the left of the way it runs."""
    ds = ds / DETAIL; C, s = curve(path, ds); T = np.gradient(C, axis=0); T = np.stack([gaussian_filter1d(T[:, j], 1.2 / ds) for j in (0, 1)], -1); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([-T[:, 1], T[:, 0]], -1) * side
    R = rng(seed); L = s[-1]; rows = np.arange(0, high + 7, ds * 1.15); S, A = np.meshgrid(s.astype(F32), rows.astype(F32)); k = 1 / scale
    # major joints: the buttresses. They wander a little as they climb, and some die out.
    sw = S + scale * (.95 * fbm(S * .10 * k, A * .085 * k, octaves=3, seed=seed + 1) + .16 * fbm(S * .9 * k, A * .55 * k, octaves=3, seed=seed + 2))
    i1, u1, w1 = spans(sw, L, *[m * scale for m in major], R); cell = R.random(i1.max() + 2).astype(F32); off = R.normal(0, .55, i1.max() + 2).astype(F32); fall = R.random(i1.max() + 2).astype(F32)
    H = high * (top[0] + (top[1] - top[0]) * cell[i1]) + 1.1 * fbm(S * .5 * k, A * 0, octaves=4, seed=seed + 3); H = H if low is None else H * np.interp(S, *low); H = gaussian_filter(H.astype(F32), (0, .22 / ds))
    rr = 1.7 * scale; over = np.clip(A - (H - rr), 0, None); th = np.minimum(over / rr, np.pi / 2); Z = np.minimum(A, H - rr) + rr * np.sin(th); back = rr * (1 - np.cos(th)) + np.maximum(0, over - rr * np.pi / 2)
    rnd = lambda u, p: 1 - np.abs(2 * u - 1) ** p
    D = np.minimum(w1 * .24, bulge * scale) * (rnd(u1, 2.3) - .5) + off[i1] * scale
    e1 = np.minimum(u1, 1 - u1) * w1; open1 = .55 + .45 * fbm(S * .15 * k, A * .13 * k, octaves=2, seed=seed + 4); cleft = np.exp(-(e1 / (.13 * scale)) ** 1.1) * open1; D = D - .95 * scale * cleft
    # minor joints, which come and go
    i2, u2, w2 = spans(sw * 1.0 + scale * .35 * fbm(S * .4 * k, A * .3 * k, octaves=2, seed=seed + 5), L, 1.2 * scale, 3.4 * scale, R); m2 = smooth((fbm(S * .16 * k, A * .10 * k, octaves=3, seed=seed + 6) + .30) * 2.2); e2 = np.minimum(u2, 1 - u2) * w2
    D = D + scale * m2 * (.34 * (rnd(u2, 2.6) - .5) + .16 * R.normal(0, 1, i2.max() + 2)[i2]); c2 = np.exp(-(e2 / (.055 * scale)) ** 1.1) * m2; D = D - .30 * scale * c2
    # great slanting fractures: everything below one of them has slid away or been cut back
    for s0, z0, ang, amp, reach in slants:
        q = (S - s0) * math.sin(ang) - (Z - z0) * math.cos(ang) + .35 * scale * fbm(S * .35 * k, Z * .35 * k, octaves=3, seed=seed + 7); along = (S - s0) * math.cos(ang) + (Z - z0) * math.sin(ang)
        D = D - amp * smooth(q / (.22 * scale) + .5) * np.exp(-np.maximum(q, 0) / (reach * .55)) * smooth(1.6 - np.abs(along) / reach)
    # the beds: each has its own thickness, set-back, shoulder and slope of cross-bedding
    zw = Z + scale * (.55 * fbm(S * .07 * k, Z * 0, octaves=3, seed=seed + 8) + .10 * fbm(S * .8 * k, Z * .8 * k, octaves=3, seed=seed + 9) + .35 * (cell[i1] - .5)) + .030 * S
    ib, ub, wb = spans(zw, high + 8, 1.6 * scale, 7.5 * scale, R); nb = ib.max() + 2; step = R.normal(0, .17, nb); dip = np.where(np.arange(nb) % 2, 1, -1) * R.uniform(.10, .46, nb); hard = R.random(nb)
    mb = smooth((fbm(S * .22 * k, Z * .25 * k, octaves=3, seed=seed + 10) + .30) * 1.7); eb = np.minimum(ub, 1 - ub) * wb
    D = D + scale * mb * (step[ib] * 1.25 + .10 * (rnd(ub, 5.0) - .6)) - scale * (.10 * np.exp(-(eb / (.05 * scale)) ** 1.0) * mb); D = D - (Z - foot) * lean
    # spalls: plates that have come off along the bedding and the joints, leaving shallow hollows with crisp upper lips
    wx = S + scale * .30 * fbm(S * .7 * k, Z * .7 * k, octaves=3, seed=seed + 11); wz = Z * .62 + scale * .22 * fbm(S * .7 * k, Z * .7 * k, octaves=3, seed=seed + 12)
    fresh = np.zeros_like(D)
    for st, amp, cut, sd in ((2.6, .42, .74, 1), (1.0, .17, .66, 2), (.42, .075, .60, 3)):
        e, i, Q = cells(wx, wz, st * scale, seed + 20 + sd); r = R.random(len(Q)); tilt = R.normal(0, .16, (len(Q), 2)); on = r[i] > cut; dx, dz = wx - Q[i, 0], (wz - Q[i, 1]) / .62
        cutd = amp * scale * (.35 + .65 * (r[i] - cut) / (1 - cut)) * smooth(e / (.10 * st * scale)) + on * 0; plane = tilt[i, 0] * dx + tilt[i, 1] * dz
        D = D - on * cutd + (~on) * plane * .42 * smooth(e / (.18 * st * scale)); fresh = np.maximum(fresh, on * smooth(e / (.08 * st * scale)) * (r[i] - cut) / (1 - cut))
    # the feet: flared like a root, then undercut where the floods run
    zf = Z - foot; D = D + flare * scale * (.45 + .75 * cell[i1]) * np.exp(-np.maximum(zf - .6, 0) / (1.5 * scale)) * rnd(u1, 2.0); D = D - .40 * np.exp(-((zf - .75) / .34) ** 2) * (.6 + .4 * fbm(S * .5, Z * 0, octaves=2, seed=seed + 13))
    D = gaussian_filter(D.astype(F32), .045 * scale / ds)
    # cross-bedding and the grain of the rock, laid on crisp
    a = dip[ib]; q = (zw + a * S * (1 + .25 * fbm(S * .12 * k, Z * .1 * k, octaves=2, seed=seed + 14)) + scale * .10 * fbm(S * .9 * k, Z * .9 * k, octaves=3, seed=seed + 15)) * k + ib * 7.3
    l1, l2, l3 = line_noise(q * 2.6, seed + 30), line_noise(q * 7.5, seed + 31), line_noise(q * 19, seed + 32); lam = .5 * l1 + .32 * l2 + .22 * l3; gr = .35 + .65 * smooth((fbm(S * .3 * k, Z * .3 * k, octaves=3, seed=seed + 16) + .45) * 1.5)
    D = D + scale * gr * (.050 * l1 + .034 * np.abs(l2) + .017 * l3) + scale * (.055 * fbm(S * 1.1 * k, Z * 1.1 * k, octaves=5, seed=seed + 17) + .016 * fbm(S * 6 * k, Z * 6 * k, octaves=4, seed=seed + 18))
    # where varnish runs: let down from each ledge, more in some seasons' curtains than others, none on fresh scars
    reg = fbm(S * .11 * k, Z * .07 * k, octaves=3, seed=seed + 40); cur = fbm(S * 1.0 * k + ib * 3.1 * .35, Z * .07 * k, octaves=4, seed=seed + 41); down = np.exp(-(1 - ub) * wb / (1.9 * scale)) * mb
    varn = .32 + varnish + .62 * reg + .42 * cur + .34 * down * hard[ib] - .38 * fresh - .55 * np.exp(-np.maximum(zf - 1.1, 0) / (1.0 * scale)) + .25 * smooth((Z - high * .35) / (high * .5))
    crev = np.clip(cleft * .8 + c2 * .8 + .5 * mb * np.exp(-(eb / (.035 * scale))), 0, 1); D = D - back; X = C[None, :, 0] + N[None, :, 0] * D; Y = C[None, :, 1] + N[None, :, 1] * D; ny, nx = X.shape; i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel(); q = np.stack([i, i + 1, i + nx + 1, i + nx], -1); q = q if side > 0 else q[:, ::-1]
    return mesh(name, np.stack([X, Y, Z + foot], -1).reshape(-1, 3), q[:, ::-1], mat, smooth=True, attrs={'varn': varn.ravel(), 'lam': np.clip(.5 + .7 * lam, 0, 1).ravel(), 'tone': (.6 * cell[i1] * hard[ib] + .3 * hard[ib]).ravel(), 'fresh': np.clip(fresh, 0, 1).ravel(), 'crev': crev.ravel()})


# ------------------------------------------------------------------ the floor
def basin(x, y):
    """How far inside the little pool a point is: positive in the water. It keeps to the two centre squares."""
    a = np.arctan2(y / 1.25, x / .5); hx = .555 + .040 * np.sin(2.1 * y + .6) + .055 * fbm(y * 2.4 + 3, np.sign(x) * 4. + 0 * y, octaves=3, seed=51); hy = 1.315 + .055 * fbm(x * 2.6, np.sign(y) * 5. + 0 * x, octaves=3, seed=52)
    p = 3.5; r = (np.abs(x / hx) ** p + np.abs(y / hy) ** p) ** (1 / p); return (1 - r) * np.minimum(hx, .62) + .012 * fbm(x * 6, y * 6, octaves=3, seed=53)


# the joints: (axis, where, from, to, how open). First the game's own squares, then the way the rock goes on beyond them
JOINTS = [('v', c - 3.5, s0, s1, 1.) for c in range(8) for s0, s1 in ((.25, 4.25), (-4.25, -.25))] + [('v', c - 3.5, -.25, .25, .30) for c in range(8)] + [('h', q * (.25 + r), -3.5, 3.5, 1.) for r in range(5) for q in (-1, 1)] + \
    [('h', 4.25, 3.5, 5.0, .8), ('h', 1.25, 3.5, 7.0, .9), ('h', -.25, 3.5, 5.6, .7), ('h', -2.25, 3.5, 7.4, .9), ('h', -4.25, 3.5, 5.2, .8), ('h', 4.25, -7.2, -3.5, .9), ('h', 2.25, -5.2, -3.5, .7), ('h', .25, -7.6, -3.5, .9), ('h', -1.25, -5.4, -3.5, .7), ('h', -3.25, -7.2, -3.5, .9), ('h', -4.25, -5.0, -3.5, .6),
     ('v', 5.08, -2.25, 1.25, .8), ('v', 4.86, 1.25, 6.4, .8), ('v', 5.3, -7.4, -2.25, .8), ('v', -5.16, .25, 4.25, .8), ('v', -5.4, -3.25, .25, .7), ('v', -4.94, -7.6, -3.25, .8), ('v', -3.5, 4.25, 7.2, .8), ('v', -1.5, 4.25, 6.0, .7), ('v', .5, 4.25, 7.6, .9), ('v', 2.5, 4.25, 6.1, .7), ('v', 3.5, -7.5, -4.25, .7), ('v', 1.5, -5.9, -4.25, .8), ('v', -.5, -7.9, -4.25, .9), ('v', -2.5, -6.0, -4.25, .7),
     ('h', 5.42, -4.8, .5, .8), ('h', 5.86, .5, 4.9, .8), ('h', -5.62, -4.9, 3.5, .8), ('h', -6.05, 3.5, 6.6, .7)]

def floor_height(x, y):
    """The pavement, the ledges it breaks down in, and the sand that lies against them."""
    out = np.maximum(np.abs(x) - 5.95 - .55 * fbm(y * .33 + 3, x * .12, octaves=4, seed=61), np.abs(y - .1) - 6.45 - .50 * fbm(x * .30, y * .12, octaves=4, seed=62)) + .16 * fbm(x * 1.6, y * 1.6, octaves=4, seed=63) + 4.5 * smooth((y - 6.55 - .5 * fbm(x * .5, y * 0, octaves=3, seed=60)) / 1.7)
    rock = np.zeros_like(x); lip = np.zeros_like(x)
    for at, drop, sd in ((0., .20, 1), (1.05, .26, 2), (2.3, .30, 3), (3.5, .4, 4)):     # ledges, each a bed; undercut a little, rounded above
        q = out - at - .42 * fbm(x * .55, y * .55, octaves=4, seed=64 + sd) * (at > 0); rock = rock - drop * smooth(q / .10) - .035 * np.exp(-np.maximum(-q, 0) / .16) * (q < 0); lip = np.maximum(lip, np.exp(-((q - .10) / .07) ** 2))
    rock = rock + .045 * smooth(out) * fbm(x * .8, y * .8, octaves=5, seed=69)
    wx = x + .030 * fbm(x * 1.1, y * 1.1, octaves=4, seed=71) + .006 * fbm(x * 9, y * 9, octaves=2, seed=72); wy = y + .030 * fbm(x * 1.1 + 9, y * 1.1, octaves=4, seed=73) + .006 * fbm(x * 9, y * 9 + 5, octaves=2, seed=74)
    g = np.full_like(x, 9.); open_ = np.zeros_like(x)
    for ax, at, a, b, w in JOINTS:
        p, t = (wx, wy) if ax == 'v' else (wy, wx); d = np.hypot(p - at, np.maximum(0, np.maximum(a - t, t - b))); near = d < g; g = np.where(near, d, g); open_ = np.where(near, w, open_)
    keep = open_ * (.80 + .35 * fbm(x * 1.0, y * 1.0, octaves=3, seed=75)); wj = .0150 + .015 * np.clip(keep, 0, 1.2)
    chip = .030 * np.maximum(0, fbm(x * 5, y * 5, octaves=4, seed=76) - .12); joint = np.clip(1.25 - g / (wj + chip), 0, 1) * np.clip(keep * 1.3, 0, 1); pillow = np.exp(-g / .045) * np.clip(keep, 0, 1)
    ix, iy = np.floor(wx + 3.5), np.where(np.abs(wy) < .25, 40, np.floor(np.abs(wy) - .25) + 10 * (wy > 0)); on = (np.abs(wx) < 3.5) & (np.abs(wy) < 4.25); R = rng(77); tb = R.random(4000); tone = np.where(on, tb[(ix * 53 + iy * 7).astype(int) % 4000], tb[(np.floor(wx / 1.7) * 31 + np.floor(wy / 2.1) * 17).astype(int) % 4000] * .6 + .2)
    # bedding on the flat: long flowing contours, a little different from one block to the next
    q = .55 * fbm(x * .15 + 2, y * .12, octaves=2, seed=81) + .30 * x + .21 * y + .030 * fbm(x * 1.6, y * 1.6, octaves=4, seed=82) + .05 * tone; lam = np.clip(.5 + .55 * line_noise(q * 9, 83) + .30 * line_noise(q * 31, 84), 0, 1)
    # thin sheets of rock flaking away along the bedding: little steps with ragged, crisp edges
    fh = (.9 * fbm(x * .42 + 7, y * .36, octaves=7, seed=78, gain=.60) + .30 * lam + .9 * tone) * 2.1; fi = np.floor(fh); chipline = np.exp(-(np.minimum(fh - fi, fi + 1 - fh) / .018)); flake = fi + smooth((fh - fi - .95) / .05); flake = np.clip(flake / 4 + .35, 0, 1)
    spall = smooth((fbm(x * 3.1, y * 3.1, octaves=4, seed=79) - .30) * 7) * smooth((.13 - g) / .05) * np.clip(keep, 0, 1)
    z = rock - .012 + .020 * (flake - .5) - .016 * spall - .012 * pillow - .064 * joint * (1 - .95 * smooth((basin(x, y) + .15) / .07)) + .0035 * (tone - .5) + .0030 * fbm(x * 2.4, y * 2.4, octaves=5, seed=85) + .0030 * (lam - .5)
    # solution pits here and there
    e, i, Q = cells(x, y, 1.15, 86); r = R.random(len(Q)); rad = .05 + .13 * r[i] ** 3; d = np.hypot(x - Q[i, 0], (y - Q[i, 1]) * 1.2) / rad; pit = (r[i] > .62) * np.exp(-d ** 4); z = z - .012 * pit
    # the basin: a rounded lip going down steeply, one lower shelf, a dark bottom
    b = basin(x, y); z = z - .012 * np.exp(-np.maximum(-b, 0) / .035) * (b < 0) - np.where(b > 0, .012 + .13 * smooth(b / .030) + .25 * smooth((b - .09) / .16), 0)
    # sand: thin in the joints and the lee of ledges, deep further out; it rises to the walls
    rim = smooth((9.3 - np.abs(x)) / .8) * smooth((9.0 - y) / .8); dune = bed(x, y) + rim * (.020 * np.sin(x * 13 + y * 30 + 6 * fbm(x * .5, y * .5, octaves=3, seed=88)) * smooth(fbm(x * .4, y * .4, octaves=3, seed=89) * 2.5 + .3) + .024 * fbm(x * 2.1, y * 2.1, octaves=5, seed=92, gain=.6))
    e, i, Q = cells(x, y, .21, 98, .5); r = R.random((len(Q), 2)); d = np.hypot(x - Q[i, 0], y - Q[i, 1]) / (.045 + .035 * r[i, 0]); tr = smooth(fbm(x * .35 + 5, y * .35, octaves=3, seed=99) * 2.2 + .45); dune = dune + rim * tr * smooth((y + 7.4) / 1.) * (r[i, 1] > .35) * (-.050 * np.exp(-d ** 3) + .016 * np.exp(-((d - 1.35) / .35) ** 2))
    drift = rock - .056 + .030 * fbm(x * .75, y * .75, octaves=4, seed=90) + .018 * smooth((np.maximum(np.abs(x) - 3.7, np.abs(y) - 4.5)) / 1.2) - .030 * smooth((out + .55) / .45); sandz = np.maximum(dune, np.where(b > -.12, -9, drift)); sand_ = smooth((sandz - z) / .006 + .5); zz = np.maximum(z, sandz) 
    cap = (np.abs(x) < 5.6) & (np.abs(y) < 6.1); zz = np.where(cap, np.minimum(zz, .012), zz)
    return zz.astype(F32), {'joint': joint * (1 - sand_ * .85) + .6 * lip * smooth(out * 4) * (1 - sand_), 'tone': tone, 'lam': lam, 'sand': sand_, 'flake': flake, 'chip': np.clip(chipline * (.4 + .6 * fbm(x * 3, y * 3, octaves=2, seed=80)) + .5 * spall, 0, 1) * (1 - sand_), 'wet': np.maximum(np.where(b > 0, 1, np.exp(-np.maximum(-b, 0) / .065)), .9 * np.clip(1 - (zz - GUELTA) / .20, 0, 1)), 'crust': np.exp(-((b + .055) / .022) ** 2)}


def bed(x, y):
    """The canyon floor beyond the pavement: sand, falling under the long pool."""
    z = -.66 + .10 * fbm(x * .22, y * .22, octaves=4, seed=87) + .20 * np.maximum(np.abs(x) - 7.5, 0) ** .8 * smooth((9 - y) / 6) - .10 * smooth((y - 7) / 3)
    return z - 1.5 * smooth(shore(x, y) / 6.0 + .31) + .35 * smooth((y - 33) / 6) + .05 * fbm(x * .7, y * .7, octaves=4, seed=93)


def shore(x, y):
    """How far out in the long pool a point is. It lies along the foot of the left wall and widens behind the pavement."""
    mid = np.interp(y, [6, 9, 13, 18, 23, 28, 33], [-6.0, -3.2, -1.6, .2, -1.2, 1.5, 6.]); half = np.interp(y, [6.5, 8.5, 11, 15, 19, 24, 28, 32], [-1.5, 2.8, 5.2, 5.0, 3.6, 3.2, 2.6, -1.]); return half - np.abs(x - mid) + 1.5 * fbm(x * .28, y * .28, octaves=5, seed=91)


def sheet(name, X, Y, Z, mat, attrs=None, index=0):
    ny, nx = X.shape; i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel()
    return mesh(name, np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + nx + 1, i + nx], -1), mat, smooth=True, index=index, attrs={a: np.asarray(v, F32).ravel() for a, v in (attrs or {}).items()})


def fallen(name, seed, mat, n=44):
    """A block off the wall: a slab broken along bedding and joints, its corners worn round. About 1 in half-length."""
    import stage; key = ('u', n); V, Q = stage._cache.setdefault(key, stage._lattice(n, n, n)); p = V * 2; d = p / np.linalg.norm(p, axis=1, keepdims=True); R = rng(seed)
    r = (np.abs(d) ** R.uniform(5, 9)).sum(1) ** (-1 / 7.); v = d * r[:, None]
    for _ in range(7):
        a = R.normal(0, 1, 3); a[2] *= .55; a /= np.linalg.norm(a); lim = R.uniform(.62, 1.0); s = v @ a; v = v - a * (np.maximum(0, s - lim) * .94)[:, None]
    v = v * np.array([1., R.uniform(.62, .95), R.uniform(.38, .75)]); o = R.uniform(0, 50, 3); q = v[:, 2] + .12 * v[:, 0] + .05 * fbm(v[:, 0] * 2 + o[0], v[:, 1] * 2, v[:, 2] * 2, 3, seed)
    lam = line_noise(q * 7 + o[1], seed) * .6 + line_noise(q * 21 + o[2], seed + 1) * .4; out = v / np.linalg.norm(v, axis=1, keepdims=True); flat = 1 - np.abs(out[:, 2]) ** 2
    v = v + out * (.030 * lam * flat + .05 * fbm(v[:, 0] * 1.7 + o[0], v[:, 1] * 1.7 + o[1], v[:, 2] * 1.7, 4, seed + 2) + .012 * fbm(v[:, 0] * 9, v[:, 1] * 9 + o[1], v[:, 2] * 9, 3, seed + 3))[:, None]
    m = len(v); ob = mesh(name, v, Q, mat, smooth=True, attrs={'lam': np.clip(.5 + .6 * lam, 0, 1), 'varn': np.full(m, R.uniform(-.35, .12)), 'tone': np.full(m, R.random()), 'fresh': np.full(m, R.uniform(0, .5))}); ob.location = (0, 0, -600); return ob


def reeds(mat, count=3):
    out = []
    for i in range(count):
        R = rng(600 + i); n = 300; a = R.uniform(0, 6.28, n); r = .55 * np.sqrt(R.random(n)); h = R.uniform(.45, 1.55, n) * (1.15 - .6 * r); L = np.stack([np.cos(a), np.sin(a)], -1) * (r * .55)[:, None] + R.normal(0, .15, (n, 2)); w = R.uniform(.006, .013, n); seg = 5
        t = np.linspace(0, 1, seg + 1)[None, :, None]; hh = h[:, None, None]; l = L[:, None]; c = np.stack([r * np.cos(a), r * np.sin(a), 0 * r - .2], -1)[:, None] + np.concatenate([l * hh * t ** 1.8, hh * (t - .5 * np.linalg.norm(l, axis=2, keepdims=True) * t ** 3)], -1)
        b = R.uniform(0, np.pi, n)[:, None]; sd = np.stack([np.cos(b), np.sin(b), b * 0], -1); ww = w[:, None, None] * (np.sin(np.pi * np.clip(.22 + .78 * t, 0, 1)) ** .6 * (1 - t ** 6) + .04); V = np.stack([c - sd * ww, c + sd * ww], 2).reshape(-1, 3); m = 2 * (seg + 1); q = ((np.arange(n) * m)[:, None] + (np.arange(seg) * 2)[None]).ravel()
        o = mesh('reeds', V, np.stack([q, q + 1, q + 3, q + 2], -1), mat, smooth=True, index=2, attrs={'t': np.broadcast_to(t, (n, seg + 1, 2)).reshape(-1)}); o.location = (0, 0, -760); out.append(o)
    return out


def reed_mat():
    k = Nodes('reed'); isl = k.geo.outputs['Random Per Island']; col = k.mix(isl, (.070, .105, .030), (.210, .225, .075)); col = k.mix(k.ramp(isl, .66, .92, 0, .85), col, (.42, .31, .145)); col = k.mix(k.ramp(k.attr('t'), .30, .0, 0, .7), col, (.05, .04, .02))
    b = k.principled(**{'Base Color': col, 'Roughness': .55, 'Specular IOR Level': .3}); t = k.n('BsdfTranslucent'); k.link(col, t.inputs[0]); m = k.n('MixShader'); m.inputs[0].default_value = .3; k.t.links.new(b.outputs[0], m.inputs[1]); k.t.links.new(t.outputs[0], m.inputs[2]); return k.finish(m)


# ------------------------------------------------------------------ the shaft of sun
def lit(x, y):
    """Where the sun comes in, as seen on the level of the floor. Ground further left and back stands for higher on the walls."""
    w = .8 * fbm(x * .35, y * .35, octaves=4, seed=95); near = (x < 6.9 + w + .10 * (y + 4)) & (y > -8.2 + w - .10 * x) & (y < 11.5 + w - .30 * x) & (x > -13.2 + 1.2 * w - .10 * y) ; far = (y > 27 + 1.5 * w - .25 * x) & (x < 26); return near | far


def brow():
    """The unseen front rim of the canyon: seen by nothing but the sun's own rays."""
    h = 46.; t = h / SUN[2]; g = .22; X, Y = np.meshgrid(np.arange(-46, 40, g), np.arange(-26, 90, g)); on = ~lit(X + g / 2, Y + g / 2); ny, nx = X.shape; i = np.arange(ny * nx).reshape(ny, nx)[:-1, :-1][on[:-1, :-1]]
    o = mesh('brow', np.stack([X + SUN[0] * t, Y + SUN[1] * t, np.full_like(X, h)], -1).reshape(-1, 3), np.stack([i, i + 1, i + nx + 1, i + nx], -1), plain('dark', (.02, .02, .02)))
    for a in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter'): setattr(o, 'visible_' + a, False)
    return o


def build():
    s = start(); s.cycles.max_bounces = 8; s.cycles.diffuse_bounces = 6; light_groups('day', 'fire')
    sky(SUN, strength=.72, sun=6.4, size=.012, colour=(1., .87, .68), zenith=(.10, .26, .64), horizon=(.56, .62, .72), power=.5); brow()
    # the red light the sunlit rock throws across the canyon, helped along: Cycles stops counting long before it stops glowing
    l = bpy.data.lights.new('glow', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 15, 8; l.energy = 310; l.color = (1., .46, .20); o = bpy.data.objects.new('glow', l); s.collection.objects.link(o); o.location = (-7.4, 1., 4.2); o.rotation_euler = Vector((-1, 0, -.12)).to_track_quat('Z', 'Y').to_euler(); o.lightgroup = 'day'; o.visible_camera = o.visible_glossy = False
    R = rng(5); rock = cliff('cliff'); pav = pavement('pavement'); block = cliff('block', obj=True, pale=.25)

    # ---- the floor
    g = .0115; X, Y = np.meshgrid(np.arange(-9.5, 9.501, g), np.arange(-11., 9.2, g)); Z, at = floor_height(X, Y); sheet('floor', X, Y, Z, pav, at)
    X, Y = np.meshgrid(np.arange(-30, 34, .09), np.concatenate([np.arange(-16, 40, .09), np.arange(40, 90, .3)])); Z = bed(X, Y); inn = (np.abs(X) < 9.3) & (Y > -10.8) & (Y < 9.0); Z = np.where(inn, -3., Z)
    wetness = np.clip(1 - (Z - GUELTA) / .22, 0, 1); sheet('sand', X, Y, Z, pav, {'sand': np.ones_like(Z), 'wet': wetness * .9, 'tone': np.full_like(Z, .5), 'lam': np.full_like(Z, .45), 'flake': np.full_like(Z, .5)})
    # ---- water
    X, Y = np.meshgrid(np.arange(-.66, .661, .012), np.arange(-1.42, 1.421, .012)); sheet('pool', X, Y, np.full_like(X, POOL), black_water('pool', True), {'shallow': 1 - smooth(basin(X, Y) / (.075 + .17 * smooth(fbm(X * 1.7, Y * 1.1, octaves=3, seed=55) * 2.2 + .15)))}, index=1)
    X, Y = np.meshgrid(np.arange(-16, 14, .12), np.arange(6.3, 36, .12)); sheet('guelta', X, Y, np.full_like(X, GUELTA), black_water('guelta'), {'shallow': np.clip(1 + (bed(X, Y) - GUELTA) / .30, 0, 1)}, index=1)

    # ---- the walls
    wall('left', [(-9.5, -17), (-9.6, -10), (-10.0, -4), (-10.2, 1), (-9.6, 5.5), (-8.0, 9.5), (-6.2, 13.2), (-5.4, 17), (-6.4, 21), (-9.5, 25), (-14, 29)], rock, 101, high=27, ds=.042, side=-1, slants=((17, 9, 1.0, .9, 9), (26, 13, -1.05, 1.1, 10)), varnish=.04)
    wall('right', [(12.0, -8.5), (12.0, -4), (12.0, 2), (10.8, 7), (9.0, 11), (6.6, 15.2), (5.0, 20), (5.6, 25), (9.0, 30), (14, 33)], rock, 202, high=27, ds=.042, side=1, slants=((9, 10, -1.0, .9, 9), (20, 9, 1.1, 1.0, 9)), varnish=-.10, low=((0, 4, 8), (.42, .55, 1.)))
    wall('bend', [(-34, 36), (-22, 42), (-10, 46.5), (2, 48), (12, 47), (22, 43), (34, 36)], rock, 303, high=14.2, ds=.07, side=-1, scale=1.2, slants=((49, 6, .75, .7, 6),), varnish=.02, top=(.72, 1.), foot=-.6, flare=.7)

    # ---- fallen blocks and stones
    kit = [fallen('fallen', 700 + i, block) for i in range(9)]; gz = lambda x, y: float(bed(np.array([x * 1.]), np.array([y * 1.]))[0])
    def put(x, y, r, i=None, z=None, turn=None, tip=.22): instance(kit[int(R.integers(9)) if i is None else i], (x, y, (gz(x, y) if z is None else z) + r * R.uniform(.12, .34)), (R.normal(0, tip), R.normal(0, tip), R.uniform(0, 6.28) if turn is None else turn), r)
    for x, y, r in ((-7.7, 3.2, 1.1), (-8.5, 4.7, 1.5), (-6.9, 5.2, .55), (-8.6, 1.6, .7), (8.9, 5.6, 1.35), (9.6, 3.4, .9), (7.6, 7.2, .8), (8.4, 8.4, 1.5), (6.6, 9.4, 1.0), (5.6, 10.6, .6), (4.4, 15.0, 1.1), (3.2, 16.4, .6), (-4.0, 18.6, .9), (8.8, -3.4, .8), (9.5, -5.0, 1.3), (-8.7, -4.6, 1.1), (-8.0, -6.0, .5), (2.8, 9.8, .42), (-9.4, 7.3, 1.0), (1.8, 32, 1.4), (-3.5, 38, 1.9), (6.0, 40, 2.2), (4, 36, .8)): put(x, y, r)
    for q in range(520):    # talus at the feet and stones strewn on the sand
        u = R.random(); y = R.uniform(-9, 12); sg = R.choice((-1, 1)); x = sg * (9.7 - 3.2 * R.random() ** 1.7); put(x, y, .035 + .32 * R.random() ** 4, tip=.5)
    for q in range(260): x, y = R.uniform(-8, 8), R.uniform(-11, -6.6); put(x, y, .018 + .15 * R.random() ** 5, tip=.5)
    for x, y, r in ((-4.3, -8.3, .62), (-5.0, -7.9, .34), (4.6, -8.9, .75), (5.4, -8.0, .30), (3.7, -8.5, .22), (-2.9, -9.6, .28)): put(x, y, r)
    for q in range(120): x, y = R.uniform(-6, 7), R.uniform(8.3, 11.5); put(x, y, .04 + .20 * R.random() ** 3, tip=.5)
    for q in range(90): x, y = R.uniform(-8, 12), R.uniform(30, 44); put(x, y, .08 + .5 * R.random() ** 3, tip=.5)
    for q in range(230):    # grit and pebbles on the pavement, mostly round its edges
        x, y = R.uniform(-5.8, 5.8), R.uniform(-6.2, 6.4); on = abs(x) < 3.6 and abs(y) < 4.4
        if on and (R.random() < .6 or (abs(x) < .8 and abs(y) < 1.5)): continue
        put(x, y, R.uniform(.008, .020) if on else .012 + .05 * R.random() ** 3, z=-.018, tip=.4)
    # ---- a few reeds where the long pool meets the rock
    kr = reeds(reed_mat())
    for q in range(44):
        x, y = [(-6.4, 9.0), (4.0, 11.0), (-6.0, 9.6), (3.6, 13.4)][q % 4]; x += R.normal(0, .55); y += R.normal(0, .45); instance(kr[q % 3], (x, y, GUELTA), (0, 0, R.uniform(0, 6.28)), R.uniform(.7, 1.35), 2)
    return s


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('last-pool', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
