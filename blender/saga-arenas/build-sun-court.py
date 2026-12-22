#!/usr/bin/env python3
"""
Build polished Sun Court intermediate GLB from 04-sun-court-v01.glb.

Usage:
  blender --background --python blender/saga-arenas/build-sun-court.py -- <src.glb> <mid.glb>

Then pack & WebP-encode with:
  python3 blender/saga-arenas/pack-arenas.py sun-court <mid.glb> bestiary/saga/sun-court.glb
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
        raise SystemExit('Usage: blender --background --python build-sun-court.py -- <src.glb> <mid.glb>')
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


def extract_copy_where(obj_name, pred_gltf, new_name):
    src = bpy.data.objects[obj_name]
    bm = bmesh.new()
    bm.from_mesh(src.data)
    bm.faces.ensure_lookup_table()
    to_del = [f for f in bm.faces if not pred_gltf(*b2g(f.calc_center_median()))]
    bmesh.ops.delete(bm, geom=to_del, context='FACES')
    loose_e = [e for e in bm.edges if not e.link_faces]
    if loose_e:
        bmesh.ops.delete(bm, geom=loose_e, context='EDGES')
    loose_v = [v for v in bm.verts if not v.link_faces]
    if loose_v:
        bmesh.ops.delete(bm, geom=loose_v, context='VERTS')
    me = bpy.data.meshes.new(new_name)
    bm.to_mesh(me)
    bm.free()
    for m in src.data.materials:
        me.materials.append(m)
    obj = bpy.data.objects.new(new_name, me)
    bpy.context.collection.objects.link(obj)
    return obj


# 1. Extract prototype seated lawmakers before shifting side galleries.
PROTO_SEATS = {
    'cream': (-6.09, -0.85, 'gallery-assembly__cloth-cream'),
    'indigo': (-6.09, 0.57, 'gallery-assembly__cloth-indigo'),
    'crimson': (-6.09, 1.98, 'gallery-assembly__cloth-crimson'),
}
lawmaker_protos = {}
for cname, (cx, cz, cloth_obj) in PROTO_SEATS.items():
    parts = []
    for src_name in [
        cloth_obj,
        'gallery-assembly__skin',
        'gallery-assembly__hair',
        'gallery-assembly__aged-gold',
        'gallery-desks__cloth-cream',
        'gallery-desks__wax',
        'gallery-desks__terracotta',
    ]:
        pred = lambda gx, gy, gz, cx=cx, cz=cz: (cx - 0.60 < gx < cx + 0.85) and (cz - 0.65 < gz < cz + 0.65)
        po = extract_copy_where(src_name, pred, f'proto_{cname}_{src_name}')
        pivot_b = g2b(cx, 0.66, cz)
        rot_m = mathutils.Matrix.Rotation(-math.pi / 2.0, 4, 'Z')
        for v in po.data.vertices:
            v.co = rot_m @ (v.co - pivot_b)
        po.data.update()
        parts.append((src_name, po))
    lawmaker_protos[cname] = parts

# 2. Relocate the two side law tablets + niches into a symmetric rear three-law triptych.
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

# 3. Pull side Senate galleries inward 0.88m and forward 0.75m (strictly s*gx > 4.0 to preserve lectern scroll).
SIDE_DX = 0.88
SIDE_DZ = 0.75
side_gallery_objs = [
    'gallery-tiers__earthen-brick', 'gallery-tiers__sandstone',
    'gallery-desks__earthen-brick', 'gallery-desks__sandstone',
    'gallery-desks__cloth-cream', 'gallery-desks__wax', 'gallery-desks__terracotta',
    'gallery-assembly__cloth-cream', 'gallery-assembly__cloth-indigo', 'gallery-assembly__cloth-crimson',
    'gallery-assembly__skin', 'gallery-assembly__hair', 'gallery-assembly__aged-gold',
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

# 4. Elevate rear civic enclosure into an upper Senate gallery with 8 robed lawmakers facing +Z.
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

REAR_SEATS = [
    (-5.95, 4.65, -11.55, 'crimson'),
    (-4.85, 4.65, -11.55, 'cream'),
    (-3.75, 4.65, -11.55, 'indigo'),
    (-2.75, 4.65, -11.55, 'crimson'),
    (2.75, 4.65, -11.55, 'indigo'),
    (3.75, 4.65, -11.55, 'cream'),
    (4.85, 4.65, -11.55, 'crimson'),
    (5.95, 4.65, -11.55, 'cream'),
]
for idx, (rx, ry, rz, cname) in enumerate(REAR_SEATS):
    offset_b = g2b(rx, ry, rz)
    for src_name, proto in lawmaker_protos[cname]:
        if len(proto.data.vertices) == 0:
            continue
        me = proto.data.copy()
        for v in me.vertices:
            v.co += offset_b
        me.update()
        o = bpy.data.objects.new(f'rear_lawmaker_{idx}_{src_name}', me)
        bpy.context.collection.objects.link(o)

for parts in lawmaker_protos.values():
    for _, po in parts:
        bpy.data.objects.remove(po, do_unlink=True)

# 5. Merge all meshes strictly by material (1 mesh per material).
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
