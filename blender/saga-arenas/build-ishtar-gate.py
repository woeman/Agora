#!/usr/bin/env python3
"""
Build polished Ishtar Gate intermediate GLB from 05-ishtar-gate-v01.glb:
- Preserves exact 7x8 battle floor bounds, all 6 raised glazed-brick animal reliefs (Mušḫuššu
  dragons & Aurochs bulls), moved warm-stone winged lamassu statues, deepened monumental gate
  (~5.83m deep) with recessed central arch & barrel-vault ribs, and clean stepped battlements.
- Upgrades battle floor to pale worn desert limestone/sandstone with faint inlaid 7x8 square
  lines and warm mortar seams (so dark red & black champions stand out clearly on a phone).
- Replaces floating front plank steps & protruding black basalt slab with solid, worn, grounded
  monumental stone steps & cheek-walls meeting windblown desert sand seamlessly.
- Adds the Processional Way behind the arch: limestone boulevard flanked by glazed cobalt-blue
  brick crenellated walls & lapis-gold friezes leading to a hazy Babylonian city & Etemenanki
  ziggurat beyond.
- Replaces flat white triangle flames with sculpted volumetric multi-tongue warm flames, replaces
  thin flat palm strips with lush arching pinnate date-palm crowns, and removes floating blocks.
- Merges strictly 1 mesh per material.

Usage:
  blender --background --python blender/saga-arenas/build-ishtar-gate.py -- <src.glb> <mid.glb> [art_dir]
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
        raise SystemExit('Usage: blender --background --python build-ishtar-gate.py -- <src.glb> <mid.glb> [art_dir]')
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


def assign_brick_uv(bm, scale_u=0.40, scale_v=0.40):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            gx, gy, gz = b2g(loop.vert.co)
            if az >= ax and az >= ay:
                u, v = gx * scale_u, gz * scale_u
            elif ax >= ay:
                u, v = gz * scale_u, gy * scale_v
            else:
                u, v = gx * scale_u, gy * scale_v
            loop[uv_layer].uv = (u, v)


def finalize_hard_surface(bm, sharp_angle=0.35, scale_u=0.40, scale_v=0.40):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > sharp_angle]
    if sharp:
        bmesh.ops.split_edges(bm, edges=sharp)
    bm.normal_update()
    for f in bm.faces:
        f.smooth = False
    assign_brick_uv(bm, scale_u=scale_u, scale_v=scale_v)


def init_vertex_color_like(me, ref_obj_name='gate-towers__cobalt-brick', col=(1.0, 1.0, 1.0, 1.0)):
    ref = bpy.data.objects.get(ref_obj_name)
    if not ref or not ref.data.color_attributes:
        return
    src_ca = ref.data.color_attributes[0]
    ca = me.color_attributes.new(name=src_ca.name, type=src_ca.data_type, domain=src_ca.domain)
    for item in ca.data:
        item.color = col


# ==============================================================================
# STEP 1: Keep approved gate layout — moved statues + lamps, deep gate, battlements
# ==============================================================================
STATUE_DX = 1.45
STATUE_DZ = 1.45
for oname in (
    'guardians__guardian-stone',
    'guardian-plinths__basalt',
    'guardian-plinths__lapis',
    'guardian-plinths__sandstone',
    'guardian-plinths__aged-gold',
):
    for sign in (-1, 1):
        shift_verts_where(oname, lambda gx, gy, gz, s=sign: s * gx > 0, (sign * STATUE_DX, 0.0, STATUE_DZ))

for sign in (-1, 1):
    shift_verts_where(
        'architecture__aged-gold',
        lambda gx, gy, gz, s=sign: (4.3 < s * gx < 6.1) and (0.42 < gy < 0.78) and (-5.65 < gz < -5.35),
        (sign * STATUE_DX, 0.0, STATUE_DZ)
    )

LAMP_DX = 0.95
LAMP_DZ = 0.40
for oname in ('architecture__lamp-glass', 'architecture__flame'):
    for sign in (-1, 1):
        shift_verts_where(oname, lambda gx, gy, gz, s=sign: s * gx > 0, (sign * LAMP_DX, 0.0, LAMP_DZ))
for sign in (-1, 1):
    shift_verts_where(
        'architecture__aged-gold',
        lambda gx, gy, gz, s=sign: (5.50 < s * gx < 6.48) and (1.65 < gy < 2.78) and (-8.05 < gz < -7.20),
        (sign * LAMP_DX, 0.0, LAMP_DZ)
    )

NEW_REAR_Z = -14.40
for oname in (
    'gate-towers__cobalt-brick',
    'gate-plinth__sandstone',
    'gate-foundation__earthen-brick',
    'gate-vault__cobalt-brick',
    'gate-continuous-lining__cobalt-brick',
    'gate-spandrel__cobalt-brick',
    'gate-jambs__cobalt-brick',
    'gate-threshold__earthen-brick',
    'gate-threshold__sandstone',
):
    obj = bpy.data.objects.get(oname)
    if not obj:
        continue
    for v in obj.data.vertices:
        gx, gy, gz = b2g(v.co)
        if gz < -10.5:
            gz += (NEW_REAR_Z - (-11.43))
            v.co = g2b(gx, gy, gz)
    obj.data.update()

RECESS_DZ = -0.32
for oname in (
    'gate-spandrel__cobalt-brick', 'gate-central-frieze__lapis',
    'gate-central-frieze__aged-gold', 'gate-arch-trim__aged-gold', 'gate-jambs__aged-gold',
):
    shift_verts_where(oname, lambda gx, gy, gz: gz > -10.0, (0.0, 0.0, RECESS_DZ))
for oname in ('gate-vault__cobalt-brick', 'gate-continuous-lining__cobalt-brick', 'gate-jambs__cobalt-brick'):
    shift_verts_where(oname, lambda gx, gy, gz: gz > -9.2, (0.0, 0.0, RECESS_DZ))
shift_verts_where(
    'architecture__aged-gold',
    lambda gx, gy, gz: (abs(gx) < 2.75) and (5.6 < gy < 9.05) and (-8.52 < gz < -8.35),
    (0.0, 0.0, RECESS_DZ)
)

cobalt_mat = bpy.data.materials['cobalt-brick']
sandstone_mat = bpy.data.materials['sandstone']
earthen_mat = bpy.data.materials['earthen-brick']
lapis_mat = bpy.data.materials['lapis']
gold_mat = bpy.data.materials['aged-gold']
sand_mat = bpy.data.materials['sand']


def add_vault_rib(bm, z0, z1, r_in=2.30, r_out=2.66, y_spring=5.20, segs=24):
    ring_f_in, ring_f_out, ring_b_in, ring_b_out = [], [], [], []
    for i in range(segs + 1):
        a = math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        ring_f_in.append(bm.verts.new(g2b(-ca * r_in, y_spring + sa * r_in, z1)))
        ring_f_out.append(bm.verts.new(g2b(-ca * r_out, y_spring + sa * r_out, z1)))
        ring_b_in.append(bm.verts.new(g2b(-ca * r_in, y_spring + sa * r_in, z0)))
        ring_b_out.append(bm.verts.new(g2b(-ca * r_out, y_spring + sa * r_out, z0)))
    for i in range(segs):
        bm.faces.new((ring_f_in[i], ring_f_out[i], ring_f_out[i + 1], ring_f_in[i + 1]))
        bm.faces.new((ring_b_in[i + 1], ring_b_out[i + 1], ring_b_out[i], ring_b_in[i]))
        bm.faces.new((ring_b_in[i], ring_f_in[i], ring_f_in[i + 1], ring_b_in[i + 1]))
        bm.faces.new((ring_f_out[i], ring_b_out[i], ring_b_out[i + 1], ring_f_out[i + 1]))
    for sign in (-1, 1):
        x_in, x_out = sign * r_in, sign * r_out
        add_bevelled_box(bm, min(x_in, x_out), max(x_in, x_out), 1.28, y_spring + 0.04, z0, z1, bevel=0.02)


bm_ribs = bmesh.new()
add_vault_rib(bm_ribs, -11.15, -10.55, r_in=2.26, r_out=2.66, y_spring=5.20, segs=24)
add_vault_rib(bm_ribs, -13.05, -12.45, r_in=2.26, r_out=2.66, y_spring=5.20, segs=24)
finalize_hard_surface(bm_ribs, sharp_angle=0.55, scale_u=0.40, scale_v=0.42)
me_ribs = bpy.data.meshes.new('gate-vault-ribs__cobalt-brick')
bm_ribs.to_mesh(me_ribs)
bm_ribs.free()
init_vertex_color_like(me_ribs, 'gate-towers__cobalt-brick', (0.88, 0.89, 0.92, 1.0))
me_ribs.materials.append(cobalt_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('gate-vault-ribs__cobalt-brick', me_ribs))

src_trim = bpy.data.objects.get('gate-arch-trim__aged-gold')
if src_trim:
    me_rt = src_trim.data.copy()
    dz_rear = -14.32 - (-8.83)
    for v in me_rt.vertices:
        v.co += g2b(0.0, 0.0, dz_rear)
    me_rt.update()
    bpy.context.collection.objects.link(bpy.data.objects.new('gate-rear-arch-trim__aged-gold', me_rt))

old_bat = bpy.data.objects.get('gate-battlements__cobalt-brick')
if old_bat:
    bpy.data.objects.remove(old_bat, do_unlink=True)

bm_bat = bmesh.new()


def add_stepped_merlon(bm, cx, y_base, z0, z1, width=0.88, h_low=0.42, h_hi=0.30):
    add_bevelled_box(bm, cx - width / 2, cx + width / 2, y_base - 0.02, y_base + h_low, z0, z1, bevel=0.022)
    w2 = width * 0.56
    add_bevelled_box(bm, cx - w2 / 2, cx + w2 / 2, y_base + h_low, y_base + h_low + h_hi, z0 + 0.015, z1 - 0.015, bevel=0.018)


for cx in (-5.80, -4.45, -3.10, 3.10, 4.45, 5.80):
    add_stepped_merlon(bm_bat, cx, 9.75, -9.35, -8.57, width=0.86, h_low=0.42, h_hi=0.30)

for cz in (-10.35, -11.75, -13.15):
    for sx in (-6.14, 6.14):
        add_bevelled_box(bm_bat, sx - 0.36, sx + 0.36, 9.73, 10.17, cz - 0.42, cz + 0.42, bevel=0.022)
        add_bevelled_box(bm_bat, sx - 0.34, sx + 0.34, 10.17, 10.47, cz - 0.24, cz + 0.24, bevel=0.018)

for cx in (-1.50, 0.00, 1.50):
    add_stepped_merlon(bm_bat, cx, 9.32, -9.62, -8.89, width=0.86, h_low=0.38, h_hi=0.26)

finalize_hard_surface(bm_bat, sharp_angle=0.35, scale_u=0.40, scale_v=0.42)
me_bat = bpy.data.meshes.new('gate-battlements__cobalt-brick')
bm_bat.to_mesh(me_bat)
bm_bat.free()
init_vertex_color_like(me_bat, 'gate-towers__cobalt-brick', (1.0, 1.0, 1.0, 1.0))
me_bat.materials.append(cobalt_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('gate-battlements__cobalt-brick', me_bat))


# ==============================================================================
# STEP 2: KEEP ALL 6 RAISED GLAZED-BRICK ANIMAL RELIEFS (Mušḫuššu & Aurochs)
# ==============================================================================
for old_anim in (
    'aurochs-reliefs__aged-gold', 'aurochs-reliefs__basalt', 'aurochs-reliefs__sandstone',
    'mushhushshu-reliefs__aged-gold', 'mushhushshu-reliefs__basalt', 'mushhushshu-reliefs__sandstone',
):
    obj = bpy.data.objects.get(old_anim)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

gr_mat = bpy.data.materials.new('gate-relief')
gr_mat.use_nodes = True
nt = gr_mat.node_tree
nt.nodes.clear()
out_n = nt.nodes.new('ShaderNodeOutputMaterial')
bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
nt.links.new(bsdf.outputs['BSDF'], out_n.inputs['Surface'])

t_alb = load_tex(nt, 'ishtar_relief_albedo.png', 'sRGB')
t_nrm = load_tex(nt, 'ishtar_relief_normal.png', 'Non-Color')
t_orm = load_tex(nt, 'ishtar_relief_orm.png', 'Non-Color')
nt.links.new(t_alb.outputs['Color'], bsdf.inputs['Base Color'])
nrm_m = nt.nodes.new('ShaderNodeNormalMap')
nrm_m.inputs['Strength'].default_value = 1.35
nt.links.new(t_nrm.outputs['Color'], nrm_m.inputs['Color'])
nt.links.new(nrm_m.outputs['Normal'], bsdf.inputs['Normal'])
sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])

dragon_h = np.load(os.path.join(ART_DIR, 'dragon_height.npy'))
bull_h = np.load(os.path.join(ART_DIR, 'bull_height.npy'))


def add_raised_brick_relief_panel(bm, x0, x1, y0, y1, z_wall, height_arr, v_atlas_bot, v_atlas_top,
                                  mirror_u=False, relief_depth=0.088, nx=34, ny=18):
    uv_l = bm.loops.layers.uv.verify()
    hh, hw = height_arr.shape
    grid = []
    for iy in range(ny + 1):
        ty = iy / float(ny)
        y_val = y0 + ty * (y1 - y0)
        v_uv = v_atlas_bot + ty * (v_atlas_top - v_atlas_bot)
        row_h = int(np.clip((1.0 - ty) * (hh - 1), 0, hh - 1))
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            x_val = x0 + tx * (x1 - x0)
            u_tex = (1.0 - tx) if mirror_u else tx
            col_h = int(np.clip(u_tex * (hw - 1), 0, hw - 1))
            edge = min(1.0, min(tx, 1.0 - tx) / 0.04, min(ty, 1.0 - ty) / 0.05)
            h_val = float(height_arr[row_h, col_h]) * edge
            z_pos = z_wall + 0.008 + h_val * relief_depth
            v = bm.verts.new(g2b(x_val, y_val, z_pos))
            row.append((v, u_tex, v_uv))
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


bm_gr = bmesh.new()
Z_TOWER_FRONT = -8.568
for side_x0, side_x1, mir in [(-6.38, -2.52, False), (2.52, 6.38, True)]:
    add_raised_brick_relief_panel(bm_gr, side_x0, side_x1, 2.64, 4.55, Z_TOWER_FRONT, dragon_h, 0.504, 0.996, mirror_u=mir, relief_depth=0.092)
    add_raised_brick_relief_panel(bm_gr, side_x0, side_x1, 4.97, 7.01, Z_TOWER_FRONT, bull_h,   0.004, 0.496, mirror_u=mir, relief_depth=0.092)
    add_raised_brick_relief_panel(bm_gr, side_x0, side_x1, 7.43, 9.09, Z_TOWER_FRONT, dragon_h, 0.504, 0.996, mirror_u=mir, relief_depth=0.088)

bm_gr.normal_update()
bad_gr = [f for f in bm_gr.faces if b2g(f.normal)[2] < 0]
if bad_gr:
    bmesh.ops.reverse_faces(bm_gr, faces=bad_gr)
bm_gr.normal_update()
me_gr = bpy.data.meshes.new('gate-reliefs__gate-relief')
bm_gr.to_mesh(me_gr)
bm_gr.free()
me_gr.materials.append(gr_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('gate-reliefs__gate-relief', me_gr))


# ==============================================================================
# STEP 3: PALE WORN LIMESTONE 7x8 BATTLE FLOOR WITH FAINT INLAID SQUARE LINES
# ==============================================================================
# Map court__ritual-stone cleanly to exact board UV [0,1]x[0,1] (X=[-3.5,3.5], Z=[-4.238,4.238])
# and fill the narrow recessed tile seams with warm dusty limestone mortar (no harsh black slits!).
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

# Warm sandstone mortar bed tucked strictly beneath the 4cm tile seams (Y=-0.015) so black basalt doesn't poke through!
bm_bed = bmesh.new()
v0 = bm_bed.verts.new(g2b(-3.49, -0.014, -4.23))
v1 = bm_bed.verts.new(g2b( 3.49, -0.014, -4.23))
v2 = bm_bed.verts.new(g2b( 3.49, -0.014,  4.23))
v3 = bm_bed.verts.new(g2b(-3.49, -0.014,  4.23))
f_bed = bm_bed.faces.new((v0, v3, v2, v1))
if b2g(f_bed.normal)[1] < 0:
    bmesh.ops.reverse_faces(bm_bed, faces=[f_bed])
assign_brick_uv(bm_bed, scale_u=0.28, scale_v=0.28)
me_bed = bpy.data.meshes.new('court-mortar-bed__sandstone')
bm_bed.to_mesh(me_bed)
bm_bed.free()
init_vertex_color_like(me_bed, 'court__sandstone', (0.92, 0.89, 0.84, 1.0))
me_bed.materials.append(sandstone_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('court-mortar-bed__sandstone', me_bed))


# ==============================================================================
# STEP 4: PROPER WORN STONE FRONT STEPS MEETING THE GROUND (NO LOOSE PLANKS / BLACK SLAB!)
# ==============================================================================
# Remove floating dark plank ledge & loose front approach steps
for rem_n in ('front-approach__sandstone', 'reserve-ledge__ritual-stone', 'distant-ruins__earthen-brick'):
    obj = bpy.data.objects.get(rem_n)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

# Pull exposed black foundation__basalt back neatly inside the court footprint so NO black slab shows in front!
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


def add_worn_step_block(bm, x0, x1, y0, y1, z0, z1, bevel=0.045, wear_dip=0.016, seed=1):
    """Build a solid grounded bevelled stone block with subtle organic hand-worn tread curvature."""
    cx, cy, cz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
    sx, sy, sz = (x1 - x0), (y1 - y0), (z1 - z0)
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res['verts']
    for v in verts:
        v.co = mathutils.Vector((cx + v.co.x * sx, -cz + v.co.y * sz, cy + v.co.z * sy))
    edges = list({e for v in verts for e in v.link_edges})
    # Subdivide long horizontal edges so worn center dip & stone irregularity read naturally
    long_e = [e for e in edges if e.calc_length() > 1.0]
    if long_e:
        bmesh.ops.subdivide_edges(bm, edges=long_e, cuts=4, use_grid_fill=True)
    # Re-gather sharp edges on the newly created block
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    all_verts = list(bm.verts)
    for v in all_verts:
        gx, gy, gz = b2g(v.co)
        if x0 - 0.02 <= gx <= x1 + 0.02 and y0 - 0.02 <= gy <= y1 + 0.02 and z0 - 0.02 <= gz <= z1 + 0.02:
            if gy > y1 - 0.06:
                # Subtle worn dip in center of stair tread + organic stone wobble
                nx_n = (gx - cx) / max(0.5, sx * 0.5)
                dip = wear_dip * max(0.0, 1.0 - nx_n * nx_n)
                wob = 0.008 * math.sin(gx * 2.1 + seed) * math.cos(gz * 3.1 - seed)
                v.co = g2b(gx, gy - dip + wob, gz)


bm_steps = bmesh.new()
# Re-project clean limestone slab UVs on gate-threshold__sandstone so it matches the Processional Way!
gt_st = bpy.data.objects.get('gate-threshold__sandstone')
if gt_st:
    bm_gt = bmesh.new()
    bm_gt.from_mesh(gt_st.data)
    assign_brick_uv(bm_gt, scale_u=0.28, scale_v=0.28)
    bm_gt.to_mesh(gt_st.data)
    bm_gt.free()
    gt_st.data.update()

# 1. Broad solid front stone terrace landing buttressing the court front curb (Z=4.54..5.52, full solid skirt down to Y=-1.55)
add_bevelled_box(bm_steps, -4.45, 4.45, -1.55, -0.075, 4.52, 5.52, bevel=0.045, segs=1)
# Subtle flanking masonry shoulder walls meeting outer-paving__sandstone cleanly
for sgn in (-1, 1):
    x_in, x_out = (4.40, 6.75) if sgn > 0 else (-6.75, -4.40)
    add_bevelled_box(bm_steps, x_in, x_out, -1.55, -0.14, 4.55, 6.08, bevel=0.05, segs=1)

# 2. Five broad solid grounded worn limestone steps descending smoothly from terrace (Y=-0.075, Z=5.52) to sand (Y=-1.55, Z=7.95)!
step_specs = [
    (3.15, -0.10, -0.24, 5.48, 5.98),
    (3.25, -0.24, -0.40, 5.94, 6.46),
    (3.38, -0.40, -0.57, 6.42, 6.96),
    (3.52, -0.57, -0.75, 6.92, 7.48),
    (3.68, -0.75, -0.94, 7.44, 8.02),
]
for idx, (hw, y_top, y_bot, z0, z1) in enumerate(step_specs):
    add_bevelled_box(bm_steps, -hw, hw, -1.58, y_top, z0, z1, bevel=0.036, segs=1)

# 3. Solid stepped flanking stone cheek-walls (parapets) framing both sides of the monumental steps!
for sgn in (-1, 1):
    x_a, x_b = (3.12, 3.88) if sgn > 0 else (-3.88, -3.12)
    add_bevelled_box(bm_steps, x_a, x_b, -1.58, 0.04, 5.45, 6.45, bevel=0.045, segs=1)
    x_a2, x_b2 = (3.24, 3.96) if sgn > 0 else (-3.96, -3.24)
    add_bevelled_box(bm_steps, x_a2, x_b2, -1.58, -0.24, 6.40, 7.35, bevel=0.045, segs=1)
    x_a3, x_b3 = (3.40, 4.08) if sgn > 0 else (-4.08, -3.40)
    add_bevelled_box(bm_steps, x_a3, x_b3, -1.58, -0.52, 7.30, 8.15, bevel=0.045, segs=1)

# Apply subtle organic hand-worn sandstone ripple on top faces of the steps
bmesh.ops.recalc_face_normals(bm_steps, faces=bm_steps.faces)
for v in bm_steps.verts:
    gx, gy, gz = b2g(v.co)
    if gy > -1.0 and 5.45 < gz < 8.10:
        wob = 0.010 * math.sin(gx * 2.3 + gz * 1.9) * math.cos(gx * 0.9 - gz * 2.7)
        # Gentle foot-traffic wear toward center X=0
        foot_wear = 0.014 * math.exp(-(gx / 1.8) ** 2) if abs(gx) < 3.1 else 0.0
        v.co = g2b(gx, gy + wob - foot_wear, gz)

finalize_hard_surface(bm_steps, sharp_angle=0.52, scale_u=0.32, scale_v=0.32)
me_steps = bpy.data.meshes.new('front-approach__sandstone')
bm_steps.to_mesh(me_steps)
bm_steps.free()
init_vertex_color_like(me_steps, 'court__sandstone', (0.98, 0.96, 0.92, 1.0))
me_steps.materials.append(sandstone_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('front-approach__sandstone', me_steps))

# 4. Sweeping windblown front sand apron burying the bottom step & cheek-walls smoothly into the desert!
bm_fsand = bmesh.new()
nx_s, nz_s = 28, 16
s_grid = []
for iz in range(nz_s + 1):
    tz = iz / float(nz_s)
    gz = 5.40 + tz * 9.60  # Z from 5.40 to 15.00
    row = []
    for ix in range(nx_s + 1):
        tx = ix / float(nx_s)
        gx = -10.5 + tx * 21.0  # X from -10.5 to +10.5
        # Smooth sand bed meeting bottom step at Y=-0.76 around Z=7.95, banking softly up along flanking walls,
        # and descending smoothly down into distant-dunes__sand (Y=-1.30) toward Z=15!
        center_dip = -0.18 * math.exp(-(gx / 4.2) ** 2)
        side_bank = 0.28 * (1.0 - math.exp(-((max(0.0, abs(gx) - 3.6)) / 3.0) ** 2))
        z_slope = -0.56 * min(1.0, max(0.0, (gz - 7.4) / 7.2))
        # Tuck cleanly below terrace behind Z=7.4 inside |X|<4.3 so sand never pokes through upper treads!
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
assign_brick_uv(bm_fsand, scale_u=0.14, scale_v=0.14)
me_fsand = bpy.data.meshes.new('front-sand-apron__sand')
bm_fsand.to_mesh(me_fsand)
bm_fsand.free()
init_vertex_color_like(me_fsand, 'near-sand__sand', (0.98, 0.96, 0.92, 1.0))
me_fsand.materials.append(sand_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('front-sand-apron__sand', me_fsand))


# ==============================================================================
# STEP 5: PROCESSIONAL WAY BEHIND THE ARCH (BLUE GLAZED WALLS + HAZY BABYLONIAN CITY!)
# ==============================================================================
bm_pw_blue = bmesh.new()
bm_pw_stone = bmesh.new()
bm_pw_brick = bmesh.new()
bm_pw_lapis = bmesh.new()
bm_pw_gold = bmesh.new()

# 5A. Sacred Processional Roadway running straight through the arch from Z=-14.2 to Z=-54.0!
n_road = 10
r_z0, r_z1 = -14.20, -54.00
for k in range(n_road):
    t0, t1 = k / float(n_road), (k + 1) / float(n_road)
    za = r_z0 + t0 * (r_z1 - r_z0)
    zb = r_z0 + t1 * (r_z1 - r_z0)
    ya = 1.20 * (1.0 - t0) + 0.32 * t0
    yb = 1.20 * (1.0 - t1) + 0.32 * t1
    ym = 0.5 * (ya + yb)
    add_bevelled_box(bm_pw_stone, -3.25, 3.25, -1.60, ym, zb - 0.04, za + 0.04, bevel=0.0)
    for sgn in (-1, 1):
        xc0, xc1 = (2.25, 2.85) if sgn > 0 else (-2.85, -2.25)
        add_bevelled_box(bm_pw_stone, xc0, xc1, ym - 0.04, ym + 0.14, zb - 0.02, za + 0.02, bevel=0.0)

# 5B. Flanking Glazed Cobalt-Blue Brick Processional Way Walls (tightly aligned with the arch jambs at X = +/-2.42..+/-3.75!)
# Framing the sunlit limestone avenue clearly from BOTH the 390px phone camera AND wide desktop camera!
wall_segs = [
    (-14.25, -22.5, 6.25, 1.15, 2.48),
    (-22.50, -31.5, 5.95, 0.90, 2.68),
    (-31.50, -41.0, 5.65, 0.65, 2.90),
    (-41.00, -51.0, 5.35, 0.40, 3.12),
]
for sgn in (-1, 1):
    for z_front, z_back, h_top, y_road, x_in in wall_segs:
        x_out = x_in + 1.35
        xp0, xp1 = (x_in - 0.08, x_out + 0.12) if sgn > 0 else (-(x_out + 0.12), -(x_in - 0.08))
        add_bevelled_box(bm_pw_stone, xp0, xp1, -1.65, y_road + 0.42, z_back, z_front, bevel=0.0)
        xw0, xw1 = (x_in, x_out) if sgn > 0 else (-x_out, -x_in)
        add_bevelled_box(bm_pw_blue, xw0, xw1, y_road + 0.40, h_top, z_back, z_front, bevel=0.02 if z_front > -32 else 0.0)
        xf0, xf1 = (x_in - 0.08, x_in + 0.04) if sgn > 0 else (-(x_in + 0.04), -(x_in - 0.08))
        add_bevelled_box(bm_pw_lapis, xf0, xf1, h_top - 0.88, h_top - 0.42, z_back + 0.05, z_front - 0.05, bevel=0.0)
        xg0, xg1 = (x_in - 0.10, x_in + 0.04) if sgn > 0 else (-(x_in + 0.04), -(x_in - 0.10))
        add_bevelled_box(bm_pw_gold, xg0, xg1, h_top - 0.96, h_top - 0.86, z_back + 0.04, z_front - 0.04, bevel=0.0)
        add_bevelled_box(bm_pw_gold, xg0, xg1, h_top - 0.44, h_top - 0.34, z_back + 0.04, z_front - 0.04, bevel=0.0)
        add_bevelled_box(bm_pw_gold, xg0, xg1, y_road + 1.42, y_road + 1.54, z_back + 0.04, z_front - 0.04, bevel=0.0)

    # Rhythmic projecting glazed-blue buttresses + stepped Babylonian battlements receding straight through the arch!
    for z_but in (-17.8, -23.6, -29.4, -35.2, -41.0, -46.8):
        t_z = (z_but - (-14.25)) / (-51.0 - (-14.25))
        h_top = 6.25 * (1.0 - t_z) + 5.35 * t_z
        x_in = 2.48 + t_z * 0.64
        xb0, xb1 = (x_in - 0.24, x_in + 1.55) if sgn > 0 else (-(x_in + 1.55), -(x_in - 0.24))
        add_bevelled_box(bm_pw_blue, xb0, xb1, -1.65, h_top + 0.34, z_but - 0.62, z_but + 0.62, bevel=0.0)
        xm0, xm1 = (x_in - 0.08, x_in + 1.38) if sgn > 0 else (-(x_in + 1.38), -(x_in - 0.08))
        add_bevelled_box(bm_pw_blue, xm0, xm1, h_top + 0.32, h_top + 0.72, z_but - 0.46, z_but + 0.46, bevel=0.0)
        add_bevelled_box(bm_pw_blue, xm0 + 0.06, xm1 - 0.06, h_top + 0.72, h_top + 1.00, z_but - 0.26, z_but + 0.26, bevel=0.0)

    for z_m in (-15.8, -20.7, -26.5, -32.3, -38.1, -43.9, -49.2):
        t_z = (z_m - (-14.25)) / (-51.0 - (-14.25))
        h_top = 6.25 * (1.0 - t_z) + 5.35 * t_z
        x_in = 2.48 + t_z * 0.64
        xm0, xm1 = (x_in + 0.08, x_in + 1.24) if sgn > 0 else (-(x_in + 1.24), -(x_in + 0.08))
        add_bevelled_box(bm_pw_blue, xm0, xm1, h_top - 0.02, h_top + 0.36, z_m - 0.40, z_m + 0.40, bevel=0.0)
        add_bevelled_box(bm_pw_blue, xm0 + 0.04, xm1 - 0.04, h_top + 0.36, h_top + 0.62, z_m - 0.22, z_m + 0.22, bevel=0.0)

# Distant Inner City Gatehouse Portal straddling the Processional Way at Z=-49.5
for sgn in (-1, 1):
    xt0, xt1 = (2.30, 5.80) if sgn > 0 else (-5.80, -2.30)
    add_bevelled_box(bm_pw_blue, xt0, xt1, -1.65, 8.60, -52.2, -48.6, bevel=0.0)
    add_bevelled_box(bm_pw_lapis, xt0, xt1, 7.20, 7.75, -48.68, -48.52, bevel=0.0)
    add_bevelled_box(bm_pw_gold, xt0, xt1, 7.75, 7.90, -48.66, -48.50, bevel=0.0)
    for xm in (2.95, 4.05, 5.15):
        mx = sgn * xm
        add_bevelled_box(bm_pw_blue, mx - 0.36, mx + 0.36, 8.58, 9.02, -49.4, -48.65, bevel=0.0)
        add_bevelled_box(bm_pw_blue, mx - 0.20, mx + 0.20, 9.02, 9.32, -49.35, -48.70, bevel=0.0)
add_bevelled_box(bm_pw_blue, -2.35, 2.35, 5.85, 8.15, -52.0, -48.8, bevel=0.0)
add_bevelled_box(bm_pw_gold, -2.35, 2.35, 7.35, 7.52, -48.85, -48.72, bevel=0.0)

# 5C. Hazy Ancient Babylonian City Beyond (Z = -54 to -84): Etemenanki Ziggurat + Layered Stepped City Skyline!
zig_cx, zig_cz = 1.2, -71.5
zig_tiers = [
    (11.5, 8.5, -1.8,  4.2),
    ( 9.0, 6.8,  4.1,  8.2),
    ( 6.8, 5.2,  8.1, 11.4),
    ( 4.8, 3.8, 11.3, 14.0),
    ( 3.1, 2.5, 13.9, 16.0),
]
for hw, hd, y0, y1 in zig_tiers:
    add_bevelled_box(bm_pw_brick, zig_cx - hw, zig_cx + hw, y0, y1, zig_cz - hd, zig_cz + hd, bevel=0.0)
    add_bevelled_box(bm_pw_stone, zig_cx - hw - 0.14, zig_cx + hw + 0.14, y1 - 0.24, y1 + 0.08, zig_cz - hd - 0.14, zig_cz + hd + 0.14, bevel=0.0)
add_bevelled_box(bm_pw_blue, zig_cx - 1.95, zig_cx + 1.95, 15.95, 18.40, zig_cz - 1.65, zig_cz + 1.65, bevel=0.0)
add_bevelled_box(bm_pw_gold, zig_cx - 2.02, zig_cx + 2.02, 17.85, 18.10, zig_cz - 1.72, zig_cz + 1.72, bevel=0.0)
for st_i in range(6):
    y_st = 0.8 + st_i * 2.15
    z_st = zig_cz + 8.5 + (5 - st_i) * 1.15
    add_bevelled_box(bm_pw_stone, zig_cx - 1.45, zig_cx + 1.45, -1.8, y_st, z_st - 1.6, z_st, bevel=0.0)

# Richly terraced ancient Babylonian city skyline (stepped ziggurat-palace clusters, bastion towers & buttressed mudbrick walls)
city_blocks = [
    (-10.8, -63.0, 4.6, 3.8,  6.8, 'brick', True),
    (-11.2, -62.5, 2.2, 2.2,  9.8, 'brick', True),
    (-17.8, -60.5, 4.2, 3.4,  5.2, 'brick', False),
    (-24.2, -66.0, 5.2, 4.2,  6.4, 'brick', True),
    (-15.0, -74.5, 5.8, 4.4,  8.6, 'brick', True),
    ( -5.2, -61.5, 3.0, 2.8,  4.8, 'brick', False),
    ( 12.6, -62.5, 4.6, 3.8,  6.5, 'brick', True),
    ( 14.2, -61.5, 2.1, 2.1,  9.6, 'brick', True),
    ( 19.8, -67.5, 5.2, 4.2,  6.2, 'brick', False),
    ( 26.5, -63.0, 4.6, 3.6,  5.0, 'brick', False),
    ( 11.2, -76.0, 5.4, 4.2,  8.2, 'brick', True),
    ( -7.8, -54.5, 2.5, 2.0,  4.0, 'stone', False),
    (  8.0, -55.5, 2.7, 2.2,  4.2, 'stone', False),
    ( -0.8, -59.0, 2.4, 1.9,  3.5, 'stone', False),
]
for cx, cz, hw, hd, yt, kind, has_towers in city_blocks:
    bm_t = bm_pw_brick if kind == 'brick' else bm_pw_stone
    add_bevelled_box(bm_t, cx - hw, cx + hw, -1.8, yt, cz - hd, cz + hd, bevel=0.0)
    add_bevelled_box(bm_pw_stone, cx - hw - 0.14, cx + hw + 0.14, yt - 0.25, yt + 0.10, cz - hd - 0.14, cz + hd + 0.14, bevel=0.0)
    if has_towers:
        # Projecting corner bastion turrets + stepped parapet silhouettes (eliminates flat box roofs!)
        for sx in (-1, 1):
            tx = cx + sx * (hw - 0.75)
            add_bevelled_box(bm_t, tx - 0.85, tx + 0.85, -1.8, yt + 0.95, cz + hd - 0.55, cz + hd + 0.45, bevel=0.0)
    if yt >= 9.0:
        add_bevelled_box(bm_pw_blue, cx - hw - 0.04, cx + hw + 0.04, yt - 1.05, yt - 0.45, cz - hd - 0.04, cz + hd + 0.04, bevel=0.0)

for bm_p, pname, pmat, pref, su, sv in [
    (bm_pw_blue,  'processional-way__cobalt-brick', cobalt_mat,    'gate-towers__cobalt-brick', 0.42, 0.45),
    (bm_pw_stone, 'processional-way__sandstone',    sandstone_mat, 'gate-plinth__sandstone',    0.30, 0.30),
    (bm_pw_brick, 'babylon-city__earthen-brick',    earthen_mat,   'gate-foundation__earthen-brick', 0.24, 0.24),
    (bm_pw_lapis, 'processional-way__lapis',        lapis_mat,     'gate-friezes__lapis',       0.50, 0.50),
    (bm_pw_gold,  'processional-way__aged-gold',    gold_mat,      'gate-friezes__aged-gold',   0.50, 0.50),
]:
    if len(bm_p.verts) == 0:
        bm_p.free()
        continue
    finalize_hard_surface(bm_p, sharp_angle=0.45, scale_u=su, scale_v=sv)
    me_p = bpy.data.meshes.new(pname)
    bm_p.to_mesh(me_p)
    bm_p.free()
    init_vertex_color_like(me_p, pref, (0.98, 0.98, 0.98, 1.0))
    me_p.materials.append(pmat)
    bpy.context.collection.objects.link(bpy.data.objects.new(pname, me_p))


# ==============================================================================
# STEP 6: REPLACE FLAT WHITE TRIANGLE FLAMES WITH SCULPTED VOLUMETRIC MULTI-TONGUE FLAMES!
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


def add_sculpted_flame_cluster(bm, cx, y_base, cz, height=0.28, radius=0.055, tongues=5, seed=1):
    """Build a sculpted 3D organic multi-tongue flame (zero flat white triangles!)."""
    uv_l = bm.loops.layers.uv.verify()
    rng = random.Random(seed)
    for ti in range(tongues):
        if ti == 0:
            ox, oz = 0.0, 0.0
            h_t = height
            r_t = radius
            lean_x = rng.uniform(-0.015, 0.015) * (height / 0.28)
            lean_z = rng.uniform(-0.015, 0.015) * (height / 0.28)
            curl_ang = rng.uniform(0, 2 * math.pi)
        else:
            ang = 2.0 * math.pi * (ti - 1) / max(1, tongues - 1) + rng.uniform(-0.25, 0.25)
            dist = radius * rng.uniform(0.45, 0.78)
            ox = math.cos(ang) * dist
            oz = math.sin(ang) * dist
            h_t = height * rng.uniform(0.58, 0.84)
            r_t = radius * rng.uniform(0.52, 0.74)
            lean_x = math.cos(ang) * radius * rng.uniform(0.45, 0.90)
            lean_z = math.sin(ang) * radius * rng.uniform(0.45, 0.90)
            curl_ang = ang + 1.1

        n_rings, segs = 6, 7
        rings = []
        for ri in range(n_rings):
            t = ri / float(n_rings)  # 0 base -> <1 tip
            # Smooth teardrop/flame bulb silhouette: swells at t=0.22, tapers organically to licking tip
            rad = r_t * math.sin(max(0.06, (1.0 - t) ** 0.75) * math.pi * 0.85) * (1.15 if t < 0.35 else (1.0 - t * 0.55))
            # Sinuous S-curve sway rising upward!
            sway = (t * t) * 0.65 + 0.35 * math.sin(t * math.pi)
            sx = cx + ox + lean_x * sway + math.cos(curl_ang) * r_t * 0.35 * math.sin(t * math.pi * 1.4)
            sz = cz + oz + lean_z * sway + math.sin(curl_ang) * r_t * 0.35 * math.sin(t * math.pi * 1.4)
            sy = y_base + t * h_t
            ring = []
            for si in range(segs):
                a = 2.0 * math.pi * si / segs
                flut = 1.0 + 0.14 * math.sin(a * 2.0 + t * 4.0 + ti)
                v = bm.verts.new(g2b(sx + math.cos(a) * rad * flut, sy, sz + math.sin(a) * rad * flut))
                ring.append((v, si / float(segs), t))
            rings.append(ring)
        tip_x = cx + ox + lean_x * 1.15 - math.cos(curl_ang) * r_t * 0.25
        tip_z = cz + oz + lean_z * 1.15 - math.sin(curl_ang) * r_t * 0.25
        v_tip = bm.verts.new(g2b(tip_x, y_base + h_t, tip_z))
        v_bot = bm.verts.new(g2b(cx + ox, y_base - r_t * 0.18, cz + oz))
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
old_fl = bpy.data.objects.get('architecture__flame')
if old_fl:
    bpy.data.objects.remove(old_fl, do_unlink=True)

bm_fl = bmesh.new()
# Exact shifted lantern flame coordinates: X = +/-6.845, Y_base = 1.88, Z = -7.205
add_sculpted_flame_cluster(bm_fl, -6.845, 1.88, -7.205, height=0.28, radius=0.055, tongues=5, seed=11)
add_sculpted_flame_cluster(bm_fl,  6.845, 1.88, -7.205, height=0.28, radius=0.055, tongues=5, seed=17)
bmesh.ops.recalc_face_normals(bm_fl, faces=bm_fl.faces)
me_fl = bpy.data.meshes.new('architecture__flame')
bm_fl.to_mesh(me_fl)
bm_fl.free()
me_fl.materials.append(flame_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('architecture__flame', me_fl))


# ==============================================================================
# STEP 7: REPLACE THIN FLAT PALM STRIPS WITH LUSH ARCHING PINNATE DATE PALMS!
# ==============================================================================
leaf_mat = bpy.data.materials['leaf']
for rem_p in ('palms__leaf', 'palms__moss', 'palms__earthen-brick'):
    obj = bpy.data.objects.get(rem_p)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

bm_ptrunk = bmesh.new()
bm_pleaf = bmesh.new()


def add_date_palm(bm_trunk, bm_frond, bx, by, bz, height=5.8, lean_x=0.35, lean_z=0.20, scale=1.0, seed=1):
    """
    Build a realistic desert date palm (Phoenix dactylifera):
    - Gracefully curved ringed trunk with flared root base & fibrous crownshaft
    - 16 arching pinnate fronds in 3 natural elevation tiers, each with a curved central rachis
      and 12 pairs of angled V-folded tapered palm leaflets drooping organically at the tips!
    """
    rng = random.Random(seed)
    uv_l = bm_frond.loops.layers.uv.verify()

    # 1. Curved, ringed date-palm trunk
    t_segs, t_rings = 8, 12
    rings = []
    top_pos = (bx, by + height, bz)
    for ri in range(t_rings + 1):
        t = ri / float(t_rings)
        # Organic curved trunk centerline
        cx = bx + lean_x * (t ** 1.6)
        cz = bz + lean_z * (t ** 1.6)
        cy = by + t * height
        if ri == t_rings:
            top_pos = (cx, cy, cz)
        # Flared root collar, slight taper upward, palm-bark ring notches, swollen crownshaft at top!
        flare = 0.14 * ((1.0 - min(1.0, t * 4.5)) ** 2)
        crown_swell = 0.08 * (max(0.0, (t - 0.86) / 0.14) ** 1.4)
        ring_notch = 0.015 * math.sin(t * t_rings * math.pi * 2.0)
        rad = (0.23 * (1.0 - 0.28 * t) + flare + crown_swell + ring_notch) * scale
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
    c_top = bm_trunk.verts.new(g2b(top_pos[0], top_pos[1] + 0.12 * scale, top_pos[2]))
    for si in range(t_segs):
        bm_trunk.faces.new((rings[-1][si], rings[-1][(si + 1) % t_segs], c_top))

    # 2. 16 Lush Arching Pinnate Date-Palm Fronds in 3 natural tiers!
    tx, ty, tz = top_pos
    tiers = [
        # (count, frond_len, rise_h, droop_h, y_off, phase_off)
        (4, 2.05 * scale, 1.35 * scale, 0.32 * scale,  0.08 * scale, 0.2),   # upper upright young fronds
        (6, 2.75 * scale, 1.05 * scale, 0.92 * scale,  0.00 * scale, 0.65),  # mid full sweeping fronds
        (6, 2.55 * scale, 0.55 * scale, 1.45 * scale, -0.10 * scale, 1.15),  # lower mature drooping fronds
    ]
    for count, f_len, rise_h, droop_h, y_off, ph in tiers:
        for fi in range(count):
            az = ph + 2.0 * math.pi * fi / count + rng.uniform(-0.18, 0.18)
            fl = f_len * rng.uniform(0.90, 1.10)
            rh = rise_h * rng.uniform(0.88, 1.12)
            dh = droop_h * rng.uniform(0.88, 1.14)
            ca, sa = math.cos(az), math.sin(az)
            # Perpendicular horizontal axis (tangent to frond width)
            px, pz = -sa, ca

            # Sample 13 stations along curved central rachis spine (smooth parabolic arch!)
            n_st = 13
            spine = []
            for k in range(n_st + 1):
                s = k / float(n_st)
                r_dist = s * fl
                y_cur = ty + y_off + rh * math.sin(s * math.pi * 0.72) - dh * (s ** 2.15)
                spine.append((tx + ca * r_dist, y_cur, tz + sa * r_dist))

            # Build slender tapered V-shaped central rachis spine rib
            for k in range(n_st):
                s0, s1 = k / float(n_st), (k + 1) / float(n_st)
                w0 = 0.052 * scale * (1.0 - 0.72 * s0)
                w1 = 0.052 * scale * (1.0 - 0.72 * s1)
                p0, p1 = spine[k], spine[k + 1]
                v_l0 = bm_frond.verts.new(g2b(p0[0] - px * w0, p0[1], p0[2] - pz * w0))
                v_r0 = bm_frond.verts.new(g2b(p0[0] + px * w0, p0[1], p0[2] + pz * w0))
                v_l1 = bm_frond.verts.new(g2b(p1[0] - px * w1, p1[1], p1[2] - pz * w1))
                v_r1 = bm_frond.verts.new(g2b(p1[0] + px * w1, p1[1], p1[2] + pz * w1))
                f_sp = bm_frond.faces.new((v_l0, v_r0, v_r1, v_l1))
                f_sp.smooth = True
                for lp, uv in zip(f_sp.loops, [(s0, 0.45), (s0, 0.55), (s1, 0.55), (s1, 0.45)]):
                    lp[uv_l].uv = uv

            # Attach 13 overlapping pairs of full, lush pinnate V-folded date-palm leaflets along both sides of rachis!
            for k in range(1, n_st + 1):
                s = k / float(n_st)
                env = math.sin(max(0.14, min(0.95, s)) * math.pi) ** 0.55
                lf_len = (0.76 * scale) * env * rng.uniform(0.92, 1.08)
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
                    mid_y = p_base[1] + lf_len * (0.16 - 0.18 * s)
                    mid_z = p_base[2] + dir_z * (lf_len * 0.52)

                    tip_x = p_base[0] + dir_x * lf_len
                    tip_y = p_base[1] - lf_len * (0.26 + 0.30 * s)
                    tip_z = p_base[2] + dir_z * lf_len

                    wx, wz = tdx * lf_w * 0.5, tdz * lf_w * 0.5
                    vb0 = bm_frond.verts.new(g2b(p_base[0] - wx * 0.72, p_base[1], p_base[2] - wz * 0.72))
                    vb1 = bm_frond.verts.new(g2b(p_base[0] + wx * 0.72, p_base[1], p_base[2] + wz * 0.72))
                    vm0 = bm_frond.verts.new(g2b(mid_x - wx, mid_y + 0.030 * scale, mid_z - wz))
                    vm1 = bm_frond.verts.new(g2b(mid_x + wx, mid_y + 0.030 * scale, mid_z + wz))
                    vt  = bm_frond.verts.new(g2b(tip_x, tip_y, tip_z))

                    f1 = bm_frond.faces.new((vb0, vb1, vm1, vm0))
                    f1.smooth = True
                    for lp, uv in zip(f1.loops, [(0.05, 0.15), (0.05, 0.85), (0.55, 0.90), (0.55, 0.10)]):
                        lp[uv_l].uv = uv
                    f2 = bm_frond.faces.new((vm0, vm1, vt))
                    f2.smooth = True
                    for lp, uv in zip(f2.loops, [(0.55, 0.10), (0.55, 0.90), (0.98, 0.50)]):
                        lp[uv_l].uv = uv


# Place lush date palms at the 3 exact oasis coordinates flanking the Ishtar Gate!
add_date_palm(bm_ptrunk, bm_pleaf, -10.78, -0.92,   1.51, height=6.6, lean_x= 0.55, lean_z=-0.30, scale=1.08, seed=31)
add_date_palm(bm_ptrunk, bm_pleaf, -12.08, -0.82,  -3.99, height=5.4, lean_x= 0.42, lean_z= 0.28, scale=0.96, seed=47)
add_date_palm(bm_ptrunk, bm_pleaf,  11.22, -0.72, -10.29, height=5.9, lean_x=-0.48, lean_z= 0.35, scale=1.02, seed=61)

bmesh.ops.recalc_face_normals(bm_ptrunk, faces=bm_ptrunk.faces)
assign_brick_uv(bm_ptrunk, scale_u=0.65, scale_v=0.65)
me_pt = bpy.data.meshes.new('palms__earthen-brick')
bm_ptrunk.to_mesh(me_pt)
bm_ptrunk.free()
init_vertex_color_like(me_pt, 'gate-foundation__earthen-brick', (0.72, 0.62, 0.50, 1.0))
me_pt.materials.append(earthen_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('palms__earthen-brick', me_pt))

bmesh.ops.recalc_face_normals(bm_pleaf, faces=bm_pleaf.faces)
me_pl = bpy.data.meshes.new('palms__leaf')
bm_pleaf.to_mesh(me_pl)
bm_pleaf.free()
me_pl.materials.append(leaf_mat)
# Set double-sided on leaf material so undersides of arching palm fronds never cull away!
leaf_mat.use_backface_culling = False
bpy.context.collection.objects.link(bpy.data.objects.new('palms__leaf', me_pl))


# ==============================================================================
# STEP 8: Merge ALL meshes strictly by material + brick UVs on cobalt walls & varied brown brick!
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
    prefix = 'court' if mname in ('ritual-stone', 'basalt') else ('water' if mname == 'water' else 'ishtar')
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


def apply_masonry_uv_and_macro(obj, scale_u, scale_v, warm_drift=0.04, base_ao_amt=0.13):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    # Only subdivide foreground faces (Z > -15) with edges > 2.6m to keep GLB compact (< 5 MB)
    long_edges = [
        e for e in bm.edges
        if e.calc_length() > 2.6 and max(b2g(e.verts[0].co)[2], b2g(e.verts[1].co)[2]) > -15.0
    ]
    if long_edges:
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)
    assign_brick_uv(bm, scale_u=scale_u, scale_v=scale_v)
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
                w1 = math.sin(gx * 0.41 + gz * 0.37) * math.cos(gy * 0.49 - gx * 0.27)
                w2 = math.sin(gx * 0.89 - gy * 0.77 + gz * 0.63)
                shade = 0.95 + 0.07 * w1 + 0.03 * w2
                base_ao = (1.0 - base_ao_amt) + base_ao_amt * min(1.0, max(0.0, (gy + 0.2) / 2.2))
                warm = warm_drift * math.sin(gx * 0.31 - gz * 0.29 + 0.6)
                c = ca.data[li].color
                r0, g0, b0 = (c[0], c[1], c[2]) if (c[0] + c[1] + c[2]) > 0.05 else (1.0, 1.0, 1.0)
                ca.data[li].color = (
                    min(1.0, max(0.50, r0 * shade * base_ao * (1.0 + warm))),
                    min(1.0, max(0.50, g0 * shade * base_ao)),
                    min(1.0, max(0.50, b0 * shade * base_ao * (1.0 - warm))),
                    1.0,
                )


cb = bpy.data.objects.get('ishtar__cobalt-brick')
if cb:
    apply_masonry_uv_and_macro(cb, scale_u=0.42, scale_v=0.45, warm_drift=0.02, base_ao_amt=0.08)

eb = bpy.data.objects.get('ishtar__earthen-brick')
if eb:
    apply_masonry_uv_and_macro(eb, scale_u=0.36, scale_v=0.36, warm_drift=0.04, base_ao_amt=0.13)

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
