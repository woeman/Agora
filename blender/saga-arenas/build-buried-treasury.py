#!/usr/bin/env python3
"""
Build polished Buried Treasury intermediate GLB from 03-buried-treasury-v01.glb.

Usage:
  blender --background --python blender/saga-arenas/build-buried-treasury.py -- <src.glb> <mid.glb>

Then pack & WebP-encode with:
  python3 blender/saga-arenas/pack-arenas.py buried-treasury <mid.glb> bestiary/saga/buried-treasury.glb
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
        raise SystemExit('Usage: blender --background --python build-buried-treasury.py -- <src.glb> <mid.glb>')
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


def hash_noise(x, y, z):
    """Deterministic smooth 3D multi-octave pseudo-noise in [-1, 1]."""
    n1 = math.sin(x * 1.37 + y * 2.11 - z * 0.93) * math.cos(z * 1.61 - x * 0.87 + y * 1.19)
    n2 = math.sin(x * 3.13 - z * 2.71 + y * 2.47) * math.cos(y * 3.41 + x * 1.97)
    n3 = math.sin(z * 5.23 + x * 4.31 - y * 3.89)
    return 0.55 * n1 + 0.30 * n2 + 0.15 * n3


def weather_stone(obj_name, cuts=2, bevel_w=0.10, noise_amp=0.10, slope_top=0.0, keep_bottom_y=None):
    """Subdivide, weld, bevel sharp edges, and apply organic weathered/broken displacement."""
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


# 1. Cut back the slab roof so it no longer fills the top of the phone screen.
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

# 2. Soften boxy stone with worn, broken edges across the ruin.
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

# 3. Pull Tablet of Destinies cuneiform glyphs forward +0.032m and flip backward (-Z) winding to +Z.
tg = bpy.data.objects.get('relics__tablet-glow')
if tg:
    bm = bmesh.new()
    bm.from_mesh(tg.data)
    for v in bm.verts:
        v.co += g2b(0.0, 0.0, 0.032)
    bm.normal_update()
    backward = [f for f in bm.faces if b2g(f.normal)[2] < 0]
    if backward:
        bmesh.ops.reverse_faces(bm, faces=backward)
        print(f'Flipped {len(backward)}/{len(bm.faces)} backward Tablet of Destinies glyph faces to +Z')
    bm.normal_update()
    bm.to_mesh(tg.data)
    bm.free()
    tg.data.update()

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
