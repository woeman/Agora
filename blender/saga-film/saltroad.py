"""The Salt Road: Taghaza in the far north of Mali, past noon. python3 saltroad.py <desk|phone> <height> <samples> <out.exr> [crop]

A trodden court between houses built of salt. Left, a store roofed with camel skins; right, an awning of hide over lashed
slabs, bales and waterskins; behind, the diggings, the salt flat with its raised polygons, and low dunes in the haze.
"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
import stage
from scipy.spatial import cKDTree

SUN = (-.70, -.27, .80)     # towards the sun: high, from the left and a little in front. The arena's module must use the same
ONE = lambda f: (lambda x, y: float(f(np.array([x * 1.]), np.array([y * 1.]))[0]))
smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))


# ------------------------------------------------------------------ materials
def vec(k, name): return k.n('Attribute', attribute_name=name).outputs['Vector']


def salt(name, pale=(.67, .625, .56), grey=(.415, .385, .35), mud=(.345, .235, .155), pink=(.52, .355, .275), bands=1., dirt=.6, dust=.5, glint=1., base=None, trans=0., rough=.50):
    """Rock salt as it is quarried: grey and cream beds a finger thick, parted by films of tan and pinkish mud, weathered to a
    dull crystalline crust. 'bed' is each block's own bedding direction, so every slab carries its own beds."""
    k = Nodes(name); B_ = vec(k, 'bed'); P = k.P; isl = k.geo.outputs['Random Per Island']; up = k.sep(k.geo.outputs['Normal'])[2]
    w = k.warp(B_, 1.6, .16); w = k.warp(w, 7, .022)
    b1 = k.noise(9, 3, .6, vec=w, stretch=(.05, .05, 1)); b2 = k.noise(26, 4, .65, vec=w, stretch=(.045, .045, 1)); b3 = k.noise(3.1, 2, .5, vec=w, stretch=(.05, .05, 1))
    cloud = k.noise(2.6, 7, .66, vec=B_); fine = k.noise(19, 7, .7, vec=B_)
    col = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', b1, .6), k.math('MULTIPLY', cloud, .4)), .36, .62), grey, pale)
    col = k.mix(k.math('MULTIPLY', k.ramp(b3, .50, .60), .60 * bands), col, pink)
    seam = k.math('MULTIPLY', k.ramp(b2, .52, .60), k.ramp(k.noise(3.5, 5, .6, vec=B_), .34, .56)); col = k.mix(k.math('MULTIPLY', seam, .80 * bands), col, mud)
    col = k.mix(.42, col, k.mix(isl, (.66, .62, .58), (1.12, 1.08, 1.03)), 'MULTIPLY')
    # crystals: interlocked grains, each with its own tone and its own tilt
    g = k.voronoi(34, out='Color', vec=k.warp(P, 24, .02)); gs = k.sep(g); col = k.mix(.30, col, k.mix(gs[0], (.70, .69, .68), (1.22, 1.22, 1.22)), 'MULTIPLY')
    col = k.mix(k.math('MULTIPLY', k.ramp(fine, .53, .70), .45), col, tuple(x * .62 for x in grey))
    # rain and dew leave it dissolved in streaks, and dirt washes down
    st = k.math('MULTIPLY', k.ramp(k.noise(3.1, 6, .64, stretch=(1, 1, .16)), .50, .72), k.ramp(up, .75, .35)); col = k.mix(k.math('MULTIPLY', st, dirt * .85), col, (.300, .220, .155))
    ao = k.n('AmbientOcclusion', samples=3); ao.inputs['Distance'].default_value = .16; col = k.mix(k.ramp(ao.outputs['AO'], .82, .25, 0, .80), col, (.205, .145, .095))
    if base is not None:   # splashed and sanded at the foot
        lim = k.math('ADD', base, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(1.4, 5), .5), .9)); col = k.mix(k.ramp(k.math('SUBTRACT', k.sep(P)[2], lim), .22, -.16, 0, .85), col, (.445, .325, .215))
    e = k.math('MULTIPLY', k.attr('edge'), k.ramp(fine, .30, .56)); col = k.mix(k.math('MULTIPLY', e, .55), col, tuple(min(1, x * 1.18) for x in pale))   # light gathers in a broken edge
    d = k.math('MULTIPLY', k.ramp(up, .55, .93), k.ramp(k.noise(1.9, 6, .65), .36, .62, 0, dust)); col = k.mix(d, col, k.mix(k.noise(1.1, 4), (.47, .335, .205), (.60, .45, .29)))
    n = k.bump(cloud, .5, .05); n = k.bump(k.math('MULTIPLY', b2, 1.), .55 * bands, .016, n); n = k.bump(fine, .75, .018, n)
    pit = k.ramp(k.voronoi(17, vec=k.warp(P, 9, .05)), .05, .36); n = k.bump(k.mix(k.ramp(k.noise(3.6, 4), .42, .60), (1, 1, 1), pit), .45, .020, n)
    tilt = k.n('VectorMath', operation='MULTIPLY_ADD'); k.link(g, tilt.inputs[0]); tilt.inputs[1].default_value = (.44 * glint,) * 3; tilt.inputs[2].default_value = (-.22 * glint,) * 3
    a = k.n('VectorMath', operation='ADD'); k.link(n, a.inputs[0]); k.link(tilt.outputs[0], a.inputs[1]); nn = k.n('VectorMath', operation='NORMALIZE'); k.link(a.outputs[0], nn.inputs[0]); n = nn.outputs[0]
    r = k.mixv(k.math('MULTIPLY', k.ramp(gs[1], .70, .90), k.math('SUBTRACT', 1, d)), min(1, rough + .32), rough * .55)
    b = k.principled(**{'Base Color': col, 'Roughness': r, 'IOR': 1.544, 'Specular IOR Level': .5, 'Normal': n})
    if not trans: return k.finish(b)
    t = k.n('BsdfTranslucent'); k.link(k.mix(.5, col, (.80, .66, .52)), t.inputs[0]); mx = k.n('MixShader'); mx.inputs[0].default_value = trans; k.t.links.new(b.outputs[0], mx.inputs[1]); k.t.links.new(t.outputs[0], mx.inputs[2]); return k.finish(mx)


def floor_mat(name):
    """Laid slabs of poor grey-tan salt, trodden and greasy, with sand in every seam."""
    k = Nodes(name); P = k.P; t = k.attr('tint'); sandy = k.attr('sandy'); seam = k.attr('seam')
    off = k.n('CombineXYZ'); k.link(k.math('MULTIPLY', t, 37.), off.inputs[2]); a = k.n('VectorMath', operation='ADD'); k.link(P, a.inputs[0]); k.link(off.outputs[0], a.inputs[1]); Q = a.outputs[0]
    # a slab laid flat shows its beds as wandering contours
    lev = k.noise(.85, 5, .60, vec=Q); con = k.noise(1., 3, .6, vec=k.vecmul(lev, 26.)); con2 = k.noise(1., 3, .6, vec=k.vecmul(lev, 48.))
    cloud = k.noise(2.2, 7, .66, vec=Q); fine = k.noise(21, 7, .7)
    col = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', cloud, .5), k.math('MULTIPLY', con, .5)), .36, .64), (.222, .184, .143), (.425, .370, .300))
    col = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', k.ramp(con2, .49, .57), k.ramp(k.noise(1.7, 5, .6, vec=Q), .36, .56)), .58), col, (.180, .116, .072)); col = k.mix(k.math('MULTIPLY', k.ramp(con, .50, .62), .60), col, (.365, .235, .170))
    col = k.mix(.60, col, k.mix(t, (.62, .57, .53), (1.24, 1.21, 1.15)), 'MULTIPLY')
    g = k.voronoi(38, out='Color', vec=k.warp(P, 24, .02)); gs = k.sep(g); col = k.mix(.34, col, k.mix(gs[0], (.66, .65, .64), (1.28, 1.28, 1.28)), 'MULTIPLY')
    col = k.mix(k.math('MULTIPLY', k.ramp(fine, .54, .72), .50), col, (.130, .098, .072)); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(1.05, 7, .7), .54, .74), .42), col, (.145, .106, .074))
    grit = k.noise(120, 3, .75); sandc = k.mix(k.noise(.9, 5), (.300, .212, .132), (.420, .308, .198)); sandc = k.mix(k.math('MULTIPLY', k.ramp(grit, .5, .7), .4), sandc, (.18, .125, .078))
    sandc = k.mix(k.attr('out'), sandc, k.mix(k.math('MULTIPLY', k.ramp(grit, .5, .7), .35), k.mix(k.noise(.9, 5), (.400, .286, .180), (.525, .390, .252)), (.27, .185, .115)))
    lay = k.math('ADD', sandy, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(6, 7, .68), .5), .9)); lay = k.ramp(lay, .38, .66); col = k.mix(lay, col, sandc)
    col = k.mix(k.math('MULTIPLY', k.ramp(k.math('MULTIPLY', k.attr('lip'), k.math('MULTIPLY', k.math('ADD', .45, fine), k.ramp(k.noise(1.5, 5, .6), .42, .60, .15, 1.25))), .30, .95), .66), col, (.56, .505, .43)); col = k.mix(k.math('MULTIPLY', seam, .80), col, (.085, .058, .038))
    n = k.bump(cloud, .4, .03); n = k.bump(con2, .30, .008, n); n = k.bump(fine, .65, .014, n); pit = k.ramp(k.voronoi(21, vec=k.warp(P, 9, .05)), .05, .34); n = k.bump(k.mix(k.ramp(k.noise(3.2, 4), .46, .62), (1, 1, 1), pit), .5, .016, n); n = k.bump(grit, .35, .005, n)
    r = k.mixv(k.math('MULTIPLY', k.ramp(gs[1], .80, .92), k.math('SUBTRACT', 1, lay)), .82, .34)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .38, 'Normal': n}))


def flat_mat(name):
    """The ground: tan sand near the houses, going over to a crust of salt heaved into polygons."""
    k = Nodes(name); P = k.P; cr = k.attr('crust'); rd = k.attr('ridge'); a = k.noise(.55, 8, .62); b = k.noise(5, 8, .68); c = k.noise(70, 4, .74)
    sandc = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', a, .6), k.math('MULTIPLY', b, .4)), .36, .64), (.385, .275, .172), (.545, .405, .262)); sandc = k.mix(k.math('MULTIPLY', k.ramp(c, .5, .72), .35), sandc, (.27, .185, .115))
    crust = k.mix(k.ramp(k.math('ADD', k.math('MULTIPLY', k.noise(.16, 7, .62), .55), k.math('MULTIPLY', b, .45)), .36, .62), (.335, .258, .180), (.485, .400, .305)); crust = k.mix(k.math('MULTIPLY', k.ramp(k.noise(1.3, 6, .65), .52, .72), .60), crust, (.40, .275, .180))
    crust = k.mix(k.math('MULTIPLY', k.ramp(k.math('ADD', rd, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(9, 6, .7), .5), .9)), .18, .85), .86), crust, (.66, .60, .51)); crust = k.mix(k.math('MULTIPLY', k.ramp(c, .52, .72), .35), crust, (.36, .29, .215)); crust = k.mix(k.math('MULTIPLY', k.ramp(k.sep(P)[1], 11, 40), .72), crust, k.mix(k.noise(.3, 7, .65), (.49, .425, .345), (.735, .685, .605)))
    lay = k.ramp(k.math('ADD', cr, k.math('MULTIPLY', k.math('SUBTRACT', b, .5), 1.1)), .10, .92); col = k.mix(lay, sandc, crust)
    # far off, where the mesh has no ridges left, the polygons are only drawn
    y = k.sep(P)[1]; far = k.ramp(y, 30, 52); w = k.warp(P, .35, 2.2); f1 = k.ramp(k.voronoi(.17, 'DISTANCE_TO_EDGE', vec=w), .10, .0); f2 = k.ramp(k.voronoi(.42, 'DISTANCE_TO_EDGE', vec=w), .08, .0); fr = k.math('MAXIMUM', f1, k.math('MULTIPLY', f2, .6))
    col = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', fr, far), .90), col, (.84, .80, .73)); col = k.mix(k.math('MULTIPLY', far, k.ramp(k.noise(.022, 6, .6, stretch=(.5, 1.6, 1)), .46, .66, 0, .58)), col, (.49, .375, .26))
    ao = k.n('AmbientOcclusion', samples=3); ao.inputs['Distance'].default_value = .12; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .5), col, (.20, .14, .09))
    wave = k.n('TexWave', wave_type='BANDS', bands_direction='X', wave_profile='SIN'); wave.inputs['Scale'].default_value = 1.9; wave.inputs['Distortion'].default_value = 5.; wave.inputs['Detail'].default_value = 2.5; mp = k.n('Mapping'); k.link(P, mp.inputs[0]); mp.inputs['Rotation'].default_value = (0, 0, .45); k.link(mp.outputs[0], wave.inputs['Vector'])
    n = k.bump(k.math('MULTIPLY', wave.outputs[1], k.math('MULTIPLY', k.math('SUBTRACT', 1, lay), k.ramp(k.noise(.4, 3), .42, .62))), .35, .03); n = k.bump(b, .55, .035, n); n = k.bump(c, .45, .006, n); n = k.bump(k.math('MULTIPLY', fr, far), .6, .12, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': k.mixv(lay, .95, .72), 'Specular IOR Level': .3, 'Normal': n}))


def digs_mat(name):
    """The diggings: red clay on top, then beds of salt parted by mud, chopped down square."""
    k = Nodes(name); P = k.P; z = k.sep(P)[2]; up = k.sep(k.geo.outputs['Normal'])[2]; w = k.warp(P, .5, .22); b1 = k.noise(2.6, 3, .6, vec=w, stretch=(.03, .03, 1)); b2 = k.noise(8, 4, .65, vec=w, stretch=(.03, .03, 1)); b = k.noise(4, 8, .68)
    beds = k.mix(k.ramp(b1, .38, .60), (.335, .270, .200), (.585, .515, .425)); beds = k.mix(k.math('MULTIPLY', k.ramp(b2, .50, .59), .85), beds, (.290, .180, .112)); beds = k.mix(k.math('MULTIPLY', k.ramp(b1, .53, .63), .7), beds, (.47, .285, .205))
    clay = k.mix(b, (.36, .235, .145), (.50, .345, .215)); lim = k.math('ADD', -.62, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.6, 5), .5), .5)); face = k.mix(k.ramp(k.math('SUBTRACT', z, lim), -.05, .05), beds, clay)
    top = k.mix(k.ramp(k.noise(.9, 7, .65), .38, .62), (.42, .345, .260), (.60, .53, .44)); top = k.mix(k.math('MULTIPLY', k.ramp(b, .5, .7), .55), top, (.41, .30, .20)); high = k.ramp(z, -.42, -.18); top = k.mix(high, top, clay)
    col = k.mix(k.ramp(up, .55, .88), face, top); ao = k.n('AmbientOcclusion', samples=3); ao.inputs['Distance'].default_value = .35; col = k.mix(k.ramp(ao.outputs['AO'], .8, .25, 0, .65), col, (.17, .115, .075))
    pick = k.noise(9, 3, .6, stretch=(1, 1, .22)); n = k.bump(b2, .6, .05); n = k.bump(b, .7, .06, n); n = k.bump(k.math('MULTIPLY', pick, k.ramp(up, .8, .4)), .5, .04, n); n = k.bump(k.noise(40, 4, .7), .5, .012, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .75, 'Specular IOR Level': .35, 'Normal': n}))


def dune_mat(name):
    k = Nodes(name); up = k.sep(k.geo.outputs['Normal'])[2]; col = k.mix(k.noise(.02, 6), (.50, .300, .150), (.61, .395, .212)); col = k.mix(k.ramp(k.noise(.05, 6, .6, stretch=(.4, 1.6, 1)), .52, .7, 0, .35), col, (.50, .35, .215))
    n = k.bump(k.noise(.5, 5, .6, stretch=(.35, 1.4, 1)), .35, .5); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .95, 'Specular IOR Level': .1, 'Normal': n}))


def skin(name, dark=(.105, .062, .036), mid=(.265, .165, .093), light=(.47, .325, .205), trans=0., seams=False, rough=.72, scale=1.):
    """Camel or goat hide: dark along the back, paler and bare where it has worn, stiff and a little greasy."""
    k = Nodes(name); P = k.P; isl = k.geo.outputs['Random Per Island']; a = k.noise(1.5 * scale, 7, .62); b = k.noise(8 * scale, 7, .68); hair = k.noise(60 * scale, 4, .7, stretch=(1, .16, .5))
    f = k.math('ADD', k.math('MULTIPLY', a, .62), k.math('MULTIPLY', b, .38)); col = k.mix(k.ramp(f, .34, .52), dark, mid); col = k.mix(k.ramp(f, .50, .66), col, light)
    if seams: col = k.mix(.62, col, k.mix(k.attr('tint'), (.50, .46, .43), (1.45, 1.38, 1.28)), 'MULTIPLY')
    else: col = k.mix(.50, col, k.mix(isl, (.55, .52, .50), (1.45, 1.40, 1.32)), 'MULTIPLY')
    col = k.mix(k.math('MULTIPLY', k.ramp(hair, .45, .68), .40), col, dark); up = k.sep(k.geo.outputs['Normal'])[2]; col = k.mix(k.math('MULTIPLY', k.ramp(up, .5, .95), k.ramp(k.noise(2.2, 6, .65), .46, .68, 0, .55)), col, (.52, .40, .27))
    ao = k.n('AmbientOcclusion', samples=3); ao.inputs['Distance'].default_value = .10; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .6), col, (.045, .028, .018))
    n = k.bump(a, .4, .06); n = k.bump(b, .55, .020, n); n = k.bump(hair, .45, .006, n)
    if seams: s = k.attr('seam'); col = k.mix(k.math('MULTIPLY', s, .75), col, (.055, .034, .022)); n = k.bump(s, .6, .02, n)
    b_ = k.principled(**{'Base Color': col, 'Roughness': rough, 'Specular IOR Level': .32, 'Normal': n})
    if not trans: return k.finish(b_)
    t = k.n('BsdfTranslucent'); k.link(k.mix(.5, col, (.62, .34, .13)), t.inputs[0]); mx = k.n('MixShader'); mx.inputs[0].default_value = trans; k.t.links.new(b_.outputs[0], mx.inputs[1]); k.t.links.new(t.outputs[0], mx.inputs[2]); return k.finish(mx)


def coat(name, dark=(.175, .105, .056), light=(.455, .315, .185)):
    """A dromedary's coat: sandy, shaggier and darker on the hump, neck and shoulder, dusty below."""
    k = Nodes(name); o = k.n('TexCoord').outputs['Object']; oi = k.n('ObjectInfo').outputs['Random']; z = k.sep(o)[2]; a = k.noise(2.6, 6, .62, vec=o); h = k.noise(26, 5, .7, vec=o, stretch=(1, 1, .35))
    col = k.mix(k.ramp(a, .34, .66), dark, light); shag = k.math('MAXIMUM', k.attr('shag'), 0.); col = k.mix(k.math('MULTIPLY', shag, k.ramp(h, .30, .60, .45, 1.)), col, (.095, .055, .030)); col = k.mix(k.math('MULTIPLY', k.ramp(h, .48, .68), .5), col, tuple(x * .55 for x in dark)); col = k.mix(.6, col, k.mix(oi, (.58, .54, .52), (1.32, 1.28, 1.22)), 'MULTIPLY'); col = k.mix(k.ramp(z, .28, .02, 0, .55), col, (.52, .40, .27))
    n = k.bump(a, .5, .05); n = k.bump(k.noise(11, 5, .65, vec=o, stretch=(1, 1, .5)), .7, .03, n); n = k.bump(h, 1., .028, n); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .88, 'Specular IOR Level': .15, 'Sheen Weight': .25, 'Normal': n}))


def rope_mat(name='rope', light=(.44, .325, .185), dark=(.20, .135, .072)):
    k = Nodes(name); b = k.noise(48, 4, .7); col = k.mix(b, dark, light); n = k.bump(k.noise(70, 3, .7), .8, .008); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .92, 'Specular IOR Level': .12, 'Normal': n}))


def copper(name='copper'):
    """Copper bars that have crossed a desert: brown skin, bright where they rubbed, green in the hollows."""
    k = Nodes(name); a = k.noise(7, 7, .66); b = k.noise(30, 5, .7); isl = k.geo.outputs['Random Per Island']; tarn = k.mix(k.ramp(a, .35, .62), (.075, .038, .024), (.215, .095, .050)); col = k.mix(k.math('MULTIPLY', k.ramp(b, .50, .68), k.ramp(isl, .1, .9, .25, .9)), tarn, (.72, .30, .145))
    ao = k.n('AmbientOcclusion', samples=3); ao.inputs['Distance'].default_value = .05; gr = k.math('MULTIPLY', k.ramp(ao.outputs['AO'], .85, .45), k.ramp(a, .42, .60)); col = k.mix(k.math('MULTIPLY', gr, .8), col, (.115, .25, .19)); n = k.bump(a, .4, .02); n = k.bump(b, .4, .006, n)
    return k.finish(k.principled(**{'Base Color': col, 'Metallic': k.math('SUBTRACT', .85, k.math('MULTIPLY', gr, .8)), 'Roughness': k.mixv(b, .34, .66), 'Normal': n}))


def _mixv(k, f, a, b): return k.math('ADD', k.math('MULTIPLY', f, k.math('SUBTRACT', b, a)), a)
def _vecmul(k, f, s): c = k.n('CombineXYZ'); k.link(k.math('MULTIPLY', f, s), c.inputs[2]); return c.outputs[0]
Nodes.mixv = _mixv; Nodes.vecmul = _vecmul


# ------------------------------------------------------------------ geometry
def edit(o, f):
    me = o.data; v = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); w = np.stack(f(*v.T), -1).astype(np.float32); me.vertices.foreach_set('co', w.ravel()); me.update(); return o


def sheet(name, X, Y, Z, mat, attrs=None, index=0, keep=None):
    ny, nx = X.shape; i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1]
    if keep is not None: i = i[keep[:-1, :-1] & keep[1:, :-1] & keep[:-1, 1:] & keep[1:, 1:]]
    i = i.ravel(); return mesh(name, np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + nx + 1, i + nx], -1), mat, smooth=True, index=index, attrs={a: v.ravel() for a, v in (attrs or {}).items()})


def turn(yaw=0., pitch=0., roll=0.):
    """Rotations as (n, 3, 3): roll about x, then pitch about y, then yaw about z."""
    y, p, r = np.broadcast_arrays(*(np.atleast_1d(np.asarray(a, float)) for a in (yaw, pitch, roll))); o, i = y * 0, y * 0 + 1
    M = lambda *v: np.stack(v, -1).reshape(-1, 3, 3); return M(np.cos(y), -np.sin(y), o, np.sin(y), np.cos(y), o, o, o, i) @ M(np.cos(p), o, np.sin(p), o, i, o, -np.sin(p), o, np.cos(p)) @ M(i, o, o, o, np.cos(r), -np.sin(r), o, np.sin(r), np.cos(r))


def slabs(name, C, S, mat, M=None, wear=.02, melt=.02, cuts=(12, 7, 6), seed=1, chip=.5, broken=.25, bed=2):
    """Blocks of salt: sawn square once, since softened by dew, pitted, runnelled and broken at the corners. bed: which own axis crosses the beds."""
    C = np.atleast_2d(np.asarray(C, float)); n = len(C); S = np.broadcast_to(np.asarray(S, float), C.shape); R = rng(seed); M = np.broadcast_to(np.eye(3) if M is None else M, (n, 3, 3))
    o = blocks(name, np.zeros_like(C), S, mat, wear=wear, bump=0, cuts=cuts, seed=seed, chip=chip); me = o.data; m = len(me.vertices) // n
    v = np.zeros(n * m * 3, np.float32); me.vertices.foreach_get('co', v); p = v.reshape(n, m, 3).astype(float); half = S[:, None] / 2
    nr = p / half; blocks_ref = nr.copy(); k_ = np.abs(nr) ** 6; nr = np.sign(nr) * k_; nr /= np.linalg.norm(nr, axis=2, keepdims=True) + 1e-9      # which way each point faces
    off = R.uniform(-40, 40, (n, 1, 3)); q = (p + off).reshape(-1, 3); f = lambda s, sd, oc=4: fbm(q[:, 0] * s, q[:, 1] * s, q[:, 2] * s, oc, seed + sd).reshape(n, m)
    low = f(2.2, 1, 3); rough = f(9., 2, 4); pit = np.maximum(0, f(5., 3, 3) - .12)
    d = -melt * (.55 + .8 * low + .55 * rough + 2.0 * pit) * R.uniform(.5, 1.5, (n, 1))
    p = p + nr * d[..., None]
    for _ in range(2):   # a corner or an arris knocked away
        a = R.normal(0, 1, (n, 1, 3)); a /= np.linalg.norm(a, axis=2, keepdims=True); reach = (np.abs(a) * half).sum(2); s_ = (p * a).sum(2); lim = np.where(R.random((n, 1)) < broken, np.maximum(reach * R.uniform(.60, .86, (n, 1)), reach - R.uniform(.03, .11, (n, 1))), reach * 2); over = np.maximum(0, s_ - lim - .02 * f(6., 5, 3)); p = p - a * over[..., None]
    bd = p[..., [1, 2, 0]] if bed == 0 else p[..., [0, 2, 1]] if bed == 1 else p
    w = np.einsum('nij,nmj->nmi', M, p) + C[:, None]; me.vertices.foreach_set('co', w.reshape(-1, 3).astype(np.float32).ravel())
    at = me.attributes.new('bed', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', (bd + off).reshape(-1, 3).astype(np.float32).ravel())
    nr = np.sort(np.abs(blocks_ref), axis=2)[..., 1]; me.attributes.new('edge', 'FLOAT', 'POINT').data.foreach_set('value', smooth((nr - .80) / .18).ravel().astype(np.float32))
    if me.attributes.get('custom_normal'): me.attributes.remove(me.attributes['custom_normal'])
    me.update(); return o


def drape(P, ground, pins=None, steps=90, inner=14, g=.010, stretch=1.0, bend=.35, thick=.012, grip=.75, mask=None):
    """A sheet let fall: points P (ny, nx, 3) settle on ground(x, y) under their own weight, keeping their lengths."""
    P = P.astype(float).copy(); old = P.copy(); hold = np.zeros(P.shape[:2], bool) if pins is None else pins; w = np.where(hold, 0., 1.)[..., None]; fix = P.copy(); L0 = []
    def pair(dy, dx):
        a = np.s_[max(0, -dy):P.shape[0] - max(0, dy), max(0, -dx):P.shape[1] - max(0, dx)]; b = np.s_[max(0, dy):P.shape[0] - max(0, -dy), max(0, dx):P.shape[1] - max(0, -dx)]; return a, b
    links = []
    for dy, dx, k_ in ((0, 1, 1.), (1, 0, 1.), (1, 1, .55), (1, -1, .55), (0, 2, bend), (2, 0, bend)):
        a, b = pair(dy, dx); l = np.linalg.norm(P[b] - P[a], axis=2, keepdims=True) * stretch; ix = np.indices(P.shape[:2]); col = (ix[0 if dy else 1] // max(dy, abs(dx))) % 2
        for c in (0, 1): links.append((a, b, l, k_, (col[a] == c)[..., None]))
    for s_ in range(steps):
        v = (P - old) * .965; old = P.copy(); P = P + v * w; P[..., 2] -= g * w[..., 0] * .5
        for _ in range(inner):
            for a, b, l, k_, on in links:
                d = P[b] - P[a]; n_ = np.linalg.norm(d, axis=2, keepdims=True) + 1e-9; ws = w[a] + w[b] + 1e-9; c = d * ((n_ - l) / n_ / ws) * k_ * on; A = P[a] + c * w[a]; P[a] = A; Bq = P[b] - c * w[b]; P[b] = Bq
        h = ground(P[..., 0], P[..., 1]) + thick; side = P[..., 2] < h - .16; P[..., :2] = np.where(side[..., None], old[..., :2], P[..., :2]); h = np.where(side, ground(P[..., 0], P[..., 1]) + thick, h); side = P[..., 2] < h - .16; hit = (P[..., 2] < h) & ~side; old[..., 2] = np.where(hit, h, old[..., 2]); P[..., 2] = np.where(hit, h, P[..., 2]); P[..., :2] = np.where(hit[..., None], old[..., :2] * grip + P[..., :2] * (1 - grip), P[..., :2]); P = np.where(hold[..., None], fix, P)
    return P


def thicken(o, t):
    m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = t; m.offset = 0; return o


def hide_shape(R, n=70, size=(2.3, 1.7)):
    """The outline of a flayed hide: a broad body, four leg tabs and a neck."""
    u, v = np.meshgrid(np.linspace(-.62, .62, n), np.linspace(-.62, .62, n)); a, b = u / .47, v / .40; w = .06 * fbm(u * 5 + R.uniform(0, 50), v * 5, octaves=4, seed=int(R.integers(999)))
    body = np.sqrt((np.abs(a) ** 2.8 + np.abs(b) ** 2.8)) < 1 - .12 * np.cos(a * 3) + w; keep = body
    for sx in (-1, 1):
        for sy in (-1, 1): t = ((u - sx * .36) * sx * .5 + (v - sy * .30) * sy * .86); s = (u - sx * .36) * sx * .86 - (v - sy * .30) * sy * .5; keep = keep | ((t > -.1) & (t < .27 + w) & (np.abs(s) < .085 - .10 * np.maximum(t, 0) + w * .3))
    keep = keep | ((u > .3) & (u < .60 + w) & (np.abs(v) < .10 + w * .3)); return u * size[0] / 1.0, v * size[1] / 1.0, keep


def rope(name, pts, r, mat, n=3, turns=9., index=0, close=False):
    """Two or three strands laid together along a line."""
    P = np.array(pts, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; m = max(8, int(L[-1] / (r * 1.6))); t = np.linspace(0, L[-1], m); P = np.stack([np.interp(t, L, P[:, i]) for i in range(3)], -1)
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; ref = np.array([.31, .22, .93]); N = np.cross(T, ref); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; B2 = np.cross(T, N); out = []
    for i in range(n): a = t / r / turns * 2 * np.pi * 1.2 + i * 2 * np.pi / n; out.append(tube(name, P + (N * np.cos(a)[:, None] + B2 * np.sin(a)[:, None]) * r * .52, r * .56, mat, 6, index))
    return join(out, name)


def nets(f, lo, hi, step):
    """Mesh the skin of a solid given as f(x, y, z) < 0."""
    ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]; X = np.meshgrid(*ax, indexing='ij'); F = f(*X); S = F < 0; n = np.array(F.shape); acc = np.zeros((*(n - 1), 3)); cnt = np.zeros(n - 1)
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; cut = lambda A, c: A[tuple(slice(c[q], n[q] - 1 + c[q]) for q in range(3))]
    for a in corners:
        for q in range(3):
            if a[q]: continue
            b = list(a); b[q] = 1; fa, fb = cut(F, a), cut(F, b); x = (fa < 0) != (fb < 0); t = np.where(x, fa / np.where(x, fa - fb, 1), 0); p = np.zeros((*x.shape, 3)); p[...] = a; p[..., q] = t; acc += p * x[..., None]; cnt += x
    on = cnt > 0; ids = np.full(on.shape, -1); ids[on] = np.arange(on.sum()); cell = np.stack(np.nonzero(on), -1); V = (acc[on] / cnt[on][:, None] + cell) * step + np.array(lo); Q = []
    for q in range(3):
        a, b = [i for i in range(3) if i != q]; s0 = np.moveaxis(S, q, 0); x = np.stack(np.nonzero(s0[:-1] != s0[1:]), -1); inside = s0[:-1][tuple(x.T)]; g = np.zeros_like(x); g[:, q] = x[:, 0]; g[:, a] = x[:, 1]; g[:, b] = x[:, 2]; ok = (g[:, a] > 0) & (g[:, b] > 0) & (g[:, a] < n[a] - 1) & (g[:, b] < n[b] - 1); g = g[ok]; inside = inside[ok]
        def at(da, db): h = g.copy(); h[:, a] -= da; h[:, b] -= db; return ids[tuple(h.T)]
        quad = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], -1); flip = inside if q != 1 else ~inside; Q.append(np.where(flip[:, None], quad, quad[:, ::-1]))
    return V, np.concatenate(Q).astype(np.int32)


def capsule(a, b, ra, rb, sq=(1, 1, 1)):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = d @ d + 1e-9
    def f(x, y, z): t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L, 0, 1); return np.sqrt(((x - a[0] - t * d[0]) / sq[0]) ** 2 + ((y - a[1] - t * d[1]) / sq[1]) ** 2 + ((z - a[2] - t * d[2]) / sq[2]) ** 2) - (ra + (rb - ra) * t)
    return f


def blend(parts, k_=.07):
    def f(x, y, z):
        out = None
        for p in parts:
            p, r = p if isinstance(p, tuple) else (p, k_); q = p(x, y, z)
            if out is None: out = q; continue
            h = np.clip(.5 + .5 * (out - q) / r, 0, 1); out = out * (1 - h) + q * h - r * h * (1 - h)
        return out
    return f


def cells(x, y, step, seed, jitter=.46, warp=.10):
    """Distance to the nearest edge of a net of polygons, and a number for each polygon."""
    R = rng(seed); a, b = np.meshgrid(np.arange(x.min() - 3 * step, x.max() + 3 * step, step), np.arange(y.min() - 3 * step, y.max() + 3 * step, step)); a = a + (np.arange(a.shape[0]) % 2)[:, None] * step * .5
    S = np.stack([a.ravel(), b.ravel()], -1) + R.uniform(-jitter, jitter, (a.size, 2)) * step
    w = warp * step; f = 2.4 / step; px = x + w * fbm(x * f, y * f, octaves=4, seed=seed + 1) * 1.6; py = y + w * fbm(x * f, y * f, octaves=4, seed=seed + 2) * 1.6
    d, i = cKDTree(S).query(np.stack([px.ravel(), py.ravel()], -1), k=2); e = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.linalg.norm(S[i[:, 0]] - S[i[:, 1]], axis=1) + 1e-9)
    return e.reshape(x.shape), R.random(len(S))[i[:, 0]].reshape(x.shape), i[:, 0].reshape(x.shape)


# ------------------------------------------------------------------ the floor
WX, WY = 5.62, 6.35                 # half width and length of the court's own sheet
def court(x, y):
    """The court: slabs laid to the game's own squares, irregular flags sunk in sand round them."""
    wx = x + .010 * fbm(x * 2.1, y * 2.6, octaves=4, seed=31); wy = y + .010 * fbm(x * 2.6 + 9, y * 2.1, octaves=4, seed=32); R = rng(5)
    # squares: columns at whole units, rows split by a half-unit strip of narrower slabs with joints of their own
    ci = np.clip(np.floor(wx + 3.5), 0, 6); s = np.sign(wy); ri = np.clip(np.floor(np.abs(wy) - .25), 0, 3); mid = np.abs(wy) < .25
    ex = np.abs(wx + 3.5 - np.round(wx + 3.5)); ey = np.minimum(np.abs(np.abs(wy) - .25 - np.clip(np.round(np.abs(wy) - .25), 0, 4)), 9); cut = np.array([-3.5, -2.62, -1.31, -.42, .78, 1.72, 2.71, 3.5]); em = np.min([np.abs(wx - c) for c in cut], 0)
    e = np.where(mid, np.minimum(em, np.abs(np.abs(wy) - .25)), np.minimum(ex, ey)); num = np.where(mid, 60 + np.searchsorted(cut, wx.ravel()).reshape(x.shape), ci + 7 * (ri + 4 * (s > 0))).astype(int)
    inside = (np.abs(wx) < 3.5) & (np.abs(wy) < 4.25)
    e2, id2, n2 = cells(x, y, .92, 41, warp=.06); o = np.maximum(np.abs(wx) - 3.5, np.abs(wy) - 4.25); e2 = np.minimum(e2, np.maximum(o, 0)); e = np.where(inside, e, e2)
    T = R.random(80); tint = np.where(inside, T[np.clip(num, 0, 79)], id2)
    # each slab sits a hair high or low, tilted, and is dished by feet
    lv = np.where(inside, R.normal(0, .0016, 80)[np.clip(num, 0, 79)], (id2 - .5) * .016); gx = np.where(inside, R.normal(0, .0022, 80)[np.clip(num, 0, 79)], 0) * ((wx + 3.5) % 1 - .5)
    gap = .011 + .007 * fbm(x * 1.3, y * 1.3, octaves=4, seed=33); gap = np.where(inside, np.maximum(gap + .010 * (T[np.clip(num, 0, 79)] > .7), .006), .03 + .02 * id2); wob = .010 * fbm(x * 8, y * 8, octaves=3, seed=34)
    corner = np.exp(-((np.minimum(ex, 9) ** 2 + np.minimum(ey, 9) ** 2) / (.055 + .05 * T[np.clip(num, 0, 79)]) ** 2)) * inside * ~mid; em_ = np.maximum(0, e - gap - np.maximum(wob, 0) - .055 * corner * (fbm(x * 3, y * 3, octaves=2, seed=35) > .05))
    edge = 1 - np.clip(em_ / .050, 0, 1); lip = np.exp(-((em_ - .035) / .050) ** 2); seam = np.clip(1 - em_ / .010, 0, 1)
    dish = -.004 * np.clip(e / .5, 0, 1); rough = .0030 * fbm(x * 5, y * 5, octaves=5, seed=36) + .0016 * fbm(x * 24, y * 24, octaves=3, seed=37); pits = -.010 * np.clip(fbm(x * 6.5, y * 6.5, octaves=4, seed=38) - .42, 0, .6)
    # a few slabs have cracked through
    crk = np.zeros_like(x)
    for q, (cx, cy, a, L) in enumerate([(-2, 2.75, .5, .62), (1, -.75, 2.2, .6), (3, 1.75, 1.2, .6), (0, 3.75, .2, .55), (-3, -1.75, 1.0, .62), (2, -2.75, 2.6, .6), (-1, -3.75, .8, .6), (1, 1.75, 2.9, .55)]):
        u = (x - cx) * math.cos(a) + (y - cy) * math.sin(a); v = -(x - cx) * math.sin(a) + (y - cy) * math.cos(a); v = v + .05 * fbm(u * 3 + q * 9, u * 0 + q, octaves=4, seed=39); crk = np.maximum(crk, np.exp(-(v / .0085) ** 2) * (np.abs(x - cx) < .47) * (np.abs(y - cy) < .47) * inside)
    slab = lv + gx + dish + rough + pits - .030 * edge ** 1.7 - .016 * crk + .0022 * lip
    # sand: thin and patchy on the board, deeper beyond it and against the walls
    bank = np.clip((np.abs(x) - 4.75) / .9, 0, 1) ** 2 * .10 + np.clip((np.abs(y) - 5.4) / 1.2, 0, 1) ** 2 * .035; drift = fbm(x * .8, y * .8, octaves=6, seed=42); out_ = smooth((o - .02) / .5)
    sand_ = -.0165 + .0125 * drift + .003 * fbm(x * 7, y * 7, octaves=4, seed=43) + out_ * (.017 + .020 * drift) + bank
    # prints of feet and pads in it
    dent = np.zeros_like(x)
    for _ in range(620):
        a, b = R.uniform(-5.4, 5.4), R.uniform(-6.1, 6.2)
        if abs(a) < 3.5 and abs(b) < 4.2: continue
        t = R.uniform(0, 6.3); sz = R.uniform(.8, 1.2); m = (np.abs(x - a) < .25) & (np.abs(y - b) < .25); u = (x[m] - a) * math.cos(t) + (y[m] - b) * math.sin(t); v = -(x[m] - a) * math.sin(t) + (y[m] - b) * math.cos(t); r = np.sqrt((u / (.10 * sz)) ** 2 + (v / (.055 * sz)) ** 2); dent[m] += -.014 * np.exp(-r ** 4) + .005 * np.exp(-((r - 1.25) / .25) ** 2)
    sand_ = sand_ + dent; cov = np.clip((sand_ - slab) / .008 + .5, 0, 1); z = np.where(sand_ > slab, sand_, slab); z = np.where(inside, np.minimum(z, .012), z)
    return z, {'tint': tint, 'sandy': np.clip(cov * .85 + .12 * out_ + .14 * drift * inside, 0, 1), 'seam': np.clip(np.maximum(seam * .8, crk), 0, 1) * (1 - .75 * cov), 'lip': lip * (1 - cov) * (.5 + .5 * drift)}


# the diggings: how deep each cut goes (x0, x1, y0, y1, depth), later cuts on top of earlier ones
PITS = [(-10.5, 9.5, 14.2, 27.0, .55), (-9.4, 8.2, 15.2, 26.2, 1.10), (-8.2, -2.2, 16.1, 25.4, 1.65), (-1.0, 7.0, 16.4, 25.2, 1.65), (-7.1, -3.4, 17.2, 24.4, 2.20), (.6, 5.8, 18.0, 24.4, 2.20), (1.8, 4.6, 19.2, 23.6, 2.7), (-2.2, -1.0, 21.5, 25.0, 1.40),
        (14.5, 24.0, 21.0, 29.5, .55), (15.6, 23.0, 22.2, 28.6, 1.2), (17.0, 21.6, 23.2, 27.8, 1.8), (-31, -20, 24., 34., .6), (-29.8, -21.2, 25.2, 33, 1.3)]
def dig(x, y):
    q = lambda s: .10 * fbm(x * .9, y * .9, octaves=4, seed=s); X, Y = x + q(51), y + q(52); d = np.zeros_like(x); R = rng(9)
    for a, b, c, e, h in PITS:
        m = np.minimum(np.minimum(X - a, b - X), np.minimum(Y - c, e - Y)); d = np.where(m > 0, np.maximum(d, h * smooth(m / .09)), d)
    # single slabs still standing, or already lifted, along the cuts
    gx, gy = np.floor(X / .62), np.floor(Y / 1.15 + .5 * (np.floor(X / .62) % 2)); hsh = np.modf(np.abs(np.sin(gx * 12.9898 + gy * 78.233) * 43758.5453))[0]; fx, fy = np.minimum(X / .62 - gx, 1 - X / .62 + gx) * .62, np.minimum(Y / 1.15 + .5 * (gx % 2) - gy, 1 - Y / 1.15 - .5 * (gx % 2) + gy) * 1.15; s = smooth(np.minimum(fx, fy) / .05)
    deep = d > .5; d = d + deep * s * np.where(hsh > .78, .17, np.where(hsh < .13, -.17, 0)) + deep * (1 - s) * .035 * (hsh > .3); return d


def ground(x, y):
    """Sand and salt crust, level as a table, sinking to the diggings."""
    near = np.maximum(np.abs(x) - WX, np.abs(y) - WY); base = -.10 + .045 * fbm(x * .35, y * .35, octaves=5, seed=2) + .018 * fbm(x * 2.2, y * 2.2, octaves=4, seed=8); base = np.where(near < -.12, -.35, base + .085 * np.exp(-np.maximum(near, 0) / .9))
    rim = 0
    for a, b, c, r, h in [(-12.8, 17, 2.0, 2.8, .75), (-11.7, 23, 1.7, 3.2, .85), (11.4, 17.2, 1.7, 2.2, .7), (11.0, 23.2, 1.5, 2.6, .8), (-5, 28.6, 4., 1.3, .7), (4, 28.9, 4.4, 1.5, .85), (13.2, 25, 1.2, 3.5, .7), (19, 31.2, 4.2, 1.3, .9), (-25, 35.5, 4, 1.3, .8), (-18.4, 29, 1.2, 3.4, .7)]:
        rim = rim + h * np.exp(-(((x - a) / c) ** 2 + ((y - b) / r) ** 2) ** .8) * (1 + .5 * fbm(x * 1.1, y * 1.1, octaves=5, seed=7))
    return base + rim - dig(x, y)


def crusted(x, y):
    """How much of the ground is salt crust, not sand."""
    d = np.hypot(np.maximum(np.abs(x) - 7, 0), np.maximum(np.maximum(y - 6, -y - 7), 0)); return np.clip(.20 + .055 * d + .55 * fbm(x * .13, y * .13, octaves=5, seed=61), 0, 1)


# walls as (from, to, height along the wall 0..1, thickness); the ground banks sand against each
HOUSE = (-12.6, -6.9, 4.2, 9.6, 2.55)       # the store: x0, x1, y0, y1, height
def _h(*k): return lambda u: np.interp(u, np.linspace(0, 1, len(k)), k)
hx0, hx1, hy0, hy1, hh = HOUSE
WALLS = {
    'left': ((-5.92, -6.6), (-5.92, 4.0), _h(.32, .55, .62, .95, .80, 1.05, 1.18, 1.22, .95, 1.35, 1.6), .46), 'right': ((5.92, 3.2), (5.92, -6.5), _h(1.05, .98, .72, .80, .62, .45, .50, .30, .42, .22), .46),
    'h-front': ((hx0, hy0), (hx1, hy0), _h(2.2, 2.45, hh, hh, hh, hh, hh), .52), 'h-right': ((hx1, hy0), (hx1, hy1), _h(hh, hh, hh, hh, hh - .1, hh), .52), 'h-back': ((hx1, hy1), (hx0, hy1), _h(hh, hh, hh, 2.3, 1.9, 1.5), .52), 'h-left': ((hx0, hy1), (hx0, hy0), _h(1.5, 1.2, 1.35, 1.7, 2.2), .52),
    'r1': ((-18.8, -4.6), (-13.6, -4.6), _h(.35, .7, .5, .25, .15), .48), 'r2': ((-13.6, -4.6), (-13.6, .6), _h(.2, .45, .75, 1.1, 1.3), .48), 'r3': ((-13.6, .6), (-18.8, .6), _h(1.35, 1.2, .8, .95, 1.5), .48), 'r4': ((-18.8, .6), (-18.8, -4.6), _h(1.5, 1.1, .6, .4), .48),
}
DOOR = {'h-front': (3.55, 4.65, 1.95), 'left': (6.9, 8.2, 9.)}     # an opening: from, to (along the wall) and its height

def bank(x, y):
    z = np.zeros_like(x)
    for i, (a, b, _, t) in enumerate(WALLS.values()):
        a, b = np.array(a), np.array(b); d = b - a; L = d @ d; u = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / L, 0, 1); r = np.hypot(x - a[0] - u * d[0], y - a[1] - u * d[1]) - t / 2; z = np.maximum(z, (.13 + .13 * fbm(x * .8, y * .8, octaves=4, seed=70 + i)) * np.exp(-np.maximum(r, 0) / .34))
    return np.maximum(z, 0)

def land(x, y): return ground(x, y) + bank(x, y) * (np.maximum(np.abs(x) - WX, np.abs(y) - WY) > -.3)


def build():
    s = start(); s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 2; s.cycles.glossy_bounces = 2; s.cycles.adaptive_threshold = .03; light_groups('day', 'fire')
    sky(SUN, strength=.80, sun=4.6, size=.0095, colour=(1., .925, .80), zenith=(.17, .34, .72), horizon=(.80, .82, .86), power=.50)
    R = rng(8); from scipy.ndimage import map_coordinates, maximum_filter
    Yg, Xg = np.meshgrid(np.arange(-20, 60, .07), np.arange(-50, 50, .07)); Lg = land(Xg, Yg); gz = lambda x, y: float(map_coordinates(Lg, [[(x + 50) / .07], [(y + 20) / .07]], order=1, mode='nearest')[0])      # the height of the ground, once for all
    wallsalt = salt('wall-salt', bands=1.2, base=.18, dirt=.75, dust=.6); old = salt('old-salt', pale=(.60, .55, .485), grey=(.375, .335, .29), base=.10, dirt=.8, dust=.75); trade = salt('trade-salt', pale=(.735, .695, .635), grey=(.50, .465, .42), dirt=.25, dust=.22, bands=1.15, trans=.10, rough=.42)
    mortar = plain('mortar', (.33, .23, .145), .95); hide = skin('hide'); tent = skin('tent', trans=.22, seams=True); leather = skin('leather', (.060, .034, .021), (.150, .085, .050), (.300, .190, .115), rough=.66, scale=1.9); pads = skin('pads', (.075, .055, .038), (.185, .135, .090), (.36, .275, .185), rough=.8, scale=2.2); goat = skin('goat', (.030, .021, .016), (.075, .048, .032), (.17, .11, .07), rough=.42, scale=1.8)
    wood = stone('wood', (.40, .315, .225), (.205, .150, .100), scale=2.6, dust=.15, pits=.2, edge=.2, crack=.2, island=.5); cord = rope_mat(); coir = rope_mat('coir', (.36, .235, .115), (.14, .085, .042)); bars = copper()

    # ---- the court
    X, Y = np.meshgrid(np.arange(-WX, WX + .001, .0118), np.arange(-WY, WY + .001, .0118)); Z, at = court(X, Y); Z = Z + bank(X, Y) * .8 * (np.abs(X) > 4.6); t = smooth((np.maximum(np.abs(X) - WX, np.abs(Y) - WY) + .42) / .34); Z = Z * (1 - t) + t * (-.10 + .045 * fbm(X * .35, Y * .35, octaves=5, seed=2) + .018 * fbm(X * 2.2, Y * 2.2, octaves=4, seed=8) + .085 + bank(X, Y) - .012); at['sandy'] = np.maximum(at['sandy'], t); at['out'] = smooth((np.maximum(np.abs(X) - WX, np.abs(Y) - WY) + 1.35 + .45 * fbm(X * 1.2, Y * 1.2, octaves=4, seed=44)) / 1.1); sheet('court', X, Y, Z, floor_mat('court'), at)
    # crumbs of salt and grit swept to its edges
    crumbs = salt('crumbs', dust=.3, dirt=.2)
    def loose(R):
        while True:
            x, y = R.uniform(-5.5, 5.5), R.uniform(-6.2, 6.3); o = max(abs(x) - 3.5, abs(y) - 4.25)
            if o > .05 and R.random() < .25 + .75 * (o / 2.1) ** 1.5: return x, y
    rubble('crumbs', 620, loose, crumbs, (.012, .10), 85, lambda x, y: -.012 + (.05 if abs(x) > 5.2 else 0)); rubble('grit', 420, lambda R: (R.uniform(-3.5, 3.5), R.uniform(-4.25, 4.25)), crumbs, (.006, .016), 86, lambda x, y: -.012)

    # ---- the ground: near by, a mesh fine enough for heaved polygons; beyond it, a plain
    def land2(x, y):
        c = crusted(x, y); e1, i1, _ = cells(x, y, 1.7, 62, warp=.10); r1 = np.exp(-(e1 / .062) ** 1.1) * (.70 + .8 * fbm(x * 1.5, y * 1.5, octaves=4, seed=60)); lift = .085 * r1 * smooth((c - .34) / .4) * (.35 + .6 * i1); up_ = .035 * smooth(1 - e1 / .7) * smooth((c - .25) / .4); return land(x, y) + (lift + up_) * (dig(x, y) < .1) + .010 * fbm(x * 5, y * 5, octaves=4, seed=63) * c, c, r1 * smooth((c - .32) / .4)
    gm = flat_mat('ground')
    xs = np.linspace(-1, 1, 1500); xs = np.sign(xs) * np.abs(xs) ** 1.25 * 62; ys = np.r_[np.arange(-17, 13, .052), np.arange(13, 32, .062), np.linspace(32, 78, 330)]; X, Y = np.meshgrid(xs, ys); Z, c, rd = land2(X, Y); D = dig(X, Y); sheet('ground', X, Y, Z, gm, {'crust': c, 'ridge': rd}, keep=D < .30)
    digs = digs_mat('digs')
    for i, (a, b, c_, d) in enumerate([(-11.2, 10.2, 13.6, 27.6), (13.9, 24.6, 20.4, 30.1), (-31.6, -19.4, 23.4, 34.6)]):
        X, Y = np.meshgrid(np.arange(a, b, .038), np.arange(c_, d, .038)); Z = land2(X, Y)[0]; Z = Z + (dig(X, Y) > .3) * (.022 * fbm(X * 6, Y * 6, octaves=4, seed=64)); sheet('digs', X, Y, Z, digs, keep=maximum_filter(dig(X, Y) > .01, 9))
    mesh('plain', [(-1500, 77.5, -.10), (1500, 77.5, -.10), (1500, 2500, -.10), (-1500, 2500, -.10), (-1500, -30, -.10), (-61.8, -30, -.10), (-61.8, 77.5, -.10), (61.8, -30, -.10), (1500, -30, -.10), (1500, 77.5, -.10), (61.8, 77.5, -.10)], [(0, 1, 2, 3), (4, 5, 6, 0), (7, 8, 9, 10)], gm, attrs={'crust': [.8] * 11, 'ridge': [0] * 11})
    def dunes(x, y):
        a = x * .012 + 1.6 * fbm(x * .004, y * .004, octaves=3, seed=65); r = np.zeros_like(x)
        for i, (yc, h, w, ph) in enumerate([(265, 9, 34, 0), (330, 15, 46, 2.1), (430, 21, 60, 4.4)]):
            q = y - yc - 22 * np.sin(a * 2 + ph) - 14 * fbm(x * .015 + i * 7, y * 0 + i, octaves=3, seed=66); hh_ = h * np.clip(.55 + .75 * fbm(x * .009 + 3 * i, y * 0 + 5, octaves=4, seed=67), .04, 1.6); r = np.maximum(r, hh_ * np.where(q < 0, np.exp(-(q / (w * .55)) ** 2), np.exp(-np.abs(q / w) ** 1.4)))
        return -.8 + r * (1 - .16 * np.abs(fbm(x * .028 + y * .012, y * .03, octaves=3, seed=69))) + .25 * fbm(x * .06, y * .06, octaves=3, seed=68)
    terrain('dunes', -760, 760, 190, 520, 1100, 260, dunes, dune_mat('dunes'))

    # ---- walls of salt
    def wall(name, mat, seed, course=.225, length=(.55, 1.15), melt=.022, cuts=(13, 7, 6), a=None, b=None, top=None, t=None, z0=None, door=None):
        if a is None: a, b, top, t = WALLS[name]; door = DOOR.get(name)
        R = rng(seed); a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; n = np.array([-u[1], u[0]]); yaw = math.atan2(u[1], u[0]); C, S, A, MC, MS = [], [], [], [], []; z = (-.22 if z0 is None else z0); k_ = 0
        while z < 3.2:
            h = course * R.uniform(.82, 1.2); x = -R.uniform(0, .5) - (t * .5 if k_ % 2 else 0); end = L + (t * .5 if k_ % 2 else -t * .5) * 0 + .0
            while x < end:
                l = R.uniform(*length); x0, x1 = max(-t * .45, x), min(L + t * .45, x + l); x += l
                if door and x1 > door[0] and x0 < door[1] and z < door[2]:
                    if (x0 + x1) / 2 < door[0]: x1 = min(x1, door[0])
                    elif (x0 + x1) / 2 > door[1]: x0 = max(x0, door[1])
                    else: continue
                if x1 - x0 < .12: continue
                m = (x0 + x1) / 2; lim = float(top(np.clip(m / L, 0, 1))) + R.normal(0, .05)
                if z + h * .5 > lim: continue
                th = t * R.uniform(.90, 1.06); p = a + u * m + n * R.normal(0, .014); C.append((*p, z + h / 2)); S.append((x1 - x0 + melt * 1.1 - R.uniform(.004, .020), th, h + melt * 1.1 - R.uniform(.002, .012))); A.append(yaw + R.normal(0, .012)); ma, mb = x0 + .10, x1 - .10; pm = a + u * (ma + mb) / 2; MC.append((*pm, z + h / 2 - .045)); MS.append((max(.02, mb - ma), t * .62, h - .03))
            z += h; k_ += 1
        slabs(name, C, S, mat, turn(A, R.normal(0, .008, len(A)), R.normal(0, .010, len(A))), wear=.022, melt=melt, cuts=cuts, seed=seed, broken=.30); blocks(name + '-mortar', MC, MS, mortar, rot=[yaw] * len(MC), wear=.01, bump=.012, cuts=(4, 3, 3), seed=seed); return C
    for i, n in enumerate(WALLS): wall(n, wallsalt if n[0] == 'h' else old, 100 + i, cuts=(15, 7, 7) if n in ('h-front', 'h-right', 'left', 'right') else (11, 6, 5), melt=.017 if n[0] == 'h' else .024)
    def fallen(name, n, area, mat, seed, size=(.30, .85), z=None):
        R = rng(seed); C, S, a, b, c = [], [], [], [], []
        for _ in range(n): x, y = area(R); l = R.uniform(*size); h = R.uniform(.13, .22); C.append((x, y, (z or gz)(x, y) + h * R.uniform(.15, .5))); S.append((l, l * R.uniform(.45, .8), h)); a.append(R.uniform(0, 6.3)); b.append(R.normal(0, .16)); c.append(R.normal(0, .18))
        slabs(name, C, S, mat, turn(a, b, c), wear=.035, melt=.03, cuts=(12, 8, 6), seed=seed, broken=.6)
    fallen('fallen-l', 26, lambda R: (-6.55 - abs(R.normal(0, .55)), R.uniform(-7.2, 3.4)), old, 131); fallen('fallen-r', 24, lambda R: (6.5 + abs(R.normal(0, .5)), R.uniform(-7.2, 2.6)), old, 132); fallen('fallen-h', 34, lambda R: (-16.2 + R.normal(0, 2.4), -2 + R.normal(0, 2.0)), old, 133, (.3, .8)); fallen('fallen-b', 16, lambda R: (-13.2 + R.normal(0, .5), R.uniform(4.6, 10)), old, 134)
    # the way in at the front, and the line where the court gives out at the back: long slabs sunk in sand
    C, S, A = [], [], []
    for yy, xx0, xx1 in ((6.52, -5.4, 5.6), (-6.62, -5.4, 5.4)):
        x = xx0
        while x < xx1 - .3:
            l = min(R.uniform(.75, 1.35), xx1 - x); 
            if R.random() > .06: C.append((x + l / 2, yy + R.normal(0, .035), -.055 + R.normal(0, .016))); S.append((l - .03, .46 * R.uniform(.85, 1.1), .20)); A.append(R.normal(0, .035))
            x += l
    sillm = salt('sill-salt', pale=(.60, .55, .485), grey=(.375, .335, .29), dirt=.8, dust=.38); slabs('sill', C, S, sillm, turn(A, R.normal(0, .015, len(A)), R.normal(0, .02, len(A))), wear=.045, melt=.022, cuts=(18, 9, 5), seed=140, broken=.45)
    # flagstones leading out to the front
    C, S, A = [], [], []
    for i in range(4):
        for j in range(3): C.append(((j - 1) * 1.02 + R.normal(0, .08) + .2 * (i % 2), -7.42 - i * .80 + R.normal(0, .05), -.115 + R.normal(0, .014))); S.append((R.uniform(.74, .98), R.uniform(.58, .74), .16)); A.append(R.normal(0, .09))
    slabs('path', C, S, sillm, turn(A, R.normal(0, .02, len(A)), R.normal(0, .02, len(A))), wear=.05, melt=.02, cuts=(16, 12, 4), seed=141, broken=.5)

    # ---- the store's roof: poles, then camel skins, held down with lumps of salt
    F, T_ = [], []
    poles = []
    for i, x in enumerate(np.linspace(hx0 + .55, hx1 - .45, 9)):
        z = hh + .02 + R.normal(0, .02); y0, y1 = hy0 - R.uniform(.25, .60), hy1 + R.uniform(.2, .5); t = np.linspace(0, 1, 16); z1 = z if x > hx0 + 2.2 else z - .55
        P = np.stack([x + R.normal(0, .03) + .05 * np.sin(t * 5 + i), y0 + (y1 - y0) * t, z + (z1 - z) * t - .07 * np.sin(np.pi * t) + .02 * np.sin(t * 9 + i)], -1); tube('pole', P, np.interp(t, [0, 1], [.068, .050]) * (1 + .06 * R.normal(0, 1, 16)), wood, 10); poles.append((x, P))
    gx, gy = np.meshgrid(np.arange(hx0 - 1.2, hx1 + 1.2, .035), np.arange(hy0 - 1.4, hy1 + 1.2, .035)); H = np.array(land(gx, gy))
    for x, P in poles: d = np.abs(gx - np.interp(gy, P[:, 1], P[:, 0])); r = .062; H = np.where((d < r) & (gy > P[0, 1]) & (gy < P[-1, 1]), np.maximum(H, np.interp(gy, P[:, 1], P[:, 2]) + np.sqrt(np.maximum(r * r - d * d, 0))), H)
    wl = ((np.abs(gy - hy0) < .27) & (gx > hx0) & (gx < hx1 + .26)) | ((np.abs(gx - hx1) < .27) & (gy > hy0 - .26) & (gy < hy1 + .26)); H = np.where(wl, np.maximum(H, hh - .03), H); H = np.where((np.abs(gy - hy1) < .27) & (gx > hx0 + 2.6) & (gx < hx1 + .26), np.maximum(H, hh - .05), H)
    top = [H]; look_ = lambda x, y: map_coordinates(top[0], [(y - gy[0, 0]) / .035, (x - gx[0, 0]) / .035], order=1, mode='nearest')
    kit = []
    for i, (x, y, a) in enumerate([(-10.9, 8.5, .2), (-8.5, 8.7, 1.5), (-7.5, 7.3, 1.7), (-9.4, 7.1, 1.4), (-10.9, 6.5, 1.75), (-7.6, 5.4, 1.45), (-9.3, 5.2, 1.65), (-10.8, 5.0, .1), (-7.35, 4.3, .12), (-9.1, 4.05, 3.0), (-8.3, 6.5, .35)]):
        u, v, keep = hide_shape(R, 66, (R.uniform(2.35, 2.9), R.uniform(2.0, 2.5))); ca, sa = math.cos(a), math.sin(a); P = np.stack([x + u * ca - v * sa, y + u * sa + v * ca, np.full_like(u, 0)], -1); h0 = look_(P[..., 0], P[..., 1]); P[..., 2] = max(np.percentile(h0, 97), hh) + .06 + .02 * fbm(u * 2, v * 2, octaves=3, seed=i)
        Q = drape(P, look_, steps=60, inner=10, g=.010, bend=.7, thick=.010, grip=.8); thicken(sheet('hide', Q[..., 0], Q[..., 1], Q[..., 2], hide, keep=keep), .014)
        ix, iy = np.round((Q[..., 0][keep] - gx[0, 0]) / .035).astype(int), np.round((Q[..., 1][keep] - gy[0, 0]) / .035).astype(int); ok = (ix >= 0) & (iy >= 0) & (ix < gx.shape[1]) & (iy < gx.shape[0]); add = np.full_like(H, -9); np.maximum.at(add, (iy[ok], ix[ok]), Q[..., 2][keep][ok]); add = maximum_filter(add, 3); top[0] = np.maximum(top[0], add + .006); kit.append((x, y))
    C, S, A = [], [], []
    for i in range(30):
        x, y = (R.uniform(hx0 + .8, hx1 + .1), hy0 + R.normal(.02, .09)) if i < 13 else (hx1 + R.normal(0, .09), R.uniform(hy0, hy1)) if i < 22 else (R.uniform(hx0 + 1, hx1 - .4), R.uniform(hy0 + .6, hy1 - .6)); l = R.uniform(.20, .42); C.append((x, y, float(look_(np.array([x]), np.array([y]))[0]) + .07)); S.append((l, l * R.uniform(.55, .9), R.uniform(.13, .2))); A.append(R.uniform(0, 6))
    slabs('weights', C, S, wallsalt, turn(A), wear=.04, melt=.03, cuts=(9, 8, 6), seed=150, broken=.6)
    # the doorway: a wooden lintel, a dark inside, and a hide tied back
    dx0 = hx0 + DOOR['h-front'][0]; dx1 = hx0 + DOOR['h-front'][1]; blocks('lintel', [((dx0 + dx1) / 2, hy0 - .06, 1.93), ((dx0 + dx1) / 2, hy0 + .16, 1.93)], [(1.62, .17, .13), (1.62, .17, .13)], wood, wear=.03, bump=.014, cuts=(14, 4, 4), seed=151)
    u, v = np.meshgrid(np.linspace(0, 1, 34), np.linspace(0, 1, 60)); w_ = .92 - .62 * np.sin(np.clip(v / .72, 0, 1) * np.pi / 2) ** 2 + .22 * np.clip((v - .72) / .28, 0, 1); sheet('door-hide', dx0 + .04 + u * w_, hy0 - .20 + .055 * np.sin(u * 17 + v * 2) * (.25 + v) + .02 * fbm(u * 4, v * 4, octaves=3, seed=152), 1.88 - v * (1.72 + .10 * fbm(u * 3, u * 0, octaves=3, seed=153)), hide)

    # ---- the awning: hides sewn into one sheet, on five poles
    ax0, ax1, ay0, ay1 = 6.35, 11.9, 4.55, 8.9; nx, ny = 112, 90; u, v = np.meshgrid(np.linspace(0, 1, nx), np.linspace(0, 1, ny)); P = np.stack([ax0 + u * (ax1 - ax0), ay0 + v * (ay1 - ay0), 2.25 + .10 * v + .32 * np.exp(-((u - .5) / .30) ** 2)], -1)
    grip = {(0, 0): (6.25, 4.35, 2.10), (0, 1): (6.2, 9.0, 2.12), (1, 0): (12.05, 4.5, 2.02), (1, 1): (12.0, 9.05, 2.0), (.5, 0): (9.15, 4.25, 2.72), (.5, 1): (9.1, 9.1, 2.62)}; pin = np.zeros((ny, nx), bool)
    for (a, b), p in grip.items(): i, j = int(round(b * (ny - 1))), int(round(a * (nx - 1))); y_, x_ = slice(max(0, i - 1), i + 2), slice(max(0, j - 1), j + 2); P[y_, x_] += np.array(p) - P[i, j]; pin[y_, x_] = True
    P0 = np.stack([ax0 + u * (ax1 - ax0), ay0 + v * (ay1 - ay0), 0 * u], -1); Q = drape(P, lambda x, y: x * 0 - 5, pin, steps=110, inner=16, g=.0035, stretch=.985, bend=.3)
    e, idn, _ = cells(u * 5.5, v * 4.35, 1.75, 71, jitter=.30, warp=.05); sm = np.exp(-(e / .035) ** 2); rag = .035 * (1 + fbm(u * 9, v * 9, octaves=4, seed=72)); keep = (np.minimum(u, 1 - u) * 5.5 > rag) & (np.minimum(v, 1 - v) * 4.35 > rag) | pin; keep &= ~((np.hypot((u - .80) * 5.5, (v - .68) * 4.35) < .13 + .05 * fbm(u * 20, v * 20, octaves=3, seed=73)))
    Q[..., 2] += -.022 * sm + .010 * fbm(u * 30, v * 24, octaves=3, seed=74) + .006 * np.sin(e * 90) * np.exp(-e / .12); thicken(sheet('awning', Q[..., 0], Q[..., 1], Q[..., 2], tent, {'tint': idn, 'seam': sm}, keep=keep, index=2), .014)
    for (a, b), p in grip.items():
        p = np.array(p); out_ = np.array([(a - .5) * 2, (b - .5) * 2, 0]) if a != .5 else np.array([.03, (b - .5) * 2, 0]); foot = p + np.array([out_[0] * .12, out_[1] * .14, 0]); foot[2] = gz(foot[0], foot[1]) - .1; t = np.linspace(0, 1, 12); L = foot + (p + (0, 0, .16) - foot) * t[:, None]; L[:, 0] += .035 * np.sin(t * 4 + a * 7); L[:, 1] += .025 * np.sin(t * 5 + b * 4); tube('tent-pole', L, np.linspace(.056, .040, 12), wood, 10)
        for q in ((.35, .8) if a != .5 else (-.5, .5)):
            pg = p + np.array([out_[0] * 1.35 + (q if a == .5 else 0), out_[1] * (1.5 if a == .5 else q * 1.5), 0]); 
            if pg[0] < 5.85: pg[0] = 5.95
            pg[2] = gz(pg[0], pg[1]) + .06; t = np.linspace(0, 1, 14)[:, None]; rope('guy', p + (0, 0, .02) + (pg - p) * t - np.array([0, 0, .10]) * np.sin(np.pi * t), .013, cord); tube('peg', [pg + (.05, .02, .10), pg - (.06, .02, .22)], .022, wood, 7)
        th = np.linspace(0, 2 * np.pi * 3, 40); tube('bind', np.stack([p[0] + .062 * np.cos(th), p[1] + .062 * np.sin(th), p[2] + .0 + th * .004], -1), .011, cord, 5)

    # ---- trade salt: tablets as they left the Sahara, four to a camel, lashed with hide rope
    TS = (1.12, .46, .062)
    def pile(x, y, yaw, cols, rows, high, seed, z=None):
        """Tablets laid flat."""
        R = rng(seed); C, S, A = [], [], []; ca, sa = math.cos(yaw), math.sin(yaw)
        for i in range(cols):
            for j in range(rows):
                zt = (gz(x, y) if z is None else z) + .02
                for q in range(int(R.integers(high[0], high[1] + 1))):
                    t = TS[2] * R.uniform(.85, 1.2); a, b = (i - (cols - 1) / 2) * 1.17 + R.normal(0, .022), (j - (rows - 1) / 2) * .50 + R.normal(0, .016); C.append((x + a * ca - b * sa, y + a * sa + b * ca, zt + t / 2)); S.append((TS[0] * R.uniform(.95, 1.03), TS[1] * R.uniform(.95, 1.03), t)); A.append(yaw + R.normal(0, .022)); zt += t + .004
        slabs('pile', C, S, trade, turn(A), wear=.012, melt=.007, cuts=(20, 9, 3), seed=seed, broken=.22, chip=.5)
    def lean(x, y, yaw, n, seed, tilt=.30, z=None, gap=.085):
        """A row of tablets stood on their long edges, each leaning on the next."""
        R = rng(seed); d = np.array([-math.sin(yaw), math.cos(yaw)]); C, S, A, B_ = [], [], [], []; z0 = gz(x, y) if z is None else z
        for i in range(n): ti = tilt + R.normal(0, .02); h = TS[1] * R.uniform(.96, 1.04); p = np.array([x, y]) + d * i * gap; C.append((*(p + d * math.sin(ti) * h / 2 + np.array([math.cos(yaw), math.sin(yaw)]) * R.normal(0, .03)), z0 + math.cos(ti) * h / 2 + .01)); S.append((TS[0] * R.uniform(.94, 1.03), h, TS[2])); A.append(yaw + R.normal(0, .012)); B_.append(np.pi / 2 - ti)
        slabs('lean', C, S, trade, turn(A, 0, B_), wear=.012, melt=.007, cuts=(20, 9, 3), seed=seed, broken=.22, chip=.5)
    def lashed(x, y, yaw, seed, z=None, n=2, flat=True):
        """One side of a camel's load: two or three tablets bound together."""
        R = rng(seed); z0 = (gz(x, y) if z is None else z) + .012; M = turn(yaw)[0]; T = TS[2] * n + .006; C = [M @ np.array([R.normal(0, .010), R.normal(0, .008), (i + .5) * (TS[2] + .003)]) + (x, y, z0) for i in range(n)]
        slabs('lashed', C, [(TS[0] * R.uniform(.98, 1.02), TS[1] * R.uniform(.98, 1.02), TS[2]) for _ in range(n)], trade, turn([yaw + R.normal(0, .008) for _ in range(n)]), wear=.012, melt=.006, cuts=(22, 10, 3), seed=seed, broken=.12, chip=.4)
        def loop(pts): rope('lash', [M @ np.array(p) + (x, y, z0) for p in pts], .0135, coir)
        w, h, e = TS[1] / 2 + .012, T + .010, .008
        for a in (-.33, -.30, .30, .335): sk = R.normal(0, .02); loop([(a, -w, -e), (a, -w, h), (a + sk, 0, h + .003), (a + sk, w, h), (a, w, -e)])
        l = TS[0] / 2 + .014; loop([(-l, 0, -e), (-l, 0, h), (-.31, .01, h + .014), (0, -.012, h + .006), (.31, .01, h + .014), (l, 0, h), (l, 0, -e)]); th = np.linspace(0, 6.28, 16); loop(np.stack([-.31 + .035 * np.cos(th), .01 + .03 * np.sin(th), h + .02 + 0 * th], -1))

    pile(8.0, 7.6, .04, 2, 2, (9, 13), 201); pile(10.6, 7.5, -.05, 1, 3, (6, 11), 202)
    lean(7.35, 5.75, .06, 8, 203); lean(9.95, 5.55, -.12, 6, 204, .34)
    for i, (x, y, a, z) in enumerate([(8.95, 5.35, .35, None), (8.60, 4.62, .12, None), (8.72, 4.70, .28, .165), (11.4, 5.2, 1.35, None)]): lashed(x, y, a, 210 + i, z, 2)
    # more waits outside for the caravan, in rows
    for i, (x, y, a, c_, r_, h) in enumerate([(9.8, -.6, .08, 3, 2, (3, 7)), (14.2, .4, -.06, 2, 3, (4, 8)), (10.4, -3.6, .12, 2, 2, (2, 5)), (19.5, 3.0, .10, 3, 2, (4, 8)), (-9.2, 15.4, .3, 2, 1, (3, 5)), (2.6, 12.2, -.12, 3, 1, (3, 6)), (-2.7, 11.9, .16, 2, 2, (2, 5)), (12.4, 14.0, .2, 2, 2, (4, 7))]): pile(x, y, a, c_, r_, h, 220 + i)
    for i, (x, y, a) in enumerate([(12.4, -2.4, .3), (13.0, -3.6, -.2), (8.1, -2.6, 1.4), (15.6, -1.8, .7), (7.9, -4.9, .2), (16.4, 6.4, .5), (17.4, 5.6, .1), (-8.4, -2.4, .4), (-8.9, -3.7, 1.2), (.4, 10.4, .5)]): lashed(x, y, a, 240 + i, None, 2 + i % 2)
    lean(16.9, 1.0, .2, 9, 236); lean(-8.05, .9, 1.75, 7, 237, .28)

    # ---- goods: bales, skins of water, baskets, copper
    def bale(x, y, yaw, s_, seed, z=None, sq=(1, .72, .58)):
        R = rng(seed); V, Q = stage._cache.setdefault((26, 20, 18), stage._lattice(26, 20, 18)); p = V * 2; e = 4.2; r = (np.abs(p) ** e).sum(1) ** (-1 / e); r2 = 1 / np.linalg.norm(p, axis=1); r = r * .72 + r2 * .28; d = p * r[:, None] * np.array(sq) * .5; o_ = R.uniform(0, 50); d *= 1 + .07 * fbm(p[:, 0] * 1.4 + o_, p[:, 1] * 1.4, p[:, 2] * 1.4, 3, seed)[:, None]
        cuts_ = [-.27, .25]; pinch = sum(np.exp(-((d[:, 0] - c) / .035) ** 2) for c in cuts_); fold = np.abs(fbm(p[:, 0] * 2.2 + o_, p[:, 1] * 5, p[:, 2] * 5, 3, seed + 1)); d[:, 1:] *= (1 - .10 * pinch - .035 * fold * (np.abs(p[:, 0]) > .5))[:, None]; d[:, 1] += -.0; d *= s_; zb = gz(x, y) if z is None else z; d[:, 2] = np.maximum(d[:, 2], -.5 * sq[2] * s_ * .86)
        M = turn(yaw)[0]; mid = np.array([x, y, zb + .5 * sq[2] * s_ * .85]); mesh('bale', d @ M.T + mid, Q, leather, smooth=True)
        for c in cuts_:
            on = np.abs(d[:, 0] - c * s_) < .035 * s_; pp = d[on][:, 1:]; th = np.linspace(0, 2 * np.pi, 34); a_ = np.arctan2(pp[:, 1], pp[:, 0]); rr = np.hypot(pp[:, 0], pp[:, 1]); o2 = np.argsort(a_); rad = np.interp(th - np.pi, a_[o2], rr[o2], period=2 * np.pi); rad = rad + .010
            for k_ in (-.012, .014): rope('strap', np.stack([np.full(34, c * s_ + k_), rad * np.cos(th - np.pi), rad * np.sin(th - np.pi)], -1) @ M.T + mid, .011, coir)
        top_ = np.array([(-.27 * s_, 0, .5 * sq[2] * s_ * .93), (0, .03, .5 * sq[2] * s_ * 1.02), (.25 * s_, 0, .5 * sq[2] * s_ * .93)]); rope('strap', top_ @ M.T + mid, .011, coir)
    for i, (x, y, a, s_, z) in enumerate([(7.1, 6.75, .2, .95, None), (7.0, 7.5, -.1, .9, None), (7.05, 7.1, .15, .85, .47), (10.9, 5.9, .9, .9, None), (11.3, 6.5, 1.2, .85, None), (6.95, 3.35, .5, .86, None), (7.75, 3.0, -.35, .92, None), (13.6, 3.6, .3, .95, None), (14.6, 3.9, .9, .9, None), (14.1, 3.7, .5, .85, .45), (13.2, -1.2, .2, .9, None), (-7.6, 3.2, .3, .85, None), (-8.4, 3.35, -.3, .8, None), (17.6, -.4, .4, .95, None), (18.4, -.9, -.3, .9, None)]): bale(x, y, a, s_, 300 + i, z)
    def gerba(name):
        """A goatskin of water: the whole skin, legs tied off, the neck for a spout."""
        parts = [capsule((-.24, 0, 0), (.22, 0, .01), .150, .165, (1, 1, .86)), (capsule((.24, 0, .02), (.44, 0, .10), .10, .036), .10)]
        for sx in (-.27, .20):
            for sy in (-1, 1): parts.append((capsule((sx, sy * .10, -.02), (sx * 1.35, sy * .235, .035), .050, .020), .06))
        f = blend(parts); V, Q = nets(lambda x, y, z: f(x, y, z) - .016 * fbm(x * 5, y * 5, z * 5, 3, 7), (-.6, -.36, -.24), (.6, .36, .28), .018); V[:, 2] = np.maximum(V[:, 2], -.115); o = mesh(name, V, Q, goat, smooth=True); o.location = (0, 0, -640); return o
    gb = gerba('gerba'); 
    def tied(x, y, z, a, s_=1.): instance(gb, (x, y, z + .105 * s_), (0, 0, a), s_); c, s2 = math.cos(a), math.sin(a); th = np.linspace(0, 12.6, 26); N = np.stack([.375 + 0 * th, .052 * np.cos(th), .078 + .052 * np.sin(th)], -1) * s_ + (0, 0, .105 * s_); tube('neck-tie', np.stack([x + N[:, 0] * c - N[:, 1] * s2, y + N[:, 0] * s2 + N[:, 1] * c, z + N[:, 2]], -1), .0095, coir, 5)
    # slung from a tripod so the wind cools it
    def tripod(x, y, a, h=1.45):
        apex = np.array([x, y, gz(x, y) + h]); 
        for j in range(3): b = a + j * 2.094; ft = np.array([x + .62 * math.cos(b), y + .62 * math.sin(b), gz(x, y) - .06]); tip = apex + (apex - ft) * .13; t = np.linspace(0, 1, 9)[:, None]; tube('leg', ft + (tip - ft) * t + np.array([.02, .015, 0]) * np.sin(t * 5 + j), np.linspace(.034, .024, 9), wood, 8)
        th = np.linspace(0, 25, 60); tube('bind', np.stack([apex[0] + .066 * np.cos(th), apex[1] + .066 * np.sin(th), apex[2] - .04 + th * .003], -1), .010, cord, 5); instance(gb, (x, y, apex[2] - .80), (0, 0, a + .5), 1.15)
        for e in (-.30, .30): rope('sling', [apex - (0, 0, .03), (x + e * math.cos(a + .5), y + e * math.sin(a + .5), apex[2] - .68)], .011, cord)
    tripod(12.9, 5.6, .4); tripod(-9.9, 1.6, 1.1)
    for i, (x, y, z, a) in enumerate([(8.0, 6.35, None, .3), (8.75, 6.5, None, 2.3), (10.1, 6.65, None, 1.2), (7.55, 3.9, None, 2.8), (13.9, 2.7, None, .6), (12.1, -1.1, None, 2.0), (-9.3, 2.4, None, .4), (-10.4, 2.2, None, 2.2)]): tied(x, y, gz(x, y) - .01 if z is None else z, a, R.uniform(.95, 1.15))
    def basket(x, y, s_, seed, lid=False, fill=None, z=None):
        R = rng(seed); n = 20; th = np.linspace(0, 2 * np.pi * n, n * 44); zc = th / (2 * np.pi) * .0235; q = np.clip(zc / (n * .0235), 0, 1); rad = .19 + .11 * np.sin(q * 2.0) ** .8; zb = gz(x, y) if z is None else z; o = tube('basket', np.stack([rad * np.cos(th), rad * np.sin(th), zc], -1) * s_, .0158 * s_, coir if seed % 2 else cord, 6); o.location = (x, y, zb)
        lathe_ = [(.02, .395), (.13, .40), (.24, .375), (.275, .345)] if fill else [(.01, .03), (.17, .035), (.27, .20), (.285, .44)]; o = lathe('inside', [(a * s_, b * s_) for a, b in lathe_], fill or coir, 40, .05, seed); o.location = (x, y, zb)
    dates = stone('dates', (.150, .060, .024), (.060, .022, .010), scale=9, rough=.42, dust=0, pits=0, crack=0, edge=0, island=.8); millet = plain('millet', (.50, .36, .17), .85)
    for i, (x, y, s_, f) in enumerate([(9.55, 4.85, 1.0, 1), (10.35, 4.95, .85, 2), (10.0, 4.45, .72, 0), (6.75, 4.6, .9, 2), (-7.7, 2.45, .9, 0), (14.9, 3.1, 1., 1)]):
        basket(x, y, s_, 330 + i, fill=(None, dates, millet)[f])
        if f == 1: q = R.uniform(0, 6.28, 260); r_ = .235 * np.sqrt(R.random(260)) * s_; C = np.stack([x + r_ * np.cos(q), y + r_ * np.sin(q), gz(x, y) + (.415 - .35 * (r_ / s_) ** 2) * s_ + R.uniform(-.004, .012, 260)], -1); blocks('date', C, (.040, .021, .020), dates, rot=R.uniform(0, 6, 260), wear=.0095, bump=.001, cuts=(4, 3, 3), seed=335)
    basket(-4.72, 5.62, .95, 338, fill=millet, z=.0); basket(-4.20, 5.80, .70, 339, z=.0); bale(-4.95, 5.02, .4, .72, 316, .0); lashed(4.62, 5.70, .22, 250, .0, 3); lashed(4.72, 5.05, 1.35, 251, .0, 2); tied(4.15, 5.25, -.01, 2.5, .95); lashed(-4.75, -5.55, .35, 252, .0, 2)
    # copper: short cast bars, tied in tens
    def barsat(x, y, yaw, n, seed):
        R = rng(seed); C, S, A = [], [], []; k_, lay = 0, 0; zb = gz(x, y) + .01; ca, sa = math.cos(yaw), math.sin(yaw)
        while k_ < n:
            w = 6 - lay
            for i in range(max(1, w)): b, a = (i - (w - 1) / 2) * .068 + R.normal(0, .004), R.normal(0, .02); C.append((x + a * ca - b * sa, y + a * sa + b * ca, zb + .026 + lay * .052)); S.append((.62 * R.uniform(.93, 1.04), .054, .050)); A.append(yaw + R.normal(0, .025)); k_ += 1
            lay += 1
        blocks('copper', C, S, bars, rot=A, wear=.013, bump=.004, cuts=(14, 4, 4), seed=seed)
        for e in (-.17, .18): W = .235; M = turn(yaw)[0]; rope('tie', np.array([(e, -W, -.01), (e, -W + .02, .06), (e, -.085, .285), (e, .085, .285), (e, W - .02, .06), (e, W, -.01)]) * (1, .95, .92) @ M.T + (x, y, zb), .010, coir)
    barsat(7.6, 4.75, .25, 20, 341); barsat(8.2, 3.75, -.5, 18, 342); barsat(13.0, 2.6, .8, 20, 343)
    # a mat laid out at the edge of the court, for the bargaining
    def mat_(x, y, yaw, w, l, seed):
        u, v = np.meshgrid(np.linspace(-.5, .5, int(l / .010)), np.linspace(-.5, .5, int(w / .010))); a, b = u * l, v * w; e = np.minimum(l / 2 - np.abs(a), w / 2 - np.abs(b)); X = x + a * math.cos(yaw) - b * math.sin(yaw); Y = y + a * math.sin(yaw) + b * math.cos(yaw); Z = land(X, Y) + .050 + .010 * fbm(a * 1.6, b * 1.6, octaves=3, seed=seed) + .05 * np.exp(-e / .10) * np.maximum(0, fbm(a * 1.1 + 4, b * 1.1, octaves=2, seed=seed + 1)) + .0022 * np.sin(b * 2 * np.pi / .055) * np.sign(np.sin(a * np.pi / .055)); st = (np.abs(np.abs(b) - w * .36) < .045) | (np.abs(np.abs(b) - w * .26) < .015); thicken(sheet('mat', X, Y, Z, matting, {'tint': st * 1., 'seam': .5 + .5 * np.sin(b * 2 * np.pi / .055) * np.sign(np.sin(a * np.pi / .055))}), .012)
    k = Nodes('matting'); c = k.mix(k.noise(2.2, 6, .65), (.42, .305, .165), (.60, .465, .285)); c = k.mix(k.math('MULTIPLY', k.attr('tint'), .78), c, (.17, .062, .034)); c = k.mix(k.math('MULTIPLY', k.ramp(k.attr('seam'), .5, 0.), .5), c, (.16, .10, .05)); c = k.mix(k.math('MULTIPLY', k.noise(70, 3), .4), c, (.27, .185, .095)); c = k.mix(k.ramp(k.noise(1.4, 6, .65), .50, .68, 0, .6), c, (.50, .37, .24)); matting = k.finish(k.principled(**{'Base Color': c, 'Roughness': .85, 'Specular IOR Level': .2, 'Normal': k.bump(k.noise(60, 3), .4, .006)}))
    mat_(7.75, 1.55, 1.38, 1.25, 1.9, 351); mat_(-8.6, -.7, 1.45, 1.1, 1.7, 352)

    # ---- pack saddles: two crutches of acacia over stuffed pads
    def saddle(x, y, yaw, z=None, seed=0):
        out = []; 
        for sy in (-1, 1):
            o = tube('pad', [(a, sy * .215, .195) for a in (-.505, -.50, -.485, -.455, -.40, -.2, 0, .2, .40, .455, .485, .50, .505)], [.002, .045, .080, .110, .130, .142, .145, .140, .130, .110, .080, .045, .002], (pads, leather, pads)[seed % 3], 16); out.append(edit(o, lambda X, Y_, Z_, sy=sy: (X, Y_ + sy * .32 * np.maximum(0, .24 - Z_), Z_ - .55 * np.maximum(0, .22 - Z_)))); out.append(tube('bar', [(-.52, sy * .235, .33), (.52, sy * .235, .33)], .022, wood, 8))
        for sx in (-.33, .33):
            for sy in (-1, 1): out.append(tube('crutch', [(sx, sy * .36, .06), (sx, sy * .20, .36), (sx + .01, sy * -.10, .72)], [.032, .030, .024], wood, 8))
            th = np.linspace(0, 19, 44); out.append(tube('tie', np.stack([sx + .042 * np.cos(th), .045 * np.sin(th), .59 + .0025 * th], -1), .010, cord, 5))
        o = join(out, 'saddle'); o.location = (x, y, gz(x, y) - .02 if z is None else z); o.rotation_euler = (0, 0, yaw); return o
    for i, (x, y, a) in enumerate([(12.1, -5.3, .3), (12.35, 1.5, 1.2), (15.6, 2.4, -.3), (8.2, -6.2, .6), (19.6, .7, .9), (-9.9, -5.4, .5), (11.4, 3.3, .15)]): saddle(x, y, a, None, i)

    # ---- the caravan, couched
    camel = make_camel(coat('coat'), 1); camel2 = make_camel(coat('coat2', (.26, .175, .105), (.57, .44, .30)), 2)
    def blanket(o, mat):   # the camel's own back, lifted a finger
        me = o.data; v = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); nn = np.zeros_like(v); q = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', q); q = q.reshape(-1, 4); fn = np.cross(v[q[:, 2]] - v[q[:, 0]], v[q[:, 3]] - v[q[:, 1]])
        for i in range(4): np.add.at(nn, q[:, i], fn)
        nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; nn *= np.sign((nn * (v - (0, 0, .5))).sum(1).mean()); w = .035 * fbm(v[:, 0] * 6, v[:, 1] * 6, v[:, 2] * 6, 3, 9); keep = (np.abs(v[:, 0] + .09) < .46 + w) & (v[:, 2] > .50 + w); c = thicken(mesh('blanket', v + nn * .022, q[keep[q].all(1)], mat, smooth=True), .02); c.location = (0, 0, -670); return c
    herd = [(14.2, 11.0, 2.7, 0), (17.6, 9.4, 2.95, 1), (17.9, 12.6, 2.6, 0), (21.6, 11.4, 2.8, 1), (21.4, 7.8, 3.3, 0), (25.4, 9.9, 2.6, 0), (24.6, 14.8, 2.9, 1), (-16.2, 13.2, .5, 1), (-19.8, 11.6, .25, 0), (-21.5, 14.9, .6, 0), (-17.6, 17.2, .1, 1), (9.0, 31.5, 2.7, 0), (12.8, 33.2, 2.9, 1)]
    cl = skin('saddle-cloth', (.085, .030, .020), (.20, .075, .045), (.35, .20, .12), scale=2.); cloths = (blanket(camel, cl), blanket(camel2, skin('saddle-cloth2', (.10, .075, .05), (.27, .20, .13), (.42, .33, .22), scale=2.)))
    for i, (x, y, a, m) in enumerate(herd):
        s_ = 1.32 * R.uniform(.94, 1.05); z = gz(x, y) - .02; instance((camel, camel2)[m], (x, y, z), (0, 0, a), (s_, s_ * (1 if i % 3 else -1), s_))
        if i % 5 in (0, 1, 3): instance(cloths[m], (x, y, z), (0, 0, a), (s_, s_ * (1 if i % 3 else -1), s_)); o = saddle(x - .10 * s_ * math.cos(a), y - .10 * s_ * math.sin(a), a, z + .74 * s_, i); o.scale = (.95, 1.62, 1.05)
    # ---- the rest of the settlement, further out
    def hut(x, y, w, d, h, yaw, seed, roof=True, fall=.3):
        R = rng(seed); M = lambda a, b: (x + a * math.cos(yaw) - b * math.sin(yaw), y + a * math.sin(yaw) + b * math.cos(yaw)); P = [M(-w / 2, -d / 2), M(w / 2, -d / 2), M(w / 2, d / 2), M(-w / 2, d / 2)]
        for i in range(4):
            tp = _h(*(h - fall * R.random(6) ** 2 * h)) if not roof or i in (2, 3) else _h(h, h); a, b = P[i], P[(i + 1) % 4]; L = math.dist(a, b); wall(f'hut{seed}-{i}', wallsalt if roof else old, seed * 10 + i, .27, (.6, 1.2), .03, (5, 3, 3), a, b, tp, .5, gz(x, y) - .1, (L * .42, L * .42 + .95, 1.75) if i == 0 else None)
        if roof:
            u, v = np.meshgrid(np.linspace(-.56, .56, 60), np.linspace(-.56, .56, 48)); X, Y = M(u * w, v * d); Z = gz(x, y) + h + .10 - .07 * np.abs(np.sin(u * 9 * np.pi + .8 * fbm(u * 3, v * 3, octaves=3, seed=seed + 1))) ** 2 + .11 * fbm(u * 5, v * 5, octaves=4, seed=seed) - .35 * np.clip((np.maximum(np.abs(u), np.abs(v)) - .52) / .04, 0, 1) * (.5 + fbm(u * 9, v * 9, octaves=2, seed=seed)); e, idn, _ = cells(u * w, v * d, 1.6, seed, warp=.05); thicken(sheet('hut-roof', X, Y, Z, tent, {'tint': idn, 'seam': np.exp(-(e / .05) ** 2)}), .03)
            C = [(*M(R.uniform(-.48, .48) * w, R.choice((-.47, .47)) * d), gz(x, y) + h + .13) for _ in range(9)]; slabs('hut-weights', C, [(.34, .26, .18)] * 9, wallsalt, turn(R.uniform(0, 6, 9)), wear=.04, melt=.03, cuts=(5, 4, 4), seed=seed)
    for i, a in enumerate([(-15.5, 21.5, 4.8, 4.2, 2.3, .12, True), (-22.6, 21.0, 5.4, 4.4, 2.4, -.22, False), (-28.5, 9.0, 6.0, 5.0, 2.4, .1, False), (-27, 41, 6, 5, 2.4, .2, True), (-17.5, 39, 5, 4.4, 2.3, -.1, False), (28.5, 20.5, 5.6, 4.6, 2.3, -.15, True), (31, 34, 6, 5, 2.4, .1, True), (21.5, 38, 5, 4.4, 2.2, .15, False), (-36, 27, 6, 5, 2.4, .05, True), (38, 27, 6, 5, 2.4, .1, False), (-8, 44, 5, 4.2, 2.1, .2, False), (33, 12, 6, 5, 2.4, -.1, True)]): hut(*a[:6], 40 + i, a[6])
    # spoil, chips and sherds
    spoil = salt('spoil', pale=(.50, .42, .33), grey=(.33, .26, .19), dust=.9, dirt=.7)
    def heaps(R):
        a = [(-12.8, 17, 1.6, 2.4), (-11.7, 23, 1.4, 2.8), (11.4, 17.2, 1.4, 2.), (11.0, 23.2, 1.3, 2.3), (-5, 28.6, 3.6, 1.1), (4, 28.9, 4., 1.3), (0, 12.6, 7, .7), (13.2, 25, 1., 3)][int(R.integers(8))]; return a[0] + R.normal(0, .75) * a[2], a[1] + R.normal(0, .75) * a[3]
    def off(R):
        while True:
            x, y = R.uniform(-27, 27), R.uniform(-13, 14)
            if (abs(x) > 6.3 or y > 7.1 or y < -7.2) and not (hx0 < x < hx1 and hy0 < y < hy1): return x, y
    dg = lambda x, y: float(dig(np.array([x]), np.array([y]))[0])
    def dry(a): 
        def g(R):
            while True:
                x, y = a(R)
                if dg(x, y) < .05: return x, y
        return g
    def chips(name, n, area, mat, size, seed):
        R = rng(seed); C, S, A = [], [], []
        for _ in range(n): x, y = area(R); q = size[0] + (size[1] - size[0]) * R.random() ** 2.4; h = q * R.uniform(.22, .5); C.append((x, y, gz(x, y) + h * R.uniform(.1, .5))); S.append((q * R.uniform(.9, 1.6), q * R.uniform(.55, 1.1), h)); A.append((R.uniform(0, 6.3), R.normal(0, .35), R.normal(0, .35)))
        slabs(name, C, S, mat, turn(*np.array(A).T), wear=.012, melt=.012, cuts=(5, 4, 3), seed=seed, broken=.9)
    chips('spoil', 3400, dry(heaps), spoil, (.05, .50), 88); chips('waste', 4600, off, spoil, (.02, .20), 89); chips('fines', 6000, off, spoil, (.012, .055), 92); fallen('blocks', 70, dry(off), spoil, 90, (.25, .7))
    def low(R):
        a, b, c, d, h = PITS[int(R.choice((2, 3, 4, 5, 10, 12)))]; return R.uniform(a + .3, b - .3), R.uniform(c + .3, d - .3)
    fallen('cut', 90, low, spoil, 91, (.4, 1.1))
    return s


def gather():
    """A phone sees a narrower slice, so the store and the awning, with all that lies about them, stand further in and back."""
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.location.z < -100: continue
        b = np.array([o.matrix_world @ Vector(c) for c in o.bound_box]); lo, hi = b.min(0), b.max(0); x, y, _ = (lo + hi) / 2
        if max(hi - lo) > 12: continue
        if -13.2 < x < -6.5 and .6 < y < 10.6: o.location += Vector((2.0, 3.4, 0))
        elif 5.95 < x < 12.4 and 2.2 < y < 9.6 and not (y < 4 and x > 9.9 and max(hi - lo) < 1.2 and x > 11): o.location += Vector((-1.7, 2.9, 0))


def make_camel(mat, seed):
    """A dromedary lying as they lie: chest on its pad, legs folded under, neck up. About 2.4 long, facing +x."""
    parts = [capsule((-.55, 0, .52), (.42, 0, .58), .30, .33, (1, .98, 1.02)), (capsule((-.05, 0, .72), (-.02, 0, .82), .30, .25, (1.12, .92, 1)), .12), (capsule((-.10, 0, .98), (-.13, 0, 1.13), .19, .065, (1.25, .80, 1)), .16), (capsule((.45, 0, .55), (.62, 0, .42), .27, .19), .10), (capsule((-.72, 0, .50), (-.80, 0, .44), .25, .20), .10)]
    for a, b, r0, r1, s_ in [((.60, 0, .62), (.86, 0, .60), .165, .125, .14), ((.86, 0, .60), (1.08, 0, .76), .122, .098, .06), ((1.08, 0, .76), (1.18, 0, 1.06), .098, .080, .05), ((1.18, 0, 1.06), (1.21, 0, 1.33), .080, .074, .05), ((1.21, 0, 1.37), (1.33, 0, 1.385), .092, .078, .05), ((1.33, 0, 1.375), (1.54, 0, 1.30), .070, .048, .05), ((1.50, 0, 1.275), (1.57, 0, 1.265), .046, .040, .03)]: parts.append((capsule(a, b, r0, r1), s_))
    for y in (-1, 1):
        parts += [(capsule((1.19, y * .055, 1.43), (1.15, y * .105, 1.50), .024, .013), .02), (capsule((1.30, y * .062, 1.425), (1.33, y * .060, 1.42), .022, .018), .03),       # ears, brows
                  (capsule((.46, y * .22, .48), (.70, y * .27, .16), .125, .080), .09), (capsule((.74, y * .27, .085), (.24, y * .30, .070), .070, .050), .03), (capsule((.24, y * .30, .060), (.14, y * .30, .055), .070, .055), .03),
                  (capsule((-.58, y * .20, .50), (-.28, y * .36, .28), .205, .130), .10), (capsule((-.28, y * .37, .24), (-.86, y * .34, .12), .100, .062), .04), (capsule((-.86, y * .34, .085), (-.30, y * .40, .060), .060, .048), .03), (capsule((-.30, y * .40, .055), (-.18, y * .41, .05), .068, .055), .03)]
    parts.append((capsule((-1.0, 0, .52), (-1.05, .03, .16), .030, .020), .04))
    f = blend(parts); V, Q = nets(lambda x, y, z: f(x, y, z) - .012 * fbm(x * 6, y * 6, z * 6, 3, seed), (-1.25, -.62, -.06), (1.75, .62, 1.6), .022); V[:, 2] = np.maximum(V[:, 2], 0)
    x, y, z = V.T; shag = np.clip((z - .92) / .22, 0, 1) * (np.abs(x + .1) < .5) + np.clip(1 - np.abs(z - .55) / .22, 0, 1) * (x > .62) * (x < 1.15) * .8 + np.clip((.62 - np.abs(x - .5)) / .3, 0, 1) * np.clip(1 - np.abs(z - .7) / .2, 0, 1) * .35 + ((np.hypot(x - 1.325, z - 1.41) < .030) & (np.abs(y) > .045)) * 2.
    halter = [rope('halter', p, .012, plain('halter', (.10, .035, .025), .9)) for p in (np.array([(1.405, .080 * math.cos(a), 1.335 + .078 * math.sin(a)) for a in np.linspace(0, 6.3, 18)]), np.array([(1.40, .07, 1.34), (1.27, .095, 1.40), (1.20, .06, 1.475), (1.20, -.06, 1.475), (1.27, -.095, 1.40), (1.40, -.07, 1.34)]), np.array([(1.41, .06, 1.27), (1.35, .20, .95), (1.22, .30, .50), (1.30, .42, .02), (1.75, .52, .015)]))]
    body = mesh('camel', V, Q, mat, smooth=True, attrs={'shag': np.clip(shag, 0, 1.2)}); body = join([body] + halter, 'camel'); body.location = (0, 0, -660); return body


if __name__ == '__main__':
    which, height, samples, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    crop = tuple(map(float, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
    import time; t = time.time(); build(); print('built', round(time.time() - t, 1), flush=True)
    if which == 'phone': gather()
    shoot('salt-road', which, height, out, samples, crop); print('done', round(time.time() - t, 1))
