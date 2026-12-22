#!/usr/bin/env python3
"""
Build polished Sun Court intermediate GLB from 04-sun-court-v01.glb:
- Preserves exact 7x8 battle floor bounds, layout, and relocated three-law rear triptych.
- Upgrades battle floor to pale worn desert limestone/sandstone with faint inlaid 7x8 square
  lines and warm mortar seams (so dark red & black champions stand out clearly on a phone).
- Replaces floating front plank steps & protruding black basalt slab with solid, worn, grounded
  monumental stone steps & cheek-walls meeting windblown desert sand seamlessly.
- Replaces all 3 law tablets with THREE GENUINELY DIFFERENT carved diorite Mesopotamian stelae:
    Left:   Sippar Shamash Solar Disc, Law-Priests & Balance Scales Stele
    Center: Louvre Code of Hammurabi Stele
    Right:  Ur-Nammu Libation & Enthroned Goddess Nisaba Stele
- Replaces all lawmakers with natural robed, bearded Mesopotamian figures in 6 relaxed, varied
  seated and standing poses (organic torso leans, shoulder twists, head tilts, conferring pairs,
  reading scrolls, resting chin in thought, standing with staves/scrolls).
- Replaces flat white triangle flames (braziers & hanging lamps) with sculpted volumetric multi-
  tongue golden-orange flames, replaces thin flat palm strips with lush arching pinnate date
  palms, and removes the 6 floating stepped stones inside the central sanctuary arch.
- Applies world-space macro weathering to earthen-brick and merges strictly 1 mesh per material.

Usage:
  blender --background --python blender/saga-arenas/build-sun-court.py -- <src.glb> <mid.glb> [art_dir]
"""
import bmesh
import bpy
import math
import mathutils
import numpy as np
import os
import random
import sys


def parse_args():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    if len(args) < 2:
        raise SystemExit('Usage: blender --background --python build-sun-court.py -- <src.glb> <mid.glb> [art_dir]')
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


def shift_verts_where(obj_name, pred_gltf, dg):
    obj = bpy.data.objects.get(obj_name)
    if not obj:
        return 0
    db = g2b(*dg)
    cnt = 0
    for v in obj.data.vertices:
        gx, gy, gz = b2g(v.co)
        if pred_gltf(gx, gy, gz):
            v.co += db
            cnt += 1
    obj.data.update()
    return cnt


def load_tex(nt_ref, filename, colorspace='sRGB'):
    p = os.path.join(ART_DIR, filename)
    img = bpy.data.images.load(p, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    node = nt_ref.nodes.new('ShaderNodeTexImage')
    node.image = img
    return node


def add_bevelled_box(bm, x0, x1, y0, y1, z0, z1, bevel=0.035, segs=1):
    cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
    sx, sy, sz = (x1 - x0), (y1 - y0), (z1 - z0)
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res['verts']
    for v in verts:
        v.co = mathutils.Vector((cx + v.co.x * sx, -cz + v.co.y * sz, cy + v.co.z * sy))
    edges = list({e for v in verts for e in v.link_edges})
    if bevel > 0:
        bmesh.ops.bevel(
            bm, geom=edges, offset=min(bevel, sx * 0.25, sy * 0.25, sz * 0.25),
            segments=segs, affect='EDGES', clamp_overlap=True
        )
    return verts


def assign_box_uv(bm, scale=0.42):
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


def finalize_hard_surface(bm, sharp_angle=0.50, scale=0.34):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > sharp_angle]
    if sharp:
        bmesh.ops.split_edges(bm, edges=sharp)
    bm.normal_update()
    for f in bm.faces:
        f.smooth = False
    assign_box_uv(bm, scale=scale)


def init_vertex_color_like(me, ref_obj_name, col=(0.96, 0.96, 0.96, 1.0)):
    ref = bpy.data.objects.get(ref_obj_name)
    if not ref or not ref.data.color_attributes:
        return
    src_ca = ref.data.color_attributes[0]
    ca = me.color_attributes.new(name=src_ca.name, type=src_ca.data_type, domain=src_ca.domain)
    for item in ca.data:
        item.color = col


def apply_brick_macro_variation(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    long_edges = [e for e in bm.edges if e.calc_length() > 2.2]
    if long_edges:
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)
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
                w1 = math.sin(gx * 0.43 + gz * 0.35) * math.cos(gy * 0.51 - gx * 0.27)
                w2 = math.sin(gx * 0.93 - gy * 0.79 + gz * 0.67)
                shade = 0.94 + 0.08 * w1 + 0.04 * w2
                base_ao = 0.87 + 0.13 * min(1.0, max(0.0, (gy + 0.3) / 1.8))
                warm = 0.04 * math.sin(gx * 0.29 - gz * 0.33 + 0.8)
                c = ca.data[li].color
                r0, g0, b0 = (c[0], c[1], c[2]) if (c[0] + c[1] + c[2]) > 0.05 else (1.0, 1.0, 1.0)
                ca.data[li].color = (
                    min(1.0, max(0.48, r0 * shade * base_ao * (1.0 + warm))),
                    min(1.0, max(0.48, g0 * shade * base_ao)),
                    min(1.0, max(0.48, b0 * shade * base_ao * (1.0 - warm))),
                    1.0,
                )


# ==============================================================================
# STEP 1: Keep exact approved Sun Court layout + REMOVE FLOATING ARCH STONES!
# ==============================================================================
# Remove the 6 floating diagonal stepped stones hanging inside the central sanctuary arch!
floating_arch = bpy.data.objects.get('law-sanctuary__sandstone')
if floating_arch:
    bpy.data.objects.remove(floating_arch, do_unlink=True)

for sign in (-1, 1):
    dx = sign * (3.46 - 6.10)
    dy = 1.45
    dz = -9.45 - (-3.58)
    pred_stele = lambda gx, gy, gz, s=sign: (s * gx > 4.8) and (-4.6 < gz < -3.0)
    for oname in (
        'law-stelae__basalt', 'law-stelae__sandstone',
        'law-niches__earthen-brick', 'law-niches__lapis', 'law-niches__aged-gold',
    ):
        shift_verts_where(oname, pred_stele, (dx, dy, dz))
    pred_rosette = lambda gx, gy, gz, s=sign: (s * gx > 5.0) and (3.1 < gy < 3.65) and (-3.7 < gz < -3.4)
    shift_verts_where('architecture__aged-gold', pred_rosette, (dx, dy, dz))

niche_brick = bpy.data.objects['law-niches__earthen-brick']
for v in niche_brick.data.vertices:
    gx, gy, gz = b2g(v.co)
    if gy < 1.15:
        v.co = g2b(gx, -0.45, gz)
niche_brick.data.update()

for sign in (-1, 1):
    src = bpy.data.objects['presiding-dais__earthen-brick']
    me = src.data.copy()
    plinth = bpy.data.objects.new(f'stele_plinth_ext_{sign}', me)
    bpy.context.collection.objects.link(plinth)
    pts = [b2g(v.co) for v in me.vertices]
    sx0, sx1 = min(p[0] for p in pts), max(p[0] for p in pts)
    sy0, sy1 = min(p[1] for p in pts), max(p[1] for p in pts)
    sz0, sz1 = min(p[2] for p in pts), max(p[2] for p in pts)
    x0, x1 = (2.62, 4.30) if sign > 0 else (-4.30, -2.62)
    for v in me.vertices:
        gx, gy, gz = b2g(v.co)
        tx = (gx - sx0) / max(1e-6, sx1 - sx0)
        ty = (gy - sy0) / max(1e-6, sy1 - sy0)
        tz = (gz - sz0) / max(1e-6, sz1 - sz0)
        v.co = g2b(x0 + tx * (x1 - x0), -0.10 + ty * (1.42 - (-0.10)), -9.85 + tz * (-9.05 - (-9.85)))
    me.update()

for sign in (-1, 1):
    bdx = sign * (6.95 - 3.40)
    bdy = 0.50
    bdz = -9.15 - (-10.00)
    pred_ban = lambda gx, gy, gz, s=sign: (s * gx > 2.8) and (s * gx < 4.0) and (gz < -9.5)
    shift_verts_where('ceremonial-banners__aged-gold', pred_ban, (bdx, bdy, bdz))
    shift_verts_where('ceremonial-banners__cloth-crimson', pred_ban, (bdx, bdy, bdz))
    pred_sun = lambda gx, gy, gz, s=sign: (s * gx > 3.0) and (s * gx < 3.8) and (5.4 < gy < 6.2) and (-10.1 < gz < -9.8)
    shift_verts_where('architecture__aged-gold', pred_sun, (bdx, bdy, bdz))

SIDE_DX = 0.88
SIDE_DZ = 0.75
side_gallery_objs = [
    'gallery-tiers__earthen-brick', 'gallery-tiers__sandstone',
    'gallery-desks__earthen-brick', 'gallery-desks__sandstone',
    'gallery-desks__cloth-cream', 'gallery-desks__wax', 'gallery-desks__terracotta',
    'shade-cloth__cloth-crimson', 'shade-cloth__cloth-cream',
    'canopy-supports__aged-gold', 'cloth-fringe__aged-gold',
    'architecture__lamp-glass', 'architecture__flame',
]
for oname in side_gallery_objs:
    for sign in (-1, 1):
        shift_verts_where(oname, lambda gx, gy, gz, s=sign: s * gx > 4.0, (-sign * SIDE_DX, 0.0, SIDE_DZ))

for sign in (-1, 1):
    shift_verts_where(
        'architecture__aged-gold',
        lambda gx, gy, gz, s=sign: (5.35 < s * gx < 6.25) and (1.45 < gy < 2.55)
        and ((-5.15 < gz < -4.25) or (0.75 < gz < 1.65)),
        (-sign * SIDE_DX, 0.0, SIDE_DZ)
    )

REAR_LIFT = 1.45
for oname in ('rear-civic-enclosure__lapis', 'rear-civic-enclosure__aged-gold'):
    shift_verts_where(oname, lambda gx, gy, gz: True, (0.0, REAR_LIFT, 0.35))
shift_verts_where(
    'architecture__aged-gold',
    lambda gx, gy, gz: (-11.55 < gz < -11.30) and (2.95 < gy < 3.45),
    (0.0, REAR_LIFT, 0.35)
)

rce = bpy.data.objects['rear-civic-enclosure__earthen-brick']
for v in rce.data.vertices:
    gx, gy, gz = b2g(v.co)
    if gy > 1.0:
        gy += REAR_LIFT
    if gz > -11.8:
        gz += 0.35
    v.co = g2b(gx, gy, gz)
rce.data.update()

rcb = bpy.data.objects['rear-civic-buttresses__sandstone']
for v in rcb.data.vertices:
    gx, gy, gz = b2g(v.co)
    if gy > 1.0:
        gy += REAR_LIFT - 0.15
    if gz > -11.8:
        gz += 0.35
    v.co = g2b(gx, gy, gz)
rcb.data.update()


def make_rear_desk_wing(sign, x_min, x_max, y_seat=4.65, z_desk=-11.08):
    for suffix, src_name, y0, y1, z0, z1 in [
        ('desk_brick', 'presiding-dais__earthen-brick', y_seat, y_seat + 0.50, z_desk - 0.24, z_desk + 0.24),
        ('desk_cap', 'presiding-dais__sandstone', y_seat + 0.49, y_seat + 0.61, z_desk - 0.30, z_desk + 0.30),
        ('bench_deck', 'presiding-dais__sandstone', y_seat - 0.12, y_seat + 0.02, z_desk - 1.35, z_desk + 0.25),
    ]:
        src = bpy.data.objects[src_name]
        me = src.data.copy()
        obj = bpy.data.objects.new(f'rear_gal_{sign}_{suffix}', me)
        bpy.context.collection.objects.link(obj)
        pts = [b2g(v.co) for v in me.vertices]
        sx0, sx1 = min(p[0] for p in pts), max(p[0] for p in pts)
        sy0, sy1 = min(p[1] for p in pts), max(p[1] for p in pts)
        sz0, sz1 = min(p[2] for p in pts), max(p[2] for p in pts)
        for v in me.vertices:
            gx, gy, gz = b2g(v.co)
            tx = (gx - sx0) / max(1e-6, sx1 - sx0)
            ty = (gy - sy0) / max(1e-6, sy1 - sy0)
            tz = (gz - sz0) / max(1e-6, sz1 - sz0)
            v.co = g2b(x_min + tx * (x_max - x_min), y0 + ty * (y1 - y0), z0 + tz * (z1 - z0))
        me.update()


make_rear_desk_wing(-1, -7.15, -2.35)
make_rear_desk_wing(+1, 2.35, 7.15)


# ==============================================================================
# STEP 2: PALE WORN LIMESTONE 7x8 BATTLE FLOOR + GROUNDED WORN FRONT STONE STEPS!
# ==============================================================================
sandstone_mat = bpy.data.materials['sandstone']
earthen_mat = bpy.data.materials['earthen-brick']
sand_mat = bpy.data.materials['sand']

court_floor = bpy.data.objects['court__ritual-stone']
bm_cf = bmesh.new()
bm_cf.from_mesh(court_floor.data)
uv_cf = bm_cf.loops.layers.uv.verify()
for f in bm_cf.faces:
    for loop in f.loops:
        gx, gy, gz = b2g(loop.vert.co)
        u = min(1.0, max(0.0, (gx + 3.500) / 7.000))
        v = min(1.0, max(0.0, (gz + 4.238) / 8.476))
        loop[uv_cf].uv = (u, v)
bm_cf.to_mesh(court_floor.data)
bm_cf.free()
court_floor.data.update()
if court_floor.data.color_attributes:
    ca_cf = court_floor.data.color_attributes[0]
    for item in ca_cf.data:
        item.color = (1.0, 1.0, 1.0, 1.0)

# Warm dusty sandstone mortar bed tucked beneath the 4cm tile seams (eliminates black basalt slits!)
bm_bed = bmesh.new()
v0 = bm_bed.verts.new(g2b(-3.49, -0.014, -4.23))
v1 = bm_bed.verts.new(g2b( 3.49, -0.014, -4.23))
v2 = bm_bed.verts.new(g2b( 3.49, -0.014,  4.23))
v3 = bm_bed.verts.new(g2b(-3.49, -0.014,  4.23))
f_bed = bm_bed.faces.new((v0, v3, v2, v1))
if b2g(f_bed.normal)[1] < 0:
    bmesh.ops.reverse_faces(bm_bed, faces=[f_bed])
assign_box_uv(bm_bed, scale=0.28)
me_bed = bpy.data.meshes.new('court-mortar-bed__sandstone')
bm_bed.to_mesh(me_bed)
bm_bed.free()
init_vertex_color_like(me_bed, 'court__sandstone', (0.92, 0.89, 0.84, 1.0))
me_bed.materials.append(sandstone_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('court-mortar-bed__sandstone', me_bed))

# Replace floating planks & exposed black foundation slab with proper grounded worn stone steps!
for rem_n in ('front-approach__sandstone', 'reserve-ledge__ritual-stone'):
    obj = bpy.data.objects.get(rem_n)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

fb = bpy.data.objects.get('foundation__basalt')
if fb:
    for v in fb.data.vertices:
        gx, gy, gz = b2g(v.co)
        if gz > 4.58:
            gz = 4.58
        if abs(gx) > 6.65:
            gx = math.copysign(6.65, gx)
        v.co = g2b(gx, gy, gz)
    fb.data.update()

bm_steps = bmesh.new()
# Solid front landing terrace seamlessly meeting court front curb & flanking gallery walls
add_bevelled_box(bm_steps, -4.45, 4.45, -1.55, -0.075, 4.52, 5.52, bevel=0.045, segs=1)
for sgn in (-1, 1):
    x_in, x_out = (4.40, 6.25) if sgn > 0 else (-6.25, -4.40)
    add_bevelled_box(bm_steps, x_in, x_out, -1.55, -0.14, 4.55, 5.55, bevel=0.045, segs=1)

# Five solid grounded worn limestone steps descending cleanly into desert sand!
step_specs = [
    (3.15, -0.10, -0.24, 5.48, 5.98),
    (3.25, -0.24, -0.40, 5.94, 6.46),
    (3.38, -0.40, -0.57, 6.42, 6.96),
    (3.52, -0.57, -0.75, 6.92, 7.48),
    (3.68, -0.75, -0.94, 7.44, 8.02),
]
for hw, y_top, y_bot, z0, z1 in step_specs:
    add_bevelled_box(bm_steps, -hw, hw, -1.58, y_top, z0, z1, bevel=0.036, segs=1)

# Stepped flanking cheek-walls grounding the staircase into the desert
for sgn in (-1, 1):
    x_a, x_b = (3.12, 3.88) if sgn > 0 else (-3.88, -3.12)
    add_bevelled_box(bm_steps, x_a, x_b, -1.58, 0.04, 5.45, 6.45, bevel=0.045, segs=1)
    x_a2, x_b2 = (3.24, 3.96) if sgn > 0 else (-3.96, -3.24)
    add_bevelled_box(bm_steps, x_a2, x_b2, -1.58, -0.24, 6.40, 7.35, bevel=0.045, segs=1)
    x_a3, x_b3 = (3.40, 4.08) if sgn > 0 else (-4.08, -3.40)
    add_bevelled_box(bm_steps, x_a3, x_b3, -1.58, -0.52, 7.30, 8.15, bevel=0.045, segs=1)

bmesh.ops.recalc_face_normals(bm_steps, faces=bm_steps.faces)
for v in bm_steps.verts:
    gx, gy, gz = b2g(v.co)
    if gy > -1.0 and 5.45 < gz < 8.10:
        wob = 0.010 * math.sin(gx * 2.3 + gz * 1.9) * math.cos(gx * 0.9 - gz * 2.7)
        foot_wear = 0.014 * math.exp(-(gx / 1.8) ** 2) if abs(gx) < 3.1 else 0.0
        v.co = g2b(gx, gy + wob - foot_wear, gz)

finalize_hard_surface(bm_steps, sharp_angle=0.52, scale=0.32)
me_steps = bpy.data.meshes.new('front-approach__sandstone')
bm_steps.to_mesh(me_steps)
bm_steps.free()
init_vertex_color_like(me_steps, 'court__sandstone', (0.98, 0.96, 0.92, 1.0))
me_steps.materials.append(sandstone_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('front-approach__sandstone', me_steps))

# Sweeping windblown sand apron meeting the bottom step & flanking walls seamlessly!
bm_fsand = bmesh.new()
nx_s, nz_s = 26, 14
s_grid = []
for iz in range(nz_s + 1):
    tz = iz / float(nz_s)
    gz = 5.40 + tz * 9.60
    row = []
    for ix in range(nx_s + 1):
        tx = ix / float(nx_s)
        gx = -10.5 + tx * 21.0
        center_dip = -0.18 * math.exp(-(gx / 4.2) ** 2)
        side_bank = 0.28 * (1.0 - math.exp(-((max(0.0, abs(gx) - 3.6)) / 3.0) ** 2))
        z_slope = -0.56 * min(1.0, max(0.0, (gz - 7.4) / 7.2))
        under_tuck = -0.58 * max(0.0, min(1.0, (7.65 - gz) / 1.4)) * max(0.0, min(1.0, (4.4 - abs(gx)) / 0.8))
        ripple = 0.045 * math.sin(gx * 0.65 + gz * 0.85) + 0.025 * math.cos(gx * 1.4 - gz * 1.2)
        gy = -0.62 + center_dip + side_bank + z_slope + under_tuck + ripple
        row.append(bm_fsand.verts.new(g2b(gx, gy, gz)))
    s_grid.append(row)
for iz in range(nz_s):
    for ix in range(nx_s):
        f = bm_fsand.faces.new((s_grid[iz][ix], s_grid[iz + 1][ix], s_grid[iz + 1][ix + 1], s_grid[iz][ix + 1]))
        f.smooth = True
bmesh.ops.recalc_face_normals(bm_fsand, faces=bm_fsand.faces)
bad_s = [f for f in bm_fsand.faces if b2g(f.normal)[1] < 0]
if bad_s:
    bmesh.ops.reverse_faces(bm_fsand, faces=bad_s)
assign_box_uv(bm_fsand, scale=0.14)
me_fsand = bpy.data.meshes.new('front-sand-apron__sand')
bm_fsand.to_mesh(me_fsand)
bm_fsand.free()
init_vertex_color_like(me_fsand, 'near-sand__sand', (0.98, 0.96, 0.92, 1.0))
me_fsand.materials.append(sand_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('front-sand-apron__sand', me_fsand))


# ==============================================================================
# STEP 3: THREE GENUINELY DIFFERENT CARVED DIORITE MESOPOTAMIAN LAW STELAE!
# ==============================================================================
old_stick = bpy.data.objects.get('law-stelae__sandstone')
if old_stick:
    bpy.data.objects.remove(old_stick, do_unlink=True)

lr_mat = bpy.data.materials.new('law-relief')
lr_mat.use_nodes = True
nt = lr_mat.node_tree
nt.nodes.clear()
out_n = nt.nodes.new('ShaderNodeOutputMaterial')
bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
nt.links.new(bsdf.outputs['BSDF'], out_n.inputs['Surface'])

t_alb = load_tex(nt, 'sun_stelae_albedo.png', 'sRGB')
t_nrm = load_tex(nt, 'sun_stelae_normal.png', 'Non-Color')
t_orm = load_tex(nt, 'sun_stelae_orm.png', 'Non-Color')
nt.links.new(t_alb.outputs['Color'], bsdf.inputs['Base Color'])
nrm_m = nt.nodes.new('ShaderNodeNormalMap')
nrm_m.inputs['Strength'].default_value = 1.25
nt.links.new(t_nrm.outputs['Color'], nrm_m.inputs['Color'])
nt.links.new(nrm_m.outputs['Normal'], bsdf.inputs['Normal'])
sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
bsdf.inputs['Metallic'].default_value = 0.0

h_left = np.load(os.path.join(ART_DIR, 'stele_left_h.npy'))
h_center = np.load(os.path.join(ART_DIR, 'stele_center_h.npy'))
h_right = np.load(os.path.join(ART_DIR, 'stele_right_h.npy'))


def add_carved_stele_relief(bm, cx, y_bot, y_top, half_w, z_face, h_arr, u_min, u_max, depth=0.038, nx=20, ny=40):
    uv_l = bm.loops.layers.uv.verify()
    hh, hw = h_arr.shape
    span_y = y_top - y_bot
    arch_h = min(half_w * 0.85, span_y * 0.22)
    y_spring = y_top - arch_h
    grid = []
    for iy in range(ny + 1):
        ty = iy / float(ny)
        y_val = y_bot + ty * span_y
        if y_val > y_spring:
            s = min(0.992, (y_val - y_spring) / max(1e-5, arch_h))
            row_hw = half_w * math.sqrt(max(0.0, 1.0 - s * s))
        else:
            row_hw = half_w
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            x_val = cx + (tx * 2.0 - 1.0) * row_hw
            u_local = max(0.01, min(0.99, 0.5 + ((x_val - cx) / max(1e-5, 2.0 * half_w))))
            u_atlas = u_min + u_local * (u_max - u_min)
            v_tex = max(0.01, min(0.99, ty))
            hi_r = int(np.clip((1.0 - v_tex) * (hh - 1), 0, hh - 1))
            hi_c = int(np.clip(u_local * (hw - 1), 0, hw - 1))
            edge_w = min(1.0, min(tx, 1.0 - tx) / 0.08, min(ty, 1.0 - ty) / 0.05)
            z_off = 0.006 + float(h_arr[hi_r, hi_c]) * depth * edge_w
            v = bm.verts.new(g2b(x_val, y_val, z_face + z_off))
            row.append((v, u_atlas, v_tex))
        grid.append(row)

    for iy in range(ny):
        for ix in range(nx):
            v00, u00, w00 = grid[iy][ix]
            v10, u10, w10 = grid[iy][ix + 1]
            v11, u11, w11 = grid[iy + 1][ix + 1]
            v01, u01, w01 = grid[iy + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            for loop, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                loop[uv_l].uv = uv


bm_rel = bmesh.new()
# Left Stele: Sippar Shamash Solar Disc, Law-Priests & Balance Scales (Atlas Col 0: U=[0.004, 0.329])
add_carved_stele_relief(bm_rel, cx=-3.46, y_bot=1.55, y_top=4.26, half_w=0.64, z_face=-9.316, h_arr=h_left,   u_min=0.004, u_max=0.329, depth=0.036, nx=18, ny=36)
# Center Stele: Code of Hammurabi before Enthroned Shamash (Atlas Col 1: U=[0.337, 0.663])
add_carved_stele_relief(bm_rel, cx= 0.00, y_bot=1.36, y_top=5.06, half_w=0.83, z_face=-9.266, h_arr=h_center, u_min=0.337, u_max=0.663, depth=0.044, nx=22, ny=44)
# Right Stele: Ur-Nammu Libation & Enthroned Goddess Nisaba (Atlas Col 2: U=[0.671, 0.996])
add_carved_stele_relief(bm_rel, cx=+3.46, y_bot=1.55, y_top=4.26, half_w=0.64, z_face=-9.316, h_arr=h_right,  u_min=0.671, u_max=0.996, depth=0.036, nx=18, ny=36)

bm_rel.normal_update()
bad_f = [f for f in bm_rel.faces if b2g(f.normal)[2] < 0]
if bad_f:
    bmesh.ops.reverse_faces(bm_rel, faces=bad_f)
bm_rel.normal_update()
me_rel = bpy.data.meshes.new('law-stelae__law-relief')
bm_rel.to_mesh(me_rel)
bm_rel.free()
me_rel.materials.append(lr_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('law-stelae__law-relief', me_rel))


# ==============================================================================
# STEP 4: NATURAL ROBED, BEARDED MESOPOTAMIAN LAWMAKERS IN 6 LOOSENED, ORGANIC POSES!
# ==============================================================================
mat_cream = bpy.data.materials['cloth-cream']
mat_indigo = bpy.data.materials['cloth-indigo']
mat_crimson = bpy.data.materials['cloth-crimson']
mat_skin = bpy.data.materials['skin']
mat_hair = bpy.data.materials['hair']
mat_gold = bpy.data.materials['aged-gold']

for old_name in (
    'gallery-assembly__cloth-cream', 'gallery-assembly__cloth-indigo',
    'gallery-assembly__cloth-crimson', 'gallery-assembly__skin',
    'gallery-assembly__hair', 'gallery-assembly__aged-gold',
):
    obj = bpy.data.objects.get(old_name)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

bms = {
    'cloth-cream': bmesh.new(),
    'cloth-indigo': bmesh.new(),
    'cloth-crimson': bmesh.new(),
    'skin': bmesh.new(),
    'hair': bmesh.new(),
    'aged-gold': bmesh.new(),
}


def p_local(lx, ly, lz, cx, cy, cz, yaw):
    cyw, syw = math.cos(yaw), math.sin(yaw)
    wx = cx + lx * cyw + lz * syw
    wz = cz - lx * syw + lz * cyw
    return g2b(wx, cy + ly, wz)


def add_loft(bm, sections, cx, cy, cz, yaw, segs=10, cap_bot=True, cap_top=True, fold_amp=0.0, fold_freq=7, twist_top=0.0):
    rings = []
    y_min = sections[0][0]
    y_span = max(1e-4, sections[-1][0] - y_min)
    for y, rx, rz, zo, xo, fw in sections:
        t_y = (y - y_min) / y_span
        tw = twist_top * max(0.0, (t_y - 0.30) / 0.70)
        ctw, stw = math.cos(tw), math.sin(tw)
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            flute = 1.0 + fold_amp * fw * (0.65 * math.sin(a * fold_freq + y * 2.2) + 0.35 * math.cos(a * (fold_freq - 2) - y * 1.4))
            dx0 = math.cos(a) * rx * flute
            dz0 = math.sin(a) * rz * flute
            lx = xo + dx0 * ctw + dz0 * stw
            lz = zo - dx0 * stw + dz0 * ctw
            ring.append(bm.verts.new(p_local(lx, y, lz, cx, cy, cz, yaw)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            i1 = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[i1], r1[i1], r1[i]))
            f.smooth = True
    if cap_bot:
        y, rx, rz, zo, xo, _ = sections[0]
        c0 = bm.verts.new(p_local(xo, y, zo, cx, cy, cz, yaw))
        for i in range(segs):
            bm.faces.new((rings[0][(i + 1) % segs], rings[0][i], c0))
    if cap_top:
        y, rx, rz, zo, xo, _ = sections[-1]
        c1 = bm.verts.new(p_local(xo, y, zo, cx, cy, cz, yaw))
        for i in range(segs):
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % segs], c1))


def add_limb(bm, pts, radii, cx, cy, cz, yaw, segs=7, cap_end=True):
    rings = []
    for k, pt in enumerate(pts):
        if k == 0:
            t = (pts[1][0] - pt[0], pts[1][1] - pt[1], pts[1][2] - pt[2])
        elif k == len(pts) - 1:
            t = (pt[0] - pts[k - 1][0], pt[1] - pts[k - 1][1], pt[2] - pts[k - 1][2])
        else:
            t = (pts[k + 1][0] - pts[k - 1][0], pts[k + 1][1] - pts[k - 1][1], pts[k + 1][2] - pts[k - 1][2])
        tv = mathutils.Vector(t).normalized()
        up = mathutils.Vector((0, 1, 0)) if abs(tv.y) < 0.9 else mathutils.Vector((1, 0, 0))
        u = tv.cross(up).normalized()
        w = tv.cross(u).normalized()
        r = radii[k]
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            o = u * (math.cos(a) * r) + w * (math.sin(a) * r)
            ring.append(bm.verts.new(p_local(pt[0] + o.x, pt[1] + o.y, pt[2] + o.z, cx, cy, cz, yaw)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            i1 = (i + 1) % segs
            f = bm.faces.new((rings[k][i], rings[k][i1], rings[k + 1][i1], rings[k + 1][i]))
            f.smooth = True
    if cap_end:
        c0 = bm.verts.new(p_local(*pts[0], cx, cy, cz, yaw))
        c1 = bm.verts.new(p_local(*pts[-1], cx, cy, cz, yaw))
        for i in range(segs):
            bm.faces.new((rings[0][(i + 1) % segs], rings[0][i], c0))
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % segs], c1))


def add_sculpted_head_and_beard(bm_skin, bm_hair, bm_cap, cx, cy, cz, yaw, head_x, head_y, head_z, head_yaw=0.0, head_pitch=0.0, head_roll=0.0, cap_style=0):
    hyaw = yaw + head_yaw
    cyw, syw = math.cos(yaw), math.sin(yaw)
    hx = cx + head_x * cyw + head_z * syw
    hz = cz - head_x * syw + head_z * cyw
    hy = cy + head_y

    def hp(lx, ly, lz):
        if head_roll:
            cr, sr = math.cos(head_roll), math.sin(head_roll)
            lx, ly = lx * cr - ly * sr, lx * sr + ly * cr
        if head_pitch:
            cp, sp = math.cos(head_pitch), math.sin(head_pitch)
            ly, lz = ly * cp - lz * sp, ly * sp + lz * cp
        return p_local(lx, ly, lz, hx, hy, hz, hyaw)

    neck_face = [
        (0.00, 0.056, 0.056, -0.005),
        (0.05, 0.052, 0.052,  0.000),
        (0.08, 0.068, 0.080,  0.014),
        (0.125, 0.082, 0.095, 0.012),
        (0.165, 0.085, 0.098, 0.008),
        (0.205, 0.082, 0.092, 0.000),
        (0.240, 0.062, 0.070, -0.006),
    ]
    segs = 9
    rings = []
    for y, rx, rz, zo in neck_face:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            lx = math.cos(a) * rx
            lz = zo + math.sin(a) * rz
            if 0.11 <= y <= 0.175 and math.sin(a) > 0.5:
                lz += 0.008 * math.sin(a)
            ring.append(bm_skin.verts.new(hp(lx, y, lz)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            i1 = (i + 1) % segs
            f = bm_skin.faces.new((rings[k][i], rings[k][i1], rings[k + 1][i1], rings[k + 1][i]))
            f.smooth = True
    c_top = bm_skin.verts.new(hp(0.0, 0.252, -0.006))
    for i in range(segs):
        bm_skin.faces.new((rings[-1][i], rings[-1][(i + 1) % segs], c_top))

    nose_pts = [(0.0, 0.160, 0.096), (0.0, 0.130, 0.118), (0.0, 0.118, 0.106)]
    add_limb(bm_skin, nose_pts, [0.014, 0.016, 0.012], hx, hy, hz, hyaw, segs=5, cap_end=True)

    b_rows = [
        (0.118, 0.074, 0.098, 0.044),
        (0.085, 0.070, 0.110, 0.056),
        (0.042, 0.068, 0.118, 0.062),
        (-0.005, 0.064, 0.115, 0.058),
        (-0.048, 0.056, 0.106, 0.046),
    ]
    b_segs = 9
    b_rings = []
    for r_i, (by, bx, bz_f, bz_b) in enumerate(b_rows):
        ring = []
        wave = 0.009 * math.sin(r_i * 2.1)
        for i in range(b_segs):
            a = 2.0 * math.pi * i / b_segs
            ca, sa = math.cos(a), math.sin(a)
            lx = ca * bx
            lz = bz_b + (bz_f - bz_b + wave) * (0.5 + 0.5 * sa)
            ring.append(bm_hair.verts.new(hp(lx, by, lz)))
        b_rings.append(ring)
    for k in range(len(b_rings) - 1):
        for i in range(b_segs):
            i1 = (i + 1) % b_segs
            f = bm_hair.faces.new((b_rings[k][i], b_rings[k][i1], b_rings[k + 1][i1], b_rings[k + 1][i]))
            f.smooth = True
    c_bb = bm_hair.verts.new(hp(0.0, -0.056, 0.080))
    for i in range(b_segs):
        bm_hair.faces.new((b_rings[-1][i], b_rings[-1][(i + 1) % b_segs], c_bb))

    hair_sec = [
        (0.025, 0.088, 0.058, -0.062, 0.0, 0.8),
        (0.075, 0.095, 0.068, -0.052, 0.0, 0.7),
        (0.135, 0.096, 0.082, -0.028, 0.0, 0.5),
        (0.190, 0.090, 0.088, -0.012, 0.0, 0.3),
    ]
    add_loft(bm_hair, hair_sec, hx, hy, hz, hyaw, segs=9, cap_bot=True, cap_top=True, fold_amp=0.06, fold_freq=6)

    if cap_style == 0:
        cap_sec = [
            (0.168, 0.098, 0.110, 0.000, 0.0, 0.0),
            (0.186, 0.104, 0.116, 0.002, 0.0, 0.0),
            (0.205, 0.094, 0.104, 0.000, 0.0, 0.0),
            (0.238, 0.085, 0.094, -0.004, 0.0, 0.0),
            (0.264, 0.052, 0.058, -0.008, 0.0, 0.0),
        ]
        add_loft(bm_cap, cap_sec, hx, hy, hz, hyaw, segs=10, cap_bot=True, cap_top=True)
    else:
        crown_sec = [
            (0.175, 0.092, 0.104, 0.000, 0.0, 0.4),
            (0.215, 0.088, 0.098, -0.003, 0.0, 0.4),
            (0.248, 0.060, 0.068, -0.006, 0.0, 0.2),
        ]
        add_loft(bm_hair, crown_sec, hx, hy, hz, hyaw, segs=10, fold_amp=0.04, fold_freq=8)
        fillet_sec = [
            (0.180, 0.096, 0.108, 0.002, 0.0, 0.0),
            (0.198, 0.096, 0.108, 0.002, 0.0, 0.0),
        ]
        add_loft(bms['aged-gold'], fillet_sec, hx, hy, hz, hyaw, segs=10, cap_bot=False, cap_top=False)


def add_mesopotamian_lawmaker(cx, y_floor, cz, yaw, cloth_name, pose=0, head_yaw=0.0, scale=1.0, lean_x=0.0, torso_twist=0.0, head_pitch=0.0, head_roll=0.0):
    """
    Build one natural, relaxed, robed & bearded Mesopotamian Senator/Lawmaker in 6 varied poses:
      pose 0: Seated leaning forward over scroll on desk, reading/writing intently
      pose 1: Seated turned slightly sideways gesturing expressively in lively civic debate
      pose 2: Seated relaxed slightly back, right hand raised thoughtfully near chin/beard
      pose 3: Seated magistrate leaning slightly onto an angled golden-capped civic staff
      pose 4: Standing elder in relaxed contrapposto leaning on tall civic staff, free hand gesturing
      pose 5: Standing senator holding an open cream parchment law scroll with both hands, reading!
    """
    bm_robe = bms[cloth_name]
    bm_skin = bms['skin']
    bm_hair = bms['hair']
    bm_gold = bms['aged-gold']
    bm_cream = bms['cloth-cream']

    s = scale
    is_standing = pose in (4, 5)

    def rot_sh(lx, ly, lz, sh_z_off):
        """Apply torso twist around shoulder height so arms follow natural upper-body rotation!"""
        if torso_twist == 0.0:
            return (lx + lean_x * s, ly, lz + sh_z_off)
        ct, st = math.cos(torso_twist), math.sin(torso_twist)
        rx = lx * ct + lz * st
        rz = -lx * st + lz * ct
        return (rx + lean_x * s, ly, rz + sh_z_off)

    if is_standing:
        lean_z = 0.04 * s if pose == 5 else -0.02 * s
        robe_sec = [
            (0.00 * s, 0.215 * s, 0.175 * s, 0.00 * s,               0.00 * s,          1.0),
            (0.28 * s, 0.205 * s, 0.165 * s, 0.00 * s,               0.01 * s + lean_x * 0.15 * s, 0.9),
            (0.58 * s, 0.200 * s, 0.160 * s, 0.01 * s,               0.02 * s + lean_x * 0.35 * s, 0.8),
            (0.84 * s, 0.210 * s, 0.155 * s, lean_z * 0.3,           lean_x * 0.55 * s, 0.7),
            (1.06 * s, 0.220 * s, 0.150 * s, lean_z * 0.7,           lean_x * 0.82 * s, 0.55),
            (1.22 * s, 0.238 * s, 0.142 * s, lean_z,                 lean_x * 1.00 * s, 0.40),
            (1.30 * s, 0.145 * s, 0.105 * s, lean_z,                 lean_x * 1.00 * s, 0.20),
        ]
        add_loft(bm_robe, robe_sec, cx, y_floor, cz, yaw, segs=10, fold_amp=0.068, fold_freq=7, twist_top=torso_twist)
        add_limb(bm_robe, [
            rot_sh(-0.18 * s, 1.24 * s, -0.02 * s, lean_z),
            rot_sh(-0.10 * s, 1.14 * s,  0.13 * s, lean_z),
            rot_sh( 0.06 * s, 0.98 * s,  0.14 * s, lean_z * 0.6),
            rot_sh( 0.18 * s, 0.84 * s,  0.06 * s, lean_z * 0.3),
        ], [0.064 * s, 0.070 * s, 0.066 * s, 0.056 * s], cx, y_floor, cz, yaw, segs=7)

        if pose == 4:
            # Standing relaxed orator leaning casually on angled staff, left hand raised gently outward
            add_limb(bm_robe, [
                rot_sh(-0.22 * s, 1.20 * s, 0.0, lean_z),
                rot_sh(-0.28 * s, 1.01 * s, 0.11 * s, lean_z),
                rot_sh(-0.20 * s, 1.06 * s, 0.27 * s, lean_z),
            ], [0.066 * s, 0.056 * s, 0.044 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(-0.20 * s, 1.06 * s, 0.27 * s, lean_z),
                rot_sh(-0.15 * s, 1.12 * s, 0.33 * s, lean_z),
            ], [0.032 * s, 0.028 * s], cx, y_floor, cz, yaw, segs=5)
            sh_r = rot_sh(0.22 * s, 1.21 * s, 0.0, lean_z)
            el_r = rot_sh(0.29 * s, 1.00 * s, 0.08 * s, lean_z)
            hd_r = rot_sh(0.31 * s, 0.96 * s, 0.24 * s, lean_z)
            add_limb(bm_robe, [sh_r, el_r, hd_r], [0.066 * s, 0.055 * s, 0.044 * s], cx, y_floor, cz, yaw, segs=7)
            grip = (hd_r[0] + 0.03 * s, hd_r[1], hd_r[2] + 0.04 * s)
            add_limb(bm_skin, [hd_r, grip], [0.033 * s, 0.033 * s], cx, y_floor, cz, yaw, segs=5)
            # Slightly angled grounded staff (natural lean, NOT rigid vertical!)
            st_bot = (grip[0] + 0.08 * s, 0.00 * s, grip[2] + 0.05 * s)
            st_top = (grip[0] - 0.05 * s, 1.56 * s, grip[2] - 0.03 * s)
            add_limb(bm_gold, [st_bot, st_top], [0.015 * s, 0.014 * s], cx, y_floor, cz, yaw, segs=6)
            add_loft(bm_gold, [
                (1.55 * s, 0.022 * s, 0.022 * s, st_top[2], st_top[0], 0.0),
                (1.61 * s, 0.040 * s, 0.028 * s, st_top[2], st_top[0], 0.0),
                (1.66 * s, 0.016 * s, 0.016 * s, st_top[2], st_top[0], 0.0),
            ], cx, y_floor, cz, yaw, segs=7)
        else:
            # Pose 5: Standing senator holding open parchment law scroll with both hands!
            for sgn in (-1, 1):
                p_sh = rot_sh(sgn * 0.22 * s, 1.20 * s, 0.0, lean_z)
                p_el = rot_sh(sgn * 0.25 * s, 0.98 * s, 0.10 * s, lean_z)
                p_wr = rot_sh(sgn * 0.14 * s, 0.96 * s, 0.26 * s, lean_z)
                add_limb(bm_robe, [p_sh, p_el, p_wr], [0.066 * s, 0.055 * s, 0.044 * s], cx, y_floor, cz, yaw, segs=7)
                add_limb(bm_skin, [p_wr, rot_sh(sgn * 0.11 * s, 0.97 * s, 0.30 * s, lean_z)],
                         [0.031 * s, 0.028 * s], cx, y_floor, cz, yaw, segs=5)
            # Unrolled parchment scroll held between both hands!
            add_limb(bm_cream, [
                rot_sh(-0.14 * s, 0.96 * s, 0.31 * s, lean_z),
                rot_sh( 0.00 * s, 0.94 * s, 0.33 * s, lean_z),
                rot_sh( 0.14 * s, 0.96 * s, 0.31 * s, lean_z),
            ], [0.032 * s, 0.042 * s, 0.032 * s], cx, y_floor, cz, yaw, segs=6)

        add_sculpted_head_and_beard(
            bm_skin, bm_hair, bm_robe, cx, y_floor, cz, yaw,
            head_x=lean_x * s, head_y=1.28 * s, head_z=0.01 * s + lean_z,
            head_yaw=head_yaw + torso_twist * 0.6,
            head_pitch=head_pitch + (0.16 if pose == 5 else -0.03),
            head_roll=head_roll, cap_style=(1 if pose == 5 else 0)
        )
    else:
        # Relaxed, natural SEATED Mesopotamian Senator!
        lean_z_map = {0: 0.095, 1: 0.055, 2: -0.045, 3: 0.025}
        lean_z = lean_z_map.get(pose, 0.03) * s
        skirt_sec = [
            (0.00 * s, 0.225 * s, 0.215 * s, 0.16 * s,                 0.0,               1.0),
            (0.24 * s, 0.220 * s, 0.225 * s, 0.18 * s,                 0.0,               0.85),
            (0.42 * s, 0.225 * s, 0.210 * s, 0.10 * s,                 lean_x * 0.20 * s, 0.70),
            (0.56 * s, 0.205 * s, 0.155 * s, 0.02 * s + lean_z * 0.35, lean_x * 0.48 * s, 0.60),
            (0.76 * s, 0.220 * s, 0.148 * s, 0.01 * s + lean_z * 0.72, lean_x * 0.80 * s, 0.50),
            (0.92 * s, 0.242 * s, 0.142 * s, 0.00 * s + lean_z,        lean_x * 1.00 * s, 0.38),
            (1.00 * s, 0.142 * s, 0.102 * s, 0.00 * s + lean_z,        lean_x * 1.00 * s, 0.20),
        ]
        add_loft(bm_robe, skirt_sec, cx, y_floor, cz, yaw, segs=10, fold_amp=0.070, fold_freq=7, twist_top=torso_twist)
        add_limb(bm_robe, [
            rot_sh(-0.18 * s, 0.94 * s, -0.01 * s, lean_z),
            rot_sh(-0.10 * s, 0.85 * s,  0.13 * s, lean_z),
            rot_sh( 0.06 * s, 0.70 * s,  0.14 * s, lean_z * 0.7),
            rot_sh( 0.18 * s, 0.58 * s,  0.06 * s, lean_z * 0.4),
        ], [0.062 * s, 0.068 * s, 0.064 * s, 0.054 * s], cx, y_floor, cz, yaw, segs=7)

        if pose == 0:
            # Pose 0: Leaning forward over desk, left hand pinning scroll, right hand writing/pointing on tablet!
            add_limb(bm_robe, [
                rot_sh(-0.22 * s, 0.90 * s, 0.0, lean_z),
                rot_sh(-0.25 * s, 0.70 * s, 0.11 * s, lean_z),
                rot_sh(-0.15 * s, 0.63 * s, 0.29 * s, lean_z),
            ], [0.064 * s, 0.054 * s, 0.043 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(-0.15 * s, 0.63 * s, 0.29 * s, lean_z),
                rot_sh(-0.08 * s, 0.61 * s, 0.34 * s, lean_z),
            ], [0.031 * s, 0.027 * s], cx, y_floor, cz, yaw, segs=5)
            add_limb(bm_robe, [
                rot_sh(0.22 * s, 0.90 * s, 0.0, lean_z),
                rot_sh(0.26 * s, 0.72 * s, 0.12 * s, lean_z),
                rot_sh(0.10 * s, 0.64 * s, 0.28 * s, lean_z),
            ], [0.064 * s, 0.054 * s, 0.043 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(0.10 * s, 0.64 * s, 0.28 * s, lean_z),
                rot_sh(0.02 * s, 0.63 * s, 0.33 * s, lean_z),
            ], [0.030 * s, 0.026 * s], cx, y_floor, cz, yaw, segs=5)
        elif pose == 1:
            # Pose 1: Expressive deliberating elder — right arm swept out & up gesturing, left elbow leaning casually on desk!
            add_limb(bm_robe, [
                rot_sh(-0.22 * s, 0.90 * s, 0.0, lean_z),
                rot_sh(-0.26 * s, 0.68 * s, 0.10 * s, lean_z),
                rot_sh(-0.14 * s, 0.62 * s, 0.25 * s, lean_z),
            ], [0.064 * s, 0.054 * s, 0.043 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(-0.14 * s, 0.62 * s, 0.25 * s, lean_z),
                rot_sh(-0.06 * s, 0.62 * s, 0.29 * s, lean_z),
            ], [0.031 * s, 0.027 * s], cx, y_floor, cz, yaw, segs=5)
            add_limb(bm_robe, [
                rot_sh(0.22 * s, 0.90 * s, 0.0, lean_z),
                rot_sh(0.32 * s, 0.78 * s, 0.14 * s, lean_z),
                rot_sh(0.24 * s, 0.94 * s, 0.30 * s, lean_z),
            ], [0.064 * s, 0.054 * s, 0.041 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(0.24 * s, 0.94 * s, 0.30 * s, lean_z),
                rot_sh(0.20 * s, 1.04 * s, 0.36 * s, lean_z),
            ], [0.029 * s, 0.025 * s], cx, y_floor, cz, yaw, segs=5)
        elif pose == 2:
            # Pose 2: Contemplative seated elder leaning softly back, right hand raised thoughtfully near chin/beard!
            add_limb(bm_robe, [
                rot_sh(-0.22 * s, 0.89 * s, 0.0, lean_z),
                rot_sh(-0.23 * s, 0.68 * s, 0.07 * s, lean_z),
                rot_sh(-0.08 * s, 0.64 * s, 0.20 * s, lean_z),
            ], [0.064 * s, 0.054 * s, 0.043 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(-0.08 * s, 0.64 * s, 0.20 * s, lean_z),
                rot_sh( 0.00 * s, 0.64 * s, 0.22 * s, lean_z),
            ], [0.030 * s, 0.026 * s], cx, y_floor, cz, yaw, segs=5)
            add_limb(bm_robe, [
                rot_sh(0.22 * s, 0.89 * s, 0.0, lean_z),
                rot_sh(0.23 * s, 0.72 * s, 0.16 * s, lean_z),
                rot_sh(0.11 * s, 0.88 * s, 0.18 * s, lean_z),
            ], [0.064 * s, 0.053 * s, 0.041 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(0.11 * s, 0.88 * s, 0.18 * s, lean_z),
                rot_sh(0.05 * s, 0.96 * s, 0.14 * s, lean_z),
            ], [0.029 * s, 0.025 * s], cx, y_floor, cz, yaw, segs=5)
        else:
            # Pose 3: Seated magistrate holding subtly angled civic staff, left hand resting across chest!
            add_limb(bm_robe, [
                rot_sh(-0.22 * s, 0.90 * s, 0.0, lean_z),
                rot_sh(-0.22 * s, 0.72 * s, 0.07 * s, lean_z),
                rot_sh(-0.05 * s, 0.73 * s, 0.18 * s, lean_z),
            ], [0.064 * s, 0.054 * s, 0.044 * s], cx, y_floor, cz, yaw, segs=7)
            add_limb(bm_skin, [
                rot_sh(-0.05 * s, 0.73 * s, 0.18 * s, lean_z),
                rot_sh( 0.03 * s, 0.75 * s, 0.19 * s, lean_z),
            ], [0.030 * s, 0.027 * s], cx, y_floor, cz, yaw, segs=5)
            sh_r = rot_sh(0.22 * s, 0.90 * s, 0.0, lean_z)
            el_r = rot_sh(0.28 * s, 0.74 * s, 0.09 * s, lean_z)
            hd_r = rot_sh(0.29 * s, 0.75 * s, 0.23 * s, lean_z)
            add_limb(bm_robe, [sh_r, el_r, hd_r], [0.064 * s, 0.054 * s, 0.043 * s], cx, y_floor, cz, yaw, segs=7)
            grip = (hd_r[0] + 0.02 * s, hd_r[1], hd_r[2] + 0.04 * s)
            add_limb(bm_skin, [hd_r, grip], [0.031 * s, 0.031 * s], cx, y_floor, cz, yaw, segs=5)
            st_bot = (grip[0] + 0.06 * s, 0.00 * s, grip[2] + 0.05 * s)
            st_top = (grip[0] - 0.05 * s, 1.32 * s, grip[2] - 0.04 * s)
            add_limb(bm_gold, [st_bot, st_top], [0.014 * s, 0.013 * s], cx, y_floor, cz, yaw, segs=6)
            add_loft(bm_gold, [
                (1.31 * s, 0.020 * s, 0.020 * s, st_top[2], st_top[0], 0.0),
                (1.36 * s, 0.036 * s, 0.025 * s, st_top[2], st_top[0], 0.0),
                (1.40 * s, 0.014 * s, 0.014 * s, st_top[2], st_top[0], 0.0),
            ], cx, y_floor, cz, yaw, segs=7)

        add_sculpted_head_and_beard(
            bm_skin, bm_hair, bm_robe, cx, y_floor, cz, yaw,
            head_x=lean_x * s, head_y=0.98 * s, head_z=0.01 * s + lean_z,
            head_yaw=head_yaw + torso_twist * 0.55,
            head_pitch=head_pitch + (0.14 if pose == 0 else (-0.04 if pose == 2 else 0.04)),
            head_roll=head_roll, cap_style=(1 if pose in (1, 2) else 0)
        )


# Place ALL 28 SIDE SENATE GALLERY LAWMAKERS with relaxed organic posture, conversational turns & varied spacing!
SIDE_ZS = [-5.10, -3.68, -2.27, -0.85, 0.57, 1.98, 3.40]
ROBE_CYCLE = ['cloth-cream', 'cloth-indigo', 'cloth-crimson']
rng_law = random.Random(2026)

for side_sgn in (-1, 1):
    base_yaw = (math.pi / 2.0) if side_sgn < 0 else (-math.pi / 2.0)
    for tier_i, (orig_x, tier_y) in enumerate([(6.25, 0.66), (7.75, 1.78)]):
        for zi, orig_z in enumerate(SIDE_ZS):
            # Subtle organic position offset so lawmakers don't sit like mechanical soldiers!
            gx = side_sgn * (orig_x - SIDE_DX) + rng_law.uniform(-0.08, 0.08)
            gz = orig_z + SIDE_DZ + rng_law.uniform(-0.13, 0.13)
            cloth = ROBE_CYCLE[(zi + tier_i + (0 if side_sgn < 0 else 1)) % 3]
            if tier_i == 1 and zi in (1, 4):
                pose = 4 if (zi == 1) else 5  # Standing relaxed with staff OR reading open scroll!
            else:
                pose = (zi * 3 + tier_i + (0 if side_sgn < 0 else 2)) % 4
            # Natural conversational yaw + torso twist + slight lean!
            yaw = base_yaw + rng_law.uniform(-0.24, 0.24)
            hyaw = rng_law.uniform(-0.30, 0.30)
            lx = rng_law.uniform(-0.055, 0.055)
            tw = rng_law.uniform(-0.18, 0.18)
            hp = rng_law.uniform(-0.06, 0.08)
            hr = rng_law.uniform(-0.07, 0.07)
            sc = rng_law.uniform(0.93, 1.06)
            add_mesopotamian_lawmaker(gx, tier_y, gz, yaw, cloth, pose=pose, head_yaw=hyaw, scale=sc,
                                      lean_x=lx, torso_twist=tw, head_pitch=hp, head_roll=hr)

# Place 8 ELEVATED REAR SENATE GALLERY LAWMAKERS in natural conversational groups (loosened poses, varied Z/yaw/lean!)
REAR_SENATORS = [
    # (rx, ry, rz, cloth, pose, body_yaw, head_yaw, scale, lean_x, torso_twist, head_pitch, head_roll)
    (-6.15, 4.54, -11.68, 'cloth-crimson', 4,  0.24,  0.14, 1.02, -0.05,  0.14, -0.04,  0.05),  # standing elder leaning on staff, looking inward
    (-4.95, 4.65, -11.46, 'cloth-cream',   1,  0.18,  0.26, 0.99,  0.05,  0.20,  0.04, -0.06),  # seated debating toward neighbor
    (-3.92, 4.65, -11.58, 'cloth-indigo',  2, -0.16, -0.22, 1.03, -0.04, -0.16, -0.02,  0.07),  # seated contemplative elder listening to left neighbor!
    (-2.74, 4.65, -11.48, 'cloth-crimson', 0,  0.12,  0.10, 0.97,  0.03,  0.08,  0.10, -0.04),  # seated leaning forward reading scroll
    ( 2.78, 4.65, -11.50, 'cloth-indigo',  1, -0.18, -0.20, 1.01, -0.05, -0.18,  0.05,  0.06),  # seated gesturing toward battle court
    ( 3.85, 4.65, -11.60, 'cloth-cream',   0,  0.14,  0.18, 0.96,  0.04,  0.12,  0.12, -0.05),  # seated leaning over desk confering
    ( 4.98, 4.54, -11.66, 'cloth-crimson', 5, -0.22, -0.12, 1.03,  0.04, -0.14,  0.08,  0.04),  # standing senator reading open parchment scroll!
    ( 6.12, 4.65, -11.48, 'cloth-cream',   3, -0.26, -0.18, 0.99, -0.05, -0.16, -0.03, -0.06),  # seated magistrate leaning on angled staff
]
for rx, ry, rz, cloth, pose, byaw, hyaw, sc, lx, tw, hp, hr in REAR_SENATORS:
    add_mesopotamian_lawmaker(rx, ry, rz, yaw=byaw, cloth_name=cloth, pose=pose, head_yaw=hyaw, scale=sc,
                              lean_x=lx, torso_twist=tw, head_pitch=hp, head_roll=hr)

mat_lookup = {
    'cloth-cream': (mat_cream, 'gallery-desks__cloth-cream'),
    'cloth-indigo': (mat_indigo, 'law-niches__lapis'),
    'cloth-crimson': (mat_crimson, 'shade-cloth__cloth-crimson'),
    'skin': (mat_skin, 'presiding-dais__sandstone'),
    'hair': (mat_hair, 'presiding-seat__basalt'),
    'aged-gold': (mat_gold, 'architecture__aged-gold'),
}
for mname, bm in bms.items():
    if len(bm.verts) == 0:
        bm.free()
        continue
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    assign_box_uv(bm, scale=1.5)
    me = bpy.data.meshes.new(f'gallery-assembly__{mname}')
    bm.to_mesh(me)
    bm.free()
    mat_obj, ref_o = mat_lookup[mname]
    init_vertex_color_like(me, ref_o, (0.98, 0.98, 0.98, 1.0))
    me.materials.append(mat_obj)
    bpy.context.collection.objects.link(bpy.data.objects.new(f'gallery-assembly__{mname}', me))


# ==============================================================================
# STEP 5: REPLACE FLAT WHITE TRIANGLE FLAMES (BRAZIERS + LAMPS) WITH VOLUMETRIC FIRE!
# ==============================================================================
def setup_flame_material(mat):
    mat.use_nodes = True
    nt_f = mat.node_tree
    nt_f.nodes.clear()
    out_f = nt_f.nodes.new('ShaderNodeOutputMaterial')
    bsdf_f = nt_f.nodes.new('ShaderNodeBsdfPrincipled')
    nt_f.links.new(bsdf_f.outputs['BSDF'], out_f.inputs['Surface'])
    tf = load_tex(nt_f, 'flame_albedo.png', 'sRGB')
    nt_f.links.new(tf.outputs['Color'], bsdf_f.inputs['Base Color'])
    nt_f.links.new(tf.outputs['Color'], bsdf_f.inputs['Emission Color'])
    bsdf_f.inputs['Emission Strength'].default_value = 1.35
    bsdf_f.inputs['Roughness'].default_value = 1.0
    bsdf_f.inputs['Metallic'].default_value = 0.0


def add_sculpted_flame_cluster(bm, cx, y_base, cz, height=0.35, radius=0.08, tongues=6, seed=1, ember_bed=False):
    uv_l = bm.loops.layers.uv.verify()
    rng = random.Random(seed)
    if ember_bed:
        # Glowing domed coal/ember bed resting cleanly inside bronze brazier bowl!
        e_segs = 10
        er0 = [bm.verts.new(g2b(cx + math.cos(2 * math.pi * i / e_segs) * radius * 1.45, y_base, cz + math.sin(2 * math.pi * i / e_segs) * radius * 1.45)) for i in range(e_segs)]
        er1 = [bm.verts.new(g2b(cx + math.cos(2 * math.pi * i / e_segs) * radius * 0.85, y_base + radius * 0.35, cz + math.sin(2 * math.pi * i / e_segs) * radius * 0.85)) for i in range(e_segs)]
        ec = bm.verts.new(g2b(cx, y_base + radius * 0.48, cz))
        for i in range(e_segs):
            i1 = (i + 1) % e_segs
            f1 = bm.faces.new((er0[i], er0[i1], er1[i1], er1[i]))
            f1.smooth = True
            for lp, uv in zip(f1.loops, [(0.2, 0.88), (0.5, 0.88), (0.5, 0.45), (0.2, 0.45)]):
                lp[uv_l].uv = uv
            f2 = bm.faces.new((er1[i], er1[i1], ec))
            f2.smooth = True
            for lp, uv in zip(f2.loops, [(0.2, 0.45), (0.5, 0.45), (0.35, 0.15)]):
                lp[uv_l].uv = uv

    for ti in range(tongues):
        if ti == 0:
            ox, oz = 0.0, 0.0
            h_t = height
            r_t = radius
            lean_x = rng.uniform(-0.02, 0.02) * (height / 0.35)
            lean_z = rng.uniform(-0.02, 0.02) * (height / 0.35)
            curl_ang = rng.uniform(0, 2 * math.pi)
        else:
            ang = 2.0 * math.pi * (ti - 1) / max(1, tongues - 1) + rng.uniform(-0.22, 0.22)
            dist = radius * rng.uniform(0.45, 0.90)
            ox = math.cos(ang) * dist
            oz = math.sin(ang) * dist
            h_t = height * rng.uniform(0.55, 0.85)
            r_t = radius * rng.uniform(0.48, 0.72)
            lean_x = math.cos(ang) * radius * rng.uniform(0.42, 0.88)
            lean_z = math.sin(ang) * radius * rng.uniform(0.42, 0.88)
            curl_ang = ang + 1.2

        n_rings, segs = 6, 7
        rings = []
        for ri in range(n_rings):
            t = ri / float(n_rings)
            rad = r_t * math.sin(max(0.06, (1.0 - t) ** 0.75) * math.pi * 0.85) * (1.15 if t < 0.35 else (1.0 - t * 0.55))
            sway = (t * t) * 0.65 + 0.35 * math.sin(t * math.pi)
            sx = cx + ox + lean_x * sway + math.cos(curl_ang) * r_t * 0.36 * math.sin(t * math.pi * 1.4)
            sz = cz + oz + lean_z * sway + math.sin(curl_ang) * r_t * 0.36 * math.sin(t * math.pi * 1.4)
            sy = y_base + t * h_t
            ring = []
            for si in range(segs):
                a = 2.0 * math.pi * si / segs
                flut = 1.0 + 0.15 * math.sin(a * 2.0 + t * 4.0 + ti)
                v = bm.verts.new(g2b(sx + math.cos(a) * rad * flut, sy, sz + math.sin(a) * rad * flut))
                ring.append((v, si / float(segs), t))
            rings.append(ring)
        tip_x = cx + ox + lean_x * 1.15 - math.cos(curl_ang) * r_t * 0.26
        tip_z = cz + oz + lean_z * 1.15 - math.sin(curl_ang) * r_t * 0.26
        v_tip = bm.verts.new(g2b(tip_x, y_base + h_t, tip_z))
        v_bot = bm.verts.new(g2b(cx + ox, y_base - r_t * 0.16, cz + oz))
        for ri in range(n_rings - 1):
            for si in range(segs):
                si1 = (si + 1) % segs
                v00, u00, w00 = rings[ri][si]
                v10, u10, w10 = rings[ri][si1]
                v11, u11, w11 = rings[ri + 1][si1]
                v01, u01, w01 = rings[ri + 1][si]
                f = bm.faces.new((v00, v10, v11, v01))
                f.smooth = True
                for lp, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                    lp[uv_l].uv = uv
        for si in range(segs):
            si1 = (si + 1) % segs
            v0, u0, w0 = rings[-1][si]
            v1, u1, w1 = rings[-1][si1]
            ft = bm.faces.new((v0, v1, v_tip))
            ft.smooth = True
            for lp, uv in zip(ft.loops, [(u0, w0), (u1, w1), ((u0 + u1) * 0.5, 1.0)]):
                lp[uv_l].uv = uv
            fb0, ub0, wb0 = rings[0][si]
            fb1, ub1, wb1 = rings[0][si1]
            fbot = bm.faces.new((fb1, fb0, v_bot))
            fbot.smooth = True
            for lp, uv in zip(fbot.loops, [(ub1, wb1), (ub0, wb0), (0.5, 0.0)]):
                lp[uv_l].uv = uv


flame_mat = bpy.data.materials['flame']
setup_flame_material(flame_mat)
for old_fl_n in ('architecture__flame', 'brazier-flames__flame'):
    obj = bpy.data.objects.get(old_fl_n)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

bm_fl = bmesh.new()
# 2 Ceremonial Bronze Braziers flanking the presiding seat (lush sculpted 7-tongue flames + ember beds!)
add_sculpted_flame_cluster(bm_fl, -2.14, 2.30, -7.20, height=0.58, radius=0.125, tongues=7, seed=101, ember_bed=True)
add_sculpted_flame_cluster(bm_fl,  2.17, 2.30, -7.20, height=0.58, radius=0.125, tongues=7, seed=107, ember_bed=True)
# 4 Shifted Side-Gallery Hanging Lanterns (X = +/-4.92, Y = 1.74, Z = -3.95 / +1.95)
for idx, (lx, lz) in enumerate([(-4.92, -3.95), (-4.92, 1.95), (4.92, -3.95), (4.92, 1.95)]):
    add_sculpted_flame_cluster(bm_fl, lx, 1.74, lz, height=0.25, radius=0.048, tongues=5, seed=200 + idx)

bmesh.ops.recalc_face_normals(bm_fl, faces=bm_fl.faces)
me_fl = bpy.data.meshes.new('brazier-flames__flame')
bm_fl.to_mesh(me_fl)
bm_fl.free()
me_fl.materials.append(flame_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('brazier-flames__flame', me_fl))


# ==============================================================================
# STEP 6: REPLACE THIN FLAT PALM STRIPS WITH LUSH ARCHING PINNATE DATE PALMS!
# ==============================================================================
leaf_mat = bpy.data.materials['leaf']
for rem_p in ('palms__leaf', 'palms__moss', 'palms__earthen-brick'):
    obj = bpy.data.objects.get(rem_p)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

bm_ptrunk = bmesh.new()
bm_pleaf = bmesh.new()


def add_date_palm(bm_trunk, bm_frond, bx, by, bz, height=3.2, lean_x=0.25, lean_z=0.15, scale=0.85, detail='high', seed=1):
    rng = random.Random(seed)
    uv_l = bm_frond.loops.layers.uv.verify()

    t_segs, t_rings = 7, 9
    rings = []
    top_pos = (bx, by + height, bz)
    for ri in range(t_rings + 1):
        t = ri / float(t_rings)
        cx = bx + lean_x * (t ** 1.6)
        cz = bz + lean_z * (t ** 1.6)
        cy = by + t * height
        if ri == t_rings:
            top_pos = (cx, cy, cz)
        flare = 0.12 * ((1.0 - min(1.0, t * 4.5)) ** 2)
        crown_swell = 0.07 * (max(0.0, (t - 0.85) / 0.15) ** 1.4)
        rad = (0.21 * (1.0 - 0.25 * t) + flare + crown_swell) * scale
        ring = []
        for si in range(t_segs):
            a = 2.0 * math.pi * si / t_segs
            ring.append(bm_trunk.verts.new(g2b(cx + math.cos(a) * rad, cy, cz + math.sin(a) * rad)))
        rings.append(ring)
    for ri in range(t_rings):
        for si in range(t_segs):
            si1 = (si + 1) % t_segs
            f = bm_trunk.faces.new((rings[ri][si], rings[ri][si1], rings[ri + 1][si1], rings[ri + 1][si]))
            f.smooth = True
    c_top = bm_trunk.verts.new(g2b(top_pos[0], top_pos[1] + 0.10 * scale, top_pos[2]))
    for si in range(t_segs):
        bm_trunk.faces.new((rings[-1][si], rings[-1][(si + 1) % t_segs], c_top))

    tx, ty, tz = top_pos
    if detail == 'high':
        tiers = [
            (4, 1.85 * scale, 1.25 * scale, 0.30 * scale,  0.07 * scale, 0.2),
            (6, 2.45 * scale, 0.95 * scale, 0.88 * scale,  0.00 * scale, 0.65),
            (5, 2.25 * scale, 0.48 * scale, 1.35 * scale, -0.09 * scale, 1.15),
        ]
        n_st = 11
    else:
        tiers = [
            (4, 1.95 * scale, 1.10 * scale, 0.45 * scale,  0.04 * scale, 0.3),
            (5, 2.35 * scale, 0.65 * scale, 1.15 * scale, -0.06 * scale, 0.9),
        ]
        n_st = 8

    for count, f_len, rise_h, droop_h, y_off, ph in tiers:
        for fi in range(count):
            az = ph + 2.0 * math.pi * fi / count + rng.uniform(-0.20, 0.20)
            fl = f_len * rng.uniform(0.90, 1.10)
            rh = rise_h * rng.uniform(0.88, 1.12)
            dh = droop_h * rng.uniform(0.88, 1.14)
            ca, sa = math.cos(az), math.sin(az)
            px, pz = -sa, ca

            spine = []
            for k in range(n_st + 1):
                s = k / float(n_st)
                r_dist = s * fl
                y_cur = ty + y_off + rh * math.sin(s * math.pi * 0.72) - dh * (s ** 2.15)
                spine.append((tx + ca * r_dist, y_cur, tz + sa * r_dist))

            for k in range(n_st):
                s0, s1 = k / float(n_st), (k + 1) / float(n_st)
                w0 = 0.048 * scale * (1.0 - 0.72 * s0)
                w1 = 0.048 * scale * (1.0 - 0.72 * s1)
                p0, p1 = spine[k], spine[k + 1]
                v_l0 = bm_frond.verts.new(g2b(p0[0] - px * w0, p0[1], p0[2] - pz * w0))
                v_r0 = bm_frond.verts.new(g2b(p0[0] + px * w0, p0[1], p0[2] + pz * w0))
                v_l1 = bm_frond.verts.new(g2b(p1[0] - px * w1, p1[1], p1[2] - pz * w1))
                v_r1 = bm_frond.verts.new(g2b(p1[0] + px * w1, p1[1], p1[2] + pz * w1))
                f_sp = bm_frond.faces.new((v_l0, v_r0, v_r1, v_l1))
                f_sp.smooth = True
                for lp, uv in zip(f_sp.loops, [(s0, 0.45), (s0, 0.55), (s1, 0.55), (s1, 0.45)]):
                    lp[uv_l].uv = uv

            for k in range(1, n_st + 1):
                s = k / float(n_st)
                env = math.sin(max(0.14, min(0.95, s)) * math.pi) ** 0.55
                lf_len = (0.72 * scale) * env * rng.uniform(0.92, 1.08)
                lf_w = (0.165 * scale) * (0.68 + 0.32 * env)
                p_base = spine[k]
                p_prev = spine[k - 1]
                tdx, tdy, tdz = p_base[0] - p_prev[0], p_base[1] - p_prev[1], p_base[2] - p_prev[2]
                tlen = math.sqrt(tdx * tdx + tdy * tdy + tdz * tdz) + 1e-6
                tdx, tdy, tdz = tdx / tlen, tdy / tlen, tdz / tlen

                for side in (-1, 1):
                    fwd = 0.46 + 0.34 * s
                    out = 0.88 * side
                    dir_x = tdx * fwd + px * out
                    dir_z = tdz * fwd + pz * out
                    d_len = math.sqrt(dir_x * dir_x + dir_z * dir_z) + 1e-6
                    dir_x /= d_len
                    dir_z /= d_len

                    mid_x = p_base[0] + dir_x * (lf_len * 0.52)
                    mid_y = p_base[1] + lf_len * (0.15 - 0.18 * s)
                    mid_z = p_base[2] + dir_z * (lf_len * 0.52)

                    tip_x = p_base[0] + dir_x * lf_len
                    tip_y = p_base[1] - lf_len * (0.26 + 0.30 * s)
                    tip_z = p_base[2] + dir_z * lf_len

                    wx, wz = tdx * lf_w * 0.5, tdz * lf_w * 0.5
                    vb0 = bm_frond.verts.new(g2b(p_base[0] - wx * 0.72, p_base[1], p_base[2] - wz * 0.72))
                    vb1 = bm_frond.verts.new(g2b(p_base[0] + wx * 0.72, p_base[1], p_base[2] + wz * 0.72))
                    vm0 = bm_frond.verts.new(g2b(mid_x - wx, mid_y + 0.028 * scale, mid_z - wz))
                    vm1 = bm_frond.verts.new(g2b(mid_x + wx, mid_y + 0.028 * scale, mid_z + wz))
                    vt  = bm_frond.verts.new(g2b(tip_x, tip_y, tip_z))

                    f1 = bm_frond.faces.new((vb0, vb1, vm1, vm0))
                    f1.smooth = True
                    for lp, uv in zip(f1.loops, [(0.05, 0.15), (0.05, 0.85), (0.55, 0.90), (0.55, 0.10)]):
                        lp[uv_l].uv = uv
                    f2 = bm_frond.faces.new((vm0, vm1, vt))
                    f2.smooth = True
                    for lp, uv in zip(f2.loops, [(0.55, 0.10), (0.55, 0.90), (0.98, 0.50)]):
                        lp[uv_l].uv = uv


SUN_PALMS = [
    (14.12, -0.55, -13.98, 2.75, -0.35,  0.22, 0.82, 'high', 301),
    (14.67, -0.54, -16.68, 3.35, -0.28, -0.18, 0.88, 'high', 302),
    (15.22, -0.53, -19.38, 3.95,  0.30,  0.20, 0.92, 'high', 303),
    (14.12, -0.55, -22.08, 2.85, -0.25,  0.15, 0.84, 'high', 304),
    (14.67, -0.54, -24.78, 3.45,  0.22, -0.20, 0.88, 'high', 305),
    (15.22, -0.53, -27.48, 3.90, -0.30,  0.18, 0.92, 'low',  306),
    (14.12, -0.55, -30.18, 2.85,  0.25, -0.16, 0.82, 'low',  307),
    (14.67, -0.54, -32.88, 3.40, -0.24,  0.20, 0.86, 'low',  308),
    (15.22, -0.53, -35.58, 3.85,  0.28, -0.18, 0.90, 'low',  309),
    (14.12, -0.55, -38.28, 2.90, -0.20,  0.15, 0.82, 'low',  310),
    (14.67, -0.54, -40.98, 3.35,  0.24, -0.22, 0.86, 'low',  311),
]
for bx, by, bz, ht, lx, lz, sc, det, sd in SUN_PALMS:
    add_date_palm(bm_ptrunk, bm_pleaf, bx, by, bz, height=ht, lean_x=lx, lean_z=lz, scale=sc, detail=det, seed=sd)

bmesh.ops.recalc_face_normals(bm_ptrunk, faces=bm_ptrunk.faces)
assign_box_uv(bm_ptrunk, scale=0.65)
me_pt = bpy.data.meshes.new('palms__earthen-brick')
bm_ptrunk.to_mesh(me_pt)
bm_ptrunk.free()
init_vertex_color_like(me_pt, 'presiding-dais__earthen-brick', (0.72, 0.62, 0.50, 1.0))
me_pt.materials.append(earthen_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('palms__earthen-brick', me_pt))

bmesh.ops.recalc_face_normals(bm_pleaf, faces=bm_pleaf.faces)
me_pl = bpy.data.meshes.new('palms__leaf')
bm_pleaf.to_mesh(me_pl)
bm_pleaf.free()
me_pl.materials.append(leaf_mat)
leaf_mat.use_backface_culling = False
bpy.context.collection.objects.link(bpy.data.objects.new('palms__leaf', me_pl))


# ==============================================================================
# STEP 7: Merge ALL meshes strictly by material + macro variation to brown brick!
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

print(f'Merging {sum(len(v) for v in by_mat.values())} mesh objects into {len(by_mat)} material-merged meshes...')
for mname, objs in sorted(by_mat.items()):
    prefix = 'court' if mname in ('ritual-stone', 'basalt') else ('water' if mname == 'water' else 'sun-court')
    target_name = f'{prefix}__{mname}'
    if len(objs) == 1:
        objs[0].name = target_name
        objs[0].data.name = target_name
    else:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = target_name
        objs[0].data.name = target_name

eb = bpy.data.objects.get('sun-court__earthen-brick')
if eb:
    apply_brick_macro_variation(eb)

bpy.ops.outliner.orphans_purge(do_recursive=True)

rs = bpy.data.objects['court__ritual-stone']
floor_pts = [b2g(v.co) for v in rs.data.vertices if -4.4 < b2g(v.co)[2] < 4.4]
print(f'Verified 7x8 floor bounds: X=[{min(p[0] for p in floor_pts):.3f}, {max(p[0] for p in floor_pts):.3f}] Y=[{min(p[1] for p in floor_pts):.3f}, {max(p[1] for p in floor_pts):.3f}] Z=[{min(p[2] for p in floor_pts):.3f}, {max(p[2] for p in floor_pts):.3f}]')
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
