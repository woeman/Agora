#!/usr/bin/env python3
"""
Build polished Buried Treasury intermediate GLB from 03-buried-treasury-v01.glb:
- Preserves exact 7x8 battle floor bounds, the incised lapis cuneiform Tablet of Destinies
  (with soft gold glow strictly inside the cuts), and rich sculpted royal Mesopotamian treasure.
- Upgrades battle floor to pale worn desert sandstone/limestone with faint inlaid 7x8 square
  lines and warm mortar seams (so dark red & black champions pop clearly on a phone).
- Replaces floating front plank steps & protruding black basalt slab with solid, worn, grounded
  monumental stone steps & cheek-walls meeting drifted chamber sand seamlessly.
- Rebuilds the floating slab roof into a genuine HALF-BURIED VAULTED CHAMBER:
    - Thick grounded masonry vault walls, arched ribs, and broken jagged roof framing the top
    - Deep shadowy light-sealed inner vault receding into darkness behind the Tablet of Destinies
    - Sweeping organic desert sand dunes burying the chamber top & cascading down through the
      broken eastern & rear-right roof breach around the broken piers and treasure
- Replaces all 9 flat white triangle lantern flames with sculpted volumetric warm golden-orange
  multi-tongue flames, and removes the 6 floating diagonal stones inside the rear doorway arch.
- Applies world-space macro weathering to earthen-brick and merges strictly 1 mesh per material.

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


def load_tex(nt_ref, filename, colorspace='sRGB'):
    p = os.path.join(ART_DIR, filename)
    img = bpy.data.images.load(p, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    node = nt_ref.nodes.new('ShaderNodeTexImage')
    node.image = img
    return node


def add_bevelled_box(bm, x0, x1, y0, y1, z0, z1, bevel=0.04, segs=1):
    cx, cy, cz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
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
                bm, geom=sharp, offset=bevel_w, segments=1, profile=0.45,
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


def finalize_hard_surface(bm, sharp_angle=0.52, scale=0.34):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > sharp_angle]
    if sharp:
        bmesh.ops.split_edges(bm, edges=sharp)
    bm.normal_update()
    for f in bm.faces:
        f.smooth = False
    assign_box_uv(bm, scale=scale)


def apply_brick_macro_variation(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    long_edges = [e for e in bm.edges if e.calc_length() > 2.2 and max(b2g(e.verts[0].co)[2], b2g(e.verts[1].co)[2]) > -12.0]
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
                # Deep darkness ONLY strictly inside the recessed rear inner vault behind the doorway (Z < -10.2, |X| < 4.2)!
                if gz < -10.2 and abs(gx) < 4.2:
                    t_dark = min(1.0, max(0.0, (-10.2 - gz) / 3.8))
                    dark_k = 1.0 - 0.94 * t_dark
                    ca.data[li].color = (0.12 * dark_k + 0.02, 0.10 * dark_k + 0.018, 0.09 * dark_k + 0.018, 1.0)
                    continue
                w1 = math.sin(gx * 0.41 + gz * 0.37) * math.cos(gy * 0.53 - gx * 0.29)
                w2 = math.sin(gx * 0.97 - gy * 0.83 + gz * 0.71)
                shade = 0.94 + 0.08 * w1 + 0.04 * w2
                base_ao = 0.86 + 0.14 * min(1.0, max(0.0, (gy + 0.3) / 1.8))
                warm = 0.04 * math.sin(gx * 0.27 - gz * 0.31 + 1.2)
                c = ca.data[li].color
                r0, g0, b0 = (c[0], c[1], c[2]) if (c[0] + c[1] + c[2]) > 0.05 else (1.0, 1.0, 1.0)
                ca.data[li].color = (
                    min(1.0, max(0.42, r0 * shade * base_ao * (1.0 + warm))),
                    min(1.0, max(0.42, g0 * shade * base_ao)),
                    min(1.0, max(0.42, b0 * shade * base_ao * (1.0 - warm))),
                    1.0,
                )


sandstone_mat = bpy.data.materials['sandstone']
earthen_mat = bpy.data.materials['earthen-brick']
basalt_mat = bpy.data.materials['basalt']
sand_mat = bpy.data.materials['sand']


# ==============================================================================
# STEP 1: REMOVE FLOATING SLABS, FLOATING DOORWAY STONES & REBUILD AS A TRUE
#         HALF-BURIED VAULTED CHAMBER WITH SAND POURING THROUGH BROKEN ROOF
#         AND DEEP DARKNESS BEHIND!
# ==============================================================================
for rem_name in (
    'buried-roof__sandstone',
    'roof-fragments__earthen-brick',
    'buried-ceiling__earthen-brick',
    'fractured-roof-edge__sandstone',
    'roof-fracture-stones__basalt',
    'collapsed-roof-slabs__sandstone',
    'collapsed-lintels__earthen-brick',
    'rear-sanctuary__sandstone',       # 6 floating diagonal blocks hanging inside rear doorway arch!
    'deep-vault-water__water',         # remove bright teal reflection behind Tablet so deep vault stays dark!
    'front-water__water',              # remove front water strip colliding with grounded stone steps
    'distant-temple__earthen-brick',   # remove sunlit outdoor pyramid sitting behind the buried underground chamber!
    'distant-temple__sandstone',
):
    obj = bpy.data.objects.get(rem_name)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)

# Weather remaining grounded chamber masonry gently (soft worn stone, zero boxy edges)
weather_stone('buried-bedrock__sandstone', cuts=2, bevel_w=0.16, noise_amp=0.22, slope_top=0.35, keep_bottom_y=-1.2)
weather_stone('buried-terraces__earthen-brick', cuts=2, bevel_w=0.12, noise_amp=0.16, slope_top=0.28, keep_bottom_y=4.2)
weather_stone('broken-piers__earthen-brick', cuts=2, bevel_w=0.09, noise_amp=0.11, slope_top=0.32, keep_bottom_y=-0.2)
weather_stone('broken-piers__sandstone', cuts=1, bevel_w=0.08, noise_amp=0.10, slope_top=0.22, keep_bottom_y=1.95)
weather_stone('western-vault-lintels__earthen-brick', cuts=1, bevel_w=0.07, noise_amp=0.08, slope_top=0.14)
weather_stone('western-vault-piers__earthen-brick', cuts=1, bevel_w=0.06, noise_amp=0.07, keep_bottom_y=-0.5)
weather_stone('western-vault-piers__sandstone', cuts=1, bevel_w=0.05, noise_amp=0.06, keep_bottom_y=-0.5)
weather_stone('opened-vault-hatches__sandstone', cuts=1, bevel_w=0.05, noise_amp=0.05, keep_bottom_y=-0.2)
weather_stone('rear-buttresses__sandstone', cuts=1, bevel_w=0.07, noise_amp=0.07, slope_top=0.18, keep_bottom_y=-0.5)
weather_stone('rear-sanctuary__earthen-brick', cuts=1, bevel_w=0.06, noise_amp=0.06, slope_top=0.12, keep_bottom_y=-0.4)

# 1A. Build SOLID GROUNDED HALF-BURIED VAULT CHAMBER SHELL (curved broken barrel vault + deep darkness behind!)
bm_ch_brick = bmesh.new()
bm_ch_stone = bmesh.new()
bm_ch_dark = bmesh.new()

# Light-sealed DEEP INNER VAULT CHAMBER strictly behind the rear sanctuary wall (Z=-10.3..-23.8, pitch-dark interior!)
add_bevelled_box(bm_ch_dark, -4.4,  4.4, -0.55, -0.22, -23.8, -10.1, bevel=0.0)   # dark inner vault floor
add_bevelled_box(bm_ch_dark, -4.6, -3.5, -0.60,  6.85, -23.8, -10.2, bevel=0.0)   # dark left inner wall
add_bevelled_box(bm_ch_dark,  3.5,  4.6, -0.60,  6.85, -23.8, -10.2, bevel=0.0)   # dark right inner wall
add_bevelled_box(bm_ch_dark, -4.8,  4.8,  6.20,  6.95, -23.8, -10.2, bevel=0.0)   # dark solid vault ceiling sealing sky!
add_bevelled_box(bm_ch_dark, -4.8,  4.8, -0.60,  6.95, -24.2, -22.2, bevel=0.0)   # pitch-black deep rear wall
for rz in (-12.2, -15.6, -19.0):
    add_bevelled_box(bm_ch_dark, -3.7, 3.7, 5.65, 6.25, rz - 0.42, rz + 0.42, bevel=0.0)


def add_curved_broken_vault(bm, x_outer, z_start, z_end, side_sgn, nx=9, nz=16, seed=1):
    """
    Build a thick, organic, curved Mesopotamian barrel-vault roof shell springing solidly from the
    side chamber wall (X = side_sgn * x_outer, Y = 4.35) and arching upward & inward toward the
    chamber ceiling, ending in a ragged fractured masonry edge (ZERO flat slabs!).
    """
    bm_tmp = bmesh.new()
    top_grid, bot_grid = [], []
    thick = 0.72
    for iz in range(nz + 1):
        tz = iz / float(nz)
        gz = z_start + tz * (z_end - z_start)
        jag = 0.40 * math.sin(gz * 0.95 + seed) + 0.26 * math.cos(gz * 2.15 - seed * 1.4)
        if side_sgn < 0:
            base_arc = 0.64 - 0.16 * tz + 0.08 * jag
        else:
            # East (right) vault: deeply breached/caved-in across Z=[-6.0..+2.0] where desert sand cascades in!
            breach = math.exp(-((gz - (-2.0)) / 3.9) ** 2)
            base_arc = (0.52 - 0.40 * breach) + 0.07 * jag
        max_ang = max(0.12, min(0.76, base_arc)) * (math.pi * 0.5)
        r_vault = 4.45
        y_spring = 3.92
        top_row, bot_row = [], []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            ang = tx * max_ang
            dx_in = r_vault * (1.0 - math.cos(ang))
            dy_up = r_vault * math.sin(ang)
            gx_b = side_sgn * (x_outer - dx_in)
            gy_b = y_spring + dy_up
            gx_t = side_sgn * (x_outer + 0.55 - dx_in * 0.92)
            gy_t = gy_b + thick * (1.0 - 0.20 * tx)
            frac_w = 0.10 + 0.28 * (tx ** 1.6)
            nx_n = hash_noise(gx_b * 0.9, gy_b * 0.9, gz * 0.9) * frac_w
            ny_n = hash_noise(gx_b * 0.9 + 5.2, gy_b * 0.9 - 3.1, gz * 0.9 + 7.4) * frac_w * 0.60
            nz_n = hash_noise(gx_b * 0.9 - 4.1, gy_b * 0.9 + 8.3, gz * 0.9 - 2.6) * frac_w * 0.45
            bot_row.append(bm_tmp.verts.new(g2b(gx_b + nx_n, gy_b + ny_n, gz + nz_n)))
            top_row.append(bm_tmp.verts.new(g2b(gx_t + nx_n * 0.8, gy_t + ny_n * 0.8, gz + nz_n * 0.8)))
        bot_grid.append(bot_row)
        top_grid.append(top_row)

    for iz in range(nz):
        for ix in range(nx):
            bm_tmp.faces.new((top_grid[iz][ix], top_grid[iz + 1][ix], top_grid[iz + 1][ix + 1], top_grid[iz][ix + 1]))
            bm_tmp.faces.new((bot_grid[iz][ix], bot_grid[iz][ix + 1], bot_grid[iz + 1][ix + 1], bot_grid[iz + 1][ix]))
        bm_tmp.faces.new((bot_grid[iz][nx], top_grid[iz][nx], top_grid[iz + 1][nx], bot_grid[iz + 1][nx]))
        bm_tmp.faces.new((top_grid[iz][0], bot_grid[iz][0], bot_grid[iz + 1][0], top_grid[iz + 1][0]))
    for ix in range(nx):
        bm_tmp.faces.new((bot_grid[0][ix], bot_grid[0][ix + 1], top_grid[0][ix + 1], top_grid[0][ix]))
        bm_tmp.faces.new((top_grid[nz][ix], top_grid[nz][ix + 1], bot_grid[nz][ix + 1], bot_grid[nz][ix]))

    # Guarantee strictly outward-pointing normals regardless of side_sgn mirroring!
    bmesh.ops.recalc_face_normals(bm_tmp, faces=bm_tmp.faces)
    me_tmp = bpy.data.meshes.new('_tmp_vault')
    bm_tmp.to_mesh(me_tmp)
    bm_tmp.free()
    bm.from_mesh(me_tmp)
    bpy.data.meshes.remove(me_tmp)


# Build thick grounded mudbrick outer chamber flanks sealing both sides behind & beside the sanctuary!
add_bevelled_box(bm_ch_brick, -14.0, -6.2, -1.6, 7.20, -23.0, -8.85, bevel=0.08)
add_bevelled_box(bm_ch_brick,   6.2, 14.0, -1.6, 7.10, -23.0, -8.85, bevel=0.08)
# Grounded western & eastern chamber wall backing fused solidly into the barrel vault spring-line (zero gap!)
add_bevelled_box(bm_ch_brick, -12.6, -7.75, -1.5, 6.65, -9.2, 5.6, bevel=0.06)
add_bevelled_box(bm_ch_brick,   7.9, 13.0, -1.5, 5.55, -9.2, -5.2, bevel=0.06)
add_bevelled_box(bm_ch_brick,   8.8, 13.4, -1.5, 2.35, -5.4,  2.4, bevel=0.06)  # caved-in eastern wall!
add_bevelled_box(bm_ch_brick,   7.7, 13.0, -1.5, 5.15,  2.2,  6.2, bevel=0.06)

# Sculpt the curved broken Babylonian mudbrick barrel-vault wings on West & East (outward-checked normals!)
add_curved_broken_vault(bm_ch_brick, x_outer=8.45, z_start=-9.4, z_end=5.4, side_sgn=-1, nx=9, nz=16, seed=11)
add_curved_broken_vault(bm_ch_brick, x_outer=8.35, z_start=-9.4, z_end=5.8, side_sgn=+1, nx=9, nz=16, seed=29)

# Solid rear buried roof vault deck cleanly behind the sanctuary wall cornice (Z=-23.5..-9.35, NEVER poking in front!)
add_bevelled_box(bm_ch_brick, -13.5, 13.5, 6.95, 7.85, -23.5, -9.35, bevel=0.08)

# Sculpted arched stone vault ribs hugging the UNDERSIDE of the western barrel vault cleanly into the piers!
for wz in (-6.1, -2.7, 0.7, 4.1):
    r_rib = 4.35
    y_sp = 4.20
    segs_r = 6
    a_max = 0.58 * math.pi * 0.5 if wz < 0 else 0.44 * math.pi * 0.5
    prev_ring = None
    for si in range(segs_r + 1):
        ang = (si / float(segs_r)) * a_max
        cx_r = -(8.25 - r_rib * (1.0 - math.cos(ang)))
        cy_r = y_sp + r_rib * math.sin(ang)
        nx_r, ny_r = math.cos(ang), -math.sin(ang)
        hw_z = 0.34
        d_rib = 0.36
        ring = [
            bm_ch_stone.verts.new(g2b(cx_r, cy_r, wz - hw_z)),
            bm_ch_stone.verts.new(g2b(cx_r, cy_r, wz + hw_z)),
            bm_ch_stone.verts.new(g2b(cx_r - nx_r * d_rib, cy_r - ny_r * d_rib, wz + hw_z)),
            bm_ch_stone.verts.new(g2b(cx_r - nx_r * d_rib, cy_r - ny_r * d_rib, wz - hw_z)),
        ]
        if prev_ring is not None:
            for k in range(4):
                k1 = (k + 1) % 4
                bm_ch_stone.faces.new((prev_ring[k], prev_ring[k1], ring[k1], ring[k]))
        else:
            bm_ch_stone.faces.new((ring[0], ring[3], ring[2], ring[1]))
        prev_ring = ring
    bm_ch_stone.faces.new((prev_ring[0], prev_ring[1], prev_ring[2], prev_ring[3]))

# Two organic weathered fallen curved vault masonry chunks HALF-BURIED inside the pouring eastern sand!
for fx, fy, fz, sx, sy, sz, yaw_f in [
    (7.35, 0.85, -4.1, 1.35, 0.55, 1.15,  0.42),
    (7.65, 1.15, -0.8, 1.45, 0.62, 1.25, -0.35),
]:
    res = bmesh.ops.create_icosphere(bm_ch_stone, subdivisions=2, radius=1.0)
    cyw, syw = math.cos(yaw_f), math.sin(yaw_f)
    for v in res['verts']:
        lx, ly, lz = v.co.x * sx, v.co.z * sy, v.co.y * sz
        n = hash_noise(lx * 2.1 + fx, ly * 2.5, lz * 2.1 + fz)
        lx *= (1.0 + 0.18 * n)
        ly *= (0.78 + 0.20 * n)
        lz *= (1.0 + 0.18 * n)
        rx = lx * cyw + lz * syw
        rz = -lx * syw + lz * cyw
        v.co = g2b(fx + rx, fy + ly, fz + rz)

for bm_c, cname, cmat, cref, vcol in [
    (bm_ch_stone, 'chamber-vault__sandstone',     sandstone_mat, 'buried-bedrock__sandstone',    (0.84, 0.80, 0.75, 1.0)),
    (bm_ch_brick, 'chamber-vault__earthen-brick', earthen_mat,   'rear-sanctuary__earthen-brick', (0.88, 0.84, 0.80, 1.0)),
    (bm_ch_dark,  'deep-vault-shell__basalt',     basalt_mat,    'buried-backwall__basalt',       (0.02, 0.02, 0.025, 1.0)),
]:
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    for f in bm_c.faces:
        f.smooth = (cname != 'deep-vault-shell__basalt')
    assign_box_uv(bm_c, scale=0.34)
    me_c = bpy.data.meshes.new(cname)
    bm_c.to_mesh(me_c)
    bm_c.free()
    init_vertex_color_like(me_c, cref, vcol)
    me_c.materials.append(cmat)
    bpy.context.collection.objects.link(bpy.data.objects.new(cname, me_c))

for dn in ('deep-vault-piers__basalt', 'buried-backwall__basalt', 'buried-foundation__basalt'):
    obj = bpy.data.objects.get(dn)
    if obj and obj.data.color_attributes:
        ca = obj.data.color_attributes[0]
        for item in ca.data:
            item.color = (0.02, 0.02, 0.025, 1.0)

# 1C. CONTINUOUS RIPPLED DESERT SAND BURYING THE CHAMBER & POURING THROUGH THE BROKEN EASTERN ROOF!
bm_pour = bmesh.new()

# (i) Sweeping desert dune blanket resting cleanly ON TOP & BEHIND the buried rear roof (Z=-44..-9.45, X=-28..+28)
#     — front edge tucks solidly INTO the rear brick roof deck (Y=7.45 at Z=-9.45) with ZERO floating paper ribbon!
nx_d, nz_d = 40, 24
d_grid = []
for iz in range(nz_d + 1):
    tz = iz / float(nz_d)
    gz = -44.0 + tz * 34.55  # Z from -44.0 to -9.45 (strictly behind the rear sanctuary front wall at Z=-8.74!)
    row = []
    for ix in range(nx_d + 1):
        tx = ix / float(nx_d)
        gx = -28.0 + tx * 56.0
        # Smooth desert dune mountain rising naturally above the buried chamber (closes top of 390px & wide view cleanly!)
        back_hill = 9.2 * ((1.0 - tz) ** 1.30) + 1.8 * math.sin(gx * 0.13 + 0.6) * (1.0 - tz)
        # Tuck front lip cleanly down onto the rear roof deck at Z=-9.45 (Y~7.45) so zero gap ever appears!
        lip_t = max(0.0, (tz - 0.88) / 0.12)
        lip_tuck = -0.75 * (lip_t ** 1.4)
        # Saddle dip over the broken eastern breach (X=+6.5..+12) where sand funnels down through the roof hole!
        breach_funnel = -1.35 * math.exp(-(((gx - 9.0) / 3.8) ** 2 + ((gz - (-9.5)) / 3.2) ** 2))
        ripple = 0.20 * math.sin(gx * 0.42 + gz * 0.50) + 0.09 * math.sin(gx * 1.05 - gz * 1.25)
        gy = 8.15 + back_hill + lip_tuck + breach_funnel + ripple
        row.append(bm_pour.verts.new(g2b(gx, gy, gz)))
    d_grid.append(row)
for iz in range(nz_d):
    for ix in range(nx_d):
        f = bm_pour.faces.new((d_grid[iz][ix], d_grid[iz + 1][ix], d_grid[iz + 1][ix + 1], d_grid[iz][ix + 1]))
        f.smooth = True

# (ii) DRAMATIC SAND CASCADE POURING THROUGH THE BROKEN EASTERN ROOF BREACH (strictly X >= +5.8, clearing right lamassu!)
nx_c, nz_c = 28, 28
c_grid = []
for iz in range(nz_c + 1):
    tz = iz / float(nz_c)
    gz = -9.6 + tz * 16.4  # Z from -9.6 to +6.8
    row = []
    for ix in range(nx_c + 1):
        tx = ix / float(nx_c)  # 0 at eastern chamber floor (X~5.75..6.4) -> 1 high outer desert dune (X~22)
        # Two sweeping talus fans pouring right through the collapsed eastern roof gap (Z=-2.5 and Z=+0.8)!
        fan1 = math.exp(-((gz - (-2.6)) / 3.2) ** 2)
        fan2 = math.exp(-((gz - ( 0.8)) / 2.4) ** 2)
        # Keep Z < -4.2 cleanly outside X=6.35 so right guardian lamassu pedestal (X<=5.6) stays 100% unobstructed!
        lam_clear = 0.85 * math.exp(-((gz - (-5.8)) / 2.4) ** 2)
        x_foot = 6.25 - 0.65 * fan1 - 0.45 * fan2 + lam_clear
        gx = x_foot + tx * (22.0 - x_foot)
        base_slope = (tx ** 1.22) * (9.2 + 1.4 * fan1)
        ridge1 = 1.35 * fan1 * math.sin(tx * math.pi) * (1.0 - 0.30 * tx)
        ridge2 = 0.85 * fan2 * math.sin(tx * math.pi) * (1.0 - 0.30 * tx)
        rill = 0.08 * math.sin(gz * 2.8 + tx * 2.2) * math.sin(tx * math.pi) + 0.05 * math.cos(gx * 1.4 - gz * 1.8)
        gy = -0.14 + base_slope + ridge1 + ridge2 + rill
        if tx < 0.07:
            gy = -0.35 + (tx / 0.07) * (gy - (-0.35))
        row.append(bm_pour.verts.new(g2b(gx, gy, gz)))
    c_grid.append(row)
for iz in range(nz_c):
    for ix in range(nx_c):
        f = bm_pour.faces.new((c_grid[iz][ix], c_grid[iz + 1][ix], c_grid[iz + 1][ix + 1], c_grid[iz][ix + 1]))
        f.smooth = True

# (iii) Western buried dune overburden resting cleanly ON TOP of the curved western barrel vault (strictly X <= -7.6, ZERO overhanging paper edge!)
nx_w, nz_w = 18, 20
w_grid = []
for iz in range(nz_w + 1):
    tz = iz / float(nz_w)
    gz = -9.6 + tz * 16.0
    row = []
    for ix in range(nx_w + 1):
        tx = ix / float(nx_w)  # 0 outer western desert (-24) -> 1 tucked snugly into western vault crown (-7.55)
        gx = -24.0 + tx * 16.45
        rip = 0.14 * math.sin(gx * 0.55 + gz * 0.65) + 0.06 * math.cos(gx * 1.3 - gz * 1.1)
        # Slope cleanly down onto the outer curve of the brick vault (tucking into brick at tx=1, Y=5.9..6.5)
        tuck = -1.65 * (tx ** 3.2)
        gy = 11.2 - tx * 3.1 + tuck + rip
        row.append(bm_pour.verts.new(g2b(gx, gy, gz)))
    w_grid.append(row)
for iz in range(nz_w):
    for ix in range(nx_w):
        f = bm_pour.faces.new((w_grid[iz][ix], w_grid[iz + 1][ix], w_grid[iz + 1][ix + 1], w_grid[iz][ix + 1]))
        f.smooth = True

# (iv) Natural conical sand cascade pouring cleanly THROUGH the broken eastern roof gap (zero spike poking above brick!)
#      plus a subtle golden sand spill cresting over the rear-right roof breach so pouring sand reads on BOTH 390px phone & desktop!
nx_f, nz_f = 14, 14
f_grid = []
for iz in range(nz_f + 1):
    tz = iz / float(nz_f)  # 0 nestled in eastern breach lip (X=8.6, Y=4.35) -> 1 fanned onto chamber floor (X=5.45, Y=-0.10)!
    row = []
    for ix in range(nx_f + 1):
        tx = ix / float(nx_f)
        u_w = tx * 2.0 - 1.0
        half_z = 1.25 + tz * 2.55
        gz = -1.95 + u_w * half_z
        gx = 8.95 - tz * 3.55 + 0.30 * (u_w * u_w)
        cone_h = ((1.0 - tz) ** 1.12) * 4.55
        cross_dome = math.cos(u_w * math.pi * 0.5) ** 0.72
        gy = -0.18 + cone_h * (0.30 + 0.70 * cross_dome) + 0.05 * math.sin(gx * 2.4 + gz * 2.2)
        if abs(u_w) > 0.90:
            gy -= 0.28
        row.append(bm_pour.verts.new(g2b(gx, gy, gz)))
    f_grid.append(row)
for iz in range(nz_f):
    for ix in range(nx_f):
        f = bm_pour.faces.new((f_grid[iz][ix], f_grid[iz + 1][ix], f_grid[iz + 1][ix + 1], f_grid[iz][ix + 1]))
        f.smooth = True

bmesh.ops.recalc_face_normals(bm_pour, faces=bm_pour.faces)
bad_p = [f for f in bm_pour.faces if b2g(f.normal)[1] < 0]
if bad_p:
    bmesh.ops.reverse_faces(bm_pour, faces=bad_p)
assign_box_uv(bm_pour, scale=0.28)
me_pour = bpy.data.meshes.new('roof-sand-cascade__sand')
bm_pour.to_mesh(me_pour)
bm_pour.free()
init_vertex_color_like(me_pour, 'breach-sand__sand', (0.96, 0.93, 0.88, 1.0))
me_pour.materials.append(sand_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('roof-sand-cascade__sand', me_pour))


# ==============================================================================
# STEP 2: PALE WORN SANDSTONE 7x8 BATTLE FLOOR + GROUNDED WORN FRONT STONE STEPS!
# ==============================================================================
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
init_vertex_color_like(me_bed, 'court__sandstone', (0.90, 0.87, 0.82, 1.0))
me_bed.materials.append(sandstone_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('court-mortar-bed__sandstone', me_bed))

# Replace floating front plank steps & protruding black foundation slab with proper grounded worn stone steps!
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
# Solid front landing terrace buttressing the court front curb down to Y=-1.65
add_bevelled_box(bm_steps, -4.45, 4.45, -1.65, -0.075, 4.52, 5.52, bevel=0.045, segs=1)
for sgn in (-1, 1):
    x_in, x_out = (4.40, 6.45) if sgn > 0 else (-6.45, -4.40)
    add_bevelled_box(bm_steps, x_in, x_out, -1.65, -0.18, 4.55, 5.60, bevel=0.045, segs=1)

# Five solid grounded worn stone steps descending smoothly into drifted sand!
step_specs = [
    (3.15, -0.10, -0.24, 5.48, 5.98),
    (3.25, -0.24, -0.40, 5.94, 6.46),
    (3.38, -0.40, -0.57, 6.42, 6.96),
    (3.52, -0.57, -0.75, 6.92, 7.48),
    (3.68, -0.75, -0.94, 7.44, 8.02),
]
for hw, y_top, y_bot, z0, z1 in step_specs:
    add_bevelled_box(bm_steps, -hw, hw, -1.68, y_top, z0, z1, bevel=0.036, segs=1)

# Solid stepped flanking cheek-walls descending cleanly alongside the steps
for sgn in (-1, 1):
    x_a, x_b = (3.12, 3.88) if sgn > 0 else (-3.88, -3.12)
    add_bevelled_box(bm_steps, x_a, x_b, -1.68, 0.04, 5.45, 6.45, bevel=0.045, segs=1)
    x_a2, x_b2 = (3.24, 3.96) if sgn > 0 else (-3.96, -3.24)
    add_bevelled_box(bm_steps, x_a2, x_b2, -1.68, -0.24, 6.40, 7.35, bevel=0.045, segs=1)
    x_a3, x_b3 = (3.40, 4.08) if sgn > 0 else (-4.08, -3.40)
    add_bevelled_box(bm_steps, x_a3, x_b3, -1.68, -0.52, 7.30, 8.15, bevel=0.045, segs=1)

bmesh.ops.recalc_face_normals(bm_steps, faces=bm_steps.faces)
for v in bm_steps.verts:
    gx, gy, gz = b2g(v.co)
    if gy > -1.0 and 5.45 < gz < 8.10:
        wob = 0.012 * math.sin(gx * 2.3 + gz * 1.9) * math.cos(gx * 0.9 - gz * 2.7)
        foot_wear = 0.016 * math.exp(-(gx / 1.8) ** 2) if abs(gx) < 3.1 else 0.0
        v.co = g2b(gx, gy + wob - foot_wear, gz)

finalize_hard_surface(bm_steps, sharp_angle=0.52, scale=0.32)
me_steps = bpy.data.meshes.new('front-approach__sandstone')
bm_steps.to_mesh(me_steps)
bm_steps.free()
init_vertex_color_like(me_steps, 'court__sandstone', (0.94, 0.91, 0.87, 1.0))
me_steps.materials.append(sandstone_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('front-approach__sandstone', me_steps))

# Sweeping drifted sand apron burying the bottom front steps seamlessly into the desert floor!
bm_fsand = bmesh.new()
nx_s, nz_s = 26, 16
s_grid = []
for iz in range(nz_s + 1):
    tz = iz / float(nz_s)
    gz = 5.40 + tz * 10.60
    row = []
    for ix in range(nx_s + 1):
        tx = ix / float(nx_s)
        gx = -12.0 + tx * 24.0
        center_dip = -0.18 * math.exp(-(gx / 4.2) ** 2)
        side_bank = 0.38 * (1.0 - math.exp(-((max(0.0, abs(gx) - 3.6)) / 3.2) ** 2))
        z_slope = -0.65 * min(1.0, max(0.0, (gz - 7.5) / 8.0))
        under_tuck = -0.62 * max(0.0, min(1.0, (7.65 - gz) / 1.4)) * max(0.0, min(1.0, (4.4 - abs(gx)) / 0.8))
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
init_vertex_color_like(me_fsand, 'breach-sand__sand', (0.94, 0.91, 0.86, 1.0))
me_fsand.materials.append(sand_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('front-sand-apron__sand', me_fsand))


# ==============================================================================
# STEP 3: KEEP THE EXCELLENT INCISED-LAPIS CUNEIFORM TABLET OF DESTINIES!
# ==============================================================================
old_tg = bpy.data.objects.get('relics__tablet-glow')
if old_tg:
    bpy.data.objects.remove(old_tg, do_unlink=True)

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

tg_mat = bpy.data.materials.get('tablet-glow') or bpy.data.materials.new('tablet-glow')
tg_mat.use_nodes = True
nt = tg_mat.node_tree
nt.nodes.clear()
out_n = nt.nodes.new('ShaderNodeOutputMaterial')
bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
nt.links.new(bsdf.outputs['BSDF'], out_n.inputs['Surface'])

t_alb = load_tex(nt, 'tablet_albedo.png', 'sRGB')
t_nrm = load_tex(nt, 'tablet_normal.png', 'Non-Color')
t_orm = load_tex(nt, 'tablet_orm.png', 'Non-Color')
t_em = load_tex(nt, 'tablet_emissive.png', 'sRGB')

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
        f = bm_tab.faces.new((v00, v10, v11, v01))
        f.smooth = True
        for loop, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
            loop[uv_tab].uv = uv

bm_tab.normal_update()
bad = [f for f in bm_tab.faces if b2g(f.normal)[2] < 0]
if bad:
    bmesh.ops.reverse_faces(bm_tab, faces=bad)
bm_tab.normal_update()
me_tab = bpy.data.meshes.new('relics__tablet-glow')
bm_tab.to_mesh(me_tab)
bm_tab.free()
me_tab.materials.append(tg_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('relics__tablet-glow', me_tab))


# ==============================================================================
# STEP 4: KEEP ALL SCULPTED MESOPOTAMIAN ROYAL TREASURE HOARDS AROUND THE ROOM!
# ==============================================================================
bm_gold = bmesh.new()
bm_lapis = bmesh.new()
bm_wood = bmesh.new()


def xform_pt(lx, ly, lz, cx, cy, cz, yaw=0.0, tilt_x=0.0, tilt_z=0.0):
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


def add_lathed(bm, cx, y_base, cz, profile, segs=12, yaw=0.0, tilt_x=0.0, tilt_z=0.0, cap_top=False, cap_bot=True):
    rings = []
    for r, y in profile:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new(xform_pt(math.cos(a) * r, y, math.sin(a) * r, cx, y_base, cz, yaw, tilt_x, tilt_z)))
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


def add_handle_arc(bm, cx, y_base, cz, pts, radius=0.015, segs=5, yaw=0.0, tilt_x=0.0, tilt_z=0.0):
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
    add_lathed(bm_g, cx, y_base, cz, prof, segs=10, yaw=yaw, tilt_x=tilt_x, tilt_z=tilt_z)
    band = [(0.178 * s, 0.415 * s), (0.152 * s, 0.455 * s), (0.115 * s, 0.485 * s)]
    add_lathed(bm_lap, cx, y_base, cz, band, segs=10, yaw=yaw, tilt_x=tilt_x, tilt_z=tilt_z, cap_bot=False)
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
        add_lathed(bm_g, cx, yb, cz, prof, segs=10)


def add_gold_ingot(bm_g, cx, y_base, cz, yaw=0.0, sx=0.22, sy=0.068, sz=0.095):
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
    for k in (-1, 0, 1):
        ox = k * 0.115 * s
        add_gold_ingot(bm_g, cx + ox * math.cos(yaw), y_base, cz - ox * math.sin(yaw), yaw + math.pi / 2, 0.24 * s, 0.068 * s, 0.10 * s)
    for k in (-0.5, 0.5):
        ox = k * 0.118 * s
        add_gold_ingot(bm_g, cx + ox * math.cos(yaw), y_base + 0.066 * s, cz - ox * math.sin(yaw), yaw + math.pi / 2 + 0.06, 0.24 * s, 0.068 * s, 0.10 * s)
    add_gold_ingot(bm_g, cx, y_base + 0.132 * s, cz, yaw + 0.18, 0.24 * s, 0.068 * s, 0.10 * s)


def add_coin_mound(bm_g, cx, y_base, cz, rx=0.45, rz=0.38, h=0.22, seed=1, bm_lap=None):
    rng = random.Random(seed)
    rings_n, segs = 3, 10
    ring_vs = []
    for ri in range(1, rings_n + 1):
        t = ri / rings_n
        ring = []
        for si in range(segs):
            a = 2.0 * math.pi * si / segs
            rad_j = 1.0 + 0.16 * math.sin(a * 3.0 + seed) + 0.10 * math.cos(a * 5.0 - seed * 1.7)
            lx = math.cos(a) * rx * t * rad_j
            lz = math.sin(a) * rz * t * rad_j
            dome = math.cos(t * math.pi * 0.5) ** 0.95
            lump = 1.0 + 0.24 * math.sin(lx * 19.0 + seed) * math.cos(lz * 17.0 - seed)
            ly = max(0.0, h * dome * lump) if ri < rings_n else 0.0
            ring.append(bm_g.verts.new(g2b(cx + lx, y_base + ly, cz + lz)))
        ring_vs.append(ring)
    apex = bm_g.verts.new(g2b(cx, y_base + h * 0.98, cz))
    for si in range(segs):
        si1 = (si + 1) % segs
        f = bm_g.faces.new((apex, ring_vs[0][si], ring_vs[0][si1]))
        f.smooth = False
    for ri in range(len(ring_vs) - 1):
        for si in range(segs):
            si1 = (si + 1) % segs
            f = bm_g.faces.new((ring_vs[ri][si], ring_vs[ri + 1][si], ring_vs[ri + 1][si1], ring_vs[ri][si1]))
            f.smooth = False
    for k in range(8):
        a = rng.uniform(0, 2.0 * math.pi)
        d = rng.uniform(0.10, 0.72) if k < 5 else rng.uniform(0.78, 1.24)
        lx, lz = math.cos(a) * rx * d, math.sin(a) * rz * d
        ly = h * max(0.0, math.cos(min(1.0, d) * math.pi * 0.5) ** 0.95) * 0.92 if k < 5 else 0.0
        cr = rng.uniform(0.038, 0.062)
        ch = rng.uniform(0.022, 0.048)
        add_lathed(bm_g, cx + lx, y_base + ly, cz + lz, [(cr, 0.0), (cr, ch)], segs=6,
                   tilt_x=rng.uniform(-0.35, 0.35), tilt_z=rng.uniform(-0.35, 0.35), cap_top=True, cap_bot=False)
    if bm_lap is not None:
        for _ in range(3):
            a = rng.uniform(0, 2.0 * math.pi)
            d = rng.uniform(0.15, 0.60)
            lx, lz = math.cos(a) * rx * d, math.sin(a) * rz * d
            ly = h * math.cos(d * math.pi * 0.5) * 0.96
            gr = rng.uniform(0.028, 0.042)
            add_lathed(bm_lap, cx + lx, y_base + ly, cz + lz, [(gr * 0.7, 0.0), (gr, gr * 0.55), (gr * 0.4, gr * 0.95)], segs=6, cap_top=True, cap_bot=False)


def add_votive_shield(bm_g, bm_lap, cx, y_base, cz, yaw=0.0, tilt=0.25, r=0.36):
    segs = 12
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
    for i in range(8):
        a = 2.0 * math.pi * i / 8.0
        lx = math.cos(a) * r * 0.78
        ly = r * 0.94 + math.sin(a) * r * 0.78
        v_c = bm_lap.verts.new(xform_pt(lx, ly, 0.048, cx, y_base, cz, yaw, tilt_x=-tilt))
        stud_r = []
        for j in range(6):
            sa = 2.0 * math.pi * j / 6.0
            stud_r.append(bm_lap.verts.new(xform_pt(lx + math.cos(sa) * 0.032, ly + math.sin(sa) * 0.032, 0.022, cx, y_base, cz, yaw, tilt_x=-tilt)))
        for j in range(6):
            bm_lap.faces.new((stud_r[j], stud_r[(j + 1) % 6], v_c))


def add_open_coffer(bm_w, bm_g, bm_lap, cx, y_base, cz, yaw=0.0, scale=1.0, seed=10):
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

    t = 0.055 * s
    box_to(bm_w, -w / 2, w / 2, 0.0, t, -d / 2, d / 2)
    box_to(bm_w, -w / 2, w / 2, 0.0, h, -d / 2, -d / 2 + t)
    box_to(bm_w, -w / 2, w / 2, 0.0, h, d / 2 - t, d / 2)
    box_to(bm_w, -w / 2, -w / 2 + t, 0.0, h, -d / 2, d / 2)
    box_to(bm_w, w / 2 - t, w / 2, 0.0, h, -d / 2, d / 2)

    for sx_b in (-w / 2 - 0.01 * s, w / 2 - 0.055 * s):
        box_to(bm_g, sx_b, sx_b + 0.065 * s, 0.0, h + 0.01 * s, -d / 2 - 0.01 * s, d / 2 + 0.01 * s)
    box_to(bm_g, -w / 2 - 0.012 * s, w / 2 + 0.012 * s, h - 0.05 * s, h + 0.012 * s, d / 2 - 0.02 * s, d / 2 + 0.016 * s)
    box_to(bm_g, -0.07 * s, 0.07 * s, h * 0.42, h * 0.85, d / 2 - 0.01 * s, d / 2 + 0.025 * s)
    for sx_l in (-w * 0.24, w * 0.24):
        box_to(bm_lap, sx_l - 0.11 * s, sx_l + 0.11 * s, 0.08 * s, h - 0.09 * s, d / 2 - 0.01 * s, d / 2 + 0.016 * s)

    box_to(bm_w, -w / 2, w / 2, h, h + 0.08 * s, -d / 2, d / 2, lid_tilt=-1.12, lid_pivot=(0, h, -d / 2))
    for sx_b in (-w / 2 - 0.01 * s, 0.0 - 0.03 * s, w / 2 - 0.055 * s):
        box_to(bm_g, sx_b, sx_b + 0.06 * s, h - 0.005 * s, h + 0.09 * s, -d / 2 - 0.01 * s, d / 2 + 0.01 * s, lid_tilt=-1.12, lid_pivot=(0, h, -d / 2))

    add_coin_mound(bm_g, cx, y_base + h * 0.68, cz, rx=w * 0.44, rz=d * 0.40, h=0.14 * s, seed=seed, bm_lap=bm_lap)
    add_gold_ingot(bm_g, cx - 0.10 * s, y_base + h * 0.78, cz, yaw + 0.4, 0.18 * s, 0.055 * s, 0.08 * s)
    add_gold_ingot(bm_g, cx + 0.12 * s, y_base + h * 0.76, cz + 0.02 * s, yaw - 0.5, 0.17 * s, 0.055 * s, 0.08 * s)
    sp_x = cx + math.sin(yaw) * (d * 0.65)
    sp_z = cz + math.cos(yaw) * (d * 0.65)
    add_coin_mound(bm_g, sp_x, y_base, sp_z, rx=0.26 * s, rz=0.22 * s, h=0.055 * s, seed=seed + 3, bm_lap=bm_lap)


def add_royal_diadem(bm_g, bm_lap, cx, y_base, cz, scale=1.0):
    s = scale
    prof = [(0.145 * s, 0.0), (0.155 * s, 0.055 * s), (0.168 * s, 0.115 * s), (0.155 * s, 0.118 * s), (0.140 * s, 0.01 * s)]
    add_lathed(bm_g, cx, y_base, cz, prof, segs=14, cap_bot=False)
    add_lathed(bm_lap, cx, y_base, cz, [(0.158 * s, 0.035 * s), (0.163 * s, 0.078 * s)], segs=14, cap_bot=False)


# Place royal treasure hoards across dais, apron, flanking plinths, western vaults & eastern sand breach!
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

add_coin_mound(bm_gold, -2.85, -0.04, -5.35, rx=0.42, rz=0.35, h=0.18, seed=201)
add_amphora(bm_gold, bm_lapis, -3.10, -0.04, -5.25, scale=1.05, yaw=0.7, tilt_z=0.55)
add_bowl_stack(bm_gold, -2.55, -0.04, -5.55, count=3, scale=0.88)

add_coin_mound(bm_gold,  2.85, -0.04, -5.35, rx=0.42, rz=0.35, h=0.18, seed=202)
add_ingot_stack(bm_gold,  3.08, -0.04, -5.25, yaw=-0.4, scale=0.95)
add_chalice(bm_gold, bm_lapis,  2.55, -0.04, -5.55, scale=1.0)

for sgn in (-1, 1):
    add_chalice(bm_gold, bm_lapis, sgn * 4.42, 0.61, -2.68, scale=0.95)
    add_ingot_stack(bm_gold, sgn * 4.86, 0.61, -3.10, yaw=sgn * 0.3, scale=0.72)
    add_votive_shield(bm_gold, bm_lapis, sgn * 4.24, -0.14, -2.85, yaw=-sgn * 1.45, tilt=0.24, r=0.32)
    add_royal_diadem(bm_gold, bm_lapis, sgn * 4.92, 0.51, 0.30, scale=0.95)
    add_coin_mound(bm_gold, sgn * 4.46, 0.51, -0.08, rx=0.22, rz=0.20, h=0.09, seed=300 + sgn)
    add_amphora(bm_gold, bm_lapis, sgn * 4.45, -0.14, 0.88, scale=0.95, yaw=sgn * 0.5)
    add_coin_mound(bm_gold, sgn * 4.72, 0.41, 3.16, rx=0.34, rz=0.28, h=0.15, seed=310 + sgn)
    add_chalice(bm_gold, bm_lapis, sgn * 4.44, 0.41, 2.90, scale=0.92)
    add_ingot_stack(bm_gold, sgn * 4.88, 0.41, 2.86, yaw=sgn * 0.4, scale=0.76)

for idx, vz in enumerate((-4.10, -0.70, 2.70)):
    add_open_coffer(bm_wood, bm_gold, bm_lapis, -6.55, -0.22, vz, yaw=1.42 + idx * 0.12, scale=1.22, seed=400 + idx)
    add_coin_mound(bm_gold, -5.95, -0.22, vz + 0.35, rx=0.58, rz=0.52, h=0.28, seed=410 + idx)
    add_amphora(bm_gold, bm_lapis, -6.85, -0.22, vz - 0.55, scale=1.32, yaw=0.9)
    add_amphora(bm_gold, bm_lapis, -6.15, -0.22, vz - 0.65, scale=1.10, yaw=1.2, tilt_z=-1.15)
    add_ingot_stack(bm_gold, -6.20, -0.22, vz + 0.72, yaw=0.6, scale=1.12)
    add_votive_shield(bm_gold, bm_lapis, -6.85, -0.22, vz + 0.58, yaw=1.5, tilt=0.25, r=0.40)

add_open_coffer(bm_wood, bm_gold, bm_lapis, 5.75, 0.14, -3.95, yaw=-1.35, scale=1.12, seed=501)
add_coin_mound(bm_gold, 5.45, 0.06, -3.55, rx=0.52, rz=0.44, h=0.22, seed=502)
add_amphora(bm_gold, bm_lapis, 5.95, 0.24, -1.25, scale=1.25, yaw=-1.1, tilt_z=1.18)
add_coin_mound(bm_gold, 5.55, 0.08, -1.10, rx=0.48, rz=0.42, h=0.19, seed=503)
add_ingot_stack(bm_gold, 5.75, 0.12, 1.55, yaw=-0.7, scale=1.08)
add_open_coffer(bm_wood, bm_gold, bm_lapis, 5.85, 0.14, 2.25, yaw=-1.65, scale=1.10, seed=504)
add_votive_shield(bm_gold, bm_lapis, 6.18, 0.24, -2.05, yaw=-1.45, tilt=0.28, r=0.38)
add_bowl_stack(bm_gold, 5.65, 0.08, -0.25, count=4, scale=1.05)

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


# ==============================================================================
# STEP 5: REPLACE ALL 9 FLAT WHITE TRIANGLE FLAMES WITH SCULPTED VOLUMETRIC FIRE!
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
    bsdf_f.inputs['Emission Strength'].default_value = 1.25
    bsdf_f.inputs['Roughness'].default_value = 1.0
    bsdf_f.inputs['Metallic'].default_value = 0.0


def add_sculpted_flame_cluster(bm, cx, y_base, cz, height=0.25, radius=0.050, tongues=5, seed=1):
    uv_l = bm.loops.layers.uv.verify()
    rng = random.Random(seed)
    for ti in range(tongues):
        if ti == 0:
            ox, oz = 0.0, 0.0
            h_t = height
            r_t = radius
            lean_x = rng.uniform(-0.014, 0.014)
            lean_z = rng.uniform(-0.014, 0.014)
            curl_ang = rng.uniform(0, 2 * math.pi)
        else:
            ang = 2.0 * math.pi * (ti - 1) / max(1, tongues - 1) + rng.uniform(-0.25, 0.25)
            dist = radius * rng.uniform(0.45, 0.78)
            ox = math.cos(ang) * dist
            oz = math.sin(ang) * dist
            h_t = height * rng.uniform(0.58, 0.84)
            r_t = radius * rng.uniform(0.50, 0.72)
            lean_x = math.cos(ang) * radius * rng.uniform(0.42, 0.85)
            lean_z = math.sin(ang) * radius * rng.uniform(0.42, 0.85)
            curl_ang = ang + 1.1

        n_rings, segs = 5, 6
        rings = []
        for ri in range(n_rings):
            t = ri / float(n_rings)
            rad = r_t * math.sin(max(0.06, (1.0 - t) ** 0.75) * math.pi * 0.85) * (1.15 if t < 0.35 else (1.0 - t * 0.55))
            sway = (t * t) * 0.65 + 0.35 * math.sin(t * math.pi)
            sx = cx + ox + lean_x * sway + math.cos(curl_ang) * r_t * 0.34 * math.sin(t * math.pi * 1.4)
            sz = cz + oz + lean_z * sway + math.sin(curl_ang) * r_t * 0.34 * math.sin(t * math.pi * 1.4)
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
old_fl = bpy.data.objects.get('architecture__flame')
if old_fl:
    bpy.data.objects.remove(old_fl, do_unlink=True)

bm_fl = bmesh.new()
TREASURY_FLAMES = [
    (-6.00, 2.35, -3.30), (-6.00, 2.35,  0.10), (-6.00, 2.35,  3.50),
    ( 6.20, 2.24, -5.90), ( 6.20, 2.05, -2.30), ( 6.20, 1.64,  1.70), (6.20, 2.24, 4.70),
    (-2.45, 0.89, -5.00), ( 2.45, 0.89, -5.00),
]
for idx, (fx, fy, fz) in enumerate(TREASURY_FLAMES):
    add_sculpted_flame_cluster(bm_fl, fx, fy, fz, height=0.26, radius=0.052, tongues=5, seed=700 + idx)

bmesh.ops.recalc_face_normals(bm_fl, faces=bm_fl.faces)
me_fl = bpy.data.meshes.new('architecture__flame')
bm_fl.to_mesh(me_fl)
bm_fl.free()
me_fl.materials.append(flame_mat)
bpy.context.collection.objects.link(bpy.data.objects.new('architecture__flame', me_fl))


# ==============================================================================
# STEP 6: Merge ALL meshes strictly by material (1 mesh per material) + vary brown brick!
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
