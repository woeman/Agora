# The ripe barley of the Black Land's fields: one strip, seen from the front, on nothing. bestiary/js/saga/barley.js cuts it
# into cards.   python3 barley.py out.png [width] [samples]
import math, random, sys
import bpy
from mathutils import Vector

out, W, N = sys.argv[1], int((sys.argv[2:] or [1536])[0]), int((sys.argv[3:] or [96])[0])
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def straw(name, a, b, rough=.55, through=.25):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes['Principled BSDF']
    info, ramp = t.nodes.new('ShaderNodeObjectInfo'), t.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*a, 1), (*b, 1)
    t.links.new(info.outputs['Random'], ramp.inputs[0]); t.links.new(ramp.outputs[0], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    p.inputs['Subsurface Weight'].default_value = through; p.inputs['Subsurface Radius'].default_value = (.02, .012, .004)
    return m


STEM = straw('stem', (.36, .27, .07), (.55, .38, .12)); LEAF = straw('leaf', (.16, .19, .045), (.46, .34, .10))
GRAIN = straw('grain', (.55, .33, .085), (.74, .49, .16)); AWN = straw('awn', (.68, .47, .17), (.85, .64, .29))


def mesh(name, verts, faces, mats, idx):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces)
    for x in mats: m.materials.append(x)
    m.polygons.foreach_set('material_index', idx); m.polygons.foreach_set('use_smooth', [True] * len(faces)); m.update(); return m


def tube(V, F, I, path, radii, mat, sides=6):
    base = len(V)
    for i, p in enumerate(path):
        d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); u = d.cross(Vector((.3, 1, .1))).normalized(); v = d.cross(u)
        for k in range(sides):
            a = k / sides * math.tau; V.append(tuple(p + (u * math.cos(a) + v * math.sin(a)) * radii[i]))
    for i in range(len(path) - 1):
        for k in range(sides):
            a, b = base + i * sides + k, base + i * sides + (k + 1) % sides
            F.append((a, b, b + sides, a + sides)); I.append(mat)


def plant():
    V, F, I = [], [], []
    tall, lean, turn = random.uniform(.78, 1), random.uniform(.03, .17), random.uniform(0, math.tau)
    side = Vector((math.cos(turn), math.sin(turn), 0))
    at = lambda k: Vector((0, 0, tall * (k - .05 * lean * k ** 4))) + side * lean * k ** 2.6
    tube(V, F, I, [at(k / 9 * .8) for k in range(10)], [.0062 - .003 * k / 9 for k in range(10)], 0)
    for _ in range(random.choice((1, 2, 3))):  # leaves, folding over
        k0, a, length = random.uniform(.12, .6), random.uniform(0, math.tau), random.uniform(.2, .36)
        d, w, root = Vector((math.cos(a), math.sin(a), 0)), random.uniform(.008, .013), at(k0); across = Vector((-d.y, d.x, 0)); b = len(V)
        for j in range(9):
            t = j / 8; p = root + d * length * t * .75 + Vector((0, 0, length * (1.0 * t - 1.35 * t * t))); half = w * math.sin(math.pi * min(1, .12 + t * .88)) * (1 - .3 * t)
            V.extend((tuple(p - across * half), tuple(p + Vector((0, 0, -.003))), tuple(p + across * half)))
        for j in range(8):
            for q in (0, 1): F.append((b + j * 3 + q, b + j * 3 + q + 1, b + j * 3 + q + 4, b + j * 3 + q + 3)); I.append(1)
    # the ear: two rows of plump grains up a bent rachis, each with a long beard
    spin = random.uniform(0, math.pi)
    for j in range(22):
        k = .8 + .2 * j / 21; c = at(k); d = (at(k + .02) - at(k - .02)).normalized(); s = 1 if j % 2 else -1
        o = Vector((math.cos(spin), math.sin(spin), 0)); o = (o - d * o.dot(d)).normalized() * s
        size = (.0135 if j < 17 else .010) * (1 if j > 1 else .7); g0 = c + o * size * .85; axis = (d + o * .32).normalized()
        tube(V, F, I, [g0 + axis * size * x for x in (-1.5, -.9, 0, .9, 1.7)], [size * r for r in (.12, .52, .68, .46, .08)], 2, 7)
        tip = g0 + axis * size * 1.6; reach = random.uniform(.13, .19); bend = (axis * 1.0 + d * .7 + o * .12 + Vector((random.uniform(-.09, .09), random.uniform(-.09, .09), 0))).normalized()
        tube(V, F, I, [tip, tip + bend * reach * .5, tip + bend * reach + o * .006], [.0017, .0012, .0005], 3, 3)
    return mesh('barley', V, F, [STEM, LEAF, GRAIN, AWN], I)


kinds = [plant() for _ in range(14)]
WIDE = 3.2  # the strip, in heights; its two ends match, so a card can be cut anywhere
for i in range(230):
    x, y, z, r, s = random.uniform(0, WIDE), random.uniform(-.19, .19), 0, random.uniform(0, math.tau), random.uniform(.74, 1)
    me = random.choice(kinds)
    for wrap in (-WIDE, 0, WIDE):
        if not -.3 < x + wrap < WIDE + .3: continue
        o = bpy.data.objects.new('b', me); o.location = (x + wrap, y, z); o.rotation_euler = (random.uniform(-.03, .03), 0, r); o.scale = (s,) * 3; S.collection.objects.link(o)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = WIDE; tilt = math.radians(14)
HIGH = 1.28
cam.location = Vector((WIDE / 2, 0, HIGH / 2 - .02)) + Vector((0, -math.cos(tilt), math.sin(tilt))) * 6; cam.rotation_euler = (math.pi / 2 - tilt, 0, 0)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); S.collection.objects.link(sun)
sun.data.energy, sun.data.color, sun.data.angle = 5.2, (1, .80, .55), .02; sun.rotation_euler = Vector((12, -6, 7)).to_track_quat('Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
S.render.engine = 'CYCLES'; S.cycles.samples = N; S.cycles.use_denoising = False; S.render.film_transparent = True
S.render.resolution_x, S.render.resolution_y = W, round(W * HIGH / WIDE)
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
S.render.image_settings.file_format, S.render.image_settings.color_mode = 'PNG', 'RGBA'; S.render.filepath = out
bpy.ops.render.render(write_still=True)
