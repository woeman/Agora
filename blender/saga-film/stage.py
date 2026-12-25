"""Shared stage for the Saga arenas' film sets: cameras that match the game's, realistic materials, geometry builders,
sun and sky, and the render passes that bake.py turns into the pictures the game shows.

Coordinates are the game's, turned for Blender: game (x, y, z) is Blender (x, -z, y). So the far side of the court is
+Y here and up is +Z. The 7x8 fighting floor is x -3.5..3.5, y -4.238..4.238, top at z = 0.
"""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
from stage_cams import CAMERAS, value_noise, fbm

FLOOR = .036          # the game lifts the model by this much, so the cameras drop by it
B = lambda x, y, z: Vector((x, -z, y))


def rng(seed): return np.random.default_rng(seed)


# ------------------------------------------------------------------ scene
def start(samples=64, exposure=0.):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='cycles')
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.transparent_max_bounces = 12
    s.cycles.sample_clamp_indirect = 6; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False
    s.render.use_persistent_data = True
    s.view_settings.view_transform = 'Raw'
    return s


def camera(arena, which, height, crop=None):
    s = bpy.context.scene
    look, pitch, radius, tx, ty = CAMERAS[arena][which]
    c = bpy.data.objects.get('eye')
    if not c:
        c = bpy.data.objects.new('eye', bpy.data.cameras.new('eye')); s.collection.objects.link(c)
    home = B(look[0], look[1] + radius * math.sin(pitch) - FLOOR, look[2] + radius * math.cos(pitch))
    at = B(look[0], look[1] - FLOOR, look[2])
    c.location = home; c.rotation_euler = (at - home).to_track_quat('-Z', 'Y').to_euler()
    c.data.sensor_fit = 'VERTICAL'; c.data.angle_y = 2 * math.atan(ty); c.data.clip_end = 2000
    s.camera = c
    s.render.resolution_y = height; s.render.resolution_x = int(round(height * tx / ty / 2)) * 2
    s.render.resolution_percentage = 100
    s.render.use_border = bool(crop); s.render.use_crop_to_border = bool(crop)
    if crop: s.render.border_min_x, s.render.border_min_y, s.render.border_max_x, s.render.border_max_y = crop
    return c


def light_groups(*names):
    vl = bpy.context.view_layer
    for n in names: vl.lightgroups.add(name=n)


def passes():
    vl = bpy.context.view_layer
    vl.use_pass_z = True; vl.use_pass_object_index = True; vl.use_pass_mist = True
    s = bpy.context.scene; s.render.film_transparent = True; m = s.world.mist_settings; m.start = 0; m.depth = 400; m.falloff = 'LINEAR'  # soft distance for the haze
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'ZIP'


# ------------------------------------------------------------------ meshes
def mesh(name, verts, faces, mat=None, smooth=False, index=0, attrs=None):
    me = bpy.data.meshes.new(name)
    v = np.asarray(verts, np.float32)
    if isinstance(faces, np.ndarray):
        n, k = faces.shape
        me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
        me.loops.add(n * k); me.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
        me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(n, dtype=np.int32) * k)
        me.update(calc_edges=True)
    else:
        me.from_pydata([tuple(p) for p in v], [], faces); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    for a, data in (attrs or {}).items():
        at = me.attributes.new(a, 'FLOAT', 'POINT'); at.data.foreach_set('value', np.asarray(data, np.float32))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    o.pass_index = index
    return o


def instance(o, loc, rot=(0, 0, 0), scale=1, index=None):
    d = bpy.data.objects.new(o.name + '.i', o.data); bpy.context.scene.collection.objects.link(d)
    d.location = loc; d.rotation_euler = rot; d.scale = (scale,) * 3 if np.isscalar(scale) else scale
    d.pass_index = o.pass_index if index is None else index
    return d


# One worn block: a box with rounded, chipped edges. Returns (verts, quads) for a unit box at the origin, cut n times a side.
def _lattice(nx, ny, nz):
    idx = {}; verts = []; quads = []
    def vid(i, j, k):
        if (i, j, k) not in idx: idx[i, j, k] = len(verts); verts.append((i / nx - .5, j / ny - .5, k / nz - .5))
        return idx[i, j, k]
    for i in range(nx):
        for j in range(ny):
            quads.append([vid(i, j, 0), vid(i, j + 1, 0), vid(i + 1, j + 1, 0), vid(i + 1, j, 0)])
            quads.append([vid(i, j, nz), vid(i + 1, j, nz), vid(i + 1, j + 1, nz), vid(i, j + 1, nz)])
    for i in range(nx):
        for k in range(nz):
            quads.append([vid(i, 0, k), vid(i + 1, 0, k), vid(i + 1, 0, k + 1), vid(i, 0, k + 1)])
            quads.append([vid(i, ny, k), vid(i, ny, k + 1), vid(i + 1, ny, k + 1), vid(i + 1, ny, k)])
    for j in range(ny):
        for k in range(nz):
            quads.append([vid(0, j, k), vid(0, j, k + 1), vid(0, j + 1, k + 1), vid(0, j + 1, k)])
            quads.append([vid(nx, j, k), vid(nx, j + 1, k), vid(nx, j + 1, k + 1), vid(nx, j, k + 1)])
    return np.array(verts, np.float32), np.array(quads, np.int32)


_cache = {}
def blocks(name, centres, sizes, mat, rot=None, wear=.02, bump=.006, cuts=(4, 3, 3), seed=1, index=0, frame=None, chip=.35):
    """Many worn blocks in one mesh. centres, sizes: (n,3). rot: yaw per block. frame: 3x3 turning local axes to world."""
    c = np.atleast_2d(np.asarray(centres, np.float32)); s = np.broadcast_to(np.asarray(sizes, np.float32), c.shape)
    key = tuple(cuts); V, Q = _cache.setdefault(key, _lattice(*key))
    n, m = len(c), len(V)
    p = V[None] * s[:, None]                                        # (n, m, 3)
    # Pull the lattice lines towards the faces so the rounding happens in a narrow band at each edge.
    half = s[:, None] / 2; w = np.minimum(wear, half * .8)
    R = rng(seed)
    big = np.maximum(0, R.random((n, 1, 1)) - (1 - chip)) * 2.2       # a few blocks are much more worn
    r = w * (1 + big)
    r = np.minimum(r, half * .9)
    t = np.abs(V[None]) * 2
    q = np.sign(p) * np.where(t > .999, half, np.where(t > .0, half - r * (1.02 if max(key) > 2 else 1), 0))
    # interior lattice lines spread evenly
    for ax, k in enumerate(key):
        if k > 3:
            inner = (t[..., ax] < .999)
            steps = V[None, :, ax] * k / max(1, (k - 2))            # -0.5..0.5 over the inner lines
            q[..., ax] = np.where(inner, steps * 2 * (half[..., ax] - r[..., ax]), q[..., ax])
    inner = np.clip(np.abs(q) - (half - r), 0, None)
    core = np.sign(q) * np.minimum(np.abs(q), half - r)
    ln = np.linalg.norm(inner / r, axis=-1, keepdims=True)
    out = np.where(ln > 1, inner / np.maximum(ln, 1e-6), inner)
    p = core + np.sign(q) * out
    if rot is not None:
        a = np.broadcast_to(np.asarray(rot, np.float32), (n,))[:, None]
        p = np.stack([p[..., 0] * np.cos(a) - p[..., 1] * np.sin(a), p[..., 0] * np.sin(a) + p[..., 1] * np.cos(a), p[..., 2]], -1)
    if frame is not None: p = p @ np.asarray(frame, np.float32).T
    p = p + c[:, None]
    if bump:
        g = p.reshape(-1, 3); f = 1 / max(.05, float(np.median(s)) * .45)
        off = R.random((n, 3))[:, None] * 40; h = (p + off).reshape(-1, 3) * f
        d = np.stack([fbm(h[:, 0], h[:, 1], h[:, 2], 3, seed + i) for i in range(3)], -1) * bump
        p = (g + d).reshape(n, m, 3)
    faces = (Q[None] + (np.arange(n) * m)[:, None, None]).reshape(-1, 4)
    o = mesh(name, p.reshape(-1, 3), faces, mat, smooth=True, index=index)
    # Area-weighted normals keep the big faces flat, so only the worn edges look round.
    v = p.reshape(-1, 3); a, b, c4, d4 = (v[faces[:, i]] for i in range(4)); fn = np.cross(c4 - a, d4 - b); w2 = np.linalg.norm(fn, axis=1, keepdims=True); fn = fn * w2
    N = np.zeros_like(v)
    for i in range(4): np.add.at(N, faces[:, i], fn)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    o.data.normals_split_custom_set_from_vertices(N.astype(np.float32))
    return o


def brick_wall(name, a, b, z0, z1, thick, mat, brick=(.34, .1), seed=3, top=None, hole=None, jitter=.006, wear=.010, missing=0., index=0):
    """A wall of real, slightly uneven bricks from a to b (x, y). top(u) limits the height, hole(u, z) leaves openings."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; n = np.array([-u[1], u[0]])
    R = rng(seed); bl, bh = brick; C, S = [], []
    rows = int((z1 - z0) / bh)
    for k in range(rows):
        z = z0 + (k + .5) * bh; x = -bl / 2 * (k % 2)
        while x < L:
            x0, x1 = max(0, x), min(L, x + bl * (1 + R.normal(0, .05)))
            if x1 - x0 > .05:
                m = (x0 + x1) / 2
                if (top is None or z < top(m)) and not (hole and hole(m, z)) and R.random() >= missing:
                    p = a + u * m + n * R.normal(0, jitter)
                    C.append((p[0], p[1], z + R.normal(0, .003))); S.append((x1 - x0 - .012, thick, bh - .012))
            x += bl
    fr = np.array([[u[0], n[0], 0], [u[1], n[1], 0], [0, 0, 1]])
    return blocks(name, C, S, mat, wear=wear, bump=.005, cuts=(4, 3, 3), seed=seed, frame=fr, index=index)


def terrain(name, x0, x1, y0, y1, nx, ny, height, mat, index=0, warp=1.0):
    """A height field. warp > 1 packs the grid lines towards the middle of the near edge."""
    x = np.linspace(-1, 1, nx); x = np.sign(x) * np.abs(x) ** warp
    X = (x0 + x1) / 2 + x * (x1 - x0) / 2
    t = np.linspace(0, 1, ny) ** warp; Y = y0 + t * (y1 - y0)
    X, Y = np.meshgrid(X, Y); Z = height(X, Y)
    i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel()
    return mesh(name, np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i, i + 1, i + nx + 1, i + nx], -1), mat, smooth=True, index=index)


def lathe(name, profile, mat, n=40, wobble=0., seed=0, index=0, cap=True):
    """Turned pottery: profile is [(radius, z), ...] from foot to lip."""
    P = np.array(profile, float); a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    # smooth the outline
    t = np.linspace(0, len(P) - 1, (len(P) - 1) * 4 + 1); i = np.minimum(t.astype(int), len(P) - 2); f = (t - i)[:, None]
    p0, p1, p2, p3 = P[np.maximum(i - 1, 0)], P[i], P[i + 1], P[np.minimum(i + 2, len(P) - 1)]
    P = .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
    m = len(P); r = P[:, 0][:, None] * (1 + wobble * value_noise(np.cos(a)[None] * 1.5 + 7, np.sin(a)[None] * 1.5 + P[:, 1][:, None] * 2, seed=seed))
    V = np.stack([r * np.cos(a), r * np.sin(a), np.repeat(P[:, 1][:, None], n, 1)], -1).reshape(-1, 3)
    j = np.arange(m - 1)[:, None] * n; k = np.arange(n)[None]
    F = np.stack([j + k, j + (k + 1) % n, j + n + (k + 1) % n, j + n + k], -1).reshape(-1, 4)
    return mesh(name, V, F, mat, smooth=True, index=index)


def tube(name, pts, radii, mat, n=10, index=0):
    P = np.array(pts, float); r = np.broadcast_to(np.asarray(radii, float), (len(P),))
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    up = np.array([0, 0, 1.]) if abs(T[0, 2]) < .9 else np.array([1., 0, 0])
    N = np.cross(T, up); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; Bn = np.cross(T, N)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    V = (P[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * N[:, None] + np.sin(a)[None, :, None] * Bn[:, None])).reshape(-1, 3)
    j = np.arange(len(P) - 1)[:, None] * n; k = np.arange(n)[None]
    F = np.stack([j + k, j + (k + 1) % n, j + n + (k + 1) % n, j + n + k], -1).reshape(-1, 4)
    return mesh(name, V, F, mat, smooth=True, index=index)


def join(objs, name=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if name: o.name = name
    return o


def load(path, mat=None, index=0):
    """Import a GLB as one mesh with its transform applied."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']
    rest = [x.name for x in new if x.type != 'MESH']; o = join(ms) if len(ms) > 1 else ms[0]
    w = o.matrix_world.copy(); o.parent = None; o.data.transform(w); o.matrix_world = Matrix()
    for n in rest:
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
    if mat: o.data.materials.clear(); o.data.materials.append(mat)
    o.pass_index = index
    return o


# ------------------------------------------------------------------ materials
class Nodes:
    """Tiny wrapper so materials read as formulas."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree
        self.t.nodes.clear(); self.out = self.t.nodes.new('ShaderNodeOutputMaterial')
        self.geo = self.t.nodes.new('ShaderNodeNewGeometry'); self.P = self.geo.outputs['Position']
    def n(self, kind, **kw):
        x = self.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def link(self, a, b):
        if hasattr(a, 'node'): self.t.links.new(a, b)
        else: b.default_value = a
    def math(self, op, a, b=0., c=0., clamp=False):
        x = self.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)): self.link(v, x.inputs[i])
        return x.outputs[0]
    def noise(self, scale, detail=6, rough=.55, vec=None, out='Fac', distort=0., kind='FBM', stretch=None):
        x = self.n('TexNoise', noise_type=kind); v = vec or self.P
        if stretch:
            mp = self.n('Mapping'); self.link(v, mp.inputs[0]); mp.inputs['Scale'].default_value = stretch; v = mp.outputs[0]
        self.link(v, x.inputs['Vector'])
        x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = distort
        return x.outputs[0 if out == 'Fac' else 1]
    def voronoi(self, scale, feature='F1', vec=None, out='Distance'):
        x = self.n('TexVoronoi', feature=feature); self.link(vec or self.P, x.inputs['Vector']); x.inputs['Scale'].default_value = scale
        return x.outputs[out]
    def ramp(self, f, lo, hi, a=0., b=1.):
        x = self.n('MapRange', interpolation_type='SMOOTHSTEP'); self.link(f, x.inputs[0])
        for i, v in enumerate((lo, hi, a, b)): self.link(v, x.inputs[i + 1])
        return x.outputs[0]
    def mix(self, f, a, b, mode='MIX'):
        x = self.n('Mix', data_type='RGBA', blend_type=mode); self.link(f, x.inputs[0])
        ins = [i for i in x.inputs if i.type == 'RGBA']
        for v, i in ((a, ins[0]), (b, ins[1])): self.link((*v, 1) if isinstance(v, tuple) and len(v) == 3 else v, i)
        return [o for o in x.outputs if o.type == 'RGBA'][0]
    def bump(self, h, strength=.5, dist=.02, normal=None):
        x = self.n('Bump'); self.link(h, x.inputs['Height']); x.inputs['Strength'].default_value = strength; x.inputs['Distance'].default_value = dist
        if normal: self.link(normal, x.inputs['Normal'])
        return x.outputs[0]
    def sep(self, v):
        x = self.n('SeparateXYZ'); self.link(v, x.inputs[0]); return x.outputs
    def attr(self, name):
        x = self.n('Attribute', attribute_name=name); return x.outputs['Fac']
    def principled(self, **kw):
        x = self.n('BsdfPrincipled')
        for k, v in kw.items(): self.link((*v, 1) if isinstance(v, tuple) and len(v) == 3 and x.inputs[k].type == 'RGBA' else v, x.inputs[k])
        return x
    def finish(self, sh):
        self.t.links.new(sh.outputs[0] if hasattr(sh, 'outputs') else sh, self.out.inputs['Surface']); return self.m


SAND = ((.50, .335, .185), (.66, .475, .29))

def sand_colour(k):
    return k.mix(k.noise(.55, 5), SAND[0], SAND[1])


def sand(name='sand', ripples=1., grain=1.):
    k = Nodes(name)
    col = sand_colour(k)
    col = k.mix(k.math('MULTIPLY', k.noise(90, 3, .7), .5), col, k.mix(.5, col, (.36, .23, .12)))
    # wind ripples: a stretched, wandering wave
    wave = k.n('TexWave', wave_type='BANDS', bands_direction='Y', wave_profile='SIN')
    wave.inputs['Scale'].default_value = 1.15; wave.inputs['Distortion'].default_value = 5.5; wave.inputs['Detail'].default_value = 2.5; wave.inputs['Detail Scale'].default_value = .8
    mp = k.n('Mapping'); k.link(k.P, mp.inputs[0]); mp.inputs['Rotation'].default_value = (0, 0, .35); k.link(mp.outputs[0], wave.inputs['Vector'])
    patch = k.ramp(k.noise(.35, 3), .38, .62)
    n = k.bump(k.math('MULTIPLY', wave.outputs[1], patch), .55 * ripples, .05)
    n = k.bump(k.noise(6, 6, .6), .25, .05, n)
    n = k.bump(k.noise(160, 2, .8), .35 * grain, .006, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .95, 'Specular IOR Level': .15, 'Normal': n}))


def stone(name, light, dark, stain=(.16, .115, .075), scale=1., rough=.86, dust=.6, pits=1., island=.35, damp=None, sandy=None, crack=.5, edge=.35):
    """Weathered cut stone. dust: sand lying on upward faces. damp(z): tide mark height. sandy: drifted sand up to this height."""
    k = Nodes(name); P = k.P
    a = k.noise(1.1 * scale, 7, .6); b = k.noise(7 * scale, 9, .68, distort=.08); c = k.noise(34 * scale, 5, .7)
    f = k.math('ADD', k.math('MULTIPLY', a, .55), k.math('MULTIPLY', b, .45))
    col = k.mix(k.ramp(f, .32, .68), dark, light)
    isl = k.geo.outputs['Random Per Island']
    col = k.mix(island, col, k.mix(isl, tuple(x * .62 for x in dark), tuple(min(1, x * 1.18) for x in light)), 'MIX')
    # stains running down, and grime where two blocks meet
    st = k.ramp(k.noise(2.2 * scale, 6, .6, stretch=(1, 1, .22)), .54, .78)
    col = k.mix(k.math('MULTIPLY', st, .6), col, stain)
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .22
    col = k.mix(k.ramp(ao.outputs['AO'], .85, .25, 0, .7), col, tuple(x * .55 for x in stain))
    pit = k.voronoi(16 * scale); pit = k.ramp(pit, .02, .2)
    pitmask = k.ramp(k.noise(3 * scale, 4), .45, .62)
    pith = k.mix(pitmask, (1, 1, 1), pit)
    col = k.mix(.35 * pits, col, pith, 'MULTIPLY')
    cr = k.ramp(k.voronoi(1.35 * scale, 'DISTANCE_TO_EDGE', vec=k.warp(P, 2.5, .35)), .0, .016)
    crm = k.ramp(k.noise(.9 * scale, 3), .5, .6)
    crack_h = k.mix(k.math('MULTIPLY', crm, crack), (1, 1, 1), cr)
    col = k.mix(1, col, k.mix(.75, (1, 1, 1), crack_h), 'MULTIPLY')
    if edge:
        bv = k.n('Bevel', samples=4); bv.inputs['Radius'].default_value = .035
        dot = k.n('VectorMath', operation='DOT_PRODUCT'); k.link(bv.outputs[0], dot.inputs[0]); k.link(k.geo.outputs['Normal'], dot.inputs[1])
        e = k.math('MULTIPLY', k.ramp(dot.outputs['Value'], .985, .86), k.ramp(c, .35, .6))
        col = k.mix(k.math('MULTIPLY', e, edge), col, tuple(min(1, x * 1.35) for x in light))
    r = k.math('ADD', rough, k.math('MULTIPLY', k.math('SUBTRACT', c, .5), .25))
    up = k.sep(k.geo.outputs['Normal'])[2]; z = k.sep(P)[2]
    if dust:
        d = k.math('MULTIPLY', k.ramp(up, .55, .95), k.ramp(k.noise(1.6, 6, .65), .40, .66, 0, dust))
        col = k.mix(d, col, sand_colour(k))
    if sandy is not None:
        lim = k.math('ADD', sandy, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(1.3, 5), .5), .9))
        col = k.mix(k.ramp(k.math('SUBTRACT', z, lim), .10, -.12), col, sand_colour(k))
    if damp is not None:
        lim = k.math('ADD', damp, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(.8, 4), .5), .5))
        wet = k.ramp(k.math('SUBTRACT', z, lim), .12, -.12)
        col = k.mix(k.math('MULTIPLY', wet, .62), col, k.mix(.55, col, (.035, .04, .03)))
        r = k.math('SUBTRACT', r, k.math('MULTIPLY', wet, .35))
    n = k.bump(a, .30, .10); n = k.bump(b, .60, .035, n); n = k.bump(pith, .5 * pits, .02, n)
    n = k.bump(crack_h, .8, .02, n); n = k.bump(c, .6, .010, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': r, 'Specular IOR Level': .3, 'Normal': n}))


def _warp(k, v, scale, amount):
    n = k.noise(scale, 3, .5, vec=v, out='Color')
    s = k.n('VectorMath', operation='SUBTRACT'); k.link(n, s.inputs[0]); s.inputs[1].default_value = (.5, .5, .5)
    m = k.n('VectorMath', operation='SCALE'); k.link(s.outputs[0], m.inputs[0]); m.inputs['Scale'].default_value = amount
    a = k.n('VectorMath', operation='ADD'); k.link(v, a.inputs[0]); k.link(m.outputs[0], a.inputs[1])
    return a.outputs[0]
Nodes.warp = _warp


def metal(name, colour, tarnish, rough=.32, amount=.5, scale=1., mixlow=.42, mixhigh=.68):
    k = Nodes(name)
    t = k.math('MULTIPLY', k.ramp(k.noise(5 * scale, 7, .65), mixlow, mixhigh), amount)
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .08
    t = k.math('ADD', t, k.ramp(ao.outputs['AO'], .8, .3, 0, .7), clamp=True)
    n = k.bump(k.noise(22 * scale, 5), .25, .01); n = k.bump(k.noise(3 * scale, 3), .2, .05, n)
    return k.finish(k.principled(**{'Base Color': k.mix(t, colour, tarnish), 'Metallic': k.math('SUBTRACT', 1, k.math('MULTIPLY', t, .65)),
        'Roughness': k.math('ADD', rough, k.math('MULTIPLY', t, .4)), 'Normal': n}))


def cloth(name, colour, fade, rough=.92, weave=130, trans=.25):
    k = Nodes(name)
    col = k.mix(k.ramp(k.noise(1.3, 6, .6), .35, .7), colour, fade)
    col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(3.5, 6, .65, stretch=(1, 1, .4)), .5, .75), .4), col, tuple(x * .45 for x in colour))
    n = k.bump(k.noise(2.2, 4), .3, .05)
    w = k.n('TexChecker'); w.inputs['Scale'].default_value = weave; k.link(k.P, w.inputs[0]); n = k.bump(w.outputs[1], .15, .004, n)
    b = k.principled(**{'Base Color': col, 'Roughness': rough, 'Specular IOR Level': .1, 'Sheen Weight': .3, 'Normal': n})
    if not trans: return k.finish(b)
    t = k.n('BsdfTranslucent'); k.link(col, t.inputs[0]); mx = k.n('MixShader'); mx.inputs[0].default_value = trans
    k.t.links.new(b.outputs[0], mx.inputs[1]); k.t.links.new(t.outputs[0], mx.inputs[2])
    return k.finish(mx)


def water(name, colour, rough=.03, wave=.12, scale=3.5, alpha=.0, depth=.8):
    """Still, shallow water: a clear, tinted sheet over whatever lies under it."""
    k = Nodes(name)
    n = k.bump(k.noise(scale, 4, .5, stretch=(1, 1.6, 1)), wave, .05); n = k.bump(k.noise(scale * 4, 3, .5), wave * .5, .012, n)
    g = k.n('BsdfGlossy'); g.inputs['Roughness'].default_value = rough; g.inputs[0].default_value = (1, 1, 1, 1); k.link(n, g.inputs['Normal'])
    t = k.n('BsdfTransparent'); t.inputs[0].default_value = (*colour, 1)
    d = k.n('BsdfDiffuse'); d.inputs[0].default_value = (*[c * .35 for c in colour], 1)
    m0 = k.n('MixShader'); m0.inputs[0].default_value = depth * .4; k.t.links.new(t.outputs[0], m0.inputs[1]); k.t.links.new(d.outputs[0], m0.inputs[2])
    fr = k.n('Fresnel'); fr.inputs[0].default_value = 1.33; k.link(n, fr.inputs['Normal'])
    m = k.n('MixShader'); k.link(k.math('ADD', k.math('MULTIPLY', fr.outputs[0], 1.6), .02, clamp=True), m.inputs[0])
    k.t.links.new(m0.outputs[0], m.inputs[1]); k.t.links.new(g.outputs[0], m.inputs[2])
    return k.finish(m)


def glow(name, colour, strength):
    k = Nodes(name); e = k.n('Emission'); e.inputs[0].default_value = (*colour, 1); e.inputs[1].default_value = strength
    return k.finish(e)


def plain(name, colour, rough=.8, **kw):
    k = Nodes(name); return k.finish(k.principled(**{'Base Color': colour, 'Roughness': rough, **kw}))


# ------------------------------------------------------------------ light
def sky(sun_from, strength=1., sun=4., size=.02, colour=(1., .86, .66), zenith=(.20, .34, .62), horizon=(.80, .70, .56), group='day', haze=.25, power=.42):
    """A painted gradient sky (smooth, noise free) and one sun. sun_from: direction towards the sun, Blender axes."""
    s = bpy.context.scene; w = s.world = bpy.data.worlds.new('sky'); w.use_nodes = True; t = w.node_tree
    bg = t.nodes['Background'] if 'Background' in t.nodes else t.nodes.new('ShaderNodeBackground')
    tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sp.inputs[0])
    mr = t.nodes.new('ShaderNodeMath'); mr.operation = 'MAXIMUM'; mr.inputs[1].default_value = 0; t.links.new(sp.outputs[2], mr.inputs[0])
    pw = t.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = power; t.links.new(mr.outputs[0], pw.inputs[0])
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; t.links.new(pw.outputs[0], mx.inputs[0])
    i = [q for q in mx.inputs if q.type == 'RGBA']; i[0].default_value = (*horizon, 1); i[1].default_value = (*zenith, 1)
    t.links.new([q for q in mx.outputs if q.type == 'RGBA'][0], bg.inputs[0]); bg.inputs[1].default_value = strength
    if not any(n.type == 'OUTPUT_WORLD' for n in t.nodes): t.links.new(bg.outputs[0], t.nodes.new('ShaderNodeOutputWorld').inputs[0])
    w.lightgroup = group
    if sun:
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = sun; l.color = colour; l.angle = size
        o = bpy.data.objects.new('sun', l); s.collection.objects.link(o)
        o.rotation_euler = Vector(sun_from).normalized().to_track_quat('Z', 'Y').to_euler(); o.lightgroup = group
        return o


def lamp(at, power, colour=(1., .50, .17), radius=.08, group='fire'):
    l = bpy.data.lights.new('lamp', 'POINT'); l.energy = power; l.color = colour; l.shadow_soft_size = radius
    o = bpy.data.objects.new('lamp', l); bpy.context.scene.collection.objects.link(o); o.location = at; o.lightgroup = group
    return o


# ------------------------------------------------------------------ plants and props
def palm_kit(seed=1, fronds=46, detail=1., greens=((.075, .125, .032), (.20, .245, .085))):
    """One date palm crown and trunk section, to be instanced. Returns (crown, trunk maker)."""
    R = rng(seed)
    k = Nodes('frond'); isl = k.geo.outputs['Random Per Island']
    col = k.mix(isl, *greens); col = k.mix(k.math('MULTIPLY', k.attr('old'), .85), col, (.36, .25, .11))
    b = k.principled(**{'Base Color': col, 'Roughness': .5, 'Specular IOR Level': .35}); t = k.n('BsdfTranslucent'); k.link(k.mix(.5, col, (.30, .36, .06)), t.inputs[0])
    m = k.n('MixShader'); m.inputs[0].default_value = .3; k.t.links.new(b.outputs[0], m.inputs[1]); k.t.links.new(t.outputs[0], m.inputs[2])
    leaf = k.finish(m)
    V, F, old, c = [], [], [], 0
    for i in range(fronds):
        u = i / fronds; az = i * 2.39996 + R.normal(0, .15); lift = 1.35 - 2.15 * u ** 1.15 + R.normal(0, .08); L = R.uniform(1.75, 2.35) * (1 - .15 * u); age = max(0, (u - .82) / .18)
        n = 26; s = np.linspace(0, 1, n); bend = lift - (1.25 + .5 * u) * s ** 1.4
        dr = np.cos(bend) * L / n; dz = np.sin(bend) * L / n; r = np.cumsum(dr) + .06; z = np.cumsum(dz)
        d = np.array([math.cos(az), math.sin(az)]); side = np.array([-d[1], d[0], 0])
        P = np.stack([r * d[0], r * d[1], z], -1); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); up = np.cross(side, T); up = -up if up[0, 2] < 0 else up
        # midrib
        for q in range(n - 1):
            w0, w1 = .022 * (1 - s[q]) + .004, .022 * (1 - s[q + 1]) + .004
            V += [P[q] - side * w0, P[q] + side * w0, P[q + 1] + side * w1, P[q + 1] - side * w1]; F.append((c, c + 1, c + 2, c + 3)); old += [age] * 4; c += 4
        m2 = int(58 * detail)
        for q in range(m2):
            t0 = .1 + .9 * q / m2; ix = min(n - 2, int(t0 * (n - 1))); f = t0 * (n - 1) - ix; p = P[ix] * (1 - f) + P[ix + 1] * f
            ll = .46 * math.sin(math.pi * min(1, .16 + .84 * t0)) ** .7 * R.uniform(.85, 1.1) + .05
            for sg in (-1, 1):
                e = side * sg * .72 + T[ix] * (.62 + .3 * t0) + up[ix] * R.normal(.32, .12); e /= np.linalg.norm(e); wv = np.cross(e, up[ix]); wv /= np.linalg.norm(wv) + 1e-9
                mid = p + e * ll * .5; tip = p + e * ll + np.array([0, 0, -.16 * ll - .1 * age * ll]); w = .0125
                V += [p - wv * w * .6, p + wv * w * .6, mid + wv * w, mid - wv * w, tip]; F += [(c, c + 1, c + 2, c + 3), (c + 3, c + 2, c + 4)]; old += [min(1, age + max(0, R.normal(0, .12)))] * 5; c += 5
    crown = mesh('crown', V, F, leaf, attrs={'old': old}); crown.location = (0, 0, -500)
    bark = Nodes('bark'); bc = bark.mix(bark.geo.outputs['Random Per Island'], (.14, .092, .055), (.30, .215, .135)); bc = bark.mix(bark.ramp(bark.noise(14, 6), .4, .7), bc, (.09, .06, .04))
    bark_m = bark.finish(bark.principled(**{'Base Color': bc, 'Roughness': .95, 'Normal': bark.bump(bark.noise(30, 6, .7, stretch=(1, 1, .3)), .7, .02)}))
    def tree(at, height, lean=(0, 0), scale=1., turn=0., sd=0):
        R2 = rng(sd + 50); h = np.linspace(0, 1, 30); x = at[0] + lean[0] * h ** 1.6; y = at[1] + lean[1] * h ** 1.6; z = at[2] + h * height
        tube('trunk', np.stack([x, y, z], -1), (.13 + .06 * np.exp(-h * 9)) * scale, bark_m, 14)
        C, S, A = [], [], []
        rows = int(height / .085)
        for j in range(rows):  # the cut leaf bases, in a spiral
            f = j / rows; cx, cy, cz = (np.interp(f, h, q) for q in (x, y, z))
            for q in range(7):
                a = q * 2 * math.pi / 7 + j * .45; rr = (.135 + .06 * math.exp(-f * 9)) * scale
                C.append((cx + rr * math.cos(a), cy + rr * math.sin(a), cz + R2.normal(0, .01))); S.append((.05 * scale, .1 * scale, .075)); A.append(a)
        blocks('scars', C, S, bark_m, rot=A, wear=.02, bump=.008, cuts=(2, 2, 2), seed=sd)
        o = instance(crown, (x[-1], y[-1], z[-1] - .05), (R2.normal(0, .08), R2.normal(0, .08), turn), 1.05 * scale, 2)
        return o
    return tree


def rubble(name, n, area, mat, size=(.05, .3), seed=5, z=None, index=0):
    """Broken stone: convex lumps lying on the ground. area(R) gives (x, y); z(x, y) the ground."""
    R = rng(seed); C, S, A = [], [], []
    for i in range(n):
        x, y = area(R); s = size[0] + (size[1] - size[0]) * R.random() ** 2.6
        C.append((x, y, (z(x, y) if z else 0) + s * .22)); S.append((s * R.uniform(.8, 1.4), s * R.uniform(.6, 1.1), s * R.uniform(.45, .8))); A.append(R.uniform(0, 6.3))
    return blocks(name, C, S, mat, rot=A, wear=size[1] * .25, bump=size[1] * .10, cuts=(4, 4, 4), seed=seed, index=index)


def joint_bed(x0, x1, y0, y1, mat, z=-.075, amp=.022, step=.06, seed=6):
    """Sand or silt lying in the joints between slabs."""
    return terrain('joints', x0, x1, y0, y1, int((x1 - x0) / step), int((y1 - y0) / step), lambda x, y: z + amp * fbm(x * 1.3, y * 1.3, octaves=4, seed=seed), mat)


def court_floor(slab, border, seed=11):
    """The 7x8 fighting floor: worn slabs exactly on the game's cells, with a carved kerb round it."""
    R = rng(seed); C, S = [], []; 
    for r in range(8):
        for c in range(7):
            y = (r - 3.5) + (.25 if r >= 4 else -.25); C.append((c - 3, y, -.06 + R.normal(0, .0018))); S.append((.984, .984, .12))
    blocks('court', C, S, slab, wear=.016, bump=.0025, cuts=(6, 6, 3), seed=seed, chip=.15)
    blocks('midway', [(c - 3, 0, -.063) for c in range(7)], [(.984, .484, .12)] * 7, border, wear=.014, bump=.003, cuts=(6, 3, 3), seed=seed + 1)
    C, S = [], []
    for sx in (-1, 1):
        for i in range(9): C.append((sx * 3.72, (i - 4) * 1.0, -.03)); S.append((.40, .985, .14))
    for sy in (-1, 1):
        for i in range(8): C.append(((i - 3.5) * .98, sy * 4.47, -.03)); S.append((.965, .40, .14))
    blocks('kerb', C, S, border, wear=.03, bump=.006, cuts=(6, 5, 3), seed=seed + 2)


def person_at(o, loc, turn, scale, index=0):
    return instance(o, loc, (0, 0, turn), scale, index)


# ------------------------------------------------------------------ output
def shoot(arena, which, height, path, samples=None, crop=None):
    s = bpy.context.scene
    if samples: s.cycles.samples = samples
    camera(arena, which, height, crop); passes(); s.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------ people
ROBES = [(.62, .54, .40), (.30, .045, .04), (.46, .30, .12), (.07, .10, .20), (.70, .63, .52), (.22, .13, .07), (.36, .10, .06), (.16, .17, .13)]

def robe(name, shift, dark=1., fringe=False):
    """Heavy woven wool. Each wearer gets a colour of their own from the object's random number."""
    k = Nodes(name); oi = k.n('ObjectInfo'); r = k.math('FRACT', k.math('ADD', k.math('MULTIPLY', oi.outputs['Random'], 7.31), shift))
    cr = k.n('ValToRGB'); cr.color_ramp.interpolation = 'CONSTANT'; k.link(r, cr.inputs[0]); e = cr.color_ramp.elements
    while len(e) < len(ROBES): e.new(.5)
    for i, c in enumerate(ROBES): e[i].position = i / len(ROBES); e[i].color = (*[x * dark for x in c], 1)
    obj = k.n('TexCoord').outputs['Object']; z = k.sep(obj)[2]
    col = k.mix(k.math('MULTIPLY', k.noise(5, 5, .6, vec=obj), .5), cr.outputs[0], (.10, .07, .05))
    band = k.math('MULTIPLY', k.ramp(k.math('PINGPONG', k.math('MULTIPLY', z, 1), .19), .172, .180), .55); col = k.mix(band, col, (.55, .40, .16))
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .08; col = k.mix(k.ramp(ao.outputs['AO'], .85, .3, 0, .75), col, (.02, .015, .012))
    fold = k.noise(9, 4, .55, vec=obj, stretch=(1, 1, .12)); n = k.bump(fold, .8, .05); n = k.bump(k.noise(170, 2, vec=obj), .25, .003, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .93, 'Specular IOR Level': .1, 'Sheen Weight': .25, 'Normal': n}))

POSES = {  # turns in degrees about the world's x (forward), y (out), z for each bone
    'rest':   {'LeftArm': (-14, 0, 0), 'LeftForeArm': (-52, 0, 18), 'RightArm': (-14, 0, 0), 'RightForeArm': (-52, 0, -18), 'Head': (6, 0, 6)},
    'speak':  {'LeftArm': (-58, 16, 0), 'LeftForeArm': (-62, 0, 0), 'RightArm': (-10, 0, 0), 'RightForeArm': (-60, 0, -20), 'Head': (-6, 0, -14), 'Spine': (4, 0, 0)},
    'lean':   {'LeftArm': (-34, 0, 0), 'LeftForeArm': (-34, 0, 10), 'RightArm': (-34, 0, 0), 'RightForeArm': (-34, 0, -10), 'Spine': (12, 0, 0), 'Head': (-4, 0, 0)},
    'think':  {'LeftArm': (-26, 0, 10), 'LeftForeArm': (-112, 0, 26), 'RightArm': (-16, 0, 0), 'RightForeArm': (-66, 0, -34), 'Head': (10, 0, 12)},
    'turn':   {'LeftArm': (-12, 0, 0), 'LeftForeArm': (-40, 0, 14), 'RightArm': (-46, -14, 0), 'RightForeArm': (-50, 0, 0), 'Spine': (3, 0, 22), 'Head': (0, 0, 24)},
}

def senators(folder):
    """Robed elders in several poses, hidden below the set, ready to be instanced. Feet at z 0, facing -Y, about 1.8 tall."""
    outer, inner = robe('mantle', 0.), robe('robe', .37, .9); out = []
    for i, (pose, bones) in enumerate(POSES.items()):
        for who in ('ibnsina', 'alfarabi', 'alghazali')[i % 3:i % 3 + 1] + ('alghazali', 'ibnsina', 'alfarabi')[i % 3:i % 3 + 1]:
            before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{folder}/ph-{who}.glb')
            new = [o for o in bpy.data.objects if o not in before]
            for o in [o for o in new if 'Icosphere' in o.name]: new.remove(o); bpy.data.objects.remove(o)
            arm = [o for o in new if o.type == 'ARMATURE'][0]
            if arm.animation_data: arm.animation_data_clear()
            for b in ('Spine', 'Head', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm'):
                if b not in bones: continue
                pb = arm.pose.bones[b]; bpy.context.view_layer.update(); w = arm.matrix_world; m = w @ pb.matrix; h = m.translation.copy()
                x, y, z = (math.radians(a) for a in bones[b]); T = Matrix.Translation(h)
                pb.matrix = w.inverted() @ (T @ Matrix.Rotation(z, 4, 'Z') @ Matrix.Rotation(y, 4, 'Y') @ Matrix.Rotation(x, 4, 'X') @ T.inverted() @ m)
            bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); parts = []
            for o in [o for o in new if o.type == 'MESH']:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); d = bpy.data.objects.new(o.name, me); bpy.context.scene.collection.objects.link(d); parts.append(d)
                m = outer if 'mantle' in o.name or 'sleeve' in o.name else inner if 'robe' in o.name else None
                if m: me.materials.clear(); me.materials.append(m)
            for o in new: bpy.data.objects.remove(o)
            p = join(parts, f'elder-{pose}-{who}'); p.location = (0, 0, -800); p.pass_index = 2; out.append(p)
    return out


def awning(name, corners, mat, sag=.45, seed=0, index=2, n=60, frill=True):
    """A sail of cloth hung from four corners (a, b, c, d round the edge), sagging under its own weight."""
    a, b, c, d = (np.array(p, float) for p in corners); u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); U, V = u[..., None], v[..., None]
    P = a * (1 - U) * (1 - V) + b * U * (1 - V) + c * U * V + d * (1 - U) * V
    s = 16 * u * (1 - u) * v * (1 - v); e = 4 * (u * (1 - u) * (1 - 4 * v * (1 - v)) + v * (1 - v) * (1 - 4 * u * (1 - u)))
    P[..., 2] -= sag * (.75 * s + .35 * e) + .05 * fbm(u * 5 + seed, v * 2.2, octaves=3, seed=seed) * (.3 + s)
    pull = (u - .5) * (4 * v * (1 - v)) * .10, (v - .5) * (4 * u * (1 - u)) * .10; P -= pull[0][..., None] * (b - a) * 1. + pull[1][..., None] * (d - a) * 1.
    i = np.arange((n - 1) * n).reshape(n - 1, n)[:, :-1].ravel()
    mesh(name, P.reshape(-1, 3), np.stack([i, i + 1, i + n + 1, i + n], -1), mat, smooth=True, index=index)


def grass_mat(name='grass'): return plain(name, (.17, .22, .07), .6)


# ------------------------------------------------------------------ more surfaces
def statue_from(src, fallback):
    """Keep the carving in the model's normal map, but turn its painted colours to weathered limestone."""
    nm = [n for n in src.node_tree.nodes if n.type == 'NORMAL_MAP']; base = [n for n in src.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0].inputs['Base Color'].links[0].from_node.image
    k = Nodes('lamassu'); uv = k.n('UVMap'); tx = k.n('TexImage', image=base); k.link(uv.outputs[0], tx.inputs[0])
    bw = k.n('RGBToBW'); k.link(tx.outputs[0], bw.inputs[0]); l = k.ramp(bw.outputs[0], .02, .55)
    obj = k.n('TexCoord').outputs['Object']
    a = k.noise(1.6, 7, .6, vec=obj); col = k.mix(a, (.40, .315, .215), (.66, .56, .41)); col = k.mix(k.math('MULTIPLY', k.math('SUBTRACT', 1, l), .72), col, (.15, .11, .075))
    st = k.ramp(k.noise(2.6, 7, .65, vec=obj, stretch=(1, 1, .3)), .52, .75, 0, .6); col = k.mix(st, col, (.17, .125, .085))
    ao = k.n('AmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .16; col = k.mix(k.ramp(ao.outputs['AO'], .85, .25, 0, .8), col, (.085, .06, .04))
    up = k.sep(k.geo.outputs['Normal'])[2]; col = k.mix(k.math('MULTIPLY', k.ramp(up, .5, .95), .45), col, (.55, .41, .26))
    n = None
    if nm:
        im = nm[0].inputs['Color'].links[0].from_node.image; t2 = k.n('TexImage', image=im); im.colorspace_settings.name = 'Non-Color'; k.link(uv.outputs[0], t2.inputs[0]); q = k.n('NormalMap'); k.link(t2.outputs[0], q.inputs['Color']); q.inputs['Strength'].default_value = 1.3; n = q.outputs[0]
    n = k.bump(l, .5, .02, n); n = k.bump(k.noise(24, 6, .7, vec=obj), .35, .01, n); n = k.bump(k.noise(5, 5, vec=obj), .3, .03, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .85, 'Specular IOR Level': .25, 'Normal': n}))


def plaster(name, light, dark, brick=True, sandy=.2):
    """Lime plaster over mud brick, rubbed through in places."""
    k = Nodes(name); p = k.sep(k.P); z = p[2]
    col = k.mix(k.ramp(k.noise(.9, 7, .62), .32, .68), dark, light); col = k.mix(k.math('MULTIPLY', k.ramp(k.noise(2.2, 7, .65, stretch=(1, 1, .12)), .5, .8), .55), col, (.30, .20, .12))
    w = k.n('CombineXYZ'); k.link(k.math('ADD', p[0], p[1]), w.inputs[0]); k.link(z, w.inputs[1]); br = k.n('TexBrick'); k.link(w.outputs[0], br.inputs[0])
    for a, v in (('Scale', 1), ('Brick Width', .36), ('Row Height', .115), ('Mortar Size', .010), ('Mortar Smooth', .5)): br.inputs[a].default_value = v
    br.inputs[1].default_value = (0, 0, 0, 1); br.inputs[2].default_value = (1, 1, 1, 1)
    clay = k.mix(br.outputs[0], (.36, .21, .115), (.52, .34, .20)); clay = k.mix(br.outputs[1], clay, (.20, .13, .08))
    bare = k.ramp(k.math('ADD', k.noise(.75, 10, .7), k.ramp(z, 1.6, .1, 0, .10)), .535, .550); col = k.mix(bare, col, clay)
    ao = k.n('AmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .4; col = k.mix(k.ramp(ao.outputs['AO'], .8, .3, 0, .5), col, (.10, .065, .04))
    lim = k.math('ADD', sandy, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(1.3, 5), .5), .8)); col = k.mix(k.ramp(k.math('SUBTRACT', z, lim), .15, -.12), col, sand_colour(k))
    n = k.bump(k.math('MULTIPLY', bare, -1), .8, .03); n = k.bump(k.math('MULTIPLY', k.math('MULTIPLY', br.outputs[1], bare), -1), .7, .02, n); n = k.bump(k.noise(2.5, 6), .35, .05, n); n = k.bump(k.noise(45, 5, .7), .3, .008, n)
    return k.finish(k.principled(**{'Base Color': col, 'Roughness': .93, 'Specular IOR Level': .2, 'Normal': n}))


Nodes.mixv = lambda k, f, a, b: k.math('ADD', a, k.math('MULTIPLY', f, b - a))


def banner(name, x0, x1, y, z0, z1, mat, seed=0, n=50):
    """A long hanging of cloth in soft upright folds."""
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); w = x1 - x0; f = .3 + .7 * v
    x = x0 + u * w + .02 * np.sin(v * 7 + seed) * v; yy = y - .05 - f * (.045 * np.sin(u * 17 + seed + v * 1.2) + .03 * fbm(u * 5, v * 1.5, octaves=3, seed=seed)); z = z1 - v * (z1 - z0) - .02 * np.sin(u * 9 + seed) * v
    i = np.arange((n - 1) * n).reshape(n - 1, n)[:, :-1].ravel()
    return mesh(name, np.stack([x, yy, z], -1).reshape(-1, 3), np.stack([i, i + n, i + n + 1, i + 1], -1), mat, smooth=True, index=2, attrs={'u': u.ravel(), 'v': v.ravel()})


def banner_mat(name, ground=(.30, .022, .022), device=(.66, .44, .13)):
    """Dyed wool with a woven gold border and the sun disc of Shamash."""
    k = Nodes(name); u, v = k.attr('u'), k.attr('v'); du = k.math('SUBTRACT', u, .5); dv = k.math('MULTIPLY', k.math('SUBTRACT', v, .30), 2.4)
    r = k.math('SQRT', k.math('ADD', k.math('MULTIPLY', du, du), k.math('MULTIPLY', dv, dv))); th = k.math('ARCTAN2', dv, du)
    ray = k.math('ADD', .17, k.math('MULTIPLY', k.math('ABSOLUTE', k.math('COSINE', k.math('MULTIPLY', th, 4))), .10)); disc = k.math('MULTIPLY', k.ramp(k.math('SUBTRACT', r, ray), .012, -.012), k.ramp(k.math('ABSOLUTE', k.math('SUBTRACT', r, .13)), .008, .02))
    e = k.math('MAXIMUM', k.math('ABSOLUTE', k.math('SUBTRACT', k.math('ABSOLUTE', du), .43)), 0); line = k.ramp(e, .028, .018); bars = k.ramp(k.math('ABSOLUTE', k.math('SUBTRACT', k.math('PINGPONG', k.math('ADD', v, .06), .08), .04)), .006, .002); bars = k.math('MULTIPLY', bars, k.ramp(v, .62, .64))
    col = k.mix(k.noise(3, 5), ground, tuple(c * .55 for c in ground)); col = k.mix(k.math('MAXIMUM', k.math('MAXIMUM', disc, line), bars), col, device); col = k.mix(k.math('MULTIPLY', k.noise(1.7, 6), .28), col, (.45, .33, .2))
    n = k.bump(k.noise(150, 2), .3, .004); return k.finish(k.principled(**{'Base Color': col, 'Roughness': .9, 'Specular IOR Level': .1, 'Sheen Weight': .3, 'Normal': n}))


def arch_ring(name, cx, y, cz, r, a0, a1, mat, size=(.42, .5, .62), axis='x', seed=0, n=None, index=0):
    """Wedge stones along an arc. axis x: the arch spans x at depth y. axis y: it spans y at x = cx."""
    n = n or max(3, int(abs(a1 - a0) * r / size[0])); out = []
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n; w = abs(a1 - a0) * r / n * .985; ca, sa = math.cos(a), math.sin(a)
        if axis == 'x': fr = np.array([[-sa, 0, ca], [0, 1, 0], [ca, 0, sa]]); p = (cx + r * ca, y, cz + r * sa)
        else: fr = np.array([[0, 1, 0], [-sa, 0, ca], [ca, 0, sa]]); p = (cx, y + r * ca, cz + r * sa)
        o = blocks(name, [(0, 0, 0)], (w, size[1], size[2]), mat, wear=.03, bump=.010, cuts=(4, 4, 4), seed=seed * 100 + i, frame=fr, index=index); o.location = p; out.append(o)
    return join(out, name)
