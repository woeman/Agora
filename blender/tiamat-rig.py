# Rig the Meshy Tiamat (a sea dragon floating in an S of coils, fins and frills flying off her) with a spine chain laid along
# the body's centre line (geodesic slices from the tail tip, as for Apep), a root in the middle so she can bob, and a bone for
# every add-on: each slice's fins and frills get their own bone, weighted more the further they stand off the body, so they
# flutter as if in the wind (Will, Dec 13). A weightless mouth bone carries the light blue breath.
# Run: python -I blender/tiamat-rig.py -- <meshy tiamat.glb> bestiary/models/tiamat.glb blender/tiamat.blend
import bpy, sys, math, heapq
from mathutils import Vector, Quaternion
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Tiamat'; ob.data.name = 'Tiamat'
me = ob.data; vw = [ob.matrix_world @ v.co for v in me.vertices]; NV = len(vw)
adj = [[] for _ in range(NV)]
for e in me.edges:
    a, b = e.vertices; d = (vw[a] - vw[b]).length; adj[a].append((b, d)); adj[b].append((a, d))
same = {}
for i, p in enumerate(vw): same.setdefault((round(p.x, 4), round(p.y, 4), round(p.z, 4)), []).append(i)
for grp in same.values():
    for a in grp[1:]: adj[grp[0]].append((a, 0)); adj[a].append((grp[0], 0))
def walk(src):
    g = [math.inf] * NV; g[src] = 0; hq = [(0, src)]
    while hq:
        d, i = heapq.heappop(hq)
        if d > g[i]: continue
        for j, w in adj[i]:
            if d + w < g[j]: g[j] = d + w; heapq.heappush(hq, (g[j], j))
    return g
# the head's snout: the vertex furthest along -Y among the top third; the tail tip: the vertex furthest (along the body) from it
snout = min((i for i in range(NV) if vw[i].z > .3), key=lambda i: vw[i].y)
g0 = walk(snout); tip = max((i for i in range(NV) if g0[i] < math.inf), key=lambda i: g0[i])
g = walk(tip)
gs = sorted(x for x in g if x < math.inf); gm = gs[int(len(gs) * .995)]; N = 16   # ignore stray far tips (frill ends) for the length
P = []; SL = []
for k in range(N + 1):
    lo, hi = (k - .5) / N * gm, (k + .5) / N * gm
    sl = [i for i in range(NV) if lo <= g[i] < hi]; SL.append(sl)
    # the slice's middle, from its tighter core so a fin doesn't drag the line off the body
    c = sum((vw[i] for i in sl), Vector()) / len(sl) if sl else (P[-1] if P else vw[tip])
    if sl:
        ds = sorted(((vw[i] - c).length, i) for i in sl); core = [vw[i] for _, i in ds[:max(3, len(ds) * 2 // 3)]]
        c = sum(core, Vector()) / len(core)
    P.append(c)
P[0] = vw[tip].copy(); P[N] = (P[N] * .4 + vw[snout] * .6)
print('TIAMAT', round(gm, 2), [tuple(round(c, 2) for c in p) for p in P])
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
pos = [min(max((g[i] / gm * N) if g[i] < math.inf else (min(range(N), key=lambda k: segd(vw[i], P[k], P[k + 1])) + .5), .5), N - .5) for i in range(NV)]
# how far each vertex stands off the body, against that slice's body radius
dist = [segd(vw[i], P[min(N - 1, int(pos[i] - .5))], P[min(N, int(pos[i] - .5) + 1)]) for i in range(NV)]
rad = []
for k in range(N):
    ds = sorted(dist[i] for i in range(NV) if int(pos[i] - .5) == k); rad.append(ds[len(ds) * 2 // 5] if ds else .08)
MID = N // 2
arm = bpy.data.armatures.new('TiamatRig'); ao = bpy.data.objects.new('TiamatRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
root = bone('root', P[MID], P[MID] + Vector((0, 0, .1)))
seg = {}; par = root; TAIL = []
for k in range(MID, 0, -1):
    n = f'tail_{MID - k + 1:02d}'; par = bone(n, P[k], P[k - 1], par); seg[k - 1] = n; TAIL.append(n)
par = root; NECK = []
HK = N - 3   # the last slices are the head with its crest, horns and whiskers: one rigid piece from here to the snout
for k in range(MID, HK):
    n = f'body_{k - MID + 1:02d}'; par = bone(n, P[k], P[k + 1], par); seg[k] = n; NECK.append(n)
SN = vw[snout].copy(); par = bone('head', P[HK], SN, par); NECK.append('head')
for k in range(HK, N): seg[k] = 'head'
FINS = {}
for k in range(HK):   # one fin bone per slice, pointing at the middle of what stands off the body there
    far = [vw[i] for i in range(NV) if int(pos[i] - .5) == k and dist[i] > rad[k] * 1.6]
    if len(far) < 12: continue
    c = sum(far, Vector()) / len(far); base = P[k] * .5 + P[k + 1] * .5
    if (c - base).length < .03: continue
    FINS[k] = bone(f'fin_{k:02d}', base, c, arm.edit_bones[seg[k]]).name
_d = (SN - P[HK]).normalized(); bone('mouth', SN - _d * .1, SN - _d * .04, arm.edit_bones['head'])
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_NAME')
groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n in set(seg.values()) | set(FINS.values())}
for i in range(NV):
    s = pos[i]; k0 = int(s - .5); f = s - .5 - k0; k1 = min(N - 1, k0 + 1)
    if k0 >= HK or (vw[i] - SN).length < .3: k0 = k1 = N - 1; f = 0
    kf = min(N - 1, k0 if f < .5 else k1)
    wf = 0
    if kf in FINS: wf = max(0, min(1, (dist[i] - rad[kf] * 1.3) / (rad[kf] * 1.2)))
    groups[seg[k0]].add([i], (1 - f) * (1 - wf), 'ADD')
    if f > 0: groups[seg[k1]].add([i], f * (1 - wf), 'ADD')
    if wf > 0: groups[FINS[kf]].add([i], wf, 'ADD')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.4, repeat=2)
bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')
print('FINS', len(FINS))
FPS = 30; bpy.context.scene.render.fps = FPS
pb = ao.pose.bones
for b in pb: b.rotation_mode = 'QUATERNION'
rest = {b.name: b.bone.matrix_local.to_3x3() for b in pb}
def wq(n, axis, ang): m = rest[n]; return (m.inverted() @ Quaternion(axis, ang).to_matrix() @ m).to_quaternion()
def comb(*qs):
    r = Quaternion()
    for q in qs: r = r @ q
    return r
def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def bump(t, a, b): return math.sin(math.pi * min(1, max(0, (t - a) / (b - a))))
X = Vector((1, 0, 0)); Y = Vector((0, 1, 0)); Z = Vector((0, 0, 1))
AXIS = {n: (pb[n].bone.tail_local - pb[n].bone.head_local).normalized() for n in FINS.values()}
SEGAX = {k: (P[k + 1] - P[k]).normalized() for k in range(N)}
AIM = {'body_03': .12, 'body_04': .15, 'body_05': .17, 'head': .18}   # .62 rad in all: the Meshy head sat turned ~36 degrees off her front
def pose(fn, name, frames):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ao.animation_data_create(); ao.animation_data.action = act
    for f in range(frames + 1):
        q = fn(f / frames)
        for n, a in AIM.items(): q[n] = comb(wq(n, Z, a), q.get(n, Quaternion()))   # her head turned to face her foe straight on (Will, Dec 13)
        for b in pb:
            b.rotation_quaternion = q.get(b.name, Quaternion()); b.keyframe_insert('rotation_quaternion', frame=f)
            if b.name == 'root': b.location = q.get('_lift', Vector()); b.keyframe_insert('location', frame=f)
    ao.animation_data.action = None
def flutter(q, w, amp):   # every fin and frill beats in a wave running down her, as if streaming in a current
    for k, n in FINS.items():
        ax = SEGAX[k]; damp = min(1, .24 / arm.bones[n].length)   # the long fins swing far less, so the big side fin calms down (Will, Dec 13)
        q[n] = wq(n, ax, amp * damp * math.sin(w * 2.2 - k * .35))
def slither(q, w, amp, neck=.4):
    for i, n in enumerate(TAIL): q[n] = comb(q.get(n, Quaternion()), wq(n, Z, amp * (.6 + .12 * i) * math.sin(w - i * .8)))
    for i, n in enumerate(NECK): q[n] = comb(q.get(n, Quaternion()), wq(n, Z, amp * neck * math.sin(w + i * .8 + 1)))
def idle(t):   # bobbing gently up and down, a light slither through the coils, every fin fluttering (Will, Dec 13)
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .07 * math.sin(w), 0))}
    flutter(q, 3 * w, .22); slither(q, 2 * w, .1)
    for i, n in enumerate(NECK[-3:]): q[n] = comb(q.get(n, Quaternion()), wq(n, X, .06 * math.sin(w + .8)))
    return q
def walk(t):
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .06 * math.sin(2 * w), 0))}
    flutter(q, 2 * w, .3); slither(q, w, .22, .3)
    return q
def attack(t):   # she rears back, then snaps her jaws straight forward at her foe, the head level, not nodding down (Will, Dec 13)
    if t < .4: r, sn = ease(t / .4), 0
    elif t < .52: u = ease((t - .4) / .12); r, sn = 1 - u, u
    elif t < .72: r, sn = 0, 1
    else: r, sn = 0, 1 - ease((t - .72) / .28)
    q = {'_lift': rest['root'].inverted() @ Vector((0, .12 * r - .3 * sn, .07 * r))}   # the whole front of her drives forward
    for i, n in enumerate(NECK): q[n] = wq(n, X, -.2 * r * (.4 + .15 * i) + (.04 * sn if n != 'head' else -.12 * sn))
    flutter(q, 2 * math.pi * t * 3, .22 + .18 * max(r, sn)); slither(q, 2 * math.pi * t, .08)
    return q
def roar(t):   # her special: coils tighten and rise, the head thrown up, fins flared wide, then a great surge forward
    up = bump(t, 0, .55); surge = bump(t, .5, .85)
    q = {'_lift': Vector((0, .25 * up - .05 * surge, 0))}
    for i, n in enumerate(NECK): q[n] = wq(n, X, -.2 * up * (.5 + .2 * i) + .25 * surge * (.4 + .2 * i))
    for i, n in enumerate(TAIL): q[n] = wq(n, Z, .25 * up * math.sin(8 * t - i))
    flutter(q, 2 * math.pi * t * 5, .25 + .3 * up)
    return q
def taunt(t):   # a slow head shake and a roar with the frills flaring
    sh = bump(t, .1, .8); q = {'_lift': Vector((0, .08 * sh, 0))}
    for i, n in enumerate(NECK[-3:]): q[n] = comb(wq(n, Z, .25 * sh * math.sin(14 * t)), wq(n, X, -.15 * sh))
    flutter(q, 2 * math.pi * t * 4, .22 + .25 * sh); slither(q, 2 * math.pi * t, .1)
    return q
def hit(t):
    k = ease(t / .25) if t < .25 else 1 - ease((t - .25) / .75); q = {}
    for n in NECK[-3:]: q[n] = wq(n, X, -.15 * k)
    flutter(q, 20 * t, .25 * k)
    return q
def death(t):   # the coils go slack and she sinks, the head dropping last
    k = ease(t); q = {'_lift': Vector((0, -.45 * k, 0))}
    for i, n in enumerate(NECK): q[n] = wq(n, X, .2 * k)
    for i, n in enumerate(TAIL): q[n] = wq(n, Z, .12 * k)
    flutter(q, 6 * t, .2 * (1 - k))
    return q
for fn, name, n in [(idle, 'idle', 120), (walk, 'walk', 36), (attack, 'attack', 30), (roar, 'cast', 45), (taunt, 'taunt', 45), (hit, 'hit', 12), (death, 'death', 45)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
