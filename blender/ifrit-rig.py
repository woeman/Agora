# Rig the Meshy Ifrit (a fire jinn whose lower body is a column of flame): hips, spine, neck, head, two arms and a four-bone
# flame tail, with smooth distance weights and baked clips. He floats: the idle bobs him up and down (Will, Dec 13), the tail
# streams and sways, and his attack hurls fire from both fists. The flicker of the flames and his hair is a shader (bestiary/js/flames.js).
# Run: python -I blender/ifrit-rig.py -- <meshy ifrit.glb> bestiary/models/ifrit.glb blender/ifrit.blend
import bpy, sys, math
from mathutils import Vector, Quaternion
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Ifrit'; ob.data.name = 'Ifrit'
vw = [ob.matrix_world @ v.co for v in ob.data.vertices]
# he faces -Y; his right hand is at -X; joints read off front-view renders as (x, z), depth found from the mesh
def at(x, z, r=.06):
    ys = [p.y for p in vw if abs(p.x - x) < r and abs(p.z - z) < r]
    return Vector((x, (min(ys) + max(ys)) / 2 if ys else 0, z))
arm = bpy.data.armatures.new('IfritRig'); ao = bpy.data.objects.new('IfritRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
pel = at(.03, -.14)
root = bone('root', pel, pel + Vector((0, 0, .12)))
sp1 = bone('spine_01', pel, at(.03, .1), root); sp2 = bone('spine_02', at(.03, .1), at(.03, .38), sp1)
nk = bone('neck', at(.03, .38), at(.03, .55), sp2); bone('head', at(.03, .55), at(.03, .9), nk)
J = {'R': [(-.27, .38), (-.5, .08), (-.5, -.12), (-.5, -.24)], 'L': [(.33, .38), (.52, .05), (.55, -.12), (.55, -.24)]}
for s, (sh, el, wr, hd) in J.items():
    a1 = bone(f'arm_{s}_01', at(*sh), at(*el), sp2); a2 = bone(f'arm_{s}_02', at(*el), at(*wr), a1); bone(f'hand_{s}', at(*wr), at(*hd), a2)
TP = [(.03, -.14), (.03, -.3), (-.08, -.46), (-.03, -.66), (.08, -.9)]
par = root
for i in range(4): par = bone(f'tail_{i + 1:02d}', at(*TP[i]), at(*TP[i + 1]), par)
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_NAME')
bones = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n in bones}
TAIL = [f'tail_{i:02d}' for i in range(1, 5)]
for v in ob.data.vertices:
    p = ob.matrix_world @ v.co
    pool = [k for k in bones if k != 'root']
    if p.z < -.2 and abs(p.x - .03) < .32: pool = TAIL + ['spine_01']                                            # below the sash it is all flame
    elif p.z < .05 and -.35 < p.x < .4: pool = [k for k in pool if not k.startswith(('arm_', 'hand_'))]  # the sash never follows the arms
    if p.z > .5 and abs(p.x - .03) < .3: pool = ['neck', 'head', 'spine_02']             # head, horns and flaming hair
    ds = sorted((segd(p, *bones[k]), k) for k in pool)[:3]
    ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
    for (d, k), w in zip(ds, ws): groups[k].add([v.index], w / s_, 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=4)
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
def tail(q, w, amp, back=0):   # the flame column sways in a travelling wave and streams back when he moves
    for i, n in enumerate(TAIL): q[n] = comb(wq(n, Y, amp * (.5 + .25 * i) * math.sin(w - i * .9)), wq(n, F, back * (i + 1) / 4 + amp * .4 * math.sin(w * 1.3 - i * .7)))
def idle(t):   # floating: a slow bob up and down (Will), the arms drifting, the tail swaying, a scowl that turns
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .07 * math.sin(2 * w), 0))}
    q['spine_02'] = wq('spine_02', F, .04 * math.sin(2 * w + 1)); q['head'] = wq('head', Z, .15 * math.sin(w + .5))
    for s, ph in (('R', 0), ('L', 1.7)): q[f'arm_{s}_01'] = wq(f'arm_{s}_01', F, .08 * math.sin(2 * w + ph)); q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, .15 + .08 * math.sin(2 * w + ph + .6))
    tail(q, 2 * w, .22)
    return q
def walk(t):   # he glides: leaning into the move, the arms pumping, the flame streaming out behind
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .05 + .04 * math.sin(2 * w), 0))}
    q['spine_01'] = wq('spine_01', F, -.15); q['spine_02'] = comb(wq('spine_02', F, -.06), wq('spine_02', Z, .12 * math.sin(w)))
    for s, ph in (('R', 0), ('L', math.pi)):
        q[f'arm_{s}_01'] = wq(f'arm_{s}_01', F, .55 * math.sin(w + ph)); q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, .5 + .3 * max(0, math.sin(w + ph)))
    q['head'] = wq('head', F, .1); tail(q, 2 * w, .3, .35)
    return q
def attack(t):   # both fists drawn back, then thrust out together as he hurls the fire, a recoil, and back
    if t < .4: k = ease(t / .4)
    elif t < .52: k = 1 - 2 * ease((t - .4) / .12)
    elif t < .66: k = -1
    else: k = -(1 - ease((t - .66) / .34))
    back, out = max(0, k), max(0, -k); q = {'_lift': Vector((0, .06 * back, 0))}
    for s, sd in (('R', 1), ('L', -1)):
        q[f'arm_{s}_01'] = comb(wq(f'arm_{s}_01', F, -.5 * back + 1.45 * out), wq(f'arm_{s}_01', Y, sd * .35 * back))
        q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, 1.3 * back + .1 * out)
    q['spine_02'] = wq('spine_02', F, .22 * back - .25 * out); q['spine_01'] = wq('spine_01', F, .1 * back - .12 * out)
    q['head'] = wq('head', F, .12 * back - .15 * out); tail(q, 10 * t, .18 + .2 * out, .3 * back - .25 * out)
    return q
def hit(t):
    k = math.sin(math.pi * t); q = {'_lift': Vector((0, .03 * k, 0))}
    q['spine_02'] = wq('spine_02', F, .3 * k); q['head'] = wq('head', F, .3 * k); tail(q, 0, 0, -.3 * k)
    for s in 'RL': q[f'arm_{s}_01'] = wq(f'arm_{s}_01', F, -.35 * k)
    return q
def death(t):
    k = ease(t); q = {'_lift': Vector((0, -.3 * k, 0))}
    q['spine_02'] = wq('spine_02', F, -.5 * k); q['head'] = wq('head', F, -.4 * k); tail(q, 0, 0, .4 * k)
    for s in 'RL': q[f'arm_{s}_01'] = wq(f'arm_{s}_01', F, .4 * k)
    return q
def taunt(t):   # blocked from his foe (Will, Dec 13): arms flung wide, chest thrown out, his fire flaring up tall
    e = ease(t / .2) if t < .2 else 1 if t < .75 else 1 - ease((t - .75) / .25)
    q = {'_lift': Vector((0, .1 * e, 0))}
    for s, sd in (('R', 1), ('L', -1)): q[f'arm_{s}_01'] = comb(wq(f'arm_{s}_01', F, .9 * e), wq(f'arm_{s}_01', Y, sd * -.8 * e)); q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, .3 * e)
    q['spine_02'] = wq('spine_02', F, .25 * e); q['spine_01'] = wq('spine_01', F, .1 * e); q['head'] = comb(wq('head', F, .2 * e), wq('head', Z, .12 * math.sin(2 * math.pi * 3 * t) * e))
    tail(q, 14 * t, .2 + .25 * e, -.25 * e)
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
for fn, name, n in [(idle, 'idle', 120), (walk, 'walk', 40), (attack, 'attack', 30), (hit, 'hit', 12), (death, 'death', 40), (taunt, 'taunt', 36)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
