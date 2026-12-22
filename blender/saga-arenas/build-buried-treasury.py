#!/usr/bin/env python3
"""
Build polished Buried Treasury intermediate GLB from 03-buried-treasury-v01.glb:
- Preserves exact 7x8 battle floor bounds.
- Cuts back slab roof & removes floating boxy roof blocks.
- Softens boxy stone masonry with bevelled, organically weathered/broken edges.
- Replaces the 30-triangle grid on the Tablet of Destinies with a bevelled incised-lapis
  cuneiform slab using high-res procedural PBR + soft-gold-in-cuts emissive textures.
- Sculpts and places rich grounded Mesopotamian royal treasure (open coin chests, gold bullion
  ingots, lathed golden amphorae/ewers/chalices/censers, royal diadems, embossed votive shields,
  organic coin mounds) across the central dais, flanking relic plinths, sanctuary apron, opened
  western vaults, and eastern sand breach.
- Applies world-space macro weathering to earthen-brick to eliminate wall tiling repetition.
- Merges strictly 1 mesh per material (13 meshes total).

Usage:
  blender --background --python blender/saga-arenas/build-buried-treasury.py -- <src.glb> <mid.glb> [art_dir]
"""
import bmesh
import bpy
import math
import mathutils
import os
import random
import sys


def parse_args():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    if len(args) < 2:
        raise SystemExit('Usage: blender --background --python build-buried-treasury.py -- <src.glb> <mid.glb> [art_dir]')
    here = os.path.dirname(os.path.abspath(__file__))
    art_dir = args[2] if len(args) >= 3 else os.path.join(here, '.art-cache')
    return args[0], args[1], art_dir


SRC, MID, ART_DIR = parse_args()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)


def g2b(gx, gy, gz):
    return mathutils.Vector((gx, -gz, gy))


def b2g(v):
    return (v.x, v.z, -v.y)


for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.parent:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
for o in list(bpy.data.objects):
    if o.type == 'EMPTY':
        bpy.data.objects.remove(o, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.select_set(True)
bpy.context.view_layer.objects.active = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def hash_noise(x, y, z):
    n1 = math.sin(x * 1.37 + y * 2.11 - z * 0.93) * math.cos(z * 1.61 - x * 0.87 + y * 1.19)
    n2 = math.sin(x * 3.13 - z * 2.71 + y * 2.47) * math.cos(y * 3.41 + x * 1.97)
    n3 = math.sin(z * 5.23 + x * 4.31 - y * 3.89)
    return 0.55 * n1 + 0.30 * n2 + 0.15 * n3


def weather_stone(obj_name, cuts=2, bevel_w=0.10, noise_amp=0.10, slope_top=0.0, keep_bottom_y=None):
    obj = bpy.data.objects.get(obj_name)
    if not obj:
        return
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.015)
    if cuts > 0:
        bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=cuts, use_grid_fill=True)
    if bevel_w > 0:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > 0.45]
        if sharp:
            bmesh.ops.bevel(
                bm, geom=sharp, offset=bevel_w, segments=2, profile=0.45,
                affect='EDGES', clamp_overlap=True
            )
    pts = [b2g(v.co) for v in bm.verts]
    if not pts:
        bm.free()
        return
    y_min = min(p[1] for p in pts)
    y_max = max(p[1] for p in pts)
    y_span = max(0.1, y_max - y_min)

    for v in bm.verts:
        gx, gy, gz = b2g(v.co)
        t_h = max(0.0, min(1.0, (gy - y_min) / y_span))
        w = 0.25 + 0.75 * t_h
        if keep_bottom_y is not None and gy <= keep_bottom_y + 0.08:
            w = 0.0
        nx = hash_noise(gx, gy, gz)
        ny = hash_noise(gx + 13.7, gy + 5.3, gz - 7.1)
        nz = hash_noise(gx - 9.2, gy + 11.4, gz + 3.8)
        gx += nx * noise_amp * w
        gy += ny * noise_amp * (0.75 * w)
        gz += nz * noise_amp * w
        if slope_top and t_h > 0.72:
            gy -= slope_top * ((t_h - 0.72) / 0.28) * (0.5 + 0.5 * math.sin(gx * 1.15 + gz * 0.85))
        v.co = g2b(gx, gy, gz)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def init_vertex_color_like(me, ref_obj_name, col=(0.96, 0.96, 0.96, 1.0)):
    ref = bpy.data.objects.get(ref_obj_name)
    if not ref or not ref.data.color_attributes:
        return
    src_ca = ref.data.color_attributes[0]
    ca = me.color_attributes.new(name=src_ca.name, type=src_ca.data_type, domain=src_ca.domain)
    for item in ca.data:
        item.color = col


def assign_box_uv(bm, scale=0.45):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            gx, gy, gz = b2g(loop.vert.co)
            if az >= ax and az >= ay:
                u, v = gx * scale, gz * scale
            elif ax >= ay:
                u, v = gz * scale, gy * scale
            else:
                u, v = gx * scale, gy * scale
            loop[uv_layer].uv = (u, v)


def apply_brick_macro_variation(obj):
    """Subdivide large earthen-brick faces & apply world-space vertex colour drift so walls never repeat."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    long_edges = [e for e in bm.edges if e.calc_length() > 1.4]
    if long_edges:
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=2, use_grid_fill=True)
    # Re-project clean world-scale brick UVs (1 tile = 2.8m wide x 2.8m tall -> 16 courses = 17.5cm/course)
    assign_box_uv(bm, scale=0.36)
    bm.normal_update()
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()

    if not obj.data.color_attributes:
        obj.data.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    ca = obj.data.color_attributes[0]
    me = obj.data
    if ca.domain == 'CORNER':
        for poly in me.polygons:
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index]
                gx, gy, gz = b2g(v.co)
                w1 = math.sin(gx * 0.41 + gz * 0.37) * math.cos(gy * 0.53 - gx * 0.29)
                w2 = math.sin(gx * 0.97 - gy * 0.83 + gz * 0.71)
                shade = 0.94 + 0.08 * w1 + 0.04 * w2
                # Gentle warm/cool earthen drift + subtle grounded base darkening
                base_ao = 0.86 + 0.14 * min(1.0, max(0.0, (gy + 0.3) / 1.8))
                warm = 0.04 * math.sin(gx * 0.27 - gz * 0.31 + 1.2)
                c = ca.data[li].color
                r0, g0, b0 = (c[0], c[1], c[2]) if (c[0] + c[1] + c[2]) > 0.05 else (1.0, 1.0, 1.0)
                ca.data[li].color = (
                    min(1.0, max(0.45, r0 * shade * base_ao * (1.0 + warm))),
                    min(1.0, max(0.45, g0 * shade * base_ao)),
                    min(1.0, max(0.45, b0 * shade * base_ao * (1.0 - warm))),
                    1.0,
                )


# ==============================================================================
# STEP 1: Cut back the slab roof & soften boxy stone masonry
# ==============================================================================
roof = bpy.data.objects.get('buried-roof__sandstone')
if roof:
    for v in roof.data.vertices:
        gx, gy, gz = b2g(v.co)
        if gx > -1.35:
            gx = -1.35 - (gx - (-1.35)) * 0.10
        max_z = -14.6 + max(0.0, (-1.35 - gx) / 8.55) * 4.0
        if gz > max_z:
            gz = max_z
        gy = gy - 0.45 - max(0.0, (gx + 5.0) / 4.0) * 0.25
        v.co = g2b(gx, gy, gz)
    roof.data.update()
    weather_stone('buried-roof__sandstone', cuts=3, bevel_w=0.14, noise_amp=0.20, slope_top=0.35)

rfrag = bpy.data.objects.get('roof-fragments__earthen-brick')
if rfrag:
    for v in rfrag.data.vertices:
        gx, gy, gz = b2g(v.co)
        if gx > -3.85:
            gx = -3.85
        if gz > -9.85:
            gz = -9.85 - max(0.0, (gx + 8.9) / 5.0) * 1.1
        v.co = g2b(gx, gy, gz)
    rfrag.data.update()
    weather_stone('roof-fragments__earthen-brick', cuts=2, bevel_w=0.10, noise_amp=0.14, slope_top=0.18)

bceil = bpy.data.objects.get('buried-ceiling__earthen-brick')
if bceil:
    for v in bceil.data.vertices:
        gx, gy, gz = b2g(v.co)
        if gz > -12.8:
            gz = -12.8
        v.co = g2b(gx, gy, gz)
    bceil.data.update()
    weather_stone('buried-ceiling__earthen-brick', cuts=2, bevel_w=0.08, noise_amp=0.10)

for rem_name in ('fractured-roof-edge__sandstone', 'roof-fracture-stones__basalt'):
    obj = bpy.data.objects.get(rem_name)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

cl = bpy.data.objects.get('collapsed-lintels__earthen-brick')
if cl:
    for v in cl.data.vertices:
        gx, gy, gz = b2g(v.co)
        if gz < 0:
            if gx > 7.15:
                gx = 7.15 + (gx - 7.15) * 0.45
            gy -= max(0.0, (gx - 6.6)) * 0.35 + max(0.0, (-5.9 - gz)) * 0.18
            gz = max(-6.65, min(-5.15, gz))
        else:
            if gx > 7.45:
                gx = 7.45 + (gx - 7.45) * 0.55
            gy -= max(0.0, (gx - 6.6)) * 0.22
        v.co = g2b(gx, gy, gz)
    cl.data.update()

weather_stone('buried-bedrock__sandstone', cuts=2, bevel_w=0.18, noise_amp=0.28, slope_top=0.45, keep_bottom_y=-1.2)
weather_stone('buried-terraces__earthen-brick', cuts=2, bevel_w=0.14, noise_amp=0.18, slope_top=0.35, keep_bottom_y=4.2)
weather_stone('broken-piers__earthen-brick', cuts=2, bevel_w=0.09, noise_amp=0.11, slope_top=0.32, keep_bottom_y=-0.2)
weather_stone('broken-piers__sandstone', cuts=1, bevel_w=0.08, noise_amp=0.10, slope_top=0.22, keep_bottom_y=1.95)
weather_stone('collapsed-lintels__earthen-brick', cuts=2, bevel_w=0.11, noise_amp=0.14, slope_top=0.28)
weather_stone('collapsed-roof-slabs__sandstone', cuts=2, bevel_w=0.10, noise_amp=0.12, slope_top=0.18)
weather_stone('western-vault-lintels__earthen-brick', cuts=1, bevel_w=0.07, noise_amp=0.08, slope_top=0.14)
weather_stone('western-vault-piers__earthen-brick', cuts=1, bevel_w=0.06, noise_amp=0.07, keep_bottom_y=-0.5)
weather_stone('western-vault-piers__sandstone', cuts=1, bevel_w=0.05, noise_amp=0.06, keep_bottom_y=-0.5)
weather_stone('opened-vault-hatches__sandstone', cuts=1, bevel_w=0.05, noise_amp=0.05, keep_bottom_y=-0.2)
weather_stone('rear-buttresses__sandstone', cuts=1, bevel_w=0.07, noise_amp=0.07, slope_top=0.18, keep_bottom_y=-0.5)
weather_stone('rear-sanctuary__earthen-brick', cuts=1, bevel_w=0.06, noise_amp=0.06, slope_top=0.15, keep_bottom_y=-0.4)


# ==============================================================================
# STEP 2: Replace the 30-triangle grid on the Tablet of Destinies with an
#         authentic incised-lapis cuneiform face with soft gold glow inside cuts!
# ==============================================================================
old_tg = bpy.data.objects.get('relics__tablet-glow')
if old_tg:
    bpy.data.objects.remove(old_tg, do_unlink=True)

# Gently bevel the terracotta backing of the central tablet so it feels like carved ancient stone
rt_obj = bpy.data.objects.get('relics__terracotta')
if rt_obj:
    bm_rt = bmesh.new()
    bm_rt.from_mesh(rt_obj.data)
    bmesh.ops.remove_doubles(bm_rt, verts=bm_rt.verts, dist=0.005)
    t_edges = [
        e for e in bm_rt.edges
        if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > 0.6
        and b2g(e.verts[0].co)[2] < -6.5
    ]
    if t_edges:
        bmesh.ops.bevel(bm_rt, geom=t_edges, offset=0.025, segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm_rt, faces=bm_rt.faces)
    bm_rt.to_mesh(rt_obj.data)
    bm_rt.free()
    rt_obj.data.update()

# Build crisp slightly-pillow-bevelled incised lapis cuneiform slab on front of Tablet of Destinies
# Tablet lapis face sits at X=[-0.42, 0.42], Y=[2.08, 3.26], Z=-7.34.
# Place our carved face cleanly proud from Z=-7.35 to Z=-7.326 with smooth UV [0,1]x[0,1]!
tg_mat = bpy.data.materials.get('tablet-glow') or bpy.data.materials.new('tablet-glow')
tg_mat.use_nodes = True
nt = tg_mat.node_tree
nt.nodes.clear()
out_n = nt.nodes.new('ShaderNodeOutputMaterial')
bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
nt.links.new(bsdf.outputs['BSDF'], out_n.inputs['Surface'])


def load_tex(filename, colorspace='sRGB'):
    p = os.path.join(ART_DIR, filename)
    img = bpy.data.images.load(p, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    node = nt.nodes.new('ShaderNodeTexImage')
    node.image = img
    return node


t_alb = load_tex('tablet_albedo.png', 'sRGB')
t_nrm = load_tex('tablet_normal.png', 'Non-Color')
t_orm = load_tex('tablet_orm.png', 'Non-Color')
t_em = load_tex('tablet_emissive.png', 'sRGB')

nt.links.new(t_alb.outputs['Color'], bsdf.inputs['Base Color'])
nrm_map = nt.nodes.new('ShaderNodeNormalMap')
nrm_map.inputs['Strength'].default_value = 1.35
nt.links.new(t_nrm.outputs['Color'], nrm_map.inputs['Color'])
nt.links.new(nrm_map.outputs['Normal'], bsdf.inputs['Normal'])
sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
nt.links.new(t_em.outputs['Color'], bsdf.inputs['Emission Color'])
bsdf.inputs['Emission Strength'].default_value = 1.0

bm_tab = bmesh.new()
uv_tab = bm_tab.loops.layers.uv.verify()
nx_g, ny_g = 12, 16
x0, x1 = -0.432, 0.432
y0, y1 = 2.072, 3.272
z_front = -7.326
grid_v = []
for iy in range(ny_g + 1):
    ty = iy / ny_g
    row = []
    for ix in range(nx_g + 1):
        tx = ix / nx_g
        # Subtle ancient carved cushion curvature (slightly proud in middle, bevelled toward frame edges)
        ex = min(tx, 1.0 - tx)
        ey = min(ty, 1.0 - ty)
        bevel_z = -0.014 * (1.0 - min(1.0, min(ex, ey) / 0.08))
        arch_z = 0.008 * math.sin(tx * math.pi) * math.sin(ty * math.pi)
        v = bm_tab.verts.new(g2b(x0 + tx * (x1 - x0), y0 + ty * (y1 - y0), z_front + bevel_z + arch_z))
        row.append((v, tx, ty))
    grid_v.append(row)

for iy in range(ny_g):
    for ix in range(nx_g):
        v00, u00, w00 = grid_v[iy][ix]
        v10, u10, w10 = grid_v[iy][ix + 1]
        v11, u11, w11 = grid_v[iy + 1][ix + 1]
        v01, u01, w01 = grid_v[iy + 1][ix]
        # Face normal points strictly +Z in glTF (Blender -Y)
        f = bm_tab.faces.new((v00, v10, v11, v01))
        f.smooth = True
        uvs = [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]
        for loop, uv in zip(f.loops, uvs):
            loop[uv_tab].uv = uv

bm_tab.normal_update()
# Ensure all faces face +Z in glTF
bad = [f for f in bm_tab.faces if b2g(f.normal)[2] < 0]
if bad:
    bmesh.ops.reverse_faces(bm_tab, faces=bad)
bm_tab.normal_update()
me_tab = bpy.data.meshes.new('relics__tablet-glow')
bm_tab.to_mesh(me_tab)
bm_tab.free()
me_tab.materials.append(tg_mat)
obj_tab = bpy.data.objects.new('relics__tablet-glow', me_tab)
bpy.context.collection.objects.link(obj_tab)


# ==============================================================================
# STEP 3: Sculpt & Place Visible Ancient Mesopotamian Royal Treasure Around Room!
# ==============================================================================
bm_gold = bmesh.new()
bm_lapis = bmesh.new()
bm_wood = bmesh.new()   # dark basalt/cedar chest bodies
bm_terra = bmesh.new()  # terracotta treasure jars


def xform_pt(lx, ly, lz, cx, cy, cz, yaw=0.0, tilt_x=0.0, tilt_z=0.0):
    # Apply local tilt_x (around X), tilt_z (around Z), then yaw (around Y) in glTF coords
    if tilt_x:
        ct, st = math.cos(tilt_x), math.sin(tilt_x)
        ly, lz = ly * ct - lz * st, ly * st + lz * ct
    if tilt_z:
        ct, st = math.cos(tilt_z), math.sin(tilt_z)
        lx, ly = lx * ct - ly * st, lx * st + ly * ct
    if yaw:
        cyw, syw = math.cos(yaw), math.sin(yaw)
        lx, lz = lx * cyw + lz * syw, -lx * syw + lz * cyw
    return g2b(cx + lx, cy + ly, cz + lz)


def add_lathed(bm, cx, y_base, cz, profile, segs=16, yaw=0.0, tilt_x=0.0, tilt_z=0.0, cap_top=False, cap_bot=True):
    """Build a smooth curved surface-of-revolution vessel/chalice/bowl/amphora from [(r, y), ...]."""
    rings = []
    for r, y in profile:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            v = bm.verts.new(xform_pt(math.cos(a) * r, y, math.sin(a) * r, cx, y_base, cz, yaw, tilt_x, tilt_z))
            ring.append(v)
        rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            i1 = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[i1], r1[i1], r1[i]))
            f.smooth = True
    if cap_bot:
        c0 = bm.verts.new(xform_pt(0.0, profile[0][1], 0.0, cx, y_base, cz, yaw, tilt_x, tilt_z))
        for i in range(segs):
            bm.faces.new((rings[0][(i + 1) % segs], rings[0][i], c0))
    if cap_top:
        c1 = bm.verts.new(xform_pt(0.0, profile[-1][1], 0.0, cx, y_base, cz, yaw, tilt_x, tilt_z))
        for i in range(segs):
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % segs], c1))


def add_handle_arc(bm, cx, y_base, cz, pts, radius=0.016, segs=6, yaw=0.0, tilt_x=0.0, tilt_z=0.0):
    """Sweep a smooth curved handle/loop along 3D glTF points [(x,y,z),...]."""
    rings = []
    for k, p in enumerate(pts):
        if k == 0:
            t = (pts[1][0] - p[0], pts[1][1] - p[1], pts[1][2] - p[2])
        elif k == len(pts) - 1:
            t = (p[0] - pts[k - 1][0], p[1] - pts[k - 1][1], p[2] - pts[k - 1][2])
        else:
            t = (pts[k + 1][0] - pts[k - 1][0], pts[k + 1][1] - pts[k - 1][1], pts[k + 1][2] - pts[k - 1][2])
        tv = mathutils.Vector(t).normalized()
        up = mathutils.Vector((0, 0, 1)) if abs(tv.z) < 0.9 else mathutils.Vector((1, 0, 0))
        u = tv.cross(up).normalized()
        w = tv.cross(u).normalized()
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            o = u * (math.cos(a) * radius) + w * (math.sin(a) * radius)
            ring.append(bm.verts.new(xform_pt(p[0] + o.x, p[1] + o.y, p[2] + o.z, cx, y_base, cz, yaw, tilt_x, tilt_z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            i1 = (i + 1) % segs
            f = bm.faces.new((rings[k][i], rings[k][i1], rings[k + 1][i1], rings[k + 1][i]))
            f.smooth = True


def add_amphora(bm_g, bm_lap, cx, y_base, cz, scale=1.0, yaw=0.0, tilt_x=0.0, tilt_z=0.0):
    s = scale
    prof = [
        (0.085 * s, 0.00 * s), (0.105 * s, 0.03 * s), (0.078 * s, 0.07 * s),
        (0.155 * s, 0.18 * s), (0.195 * s, 0.30 * s), (0.175 * s, 0.42 * s),
        (0.088 * s, 0.50 * s), (0.076 * s, 0.60 * s), (0.118 * s, 0.67 * s),
        (0.104 * s, 0.685 * s), (0.064 * s, 0.61 * s),
    ]
    add_lathed(bm_g, cx, y_base, cz, prof, segs=12, yaw=yaw, tilt_x=tilt_x, tilt_z=tilt_z)
    band = [(0.178 * s, 0.415 * s), (0.152 * s, 0.455 * s), (0.115 * s, 0.485 * s)]
    add_lathed(bm_lap, cx, y_base, cz, band, segs=12, yaw=yaw, tilt_x=tilt_x, tilt_z=tilt_z, cap_bot=False)
    for sgn in (-1, 1):
        hpts = [
            (sgn * 0.082 * s, 0.58 * s, 0.0), (sgn * 0.175 * s, 0.59 * s, 0.0),
            (sgn * 0.215 * s, 0.50 * s, 0.0), (sgn * 0.185 * s, 0.39 * s, 0.0),
        ]
        add_handle_arc(bm_g, cx, y_base, cz, hpts, radius=0.015 * s, segs=5, yaw=yaw, tilt_x=tilt_x, tilt_z=tilt_z)


def add_chalice(bm_g, bm_lap, cx, y_base, cz, scale=1.0, yaw=0.0):
    s = scale
    prof = [
        (0.075 * s, 0.00 * s), (0.068 * s, 0.025 * s), (0.028 * s, 0.055 * s),
        (0.036 * s, 0.11 * s), (0.024 * s, 0.15 * s), (0.095 * s, 0.21 * s),
        (0.112 * s, 0.29 * s), (0.102 * s, 0.30 * s), (0.080 * s, 0.22 * s),
    ]
    add_lathed(bm_g, cx, y_base, cz, prof, segs=10, yaw=yaw)
    if bm_lap is not None:
        add_lathed(bm_lap, cx, y_base, cz, [(0.042 * s, 0.098 * s), (0.044 * s, 0.122 * s)], segs=10, yaw=yaw, cap_bot=False)


def add_bowl_stack(bm_g, cx, y_base, cz, count=3, scale=1.0):
    for k in range(count):
        s = scale * (1.0 - k * 0.13)
        yb = y_base + k * 0.052 * scale
        prof = [(0.09 * s, 0.0), (0.16 * s, 0.035 * s), (0.195 * s, 0.088 * s), (0.182 * s, 0.092 * s), (0.13 * s, 0.03 * s)]
        add_lathed(bm_g, cx, yb, cz, prof, segs=12)


def add_gold_ingot(bm_g, cx, y_base, cz, yaw=0.0, sx=0.22, sy=0.068, sz=0.095):
    """Authentic cast Mesopotamian trapezoidal gold bullion bar (wider base, narrower top)."""
    pts_bot = [(-sx * 0.5, 0.0, -sz * 0.5), (sx * 0.5, 0.0, -sz * 0.5), (sx * 0.5, 0.0, sz * 0.5), (-sx * 0.5, 0.0, sz * 0.5)]
    pts_top = [(-sx * 0.38, sy, -sz * 0.34), (sx * 0.38, sy, -sz * 0.34), (sx * 0.38, sy, sz * 0.34), (-sx * 0.38, sy, sz * 0.34)]
    vb = [bm_g.verts.new(xform_pt(*p, cx, y_base, cz, yaw)) for p in pts_bot]
    vt = [bm_g.verts.new(xform_pt(*p, cx, y_base, cz, yaw)) for p in pts_top]
    bm_g.faces.new((vb[0], vb[3], vb[2], vb[1]))
    bm_g.faces.new((vt[0], vt[1], vt[2], vt[3]))
    for i in range(4):
        i1 = (i + 1) % 4
        bm_g.faces.new((vb[i], vb[i1], vt[i1], vt[i]))


def add_ingot_stack(bm_g, cx, y_base, cz, yaw=0.0, scale=1.0):
    s = scale
    # Bottom row of 3 bars, middle row of 2 bars, top bar (classic treasury bullion stack)
    for k in (-1, 0, 1):
        ox = k * 0.115 * s
        add_gold_ingot(bm_g, cx + ox * math.cos(yaw), y_base, cz - ox * math.sin(yaw), yaw + math.pi / 2, 0.24 * s, 0.068 * s, 0.10 * s)
    for k in (-0.5, 0.5):
        ox = k * 0.118 * s
        add_gold_ingot(bm_g, cx + ox * math.cos(yaw), y_base + 0.066 * s, cz - ox * math.sin(yaw), yaw + math.pi / 2 + 0.06, 0.24 * s, 0.068 * s, 0.10 * s)
    add_gold_ingot(bm_g, cx, y_base + 0.132 * s, cz, yaw + 0.18, 0.24 * s, 0.068 * s, 0.10 * s)


def add_coin_mound(bm_g, cx, y_base, cz, rx=0.45, rz=0.38, h=0.22, seed=1, bm_lap=None):
    """Faceted glittering gold-coin hoard mound studded with stacked minted coins & lapis jewels (never a smooth cone!)."""
    rng = random.Random(seed)
    rings_n, segs = 4, 12
    ring_vs = []
    for ri in range(1, rings_n + 1):
        t = ri / rings_n
        ring = []
        for si in range(segs):
            a = 2.0 * math.pi * si / segs
            rad_j = 1.0 + 0.16 * math.sin(a * 3.0 + seed) + 0.10 * math.cos(a * 5.0 - seed * 1.7)
            lx = math.cos(a) * rx * t * rad_j
            lz = math.sin(a) * rz * t * rad_j
            # Broader flatter shoulder dome + chunky faceted coin-pile lumps
            dome = math.cos(t * math.pi * 0.5) ** 0.95
            lump = 1.0 + 0.24 * math.sin(lx * 19.0 + seed) * math.cos(lz * 17.0 - seed)
            ly = max(0.0, h * dome * lump) if ri < rings_n else 0.0
            ring.append(bm_g.verts.new(g2b(cx + lx, y_base + ly, cz + lz)))
        ring_vs.append(ring)
    apex = bm_g.verts.new(g2b(cx, y_base + h * 0.98, cz))
    for si in range(segs):
        si1 = (si + 1) % segs
        f = bm_g.faces.new((apex, ring_vs[0][si], ring_vs[0][si1]))
        f.smooth = False  # faceted coin-glint highlights!
    for ri in range(len(ring_vs) - 1):
        for si in range(segs):
            si1 = (si + 1) % segs
            f = bm_g.faces.new((ring_vs[ri][si], ring_vs[ri + 1][si], ring_vs[ri + 1][si1], ring_vs[ri][si1]))
            f.smooth = False
    # Scatter tilted minted gold coin stacks across the top AND spill skirt of the mound!
    for k in range(10):
        a = rng.uniform(0, 2.0 * math.pi)
        d = rng.uniform(0.10, 0.72) if k < 6 else rng.uniform(0.78, 1.24)
        lx, lz = math.cos(a) * rx * d, math.sin(a) * rz * d
        ly = h * max(0.0, math.cos(min(1.0, d) * math.pi * 0.5) ** 0.95) * 0.92 if k < 6 else 0.0
        cr = rng.uniform(0.038, 0.062)
        ch = rng.uniform(0.022, 0.048)
        add_lathed(bm_g, cx + lx, y_base + ly, cz + lz, [(cr, 0.0), (cr, ch)], segs=6,
                   tilt_x=rng.uniform(-0.35, 0.35), tilt_z=rng.uniform(-0.35, 0.35), cap_top=True, cap_bot=False)
    if bm_lap is not None:
        # 3 inlaid lapis-lazuli gems/beads glinting inside the gold hoard!
        for _ in range(3):
            a = rng.uniform(0, 2.0 * math.pi)
            d = rng.uniform(0.15, 0.60)
            lx, lz = math.cos(a) * rx * d, math.sin(a) * rz * d
            ly = h * math.cos(d * math.pi * 0.5) * 0.96
            gr = rng.uniform(0.028, 0.042)
            add_lathed(bm_lap, cx + lx, y_base + ly, cz + lz, [(gr * 0.7, 0.0), (gr, gr * 0.55), (gr * 0.4, gr * 0.95)], segs=6, cap_top=True, cap_bot=False)


def add_votive_shield(bm_g, bm_lap, cx, y_base, cz, yaw=0.0, tilt=0.25, r=0.36):
    """Embossed circular ceremonial golden shield with central conical boss & lapis studs leaning naturally."""
    segs = 14
    # Concentric profile along shield radius: rim -> recessed channel -> raised ridge -> conical central boss!
    rings_spec = [(r, 0.0), (r * 0.96, 0.026), (r * 0.85, 0.020), (r * 0.60, 0.042), (r * 0.32, 0.052), (r * 0.16, 0.095)]
    rings = []
    for rad, z_out in rings_spec:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            lx = math.cos(a) * rad
            ly = r * 0.94 + math.sin(a) * rad
            ring.append(bm_g.verts.new(xform_pt(lx, ly, z_out, cx, y_base, cz, yaw, tilt_x=-tilt)))
        rings.append(ring)
    boss_tip = bm_g.verts.new(xform_pt(0.0, r * 0.94, 0.135, cx, y_base, cz, yaw, tilt_x=-tilt))
    for k in range(len(rings) - 1):
        for i in range(segs):
            i1 = (i + 1) % segs
            f = bm_g.faces.new((rings[k][i], rings[k][i1], rings[k + 1][i1], rings[k + 1][i]))
            f.smooth = True
    for i in range(segs):
        f = bm_g.faces.new((rings[-1][i], rings[-1][(i + 1) % segs], boss_tip))
        f.smooth = True
    # 8 inlaid lapis cabochon bosses around outer shield rim
    for i in range(8):
        a = 2.0 * math.pi * i / 8.0
        lx = math.cos(a) * r * 0.78
        ly = r * 0.94 + math.sin(a) * r * 0.78
        # Small domed stud
        v_c = bm_lap.verts.new(xform_pt(lx, ly, 0.048, cx, y_base, cz, yaw, tilt_x=-tilt))
        stud_r = []
        for j in range(6):
            sa = 2.0 * math.pi * j / 6.0
            stud_r.append(bm_lap.verts.new(xform_pt(lx + math.cos(sa) * 0.032, ly + math.sin(sa) * 0.032, 0.022, cx, y_base, cz, yaw, tilt_x=-tilt)))
        for j in range(6):
            bm_lap.faces.new((stud_r[j], stud_r[(j + 1) % 6], v_c))


def add_open_coffer(bm_w, bm_g, bm_lap, cx, y_base, cz, yaw=0.0, scale=1.0, seed=10):
    """Open ancient Mesopotamian treasure coffer with gilded straps, lapis inlays, hinged lid & overflowing gold hoard!"""
    s = scale
    w, h, d = 0.72 * s, 0.36 * s, 0.44 * s

    def box_to(bm, x0, x1, y0, y1, z0, z1, lid_tilt=0.0, lid_pivot=(0, 0, 0)):
        res = bmesh.ops.create_cube(bm, size=1.0)
        vs = res['verts']
        mx, my, mz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
        sx, sy, sz = (x1 - x0), (y1 - y0), (z1 - z0)
        px, py, pz = lid_pivot
        for v in vs:
            lx = mx + v.co.x * sx
            ly = my + v.co.z * sy
            lz = mz + v.co.y * sz
            if lid_tilt:
                dy, dz = ly - py, lz - pz
                ct, st = math.cos(lid_tilt), math.sin(lid_tilt)
                ly = py + dy * ct - dz * st
                lz = pz + dy * st + dz * ct
            v.co = xform_pt(lx, ly, lz, cx, y_base, cz, yaw)

    # Coffer wooden/basalt body (4 walls + base so interior is hollowed for overflowing gold!)
    t = 0.055 * s
    box_to(bm_w, -w / 2, w / 2, 0.0, t, -d / 2, d / 2)
    box_to(bm_w, -w / 2, w / 2, 0.0, h, -d / 2, -d / 2 + t)
    box_to(bm_w, -w / 2, w / 2, 0.0, h, d / 2 - t, d / 2)
    box_to(bm_w, -w / 2, -w / 2 + t, 0.0, h, -d / 2, d / 2)
    box_to(bm_w, w / 2 - t, w / 2, 0.0, h, -d / 2, d / 2)

    # Gilded corner clasps, bottom/top trim bands, and central lockplate!
    for sx_b in (-w / 2 - 0.01 * s, w / 2 - 0.055 * s):
        box_to(bm_g, sx_b, sx_b + 0.065 * s, 0.0, h + 0.01 * s, -d / 2 - 0.01 * s, d / 2 + 0.01 * s)
    box_to(bm_g, -w / 2 - 0.012 * s, w / 2 + 0.012 * s, h - 0.05 * s, h + 0.012 * s, d / 2 - 0.02 * s, d / 2 + 0.016 * s)
    box_to(bm_g, -0.07 * s, 0.07 * s, h * 0.42, h * 0.85, d / 2 - 0.01 * s, d / 2 + 0.025 * s)
    # Lapis inlay panels on front face
    for sx_l in (-w * 0.24, w * 0.24):
        box_to(bm_lap, sx_l - 0.11 * s, sx_l + 0.11 * s, 0.08 * s, h - 0.09 * s, d / 2 - 0.01 * s, d / 2 + 0.016 * s)

    # Propped-open hinged lid tilted back -1.15 rad around rear top edge (0, h, -d/2)!
    box_to(bm_w, -w / 2, w / 2, h, h + 0.08 * s, -d / 2, d / 2, lid_tilt=-1.12, lid_pivot=(0, h, -d / 2))
    for sx_b in (-w / 2 - 0.01 * s, 0.0 - 0.03 * s, w / 2 - 0.055 * s):
        box_to(bm_g, sx_b, sx_b + 0.06 * s, h - 0.005 * s, h + 0.09 * s, -d / 2 - 0.01 * s, d / 2 + 0.01 * s, lid_tilt=-1.12, lid_pivot=(0, h, -d / 2))

    # Overflowing heaped faceted gold coins, lapis jewels & tilted bullion bars inside & spilling over front lip!
    add_coin_mound(bm_g, cx, y_base + h * 0.68, cz, rx=w * 0.44, rz=d * 0.40, h=0.14 * s, seed=seed, bm_lap=bm_lap)
    add_gold_ingot(bm_g, cx - 0.10 * s, y_base + h * 0.78, cz, yaw + 0.4, 0.18 * s, 0.055 * s, 0.08 * s)
    add_gold_ingot(bm_g, cx + 0.12 * s, y_base + h * 0.76, cz + 0.02 * s, yaw - 0.5, 0.17 * s, 0.055 * s, 0.08 * s)
    # Spilled gold coins right in front of coffer
    sp_x = cx + math.sin(yaw) * (d * 0.65)
    sp_z = cz + math.cos(yaw) * (d * 0.65)
    add_coin_mound(bm_g, sp_x, y_base, sp_z, rx=0.26 * s, rz=0.22 * s, h=0.055 * s, seed=seed + 3, bm_lap=bm_lap)


def add_royal_diadem(bm_g, bm_lap, cx, y_base, cz, scale=1.0):
    s = scale
    prof = [(0.145 * s, 0.0), (0.155 * s, 0.055 * s), (0.168 * s, 0.115 * s), (0.155 * s, 0.118 * s), (0.140 * s, 0.01 * s)]
    add_lathed(bm_g, cx, y_base, cz, prof, segs=18, cap_bot=False)
    add_lathed(bm_lap, cx, y_base, cz, [(0.158 * s, 0.035 * s), (0.163 * s, 0.078 * s)], segs=18, cap_bot=False)


# --- PLACE ROYAL TREASURE HOARDS AROUND THE BURIED TREASURY ---

# A. Central Relic Dais (Y=1.26) flanking the Tablet of Destinies — dead-center in phone & desktop!
add_open_coffer(bm_wood, bm_gold, bm_lapis, -1.48, 1.26, -7.45, yaw=0.45, scale=1.02, seed=101)
add_open_coffer(bm_wood, bm_gold, bm_lapis,  1.48, 1.26, -7.45, yaw=-0.45, scale=1.02, seed=102)
add_amphora(bm_gold, bm_lapis, -1.88, 1.26, -8.35, scale=1.18, yaw=0.4)
add_amphora(bm_gold, bm_lapis,  1.88, 1.26, -8.35, scale=1.18, yaw=-0.4)
add_ingot_stack(bm_gold, -1.12, 1.26, -6.68, yaw=0.25, scale=0.92)
add_ingot_stack(bm_gold,  1.12, 1.26, -6.68, yaw=-0.25, scale=0.92)
add_chalice(bm_gold, bm_lapis, -1.85, 1.26, -6.68, scale=1.05)
add_bowl_stack(bm_gold,  1.82, 1.26, -6.66, count=3, scale=0.95)
add_votive_shield(bm_gold, bm_lapis, -2.05, 1.26, -7.15, yaw=0.85, tilt=0.26, r=0.34)
add_votive_shield(bm_gold, bm_lapis,  2.05, 1.26, -7.15, yaw=-0.85, tilt=0.26, r=0.34)

# B. Sanctuary Apron flanking the stairs & guardian plinths (prominent in 390px phone view!)
add_coin_mound(bm_gold, -2.85, -0.04, -5.35, rx=0.42, rz=0.35, h=0.18, seed=201)
add_amphora(bm_gold, bm_lapis, -3.10, -0.04, -5.25, scale=1.05, yaw=0.7, tilt_z=0.55)
add_bowl_stack(bm_gold, -2.55, -0.04, -5.55, count=3, scale=0.88)

add_coin_mound(bm_gold,  2.85, -0.04, -5.35, rx=0.42, rz=0.35, h=0.18, seed=202)
add_ingot_stack(bm_gold,  3.08, -0.04, -5.25, yaw=-0.4, scale=0.95)
add_chalice(bm_gold, bm_lapis,  2.55, -0.04, -5.55, scale=1.0)

# C. Enrich all 6 flanking Relic Plinths (both atop the plinths & spilling right beside them!)
# Rear pair (Y=0.61, Z=-2.90)
for sgn in (-1, 1):
    add_chalice(bm_gold, bm_lapis, sgn * 4.42, 0.61, -2.68, scale=0.95)
    add_ingot_stack(bm_gold, sgn * 4.86, 0.61, -3.10, yaw=sgn * 0.3, scale=0.72)
    add_votive_shield(bm_gold, bm_lapis, sgn * 4.24, -0.14, -2.85, yaw=-sgn * 1.45, tilt=0.24, r=0.32)
# Middle pair (Y=0.51, Z=+0.10)
for sgn in (-1, 1):
    add_royal_diadem(bm_gold, bm_lapis, sgn * 4.92, 0.51, 0.30, scale=0.95)
    add_coin_mound(bm_gold, sgn * 4.46, 0.51, -0.08, rx=0.22, rz=0.20, h=0.09, seed=300 + sgn)
    add_amphora(bm_gold, bm_lapis, sgn * 4.45, -0.14, 0.88, scale=0.95, yaw=sgn * 0.5)
# Front pair (Y=0.41, Z=+3.15)
for sgn in (-1, 1):
    add_coin_mound(bm_gold, sgn * 4.72, 0.41, 3.16, rx=0.34, rz=0.28, h=0.15, seed=310 + sgn)
    add_chalice(bm_gold, bm_lapis, sgn * 4.44, 0.41, 2.90, scale=0.92)
    add_ingot_stack(bm_gold, sgn * 4.88, 0.41, 2.86, yaw=sgn * 0.4, scale=0.76)

# D. Opened Western Vault Alcoves (X=[-7.2..-5.9], Y=-0.22) — gleaming hoards pouring out of opened vaults!
for idx, vz in enumerate((-4.10, -0.70, 2.70)):
    add_open_coffer(bm_wood, bm_gold, bm_lapis, -6.55, -0.22, vz, yaw=1.42 + idx * 0.12, scale=1.22, seed=400 + idx)
    add_coin_mound(bm_gold, -5.95, -0.22, vz + 0.35, rx=0.58, rz=0.52, h=0.28, seed=410 + idx)
    add_amphora(bm_gold, bm_lapis, -6.85, -0.22, vz - 0.55, scale=1.32, yaw=0.9)
    add_amphora(bm_gold, bm_lapis, -6.15, -0.22, vz - 0.65, scale=1.10, yaw=1.2, tilt_z=-1.15)
    add_ingot_stack(bm_gold, -6.20, -0.22, vz + 0.72, yaw=0.6, scale=1.12)
    add_votive_shield(bm_gold, bm_lapis, -6.85, -0.22, vz + 0.58, yaw=1.5, tilt=0.25, r=0.40)

# E. Eastern Sand Breach (X=[+5.4..+6.4]) — half-buried treasure spilling down the desert breach!
add_open_coffer(bm_wood, bm_gold, bm_lapis, 5.75, 0.08, -3.95, yaw=-1.35, scale=1.12, seed=501)
add_coin_mound(bm_gold, 5.45, 0.02, -3.55, rx=0.52, rz=0.44, h=0.22, seed=502)
add_amphora(bm_gold, bm_lapis, 5.95, 0.12, -1.25, scale=1.25, yaw=-1.1, tilt_z=1.18)
add_coin_mound(bm_gold, 5.55, 0.04, -1.10, rx=0.48, rz=0.42, h=0.19, seed=503)
add_ingot_stack(bm_gold, 5.75, 0.06, 1.55, yaw=-0.7, scale=1.08)
add_open_coffer(bm_wood, bm_gold, bm_lapis, 5.85, 0.08, 2.25, yaw=-1.65, scale=1.10, seed=504)
add_votive_shield(bm_gold, bm_lapis, 6.18, 0.12, -2.05, yaw=-1.45, tilt=0.28, r=0.38)
add_bowl_stack(bm_gold, 5.65, 0.05, -0.25, count=4, scale=1.05)

# Convert treasure bmeshes into clean objects with matching materials & white vertex color
for bm_t, tname, mat_name, ref_name in [
    (bm_gold,  'treasure_hoard__aged-gold', 'aged-gold', 'relics__aged-gold'),
    (bm_lapis, 'treasure_hoard__lapis',     'lapis',     'relics__lapis'),
    (bm_wood,  'treasure_hoard__basalt',    'basalt',    'relics__basalt'),
]:
    if len(bm_t.verts) == 0:
        bm_t.free()
        continue
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    assign_box_uv(bm_t, scale=1.2)
    me_t = bpy.data.meshes.new(tname)
    bm_t.to_mesh(me_t)
    bm_t.free()
    init_vertex_color_like(me_t, ref_name, (0.98, 0.98, 0.98, 1.0))
    me_t.materials.append(bpy.data.materials[mat_name])
    bpy.context.collection.objects.link(bpy.data.objects.new(tname, me_t))
bm_terra.free()


# ==============================================================================
# STEP 4: Merge ALL meshes strictly by material (1 mesh per material) + vary brown brick!
# ==============================================================================
by_mat = {}
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    if len(o.data.vertices) == 0:
        bpy.data.objects.remove(o, do_unlink=True)
        continue
    mat = o.data.materials[0] if o.data.materials else None
    mname = mat.name if mat else 'default'
    by_mat.setdefault(mname, []).append(o)

print(f'Merging {sum(len(v) for v in by_mat.values())} meshes into {len(by_mat)} material-merged meshes...')
for mname, objs in sorted(by_mat.items()):
    prefix = 'court' if mname in ('ritual-stone', 'basalt') else ('water' if mname == 'water' else 'treasury')
    tname = f'{prefix}__{mname}'
    if len(objs) == 1:
        objs[0].name = tname
        objs[0].data.name = tname
    else:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = tname
        objs[0].data.name = tname

# Apply macro variation & consistent brick-scale UVs on merged earthen-brick so brown brick never repeats!
eb = bpy.data.objects.get('treasury__earthen-brick')
if eb:
    apply_brick_macro_variation(eb)

bpy.ops.outliner.orphans_purge(do_recursive=True)

rs = bpy.data.objects['court__ritual-stone']
fpts = [b2g(v.co) for v in rs.data.vertices if -4.4 < b2g(v.co)[2] < 4.4]
print(f'Verified 7x8 floor bounds: X=[{min(p[0] for p in fpts):.3f}, {max(p[0] for p in fpts):.3f}] Y=[{min(p[1] for p in fpts):.3f}, {max(p[1] for p in fpts):.3f}] Z=[{min(p[2] for p in fpts):.3f}, {max(p[2] for p in fpts):.3f}]')
print('Final mesh count:', sum(1 for o in bpy.data.objects if o.type == 'MESH'))

bpy.ops.export_scene.gltf(
    filepath=MID,
    export_format='GLB',
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
    export_yup=True,
    export_apply=True,
)
print('Exported intermediate GLB to', MID)
