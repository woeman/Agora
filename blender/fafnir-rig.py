# Rig the Meshy Fafnir (a wingless, four-legged dragon): spine, neck, head, tail and four leg chains,
# smooth distance weights (bone heat gives up on Meshy's fused single shell), six baked clips.
# Run: python -I blender/fafnir-rig.py -- <meshy fafnir.glb> bestiary/models/fafnir.glb blender/fafnir.blend
import bpy, sys, math
from mathutils import Vector, Quaternion, Matrix
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Fafnir'; ob.data.name = 'Fafnir'
# Meshy baked a curl of smoke onto his mouth (Will, Dec 13): cut it away; animated smoke and embers replace it in the game
import bmesh
_bm = bmesh.new(); _bm.from_mesh(ob.data); _mw = ob.matrix_world
_in = lambda v: (lambda p: -.33 < p.y < -.07 and .23 < p.z < .63 and (p.x < -.575 or (p.x < -.475 and p.z < .42)))(_mw @ v.co)   # the curl only, not the cheek frills beside it
_cut = [f for f in _bm.faces if all(_in(v) for v in f.verts)]
bmesh.ops.delete(_bm, geom=_cut, context='FACES'); bmesh.ops.delete(_bm, geom=[v for v in _bm.verts if not v.link_faces], context='VERTS')
_bm.to_mesh(ob.data); _bm.free(); print('SMOKE_CUT', len(_cut))
vw = [ob.matrix_world @ v.co for v in ob.data.vertices]
# the body lies at an angle in the file: U points along it toward the head, V to the dragon's left, Z up
U = Vector((-.7283, -.6853, 0)); V = Vector((.6853, -.7283, 0)); Z = Vector((0, 0, 1)); C = Vector((-.0258, .1369, 0))
W = lambda u, v, z: C + U * u + V * v + Z * z
uvz = lambda p: ((p - C).dot(U), (p - C).dot(V), p.z)
S = lambda px, py: (-(px - 400) * .003, (400 - py) * .003)          # side-view pixel -> (u, z)
def mid_v(u, z, r=.07):
    vs = [uvz(p)[1] for p in vw if abs(uvz(p)[0] - u) < r and abs(p.z - z) < r]
    return (min(vs) + max(vs)) / 2 if vs else 0
def at(px, py): u, z = S(px, py); return W(u, mid_v(u, z), z)
zmin = min(p.z for p in vw)
# the four feet: lowest vertices grouped round a guess for each foot (in u, v)
GUESS = {'front_leg_L': (.7, .3), 'front_leg_R': (.55, -.15), 'hind_leg_L': (-.35, .27), 'hind_leg_R': (-.27, -.27)}
low = [uvz(p) for p in vw if p.z < zmin + .06]
feet = {k: Vector(g) for k, g in GUESS.items()}
for _ in range(25):
    grp = {k: [] for k in feet}
    for u, v, z in low: grp[min(feet, key=lambda k: (Vector((u, v)) - feet[k]).length)].append(Vector((u, v)))
    feet = {k: (sum(g, Vector((0, 0))) / len(g) if g else feet[k]) for k, g in grp.items()}
print('FEET', {k: (round(f.x, 2), round(f.y, 2)) for k, f in feet.items()})
arm = bpy.data.armatures.new('FafnirRig'); ao = bpy.data.objects.new('FafnirRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
pelvis = at(480, 500); midb = at(370, 470); chest = at(270, 440)
root = bone('root', pelvis, pelvis + Z * .15)
sp1 = bone('spine_01', pelvis, midb, root); sp2 = bone('spine_02', midb, chest, sp1)
par = sp2
for i, (a, b) in enumerate(zip([chest, at(250, 400), at(265, 340), at(255, 290)], [at(250, 400), at(265, 340), at(255, 290), at(250, 255)])):
    par = bone(f'neck_{i + 1:02d}', a, b, par)
bone('head', at(250, 255), at(185, 280), par)
tp = [at(520, 470), at(590, 440), at(650, 390), at(690, 320), at(690, 250), at(650, 210), at(570, 200)]
par = root
for i in range(len(tp) - 1): par = bone(f'tail_{i + 1:02d}', tp[i], tp[i + 1], par if i else sp1)
arm.edit_bones['tail_01'].parent = root
for k, f in feet.items():
    front = k.startswith('front'); side = 1 if k.endswith('L') else -1
    top_u, top_z = (S(260, 500) if front else S(480, 520))
    top = W(top_u, side * .17, top_z); foot = W(f.x, f.y, zmin + .03); ankle = W(f.x + (.0 if front else .04), f.y, zmin + .14)
    knee = (top + ankle) / 2 + U * (-.07 if front else .09)
    p = bone(f'{k}_01', top, knee, sp2 if front else root); p = bone(f'{k}_02', knee, ankle, p); bone(f'{k}_03', ankle, foot + U * .1, p)
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_NAME')
bones = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
LEGS = [n for n in bones if 'leg' in n]; BODY = [n for n in bones if n not in LEGS and n != 'root']
groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n in bones}
for v in ob.data.vertices:
    p = ob.matrix_world @ v.co
    near_leg = min(segd(p, *bones[k]) for k in LEGS)
    pool = LEGS if p.z < -.55 and near_leg < .16 else list(bones)  # below the belly it is legs, but the belly itself stays free
    ds = sorted((segd(p, *bones[k]), k) for k in pool if k != 'root')[:3]
    ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
    for (d, k), w in zip(ds, ws): groups[k].add([v.index], w / s_, 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=6)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
# weightless marker bones on the head (Will, Dec 13: glowing eyes, a glowing throat, smoke and embers from his mouth):
# the eyes are found from the texture (the bright yellow texels near the head), the mouth just back from the snout tip
hh, ht = bones['head']; hd = (ht - hh).normalized()
img = next((n.image for m in ob.data.materials for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
eyes = []
if img:
    W_, H_ = img.size; px = img.pixels[:]; uvl = ob.data.uv_layers.active.data
    for poly in ob.data.polygons:
        for li in poly.loop_indices:
            vi = ob.data.loops[li].vertex_index; p = ob.matrix_world @ ob.data.vertices[vi].co
            if segd(p, hh, ht + hd * .1) > .2: continue
            u, v = uvl[li].uv; i = (min(H_ - 1, int(v * H_)) * W_ + min(W_ - 1, int(u * W_))) * 4; r, g, b = px[i], px[i + 1], px[i + 2]
            if r > .7 and r + g - 2 * b > .55 and (p - hh).dot(hd) > .25 * (ht - hh).length: eyes.append(p)   # his eyes are a pale gold, in the front of the head (the gold coins sit on his chest)
print('EYE_TEXELS', len(eyes))
near = [ob.matrix_world @ v.co for v in ob.data.vertices if segd(ob.matrix_world @ v.co, hh, ht + hd * .1) < .12]
tip = max(near, key=lambda p: (p - hh).dot(hd)); mouth = tip - hd * .07 - Z * .03
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
hb = arm.edit_bones['head']
def marker(name, p): b = arm.edit_bones.new(name); b.head = p; b.tail = p + Z * .03; b.parent = hb
marker('mouth', mouth); marker('throat', (bones['neck_04'][0] + bones['neck_04'][1]) / 2 - Z * .02)
if eyes:   # the texture shows one eye clearly; the other mirrors it across the head
    sd = hd.cross(Z).normalized(); a = sum(eyes, Vector()) / len(eyes); b = a - sd * 2 * (a - hh).dot(sd)
    marker('eye_L', a); marker('eye_R', b); print('EYES', [round(c, 3) for c in a], [round(c, 3) for c in b])
print('MOUTH', [round(c, 3) for c in mouth])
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
P = -V   # pitch: a positive turn about P dips the neck, head and chest forward and down (checked in renders)
NECK = ['neck_01', 'neck_02', 'neck_03']; TAIL = [f'tail_{i:02d}' for i in range(1, 7)]
def legs(q, k, swing, lift, bend=0):   # swing > 0 reaches forward; lift folds the knee and the foot
    front = k.startswith('front')
    q[k + '_01'] = wq(k + '_01', V, -swing)
    q[k + '_02'] = wq(k + '_02', V, (1 if front else -1) * (lift * .7 + bend))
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
def tail_wave(q, w, amp, up=0):
    for i, n in enumerate(TAIL): q[n] = comb(wq(n, Z, amp * (.4 + .12 * i) * math.sin(w - i * .7)), wq(n, V, up * (i + 1) / 6))
def idle(t):   # alive on his podium (Will: he barely moved next to the Kraken): deep breaths, the neck weaving and the head looking round, the tail sweeping, weight shifting
    w = 2 * math.pi * t; br = (1 - math.cos(2 * w)) / 2; q = {'_lift': Vector((0, .02 * br, 0))}
    q['spine_01'] = wq('spine_01', Z, .07 * math.sin(w)); q['spine_02'] = comb(wq('spine_02', P, -.07 * br), wq('spine_02', Z, -.08 * math.sin(w)))
    for i, n in enumerate(NECK): q[n] = comb(wq(n, Z, .2 * math.sin(w + i * .5)), wq(n, P, .1 * math.sin(2 * w + .8 + i * .3)))
    look = math.sin(w + 1.2) + .5 * math.sin(3 * w + .4)                                     # glances round, not a metronome
    q['head'] = comb(wq('head', Z, -.3 * look), wq('head', P, -.1 * br))
    legs(q, 'front_leg_L', .1 * math.sin(w), .12 * max(0, math.sin(w))); legs(q, 'front_leg_R', -.1 * math.sin(w), .12 * max(0, -math.sin(w)))
    tail_wave(q, w, .45, .05 * math.sin(2 * w))  # big enough to read at phone size
    return q
def walk(t):   # a heavy, obvious stride (Will): diagonal legs together, high knees, the body rolling, head bobbing, tail swinging
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .045 * (1 - math.cos(2 * w)) / 2, 0))}
    for k, ph in [('front_leg_L', 0), ('hind_leg_R', 0), ('front_leg_R', math.pi), ('hind_leg_L', math.pi)]:
        hind = k.startswith('hind'); s = math.sin(w + ph)  # every leg swings wide and lifts high (Will: all four limbs, and more); the hind legs get more, their bones are shorter
        legs(q, k, (.78 if hind else .66) * s, (1.15 if hind else 1.0) * max(0, math.cos(w + ph)), .12 * (1 - abs(s)))
    q['spine_01'] = comb(wq('spine_01', Z, .1 * math.sin(w)), wq('spine_01', V, .05 * math.sin(w)))
    q['spine_02'] = comb(wq('spine_02', Z, -.12 * math.sin(w)), wq('spine_02', P, .04 * math.sin(2 * w)))
    for i, n in enumerate(NECK): q[n] = comb(wq(n, Z, .09 * math.sin(w + i * .4 + 1)), wq(n, P, .07 * math.sin(2 * w + i * .3)))
    q['head'] = wq('head', P, -.08 * math.sin(2 * w + 1))
    tail_wave(q, w + math.pi, .32)
    return q
def attack(t):   # an obvious bite (Will): the head drawn right back and up, a fast snap down and forward, a shake of the jaws, then back
    if t < .35: k = -ease(t / .35)
    elif t < .47: k = -1 + 2.3 * ease((t - .35) / .12)
    elif t < .62: k = 1.3
    else: k = 1.3 * (1 - ease((t - .62) / .38))
    q = {'_lift': Vector((0, .04 * max(0, -k), 0))}
    shake = .1 * math.sin(60 * t) * (.47 <= t < .62)
    # renders showed a turn about +P folds this neck back over the body at this size, so the bite turns the other way (Will: he rammed with his chest)
    for i, n in enumerate(NECK): q[n] = comb(wq(n, P, -.2 * k), wq(n, Z, shake))
    q['head'] = comb(wq('head', P, -.26 * k), wq('head', Z, 1.5 * shake)); q['spine_02'] = wq('spine_02', P, -.04 * k)
    # the whole body joins in (Will: legs and tail were frozen): the front legs brace and plant for the snap, the hind legs
    # crouch to drive it, a front claw rakes forward, and the tail lashes against the strike, never quite still
    legs(q, 'front_leg_L', .3 * max(0, k) - .12 * max(0, -k), .55 * max(0, k) * (t < .6))
    legs(q, 'front_leg_R', -.15 * k, .12 * abs(k), .1 * max(0, k))
    for leg in ('hind_leg_L', 'hind_leg_R'): legs(q, leg, -.1 * k, 0, .35 * max(0, k) + .15 * max(0, -k))
    tail_wave(q, 2 * math.pi * t * 1.5 + 1, .14 + .2 * abs(k), .12 * k)
    return q
def breath(t):   # rear back and draw breath, then the neck thrusts forward and holds low while the fire pours out
    if t < .3: k = -ease(t / .3)
    elif t < .42: k = -1 + 1.8 * ease((t - .3) / .12)
    elif t < .8: k = .8
    else: k = .8 * (1 - ease((t - .8) / .2))
    q = {'_lift': Vector((0, .05 * max(0, -k), 0))}
    q['spine_01'] = wq('spine_01', P, -.08 * k); q['spine_02'] = wq('spine_02', P, -.08 * k)   # same sign as the bite (renders)
    for i, n in enumerate(NECK): q[n] = wq(n, P, -.18 * k)
    q['head'] = wq('head', P, -.1 * k + .03 * math.sin(40 * t) * (k > .5))
    for k2 in ('front_leg_L', 'front_leg_R'): legs(q, k2, -.15 * k, .25 * max(0, -k))
    tail_wave(q, 2 * math.pi * t, .15, -.15 * k)
    return q
def hit(t):
    k = ease(t / .25) if t < .25 else 1 - ease((t - .25) / .75); q = {}
    for n in NECK: q[n] = comb(wq(n, P, -.12 * k), wq(n, Z, .08 * k))
    q['spine_02'] = wq('spine_02', P, -.05 * k); tail_wave(q, 0, 0, .15 * k)
    return q
def death(t):   # the legs buckle, the body sinks, the neck and tail fall to the ground
    k = ease(t); q = {'_lift': Vector((0, -.22 * k, 0))}
    for leg in feet: legs(q, leg, 0, .0, 1.0 * k * (1 if leg.startswith('front') else .8))
    for i, n in enumerate(NECK): q[n] = comb(wq(n, P, .3 * k), wq(n, Z, .15 * k))
    q['head'] = wq('head', P, .25 * k); tail_wave(q, 0, 0, .12 * k)
    return q
for fn, name, n in [(idle, 'idle', 150), (walk, 'walk', 30), (attack, 'attack', 24), (breath, 'breath', 39), (hit, 'hit', 12), (death, 'death', 40)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
