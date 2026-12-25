# Gives a still creature model a skeleton, skin weights and a full set of clips, from one small settings file per creature.
# Three body plans share this script: "quad" (four legs, or more: Sleipnir has eight), "biped" (two legs, two arms) and
# "float" (robed, no steps). It is free and runs offline. How to use it: blender/creatures/README.md.
#
#   pip install bpy numpy scipy pillow
#   python -I blender/rig-creature.py -- probe <still.glb> <yaw> <picture.png>          a ruled picture to read joints from
#   python -I blender/rig-creature.py -- rig <still.glb> <settings.json> <out.glb> [out.blend] [skeleton.png]
#
# tools/rig-creature.mjs wraps this: it unpacks the shipped GLB first and compresses the result, so use that.
#
# Everything is worked out in the creature's own frame: x = forward, y = its left, z = up, floor at 0, in the model's own units.
import bpy, sys, math, io, json
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from PIL import Image, ImageDraw
from scipy import ndimage, sparse
from scipy.sparse import csgraph

ARGS = sys.argv[sys.argv.index('--') + 1:]
FPS = 30
TAU = 2 * math.pi

# ------------------------------------------------------------------ small maths
def V(*a): return np.array(a, float)
def axis_rot(axis, ang):
    x, y, z = np.asarray(axis, float) / (np.linalg.norm(axis) + 1e-12); c, s = math.cos(ang), math.sin(ang); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
# pitch + lifts the nose (and swings a hanging limb forward), yaw + turns to its left, roll + leans to its left
def pitch(a): return axis_rot((0, -1, 0), a)
def yaw(a): return axis_rot((0, 0, 1), a)
def roll(a): return axis_rot((-1, 0, 0), a)
def pyr(p=0, y=0, r=0): return yaw(y) @ pitch(p) @ roll(r)
def between(a, b):   # the smallest turn that takes a onto b
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c); d = float(a @ b)
    return np.eye(3) if s < 1e-9 else axis_rot(c, math.atan2(s, d))
def quat(m): return Matrix(m.tolist()).to_quaternion()
def slerp(a, b, k): return np.array(quat(a).slerp(quat(b), k).to_matrix())
def turn_yaw(m): return math.atan2(m[1, 0], m[0, 0])
def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
def bump(t, a, b): return math.sin(math.pi * max(0., min(1., (t - a) / (b - a)))) ** 2 if a < t < b else 0.
def keys(t, *ks):    # eased interpolation through (time, value) pairs
    if t <= ks[0][0]: return ks[0][1]
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b: return x + (y - x) * ease((t - a) / (b - a))
    return ks[-1][1]
def add(*vs): return tuple(sum(c) for c in zip(*vs))
def mul(v, k): return tuple(c * k for c in v)

# ------------------------------------------------------------------ the still model
def load(src, turn, face=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('Icosphere')]
    # a model that was already rigged goes back to its bind pose, so this can be run again on its own output
    for o in meshes:
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.vertex_groups.clear()
    base = {o: o.matrix_world.copy() for o in meshes}
    if face is not None and any(o.type == 'ARMATURE' for o in bpy.context.scene.objects): turn = face   # this script's own output is already squared up
    for o in meshes: o.parent = None; o.data.transform(base[o]); o.matrix_world = Matrix()
    for o in [o for o in bpy.context.scene.objects if o not in meshes]: bpy.data.objects.remove(o)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1: bpy.ops.object.join()
    ob = meshes[0]
    # Blender's forward is -Y: x' = -y, y' = x, then the creature's own turn, then the floor and the middle of its box
    M = Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix(((0, -1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    ob.data.transform(M)
    P = coords(ob); shift = -V((P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 1].min() + P[:, 1].max()) / 2, P[:, 2].min())
    ob.data.transform(Matrix.Translation(shift)); return ob
def coords(ob):
    a = np.empty(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def triangles(ob):
    ob.data.calc_loop_triangles(); return np.array([t.vertices for t in ob.data.loop_triangles]), np.array([t.loops for t in ob.data.loop_triangles])

def picture(ob, out, bones=(), size=900):   # four ruled views, with the skeleton drawn over them
    P = coords(ob); T, TL = triangles(ob); me = ob.data; col = np.full((len(T), 3), 190.)
    try:
        nodes = [n for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE']
        node = next((n for n in nodes if any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links)), nodes[0])
        im = np.array(Image.open(io.BytesIO(node.image.packed_file.data)).convert('RGB')); H, W = im.shape[:2]
        uv = np.array([d.uv for d in me.uv_layers[0].data])[TL].mean(1)
        col = im[np.clip(((1 - uv[:, 1] % 1) * H).astype(int), 0, H - 1), np.clip((uv[:, 0] % 1 * W).astype(int), 0, W - 1)].astype(float)
    except Exception as e: print('no texture in the picture:', e)
    def view(right, up, near, name, signs):
        X, Y, D = [P @ np.array(v, float) for v in (right, up, near)]; m = .08; k = size / (max(np.ptp(X), np.ptp(Y)) + 2 * m); ox, oy = X.min() - m, Y.max() + m
        I = Image.new('RGB', (size, size), (200, 205, 215)); d = ImageDraw.Draw(I); sx, sy = (X - ox) * k, (oy - Y) * k
        A, B, E = [np.stack([X, Y, D], 1)[T[:, i]] for i in range(3)]; n = np.cross(B - A, E - A); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        sh = .57 + .68 * np.abs(n @ V(.3, .4, .86))
        for t in np.argsort(D[T].mean(1)): d.polygon([(sx[i], sy[i]) for i in T[t]], fill=tuple(int(min(255, v * sh[t] + 12)) for v in col[t]))
        for g in np.arange(-30, 31) / 10:
            c = (225, 90, 90) if abs(g * 2 - round(g * 2)) < 1e-6 else (130, 130, 150); x, y = (g - ox) * k, (oy - g) * k
            if 0 < x < size: d.line([(x, 0), (x, size)], fill=c); d.text((x + 2, 2), f'{g * signs[0]:.1f}', fill=(0, 0, 0))
            if 0 < y < size: d.line([(0, y), (size, y)], fill=c); d.text((2, y + 1), f'{g * signs[1]:.1f}', fill=(0, 0, 0))
        for n_, h, t in bones:
            q = [((p @ np.array(right, float) - ox) * k, (oy - p @ np.array(up, float)) * k) for p in (h, t)]
            d.line(q, fill=(0, 230, 255), width=3); d.ellipse([q[0][0] - 4, q[0][1] - 4, q[0][0] + 4, q[0][1] + 4], fill=(255, 0, 200))
        d.text((size // 2 - 70, size - 14), name, fill=(200, 0, 0)); return I
    V4 = [view((-1, 0, 0), (0, 0, 1), (0, 1, 0), 'FROM ITS LEFT: x forward, y up', (-1, 1)), view((1, 0, 0), (0, 0, 1), (0, -1, 0), 'FROM ITS RIGHT: x forward, y up', (1, 1)),
          view((0, 1, 0), (0, 0, 1), (1, 0, 0), 'FRONT: x left, y up', (1, 1)), view((0, 1, 0), (-1, 0, 0), (0, 0, 1), 'TOP: x left, forward is down', (1, -1))]
    O = Image.new('RGB', (2 * size, 2 * size)); [O.paste(v, ((i % 2) * size, (i // 2) * size)) for i, v in enumerate(V4)]; O.save(out)

def solid(P, T, h):   # voxels of the body: its surface, then everything the surface closes in
    lo = P.min(0) - 2 * h; dims = np.ceil((P.max(0) + 2 * h - lo) / h).astype(int) + 1; grid = np.zeros(dims, bool)
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.maximum(1, np.ceil(np.maximum(np.linalg.norm(B - A, axis=1), np.maximum(np.linalg.norm(C - A, axis=1), np.linalg.norm(C - B, axis=1))) / (h * .5))).astype(int)
    for k in np.unique(n):
        i = np.where(n == k)[0]; a, b = [g.ravel() for g in np.meshgrid(np.arange(k + 1), np.arange(k + 1))]; ok = a + b <= k; u, v = a[ok] / k, b[ok] / k
        pts = A[i][:, None] * (1 - u - v)[None, :, None] + B[i][:, None] * u[None, :, None] + C[i][:, None] * v[None, :, None]
        q = ((pts.reshape(-1, 3) - lo) / h).round().astype(int); grid[q[:, 0], q[:, 1], q[:, 2]] = True
    return ndimage.binary_fill_holes(grid), lo
if ARGS[0] == 'probe':   # the picture, and the middle of every separate limb at each height (forward, left, width of the slice)
    ob_ = load(ARGS[1], float(ARGS[2])); P_ = coords(ob_); picture(ob_, ARGS[3]); h_ = float(np.ptp(P_, 0).max()) / 130; g_, lo_ = solid(P_, triangles(ob_)[0], h_)
    for z_ in np.arange(.03, .62, .06) * np.ptp(P_[:, 2]):
        lab, n_ = ndimage.label(g_[:, :, int(round((z_ - lo_[2]) / h_))]); parts = [(lo_[0] + h_ * a, lo_[1] + h_ * b, h_ * math.sqrt((lab == i + 1).sum())) for i, (a, b) in enumerate(ndimage.center_of_mass(lab > 0, lab, range(1, n_ + 1)))]
        print(f'SLICE up {z_:.2f}:', '  '.join(f'({a:.2f}, {b:.2f}, w {w:.2f})' for a, b, w in sorted(parts, key=lambda q: -q[0]) if w > 2 * h_))
    print('PROBE forward, left, up:', P_.min(0).round(3), 'to', P_.max(0).round(3)); sys.exit(0)

# ------------------------------------------------------------------ the skeleton
SRC, SET, OUT = ARGS[1], json.load(open(ARGS[2])), ARGS[3]
PLAN, STYLE = SET['plan'], SET.get('style', {})
def style(k, d): return STYLE.get(k, d)
OB = load(SRC, SET.get('yaw', 0), SET.get('face', 0)); OB.name = OB.data.name = SET['name']
REST = coords(OB)
if SET.get('sculpt'):   # small corrections to the still shape before it is rigged: skin within `radius` of a point is eased along `push`
    for r_ in SET['sculpt']: k_ = np.clip(1 - np.linalg.norm((REST - V(*r_['at'])) / V(*(r_['radius'] if isinstance(r_['radius'], list) else [r_['radius']] * 3)), axis=1), 0, 1); REST = REST + (k_ * k_ * (3 - 2 * k_))[:, None] * V(*r_['push'])
    OB.data.vertices.foreach_set('co', REST.ravel()); OB.data.update()
class Bone:
    def __init__(s, name, parent, head, tail): s.name, s.parent, s.head, s.tail = name, parent, V(*head), V(*tail)
BONES, ORDER = {}, []
def bone(name, parent, head, tail): BONES[name] = Bone(name, parent, head, tail); ORDER.append(name); return name
def chain(prefix, parent, pts):
    names = []
    for i, (a, b) in enumerate(zip(pts, pts[1:])): parent = bone(f'{prefix}_{i + 1:02d}', parent, a, b); names.append(parent)
    return names
spine_pts = SET['spine']; bone('root', None, spine_pts[0], add(spine_pts[0], (0, 0, .12)))
SPINE = chain('spine', 'root', spine_pts); CHEST = SPINE[-1]
NECK = chain('neck', CHEST, SET['neck']); bone('head', NECK[-1], SET['neck'][-1], SET['head'])
if 'jaw' in SET: bone('jaw', 'head', *SET['jaw'])
LEGS, ARMS = {}, {}
for k, pts in SET.get('legs', {}).items():       # hip, knee, hock, paw, pad for a beast; hip, knee, ankle, ball for a giant
    LEGS[k] = chain(k, CHEST if k.startswith('front') else 'root', pts)
for k, pts in SET.get('arms', {}).items():       # shoulder, elbow, wrist, fingertips
    ARMS[k] = chain(k, bone(k + '_collar', CHEST, *SET['collars'][k]) if k in SET.get('collars', {}) else CHEST, pts)   # a collar bone, where given, takes part of a raised arm
CHAINS = {}                                      # tails, hair, capes and hems: each segment trails the one before it
for k, c in SET.get('chains', {}).items(): CHAINS[k] = (chain(k, c.get('parent', 'root'), c['points']), c)
for k, c in SET.get('props', {}).items(): bone(k, c['parent'], *c['points'])  # a rigid thing held or worn: a sword
import os; _special = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rig_plans_special.py'); exec(compile(open(_special).read(), _special, 'exec'))   # insects, serpents and wings: extra bones, weights and plans, sharing everything above
def hop_file(stage): p_ = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rig-hop.py'); globals()['HOP_STAGE'] = stage; exec(compile(open(p_).read(), p_, 'exec'), globals())   # one leg, one arm

# ------------------------------------------------------------------ skin weights: distance measured through the inside of the body
def in_region(P, r):
    ok = np.ones(len(P), bool)
    for a, lim in enumerate(r.get('box', [])):
        if lim is None: continue
        if lim[0] is not None: ok &= P[:, a] >= lim[0]
        if lim[1] is not None: ok &= P[:, a] <= lim[1]
    for p, n in r.get('planes', []): ok &= (P - V(*p)) @ V(*n) >= 0     # the side the arrow points to
    if 'near' in r: a, b, rad = V(*r['near'][0]), V(*r['near'][1]), r['near'][2]; t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); ok &= np.linalg.norm(P - (a + t[:, None] * (b - a)), axis=1) < rad
    if 'part' in r: ok &= part_of(P) == r['part']   # a patch of skin named under "parts" (rig-hop.py)
    return ~ok if r.get('outside') else ok
def skin():
    T, _ = triangles(OB); keyed = np.round(REST, 5); uniq, inv = np.unique(keyed, axis=0, return_inverse=True); inv = inv.ravel()   # texture seams split vertices; twins must share weights
    P = uniq; Tq = inv[T]; h = float((P.max(0) - P.min(0)).max()) / style('voxels', 130); grid, lo = solid(P, Tq, h)
    idx = -np.ones(grid.shape, int); cells = np.argwhere(grid); idx[tuple(cells.T)] = np.arange(len(cells)); rows, cols, val = [], [], []
    for d in [(1,0,0),(0,1,0),(0,0,1),(1,1,0),(1,-1,0),(1,0,1),(1,0,-1),(0,1,1),(0,1,-1),(1,1,1),(1,1,-1),(1,-1,1),(1,-1,-1)]:
        q = cells + d; ok = ((q >= 0) & (q < grid.shape)).all(1); j = np.full(len(cells), -1); j[ok] = idx[tuple(q[ok].T)]; m = j >= 0
        rows.append(np.where(m)[0]); cols.append(j[m]); val.append(np.full(m.sum(), h * math.sqrt(sum(c * c for c in d))))
    G = sparse.coo_matrix((np.concatenate(val), (np.concatenate(rows), np.concatenate(cols))), shape=(len(cells),) * 2).tocsr()
    at = idx[tuple(((P - lo) / h).round().astype(int).T)]
    names = [n for n in ORDER if n != 'root']; D = np.full((len(P), len(names)), 9.); centres = cells * h + lo
    for k, n in enumerate(names):
        a, b = BONES[n].head, BONES[n].tail; line = a + np.linspace(0.02, .98, max(2, int(np.linalg.norm(b - a) / h) + 1))[:, None] * (b - a); seeds = set()
        for p in line: d = np.linalg.norm(centres - p, axis=1); i = int(d.argmin()); seeds.add(i) if d[i] < 6 * h else None
        if not seeds: print('WARNING bone outside the body:', n); continue
        dist = csgraph.dijkstra(G, directed=False, indices=sorted(seeds), min_only=True); line_d = np.linalg.norm(P - (a + np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a)), axis=1)
        dist = dist[at]; near = np.isfinite(dist); D[near, k] = np.maximum(dist[near], line_d[near])   # the straight line where it is inside the body, the way round where it isn't
        # a shell floating free of the body (a buckle, a tuft) can't be reached through it: it goes by straight distance
        D[~near, k] = line_d[~near] + .02
    allow = np.ones_like(D, bool); pin = np.full(len(P), -1)
    for r in SET.get('regions', []):
        where = in_region(P, r); hit = np.array([any(n == b or n.startswith(b + '_') for b in r['bones']) for n in names])
        if r.get('not'): allow[np.ix_(where, hit)] = False
        else: allow[np.ix_(where, ~hit)] = False
        if r.get('rigid'): pin[where] = names.index(r['bones'][0])
    D[~allow] = 9.; W = 1 / (D + style('soft', .02)) ** style('sharp', 5); W[~allow] = 0
    keep = np.argsort(-W, 1)[:, :4]; M = np.zeros_like(W); np.put_along_axis(M, keep, np.take_along_axis(W, keep, 1), 1); M[M.sum(1) == 0, 0] = 1e-9; lost = np.where(W.sum(1) == 0)[0]; W = M / M.sum(1, keepdims=True)
    if len(lost): print('WARNING', len(lost), 'points that every bone is kept away from, near', P[lost].mean(0).round(2)); W[lost] = 0; W[lost, np.where(allow[lost], np.minimum(D[lost], 8), D[lost]).argmin(1)] = 1
    one = pin >= 0; W[one] = 0; W[one, pin[one]] = 1; fixed = W[one].copy()
    e = np.concatenate([Tq[:, [0, 1]], Tq[:, [1, 2]], Tq[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); N = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P),) * 2).tocsr(); N.data[:] = 1
    N = sparse.diags(1 / np.maximum(1, np.asarray(N.sum(1)).ravel())) @ N
    for r in SET.get('skirts', []):   # a kilt or loincloth: from the belt down it goes over to the thighs, each side to its own leg
        q = in_region(P, r); sm = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1)); z = P[q, 2]; k = sm((r['top'] - z) / (r['top'] - r['full'])); side = sm((P[q, 1] + r['half']) / (2 * r['half'])); w = np.zeros((int(q.sum()), len(names)))
        w[:, names.index(r.get('hip', 'spine_01'))] = 1 - k; w[:, names.index('leg_L_01')] = k * side; w[:, names.index('leg_R_01')] = k * (1 - side); a = sm((r['top'] - z) / .06)[:, None]; W[q] = W[q] * (1 - a) + w * a; one = one | q; fixed = W[one].copy()
    for _ in range(style('smooth', 8)): W = .5 * W + .5 * (N @ W); W[one] = fixed
    keep = np.argsort(-W, 1)[:, :4]; M = np.zeros_like(W); np.put_along_axis(M, keep, np.take_along_axis(W, keep, 1), 1); M[M < .01] = 0; W = M / M.sum(1, keepdims=True)
    return names, inv, Tq, P, W, N
if PLAN == 'hop': hop_file(1)
NAMES, TWIN, FACES, UNIQ, UWEIGHT, NEXT = (hop_skin if PLAN == 'hop' else special_skin if PLAN in SPECIAL else skin)()
MAIN = np.array(NAMES)[UWEIGHT.argmax(1)]

# ------------------------------------------------------------------ posing: a turn for each bone, and feet that go where they are told
class Leg:   # bones hip-knee-hock-paw-pad (a beast) or hip-knee-ankle-ball (a giant); the last bone is the foot itself
    def __init__(s, name, bones):
        s.name, s.bones = name, bones; s.front = name.startswith('front'); s.J = [BONES[b].head for b in bones] + [BONES[bones[-1]].tail]
        s.pad = s.J[-1].copy(); own = UNIQ[MAIN == bones[-1]]; s.floor = float(own[:, 2].min()) if len(own) else 0.
        s.toe = math.radians(SET.get('toe', {}).get(name, 0)); s.seg = [yaw(s.toe) @ (b - a) for a, b in zip(s.J[:-2], s.J[1:-1])]
        s.sign = [1, -1] if s.front else [-1, 1]   # which way each joint folds: a stifle points forward and a hock back, an elbow back and a wrist forward
        s.rest = []
        for i in range(len(s.seg) - 1):
            a, b = s.seg[i], s.seg[i + 1]; ang = math.atan2(-b[2], b[0]) - math.atan2(-a[2], a[0]); s.rest.append(-s.sign[i] * ang)   # how far it is folded as sculpted
        s.gain = [1., style('wrist_gain', .2) if s.front else style('hock_gain', .9)][:len(s.rest)]   # a wrist stays straight under weight
        hip = s.J[0]; w = SET.get('stance', {}).get(name, {}); k = w.get('k', style('stance', .7))
        neutral = V(hip[0] + w.get('forward', style('front_reach', .02) if s.front else style('hind_reach', -.04)), hip[1] * style('splay', 1.) + w.get('left', 0), 0)
        if 'at' in w: neutral = V(*w['at'], 0)
        s.home = neutral.copy(); s.stand = s.pad * (1 - k) + neutral * k; s.stand[2] = s.home[2] = s.pad[2] - s.floor
    def reach(s): return sum(np.linalg.norm(v) for v in s.seg) * .992
    def bent(s, f, fold):   # the leg's segments with every joint folded by f (and the wrist or hock by a little more)
        out, turn, turns = [s.seg[0]], 0., [0.]
        for i in range(len(s.rest)):
            a = max(math.radians(4), min(2.5, s.rest[i] + f * (s.gain[i] + max(0., 1 - s.gain[i]) * min(1., max(0., f - .6))) + (fold if i == 1 else 0))); turn += s.sign[i] * (a - s.rest[i]); out.append(pitch(turn) @ s.seg[i + 1]); turns.append(turn)
        return out, turns
    def solve(s, hip, pad, foot, heading, fold):
        ankle = pad + foot @ (s.J[-2] - s.pad); t = ankle - hip; d = np.linalg.norm(t); lo, hi = -2.5, 2.5
        for _ in range(26):
            m = (lo + hi) / 2
            if np.linalg.norm(sum(s.bent(m, fold)[0])) > d: lo = m
            else: hi = m
        segs, turns = s.bent(hi, fold); H = yaw(heading); whole = H @ sum(segs); R = between(whole, t)
        return [R @ H @ pitch(a) @ yaw(s.toe) for a in turns] + [foot], abs(np.linalg.norm(whole) - d)
LEG = {k: Leg(k, b) for k, b in LEGS.items()}
FRONT, HIND = [k for k in LEG if k.startswith('front')], [k for k in LEG if not k.startswith('front')]

class Pose:   # what a clip asks for at one moment; everything is an offset from standing
    def __init__(s): s.move, s.body, s.spine, s.neck, s.head, s.jaw, s.feet, s.arms, s.chains, s.steady = (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0), 0., {}, {}, {}, 0.
    def foot(s, k, d=(0, 0, 0), pitch=0, fold=0, free=0, at=None): s.feet[k] = dict(d=d, pitch=pitch, fold=fold, free=free, at=at); return s
GAZE = SET.get('gaze', {})   # turns that bring a head sculpted looking aside round to the front, shared along the spine and neck
def solve(ps, drop=0., raw=False):
    L = {n: np.eye(3) for n in ORDER}
    L['root'] = pyr(*ps.body)
    for n in SPINE[1:] if len(SPINE) > 1 else SPINE: L[n] = pyr(*mul(ps.spine, 1 / max(1, len(SPINE) - 1)))
    lean = (ps.body[0] + ps.spine[0], ps.body[1] + ps.spine[1], ps.body[2] + ps.spine[2]); nk = add(ps.neck, mul(lean, -ps.steady * .5)); hd = add(ps.head, mul(lean, -ps.steady * .5))
    for n in NECK: L[n] = pyr(*mul(nk, 1 / len(NECK)))
    L['head'] = pyr(*hd)
    for n, a in GAZE.items(): L[n] = L[n] @ pyr(*(math.radians(c) for c in a))
    if 'jaw' in BONES: L['jaw'] = pitch(-ps.jaw)
    for k, turns in ps.arms.items():
        for n, a in zip(ARMS[k], turns): L[n] = pyr(*a) if len(a) == 3 else L[n]
    for k, fn in ps.chains.items():
        for i, n in enumerate(CHAINS[k][0]): L[n] = pyr(*fn(i, len(CHAINS[k][0])))
    for n, a in getattr(ps, 'extra', {}).items(): L[n] = L[n] @ (a if isinstance(a, np.ndarray) else pyr(*a))
    if style('true_gaze', 0):   # with a large gaze: every nod and turn is about the creature's own axes, not about those of the part already turned aside
        s_ = 0.
        for n in SPINE + NECK + ['head']:
            g = sum(math.radians(a[1]) for a in [GAZE.get(n, (0, 0, 0))]); Q = pyr(*(math.radians(c) for c in GAZE.get(n, (0, 0, 0)))); L[n] = yaw(-s_) @ L[n] @ Q.T @ yaw(s_) @ Q; s_ += g
    for n, a in SET.get('rest_pose', {}).items(): L[n] = L[n] @ pyr(*(math.radians(c) for c in a))   # a standing correction to any bone: a tail let down, a jaw closed
    for n, a in getattr(ps, 'bones', {}).items(): L[n] = pyr(*a) @ L[n]   # turns a clip asks of single bones
    G, pos, need, miss = {}, {}, 0., 0.
    for n in ORDER:
        b = BONES[n]
        if n in ARMROOT and ARMROOT[n] in getattr(ps, 'hands', {}): place_hand(ps, ARMROOT[n], G, pos)   # rig-people.py
        if b.parent is None: G[n] = L[n]; pos[n] = b.head + V(*ps.move) - V(0, 0, drop)
        elif n not in G: G[n] = G[b.parent] @ L[n]; pos[n] = pos[b.parent] + G[b.parent] @ (b.head - BONES[b.parent].head)
        if n in HANGS: G[n] = slerp(G[n], yaw(turn_yaw(G['root'])) @ L[n], HANGS[n] * (1 - getattr(ps, 'rest', 0.)))   # a loose strip hangs straight down whatever the limb does
        if n in LEGROOT:
            leg = LEG[LEGROOT[n]]; f = ps.feet.get(leg.name) or dict(d=(0, 0, 0), pitch=0, fold=0, free=0, at=None); home = leg.home if f['at'] == 'home' else leg.stand
            up = G[b.parent]; ground = home + V(*f['d']); carried = pos[n] + up @ (home + V(*f.get('dc', f['d'])) - b.head); pad = ground * (1 - f['free']) + carried * f['free']
            twist = turn_yaw(up); foot = yaw(twist * f['free']) @ pitch(f['pitch']) @ yaw(leg.toe)
            if f['free'] > 0: foot = slerp(foot, up @ pitch(f['pitch']) @ yaw(leg.toe), f['free'])
            if f.get('yaw'): foot = yaw(f['yaw']) @ foot   # a foot that turns as it steps round
            ankle = pad + foot @ (leg.J[-2] - leg.pad); gap = np.linalg.norm(ankle - pos[n]) - leg.reach()
            if gap > 0 and f['free'] < .3:   # how far the body must sink for this foot to stay put
                dx = np.linalg.norm((ankle - pos[n])[:2]); r = leg.reach(); need = max(need, (1 - f['free'] / .3) * ((pos[n][2] - ankle[2]) - math.sqrt(max(1e-6, r * r - min(dx, r * .98) ** 2))))
            turns, m = leg.solve(pos[n], pad, foot, twist * .6, f['fold'])
            if f['free'] > 0 and 'dc' in f:   # a body lying down: the knee folds the way the body faces, not the way the ground does
                B = slerp(np.eye(3), up, f['free']); turns, m = leg.solve(V(0, 0, 0), B.T @ (pad - pos[n]), B.T @ foot, twist * .6 * (1 - f['free']), f['fold']); turns = [B @ q for q in turns]
            miss = max(miss, m if f['free'] < .02 and f['d'][2] < .01 * S_ else 0)
            for q, (bn, g) in enumerate(zip(leg.bones, turns)):
                G[bn] = g
                if q: pos[bn] = pos[leg.bones[q - 1]] + G[leg.bones[q - 1]] @ (BONES[bn].head - BONES[leg.bones[q - 1]].head)
    if raw: return G, pos, need
    return G, pos, miss
LEGROOT = {b[0]: k for k, b in LEGS.items()}
HANGS = {b[0]: c['hang'] for b, c in CHAINS.values() if c.get('hang')}
ARMROOT = {(k + '_collar' if k in SET.get('collars', {}) else b[0]): k for k, b in ARMS.items()}

# ------------------------------------------------------------------ the clips
def wave(t, amp, turns=1, lag=.9, up=0, lift=0):   # a swish that travels down a tail, hair or hem: (sideways, up and down, how far it is raised)
    return lambda i, n: (lift / n + up * (.5 + i / n) * math.sin(TAU * turns * t - i * lag + 1), amp * (.5 + i / n) * math.sin(TAU * turns * t - i * lag), 0)
def tails(ps, t, amp=1, turns=1, lift=0):
    for k, (b, c) in CHAINS.items(): ps.chains[k] = wave(t, c.get('swing', .16) * amp, max(1, round(turns)) if c.get('whole') else turns, c.get('lag', .9), c.get('up', .05) * amp, c.get('lift', 1.) * lift)
    return ps
S_ = float(np.ptp(REST[:, 2]))   # the creature's height: distances below are in heights, so one set of clips fits every size

def step_cycle(ps, t, phase, stride, duty, lift, fold, toe):
    for k, leg in LEG.items():
        p = (t + phase[k]) % 1.
        if p < duty:   # on the ground: straight back at one speed, the heel peeling up at the end
            q = p / duty; ps.foot(k, (stride * (.5 - q), 0, 0), -toe * ease((q - .72) / .28), 0, 0, 'home')
        else:          # through the air: quick forward, highest in the middle, set down flat
            q = (p - duty) / (1 - duty); x = -.5 + ease(q) * 1.0; u = math.sin(math.pi * q) ** .9
            ps.foot(k, (stride * x, 0, lift * u), -toe * (1 - ease(q / .5)) + toe * .25 * math.sin(math.pi * max(0, (q - .5) / .5)), fold * math.sin(math.pi * min(1, q * 1.15)) ** 1.0 if q < .87 else 0, 0, 'home')
    return ps

# --- four legs or more
class Quad:
    LOOPS = {'idle', 'walk'}
    def phases(s):
        order = {k: i for i, k in enumerate([k for k in LEG if '_L' in k])}; g = style('gait', 'walk')
        if g == 'wave':     # many legs: the step runs forward along each side, so neighbours never cross
            left = sorted([k for k in LEG if '_L' in k], key=lambda k: LEG[k].home[0]); n = len(left); ph = {}
            for i, k in enumerate(left): ph[k] = -i * style('wave_lag', .22); ph[k.replace('_L', '_R')] = ph[k] + .5
            return {k: v % 1 for k, v in ph.items()}
        off = {'walk': (0, .25, .5, .75), 'trot': (0, .46, .5, .96)}[g]   # left hind, left fore, right hind, right fore
        return {'hind_leg_L': -off[0] % 1, 'front_leg_L': -off[1] % 1, 'hind_leg_R': -off[2] % 1, 'front_leg_R': -off[3] % 1}
    def idle(s, t):
        p = Pose(); w = TAU * t; br = math.sin(2 * w); sway = math.sin(w)
        p.move = (0, .008 * S_ * sway, -.006 * S_ + .005 * S_ * br); p.spine = (.018 * br, .02 * sway, 0); p.body = (0, 0, .012 * sway)
        p.neck = (.03 * math.sin(2 * w - .7), .10 * math.sin(w + .6), 0); p.head = (.03 * math.sin(2 * w - 1.2), .10 * math.sin(w + .3), .03 * math.sin(w)); p.jaw = .06 + .05 * br
        return tails(p, t, 1, 2)
    def walk(s, t):
        p = Pose(); w = TAU * t; st = style('stride', .36) * S_; ph = s.phases(); a = style('walk_sway', 1.)
        step_cycle(p, t, ph, st, style('duty', .6), style('lift', .09) * S_, style('fold', .5), style('toe_off', .5))
        lead = TAU * (t + ph[HIND[0]]); fore = TAU * (t + ph[FRONT[0]])
        p.move = (0, .012 * S_ * a * math.sin(lead), -style('walk_low', .015) * S_ + style('bob', .010) * S_ * math.cos(2 * lead - .6)); p.body = (.02 * a * math.sin(2 * lead), .05 * a * math.cos(lead), .035 * a * math.sin(lead))
        p.spine = (.02 * math.sin(2 * fore), -.08 * a * math.cos(lead), -.03 * a * math.sin(fore)); p.steady = .8
        p.neck = (style('walk_neck', -.05) + .04 * math.sin(2 * fore + .6), 0, 0); p.head = (.03 * math.sin(2 * fore), 0, 0); p.jaw = .08
        return tails(p, t, 1.1, 1, .12)
    def watch(s, t):    # looks one way, then the other, the weight going with it
        p = Pose(); y = keys(t, (0, 0), (.18, 1), (.4, 1), (.6, -1), (.82, -1), (1, 0)); p.neck = (.06 * abs(y), .28 * y, 0); p.head = (0, .26 * y, -.06 * y)
        p.spine = (0, .07 * y, 0); p.move = (0, .012 * S_ * y, -.008 * S_ * abs(y)); return tails(p, t, 1.1, 2)
    def taunt(s, t):    # crouches, then throws the head up and roars
        p = Pose(); c = keys(t, (0, 0), (.2, 1), (.34, 0), (1, 0)); r = keys(t, (0, 0), (.2, 0), (.38, 1), (.74, 1), (1, 0)); sh = math.sin(TAU * 5 * t) * r
        p.move = (-.02 * S_ * c + .03 * S_ * r, 0, -.06 * S_ * c); p.body = (-.05 * c + .05 * r, 0, 0); p.spine = (-.06 * c + .10 * r, 0, 0)
        up = style('roar', .5); p.neck = (-.2 * c + up * .6 * r, .05 * sh, 0); p.head = (-.1 * c + up * .5 * r, .05 * sh, .04 * sh); p.jaw = style('gape', .5) * r
        return tails(p, t, 1 + r, 2, .3 * r)
    def display(s, t):  # one forepaw lifted high and held, then set down
        p = Pose(); r = keys(t, (0, 0), (.25, 1), (.62, 1), (.85, 0), (1, 0)); k = FRONT[1]
        p.move = (-.03 * S_ * r, .03 * S_ * r, -.01 * S_ * r); p.body = (.06 * r, 0, .03 * r); p.spine = (.10 * r, .06 * r, 0); p.neck = (.12 * r, -.05 * r, 0); p.head = (.05 * r, 0, 0)
        p.foot(k, (.06 * S_ * r, .01 * S_ * r, .22 * S_ * r), -.5 * r, .5 * r); return tails(p, t, 1.2, 2, .3 * r)
    def salute(s, t):   # a low bow, forelegs stretched out in front
        p = Pose(); r = keys(t, (0, 0), (.36, 1), (.62, 1), (1, 0)); d = style('bow', 1.)
        p.body = (-.20 * r * d, 0, 0); p.spine = (-.10 * r * d, 0, 0); p.move = (-.05 * S_ * r, 0, -.03 * S_ * r); p.neck = (.10 * r, 0, 0); p.head = (-.12 * r, 0, 0)
        for k in FRONT: p.foot(k, (.07 * S_ * r * d, 0, .02 * S_ * bump(t, 0, .36) + .02 * S_ * bump(t, .62, 1)))
        return tails(p, t, 1, 1, .4 * r)
    def bite(s, t, side=0):   # rocks back, then drives the head in and snaps
        p = Pose(); b = keys(t, (0, 0), (.2, 1), (.34, 0), (1, 0)); g = keys(t, (0, 0), (.2, 0), (.35, 1), (.52, .95), (1, 0)); d = style('lunge', 1.)
        p.move = ((-.07 * b + .13 * g) * S_ * d, 0, (-.05 * b - .02 * g) * S_); p.body = (.05 * b - .06 * g, side * (.10 * g - .06 * b), 0); p.spine = (.06 * b - .08 * g, side * (.12 * g - .08 * b), 0)
        dip = style('strike', -.35); p.neck = (.26 * b + dip * .7 * g, side * (.2 * g - .2 * b), 0); p.head = (.12 * b + dip * .2 * g, side * .1 * g, side * -.15 * g)
        p.jaw = style('gape', .5) * keys(t, (0, 0), (.24, 1), (.33, 1), (.38, -.1), (.55, 0), (1, 0))
        k = FRONT[0 if side >= 0 else 1]; p.foot(k, (.11 * S_ * g * d, 0, .07 * S_ * bump(t, .16, .36) + .03 * S_ * bump(t, .55, .9)), 0, .5 * bump(t, .16, .36)); return tails(p, t, 1.3, 1.5, .3 * g)
    def swipe(s, t, side):    # one forepaw drawn up and back, then raked across and down
        p = Pose(); k = FRONT[1] if side < 0 else FRONT[0]; u = keys(t, (0, 0), (.22, 1), (.38, 0), (1, 0)); g = keys(t, (0, 0), (.22, 0), (.38, 1), (.55, .9), (.85, 0), (1, 0)); air = keys(t, (0, 0), (.14, 1), (.6, 1), (.85, 0), (1, 0))
        p.move = ((-.05 * u + .07 * g) * S_, -side * .03 * S_ * air, -.02 * S_ * air); p.body = (.08 * u - .02 * g, side * (.12 * u - .12 * g), side * -.05 * air); p.spine = (.10 * u - .04 * g, side * (.14 * u - .16 * g), 0)
        p.neck = (.08 * u - .1 * g, side * -.1 * u, 0); p.head = (-.05 * g, 0, 0); p.jaw = style('gape', .5) * .7 * max(u, g)
        p.foot(k, ((-.02 * u + .30 * g) * S_, side * (.09 * u - .10 * g) * S_, (.30 * u + .13 * g) * S_), -.5 * u + .35 * g, .55 * u, .25 * air); p.steady = .5; return tails(p, t, 1.4, 1.5, .3 * air)
    def rake(s, t): return s.swipe(t, -1)
    def hook(s, t): return s.swipe(t, 1)
    def rear(s, t, tall, hold=(.24, .30), land=.40, kick=0):   # up on the hind legs with the forelegs gathered, then down hard
        a, b = hold; p = Pose(); c = keys(t, (0, 0), (a * .4, 1), (a * .9, 0), (1, 0)); r = keys(t, (0, 0), (a * .4, 0), (a, 1), (b, 1), (land, 0), (1, 0)); sl = bump(t, land - .03, land + .3)
        p.move = ((-.03 * r + .05 * sl) * S_, 0, (-.05 * c + style('rear_lift', .02) * r - .06 * sl) * S_); p.body = (-.04 * c + tall * r - .05 * sl, 0, 0); p.spine = (.35 * tall * r - .06 * sl, 0, 0); p.steady = .55
        p.neck = (-.08 * c - .15 * sl, 0, 0); p.head = (-.08 * sl, 0, 0); p.jaw = style('gape', .5) * r
        for i, k in enumerate(FRONT):
            pw = kick * math.sin(TAU * 3 * t + i * math.pi) * r; p.foot(k, ((-.02 + .10 * pw) * S_ * r, 0, (.12 + .07 * pw) * S_ * r), -.6 * r, .45 * r, ease(r * 1.6))
        return tails(p, t, 1.3, 1.5, .3 * r)
    def slam(s, t): return s.rear(t, style('rear', .30))
    def hoofs(s, t): return s.rear(t, style('rear', .34), (.2, .32), .44, 1)
    def butt(s, t): return s.bite(t, -1)
    def cast_rear(s, t): return s.rear(t, style('rear', .30) * 1.35, (.26, .46), .58, style('paw', .6))
    def howl(s, t):     # gathers, then the whole throat goes up
        p = Pose(); c = keys(t, (0, 0), (.16, 1), (.34, 0), (1, 0)); r = keys(t, (0, 0), (.16, 0), (.38, 1), (.74, 1), (1, 0)); up = style('howl', 1.)
        p.move = (-.03 * S_ * r, 0, -.05 * S_ * c); p.body = (-.04 * c + .10 * r, 0, 0); p.spine = (-.06 * c + .16 * r, 0, 0); p.neck = (-.25 * c + .42 * up * r, 0, 0); p.head = (-.15 * c + .42 * up * r, 0, .03 * math.sin(TAU * 4 * t) * r); p.jaw = style('gape', .5) * .8 * r
        return tails(p, t, 1, 1, .3 * r)
    def stamp(s, t):    # draws itself up, one forepaw raised, and brings it down in front as the head comes level
        p = Pose(); r = keys(t, (0, 0), (.32, 1), (.42, 1), (.52, 0), (1, 0)); g = keys(t, (0, 0), (.42, 0), (.54, 1), (.74, .9), (1, 0)); k = FRONT[1]
        p.move = ((-.05 * r + .06 * g) * S_, .02 * S_ * r, (.0 * r - .035 * g) * S_); p.body = (.12 * r - .04 * g, 0, .03 * r); p.spine = (.14 * r - .06 * g, 0, 0); p.neck = (.16 * r - .10 * g, 0, 0); p.head = (.08 * r - .10 * g, 0, 0)
        lift = keys(t, (0, 0), (.32, 1), (.42, 1), (.52, 0), (1, 0)); fw = keys(t, (0, 0), (.32, .5), (.52, 1), (.78, 1), (1, 0)); p.foot(k, (.10 * S_ * fw, 0, (.30 * lift + .03 * bump(t, .78, 1)) * S_), -.45 * lift, .5 * lift, .2 * lift); return tails(p, t, 1.3, 1.5, .5 * r)
    def flinch(s, t, side=0):
        p = Pose(); k = keys(t, (0, 0), (.25, 1), (1, 0)); p.move = (-.05 * S_ * k, -side * .02 * S_ * k, -.03 * S_ * k); p.spine = (.05 * k, side * .10 * k, 0); p.body = (.02 * k, 0, side * .04 * k)
        p.neck = (.16 * k, side * .18 * k, 0); p.head = (.10 * k, side * .15 * k, side * -.12 * k); p.jaw = .3 * k; return tails(p, t, 1.2, 1, .2 * k)
    def hit(s, t): return s.flinch(t, .4)
    def hit2(s, t): return s.flinch(t, -1.6)
    def death(s, t):    # the forelegs go, then the whole weight settles and leans over
        p = Pose(); a = keys(t, (0, 0), (.4, 1), (1, 1)); b = keys(t, (0, 0), (.25, 0), (.75, 1), (1, 1)); e = keys(t, (0, 0), (.4, 0), (.85, 1), (1, 1)); low = style('fall', .22)
        p.move = (.02 * S_ * a, -.05 * S_ * e, -(low * .45 * a + low * .55 * b) * S_); p.body = (-.14 * a + .12 * b, 0, -style('fall_roll', .20) * e); p.spine = (-.08 * a, .10 * e, -.05 * e)
        dip = style('fall_neck', .55); p.neck = (-dip * .8 * a, .15 * e, 0); p.head = (-dip * .2 * a, .1 * e, -.15 * e); p.jaw = .15 * e
        for k in FRONT: p.foot(k, (.10 * S_ * a, (.05 if '_L' in k else -.05) * S_ * a, 0))
        for k in HIND: p.foot(k, (.05 * S_ * b, (.05 if '_L' in k else -.05) * S_ * b, 0))
        return tails(p, t, 1 - e, 1, -.2 * e)
    CLIPS = {'idle': ('idle', 4.), 'walk': ('walk', .8), 'watch': ('watch', 2.7), 'taunt': ('taunt', 1.7), 'display': ('display', 2.4), 'salute': ('salute', 1.9), 'attack': ('bite', .9), 'attack2': ('rake', 1.),
             'attack3': ('slam', .95), 'attack4': ('hook', 1.), 'cast': ('howl', 1.4), 'hit': ('hit', .45), 'hit2': ('hit2', .53), 'death': ('death', 1.4)}

# --- two legs
class Biped(Quad):
    def phases(s): return {'leg_L': 0., 'leg_R': .5}
    # an arm is (forward, inward turn, outward lift) at the shoulder, then the elbow, then the wrist
    def arm(s, p, side, fwd=0, out=0, turn=0, elbow=0, wrist=0):
        m = 1 if side == 'L' else -1; h = SET.get('arm_rest', {}).get(side, (0, 0, 0)); p.arms['arm_' + side] = [(fwd + h[0], -m * turn, -m * (out + h[1])), (elbow + h[2], 0, 0), (wrist, 0, 0)]
    def idle(s, t):
        p = Pose(); w = TAU * t; br = math.sin(2 * w); sway = math.sin(w)
        p.move = (0, .008 * S_ * sway, -.012 * S_ + .004 * S_ * br); p.body = (0, .02 * sway, .012 * sway); p.spine = (-.03 + .025 * br, .03 * sway, -.015 * sway); p.neck = (0, .08 * math.sin(w + .6), 0); p.head = (.03 * math.sin(2 * w - .8), .10 * math.sin(w + .3), .03 * sway)
        s.arm(p, 'R', .05 + .03 * br, .02 + .015 * br, 0, .10 + .03 * math.sin(2 * w - .6)); s.arm(p, 'L', .02 + .03 * math.sin(2 * w + .5), .02 + .015 * br, 0, .12 + .04 * math.sin(2 * w)); return tails(p, t, 1, 1)
    def walk(s, t):
        p = Pose(); w = TAU * t; st = style('stride', .30) * S_
        step_cycle(p, t, s.phases(), st, style('duty', .58), style('lift', .06) * S_, 0, style('toe_off', .55))
        sw = math.cos(w - TAU * .08); a = style('walk_sway', 1.)   # + when the left foot is forward
        p.move = (0, .016 * S_ * a * math.sin(w - .3), -style('walk_low', .025) * S_ + style('bob', .010) * S_ * math.cos(2 * w - 2.4)); p.body = (-style('lean', .06), -.10 * sw, .04 * a * math.sin(w - .3)); p.spine = (-style('lean', .06), .22 * sw, -.05 * a * math.sin(w - .3)); p.steady = .7
        s.arm(p, 'L', -.38 * sw * style('arm_swing', 1.), .03, 0, .25 - .12 * sw); s.arm(p, 'R', .30 * sw * style('arm_swing', 1.), .04, 0, .18 + .10 * sw); return tails(p, t, 1, 1, .15)
    def watch(s, t):
        p = Pose(); y = keys(t, (0, 0), (.18, 1), (.4, 1), (.6, -1), (.82, -1), (1, 0)); p.neck = (0, .22 * y, 0); p.head = (0, .32 * y, -.05 * y); p.spine = (0, .14 * y, 0); p.body = (0, .04 * y, 0); p.move = (0, .012 * S_ * y, -.01 * S_)
        s.arm(p, 'R', .10, .05, 0, .2); s.arm(p, 'L', .05, .04, 0, .15); return tails(p, t, 1, 1)
    def taunt(s, t):    # weapon arm out, chest thrown open, a roar
        p = Pose(); c = bump(t, 0, .3); r = keys(t, (0, 0), (.14, 0), (.36, 1), (.74, 1), (1, 0)); sh = math.sin(TAU * 5 * t) * r
        p.move = (0, 0, -.035 * S_ * c - .02 * S_ * r); p.spine = (-.12 * c + .14 * r, 0, 0); p.neck = (.10 * r, 0, 0); p.head = (.16 * r, .04 * sh, .04 * sh); s.arm(p, 'R', .35 * r, .55 * r, 0, .35 * r + .15 * c); s.arm(p, 'L', .30 * r, .60 * r, 0, .55 * r + .15 * c); return tails(p, t, 1.3, 2, .2 * r)
    def display(s, t):  # raises the weapon to the sky and holds it there
        p = Pose(); r = keys(t, (0, 0), (.3, 1), (.66, 1), (1, 0)); p.spine = (.08 * r, -.06 * r, 0); p.head = (.12 * r, 0, 0); p.move = (0, 0, -.015 * S_); s.arm(p, 'R', 2.1 * r, .30 * r, 0, .5 * r - .1); s.arm(p, 'L', -.10 * r, .22 * r, 0, .35 * r); return tails(p, t, 1, 1)
    def salute(s, t):   # weapon hand brought across the chest, and a stiff bow
        p = Pose(); r = keys(t, (0, 0), (.3, 1), (.65, 1), (1, 0)); p.spine = (-.26 * r, 0, 0); p.body = (-.08 * r, 0, 0); p.head = (-.16 * r, 0, 0); p.move = (-.02 * S_ * r, 0, -.02 * S_ * r); s.arm(p, 'L', .55 * r, -.02 * r, .5 * r, 1.3 * r); s.arm(p, 'R', .12 * r, .12 * r, 0, .15); return tails(p, t, 1, 1)
    def swing(s, t, mode):
        p = Pose(); u = keys(t, (0, 0), (.22, 1), (.36, 0), (1, 0)); g = keys(t, (0, 0), (.22, 0), (.37, 1), (.56, 1), (1, 0)); d = style('lunge', 1.)
        lead = 'leg_L' if mode != 'hack' else 'leg_R'; m = 1 if lead == 'leg_L' else -1
        p.move = ((-.05 * u + .09 * g) * S_ * d, 0, (-.02 * u - .045 * g) * S_); p.steady = .75
        p.foot(lead, (.17 * S_ * g * d, 0, .05 * S_ * bump(t, .16, .37) + .04 * S_ * bump(t, .58, .98)), 0); p.foot('leg_R' if lead == 'leg_L' else 'leg_L', (0, 0, 0), -.35 * g)
        if mode == 'chop':      # overhead, straight down
            p.body = (.05 * u - .10 * g, -.10 * u + .08 * g, 0); p.spine = (.18 * u - .30 * g, -.22 * u + .22 * g, 0); s.arm(p, 'R', 2.35 * u + .95 * g, .25 * u, .15 * g, 1.0 * u + .15 * g, -.25 * u + .2 * g); s.arm(p, 'L', .45 * u - .35 * g, .25, 0, .7 * u + .3 * g)
        elif mode == 'slash':   # drawn back wide, then swept level across the body
            p.body = (0, -.16 * u + .16 * g, 0); p.spine = (-.06 * g, -.42 * u + .48 * g, 0); s.arm(p, 'R', .55 * u + 1.05 * g, .85 * u - .05 * g, -.3 * u + .75 * g, .7 * u + .25 * g); s.arm(p, 'L', .3 * u - .4 * g, .3 * u + .2 * g, 0, .6)
        elif mode == 'hack':    # low, up through the middle, off the other foot
            p.body = (-.05 * u + .03 * g, -.12 * u + .12 * g, 0); p.spine = (-.16 * u + .10 * g, -.34 * u + .36 * g, 0); s.arm(p, 'R', -.65 * u + 1.55 * g, .20 * u + .12 * g, .35 * g, .15 * u + .55 * g); s.arm(p, 'L', .35 * u - .35 * g, .2, 0, .5)
        else:                   # the bare hand: a clawing grab
            p.body = (0, .12 * u - .14 * g, 0); p.spine = (.02 * u - .14 * g, .36 * u - .42 * g, 0); s.arm(p, 'L', .15 * u + 1.35 * g, .55 * u, .5 * g, 1.2 * u + .15 * g); s.arm(p, 'R', .1 * u - .45 * g, .2, 0, .4)
        return tails(p, t, 1.3, 1.5, .3 * g)
    def chop(s, t): return s.swing(t, 'chop')
    def slash(s, t): return s.swing(t, 'slash')
    def hack(s, t): return s.swing(t, 'hack')
    def claw(s, t): return s.swing(t, 'claw')
    def grip(s, t):     # reaches out with the bare hand, closes it, and hauls the life back in
        p = Pose(); g = keys(t, (0, 0), (.12, 0), (.36, 1), (.52, 1), (.78, 0), (1, 0)); h = keys(t, (0, 0), (.52, 0), (.76, 1), (1, 0)); sh = math.sin(TAU * 7 * t) * bump(t, .34, .8) * .03
        p.move = ((.07 * g - .04 * h) * S_, 0, (-.03 * g - .02 * h) * S_); p.body = (-.05 * g, -.12 * g + .06 * h, 0); p.spine = (-.14 * g + .16 * h, -.34 * g + .16 * h, 0); p.steady = .7; p.head = (.10 * h, 0, sh)
        s.arm(p, 'L', 1.45 * g + .55 * h + sh, .06 * g, .25 * h, .05 * g + 1.5 * h); s.arm(p, 'R', -.30 * g + .1 * h, .25 * g + .2 * h, 0, .35)
        p.foot('leg_L', (.13 * S_ * max(g, h * .9), 0, .05 * S_ * bump(t, .12, .36) + .03 * S_ * bump(t, .78, 1))); return tails(p, t, 1.3, 2, .2 * g)
    def flinch(s, t, side=0):
        p = Pose(); k = keys(t, (0, 0), (.25, 1), (1, 0)); p.move = (-.035 * S_ * k, 0, -.02 * S_ * k); p.spine = (.16 * k, side * .22 * k, 0); p.neck = (.08 * k, 0, 0); p.head = (.14 * k, side * .2 * k, side * -.1 * k); s.arm(p, 'R', .35 * k, .22 * k, 0, .45 * k); s.arm(p, 'L', .40 * k, .22 * k, 0, .55 * k); return tails(p, t, 1.2, 1, .2 * k)
    def death(s, t):    # the knees go, then it folds forward over them
        p = Pose(); a = keys(t, (0, 0), (.5, 1), (1, 1)); b = keys(t, (0, 0), (.35, 0), (.9, 1), (1, 1)); low = style('fall', .20)
        p.move = (-.04 * S_ * a, 0, -low * S_ * a); p.body = (-.10 * a - .16 * b, 0, 0); p.spine = (.12 * a - .62 * b, .10 * b, .05 * b); p.neck = (-.15 * b, 0, 0); p.head = (-.30 * b, .1 * b, .08 * b); s.arm(p, 'R', .25 * a + .30 * b, .12 * a, 0, .35 * a); s.arm(p, 'L', .30 * a + .35 * b, .10 * a, 0, .5 * a)
        for k in LEG: p.foot(k, ((.03 if k == 'leg_L' else -.07) * S_ * a, 0, 0), (0 if k == 'leg_L' else -.7) * a)
        return tails(p, t, 1 - b, 1)
    CLIPS = {**Quad.CLIPS, 'attack': ('chop', 1.), 'attack2': ('slash', 1.), 'attack3': ('hack', 1.), 'attack4': ('claw', 1.), 'cast': ('grip', 1.4), 'walk': ('walk', .9)}

# --- robed and floating: no steps, everything streams
class Float(Biped):
    def lift(s, t, n=2): return .018 * S_ * math.sin(TAU * n * t)
    def drift(s, p, t, amp=1, turns=1, back=0):
        tails(p, t, amp, turns)
        for k, (b, c) in CHAINS.items():
            f, k_ = p.chains[k], c.get('back', 0.) * back; p.chains[k] = (lambda f, k_: lambda i, n: add(f(i, n), (-k_ / n, 0, 0)))(f, k_)
        return p
    def idle(s, t):
        p = Pose(); w = TAU * t; p.move = (0, .008 * S_ * math.sin(w), s.lift(t)); p.spine = (.03 * math.sin(2 * w + 1), .04 * math.sin(w), .02 * math.sin(w)); p.neck = (0, .05 * math.sin(w + .5), 0); p.head = (.05 * math.sin(2 * w + .4), .09 * math.sin(w + .3), .04 * math.sin(w))
        for side, q in (('R', 0), ('L', 1.3)): s.arm(p, side, .07 * math.sin(2 * w + q), .07 * math.sin(2 * w + q + .8), 0, .07 * math.sin(2 * w + q + 1.6), .10 * math.sin(2 * w + q + 2.2))
        return s.drift(p, t, 1, 2)
    def walk(s, t):
        p = Pose(); w = TAU * t; p.move = (0, 0, s.lift(t, 1) + style('hover', .06) * S_); p.body = (-.14, 0, .03 * math.sin(w)); p.spine = (-.06, .06 * math.sin(w), 0); p.neck = (.08, 0, 0); p.head = (.08, 0, 0)
        for side, q in (('R', 0), ('L', math.pi)): s.arm(p, side, -.22 + .10 * math.sin(w + q), .05 + .05 * math.sin(w + q), 0, .10)
        return s.drift(p, t, 1.2, 1, .8)
    def watch(s, t):
        p = super().watch(t); p.feet = {}; p.arms = {}; p.move = (0, 0, s.lift(t)); s.arm(p, 'R', .1 * bump(t, 0, 1), 0); s.arm(p, 'L', .1 * bump(t, 0, 1), 0); return s.drift(p, t, 1, 2)
    def wail(s, t, big=1.):  # draws the breath in, arms closing, then throws head and arms back and screams
        p = Pose(); c = keys(t, (0, 0), (.22, 1), (.36, 0), (1, 0)); r = keys(t, (0, 0), (.22, 0), (.40, 1), (.72, 1), (1, 0)); sh = math.sin(TAU * 9 * t) * r * .03
        p.move = (-.02 * S_ * c + .02 * S_ * r, 0, (-.04 * c + .06 * r * big) * S_ + s.lift(t, 1) * (1 - max(c, r))); p.spine = (-.16 * c + .16 * r * big, 0, 0); p.neck = (-.14 * c + .10 * r, 0, 0); p.head = (-.18 * c + .20 * r, sh, sh)
        for side in 'RL': s.arm(p, side, .55 * c + .20 * r, -.25 * c + .42 * r * big, .2 * c, .55 * c - .05 * r, .3 * c - .25 * r + 2 * sh)
        return s.drift(p, t, 1.2 + .5 * r, 2, -.4 * r + .2 * c)
    def cast(s, t): return s.wail(t, 1.2)
    def taunt(s, t): return s.wail(t, .7)
    def display(s, t):
        p = Pose(); r = keys(t, (0, 0), (.3, 1), (.66, 1), (1, 0)); p.move = (0, 0, .07 * S_ * r + s.lift(t)); p.spine = (.08 * r, .10 * math.sin(TAU * t), 0); p.head = (.10 * r, 0, 0)
        for side in 'RL': s.arm(p, side, .25 * r, .45 * r, 0, .10 * r, -.2 * r)
        return s.drift(p, t, 1.4, 2)
    def salute(s, t):
        p = Pose(); r = keys(t, (0, 0), (.36, 1), (.62, 1), (1, 0)); p.spine = (-.24 * r, 0, 0); p.body = (-.06 * r, 0, 0); p.neck = (-.1 * r, 0, 0); p.head = (-.14 * r, 0, 0); p.move = (0, 0, s.lift(t) - .02 * S_ * r)
        for side in 'RL': s.arm(p, side, .15 * r, -.12 * r, 0, .25 * r)
        return s.drift(p, t, 1, 2)
    def reach_out(s, t, side):   # one hand sweeps up and flings the cry forward
        p = Pose(); u = keys(t, (0, 0), (.22, 1), (.36, 0), (1, 0)); g = keys(t, (0, 0), (.22, 0), (.36, 1), (.56, .9), (1, 0)); m = 1 if side == 'L' else -1; o = 'R' if side == 'L' else 'L'
        p.move = ((-.03 * u + .05 * g) * S_, 0, .02 * S_ * u + s.lift(t, 1)); p.spine = (.10 * u - .16 * g, m * (.20 * u - .24 * g), 0); p.head = (.08 * u + .06 * g, m * (-.1 * u + .1 * g), 0); s.arm(p, side, .20 * u + .85 * g, .50 * u - .10 * g, .25 * g, .45 * u + .05 * g, -.4 * u + .3 * g); s.arm(p, o, .1 * u - .25 * g, .15 * g, 0, .1)
        return s.drift(p, t, 1.4, 1.5, .3 * u - .5 * g)
    def cry_r(s, t): return s.reach_out(t, 'R')
    def cry_l(s, t): return s.reach_out(t, 'L')
    def both(s, t):
        p = Pose(); u = keys(t, (0, 0), (.24, 1), (.38, 0), (1, 0)); g = keys(t, (0, 0), (.24, 0), (.38, 1), (.58, .9), (1, 0)); p.move = ((-.04 * u + .06 * g) * S_, 0, .03 * S_ * u + s.lift(t, 1)); p.spine = (.16 * u - .22 * g, 0, 0); p.head = (.12 * u + .12 * g, 0, 0)
        for side in 'RL': s.arm(p, side, -.15 * u + .85 * g, .45 * u - .12 * g, .2 * g, .4 * u + .05 * g, -.3 * u + .3 * g)
        return s.drift(p, t, 1.4, 1.5, .4 * u - .5 * g)
    def flinch(s, t, side=0): p = super().flinch(t, side); p.feet = {}; return s.drift(p, t, 1.2, 1, -.4 * bump(t, 0, 1))
    def death(s, t):    # the cry goes out of her and she sinks into her own robe
        p = Pose(); a = keys(t, (0, 0), (.55, 1), (1, 1)); b = keys(t, (0, 0), (.3, 0), (.9, 1), (1, 1)); p.move = (0, 0, -.04 * S_ * a); p.spine = (-.42 * b, .1 * b, .06 * b); p.neck = (-.22 * b, 0, 0); p.head = (-.30 * b, .1 * b, .1 * b)
        for side in 'RL': s.arm(p, side, .15 * b, -.35 * b, 0, .3 * b, -.3 * b)
        return s.drift(p, t, 1 - .7 * b, 1, .3 * b)
    CLIPS = {**Quad.CLIPS, 'idle': ('idle', 4.), 'walk': ('walk', 1.6), 'attack': ('cry_r', 1.), 'attack2': ('cry_l', 1.), 'attack3': ('both', 1.1), 'cast': ('cast', 1.5)}
    CLIPS.pop('attack4')

# ------------------------------------------------------------------ bake: the clips frame by frame, with follow-through on every trailing chain
PLANS = {'quad': Quad, 'biped': Biped, 'float': Float}
if PLAN in ('beast', 'hop'):   # four-legged characters with their own gaits, strikes and deaths
    import os
    exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rig-beast.py')).read(), 'rig-beast.py', 'exec'))
if PLAN not in PLANS and PLAN not in SPECIAL:   # the two-legged characters keyed by hand: mummy, warden, elder
    import os
    exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rig-people.py')).read(), 'rig-people.py', 'exec'))
if PLAN == 'hop': hop_file(2)
PLANNER = special_plan() if PLAN in SPECIAL else PLANS[PLAN]()
def bake(name, fn, secs):
    n = max(6, round(secs * FPS)); loop = name in Quad.LOOPS; poses = [fn(i / n) for i in range(n + 1)]
    # how far the body has to sink for planted feet to reach the floor, smoothed so that it never pops
    drop = np.zeros(n + 1)
    for _ in range(3): drop = np.maximum(drop, drop + np.array([solve(p, d, True)[2] for p, d in zip(poses, drop)]))
    if drop.max() > 0:
        mode = 'wrap' if loop else 'nearest'; d = drop[:-1] if loop else drop; d = ndimage.gaussian_filter1d(ndimage.maximum_filter1d(d, 7, mode=mode), 1.6, mode=mode); drop = np.append(d, d[0]) if loop else d
    frames, worst = [], 0.
    for p, d in zip(poses, drop): G, pos, miss = solve(p, d); frames.append((G, pos)); worst = max(worst, miss)
    local = [{b: (G[BONES[b].parent].T @ G[b] if BONES[b].parent else G[b]) for b in ORDER} for G, _ in frames]
    for bones, c in CHAINS.values():      # each segment catches up with where it should be a little late
        k = c.get('follow', .35); par = BONES[bones[0]].parent; want = [{b: l[b] for b in bones} for l in local]; last = None
        for lap in range(3 if loop else 1):
            for i, (G, _) in enumerate(frames):
                up = G[par]; now = []
                for q, b in enumerate(bones):
                    aim = up @ want[i][b]; g = aim if last is None else slerp(last[q], aim, 1 - k); local[i][b] = up.T @ g; up = g; now.append(g)
                last = now
    return dict(name=name, n=n, loop=loop, frames=frames, local=local, root=[f[1]['root'] for f in frames], drop=float(drop.max()), miss=worst, rest=[getattr(p, 'rest', 0.) for p in poses])
WANT = {**PLANNER.CLIPS, **{k: tuple(v) for k, v in SET.get('clips', {}).items()}}
BAKED = [bake(k, getattr(PLANNER, f), s) for k, (f, s) in WANT.items()]

# ------------------------------------------------------------------ checks, on the real skinned surface
def skinned(c, i):
    G, pos = {}, {}
    for b in ORDER:
        B = BONES[b]
        if B.parent is None: G[b] = c['local'][i][b]; pos[b] = c['root'][i]
        else: G[b] = G[B.parent] @ c['local'][i][b]; pos[b] = pos[B.parent] + G[B.parent] @ (B.head - BONES[B.parent].head)
    out = np.zeros_like(UNIQ)
    for k, b in enumerate(NAMES):
        w = UWEIGHT[:, k]; m = w > 0; out[m] += w[m, None] * ((UNIQ[m] - BONES[b].head) @ G[b].T + pos[b])
    return out
for c in BAKED:   # a body that falls ("rest" in its pose) is laid on the floor by its real lowest point, frame by frame
    if max(c['rest']) > 0:
        body = ~np.isin(MAIN, [b for bones, q in CHAINS.values() if not q.get('solid') for b in bones]); low = np.array([skinned(c, i)[body, 2].min() for i in range(c['n'] + 1)]); low = np.where(low > 0, low * np.array(c['rest']), low); low = ndimage.gaussian_filter1d(low, .7, mode='nearest')
        for i in range(c['n'] + 1): c['root'][i] = c['root'][i] - V(0, 0, low[i])
EDGE = np.unique(np.sort(np.concatenate([FACES[:, [0, 1]], FACES[:, [1, 2]], FACES[:, [2, 0]]]), 1), axis=0); LEN = np.linalg.norm(UNIQ[EDGE[:, 0]] - UNIQ[EDGE[:, 1]], axis=1); BIG = LEN > .004 * S_
# Skin that spans two parts which only touched in the sculpture (a sleeve against a side, a paw against a belly) gets pulled into a web.
# The influences are blended a little further around every such edge, only there and only as often as it takes.
if PLAN in SPECIAL: special_settle(BAKED)   # bodies that roll over or lie down stay on the floor
POSES = [(c, i) for c in BAKED for i in range(0, c['n'] + 1, 4)]
def strain():
    far = np.zeros(len(EDGE))
    for c, i in POSES: P = skinned(c, i); far = np.maximum(far, np.linalg.norm(P[EDGE[:, 0]] - P[EDGE[:, 1]], axis=1) / np.maximum(LEN, .004 * S_))
    return far
for lap in range(style('relax', 24)):
    bad = strain() > style('stretch', 2.); at = np.zeros(len(UNIQ)); at[EDGE[bad].ravel()] = 1
    if lap in (0, style('relax', 24) - 1): print(f'RELAX round {lap}: {int(bad.sum())} edges pulled over {style("stretch", 2.)}x')
    if not bad.any(): break
    for _ in range(4): at = np.maximum(at, .85 * np.asarray((NEXT @ sparse.diags(at)).max(1).todense()).ravel() * np.asarray((NEXT > 0).sum(1)).ravel())
    at = np.minimum(at, 1)[:, None] * .7
    for _ in range(8): UWEIGHT = (1 - at) * UWEIGHT + at * (NEXT @ UWEIGHT)
    keep = np.argsort(-UWEIGHT, 1)[:, :4]; M = np.zeros_like(UWEIGHT); np.put_along_axis(M, keep, np.take_along_axis(UWEIGHT, keep, 1), 1); M[M < .01] = 0; UWEIGHT = M / M.sum(1, keepdims=True)
# With "cut" set, what still webs is taken out. For cloth and fur, where the gap hides in a fold; on bare skin it shows as a hole.
if style('cut', 0):
    triangles(OB); e = {tuple(q) for q in EDGE[strain() > style('cut', 0)]}; F = np.sort(FACES, 1); gone = np.array([(a, b) in e or (b, c) in e or (a, c) in e for a, b, c in F]); print('CUT', int(gone.sum()), 'triangles')
    if gone.any():
        import bmesh
        bm = bmesh.new(); bm.from_mesh(OB.data); bm.faces.ensure_lookup_table(); poly = np.array([t.polygon_index for t in OB.data.loop_triangles]); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.unique(poly[gone])], context='FACES_ONLY'); bm.to_mesh(OB.data); bm.free()
        FACES = FACES[~gone]; EDGE = np.unique(np.sort(np.concatenate([FACES[:, [0, 1]], FACES[:, [1, 2]], FACES[:, [2, 0]]]), 1), axis=0); LEN = np.linalg.norm(UNIQ[EDGE[:, 0]] - UNIQ[EDGE[:, 1]], axis=1); BIG = LEN > .004 * S_
if PLAN in ('beast', 'hop') and style('mush', 24): mush()   # rig-beast.py
if PLAN in ('beast', 'hop'):   # a beast that falls is laid on the floor by its own skin, frame by frame, and nothing goes through the floor in any clip
    for c in BAKED:
        low = np.array([skinned(c, i)[:, 2].min() for i in range(c['n'] + 1)]); up = -low if c['name'] == 'death' else np.maximum(0, -low - .004 * S_)
        if c['name'] == 'death': up = ndimage.gaussian_filter1d(up, 1.0, mode='nearest')
        elif up.max() > 0: up = ndimage.gaussian_filter1d(ndimage.maximum_filter1d(up, 5, mode='wrap' if c['loop'] else 'nearest'), 1.2, mode='wrap' if c['loop'] else 'nearest')
        c['root'] = [r + V(0, 0, u) for r, u in zip(c['root'], up)]
WEIGHT = UWEIGHT[TWIN]
for c in BAKED:
    far, low, wide = 1., 9., 0; spot = None
    for i in range(0, c['n'] + 1, 2):
        P = skinned(c, i); r = np.linalg.norm(P[EDGE[:, 0]] - P[EDGE[:, 1]], axis=1)[BIG] / LEN[BIG]; low = min(low, P[:, 2].min()); wide = max(wide, int((r > 2.5).sum()))
        if r.max() > far: far = r.max(); e = EDGE[BIG][r.argmax()]; spot = (UNIQ[e].mean(0).round(2).tolist(), MAIN[e[0]], MAIN[e[1]], i)
    print(f"CLIP {c['name']:8s} {c['n'] / FPS:4.2f}s  sinks {c['drop'] / S_:5.3f}  feet miss {c['miss'] / S_:5.3f}  lowest {low / S_:6.3f}  worst stretch {far:4.1f}x, {wide} edges over 2.5x, at {spot}")

# ------------------------------------------------------------------ into Blender, and out
# The game turns each model by the angle in bestiary/js/pose.js ("face"); the rig is turned back by it, so it ends up facing dead ahead.
BACK = Matrix(((0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))) ; SPIN = Matrix.Rotation(-math.radians(SET.get('face', 0)), 4, 'Z') @ BACK; S3 = np.array(SPIN.to_3x3())
OB.data.transform(SPIN)
arm = bpy.data.armatures.new(SET['name'] + 'Rig'); ao = bpy.data.objects.new(SET['name'] + 'Rig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
for n in ORDER:
    B = BONES[n]; e = arm.edit_bones.new(n); e.head = Vector(S3 @ B.head); e.tail = Vector(S3 @ B.tail); e.roll = 0
    if n in ROLL: e.align_roll(Vector(S3 @ V(*ROLL[n])))   # a wing's own axes, for the flight strokes the game adds
    if B.parent: e.parent = arm.edit_bones[B.parent]
bpy.ops.object.mode_set(mode='OBJECT')
for k, n in enumerate(NAMES):
    g = OB.vertex_groups.new(name=n)
    for i in np.where(WEIGHT[:, k] > 0)[0]: g.add([int(i)], float(WEIGHT[i, k]), 'REPLACE')
OB.parent = ao; mod = OB.modifiers.new('Armature', 'ARMATURE'); mod.object = ao
bpy.context.scene.render.fps = FPS; R0 = {b.name: np.array(b.matrix_local.to_3x3()) for b in arm.bones}
for b in ao.pose.bones: b.rotation_mode = 'QUATERNION'
def show(c, i, key=None):
    for b in ao.pose.bones:
        m = R0[b.name].T @ S3 @ c['local'][i][b.name] @ S3.T @ R0[b.name]; q = quat(m)
        if key is not None and key > 0: q.make_compatible(b.rotation_quaternion)
        b.rotation_quaternion = q
        if key is not None: b.keyframe_insert('rotation_quaternion', frame=key)
        if b.name == 'root':
            b.location = Vector(R0['root'].T @ S3 @ (c['root'][i] - BONES['root'].head))
            if key is not None: b.keyframe_insert('location', frame=key)
for c in BAKED:
    act = bpy.data.actions.new(c['name']); act.use_fake_user = True; ao.animation_data_create(); ao.animation_data.action = act
    for i in range(c['n'] + 1): show(c, 0 if c['loop'] and i == c['n'] else i, i)
    ao.animation_data.action = None
show(BAKED[0], 0)   # rest on the first frame of the idle, so the game measures and centres the creature as it stands
if len(ARGS) > 5:
    OB.data.transform(SPIN.inverted()); picture(OB, ARGS[5], [(n, BONES[n].head, BONES[n].tail) for n in ORDER]); OB.data.transform(SPIN)
if len(ARGS) > 4 and ARGS[4] != '-': bpy.ops.wm.save_as_mainfile(filepath=ARGS[4])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
    export_image_format='AUTO', export_skins=True, export_apply=False, export_rest_position_armature=False)
print('EXPORTED', OUT)
