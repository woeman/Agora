# Rig the Meshy Karkadann (a heavy one-horned beast): spine, neck, head, horn, tail and four leg chains, smooth distance
# weights, seven baked clips. The attack drops the head low and gores upward so the horn reads (Will, Dec 13).
# Run: python -I blender/karkadann-rig.py -- <meshy karkadann.glb> bestiary/models/karkadann.glb blender/karkadann.blend
import bpy, sys, math
from mathutils import Vector, Quaternion, Matrix
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Karkadann'; ob.data.name = 'Karkadann'
# Meshy laid him on a diagonal; turn him so his head points down Blender -Y (forward in the game)
U0 = Vector((-.7876, -.6162, 0)); C0 = Vector((-.195, .086, 0))
R = Matrix.Rotation(math.atan2(-1, 0) - math.atan2(U0.y, U0.x), 4, 'Z')
mw = ob.matrix_world.copy(); ob.parent = None; ob.data.transform(R @ mw); ob.matrix_world = Matrix()
vw = [v.co.copy() for v in ob.data.vertices]
U = Vector((0, -1, 0)); V = Vector((1, 0, 0)); Z = Vector((0, 0, 1)); C = (R @ C0.to_4d()).to_3d()
W = lambda u, v, z: C + U * u + V * v + Z * z
uvz = lambda p: ((p - C).dot(U), (p - C).dot(V), p.z)
UVZ = [uvz(p) for p in vw]
def mid_v(u, z, r=.08):
    vs = [v for (pu, v, pz) in UVZ if abs(pu - u) < r and abs(pz - z) < r]
    return (min(vs) + max(vs)) / 2 if vs else 0
def at(u, z): return W(u, mid_v(u, z), z)
zmin = min(p.z for p in vw)
GUESS = {'front_leg_L': (.37, .22), 'front_leg_R': (.76, -.08), 'hind_leg_L': (-.67, .14), 'hind_leg_R': (-.4, -.22)}
low = [(u, v) for u, v, z in UVZ if z < zmin + .06]
feet = {k: Vector(g) for k, g in GUESS.items()}
for _ in range(25):
    grp = {k: [] for k in feet}
    for u, v in low: grp[min(feet, key=lambda k: (Vector((u, v)) - feet[k]).length)].append(Vector((u, v)))
    feet = {k: (sum(g, Vector((0, 0))) / len(g) if g else feet[k]) for k, g in grp.items()}
print('FEET', {k: (round(f.x, 2), round(f.y, 2)) for k, f in feet.items()})
arm = bpy.data.armatures.new('KarkadannRig'); ao = bpy.data.objects.new('KarkadannRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
pelvis = at(-.5, .0); midb = at(.0, .05); chest = at(.38, .08)
root = bone('root', pelvis, pelvis + Z * .15)
sp1 = bone('spine_01', pelvis, midb, root); sp2 = bone('spine_02', midb, chest, sp1)
n1 = bone('neck_01', chest, at(.58, .12), sp2); n2 = bone('neck_02', at(.58, .12), at(.72, .1), n1)
hd = bone('head', at(.72, .1), W(1.04, mid_v(1.0, -.1), -.1), n2)   # runs down to the muzzle, which hangs low
horn0 = W(.88, mid_v(.88, .3), .3); bone('horn', horn0, W(.62, mid_v(.62, .68, .1), .68), hd)
tp = [at(-.85, .12), at(-1.0, -.06), at(-1.15, -.22), W(-1.27, .25, -.3)]
par = root
for i in range(len(tp) - 1): par = bone(f'tail_{i + 1:02d}', tp[i], tp[i + 1], par)
for k, f in feet.items():
    front = k.startswith('front'); side = 1 if k.endswith('L') else -1
    # joints follow the leg itself (Will, Dec 13: the old guesses sat off the legs, so they folded badly): the middle of the leg
    # measured in slices at the hip or shoulder, the knee and the ankle, so each bends where the model's own joint is
    def cs(h, r=.2):
        sl = [(u, v) for u, v, z in UVZ if abs(z - h) < .03 and (Vector((u, v)) - f).length < r]
        return Vector((sum(a for a, _ in sl) / len(sl), sum(b for _, b in sl) / len(sl))) if sl else f
    t_, k_, a_ = cs(-.12), cs(-.4), cs(zmin + .13, .15)
    top = W(t_.x, t_.y, -.12); knee = W(k_.x, k_.y, -.4); ankle = W(a_.x, a_.y, zmin + .13); foot = W(f.x, f.y, zmin + .02)
    p = bone(f'{k}_01', top, knee, sp2 if front else root); p = bone(f'{k}_02', knee, ankle, p); bone(f'{k}_03', ankle, foot + U * .08, p)
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_NAME')
bones = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
LEGS = [n for n in bones if 'leg' in n]; TAILB = [n for n in bones if n.startswith('tail_')]
groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n in bones}
for v, (u, vv, z) in zip(ob.data.vertices, UVZ):
    p = v.co
    near_leg = min(segd(p, *bones[k]) for k in LEGS)
    if z > .3 and u > .5: pool = ['horn', 'head']                      # the horn and brow ride the head, never the neck
    elif u > .78 and z > -.45: pool = ['horn', 'head', 'neck_02']     # the muzzle hangs beside his right foreleg; it must never follow the leg (Will, Dec 13)
    elif z < -.4 and near_leg < .18: pool = LEGS
    elif u < -.88 and min(segd(p, *bones[k]) for k in TAILB) < .07: pool = TAILB + ['spine_01']   # only the tail itself swings
    else: pool = [n for n in bones if n != 'root' and n not in TAILB]   # the rump and its armour stay on the spine (Will, Dec 13)
    ds = sorted((segd(p, *bones[k]), k) for k in pool)[:3]
    ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
    for (d, k), w in zip(ds, ws): groups[k].add([v.index], w / s_, 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=5)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
# the whole face, snout, brow and horn are bolted to the head bone alone, so nothing from the neck, legs or spine can
# bend them: his face stays solid in every move (Will, Dec 13)
for v, (u, vv, z) in zip(ob.data.vertices, UVZ):
    if u > .8 or (u > .62 and z > .3):
        for g in list(v.groups): ob.vertex_groups[g.group].remove([v.index])
        groups['head'].add([v.index], 1., 'REPLACE')
# Meshy splits the mesh along its texture seams into twin vertices at the same spot; smoothing gave twins different weights,
# so the seams pulled apart into see-through cracks when his hind legs moved (Will, Dec 13). Every twin now shares one weight set.
import collections
twins = collections.defaultdict(list)
for v in ob.data.vertices: twins[tuple(round(c, 5) for c in v.co)].append(v.index)
names = [g.name for g in ob.vertex_groups]
for idx in twins.values():
    if len(idx) < 2: continue
    acc = collections.defaultdict(float)
    for i in idx:
        for g in ob.data.vertices[i].groups: acc[g.group] += g.weight / len(idx)
    for i in idx:
        for g in list(ob.data.vertices[i].groups): ob.vertex_groups[g.group].remove([i])
        for gi, w in acc.items():
            if w > 1e-4: ob.vertex_groups[gi].add([i], w, 'REPLACE')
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
P = V   # a positive turn about P dips the nose down (U turns toward -Z)
TAIL = ['tail_01', 'tail_02', 'tail_03']
def legs(q, k, swing, lift, bend=0):
    front = k.startswith('front')
    q[k + '_01'] = wq(k + '_01', V, -swing)
    q[k + '_02'] = wq(k + '_02', V, (1 if front else -1) * (lift * .8 + bend))
    q[k + '_03'] = wq(k + '_03', V, -lift * .5)
def pose(fn, name, frames):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ao.animation_data_create(); ao.animation_data.action = act
    for f in range(frames + 1):
        q = fn(f / frames)
        for b in pb:
            b.rotation_quaternion = q.get(b.name, Quaternion()); b.keyframe_insert('rotation_quaternion', frame=f)
            if b.name == 'root': b.location = q.get('_lift', Vector()); b.keyframe_insert('location', frame=f)
    ao.animation_data.action = None
def swish(q, w, amp, up=0):
    for i, n in enumerate(TAIL): q[n] = comb(wq(n, Z, amp * (.5 + .25 * i) * math.sin(w - i * .8)), wq(n, V, up))
def head(q, pitch, yaw=0, neck=1):
    q['neck_01'] = comb(wq('neck_01', P, pitch * .35 * neck), wq('neck_01', Z, yaw * .3))
    q['neck_02'] = comb(wq('neck_02', P, pitch * .35 * neck), wq('neck_02', Z, yaw * .3))
    q['head'] = comb(wq('head', P, pitch * .5), wq('head', Z, yaw * .5))
def bump(t, a, b): return math.sin(math.pi * min(1, max(0, (t - a) / (b - a))))
def idle(t):   # breathing, a snort with a toss of the head, a hoof stamp, the tail flicking
    w = 2 * math.pi * t; br = (1 - math.cos(2 * w)) / 2; q = {'_lift': Vector((0, .015 * br, 0))}
    q['spine_02'] = wq('spine_02', P, -.03 * br)
    snort = bump(t, .18, .3); toss = bump(t, .3, .46)
    head(q, .08 * math.sin(w) + .12 * snort - .35 * toss, .15 * math.sin(w + .7) + .2 * toss)
    stamp = bump(t, .6, .74)                                    # the right forefoot lifts and strikes the ground twice
    legs(q, 'front_leg_R', .2 * stamp, 1.3 * stamp); legs(q, 'front_leg_L', 0, 0, .08 * br)
    stamp2 = bump(t, .78, .88); legs(q, 'front_leg_R', .18 * (stamp + stamp2), 1.3 * max(stamp, stamp2))
    sc1 = bump(t, .36, .48); sc2 = bump(t, .04, .15)            # the back hooves shift and scuff too (Will, Dec 13)
    legs(q, 'hind_leg_L', -.3 * sc1, 1.0 * sc1); legs(q, 'hind_leg_R', -.25 * sc2, .9 * sc2)
    swish(q, 3 * w, .35)
    return q
def walk(t):   # a heavy stride: diagonal pairs together, every leg lifting high, the body rolling and the head nodding
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .035 * (1 - math.cos(2 * w)) / 2, 0))}
    for k, ph in [('front_leg_L', 0), ('hind_leg_R', 0), ('front_leg_R', math.pi), ('hind_leg_L', math.pi)]:
        hind = k.startswith('hind'); s = math.sin(w + ph)
        legs(q, k, (.62 if hind else .55) * s, (1.2 if hind else 1.1) * max(0, math.cos(w + ph)), .1 * (1 - abs(s)))
    q['spine_01'] = comb(wq('spine_01', Z, .1 * math.sin(w)), wq('spine_01', U, .08 * math.sin(w)))
    q['spine_02'] = comb(wq('spine_02', Z, -.08 * math.sin(w)), wq('spine_02', U, -.05 * math.sin(w)))
    head(q, .12 * math.sin(2 * w + 1), .06 * math.sin(w))
    swish(q, w + math.pi, .3)
    return q
def gore(hook, rise):   # nose right down to the ground with the horn levelled, a beat, then a hard upward swing of the horn
    def f(t):          # (Will, Dec 13); hook turns the swing off to one side, rise sets how high it finishes
        if t < .3: k = 1.35 * ease(t / .3)
        elif t < .4: k = 1.35
        elif t < .55: k = 1.35 - (1.35 + rise) * ease((t - .4) / .15)
        elif t < .65: k = -rise
        else: k = -rise * (1 - ease((t - .65) / .35))
        up = max(0, -k); dn = max(0, k); q = {'_lift': Vector((0, .07 * up - .05 * dn, 0))}
        head(q, .7 * k, hook * (1.1 * up - .7 * dn), 1)   # winds up across to the other side, then sweeps clearly through
        q['root'] = comb(wq('root', P, -.12 * up + .06 * dn), wq('root', U, -hook * .22 * up + hook * .1 * dn), wq('root', Z, hook * (.35 * up - .2 * dn)))   # forequarters dip, then rear and twist into it
        q['spine_02'] = wq('spine_02', P, .1 * dn - .1 * up)
        for leg in ('front_leg_L', 'front_leg_R'): legs(q, leg, .35 * up - .2 * dn, .75 * up, .55 * dn)
        for i_, leg in enumerate(('hind_leg_L', 'hind_leg_R')): legs(q, leg, -.45 * up, .5 * bump(t, .42 + .06 * i_, .62 + .06 * i_), .35 * dn + .3 * up)   # the back legs drive him up into it
        swish(q, 2 * math.pi * t * 1.5, .15 + .25 * up, .2 * up)
        return q
    return f
def bash(t):   # his special: he backs up a few steps with the head raised, then charges in and drives the head down in a huge bash
    back = ease(t / .35) if t < .35 else 1 - ease((t - .35) / .2) if t < .55 else 0
    lunge = ease((t - .45) / .15) if t < .6 else 1 - ease((t - .7) / .3) if t >= .7 else 1
    hit_ = bump(t, .52, .72); q = {'_lift': Vector((0, .1 * hit_, -.28 * back + .3 * lunge))}
    raise_ = bump(t, .05, .55)
    head(q, -.6 * raise_ + 1.2 * hit_, .15 * math.sin(40 * t) * hit_, 1.2)
    q['root'] = wq('root', P, -.18 * raise_ + .2 * hit_)
    step = math.sin(2 * math.pi * t / .175) if t < .35 else math.sin(2 * math.pi * t / .1) if t < .6 else 0
    for k_, ph in [('front_leg_L', 0), ('hind_leg_R', 0), ('front_leg_R', math.pi), ('hind_leg_L', math.pi)]:
        legs(q, k_, (-.35 if t < .35 else .55) * math.sin(2 * math.pi * t / (.175 if t < .35 else .1) + ph) * (t < .6), .9 * max(0, math.cos(2 * math.pi * t / (.175 if t < .35 else .1) + ph)) * (t < .6), .4 * hit_)
    swish(q, 2 * math.pi * t * 3, .3 + .4 * hit_, .3 * hit_)
    return q
def taunt(t):   # paws the ground twice, then a big head shake and snort
    p1 = bump(t, .05, .25); p2 = bump(t, .28, .48); sh = bump(t, .55, .9)
    q = {'_lift': Vector((0, .02 * sh, 0))}
    if p1 > 1e-6: legs(q, 'front_leg_L', .45 * p1, 1.4 * p1)   # each forefoot paws in turn
    if p2 > 1e-6: legs(q, 'front_leg_R', .45 * p2, 1.4 * p2)
    head(q, .35 * (p1 + p2) * .5 - .2 * sh, .45 * sh * math.sin(12 * math.pi * t), 1)
    k1 = bump(t, .55, .7); k2 = bump(t, .7, .86)                 # then each back hoof kicks the dirt out behind him
    legs(q, 'hind_leg_L', -.5 * k1, .9 * k1, .15 * (p1 + p2)); legs(q, 'hind_leg_R', -.5 * k2, .9 * k2, .15 * (p1 + p2))
    swish(q, 6 * math.pi * t, .5)
    return q
def hit(t):
    k = ease(t / .25) if t < .25 else 1 - ease((t - .25) / .75); q = {}
    head(q, -.25 * k, .15 * k); q['spine_02'] = wq('spine_02', P, -.05 * k); swish(q, 0, 0, .15 * k)
    return q
def death(t):   # the legs fold, the body sinks onto its side, the head drops
    k = ease(t); q = {'_lift': Vector((0, -.32 * k, 0))}
    for leg in feet: legs(q, leg, 0, 0, 1.0 * k)
    q['spine_01'] = wq('spine_01', U, .35 * k); q['spine_02'] = wq('spine_02', U, .2 * k)
    head(q, .45 * k, .2 * k); swish(q, 0, 0, .15 * k)
    return q
for fn, name, n in [(idle, 'idle', 150), (walk, 'walk', 30), (gore(0, .75), 'attack', 27), (gore(1, .6), 'attack2', 27), (gore(-1, .6), 'attack3', 27), (gore(0, 1.0), 'attack4', 30), (bash, 'cast', 54), (taunt, 'taunt', 45), (hit, 'hit', 12), (death, 'death', 40)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
