"""The House of Stone: Great Zimbabwe in late sun. python3 housestone.py <desk|phone> <height> <samples> <out.exr> [crop]

Inside the Great Enclosure: the outer wall sweeping round behind a floor of beaten daga and worn granite, the solid conical
tower, and on the left the narrow passage between the outer wall and a lower one. Every wall is laid course by course from
single stones without mortar, leaning back a little as it rises, with rounded ends. The pieces keepers
lay on the board (bestiary/js/saga/walls.js) come from here too: python3 housestone.py walls ../../bestiary/saga/film/walls
"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
from blackland import blades, sheet, edit, boulder, cells, _lattice_unit

SUN = (.80, -.44, .45)      # towards the sun: late, low, from the front right. The arena's module must use the same
EYE = np.array((0, -14.97, 10.1)); YARD = -.42
ONE = lambda f: (lambda x, y: float(f(np.array([x * 1.]), np.array([y * 1.]))[0]))
fb1 = lambda x, y=0., o=3, s=1: float(fbm(np.array([x * 1.]), np.array([y * 1.]), octaves=o, seed=s)[0])


# ------------------------------------------------------------------ materials
def zgranite(name, lichen=1., soil=0., tone=1., island=1., streak=0., fine=1., foot=None, small=1.):
    """Zimbabwe granite: pale grey and buff crystals weathered warm, black runs of algae, grey-green and orange lichen."""
    k = Nodes(name); P = k.P; up = k.sep(k.geo.outputs['Normal'])[2]; isl = k.geo.outputs['Random Per Island']; T_ = lambda c: tuple(min(1, x * tone) for x in c)
    broad = k.noise(.34, 6, .6); mid = k.noise(2.6, 7, .64); grain = k.noise(58, 4, .7); cr = k.sep(k.voronoi(85 * fine, out='Color'))
    col = k.mix(k.ramp(mid, .32, .68), T_((.245, .212, .176)), T_((.415, .365, .300)))
    if island:
        i2 = k.math('FRACT', k.math('MULTIPLY', isl, 17.31)); i3 = k.math('FRACT', k.math('MULTIPLY', isl, 53.7))
        own = k.mix(k.ramp(i2, .0, .45), T_((.180, .165, .148)), T_((.375, .322, .255))); own = k.mix(k.ramp(i2, .55, .95), own, T_((.480, .440, .375))); own = k.mix(k.ramp(i3, .80, .86, 0, .7), own, T_((.360, .240, .170))); own = k.mix(k.ramp(i3, .10, .05, 0, .8), own, T_((.120, .108, .098)))
        col = k.mix(.66 * island, col, own)
    col = k.mix(k.math('MULTIPLY', k.ramp(broad, .52, .70), .42), col, T_((.215, .165, .120)))                     # broad warm weathering
    col = k.mix(k.math('MULTIPLY', k.ramp(cr[0], .80, .84), .55), col, T_((.075, .068, .062))); col = k.mix(k.math('MULTIPLY', k.ramp(cr[1], .80, .84), .40), col, T_((.60, .53, .44)))
    if streak:   # water runs, black with algae
        st = k.ramp(k.noise(.42, 7, .66, stretch=(1, 1, .10)), .48, .66); col = k.mix(k.math('MULTIPLY', st, streak), col, (.050, .046, .044))
    else:
        run = k.ramp(k.noise(1.25, 7, .66, stretch=(1, 1, .09)), .465, .625); z = k.sep(P)[2]; col = k.mix(k.math('MULTIPLY', run, k.ramp(z, -.6, 5.2, .35, .92)), col, (.068, .060, .053))
        col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.55, 7, .68, vec=k.warp(P, 1., 4.)), .50, .64), .50), col, T_((.150, .128, .104))); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.40, 6, .62, vec=k.warp(P, 1., 15.)), .54, .66), .42), col, T_((.50, .445, .365)))
    if lichen:
        edge = k.math('MULTIPLY', k.math('SUBTRACT', k.noise(16, 6, .7), .5), .30)
        a = k.math('ADD', k.noise(1.5 * small, 5, .6), edge); b = k.math('ADD', k.noise(1.15 * small, 6, .62, vec=k.warp(P, 1., 9.)), edge)
        spots = k.math('ADD', k.math('SUBTRACT', 1, k.voronoi(7 * small, vec=k.warp(P, 9, .12))), k.math('MULTIPLY', edge, 1.3))
        col = k.mix(k.ramp(a, .545, .60, 0, .72 * lichen), col, k.mix(k.noise(30, 4), (.245, .255, .205), (.43, .43, .345)))      # grey green crusts
        col = k.mix(k.math('MULTIPLY', k.ramp(spots, .70, .77), k.ramp(k.noise(.8, 4), .46, .56, 0, .8 * lichen)), col, (.50, .50, .43))
        col = k.mix(k.math('MULTIPLY', k.ramp(b, .600, .635), .88 * lichen), col, k.mix(k.noise(24, 4), (.40, .150, .035), (.56, .285, .065)))   # orange
        col = k.mix(k.ramp(k.math('ADD', k.noise(1.2 * small, 5, .6, vec=k.warp(P, 1., 23.)), edge), .58, .63, 0, .6 * lichen), col, (.065, .060, .055))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .16; col = k.mix(k.ramp(ao.outputs['AO'], .80, .22, 0, .75), col, (.045, .034, .025))
    if soil: col = k.mix(k.math('MULTIPLY', k.ramp(up, .6, .95), k.ramp(k.noise(1.9, 6, .66), .40, .66, 0, soil)), col, (.36, .25, .155))
    if foot is not None: q = k.math('SUBTRACT', k.sep(P)[2], k.math('ADD', foot, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(1.3, 5), .5), .7))); col = k.mix(k.ramp(q, .22, -.16, 0, .7), col, (.27, .180, .110))
    n = k.bump(mid, .30, .05); n = k.bump(k.noise(11, 7, .68), .55, .022, n); n = k.bump(k.noise(34, 5, .7), .55, .008, n); n = k.bump(k.math('MULTIPLY', cr[2], .5), .20, .003, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': k.math('ADD', .80, k.math('MULTIPLY', k.math('SUBTRACT', grain, .5), .3)), 'Specular IOR Level': .32, 'Normal': n}))


def earth(name, light=(.420, .290, .180), dark=(.235, .150, .090), grass=True):
    """Trodden granite soil: buff and rust, with grit and last season's straw."""
    k = Nodes(name); a = k.noise(.45, 7, .62); b = k.noise(4.2, 8, .68); c = k.noise(70, 4, .72)
    f = k.math('ADD', k.math('MULTIPLY', a, .6), k.math('MULTIPLY', b, .4)); col = k.mix(k.ramp(f, .36, .64), dark, light)
    col = k.mix(k.math('MULTIPLY', k.ramp(c, .52, .72), .45), col, tuple(min(1, x * 1.45) for x in light)); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(38, 4), .58, .70), .5), col, tuple(x * .5 for x in dark))
    if grass: col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(.9, 7, .7), .50, .66), .65), col, k.mix(k.noise(26, 5, .75), (.20, .145, .065), (.52, .39, .19)))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .10; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .6), col, (.05, .034, .022))
    n = k.bump(b, .5, .05); n = k.bump(k.noise(17, 6, .7), .5, .018, n); n = k.bump(c, .5, .006, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .95, 'Specular IOR Level': .15, 'Normal': n}))


def floor_mat():
    """Burnished daga, red-brown and smooth from feet, round slabs of worn granite."""
    k = Nodes('floor'); a = k.noise(.7, 7, .62); b = k.noise(6, 8, .68); c = k.noise(60, 4, .7); slab = k.attr('slab'); tone = k.attr('tone'); crack = k.attr('crack')
    d = k.ramp(k.math('ADD', k.math('MULTIPLY', a, .6), k.math('MULTIPLY', b, .4)), .36, .64); daga = k.mix(d, (.150, .084, .050), (.360, .230, .143)); daga = k.mix(k.math('MULTIPLY', k.ramp(c, .5, .72), .35), daga, (.44, .30, .19)); daga = k.mix(k.math('MULTIPLY', k.ramp(k.noise(1.6, 6, .66), .56, .70), .55), daga, (.105, .062, .040))
    cr = k.sep(k.voronoi(95, out='Color')); st = k.mix(tone, (.190, .165, .140), (.390, .330, .260)); st = k.mix(k.math('MULTIPLY', k.ramp(k.noise(2.4, 7, .64), .36, .66), .6), st, (.33, .262, .195)); st = k.mix(k.math('MULTIPLY', k.ramp(cr[0], .78, .84), .5), st, (.085, .075, .066)); st = k.mix(k.math('MULTIPLY', k.ramp(cr[1], .78, .84), .4), st, (.58, .50, .40))
    st = k.mix(k.ramp(k.math('ADD', k.noise(1.4, 6, .6), k.math('MULTIPLY', k.math('SUBTRACT', k.noise(18, 5, .7), .5), .3)), .60, .68, 0, .5), st, (.34, .34, .275))
    film = k.math('MULTIPLY', k.ramp(k.noise(1.05, 9, .72), .40, .64), .85); film = k.math('MAXIMUM', film, k.math('MULTIPLY', k.attr('rim'), .8)); st = k.mix(film, st, k.mix(b, (.235, .150, .096), (.385, .262, .170)))       # daga trodden over the stone
    col = k.mix(slab, daga, st); col = k.mix(k.math('MULTIPLY', crack, .88), col, (.030, .020, .014))
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .07; col = k.mix(k.ramp(ao.outputs['AO'], .85, .35, 0, .6), col, (.04, .026, .018))
    r = k.math('ADD', k.mixv(slab, .70, .62), k.math('MULTIPLY', k.math('SUBTRACT', b, .5), .35)); n = k.bump(b, .30, .016); n = k.bump(k.noise(26, 6, .7), .40, .009, n); n = k.bump(c, .35, .003, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .3, 'Normal': n}))


def leaf_mat(name, a, b, c=None, trans=.4, rough=.55):
    """Leaves: a colour for each leaf, another cast for each tree; light comes through them."""
    k = Nodes(name); isl = k.geo.outputs['Random Per Island']; oi = k.n('ObjectInfo').outputs['Random']; col = k.mix(isl, a, b)
    if c: col = k.mix(k.math('MULTIPLY', k.ramp(k.math('ADD', k.math('MULTIPLY', oi, .75), k.math('MULTIPLY', k.noise(.55, 4), .5)), .56, .86), .85), col, c)
    p = k.principled(**{'Base Color': col, 'Roughness': rough, 'Specular IOR Level': .35}); t = k.n('BsdfTranslucent'); k.link(k.mix(.5, col, tuple(min(1, x * 1.9) for x in b)), t.inputs[0])
    m = k.n('MixShader'); m.inputs[0].default_value = trans; k.t.links.new(p.outputs[0], m.inputs[1]); k.t.links.new(t.outputs[0], m.inputs[2]); return k.finish(m)


def bark_mat(name='bark', a=(.115, .088, .066), b=(.235, .190, .148)):
    k = Nodes(name); o = k.n('TexCoord').outputs['Object']; f = k.noise(9, 6, .7, vec=o, stretch=(1, 1, .22)); col = k.mix(k.ramp(f, .34, .66), a, b); n = k.bump(f, .9, .04)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .92, 'Specular IOR Level': .15, 'Normal': n}))


def hill_mat():
    """Bald granite hills: grey rock run with black, dry bush in the hollows."""
    k = Nodes('hill'); up = k.sep(k.geo.outputs['Normal'])[2]; rock = k.mix(k.ramp(k.noise(.09, 7, .64), .34, .66), (.105, .092, .082), (.265, .225, .185))
    st = k.ramp(k.noise(.13, 8, .70, stretch=(1, 1, .09)), .42, .56); rock = k.mix(k.math('MULTIPLY', st, .82), rock, (.034, .031, .030)); rock = k.mix(k.ramp(k.noise(.06, 7, .7), .56, .68, 0, .5), rock, (.33, .31, .22))
    sh = k.ramp(k.voronoi(.05, 'DISTANCE_TO_EDGE', vec=k.warp(k.P, .05, 16)), 0, .02); rock = k.mix(.6, rock, k.mix(.75, (1, 1, 1), sh), 'MULTIPLY')
    soil = k.mix(k.noise(.35, 7, .7), (.165, .125, .058), (.42, .31, .155)); f = k.math('ADD', k.attr('soil'), k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.22, 8, .7), .5), .9)); col = k.mix(k.ramp(f, .42, .58), rock, soil)
    n = k.bump(k.noise(.12, 8, .66), .7, 1.6); n = k.bump(k.noise(1.4, 7, .7), .6, .22, n); n = k.bump(sh, .5, .4, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .92, 'Specular IOR Level': .15, 'Normal': n}))


# ------------------------------------------------------------------ laying stone
def lay(name, C, S, F, mat, wear=.020, bump=.010, cuts=(5, 3, 3), seed=1, chip=.5, index=0):
    """Worn blocks, each turned by its own frame (n,3,3; columns are its length, depth and height)."""
    C = np.asarray(C, np.float32); F = np.asarray(F, np.float32); n = len(C); o = blocks(name, np.zeros((n, 3)), S, mat, wear=wear, bump=bump, cuts=cuts, seed=seed, chip=chip, index=index); me = o.data; m = len(me.vertices) // n
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(n, m, 3); S = np.asarray(S, np.float32); R = rng(seed + 5)
    # no face is quite square: each stone is a little wedge-shaped, and thinner at one end
    t = v / (S[:, None] / 2); w = R.normal(0, 1, (n, 1, 5)); v = v * np.stack([1 + .035 * w[..., 0] * t[..., 2], 1 + .06 * w[..., 1] * t[..., 0], 1 + .055 * w[..., 2] * t[..., 0]], -1); v[..., 2] += .05 * S[:, None, 2] * w[..., 3] * (t[..., 0] ** 2 - .4)
    v = np.einsum('nij,nmj->nmi', F, v) + C[:, None]; v = v.reshape(-1, 3); me.vertices.foreach_set('co', v.ravel()); me.update()
    f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 4); a, b, c, d = (v[f[:, i]] for i in range(4)); fn = np.cross(c - a, d - b); fn = fn * np.linalg.norm(fn, axis=1, keepdims=True); N = np.zeros_like(v)
    for i in range(4): np.add.at(N, f[:, i], fn)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; me.normals_split_custom_set_from_vertices(N.astype(np.float32)); return o


def frame_of(t, R=None, tilt=.018, roll=0.):
    """Axes of a stone lying along t (x, y), with a hand's error."""
    a = math.atan2(t[1], t[0]) + (R.normal(0, tilt * 1.4) if R else 0); b, c = (R.normal(0, tilt, 2) if R else (0, 0)); ca, sa = math.cos(a), math.sin(a); M = np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1.]])
    if roll or b: q = roll + b; M = M @ np.array([[math.cos(q), 0, -math.sin(q)], [0, 1, 0], [math.sin(q), 0, math.cos(q)]])
    if c: M = M @ np.array([[1, 0, 0], [0, math.cos(c), -math.sin(c)], [0, math.sin(c), math.cos(c)]])
    return M


def smooth_path(pts, step=.08):
    P = np.array(pts, float); n = len(P); t = np.linspace(0, n - 1, (n - 1) * 60 + 1); i = np.minimum(t.astype(int), n - 2); f = (t - i)[:, None]; e = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); p0, p1, p2, p3 = e[i], e[i + 1], e[i + 2], e[i + 3]
    Q = .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; u = np.linspace(0, s[-1], int(s[-1] / step) + 1); return np.stack([np.interp(u, s, Q[:, 0]), np.interp(u, s, Q[:, 1])], -1), u


class Mason:
    """Gathers stones, course by course, and lays them all at once."""
    def __init__(self, seed): self.C, self.S, self.F, self.R = [], [], [], rng(seed); self.seed = seed; self.core = []; self.rough = 1.
    def put(self, c, s, f): self.C.append(c); self.S.append(s); self.F.append(f)
    def done(self, name, mat, dark, **kw):
        o = lay(name, self.C, self.S, self.F, mat, seed=self.seed, **kw)
        for i, (V, Q) in enumerate(self.core): mesh(name + '-core', V, Q, dark)
        print(name, len(self.C), 'stones', flush=True); return o

    def course(self, line, along, z, h, top, depth=(.26, .42), length=(.13, .62), cull=True, skip=None, out=1, wander=.045):
        """One course along a line of points (n,2). along: where on the wall each point is, for top(). out: +1 if left of the line is outside."""
        R = self.R; d = np.linalg.norm(np.diff(line, axis=0), axis=1); s = np.r_[0, np.cumsum(d)]; x = -R.uniform(0, .3)
        while x < s[-1] - .04:
            l = float(np.clip(R.lognormal(math.log(.275), .42), *length)); a, b = max(0, x), min(s[-1], x + l); x += l
            if b - a < .05: continue
            m = (a + b) / 2; p = np.array([np.interp(m, s, line[:, 0]), np.interp(m, s, line[:, 1])]); w = float(np.interp(m, s, along)); lim = top(w)
            if z + h * .5 > lim: continue
            i = min(np.searchsorted(s, m), len(d)) - 1; i = max(i, 0); t = (line[i + 1] - line[i]) / (d[i] + 1e-9); n = np.array([-t[1], t[0]]) * out
            if cull and z < lim - 1.1:
                e = EYE[:2] - p; e /= np.linalg.norm(e)
                if n @ e < -.25: continue
            if skip and skip(w, z, n): continue
            sag = wander * fb1(p[0] * .22, p[1] * .22, 3, self.seed) ; dp = R.uniform(*depth); j = self.rough * (R.normal(0, .011) + (R.uniform(.015, .045) if R.random() < .05 else 0) - (R.uniform(.02, .06) if R.random() < .05 else 0))
            c = p - n * (dp / 2 - j); g = .003 + abs(R.normal(0, .005)); hh = h * (1 + R.normal(0, .045)) - .003
            if R.random() < .035 and l > .24:     # two thin stones making up one course
                for q in (-1, 1): self.put((c[0], c[1], z + sag + q * h * .25), (b - a - g, dp, hh / 2 - .004), frame_of(t, R))
            elif R.random() < .03 and l > .26:    # a spall wedged beside a short one
                u = (b - a) * .72; e = t * ((b - a) - u) / 2; self.put((c[0] - e[0], c[1] - e[1], z + sag), (u - g, dp, hh), frame_of(t, R)); e = t * u / 2
                for q in (-.28, .06, .36): self.put((c[0] + e[0], c[1] + e[1], z + sag + q * h), ((b - a) - u - .006, dp, h * .28), frame_of(t, R, .05))
            else: self.put((c[0], c[1], z + sag), (b - a - g, dp, hh), frame_of(t, R))

    def wall(self, pts, t0, t1, top, z0=-.62, h=(.100, .172), ends=(True, True), skip=None, tall=None, cull=True):
        """A free-standing wall along a curve: two battered faces, a rubble heart and rounded ends. top(s): height at s along it."""
        L, s = smooth_path(pts); T = np.gradient(L, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([-T[:, 1], T[:, 0]], -1); R = self.R; hs = np.array([top(q) for q in s]); tall = tall or hs.max(); z = z0; f = lambda w: float(np.interp(w, s, hs))
        while z < tall + .1:
            hh = R.uniform(*h); half = (t0 + (t1 - t0) * np.clip((z - z0) / (tall - z0), 0, 1)) / 2; zc = z + hh / 2; A = L + N * half; B_ = L - N * half; line = [A]; al = [s]
            if ends[1]: q = np.linspace(0, np.pi, 14)[1:-1]; line.append(L[-1] + half * (np.cos(q)[:, None] * N[-1] + np.sin(q)[:, None] * T[-1])); al.append(np.full(12, s[-1]))
            line.append(B_[::-1]); al.append(s[::-1])
            if ends[0]: q = np.linspace(0, np.pi, 14)[1:-1]; line.append(L[0] + half * (-np.cos(q)[:, None] * N[0] - np.sin(q)[:, None] * T[0])); al.append(np.full(12, 0.))
            if ends[0] or ends[1]: line.append(A[:1]); al.append(s[:1]); self.course(np.concatenate(line), np.concatenate(al), zc, hh, f, skip=skip, cull=cull)
            else: self.course(A, s, zc, hh, f, skip=skip, cull=cull); self.course(B_, s, zc, hh, f, skip=skip, cull=cull, out=-1)
            # where the top lies open, the heart shows: rough stones laid flat right through
            x = R.uniform(0, .2)
            while x < s[-1]:
                lim = f(x)
                if zc + hh * .5 <= lim and zc + hh * 2.6 > min(lim, f(max(0, x - .5)), f(min(s[-1], x + .5))):
                    p = np.array([np.interp(x, s, L[:, 0]), np.interp(x, s, L[:, 1])]); i = min(int(x / .08), len(N) - 1); y = -(half - .30) + R.uniform(0, .1)
                    while y < half - .26:
                        w = R.uniform(.18, .36)
                        if R.random() < .93: c = p + N[i] * (y + w / 2); self.put((c[0], c[1], zc + .045 * fb1(c[0] * .22, c[1] * .22, 3, self.seed) - .012 + R.normal(0, .014)), (R.uniform(.22, .40), w - .012, hh * R.uniform(.75, 1.05)), frame_of(T[i] if R.random() < .6 else N[i], R, .06))
                        y += w
                x += R.uniform(.26, .36)
            z += hh
        half0, half1 = t0 / 2 - .24, t1 / 2 - .22; zt = np.maximum(hs - .30, z0); q = np.clip((zt - z0) / (tall - z0), 0, 1); ht = (half0 + (half1 - half0) * q)[:, None]
        V = np.concatenate([np.c_[L + N * half0, np.full(len(L), z0 - .2)], np.c_[L + N * ht, zt], np.c_[L - N * ht, zt], np.c_[L - N * half0, np.full(len(L), z0 - .2)]]); m = len(L); i = np.arange(m - 1); Q = np.concatenate([np.stack([i + a * m, i + 1 + a * m, i + 1 + (a + 1) * m, i + (a + 1) * m], -1) for a in range(3)]); Q = np.concatenate([Q, [[0, m, 2 * m, 3 * m], [m - 1, 2 * m - 1, 3 * m - 1, 4 * m - 1]]]); self.core.append((V, Q)); return L, N, T, s

    def round(self, c, radius, top, z0=-.62, h=(.100, .172), length=(.17, .50), fill=True, arc=(0, 2 * np.pi), cull=True, depth=(.26, .42)):
        """A solid round building: radius(z)."""
        z = z0; R = self.R
        while z < top:
            hh = min(R.uniform(*h), top - z + .02); zc = z + hh / 2; r = radius(zc); a = np.linspace(*arc, 160) + (R.uniform(0, 6) if arc[1] > 6 else 0); line = np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a)], -1); self.course(line, a * 0, zc, hh, lambda w: top + .1 + .10 * math.sin(3.1 * w), cull=cull, out=-1, length=length, depth=depth)
            if fill and zc + hh * 3.2 > top:
                for q in np.arange(-r, r, .3):
                    for u in np.arange(-r, r, .28):
                        if q * q + u * u < (r - .25) ** 2: self.put((c[0] + q, c[1] + u, zc - .02 + R.normal(0, .02)), (R.uniform(.24, .38), R.uniform(.2, .3), hh), frame_of((math.cos(q * 9), math.sin(q * 9)), R, .07))
            z += hh
        if fill: a = np.linspace(0, 2 * np.pi, 40, endpoint=False); rr = [radius(z0) - .24, radius(top) - .24]; V = np.concatenate([np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a), a * 0 + zz], -1) for r, zz in zip(rr, (z0 - .2, top - .3))]); i = np.arange(40); self.core.append((np.concatenate([V, [[*c, top - .3]]]), [(int(j), int((j + 1) % 40), int((j + 1) % 40 + 40), int(j + 40)) for j in i] + [(int(j + 40), int((j + 1) % 40 + 40), 80) for j in i]))

    def fallen(self, n, area, z, size=(.14, .40), pile=0.):
        """Stones that have come down, lying as they fell."""
        R = self.R
        for _ in range(n):
            x, y = area(R); l = R.uniform(*size); w, h = l * R.uniform(.5, .85), l * R.uniform(.30, .55); q = R.normal(0, .16, 2); M = frame_of((math.cos(R.uniform(0, 6.3)), math.sin(R.uniform(0, 6.3))), R, .16)
            self.put((x, y, z(x, y) + h * .32 + pile * R.random()), (l, w, h), M)


# ------------------------------------------------------------------ plants
def tubes(name, limbs, mat, n=7, index=0, lobes=None):
    """Many tapering limbs in one mesh. limbs: [(points, radii), ...]"""
    V, F, b = [], [], 0; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for P, r in limbs:
        P = np.asarray(P, float); r = np.asarray(r, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; up = np.array([0, 0, 1.]) if abs(T[0, 2]) < .85 else np.array([1., 0, 0]); N = np.cross(T, up); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; B_ = np.cross(T, N)
        lob = 1 if lobes is None else lobes(a)[None, :, None]; V.append((P[:, None] + r[:, None, None] * lob * (np.cos(a)[None, :, None] * N[:, None] + np.sin(a)[None, :, None] * B_[:, None])).reshape(-1, 3)); j = np.arange(len(P) - 1)[:, None] * n; k = np.arange(n)[None]; F.append((np.stack([j + k, j + (k + 1) % n, j + n + (k + 1) % n, j + n + k], -1) + b).reshape(-1, 4)); b += len(P) * n
    return mesh(name, np.concatenate(V), np.concatenate(F), mat, smooth=True, index=index)


def msasa(seed, bark, leaf, tall=7., wide=4.2, leaves=34000):
    """Msasa (Brachystegia): a short bole, limbs that fork upwards and out, and a light, layered, flat-topped crown."""
    R = rng(seed); limbs, tips = [], []
    def grow(p, d, l, r, depth):
        n = 7; P = [p]; q = p.copy(); e = d.copy()
        for i in range(n - 1):
            e = e + R.normal(0, .10, 3) + np.array([0, 0, .05 if depth < 2 else .03]); hgt = q[2] / tall; e[2] -= .30 * max(0, hgt - .78); e /= np.linalg.norm(e); q = q + e * l / (n - 1); P.append(q)
        P = np.array(P); limbs.append((P, np.linspace(r, r * .62, n)))
        if depth >= 5 or l < .32: tips.append((P[-1], r)); return
        if depth >= 3: tips.append((P[4], r))
        m = 3 if depth == 0 else int(R.choice((2, 2, 3))); az = R.uniform(0, 6.28)
        for j in range(m):
            a = az + j * 6.283 / m + R.normal(0, .35); side = np.array([math.cos(a), math.sin(a), 0]); s = R.uniform(.45, .85) * (1.05 if depth else .9); g = e + side * s; g /= np.linalg.norm(g); grow(q, g, l * R.uniform(.62, .86), r * (.70 if m == 2 else .60), depth + 1)
    lean = R.normal(0, .12, 2); grow(np.zeros(3) - np.array([0, 0, .3]), np.array([lean[0], lean[1], 1.]), tall * .27, .030 * tall, 0)
    pts = np.array([t[0] for t in tips]); sc = wide / (np.percentile(np.hypot(pts[:, 0], pts[:, 1]), 92) + 1e-6); 
    limbs = [(P * np.array([1 + (sc - 1) * .9, 1 + (sc - 1) * .9, 1.]), r) for P, r in limbs]; pts = pts * np.array([1 + (sc - 1) * .9, 1 + (sc - 1) * .9, 1.]); wood = tubes('limbs', limbs, bark, 7, 2)
    # sprays of leaflets, held level in plates
    per = max(6, leaves // len(pts)); c = np.repeat(pts, per, 0); n = len(c); a = R.uniform(0, 6.28, n); rad = .62 * (tall / 7) * np.sqrt(R.random(n)); c = c + np.stack([np.cos(a) * rad, np.sin(a) * rad, R.normal(0, .10, n) + .13 - .28 * rad ** 2], -1) * 1.0
    u = np.stack([np.cos(a), np.sin(a), R.normal(-.25, .35, n)], -1); u /= np.linalg.norm(u, axis=1, keepdims=True); nrm = np.stack([R.normal(0, .5, n), R.normal(0, .5, n), np.ones(n)], -1); w = np.cross(nrm, u); w /= np.linalg.norm(w, axis=1, keepdims=True); l = R.uniform(.055, .115, n)[:, None] * (tall / 7) ** .5; b = l * R.uniform(.28, .46, n)[:, None]
    V = np.stack([c - u * l * .5, c + w * b, c + u * l * .6, c - w * b], 1).reshape(-1, 3); lv = mesh('msasa', V, np.arange(n * 4).reshape(-1, 4), leaf, index=2); o = join([lv, wood], 'msasa'); o.pass_index = 2; o.location = (0, 0, -900); return o


def candelabra(seed, mat, bark, tall=5.):
    """Candelabra tree (Euphorbia ingens): a short trunk and a dense, upswept crown of ribbed green arms."""
    R = rng(seed); arms = []
    def arm(p, a, reach, h, r, depth):
        t = np.linspace(0, 1, 26); d = np.array([math.cos(a), math.sin(a), 0]); P = p + d * (reach * np.sin(np.clip(t * 1.9, 0, 1) * np.pi / 2))[:, None] + np.array([0, 0, 1.]) * (h * (.12 * t + .88 * t ** 1.45))[:, None] + R.normal(0, .012, (26, 3)); seg = 1 - .24 * np.abs(np.sin(np.pi * t * h / .42 + a)) ** 6; q = r * seg * np.interp(t, [0, .06, .9, 1], [.55, 1, .92, .25]); arms.append((P, q))
        if depth < 3:
            for j in range(int(R.integers(2, 4))): i = int(R.uniform(5, 15)); arm(P[i], a + R.normal(0, 1.0), reach * R.uniform(.30, .62), (h - (P[i][2] - p[2])) * R.uniform(.80, 1.04), r * .92, depth + 1)
    trunk = tall * .30
    for j in range(13): a = j * 2.4 + R.normal(0, .2); arm(np.array([0, 0, trunk * R.uniform(.72, 1.02)]), a, tall * R.uniform(.10, .30), tall * R.uniform(.55, .70), .082 * tall / 5, 1)
    A = tubes('arms', arms, mat, 16, 0, lambda a: .72 + .42 * np.abs(np.cos(2 * a)) ** 2.2); T_ = tubes('trunk', [(np.array([(0, 0, -.3), (.02, 0, trunk * .5), (0, .02, trunk * 1.1)]), [.21, .17, .16])], bark, 10); o = join([A, T_], 'candelabra'); o.location = (0, 0, -940); return o


def aloe(seed, flesh, dead, flower, stem=1.7):
    """Zimbabwe aloe (Aloe excelsa): one stem in a skirt of dead leaves, a rosette of thick curved ones, spikes of red flower."""
    R = rng(seed); top = np.array([R.normal(0, .05), R.normal(0, .05), stem]); trunk = tubes('stem', [(np.array([(0, 0, -.2), top * .5, top]), [.095, .085, .10])], dead, 9)
    def leaves(n, el, length, width, droop, mat, z0, z1, name):
        V, F = [], []; m = 11
        for i in range(n):
            a = i * 2.39996 + R.normal(0, .12); e = el(i / n) + R.normal(0, .07); L = length * R.uniform(.82, 1.08); t = np.linspace(0, 1, m); b = top * (z0 + (z1 - z0) * i / n) ; ang = e - droop * t ** 1.3 * R.uniform(.8, 1.2); ds = L / (m - 1); rr = np.r_[0, np.cumsum(np.cos(ang[1:]) * ds)]; zz = np.r_[0, np.cumsum(np.sin(ang[1:]) * ds)]; w = width * (1 - t ** 1.7) * (.75 + .5 * t * (1 - t)) + .003; d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); c = b + d * (rr + .05)[:, None] + np.array([0, 0, 1.]) * zz[:, None]; nn = np.stack([-np.sin(ang) * d[0], -np.sin(ang) * d[1], np.cos(ang)], -1)
            sec = [c + s * w[:, None] + nn * (w * .42)[:, None], c + nn * (w * .02)[:, None], c - s * w[:, None] + nn * (w * .42)[:, None], c - nn * (w * .52)[:, None]]; q = len(V) * m * 4; V.append(np.stack(sec, 1).reshape(-1, 3))
            j = np.arange(m - 1)[:, None] * 4; k = np.arange(4)[None]; F.append((np.stack([j + k, j + (k + 1) % 4, j + 4 + (k + 1) % 4, j + 4 + k], -1) + q).reshape(-1, 4))
        return mesh(name, np.concatenate(V), np.concatenate(F), mat, smooth=True)
    parts = [leaves(46, lambda f: .10 + 1.25 * f, .74, .066, 1.05, flesh, .96, 1.05, 'rosette'), leaves(90, lambda f: -1.15 + .8 * f, .56, .042, .55, dead, .22, .97, 'skirt'), trunk]
    st, fl = [], []
    for j in range(7):
        a = j * 1.05 + R.normal(0, .2); d = np.array([math.cos(a), math.sin(a), 0]); reach = R.uniform(.12, .30) if j else .02; t = np.linspace(0, 1, 12); P = top + d * (reach * t ** .6)[:, None] + np.array([0, 0, 1.]) * (t * R.uniform(.62, .82))[:, None]; st.append((P, np.linspace(.016, .009, 12)))
        for q in range(150): f = R.uniform(.50, 1); i = f * 11; b = P[int(i)] + (P[min(11, int(i) + 1)] - P[int(i)]) * (i % 1); aa = R.uniform(0, 6.28); l = .055 * (1.15 - .7 * (f - .5) * 2 * .8); e = np.array([math.cos(aa), math.sin(aa), .5 - 1.3 * (1 - f)]); fl.append((np.stack([b, b + e * l * .55, b + e * l]), [.0045, .0085, .004]))
    parts += [tubes('stalks', st, dead, 6), tubes('flowers', fl, flower, 4)]; o = join(parts, 'aloe'); o.location = (0, 0, -960); return o


def tuft_kit(mat, count=6):
    out = []
    for i in range(count):
        R = rng(700 + i); n = 95; a = R.uniform(0, 6.28, n); r = .11 * np.sqrt(R.random(n)); h = R.uniform(.22, .74, n); L = np.stack([np.cos(a), np.sin(a)], -1) * (.12 + r * 3.2)[:, None] * R.uniform(.5, 1.7, n)[:, None] + R.normal(0, .10, (n, 2)) + R.normal(0, .10, 2); roots = np.stack([r * np.cos(a), r * np.sin(a), 0 * r - .03], -1)
        g = blades('grass', roots, h, L, R.uniform(.0035, .0085, n), mat, 5, .5, 710 + i)
        # seed heads on the tallest
        big = np.argsort(-h)[:26]; t = np.linspace(0, 1, 5); hd = []
        for j in big: c = roots[j] + np.array([L[j, 0] * h[j], L[j, 1] * h[j], h[j] * (1 - .5 * np.linalg.norm(L[j]))]); d = np.array([L[j, 0], L[j, 1], .55]); d /= np.linalg.norm(d); hd.append((c + d * (t * .11)[:, None], np.array([.002, .008, .009, .006, .001]) * R.uniform(.7, 1.2)))
        o = tubes('heads', hd, mat, 4); at = o.data.attributes.new('t', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.ones(len(o.data.vertices), np.float32)); o = join([g, o], 'tuft'); o.pass_index = 2; o.location = (0, 0, -980); out.append(o)
    return out


def dry_grass():
    k = Nodes('dry-grass'); isl = k.geo.outputs['Random Per Island']; oi = k.n('ObjectInfo').outputs['Random']; col = k.mix(isl, (.37, .245, .095), (.66, .49, .235)); col = k.mix(k.ramp(k.math('FRACT', k.math('MULTIPLY', isl, 13.7)), .72, .95, 0, .75), col, (.30, .175, .085)); col = k.mix(k.math('MULTIPLY', oi, .35), col, (.50, .335, .16)); col = k.mix(k.ramp(k.attr('t'), .40, .0, 0, .75), col, (.13, .085, .042))
    p = k.principled(**{'Base Color': col, 'Roughness': .6, 'Specular IOR Level': .3}); t = k.n('BsdfTranslucent'); k.link(col, t.inputs[0]); m = k.n('MixShader'); m.inputs[0].default_value = .35; k.t.links.new(p.outputs[0], m.inputs[1]); k.t.links.new(t.outputs[0], m.inputs[2]); return k.finish(m)


# ------------------------------------------------------------------ the fighting floor
PLAT = (5.55, 6.35, 2.1)     # the raised floor: half width, half length, rounding of the corners
def plat(x, y, grow=0.):
    a, b, r = PLAT; qx, qy = np.abs(x) - (a - r), np.abs(y - .05) - (b - r); return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r - grow


def floor_height(x, y):
    """Worn granite slabs, one to a square, bedded in a floor of beaten daga."""
    R = rng(21); wx = x + .024 * fbm(x * 2.3, y * 2.3, octaves=4, seed=31); wy = y + .024 * fbm(x * 2.3 + 9, y * 2.3, octaves=4, seed=32)
    i = np.clip(np.floor(wx + 3.5), 0, 6).astype(int); sg = wy > 0; j = np.clip(np.floor(np.abs(wy) - .25), 0, 3).astype(int); cx = i - 3.; cy = np.where(sg, 1, -1) * (j + .75); u, v = wx - cx, wy - cy; id_ = i * 8 + j + 4 * sg
    n = 64; half = .458 + R.normal(0, .010, (n, 2)); half = np.minimum(half, .478); rad = R.uniform(.05, .22, (n, 4)); off = R.normal(0, .008, (n, 2)); turn = R.normal(0, .018, n); u, v = u * np.cos(turn[id_]) - v * np.sin(turn[id_]) - off[id_, 0], u * np.sin(turn[id_]) + v * np.cos(turn[id_]) - off[id_, 1]
    r = rad[id_, (u > 0) * 1 + (v > 0) * 2]; qx, qy = np.abs(u) - half[id_, 0] + r, np.abs(v) - half[id_, 1] + r; sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r; sd = sd + .009 * fbm(x * 11, y * 11, octaves=4, seed=34)
    # some slabs have split where they lie
    split = R.random(n) < .42; a = R.uniform(0, np.pi, n); c = R.uniform(-.18, .18, n); ln = u * np.cos(a[id_]) + v * np.sin(a[id_]) - c[id_] + .045 * fbm(x * 3.2, y * 3.2, octaves=4, seed=35); part = ln > 0; wide = .0045 + .006 * np.clip(fbm(x * 2.2, y * 2.2, octaves=2, seed=36) + .5, 0, 1); crack = np.where(split[id_], np.exp(-(ln / wide) ** 2), 0)
    a2 = a + R.uniform(.9, 2.2, n); ln2 = u * np.cos(a2[id_]) + v * np.sin(a2[id_]) + .04 * fbm(x * 3.4 + 5, y * 3.4, octaves=4, seed=37); sp2 = split & (R.random(n) < .40); crack = np.maximum(crack, np.where(sp2[id_] & part, np.exp(-(ln2 / wide) ** 2), 0))
    slab = np.clip(-sd / .013, 0, 1); slab = slab * slab * (3 - 2 * slab); worn = R.random(n); lift = R.normal(0, .0025, n); lift2 = R.normal(0, .0028, n); tilt = R.normal(0, .004, (n, 2))
    fl = fbm(x * 2.0, y * 2.0, octaves=5, seed=38); flake = .0055 * np.clip((fl - .05) / .03, 0, 1) + .004 * np.clip((fbm(x * 3.1 + 7, y * 3.1, octaves=5, seed=39) - .12) / .03, 0, 1); dome = -.010 * np.clip((sd + .07) / .07, 0, 1) ** 2
    zs = -.0015 + lift[id_] + np.where(part & split[id_], lift2[id_], 0) + tilt[id_, 0] * u + tilt[id_, 1] * v - flake + dome + .0022 * fbm(x * 7, y * 7, octaves=4, seed=40) - .022 * crack
    e, idc, _ = cells(x, y, .75, 43, warp=.10); dry = np.clip(-.05 + .9 * fbm(x * .6 + 4, y * .6, octaves=4, seed=44), 0, 1); w = .010 * dry; dc = np.where(w > .0006, 1 - np.clip((e - w * .4) / (w * .9 + 1e-6), 0, 1), 0) * (1 - slab) * .7
    bury = np.clip(fbm(x * .95 + 2, y * .95, octaves=5, seed=45) * 1.9 + .30, 0, 1); zd = -.017 + .013 * bury + .0045 * fbm(x * 1.7, y * 1.7, octaves=4, seed=41) + .0022 * fbm(x * 9, y * 9, octaves=3, seed=42) - .006 * dc; seam = np.exp(-(np.maximum(sd, 0) / .012) ** 2) * (1 - slab); zd = zd - .012 * seam * (1 - bury * .6)
    z = zd * (1 - slab) + np.maximum(zs, zd - .004) * slab; cover = np.clip((zd - zs + .001) / .004, 0, 1) * slab; slab = slab * (1 - .9 * cover); edge = plat(x, y)
    z = z - .5 * np.clip((edge + .16) / .05, 0, 1); rim = np.clip(1 + sd / .05, 0, 1) * (.35 + .65 * bury); return np.minimum(z, .010), {'slab': slab, 'tone': np.clip(worn[id_] + .15 * part * split[id_], 0, 1), 'crack': np.maximum(np.maximum(crack * slab, dc), seam * .75), 'rim': rim * slab}


# ------------------------------------------------------------------ the yard
OUTER = [(-20.5, -9), (-19.6, -3), (-17.6, 3.6), (-13.8, 9.8), (-8.2, 14.0), (-1.4, 16.0), (5.6, 15.9), (12.2, 13.6), (17.6, 9.2), (21.4, 3.4), (23.4, -3)]
INNER = [(-11.4, 8.5), (-9.4, 10.3), (-6.9, 11.8), (-4.1, 12.9)]      # and beyond a doorway,
INNER2 = [(-16.6, -4.6), (-15.7, .6), (-14.0, 4.6), (-12.9, 6.6)]
TOWER = (5.0, 10.6)

def yard(x, y):
    z = YARD + .07 * fbm(x * .35, y * .35, octaves=4, seed=2) + .018 * fbm(x * 2.6, y * 2.6, octaves=3, seed=8); r = np.hypot(x * .8, y); z = z + .30 * np.clip((r - 9.) / 7, 0, 1) ** 1.4
    z = z - .42 * np.clip((-y - 6.6) / 2.2, 0, 1)
    d = plat(x, y); return np.where(d < -.3, np.minimum(z, -.75), z + .05 * np.exp(-(np.maximum(d, 0) / .25) ** 2))


def stones_mat(): return zgranite('masonry', foot=YARD + .02)


def wall_top(s):
    """The outer wall's broken skyline: whole where the builders left it, slipped where it has not been touched."""
    return 5.75 + .42 * fb1(s * .11, 3.3, 3, 11) + .16 * fb1(s * .9, 1.1, 2, 12) - 1.15 * math.exp(-((s - 22.6) / 1.5) ** 2) - .55 * math.exp(-((s - 42.) / 2.2) ** 2)


def low_top(q): return 2.70 + .30 * fb1(q * .3, 8., 3, 13) + .12 * fb1(q * 1.1, 2., 2, 14) - .55 * max(0, q - 7.2) / 1.6
def low_top2(q): return 2.75 + .35 * fb1(q * .2, 4., 3, 13) + .12 * fb1(q * 1.1, 6., 2, 14) - .8 * math.exp(-((q - 6.2) / 1.1) ** 2)


def build():
    s = start(); light_groups('day', 'fire')
    sky(SUN, strength=.60, sun=5.6, size=.012, colour=(1., .735, .44), zenith=(.16, .28, .54), horizon=(.98, .72, .46), power=.46)
    R = rng(8); gz = ONE(yard); mason = stones_mat(); dark = plain('heart', (.035, .026, .019), 1.); slabmat = zgranite('kerb', lichen=.55, soil=.45, foot=YARD + .05, small=1.5); rock = zgranite('rock', island=.25, streak=.75, soil=.5, small=.7, fine=.8); ground = earth('earth')

    # ---- the fighting floor and its edge
    X, Y = np.meshgrid(np.arange(-5.75, 5.751, .0125), np.arange(-6.6, 6.7, .0125)); Z, at = floor_height(X, Y); sheet('floor', X, Y, Z, floor_mat(), at)
    m = Mason(31); a = np.linspace(0, 2 * np.pi, 2400); d = np.stack([np.cos(a), np.sin(a)], -1); lo, hi = np.zeros(len(a)), np.full(len(a), 14.)
    for _ in range(40): q = (lo + hi) / 2; inside = plat(d[:, 0] * q, d[:, 1] * q) < 0; lo = np.where(inside, q, lo); hi = np.where(inside, hi, q)
    rim = d * lo[:, None]
    for z, h, dp, ln in ((-.545, .15, (.3, .4), (.22, .7)), (-.395, .15, (.3, .4), (.22, .7)), (-.250, .14, (.3, .42), (.22, .75)), (-.093, .175, (.34, .58), (.34, .95))):
        m.R = rng(int(-z * 1000)); m.course(rim * (1 + (.012 if z < -.3 else 0)), a * 0, z, h, lambda w: 9, dp, ln, cull=False, out=-1, wander=.0)
    m.done('edge', slabmat, dark, wear=.030, bump=.017, cuts=(9, 7, 4), chip=.6)
    # ---- steps down from the front, each a curve of stones
    m = Mason(33)
    for i in range(4):
        rr = 3.35 + i * .56; zt = -.12 - i * .165; q0 = max(math.asin(2.95 / rr), math.acos(min(1, 3.35 / rr))); q = np.linspace(np.pi + q0, 2 * np.pi - q0, 160); line = np.stack([rr * np.cos(q), -3.55 + rr * np.sin(q)], -1); m.rough = .8; m.course(line, q * 0, zt - .085, .17, lambda w: 9, (.66, .80), (.46, 1.05), cull=False, out=-1, wander=0.)
    m.done('steps', slabmat, dark, wear=.032, bump=.018, cuts=(9, 9, 4), chip=.6)

    # ---- the great wall, with its band of chevrons
    m = Mason(41); band = (24.5, 47.); zb = [None]; L, S_ = smooth_path(OUTER)
    def skip(w, z, n): return band[0] < w < band[1] and 4.72 < z < 5.32 and n[1] < .2 and wall_top(w) > 5.55
    L, N, T, S_ = m.wall(OUTER, 2.7, 1.75, wall_top, ends=(False, False), skip=skip, tall=6.1, z0=-.7)
    half = (2.7 + (1.75 - 2.7) * (5.02 + .7) / 6.8) / 2
    face = L - N * half; ss = np.r_[0, np.cumsum(np.linalg.norm(np.diff(face, axis=0), axis=1))]; x = 0; flip = 1; ch = Mason(43)
    while x < ss[-1]:       # two rows of slabs leaning one against the next
        w = float(np.interp(x, ss, S_)); p = np.array([np.interp(x, ss, face[:, 0]), np.interp(x, ss, face[:, 1])]); i = min(int(np.searchsorted(ss, x)), len(T) - 1); t, n = T[i], -N[i]; sag = .045 * fb1(p[0] * .22, p[1] * .22, 3, 41)
        if band[0] + .1 < w < band[1] - .1 and wall_top(w) > 5.55:
            for row, zz in ((0, 4.875), (1, 5.165)):
                if ch.R.random() < .03: continue
                c = p - n * (.13 + ch.R.normal(0, .010)); ch.put((c[0], c[1], zz + sag + ch.R.normal(0, .006)), (.315 + ch.R.normal(0, .012), .30, .088 + ch.R.normal(0, .008)), frame_of(t, ch.R, .03, roll=flip * (1 if row else -1) * .80))
        x += .232; flip = -flip
    zt = lambda f, h: np.c_[f, np.full(len(f), h) + .045 * fbm(f[:, 0] * .22, f[:, 1] * .22, octaves=3, seed=41)]; ii = (S_ > band[0]) & (S_ < band[1]); back = (L - N * (half - .085))[ii]; mesh('band-back', np.concatenate([zt(back, 4.6), zt(back, 5.45)]), [(j, j + 1, j + 1 + len(back), j + len(back)) for j in range(len(back) - 1)], mason)
    m.done('great-wall', mason, dark, wear=.015, bump=.013, cuts=(4, 3, 3)); ch.done('chevrons', mason, dark, wear=.016, bump=.007, cuts=(5, 3, 3))
    # ---- the lower wall and the passage behind it, and the tower
    m = Mason(51); m.wall(INNER, 1.35, .95, low_top, ends=(True, True), tall=3.); m.wall(INNER2, 1.35, .95, low_top2, ends=(True, True), tall=3.); m.done('inner-wall', mason, dark, wear=.017, bump=.013, cuts=(5, 3, 3))
    m = Mason(53); m.round(TOWER, lambda z: 2.02 - .80 * np.clip((z + .6) / 7.2, 0, 1) ** 1.12, 6.55); m.done('tower', mason, dark, wear=.017, bump=.013, cuts=(5, 3, 3))
    # ---- low walls of houses long gone, nearer to the floor
    m = Mason(55); jag = lambda h, sd, lo=.25: (lambda q: max(lo, h + .28 * fb1(q * .55, sd * 3.1, 3, sd) + .10 * fb1(q * 2.6, sd, 2, sd + 1)))
    m.wall([(-7.3, 8.3), (-8.6, 6.6), (-9.5, 4.3), (-9.6, 1.8), (-8.9, -.6)], .95, .74, lambda q: jag(1.05, 15)(q) - .5 * max(0, q - 7.6) / 2, tall=1.3)
    m.wall([(-9.9, -3.0), (-10.4, -5.2), (-10.2, -8.0), (-9.2, -10.6)], .95, .74, jag(.85, 16), tall=1.2)
    m.wall([(8.3, 7.4), (9.6, 5.9), (10.5, 3.8), (10.7, 1.4), (10.2, -.9)], .95, .74, lambda q: jag(.95, 17)(q) - .6 * max(0, q - 7.2) / 2, tall=1.3)
    m.wall([(10.9, -3.6), (11.1, -6.0), (10.6, -8.8)], .95, .74, jag(.55, 18), tall=1.1)
    m.wall([(-3.75, -7.5), (-4.1, -8.8), (-5.2, -10.4), (-7.0, -11.6)], .85, .68, jag(.12, 20, -.2), z0=-.95, tall=.6); m.wall([(3.75, -7.4), (4.3, -8.9), (5.6, -10.4), (7.2, -11.3)], .85, .68, jag(-.02, 21, -.2), z0=-.95, tall=.6)      # either side of the steps
    m.wall([(-1.7, 11.3), (-.4, 10.6), (1.1, 10.4)], .9, .72, lambda q: jag(.72, 19)(q), tall=1.1)
    m.done('low-walls', mason, dark, wear=.024, bump=.013, cuts=(7, 5, 4))
    # ---- what has come down
    m = Mason(57); foot = lambda path, off, sp, lo=0., hi=1.: (lambda R, L=smooth_path(path)[0]: tuple(L[int(R.uniform(lo, hi) * (len(L) - 1))] + np.array([R.normal(0, sp), -off - abs(R.normal(0, sp))])))
    m.fallen(150, lambda R: (R.random(), foot(OUTER, 1.55, .45, .28, .75)(R))[1], gz); m.fallen(60, lambda R: (R.normal(-2.4, .8), R.normal(12.2, .5)), gz, pile=.12); m.fallen(50, foot(INNER, .95, .35, .25, 1.), gz)
    m.fallen(46, lambda R: (R.normal(-8.6, .45), R.normal(-1.7, .55)), gz); m.fallen(40, lambda R: (R.normal(10.2, .45), R.normal(-2.1, .5)), gz); m.fallen(40, lambda R: (TOWER[0] + 2.5 * math.cos(R.uniform(3, 6.4)) + R.normal(0, .2), TOWER[1] + 2.4 * math.sin(R.uniform(3.2, 6.2)) + R.normal(0, .2)), gz, (.10, .30))
    m.fallen(70, lambda R: ((lambda x: (x, R.uniform(-9, 9)))(R.choice((-1, 1)) * R.uniform(6.3, 12))), gz, (.08, .28)); m.done('fallen', mason, dark, wear=.030, bump=.018, cuts=(6, 5, 4), chip=.7)

    # ---- the ground
    x = np.r_[np.arange(-26, -12, .14), np.arange(-12, 12, .05), np.arange(12, 26.1, .14)]; y = np.r_[np.arange(-13, 9, .05), np.arange(9, 22, .11)]; X, Y = np.meshgrid(x, y); sheet('yard', X, Y, yard(X, Y), ground)
    pebble = stone('pebble', (.42, .34, .25), (.24, .185, .13), scale=2, dust=.3, island=.8, crack=0, edge=0); anywhere = lambda R: next((x, y) for x, y in ((R.uniform(-13, 13), R.uniform(-12, 14)) for _ in range(99)) if plat(x, y) > .1 and not (abs(x) < 3.6 and -9 < y < -6))
    rubble('pebbles', 3600, anywhere, pebble, (.010, .075), 85, gz)

    # ---- dry grass: thick at the feet of the walls, thin where people walk, and in the joints
    straw = dry_grass(); kit = tuft_kit(straw); O_, Os = smooth_path(OUTER); I_, _ = smooth_path(INNER); J_, _ = smooth_path(INNER2); near = [O_, I_, J_] + [smooth_path(p)[0] for p in ([(-7.3, 8.3), (-8.6, 6.6), (-9.5, 4.3), (-9.6, 1.8), (-8.9, -.6)], [(-9.9, -3.0), (-10.4, -5.2), (-10.2, -8.0), (-9.2, -10.6)], [(8.3, 7.4), (9.6, 5.9), (10.5, 3.8), (10.7, 1.4), (10.2, -.9)], [(10.9, -3.6), (11.1, -6.0), (10.6, -8.8)], [(-1.7, 11.3), (-.4, 10.6), (1.1, 10.4)], [(-3.75, -7.5), (-4.1, -8.8), (-5.2, -10.4), (-7.0, -11.6)], [(3.75, -7.4), (4.3, -8.9), (5.6, -10.4), (7.2, -11.3)])]; thick = (1.36, .70, .70, .50, .50, .50, .50, .47, .45, .45)
    from scipy.spatial import cKDTree
    trees = [cKDTree(p) for p in near]
    def clear(x, y): return min(t.query((x, y))[0] - w for t, w in zip(trees, thick))
    n = 0
    for _ in range(26000):
        x, y = R.uniform(-22, 22), R.uniform(-12.5, 16)
        if plat(x, y) < .14 or (abs(x) < 3.9 and y < -5.9) or math.hypot(x - TOWER[0], y - TOWER[1]) < 2.12: continue
        c = min(clear(x, y), math.hypot(x - TOWER[0], y - TOWER[1]) - 2.0); 
        if c < .06: continue
        p = .85 * math.exp(-(c / .42) ** 2) + .55 * max(0, fb1(x * .30, y * .30, 3, 72) * 1.7 - .10) + (.25 if plat(x, y) < .45 else 0)
        if R.random() > p * .62: continue
        q = R.uniform(.45, 1.15) * (1.15 if c < .6 else .8); instance(kit[int(R.integers(6))], (x, y, gz(x, y)), (R.normal(0, .06), R.normal(0, .06), R.uniform(0, 6.28)), (q * 1.15, q * 1.15, q), 2); n += 1
    print('tufts', n, flush=True)
    for _ in range(210):   # on the broken tops
        L, w = ((O_, wall_top), (O_, wall_top), (I_, low_top), (J_, low_top2))[int(R.integers(4))]; i = int(R.uniform(.05, .95) * (len(L) - 1)); z = w(i * .08); q = R.uniform(.35, .85); instance(kit[int(R.integers(6))], (L[i, 0] + R.normal(0, .3), L[i, 1] + R.normal(0, .3), z - .07), (0, 0, R.uniform(0, 6.28)), q, 2)

    # straw and grit blown over the floor, most of it at the edges
    ln = []
    for _ in range(1500):
        x, y = R.uniform(-5.2, 5.2), R.uniform(-6., 6.1); d = plat(x, y)
        if d > -.12 or R.random() > .10 + .9 * math.exp(-((d + .1) / .7) ** 2) + .25 * (fb1(x * .9, y * .9, 3, 61) > .25): continue
        a = R.uniform(0, 6.28); l = R.uniform(.04, .22); t = np.linspace(-.5, .5, 4); c = np.array([x, y, .002]); ln.append((c + np.stack([np.cos(a) * t * l - np.sin(a) * .1 * l * t * t, np.sin(a) * t * l + np.cos(a) * .1 * l * t * t, 0 * t], -1), np.full(4, R.uniform(.0018, .0036))))
    o = tubes('litter', ln, straw, 4); o.data.attributes.new('t', 'FLOAT', 'POINT').data.foreach_set('value', np.ones(len(o.data.vertices), np.float32)); rubble('grit', 260, lambda R: next((x, y) for x, y in ((R.uniform(-5.2, 5.2), R.uniform(-6, 6)) for _ in range(999)) if -.9 < plat(x, y) < -.15 and not (abs(x) < 3.6 and abs(y) < 4.35)), pebble, (.006, .028), 86, lambda x, y: -.018)

    # ---- trees
    bark = bark_mat(); green = leaf_mat('msasa', (.085, .105, .030), (.225, .215, .070), (.330, .120, .040)); kits = [msasa(3, bark, green, 7.4, 4.6), msasa(5, bark, green, 6.4, 4.2), msasa(9, bark, green, 8.2, 4.8), msasa(12, bark, green, 5.6, 3.6)]
    for i, (x, y, q) in enumerate([(-15.5, 18.5, 1.12), (-9.4, 20.5, 1.2), (-2.6, 21.5, 1.05), (2.9, 24.5, 1.25), (9.8, 20.4, 1.16), (15.8, 19.0, 1.2), (20.5, 15.0, 1.1), (-21.5, 13.5, 1.15), (-24.6, 6.4, 1.1), (26.5, 8.5, 1.1), (-6.0, 28, 1.3), (14, 29, 1.3), (-17, 30, 1.35), (24, 26, 1.3), (-30, 22, 1.3), (34, 20, 1.2), (6.5, 34, 1.3)]): instance(kits[i % 4], (x, y, -.4), (0, 0, i * 2.17), q * np.array([1, 1, R.uniform(.92, 1.08)]), 2)
    gum = plain('spurge', (.105, .150, .062), .5); cand = candelabra(4, gum, bark, 5.2); cand2 = candelabra(8, gum, bark, 4.6)
    instance(cand, (-12.6, 17.6, .9), (0, 0, .4), 1.25); instance(cand2, (12.6, 18.2, .8), (0, 0, 2.), 1.25); instance(cand2, (-12.6, -1.6, gz(-12.6, -1.6)), (0, 0, 1.), .66)
    flesh = leaf_mat('aloe', (.115, .150, .075), (.185, .185, .095), (.225, .110, .060), trans=.08, rough=.45); dead = plain('skirt', (.205, .140, .085), .9); red = leaf_mat('flower', (.52, .060, .022), (.68, .150, .035), trans=.25); al = [aloe(1, flesh, dead, red, 1.75), aloe(2, flesh, dead, red, 1.15), aloe(6, flesh, dead, red, 2.3)]
    for i, x, y, q in ((0, -7.0, 9.9, 1.0), (1, -7.9, 9.3, .9), (2, 8.4, 10.6, 1.05), (1, 9.4, 9.7, 1.), (0, 12.4, 6.6, 1.0), (1, 1.9, 13.1, .95), (2, -12.2, 2.4, 1.), (1, -11.8, 1.2, .9), (0, -10.2, 6.9, .8)): instance(al[i], (x, y, gz(x, y)), (R.normal(0, .05), R.normal(0, .05), i * 2 + x), q)

    # ---- the hill and the bald granite beyond
    D = [(-48, 118, 40, 34, 19), (-20, 140, 34, 30, 15), (-78, 135, 40, 36, 17), (22, 175, 60, 40, 13), (78, 165, 48, 40, 16), (112, 150, 40, 36, 12), (52, 118, 18, 15, 6.5), (4, 104, 16, 13, 4.5)]
    def land(x, y):
        wx = x + 7 * fbm(x * .03, y * .03, octaves=4, seed=91); wy = y + 7 * fbm(x * .03 + 7, y * .03, octaves=4, seed=92); h = 0 * x
        for cx, cy, a, b_, t in D: q = np.clip(1 - np.abs((wx - cx) / a) ** 2.3 - np.abs((wy - cy) / b_) ** 2.3, 0, 1) ** .62; h = np.maximum(h, t * q) + .16 * np.minimum(h, t * q)
        return h + 1.4 * fbm(x * .02, y * .02, octaves=4, seed=93) + (.5 * fbm(x * .16, y * .16, octaves=5, seed=94)) * np.clip(h / 3, .2, 1) - .4
    nx, ny = 760, 420; X = np.linspace(-190, 190, nx); Y = 24 + 300 * np.linspace(0, 1, ny) ** 1.5; X, Y = np.meshgrid(X, Y); Z = land(X, Y); gy, gx = np.gradient(Z, axis=(0, 1)); steep = np.hypot(gx / (X[0, 1] - X[0, 0]), gy / np.gradient(Y[:, 0])[:, None]); high = np.clip(Z / 4., 0, 1); so = np.clip(1 - high * 1.15 + .55 * (fbm(X * .05, Y * .05, octaves=4, seed=95) > .22) - .3 * np.clip(steep - .5, 0, 1), 0, 1); sheet('hills', X, Y, Z, hill_mat(), {'soil': so}); lz = ONE(land)
    bs = [boulder('b%d' % i, 200 + i, rock) for i in range(6)]
    for i, (x, y, r) in enumerate([(-52, 100, 5.5), (-44, 102, 4.2), (-58, 104, 4.6), (-47.5, 106, 6.2), (-36, 112, 4.4), (-30, 118, 3.6), (-24, 122, 4.8), (-15, 126, 3.4), (30, 142, 4.6), (37, 145, 3.2), (72, 134, 5.2), (80, 138, 4.), (-68, 112, 4.2), (50, 108, 3.2), (55, 107, 2.4), (2, 96, 2.8), (6.5, 97, 2.0), (-9, 100, 2.2)]): z = lz(x, y); instance(bs[i % 6], (x, y, z + r * .45), (R.normal(0, .2), R.normal(0, .2), i * 1.7), (r, r * .9, r * R.uniform(.7, .95)))
    for i, (x, y, r) in enumerate([(-50, 101, 3.2), (-23, 121, 2.6), (31.5, 142, 2.6), (73, 134, 3.)]): instance(bs[(i + 3) % 6], (x, y, lz(x, y) + r * 2.7), (.2, .1, i), (r, r * .9, r * .8))
    k = 0
    for _ in range(2600):
        x, y = R.uniform(-150, 150), 34 + 190 * R.random() ** 1.3; z = lz(x, y); j = fb1(x * .045, y * .045, 4, 96)
        if j < (.16 if z > 3.5 else -.30) or k > 640: continue
        q = R.uniform(.55, 1.15); instance(kits[int(R.integers(4))], (x, y, z - .3), (0, 0, R.uniform(0, 6.28)), (q, q, q * R.uniform(.75, 1.)), 2); k += 1
    # an old wall between the boulders on the hill
    m = Mason(61); m.wall([(-46, 95), (-41, 98.5), (-35, 101)], 2., 1.5, lambda q: lz(-41, 98) + 2.6 + .5 * fb1(q * .3, 1, 2, 5), z0=lz(-41, 97) - 2, h=(.26, .34), tall=lz(-41, 98) + 3.2); m.done('hill-wall', mason, dark, wear=.04, cuts=(3, 3, 3))

    # ---- a few things left about: burnished pots, a grindstone
    clay = stone('pot', (.300, .165, .095), (.125, .070, .045), scale=3, dust=.2, pits=.15, island=0, crack=0, edge=.1, rough=.5); soot = stone('soot', (.105, .080, .064), (.040, .032, .028), scale=3, dust=.25, pits=.15, island=0, crack=0, edge=.1, rough=.42); jar = [(.03, 0), (.16, .02), (.285, .16), (.315, .31), (.255, .47), (.165, .545), (.150, .60), (.178, .665), (.162, .67), (.13, .60), (.12, .52), (.02, .45)]; bowl = [(.02, 0), (.12, .015), (.215, .10), (.235, .19), (.222, .195), (.18, .11), (.02, .05)]
    for i, (x, y, q, mt, p) in enumerate([(-4.35, 5.35, .95, soot, jar), (-3.72, 5.62, .70, clay, jar), (-4.62, 4.75, .72, clay, bowl), (4.15, 5.40, .85, clay, jar), (4.55, 4.80, .62, soot, jar), (3.55, 5.66, .72, soot, bowl), (-4.55, -4.75, .66, clay, jar)]): o = lathe('pot', p, mt, 56, .03, i); o.scale = (q,) * 3; o.location = (x, y, -.022); o.rotation_euler = (R.normal(0, .03), R.normal(0, .03), i * 1.1)
    q = blocks('quern', [(0, 0, 0)], (.74, .50, .17), slabmat, wear=.07, bump=.02, cuts=(18, 14, 6), seed=7); edit(q, lambda x, y, z: (x, y, z - .055 * np.exp(-((x / .24) ** 2 + (y / .13) ** 2)) * (z > 0))); q.location = (4.55, -4.75, .05); q.rotation_euler = (0, 0, .5); q = instance(bs[0], (4.62, -4.72, .15), (0, 0, .3), (.12, .07, .06))
    return s


# ------------------------------------------------------------------ the walls keepers lay on the board
def pieces(out, samples=128, size=512, count=6):
    """Six short stretches of waist-high wall, one square long, with this scene's sun and sky baked into them.
    out.webp: three across, two down; the upper half in sun, the lower half in shade. out.bin: their shapes."""
    import json, struct, cv2
    from grade import grade
    s = start(samples); light_groups('day', 'fire'); lit = sky(SUN, strength=.60, sun=5.6, size=.012, colour=(1., .735, .44), zenith=(.16, .28, .54), horizon=(.98, .72, .46), power=.46)
    mat = zgranite('masonry', lichen=.8, soil=.25, small=2.2, fine=1.6, foot=-.06); mesh('daga', [(-30, -30, 0), (60, -30, 0), (60, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], earth('daga', (.33, .205, .125), (.165, .092, .054), False)); dark = plain('heart', (.035, .026, .019), 1.); obs, heads, blob = [], [], b''
    for i in range(count):
        m = Mason(400 + i * 7); m.rough = .5; R = m.R; z = -.012; X0 = i * 6.
        for k in range(3):
            h = R.uniform(.132, .150); hx, hy = .47 - .008 * k + R.normal(0, .004), .295 - .018 * k; r = .19; a = np.linspace(0, 2 * np.pi, 400, endpoint=False) + R.uniform(0, 6.28); a = np.r_[a, a[:1]]; d = np.stack([np.cos(a), np.sin(a)], -1); lo, hi = np.zeros(len(a)), np.full(len(a), 1.)
            for _ in range(24): q = (lo + hi) / 2; u, v = np.abs(d[:, 0] * q) - hx + r, np.abs(d[:, 1] * q) - hy + r; inside = np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0) < r; lo = np.where(inside, q, lo); hi = np.where(inside, hi, q)
            m.course(d * lo[:, None] + np.array([X0, 0]), a * 0, z + h / 2, h, lambda w: 9, (.24, .285), (.21, .38), cull=False, out=-1, wander=0.); z += h
            if k == 2: heart = len(m.C)
            for q in (np.arange(-.27, .28, R.uniform(.17, .21)) if k == 2 else ()): m.put((X0 + q + R.normal(0, .012), R.normal(0, .018), z - h * .56 + R.normal(0, .006)), (R.uniform(.18, .24), R.uniform(.20, .26), h * .86), frame_of((1, 0), R, .10))       # small stones packed into the heart
        o = m.done('piece%d' % i, mat, dark, wear=.026, bump=.013, cuts=(4, 3, 3), chip=.6); me = o.data; n = len(m.C); each = len(me.vertices) // n; me.materials.clear(); me.materials.append(mat)
        blocks('fill', [(X0, 0, .17)], (.60, .22, .34), dark, wear=.02, bump=0)
        at = me.attributes.new('stone', 'INT', 'POINT'); at.data.foreach_set('value', np.repeat(np.arange(n), each).astype(np.int32)); at = me.attributes.new('mid', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', np.repeat(np.array(m.C, np.float32), each, 0).ravel())
        # the sides nobody can see: under each stone, and in the heart of the wall
        P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); C = np.array(m.C); bm = bmesh.new(); bm.from_mesh(me); layer = bm.verts.layers.int['stone']; gone = []
        for f in bm.faces:
            c = C[f.verts[0][layer]]; q = np.array(f.calc_center_median()); out_ = c[:2] - np.array([X0, 0]); 
            if f.normal.z < (.2 if f.verts[0][layer] >= heart else -.8) or (np.linalg.norm(out_) > .12 and np.linalg.norm(q[:2] - np.array([X0, 0])) < np.linalg.norm(out_) - .09 and abs(f.normal.z) < .5): gone.append(f)
        bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(me); bm.free(); me.update(); obs.append(o)
    # one sheet of texture for each piece
    pics = []
    for i, o in enumerate(obs):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers.new(name='uv'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(68), island_margin=.010, area_weight=0., scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        im = bpy.data.images.new('b%d' % i, size, size, float_buffer=True); t = mat.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; mat.node_tree.nodes.active = t; got = []
        for sun in (1, 0):
            lit.hide_render = not sun; s.render.bake.margin = 10; s.render.bake.use_pass_direct = s.render.bake.use_pass_indirect = True; bpy.ops.object.bake(type='COMBINED', margin=10, use_clear=True); px = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(px); got.append(px.reshape(size, size, 4)[::-1, :, :3].copy())
        pics.append(got)
    conf = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'grades.json')))['house-of-stone']; conf = {a: b for a, b in conf.items() if a not in ('sky', 'bloom', 'vignette')}
    row = lambda q, r: np.concatenate([pics[r * 3 + c][q] for c in range(3)], 1); sheet_ = np.concatenate([row(0, 0), row(0, 1), row(1, 0), row(1, 1)], 0); H, W = sheet_.shape[:2]; y = grade(sheet_, np.full((H, W), 18., np.float32), bloom=0, **conf); cv2.imwrite(out + '.webp', (y[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
    for i, o in enumerate(obs):
        me = o.data; me.calc_loop_triangles(); nl = len(me.loops); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); N = np.array([v.normal[:] for v in me.vertices]); st = np.empty(len(me.vertices), np.int32); me.attributes['stone'].data.foreach_get('value', st); md = np.empty(len(me.vertices) * 3, np.float32); me.attributes['mid'].data.foreach_get('vector', md); md = md.reshape(-1, 3)
        key = np.c_[vi, np.round(uv * 8191).astype(int)]; uq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); v = vi[first]; T_ = np.array([t.loops[:] for t in me.loop_triangles]); T_ = inv[T_]
        off = np.array([i * 6., 0, 0]); g = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], -1); p, c, nn = g(P[v] - off), g(md[v] - off), g(N[v]); u = uv[first]; u = np.stack([(i % 3 + u[:, 0]) / 3, 1 - ((i // 3) + 1 - u[:, 1]) / 4], -1)     # u, v with v up, in the sunlit half
        put = lambda a, d: a.astype(d).tobytes() + b'\0' * (-len(a.astype(d).tobytes()) % 4); part = {'at': len(blob), 'verts': len(v), 'tris': len(T_), 'stones': int(st.max()) + 1}; blob += put(np.round(np.c_[p, c] * 20000), '<i2') + put(np.round(u * 65535), '<u2') + put(np.round(np.c_[nn, (st[v] * 37 % 101) / 101.] * 127), 'i1') + put(T_, '<u2'); heads.append(part)
    h = json.dumps(heads, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(out + '.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('pieces', [(q['verts'], q['tris'], q['stones']) for q in heads], len(blob) // 1024, 'KB', os.path.getsize(out + '.webp') // 1024, 'KB')


if __name__ == '__main__':
    if sys.argv[1] == 'walls': pieces(sys.argv[2], *map(int, sys.argv[3:])); sys.exit()
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    shoot('house-of-stone', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
