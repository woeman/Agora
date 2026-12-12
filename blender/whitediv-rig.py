# Rig the Meshy White Div (a horned, club-swinging giant) as a plain humanoid: hips, spine, neck, head, two arms, two legs,
# and a rigid club bone on the right hand, with smooth distance weights (Meshy's fused shell) and baked clips.
# Big, readable motion (Will, Dec 13): the arms swing hard in the walk, and the attack is a wind-up and an overhead club smash.
# Run: python -I blender/whitediv-rig.py -- <meshy whitediv.glb> bestiary/models/whitediv.glb blender/whitediv.blend
import bpy, sys, math
from mathutils import Vector, Quaternion
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'WhiteDiv'; ob.data.name = 'WhiteDiv'
vw = [ob.matrix_world @ v.co for v in ob.data.vertices]
# he faces -Y; his right hand (with the club) is at -X; joints read off front-view renders as (x, z), depth found from the mesh
def at(x, z, r=.06):
    ys = [p.y for p in vw if abs(p.x - x) < r and abs(p.z - z) < r]
    return Vector((x, (min(ys) + max(ys)) / 2 if ys else 0, z))
arm = bpy.data.armatures.new('WhiteDivRig'); ao = bpy.data.objects.new('WhiteDivRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
pel = at(.14, -.36)
root = bone('root', pel, pel + Vector((0, 0, .12)))
sp1 = bone('spine_01', pel, at(.14, -.05), root); sp2 = bone('spine_02', at(.14, -.05), at(.14, .3), sp1)
nk = bone('neck', at(.14, .3), at(.14, .52), sp2); bone('head', at(.14, .52), at(.14, .82), nk)
J = {'R': [(-.2, .40), (-.47, .11), (-.47, -.14), (-.46, -.26)], 'L': [(.5, .40), (.74, .08), (.77, -.22), (.78, -.34)]}
for s, (sh, el, wr, hd) in J.items():
    a1 = bone(f'arm_{s}_01', at(*sh), at(*el), sp2); a2 = bone(f'arm_{s}_02', at(*el), at(*wr), a1); hb = bone(f'hand_{s}', at(*wr), at(*hd), a2)
    if s == 'R': bone('club', at(*wr), Vector((-.76, at(-.76, -.7).y, -.7)), hb)
L = {'R': [(-.06, -.40), (-.16, -.65), (-.19, -.86)], 'L': [(.34, -.40), (.45, -.65), (.47, -.86)]}
for s, (hp, kn, an) in L.items():
    l1 = bone(f'leg_{s}_01', at(*hp), at(*kn), root); l2 = bone(f'leg_{s}_02', at(*kn), at(*an), l1)
    bone(f'foot_{s}', at(*an), at(*an) + Vector((0, -.12, -.06)), l2)
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_NAME')
bones = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
groups = {n: ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n) for n in bones}
c0, c1 = Vector((-.38, 0, .02)), Vector((-.8, 0, -.84))   # the club's line, in x and z
for v in ob.data.vertices:
    p = ob.matrix_world @ v.co
    if p.x < -.36 and segd(Vector((p.x, 0, p.z)), c0, c1) < (.13 if p.z > -.35 else .26) and p.z < -.02: groups['club'].add([v.index], 1, 'REPLACE'); continue  # the club is rigid in his fist
    pool = [k for k in bones if k not in ('root', 'club')]
    if p.z < .05 and -.39 < p.x < .6 and not (p.x < -.36 and -.3 < p.z < -.1): pool = [k for k in pool if not k.startswith(('arm_', 'hand_'))]  # the kilt and belly never follow the arms
    if p.z > .45 and abs(p.x - .14) < .26: pool = ['neck', 'head', 'spine_02']                       # head, horns and beard
    elif -.05 < p.z <= .45 and -.1 < p.x < .4: pool = ['spine_01', 'spine_02', 'neck']   # the chest stays whole when he hoists his arms (Will, Dec 13)
    ds = sorted((segd(p, *bones[k]), k) for k in pool)[:3]
    ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
    for (d, k), w in zip(ds, ws): groups[k].add([v.index], w / s_, 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
for g in ob.vertex_groups: g.lock_weight = g.name == 'club'
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=4)
bpy.ops.object.mode_set(mode='OBJECT')
# smoothing spreads the body's weights onto the club; take them back off so it stays one rigid piece
CI = groups['club'].index
for v in ob.data.vertices:
    if any(g.group == CI and g.weight > .5 for g in v.groups):
        for g in list(v.groups):
            if g.group != CI: ob.vertex_groups[g.group].remove([v.index])
        groups['club'].add([v.index], 1, 'REPLACE')
    else:
        for g in list(v.groups):
            if g.group == CI: groups['club'].remove([v.index])
bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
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
def idle(t):
    # slow, deep breathing (Will): two breaths a loop, the chest swelling and tipping back, the shoulders and arms lifting with it
    w = 2 * math.pi * t; br = (1 - math.cos(2 * w)) / 2;  # 5 s loop, two breaths
    q = {'_lift': Vector((0, .012 * br, 0))}
    q['spine_01'] = wq('spine_01', F, .03 * br); q['spine_02'] = wq('spine_02', F, .07 * br)
    # now and then an angry toss of the horns (Will): two short bursts of head-shaking at uneven points in the loop
    sh = sum(math.sin(math.pi * min(1, max(0, (t - a) / d))) ** 2 * math.sin(2 * math.pi * n * (t - a) / d) for a, d, n in ((.18, .1, 3), (.66, .16, 5)))
    q['neck'] = comb(wq('neck', F, -.05 * br), wq('neck', Z, .08 * sh)); q['head'] = comb(wq('head', Z, .12 * math.sin(w + 1) + .16 * sh), wq('head', F, -.03 * br + .04 * abs(sh)))
    q['arm_R_01'] = comb(wq('arm_R_01', F, .1 + .04 * math.sin(w)), wq('arm_R_01', Y, -.09 * br)); q['arm_L_01'] = comb(wq('arm_L_01', F, -.04 * math.sin(w)), wq('arm_L_01', Y, .09 * br))
    q['club'] = wq('club', F, .08 * math.sin(w + .5))
    return q
def walk(t):   # a heavy stomp: big opposite arm swings, high knees, the chest twisting with each step
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .05 * (1 - math.cos(2 * w)) / 2, 0))}
    for s, ph in (('R', 0), ('L', math.pi)):
        sw = math.sin(w + ph)
        q[f'leg_{s}_01'] = wq(f'leg_{s}_01', F, .6 * sw)
        q[f'leg_{s}_02'] = wq(f'leg_{s}_02', F, -.9 * max(0, math.cos(w + ph)))
        q[f'foot_{s}'] = wq(f'foot_{s}', F, .25 * max(0, math.cos(w + ph)))
        q[f'arm_{s}_01'] = wq(f'arm_{s}_01', F, -.75 * sw + (.15 if s == 'R' else 0))   # each arm swings with the opposite leg
        q[f'arm_{s}_02'] = wq(f'arm_{s}_02', F, .35 + .3 * max(0, -sw))
    q['club'] = wq('club', F, -.25 * math.sin(w))
    q['spine_01'] = wq('spine_01', Z, .14 * math.sin(w)); q['spine_02'] = comb(wq('spine_02', Z, .16 * math.sin(w)), wq('spine_02', F, -.08))
    q['head'] = comb(wq('head', Z, -.2 * math.sin(w)), wq('head', F, .06 * math.sin(2 * w)))
    return q
def attack(t):   # the club goes right up over his head, smashes down onto the foe and follows right through toward the ground,
    # the left arm swinging back against it for balance, a jolt on impact, then back to guard (Will, Dec 13)
    # keys: time, then arm_R_01, arm_R_02, club, arm_L_01, arm_L_02, spine_01, spine_02, twist, lift, leg_R_01, leg_L_01, leg_L_02, head
    K = [(0,   0,    0,   0,   0,    0,   0,    0,    0,   0,    0,   0,   0,    0),
         (.34, 2.7,  1.0, .7,  .55,  .4,  .14,  .16, -.2,  .05,  0,   0,   0,    .1),   # wind-up: club high over his head, left hand forward
         (.46, .95,  .15, .75, -.8,  .2, -.3,  -.32,  .18, -.05, -.25, .45, -.45, -.1),  # impact: the club comes down on the foe, left arm going back
         (.58, -.55, .3,  .55, -1.15,.4, -.45, -.45,  .32, -.1,  -.3,  .55, -.55, -.22), # follow-through: the club carries on down past the foe
         (.68, -.45, .3,  .5,  -1.05,.4, -.43, -.43,  .3,  -.1,  -.3,  .55, -.55, -.2),  # a beat there, heavy
         (1,   0,    0,   0,   0,    0,   0,    0,    0,   0,    0,   0,   0,    0)]
    for i in range(len(K) - 1):
        if K[i][0] <= t <= K[i + 1][0]: k0, k1 = K[i], K[i + 1]; break
    else: k0 = k1 = K[-1]
    u = 0 if k1[0] == k0[0] else (t - k0[0]) / (k1[0] - k0[0])
    u = u * u if k0[0] == .34 else ease(u)   # the smash accelerates into the blow
    v = [a + (b - a) * u for a, b in zip(k0[1:], k1[1:])]
    aR1, aR2, cl, aL1, aL2, s1, s2, tw, lf, lR, lL1, lL2, hd = v
    jolt = .07 * math.sin(70 * t) * (.46 <= t < .56)
    q = {'_lift': Vector((0, lf, 0))}
    q['arm_R_01'] = wq('arm_R_01', F, aR1 + jolt); q['arm_R_02'] = wq('arm_R_02', F, aR2); q['club'] = wq('club', F, cl)
    q['arm_L_01'] = comb(wq('arm_L_01', F, aL1), wq("arm_L_01", Y, .25 * min(0, aL1) / 1.15)); q['arm_L_02'] = wq('arm_L_02', F, aL2)
    q['spine_01'] = comb(wq('spine_01', F, s1), wq('spine_01', Z, tw)); q['spine_02'] = comb(wq('spine_02', F, s2 + jolt), wq('spine_02', Z, tw))
    q['head'] = wq('head', F, hd)
    q['leg_R_01'] = wq('leg_R_01', F, lR); q['leg_L_01'] = wq('leg_L_01', F, lL1); q['leg_L_02'] = wq('leg_L_02', F, lL2)  # a stride into the blow
    return q
def hit(t):
    k = math.sin(math.pi * t); q = {'_lift': Vector((0, -.02 * k, 0))}
    q['spine_02'] = wq('spine_02', F, .25 * k); q['head'] = wq('head', F, .3 * k)
    for s in 'RL': q[f'arm_{s}_01'] = wq(f'arm_{s}_01', F, -.3 * k)
    return q
def death(t):
    k = ease(t); q = {'_lift': Vector((0, -.25 * k, 0))}
    for s in 'RL': q[f'leg_{s}_01'] = wq(f'leg_{s}_01', F, .9 * k); q[f'leg_{s}_02'] = wq(f'leg_{s}_02', F, -1.5 * k)
    q['spine_02'] = wq('spine_02', F, -.5 * k); q['head'] = wq('head', F, -.4 * k)
    for s in 'RL': q[f'arm_{s}_01'] = wq(f'arm_{s}_01', F, .5 * k)
    return q
def swing(K, t, fast):   # keyframed swing: time, arm_R_01 raise, arm_R_01 sweep (turn about the vertical), arm_R_02, club,
    # arm_L_01 raise, arm_L_01 sweep, chest twist, chest bend, lift, head; the 'fast' key is the stroke, which accelerates into the blow
    for i in range(len(K) - 1):
        if K[i][0] <= t <= K[i + 1][0]: k0, k1 = K[i], K[i + 1]; break
    else: k0 = k1 = K[-1]
    u = 0 if k1[0] == k0[0] else (t - k0[0]) / (k1[0] - k0[0]); u = u * u if k0[0] == fast else ease(u)
    aR, sR, aR2, cl, aL, sL, tw, bd, lf, hd = [a + (b - a) * u for a, b in zip(k0[1:], k1[1:])]
    jolt = .06 * math.sin(70 * t) * (K[2][0] <= t < K[2][0] + .1)
    q = {'_lift': Vector((0, lf, 0))}
    q['arm_R_01'] = comb(wq('arm_R_01', Z, sR), wq('arm_R_01', F, aR + jolt)); q['arm_R_02'] = wq('arm_R_02', F, aR2); q['club'] = wq('club', F, cl)
    q['arm_L_01'] = comb(wq('arm_L_01', Z, sL), wq('arm_L_01', F, aL)); q['arm_L_02'] = wq('arm_L_02', F, .4)
    q['spine_01'] = comb(wq('spine_01', Z, tw * .45), wq('spine_01', F, bd * .5)); q['spine_02'] = comb(wq('spine_02', Z, tw * .55), wq('spine_02', F, bd * .5))
    q['head'] = comb(wq('head', Z, -tw * .4), wq('head', F, hd))
    q['leg_R_01'] = wq('leg_R_01', F, -.2 * abs(tw)); q['leg_L_01'] = wq('leg_L_01', F, .35 * abs(tw)); q['leg_L_02'] = wq('leg_L_02', F, -.35 * abs(tw))
    return q
Z0 = (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
def attack_side(t):   # a flat sweep: the club drawn out wide to his right, then swung round across in front of him and on past to his left
    return swing([Z0, (.36, 1.35, -1.1, .3, .4, .5, .6, -.55, .08, .03, .05), (.5, 1.4, .5, .15, .5, .6, -.5, .5, -.12, -.03, -.05),
                  (.62, 1.25, 1.25, .25, .45, .45, -.9, .8, -.18, -.05, -.08), (.72, 1.2, 1.15, .25, .45, .45, -.85, .75, -.17, -.05, -.08), (1, *Z0[1:])], t, .36)
def attack_up(t):   # an upward swing: the club dropped low and back behind him, then driven up through the foe and high over his head
    return swing([Z0, (.34, -.9, -.2, .5, .3, .9, .2, -.25, .3, -.06, .15), (.48, .9, 0, .3, .6, -.4, 0, .05, -.15, .02, -.1),
                  (.6, 2.6, .1, .7, .8, -.9, -.15, .15, -.25, .06, -.25), (.7, 2.5, .1, .7, .8, -.85, -.15, .15, -.24, .06, -.22), (1, *Z0[1:])], t, .34)
def attack_back(t):   # a backhand: the club carried across his chest to his left, then whipped back out to his right
    return swing([Z0, (.34, 1.2, 1.25, 1.2, .5, -.3, -.3, .75, -.05, .02, .05), (.48, 1.35, -.3, .25, .5, .5, .3, -.45, .1, -.02, -.05),
                  (.6, 1.2, -1.1, .2, .4, .7, .5, -.75, .15, -.04, -.08), (.7, 1.15, -1.05, .2, .4, .65, .5, -.7, .14, -.04, -.08), (1, *Z0[1:])], t, .34)
def taunt(t):   # blocked from his foe (Will, Dec 13): club hoisted high, a beat of the fist on his chest, the horns tossed
    e = ease(t / .2) if t < .2 else 1 if t < .8 else 1 - ease((t - .8) / .2)
    beatk = max(0, math.sin(2 * math.pi * 3 * t)) * (.2 < t < .8)
    q = {'_lift': Vector((0, .03 * e, 0))}
    q['arm_R_01'] = comb(wq('arm_R_01', F, 2.3 * e), wq('arm_R_01', Y, -.25 * e)); q['arm_R_02'] = wq('arm_R_02', F, .5 * e); q['club'] = wq('club', F, .4 * e)
    q['arm_L_01'] = comb(wq('arm_L_01', F, (.55 + .25 * beatk) * e), wq('arm_L_01', Y, .45 * e)); q['arm_L_02'] = wq('arm_L_02', F, (1.5 - .4 * beatk) * e)
    q['spine_02'] = wq('spine_02', F, (.16 - .06 * beatk) * e); q['spine_01'] = wq('spine_01', F, .06 * e)
    q['head'] = comb(wq('head', F, .22 * e), wq('head', Z, .18 * math.sin(2 * math.pi * 4 * t) * e))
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
for fn, name, n in [(idle, 'idle', 150), (walk, 'walk', 30), (attack, 'attack', 30), (hit, 'hit', 12), (death, 'death', 40), (taunt, 'taunt', 36), (attack_side, 'attack2', 30), (attack_up, 'attack3', 30), (attack_back, 'attack4', 30)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
