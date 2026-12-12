# Rig the Meshy Pazuzu (the winged wind demon) as a humanoid with two wing chains and a tail, smooth distance weights
# (Meshy's fused shell) and baked clips. Will (Dec 13): his wings never stop beating, in idle too, and every move forward
# is driven by a big down-stroke (the body surges on the down-stroke and eases on the up-stroke). He is ranged (West Wind),
# so his attack is a wind-up with the wings raised and swept back, then a great clap forward that throws the gust.
# Run: python -I blender/pazuzu-rig.py -- <meshy pazuzu.glb> bestiary/models/pazuzu.glb blender/pazuzu.blend
import bpy, sys, math
from mathutils import Vector, Quaternion
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Pazuzu'; ob.data.name = 'Pazuzu'
vw = [ob.matrix_world @ v.co for v in ob.data.vertices]
# he faces -Y; his right side is at -X; joints read off front and side renders as (x, z), depth found from the mesh
def at(x, z, r=.06, y=None):
    if y is not None: return Vector((x, y, z))
    ys = [p.y for p in vw if abs(p.x - x) < r and abs(p.z - z) < r]
    return Vector((x, (min(ys) + max(ys)) / 2 if ys else 0, z))
arm = bpy.data.armatures.new('PazuzuRig'); ao = bpy.data.objects.new('PazuzuRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
pel = at(0, -.25)
root = bone('root', pel, pel + Vector((0, 0, .12)))
sp1 = bone('spine_01', pel, at(0, .05), root); sp2 = bone('spine_02', at(0, .05), at(0, .32), sp1)
nk = bone('neck', at(0, .32), at(0, .45), sp2); bone('head', at(0, .45), at(0, .7), nk)
for s, k in (('R', -1), ('L', 1)):
    a1 = bone(f'arm_{s}_01', at(.27 * k, .33), at(.38 * k, .08), sp2); a2 = bone(f'arm_{s}_02', at(.38 * k, .08), at(.42 * k, -.2), a1)
    bone(f'hand_{s}', at(.42 * k, -.2), at(.42 * k, -.36), a2)
    l1 = bone(f'leg_{s}_01', at(.12 * k, -.28), at(.2 * k, -.48), root); l2 = bone(f'leg_{s}_02', at(.2 * k, -.48), at(.17 * k, -.72), l1)
    bone(f'foot_{s}', at(.17 * k, -.72), at(.17 * k, -.86), l2)
    w1 = bone(f'wing_{s}_01', Vector((.3 * k, .02, .4)), at(.62 * k, .55, .08), sp2); bone(f'wing_{s}_02', at(.62 * k, .55, .08), at(.98 * k, .84, .08), w1)
TP = [Vector((0, .08, -.3)), Vector((0, .2, -.42)), Vector((0, .38, -.57)), Vector((0, .62, -.49))]
t1 = bone('tail_01', TP[0], TP[1], root); t2 = bone('tail_02', TP[1], TP[2], t1); bone('tail_03', TP[2], TP[3], t2)
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_NAME')
bones = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n in bones}
WING = lambda s: [f'wing_{s}_01', f'wing_{s}_02']
BODY = [k for k in bones if k != 'root' and not k.startswith(('wing_', 'tail_'))]
for v in ob.data.vertices:
    p = ob.matrix_world @ v.co; s = 'R' if p.x < 0 else 'L'
    if (abs(p.x) > .55 and p.z > -.15) or (abs(p.x) > .38 and p.z > -.05 and p.y > -.06): pool = WING(s) + (['spine_02'] if abs(p.x) < .45 else [])  # the wings move only with the wing bones
    elif p.z > .42 and abs(p.x) < .3: pool = ['neck', 'head']                     # head, horns and ears
    elif p.y > .12 and p.z < -.15 and abs(p.x) < .25: pool = ['tail_01', 'tail_02', 'tail_03', 'spine_01']
    else: pool = BODY
    ds = sorted((segd(p, *bones[k]), k) for k in pool)[:3]
    ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
    for (d, k), w in zip(ds, ws): groups[k].add([v.index], w / s_, 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=3)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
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
# a positive turn about F swings a hanging limb forward (toward -Y) and tips an upright bone back.
# Wings: a turn about Y lifts the right wing (at -X), one about Z sweeps it forward; the left wing takes the opposite signs.
def wings(q, up, fwd=0, lag=.35, tipk=.6):
    for s, k in (('R', 1), ('L', -1)):
        q[f'wing_{s}_01'] = comb(wq(f'wing_{s}_01', Y, k * up), wq(f'wing_{s}_01', Z, k * fwd))
        # the outer wing curls in as the wing sweeps forward, cupping the air (Will, Dec 13)
        q[f'wing_{s}_02'] = comb(wq(f'wing_{s}_02', Y, k * tipk * lag), wq(f'wing_{s}_02', Z, k * .7 * max(0, fwd)))
def beat(u):   # one wingbeat over u in 0..1: a hard, fast down-stroke (0..0.42) and a slower recovery up-stroke
    if u < .42: k = ease(u / .42); return .95 - 1.75 * k, 1                          # up high -> well down
    k = ease((u - .42) / .58); return -.8 + 1.75 * k, -1                              # back up
HOVER = .17   # he flies a little higher (Will, Dec 13)
def dangle(q, u, g=1., base=0.):   # limbs hang loose and swing after each flap: they trail the body's rise, the lower parts trailing further (Will, Dec 13)
    w = 2 * math.pi * u; g *= .3   # only a small droop on each flap, not a big swing (Will, Dec 13)
    for s, k in (('R', 1), ('L', -1)):
        q[f'leg_{s}_01'] = comb(wq(f'leg_{s}_01', F, -.25 + base + g * .32 * math.sin(w - 2.6)), wq(f'leg_{s}_01', Y, k * g * .08 * math.sin(w - 2.9)))
        q[f'leg_{s}_02'] = wq(f'leg_{s}_02', F, .35 + g * .42 * math.sin(w - 3.3))
        q[f'foot_{s}'] = wq(f'foot_{s}', F, .2 + g * .45 * math.sin(w - 3.9))
        q[f'arm_{s}_01'] = comb(wq(f'arm_{s}_01', F, .15 + g * .3 * math.sin(w - 2.5)), wq(f'arm_{s}_01', Y, k * g * .14 * math.sin(w - 2.8)))
        q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, .25 + g * .38 * math.sin(w - 3.2))
        q[f'hand_{s}'] = wq(f'hand_{s}', F, .15 + g * .4 * math.sin(w - 3.8))
def idle(t):   # two beats a loop, gentler: hovering, the body bobbing up on each down-stroke
    q = {}; u = (2 * t) % 1; a, ph = beat(u); a *= .95
    lag = .5 * math.sin(2 * math.pi * u - 1.1)                                      # the outer wing trails the stroke
    wings(q, a + .1, .32 * math.sin(2 * math.pi * u), lag)
    q['_lift'] = Vector((0, .09 * math.sin(2 * math.pi * u - 2.2), 0))
    q['spine_02'] = wq('spine_02', F, .05 * math.sin(2 * math.pi * u - 1.5)); q['head'] = wq('head', F, -.06 * math.sin(2 * math.pi * u - 1.5))
    dangle(q, u, 1)
    for i, n in enumerate(('tail_01', 'tail_02', 'tail_03')): q[n] = wq(n, Z, .18 * math.sin(2 * math.pi * t * 2 - i * .9))
    return q
def walk(t):   # moving: one great beat per cycle; the down-stroke drives him forward and up, the up-stroke eases him
    q = {}; a, ph = beat(t); lag = .7 * math.sin(2 * math.pi * t - 1.0)
    wings(q, a * 1.35, .5 * math.sin(2 * math.pi * t), lag, .7)
    drive = math.sin(math.pi * min(1, t / .5)) if t < .5 else 0                     # the surge, during the down-stroke
    q['_lift'] = Vector((0, .07 * drive - .02, .1 * drive - .03))
    q['spine_01'] = wq('spine_01', F, -.18 - .12 * drive); q['spine_02'] = wq('spine_02', F, -.08 * drive); q['head'] = wq('head', F, .2 + .1 * drive)
    dangle(q, t, 1.25, -.3)
    for i, n in enumerate(('tail_01', 'tail_02', 'tail_03')): q[n] = comb(wq(n, F, -.2 * drive), wq(n, Z, .25 * math.sin(2 * math.pi * t - i * .9)))
    return q
def attack(t):   # West Wind: wings raised and swept back, then a huge clap forward and down that throws the gust, arms flung out
    K = [(0, .1, 0, 0, 0, 0), (.4, 1.15, -.55, -.25, .2, -.15), (.52, -.7, .95, .5, -.3, .35), (.7, -.6, .85, .45, -.28, .3), (1, .1, 0, 0, 0, 0)]
    for i in range(len(K) - 1):
        if K[i][0] <= t <= K[i + 1][0]: k0, k1 = K[i], K[i + 1]; break
    u = (t - k0[0]) / (k1[0] - k0[0]); u = u * u if k0[0] == .4 else ease(u)
    up, fw, arm_, sp, hd = [a + (b - a) * u for a, b in zip(k0[1:], k1[1:])]
    q = {'_lift': Vector((0, .04 * max(0, up), .16 * max(0, fw) - .05 * max(0, up - .1)))}   # he drives forward with the clap
    wings(q, up, fw, -.5 * fw, .8)
    q['spine_01'] = wq('spine_01', F, sp); q['spine_02'] = wq('spine_02', F, sp); q['head'] = wq('head', F, hd)
    for s, k in (('R', 1), ('L', -1)):
        q[f'arm_{s}_01'] = comb(wq(f'arm_{s}_01', F, .2 + 1.6 * arm_), wq(f'arm_{s}_01', Y, k * .3 * arm_)); q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, .3 * arm_)
        q[f'leg_{s}_01'] = wq(f'leg_{s}_01', F, -.3); q[f'leg_{s}_02'] = wq(f'leg_{s}_02', F, .35)
    return q
def hit(t):
    k = math.sin(math.pi * t); q = {'_lift': Vector((0, -.03 * k, .04 * k))}
    wings(q, .5 * k, -.3 * k); q['spine_02'] = wq('spine_02', F, .25 * k); q['head'] = wq('head', F, .3 * k)
    return q
def death(t):   # the wings fold and he drops
    k = ease(t); q = {'_lift': Vector((0, -.3 * k, 0))}
    wings(q, -.9 * k, -.6 * k, -.3 * k)
    for s in 'RL': q[f'leg_{s}_01'] = wq(f'leg_{s}_01', F, .9 * k); q[f'leg_{s}_02'] = wq(f'leg_{s}_02', F, -1.4 * k)
    q['spine_02'] = wq('spine_02', F, -.5 * k); q['head'] = wq('head', F, -.4 * k)
    return q
def taunt(t):   # blocked from his foe (Will, Dec 13): wings flung wide and held up, quivering, the head thrust out in a hiss
    e = ease(t / .2) if t < .2 else 1 if t < .78 else 1 - ease((t - .78) / .22)
    qv = .08 * math.sin(2 * math.pi * 9 * t) * e
    q = {'_lift': Vector((0, .05 * e, 0))}
    wings(q, 1.05 * e + qv, -.35 * e, .3 * e, .8)
    q['spine_02'] = wq('spine_02', F, .18 * e); q['head'] = comb(wq('head', F, -.3 * e), wq('head', Z, .1 * math.sin(2 * math.pi * 5 * t) * e))
    for s, k in (('R', 1), ('L', -1)):
        q[f'arm_{s}_01'] = comb(wq(f'arm_{s}_01', F, .6 * e), wq(f'arm_{s}_01', Y, k * .5 * e)); q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, .5 * e)
        q[f'leg_{s}_01'] = wq(f'leg_{s}_01', F, -.25); q[f'leg_{s}_02'] = wq(f'leg_{s}_02', F, .3)
    return q
def pose(fn, name, frames):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ao.animation_data_create(); ao.animation_data.action = act
    for f in range(frames + 1):
        q = fn(f / frames)
        for b in pb:
            b.rotation_quaternion = q.get(b.name, Quaternion()); b.keyframe_insert('rotation_quaternion', frame=f)
            if b.name == 'root': b.location = q.get('_lift', Vector()) + Vector((0, HOVER * (1 - (ease(f / frames) if name == 'death' else 0)), 0)); b.keyframe_insert('location', frame=f)
    ao.animation_data.action = None
for fn, name, n in [(idle, 'idle', 60), (walk, 'walk', 24), (attack, 'attack', 36), (hit, 'hit', 12), (death, 'death', 40), (taunt, 'taunt', 36)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
