#!/usr/bin/env python3
"""
Build polished Ishtar Gate intermediate GLB from 05-ishtar-gate-v01.glb:
- Preserves exact 7x8 battle floor bounds, moved warm-stone winged lamassu statues, deepened
  monumental gate (~5.83m deep) with recessed central arch & interior barrel-vault ribs,
  and clean symmetric stepped Babylonian battlements.
- Deletes old cylindrical dragon & bull reliefs and replaces ALL tower panels — including BOTH
  previously empty top tower panels (Y=[7.43, 9.09]) — with 6 true 3D raised glazed-brick animal
  reliefs (Lower: Mušḫuššu Dragons, Middle: Aurochs Bulls, Top: Mušḫuššu Dragons), projecting
  +0.088m from the cobalt brick facade with overlapping dragon scales, horned snake heads &
  forked tongues, lion front paws, eagle back talons, bull turquoise curls & cloven hooves,
  and brick mortar courses running seamlessly across every relief!
- Re-projects consistent brick-scale UVs across all blue cobalt walls & adds macro kiln variation
  so glazed brick courses & mortar joints read unmistakably across the entire Ishtar Gate.
- Applies world-space macro weathering to earthen-brick so brown masonry never repeats.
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


# ==============================================================================
# STEP 1: Keep approved layout — move winged statues + lamps, deepen gate, rebuild battlements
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


def add_bevelled_box(bm, x0, x1, y0, y1, z0, z1, bevel=0.035):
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
            segments=1, affect='EDGES', clamp_overlap=True
        )
    return verts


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
# STEP 2: REPLACE CARTOON DRAGONS & BULLS WITH 6 TRUE 3D RAISED GLAZED-BRICK
#         ANIMAL RELIEFS — INCLUDING BOTH PREVIOUSLY EMPTY TOP TOWER PANELS!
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


def load_tex(nt_ref, filename, colorspace='sRGB'):
    p = os.path.join(ART_DIR, filename)
    img = bpy.data.images.load(p, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    node = nt_ref.nodes.new('ShaderNodeTexImage')
    node.image = img
    return node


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

dragon_h = np.load(os.path.join(ART_DIR, 'dragon_height.npy'))  # shape (64, 128) top-to-bottom
bull_h = np.load(os.path.join(ART_DIR, 'bull_height.npy'))      # shape (64, 128) top-to-bottom


def add_raised_brick_relief_panel(bm, x0, x1, y0, y1, z_wall, height_arr, v_atlas_bot, v_atlas_top,
                                  mirror_u=False, relief_depth=0.088, nx=56, ny=28):
    """
    Build a true 3D raised glazed-brick relief panel sitting flush inside a tower frieze register:
    - Fits cleanly edge-to-edge between the vertical gold strips & horizontal lapis friezes!
    - Displaces outward +Z by up to +0.088m wherever the molded animal relief rises out of the wall!
    """
    uv_l = bm.loops.layers.uv.verify()
    hh, hw = height_arr.shape
    grid = []
    for iy in range(ny + 1):
        ty = iy / float(ny)  # 0 bottom -> 1 top
        y_val = y0 + ty * (y1 - y0)
        v_uv = v_atlas_bot + ty * (v_atlas_top - v_atlas_bot)
        row_h = int(np.clip((1.0 - ty) * (hh - 1), 0, hh - 1))
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)  # 0 left -> 1 right
            x_val = x0 + tx * (x1 - x0)
            u_tex = (1.0 - tx) if mirror_u else tx
            col_h = int(np.clip(u_tex * (hw - 1), 0, hw - 1))
            # Feather zero at outermost border so panel meets gold inlays & friezes seamlessly!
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
# Atlas UV layout (Blender V=0 is bottom of image, V=1 is top of image):
#   Top half of ishtar_relief_albedo.png    = Mušḫuššu Dragon -> V in [0.504, 0.996]
#   Bottom half of ishtar_relief_albedo.png = Aurochs Bull    -> V in [0.004, 0.496]
# Tower registers (framed cleanly between gold inlays X=+/-6.38..+/-2.52 and horizontal friezes):
#   Bottom register: Y=[2.64, 4.55] -> Mušḫuššu Dragon
#   Middle register: Y=[4.97, 7.01] -> Aurochs Bull
#   Top register:    Y=[7.43, 9.09] -> Mušḫuššu Dragon (fills the previously empty top panels!)
Z_TOWER_FRONT = -8.568
for side_x0, side_x1, mir in [(-6.38, -2.52, False), (2.52, 6.38, True)]:
    # 1. Lower register: Mušḫuššu Dragon
    add_raised_brick_relief_panel(bm_gr, side_x0, side_x1, 2.64, 4.55, Z_TOWER_FRONT, dragon_h, 0.504, 0.996, mirror_u=mir, relief_depth=0.092)
    # 2. Middle register: Aurochs Bull (Rīmu)
    add_raised_brick_relief_panel(bm_gr, side_x0, side_x1, 4.97, 7.01, Z_TOWER_FRONT, bull_h,   0.004, 0.496, mirror_u=mir, relief_depth=0.092)
    # 3. Top register (previously empty!): Mušḫuššu Dragon (authentic Pergamon alternating registers!)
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
# STEP 3: Merge ALL meshes strictly by material + brick UVs on cobalt walls & varied brown brick!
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
    long_edges = [e for e in bm.edges if e.calc_length() > 1.5]
    if long_edges:
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=2, use_grid_fill=True)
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


# Re-project uniform physical brick UVs across ALL blue cobalt walls/spandrel/jambs/vault/battlements
# (1 tile = 16 courses tall x 6 bricks wide -> scale_v=0.45 gives ~7.2 courses/meter = ~14cm tall bricks, matching reliefs!)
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
