#!/usr/bin/env python3
"""
Build polished Ishtar Gate intermediate GLB from 05-ishtar-gate-v01.glb.

Usage:
  blender --background --python blender/saga-arenas/build-ishtar-gate.py -- <src.glb> <mid.glb>

Then pack & WebP-encode with:
  python3 blender/saga-arenas/pack-arenas.py ishtar-gate <mid.glb> bestiary/saga/ishtar-gate.glb
"""
import bmesh
import bpy
import math
import mathutils
import sys


def parse_args():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    if len(args) < 2:
        raise SystemExit('Usage: blender --background --python build-ishtar-gate.py -- <src.glb> <mid.glb>')
    return args[0], args[1]


SRC, MID = parse_args()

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


# 1. Move the two winged lamassu statues, plinths, rosettes, and gate lamps outward/forward so dragon reliefs are unobstructed.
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

# 2. Give the Ishtar Gate real architectural depth (extend rear Z=-11.43 -> -14.40, recess center curtain -0.32m, add vault ribs).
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


def finalize_hard_surface(bm, sharp_angle=0.35, uv_scale=0.42):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > sharp_angle]
    if sharp:
        bmesh.ops.split_edges(bm, edges=sharp)
    bm.normal_update()
    for f in bm.faces:
        f.smooth = False
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            gx, gy, gz = b2g(loop.vert.co)
            if az >= ax and az >= ay:
                u, v = gx * uv_scale, gz * uv_scale
            elif ax >= ay:
                u, v = gz * uv_scale, gy * uv_scale
            else:
                u, v = gx * uv_scale, gy * uv_scale
            loop[uv_layer].uv = (u, v)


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
finalize_hard_surface(bm_ribs, sharp_angle=0.55, uv_scale=0.42)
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

# 3. Rebuild even, clean, symmetric stepped Babylonian battlements.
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

finalize_hard_surface(bm_bat, sharp_angle=0.35, uv_scale=0.42)
me_bat = bpy.data.meshes.new('gate-battlements__cobalt-brick')
bm_bat.to_mesh(me_bat)
bm_bat.free()
init_vertex_color_like(me_bat, 'gate-towers__cobalt-brick', (1.0, 1.0, 1.0, 1.0))
me_bat.materials.append(cobalt_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('gate-battlements__cobalt-brick', me_bat))

# 4. Merge all meshes strictly by material (1 mesh per material).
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
