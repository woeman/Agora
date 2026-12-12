# Rig the Meshy Bahamut (the great fish carrying the bull with the jewel): the bull is cut off the fish into its own mesh so it
# can leap free (Will, Dec 13); the fish gets a spine, tail fin and pectoral fin chains; the bull gets a body, head and a weightless
# jewel bone the game hangs its glow and laser on. Clips: idle, walk (swim), three tail sweeps (from the left, the right and
# underneath), hit, death, taunt and the leap for his special.
# Run: python -I blender/bahamut-rig.py -- <meshy bahamut.glb> bestiary/models/bahamut.glb blender/bahamut.blend
import bpy, sys, math, bmesh
from mathutils import Vector, Quaternion, Matrix
A = sys.argv[sys.argv.index('--')+1:]; SRC, OUT_GLB, OUT_BLEND = A[0], A[1], A[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
mw = ob.matrix_world.copy(); ob.parent = None; ob.data.transform(mw); ob.matrix_world = Matrix()
ob.name = ob.data.name = 'BahamutFish'
# --- cut the bull away: every face wholly above the saddle top inside the bull's box
ZC = .14
isbull = lambda p: p.z > ZC and -.62 < p.y < .32 and abs(p.x) < .3
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(ob.data)
for f in bm.faces: f.select = all(isbull(v.co) for v in f.verts)
bmesh.update_edit_mesh(ob.data); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
bull = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o is not ob][0]; bull.name = bull.data.name = 'BahamutBull'
print('SPLIT fish', len(ob.data.vertices), 'bull', len(bull.data.vertices))
bv = [v.co for v in bull.data.vertices]; top = max(bv, key=lambda p: p.z)
fv = [v.co.copy() for v in ob.data.vertices]
X = Vector((1, 0, 0)); Y = Vector((0, 1, 0)); Z = Vector((0, 0, 1))
def midz(y, r=.06):
    zs = [p.z for p in fv if abs(p.y - y) < r and abs(p.x) < .12]
    return (min(zs) + max(zs)) / 2 if zs else 0
arm = bpy.data.armatures.new('BahamutRig'); ao = bpy.data.objects.new('BahamutRig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
def bone(name, h, t, parent=None):
    b = arm.edit_bones.new(name); b.head = h; b.tail = t; b.roll = 0
    if parent: b.parent = parent; b.use_connect = (parent.tail - b.head).length < 1e-4
    return b
c0 = Vector((0, -.1, midz(-.1)))
root = bone('root', c0, c0 + Z * .15)
# spine from the middle forward to the snout, and back to the tail
ys = [-.1, -.45, -.95]; par = root
for i in range(2): par = bone(f'head_{i + 1:02d}', Vector((0, ys[i], midz(ys[i]))), Vector((0, ys[i + 1], midz(ys[i + 1]))), par)
ys = [-.1, .2, .45, .65]; par = root
for i in range(3): par = bone(f'body_{i + 1:02d}', Vector((0, ys[i], midz(ys[i]))), Vector((0, ys[i + 1], midz(ys[i + 1]))), par)
tf = bone('tailfin_01', Vector((0, .65, midz(.65))), Vector((-.12, .82, .1)), par); bone('tailfin_02', tf.tail, Vector((-.2, .9, .45)), tf)
for side, s in (('L', 1), ('R', -1)):   # +X is the fish's left (it faces -Y)
    wide = [p for p in fv if s * p.x > .3 and p.y < -.05]
    tip = max(wide, key=lambda p: s * p.x - p.z * .3) if wide else Vector((s * .5, -.35, -.5))
    base = Vector((s * .2, -.35, -.25)); mid = (base + tip) / 2
    p = bone(f'fin_{side}_01', base, mid, arm.edit_bones['head_01']); bone(f'fin_{side}_02', mid, tip, p)
bb = bone('bull', Vector((0, -.15, ZC)), Vector((0, -.15, .38)), root)
bh = bone('bull_head', Vector((0, -.28, .38)), Vector((0, -.32, .6)), bb)
bone('jewel', top - Z * .04, top + Z * .04, bh)
bpy.ops.object.mode_set(mode='OBJECT')
bones = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.bones}
def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
def weigh(o, pool_of):
    o.parent = ao; mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = ao
    gs = {n: o.vertex_groups.new(name=n) for n in bones}
    for v in o.data.vertices:
        pool = pool_of(v.co); ds = sorted((segd(v.co, *bones[k]), k) for k in pool)[:3]
        ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
        for (d, k), w in zip(ds, ws): gs[k].add([v.index], w / s_, 'REPLACE')
FISH = ['head_01', 'head_02', 'body_01', 'body_02', 'body_03', 'tailfin_01', 'tailfin_02']
FINS = ['fin_L_01', 'fin_L_02', 'fin_R_01', 'fin_R_02']
# only the orange fin itself follows the fin bones; the blue scales beside it stay on the body (Will, Dec 13)
import numpy as np
img = next(n.image for m in ob.data.materials if m and m.use_nodes for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
IW, IH = img.size; px = np.empty(IW * IH * 4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(IH, IW, 4)
uvl = ob.data.uv_layers.active.data; FINV = set()
for poly in ob.data.polygons:
    for li in poly.loop_indices:
        u, v = uvl[li].uv; r, g, b_, _ = px[min(IH - 1, max(0, int(v * IH))), min(IW - 1, max(0, int(u * IW)))]
        if r > .35 and r - b_ > .18 and g > b_: FINV.add(ob.data.loops[li].vertex_index)
weigh(ob, lambda p: ['tailfin_01', 'tailfin_02'] if p.y > .64 else FISH)   # the whole tail fin, its red tip and lower lobe too, rides the tail bones and never the body (Will, Dec 13)
fin_idx = [v.index for v in ob.data.vertices if v.index in FINV and abs(v.co.x) > .2 and -.75 < v.co.y < .0 and v.co.z < -.15]
print('FIN VERTS', len(fin_idx))
gs = {g.name: g for g in ob.vertex_groups}
for i in fin_idx:
    co = ob.data.vertices[i].co; ds = sorted((segd(co, *bones[k]), k) for k in FINS)[:2]
    for k in bones: gs[k].remove([i])
    ws = [1 / (d + .03) ** 4 for d, _ in ds]; s_ = sum(ws)
    for (d, k), w in zip(ds, ws): gs[k].add([i], w / s_, 'REPLACE')
weigh(bull, lambda p: ['bull', 'bull_head'])
for o in (ob, bull):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')
fset = set(fin_idx)   # after smoothing, strip any fin pull that crept onto the body scales
for v in ob.data.vertices:
    if v.index in fset: continue
    gone = [g.group for g in v.groups if ob.vertex_groups[g.group].name in FINS]
    if not gone: continue
    for gi in gone: ob.vertex_groups[gi].remove([v.index])
    tot = sum(g.weight for g in v.groups)
    if tot > 1e-6:
        for g in v.groups: g.weight /= tot
    else: gs['head_01'].add([v.index], 1., 'REPLACE')
import collections   # twin vertices on texture seams share one weight set, so the seams never open into cracks (Will, Dec 13)
for o in (ob, bull):
    tw = collections.defaultdict(list)
    for v in o.data.vertices: tw[tuple(round(c, 5) for c in v.co)].append(v.index)
    for idx in tw.values():
        if len(idx) < 2: continue
        acc = collections.defaultdict(float)
        for i in idx:
            for g in o.data.vertices[i].groups: acc[g.group] += g.weight / len(idx)
        for i in idx:
            for g in list(o.data.vertices[i].groups): o.vertex_groups[g.group].remove([i])
            for gi, w in acc.items():
                if w > 1e-4: o.vertex_groups[gi].add([i], w, 'REPLACE')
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
def pose(fn, name, frames):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ao.animation_data_create(); ao.animation_data.action = act
    for f in range(frames + 1):
        q = fn(f / frames)
        for b in pb:
            b.rotation_quaternion = q.get(b.name, Quaternion()); b.keyframe_insert('rotation_quaternion', frame=f)
            if b.name in ('root', 'bull'): b.location = q.get('_lift' if b.name == 'root' else '_hop', Vector()); b.keyframe_insert('location', frame=f)
    ao.animation_data.action = None
# bone-local Y is up for root and bull, so a lift is (0, h, 0); (0, 0, f) moves forward for those upright bones
def swim(q, w, amp, fin):   # a travelling wave down the body into the tail fin, and the fins rowing
    for i, n in enumerate(['body_01', 'body_02', 'body_03', 'tailfin_01', 'tailfin_02']): q[n] = wq(n, Z, amp * (.4 + .3 * i) * math.sin(w - i * .9))
    q['head_01'] = wq('head_01', Z, -amp * .3 * math.sin(w + .6))
    for s, side in ((1, 'L'), (-1, 'R')):
        q[f'fin_{side}_01'] = comb(wq(f'fin_{side}_01', Y, s * fin * math.sin(w)), wq(f'fin_{side}_01', X, .3 * fin * math.cos(w)))
        q[f'fin_{side}_02'] = wq(f'fin_{side}_02', Y, s * fin * .8 * math.sin(w - .8))
def bullq(q, tilt=0, roll=0, nod=0, yaw=0):   # the bull rocks on his back: tilt back/forward, roll side to side, head nods and looks
    q['bull'] = comb(wq('bull', X, tilt), wq('bull', Y, roll)); q['bull_head'] = comb(wq('bull_head', X, nod + .45), wq('bull_head', Z, yaw))   # nose down, looking ahead (Will, Dec 13)
def idle(t):   # bobbing in the water, lazy swim wave, fins rowing; the bull shifts his weight, looks round and tosses his head
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .05 * math.sin(w), 0))}
    q['root'] = comb(wq('root', X, .05 * math.sin(w + .5)), wq('root', Y, .04 * math.sin(2 * w)))
    swim(q, 2 * w, .18, .35)
    bullq(q, -.06 * math.sin(w + .5), .08 * math.sin(2 * w + 1), -.35 * bump(t, .55, .7), .5 * math.sin(w))
    return q
def walk(t):   # swimming hard: a big wave down the body, the fins beating
    w = 2 * math.pi * t; q = {'_lift': Vector((0, .06 * math.sin(2 * w), 0))}
    swim(q, w, .32, .6); q['root'] = wq('root', X, .06 * math.sin(2 * w))
    bullq(q, .1 * math.sin(2 * w), .12 * math.sin(w), .1 * math.sin(2 * w))
    return q
def sweep(side):   # the whole fish winds up, then whips round so the tail fin scythes through the target; the bull clings on
    def f(t):
        if t < .35: k = -ease(t / .35)
        elif t < .55: k = -1 + 2.4 * ease((t - .35) / .2)
        elif t < .7: k = 1.4
        else: k = 1.4 * (1 - ease((t - .7) / .3))
        q = {'_lift': Vector((0, .1 * abs(k), 0))}; cling = bump(t, .45, .85)
        if side == 0:   # from underneath: nose dives, the tail comes up and over from below
            q['root'] = wq('root', X, .55 * k)
            for i, n in enumerate(['body_01', 'body_02', 'body_03', 'tailfin_01', 'tailfin_02']): q[n] = wq(n, X, -.35 * k * (.5 + .2 * i))
            q['head_01'] = wq('head_01', X, .2 * k)
            bullq(q, -.6 * cling - .2 * max(0, -k), .25 * math.sin(30 * t) * cling, .4 * cling)
        else:
            q['root'] = comb(wq('root', Z, side * .9 * k), wq('root', Y, -side * .3 * k))
            for i, n in enumerate(['body_01', 'body_02', 'body_03', 'tailfin_01', 'tailfin_02']): q[n] = wq(n, Z, -side * .4 * k * (.5 + .25 * i))
            q['head_01'] = wq('head_01', Z, side * .25 * k)
            bullq(q, -.25 * cling + .3 * math.sin(26 * t) * cling * .4, side * (.55 * cling + .15 * max(0, -k)), .3 * cling, -side * .4 * cling)
        for s, sd in ((1, 'L'), (-1, 'R')): q[f'fin_{sd}_01'] = wq(f'fin_{sd}_01', Y, s * .7 * abs(k)); q[f'fin_{sd}_02'] = wq(f'fin_{sd}_02', Y, s * .5 * abs(k))
        return q
    return f
BODY = ['body_01', 'body_02', 'body_03', 'tailfin_01', 'tailfin_02']
def whip(side):   # (Will, Dec 13) the whole fish whips round so the tail really strikes the foe in front; the bull hops off his back
    def f(t):     # as the fish turns under him, keeping his eyes on the foe, and lands back on as the fish comes round again
        if t < .28: yw, bend = -.45 * ease(t / .28), -.4 * ease(t / .28)
        elif t < .48: u = ease((t - .28) / .2); yw, bend = -.45 + (math.pi + .45) * u, -.4 + 1.3 * math.sin(math.pi * u) + .25 * u
        elif t < .62: yw, bend = math.pi, .25 + .45 * bump(t, .48, .62)                      # the tail fin slams through
        else: u = ease((t - .62) / .38); yw, bend = math.pi * (1 - u), .25 * (1 - u) - .35 * math.sin(math.pi * u)
        hop = bump(t, .3, .8)
        q = {'_lift': Vector((0, .08 * bump(t, .25, .7), .12 * bump(t, .35, .65)))}
        q['root'] = wq('root', Z, side * yw)
        for i, n in enumerate(BODY): q[n] = wq(n, Z, side * .3 * bend * (.5 + .3 * i))           # the tail curls into the strike
        q['head_01'] = wq('head_01', Z, -side * .15 * bend)
        for s_, sd in ((1, 'L'), (-1, 'R')): q[f'fin_{sd}_01'] = wq(f'fin_{sd}_01', Y, s_ * .6 * hop); q[f'fin_{sd}_02'] = wq(f'fin_{sd}_02', Y, s_ * .4 * hop)
        q['_hop'] = Vector((0, .32 * hop, 0))
        bullq(q, -.25 * hop, .15 * math.sin(math.pi * hop) * side, .1 * hop)
        q['bull'] = comb(wq('bull', Z, -side * yw * hop), q['bull'])                              # he hangs in the air facing the foe
        return q
    return f
def spin(side):   # a full turn the other way round: the tail sweeps through the foe as it passes the front, the bull lurching with him
    def f(t):
        if t < .25: yw, bend = .4 * ease(t / .25), .3 * ease(t / .25)
        elif t < .8: u = (t - .25) / .55; e = u * u * (3 - 2 * u); yw, bend = .4 - (2 * math.pi + .4) * e, .3 - 1.2 * math.sin(math.pi * u)
        else: yw, bend = -2 * math.pi, -.9 * (1 - ease((t - .8) / .2)) * 0
        sp = bump(t, .25, .8)
        q = {'_lift': Vector((0, .1 * sp, .1 * bump(t, .4, .65)))}
        q['root'] = comb(wq('root', Z, side * yw), wq('root', Y, side * .25 * sp))
        for i, n in enumerate(BODY): q[n] = wq(n, Z, side * .3 * bend * (.5 + .3 * i))
        q['head_01'] = wq('head_01', Z, -side * .15 * bend)
        for s_, sd in ((1, 'L'), (-1, 'R')): q[f'fin_{sd}_01'] = wq(f'fin_{sd}_01', Y, s_ * .7 * sp); q[f'fin_{sd}_02'] = wq(f'fin_{sd}_02', Y, s_ * .5 * sp)
        q['_hop'] = Vector((0, .05 * sp, 0))
        bullq(q, -.35 * sp, -side * .6 * sp, .15 * sp, side * .4 * sp)                         # thrown outward, leaning hard into the turn
        return q
    return f
def leap(t):   # his special: the fish braces and heaves, the bull springs high off his back, hangs (the jewel fires), and lands
    q = {}; brace = bump(t, 0, .25) + .6 * bump(t, .78, .95)
    q['_lift'] = Vector((0, -.08 * brace, 0)); q['root'] = wq('root', X, -.12 * brace)
    h = 0 if t < .18 else (math.sin(math.pi * min(1, (t - .18) / .6)) if t < .78 else 0)
    q['_hop'] = Vector((0, .85 * h, .1 * h))
    spin = ease((t - .2) / .5) if t < .7 else 1
    bullq(q, .35 * bump(t, .1, .22) - .5 * bump(t, .3, .7), 0, .7 * bump(t, .3, .7))   # crouch, then tuck the head down to aim the jewel
    swim(q, 6 * math.pi * t, .08 + .2 * brace, .4 + .5 * brace)
    return q
def taunt(t):   # the bull rears and stamps on his back while the fish flicks its tail
    r = bump(t, .1, .5); st = bump(t, .55, .7) + bump(t, .72, .87); q = {'_hop': Vector((0, .06 * st, 0))}
    bullq(q, -.7 * r, .1 * st, -.4 * r + .3 * st, .3 * math.sin(10 * t))
    swim(q, 8 * math.pi * t, .2, .5)
    return q
def hit(t):
    k = ease(t / .25) if t < .25 else 1 - ease((t - .25) / .75); q = {}
    q['root'] = wq('root', Z, .15 * k); swim(q, 0, 0, 0); bullq(q, -.3 * k, .3 * k, .3 * k)
    return q
def death(t):   # he rolls belly-up and sinks; the bull tumbles off
    k = ease(t); q = {'_lift': Vector((0, -.25 * k, 0)), '_hop': Vector((.5 * k, .3 * bump(t, 0, .6) - .2 * k, .1 * k))}
    q['root'] = wq('root', Y, 2.6 * k); bullq(q, .3 * k, 1.4 * k, .5 * k)
    return q
for fn, name, n in [(idle, 'idle', 150), (walk, 'walk', 36), (whip(1), 'attack', 36), (spin(-1), 'attack2', 40), (sweep(0), 'attack3', 30),
                    (leap, 'cast', 48), (taunt, 'taunt', 45), (hit, 'hit', 12), (death, 'death', 45)]:
    pose(fn, name, n)
for b in pb: b.rotation_quaternion = Quaternion(); b.location = Vector()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_image_format='AUTO', export_skins=True, export_apply=False)
print('EXPORTED')
