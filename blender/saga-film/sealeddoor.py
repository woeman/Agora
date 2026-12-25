"""The Sealed Door: the court of a rock-cut tomb at Thebes, at dusk. python3 sealeddoor.py <desk|phone> <height> <samples> <out.exr> [crop]

A court cut down into the hillside of the necropolis. Its floor is still being levelled, square by square, along the masons'
red snapped lines. At the back a pillared porch, lamplit, with painted walls (tombpaint.py) and a cedar door tied and sealed.
The court lies in shade; the last sun is on the cliffs behind.
"""
import sys, os, math, tempfile; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
from blackland import sheet, edit, cells, COLS, ROWS, _lattice_unit
from housestone import tubes
import tombpaint

LAST = (-.34, -.93, .088)    # the last of the sun, on the cliffs only
SUN = (-.46, -.52, .72)      # the bright part of the evening sky, which models the champions. The arena's module must use the same
W, BACK, PORCH, OPEN, HEAD, DEEP = 8.5, 9.6, .14, 6.5, 3.5, 12.35      # half width of the court, its back wall, the porch's floor, half width, height and back
ONE = lambda f: (lambda x, y: float(f(np.array([x * 1.]), np.array([y * 1.]))[0]))
_CHIPS = []
def rubble(name, n, area, mat, size=(.05, .3), seed=5, z=None):
    """As in stage.py, but freshly broken: limestone comes away in sharp, flat-faced chips."""
    import bmesh
    if not _CHIPS:
        R = rng(77)
        for _ in range(28):
            p = R.normal(0, 1, (11, 3)); p = p / np.linalg.norm(p, axis=1)[:, None] * R.uniform(.40, .56, (11, 1)); b = bmesh.new(); [b.verts.new(v) for v in p]
            bmesh.ops.convex_hull(b, input=b.verts); bmesh.ops.dissolve_limit(b, angle_limit=.22, verts=b.verts, edges=b.edges); bmesh.ops.bevel(b, geom=b.edges, offset=.022, segments=1, affect='EDGES')
            bmesh.ops.triangulate(b, faces=b.faces); b.verts.index_update(); _CHIPS.append((np.array([v.co[:] for v in b.verts]), np.array([[v.index for v in f.verts] for f in b.faces]))); b.free()
    R = rng(seed); V, F, m = [], [], 0
    for i in range(n):
        x, y = area(R); s = size[0] + (size[1] - size[0]) * R.random() ** 2.6; v, f = _CHIPS[int(R.integers(28))]; a = R.uniform(0, 6.3); c, d = math.cos(a), math.sin(a)
        v = v * (s * R.uniform(.9, 1.6), s * R.uniform(.7, 1.2), s * R.uniform(.45, .95)); lie = v[:, 2] + v[:, 0] * R.normal(0, .18)
        V.append(np.stack([x + c * v[:, 0] - d * v[:, 1], y + d * v[:, 0] + c * v[:, 1], (z(x, y) if z else 0) + s * .19 + lie], -1)); F.append(f + m); m += len(v)
    return mesh(name, np.concatenate(V), np.concatenate(F), mat)


def table(f, x0, x1, y0, y1, d):
    """A height function read from a grid, for the thousands of stones that ask where the ground is."""
    x, y = np.arange(x0, x1 + d, d), np.arange(y0, y1 + d, d); X, Y = np.meshgrid(x, y); Z = f(X, Y); return lambda a, b: float(Z[min(len(y) - 1, max(0, int((b - y0) / d + .5))), min(len(x) - 1, max(0, int((a - x0) / d + .5)))])
smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))
FIRES = [(-7.15, 8.15, 1.30, .95), (7.15, 8.15, 1.30, .95), (-7.35, -2.9, 1.30, .9), (7.35, -2.9, 1.30, .9)]      # x, y, height of the coals, height of the flame
LAMPS = [(-5.35, 11.45), (-2.72, 11.45), (2.72, 11.45), (5.35, 11.45)]


# ------------------------------------------------------------------ materials
def limestone(name, light=(.60, .50, .365), dark=(.375, .285, .190), chisel=1., wash=0., strata=1., foot=None, flint=1., tone=1.):
    """Theban limestone as the masons left it: cream, bedded, with rows of flint, picked over with copper and stone."""
    k = Nodes(name); P = k.P; p = k.sep(P); up = k.sep(k.geo.outputs['Normal'])[2]; T_ = lambda c: tuple(min(1, x * tone) for x in c)
    a = k.noise(.7, 7, .62); b = k.noise(5, 8, .68); c = k.noise(46, 4, .72); col = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', a, .6), k.math('MULTIPLY', b, .4)), .36, .64), T_(dark), T_(light))
    bed = k.noise(2.1, 6, .68, stretch=(.05, .05, 1.)); col = k.mix(k.math('MULTIPLY', k.ramp(bed, .50, .66), .55 * strata), col, T_((.42, .275, .160))); col = k.mix(k.math('MULTIPLY', k.ramp(bed, .44, .36), .45 * strata), col, T_((.70, .61, .47)))
    if flint:   # nodules of dark flint, in rows along the bedding
        row = k.ramp(k.math('PINGPONG', k.math('ADD', p[2], k.math('MULTIPLY', k.noise(.6, 3), .35)), .62), .56, .60); nod = k.ramp(k.voronoi(3.4, vec=k.warp(P, 4, .16)), .20, .15); col = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', row, nod), .85 * flint), col, (.075, .055, .045))
    if wash:    # a skin of white plaster, fallen away in patches
        w = k.math('ADD', k.noise(.75, 8, .66), k.math('MULTIPLY', k.math('SUBTRACT', k.noise(9, 6, .7), .5), .28)); skin = k.ramp(w, .485, .505, 0, wash); w1 = k.mix(k.ramp(k.noise(2.4, 6, .62, stretch=(1, 1, .3)), .38, .70), (.70, .62, .49), (.52, .41, .285)); col = k.mix(skin, col, w1)
    st = k.ramp(k.noise(1.7, 7, .66, stretch=(1, 1, .10)), .52, .72); col = k.mix(k.math('MULTIPLY', st, .5), col, T_((.235, .160, .100)))
    ck = k.ramp(k.voronoi(.55, 'DISTANCE_TO_EDGE', vec=k.warp(P, 1.6, .7)), .0, .0055); ckm = k.mix(k.ramp(k.noise(.5, 3), .46, .56), (1, 1, 1), ck); col = k.mix(.55, col, ckm, 'MULTIPLY')
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .30; col = k.mix(k.ramp(ao.outputs['AO'], .85, .25, 0, .65), col, (.12, .078, .048))
    col = k.mix(k.math('MULTIPLY', k.ramp(up, .55, .92), k.ramp(k.noise(1.6, 6, .66), .36, .60, .25, .95)), col, k.mix(k.noise(3, 6), (.44, .305, .180), (.60, .445, .285)))
    flat = k.ramp(up, .60, .90); fine = k.voronoi(34, vec=k.warp(P, 14, .02)); grit = k.math('MULTIPLY', k.math('MULTIPLY', k.ramp(fine, .30, .16), k.ramp(k.noise(2.3, 7, .7), .40, .62, .12, 1.)), flat)
    col = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', k.ramp(k.noise(24, 5, .74), .40, .66), flat), .55), col, T_((.27, .185, .115))); col = k.mix(k.math('MULTIPLY', grit, .55), col, T_((.70, .59, .44)))
    if foot is not None: q = k.math('SUBTRACT', p[2], k.math('ADD', foot, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(1.1, 5), .5), .9))); col = k.mix(k.ramp(q, .30, -.12, 0, .8), col, (.45, .315, .190))
    ch = k.noise(7, 4, .62, vec=k.warp(P, .8, .5), stretch=(1.0, 1.0, .22)); n = k.bump(bed, .55 * strata, .06); n = k.bump(ch, .85 * chisel, .030, n); n = k.bump(b, .55, .030, n)
    if wash: n = k.bump(skin, .7, .014, n)
    n = k.bump(ckm, .6, .02, n); n = k.bump(grit, .8, .016, n); n = k.bump(k.noise(24, 5, .74), .55, .014, n); n = k.bump(c, .6, .007, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .93, 'Specular IOR Level': .18, 'Normal': n}))


def floor_mat():
    """Levelled bedrock: picked squares between shallow cuts, with what is left of the red lines they were cut to."""
    k = Nodes('floor'); a = k.noise(.8, 7, .62); b = k.noise(6, 8, .68); c = k.noise(62, 4, .72); cut = k.attr('cut'); red = k.attr('red'); tone = k.attr('tone'); sandy = k.attr('sandy'); crack = k.attr('crack')
    col = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', a, .55), k.math('MULTIPLY', b, .45)), .36, .64), (.42, .325, .220), (.64, .535, .390)); col = k.mix(.50, col, k.mix(tone, (.40, .305, .205), (.68, .575, .425)))
    col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(1.5, 8, .70), .50, .68), .55), col, (.30, .215, .140)); col = k.mix(k.math('MULTIPLY', k.ramp(c, .54, .74), .35), col, (.74, .64, .49)); col = k.mix(k.math('MULTIPLY', k.attr('pick'), .30), col, (.76, .67, .52))
    col = k.mix(k.math('MULTIPLY', red, k.ramp(k.noise(3.2, 8, .74), .36, .56, .25, .95)), col, (.36, .070, .032))
    col = k.mix(k.math('MULTIPLY', cut, .85), col, (.105, .066, .038)); col = k.mix(k.math('MULTIPLY', crack, .5), col, (.10, .066, .042)); col = k.mix(sandy, col, k.mix(b, (.36, .250, .148), (.60, .445, .280)))
    pit = k.noise(21, 6, .76); g2 = k.math('MULTIPLY', k.ramp(k.voronoi(38, vec=k.warp(k.P, 14, .02)), .30, .16), k.ramp(k.noise(2.1, 7, .7), .44, .64, .06, 1.)); col = k.mix(k.math('MULTIPLY', k.ramp(pit, .44, .66), .5), col, (.27, .190, .120)); col = k.mix(k.math('MULTIPLY', g2, .45), col, (.76, .66, .50))
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .07; col = k.mix(k.ramp(ao.outputs['AO'], .85, .35, 0, .5), col, (.07, .045, .028))
    n = k.bump(b, .35, .016); n = k.bump(pit, .7, .013, n); n = k.bump(g2, .7, .010, n); n = k.bump(c, .5, .005, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': k.math('SUBTRACT', .90, k.math('MULTIPLY', tone, .12)), 'Specular IOR Level': .22, 'Normal': n}))


def ground_mat():
    """The court's own floor: rough rock, drifted sand and the chips of three hundred years of digging."""
    k = Nodes('ground'); f = k.attr('sandy'); b = k.noise(4.6, 8, .68); c = k.noise(66, 4, .72); rock = k.mix(k.ramp(k.noise(1.1, 8, .68), .36, .64), (.33, .245, .160), (.57, .465, .335)); rock = k.mix(k.math('MULTIPLY', k.ramp(b, .52, .7), .5), rock, (.24, .170, .110))
    sandc = k.mix(k.noise(.7, 6, .62), (.42, .290, .170), (.60, .445, .280)); sandc = k.mix(k.math('MULTIPLY', k.ramp(c, .5, .7), .4), sandc, (.28, .19, .115)); g = k.math('ADD', f, k.math('MULTIPLY', k.math('SUBTRACT', b, .5), .7)); m = k.ramp(g, .40, .58); col = k.mix(m, rock, sandc)
    chips = k.math('MULTIPLY', k.ramp(k.voronoi(13, vec=k.warp(k.P, 9, .05)), .20, .12), k.ramp(k.noise(1.1, 6, .7), .48, .60)); col = k.mix(k.math('MULTIPLY', chips, .8), col, (.68, .59, .46))
    g2 = k.math('MULTIPLY', k.ramp(k.voronoi(36, vec=k.warp(k.P, 14, .02)), .30, .16), k.ramp(k.noise(2.3, 7, .7), .40, .62, .12, 1.)); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(24, 5, .74), .40, .66), .5), col, (.27, .185, .115)); col = k.mix(k.math('MULTIPLY', g2, .5), col, (.70, .59, .44))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .18; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .55), col, (.10, .066, .042))
    n = k.bump(b, .55, .04); n = k.bump(chips, .5, .02, n); n = k.bump(k.noise(19, 6, .7), .55, .016, n); n = k.bump(g2, .8, .016, n); n = k.bump(c, .6, .007, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .95, 'Specular IOR Level': .14, 'Normal': n}))


def painted(name, file, u, v, wear=1., soot=(9, 9)):
    """A drawing laid on plaster: u, v = (axis, start, length). Faded, scratched, and gone in places down to the rock."""
    k = Nodes(name); p = k.sep(k.P); co = k.n('CombineXYZ')
    for i, (ax, a, l) in enumerate((u, v)): k.link(k.math('DIVIDE', k.math('SUBTRACT', p[ax], a), l), co.inputs[i])
    t = k.n('TexImage'); t.image = bpy.data.images.load(file); t.extension = 'EXTEND'; k.t.links.new(co.outputs[0], t.inputs[0]); col = t.outputs[0]
    a = k.noise(1.1, 8, .68); b = k.noise(7, 8, .70); c = k.noise(48, 4, .72); col = k.mix(k.math('MULTIPLY', k.ramp(b, .36, .66), .34), col, (.62, .50, .34)); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(2.0, 7, .66, stretch=(1, 1, .22)), .54, .74), .45), col, (.30, .205, .125))
    g = k.math('ADD', k.math('ADD', a, k.math('MULTIPLY', k.math('SUBTRACT', b, .5), .22)), k.math('MULTIPLY', k.ramp(p[2], 1.1, .15), .055)); gone = k.ramp(g, .635, .650, 0, wear); under = k.mix(k.noise(4, 6, .66), (.40, .295, .190), (.60, .485, .345)); col = k.mix(gone, col, under)
    sc = k.ramp(k.voronoi(1.3, 'DISTANCE_TO_EDGE', vec=k.warp(k.P, 2.5, .4)), 0, .008); scm = k.mix(k.ramp(k.noise(.9, 3), .48, .58), (1, 1, 1), sc); col = k.mix(.7, col, scm, 'MULTIPLY')
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .25; col = k.mix(k.ramp(ao.outputs['AO'], .85, .3, 0, .55), col, (.08, .05, .035))
    n = k.bump(a, .3, .05); n = k.bump(b, .35, .014, n); n = k.bump(k.math('SUBTRACT', 1, gone), .8, .022, n); n = k.bump(scm, .6, .012, n); n = k.bump(c, .3, .003, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .88, 'Specular IOR Level': .2, 'Normal': n}))


def wood(name, a=(.105, .048, .024), b=(.260, .130, .062), axis=(1, 1, .07), rough=.55):
    k = Nodes(name); f = k.noise(10, 6, .68, stretch=axis); f2 = k.noise(42, 4, .7, stretch=axis); col = k.mix(k.ramp(f, .34, .66), a, b); col = k.mix(k.math('MULTIPLY', k.ramp(f2, .52, .7), .6), col, tuple(x * .4 for x in a)); isl = k.geo.outputs['Random Per Island']; col = k.mix(.35, col, k.mix(isl, tuple(x * .6 for x in a), tuple(x * 1.15 for x in b)))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .06; col = k.mix(k.ramp(ao.outputs['AO'], .85, .3, 0, .7), col, (.020, .012, .008)); n = k.bump(f, .5, .012); n = k.bump(f2, .5, .004, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': rough, 'Specular IOR Level': .35, 'Normal': n}))


def mudbrick(name):
    """Mud brick with chopped straw, under what is left of a coat of limewash."""
    k = Nodes(name); isl = k.geo.outputs['Random Per Island']; b = k.noise(8, 7, .68); col = k.mix(k.math('ADD', k.math('MULTIPLY', isl, .6), k.math('MULTIPLY', b, .4)), (.150, .098, .062), (.375, .262, .165)); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(60, 3), .6, .7), .6), col, (.56, .43, .26))
    w = k.math('ADD', k.noise(.9, 8, .66), k.math('MULTIPLY', k.math('SUBTRACT', b, .5), .3)); col = k.mix(k.ramp(w, .50, .54, 0, .82), col, k.mix(k.noise(2, 6, .6, stretch=(1, 1, .3)), (.74, .665, .54), (.54, .435, .310)))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .07; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .7), col, (.05, .032, .02)); n = k.bump(b, .5, .014); n = k.bump(k.noise(40, 4, .7), .4, .004, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .94, 'Specular IOR Level': .12, 'Normal': n}))


def limewash(name):
    k = Nodes(name); a = k.noise(1.2, 7, .64); b = k.noise(8, 7, .7); col = k.mix(k.ramp(a, .34, .66), (.55, .445, .315), (.78, .70, .57)); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(2.2, 7, .66, stretch=(1, 1, .12)), .52, .7), .6), col, (.36, .255, .165))
    n = k.bump(a, .4, .06); n = k.bump(b, .5, .014, n); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .92, 'Specular IOR Level': .15, 'Normal': n}))


def clay_mat(name, a, b):
    k = Nodes(name); f = k.noise(5, 7, .66); col = k.mix(k.ramp(f, .34, .66), a, b); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(2.2, 6, .66), .54, .70), .6), col, tuple(x * .35 for x in a)); up = k.sep(k.geo.outputs['Normal'])[2]; col = k.mix(k.ramp(up, .3, .9, 0, .4), col, (.50, .37, .23))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .15; col = k.mix(k.ramp(ao.outputs['AO'], .85, .3, 0, .6), col, (.05, .03, .02))
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .82, 'Specular IOR Level': .25, 'Normal': k.bump(k.noise(24, 5, .7), .35, .006, k.bump(f, .3, .02))}))


def cliff_mat():
    """The western cliffs: rose and cream limestone standing in buttresses over long slopes of scree."""
    k = Nodes('cliffs'); p = k.sep(k.P); up = k.sep(k.geo.outputs['Normal'])[2]; band = k.noise(.42, 6, .66, stretch=(.03, .03, 1.)); rock = k.mix(k.ramp(band, .36, .62), (.36, .225, .140), (.66, .490, .330)); rock = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.14, 8, .72, stretch=(1, 1, .12)), .48, .66), .7), rock, (.225, .135, .085))
    scree = k.mix(k.noise(.10, 8, .68), (.42, .290, .190), (.66, .505, .345)); f = k.math('ADD', up, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.09, 7, .66), .5), .5)); col = k.mix(k.ramp(f, .66, .84), rock, scree); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.35, 7, .7, stretch=(1, .3, 1)), .5, .68), .45), col, (.30, .20, .13))
    n = k.bump(band, .8, 1.2); n = k.bump(k.noise(.30, 8, .70), .9, 1.1, n); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .95, 'Specular IOR Level': .1, 'Normal': n}))


# ------------------------------------------------------------------ shapes
def floor_height(x, y):
    """The levelled floor, with one shallow cut round every square of the board."""
    wx = x + .010 * fbm(x * 1.9, y * 1.9, octaves=4, seed=31); wy = y + .010 * fbm(x * 1.9 + 9, y * 1.9, octaves=4, seed=32); inx = (np.abs(wy) < 4.34) & (np.abs(wx) < 3.60)
    gx = np.min([np.abs(wx - c) for c in COLS], 0); gy = np.min([np.abs(wy - r) for r in ROWS], 0); mid = np.abs(wy) < .25; gx = np.where(mid, 9, gx); g = np.where(inx, np.minimum(gx, gy), 9.); worn = np.clip(.62 + .7 * fbm(x * .8, y * .8, octaves=4, seed=33), .22, 1); w = .026 + .012 * worn
    cut = np.exp(-(g / w) ** 4) * worn; R = rng(5); i = np.clip(np.floor(wx + 3.5), 0, 6).astype(int); j = np.clip(np.floor(np.abs(wy) - .25), 0, 3).astype(int); id_ = np.where(inx & ~mid, i * 8 + j + 4 * (wy > 0), 56 + (np.floor(wx * .8) % 6).astype(int) + 6 * (np.floor(wy * .7) % 5).astype(int)); n = 90
    a = R.uniform(-.5, .5, n) + R.choice((.5, 1.1, 2.0, 2.6), n); u = x * np.cos(a[id_]) + y * np.sin(a[id_]); v = -x * np.sin(a[id_]) + y * np.cos(a[id_]); done = R.random(n)      # rows of pick strokes, each square cut from its own side
    rows = v * 13 + .9 * fbm(x * 3, y * 3, octaves=3, seed=35); pick = value_noise(u * 5.5 + np.floor(rows) * 7.7, np.floor(rows) * 3.1, seed=36) * (1 - np.abs(2 * (rows % 1) - 1) ** 3); keep = np.clip(1.15 - done[id_], .25, 1) * np.clip(.62 + .8 * fbm(x * 1.3, y * 1.3, octaves=4, seed=37), .1, 1); pick = pick * keep * (1 - cut)
    lv = R.normal(0, .0030, n); tl = R.normal(0, .003, (n, 2)); z = -.004 + np.where(inx & ~mid, lv[id_] + tl[id_, 0] * (wx - i + 3) + tl[id_, 1] * (np.abs(wy) - j - .75), 0) + .006 * pick + .0035 * fbm(x * 1.5, y * 1.5, octaves=4, seed=38) + .0015 * fbm(x * 12, y * 12, octaves=3, seed=39)
    # the snapped lines: a finger to one side of each cut, never quite where the cut went
    off = .046; rx = np.min([np.abs(x + .012 * np.sin(c * 5 + 1) - (c - off * (1 if c > 0 else -1)) + .004 * y * math.sin(c * 9)) for c in COLS], 0); ry = np.min([np.abs(y - (r - off * np.sign(r) * (1 if abs(r) > 1 else -1)) + .004 * x * math.sin(r * 7)) for r in ROWS], 0)
    red = np.maximum(np.exp(-(rx / .0115) ** 2) * (np.abs(y) < 4.62), np.exp(-(ry / .0115) ** 2) * (np.abs(x) < 3.86)); red = red * np.clip(.75 + 1.1 * fbm(x * 1.1 + 3, y * 1.1, octaves=4, seed=40), 0, 1) * (1 - cut)
    r1 = np.abs(fbm(x * .17 + 3, y * .23, octaves=6, seed=52, gain=.36)); r2 = np.abs(fbm(x * .27 + 8, y * .15, octaves=6, seed=53, gain=.36)); crack = np.maximum(np.exp(-(r1 / .0030) ** 2) * (fbm(x * .3, y * .3, octaves=2, seed=54) > -.05), np.exp(-(r2 / .0028) ** 2) * (fbm(x * .3 + 5, y * .3, octaves=2, seed=55) > .05))
    d = np.maximum(np.abs(x) - 3.62, np.abs(y) - 4.36); sandy = np.clip(fbm(x * .75 + 2, y * .75, octaves=6, seed=41) * 1.5 - .62 + 1.9 * smooth((d - .05) / 1.75), 0, 1); fill = np.clip(.55 + .9 * fbm(x * 1.4, y * 1.4 + 4, octaves=4, seed=42), 0, 1)
    z = z - .036 * cut * (1 - .5 * fill) - .012 * crack; s2 = np.clip(sandy + .45 * fill * cut, 0, 1); z = z * (1 - .5 * sandy) + .002 * sandy; e = np.maximum(np.abs(x) - 5.35, np.abs(y) - 5.9) + .30 * fbm(x * .9, y * .9, octaves=5, seed=43); z = z - .12 * smooth(e / .55)
    return np.minimum(z, .010), {'cut': cut * (1 - .7 * fill), 'red': red * (1 - sandy), 'tone': np.clip(R.random(n)[id_] * .8 + .1, 0, 1), 'sandy': s2 * .92, 'crack': crack * (1 - sandy), 'pick': np.clip(pick, 0, 1)}


def court(x, y):
    """The rest of the court: rock underfoot, sand banked against the walls."""
    z = -.035 + .035 * fbm(x * .8, y * .8, octaves=5, seed=2) + .012 * fbm(x * 4, y * 4, octaves=3, seed=8); wall = np.minimum(W - np.abs(x), BACK - y); s = np.clip(.45 + .75 * fbm(x * .35, y * .35, octaves=3, seed=9), 0, 1)
    z = z + .42 * s * np.exp(-np.maximum(wall, 0) / .55) * np.where((y > 8.6) & (np.abs(x) < 6.6), .10, 1); d = np.maximum(np.abs(x) - 5.3, np.abs(y) - 5.85); z = np.where(d < .9, z * smooth(d / .9 + .25) - .030, z - .0); return np.where(d < -.75, -.4, z)
def court_sand(x, y): wall = np.minimum(W - np.abs(x), BACK - y); d = np.maximum(np.abs(x) - 5.3, np.abs(y) - 5.85); return np.clip(.40 + .75 * fbm(x * .45, y * .45, octaves=5, seed=12) + .75 * np.exp(-np.maximum(wall, 0) / .9) + .8 * smooth(1 - d / 1.2), 0, 1)


def side_top(y): return .95 + 4.75 * smooth((y + 9.5) / 21.) + .16 * fbm(y * .5, y * 0 + 3, octaves=5, seed=14)
SPOIL = [(-12.6, 8.6, 2.6, 3.4, 1.5), (-11.9, 1.2, 1.7, 3.2, .8), (12.4, 6.2, 2.2, 3.6, 1.25), (12.9, -4.6, 2.2, 2.6, .8), (-14.6, -7.0, 2.6, 2.4, .9), (18.5, 11.5, 3.6, 2.6, 1.3), (-22.5, 13.5, 4.2, 2.6, 1.5), (4.8, 19.0, 3.4, 1.8, .8), (-6.6, 18.4, 3.2, 1.7, .7)]      # what came out of the holes
PITS = [(-20.4, -15.6, -4.4, 4.6, 2.5), (15.4, 20.6, -6.5, 1.9, 2.4), (21.8, 25.6, 5.5, 13.0, 2.3)]                  # the neighbours' courts: x0, x1, y0, y1, depth
def hill(x, y):
    """The slope the tombs are cut into: low terraces, rubbish heaps, gullies."""
    ax = np.abs(x); near = side_top(np.minimum(y, 9.6)) + .055 * np.maximum(0, ax - W); wy = y + 5 * fbm(x * .035, y * .02, octaves=4, seed=15); t = (wy - 16.5) / 12.; q = np.floor(t); f = t - q; far = 5.58 + .055 * np.maximum(0, y - 9.6) ** .8 + .95 * np.where(t > 0, q + smooth((f - .84) / .13), 0) * np.clip(1.15 - t * .13, .35, 1)
    z = np.where(y < 9.6, near, np.maximum(far, near * 0 + 5.5)); lipd = np.maximum(ax - W, y - BACK); free = np.clip((lipd - 1.0) / 5, 0, 1)
    z = z + free * (.50 * fbm(x * .16, y * .16, octaves=5, seed=16) + .75 * np.clip(fbm(x * .10 + 7, y * .10, octaves=3, seed=17), 0, 1)) + np.clip(lipd - .9, 0, 1) * (.07 * fbm(x * 1.3, y * 1.3, octaves=5, seed=18) + .10 * np.abs(fbm(x * .7, y * .7, octaves=5, seed=19))) - .10 * np.exp(-(np.maximum(lipd - .7, 0) / .35) ** 2)
    for cx, cy, rx, ry, h in SPOIL: q = np.hypot((x - cx) / rx, (y - cy) / ry) + .22 * fbm(x * .5, y * .5, octaves=4, seed=20); z = z + h * np.maximum(0, 1 - q) ** .9 * np.clip(lipd - .8, 0, 1)
    for x0, x1, y0, y1, h in PITS: w = .06 * fbm(x * 1.6, y * 1.6, octaves=4, seed=21); q = np.minimum(np.minimum(x - x0, x1 - x), y1 - y) + w; f = np.minimum(q, (y - y0) * .25); z = z - h * smooth(np.minimum(q / .22, (y - y0) / 5.))
    return z
RISER = lambda x, n: next(y for y in np.arange(14, 100, .25) if (y + 5 * float(fbm(np.array([x * .035]), np.array([y * .02]), octaves=4, seed=15)[0]) - 16.5) / 12. > n + .86)


def cliffs(x, y):
    d = y - 92 - 11 * fbm(x * .013, y * 0, octaves=4, seed=91); gully = np.abs(fbm(x * .034, y * .010, octaves=5, seed=93)); e = d - 34 * (gully - .22) + 5 * fbm(x * .10, y * .05, octaves=4, seed=94)
    h = 5.5 + 6.5 * np.clip(e / 46, 0, 1) ** 1.25 + 5.2 * smooth((e - 45) / 5.) + 1.6 * np.clip((e - 50) / 26, 0, 1) + 3.6 * smooth((e - 76) / 5.) + 1.2 * np.clip((e - 81) / 40, 0, 1); r = np.hypot((x + 30) / 46, (y - 196) / 40); h = h + 11.5 * np.clip(1 - r, 0, 1) ** 1.12 * (1 + .25 * fbm(x * .06, y * .06, octaves=4, seed=96))
    h = h - 4.5 * smooth((x - 45) / 90) * smooth((e - 30) / 30) + .45 * fbm(x * .22, y * .22, octaves=5, seed=95) + .30 * np.sin(h * 3.1) * smooth((e - 40) / 6); return h


def cut_wall(name, A, U, L, top, mat, hole=None, out=(0, 1), step=.035, seed=1, amp=1., over=1.8):
    """A wall of living rock: starts at A, runs L along U, rises to top(s), then folds back over the hill. hole(s, z) leaves a way in."""
    s = np.arange(0, L + step, step); Hm = max(float(np.max(top(s))), .1); v = np.arange(0, Hm + over, step); S, V = np.meshgrid(s, v); T = top(s)[None]; Z = np.minimum(V, T) - .25 * (V < .01); back = np.maximum(0, V - T); n = np.array(out, float)
    ledge = .10 * fbm(S * .12, Z * 1.5, octaves=4, seed=seed) + .11 * fbm(S * .55, Z * .55, octaves=5, seed=seed + 1) + .020 * fbm(S * 5, Z * 2.0, octaves=4, seed=seed + 2); lip = .16 * np.exp(-((V - T) / .28) ** 2) * (.4 + .6 * fbm(S * .9, S * 0, octaves=3, seed=seed + 3)); D = amp * ledge * np.clip(Z / .3, 0, 1) + back + .06 * Z + np.maximum(0, lip) * (V > T - .5)
    x = A[0] + U[0] * S + n[0] * D; y = A[1] + U[1] * S + n[1] * D; Zb = Z + np.where(back > 0, .10 * fbm(S * 1.1, back * 1.1, octaves=4, seed=seed + 4) + .05 * back, 0); ny, nx = S.shape; i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel(); Q = np.stack([i, i + 1, i + nx + 1, i + nx], -1)
    if n[0] * U[1] - n[1] * U[0] > 0: Q = Q[:, ::-1]
    if hole is not None: sc, zc = (S + step / 2).ravel()[i], (V + step / 2).ravel()[i]; Q = Q[~hole(sc, zc)]
    return mesh(name, np.stack([x, y, Zb], -1).reshape(-1, 3), Q, mat, smooth=True)


def pyramid(name, at, base, high, brick, wash, seed=1, stone_=None):
    """A tomb's little pyramid: steep courses of mud brick, limewashed once, with a stone at the top."""
    R = rng(seed); C, S, A = [], [], []; h = .125; n = int(high / h) - 3; half = lambda z: base / 2 * (1 - z / high)
    for j in range(n):
        z = (j + .5) * h; r = half(z); m = max(1, int(round(2 * r / .36)))
        for f in range(4):
            for i in range(m):
                q = -r + (i + .5 + (.25 if j % 2 else -.25)) * 2 * r / m; q = np.clip(q, -r + .10, r - .10); d = r - .085 + R.normal(0, .008); x, y = [(q, -d), (d, q), (q, d), (-d, q)][f]
                if R.random() < .02 + .10 * max(0, z / high - .75): continue
                C.append((at[0] + x, at[1] + y, at[2] + z)); S.append((2 * r / m - .014, .17, h - .012)); A.append((f % 2) * math.pi / 2 + R.normal(0, .02))
    o = blocks(name, C, S, brick, rot=A, wear=.014, bump=.006, cuts=(4, 3, 3), seed=seed)
    # the core, and the coat where it still holds
    c = half(0) - .16; k = high * (c / half(0)); mesh(name + '-core', [(at[0] + a * c, at[1] + b * c, at[2]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(at[0], at[1], at[2] + k)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], brick)
    g = 110; u, v = np.meshgrid(np.linspace(-1, 1, g), np.linspace(0, .93, g))
    for f in range(3):
        r = (half(v * high) + .012); q, d = u * r, r; x, y = [(q, -d), (d, q), (-d, -q)][f]; X, Y, Z = at[0] + x, at[1] + y, at[2] + v * high; w = fbm(X * .75, Y * .75, Z * .75, octaves=6, seed=seed + 7) + (.30 * (v - .45) if name != 'own' else .16 + .30 * (v - .45)); w = w - .10 * (np.abs(u) > .93); bump = .018 * fbm(X * 3, Y * 3, Z * 3, octaves=4, seed=seed + 8); nrm = [(0, -1), (1, 0), (-1, 0)][f]
        i = np.arange((g - 1) * g).reshape(g - 1, g)[:, :-1].ravel(); Q = np.stack([i, i + 1, i + g + 1, i + g], -1); Q = Q[(w.ravel()[i] > .02)]; mesh(name + f'-coat{f}', np.stack([X + nrm[0] * bump, Y + nrm[1] * bump, Z], -1).reshape(-1, 3), Q, wash, smooth=True)
    zc = n * h; r = half(zc) + .03; V, Qk = _lattice_unit(10); o2 = mesh(name + '-cap', V, Qk, stone_ or wash, smooth=False); edit(o2, lambda x, y, z: (at[0] + x * 2 * r * (.5 - z) + .012 * fbm(x * 4, y * 4, z * 4, octaves=2, seed=3), at[1] + y * 2 * r * (.5 - z), at[2] + zc + (z + .5) * (high - zc) * 1.02)); return o


def extrude(name, prof, x0, x1, mat, y=0., n=60, amp=.012, seed=1):
    """A moulding: profile [(out, z)] pulled along x, worn a little."""
    P = np.array(prof, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, d[-1], 40); X, T = np.meshgrid(np.linspace(x0, x1, n), t); Y = y - np.interp(T, d, P[:, 0]); Z = np.interp(T, d, P[:, 1]); w = amp * fbm(X * 4, Z * 4 + Y * 4, octaves=4, seed=seed); return sheet(name, X, Y + w, Z + w * .5, mat)


def build():
    s = start(); light_groups('day', 'fire'); R = rng(8)
    # The far side of the valley shades the court; the cliffs still have the sun
    after = sky(SUN, strength=.62, sun=.95, size=.75, colour=(1., .80, .74), zenith=(.17, .24, .50), horizon=(.95, .56, .42), power=.40)
    l = bpy.data.lights.new('last', 'SUN'); l.energy = 5.2; l.color = (1., .47, .24); l.angle = .012; o = bpy.data.objects.new('last', l); s.collection.objects.link(o); o.rotation_euler = Vector(LAST).normalized().to_track_quat('Z', 'Y').to_euler(); o.lightgroup = 'day'
    shade = mesh('valley', [(-400, -90, -5), (400, -90, -5), (400, -90, 16.7), (-400, -90, 16.7)], [(0, 1, 2, 3)], plain('valley', (.3, .22, .16)))
    tmp = tempfile.mkdtemp(); tombpaint.wall().save(tmp + '/wall.png'); tombpaint.pillar().save(tmp + '/pillar.png')
    rock = limestone('rock', foot=.05); face = limestone('face', wash=.85, strata=.7, foot=.02, chisel=.8); dressed = limestone('dressed', strata=.25, flint=0, chisel=.35, wash=.6); slope = limestone('slope', light=(.55, .42, .28), dark=(.38, .27, .17), strata=.6, chisel=.5, flint=.3); dark = plain('dark', (.022, .016, .012), 1.); brick = mudbrick('brick'); wash = limewash('wash')
    clay = clay_mat('clay', (.235, .100, .052), (.46, .235, .130)); pale = clay_mat('pale', (.40, .285, .180), (.66, .52, .36)); cedar = wood('cedar'); plank = wood('plank', (.20, .125, .070), (.42, .285, .165), rough=.75); handle = wood('handle', (.22, .14, .075), (.48, .33, .19), axis=(1, 1, 1), rough=.7); gilt = metal('gilt', (.95, .60, .22), (.24, .12, .045), .30, .45); rope = clay_mat('rope', (.30, .215, .115), (.56, .42, .24))

    # ---- the levelled floor and the court round it
    X, Y = np.meshgrid(np.arange(-5.75, 5.751, .0115), np.arange(-6.3, 6.301, .0115)); Z, at = floor_height(X, Y); sheet('floor', X, Y, Z, floor_mat(), at)
    x = np.arange(-9.2, 9.21, .035); y = np.arange(-13, 9.9, .035); X, Y = np.meshgrid(x, y); gm = ground_mat(); sheet('court', X, Y, court(X, Y), gm, {'sandy': court_sand(X, Y)}); gz = table(court, -9, 9, -13, 9.8, .04)

    # ---- the hillside, with the court cut out of it
    def ground(name, x0, x1, y0, y1, d, skip=None):
        X, Y = np.meshgrid(np.arange(x0, x1 + d, d), np.arange(y0, y1 + d, d)); ny, nx = X.shape; i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel(); Q = np.stack([i, i + 1, i + nx + 1, i + nx], -1)
        if skip: Q = Q[~skip(X.ravel()[i] + d / 2, Y.ravel()[i] + d / 2)]
        return mesh(name, np.stack([X, Y, hill(X, Y)], -1).reshape(-1, 3), Q, slope, smooth=True)
    ground('hill', -34, 34, -14, 34, .09, lambda x, y: (np.abs(x) < W + .75) & (y < BACK + .75)); ground('hill2', -90, 90, 33.9, 100, .30); ground('hill3', -90, -33.9, -14, 34, .30); ground('hill4', 33.9, 90, -14, 34, .30); hz = table(hill, -45, 45, -14, 90, .1)

    for sg in (-1, 1): X, Y = np.meshgrid(np.arange(W + .04, W + 1.0, .04) * sg, np.arange(BACK + .04, BACK + 1.0, .04)); sheet('corner', X, Y, hill(X, Y) - .02, slope); mesh('plug', [(sg * (W - .1), BACK + .12, 0), (sg * (W + .9), BACK + .12, 0), (sg * (W + .9), BACK + .12, 5.46), (sg * (W - .1), BACK + .12, 5.46), (sg * (W + .12), BACK - .7, 0), (sg * (W + .12), BACK + .9, 0), (sg * (W + .12), BACK + .9, 5.46), (sg * (W + .12), BACK - .7, 5.30)], [(0, 1, 2, 3), (4, 5, 6, 7)], rock)      # the hill's own corner, behind where the walls meet
    # ---- the walls of the court
    for sg in (-1, 1):
        door = (lambda s, z: (s > 16.2) & (s < 17.5) & (z < 2.05)) if sg < 0 else (lambda s, z: (s > 14.4) & (s < 15.7) & (z < 2.0)); cut_wall(f'side{sg}', (sg * W, -12.5), (0, 1), 22.2, lambda s: side_top(s - 12.5), rock, door, (sg, 0), seed=20 + sg)
        y0 = (3.7 if sg < 0 else 1.9); a = sg * W; b = a + sg * 1.6; mesh('niche', [(a + sg * .02, y0 - .1, -.1), (b, y0 - .1, -.1), (b, y0 + 1.4, -.1), (a + sg * .02, y0 + 1.4, -.1), (a + sg * .02, y0 - .1, 2.2), (b, y0 - .1, 2.2), (b, y0 + 1.4, 2.2), (a + sg * .02, y0 + 1.4, 2.2)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (4, 5, 6, 7), (0, 3, 2, 1)], dark if sg < 0 else rock)
        blocks('jamb', [(a - sg * .02, y0 - .12, 1.0), (a - sg * .02, y0 + 1.42, 1.0), (a - sg * .05, y0 + .65, 2.17)], [(.34, .26, 2.1), (.34, .26, 2.1), (.42, 1.95, .28)], dressed, wear=.03, bump=.014, cuts=(5, 6, 14), seed=60 + sg)
    C, S = [], []     # the right one is walled up
    for j in range(8):
        q = 1.9 + (.0 if j % 2 else -.18)
        while q < 3.2: l = R.uniform(.28, .48); a, b = max(1.92, q), min(3.18, q + l); q += l; (b - a > .06) and (C.append((W + .16 + R.normal(0, .02), (a + b) / 2, .12 + j * .245)), S.append((.3, b - a - .02, .225)))
    blocks('blocking', C, S, limestone('rubblewall', strata=0, flint=0, wash=.9, chisel=.4), wear=.05, bump=.02, cuts=(5, 5, 4), seed=62, chip=.6)

    # ---- the tomb's face, cut smooth and limewashed
    top = lambda s: 5.62 + .10 * fbm(s * .7, s * 0, octaves=4, seed=24); cut_wall('face', (-W - .3, BACK), (1, 0), 2 * W + .6, top, face, lambda s, z: (np.abs(s - W - .3) < OPEN) & (z < HEAD), (0, 1), step=.030, seed=26, amp=.32)
    g = lambda a, b, d=.05: np.arange(a, b + d, d); wob = lambda a, b, k=.018, sd=70: k * fbm(a * 1.6, b * 1.6, octaves=5, seed=sd)
    X, Y = np.meshgrid(g(-OPEN - .1, OPEN + .1), g(BACK - .05, DEEP + .1)); sheet('ceiling', X, Y, HEAD + wob(X, Y), face)
    X, Y = np.meshgrid(g(-OPEN - .1, OPEN + .1, .03), g(BACK - .42, DEEP + .1, .03)); edge = smooth((Y - (BACK - .36) - .03 * fbm(X * 2, Y * 2, octaves=3, seed=71)) / .05); sheet('porch', X, Y, -.10 + (PORCH + .10) * edge + wob(X, Y, .010, 72) - .015 * np.exp(-((X) / .5) ** 2), gm, {'sandy': np.clip(.32 + .7 * fbm(X * .7, Y * .7, octaves=5, seed=73) - .5 * np.exp(-(X / .9) ** 2), 0, 1)})
    wallpaint = painted('wallpaint', tmp + '/wall.png', (0, -6.6, 13.2), (2, PORCH, 3.5)); X, Z = np.meshgrid(g(-OPEN - .1, OPEN + .1), g(0, HEAD + .1)); sheet('painting', X, DEEP + wob(X, Z, .022, 74), Z, wallpaint)
    for sg in (-1, 1): Y, Z = np.meshgrid(g(BACK - .02, DEEP + .05), g(0, HEAD + .1)); sheet('end', sg * (OPEN + .0) + wob(Y, Z, .02, 75), Y, Z, painted(f'end{sg}', tmp + '/wall.png', (1, BACK - 3.6, 13.2), (2, PORCH, 3.5)))
    for i, px in enumerate((-3.92, -1.50, 1.50, 3.92)):     # four square pillars left standing when the porch was dug
        V, Q = _lattice_unit(44); o = mesh('pillar', V, Q, painted(f'pillar{i}', tmp + '/pillar.png', (0, px - .40, .80), (2, PORCH, 3.4), wear=.9), smooth=True); ww = .80
        def f(x, y, z, px=px, i=i): h = z + .5; r = .5 - np.maximum(np.abs(x), np.abs(y)); k = 1 - .05 * np.exp(-r * 0) * (np.minimum(.5 - np.abs(x), .5 - np.abs(y)) < .02) ; n = .020 * fbm(x * 3 + i * 5, y * 3, h * 9, octaves=5, seed=80 + i); q = 1 - .05 * h; return px + x * ww * q * (1 - .03 * (np.abs(y) > .47)) + n, BACK + .46 + y * ww * q * (1 - .03 * (np.abs(x) > .47)) + n, PORCH - .06 + h * (HEAD - PORCH + .1)
        edit(o, f)
    extrude('band', [(0, 3.62), (.10, 3.64), (.10, 3.86), (0, 3.90)], -7.6, 7.6, dressed, BACK + .16, 260, .014, 81)
    # two rows of clay cones pressed into the face, as every rich Theban wanted
    kone = lathe('cone', [(.001, .012), (.055, .010), (.066, .0), (.094, .0), (.100, .012), (.090, .05), (.06, .40)], clay, 18); edit(kone, lambda x, y, z: (x, z, -y)); kone.location = (0, 0, -300)
    for j in range(2):
        for i in range(49):
            if R.random() < .10: continue
            xx = -7.3 + i * .304 + (.152 if j else 0) + R.normal(0, .010); instance(kone, (xx, BACK + .135, 4.30 + j * .29 + R.normal(0, .010)), (R.normal(0, .06), 0, R.normal(0, .06)), R.uniform(.92, 1.06))

    # ---- the door: cedar, gilded at the edges, tied and sealed
    y = DEEP - .10; jamb = limestone('doorstone', light=(.70, .60, .46), dark=(.50, .39, .27), strata=.15, flint=0, chisel=.15); blocks('frame', [(-.93, y, 1.27), (.93, y, 1.27), (0, y, 2.40)], [(.30, .34, 2.26), (.30, .34, 2.26), (2.16, .34, .26)], jamb, wear=.018, bump=.006, cuts=(8, 5, 20), seed=90, chip=.2)
    extrude('torus', [(.17, 2.50), (.22, 2.52), (.235, 2.56), (.22, 2.60), (.17, 2.62)], -1.10, 1.10, jamb, y, 60, .004, 91); extrude('cavetto', [(.17, 2.62), (.175, 2.70), (.20, 2.78), (.26, 2.86), (.33, 2.90), (.33, 2.98), (.0, 2.98)], -1.16, 1.16, jamb, y, 60, .005, 92)
    for sg in (-1, 1):
        pl = [(sg * (.10 + i * .185), y + .02, 1.21) for i in range(4)]; blocks('leaf', pl, (.180, .10, 2.10), cedar, wear=.008, bump=.003, cuts=(5, 4, 16), seed=94 + sg)
        blocks('batten', [(sg * .385, y - .045, z) for z in (.42, 1.20, 1.98)], (.70, .05, .13), cedar, wear=.012, bump=.003, cuts=(10, 3, 4), seed=97 + sg)
        blocks('edging', [(sg * .035, y - .045, 1.21), (sg * .735, y - .045, 1.21), (sg * .385, y - .045, .20), (sg * .385, y - .045, 2.22)], [(.045, .035, 2.10), (.045, .035, 2.10), (.70, .035, .05), (.70, .035, .05)], gilt, wear=.008, bump=.002, cuts=(4, 3, 8), seed=99 + sg)
        k = lathe('knob', [(.001, .13), (.045, .125), (.060, .10), (.045, .07), (.030, .05), (.030, .0)], gilt, 20); edit(k, lambda x, y, z: (x, -z, y)); k.location = (sg * .17, y - .055, 1.32)
    for i in range(6): q = np.linspace(0, 2 * np.pi, 40); tube('cord', np.stack([(.215 + .012 * (i % 2)) * np.cos(q) * (1 - .35 * np.abs(np.sin(q)) ** 2 * 0), y - .085 - .012 * i % .05 + 0 * q, 1.32 + (.050 + .010 * i) * np.sin(q) - .008 * i], -1), .013, rope, 8)
    for dx, l in ((-.035, .42), (.05, .34)): q = np.linspace(0, 1, 14); tube('tail', np.stack([dx + .05 * np.sin(q * 3) * (1 if dx > 0 else -1), y - .12 + 0 * q, 1.28 - l * q], -1), .012, rope, 8)
    V, Q = _lattice_unit(16); p = V * 2; d = p / np.linalg.norm(p, axis=1, keepdims=True); o = mesh('seal', d, Q, clay_mat('mud', (.115, .075, .050), (.25, .175, .12)), smooth=True); edit(o, lambda x, yy, z: (.145 * x * (1 + .10 * fbm(x * 2, z * 2, octaves=3, seed=5)), y - .155 - .055 * np.maximum(-yy, -.3) + .022 * (np.hypot(x / .55, z / .75) < 1) * (yy < 0), 1.30 + .125 * z * (1 + .10 * fbm(x * 2 + 4, z * 2, octaves=3, seed=6))))

    # ---- fire: four stands in the court, four lamps in the porch
    coals = glow('coals', (1., .30, .07), 1.5); oil = glow('oil', (1., .56, .18), 22.)
    for i, (x, y, z, h) in enumerate(FIRES):
        g0 = gz(x, y) - .04; q = z - g0; lathe('stand', [(.02, 0), (.30, .0), (.31, .05), (.23, .16), (.135, .42 * q), (.12, .62 * q), (.17, .80 * q), (.20, .82 * q), (.02, .82 * q)], clay if i < 2 else pale, 48, .02, i).location = (x, y, g0)
        o = lathe('bowl', [(.02, .0), (.12, .01), (.30, .09), (.41, .22), (.425, .28), (.40, .285), (.37, .22), (.28, .13), (.02, .11)], pale if i < 2 else clay, 56, .02, i + 5); o.location = (x, y, z - .20)
        rubble('coal', 60, lambda R: (lambda a, r: (x + r * math.cos(a), y + r * math.sin(a)))(R.uniform(0, 6.3), .33 * R.random() ** .5), coals, (.03, .10), 40 + i, lambda a, b: z - .02); lamp((x, y, z + .42), 95 if i < 2 else 70, (1., .47, .15), .16)
    for i, (x, y) in enumerate(LAMPS):
        lathe('lampstand', [(.02, 0), (.17, .0), (.175, .03), (.10, .10), (.055, .28), (.050, .48), (.09, .58), (.02, .58)], clay, 30, .02, 20 + i).location = (x, y, PORCH - .01); lathe('saucer', [(.02, .0), (.07, .01), (.16, .06), (.165, .075), (.14, .06), (.02, .035)], pale, 30, .02, 30 + i).location = (x, y, PORCH + .56); lamp((x, y, PORCH + .86), 62, (1., .56, .22), .07)
        lathe('wick', [(.001, 0), (.018, .02), (.012, .07), (.001, .12)], oil, 10).location = (x, y, PORCH + .62)
    lamp((0, BACK + 1.05, 2.95), 26, (1., .60, .28), .25)

    # ---- what the diggers left, and what the family brought
    heap = lambda cx, cy, r, h: (lambda x, y: h * np.maximum(0, 1 - np.hypot((x - cx) / r, (y - cy) / (r * .85)) ** 1.25))
    chip = limestone('chip', light=(.68, .58, .43), dark=(.46, .36, .25), strata=0, flint=0, chisel=.3); H1 = heap(-7.3, 5.9, 1.25, .85); xs = np.linspace(-8.7, -5.9, 120); ys = np.linspace(4.6, 7.2, 110); X, Y = np.meshgrid(xs, ys); sheet('heap', X, Y, court(X, Y) + H1(X, Y) + .05 * fbm(X * 4, Y * 4, octaves=4, seed=101) - .05, gm, {'sandy': 0 * X + .45})
    rubble('chips', 900, lambda R: (lambda a, r: (-7.3 + r * math.cos(a), 5.9 + r * .85 * math.sin(a)))(R.uniform(0, 6.3), 1.45 * R.random() ** .6), chip, (.05, .26), 102, lambda x, y: gz(x, y) + float(H1(np.array([x]), np.array([y]))[0]))
    rubble('chips2', 500, lambda R: (R.choice((-1, 1)) * (W - .15 - abs(R.normal(0, .8))), R.uniform(-11, 9)), chip, (.04, .22), 103, gz); rubble('chips3', 60, lambda R: (-8.0 + abs(R.normal(0, .35)), R.normal(4.35, .5)), chip, (.10, .36), 104, gz)
    rubble('grit', 420, lambda R: next((x, y) for x, y in ((R.uniform(-8, 8), R.uniform(-10, 9)) for _ in range(999)) if max(abs(x) - 5.4, abs(y) - 5.95) > 0), chip, (.012, .07), 105, gz); rubble('grit2', 130, lambda R: next((x, y) for x, y in ((R.uniform(-5.4, 5.4), R.uniform(-5.9, 5.9)) for _ in range(999)) if max(abs(x) - 3.8, abs(y) - 4.5) > 0), chip, (.010, .045), 106, lambda x, y: -.006)
    def shovel(at, turn, lean, scale=1.):     # one piece of wood, blade and shaft
        a = tube('shaft', [(0, 0, .42), (.008, .004, .9), (-.006, 0, 1.55)], [.020, .019, .021], handle, 10); V, Q = _lattice(8, 2, 12) if 0 else _lattice_unit(10); b = mesh('blade', V, Q, handle, smooth=True); edit(b, lambda x, y, z: (x * .24 * (1 - .55 * np.maximum(0, z) ** 1.2 * 1.6), y * .030 - .05 * x * x * 4 * .25, .20 + z * .52)); o = join([a, b], 'shovel'); o.location = at; o.rotation_euler = (lean[0], lean[1], turn); o.scale = (scale,) * 3
    shovel((-6.95, 5.35, .28), .3, (.22, -.12)); shovel((-7.55, 5.05, .30), -.5, (.12, .26), 1.05); shovel((-8.12, 2.6, gz(-8.12, 2.6) - .02), 1.5, (0, -.22), 1.08)
    weave = rope
    for x, y, q in ((-6.35, 6.95, 1.), (-6.75, 3.85, .85)):
        z0 = gz(x, y) - .02
        for i in range(9): a = np.linspace(0, 2 * np.pi, 40); r = (.17 + .10 * (i / 8) ** .6) * q; tube('basket', np.stack([x + r * np.cos(a), y + r * np.sin(a), z0 + (.03 + i * .040) * q + 0 * a], -1), .024 * q, weave, 8)
        rubble('load', 40, lambda R: (lambda a, r: (x + r * math.cos(a), y + r * math.sin(a)))(R.uniform(0, 6.3), .19 * q * R.random() ** .5), chip, (.05, .13), int(100 + x * 9), lambda a, b: z0 + .29 * q)
    # a chest on its sledge, waiting on the right
    def on(x, y, turn, parts):
        for n, C, S, m in parts: C = np.array(C, float); c, q = math.cos(turn), math.sin(turn); D = np.c_[x + C[:, 0] * c - C[:, 1] * q, y + C[:, 0] * q + C[:, 1] * c, C[:, 2] + gz(x, y)]; blocks(n, D, S, m, rot=turn, wear=.016, bump=.004, cuts=(8, 8, 6), seed=int(110 + 7 * abs(x)), chip=.2)
    on(7.25, 5.55, 1.42, [('runner', [(0, -.36, .10), (0, .36, .10)], [(2.0, .11, .15)] * 2, plank), ('cross', [(q, 0, .19) for q in (-.75, -.25, .25, .75)], [(.12, .86, .07)] * 4, plank), ('chest', [(0, 0, .55)], [(1.30, .66, .66)], cedar), ('corner', [(a * .64, b * .33, .55) for a in (-1, 1) for b in (-1, 1)], [(.07, .05, .68)] * 4, gilt), ('rail', [(0, b * .335, z) for b in (-1, 1) for z in (.25, .85)], [(1.32, .04, .05)] * 4, gilt), ('lid', [(0, 0, .925)], [(1.44, .80, .09)], cedar), ('lid2', [(0, 0, 1.0)], [(1.20, .56, .09)], cedar)])
    q = np.linspace(0, 1, 40); tube('drag', np.stack([7.25 - .15 + .5 * np.sin(q * 5) * q, 4.55 - 1.7 * q, .16 * (1 - q) ** 4 + .03 + 0 * q], -1), .022, rope, 8)
    jar = [(.03, 0), (.13, .03), (.27, .26), (.31, .50), (.25, .76), (.125, .90), (.115, 1.0), (.155, 1.06), (.13, 1.065), (.09, .97), (.02, .8)]; slim = [(.02, 0), (.08, .05), (.17, .35), (.21, .62), (.18, .84), (.105, .95), (.10, 1.08), (.14, 1.14), (.115, 1.14), (.08, 1.0), (.02, .8)]; bowl = [(.02, 0), (.09, .01), (.20, .09), (.25, .17), (.235, .175), (.18, .10), (.02, .035)]
    for i, (x, y, q, m, p) in enumerate([(7.85, 3.75, .95, clay, jar), (7.35, 3.95, .75, pale, slim), (7.95, 1.05, .9, pale, jar), (7.5, .75, .66, clay, slim), (7.75, .30, .55, clay, jar), (7.2, 1.15, .8, clay, bowl), (6.3, 8.55, .85, clay, slim), (6.72, 8.85, 1.0, pale, jar), (-6.25, 8.75, .95, clay, jar), (-6.68, 8.9, .8, pale, slim), (-7.9, -.3, .85, clay, jar), (-7.45, -.55, .6, pale, jar), (-7.75, -1.05, .75, pale, bowl), (1.32, 11.75, .62, pale, slim), (-1.32, 11.75, .62, clay, slim)]):
        o = lathe('jar', p, m, 48, .04, i); o.scale = (q,) * 3; o.location = (x, y, PORCH - .01 if y > 11 else gz(x, y) - .03); o.rotation_euler = (R.normal(0, .035), R.normal(0, .035), i)

    # ---- pyramids and doors on the hill
    pyramid('own', (0, 14.4, 5.35), 5.0, 5.6, brick, wash, 3, dressed)
    blocks('kerb', [(-2.9 + i * .83, 11.55, 5.70 + R.normal(0, .02)) for i in range(8)], (.80, .42, .34), dressed, wear=.05, bump=.02, cuts=(7, 5, 5), seed=120, chip=.6)
    for i, (x, y, b) in enumerate([(-15.5, 21.5, 3.4), (13.6, 24.5, 3.8), (-25.5, 34, 4.4), (25, 38, 4.0), (6.5, 43, 3.6), (-9.0, 45, 4.0)]): pyramid(f'p{i}', (x, y, hz(x, y) - .35), b, b * 1.16, brick, wash, 10 + i, dressed)
    for i, (x, n) in enumerate([(-11.5, 0), (10.8, 0), (-20.5, 0), (20.5, 0), (-6.4, 1), (3.6, 1), (15.5, 1), (-15.8, 1), (29, 1), (-30, 1), (-2, 2), (10, 2), (-12, 2), (22, 2), (-24, 2), (-36, 2), (36, 2), (5, 3), (-8, 3), (18, 3), (-20, 3), (31, 3)]):
        y = RISER(x, n) - .35; z = hz(x, y - .3) - .15; w = R.uniform(.9, 1.2); h = R.uniform(1.4, 1.75); mesh('hole', [(x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h)], [(0, 1, 2, 3)], dark)
        blocks('tombdoor', [(x - w / 2 - .20, y + .3, z + h / 2), (x + w / 2 + .20, y + .3, z + h / 2), (x, y + .3, z + h + .2)], [(.42, .8, h + .3), (.42, .8, h + .3), (w + 1.5, .8, .42)], wash if i % 3 else dressed, wear=.05, bump=.03, cuts=(5, 5, 7), seed=130 + i, chip=.6)
    def anywhere(R): return next((x, y) for x, y in ((R.uniform(-32, 32), R.uniform(-13, 60) if R.random() < .7 else R.uniform(10, 24)) for _ in range(99)) if abs(x) > W + 1.2 or y > BACK + 1.6)
    rubble('scatter', 9000, anywhere, chip, (.03, .26), 140, hz); rubble('big', 170, anywhere, slope, (.2, .75), 141, lambda x, y: hz(x, y) - .06)
    for j, (cx, cy, rx, ry, h) in enumerate(SPOIL): rubble('spoil', 700, lambda R: (lambda a, r: (cx + r * rx * math.cos(a), cy + r * ry * math.sin(a)))(R.uniform(0, 6.3), 1.1 * R.random() ** .6), chip, (.03, .28), 160 + j, lambda x, y: hz(x, y) - (9 if max(abs(x) - W, y - BACK) < .5 else 0))
    for j, (x0, x1, y0, y1, h) in enumerate(PITS):
        x, y = (x0 + x1) / 2, y1 - .12; z = hz(x, y1 - .8); mesh('pitdoor', [(x - .5, y - .16, z - .2), (x + .5, y - .16, z - .2), (x + .5, y - .16, z + 1.6), (x - .5, y - .16, z + 1.6)], [(0, 1, 2, 3)], dark); blocks('pitframe', [(x - .68, y - .1, z + .8), (x + .68, y - .1, z + .8), (x, y - .12, z + 1.74)], [(.34, .5, 1.8), (.34, .5, 1.8), (2.2, .56, .32)], wash, wear=.04, bump=.02, cuts=(6, 5, 10), seed=170 + j, chip=.5)
        for q in (-1.1, 1.1): lathe('jar', jar, clay if q > 0 else pale, 36, .05, 180 + j).location = (x + q, y - .7, hz(x + q, y - .7) - .04)
    for sg in (-1, 1):     # low walls of old courts, in the same mud brick
        for j, (ya, xa, xb, h) in enumerate(((4.5, 12.5, 20, .8), (-3, 11.5, 17, .6), (13.5, 13.5, 22, .9))):
            xa, xb = sg * xa, sg * xb; zz = min(hz(xa, ya), hz(xb, ya)) - .3; brick_wall('low', (xa, ya), (xb, ya + 1.2 * sg), zz, zz + h + 1.2, .34, brick, (.36, .125), seed=150 + j + 5 * (sg > 0), top=lambda u, zz=zz, h=h, j=j: zz + h + .3 + .45 * float(fbm(np.array([u * .5]), np.array([j * 3. + sg]), octaves=4, seed=151)[0]), wear=.02)
    terrain('west', -260, 260, 88, 270, 1100, 520, cliffs, cliff_mat())


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('sealed-door', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
