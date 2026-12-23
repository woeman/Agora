#!/usr/bin/env python3
"""
Rebuild Saga III · Buried Treasury as a fully underground drowned royal vault
deep below the Drowned Shrine — NO desert, NO sky, NO dunes, NO outside.

Supports both --mode greybox and --mode textured (default: textured with sharp CC0 PBR maps):
  - Exact 7x8 battle floor preserved (X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238])
    with unique 2048x2048 pale worn cold-limestone slabs (dark champions pop on 390px phone!)
  - Sharp wet dark limestone masonry (vault_stone) with flood tide-lines, salt crust & damp sheen
  - Worn carved Mesopotamian reliefs (carved_relief) on pier faces, rear niches & portal jambs
  - Stratified rough wet subterranean bedrock in the collapsed right corner (zero flat blocky shapes!)
  - Rich irregular half-sunk royal treasure hoards catching warm lamplight in cracked side alcoves
    split across tarnished-bronze, dull-gold, and broken-pottery (NEVER neat rows!)
  - Thinned/opened front vault ribs so camera sightlines stay wide and unobstructed on phones
  - Stronger Tablet of Destinies sacred amber glow inside its dark 3-tier corbelled recess
  - Soft uneven elongated cold shaft falling through a jagged broken ceiling fissure (NO hard theatre circle!)
  - 256-sample Cycles Metal GPU Lightmap + Contact AO embedded cleanly as WebP inside single GLB

Usage:
  blender --background --python blender/saga-arenas/rebuild-buried-treasury.py -- \\
    <orig.blend> <out_dir> [--tex-dir <pbr_dir>] [--samples 256] [--mode textured]
"""
import bmesh
import bpy
import math
import mathutils
import numpy as np
import os
import random
import sys
import time
from collections import deque


def parse_args():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    if len(args) < 2:
        raise SystemExit('Usage: rebuild-buried-treasury.py -- <orig.blend> <out_dir> [--tex-dir <dir>] [--samples 256] [--mode textured]')
    orig_blend = os.path.abspath(args[0])
    out_dir = os.path.abspath(args[1])
    tex_dir = os.path.abspath(args[args.index('--tex-dir') + 1]) if '--tex-dir' in args else None
    samples = int(args[args.index('--samples') + 1]) if '--samples' in args else 256
    mode = args[args.index('--mode') + 1] if '--mode' in args else ('textured' if tex_dir else 'greybox')
    return orig_blend, out_dir, tex_dir, samples, mode


ORIG_BLEND, OUT_DIR, TEX_DIR, BAKE_SAMPLES, BUILD_MODE = parse_args()
os.makedirs(OUT_DIR, exist_ok=True)


def g2b(gx, gy, gz):
    return mathutils.Vector((gx, -gz, gy))


def b2g(v):
    return (v.x, v.z, -v.y)


def hnoise(x, y, z, seed=0.0):
    a = math.sin(x * 1.31 + y * 2.17 - z * 0.97 + seed) * math.cos(z * 1.53 - x * 0.89 + y * 1.23)
    b = math.sin(x * 3.07 - z * 2.63 + y * 2.41 - seed * 1.7) * math.cos(y * 3.19 + x * 1.91)
    c = math.sin(z * 5.71 + x * 4.19 - y * 3.83 + seed * 0.6)
    return 0.55 * a + 0.30 * b + 0.15 * c


# ==============================================================================
# STEP 0: LOAD EXACT 7x8 FLOOR & TABLET OF DESTINIES, CLEAR OLD DESERT SCENE
# ==============================================================================
print(f'Step 0: Loading exact 7x8 floor & Tablet of Destinies from {ORIG_BLEND} (mode={BUILD_MODE})...')
bpy.ops.wm.open_mainfile(filepath=ORIG_BLEND)

keep_names = {'court__ritual-stone', 'treasury__tablet-glow'}
for o in list(bpy.data.objects):
    if o.name in keep_names:
        if o.parent:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
    else:
        bpy.data.objects.remove(o, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
for name in keep_names:
    bpy.data.objects[name].select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects['court__ritual-stone']
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

for _ in range(3):
    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)


# ==============================================================================
# STEP 1: SHARP PHOTOGRAPHIC PBR MATERIALS (CC0 + PROCEDURAL)
# ==============================================================================
print('Step 1: Building sharp PBR materials for Drowned Royal Vault...')


def build_pbr_mat(name, prefix, normal_strength=1.15, metallic_mult=1.0, use_vcol=False, double_sided=False):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    alb_p = os.path.join(TEX_DIR, f'{prefix}_albedo.png')
    nrm_p = os.path.join(TEX_DIR, f'{prefix}_normal.png')
    orm_p = os.path.join(TEX_DIR, f'{prefix}_orm.png')

    tex_alb = nt.nodes.new('ShaderNodeTexImage')
    img_a = bpy.data.images.load(alb_p, check_existing=True)
    img_a.colorspace_settings.name = 'sRGB'
    tex_alb.image = img_a

    if use_vcol:
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Color'
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        nt.links.new(tex_alb.outputs['Color'], mix.inputs[6])
        nt.links.new(vc.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    else:
        nt.links.new(tex_alb.outputs['Color'], bsdf.inputs['Base Color'])

    tex_nrm = nt.nodes.new('ShaderNodeTexImage')
    img_n = bpy.data.images.load(nrm_p, check_existing=True)
    img_n.colorspace_settings.name = 'Non-Color'
    tex_nrm.image = img_n
    nmap = nt.nodes.new('ShaderNodeNormalMap')
    nmap.inputs['Strength'].default_value = normal_strength
    nt.links.new(tex_nrm.outputs['Color'], nmap.inputs['Color'])
    nt.links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])

    tex_orm = nt.nodes.new('ShaderNodeTexImage')
    img_o = bpy.data.images.load(orm_p, check_existing=True)
    img_o.colorspace_settings.name = 'Non-Color'
    tex_orm.image = img_o
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tex_orm.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
    if metallic_mult > 0.0:
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    else:
        bsdf.inputs['Metallic'].default_value = 0.0
    return mat


def make_simple_mat(name, base_rgb, roughness=0.90, metalness=0.0, double_sided=False):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (*base_rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metalness
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


mat_floor = build_pbr_mat('ritual-stone', 'limestone_floor', normal_strength=0.95, metallic_mult=0.0, use_vcol=False)
mat_stone = build_pbr_mat('vault-stone', 'vault_stone', normal_strength=1.30, metallic_mult=0.0, use_vcol=True)
mat_relief = build_pbr_mat('carved-relief', 'carved_relief', normal_strength=1.40, metallic_mult=0.0, use_vcol=True)
mat_bedrock = build_pbr_mat('bedrock', 'bedrock', normal_strength=1.35, metallic_mult=0.0, use_vcol=True)
mat_silt = build_pbr_mat('silt', 'silt', normal_strength=1.15, metallic_mult=0.0, use_vcol=True)
mat_bronze = build_pbr_mat('tarnished-bronze', 'tarnished_bronze', normal_strength=1.10, metallic_mult=1.0, use_vcol=False)
mat_gold = build_pbr_mat('dull-gold', 'dull_gold', normal_strength=1.05, metallic_mult=1.0, use_vcol=False)
mat_pottery = build_pbr_mat('broken-pottery', 'broken_pottery', normal_strength=1.15, metallic_mult=0.0, use_vcol=False)
mat_lamps = build_pbr_mat('oil-lamps', 'oil_lamps', normal_strength=1.00, metallic_mult=1.0, use_vcol=False)

mat_flame = bpy.data.materials.new('flame')
mat_flame.use_nodes = True
nt_f = mat_flame.node_tree
nt_f.nodes.clear()
o_f = nt_f.nodes.new('ShaderNodeOutputMaterial')
b_f = nt_f.nodes.new('ShaderNodeBsdfPrincipled')
b_f.inputs['Base Color'].default_value = (1.0, 0.74, 0.30, 1.0)
b_f.inputs['Emission Color'].default_value = (1.0, 0.60, 0.14, 1.0)
b_f.inputs['Emission Strength'].default_value = 4.5
b_f.inputs['Roughness'].default_value = 0.8
nt_f.links.new(b_f.outputs['BSDF'], o_f.inputs['Surface'])

mat_water = make_simple_mat('water', (0.015, 0.025, 0.04), roughness=0.08, metalness=0.18)
mat_shaft = make_simple_mat('dust-shaft', (0.72, 0.86, 1.00), roughness=1.0, double_sided=True)
mat_motes = make_simple_mat('dust-motes', (0.80, 0.90, 1.00), roughness=1.0, double_sided=True)
mat_drips = make_simple_mat('drips', (0.55, 0.66, 0.78), roughness=0.15, double_sided=True)

# Assign 1:1 2048x2048 floor UVs to exact preserved 7x8 battle floor!
floor_obj = bpy.data.objects['court__ritual-stone']
floor_obj.data.materials.clear()
floor_obj.data.materials.append(mat_floor)
bm_fl = bmesh.new()
bm_fl.from_mesh(floor_obj.data)
uv_fl = bm_fl.loops.layers.uv.verify()
for f in bm_fl.faces:
    for lp in f.loops:
        gx, gy, gz = b2g(lp.vert.co)
        lp[uv_fl].uv = (min(1.0, max(0.0, (gx + 3.500) / 7.000)), min(1.0, max(0.0, (gz + 4.238) / 8.476)))
bm_fl.to_mesh(floor_obj.data)
bm_fl.free()
floor_obj.data.update()
fpts = [b2g(v.co) for v in floor_obj.data.vertices]
print(f'  Exact 7x8 floor preserved: X=[{min(p[0] for p in fpts):.3f},{max(p[0] for p in fpts):.3f}] Y=[{min(p[1] for p in fpts):.3f},{max(p[1] for p in fpts):.3f}] Z=[{min(p[2] for p in fpts):.3f},{max(p[2] for p in fpts):.3f}]')

# Reposition & scale the incised lapis & gold Tablet of Destinies into the dark rear recess (grand focal presence!)
tablet_obj = bpy.data.objects['treasury__tablet-glow']
bm_tab = bmesh.new()
bm_tab.from_mesh(tablet_obj.data)
t_pts = [b2g(v.co) for v in bm_tab.verts]
tcx = 0.5 * (min(p[0] for p in t_pts) + max(p[0] for p in t_pts))
tcy = 0.5 * (min(p[1] for p in t_pts) + max(p[1] for p in t_pts))
tcz = 0.5 * (min(p[2] for p in t_pts) + max(p[2] for p in t_pts))
for v in bm_tab.verts:
    gx, gy, gz = b2g(v.co)
    v.co = g2b((gx - tcx) * 1.36, 2.78 + (gy - tcy) * 1.36, -8.32 + (gz - tcz) * 1.55)
bm_tab.to_mesh(tablet_obj.data)
bm_tab.free()
tablet_obj.data.update()
mat_tab = tablet_obj.data.materials[0]
for n in mat_tab.node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED':
        if 'Emission Strength' in n.inputs:
            n.inputs['Emission Strength'].default_value = 5.2
        if 'Roughness' in n.inputs:
            n.inputs['Roughness'].default_value = 0.45
        if 'Metallic' in n.inputs:
            n.inputs['Metallic'].default_value = 0.14


# ==============================================================================
# GEOMETRY HELPERS (OUTWARD-GUARANTEED STONE, ARCHES, STRATIFIED ROCK, HOARD)
# ==============================================================================
def add_stone_block(bm, x0, x1, y0, y1, z0, z1, bevel=0.042, segs=1, jitter=0.013, seed=1, wear_dip=0.0):
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1)
    sx, sy, sz = abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)
    if sx < 1e-4 or sy < 1e-4 or sz < 1e-4:
        return
    bmt = bmesh.new()
    res = bmesh.ops.create_cube(bmt, size=1.0)
    verts = res['verts']
    for v in verts:
        v.co = g2b(cx + v.co.x * sx, cy + v.co.z * sy, cz - v.co.y * sz)
    edges = list({e for v in verts for e in v.link_edges})
    if bevel > 0:
        b = min(bevel, sx * 0.26, sy * 0.26, sz * 0.26)
        bmesh.ops.bevel(bmt, geom=edges, offset=b, segments=segs, affect='EDGES', clamp_overlap=True)
    if jitter > 0 or wear_dip > 0:
        rr = random.Random(seed)
        for v in bmt.verts:
            gx, gy, gz = b2g(v.co)
            if jitter > 0:
                gx += rr.uniform(-jitter, jitter)
                gy += rr.uniform(-jitter * 0.7, jitter * 0.7)
                gz += rr.uniform(-jitter, jitter)
            if wear_dip > 0 and gy > cy:
                t_mid = max(0.0, 1.0 - abs(gx - cx) / max(0.2, sx * 0.45))
                gy -= wear_dip * (t_mid ** 1.4)
            v.co = g2b(gx, gy, gz)
    bmesh.ops.recalc_face_normals(bmt, faces=bmt.faces)
    bmt.verts.ensure_lookup_table()
    vmap = {v.index: bm.verts.new(v.co) for v in bmt.verts}
    for f in bmt.faces:
        try:
            nf = bm.faces.new([vmap[v.index] for v in f.verts])
            nf.smooth = False
        except ValueError:
            pass
    bmt.free()


def add_pointed_arch_rib(bm, z_center, half_span, y_spring, y_apex, thickness_z, rib_depth,
                         n_segs=18, side_only=None, break_t=None, seed=10):
    rr = random.Random(seed)
    sides = (-1, 1) if side_only is None else (side_only,)
    for sgn in sides:
        t_max = break_t if (break_t is not None and sgn == 1) else (break_t if (break_t is not None and side_only == -1) else 1.0)
        steps = max(2, int(round(n_segs * 0.5 * t_max)))
        bmt = bmesh.new()
        ring_verts = []
        for k in range(steps + 1):
            t = (k / float(steps)) * t_max
            ang = t * (math.pi * 0.5)
            x_in = sgn * half_span * (1.0 - (math.sin(ang) ** 0.88) * 0.82 - t * 0.18)
            y_in = y_spring + (y_apex - y_spring) * (math.sin(ang) ** 0.76)
            t2 = min(1.0, t + 0.01)
            ang2 = t2 * (math.pi * 0.5)
            x2 = sgn * half_span * (1.0 - (math.sin(ang2) ** 0.88) * 0.82 - t2 * 0.18)
            y2 = y_spring + (y_apex - y_spring) * (math.sin(ang2) ** 0.76)
            tx, ty = x2 - x_in, y2 - y_in
            tl = math.hypot(tx, ty) or 1.0
            tx, ty = tx / tl, ty / tl
            nx, ny = (ty * sgn, -tx * sgn)
            if ny < 0 and t > 0.35:
                nx, ny = -nx, -ny
            j = 0.03 if (break_t is not None and k == steps) else 0.015
            ox, oy = x_in + nx * rib_depth, y_in + ny * rib_depth
            hz = thickness_z * 0.5
            v0 = bmt.verts.new(g2b(x_in + rr.uniform(-j, j), y_in + rr.uniform(-j, j), z_center - hz))
            v1 = bmt.verts.new(g2b(x_in + rr.uniform(-j, j), y_in + rr.uniform(-j, j), z_center + hz))
            v2 = bmt.verts.new(g2b(ox + rr.uniform(-j, j), oy + rr.uniform(-j, j), z_center + hz))
            v3 = bmt.verts.new(g2b(ox + rr.uniform(-j, j), oy + rr.uniform(-j, j), z_center - hz))
            ring_verts.append((v0, v1, v2, v3))
        for k in range(len(ring_verts) - 1):
            a0, a1, a2, a3 = ring_verts[k]
            b0, b1, b2, b3 = ring_verts[k + 1]
            for quad in [(a0, a1, b1, b0), (a1, a2, b2, b1), (a2, a3, b3, b2), (a3, a0, b0, b3)]:
                try:
                    bmt.faces.new(quad)
                except ValueError:
                    pass
        for cap in (ring_verts[0], tuple(reversed(ring_verts[-1]))):
            try:
                bmt.faces.new(cap)
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(bmt, faces=bmt.faces)
        bmt.verts.ensure_lookup_table()
        vmap = {v.index: bm.verts.new(v.co) for v in bmt.verts}
        for f in bmt.faces:
            try:
                nf = bm.faces.new([vmap[v.index] for v in f.verts])
                nf.smooth = False
            except ValueError:
                pass
        bmt.free()


def add_corbelled_alcove_arch(bm, x_inner, x_outer, z_c, half_w, y_spring, y_top, seed=1):
    n_courses = 6
    for ci in range(n_courses):
        t0, t1 = ci / float(n_courses), (ci + 1) / float(n_courses)
        y0, y1 = y_spring + t0 * (y_top - y_spring), y_spring + t1 * (y_top - y_spring) + 0.01
        span_left = half_w * (1.0 - (t0 ** 0.85) * 0.82)
        if ci < n_courses - 1:
            for sz in (-1, 1):
                za, zb = z_c + sz * span_left, z_c + sz * (half_w + 0.35)
                add_stone_block(bm, min(x_inner, x_outer), max(x_inner, x_outer), y0, y1,
                                min(za, zb), max(za, zb), bevel=0.034, jitter=0.013, seed=seed + ci * 7 + sz)
        else:
            add_stone_block(bm, min(x_inner, x_outer), max(x_inner, x_outer), y0, y1 + 0.30,
                            z_c - half_w - 0.35, z_c + half_w + 0.35, bevel=0.040, jitter=0.015, seed=seed + 99)


def add_rough_bedrock_mass(bm, cx, cy, cz, rx, ry, rz, subdiv=3, seed=1, flat_bottom_y=None, disp_scale=0.38, smooth_faces=True):
    """Rugged fractured subterranean limestone bedrock cliff (high-res organic strata, ZERO blocky low-poly flats!)."""
    bmt = bmesh.new()
    bmesh.ops.create_cube(bmt, size=2.0)
    bmesh.ops.subdivide_edges(bmt, edges=list(bmt.edges), cuts=max(4, subdiv + 4), use_grid_fill=True)
    for v in bmt.verts:
        ux, uy, uz = v.co.x, v.co.z, -v.co.y
        # Normalize cube surface gently toward rounded rock volume before sculpting sharp sedimentary rock strata!
        rlen = max(0.75, math.sqrt(ux * ux + uy * uy + uz * uz))
        sx_u, sy_u, sz_u = ux / rlen * 1.12, uy / rlen * 1.08, uz / rlen * 1.12
        s_band = math.sin(sy_u * 8.5 + sx_u * 2.1 + seed) * 0.22 + math.sin(sy_u * 18.0 - sz_u * 2.8 + seed * 1.9) * 0.10
        fissure = -0.22 * math.exp(-((sz_u - 0.26 * math.sin(sy_u * 3.6 + seed)) / 0.26) ** 2)
        crag = 0.34 * hnoise(sx_u * 2.6, sy_u * 3.2, sz_u * 2.6, seed=seed) + 0.16 * hnoise(sx_u * 6.0, sy_u * 7.5, sz_u * 6.0, seed=seed + 11)
        taper = 0.90 - 0.16 * abs(sy_u)
        gx = cx + sx_u * rx * taper + (s_band + crag + fissure) * rx * disp_scale
        gy = cy + sy_u * ry + crag * ry * (disp_scale * 0.58)
        gz = cz + sz_u * rz * taper + (crag * 0.38 - s_band * 0.20) * rz * disp_scale * 1.8
        if flat_bottom_y is not None and gy < flat_bottom_y:
            gy = flat_bottom_y
        v.co = g2b(gx, gy, gz)
    bmesh.ops.recalc_face_normals(bmt, faces=bmt.faces)
    bmt.verts.ensure_lookup_table()
    vmap = {v.index: bm.verts.new(v.co) for v in bmt.verts}
    for f in bmt.faces:
        try:
            nf = bm.faces.new([vmap[v.index] for v in f.verts])
            nf.smooth = smooth_faces
        except ValueError:
            pass
    bmt.free()


def assign_world_triplanar_uv(bm, scale=0.44):
    # CRITICAL: Compute face normals FIRST so newly created bmesh faces don't have normal=(0,0,0)!
    bm.normal_update()
    uv_l = bm.loops.layers.uv.verify()
    for f in bm.faces:
        gnx, gny, gnz = b2g(f.normal)
        ax, ay, az = abs(gnx), abs(gny), abs(gnz)
        if ay >= ax and ay >= az:
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv_l].uv = (gx * scale, gz * scale)
        elif ax >= az:
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv_l].uv = (gz * scale, gy * scale)
        else:
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv_l].uv = (gx * scale, gy * scale)


def paint_flood_tideline_vcol(me, tide_y=0.68, base_tint=(1.0, 1.0, 1.0)):
    """
    Paint realistic subterranean flood history into vertex colors:
    - Dark wet algae/water-saturated stone from water level (Y=-0.22) up to tide_y (~0.68)
    - Pale calcareous salt-crust mineral band right along the high-water tide mark (Y ~ 0.65..0.98)
    - Subtle organic macro damp/mineral patina variation higher up the walls!
    """
    ca = me.color_attributes[0] if me.color_attributes else me.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index]
            gx, gy, gz = b2g(v.co)
            # Undulating high-water flood tide line!
            ty = tide_y + 0.14 * math.sin(gx * 0.65 + gz * 0.55) + 0.06 * math.cos(gx * 1.4 - gz * 1.2)
            # Wet dark flood soak below tide line
            wet = max(0.0, min(1.0, (ty - gy) / 0.85))
            # Pale chalky mineral salt crust right along the upper edge of the tide line!
            salt = math.exp(-((gy - (ty + 0.08)) / 0.22) ** 2) * (0.55 + 0.45 * math.sin(gx * 1.3 + gz * 1.1))
            # Macro weathered stone variation
            w = 0.94 + 0.09 * math.sin(gx * 0.45 + gy * 0.55 - gz * 0.38)
            r = base_tint[0] * w * (1.0 - wet * 0.44) + salt * 0.14
            g = base_tint[1] * w * (1.0 - wet * 0.41) + salt * 0.15
            b = base_tint[2] * w * (1.0 - wet * 0.36) + salt * 0.16
            ca.data[li].color = (min(1.0, max(0.28, r)), min(1.0, max(0.28, g)), min(1.0, max(0.32, b)), 1.0)


# ==============================================================================
# STEP 2: BUILD VAULT ARCHITECTURE (vault-stone) + CARVED RELIEFS (carved-relief)
# ==============================================================================
print('Step 2: Building subterranean vault masonry & carved Mesopotamian wall reliefs (thinned front ribs)...')
bm_stone = bmesh.new()
bm_relief = bmesh.new()

# 2A. WORN STONE CURB AROUND EXACT 7x8 FLOOR
for sgn in (-1, 1):
    x0, x1 = (3.50, 3.88) if sgn > 0 else (-3.88, -3.50)
    for bi in range(12):
        za = -4.34 + bi * (8.92 / 12)
        zb = -4.34 + (bi + 1) * (8.92 / 12) - 0.015
        add_stone_block(bm_stone, x0, x1, -0.58, 0.085, za, zb, bevel=0.036, jitter=0.009, seed=100 + sgn * 30 + bi)
for bi in range(11):
    xa = -3.86 + bi * (7.72 / 11)
    xb = -3.86 + (bi + 1) * (7.72 / 11) - 0.015
    add_stone_block(bm_stone, xa, xb, -0.58, 0.082, 4.24, 4.58, bevel=0.036, jitter=0.009, seed=200 + bi)
for sgn in (-1, 1):
    xa, xb = (2.42, 3.88) if sgn > 0 else (-3.88, -2.42)
    add_stone_block(bm_stone, xa, xb, -0.58, 0.085, -4.58, -4.24, bevel=0.036, jitter=0.009, seed=240 + sgn)
add_stone_block(bm_stone, -3.84, 3.84, -0.68, -0.145, -4.54, 4.54, bevel=0.02, jitter=0.0, seed=250)

# 2B. BROAD WORN FRONT STEPS & OPEN FOREGROUND THRESHOLD
front_steps = [
    (-4.20, 4.20, -0.02, 4.58, 5.26, 7),
    (-4.35, 4.35, -0.18, 5.24, 5.88, 7),
    (-4.50, 4.50, -0.35, 5.86, 6.52, 8),
    (-4.65, 4.65, -0.52, 6.50, 7.20, 8),
]
for si, (x_a, x_b, yt, z0, z1, nb) in enumerate(front_steps):
    w = (x_b - x_a) / nb
    for bi in range(nb):
        add_stone_block(bm_stone, x_a + bi * w + 0.01, x_a + (bi + 1) * w - 0.01, -0.85, yt, z0, z1,
                        bevel=0.038, jitter=0.011, wear_dip=0.016, seed=300 + si * 20 + bi)
for sgn in (-1, 1):
    xa, xb = (4.16, 4.82) if sgn > 0 else (-4.82, -4.16)
    add_stone_block(bm_stone, xa, xb, -0.85, 0.14, 4.56, 5.86, bevel=0.044, jitter=0.013, seed=380 + sgn)
    add_stone_block(bm_stone, xa, xb, -0.85, -0.06, 5.84, 7.22, bevel=0.044, jitter=0.013, seed=390 + sgn)
add_stone_block(bm_stone, -13.0, 13.0, -0.95, -0.48, -12.5, 16.5, bevel=0.0, jitter=0.0, seed=399)

# 2C. WORN ASCENDING STEPS TO TABLET OF DESTINIES
rear_steps = [
    (0.18, -4.35, -4.74), (0.37, -4.72, -5.12), (0.57, -5.10, -5.50),
    (0.77, -5.48, -5.88), (0.98, -5.86, -6.26), (1.20, -6.24, -6.66),
]
for si, (yt, zb, zf) in enumerate(rear_steps):
    w = 4.84 / 5.0
    for bi in range(5):
        add_stone_block(bm_stone, -2.42 + bi * w + 0.01, -2.42 + (bi + 1) * w - 0.01, -0.60, yt, zf, zb,
                        bevel=0.036, jitter=0.010, wear_dip=0.019, seed=420 + si * 15 + bi)
for sgn in (-1, 1):
    xa, xb = (2.40, 2.96) if sgn > 0 else (-2.96, -2.40)
    add_stone_block(bm_stone, xa - 0.06, xb + 0.06, -0.60, 0.44, -4.85, -4.25, bevel=0.038, jitter=0.010, seed=500 + sgn)
    add_stone_block(bm_stone, xa, xb, -0.60, 0.86, -5.75, -4.82, bevel=0.038, jitter=0.010, seed=510 + sgn)
    add_stone_block(bm_stone, xa, xb, -0.60, 1.38, -6.72, -5.72, bevel=0.038, jitter=0.010, seed=520 + sgn)

plat_x = [-3.15, -1.95, -0.65, 0.65, 1.95, 3.15]
for i in range(len(plat_x) - 1):
    add_stone_block(bm_stone, plat_x[i] + 0.012, plat_x[i + 1] - 0.012, -0.60, 1.24, -8.10, -6.64,
                    bevel=0.034, jitter=0.009, seed=540 + i)
add_stone_block(bm_stone, -2.60, 2.60, -0.60, 1.28, -11.60, -8.05, bevel=0.02, jitter=0.008, seed=560)
# Stepped carved monolithic pedestal for the Tablet of Destinies
add_stone_block(bm_relief, -1.12, 1.12, 1.26, 1.52, -8.92, -7.76, bevel=0.038, jitter=0.008, seed=570)
add_stone_block(bm_relief, -0.86, 0.86, 1.50, 1.90, -8.74, -7.94, bevel=0.032, jitter=0.008, seed=572)
add_stone_block(bm_stone, -0.70, 0.70, 1.88, 2.04, -8.62, -8.06, bevel=0.026, jitter=0.006, seed=574)
add_stone_block(bm_stone, -0.64, 0.64, 2.02, 3.60, -8.56, -8.35, bevel=0.026, jitter=0.006, seed=576)

# 2D. MONUMENTAL REAR WALL, 3-TIER CORBELLED TABLET RECESS & CARVED MESOPOTAMIAN RELIEF PANELS!
portal_tiers = [
    (2.35, 6.25, -7.55, -8.35, 1.05),
    (1.92, 5.45, -8.30, -9.20, 0.85),
    (1.52, 4.72, -9.15, -10.30, 0.75),
]
for ti, (hw, yl, zf, zb, jw) in enumerate(portal_tiers):
    target_bm = bm_relief if ti == 0 else bm_stone  # Outer shrine portal carries crisp carved Mesopotamian reliefs!
    for sgn in (-1, 1):
        xa, xb = (hw, hw + jw) if sgn > 0 else (-hw - jw, -hw)
        for ci in range(4):
            y0, y1 = ci * (yl / 4.0), (ci + 1) * (yl / 4.0)
            add_stone_block(target_bm, xa, xb, y0, y1, zb, zf, bevel=0.040, jitter=0.011, seed=600 + ti * 30 + ci * 3 + sgn)
    for ci in range(3):
        in_step = ci * 0.24
        y0 = yl - 0.55 + ci * 0.38
        y1 = y0 + 0.42
        if ci < 2:
            for sgn in (-1, 1):
                xa, xb = (hw - in_step - 0.22, hw + jw) if sgn > 0 else (-hw - jw, -hw + in_step + 0.22)
                add_stone_block(bm_stone, xa, xb, y0, y1, zb, zf, bevel=0.034, jitter=0.011, seed=660 + ti * 20 + ci * 4 + sgn)
        else:
            add_stone_block(target_bm, -hw - jw, hw + jw, y0, y1 + 0.45, zb, zf, bevel=0.044, jitter=0.013, seed=690 + ti)

# Deep enclosed carved rear recess behind Tablet (carved relief back wall catches warm Tablet amber!)
add_stone_block(bm_relief, -3.4, 3.4, -0.60, 7.2, -11.65, -10.85, bevel=0.02, jitter=0.015, seed=700)
add_stone_block(bm_stone, -3.4, 3.4, 6.20, 7.6, -11.40, -7.55, bevel=0.02, jitter=0.012, seed=702)
for px in (-1.10, -0.42, 0.42, 1.10):
    add_stone_block(bm_relief, px - 0.14, px + 0.14, 1.28, 5.2, -10.90, -10.65, bevel=0.024, jitter=0.008, seed=705 + int(px * 10))

# Flanking rear chamber walls + CARVED RELIEF STELA PANELS!
for sgn in (-1, 1):
    x_in, x_out = (3.25, 11.4) if sgn > 0 else (-11.4, -3.25)
    for ci in range(6):
        y0, y1 = -0.6 + ci * 2.25, -0.6 + (ci + 1) * 2.25
        add_stone_block(bm_stone, min(x_in, x_out), max(x_in, x_out), y0, y1, -9.80, -8.35,
                        bevel=0.038, jitter=0.015, seed=720 + sgn * 20 + ci)
    # Recessed carved relief wall panels between fluted pilasters (crisp Babylonian rosettes & incised grooves!)
    add_stone_block(bm_relief, min(sgn * 3.55, sgn * 6.55), max(sgn * 3.55, sgn * 6.55),
                    1.20, 6.20, -8.40, -8.24, bevel=0.025, jitter=0.008, seed=745 + sgn)
    for rx_off in (3.95, 5.15, 6.35):
        rx = sgn * rx_off
        add_stone_block(bm_stone, rx - 0.24, rx + 0.24, 0.35, 6.45, -8.38, -8.06, bevel=0.030, jitter=0.009, seed=750 + int(rx * 10))
    add_stone_block(bm_relief, min(x_in, sgn * 7.2), max(x_in, sgn * 7.2), 4.65, 5.04, -8.42, -8.00, bevel=0.032, jitter=0.010, seed=760 + sgn)
    add_stone_block(bm_relief, min(x_in, sgn * 7.2), max(x_in, sgn * 7.2), 2.15, 2.44, -8.42, -8.10, bevel=0.028, jitter=0.008, seed=765 + sgn)
    add_stone_block(bm_stone, min(x_in, sgn * 7.8), max(x_in, sgn * 7.8), -0.65, 0.58, -8.45, -7.85, bevel=0.042, jitter=0.012, seed=780 + sgn)

# Upper rear spandrel & carved lintel relief band above Tablet portal
for ci in range(3):
    add_stone_block(bm_stone, -3.55, 3.55, 6.55 + ci * 2.1, 8.67 + ci * 2.1, -9.80, -7.85, bevel=0.040, jitter=0.015, seed=790 + ci)
add_stone_block(bm_relief, -3.50, 3.50, 6.72, 7.28, -7.90, -7.42, bevel=0.034, jitter=0.010, seed=798)
for kx in (-2.4, -1.6, -0.8, 0.0, 0.8, 1.6, 2.4):
    add_stone_block(bm_stone, kx - 0.22, kx + 0.22, 7.26, 7.86, -7.90, -7.64, bevel=0.022, jitter=0.007, seed=800 + int(kx * 10))

# 2E. THICK STEPPED PIERS WITH CARVED RELIEF FACES, CORBELLED SIDE ALCOVES & CRACKED SEAL SLABS!
pier_zs = [-8.0, -4.1, -0.2, 3.7, 7.6]
for sgn in (-1, 1):
    x_face, x_back = sgn * 6.25, sgn * 7.75
    for pi, pz in enumerate(pier_zs):
        is_collapsed_pier = (sgn == 1 and pi == 2)
        if is_collapsed_pier:
            add_stone_block(bm_stone, min(x_face, x_back), max(x_face, x_back), -0.68, 0.58, pz - 0.84, pz + 0.84,
                            bevel=0.048, jitter=0.028, seed=900 + pi)
            add_stone_block(bm_stone, min(x_face + 0.15, x_back), max(x_face + 0.15, x_back), 0.54, 1.52, pz - 0.72, pz + 0.45,
                            bevel=0.058, jitter=0.048, seed=905 + pi)
            continue

        add_stone_block(bm_stone, min(x_face - sgn * 0.26, x_back), max(x_face - sgn * 0.26, x_back),
                        -0.68, 0.56, pz - 0.92, pz + 0.92, bevel=0.044, jitter=0.013, seed=910 + sgn * 30 + pi)
        for ci in range(3):
            y0, y1 = 0.54 + ci * 1.55, 0.54 + (ci + 1) * 1.55
            add_stone_block(bm_stone, min(x_face, x_back), max(x_face, x_back),
                            y0, y1, pz - 0.76, pz + 0.76, bevel=0.040, jitter=0.014, seed=930 + sgn * 40 + pi * 5 + ci)
        # Carved Mesopotamian relief faces & recessed pilasters on pier fronts (catch warm oil-lamp & cold raking light!)
        px_in = x_face - sgn * 0.14
        add_stone_block(bm_relief, min(px_in, x_face), max(px_in, x_face), 0.72, 5.10, pz - 0.52, pz - 0.18,
                        bevel=0.024, jitter=0.008, seed=960 + sgn * 20 + pi)
        add_stone_block(bm_relief, min(px_in, x_face), max(px_in, x_face), 0.72, 5.10, pz + 0.18, pz + 0.52,
                        bevel=0.024, jitter=0.008, seed=970 + sgn * 20 + pi)
        add_stone_block(bm_relief, min(px_in - sgn * 0.05, x_face), max(px_in - sgn * 0.05, x_face), 2.75, 3.06,
                        pz - 0.80, pz + 0.80, bevel=0.026, jitter=0.009, seed=980 + sgn * 20 + pi)
        # Stepped corbelled pier capital
        add_stone_block(bm_stone, min(x_face - sgn * 0.22, x_back + sgn * 0.1), max(x_face - sgn * 0.22, x_back + sgn * 0.1),
                        5.15, 5.62, pz - 0.86, pz + 0.86, bevel=0.040, jitter=0.012, seed=990 + sgn * 20 + pi)
        add_stone_block(bm_stone, min(x_face - sgn * 0.36, x_back + sgn * 0.15), max(x_face - sgn * 0.36, x_back + sgn * 0.15),
                        5.60, 6.18, pz - 0.94, pz + 0.94, bevel=0.042, jitter=0.014, seed=1010 + sgn * 20 + pi)

    x_w0, x_w1 = (9.15, 10.65) if sgn > 0 else (-10.65, -9.15)
    for bi in range(4):
        za, zb = pier_zs[bi], pier_zs[bi + 1]
        z_mid = 0.5 * (za + zb)
        is_collapsed_bay = (sgn == 1 and bi in (1, 2))
        if not is_collapsed_bay:
            add_stone_block(bm_stone, min(x_w0, x_w1), max(x_w0, x_w1), -0.65, 12.60, za - 0.2, zb + 0.2,
                            bevel=0.032, jitter=0.018, seed=1100 + sgn * 20 + bi)
            add_stone_block(bm_stone, min(sgn * 6.65, x_w0), max(sgn * 6.65, x_w0), -0.65, 0.06, za + 0.65, zb - 0.65,
                            bevel=0.036, jitter=0.012, seed=1120 + sgn * 20 + bi)
            add_corbelled_alcove_arch(bm_stone, sgn * 6.32, sgn * 7.72, z_mid, half_w=1.22,
                                      y_spring=3.10, y_top=5.55, seed=1140 + sgn * 30 + bi)
            add_stone_block(bm_stone, min(sgn * 6.55, sgn * 8.15), max(sgn * 6.55, sgn * 8.15),
                            5.70, 12.60, za - 0.15, zb + 0.15, bevel=0.036, jitter=0.016, seed=1160 + sgn * 20 + bi)
            if bi in (0, 1, 2):
                add_stone_block(bm_relief, min(sgn * 6.62, sgn * 6.98), max(sgn * 6.62, sgn * 6.98),
                                0.04, 2.25 if bi != 1 else 1.70, za + 0.72, za + 1.48,
                                bevel=0.040, jitter=0.024, seed=1200 + sgn * 20 + bi)
                # Cracked-open leaning broken seal half-slab tucked cleanly beside jamb!
                bmt_s = bmesh.new()
                res_s = bmesh.ops.create_cube(bmt_s, size=1.0)
                rot_m = mathutils.Euler((0.20, sgn * 0.44, sgn * (0.24 + 0.10 * bi)), 'XYZ').to_matrix()
                for v in res_s['verts']:
                    p = rot_m @ mathutils.Vector((v.co.x * 0.28, -v.co.y * 0.88, v.co.z * 1.32))
                    v.co = g2b(sgn * 6.68 + p.x, 0.34 + p.z, zb - 1.02 + p.y)
                bmesh.ops.bevel(bmt_s, geom=list(bmt_s.edges), offset=0.035, segments=1, affect='EDGES', clamp_overlap=True)
                bmesh.ops.recalc_face_normals(bmt_s, faces=bmt_s.faces)
                bmt_s.verts.ensure_lookup_table()
                vmap_s = {v.index: bm_relief.verts.new(v.co) for v in bmt_s.verts}
                for f in bmt_s.faces:
                    try:
                        bm_relief.faces.new([vmap_s[v.index] for v in f.verts])
                    except ValueError:
                        pass
                bmt_s.free()
        else:
            if bi == 1:
                add_stone_block(bm_stone, 6.80, 9.60, 7.60, 12.60, za - 0.15, za + 2.2, bevel=0.05, jitter=0.04, seed=1250)
                add_stone_block(bm_stone, 8.80, 10.65, -0.65, 5.20, za - 0.15, za + 1.3, bevel=0.05, jitter=0.035, seed=1252)
            else:
                add_stone_block(bm_stone, 6.80, 9.60, 7.80, 12.60, zb - 1.8, zb + 0.15, bevel=0.05, jitter=0.04, seed=1254)
                add_stone_block(bm_stone, 8.80, 10.65, -0.65, 5.80, zb - 1.5, zb + 0.15, bevel=0.05, jitter=0.035, seed=1256)

# 2F. SOARING VAULT RIBS (THINNED OUT FRONT RIBS SO NOTHING COVERS THE VIEW!) + JAGGED BROKEN CEILING FISSURE!
# Rear ribs at Z=-8.0 and Z=-4.1 remain monumental; mid rib at Z=-0.2 is slimmed & lifted slightly; frontmost Z=+3.7 rib REMOVED!
add_pointed_arch_rib(bm_stone, -8.0, half_span=6.35, y_spring=5.95, y_apex=13.45, thickness_z=0.86, rib_depth=0.88, seed=1300)
add_pointed_arch_rib(bm_stone, -4.1, half_span=6.35, y_spring=6.05, y_apex=13.45, thickness_z=0.76, rib_depth=0.78, seed=1301)
# Thinner mid rib at Z=-0.2 (sheared on right collapsed corner) so it frames the upper arch cleanly without crowding!
add_pointed_arch_rib(bm_stone, -0.2, half_span=6.40, y_spring=6.25, y_apex=13.55, thickness_z=0.56, rib_depth=0.60, side_only=-1, seed=1302)
add_pointed_arch_rib(bm_stone, -0.2, half_span=6.40, y_spring=6.25, y_apex=13.55, thickness_z=0.56, rib_depth=0.60, side_only=1, break_t=0.36, seed=1312)

add_stone_block(bm_stone, -0.48, 0.48, 13.30, 14.10, -9.6, 5.6, bevel=0.04, jitter=0.02, seed=1340)

# Heavy enclosing dark ceiling (Y=13.4..14.4) with an ELONGATED, JAGGED BROKEN CEILING FISSURE above the board!
# Irregular crack spans X in [-3.40, +1.85], Z in [-3.20, +1.40] partially crossed by jagged stone ribs/teeth
# -> produces a SOFT, UNEVEN, NATURAL BROKEN-CEILING SHAFT across the whole 7x8 board (ZERO hard circular spotlight!)
add_stone_block(bm_stone, -10.8, -3.40, 13.35, 14.45, -10.0, 5.6, bevel=0.04, jitter=0.025, seed=1350)
add_stone_block(bm_stone,  1.85,  10.8, 13.35, 14.45, -10.0, 5.6, bevel=0.04, jitter=0.025, seed=1352)
add_stone_block(bm_stone, -3.60,  2.05, 13.35, 14.45, -10.0, -3.20, bevel=0.04, jitter=0.025, seed=1354)
add_stone_block(bm_stone, -3.60,  2.05, 13.35, 14.45,  1.40,  5.6, bevel=0.04, jitter=0.025, seed=1356)
# Jagged protruding fractured slabs & diagonal broken lintel teeth across the ceiling fissure (makes shaft uneven & organic!)
fissure_teeth = [
    (-3.50, -1.85, 13.05, 13.95, -3.20, -1.65),
    ( 0.45,  2.00, 13.05, 13.95, -3.20, -0.90),
    (-3.50, -2.10, 13.08, 13.95,  0.10,  1.45),
    ( 0.65,  2.00, 13.08, 13.95,  0.25,  1.45),
    (-1.60, -0.55, 13.15, 13.90, -2.85, -1.95),  # protruding stone tooth casting soft dappled shadow across rear edge!
    (-0.10,  0.85, 13.15, 13.90, -0.85, -0.15),  # central broken beam tooth splitting the cold shaft gently!
]
for ci, (xa, xb, ya, yb, za, zb) in enumerate(fissure_teeth):
    add_stone_block(bm_stone, xa, xb, ya, yb, za, zb, bevel=0.05, jitter=0.06, seed=1360 + ci)

# Sealing underground vault shell behind camera (Z=+15.8..16.8, Y=-1..15) so zero sky leaks in Cycles
add_stone_block(bm_stone, -14.0, 14.0, -1.2, 15.2, 15.8, 16.8, bevel=0.0, jitter=0.0, seed=1390)
add_stone_block(bm_stone, -14.0, 14.0, 13.6, 14.4, 5.5, 16.2, bevel=0.0, jitter=0.0, seed=1392)
add_stone_block(bm_stone, -11.4, 11.4, 12.2, 14.2, -9.85, -7.85, bevel=0.0, jitter=0.0, seed=1393)
for sgn in (-1, 1):
    xa, xb = (6.5, 11.4) if sgn > 0 else (-11.4, -6.5)
    add_stone_block(bm_stone, xa, xb, 12.2, 14.2, -9.8, 8.0, bevel=0.0, jitter=0.0, seed=1394 + sgn)
    xa2, xb2 = (9.5, 14.0) if sgn > 0 else (-14.0, -9.5)
    add_stone_block(bm_stone, xa2, xb2, -1.2, 14.4, 7.2, 16.2, bevel=0.0, jitter=0.0, seed=1395 + sgn)

# 2G. FRACTURED FALLEN MONOLITHS & CHANNEL MASONRY RUBBLE (BEVELLED & WEATHERED — ZERO PLAIN CUBES!)
rng_f = random.Random(1404)
fallen_monoliths = [
    (6.45, 0.65, -0.55, 1.35, 0.72, 1.05, 0.22, -0.35, 0.42),
    (5.55, 0.12,  0.35, 1.10, 0.58, 0.92, -0.18, 0.28, -0.55),
    (7.35, 1.15,  0.95, 1.45, 0.80, 1.15, 0.30, -0.22, 0.18),
    (4.95, -0.10, -1.35, 0.95, 0.52, 0.78, 0.14, 0.20, 0.80),
    (6.05, 0.32,  1.85, 1.15, 0.62, 0.88, -0.25, -0.18, 0.62),
    (7.85, 1.55, -1.45, 1.30, 0.75, 1.10, 0.18, 0.35, -0.30),
    (5.15, -0.14,  2.55, 0.82, 0.46, 0.74, -0.12, 0.26, 0.25),
    (-5.15, -0.18, -3.20, 0.85, 0.42, 0.65, 0.08, -0.14, 0.35),
    (-5.45, -0.15,  1.45, 0.78, 0.38, 0.62, -0.10, 0.12, -0.45),
    (-4.85, -0.22,  4.40, 0.72, 0.36, 0.58, 0.06, 0.10, 0.72),
]
for fi, (cx, cy, cz, sx, sy, sz, rx, ry, rz) in enumerate(fallen_monoliths):
    bmt_m = bmesh.new()
    bmesh.ops.create_cube(bmt_m, size=1.0)
    bmesh.ops.subdivide_edges(bmt_m, edges=list(bmt_m.edges), cuts=1, use_grid_fill=True)
    rot = mathutils.Euler((rx, ry, rz), 'XYZ').to_matrix()
    for v in bmt_m.verts:
        p = rot @ mathutils.Vector((v.co.x * sx, -v.co.y * sz, v.co.z * sy))
        v.co = g2b(cx + p.x + rng_f.uniform(-0.04, 0.04), cy + p.z + rng_f.uniform(-0.03, 0.03), cz + p.y + rng_f.uniform(-0.04, 0.04))
    bmesh.ops.bevel(bmt_m, geom=list(bmt_m.edges), offset=0.04, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bmt_m, faces=bmt_m.faces)
    bmt_m.verts.ensure_lookup_table()
    vmap_m = {v.index: bm_stone.verts.new(v.co) for v in bmt_m.verts}
    for f in bmt_m.faces:
        try:
            nf = bm_stone.faces.new([vmap_m[v.index] for v in f.verts])
            nf.smooth = False
        except ValueError:
            pass
    bmt_m.free()

assign_world_triplanar_uv(bm_stone, scale=0.56)
me_stone = bpy.data.meshes.new('treasury__vault-stone')
bm_stone.to_mesh(me_stone)
bm_stone.free()
me_stone.materials.append(mat_stone)
paint_flood_tideline_vcol(me_stone, tide_y=0.72)
stone_obj = bpy.data.objects.new('treasury__vault-stone', me_stone)
bpy.context.collection.objects.link(stone_obj)

assign_world_triplanar_uv(bm_relief, scale=0.52)
me_relief = bpy.data.meshes.new('treasury__carved-relief')
bm_relief.to_mesh(me_relief)
bm_relief.free()
me_relief.materials.append(mat_relief)
paint_flood_tideline_vcol(me_relief, tide_y=0.72)
relief_obj = bpy.data.objects.new('treasury__carved-relief', me_relief)
bpy.context.collection.objects.link(relief_obj)


# ==============================================================================
# STEP 3: RUGGED WET STRATIFIED BEDROCK (COLLAPSED CORNER + BROKEN WALL PATCHES!)
# ==============================================================================
print('Step 3: Sculpting sharp stratified wet subterranean bedrock (zero blocky flats)...')
bm_rock = bmesh.new()
bedrock_masses = [
    # Rugged interlocked stratified cliff crags in collapsed right corner
    (9.35, 3.65, -0.35, 2.95, 3.85, 3.60, 3, 21),
    (8.45, 6.85,  0.35, 2.75, 3.30, 3.40, 3, 29),
    (9.50, 2.15,  2.35, 2.50, 2.95, 2.65, 3, 37),
    (7.65, 1.45,  0.30, 2.05, 1.95, 2.35, 3, 45),
    (8.15, 4.95, -1.90, 2.25, 2.85, 2.20, 3, 53),
    (9.10, 9.55,  0.10, 3.15, 2.85, 3.85, 3, 61),
    # Secondary crag ridges breaking up the lower collapsed cliff face organically
    (7.25, 2.65,  1.25, 1.35, 1.45, 1.45, 2, 111),
    (7.45, 0.95, -1.05, 1.25, 1.15, 1.35, 2, 119),
    # Living bedrock peeking through broken upper masonry on left & rear high vault
    (-8.85, 5.80, -5.80, 1.55, 2.25, 2.10, 3, 67),
    (-8.95, 4.40,  1.65, 1.35, 1.90, 1.75, 2, 73),
    (-4.80, 8.85, -8.35, 2.15, 1.85, 1.25, 2, 79),
    ( 4.65, 8.65, -8.35, 2.25, 1.95, 1.35, 2, 83),
    (-3.75, 13.35, -2.10, 1.25, 0.80, 1.85, 2, 91),
    ( 2.15, 13.30, -1.20, 1.25, 0.78, 1.85, 2, 97),
]
for cx, cy, cz, rx, ry, rz, sub, sd in bedrock_masses:
    add_rough_bedrock_mass(bm_rock, cx, cy, cz, rx, ry, rz, subdiv=max(3, sub), seed=sd, flat_bottom_y=-0.70, disp_scale=0.34, smooth_faces=True)

rng_rb = random.Random(2026)
for i in range(44):
    t = rng_rb.random()
    gx = 4.40 + (1.0 - t * 0.58) * rng_rb.uniform(0.0, 3.6)
    gz = -2.35 + rng_rb.uniform(0.0, 5.8)
    slope_y = -0.18 + max(0.0, (gx - 4.4) * 0.36) * math.exp(-((gz - 0.3) / 3.2) ** 2)
    rad = rng_rb.uniform(0.18, 0.44)
    add_rough_bedrock_mass(bm_rock, gx, slope_y + rad * 0.38, gz,
                           rad * rng_rb.uniform(0.85, 1.45), rad * rng_rb.uniform(0.55, 1.00),
                           rad * rng_rb.uniform(0.85, 1.35), subdiv=1, seed=300 + i, disp_scale=0.22, smooth_faces=True)

assign_world_triplanar_uv(bm_rock, scale=0.45)
me_rock = bpy.data.meshes.new('treasury__bedrock')
bm_rock.to_mesh(me_rock)
bm_rock.free()
me_rock.materials.append(mat_bedrock)
paint_flood_tideline_vcol(me_rock, tide_y=0.72, base_tint=(1.08, 1.10, 1.14))
rock_obj = bpy.data.objects.new('treasury__bedrock', me_rock)
bpy.context.collection.objects.link(rock_obj)


# ==============================================================================
# STEP 4: WET FLOOD SILT BANKS (COLLAPSED CORNER + SIDE ALCOVES)
# ==============================================================================
print('Step 4: Sculpting wet flood silt banks...')
bm_silt = bmesh.new()


def add_silt_bank(bm, x0, x1, z0, z1, y_peak, y_base, peak_side='x1', nx=14, nz=16, seed=1):
    grid = []
    for iz in range(nz + 1):
        tz = iz / float(nz)
        gz = z0 + tz * (z1 - z0)
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            gx = x0 + tx * (x1 - x0)
            if peak_side == 'x1':
                profile = (tx ** 1.40) * (math.sin(tz * math.pi) ** 0.55)
            elif peak_side == 'x0':
                profile = ((1.0 - tx) ** 1.40) * (math.sin(tz * math.pi) ** 0.55)
            else:
                d = math.hypot((tx - 0.5) * 1.6, (tz - 0.5) * 1.6)
                profile = max(0.0, 1.0 - d) ** 1.4
            n = 0.08 * hnoise(gx * 0.9, 0.0, gz * 0.9, seed=seed)
            gy = y_base + (y_peak - y_base) * profile + n * (0.3 + 0.7 * profile)
            if ix == 0 or ix == nx or iz == 0 or iz == nz:
                gy = min(gy, y_base)
            row.append(bm.verts.new(g2b(gx, gy, gz)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            f = bm.faces.new((grid[iz][ix], grid[iz + 1][ix], grid[iz + 1][ix + 1], grid[iz][ix + 1]))
            f.smooth = True


add_silt_bank(bm_silt, 4.10, 9.20, -2.80, 3.90, y_peak=1.42, y_base=-0.52, peak_side='x1', nx=18, nz=20, seed=11)
add_silt_bank(bm_silt, -9.20, -4.85, -7.20, -4.40, y_peak=0.46, y_base=-0.50, peak_side='x0', nx=10, nz=10, seed=21)
add_silt_bank(bm_silt, -9.20, -4.75, -3.60, -0.55, y_peak=0.54, y_base=-0.50, peak_side='x0', nx=10, nz=10, seed=31)
add_silt_bank(bm_silt, -9.20, -4.85,  0.30,  3.60, y_peak=0.46, y_base=-0.50, peak_side='x0', nx=10, nz=10, seed=41)
add_silt_bank(bm_silt,  4.85,  9.20, -7.20, -4.40, y_peak=0.50, y_base=-0.50, peak_side='x1', nx=10, nz=10, seed=51)
add_silt_bank(bm_silt, -6.50, -3.15, -8.30, -6.30, y_peak=0.24, y_base=-0.50, peak_side='x0', nx=8, nz=8, seed=61)
add_silt_bank(bm_silt,  3.15,  6.50, -8.30, -6.30, y_peak=0.26, y_base=-0.50, peak_side='x1', nx=8, nz=8, seed=71)

bmesh.ops.recalc_face_normals(bm_silt, faces=bm_silt.faces)
bad_st = [f for f in bm_silt.faces if b2g(f.normal)[1] < 0]
if bad_st:
    bmesh.ops.reverse_faces(bm_silt, faces=bad_st)
for f in bm_silt.faces:
    f.smooth = True
assign_world_triplanar_uv(bm_silt, scale=0.48)
me_silt = bpy.data.meshes.new('treasury__silt')
bm_silt.to_mesh(me_silt)
bm_silt.free()
me_silt.materials.append(mat_silt)
paint_flood_tideline_vcol(me_silt, tide_y=0.35, base_tint=(0.95, 0.96, 1.0))
silt_obj = bpy.data.objects.new('treasury__silt', me_silt)
bpy.context.collection.objects.link(silt_obj)


# ==============================================================================
# STEP 5: RICH IRREGULAR ROYAL TREASURE HOARDS CATCHING LAMPLIGHT IN SILT!
#         Split across tarnished-bronze, dull-gold & broken-pottery (NO NEAT ROWS!)
# ==============================================================================
print('Step 5: Sculpting rich irregular royal hoards (tarnished bronze, dull old gold & broken pottery)...')
bm_brz = bmesh.new()
bm_gld = bmesh.new()
bm_pot = bmesh.new()


def add_lathe_vessel(bm, cx, cy, cz, profile_ry, segs=14, rot_euler=(0, 0, 0), broken_top=False, seed=1):
    rr = random.Random(seed)
    rot = mathutils.Euler(rot_euler, 'XYZ').to_matrix()
    bmt = bmesh.new()
    rings = []
    for ri, (rad, py) in enumerate(profile_ry):
        ring = []
        for si in range(segs):
            a = 2.0 * math.pi * si / segs
            dy = -rr.uniform(0.0, 0.12) if (broken_top and ri >= len(profile_ry) - 2 and si % 3 != 0) else 0.0
            p = rot @ mathutils.Vector((math.cos(a) * rad, math.sin(a) * rad, py + dy))
            ring.append(bmt.verts.new(g2b(cx + p.x, cy + p.z, cz + p.y)))
        rings.append(ring)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for si in range(segs):
            s1 = (si + 1) % segs
            f = bmt.faces.new((r0[si], r0[s1], r1[s1], r1[si]))
            f.smooth = True
    try:
        bmt.faces.new(list(reversed(rings[0])))
    except ValueError:
        pass
    try:
        bmt.faces.new(rings[-1])
    except ValueError:
        pass
    bmesh.ops.recalc_face_normals(bmt, faces=bmt.faces)
    bmt.verts.ensure_lookup_table()
    vmap = {v.index: bm.verts.new(v.co) for v in bmt.verts}
    for f in bmt.faces:
        try:
            nf = bm.faces.new([vmap[v.index] for v in f.verts])
            nf.smooth = f.smooth
        except ValueError:
            pass
    bmt.free()


def add_treasure_piece(bm, cx, cy, cz, kind='ingot', scale=1.0, rot_euler=(0, 0, 0)):
    rot = mathutils.Euler(rot_euler, 'XYZ').to_matrix()
    bmt = bmesh.new()
    if kind == 'ingot':
        res = bmesh.ops.create_cube(bmt, size=1.0)
        for v in res['verts']:
            top_taper = 0.72 if v.co.z > 0 else 1.0
            p = rot @ mathutils.Vector((v.co.x * 0.34 * scale * top_taper,
                                        -v.co.y * 0.16 * scale * top_taper,
                                        v.co.z * 0.10 * scale))
            v.co = g2b(cx + p.x, cy + p.z, cz + p.y)
        bmesh.ops.bevel(bmt, geom=list(bmt.edges), offset=0.015 * scale, segments=1, affect='EDGES', clamp_overlap=True)
    elif kind == 'seal':
        res = bmesh.ops.create_cone(bmt, cap_ends=True, cap_tris=False, segments=12,
                                    radius1=0.075 * scale, radius2=0.075 * scale, depth=0.24 * scale)
        for v in res['verts']:
            p = rot @ mathutils.Vector((v.co.x, -v.co.y, v.co.z))
            v.co = g2b(cx + p.x, cy + p.z, cz + p.y)
    elif kind == 'shield':
        # Embossed ancient circular bronze/gold sun-disk shield with central boss!
        res = bmesh.ops.create_cone(bmt, cap_ends=True, cap_tris=False, segments=16,
                                    radius1=0.38 * scale, radius2=0.14 * scale, depth=0.11 * scale)
        for v in res['verts']:
            p = rot @ mathutils.Vector((v.co.x, -v.co.y, v.co.z))
            v.co = g2b(cx + p.x, cy + p.z, cz + p.y)
    elif kind == 'plaque':
        res = bmesh.ops.create_cube(bmt, size=1.0)
        for v in res['verts']:
            p = rot @ mathutils.Vector((v.co.x * 0.34 * scale, -v.co.y * 0.06 * scale, v.co.z * 0.44 * scale))
            v.co = g2b(cx + p.x, cy + p.z, cz + p.y)
        bmesh.ops.bevel(bmt, geom=list(bmt.edges), offset=0.012 * scale, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bmt, faces=bmt.faces)
    bmt.verts.ensure_lookup_table()
    vmap = {v.index: bm.verts.new(v.co) for v in bmt.verts}
    for f in bmt.faces:
        try:
            nf = bm.faces.new([vmap[v.index] for v in f.verts])
            nf.smooth = (kind in ('seal', 'shield'))
        except ValueError:
            pass
    bmt.free()


JAR_PROF = [(0.11, 0.0), (0.25, 0.17), (0.29, 0.40), (0.22, 0.58), (0.12, 0.70), (0.15, 0.78)]
URN_PROF = [(0.14, 0.0), (0.33, 0.24), (0.36, 0.50), (0.25, 0.72), (0.16, 0.86), (0.21, 0.95)]
BOWL_PROF = [(0.15, 0.0), (0.29, 0.09), (0.35, 0.20), (0.32, 0.23)]
CHALICE_PROF = [(0.13, 0.0), (0.055, 0.14), (0.065, 0.28), (0.19, 0.44), (0.21, 0.56)]
EWER_PROF = [(0.11, 0.0), (0.22, 0.18), (0.19, 0.36), (0.08, 0.50), (0.12, 0.62)]

# Rich spilled hoards extending cleanly out of the cracked side alcoves into the warm lamplight & silt!
# Placed so BOTH 1280x800 and 390x844 views catch unmistakable glints of dull gold, tarnished bronze & broken jars!
rng_t = random.Random(559)
hoard_sites = [
    # Left rear alcove spilling toward channel
    (-6.35, 0.14, -5.85, 1.15),
    # Left mid alcove — prime lamplit royal treasure mound spilling into silt!
    (-6.05, 0.20, -2.25, 1.28),
    # Left front alcove — prime lamplit hoard right beside left-front oil lamp!
    (-6.05, 0.18,  1.65, 1.25),
    # Left channel edge foreground spilled offerings (catches warm oil-lamp gleam on desktop & phone!)
    (-5.15, -0.02, -0.45, 0.92),
    (-5.10, -0.04,  3.10, 0.88),
    # Right rear intact alcove spilling out under right rear lamp!
    ( 6.20, 0.18, -5.70, 1.22),
    # Right collapsed-corner spilled royal hoard half-buried in boulders & silt under right-front lamp!
    ( 5.55, 0.26,  2.25, 1.22),
    ( 5.25, 0.08, -2.55, 0.95),
    # Sacred spilled offerings flanking the dark rear Tablet steps!
    (-3.35, 0.04, -6.25, 0.88),
    ( 3.35, 0.04, -6.25, 0.88),
]

for ci, (cx, cy, cz, sc) in enumerate(hoard_sites):
    # 1. Broken ancient pottery amphorae & storage jars (bm_pot)
    for ji in range(2):
        ox, oz = rng_t.uniform(-0.78, 0.78) * sc, rng_t.uniform(-0.88, 0.88) * sc
        prof = [(r * sc * rng_t.uniform(0.75, 1.12), h * sc * rng_t.uniform(0.75, 1.12))
                for r, h in (URN_PROF if ji == 0 else JAR_PROF)]
        add_lathe_vessel(bm_pot, cx + ox, cy + rng_t.uniform(-0.18, 0.10), cz + oz, prof, segs=14,
                         rot_euler=(rng_t.uniform(-1.0, 1.0), rng_t.uniform(-0.9, 0.9), rng_t.uniform(0, 6.28)),
                         broken_top=(ji == 1), seed=600 + ci * 20 + ji)
    # 2. Tarnished bronze vessels, bowls, ewers & embossed shields (bm_brz)
    for bi in range(2):
        ox, oz = rng_t.uniform(-0.70, 0.70) * sc, rng_t.uniform(-0.78, 0.78) * sc
        prof = [(r * sc * rng_t.uniform(0.82, 1.18), h * sc) for r, h in (BOWL_PROF if bi == 0 else EWER_PROF)]
        add_lathe_vessel(bm_brz, cx + ox, cy + rng_t.uniform(-0.08, 0.18), cz + oz, prof, segs=14,
                         rot_euler=(rng_t.uniform(-0.7, 0.7), rng_t.uniform(-0.7, 0.7), rng_t.uniform(0, 6.28)),
                         seed=700 + ci * 20 + bi)
    add_treasure_piece(bm_brz, cx + rng_t.uniform(-0.55, 0.55) * sc, cy + 0.18, cz + rng_t.uniform(-0.55, 0.55) * sc,
                       kind='shield', scale=sc * rng_t.uniform(0.85, 1.2),
                       rot_euler=(rng_t.uniform(0.4, 1.1), rng_t.uniform(-0.5, 0.5), rng_t.uniform(0, 6.28)))
    # 3. Heavy dull old gold chalices, stacked ingots, sun-disks & cylinder seals (bm_gld — catches bright warm lamp gleams!)
    add_lathe_vessel(bm_gld, cx + rng_t.uniform(-0.55, 0.55) * sc, cy + rng_t.uniform(0.02, 0.20),
                     cz + rng_t.uniform(-0.55, 0.55) * sc,
                     [(r * sc * 0.95, h * sc * 0.95) for r, h in CHALICE_PROF], segs=14,
                     rot_euler=(rng_t.uniform(-0.65, 0.65), rng_t.uniform(-0.65, 0.65), rng_t.uniform(0, 6.28)),
                     seed=800 + ci)
    for ki in range(5):
        kind = ('ingot', 'ingot', 'ingot', 'seal', 'shield')[ki]
        target_bm = bm_gld if ki < 4 else (bm_gld if ci % 2 == 0 else bm_brz)
        add_treasure_piece(target_bm,
                           cx + rng_t.uniform(-0.82, 0.82) * sc,
                           cy + rng_t.uniform(-0.04, 0.24),
                           cz + rng_t.uniform(-0.82, 0.82) * sc,
                           kind=kind, scale=sc * rng_t.uniform(0.85, 1.22),
                           rot_euler=(rng_t.uniform(-0.45, 0.45), rng_t.uniform(-0.45, 0.45), rng_t.uniform(0, 6.28)))
    # Broken lapis/terracotta votive plaque & cylinder seals
    add_treasure_piece(bm_pot, cx + rng_t.uniform(-0.65, 0.65) * sc, cy + 0.08, cz + rng_t.uniform(-0.65, 0.65) * sc,
                       kind='plaque', scale=sc, rot_euler=(rng_t.uniform(-0.6, 0.6), rng_t.uniform(-0.5, 0.5), rng_t.uniform(0, 6.28)))

for bm_t, mname, mat_t in [
    (bm_brz, 'treasury__tarnished-bronze', mat_bronze),
    (bm_gld, 'treasury__dull-gold', mat_gold),
    (bm_pot, 'treasury__broken-pottery', mat_pottery),
]:
    assign_world_triplanar_uv(bm_t, scale=1.25)
    me_t = bpy.data.meshes.new(mname)
    bm_t.to_mesh(me_t)
    bm_t.free()
    me_t.materials.append(mat_t)
    obj_t = bpy.data.objects.new(mname, me_t)
    bpy.context.collection.objects.link(obj_t)


# ==============================================================================
# STEP 6: EIGHT SMALL OIL LAMPS (WARMING ALCOVE HOARDS + BLACK WATER) & WATER
# ==============================================================================
print('Step 6: Placing 8 small oil lamps & still shallow black floodwater channels...')
# Exact coordinates shared with buried-treasury.js for crisp water reflections!
OIL_LAMPS = [
    (-2.65, 0.56, -4.55),  # 0: Left foot of Tablet steps
    ( 2.65, 0.56, -4.55),  # 1: Right foot of Tablet steps
    (-5.88, 1.88, -3.95),  # 2: Left rear-mid pier bracket
    (-5.88, 1.62,  3.55),  # 3: Left front pier bracket
    ( 5.88, 1.88, -4.05),  # 4: Right rear pier bracket
    ( 5.55, 0.92,  3.35),  # 5: Right front ledge beside collapsed corner hoard
    (-5.82, 0.72, -1.65),  # 6: Low alcove-sill oil lamp illuminating left-mid spilled gold/bronze hoard!
    ( 5.82, 0.72, -5.25),  # 7: Low alcove-sill oil lamp illuminating right-rear spilled hoard!
]

bm_lamp = bmesh.new()
bm_flame = bmesh.new()
LAMP_BOWL = [(0.06, 0.0), (0.14, 0.04), (0.17, 0.11), (0.13, 0.14), (0.09, 0.10)]
for li, (lx, ly, lz) in enumerate(OIL_LAMPS):
    if ly > 1.2:
        sgn_x = -1 if lx < 0 else 1
        add_stone_block(bm_lamp, min(lx - sgn_x * 0.18, sgn_x * 6.32), max(lx - sgn_x * 0.18, sgn_x * 6.32),
                        ly - 0.22, ly - 0.08, lz - 0.22, lz + 0.22, bevel=0.02, jitter=0.005, seed=810 + li)
    add_lathe_vessel(bm_lamp, lx, ly - 0.10, lz, LAMP_BOWL, segs=12, seed=820 + li)
    res_fl = bmesh.ops.create_icosphere(bm_flame, subdivisions=2, radius=1.0)
    for v in res_fl['verts']:
        ux, uy, uz = v.co.x, v.co.z, -v.co.y
        taper = max(0.12, 1.0 - max(0.0, uy) * 0.82)
        v.co = g2b(lx + ux * 0.048 * taper, ly + 0.06 + uy * 0.105, lz + uz * 0.048 * taper)

assign_world_triplanar_uv(bm_lamp, scale=2.2)
me_lamp = bpy.data.meshes.new('treasury__oil-lamps')
bm_lamp.to_mesh(me_lamp)
bm_lamp.free()
me_lamp.materials.append(mat_lamps)
bpy.context.collection.objects.link(bpy.data.objects.new('treasury__oil-lamps', me_lamp))

bmesh.ops.recalc_face_normals(bm_flame, faces=bm_flame.faces)
for f in bm_flame.faces:
    f.smooth = True
me_flame = bpy.data.meshes.new('treasury__flame')
bm_flame.to_mesh(me_flame)
bm_flame.free()
me_flame.materials.append(mat_flame)
bpy.context.collection.objects.link(bpy.data.objects.new('treasury__flame', me_flame))

# Still shallow black water sheet covering all channels around the board & foreground threshold (Y=-0.22)
bm_wat = bmesh.new()
wx_pts = [float(x) for x in np.linspace(-9.2, 9.2, 34)]
wz_pts = [float(z) for z in np.linspace(-8.4, 15.2, 42)]
w_rows = [[bm_wat.verts.new(g2b(gx, -0.22, gz)) for gx in wx_pts] for gz in wz_pts]
for iz in range(len(wz_pts) - 1):
    for ix in range(len(wx_pts) - 1):
        cx = 0.5 * (wx_pts[ix] + wx_pts[ix + 1])
        cz = 0.5 * (wz_pts[iz] + wz_pts[iz + 1])
        if abs(cx) < 3.45 and -4.20 < cz < 4.20:
            continue
        f = bm_wat.faces.new((w_rows[iz][ix], w_rows[iz + 1][ix], w_rows[iz + 1][ix + 1], w_rows[iz][ix + 1]))
        f.smooth = True
bmesh.ops.recalc_face_normals(bm_wat, faces=bm_wat.faces)
bad_w = [f for f in bm_wat.faces if b2g(f.normal)[1] < 0]
if bad_w:
    bmesh.ops.reverse_faces(bm_wat, faces=bad_w)
me_wat = bpy.data.meshes.new('water__water')
bm_wat.to_mesh(me_wat)
bm_wat.free()
me_wat.materials.append(mat_water)
bpy.context.collection.objects.link(bpy.data.objects.new('water__water', me_wat))


# ==============================================================================
# STEP 7: SOFT UNEVEN VOLUMETRIC COLD CEILING SHAFT, DUST MOTES & WET DRIPS
# ==============================================================================
print('Step 7: Building soft uneven cold ceiling-fissure light shaft, circular dust motes & thin drips...')
# Build 3 overlapping irregular tilted elongated shafts pouring through the broken ceiling crack (NO round spotlight cone!)
shaft_specs = [
    (mathutils.Vector((-1.95, 13.40, -1.75)), mathutils.Vector((-0.45, 0.02, -0.35)), 0.72, 1.35, 2.25, 3.10, 0.15),
    (mathutils.Vector((-0.75, 13.40, -0.85)), mathutils.Vector(( 0.55, 0.02,  0.55)), 0.65, 1.15, 2.15, 2.95, 0.45),
    (mathutils.Vector((-1.35, 13.40, -1.30)), mathutils.Vector(( 0.05, 0.02,  0.10)), 1.20, 1.85, 3.20, 4.15, 0.85),
]
bm_shaft = bmesh.new()
uv_sh = bm_shaft.loops.layers.uv.verify()
for s_top, s_bot, rtx, rtz, rbx, rbz, u_layer in shaft_specs:
    s_dir = (s_bot - s_top).normalized()
    sr = s_dir.cross(mathutils.Vector((0, 0, 1))).normalized()
    sf = sr.cross(s_dir).normalized()
    segs, rings = 22, 10
    grid_s = []
    for ri in range(rings + 1):
        t = ri / float(rings)
        c = s_top.lerp(s_bot, t)
        rx = rtx + (rbx - rtx) * t
        rz = rtz + (rbz - rtz) * t
        ring = []
        for si in range(segs):
            a = 2.0 * math.pi * si / segs
            # Organic fluted irregular cross-section (breaks circular spotlight look!)
            wob = 1.0 + 0.16 * math.sin(a * 3.0 + u_layer * 5.0) + 0.09 * math.cos(a * 5.0 - u_layer * 3.0)
            p = c + sr * (math.cos(a) * rx * wob) + sf * (math.sin(a) * rz * wob)
            ring.append(bm_shaft.verts.new(g2b(p.x, p.y, p.z)))
        grid_s.append((ring, t))
    for ri in range(rings):
        r0, t0 = grid_s[ri]
        r1, t1 = grid_s[ri + 1]
        for si in range(segs):
            s1 = (si + 1) % segs
            f = bm_shaft.faces.new((r0[si], r0[s1], r1[s1], r1[si]))
            f.smooth = True
            for lp, tv in zip(f.loops, (t0, t0, t1, t1)):
                lp[uv_sh].uv = (u_layer, tv)

bmesh.ops.recalc_face_normals(bm_shaft, faces=bm_shaft.faces)
me_shaft = bpy.data.meshes.new('treasury__dust-shaft')
bm_shaft.to_mesh(me_shaft)
bm_shaft.free()
me_shaft.materials.append(mat_shaft)
shaft_obj = bpy.data.objects.new('treasury__dust-shaft', me_shaft)
bpy.context.collection.objects.link(shaft_obj)
shaft_obj.hide_render = True

# Suspended circular dust motes drifting across the uneven cold shaft
bm_motes = bmesh.new()
uv_mt = bm_motes.loops.layers.uv.verify()
rng_m = random.Random(779)
s_top_m, s_bot_m = mathutils.Vector((-1.35, 13.40, -1.30)), mathutils.Vector((0.05, 0.02, 0.10))
s_dir_m = (s_bot_m - s_top_m).normalized()
sr_m = s_dir_m.cross(mathutils.Vector((0, 0, 1))).normalized()
sf_m = sr_m.cross(s_dir_m).normalized()
for mi in range(260):
    t = rng_m.uniform(0.08, 0.94)
    c = s_top_m.lerp(s_bot_m, t)
    rad = math.sqrt(rng_m.random())
    ang = rng_m.uniform(0, 6.283)
    p = c + sr_m * (math.cos(ang) * (0.85 + 2.2 * t) * rad) + sf_m * (math.sin(ang) * (1.20 + 2.8 * t) * rad)
    sz = rng_m.uniform(0.015, 0.032)
    v0 = bm_motes.verts.new(g2b(p.x - sz, p.y - sz * 0.85, p.z + sz * 0.5))
    v1 = bm_motes.verts.new(g2b(p.x + sz, p.y - sz * 0.85, p.z + sz * 0.5))
    v2 = bm_motes.verts.new(g2b(p.x + sz, p.y + sz * 0.85, p.z - sz * 0.5))
    v3 = bm_motes.verts.new(g2b(p.x - sz, p.y + sz * 0.85, p.z - sz * 0.5))
    f = bm_motes.faces.new((v0, v1, v2, v3))
    for lp, cuv in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        lp[uv_mt].uv = cuv
me_motes = bpy.data.meshes.new('treasury__dust-motes')
bm_motes.to_mesh(me_motes)
bm_motes.free()
me_motes.materials.append(mat_motes)
motes_obj = bpy.data.objects.new('treasury__dust-motes', me_motes)
bpy.context.collection.objects.link(motes_obj)
motes_obj.hide_render = True

# Subtle thin water drips hanging beneath broken wet arch/bedrock lips
bm_drips = bmesh.new()
for dx, dy_top, dz, dlen in [
    (5.65, 5.4, -1.65, 2.6), (6.25, 4.8, 1.15, 2.1), (4.95, 5.1, -3.40, 1.8),
    (-5.75, 5.3, -2.50, 2.2), (-5.85, 5.2, 1.20, 1.9), (-3.20, 6.1, -7.35, 1.7), (3.25, 6.0, -7.35, 1.9),
]:
    res_d = bmesh.ops.create_cone(bm_drips, cap_ends=True, cap_tris=False, segments=6,
                                  radius1=0.008, radius2=0.020, depth=dlen)
    for v in res_d['verts']:
        v.co = g2b(dx + v.co.x, dy_top - dlen * 0.5 + v.co.z, dz + v.co.y)
bmesh.ops.recalc_face_normals(bm_drips, faces=bm_drips.faces)
me_drips = bpy.data.meshes.new('treasury__drips')
bm_drips.to_mesh(me_drips)
bm_drips.free()
me_drips.materials.append(mat_drips)
drips_obj = bpy.data.objects.new('treasury__drips', me_drips)
bpy.context.collection.objects.link(drips_obj)
drips_obj.hide_render = True


# ==============================================================================
# STEP 8: NON-OVERLAPPING 2048x2048 LIGHTMAP/AO UV ATLAS (UVMap_Light)
# ==============================================================================
print('Step 8: Packing non-overlapping 2048x2048 UVMap_Light (TEXCOORD_1) across all 9 baked meshes...')
ATLAS_LAYOUT = {
    'court__ritual-stone':        (0.005, 0.005, 0.340, 0.360),
    'treasury__vault-stone':      (0.350, 0.005, 0.995, 0.545),
    'treasury__carved-relief':    (0.350, 0.555, 0.720, 0.815),
    'treasury__bedrock':          (0.005, 0.370, 0.340, 0.710),
    'treasury__silt':             (0.005, 0.720, 0.340, 0.995),
    'treasury__tarnished-bronze': (0.350, 0.825, 0.590, 0.995),
    'treasury__dull-gold':        (0.600, 0.825, 0.835, 0.995),
    'treasury__broken-pottery':   (0.730, 0.555, 0.995, 0.815),
    'treasury__oil-lamps':        (0.845, 0.825, 0.995, 0.995),
}

_PROJ_DIRS = []
for _n in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]:
    _nv = mathutils.Vector(_n).normalized()
    _up = mathutils.Vector((0, 0, 1)) if abs(_nv.z) < 0.9 else mathutils.Vector((0, 1, 0))
    _tx = _up.cross(_nv).normalized()
    _ty = _nv.cross(_tx).normalized()
    _PROJ_DIRS.append((_nv, _tx, _ty))


def pack_lightmap_charts(me, u0, v0, u1, v1, atlas_px=2048, gutter_px=3.5, max_chart_faces=3500):
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    f_dir = {f.index: max(range(6), key=lambda di: f.normal.dot(_PROJ_DIRS[di][0])) for f in bm.faces}
    for f in bm.faces:
        if f.calc_area() < 0.09:
            best_n, best_a = None, 0.0
            for e in f.edges:
                for nf in e.link_faces:
                    if nf != f:
                        a = nf.calc_area()
                        if a > best_a:
                            best_a, best_n = a, nf
            if best_n is not None and best_a > f.calc_area() * 1.4:
                f_dir[f.index] = f_dir[best_n.index]

    visited = set()
    charts = []
    for f in bm.faces:
        if f.index in visited:
            continue
        di = f_dir[f.index]
        q = deque([f])
        visited.add(f.index)
        c_faces = []
        while q:
            cur = q.popleft()
            c_faces.append(cur)
            if len(c_faces) >= max_chart_faces:
                continue
            for e in cur.edges:
                for nf in e.link_faces:
                    if nf.index not in visited and f_dir[nf.index] == di:
                        visited.add(nf.index)
                        q.append(nf)
        nv, tx, ty = _PROJ_DIRS[di]
        c_gz = sum(b2g(cf.calc_center_median())[2] for cf in c_faces) / len(c_faces)
        c_gy = sum(b2g(cf.calc_center_median())[1] for cf in c_faces) / len(c_faces)
        sc = 0.25 if (c_gz > 10.5 or c_gy > 11.8) else 1.0

        raw_uvs = []
        mn_u = mn_v = 1e9
        mx_u = mx_v = -1e9
        for cf in c_faces:
            fuv = []
            for lp in cf.loops:
                pu, pv = lp.vert.co.dot(tx) * sc, lp.vert.co.dot(ty) * sc
                mn_u = min(mn_u, pu); mx_u = max(mx_u, pu)
                mn_v = min(mn_v, pv); mx_v = max(mx_v, pv)
                fuv.append((pu, pv))
            raw_uvs.append((cf.index, fuv))
        cw, ch = max(1e-4, mx_u - mn_u), max(1e-4, mx_v - mn_v)
        if ch > cw * 1.15:
            norm_uvs = [(fi, [(pv - mn_v, pu - mn_u) for pu, pv in fuv]) for fi, fuv in raw_uvs]
            cw, ch = ch, cw
        else:
            norm_uvs = [(fi, [(pu - mn_u, pv - mn_v) for pu, pv in fuv]) for fi, fuv in raw_uvs]
        charts.append((cw, ch, norm_uvs))

    charts.sort(key=lambda c: (-c[1], -c[0]))
    tile_w, tile_h = u1 - u0, v1 - v0
    tile_aspect = tile_w / max(1e-5, tile_h)
    total_area = sum((c[0] + 0.04) * (c[1] + 0.04) for c in charts)
    max_cw = max((c[0] for c in charts), default=1.0)
    lo_w = max(max_cw * 1.02, math.sqrt(total_area * tile_aspect) * 0.85)
    hi_w = lo_w * 4.5

    def try_pack(box_w, pad):
        x = y = row_h = 0.0
        placed = []
        for cw, ch, norm_uvs in charts:
            if x > 0.0 and x + cw + pad > box_w:
                x = 0.0; y += row_h + pad; row_h = 0.0
            placed.append((x, y, norm_uvs))
            x += cw + pad
            row_h = max(row_h, ch)
        return y + row_h, placed

    est_scale = (tile_w * atlas_px) / max(1e-4, lo_w * 1.25)
    pad_world = gutter_px / max(1.0, est_scale)
    best_w = hi_w
    best_h, best_placed = try_pack(hi_w, pad_world)
    for _ in range(14):
        mid = 0.5 * (lo_w + hi_w)
        h_used, pl = try_pack(mid, pad_world)
        if h_used <= mid / tile_aspect:
            best_w, best_h, best_placed = mid, h_used, pl
            hi_w = mid
        else:
            lo_w = mid

    inset = 2.5 / atlas_px
    iu0, iu1, iv0, iv1 = u0 + inset, u1 - inset, v0 + inset, v1 - inset
    scale_fit = min((iu1 - iu0) / max(1e-5, best_w), (iv1 - iv0) / max(1e-5, best_h))
    uv_lm_layer = bm.loops.layers.uv['UVMap_Light']
    face_map = {f.index: f for f in bm.faces}
    for ox, oy, norm_uvs in best_placed:
        for fi, fuv in norm_uvs:
            cf = face_map[fi]
            for lp, (lu, lv) in zip(cf.loops, fuv):
                lp[uv_lm_layer].uv = (iu0 + (ox + lu) * scale_fit, iv0 + (oy + lv) * scale_fit)
    bm.to_mesh(me)
    bm.free()
    me.update()
    return len(charts)


bpy.context.view_layer.update()
for oname, (u0, v0, u1, v1) in ATLAS_LAYOUT.items():
    o = bpy.data.objects[oname]
    me = o.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    else:
        me.uv_layers[0].name = 'UVMap'
    while len(me.uv_layers) > 1:
        me.uv_layers.remove(me.uv_layers[-1])
    uv_lm = me.uv_layers.new(name='UVMap_Light')
    me.uv_layers[0].active_render = True
    me.uv_layers.active = uv_lm

    if oname == 'court__ritual-stone':
        top_v0 = v0 + 0.020
        for poly in me.polygons:
            gny = poly.normal.z
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index]
                gx, gy, gz = b2g(v.co)
                lu = min(1.0, max(0.0, (gx + 3.500) / 7.000))
                lv = min(1.0, max(0.0, (gz + 4.238) / 8.476))
                if gny > 0.5:
                    uv_lm.data[li].uv = (u0 + lu * (u1 - u0), top_v0 + lv * (v1 - top_v0))
                else:
                    uv_lm.data[li].uv = (u0 + lu * (u1 - u0), v0 + lv * 0.014)
        print(f'  Packed UVMap_Light for {oname:26s} -> [{u0:.3f}..{u1:.3f}] x [{v0:.3f}..{v1:.3f}] (planar top-only)', flush=True)
    else:
        n_ch = pack_lightmap_charts(me, u0, v0, u1, v1)
        print(f'  Packed UVMap_Light for {oname:26s} -> [{u0:.3f}..{u1:.3f}] x [{v0:.3f}..{v1:.3f}] ({n_ch} charts)', flush=True)


# ==============================================================================
# STEP 9: CYCLES METAL GPU 256-SAMPLE BAKE — SOFT UNEVEN SHAFT + STRONG TABLET + LAMPS
# ==============================================================================
LM_SCALE = 1.8  # HDR dynamic range matched in buried-treasury.js!

print(f'Step 9: Setting up Cycles Metal GPU ({BAKE_SAMPLES} samples) with soft uneven shaft, stronger Tablet & 8 oil lamps...')
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices:
    d.use = (d.type == 'METAL')
scene.cycles.device = 'GPU'
scene.cycles.samples = BAKE_SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.008
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
scene.cycles.max_bounces = 3
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 1
scene.cycles.transmission_bounces = 0
scene.cycles.transparent_max_bounces = 4
scene.cycles.sample_clamp_indirect = 3.0

for hn in ('water__water', 'treasury__flame', 'treasury__dust-shaft', 'treasury__dust-motes', 'treasury__drips'):
    ho = bpy.data.objects.get(hn)
    if ho:
        ho.hide_render = True

world = scene.world or bpy.data.worlds.new('VaultWorld')
scene.world = world
world.use_nodes = True
wnt = world.node_tree
wnt.nodes.clear()
w_out = wnt.nodes.new('ShaderNodeOutputWorld')
w_bg = wnt.nodes.new('ShaderNodeBackground')
w_bg.inputs['Color'].default_value = (0.08, 0.15, 0.28, 1.0)
w_bg.inputs['Strength'].default_value = 0.05
wnt.links.new(w_bg.outputs['Background'], w_out.inputs['Surface'])


def add_aimed_light(name, ltype, pos_gltf, target_gltf, color, energy, **kwargs):
    ld = bpy.data.lights.new(name, type=ltype)
    ld.color = color
    ld.energy = energy
    for k, v in kwargs.items():
        setattr(ld, k, v)
    lo = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = g2b(*pos_gltf)
    if target_gltf is not None:
        d_vec = g2b(*target_gltf) - lo.location
        lo.rotation_euler = d_vec.to_track_quat('-Z', 'Y').to_euler()
    return lo


# SOURCE 1: SOFT, UNEVEN COLD PALE SHAFT FALLING THROUGH THE JAGGED BROKEN CEILING FISSURE (NO HARD CIRCLE!)
# Positioned ABOVE the solid ceiling (Y=16.5) with controlled spread so the ceiling masonry shields upper vault ribs
# -> upper ribs & upper walls genuinely fall away into hushed shadow while soft uneven cold daylight lights the 7x8 board!
add_aimed_light(
    'CeilingFissure_Shaft', 'AREA',
    pos_gltf=(-1.45, 16.50, -1.35),
    target_gltf=(0.10, 0.0, 0.25),
    color=(0.66, 0.84, 1.00),
    energy=28000.0,
    shape='RECTANGLE',
    size=2.2,
    size_y=3.4,
    spread=math.radians(36.0),
)
# Hushed cold blue-slate indirect scatter coming ABOVE the ceiling fissure so upper vault ribs stay dark & vaulted
# while carved lower walls & piers remain subtly legible in cold subterranean twilight (NEVER plain black!)
add_aimed_light(
    'CeilingFissure_Scatter', 'AREA',
    pos_gltf=(-1.15, 15.05, -1.15),
    target_gltf=(0.0, -0.5, -1.6),
    color=(0.24, 0.48, 0.94),
    energy=1050.0,
    shape='RECTANGLE',
    size=2.4,
    size_y=3.0,
    spread=math.radians(74.0),
)

# SOURCE 2: STRONG SACRED AMBER GLOW FROM THE TABLET OF DESTINIES (DRAWS THE EYE STRAIGHT TO THE DARK RECESS!)
add_aimed_light(
    'Tablet_AmberArea', 'AREA',
    pos_gltf=(0.0, 2.78, -8.06),
    target_gltf=(0.0, 1.35, -3.6),
    color=(1.00, 0.48, 0.06),     # Rich molten sacred amber-gold
    energy=1200.0,
    shape='RECTANGLE',
    size=1.15,
    size_y=1.55,
    spread=math.radians(118.0),
)
add_aimed_light(
    'Tablet_RecessGlow', 'POINT',
    pos_gltf=(0.0, 2.82, -8.62),
    target_gltf=None,
    color=(1.00, 0.44, 0.04),
    energy=420.0,
    shadow_soft_size=0.45,
)
add_aimed_light(
    'Tablet_StepSpill', 'POINT',
    pos_gltf=(0.0, 2.25, -7.10),
    target_gltf=None,
    color=(1.00, 0.48, 0.06),
    energy=185.0,
    shadow_soft_size=0.55,
)

# SOURCE 3: EIGHT SMALL OIL LAMPS (RICH WARM AMBER POOLS CATCHING HOARDS, PIERS & REFLECTING IN BLACK WATER!)
for li, (lx, ly, lz) in enumerate(OIL_LAMPS):
    e_lamp = 65.0 if li < 2 else (145.0 if li >= 6 else 110.0)
    add_aimed_light(
        f'OilLamp_{li}', 'POINT',
        pos_gltf=(lx, ly + 0.14, lz),
        target_gltf=None,
        color=(1.00, 0.44, 0.05),
        energy=e_lamp,
        shadow_soft_size=0.16,
    )

# Join temporary copies of all 9 baked meshes into ONE __bake_proxy for single-pass Metal GPU baking!
baked_names = list(ATLAS_LAYOUT.keys())
proxy_copies = []
for bn in baked_names:
    orig = bpy.data.objects[bn]
    cp = orig.copy()
    cp.data = orig.data.copy()
    bpy.context.collection.objects.link(cp)
    cp.hide_render = False
    proxy_copies.append(cp)

bpy.ops.object.select_all(action='DESELECT')
for cp in proxy_copies:
    cp.select_set(True)
bpy.context.view_layer.objects.active = proxy_copies[0]
bpy.ops.object.join()
proxy_obj = bpy.context.view_layer.objects.active
proxy_obj.name = '__bake_proxy'
proxy_obj.data.uv_layers.active = proxy_obj.data.uv_layers['UVMap_Light']

for bn in baked_names:
    bpy.data.objects[bn].hide_render = True

# 9A. 2048x2048 CYCLES COLORED DIFFUSE LIGHTMAP (256 SAMPLES)
t0 = time.time()
print(f'  Baking 2048x2048 Cycles colored Lightmap ({BAKE_SAMPLES} samples)...', flush=True)
lm_img = bpy.data.images.new('__bake_lm', width=2048, height=2048, alpha=False, float_buffer=True)
lm_img.colorspace_settings.name = 'Linear Rec.709'

bake_nodes = []
for mat in proxy_obj.data.materials:
    nt = mat.node_tree
    tn = nt.nodes.new('ShaderNodeTexImage')
    tn.image = lm_img
    for n in nt.nodes:
        n.select = False
    tn.select = True
    nt.nodes.active = tn
    bake_nodes.append((nt, tn))

scene.render.bake.margin = 16
scene.render.bake.margin_type = 'EXTEND'
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.use_pass_color = False
scene.render.bake.use_clear = True

bpy.ops.object.select_all(action='DESELECT')
proxy_obj.select_set(True)
bpy.context.view_layer.objects.active = proxy_obj
bpy.ops.object.bake(type='DIFFUSE')
print(f'  Lightmap bake finished in {time.time() - t0:.1f}s!', flush=True)

px = np.array(lm_img.pixels[:], dtype=np.float32).reshape((2048, 2048, 4))[:, :, :3]
print(f'  Lightmap linear HDR stats: min={px.min():.4f} p50={np.median(px):.4f} p95={np.percentile(px, 95):.4f} max={px.max():.3f}', flush=True)
norm_lin = np.clip(px / LM_SCALE, 0.0, 1.0)
srgb_px = np.where(norm_lin <= 0.0031308, norm_lin * 12.92, 1.055 * (norm_lin ** (1.0 / 2.4)) - 0.055)
srgb_px = np.clip(srgb_px, 0.0, 1.0)

lm_out = bpy.data.images.new('__lm_out', width=2048, height=2048, alpha=False)
lm_out.colorspace_settings.name = 'Non-Color'
out_rgba = np.ones((2048, 2048, 4), dtype=np.float32)
out_rgba[:, :, :3] = srgb_px
lm_out.pixels.foreach_set(out_rgba.ravel())
lm_path = os.path.join(OUT_DIR, 'treasury_lightmap.png')
lm_out.filepath_raw = lm_path
lm_out.file_format = 'PNG'
lm_out.save()
print(f'  Saved Cycles lightmap -> {lm_path}', flush=True)

# 9B. 2048x2048 CYCLES CONTACT AO
t1 = time.time()
print('  Baking 2048x2048 Cycles Contact AO (64x4 = 256 rays/texel)...', flush=True)
ao_img = bpy.data.images.new('__bake_ao', width=2048, height=2048, alpha=False, float_buffer=True)
ao_img.colorspace_settings.name = 'Non-Color'

ao_mat = bpy.data.materials.new('__ao_bake_mat')
ao_mat.use_nodes = True
ant = ao_mat.node_tree
ant.nodes.clear()
a_out = ant.nodes.new('ShaderNodeOutputMaterial')
a_em = ant.nodes.new('ShaderNodeEmission')
a_ao = ant.nodes.new('ShaderNodeAmbientOcclusion')
a_ao.samples = 4
a_ao.inputs['Distance'].default_value = 2.6
a_tn = ant.nodes.new('ShaderNodeTexImage')
a_tn.image = ao_img
a_tn.select = True
ant.nodes.active = a_tn
ant.links.new(a_ao.outputs['AO'], a_em.inputs['Color'])
ant.links.new(a_em.outputs['Emission'], a_out.inputs['Surface'])

proxy_obj.data.materials.clear()
proxy_obj.data.materials.append(ao_mat)
scene.cycles.samples = 64
bpy.ops.object.bake(type='EMIT')
print(f'  AO bake finished in {time.time() - t1:.1f}s!', flush=True)

ao_px = np.array(ao_img.pixels[:], dtype=np.float32).reshape((2048, 2048, 4))[:, :, :3]
ao_l = np.clip(ao_px[:, :, 0] ** 0.92, 0.0, 1.0)
ao_out = bpy.data.images.new('__ao_out', width=2048, height=2048, alpha=False)
ao_out.colorspace_settings.name = 'Non-Color'
ao_rgba = np.ones((2048, 2048, 4), dtype=np.float32)
ao_rgba[:, :, 0] = ao_l; ao_rgba[:, :, 1] = ao_l; ao_rgba[:, :, 2] = ao_l
ao_out.pixels.foreach_set(ao_rgba.ravel())
ao_path = os.path.join(OUT_DIR, 'treasury_ao.png')
ao_out.filepath_raw = ao_path
ao_out.file_format = 'PNG'
ao_out.save()
print(f'  Saved Cycles Contact AO -> {ao_path}', flush=True)

# Clean up temporary proxy, bake nodes & Cycles lights (ZERO embedded lights in GLB!)
for nt, tn in bake_nodes:
    if tn.name in nt.nodes:
        nt.nodes.remove(tn)
bpy.data.objects.remove(proxy_obj, do_unlink=True)
for lo in list(bpy.data.objects):
    if lo.type == 'LIGHT':
        bpy.data.objects.remove(lo, do_unlink=True)
for img_rem in (lm_img, lm_out, ao_img, ao_out):
    bpy.data.images.remove(img_rem, do_unlink=True)
bpy.data.materials.remove(ao_mat, do_unlink=True)

for o in bpy.data.objects:
    if o.type == 'MESH':
        o.hide_render = False
        if o.data.uv_layers:
            o.data.uv_layers[0].active_render = True
            o.data.uv_layers.active = o.data.uv_layers[0]

final_meshes = sorted(o.name for o in bpy.data.objects if o.type == 'MESH')
print(f'Final mesh count: {len(final_meshes)} -> {final_meshes}')

blend_out = os.path.join(OUT_DIR, 'buried-treasury-rebuilt.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend_out, compress=True)
raw_glb = os.path.join(OUT_DIR, 'buried-treasury-raw.glb')
bpy.ops.export_scene.gltf(
    filepath=raw_glb,
    export_format='GLB',
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_lights=False,
    export_cameras=False,
    export_yup=True,
)
print(f'Exported raw GLB -> {raw_glb}')
