# Rig the Meshy Kraken: a spine plus eight tentacle chains, automatic weights, four baked clips.
import bpy, sys, math, mathutils
from mathutils import Vector, Quaternion, Matrix
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Kraken'; ob.data.name = 'Kraken'
vw = [ob.matrix_world @ v.co for v in ob.data.vertices]
P = lambda px, py: ((px - 400) * .00275, (400 - py) * .00275)          # front-view pixel -> world x, z
def depth(x, z, r=.06):
    ys = [v.y for v in vw if abs(v.x - x) < r and abs(v.z - z) < r]
    return sum(ys) / len(ys) if ys else 0
CHAINS = {
 'armUL': [(330,380),(265,350),(215,290),(225,225),(265,240)], 'armUR': [(470,380),(535,350),(590,290),(575,215),(530,235)],
 'armML': [(340,440),(260,445),(195,475),(195,515),(215,525)], 'armMR': [(460,440),(545,445),(610,470),(620,515),(585,535)],
 'hangL': [(345,480),(275,560),(215,640),(250,700)], 'hangR': [(455,480),(525,560),(560,640),(575,710)],
 'hangCL': [(385,470),(340,560),(305,650),(320,730)], 'hangCR': [(415,470),(450,560),(470,650),(450,730)],
}
# clear names for tweaking in Blender: tentacle_1_01 is the first bone of tentacle 1, counting out from the body.
# The bones get these names when they are made, before any clip is baked (renaming afterwards left the clips on the old names).
NAMES = {'armUL': 1, 'armUR': 2, 'armML': 3, 'armMR': 4, 'hangL': 5, 'hangR': 6, 'hangCL': 7, 'hangCR': 8}
arm = bpy.data.armatures.new('KrakenRig'); ao = bpy.data.objects.new('KrakenRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
x0, z0 = P(400, 745); x1, z1 = P(400, 560); x2, z2 = P(400, 400); x3, z3 = P(400, 80)
root = bone('root', Vector((x0, 0, z0)), Vector((x1, 0, z1)))
body = bone('body', Vector((x1, 0, z1)), Vector((x2, 0, z2)), root)
head = bone('head', Vector((x2, 0, z2)), Vector((x3, 0, z3)), body)
for n, pts in CHAINS.items():
    w = [Vector((P(*p)[0], depth(*P(*p)), P(*p)[1])) for p in pts]; par = body
    for i in range(len(w) - 1): par = bone(f'tentacle_{NAMES[n]}_{i + 1:02d}', w[i], w[i+1], par)
bpy.ops.object.mode_set(mode='OBJECT')
ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
# smooth distance weights from every vertex to its nearest bones (bone heat gives up on Meshy's fused shells)
bones = {b.name: (ao.matrix_world @ b.head_local, ao.matrix_world @ b.tail_local) for b in arm.bones}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
heat = sum(1 for v in ob.data.vertices if sum(g.weight for g in v.groups) > 1e-3)
for g in list(ob.vertex_groups): ob.vertex_groups.remove(g)
groups = {n: ob.vertex_groups.new(name=n) for n in bones}; empty = heat
for v in ob.data.vertices:
    p = ob.matrix_world @ v.co
    if p.z < -.9: groups['root'].add([v.index], 1, 'REPLACE'); continue   # the splash at the base stays put
    ds = sorted((segd(p, *bones[k]), k) for k in bones)[:3]
    ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
    for (d, k), w in zip(ds, ws): groups[k].add([v.index], w / s_, 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
# the mantle and eye belong to the spine alone, so a lashing arm never drags the head out of shape
SPINE = {'root', 'body', 'head'}; gname = {g.index: g.name for g in ob.vertex_groups}
for v in ob.data.vertices:
    p = ob.matrix_world @ v.co
    # but a top tentacle's curled tip reaches in over the mantle, so anything right on those arms stays theirs (Will, Dec 13)
    near = min(segd(p, *bones[k]) for k in bones if k.startswith(('tentacle_1_', 'tentacle_2_'))) < .11
    if (p.z > .12 and abs(p.x) < .16 + (p.z - .12) * .45 and not near) or (p.z > -.15 and abs(p.x) < .15):
        keep = [(gname[g.group], g.weight) for g in v.groups if gname[g.group] in SPINE and g.weight > 0]
        for g in list(v.groups):
            if gname[g.group] not in SPINE: groups[gname[g.group]].remove([v.index])
        if not keep: groups['head' if p.z > .25 else 'body'].add([v.index], 1, 'REPLACE')
        else:
            t = sum(w for _, w in keep)
            for n, w in keep: groups[n].add([v.index], w / t, 'REPLACE')
# the two top tentacles answer to the body, never the head (Will, Dec 13): with head weight on their roots, a flail
# outward dragged the head's mesh with it and stretched it. Any vertex led by a top-tentacle bone drops the head.
TOP = ('tentacle_1_', 'tentacle_2_')
for v in ob.data.vertices:
    gs = [(gname[g.group], g.weight) for g in v.groups if g.weight > 0]
    if not gs or not max(gs, key=lambda x: x[1])[0].startswith(TOP): continue
    rest_ = [(n, w) for n, w in gs if n != 'head']
    if len(rest_) == len(gs): continue
    groups['head'].remove([v.index]); t = sum(w for _, w in rest_) or 1
    for n, w in rest_: groups[n].add([v.index], w / t, 'REPLACE')
    if not rest_: groups['body'].add([v.index], 1, 'REPLACE')
print('BONE_HEAT_WEIGHTED', heat, 'of', len(ob.data.vertices))
# ---------------------------------------------------------------- clips, baked frame by frame from world-axis bends
FPS = 30; bpy.context.scene.render.fps = FPS
pb = ao.pose.bones
for b in pb: b.rotation_mode = 'QUATERNION'
rest = {b.name: b.bone.matrix_local.to_3x3() for b in pb}
def chain(n): p = f'tentacle_{NAMES[n]}_'; return sorted((b for b in pb if b.name.startswith(p)), key=lambda b: b.name)
def wq(b, axis, ang):  # a turn about a world axis, written in the bone's own frame (parents in a chain turn about the same axis)
    m = rest[b.name]; return (m.inverted() @ Quaternion(axis, ang).to_matrix() @ m).to_quaternion()
def lash_axis(n):  # turns the chain's tip toward the viewer (the creature's front, -Y)
    c = chain(n); d = (c[-1].bone.tail_local - c[0].bone.head_local); ax = d.cross(Vector((0, 1, 0))).normalized()
    return ax if (Quaternion(ax, .3).to_matrix() @ d).y < d.y else -ax  # pick the sign that moves the tip to -Y
side = lambda n: 1 if n.endswith(('L', 'CL')) else -1   # curling inward is the opposite turn on each side
RAMP = [.15, .45, .8, 1, 1]
FREE = ['armUL', 'armUR', 'armML', 'armMR']; HANG = ['hangL', 'hangR', 'hangCL', 'hangCR']
def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def pose(frame_fn, name, frames, loop):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ao.animation_data_create(); ao.animation_data.action = act
    for f in range(frames + 1):
        t = f / frames; q = frame_fn(t)
        for b in pb:
            b.rotation_quaternion = q.get(b.name, Quaternion())
            b.keyframe_insert('rotation_quaternion', frame=f)
            if b.name == 'root':
                b.location = q.get('_lift', Vector()); b.keyframe_insert('location', frame=f)
    ao.animation_data.action = None
    return act
def comb(*qs):
    r = Quaternion()
    for q in qs: r = r @ q
    return r
Y = Vector((0, 1, 0)); X = Vector((1, 0, 0)); Z = Vector((0, 0, 1))
M8 = [4, 7, 5, 9, 6, 5, 8, 7]   # beats per eight-second idle, different for each tentacle (whole numbers, so the loop joins up)
def twitch(t, at, wd=.025):   # a sudden jerk once a loop, at its own moment (creepy, Will)
    d = (t - at) % 1; d = min(d, 1 - d); return math.exp(-(d / wd) ** 2)   # each tentacle flails to its own beat (whole numbers, so the loop still joins up)
def warp(t, parts):   # uneven time: it speeds up, drags and nearly stops at moments that never repeat in step (Will: no set rhythm)
    return t + sum(c * math.sin(2 * math.pi * n * t + p) / (2 * math.pi * n) for c, n, p in parts)
def idle(t):   # eight seconds before it repeats: each tentacle on its own uneven clock, the head drifting in small, irregular turns
    w = 2 * math.pi * t
    q = {'_lift': Vector((0, .02 * math.sin(3 * w) + .01 * math.sin(7 * w + 1), 0))}
    q['body'] = comb(wq(pb['body'], Y, .05 * math.sin(2 * w) + .03 * math.sin(5 * w + 1) + .14 * twitch(t, .63, .006) - .08 * twitch(t, .27, .005)),
                     wq(pb['body'], X, .03 * math.sin(3 * w + .4) - .08 * twitch(t, .635, .008)))
    h = 2 * math.pi * warp(t, [(-.55, 3, 0), (-.35, 5, 1)])   # the head's clock lingers three or four times a loop, as if it is listening
    q['head'] = comb(wq(pb['head'], Y, .09 * math.sin(3 * h + .4) + .05 * math.sin(7 * h + 1.1) + .025 * math.sin(11 * h)),
                     wq(pb['head'], X, .05 * math.sin(5 * h + 2) + .03 * math.sin(9 * h + .3)),
                     wq(pb['head'], Z, .04 * math.sin(4 * h + 1) + .02 * math.sin(13 * h)))
    for k, n in enumerate(FREE):
        m = M8[k]; c = 2 * math.pi * warp(t, [(-.45, 1 + k % 3, k * 1.3), (.3, 4 + k, k)])
        for i, b in enumerate(chain(n)):
            a = .5 * RAMP[i] * math.sin(m * c + k * 1.7 - i * .9) + .12 * RAMP[i] * math.sin((2 * m + 3) * c + k - i)
            l = .34 * RAMP[i] * math.sin((m + 2) * c + k - i * .6)
            j = .7 * (twitch(t, .11 + k * .23, .008) + .6 * twitch(t, .52 + k * .19, .006)) * (i >= 2)   # the tips twitch, each at its own moments
            q[b.name] = comb(wq(b, Y, side(n) * (a + j)), wq(b, lash_axis(n), l - .6 * j))
    for k, n in enumerate(HANG):
        m = M8[4 + k]; c = 2 * math.pi * warp(t, [(-.4, 2 + k % 2, k * 2.1)])
        for i, b in enumerate(chain(n)):
            r = (.5, .8, 1, 1)[i]
            q[b.name] = comb(wq(b, Y, side(n) * .24 * r * math.sin(m * c + k * 2.1 - i * .8)), wq(b, lash_axis(n), .18 * r * math.sin((m + 3) * c + k - i * .5)))
    return q
def attack(t):  # wind-up: the arms coil back and the body rears; then a vicious whip past the mark, a recoil and a settle
    if t < .38: k = -.8 * ease(t / .38)
    elif t < .5: k = -.8 + 2.5 * ease((t - .38) / .12)
    elif t < .62: k = 1.7 - .7 * ease((t - .5) / .12)
    else: k = 1 - ease((t - .62) / .38)
    q = {'body': wq(pb['body'], X, .2 * k), 'head': comb(wq(pb['head'], X, .3 * k), wq(pb['head'], Y, .18 * math.sin(k * 3))), '_lift': Vector((0, -.05 * max(0, -k), 0))}   # hunch low and coil before the strike
    for n in FREE:
        g = 1 if n in ('armUL', 'armUR') else .7
        for i, b in enumerate(chain(n)): q[b.name] = comb(wq(b, lash_axis(n), g * k * .8 * RAMP[i]), wq(b, Y, side(n) * -.3 * k * RAMP[i]))
    for n in HANG:
        for i, b in enumerate(chain(n)): q[b.name] = wq(b, Y, side(n) * .15 * k * (.5, .8, 1, 1)[i])
    return q
def hit(t):
    k = ease(t / .2) if t < .2 else 1 - ease((t - .2) / .8); q = {}
    q['body'] = wq(pb['body'], X, -.2 * k); q['head'] = comb(wq(pb['head'], X, -.3 * k), wq(pb['head'], Y, .25 * k))
    for n in FREE:
        for i, b in enumerate(chain(n)): q[b.name] = comb(wq(b, Y, side(n) * .55 * k * RAMP[i]), wq(b, lash_axis(n), -.3 * k * RAMP[i]))
    for n in HANG:
        for i, b in enumerate(chain(n)): q[b.name] = wq(b, Y, side(n) * .2 * k)
    return q
def death(t):  # the arms curl in and droop, the body slumps
    k = ease(t); q = {'body': wq(pb['body'], X, .25 * k), 'head': wq(pb['head'], X, .2 * k), '_lift': Vector((0, -.08 * k, 0))}
    for n in FREE:
        for i, b in enumerate(chain(n)): q[b.name] = wq(b, Y, side(n) * .45 * k * RAMP[i])
    for n in HANG:
        for i, b in enumerate(chain(n)): q[b.name] = wq(b, Y, side(n) * .12 * k)
    return q
def walk(t):  # an octopus crawl over four strides: each tentacle flings forward, plants and shoves, each drifting off the beat a little
    w = 2 * math.pi * t; h = 2 * math.pi * warp(t, [(-.4, 1, 0), (.25, 3, 1)])
    q = {'body': comb(wq(pb['body'], X, .1 + .05 * math.sin(8 * w) + .02 * math.sin(3 * w)), wq(pb['body'], Y, .05 * math.sin(4 * w) + .02 * math.sin(w + 1))),
         'head': comb(wq(pb['head'], Y, -.13 * math.sin(4 * h - 1.2) - .04 * math.sin(7 * h)), wq(pb['head'], X, -.05 * math.sin(8 * w + .5) + .03 * math.sin(3 * h)),
                      wq(pb['head'], Z, .03 * math.sin(5 * h + 1))),
         '_lift': Vector((0, .06 * (1 - math.cos(8 * w)) * (.85 + .15 * math.sin(w)), 0))}
    for k, n in enumerate(FREE + HANG):
        ph = 4 * w + k * 2 * math.pi / 8 * 3 + .35 * math.sin((1 + k % 3) * w + k)   # a third of a stride apart, each speeding and lagging on its own
        reach = math.sin(ph); grip = max(0, math.sin(ph + 1.2))
        g = .55 if n in FREE else .45
        for i, b in enumerate(chain(n)):
            r = RAMP[i] if n in FREE else (.5, .8, 1, 1)[i]
            q[b.name] = comb(wq(b, lash_axis(n), g * r * reach - .2 * r * grip), wq(b, Y, side(n) * (.15 + .3 * grip) * r * (1 if i else .4)))
    return q
def flail(t, k, sp=1.):   # arms thrown up and across in front of his face, each on its own fast beat (Will, Dec 13)
    q = {}
    for j, n in enumerate(FREE):
        ph = j * 1.9 + (.6 if n in ('armUL', 'armUR') else 0)
        f1 = math.sin(2 * math.pi * sp * (3 + j % 2) * t + ph); f2 = math.sin(2 * math.pi * sp * (5 + j) * t + ph * 1.7)
        fwd = k * (1.75 + .4 * f1) if n in ('armUL', 'armUR') else k * (1.2 + .4 * f2)
        cross = k * (.35 + .5 * f2 + .25 * f1)
        for i, b in enumerate(chain(n)):
            r = RAMP[i]; whip = .5 * k * max(0, f1) * (i >= 2)
            q[b.name] = comb(wq(b, lash_axis(n), fwd * r * .85 + whip), wq(b, Y, side(n) * cross * r))
    for j, n in enumerate(HANG):
        for i, b in enumerate(chain(n)): q[b.name] = comb(wq(b, Y, side(n) * k * .3 * (.5, .8, 1, 1)[i] * math.sin(2 * math.pi * 4 * t + j)), wq(b, lash_axis(n), k * .25 * (.5, .8, 1, 1)[i] * math.sin(2 * math.pi * 3 * t + j * 2)))
    return q
def taunt(t):   # a threat at the start of a fight: he rears up and thrashes his arms in front of his face
    k = ease(t / .15) * (1 - ease((t - .82) / .18))
    q = flail(t, k)
    q['body'] = comb(wq(pb['body'], X, -.18 * k), wq(pb['body'], Y, .08 * k * math.sin(2 * math.pi * 3 * t)))
    q['head'] = comb(wq(pb['head'], X, -.15 * k + .06 * k * math.sin(2 * math.pi * 6 * t)), wq(pb['head'], Y, .15 * k * math.sin(2 * math.pi * 4 * t + 1)))
    q['_lift'] = Vector((0, .1 * k, 0)); return q
def cast(t):   # his special: a frenzy of arms across his face, rising, then every arm hurled forward together as the wave breaks
    if t < .62:
        k = ease(t / .12); q = flail(t, k * 1.15, 1.2)
        q['body'] = wq(pb['body'], X, -.25 * k); q['head'] = comb(wq(pb['head'], X, -.2 * k), wq(pb['head'], Y, .2 * k * math.sin(2 * math.pi * 7 * t)))
        q['_lift'] = Vector((0, .16 * k, 0)); return q
    u = (t - .62) / .38; s = 1.9 * ease(u / .25) if u < .25 else 1.9 * (1 - ease((u - .25) / .75)); r = 1 - ease(u / .2)
    q = flail(.62, r * 1.15, 1.2)
    for n in FREE:
        for i, b in enumerate(chain(n)): q[b.name] = comb(q[b.name], wq(b, lash_axis(n), s * .8 * RAMP[i]))
    q['body'] = wq(pb['body'], X, -.25 * r + .3 * s / 1.9); q['head'] = wq(pb['head'], X, -.2 * r + .3 * s / 1.9); q['_lift'] = Vector((0, .16 * r, 0)); return q
for fn, name, n, loop in [(walk, 'walk', 120, True), (idle, 'idle', 240, True), (attack, 'attack', 22, False), (hit, 'hit', 12, False), (death, 'death', 36, False), (taunt, 'taunt', 66, False), (cast, 'cast', 54, False)]:
    pose(fn, name, n, loop)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
