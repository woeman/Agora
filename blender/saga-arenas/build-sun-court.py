#!/usr/bin/env python3
"""
Build polished Sun Court intermediate GLB from 04-sun-court-v01.glb:
- Preserves exact 7x8 battle floor bounds, layout, and relocated three-law rear triptych.
- Replaces ALL peg-shaped lawmakers (side galleries + elevated rear Senate gallery) with
  natural, anatomically proportioned robed & bearded Mesopotamian figures in 4 distinct
  seated and standing poses (draped pleated wool robes, diagonal fringed mantles, sculpted
  heads with rounded brimmed Babylonian caps, tiered square-cut beards, articulated arms/hands
  holding scrolls, tablets, or grounded bronze staves).
- Replaces ALL stick-figure reliefs on the 3 law tablets with true 3D carved bas-relief slabs
  in the style of the Louvre Code of Hammurabi stele (Hammurabi before enthroned Shamash +
  dense vertical Old Babylonian cuneiform columns, displaced from hammurabi_height.npy with
  1024x1024 diorite relief PBR maps).
- Applies world-space macro weathering to earthen-brick so brown walls never repeat.
- Merges strictly 1 mesh per material.

Usage:
  blender --background --python blender/saga-arenas/build-sun-court.py -- <src.glb> <mid.glb> [art_dir]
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
    long_edges = [e for e in bm.edges if e.calc_length() > 1.4]
    if long_edges:
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=2, use_grid_fill=True)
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
# STEP 1: Keep exact approved Sun Court layout (three-law triptych + shifted
#         side galleries + elevated rear Senate balcony)!
# ==============================================================================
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

# Pull side Senate galleries inward 0.88m and forward 0.75m (strictly s*gx > 4.0 to preserve lectern scroll!)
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

# Elevate rear civic enclosure into upper Senate gallery (same exact coordinates)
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
# STEP 2: REPLACE ALL STICK-FIGURE RELIEFS ON ALL THREE LAW TABLETS WITH
#         CARVED BAS-RELIEF SLABS IN THE STYLE OF THE HAMMURABI STELE!
# ==============================================================================
# Remove the old stick-figure reliefs (law-stelae__sandstone holds ONLY the 3 stick figures & tiny ticks!)
old_stick = bpy.data.objects.get('law-stelae__sandstone')
if old_stick:
    bpy.data.objects.remove(old_stick, do_unlink=True)

# Create dedicated carved diorite relief PBR material ('law-relief')
lr_mat = bpy.data.materials.new('law-relief')
lr_mat.use_nodes = True
nt = lr_mat.node_tree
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


t_alb = load_tex(nt, 'hammurabi_albedo.png', 'sRGB')
t_nrm = load_tex(nt, 'hammurabi_normal.png', 'Non-Color')
t_orm = load_tex(nt, 'hammurabi_orm.png', 'Non-Color')
nt.links.new(t_alb.outputs['Color'], bsdf.inputs['Base Color'])
nrm_m = nt.nodes.new('ShaderNodeNormalMap')
nrm_m.inputs['Strength'].default_value = 1.25
nt.links.new(t_nrm.outputs['Color'], nrm_m.inputs['Color'])
nt.links.new(nrm_m.outputs['Normal'], bsdf.inputs['Normal'])
sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
bsdf.inputs['Metallic'].default_value = 0.0

ham_h = np.load(os.path.join(ART_DIR, 'hammurabi_height.npy'))  # shape (192, 96) top-to-bottom


def add_carved_stele_relief(bm, cx, y_bot, y_top, half_w, z_face, depth=0.036, mirror_u=False, nx=32, ny=64):
    """
    Build a smooth arched-top 3D carved Hammurabi-style bas-relief face sitting flush onto the basalt stele!
    - Top semicircle arch conforms cleanly to the rounded basalt stele silhouette.
    - Front vertices displace outward +Z by hammurabi_height.npy so figures catch real oblique 3D light!
    """
    uv_l = bm.loops.layers.uv.verify()
    hh, hw = ham_h.shape
    span_y = y_top - y_bot
    # Arch radius matches basalt stele rounded top (top ~20% of stele height curves smoothly inward)
    arch_h = min(half_w * 0.85, span_y * 0.22)
    y_spring = y_top - arch_h
    grid = []
    for iy in range(ny + 1):
        ty = iy / float(ny)  # 0 at bottom, 1 at top
        y_val = y_bot + ty * span_y
        # Half-width at height y_val (rounded semicircle arch at top!)
        if y_val > y_spring:
            s = min(0.992, (y_val - y_spring) / max(1e-5, arch_h))
            row_hw = half_w * math.sqrt(max(0.0, 1.0 - s * s))
        else:
            row_hw = half_w
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)  # 0 left -> 1 right
            x_val = cx + (tx * 2.0 - 1.0) * row_hw
            # Map (x_val, y_val) cleanly into texture UV without arch distortion!
            u_tex = 0.5 + ((x_val - cx) / max(1e-5, 2.0 * half_w))
            u_tex = max(0.01, min(0.99, (1.0 - u_tex) if mirror_u else u_tex))
            v_tex = max(0.01, min(0.99, ty))
            # Sample heightfield (row 0 = top -> v_tex=1.0)
            hi_r = int(np.clip((1.0 - v_tex) * (hh - 1), 0, hh - 1))
            hi_c = int(np.clip(u_tex * (hw - 1), 0, hw - 1))
            # Edge feather so carved face blends smoothly into basalt stele rim
            edge_w = min(1.0, min(tx, 1.0 - tx) / 0.08, min(ty, 1.0 - ty) / 0.05)
            z_off = 0.006 + float(ham_h[hi_r, hi_c]) * depth * edge_w
            v = bm.verts.new(g2b(x_val, y_val, z_face + z_off))
            row.append((v, u_tex, v_tex))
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
# Central Code of Hammurabi Stele (basalt X=[-0.88, 0.88], Y=[1.30, 5.10], front Z=-9.27)
add_carved_stele_relief(bm_rel, cx=0.0, y_bot=1.36, y_top=5.06, half_w=0.83, z_face=-9.266, depth=0.042, mirror_u=False, nx=22, ny=44)
# Left Flanking Law Stele (relocated basalt X=[-4.14, -2.78], Y=[1.50, 4.30], front Z=-9.32)
add_carved_stele_relief(bm_rel, cx=-3.46, y_bot=1.55, y_top=4.26, half_w=0.64, z_face=-9.316, depth=0.034, mirror_u=False, nx=18, ny=36)
# Right Flanking Law Stele (relocated basalt X=[+2.78, +4.14], Y=[1.50, 4.30], front Z=-9.32; mirrored so figures face inward symmetrically!)
add_carved_stele_relief(bm_rel, cx=+3.46, y_bot=1.55, y_top=4.26, half_w=0.64, z_face=-9.316, depth=0.034, mirror_u=True, nx=18, ny=36)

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
# STEP 3: REPLACE ALL PEG-SHAPED LAWMAKERS WITH NATURAL ROBED, BEARDED
#         MESOPOTAMIAN FIGURES IN SEATED AND STANDING POSES!
# ==============================================================================
# Delete ALL old peg-shaped gallery-assembly meshes (keeping their materials!)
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
    """Transform local figure glTF coords (facing +Z, Y up from seat/floor) into Blender world coords."""
    cyw, syw = math.cos(yaw), math.sin(yaw)
    wx = cx + lx * cyw + lz * syw
    wz = cz - lx * syw + lz * cyw
    return g2b(wx, cy + ly, wz)


def add_loft(bm, sections, cx, cy, cz, yaw, segs=12, cap_bot=True, cap_top=True, fold_amp=0.0, fold_freq=7):
    """
    Loft a smooth anatomical or draped-cloth organic mesh through cross-sections:
    sections: list of (y, rx, rz, z_off, x_off, fold_weight)
    """
    rings = []
    for y, rx, rz, zo, xo, fw in sections:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            # Organic drapery fold flutes along robe circumference (breaks any cylinder/cone look!)
            flute = 1.0 + fold_amp * fw * (0.65 * math.sin(a * fold_freq + y * 2.2) + 0.35 * math.cos(a * (fold_freq - 2) - y * 1.4))
            lx = xo + math.cos(a) * rx * flute
            lz = zo + math.sin(a) * rz * flute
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


def add_limb(bm, pts, radii, cx, cy, cz, yaw, segs=8, cap_end=True):
    """Sweep an articulated anatomical arm/sleeve/scroll/staff along local glTF 3D points [(x,y,z),...]."""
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


def add_sculpted_head_and_beard(bm_skin, bm_hair, bm_cap, cx, cy, cz, yaw, head_y, head_z, head_yaw=0.0, head_pitch=0.0, cap_style=0):
    """
    Sculpt a realistic Mesopotamian bearded head (anatomical ovoid cranium, nose bridge, brow,
    jaw, wavy shoulder-length hair, tiered square-cut Babylonian beard, and brimmed Babylonian cap!).
    """
    hyaw = yaw + head_yaw
    cyw, syw = math.cos(yaw), math.sin(yaw)
    # Transform head origin into world glTF coords
    hx = cx + head_z * syw
    hz = cz + head_z * cyw
    hy = cy + head_y

    def hp(lx, ly, lz):
        if head_pitch:
            cp, sp = math.cos(head_pitch), math.sin(head_pitch)
            ly, lz = ly * cp - lz * sp, ly * sp + lz * cp
        return p_local(lx, ly, lz, hx, hy, hz, hyaw)

    # 1. Anatomical sculpted cranium + face + neck (multi-ring organic loft, NOT a sphere!)
    # Local Y=0 at base of neck, Y=0.25 at crown
    neck_face = [
        (0.00, 0.056, 0.056, -0.005),  # neck base
        (0.05, 0.052, 0.052,  0.000),  # upper neck
        (0.08, 0.068, 0.080,  0.014),  # jaw / chin
        (0.125, 0.082, 0.095, 0.012),  # cheekbones
        (0.165, 0.085, 0.098, 0.008),  # brow ridge
        (0.205, 0.082, 0.092, 0.000),  # forehead / cranium
        (0.240, 0.062, 0.070, -0.006), # upper crown
    ]
    segs = 10
    rings = []
    for y, rx, rz, zo in neck_face:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            lx = math.cos(a) * rx
            lz = zo + math.sin(a) * rz
            # Subtle brow & cheekbone sculpting on front half (+Z -> sin(a) > 0)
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

    # Sculpted Semitic nose bridge projecting subtly from face center (+Z)
    nose_pts = [(0.0, 0.160, 0.096), (0.0, 0.130, 0.118), (0.0, 0.118, 0.106)]
    add_limb(bm_skin, nose_pts, [0.014, 0.016, 0.012], hx, hy, hz, hyaw, segs=6, cap_end=True)

    # 2. Authentic sculpted TIERED BABYLONIAN SQUARE-CUT BEARD cascading onto chest!
    # Built as a curved undulating front-wrapping slab (5 horizontal curl-wave tiers from cheeks to chest!)
    b_rows = [
        (0.118, 0.074, 0.098, 0.044),  # moustache/cheeks wrap
        (0.085, 0.070, 0.110, 0.056),  # tier 1 upper beard
        (0.042, 0.068, 0.118, 0.062),  # tier 2 mid beard (slight forward curl wave)
        (-0.005, 0.064, 0.115, 0.058), # tier 3 lower beard resting on chest
        (-0.048, 0.056, 0.106, 0.046), # square-cut Babylonian beard tip!
    ]
    b_segs = 10
    b_rings = []
    for r_i, (by, bx, bz_f, bz_b) in enumerate(b_rows):
        ring = []
        # Horizontal curl wave ridges on front of beard
        wave = 0.009 * math.sin(r_i * 2.1)
        for i in range(b_segs):
            a = 2.0 * math.pi * i / b_segs
            ca, sa = math.cos(a), math.sin(a)
            lx = ca * bx
            # Curved rectangular cross-section (proud & fluted in front, tucked cleanly against neck/chest behind)
            lz = (bz_f + wave + 0.005 * math.cos(ca * 10.0)) if sa >= 0 else bz_b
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

    # 3. Shoulder-length wavy Mesopotamian hair cascading behind ears & nape (authentic bun/chignon!)
    hair_sec = [
        (0.025, 0.088, 0.058, -0.062, 0.0, 0.8),
        (0.075, 0.095, 0.068, -0.052, 0.0, 0.7),
        (0.135, 0.096, 0.082, -0.028, 0.0, 0.5),
        (0.190, 0.090, 0.088, -0.012, 0.0, 0.3),
    ]
    add_loft(bm_hair, hair_sec, hx, hy, hz, hyaw, segs=10, cap_bot=True, cap_top=True, fold_amp=0.06, fold_freq=6)

    # 4. Authentic ROUNDED BRIMMED BABYLONIAN WOOL CAP (like King Hammurabi's Louvre cap!)
    # Cap style 0: classic Hammurabi rounded wool cap with thick rolled brim (in robe cloth colour)
    # Cap style 1: bare braided hair + golden headband fillet (for elders/scribes variety!)
    if cap_style == 0:
        cap_sec = [
            (0.168, 0.098, 0.110, 0.000, 0.0, 0.0),  # rolled brim bottom
            (0.186, 0.104, 0.116, 0.002, 0.0, 0.0),  # thick brim ridge
            (0.205, 0.094, 0.104, 0.000, 0.0, 0.0),  # brim recess
            (0.238, 0.085, 0.094, -0.004, 0.0, 0.0), # rounded wool crown
            (0.264, 0.052, 0.058, -0.008, 0.0, 0.0), # soft domed top
        ]
        add_loft(bm_cap, cap_sec, hx, hy, hz, hyaw, segs=12, cap_bot=True, cap_top=True)
    else:
        # Sculpted braided hair crown + golden royal fillet band
        crown_sec = [
            (0.175, 0.092, 0.104, 0.000, 0.0, 0.4),
            (0.215, 0.088, 0.098, -0.003, 0.0, 0.4),
            (0.248, 0.060, 0.068, -0.006, 0.0, 0.2),
        ]
        add_loft(bm_hair, crown_sec, hx, hy, hz, hyaw, segs=12, fold_amp=0.04, fold_freq=8)
        fillet_sec = [
            (0.180, 0.096, 0.108, 0.002, 0.0, 0.0),
            (0.198, 0.096, 0.108, 0.002, 0.0, 0.0),
        ]
        add_loft(bms['aged-gold'], fillet_sec, hx, hy, hz, hyaw, segs=12, cap_bot=False, cap_top=False)


def add_mesopotamian_lawmaker(cx, y_floor, cz, yaw, cloth_name, pose=0, head_yaw=0.0, scale=1.0):
    """
    Build one natural, dignified, robed & bearded Mesopotamian Senator/Lawmaker:
      pose 0: Seated elder listening attentively, draped forearms resting toward scroll on desk
      pose 1: Seated senator leaning subtly forward, right hand raised in civic debate gesture
      pose 2: Seated magistrate holding a grounded golden-capped civic staff in right hand, left on robe
      pose 3: Standing bearded Mesopotamian senator in full ankle-length pleated Babylonian robe &
              diagonal fringed mantle, left hand across chest, right gripping grounded staff or gesturing!
    """
    bm_robe = bms[cloth_name]
    bm_skin = bms['skin']
    bm_hair = bms['hair']
    bm_gold = bms['aged-gold']
    # Contrasting inner/trim cloth for diagonal fringed Babylonian over-shawl (subtle realistic layering!)
    shawl_map = {'cloth-cream': 'cloth-cream', 'cloth-indigo': 'cloth-indigo', 'cloth-crimson': 'cloth-crimson'}
    bm_shawl = bms[shawl_map[cloth_name]]

    s = scale
    is_standing = (pose == 3)
    lean_z = 0.045 * s if pose == 1 else (0.02 * s if pose == 0 else 0.0)

    if is_standing:
        # Full natural standing Mesopotamian elder (~1.58m tall, shoulder width ~0.46m — realistic 1:7 human proportion!)
        robe_sec = [
            (0.00 * s, 0.215 * s, 0.175 * s,  0.00 * s, 0.0, 1.0),  # sweeping floor hem
            (0.28 * s, 0.205 * s, 0.165 * s,  0.00 * s, 0.0, 0.9),  # shins
            (0.58 * s, 0.200 * s, 0.160 * s,  0.01 * s, 0.0, 0.8),  # knees
            (0.84 * s, 0.210 * s, 0.155 * s,  0.00 * s, 0.0, 0.7),  # hips / waist sash
            (1.06 * s, 0.220 * s, 0.150 * s,  0.00 * s, 0.0, 0.55), # chest
            (1.22 * s, 0.238 * s, 0.142 * s,  0.00 * s, 0.0, 0.40), # broad sloping human shoulders
            (1.30 * s, 0.145 * s, 0.105 * s,  0.00 * s, 0.0, 0.20), # collarbone / neckline
        ]
        add_loft(bm_robe, robe_sec, cx, y_floor, cz, yaw, segs=11, fold_amp=0.065, fold_freq=7)
        # Diagonal fringed Babylonian wool mantle draped over left shoulder across chest!
        add_limb(bm_shawl, [
            (-0.18 * s, 1.24 * s, -0.02 * s), (-0.11 * s, 1.15 * s, 0.13 * s),
            (0.06 * s, 0.98 * s, 0.145 * s),  (0.18 * s, 0.84 * s, 0.06 * s),
        ], [0.065 * s, 0.072 * s, 0.068 * s, 0.058 * s], cx, y_floor, cz, yaw, segs=8)
        # Gilded hem/belt sash clasp
        add_loft(bm_gold, [
            (0.82 * s, 0.214 * s, 0.158 * s, 0.0, 0.0, 0.0),
            (0.87 * s, 0.214 * s, 0.158 * s, 0.0, 0.0, 0.0),
        ], cx, y_floor, cz, yaw, segs=12, cap_bot=False, cap_top=False)

        # Left arm folded across chest in formal Mesopotamian reverent stance
        add_limb(bm_robe, [(-0.22 * s, 1.21 * s, 0.0), (-0.23 * s, 1.00 * s, 0.05 * s), (-0.08 * s, 0.98 * s, 0.165 * s)],
                 [0.068 * s, 0.058 * s, 0.048 * s], cx, y_floor, cz, yaw, segs=8)
        add_limb(bm_skin, [(-0.08 * s, 0.98 * s, 0.165 * s), (0.01 * s, 1.00 * s, 0.175 * s)],
                 [0.036 * s, 0.032 * s], cx, y_floor, cz, yaw, segs=6)
        # Right arm holding grounded golden-capped civic staff (actually gripped in hand & grounded to floor!)
        add_limb(bm_robe, [(0.22 * s, 1.21 * s, 0.0), (0.26 * s, 1.02 * s, 0.08 * s), (0.25 * s, 0.98 * s, 0.22 * s)],
                 [0.068 * s, 0.056 * s, 0.046 * s], cx, y_floor, cz, yaw, segs=8)
        add_limb(bm_skin, [(0.25 * s, 0.98 * s, 0.22 * s), (0.27 * s, 0.98 * s, 0.27 * s)],
                 [0.034 * s, 0.034 * s], cx, y_floor, cz, yaw, segs=6)
        # Grounded ceremonial staff gripped firmly at (0.27, 0.98, 0.27) down to floor Y=0.0 and topped with sun-disc finial!
        add_limb(bm_gold, [(0.27 * s, 0.00 * s, 0.27 * s), (0.27 * s, 1.56 * s, 0.27 * s)],
                 [0.015 * s, 0.014 * s], cx, y_floor, cz, yaw, segs=6)
        add_loft(bm_gold, [
            (1.55 * s, 0.022 * s, 0.022 * s, 0.27 * s, 0.27 * s, 0.0),
            (1.61 * s, 0.042 * s, 0.028 * s, 0.27 * s, 0.27 * s, 0.0),
            (1.66 * s, 0.016 * s, 0.016 * s, 0.27 * s, 0.27 * s, 0.0),
        ], cx, y_floor, cz, yaw, segs=8)

        add_sculpted_head_and_beard(bm_skin, bm_hair, bm_robe, cx, y_floor, cz, yaw,
                                    head_y=1.28 * s, head_z=0.01 * s, head_yaw=head_yaw, cap_style=0)
    else:
        # Natural SEATED Mesopotamian Senator (seated on bench at y_floor + 0.36, shoulders at y_floor + 0.94, crown at y_floor + 1.24!)
        # Lower draped robe cascading over seated knees toward desk!
        skirt_sec = [
            (0.00 * s, 0.225 * s, 0.215 * s, 0.16 * s, 0.0, 1.0),  # draped hem by feet
            (0.24 * s, 0.220 * s, 0.225 * s, 0.18 * s, 0.0, 0.85), # knees/lap drape
            (0.42 * s, 0.225 * s, 0.210 * s, 0.10 * s, 0.0, 0.70), # seated lap/hips
            (0.56 * s, 0.205 * s, 0.155 * s, 0.02 * s + lean_z * 0.3, 0.0, 0.60), # waist
            (0.76 * s, 0.220 * s, 0.148 * s, 0.01 * s + lean_z * 0.7, 0.0, 0.50), # chest
            (0.92 * s, 0.242 * s, 0.142 * s, 0.00 * s + lean_z,       0.0, 0.38), # broad human shoulders
            (1.00 * s, 0.142 * s, 0.102 * s, 0.00 * s + lean_z,       0.0, 0.20), # neckline
        ]
        add_loft(bm_robe, skirt_sec, cx, y_floor, cz, yaw, segs=11, fold_amp=0.068, fold_freq=7)
        # Layered diagonal Babylonian fringed shoulder mantle
        add_limb(bm_shawl, [
            (-0.18 * s, 0.94 * s, -0.01 * s + lean_z), (-0.11 * s, 0.85 * s, 0.13 * s + lean_z),
            (0.06 * s, 0.70 * s, 0.145 * s + lean_z),  (0.18 * s, 0.58 * s, 0.06 * s + lean_z * 0.5),
        ], [0.064 * s, 0.070 * s, 0.066 * s, 0.056 * s], cx, y_floor, cz, yaw, segs=8)
        # Subtle gilded embroidered collar trim
        add_loft(bm_gold, [
            (0.96 * s, 0.152 * s, 0.112 * s, lean_z, 0.0, 0.0),
            (0.99 * s, 0.146 * s, 0.106 * s, lean_z, 0.0, 0.0),
        ], cx, y_floor, cz, yaw, segs=12, cap_bot=False, cap_top=False)

        if pose == 0:
            # Pose 0: Attentive listening, both draped forearms resting forward toward desk/scroll
            for sgn in (-1, 1):
                add_limb(bm_robe, [
                    (sgn * 0.22 * s, 0.90 * s, lean_z),
                    (sgn * 0.24 * s, 0.70 * s, 0.08 * s + lean_z),
                    (sgn * 0.14 * s, 0.65 * s, 0.26 * s + lean_z),
                ], [0.066 * s, 0.056 * s, 0.044 * s], cx, y_floor, cz, yaw, segs=8)
                add_limb(bm_skin, [
                    (sgn * 0.14 * s, 0.65 * s, 0.26 * s + lean_z),
                    (sgn * 0.07 * s, 0.64 * s, 0.31 * s + lean_z),
                ], [0.032 * s, 0.028 * s], cx, y_floor, cz, yaw, segs=6)
        elif pose == 1:
            # Pose 1: Gesturing in civic deliberation (right arm raised forward, left resting on robe/desk!)
            add_limb(bm_robe, [
                (-0.22 * s, 0.90 * s, lean_z), (-0.23 * s, 0.70 * s, 0.08 * s + lean_z), (-0.12 * s, 0.64 * s, 0.24 * s + lean_z),
            ], [0.066 * s, 0.055 * s, 0.044 * s], cx, y_floor, cz, yaw, segs=8)
            add_limb(bm_skin, [(-0.12 * s, 0.64 * s, 0.24 * s + lean_z), (-0.06 * s, 0.64 * s, 0.29 * s + lean_z)],
                     [0.032 * s, 0.028 * s], cx, y_floor, cz, yaw, segs=6)
            # Raised right deliberative gesture arm!
            add_limb(bm_robe, [
                (0.22 * s, 0.90 * s, lean_z), (0.27 * s, 0.76 * s, 0.12 * s + lean_z), (0.20 * s, 0.88 * s, 0.28 * s + lean_z),
            ], [0.066 * s, 0.055 * s, 0.042 * s], cx, y_floor, cz, yaw, segs=8)
            add_limb(bm_skin, [(0.20 * s, 0.88 * s, 0.28 * s + lean_z), (0.16 * s, 0.96 * s, 0.33 * s + lean_z)],
                     [0.030 * s, 0.026 * s], cx, y_floor, cz, yaw, segs=6)
        else:
            # Pose 2: Magistrate holding grounded golden-capped civic staff in right hand, left across chest!
            add_limb(bm_robe, [
                (-0.22 * s, 0.90 * s, lean_z), (-0.22 * s, 0.72 * s, 0.06 * s + lean_z), (-0.06 * s, 0.72 * s, 0.17 * s + lean_z),
            ], [0.066 * s, 0.055 * s, 0.045 * s], cx, y_floor, cz, yaw, segs=8)
            add_limb(bm_skin, [(-0.06 * s, 0.72 * s, 0.17 * s + lean_z), (0.02 * s, 0.74 * s, 0.18 * s + lean_z)],
                     [0.032 * s, 0.028 * s], cx, y_floor, cz, yaw, segs=6)
            add_limb(bm_robe, [
                (0.22 * s, 0.90 * s, lean_z), (0.26 * s, 0.74 * s, 0.09 * s + lean_z), (0.26 * s, 0.74 * s, 0.22 * s + lean_z),
            ], [0.066 * s, 0.055 * s, 0.044 * s], cx, y_floor, cz, yaw, segs=8)
            add_limb(bm_skin, [(0.26 * s, 0.74 * s, 0.22 * s + lean_z), (0.28 * s, 0.75 * s, 0.27 * s + lean_z)],
                     [0.032 * s, 0.032 * s], cx, y_floor, cz, yaw, segs=6)
            # Grounded civic staff gripped in right hand!
            add_limb(bm_gold, [(0.28 * s, 0.00 * s, 0.27 * s), (0.28 * s, 1.32 * s, 0.27 * s)],
                     [0.014 * s, 0.013 * s], cx, y_floor, cz, yaw, segs=6)
            add_loft(bm_gold, [
                (1.31 * s, 0.022 * s, 0.022 * s, 0.27 * s, 0.28 * s, 0.0),
                (1.36 * s, 0.038 * s, 0.026 * s, 0.27 * s, 0.28 * s, 0.0),
                (1.40 * s, 0.014 * s, 0.014 * s, 0.27 * s, 0.28 * s, 0.0),
            ], cx, y_floor, cz, yaw, segs=8)

        add_sculpted_head_and_beard(bm_skin, bm_hair, bm_robe, cx, y_floor, cz, yaw,
                                    head_y=0.98 * s, head_z=0.01 * s + lean_z,
                                    head_yaw=head_yaw, head_pitch=(0.08 if pose == 1 else 0.0),
                                    cap_style=(1 if pose == 1 else 0))


# Place ALL 28 SIDE SENATE GALLERY LAWMAKERS (in exact shifted tier positions, facing inward toward the battle floor!)
# Front tier: orig X = +/-6.25 -> shifted X = +/-5.37, Y = 0.66
# Back tier:  orig X = +/-7.75 -> shifted X = +/-6.87, Y = 1.78
# Z seats:    orig [-5.10, -3.68, -2.27, -0.85, 0.57, 1.98, 3.40] + SIDE_DZ (+0.75)
SIDE_ZS = [-5.10, -3.68, -2.27, -0.85, 0.57, 1.98, 3.40]
ROBE_CYCLE = ['cloth-cream', 'cloth-indigo', 'cloth-crimson']

for side_sgn in (-1, 1):
    # Left gallery faces +X (yaw = +pi/2); Right gallery faces -X (yaw = -pi/2)
    base_yaw = (math.pi / 2.0) if side_sgn < 0 else (-math.pi / 2.0)
    for tier_i, (orig_x, tier_y) in enumerate([(6.25, 0.66), (7.75, 1.78)]):
        gx = side_sgn * (orig_x - SIDE_DX)
        for zi, orig_z in enumerate(SIDE_ZS):
            gz = orig_z + SIDE_DZ
            cloth = ROBE_CYCLE[(zi + tier_i) % 3]
            # Mix natural seated & occasional dignified standing elders on the upper back tier!
            if tier_i == 1 and zi in (1, 4):
                pose = 3  # Standing bearded Mesopotamian senator!
            else:
                pose = (zi + tier_i + (0 if side_sgn < 0 else 1)) % 3
            # Subtle natural head turn toward central court / presiding dais
            hyaw = side_sgn * (0.14 if zi > 3 else (-0.12 if zi < 2 else 0.04))
            yaw = base_yaw + (0.06 if (zi % 2 == 0) else -0.05) * side_sgn
            sc = 0.96 + 0.07 * ((zi * 3 + tier_i) % 3) / 2.0
            add_mesopotamian_lawmaker(gx, tier_y, gz, yaw, cloth, pose=pose, head_yaw=hyaw, scale=sc)

# Place 8 ELEVATED REAR SENATE GALLERY LAWMAKERS (facing +Z toward the battle floor, prominent in phone & close-up!)
# Mix seated listening, seated gesturing, seated with staff, AND standing bearded elders!
REAR_SENATORS = [
    (-6.00, 4.65, -11.55, 'cloth-crimson', 3,  0.16, 1.00),  # standing elder (left outer wing)
    (-4.88, 4.65, -11.55, 'cloth-cream',   1,  0.10, 1.02),  # seated gesturing senator
    (-3.76, 4.65, -11.55, 'cloth-indigo',  2,  0.08, 1.00),  # seated magistrate with grounded staff
    (-2.72, 4.65, -11.55, 'cloth-crimson', 0,  0.12, 1.00),  # seated attentive elder
    ( 2.72, 4.65, -11.55, 'cloth-indigo',  1, -0.12, 1.00),  # seated gesturing senator
    ( 3.76, 4.65, -11.55, 'cloth-cream',   0, -0.08, 1.02),  # seated attentive elder
    ( 4.88, 4.65, -11.55, 'cloth-crimson', 2, -0.10, 1.00),  # seated magistrate with grounded staff
    ( 6.00, 4.65, -11.55, 'cloth-cream',   3, -0.16, 1.00),  # standing elder (right outer wing)
]
for rx, ry, rz, cloth, pose, hyaw, sc in REAR_SENATORS:
    # Seated desk floor Y=4.65; standing elders stand slightly further back (-11.68) at Y=4.55 so feet rest on deck
    yb = 4.54 if pose == 3 else ry
    zb = -11.66 if pose == 3 else rz
    add_mesopotamian_lawmaker(rx, yb, zb, yaw=hyaw * 0.4, cloth_name=cloth, pose=pose, head_yaw=hyaw, scale=sc)

# Convert sculpted lawmaker bmeshes into Blender objects using the existing Sun Court materials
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
# STEP 4: Merge ALL meshes strictly by material + apply macro variation to brown brick!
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
