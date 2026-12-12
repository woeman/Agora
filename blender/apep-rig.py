# Rig the Meshy Apep (a great serpent, tail on the ground and the front raised in an S to strike) with a spine chain
# laid along the body's own centre line, found by walking the mesh from the tail tip (geodesic distance), and weights by
# position along that line, so the S-curve's coils never pull on each other. Will (Dec 13): a small slither in idle;
# moving, a proper travelling wave strongest in the back half and tail with the head steady and leading; and a bite
# where the head and neck shoot forward while the coiled body stays put, then snap back.
# Run: python -I blender/apep-rig.py -- <meshy apep.glb> bestiary/models/apep.glb blender/apep.blend
import bpy, sys, math, heapq
from mathutils import Vector, Quaternion
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Apep'; ob.data.name = 'Apep'
me = ob.data; vw = [ob.matrix_world @ v.co for v in me.vertices]; NV = len(vw)
zlo = min(p.z for p in vw)
# the tail tip: the far end of the body lying on the ground (+Y; the head is at -Y, facing -Y)
tip = max((i for i in range(NV) if vw[i].z < zlo + .3), key=lambda i: vw[i].y)
adj = [[] for _ in range(NV)]
for e in me.edges:
    a, b = e.vertices; d = (vw[a] - vw[b]).length; adj[a].append((b, d)); adj[b].append((a, d))
# Meshy splits vertices along texture seams: tie each copy to the others at the same spot so the walk crosses the seams
same = {}
for i, p in enumerate(vw): same.setdefault((round(p.x, 4), round(p.y, 4), round(p.z, 4)), []).append(i)
for grp in same.values():
    for a in grp[1:]: adj[grp[0]].append((a, 0)); adj[a].append((grp[0], 0))
g = [math.inf] * NV; g[tip] = 0; hq = [(0, tip)]
while hq:
    d, i = heapq.heappop(hq)
    if d > g[i]: continue
    for j, w in adj[i]:
        if d + w < g[j]: g[j] = d + w; heapq.heappush(hq, (g[j], j))
gm = max(x for x in g if x < math.inf); N = 14
# the centre line: the mean of each slice of the body by distance from the tail tip
P = []
for k in range(N + 1):
    lo, hi = (k - .5) / N * gm, (k + .5) / N * gm
    sl = [vw[i] for i in range(NV) if lo <= g[i] < hi]
    P.append(sum(sl, Vector()) / len(sl) if sl else (P[-1] if P else vw[tip]))
P[0] = vw[tip].copy()
# where the body leaves the ground: the root sits there; the tail chain runs back from it, the neck chain forward to the head
b0 = next(k for k in range(N + 1) if P[k].z > zlo + .28); b0 = max(2, b0 - 1)
print('APEP', gm, b0, [tuple(round(c, 2) for c in p) for p in P])
arm = bpy.data.armatures.new('ApepRig'); ao = bpy.data.objects.new('ApepRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
root = bone('root', P[b0], P[b0] + Vector((0, 0, .1)))
seg = {}   # segment k (P[k]..P[k+1]) -> its bone
par = root; TAIL = []
for k in range(b0, 0, -1):   # toward the tail tip
    n = f'tail_{b0 - k + 1:02d}'; par = bone(n, P[k], P[k - 1], par); seg[k - 1] = n; TAIL.append(n)
par = root; NECK = []
for k in range(b0, N):        # toward the head
    n = 'head' if k == N - 1 else f'body_{k - b0 + 1:02d}'; par = bone(n, P[k], P[k + 1], par); seg[k] = n; NECK.append(n)
# a weightless marker inside the open jaws, behind the fangs: the game hangs the venom froth on it and spits from it (Will, Dec 13)
_d = (P[N] - P[N - 1]); _d.z = 0; _d.normalize(); _m = P[N] - _d * .09; _m.z -= .05; bone('mouth', _m, _m + _d * .04, arm.edit_bones['head'])  # deep at the back of the jaws, behind the fangs
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_NAME')
groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n in seg.values()}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
for i in range(NV):
    if g[i] < math.inf: s = g[i] / gm * N                                  # position along the body
    else: s = min(range(N), key=lambda k: segd(vw[i], P[k], P[k + 1])) + .5   # loose bits (fangs, eyes): the nearest segment
    s = min(max(s, .5), N - .5)
    k0 = int(s - .5); f = s - .5 - k0; k1 = min(N - 1, k0 + 1)
    if k0 >= N - 2: k0 = k1 = N - 1; f = 0                                 # the head and jaws are one rigid piece
    groups[seg[k0]].add([i], 1 - f, 'ADD'); 
    if f > 0: groups[seg[k1]].add([i], f, 'ADD')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')
# ---------------------------------------------------------------- clips, baked frame by frame from world-axis turns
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
F = Vector((-1, 0, 0)); Z = Vector((0, 0, 1)); Y = Vector((0, 1, 0))
# a positive turn about F swings a hanging limb forward (toward -Y) and tips an upright bone back
# a positive turn about F tips an upright bone back; about Z, swings a bone sideways (the slither)
NT, NN = len(TAIL), len(NECK)
# the way the head looks (level), and the axis that pitches the raised body toward it: the strike's own axis
D = (P[N] - P[N - 2]); D.z = 0; D.normalize(); FW = Z.cross(D).normalized()   # a positive turn about FW tips the neck forward
def wave(q, t, amp, cyc=1, tail_gain=1.0, neck_amp=0):
    # a travelling wave from the neck back to the tail tip: each link turns about the vertical a little later than the one before
    w = 2 * math.pi * cyc * t
    for i, n in enumerate(TAIL): q[n] = wq(n, Z, amp * tail_gain * (.5 + i / NT) * math.sin(w - (i + 1) * .75))
    for i, n in enumerate(NECK[:-1]): q[n] = wq(n, Z, neck_amp * math.sin(w + (i + 1) * .6) * (1 - i / NN))
    q['head'] = wq('head', Z, -neck_amp * .8 * math.sin(w + .6))                     # the head stays steady, eyes on the foe
def idle(t):   # coiled and watchful: a small slither through the tail, the raised neck swaying, a flick of the head now and then
    q = {}; wave(q, t, .09, 2, 1, .05)
    br = (1 - math.cos(4 * math.pi * t)) / 2; q['_lift'] = Vector((0, .01 * br, 0))
    fl = math.sin(math.pi * min(1, max(0, (t - .55) / .08))) ** 2
    q['head'] = comb(q['head'], wq('head', FW, .12 * fl - .03 * br))
    return q
def walk(t):   # slithering forward: a big travelling wave through the back half and tail, the neck low and the head leading
    q = {}; wave(q, t, .5, 1, 1.25, .08)
    for i, n in enumerate(NECK[:-1]): q[n] = comb(wq(n, FW, .05), q[n])         # leaning into the move
    q['_lift'] = Vector((0, 0, .03 * math.sin(2 * math.pi * t)))
    return q
def attack(t):   # the strike: the neck coils back, then the head and neck shoot forward to bite and snap back; the body stays anchored
    if t < .3: k = -ease(t / .3)                       # draw back
    elif t < .4: k = -1 + 2.2 * ease((t - .3) / .1)    # strike: -1 -> 1.2, fast
    elif t < .55: k = 1.2                              # the bite holds
    else: k = 1.2 * (1 - ease((t - .55) / .45))        # back to guard
    jolt = .06 * math.sin(80 * t) * (.4 <= t < .55)
    q = {}
    for i, n in enumerate(NECK[:-1]):
        w = ((i + 1) / NN) ** 1.5; lw = 1 - i / max(1, NN - 2)
        # striking, the base of the raised body pitches forward and the upper neck straightens out, so the head travels
        # forward along its own line of sight; drawing back, the upper neck coils up and back
        q[n] = wq(n, FW, (.42 * lw - .32 * (1 - lw)) * k if k > 0 else .35 * k * w)
    q['head'] = wq('head', FW, (-.1 * k if k > 0 else -.25 * k) + jolt)           # the head stays level, jaws first
    q['_lift'] = Vector((0, 0, 0))
    return q
def hit(t):
    k = math.sin(math.pi * t); q = {}
    for i, n in enumerate(NECK): q[n] = wq(n, FW, -.12 * k)
    return q
def death(t):   # the raised body sinks and lies flat
    k = ease(t); q = {'_lift': Vector((0, -.05 * k, 0))}
    for i, n in enumerate(NECK): q[n] = wq(n, FW, .35 * k * (1 if i < 2 else .4))
    for i, n in enumerate(TAIL): q[n] = wq(n, Z, .2 * k * math.sin(i))
    return q
def taunt(t):   # blocked from her foe (Will, Dec 13): she rears up tall and shakes her head, the tail rattling
    e = ease(t / .25) if t < .25 else 1 if t < .75 else 1 - ease((t - .75) / .25)
    q = {}; wave(q, t, .12 * e, 6, 1.4, 0)
    for i, n in enumerate(NECK[:-1]):
        w = ((i + 1) / NN) ** 1.2; q[n] = wq(n, FW, -.32 * e * (1.2 - w))
    q['head'] = comb(wq('head', FW, .25 * e), wq('head', Z, .3 * math.sin(2 * math.pi * 5 * t) * e))
    q['_lift'] = Vector((0, .02 * e, 0))
    return q
def pose(fn, name, frames):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ao.animation_data_create(); ao.animation_data.action = act
    for f in range(frames + 1):
        q = fn(f / frames)
        for b in pb:
            b.rotation_quaternion = q.get(b.name, Quaternion()); b.keyframe_insert('rotation_quaternion', frame=f)
            if b.name == 'root': b.location = q.get('_lift', Vector()); b.keyframe_insert('location', frame=f)
    ao.animation_data.action = None
for fn, name, n in [(idle, 'idle', 90), (walk, 'walk', 30), (attack, 'attack', 30), (hit, 'hit', 12), (death, 'death', 40), (taunt, 'taunt', 36)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
