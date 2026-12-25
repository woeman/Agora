# The lanterns of the African map, one for each encounter: hammered bronze and fired clay, a flame inside, and a cut-out
# standing in front of it.   python3 lanterns.py <1..6> out.png [height] [samples]
import math, random, sys
import bpy
from mathutils import Vector

which, out = int(sys.argv[1]), sys.argv[2]
H, N = int((sys.argv[3:] or [1340])[0]), int((sys.argv[4:] or [96])[0])
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def material(name, base, metal=0, rough=.5, bump=0, scale=20, tint=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    noise, ramp = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeValToRGB')
    noise.inputs['Scale'].default_value = scale * .35; noise.inputs['Detail'].default_value = 8
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .38, .66
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*(tint or [c * .4 for c in base]), 1), (*base, 1)
    coord = t.nodes.new('ShaderNodeTexCoord'); t.links.new(coord.outputs['Object'], noise.inputs['Vector'])
    t.links.new(noise.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], p.inputs['Base Color'])
    if bump:
        dents, b = t.nodes.new('ShaderNodeTexVoronoi'), t.nodes.new('ShaderNodeBump'); dents.inputs['Scale'].default_value = scale; dents.feature = 'SMOOTH_F1'
        b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .02
        t.links.new(coord.outputs['Object'], dents.inputs['Vector']); t.links.new(dents.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
    return m


BRONZE = material('bronze', (.50, .27, .11), 1, .34, .55, 26, (.10, .05, .025))
CLAY = material('clay', (.42, .13, .055), 0, .7, .25, 40, (.20, .055, .025))
IRON = material('iron', (.09, .07, .06), 1, .5, .3, 40)
SHADE = material('shade', (.004, .002, .001), 0, 1); SHADE.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
GLASS = bpy.data.materials.new('horn'); GLASS.use_nodes = True  # scraped horn: it glows where the flame is near
t = GLASS.node_tree; t.nodes.clear()
o, e, tr, mix = (t.nodes.new('ShaderNode' + k) for k in ('OutputMaterial', 'Emission', 'BsdfTranslucent', 'AddShader'))
geo, sep, grain = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeVectorMath'), t.nodes.new('ShaderNodeTexNoise')
sep.operation = 'DISTANCE'; sep.inputs[1].default_value = (0, 0, .02)
ramp = t.nodes.new('ShaderNodeValToRGB'); R = ramp.color_ramp
R.elements[0].position, R.elements[0].color = .12, (1, .60, .19, 1); R.elements[1].position, R.elements[1].color = .78, (.10, .017, .003, 1); x = R.elements.new(.36); x.color = (.62, .19, .03, 1)
wob, scale = t.nodes.new('ShaderNodeMath'), t.nodes.new('ShaderNodeMath'); wob.operation = 'MULTIPLY_ADD'; wob.inputs[1].default_value = .22
grain.inputs['Scale'].default_value = 7; grain.inputs['Detail'].default_value = 5
flat = t.nodes.new('ShaderNodeVectorMath'); flat.operation = 'MULTIPLY'; flat.inputs[1].default_value = (1.7, 0, 1); t.links.new(geo.outputs['Object'], flat.inputs[0]); t.links.new(flat.outputs[0], sep.inputs[0]); t.links.new(geo.outputs['Object'], grain.inputs['Vector']); t.links.new(grain.outputs[0], wob.inputs[0]); t.links.new(sep.outputs['Value'], wob.inputs[2])
t.links.new(wob.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], e.inputs[0]); e.inputs[1].default_value = 1.05
tr.inputs[0].default_value = (.2, .07, .02, 1); t.links.new(e.outputs[0], mix.inputs[0]); t.links.new(tr.outputs[0], mix.inputs[1]); t.links.new(mix.outputs[0], o.inputs[0])


def glow(col, k):
    m = bpy.data.materials.new('glow'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    p.inputs['Emission Color'].default_value = (*col, 1); p.inputs['Emission Strength'].default_value = k; return m


def add(name, V, F, mat, smooth=False, bevel=0):
    m = bpy.data.meshes.new(name); m.from_pydata(V, [], F); m.materials.append(mat); m.polygons.foreach_set('use_smooth', [smooth] * len(F)); m.update()
    ob = bpy.data.objects.new(name, m); S.collection.objects.link(ob)
    if bevel: b = ob.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    return ob


def turned(profile, mat, n=6, bevel=.008, spin=0, smooth=False):  # a profile [(radius, z)] turned on n sides
    V = [(r * math.cos(spin + k / n * math.tau), r * math.sin(spin + k / n * math.tau), z) for r, z in profile for k in range(n)]
    F = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(profile) - 1) for k in range(n)]
    F += [tuple(range(n))[::-1], tuple((len(profile) - 1) * n + k for k in range(n))]
    return add('turned', V, F, mat, smooth, bevel)


def bar(a, b, r, mat, n=8):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(Vector((.31, .9, .2))).normalized(); v = d.cross(u)
    V = [tuple(p + (u * math.cos(k / n * math.tau) + v * math.sin(k / n * math.tau)) * r) for p in (a, b) for k in range(n)]
    return add('bar', V, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], mat, n > 6)


def ring(at, R, r, mat, turn=0):
    bpy.ops.mesh.primitive_torus_add(location=at, major_radius=R, minor_radius=r, major_segments=40, minor_segments=12, rotation=(math.pi / 2, 0, turn))
    ob = bpy.context.object; ob.data.materials.append(mat); bpy.ops.object.shade_smooth(); return ob


# the body: six horn panes in a bronze cage between a clay dome and a clay foot
turned([(.40, .50), (.44, .50), (.44, .555), (.40, .575)], BRONZE); turned([(.40, -.575), (.44, -.555), (.44, -.50), (.40, -.50)], BRONZE)
turned([(.395, .575), (.385, .63), (.34, .72), (.255, .80), (.17, .85), (.14, .865)], CLAY, 48, 0, 0, True)
turned([(.15, .86), (.17, .875), (.17, .90), (.12, .925), (.085, .97), (.06, .985), (.075, 1.0), (.05, 1.04), (.03, 1.05)], BRONZE, 32, .003, 0, True)
turned([(.02, -.99), (.045, -.955), (.03, -.93), (.06, -.90), (.05, -.87), (.12, -.83), (.24, -.76), (.33, -.67), (.375, -.60), (.39, -.575)], CLAY, 48, 0, 0, True)
for k in range(24):  # studs on the dome, a dotted band as on fired pots
    a = k / 24 * math.tau
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.012, location=(.392 * math.cos(a), .392 * math.sin(a), .615), segments=12, ring_count=8); bpy.context.object.data.materials.append(BRONZE)
    b = (k + .5) / 24 * math.tau
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.009, location=(.352 * math.cos(b), .352 * math.sin(b), .705), segments=12, ring_count=8); bpy.context.object.data.materials.append(BRONZE)
turned([(.355, -.5), (.355, .5)], GLASS, 6, 0)
post = [(.405 * math.cos(k * math.pi / 3), .405 * math.sin(k * math.pi / 3)) for k in range(6)]
for k, (x, y) in enumerate(post):
    bar((x, y, -.51), (x, y, .51), .026, BRONZE, 12)
    for z in (-.3, 0, .3): ring((x, y, z), .031, .008, BRONZE).rotation_euler = (0, 0, 0)
    X, Y = post[(k + 1) % 6]
    for row in range(3):  # a zigzag fret at the head and foot of each pane
        for z0, s in ((.46, -1), (-.46, 1)):
            if row: continue
            pts = [(x + (X - x) * j / 8, y + (Y - y) * j / 8, z0 + s * (.055 if j % 2 else 0)) for j in range(9)]
            for a, b in zip(pts, pts[1:]): bar(a, b, .0075, BRONZE, 6)
for k in range(9): ring((0, 0, 1.115 + k * .092), .05 if k else .07, .013, IRON, math.pi / 2 * (k % 2))

# the cut-out, in front of the front pane: polygons in the pane's own square, -1 to 1 across and up
FRONT, WIDE, TALL = -.325, .192, .455


def cut(*shapes):
    for pts in shapes:
        n = len(pts); V = [(x * WIDE, FRONT + d, z * TALL) for d in (0, -.012) for x, z in pts]
        c = bpy.data.curves.new('cut', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = .005
        sp = c.splines.new('POLY'); sp.points.add(n - 1); sp.use_cyclic_u = True
        for p, (x, z) in zip(sp.points, pts): p.co = (x * WIDE, z * TALL, 0, 1)
        ob = bpy.data.objects.new('cut', c); ob.rotation_euler = (math.pi / 2, 0, 0); ob.location = (0, FRONT, 0); c.materials.append(SHADE); S.collection.objects.link(ob)


blob = lambda x, z, rx, rz, a=0, n=20: [(x + math.cos(k / n * math.tau) * rx * math.cos(a) - math.sin(k / n * math.tau) * rz * math.sin(a) * .4, z + math.cos(k / n * math.tau) * rx * math.sin(a) * .4 + math.sin(k / n * math.tau) * rz * math.cos(a)) for k in range(n)]
line = lambda pts, w: [(x - w, z) for x, z in pts] + [(x + w, z) for x, z in reversed(pts)]
ground = lambda z, amp=.02, ph=0: [(-1, -.98)] + [(-1 + j / 10, z + amp * math.sin(j * .9 + ph)) for j in range(21)] + [(1, -.98)]
if which == 1:  # barley by the river
    cut(ground(-.62)); random.seed(5)
    for i in range(9):
        x, h, lean = -.84 + i * .21, random.uniform(.05, .42), random.uniform(-.07, .1); top = (x + lean, h)
        cut(line([(x, -.7), (x + lean * .4, (h - .7) / 2), top], .014))
        for j in range(6):
            z = h - .06 + j * .042
            for s in (-1, 1): cut(blob(top[0] + lean * .06 * j + s * .042, z, .04, .032, s * .9, 10)); cut([(top[0] + s * .05, z + .01), (top[0] + s * .07, z + .02), (top[0] + s * .15 + lean * .2, z + .17)])
elif which == 2:  # a camel, loaded with slabs of salt
    cut(ground(-.60, .035, 1))
    body = [(-.50, -.02), (-.42, .10), (-.24, .13), (-.12, .30), (.02, .34), (.14, .24), (.24, .12), (.38, .08), (.48, -.03), (.60, -.02), (.68, .10), (.70, .28), (.66, .36), (.70, .42), (.80, .42), (.95, .35), (.96, .30), (.84, .29), (.80, .20), (.78, .04), (.70, -.12), (.54, -.19), (.40, -.20), (.10, -.18), (-.20, -.18), (-.38, -.16), (-.50, -.12)]
    cut(body)
    for x, k in ((-.44, -.05), (-.33, .05), (.32, .05), (.43, -.05)): cut([(x - .055, -.1), (x + .055, -.1), (x + .02 + k * .3, -.36), (x + .025 + k, -.62), (x + .06 + k, -.65), (x - .04 + k, -.65), (x - .02 + k * .3, -.36)])
    cut([(-.52, -.02), (-.60, -.24), (-.56, -.25), (-.47, -.05)], [(-.26, .10), (.0, .08), (.02, -.30), (-.28, -.30)], [(.05, .08), (.27, .10), (.29, -.30), (.05, -.30)])
elif which == 3:  # a crocodile at the pool, canyon walls either side
    cut([(-1, -.98), (-1, .98), (-.62, .98), (-.56, .7), (-.66, .5), (-.55, .2), (-.70, -.05), (-.60, -.35), (-.72, -.6), (-.5, -.98)], [(1, -.98), (1, .98), (.55, .98), (.66, .75), (.55, .5), (.70, .22), (.60, -.08), (.74, -.35), (.62, -.62), (.5, -.98)])
    cut(ground(-.72, .012)); croc = [(-.92, -.50), (-.84, -.455), (-.66, -.44), (-.50, -.41), (-.46, -.36), (-.40, -.355), (-.36, -.40), (-.26, -.40)]
    croc += [(-.22 + i * .055 / 2, -.375 + .022 * (i % 2) + .02 * math.sin(i / 17 * math.pi)) for i in range(18)]  # the ridge down the back
    croc += [(.34 + i * .06 / 2, -.40 - i * .012 + .03 * (i % 2)) for i in range(16)] + [(.93, -.62), (.80, -.63), (.62, -.60), (.42, -.57), (.20, -.565), (-.05, -.57), (-.30, -.545), (-.46, -.51), (-.60, -.515), (-.88, -.535)]
    cut(croc, [(.14, -.53), (.27, -.53), (.33, -.62), (.24, -.70), (.40, -.725), (.15, -.725), (.20, -.63)], [(-.30, -.52), (-.17, -.52), (-.20, -.62), (-.28, -.70), (-.14, -.725), (-.40, -.725), (-.33, -.63)])
elif which == 4:  # the round tower and the long curved wall
    cut(ground(-.72)); cut([(-1, -.75), (-1, -.12), (-.6, -.17), (-.2, -.25), (.2, -.36), (.6, -.47), (1, -.52), (1, -.75)])
    cut([(-.02, -.75), (.10, .52), (.20, .60), (.38, .60), (.48, .52), (.62, -.75)])
    for i in range(9): cut([(-.95 + i * .09, -.14), (-.915 + i * .09, -.075), (-.88 + i * .09, -.14)])
elif which == 6:  # the Sphinx seen from the front, a pyramid at each shoulder
    cut([(-1, -.98), (-1, -.34), (-.62, .16), (-.22, -.34), (.10, -.34), (.56, .24), (1, -.30), (1, -.98)])
    cut([(-.44, -.90), (-.44, -.42), (-.34, -.18), (-.20, -.06), (-.17, .04), (-.40, -.02), (-.34, .22), (-.27, .40), (-.16, .50), (0, .53), (.16, .50), (.27, .40), (.34, .22), (.40, -.02), (.17, .04), (.20, -.06), (.34, -.18), (.44, -.42), (.44, -.90)])
    for s in (-1, 1): cut([(s * .24, -.92), (s * .24, -.60), (s * .32, -.54), (s * .58, -.54), (s * .66, -.60), (s * .66, -.92)])
    cut(ground(-.88))
else:  # a doorway cut in the cliff, sealed
    cut([(-1, -.98), (-1, .60), (-.7, .72), (-.35, .66), (-.05, .80), (.3, .70), (.62, .78), (1, .62), (1, -.98), (.40, -.98), (.33, .30), (.42, .30), (.42, .42), (-.42, .42), (-.42, .30), (-.33, .30), (-.40, -.98)])
    cut([(-.28, -.70), (-.24, .22), (.24, .22), (.28, -.70)], ground(-.78))
    cut([(-.5, -.80), (.5, -.80), (.5, -.86), (-.5, -.86)])
# the flame's own shape, just behind the pane, showing above the cut-out
flame = [(math.sin(k / 24 * math.pi) ** 1.3 * .055 * (1 - k / 34) * s + math.sin(k * .3) * .006, k / 24 * .33) for s, ks in ((1, range(25)), (-1, range(24, -1, -1))) for k in ks]
c = bpy.data.curves.new('flame', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; sp = c.splines.new('POLY'); sp.points.add(len(flame) - 1); sp.use_cyclic_u = True
for p, (x, z) in zip(sp.points, flame): p.co = (x, z, 0, 1)
f = bpy.data.objects.new('flame', c); f.rotation_euler = (math.pi / 2, 0, 0); f.location = (0, -.352 + .043, {1: .1, 2: .12, 3: -.12, 4: -.05, 5: -.05, 6: .27}[which]); c.materials.append(glow((1, .80, .42), 1.6)); S.collection.objects.link(f)
f.location.y = -.3125  # in front of the pane's flat, behind the cut-out


def light(kind, at, col, k, size=.5):
    l = bpy.data.lights.new('l', kind); l.energy = k; l.color = col
    if kind == 'AREA': l.size = size
    ob = bpy.data.objects.new('l', l); ob.location = at; ob.rotation_euler = (Vector(at)).to_track_quat('Z', 'Y').to_euler(); S.collection.objects.link(ob)


light('AREA', (-2.2, -2.6, 2.4), (1, .82, .62), 75, 1.2)
light('AREA', (2.4, 1.2, .6), (1, .26, .10), 90, .8); light('AREA', (-2.4, 1.4, -.2), (1, .30, .12), 70, .8)  # an ember rim down both sides
light('POINT', (0, -.75, -.1), (1, .5, .16), 5)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .035, .03, 1)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
cam.data.type = 'ORTHO'; HIGH = 2.86; cam.data.ortho_scale = HIGH; cam.location = (0, -6, .42); cam.rotation_euler = (math.pi / 2, 0, 0)
S.render.engine = 'CYCLES'; S.cycles.samples = N; S.cycles.use_denoising = True; S.render.film_transparent = True
S.render.resolution_y = H; S.render.resolution_x = round(H * 224 / 670)
S.view_settings.view_transform = 'Standard'
S.render.image_settings.file_format, S.render.image_settings.color_mode = 'PNG', 'RGBA'; S.render.filepath = out
bpy.ops.render.render(write_still=True)
