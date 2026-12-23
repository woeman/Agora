#!/usr/bin/env python3
"""
Rebuild Saga IV · Sun Court (High-Noon Mesopotamian Law Senate) to full museum realism:
  - Preserves exact 7x8 battle floor bounds & position + all 3 unique carved dark-diorite law stelae
  - Replaces blocky cartoon orange brick with fine 1/3-size sun-dried mudbrick + peeling plaster + damp base
  - Rebuilds BOTH side gallery awnings as sagging multi-bay catenary woven linen canopies with fringed valances
  - Replaces ALL 36 toy-like lawmakers with naturally proportioned (7.5-head) sculpted robed Mesopotamian
    senators with pleated tunics, diagonal shoulder mantles, sculpted beards/headwear & muted mineral dyes
  - Rebuilds all 11 canal date palms with CC0 palm_bark + slender two-sided dusty-olive fronds + dry brown skirts
  - Rebuilds seamless high-noon desert sand terrain (zero pits, recessed canal bed, wind ripples) + midday sky dome
  - Bakes 256-sample Cycles Metal GPU lightmap + contact AO under HIGH NOON HARD WHITE SUN & DEEP COOL GALLERY SHADE!

Usage:
  blender --background --python blender/saga-arenas/rebuild-sun-court.py -- <orig.blend> <tex_dir> <out_dir> [--samples 256]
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
    if len(args) < 3:
        raise SystemExit('Usage: rebuild-sun-court.py <orig.blend> <tex_dir> <out_dir> [--samples 256]')
    samples = 256
    if '--samples' in args:
        samples = int(args[args.index('--samples') + 1])
    return args[0], args[1], args[2], samples


SRC_BLEND, TEX_DIR, OUT_DIR, BAKE_SAMPLES = parse_args()
os.makedirs(OUT_DIR, exist_ok=True)


def g2b(gx, gy, gz):
    return mathutils.Vector((gx, -gz, gy))


def b2g(v):
    return (v.x, v.z, -v.y)


def _ss(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def reset_vcol(me, col=(1.0, 1.0, 1.0, 1.0)):
    """Blender 5.3.1 safe: reuse color_attributes[0] in place (never call .remove()!)."""
    if me.color_attributes:
        ca = me.color_attributes[0]
        if ca.domain == 'CORNER':
            for item in ca.data:
                item.color = col
            return ca
    ca = me.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for item in ca.data:
        item.color = col
    return ca


def assign_triplanar_uv(bm, scale_u=0.45, scale_v=0.45):
    bm.normal_update()
    uv_l = bm.loops.layers.uv.verify()
    for f in bm.faces:
        gnx, gny, gnz = b2g(f.normal)
        ax, ay, az = abs(gnx), abs(gny), abs(gnz)
        if ay >= ax and ay >= az:
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv_l].uv = (gx * scale_u, gz * scale_v)
        elif ax >= az:
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv_l].uv = (gz * scale_u, gy * scale_v)
        else:
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv_l].uv = (gx * scale_u, gy * scale_v)


def delete_faces_where(obj, pred):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    kill = [f for f in bm.faces if pred(*b2g(f.calc_center_median()), f)]
    n = len(kill)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return n


# ==============================================================================
# STEP 0: LOAD SUN COURT BLEND & APPLY TRANSFORMS
# ==============================================================================
print(f'Step 0: Loading {SRC_BLEND}...')
bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)

for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.parent:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
for o in list(bpy.data.objects):
    if o.type in ('EMPTY', 'LIGHT', 'CAMERA'):
        bpy.data.objects.remove(o, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.select_set(True)
bpy.context.view_layer.objects.active = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


# ==============================================================================
# STEP 1: WIRE MUSEUM-GRADE CC0 + PROCEDURAL PBR MATERIALS
# ==============================================================================
print('Step 1: Building photographic Sun Court PBR materials...')


def load_tex(nt, fname, colorspace='sRGB'):
    fp = os.path.join(TEX_DIR, fname)
    img = bpy.data.images.load(fp, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    tn = nt.nodes.new('ShaderNodeTexImage')
    tn.image = img
    return tn


def wire_pbr_mat(mat_name, prefix, normal_strength=1.0, metallic_mult=0.0, use_vcol=True, double_sided=False):
    mat = bpy.data.materials.get(mat_name) or bpy.data.materials.new(mat_name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    t_alb = load_tex(nt, f'{prefix}_albedo.png', 'sRGB')
    t_nrm = load_tex(nt, f'{prefix}_normal.png', 'Non-Color')
    t_orm = load_tex(nt, f'{prefix}_orm.png', 'Non-Color')

    if use_vcol:
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Color'
        mix_c = nt.nodes.new('ShaderNodeMix')
        mix_c.data_type = 'RGBA'
        mix_c.blend_type = 'MULTIPLY'
        mix_c.inputs['Factor'].default_value = 1.0
        nt.links.new(t_alb.outputs['Color'], mix_c.inputs['A'])
        nt.links.new(vc.outputs['Color'], mix_c.inputs['B'])
        nt.links.new(mix_c.outputs['Result'], bsdf.inputs['Base Color'])
    else:
        nt.links.new(t_alb.outputs['Color'], bsdf.inputs['Base Color'])

    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = normal_strength
    nt.links.new(t_nrm.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])

    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
    if metallic_mult > 0.0:
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    else:
        bsdf.inputs['Metallic'].default_value = 0.0
    return mat


mat_floor    = wire_pbr_mat('ritual-stone',   'limestone_floor', normal_strength=0.95, metallic_mult=0.0, use_vcol=False)
mat_brick    = wire_pbr_mat('earthen-brick',  'earthen_brick',   normal_strength=1.25, metallic_mult=0.0, use_vcol=True)
mat_stone    = wire_pbr_mat('sandstone',      'sandstone',       normal_strength=1.15, metallic_mult=0.0, use_vcol=True)
mat_guardian = wire_pbr_mat('guardian-stone', 'guardian_stone',  normal_strength=1.10, metallic_mult=0.0, use_vcol=True)
mat_basalt   = wire_pbr_mat('basalt',         'basalt',          normal_strength=1.05, metallic_mult=0.0, use_vcol=True)
mat_lapis    = wire_pbr_mat('lapis',          'lapis',           normal_strength=1.00, metallic_mult=0.0, use_vcol=True)
mat_gold     = wire_pbr_mat('aged-gold',      'aged_gold',       normal_strength=0.95, metallic_mult=0.0, use_vcol=True)
mat_sand     = wire_pbr_mat('sand',           'sand',            normal_strength=1.15, metallic_mult=0.0, use_vcol=True)
mat_bark     = wire_pbr_mat('palm-bark',      'palm_bark',       normal_strength=1.20, metallic_mult=0.0, use_vcol=True)
mat_leaf     = wire_pbr_mat('leaf',           'palm_leaf',       normal_strength=0.80, metallic_mult=0.0, use_vcol=True, double_sided=True)
mat_crimson  = wire_pbr_mat('cloth-crimson',  'cloth_crimson',   normal_strength=1.10, metallic_mult=0.0, use_vcol=True, double_sided=True)
mat_cream    = wire_pbr_mat('cloth-cream',    'cloth_cream',     normal_strength=1.10, metallic_mult=0.0, use_vcol=True, double_sided=True)
mat_indigo   = wire_pbr_mat('cloth-indigo',   'cloth_indigo',    normal_strength=1.10, metallic_mult=0.0, use_vcol=True, double_sided=True)
mat_skin     = wire_pbr_mat('skin',           'skin',            normal_strength=0.55, metallic_mult=0.0, use_vcol=True)
mat_hair     = wire_pbr_mat('hair',           'hair',            normal_strength=0.95, metallic_mult=0.0, use_vcol=True)
mat_terra    = wire_pbr_mat('terracotta',     'terracotta',      normal_strength=1.00, metallic_mult=0.0, use_vcol=True)
mat_wax      = wire_pbr_mat('wax',            'wax',             normal_strength=0.65, metallic_mult=0.0, use_vcol=True)

# Preserve packed 1536x1024 carved black-diorite law stelae textures verbatim!
mat_law = bpy.data.materials['law-relief']
for n in mat_law.node_tree.nodes:
    if n.type == 'NORMAL_MAP':
        n.inputs['Strength'].default_value = 1.35
    elif n.type == 'BSDF_PRINCIPLED':
        n.inputs['Metallic'].default_value = 0.0

# ==============================================================================
# STEP 2: EXACT 7x8 FLOOR (1:1 2048px LIMESTONE) + WEATHERED STONE & MUDBRICK
# ==============================================================================
print('Step 2: Mapping exact 7x8 limestone floor, 1/3-size sun-dried mudbrick & weathered sandstone...')
floor_obj = bpy.data.objects['court__ritual-stone']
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
reset_vcol(floor_obj.data, (1.0, 1.0, 1.0, 1.0))
fpts = [b2g(v.co) for v in floor_obj.data.vertices]
print(f'  Exact 7x8 floor preserved: X=[{min(p[0] for p in fpts):.3f},{max(p[0] for p in fpts):.3f}] Y=[{min(p[1] for p in fpts):.3f},{max(p[1] for p in fpts):.3f}] Z=[{min(p[2] for p in fpts):.3f},{max(p[2] for p in fpts):.3f}]')

# 2A. Strip old palm trunks & distant floating village blocks from earthen-brick, break straight edges, re-UV to 1/3-size mudbrick!
eb_obj = bpy.data.objects['sun-court__earthen-brick']
k_tr = delete_faces_where(eb_obj, lambda gx, gy, gz, f: gx > 12.2 and gz < -11.5)
print(f'  Stripped {k_tr} old canal palm-trunk & distant floating village faces from earthen-brick')

bm_eb = bmesh.new()
bm_eb.from_mesh(eb_obj.data)
sub_e = [e for e in bm_eb.edges if e.calc_length() > 1.15 and max(b2g(e.verts[0].co)[2], b2g(e.verts[1].co)[2]) > -24.0]
if sub_e:
    bmesh.ops.subdivide_edges(bm_eb, edges=sub_e, cuts=1, use_grid_fill=True)
for v in bm_eb.verts:
    gx, gy, gz = b2g(v.co)
    if gz > -24.0:
        w = 0.012 * math.sin(gy * 3.9 + gz * 2.3) * math.cos(gx * 2.5 - gy * 1.7)
        wy = 0.010 * math.sin(gx * 3.1 + gz * 2.1)
        # Subtle ancient chipped merlon & upper wall erosion
        chip = -0.028 * max(0.0, math.sin(gx * 4.3 + gz * 3.7)) if gy > 4.8 else 0.0
        v.co = g2b(gx + w, gy + wy + chip, gz + w * 0.7)
assign_triplanar_uv(bm_eb, scale_u=0.62, scale_v=0.62)  # ~1/3 brick size (24x10 mudbrick courses!)
bm_eb.to_mesh(eb_obj.data)
bm_eb.free()
eb_obj.data.update()

ca_eb = reset_vcol(eb_obj.data, (1.0, 1.0, 1.0, 1.0))
for poly in eb_obj.data.polygons:
    for li in poly.loop_indices:
        v = eb_obj.data.vertices[eb_obj.data.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        h_ab = max(0.0, gy + 0.10)
        damp = max(0.0, 1.0 - h_ab / 0.58)
        dust = max(0.0, 1.0 - h_ab / 0.25) * 0.16
        mac = 0.94 + 0.08 * math.sin(gx * 0.43 + gz * 0.37) * math.cos(gy * 0.55 - gx * 0.27)
        r = mac * (1.0 - damp * 0.24) * (1.0 - dust) + 0.92 * dust
        g = mac * (1.0 - damp * 0.23) * (1.0 - dust) + 0.87 * dust
        b = mac * (1.0 - damp * 0.20) * (1.0 - dust) + 0.78 * dust
        ca_eb.data[li].color = (min(1.0, max(0.48, r)), min(1.0, max(0.48, g)), min(1.0, max(0.48, b)), 1.0)

# 2B. Strip distant floating village sandstone roofs (gx > 12.2 and gz < -11.5), weather sandstone & add desert stones!
ss_obj = bpy.data.objects['sun-court__sandstone']
k_sv = delete_faces_where(ss_obj, lambda gx, gy, gz, f: gx > 12.2 and gz < -11.5)
print(f'  Stripped {k_sv} distant floating village sandstone blocks')
bm_ss = bmesh.new()
bm_ss.from_mesh(ss_obj.data)
assign_triplanar_uv(bm_ss, scale_u=0.40, scale_v=0.40)
bm_ss.to_mesh(ss_obj.data)
bm_ss.free()
ss_obj.data.update()
ca_ss = reset_vcol(ss_obj.data, (1.0, 1.0, 1.0, 1.0))
for poly in ss_obj.data.polygons:
    for li in poly.loop_indices:
        v = ss_obj.data.vertices[ss_obj.data.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        sh = 0.94 + 0.07 * math.sin(gx * 0.55 + gz * 0.43) * math.cos(gx * 0.27 - gz * 0.61)
        bd = 0.90 + 0.10 * min(1.0, max(0.0, (gy + 0.85) / 0.85))
        ca_ss.data[li].color = (sh * bd, sh * bd * 0.99, sh * bd * 0.97, 1.0)

# 2C. Clean UVs on basalt, lapis, terracotta, wax + gently decimate dense aged-gold trim!
for m_o, sc in [('court__basalt', 0.52), ('sun-court__lapis', 0.55), ('sun-court__terracotta', 1.4), ('sun-court__wax', 1.4)]:
    o = bpy.data.objects.get(m_o)
    if not o:
        continue
    bm = bmesh.new()
    bm.from_mesh(o.data)
    assign_triplanar_uv(bm, scale_u=sc, scale_v=sc)
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    reset_vcol(o.data, (0.96, 0.96, 0.96, 1.0))

ag_obj = bpy.data.objects.get('sun-court__aged-gold')
# Strip old lawmaker staffs/headbands & old awning fringe combs from sun-court__aged-gold (ZERO double staffs or floating combs!)
# Keep: 2 braziers (|X|<3, Z~-7.2), 4 lanterns (|X|~4.9, Y<2.6), rear wall/lapis rosettes (Z<-7.5 or Y>3.1 at |X|<9 & Z<-7.5),
# and vertical canopy corner support poles!
def _is_old_gold_junk(x0, x1, y0, y1, z0, z1):
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1)
    # Old lawmaker staffs & headbands sitting along side benches (|X| in 4.9..7.4, -5.5 < Z < 4.5, Y < 3.6) & rear balcony (Z < -11.0, Y > 4.4)
    is_lantern = (4.55 < abs(cx) < 5.30) and (1.4 < cy < 2.45) and ((-4.4 < cz < -3.5) or (1.5 < cz < 2.4))
    is_side_staff_or_fillet = (4.85 < abs(cx) < 7.55) and (-5.5 < cz < 4.5) and (y1 < 3.75) and not is_lantern
    is_rear_staff_or_fillet = (cz < -11.15) and (y0 > 4.40) and (abs(cx) < 7.0)
    # Old hanging cloth-fringe comb strips along old awning beam edge (|X| in 5.2..5.9, Y in 3.7..4.6, -5.4 < Z < 4.5)
    is_old_fringe_or_pole = (abs(cx) > 5.20) and (y1 > 3.60) and (-5.5 < cz < 4.6)
    # Old thin dark brazier bowls (|X| in 1.5..2.8, Y in 1.85..2.55, Z in -7.8..-6.6) -> rebuilt cleanly as thick hammered bronze bowls!
    is_old_brazier = (1.50 < abs(cx) < 2.85) and (1.82 < cy < 2.55) and (-7.85 < cz < -6.55)
    return is_side_staff_or_fillet or is_rear_staff_or_fillet or is_old_fringe_or_pole or is_old_brazier

if ag_obj:
    # Strip junk connected islands cleanly
    bm_ag_c = bmesh.new()
    bm_ag_c.from_mesh(ag_obj.data)
    bm_ag_c.faces.ensure_lookup_table()
    vis_a, kill_a = set(), []
    for f in bm_ag_c.faces:
        if f.index in vis_a: continue
        q = deque([f]); vis_a.add(f.index); isl = []; pts = []
        while q:
            c = q.popleft(); isl.append(c)
            for v in c.verts: pts.append(b2g(v.co))
            for e in c.edges:
                for nf in e.link_faces:
                    if nf.index not in vis_a: vis_a.add(nf.index); q.append(nf)
        xs, ys, zs = [p[0] for p in pts], [p[1] for p in pts], [p[2] for p in pts]
        if _is_old_gold_junk(min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)):
            kill_a.extend(isl)
    if kill_a:
        bmesh.ops.delete(bm_ag_c, geom=kill_a, context='FACES')
        bm_ag_c.to_mesh(ag_obj.data)
        ag_obj.data.update()
        print(f'  Stripped {len(kill_a)} old staff/fringe/pole faces from sun-court__aged-gold')
    bm_ag_c.free()
if ag_obj and len(ag_obj.data.vertices) > 10000:
    dec = ag_obj.modifiers.new(name='OptGold', type='DECIMATE')
    dec.decimate_type = 'COLLAPSE'
    dec.ratio = 0.68
    dec.use_collapse_triangulate = True
    bpy.ops.object.select_all(action='DESELECT')
    ag_obj.select_set(True)
    bpy.context.view_layer.objects.active = ag_obj
    bpy.ops.object.modifier_apply(modifier=dec.name)
    print(f'  Optimized sun-court__aged-gold: {len(ag_obj.data.vertices)} verts')

# 2D. Single-stone Lamassu guardian statues with carved crevice shading & sun-worn high points!
gs_obj = bpy.data.objects['sun-court__guardian-stone']
bm_gs = bmesh.new()
bm_gs.from_mesh(gs_obj.data)
uv_gs = bm_gs.loops.layers.uv.verify()
for f in bm_gs.faces:
    for lp in f.loops:
        u, v = lp[uv_gs].uv
        lp[uv_gs].uv = (u * 0.45, v * 0.45)
bm_gs.normal_update()
vert_curv = {}
for v in bm_gs.verts:
    if not v.link_edges:
        vert_curv[v.index] = 0.0
        continue
    avg = sum((e.other_vert(v).co for e in v.link_edges), mathutils.Vector()) / len(v.link_edges)
    diff = v.co - avg
    vert_curv[v.index] = max(-1.0, min(1.0, diff.dot(v.normal) / max(0.015, diff.length + 0.012) * 2.2))
bm_gs.to_mesh(gs_obj.data)
bm_gs.free()
gs_obj.data.update()
ca_gs = reset_vcol(gs_obj.data, (1.0, 1.0, 1.0, 1.0))
for poly in gs_obj.data.polygons:
    for li in poly.loop_indices:
        vi = gs_obj.data.loops[li].vertex_index
        gx, gy, gz = b2g(gs_obj.data.vertices[vi].co)
        cv = vert_curv.get(vi, 0.0)
        if cv < 0.0:
            t = min(1.0, -cv)
            r, g, b = 1.0 - t * 0.34, 1.0 - t * 0.35, 1.0 - t * 0.32
        else:
            t = min(1.0, cv)
            r, g, b = 1.0 + t * 0.12, 1.0 + t * 0.11, 1.0 + t * 0.09
        bd = 0.90 + 0.10 * min(1.0, max(0.0, (gy - 1.2) / 1.0))
        ca_gs.data[li].color = (min(1.0, max(0.45, r * bd)), min(1.0, max(0.45, g * bd)), min(1.0, max(0.45, b * bd)), 1.0)


# ==============================================================================
# STEP 3: STRIP OLD TOY LAWMAKERS & RIGID AWNINGS -> BUILD SAGGING WOVEN AWNINGS!
# ==============================================================================
print('Step 3: Stripping old toy lawmakers & rigid awnings, building sagging woven linen canopies...')


def strip_islands_where(obj, island_pred):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    vis = set()
    kill_faces = []
    for f in bm.faces:
        if f.index in vis:
            continue
        q = deque([f])
        vis.add(f.index)
        isl = []
        pts = []
        while q:
            c = q.popleft()
            isl.append(c)
            for v in c.verts:
                pts.append(b2g(v.co))
            for e in c.edges:
                for nf in e.link_faces:
                    if nf.index not in vis:
                        vis.add(nf.index)
                        q.append(nf)
        xs, ys, zs = [p[0] for p in pts], [p[1] for p in pts], [p[2] for p in pts]
        if island_pred(min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)):
            kill_faces.extend(isl)
    if kill_faces:
        bmesh.ops.delete(bm, geom=kill_faces, context='FACES')
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return len(kill_faces)


# Keep ONLY ceremonial banners on cloth-crimson (Z < -8.0 and Y > 4.2 and |X| > 6.3) and REAL desk/lectern scrolls on cloth-cream!
# (Old cream lawmakers had fragmented shoulder/cap sub-islands behind |X| > 4.93 and |X| > 6.43 -> strip 100% of those cleanly!)
k_cr = strip_islands_where(bpy.data.objects['sun-court__cloth-crimson'],
                           lambda x0, x1, y0, y1, z0, z1: not (z1 < -8.0 and y0 > 4.2 and max(abs(x0), abs(x1)) > 6.2))
def _is_real_desk_scroll(x0, x1, y0, y1, z0, z1):
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1)
    if (y1 - y0) > 0.22:
        return False
    is_lectern = abs(cx) < 2.15 and 2.05 < cy < 2.50 and -7.65 < cz < -6.55
    is_lo_desk = 4.10 < abs(cx) < 4.92 and 1.15 < cy < 1.48 and -5.60 < cz < 4.75
    is_hi_desk = 5.65 < abs(cx) < 6.42 and 2.26 < cy < 2.60 and -5.60 < cz < 4.75
    return is_lectern or is_lo_desk or is_hi_desk

k_cm = strip_islands_where(bpy.data.objects['sun-court__cloth-cream'],
                           lambda x0, x1, y0, y1, z0, z1: not _is_real_desk_scroll(x0, x1, y0, y1, z0, z1))
k_in = strip_islands_where(bpy.data.objects['sun-court__cloth-indigo'],
                           lambda x0, x1, y0, y1, z0, z1: True)
print(f'  Stripped old toy cloth/awning faces: crimson={k_cr}, cream={k_cm}, indigo={k_in}')

# Remove old skin & hair objects completely (will rebuild cleanly!)
for old_n in ('sun-court__skin', 'sun-court__hair'):
    o = bpy.data.objects.get(old_n)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)

# Re-UV remaining ceremonial banners & desk scrolls cleanly before appending new awnings & lawmakers
bm_cr = bmesh.new(); bm_cr.from_mesh(bpy.data.objects['sun-court__cloth-crimson'].data)
assign_triplanar_uv(bm_cr, scale_u=0.65, scale_v=0.65)
bm_cm = bmesh.new(); bm_cm.from_mesh(bpy.data.objects['sun-court__cloth-cream'].data)
assign_triplanar_uv(bm_cm, scale_u=1.1, scale_v=1.1)
bm_in = bmesh.new()


def add_sagging_woven_awning(bm, x_outer, x_inner, z_bays, y_outer=4.68, y_inner=4.16, sag=0.22, valance_drop=0.38, seed=1):
    """
    Build a realistic hand-loomed sagging multi-bay catenary linen awning with natural gravity drape between
    cross-beams, wind-billow ripples, and a draped overhanging woven front valance!
    """
    uv_l = bm.loops.layers.uv.verify()
    nx = 12
    nz_per_bay = 8
    z_samples = []
    bay_phase = []
    for bi in range(len(z_bays) - 1):
        za, zb = z_bays[bi], z_bays[bi + 1]
        for k in range(nz_per_bay + (1 if bi == len(z_bays) - 2 else 0)):
            tb = k / float(nz_per_bay)
            z_samples.append(za + tb * (zb - za))
            bay_phase.append(tb)

    z0_all, z1_all = z_bays[0], z_bays[-1]
    z_span = max(0.5, z1_all - z0_all)
    grid = []
    for iz, (gz, tb) in enumerate(zip(z_samples, bay_phase)):
        # Authentic catenary sag between rafters (peaks at rafters tb=0/1, sags smoothly in bay middle tb=0.5!)
        cat_z = math.sin(tb * math.pi) ** 1.35
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            gx = x_outer + tx * (x_inner - x_outer)
            # Slope from outer wall to inner gallery beam + catenary sag across both Z & X + delicate wind ripple!
            cat_x = 0.25 + 0.75 * (math.sin(tx * math.pi) ** 0.85)
            flutter = 0.018 * math.sin(gz * 3.1 + tx * 5.2 + seed) + 0.010 * math.cos(gz * 6.4 - tx * 3.8)
            gy = y_outer + tx * (y_inner - y_outer) - sag * cat_z * cat_x + flutter * cat_x
            v = bm.verts.new(g2b(gx, gy, gz))
            u_tex = (gz - z0_all) / z_span * 2.8
            v_tex = 0.08 + tx * 0.72  # strictly clean woven linen center (ZERO mid-awning stripe!)
            row.append((v, u_tex, v_tex))
        grid.append(row)

    for iz in range(len(grid) - 1):
        for ix in range(nx):
            v00, u00, w00 = grid[iz][ix]
            v10, u10, w10 = grid[iz][ix + 1]
            v11, u11, w11 = grid[iz + 1][ix + 1]
            v01, u01, w01 = grid[iz + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.normal_update()
            if b2g(f.normal)[1] < 0.0:
                f.normal_flip()
            f.smooth = True
            uv_map = {v00: (u00, w00), v10: (u10, w10), v11: (u11, w11), v01: (u01, w01)}
            for lp in f.loops:
                lp[uv_l].uv = uv_map[lp.vert]

    # Hanging draped scalloped woven valance along the inner courtyard edge (casts ruffled high-noon shadow!)
    nv = 4
    val_grid = []
    for iz, (gz, tb) in enumerate(zip(z_samples, bay_phase)):
        v_top, u_t, _ = grid[iz][-1]
        gx0, gy0, gz0 = b2g(v_top.co)
        col_v = [(v_top, u_t, 0.86)]
        # Gentle scalloped hem & soft vertical wind drape
        scallop = 0.065 * abs(math.sin(tb * math.pi * 2.0)) + 0.022 * math.sin(gz * 5.5 + seed)
        drop_here = valance_drop - scallop
        for iv in range(1, nv + 1):
            tv = iv / float(nv)
            out_sway = (1.0 if x_inner > 0 else -1.0) * (-0.045 * (tv ** 1.4) + 0.024 * math.sin(gz * 3.8 + tv * 2.2 + seed) * tv)
            v = bm.verts.new(g2b(gx0 + out_sway, gy0 - tv * drop_here, gz0))
            col_v.append((v, u_t, 0.86 + tv * 0.13))  # hits woven border stripe at V=0.87..0.95!
        val_grid.append(col_v)

    for iz in range(len(val_grid) - 1):
        for iv in range(nv):
            v00, u00, w00 = val_grid[iz][iv]
            v10, u10, w10 = val_grid[iz][iv + 1]
            v11, u11, w11 = val_grid[iz + 1][iv + 1]
            v01, u01, w01 = val_grid[iz + 1][iv]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            for lp, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                lp[uv_l].uv = uv


# Left gallery awning (sun-faded madder rust-crimson woven linen, 4 full bays casting DEEP COOL SHADE!)
add_sagging_woven_awning(bm_cr, x_outer=-8.30, x_inner=-5.34, z_bays=[-5.15, -2.80, -0.45, 1.90, 4.25],
                         y_outer=4.68, y_inner=4.16, sag=0.23, valance_drop=0.38, seed=11)
# Right gallery awning (unbleached raw flax linen with faded woven border, 3 bays -> deep shade + sunlit front contrast!)
add_sagging_woven_awning(bm_cm, x_outer=8.30, x_inner=5.34, z_bays=[-5.20, -3.10, -1.00, 1.10],
                         y_outer=4.68, y_inner=4.16, sag=0.22, valance_drop=0.36, seed=23)


# ==============================================================================
# STEP 4: SCULPT 36 NATURALLY PROPORTIONED ROBED MESOPOTAMIAN LAWMAKERS!
# ==============================================================================
print('Step 4: Sculpting 36 naturally proportioned ancient Mesopotamian lawmakers with draped cloth folds...')
bm_sk = bmesh.new()
bm_hr = bmesh.new()
bm_gd_add = bmesh.new()
bms_cloth = {'cloth-cream': bm_cm, 'cloth-indigo': bm_in, 'cloth-crimson': bm_cr}

# Track per-figure loop color tints so EVERY lawmaker has subtle natural mineral-dye & fold-crevice variation!
cloth_vcol_tags = {'cloth-cream': [], 'cloth-indigo': [], 'cloth-crimson': []}
skin_vcol_tags = []
hair_vcol_tags = []


def p_local(lx, ly, lz, cx, cy, cz, yaw):
    cyw, syw = math.cos(yaw), math.sin(yaw)
    return g2b(cx + lx * cyw + lz * syw, cy + ly, cz - lx * syw + lz * cyw)


def add_draped_loft(bm, sections, cx, cy, cz, yaw, segs=16, fold_amp=0.065, fold_freq=10,
                    diag_twist=0.0, twist_top=0.0, cap_bot=True, cap_top=True, uv_scale=2.2,
                    tint=(1.0, 1.0, 1.0), tag_list=None, seed=1, diagonal_shawl=False):
    """High-detail draped woven-cloth loft with vertical & diagonal Babylonian shawl pleats baked into ONE seamless mesh (ZERO self-intersection!)."""
    uv_l = bm.loops.layers.uv.verify()
    rings = []
    y_min = sections[0][0]
    y_span = max(1e-4, sections[-1][0] - y_min)
    for y, rx, rz, zo, xo, fw in sections:
        ty = (y - y_min) / y_span
        tw = twist_top * max(0.0, (ty - 0.25) / 0.75)
        ctw, stw = math.cos(tw), math.sin(tw)
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            # Rich organic Mesopotamian linen pleats (asymmetric double-harmonic ridges + subtle diagonal drape!)
            ph = a * fold_freq + ty * diag_twist + seed * 0.7
            fold_v = 0.62 * math.sin(ph) + 0.28 * math.cos(a * (fold_freq - 3) - ty * 2.4 + seed) + 0.14 * math.sin(a * 3.0 + ty * 1.8)
            shawl_ridge = 0.0
            shawl_ao = 1.0
            if diagonal_shawl and 0.42 < ty < 0.94:
                # Sculpted Babylonian wrapped wool shawl ridge sweeping smoothly from left shoulder to right hip (zero separate overlapping mesh!)
                diag_u = (ty - 0.68) * 3.4 - math.cos(a - 0.55) * 1.15
                shawl_ridge = 0.075 * math.exp(-(diag_u ** 2) * 3.2) * math.sin(max(0.0, min(1.0, (ty - 0.42) / 0.52)) * math.pi)
                # Subtle soft fold crease right under the diagonal shawl edge
                shawl_ao = 1.0 - 0.14 * math.exp(-((diag_u + 0.42) ** 2) * 5.0)
            flute = 1.0 + fold_amp * fw * fold_v + shawl_ridge
            dx0 = math.cos(a) * rx * flute
            dz0 = math.sin(a) * rz * flute
            lx = xo + dx0 * ctw + dz0 * stw
            lz = zo - dx0 * stw + dz0 * ctw
            v = bm.verts.new(p_local(lx, y, lz, cx, cy, cz, yaw))
            # Fold valley shadow & hem dust tint stored per vertex!
            fold_ao = (0.86 + 0.16 * max(-1.0, min(1.0, fold_v))) * shawl_ao
            hem_ao = 0.88 + 0.12 * min(1.0, ty * 2.5)
            col = (min(1.0, tint[0] * fold_ao * hem_ao),
                   min(1.0, tint[1] * fold_ao * hem_ao),
                   min(1.0, tint[2] * fold_ao * hem_ao), 1.0)
            # Keep robe V strictly inside [0.05..0.80] so woven border stripes (V>0.87) NEVER tile across robes!
            v_robe = 0.06 + (ty * 0.72)
            ring.append((v, (i / float(segs)) * uv_scale * 0.85, v_robe, col))
        rings.append(ring)

    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        y_mid = 0.5 * (sections[k][0] + sections[k + 1][0])
        c_mid = p_local(0.5 * (sections[k][4] + sections[k + 1][4]), y_mid, 0.5 * (sections[k][3] + sections[k + 1][3]), cx, cy, cz, yaw)
        for i in range(segs):
            i1 = (i + 1) % segs
            v00, u00, w00, c00 = r0[i]
            v10, u10, w10, c10 = r0[i1]
            v11, u11, w11, c11 = r1[i1]
            v01, u01, w01, c01 = r1[i]
            f = bm.faces.new((v00, v01, v11, v10))
            f.normal_update()
            if f.normal.dot(f.calc_center_median() - c_mid) < 0.0:
                f.normal_flip()
            f.smooth = True
            dmap = {v00: ((u00, w00), c00), v01: ((u01, w01), c01), v11: ((u11, w11), c11), v10: ((u10, w10), c10)}
            for lp in f.loops:
                uv, col = dmap[lp.vert]
                lp[uv_l].uv = uv
                if tag_list is not None:
                    tag_list.append(col)
    if cap_bot:
        y, rx, rz, zo, xo, _ = sections[0]
        c0 = bm.verts.new(p_local(xo, y, zo, cx, cy, cz, yaw))
        dc = (tint[0] * 0.65, tint[1] * 0.65, tint[2] * 0.65, 1.0)
        for i in range(segs):
            f = bm.faces.new((rings[0][(i + 1) % segs][0], rings[0][i][0], c0))
            for lp in f.loops:
                lp[uv_l].uv = (0.5, 0.5)
                if tag_list is not None:
                    tag_list.append(dc)
    if cap_top:
        y, rx, rz, zo, xo, _ = sections[-1]
        c1 = bm.verts.new(p_local(xo, y, zo, cx, cy, cz, yaw))
        tc = (tint[0] * 0.94, tint[1] * 0.94, tint[2] * 0.94, 1.0)
        for i in range(segs):
            f = bm.faces.new((rings[-1][i][0], rings[-1][(i + 1) % segs][0], c1))
            for lp in f.loops:
                lp[uv_l].uv = (0.5, 0.5)
                if tag_list is not None:
                    tag_list.append(tc)


def add_sculpted_tube(bm, pts, radii, cx, cy, cz, yaw, segs=9, cap_end=True, uv_scale=2.2,
                      tint=(1.0, 1.0, 1.0), tag_list=None, ellipse_y=1.0):
    uv_l = bm.loops.layers.uv.verify()
    rings = []
    n_p = len(pts)
    for k, pt in enumerate(pts):
        if k == 0:
            t = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2])
        elif k == n_p - 1:
            t = (pt[0] - pts[k - 1][0], pt[1] - pts[k - 1][1], pt[2] - pts[k - 1][2])
        else:
            t = (pts[k + 1][0] - pts[k - 1][0], pts[k + 1][1] - pts[k - 1][1], pts[k + 1][2] - pts[k - 1][2])
        tv = mathutils.Vector(t)
        tv = tv.normalized() if tv.length > 1e-6 else mathutils.Vector((0, 1, 0))
        up = mathutils.Vector((0, 1, 0)) if abs(tv.y) < 0.9 else mathutils.Vector((1, 0, 0))
        u = tv.cross(up).normalized()
        w = tv.cross(u).normalized()
        r = radii[k]
        ring = []
        tk = k / max(1.0, float(n_p - 1))
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            o = u * (math.cos(a) * r) + w * (math.sin(a) * r * ellipse_y)
            v = bm.verts.new(p_local(pt[0] + o.x, pt[1] + o.y, pt[2] + o.z, cx, cy, cz, yaw))
            sh = 0.92 + 0.08 * math.sin(a)
            col = (min(1.0, tint[0] * sh), min(1.0, tint[1] * sh), min(1.0, tint[2] * sh), 1.0)
            ring.append((v, (i / float(segs)) * uv_scale * 0.4, tk * uv_scale * 0.7, col))
        rings.append(ring)
    for k in range(len(rings) - 1):
        c_mid = p_local(0.5 * (pts[k][0] + pts[k + 1][0]), 0.5 * (pts[k][1] + pts[k + 1][1]), 0.5 * (pts[k][2] + pts[k + 1][2]), cx, cy, cz, yaw)
        for i in range(segs):
            i1 = (i + 1) % segs
            f = bm.faces.new((rings[k][i][0], rings[k + 1][i][0], rings[k + 1][i1][0], rings[k][i1][0]))
            f.normal_update()
            if f.normal.dot(f.calc_center_median() - c_mid) < 0.0:
                f.normal_flip()
            f.smooth = True
            dmap = {nd[0]: ((nd[1], nd[2]), nd[3]) for nd in (rings[k][i], rings[k + 1][i], rings[k + 1][i1], rings[k][i1])}
            for lp in f.loops:
                uv, col = dmap[lp.vert]
                lp[uv_l].uv = uv
                if tag_list is not None:
                    tag_list.append(col)
    if cap_end:
        c0 = bm.verts.new(p_local(*pts[0], cx, cy, cz, yaw))
        c1 = bm.verts.new(p_local(*pts[-1], cx, cy, cz, yaw))
        cc = (tint[0] * 0.90, tint[1] * 0.90, tint[2] * 0.90, 1.0)
        for i in range(segs):
            for tri in [(rings[0][(i + 1) % segs][0], rings[0][i][0], c0),
                        (rings[-1][i][0], rings[-1][(i + 1) % segs][0], c1)]:
                f = bm.faces.new(tri)
                for lp in f.loops:
                    lp[uv_l].uv = (0.5, 0.5)
                    if tag_list is not None:
                        tag_list.append(cc)


def add_anatomical_head(cx, cy, cz, yaw, hx_l, hy_l, hz_l, head_yaw, head_pitch, head_roll,
                        bm_cap, cap_tags, cap_tint, cap_style, skin_tint, hair_tint, s=1.0):
    """
    Museum-sculpted 7.5-head natural Mesopotamian human head:
    - subdiv-2 anatomical cranium with brow arch, subtly recessed shaded eye sockets, nose bridge & cheekbones
    - organic sculpted curled Mesopotamian beard seamlessly hugging the jaw & chin (ZERO flat blocky collars!)
    - snug sculpted Babylonian headwear (curled Gudea wool cap, draped linen turban, or bronze royal fillet)
    """
    hyaw = yaw + head_yaw
    cyw, syw = math.cos(yaw), math.sin(yaw)
    hx = cx + hx_l * cyw + hz_l * syw
    hz = cz - hx_l * syw + hz_l * cyw
    hy = cy + hy_l

    def hp(lx, ly, lz):
        if head_roll:
            cr, sr = math.cos(head_roll), math.sin(head_roll)
            lx, ly = lx * cr - ly * sr, lx * sr + ly * cr
        if head_pitch:
            cp, sp = math.cos(head_pitch), math.sin(head_pitch)
            ly, lz = ly * cp - lz * sp, ly * sp + lz * cp
        return p_local(lx * s, ly * s, lz * s, hx, hy, hz, hyaw)

    # 1. Natural neck column joining shoulders cleanly to jaw/cranium
    add_sculpted_tube(bm_sk, [(0.0, -0.025 * s, -0.008 * s), (0.0, 0.042 * s, -0.004 * s), (0.0, 0.088 * s, 0.002 * s)],
                      [0.054 * s, 0.046 * s, 0.050 * s], hx, hy, hz, hyaw, segs=10,
                      tint=(skin_tint[0] * 0.88, skin_tint[1] * 0.86, skin_tint[2] * 0.84), tag_list=skin_vcol_tags)

    # 2. Sculpted organic oval human head with brow arch, eye sockets, nose bridge & cheekbones!
    uv_sk = bm_sk.loops.layers.uv.verify()
    bmt_h = bmesh.new()
    bmesh.ops.create_icosphere(bmt_h, subdivisions=2, radius=1.0)
    bmt_h.verts.ensure_lookup_table()
    vmap_h, vcol_h, vuv_h = {}, {}, {}
    for v in bmt_h.verts:
        ux, uy, uz = v.co.x, v.co.z, -v.co.y  # +Y up, +Z forward face
        jaw_taper = 0.80 + 0.20 * max(0.0, min(1.0, (uy + 0.85) / 1.35))
        rx = 0.070 * jaw_taper
        ry = 0.094
        rz = 0.082 * (0.92 + 0.08 * max(0.0, uy))
        lx = ux * rx
        ly = 0.132 + uy * ry
        lz = 0.006 + uz * rz
        # Subtle brow arch, recessed eye sockets, nose bridge & cheekbones -> unmistakably human up close!
        eye_ao = 1.0
        if uz > 0.45:
            # Recessed eye sockets around |ux|~0.32, uy~0.08
            eye_l = math.exp(-(((abs(ux) - 0.30) / 0.16) ** 2)) * math.exp(-(((uy - 0.07) / 0.13) ** 2))
            lz -= 0.008 * eye_l
            eye_ao -= 0.26 * eye_l
            # Prominent gentle brow ridge above eyes
            brow_f = math.exp(-(((uy - 0.25) / 0.11) ** 2)) * math.exp(-((ux / 0.56) ** 2))
            lz += 0.007 * brow_f
            # Sculpted nose bridge & tip
            nose_f = math.exp(-((ux / 0.13) ** 2)) * math.exp(-(((uy + 0.08) / 0.20) ** 2))
            lz += 0.017 * nose_f
            # Subtle cheekbone volume
            cheek_f = math.exp(-(((abs(ux) - 0.38) / 0.18) ** 2)) * math.exp(-(((uy + 0.14) / 0.16) ** 2))
            lz += 0.005 * cheek_f
            # Gentle shadow under nose & lower lip
            under_n = math.exp(-((ux / 0.20) ** 2)) * math.exp(-(((uy + 0.30) / 0.10) ** 2))
            eye_ao -= 0.12 * under_n
        nv = bm_sk.verts.new(hp(lx, ly, lz))
        vmap_h[v.index] = nv
        sh = (0.90 + 0.12 * max(0.0, min(1.0, (uy + 0.6) / 1.2))) * max(0.68, eye_ao)
        vcol_h[nv] = (min(1.0, skin_tint[0] * sh), min(1.0, skin_tint[1] * sh * 0.99), min(1.0, skin_tint[2] * sh * 0.97), 1.0)
        vuv_h[nv] = (0.5 + math.atan2(ux, uz) / (2.0 * math.pi), 0.5 + uy * 0.45)
    c_head = hp(0.0, 0.132, 0.006)
    for f in bmt_h.faces:
        nf = bm_sk.faces.new([vmap_h[v.index] for v in f.verts])
        nf.normal_update()
        if nf.normal.dot(nf.calc_center_median() - c_head) < 0.0:
            nf.normal_flip()
        nf.smooth = True
        for lp in nf.loops:
            lp[uv_sk].uv = vuv_h[lp.vert]
            skin_vcol_tags.append(vcol_h[lp.vert])
    bmt_h.free()

    # 3. Organic sculpted curled Mesopotamian beard (subdiv-2 deformed curved spade hugging jaw & cheeks, ZERO boxy wall!)
    uv_hr = bm_hr.loops.layers.uv.verify()
    bmt_b = bmesh.new()
    bmesh.ops.create_icosphere(bmt_b, subdivisions=2, radius=1.0)
    bmt_b.verts.ensure_lookup_table()
    vmap_b, vcol_b, vuv_b = {}, {}, {}
    for v in bmt_b.verts:
        ux, uy, uz = v.co.x, v.co.z, -v.co.y
        # Taper cleanly down to a soft rounded Babylonian beard tip & hug the jawline above
        t_bot = max(0.0, min(1.0, (uy + 1.0) * 0.5))
        w_taper = 0.58 + 0.44 * math.sin(t_bot * math.pi * 0.78)
        curl = 1.0 + 0.055 * math.sin(ux * 14.0) * (0.4 + 0.6 * max(0.0, uz))
        lx = ux * 0.058 * w_taper * curl
        ly = 0.032 + uy * 0.068
        # Curve smoothly back around the cheeks at the top, gently draping forward onto upper chest below
        cheek_wrap = -0.022 * (ux * ux)
        lz = 0.044 + uz * 0.034 * (0.75 + 0.25 * t_bot) + cheek_wrap + 0.008 * (1.0 - t_bot)
        nv = bm_hr.verts.new(hp(lx, ly, lz))
        vmap_b[v.index] = nv
        sh_b = 0.84 + 0.18 * (0.5 + 0.5 * math.sin(ux * 14.0)) * (0.65 + 0.35 * t_bot)
        vcol_b[nv] = (min(1.0, hair_tint[0] * sh_b), min(1.0, hair_tint[1] * sh_b), min(1.0, hair_tint[2] * sh_b), 1.0)
        vuv_b[nv] = (0.5 + ux * 0.45, t_bot * 0.85)
    c_beard = hp(0.0, 0.032, 0.042)
    for f in bmt_b.faces:
        nf = bm_hr.faces.new([vmap_b[v.index] for v in f.verts])
        nf.normal_update()
        if nf.normal.dot(nf.calc_center_median() - c_beard) < 0.0:
            nf.normal_flip()
        nf.smooth = True
        for lp in nf.loops:
            lp[uv_hr].uv = vuv_b[lp.vert]
            hair_vcol_tags.append(vcol_b[lp.vert])
    bmt_b.free()

    # 4. Soft sculpted back hair curving cleanly around the nape
    hair_sec = [
        (0.014 * s, 0.064 * s, 0.042 * s, -0.048 * s, 0.0, 0.7),
        (0.070 * s, 0.072 * s, 0.050 * s, -0.042 * s, 0.0, 0.6),
        (0.132 * s, 0.074 * s, 0.056 * s, -0.028 * s, 0.0, 0.4),
        (0.184 * s, 0.066 * s, 0.060 * s, -0.015 * s, 0.0, 0.2),
    ]
    add_draped_loft(bm_hr, hair_sec, hx, hy, hz, hyaw, segs=12, fold_amp=0.045, fold_freq=9,
                    uv_scale=2.5, tint=hair_tint, tag_list=hair_vcol_tags)

    # 5. Varied authentic Babylonian headwear seated snugly on the brow/crown (y >= 0.166)
    if cap_style == 0:
        # Classic Gudea of Lagash brimmed curled-wool royal senator cap
        cap_sec = [
            (0.165 * s, 0.075 * s, 0.088 * s,  0.002 * s, 0.0, 0.25),
            (0.186 * s, 0.086 * s, 0.098 * s,  0.003 * s, 0.0, 0.45),
            (0.208 * s, 0.080 * s, 0.090 * s,  0.000 * s, 0.0, 0.35),
            (0.232 * s, 0.066 * s, 0.076 * s, -0.004 * s, 0.0, 0.20),
            (0.246 * s, 0.036 * s, 0.042 * s, -0.006 * s, 0.0, 0.05),
        ]
        add_draped_loft(bm_cap, cap_sec, hx, hy, hz, hyaw, segs=14, fold_amp=0.032, fold_freq=8,
                        uv_scale=2.6, tint=cap_tint, tag_list=cap_tags)
    elif cap_style == 1:
        # Soft layered draped Babylonian woven linen turban
        turb_sec = [
            (0.164 * s, 0.076 * s, 0.088 * s,  0.002 * s, 0.0, 0.35),
            (0.190 * s, 0.088 * s, 0.100 * s,  0.003 * s, 0.0, 0.65),
            (0.214 * s, 0.082 * s, 0.092 * s, -0.002 * s, 0.0, 0.55),
            (0.236 * s, 0.056 * s, 0.064 * s, -0.006 * s, 0.0, 0.22),
        ]
        add_draped_loft(bm_cap, turb_sec, hx, hy, hz, hyaw, segs=14, fold_amp=0.052, fold_freq=7, diag_twist=2.2,
                        uv_scale=2.6, tint=(min(1.0, cap_tint[0] * 1.06), min(1.0, cap_tint[1] * 1.04), min(1.0, cap_tint[2] * 1.02)),
                        tag_list=cap_tags)
    else:
        # Sculpted dark wavy hair crown encircled by a burnished Babylonian bronze judicial fillet
        cr_sec = [
            (0.166 * s, 0.074 * s, 0.086 * s,  0.000 * s, 0.0, 0.38),
            (0.200 * s, 0.070 * s, 0.080 * s, -0.004 * s, 0.0, 0.32),
            (0.228 * s, 0.044 * s, 0.052 * s, -0.007 * s, 0.0, 0.16),
        ]
        add_draped_loft(bm_hr, cr_sec, hx, hy, hz, hyaw, segs=14, fold_amp=0.040, fold_freq=9,
                        uv_scale=2.5, tint=hair_tint, tag_list=hair_vcol_tags)
        fil_sec = [
            (0.172 * s, 0.078 * s, 0.090 * s, 0.002 * s, 0.0, 0.0),
            (0.186 * s, 0.078 * s, 0.090 * s, 0.002 * s, 0.0, 0.0),
        ]
        add_draped_loft(bm_gd_add, fil_sec, hx, hy, hz, hyaw, segs=14, fold_amp=0.0, cap_bot=False, cap_top=False, uv_scale=2.0)


def add_realistic_lawmaker(cx, y_floor, cz, yaw, cloth_name, pose=0, head_yaw=0.0, scale=1.0,
                           lean_x=0.0, torso_twist=0.0, head_pitch=0.0, head_roll=0.0, seed=1):
    """
    Naturally proportioned (7.5-head) ancient Mesopotamian Senator with ONE seamless water-tight pleated
    tunic + sculpted diagonal Babylonian wool shawl ridge (ZERO overlapping shells or Cycles shadow patches!),
    clean flared bell sleeves meeting the shoulder organically, and museum-sculpted anatomical heads & beards!
    """
    rr = random.Random(seed)
    bm_robe = bms_cloth[cloth_name]
    r_tags = cloth_vcol_tags[cloth_name]
    base_tint = (rr.uniform(0.88, 1.06), rr.uniform(0.88, 1.05), rr.uniform(0.88, 1.05))
    skin_tint = (rr.uniform(0.92, 1.05), rr.uniform(0.90, 1.03), rr.uniform(0.88, 1.01))
    is_elder = (rr.random() < 0.32)
    hair_tint = (0.86, 0.84, 0.80) if is_elder else (rr.uniform(0.88, 1.04), rr.uniform(0.86, 1.02), rr.uniform(0.84, 1.00))

    s = scale
    is_standing = pose in (4, 5)

    def rot_sh(lx, ly, lz, sh_z):
        if torso_twist == 0.0:
            return (lx + lean_x * s, ly, lz + sh_z)
        ct, st = math.cos(torso_twist), math.sin(torso_twist)
        return (lx * ct + lz * st + lean_x * s, ly, -lx * st + lz * ct + sh_z)

    def add_draped_arm(p_in, p_sh, p_el, p_wr, p_hand):
        # Smooth tapered sleeve starting cleanly at shoulder socket (no chest penetration or Z-fight patches!)
        add_sculpted_tube(bm_robe, [p_in, p_sh, p_el, p_wr],
                          [0.068 * s, 0.074 * s, 0.064 * s, 0.046 * s],
                          cx, y_floor, cz, yaw, segs=10, tint=base_tint, tag_list=r_tags)
        p_mid = (0.45 * p_wr[0] + 0.55 * p_hand[0], 0.45 * p_wr[1] + 0.55 * p_hand[1], 0.45 * p_wr[2] + 0.55 * p_hand[2])
        add_sculpted_tube(bm_sk, [p_wr, p_mid, p_hand], [0.025 * s, 0.028 * s, 0.020 * s],
                          cx, y_floor, cz, yaw, segs=7, tint=skin_tint, tag_list=skin_vcol_tags, ellipse_y=0.72)

    if is_standing:
        lean_z = 0.04 * s if pose == 5 else -0.015 * s
        robe_sec = [
            (0.00 * s, 0.215 * s, 0.175 * s, 0.00 * s,            0.00 * s,          1.00),
            (0.28 * s, 0.198 * s, 0.162 * s, 0.00 * s,            lean_x * 0.18 * s, 0.96),
            (0.56 * s, 0.186 * s, 0.152 * s, 0.01 * s,            lean_x * 0.36 * s, 0.90),
            (0.82 * s, 0.176 * s, 0.138 * s, lean_z * 0.35,       lean_x * 0.55 * s, 0.78),
            (1.00 * s, 0.194 * s, 0.144 * s, lean_z * 0.62,       lean_x * 0.72 * s, 0.68),
            (1.14 * s, 0.210 * s, 0.140 * s, lean_z * 0.85,       lean_x * 0.88 * s, 0.55),
            (1.23 * s, 0.200 * s, 0.128 * s, lean_z * 0.96,       lean_x * 0.96 * s, 0.38),
            (1.29 * s, 0.158 * s, 0.106 * s, lean_z,              lean_x * 1.00 * s, 0.24),
            (1.34 * s, 0.102 * s, 0.084 * s, lean_z,              lean_x * 1.00 * s, 0.12),
            (1.37 * s, 0.068 * s, 0.062 * s, lean_z,              lean_x * 1.00 * s, 0.05),
        ]
        add_draped_loft(bm_robe, robe_sec, cx, y_floor, cz, yaw, segs=18, fold_amp=0.072, fold_freq=10,
                        diag_twist=2.5, twist_top=torso_twist, uv_scale=2.2, tint=base_tint, tag_list=r_tags, seed=seed, diagonal_shawl=True)

        if pose == 4:
            add_draped_arm(
                rot_sh(-0.15 * s, 1.22 * s, -0.01 * s, lean_z),
                rot_sh(-0.20 * s, 1.18 * s,  0.01 * s, lean_z),
                rot_sh(-0.24 * s, 1.04 * s,  0.09 * s, lean_z),
                rot_sh(-0.19 * s, 1.07 * s,  0.22 * s, lean_z),
                rot_sh(-0.13 * s, 1.12 * s,  0.30 * s, lean_z),
            )
            hd_r = rot_sh(0.27 * s, 0.98 * s, 0.21 * s, lean_z)
            grip = (hd_r[0] + 0.03 * s, hd_r[1], hd_r[2] + 0.06 * s)
            add_draped_arm(
                rot_sh(0.15 * s, 1.22 * s, -0.01 * s, lean_z),
                rot_sh(0.20 * s, 1.18 * s,  0.01 * s, lean_z),
                rot_sh(0.25 * s, 1.03 * s,  0.08 * s, lean_z),
                hd_r, grip,
            )
            st_bot = (grip[0] + 0.07 * s, 0.00 * s, grip[2] + 0.05 * s)
            st_top = (grip[0] - 0.05 * s, 1.62 * s, grip[2] - 0.03 * s)
            add_sculpted_tube(bm_gd_add, [st_bot, st_top], [0.014 * s, 0.013 * s], cx, y_floor, cz, yaw, segs=6)
        else:
            for sgn in (-1, 1):
                add_draped_arm(
                    rot_sh(sgn * 0.15 * s, 1.22 * s, -0.01 * s, lean_z),
                    rot_sh(sgn * 0.20 * s, 1.18 * s,  0.01 * s, lean_z),
                    rot_sh(sgn * 0.23 * s, 1.02 * s,  0.09 * s, lean_z),
                    rot_sh(sgn * 0.14 * s, 0.98 * s,  0.23 * s, lean_z),
                    rot_sh(sgn * 0.10 * s, 0.99 * s,  0.30 * s, lean_z),
                )
            add_sculpted_tube(bm_cm, [
                rot_sh(-0.14 * s, 0.98 * s, 0.30 * s, lean_z),
                rot_sh( 0.00 * s, 0.96 * s, 0.32 * s, lean_z),
                rot_sh( 0.14 * s, 0.98 * s, 0.30 * s, lean_z),
            ], [0.026 * s, 0.036 * s, 0.026 * s], cx, y_floor, cz, yaw, segs=7,
                tint=(0.98, 0.95, 0.88), tag_list=cloth_vcol_tags['cloth-cream'], ellipse_y=0.45)

        add_anatomical_head(cx, y_floor, cz, yaw, lean_x * s, 1.34 * s, 0.01 * s + lean_z,
                            head_yaw + torso_twist * 0.55, head_pitch + (0.12 if pose == 5 else -0.02), head_roll,
                            bm_robe, r_tags, base_tint, cap_style=(seed % 3), skin_tint=skin_tint, hair_tint=hair_tint, s=s)
    else:
        # Relaxed natural SEATED Mesopotamian Senator (+4cm posture lift, ONE seamless draped shawl garment!)
        lean_z = {0: 0.075, 1: 0.045, 2: -0.035, 3: 0.020}.get(pose, 0.025) * s
        seated_sec = [
            (0.00 * s, 0.215 * s, 0.208 * s, 0.17 * s,                0.0,               1.00),
            (0.26 * s, 0.210 * s, 0.218 * s, 0.18 * s,                0.0,               0.94),
            (0.45 * s, 0.198 * s, 0.188 * s, 0.09 * s,                lean_x * 0.20 * s, 0.84),
            (0.60 * s, 0.178 * s, 0.140 * s, 0.02 * s + lean_z * 0.35, lean_x * 0.46 * s, 0.72),
            (0.76 * s, 0.196 * s, 0.144 * s, 0.01 * s + lean_z * 0.65, lean_x * 0.72 * s, 0.62),
            (0.89 * s, 0.210 * s, 0.138 * s, lean_z * 0.88,           lean_x * 0.88 * s, 0.50),
            (0.97 * s, 0.198 * s, 0.126 * s, lean_z * 0.96,           lean_x * 0.96 * s, 0.35),
            (1.03 * s, 0.156 * s, 0.104 * s, lean_z,                  lean_x * 1.00 * s, 0.22),
            (1.08 * s, 0.102 * s, 0.082 * s, lean_z,                  lean_x * 1.00 * s, 0.12),
            (1.11 * s, 0.066 * s, 0.060 * s, lean_z,                  lean_x * 1.00 * s, 0.05),
        ]
        add_draped_loft(bm_robe, seated_sec, cx, y_floor, cz, yaw, segs=18, fold_amp=0.072, fold_freq=10,
                        diag_twist=2.5, twist_top=torso_twist, uv_scale=2.2, tint=base_tint, tag_list=r_tags, seed=seed, diagonal_shawl=True)

        if pose == 0:
            for sgn, x_end, z_end in [(-1, -0.08, 0.33), (1, 0.04, 0.32)]:
                add_draped_arm(
                    rot_sh(sgn * 0.15 * s, 0.95 * s, -0.01 * s, lean_z),
                    rot_sh(sgn * 0.20 * s, 0.91 * s,  0.01 * s, lean_z),
                    rot_sh(sgn * 0.23 * s, 0.75 * s,  0.10 * s, lean_z),
                    rot_sh(sgn * 0.13 * s, 0.68 * s,  0.26 * s, lean_z),
                    rot_sh(x_end * s,      0.66 * s,  z_end * s, lean_z),
                )
        elif pose == 1:
            add_draped_arm(
                rot_sh(-0.15 * s, 0.95 * s, -0.01 * s, lean_z),
                rot_sh(-0.20 * s, 0.91 * s,  0.01 * s, lean_z),
                rot_sh(-0.23 * s, 0.74 * s,  0.09 * s, lean_z),
                rot_sh(-0.13 * s, 0.68 * s,  0.23 * s, lean_z),
                rot_sh(-0.06 * s, 0.67 * s,  0.29 * s, lean_z),
            )
            add_draped_arm(
                rot_sh(0.15 * s, 0.95 * s, -0.01 * s, lean_z),
                rot_sh(0.20 * s, 0.91 * s,  0.01 * s, lean_z),
                rot_sh(0.26 * s, 0.82 * s,  0.12 * s, lean_z),
                rot_sh(0.22 * s, 0.95 * s,  0.26 * s, lean_z),
                rot_sh(0.18 * s, 1.05 * s,  0.34 * s, lean_z),
            )
        elif pose == 2:
            add_draped_arm(
                rot_sh(-0.15 * s, 0.94 * s, -0.01 * s, lean_z),
                rot_sh(-0.19 * s, 0.90 * s,  0.01 * s, lean_z),
                rot_sh(-0.21 * s, 0.74 * s,  0.07 * s, lean_z),
                rot_sh(-0.08 * s, 0.70 * s,  0.19 * s, lean_z),
                rot_sh( 0.00 * s, 0.70 * s,  0.21 * s, lean_z),
            )
            add_draped_arm(
                rot_sh(0.15 * s, 0.94 * s, -0.01 * s, lean_z),
                rot_sh(0.19 * s, 0.90 * s,  0.01 * s, lean_z),
                rot_sh(0.22 * s, 0.78 * s,  0.14 * s, lean_z),
                rot_sh(0.11 * s, 0.92 * s,  0.19 * s, lean_z),
                rot_sh(0.05 * s, 1.00 * s,  0.15 * s, lean_z),
            )
        else:
            add_draped_arm(
                rot_sh(-0.15 * s, 0.95 * s, -0.01 * s, lean_z),
                rot_sh(-0.19 * s, 0.91 * s,  0.01 * s, lean_z),
                rot_sh(-0.21 * s, 0.78 * s,  0.07 * s, lean_z),
                rot_sh(-0.05 * s, 0.79 * s,  0.18 * s, lean_z),
                rot_sh( 0.03 * s, 0.80 * s,  0.19 * s, lean_z),
            )
            hd_r = rot_sh(0.25 * s, 0.80 * s, 0.22 * s, lean_z)
            grip = (hd_r[0] + 0.02 * s, hd_r[1], hd_r[2] + 0.04 * s)
            add_draped_arm(
                rot_sh(0.15 * s, 0.95 * s, -0.01 * s, lean_z),
                rot_sh(0.20 * s, 0.91 * s,  0.01 * s, lean_z),
                rot_sh(0.24 * s, 0.79 * s,  0.09 * s, lean_z),
                hd_r, grip,
            )
            st_bot = (grip[0] + 0.06 * s, 0.00 * s, grip[2] + 0.05 * s)
            st_top = (grip[0] - 0.05 * s, 1.40 * s, grip[2] - 0.04 * s)
            add_sculpted_tube(bm_gd_add, [st_bot, st_top], [0.013 * s, 0.012 * s], cx, y_floor, cz, yaw, segs=6)

        add_anatomical_head(cx, y_floor, cz, yaw, lean_x * s, 1.08 * s, 0.01 * s + lean_z,
                            head_yaw + torso_twist * 0.55,
                            head_pitch + (0.12 if pose == 0 else (-0.03 if pose == 2 else 0.03)),
                            head_roll, bm_robe, r_tags, base_tint, cap_style=(seed % 3),
                            skin_tint=skin_tint, hair_tint=hair_tint, s=s)


# Place all 28 side senate gallery lawmakers + 8 rear elevated gallery lawmakers!
SIDE_DX, SIDE_DZ = 0.88, 0.75
SIDE_ZS = [-5.10, -3.68, -2.27, -0.85, 0.57, 1.98, 3.40]
ROBE_CYCLE = ['cloth-cream', 'cloth-indigo', 'cloth-crimson']
rng_law = random.Random(2026)
law_idx = 0

for side_sgn in (-1, 1):
    base_yaw = (math.pi / 2.0) if side_sgn < 0 else (-math.pi / 2.0)
    for tier_i, (orig_x, tier_y) in enumerate([(6.25, 0.66), (7.75, 1.78)]):
        for zi, orig_z in enumerate(SIDE_ZS):
            law_idx += 1
            gx = side_sgn * (orig_x - SIDE_DX) + rng_law.uniform(-0.08, 0.08)
            gz = orig_z + SIDE_DZ + rng_law.uniform(-0.13, 0.13)
            cloth = ROBE_CYCLE[(zi + tier_i + (0 if side_sgn < 0 else 1)) % 3]
            pose = (4 if zi == 1 else 5) if (tier_i == 1 and zi in (1, 4)) else ((zi * 3 + tier_i + (0 if side_sgn < 0 else 2)) % 4)
            add_realistic_lawmaker(
                gx, tier_y, gz, base_yaw + rng_law.uniform(-0.24, 0.24), cloth, pose=pose,
                head_yaw=rng_law.uniform(-0.28, 0.28), scale=rng_law.uniform(0.95, 1.06),
                lean_x=rng_law.uniform(-0.05, 0.05), torso_twist=rng_law.uniform(-0.18, 0.18),
                head_pitch=rng_law.uniform(-0.05, 0.08), head_roll=rng_law.uniform(-0.06, 0.06),
                seed=500 + law_idx * 17,
            )

REAR_SENATORS = [
    (-6.15, 4.54, -11.68, 'cloth-crimson', 4,  0.24,  0.14, 1.03, -0.05,  0.14, -0.04,  0.05),
    (-4.95, 4.65, -11.46, 'cloth-cream',   1,  0.18,  0.26, 0.99,  0.05,  0.20,  0.04, -0.06),
    (-3.92, 4.65, -11.58, 'cloth-indigo',  2, -0.16, -0.22, 1.03, -0.04, -0.16, -0.02,  0.07),
    (-2.74, 4.65, -11.48, 'cloth-crimson', 0,  0.12,  0.10, 0.98,  0.03,  0.08,  0.10, -0.04),
    ( 2.78, 4.65, -11.50, 'cloth-indigo',  1, -0.18, -0.20, 1.02, -0.05, -0.18,  0.05,  0.06),
    ( 3.85, 4.65, -11.60, 'cloth-cream',   0,  0.14,  0.18, 0.97,  0.04,  0.12,  0.12, -0.05),
    ( 4.98, 4.54, -11.66, 'cloth-crimson', 5, -0.22, -0.12, 1.03,  0.04, -0.14,  0.08,  0.04),
    ( 6.12, 4.65, -11.48, 'cloth-cream',   3, -0.26, -0.18, 1.00, -0.05, -0.16, -0.03, -0.06),
]
for ri, (rx, ry, rz, cloth, pose, byaw, hyaw, sc, lx, tw, hp, hr) in enumerate(REAR_SENATORS):
    add_realistic_lawmaker(rx, ry, rz, yaw=byaw, cloth_name=cloth, pose=pose, head_yaw=hyaw, scale=sc,
                           lean_x=lx, torso_twist=tw, head_pitch=hp, head_roll=hr, seed=900 + ri * 23)

# Add grounded bronze canopy corner/bay support posts & cross-rafters so BOTH sagging awnings stand solidly on columns!
for x_out, x_in, zb_list in [(-8.34, -5.32, [-5.15, -2.80, -0.45, 1.90, 4.25]),
                              ( 8.34,  5.32, [-5.20, -3.10, -1.00, 1.10])]:
    for zb in zb_list:
        add_sculpted_tube(bm_gd_add, [(x_out, 4.68, zb), (x_in, 4.16, zb)], [0.044, 0.038], 0, 0, 0, 0, segs=7)
    add_sculpted_tube(bm_gd_add, [(x_in, 4.16, zb_list[0]), (x_in, 4.16, zb_list[-1])], [0.042, 0.042], 0, 0, 0, 0, segs=7)
    # Grounded vertical bronze columns supporting inner edge & outer edge of each awning!
    for zb in (zb_list[0], zb_list[len(zb_list) // 2], zb_list[-1]):
        add_sculpted_tube(bm_gd_add, [(x_in, 1.12, zb), (x_in, 4.18, zb)], [0.046, 0.040], 0, 0, 0, 0, segs=7)
        add_sculpted_tube(bm_gd_add, [(x_out + (0.35 if x_out < 0 else -0.35), 1.80, zb),
                                      (x_out + (0.35 if x_out < 0 else -0.35), 4.64, zb)], [0.046, 0.040], 0, 0, 0, 0, segs=7)

# Rebuild BOTH Ceremonial Hammered Bronze Brazier Bowls cleanly with guaranteed outward normals & fluted rims!
for bx_c, bz_c in [(-2.14, -7.20), (2.17, -7.20)]:
    br_sec = [
        (1.88, 0.22, 0.22, 0.0, 0.0, 0.1),  # base collar on plinth
        (1.98, 0.16, 0.16, 0.0, 0.0, 0.2),  # tapered bronze neck
        (2.08, 0.25, 0.25, 0.0, 0.0, 0.5),  # flared hammered lotus bowl base
        (2.22, 0.42, 0.42, 0.0, 0.0, 0.7),  # wide bronze fire basin
        (2.33, 0.48, 0.48, 0.0, 0.0, 0.4),  # rolled ornate outer rim
        (2.35, 0.44, 0.44, 0.0, 0.0, 0.2),  # inner lip
        (2.26, 0.34, 0.34, 0.0, 0.0, 0.0),  # recessed charcoal cup (receives warm firelight cleanly!)
    ]
    add_draped_loft(bm_gd_add, br_sec, bx_c, 0.0, bz_c, 0.0, segs=20, fold_amp=0.022, fold_freq=10,
                    cap_bot=True, cap_top=True, uv_scale=2.2)

# Write rebuilt cloth meshes (preserve exact awning +Y top normals; only update normals cleanly without flipping open cloth!)
for cname, bm_c in [('cloth-crimson', bm_cr), ('cloth-cream', bm_cm), ('cloth-indigo', bm_in)]:
    if cname == 'cloth-indigo':
        bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    else:
        bm_c.normal_update()
    o = bpy.data.objects[f'sun-court__{cname}']
    old_me = o.data
    new_me = bpy.data.meshes.new(f'sun-court__{cname}_new')
    bm_c.to_mesh(new_me)
    bm_c.free()
    new_me.materials.append(bpy.data.materials[cname])
    ca = new_me.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    tags = cloth_vcol_tags[cname]
    n_tot = len(ca.data)
    # Earlier faces (banners/awnings) get natural subtle sun-bleach vertex tint; lawmaker loops get their tracked fold shading!
    prefix_n = n_tot - len(tags)
    for i in range(n_tot):
        if i >= prefix_n and tags:
            ca.data[i].color = tags[i - prefix_n]
        else:
            v = new_me.vertices[new_me.loops[i].vertex_index]
            gx, gy, gz = b2g(v.co)
            # Subtle sun-faded weathering across the sagging woven awnings!
            fade = 0.94 + 0.09 * math.sin(gz * 0.75 + gx * 0.65)
            ca.data[i].color = (min(1.0, fade), min(1.0, fade * 0.99), min(1.0, fade * 0.97), 1.0)
    o.data = new_me
    bpy.data.meshes.remove(old_me)
    new_me.name = f'sun-court__{cname}'

# Write rebuilt skin & hair meshes
for mname, bm_x, mat_x, tags_x in [
    ('sun-court__skin', bm_sk, mat_skin, skin_vcol_tags),
    ('sun-court__hair', bm_hr, mat_hair, hair_vcol_tags),
]:
    bmesh.ops.recalc_face_normals(bm_x, faces=bm_x.faces)
    me_x = bpy.data.meshes.new(mname)
    bm_x.to_mesh(me_x)
    bm_x.free()
    me_x.materials.append(mat_x)
    ca_x = me_x.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for i in range(len(ca_x.data)):
        ca_x.data[i].color = tags_x[i] if i < len(tags_x) else (0.95, 0.95, 0.95, 1.0)
    bpy.context.collection.objects.link(bpy.data.objects.new(mname, me_x))

# Merge new staffs/headbands/rafters/braziers cleanly into existing sun-court__aged-gold & apply antique patinated bronze shading!
bmesh.ops.recalc_face_normals(bm_gd_add, faces=bm_gd_add.faces)
me_gd_tmp = bpy.data.meshes.new('_gd_add')
bm_gd_add.to_mesh(me_gd_tmp)
bm_gd_add.free()
bm_gd = bmesh.new()
bm_gd.from_mesh(ag_obj.data)
bm_gd.from_mesh(me_gd_tmp)
bpy.data.meshes.remove(me_gd_tmp)
bm_gd.to_mesh(ag_obj.data)
bm_gd.free()
ag_obj.data.update()
ca_ag = reset_vcol(ag_obj.data, (0.96, 0.92, 0.85, 1.0))
for poly in ag_obj.data.polygons:
    for li in poly.loop_indices:
        gx, gy, gz = b2g(ag_obj.data.vertices[ag_obj.data.loops[li].vertex_index].co)
        # Patinated dark hammered bronze on the 4 hanging gallery lanterns & canopy columns (never pale bright yellow!)
        is_lantern_or_post = abs(gx) > 4.4 and -5.6 < gz < 4.8 and gy < 4.85
        if is_lantern_or_post:
            ca_ag.data[li].color = (0.62, 0.54, 0.44, 1.0)
        else:
            # Ceremonial brazier bowls & gilded sun-rosettes stay warm burnished antique bronze
            ca_ag.data[li].color = (0.96, 0.92, 0.84, 1.0)


# ==============================================================================
# STEP 5: REALISTIC CANAL DATE PALMS (CC0 PALM BARK + DUSTY OLIVE & DRY BROWN FRONDS!)
# ==============================================================================
print('Step 5: Rebuilding 11 canal-bank date palms (CC0 palm_bark + dusty olive two-sided hanging fronds)...')
old_lf = bpy.data.objects.get('sun-court__leaf')
if old_lf:
    bpy.data.objects.remove(old_lf, do_unlink=True)

bm_bark = bmesh.new()
bm_leaf = bmesh.new()
uv_bark = bm_bark.loops.layers.uv.verify()
uv_leaf = bm_leaf.loops.layers.uv.verify()
leaf_vcols = []


def add_canal_date_palm(bx, by, bz, height=3.6, lean_x=-0.30, lean_z=0.20, scale=0.88, high_detail=True, seed=1):
    rng = random.Random(seed)
    t_segs, t_rings = (9, 14) if high_detail else (7, 10)
    rings = []
    top_pos = (bx, by + height, bz)
    for ri in range(t_rings + 1):
        t = ri / float(t_rings)
        cx = bx + lean_x * (t ** 1.55) + 0.06 * math.sin(t * math.pi * 2.0 + seed)
        cz = bz + lean_z * (t ** 1.55) + 0.05 * math.cos(t * math.pi * 1.5 - seed)
        cy = by + t * height
        if ri == t_rings:
            top_pos = (cx, cy, cz)
        flare = 0.13 * ((1.0 - min(1.0, t * 4.2)) ** 2)
        swell = 0.08 * (max(0.0, (t - 0.84) / 0.16) ** 1.3)
        rstep = 0.014 * math.sin(t * t_rings * math.pi * 2.0)
        rad = (0.21 * (1.0 - 0.24 * t) + flare + swell + rstep) * scale
        rings.append(([bm_bark.verts.new(g2b(cx + math.cos(2 * math.pi * si / t_segs) * rad, cy, cz + math.sin(2 * math.pi * si / t_segs) * rad)) for si in range(t_segs)], t))
    for ri in range(t_rings):
        r0, t0 = rings[ri]; r1, t1 = rings[ri + 1]
        for si in range(t_segs):
            s1 = (si + 1) % t_segs
            f = bm_bark.faces.new((r0[si], r0[s1], r1[s1], r1[si]))
            f.smooth = True
            for lp, uv in zip(f.loops, [((si / t_segs) * 1.5, t0 * height * 0.7), (((si + 1) / t_segs) * 1.5, t0 * height * 0.7),
                                         (((si + 1) / t_segs) * 1.5, t1 * height * 0.7), ((si / t_segs) * 1.5, t1 * height * 0.7)]):
                lp[uv_bark].uv = uv
    ctop = bm_bark.verts.new(g2b(top_pos[0], top_pos[1] + 0.14 * scale, top_pos[2]))
    for si in range(t_segs):
        ft = bm_bark.faces.new((rings[-1][0][si], rings[-1][0][(si + 1) % t_segs], ctop))
        for lp in ft.loops:
            lp[uv_bark].uv = (0.5, 0.5)

    tx, ty, tz = top_pos
    tiers = [
        (4, 1.95 * scale, 1.40 * scale, 0.48 * scale,  0.10 * scale, 0.25, 'young'),
        (6, 2.70 * scale, 1.00 * scale, 1.42 * scale,  0.02 * scale, 0.70, 'mid'),
        (5, 2.45 * scale, 0.48 * scale, 1.90 * scale, -0.09 * scale, 1.15, 'aged'),
        (5, 1.85 * scale, 0.05 * scale, 2.10 * scale, -0.20 * scale, 0.50, 'dead'),
    ] if high_detail else [
        (4, 2.25 * scale, 1.05 * scale, 1.05 * scale,  0.04 * scale, 0.30, 'mid'),
        (4, 2.35 * scale, 0.45 * scale, 1.75 * scale, -0.08 * scale, 0.90, 'aged'),
        (3, 1.75 * scale, 0.05 * scale, 1.95 * scale, -0.18 * scale, 0.55, 'dead'),
    ]
    n_st = 11 if high_detail else 8
    for count, f_len, rise_h, droop_h, y_off, ph, kind in tiers:
        for fi in range(count):
            az = ph + 2.0 * math.pi * fi / count + rng.uniform(-0.22, 0.22)
            fl = f_len * rng.uniform(0.88, 1.12)
            rh = rise_h * rng.uniform(0.86, 1.14)
            dh = droop_h * rng.uniform(0.86, 1.15)
            ca, sa = math.cos(az), math.sin(az)
            px, pz = -sa, ca
            v_lo, v_hi = (0.04, 0.46) if kind == 'dead' else (0.54, 0.96)
            v_mid = 0.5 * (v_lo + v_hi)
            fc = (rng.uniform(0.86, 0.98), rng.uniform(0.86, 0.96), rng.uniform(0.76, 0.88))
            spine = []
            for k in range(n_st + 1):
                s = k / float(n_st)
                r_dist = (fl * (0.52 if kind == 'dead' else 1.0)) * s
                y_cur = ty + y_off + rh * math.sin(s * math.pi * (0.5 if kind == 'dead' else 0.72)) - dh * (s ** (1.35 if kind == 'dead' else 2.1))
                spine.append((tx + ca * r_dist, y_cur, tz + sa * r_dist))
            for k in range(2, n_st + 1):
                s = k / float(n_st)
                env = math.sin(max(0.14, min(0.95, s)) * math.pi) ** 0.52
                lf_len = (0.72 * scale) * env * rng.uniform(0.88, 1.10) * (0.76 if kind == 'dead' else 1.0)
                lf_w = (0.095 * scale) * (0.68 + 0.32 * env)
                pb, pp = spine[k], spine[k - 1]
                tdx, tdz = pb[0] - pp[0], pb[2] - pp[2]
                tl = math.hypot(tdx, tdz) + 1e-6
                tdx, tdz = tdx / tl, tdz / tl
                for side in (-1, 1):
                    dx = tdx * (0.50 + 0.30 * s) + px * (0.72 if kind == 'dead' else 0.86) * side
                    dz = tdz * (0.50 + 0.30 * s) + pz * (0.72 if kind == 'dead' else 0.86) * side
                    dl = math.hypot(dx, dz) + 1e-6
                    dx, dz = dx / dl, dz / dl
                    dm = (-0.28 - 0.20 * s) if kind == 'dead' else (0.10 - 0.22 * s)
                    dt = (-0.72 - 0.24 * s) if kind == 'dead' else (-0.34 - 0.36 * s)
                    mx, my, mz = pb[0] + dx * lf_len * 0.5, pb[1] + lf_len * dm, pb[2] + dz * lf_len * 0.5
                    txp, typ, tzp = pb[0] + dx * lf_len, pb[1] + lf_len * dt, pb[2] + dz * lf_len
                    wx, wz = tdx * lf_w * 0.5, tdz * lf_w * 0.5
                    vb0 = bm_leaf.verts.new(g2b(pb[0] - wx * 0.65, pb[1], pb[2] - wz * 0.65))
                    vb1 = bm_leaf.verts.new(g2b(pb[0] + wx * 0.65, pb[1], pb[2] + wz * 0.65))
                    vm0 = bm_leaf.verts.new(g2b(mx - wx, my + 0.015 * scale, mz - wz))
                    vm1 = bm_leaf.verts.new(g2b(mx + wx, my + 0.015 * scale, mz + wz))
                    vt = bm_leaf.verts.new(g2b(txp, typ, tzp))
                    cb = (fc[0] * 0.95, fc[1] * 0.95, fc[2] * 0.92, 1.0)
                    ct = (min(1.0, fc[0] * 1.06), fc[1] * 0.96, fc[2] * 0.85, 1.0)
                    f1 = bm_leaf.faces.new((vb0, vb1, vm1, vm0)); f1.smooth = True
                    for lp, uv in zip(f1.loops, [(0.02, v_lo), (0.02, v_hi), (0.55, v_hi), (0.55, v_lo)]):
                        lp[uv_leaf].uv = uv; leaf_vcols.append(cb)
                    f2 = bm_leaf.faces.new((vm0, vm1, vt)); f2.smooth = True
                    for lp, uv, cc in zip(f2.loops, [(0.55, v_lo), (0.55, v_hi), (0.98, v_mid)], [cb, cb, ct]):
                        lp[uv_leaf].uv = uv; leaf_vcols.append(cc)


SUN_PALMS = [
    # Right bank oasis date palms (foreground to mid-canal)
    (13.65, -0.54, -12.70, 3.20, -0.36,  0.26, 0.90, True,  300),
    (14.12, -0.55, -14.80, 3.35, -0.40,  0.20, 0.90, True,  301),
    (14.67, -0.54, -17.30, 3.85, -0.32, -0.20, 0.96, True,  302),
    (15.10, -0.53, -19.80, 4.15,  0.28,  0.22, 0.98, True,  303),
    (14.18, -0.55, -22.50, 3.30, -0.28,  0.16, 0.90, True,  304),
    (14.55, -0.54, -25.40, 3.75,  0.24, -0.22, 0.92, False, 305),
    (13.85, -0.54, -28.40, 3.50, -0.26,  0.18, 0.88, False, 306),
    # Left bank oasis palms framing the Euphrates irrigation canal so it blends organically into the grove!
    ( 9.45, -0.52, -16.40, 3.45,  0.34,  0.22, 0.92, True,  307),
    ( 9.70, -0.54, -20.80, 3.80,  0.30, -0.18, 0.90, False, 308),
    (10.45, -0.54, -25.20, 3.25,  0.26,  0.20, 0.86, False, 309),
    (11.80, -0.54, -29.20, 3.40, -0.22, -0.18, 0.86, False, 310),
]
for bx, by, bz, ht, lx, lz, sc, hd, sd in SUN_PALMS:
    add_canal_date_palm(bx, by, bz, height=ht, lean_x=lx, lean_z=lz, scale=sc, high_detail=hd, seed=sd)

bmesh.ops.recalc_face_normals(bm_bark, faces=bm_bark.faces)
me_bk = bpy.data.meshes.new('sun-court__palm-bark')
bm_bark.to_mesh(me_bk); bm_bark.free()
me_bk.materials.append(mat_bark)
reset_vcol(me_bk, (0.96, 0.95, 0.92, 1.0))
bpy.context.collection.objects.link(bpy.data.objects.new('sun-court__palm-bark', me_bk))

bmesh.ops.recalc_face_normals(bm_leaf, faces=bm_leaf.faces)
me_lf = bpy.data.meshes.new('sun-court__leaf')
bm_leaf.to_mesh(me_lf); bm_leaf.free()
me_lf.materials.append(mat_leaf)
ca_lf = me_lf.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
for i in range(len(ca_lf.data)):
    ca_lf.data[i].color = leaf_vcols[i] if i < len(leaf_vcols) else (0.9, 0.92, 0.85, 1.0)
bpy.context.collection.objects.link(bpy.data.objects.new('sun-court__leaf', me_lf))


# ==============================================================================
# STEP 6: SEAMLESS HIGH-NOON DESERT SAND TERRAIN + CLEAR MIDDAY SKY DOME!
# ==============================================================================
print('Step 6: Building seamless desert sand terrain (zero pits, recessed canal bed) & high-noon sky dome...')
sand_obj = bpy.data.objects['sun-court__sand']
bm_sand = bmesh.new()


def _axis_samples(lo, hi, hlo, hhi, hstep, ostep):
    pts = []
    x = lo
    while x < hlo - 1e-4:
        pts.append(x)
        t = (hlo - x) / max(1.0, hlo - lo)
        x = min(hlo, x + hstep + (ostep - hstep) * (t ** 1.15))
    x = hlo
    while x < hhi - 1e-4:
        pts.append(x); x = min(hhi, x + hstep)
    x = hhi
    while x < hi - 1e-4:
        pts.append(x)
        t = (x - hhi) / max(1.0, hi - hhi)
        x = min(hi, x + hstep + (ostep - hstep) * (t ** 1.15))
    pts.append(hi)
    return pts


# Trim the far irrigation canal water plane behind Z=-28 so it tapers naturally into the oasis palm grove (ZERO straight cyan rectangle!)
water_obj = bpy.data.objects.get('water__water')
if water_obj:
    k_w = delete_faces_where(water_obj, lambda gx, gy, gz, f: gx > 8.0 and gz < -27.5)
    print(f'  Trimmed {k_w} far desert canal water faces past oasis grove (Z < -27.5)')


def _sc_sand_h(gx, gz):
    ax = abs(gx)
    # Tuck sand cleanly inside court + gallery footprint (|X|<7.4, -12.2<Z<5.4) and recessed front steps (|X|<3.65, Z=5.4..7.8)
    out_main = max(_ss(7.10, 7.95, ax), max(1.0 - _ss(-12.6, -11.4, gz), _ss(4.90, 5.65, gz)))
    out_steps = 1.0 if gz < 4.8 else max(_ss(3.35, 3.95, ax), _ss(7.55, 8.25, gz))
    outside = min(out_main, out_steps)

    # Smooth sunlit Mesopotamian plain sloping down past Z=-16 so crisp blazing high-noon azure sky crowns BOTH 1280x800 & 390x844!
    far_rise = -4.35 * (1.0 - _ss(-90.0, -16.0, gz)) + 0.14 * _ss(24.0, 50.0, ax)
    d1 = 0.44 * math.sin(gx * 0.055 + gz * 0.032 + 0.5) * math.cos(gx * 0.028 - gz * 0.058 + 1.1)
    d2 = 0.24 * math.sin(gx * 0.11 - gz * 0.085 + 2.1 + 0.7 * math.sin(gz * 0.045))
    rw = 1.3 * math.sin(gx * 0.14 - gz * 0.11 + 0.4)
    rip = 0.038 * math.sin(gx * 0.85 + gz * 0.50 + rw) * _ss(7.8, 10.5, ax)
    y_des = -0.36 + far_rise + d1 + d2 + rip
    front_dip = _ss(3.8, 8.6, gz) * math.exp(-(ax / 13.0) ** 2)
    y_des -= 0.48 * front_dip

    gy = -1.35 * (1.0 - outside) + y_des * outside
    # Wind-banked sand against outer gallery walls & cheek-walls (zero pits!)
    if -11.8 < gz < 6.0 and 7.3 < ax < 13.0:
        gy += 0.42 * math.exp(-((max(0.0, ax - 7.85)) / 2.2) ** 2) * outside
    # Carve organic meandering recessed irrigation canal bed tapering gently into palm oasis dunes at Z=-27!
    if -31.0 < gz < -10.8 and 8.2 < gx < 14.8:
        canal_cx = 11.55 + 0.55 * math.sin((gz + 12.0) * 0.22)
        canal_w = 1.35 * (1.0 - 0.55 * (1.0 - _ss(-27.5, -21.0, gz)))
        c_end = _ss(-28.0, -23.5, gz) * _ss(-11.2, -13.0, gz)
        c_prof = math.exp(-((gx - canal_cx) / max(0.45, canal_w)) ** 2) * c_end
        gy = gy * (1.0 - c_prof) + (-0.82) * c_prof
    if outside < 0.08:
        gy = min(gy, -1.32)
    elif 7.3 < gz < 8.5 and ax < 3.9:
        gy = min(gy, -0.82)
    return gy


xs_g = _axis_samples(-52.0, 52.0, -16.0, 18.0, 0.88, 3.1)
zs_g = _axis_samples(-95.0, 25.0, -18.0, 14.0, 0.88, 3.2)
s_rows = [[bm_sand.verts.new(g2b(gx, _sc_sand_h(gx, gz), gz)) for gx in xs_g] for gz in zs_g]
for iz in range(len(zs_g) - 1):
    for ix in range(len(xs_g) - 1):
        f = bm_sand.faces.new((s_rows[iz][ix], s_rows[iz + 1][ix], s_rows[iz + 1][ix + 1], s_rows[iz][ix + 1]))
        f.smooth = True
bmesh.ops.recalc_face_normals(bm_sand, faces=bm_sand.faces)
bad_s = [f for f in bm_sand.faces if b2g(f.normal)[1] < 0]
if bad_s:
    bmesh.ops.reverse_faces(bm_sand, faces=bad_s)
uv_s = bm_sand.loops.layers.uv.verify()
for f in bm_sand.faces:
    for lp in f.loops:
        gx, gy, gz = b2g(lp.vert.co)
        lp[uv_s].uv = (gx * 0.16, gz * 0.16)
old_sme = sand_obj.data
me_sc = bpy.data.meshes.new('sun-court__sand_clean')
bm_sand.to_mesh(me_sc); bm_sand.free()
me_sc.materials.append(mat_sand)
ca_s = me_sc.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
for poly in me_sc.polygons:
    for li in poly.loop_indices:
        gx, gy, gz = b2g(me_sc.vertices[me_sc.loops[li].vertex_index].co)
        sh = 0.96 + 0.06 * math.sin(gx * 0.08 + gz * 0.06) * math.cos(gx * 0.05 - gz * 0.09)
        # Damp dark river-silt mudbank tint along the Euphrates canal edges so canal merges organically with desert!
        r, g, b = min(1.0, sh * 1.01), min(1.0, sh), min(1.0, sh * 0.97)
        if -29.0 < gz < -11.2 and 8.4 < gx < 14.8:
            canal_cx = 11.55 + 0.55 * math.sin((gz + 12.0) * 0.22)
            damp = math.exp(-((gx - canal_cx) / 2.05) ** 2) * _ss(-28.5, -24.0, gz) * _ss(-11.2, -12.6, gz)
            r = r * (1.0 - 0.36 * damp)
            g = g * (1.0 - 0.34 * damp)
            b = b * (1.0 - 0.32 * damp)
        ca_s.data[li].color = (r, g, b, 1.0)
sand_obj.data = me_sc
bpy.data.meshes.remove(old_sme)
me_sc.name = 'sun-court__sand'

# Add (1) 2 weathered sandstone corner curb blocks plugging the tiny front-left/right black basalt corner holes at X=±3.82, Z=+4.42
# and (2) ~75 half-buried weathered desert & canal-bank stones (merged into sandstone -> 0 extra meshes!)
bm_st_add = bmesh.new()
for csgn in (-1, 1):
    for zsgn in (-1, 1):
        bmt_c = bmesh.new()
        bmesh.ops.create_cube(bmt_c, size=1.0)
        bmesh.ops.bevel(bmt_c, geom=list(bmt_c.edges), offset=0.07, segments=2, affect='EDGES', clamp_overlap=True)
        vm_c = {}
        for v in bmt_c.verts:
            # Architectural sandstone corner capstones covering ALL FOUR coplanar curb overlaps cleanly (Y_top=0.160 > 0.150!)
            gx = csgn * (3.682 + v.co.x * 0.326)
            gy = 0.040 + v.co.z * 0.240
            gz = zsgn * 4.448 - v.co.y * 0.296
            vm_c[v.index] = bm_st_add.verts.new(g2b(gx, gy, gz))
        for f in bmt_c.faces:
            nf = bm_st_add.faces.new([vm_c[v.index] for v in f.verts])
            nf.smooth = False
        bmt_c.free()

rng_ds = random.Random(4409)
for sx0, sx1, sz0, sz1, scnt in [
    (-22.0, -9.0, -16.0,  8.0, 28),
    (  9.0, 22.0,  -9.5,  8.0, 22),
    ( 14.5, 24.0, -24.0, -9.5, 12),
    (  8.6, 10.3, -24.0, -12.0, 10),  # weathered canal left-bank stones!
    ( 12.7, 14.2, -24.0, -12.0, 10),  # weathered canal right-bank stones!
]:
    for _ in range(scnt):
        cx = rng_ds.uniform(sx0, sx1); cz = rng_ds.uniform(sz0, sz1)
        for ki in range(2 if rng_ds.random() < 0.48 else 1):
            ox = cx + (rng_ds.uniform(-0.45, 0.45) if ki > 0 else 0.0)
            oz = cz + (rng_ds.uniform(-0.45, 0.45) if ki > 0 else 0.0)
            oy = _sc_sand_h(ox, oz)
            sc_k = 1.0 if ki == 0 else rng_ds.uniform(0.45, 0.72)
            rx, ry, rz = rng_ds.uniform(0.14, 0.36) * sc_k, rng_ds.uniform(0.07, 0.17) * sc_k, rng_ds.uniform(0.12, 0.32) * sc_k
            yaw_s = rng_ds.uniform(0, 6.28)
            ca_s2, sa_s2 = math.cos(yaw_s), math.sin(yaw_s)
            res = bmesh.ops.create_icosphere(bm_st_add, subdivisions=1, radius=1.0)
            for v in res['verts']:
                ux, uy, uz = v.co.x, v.co.z, -v.co.y
                jit = 0.78 + 0.44 * rng_ds.random()
                lx, ly, lz = ux * rx * jit, uy * ry * (0.45 if uy < 0 else 1.0) * jit, uz * rz * jit
                v.co = g2b(ox + lx * ca_s2 - lz * sa_s2, oy + ry * 0.14 + ly, oz + lx * sa_s2 + lz * ca_s2)
bmesh.ops.recalc_face_normals(bm_st_add, faces=bm_st_add.faces)
assign_triplanar_uv(bm_st_add, scale_u=1.1, scale_v=1.1)
me_st_tmp = bpy.data.meshes.new('_st_add')
bm_st_add.to_mesh(me_st_tmp); bm_st_add.free()
bm_ss2 = bmesh.new(); bm_ss2.from_mesh(ss_obj.data); bm_ss2.from_mesh(me_st_tmp)
bpy.data.meshes.remove(me_st_tmp)
bm_ss2.to_mesh(ss_obj.data); bm_ss2.free(); ss_obj.data.update()
ca_ss2 = reset_vcol(ss_obj.data, (1.0, 1.0, 1.0, 1.0))
for poly in ss_obj.data.polygons:
    for li in poly.loop_indices:
        gx, gy, gz = b2g(ss_obj.data.vertices[ss_obj.data.loops[li].vertex_index].co)
        sh = 0.94 + 0.07 * math.sin(gx * 0.55 + gz * 0.43) * math.cos(gx * 0.27 - gz * 0.61)
        bd = 0.90 + 0.10 * min(1.0, max(0.0, (gy + 0.85) / 0.85))
        ca_ss2.data[li].color = (sh * bd, sh * bd * 0.99, sh * bd * 0.97, 1.0)

# High-noon clear midday Mesopotamian sky dome (bright dusty horizon -> clear bright midday azure blue!)
bm_sky = bmesh.new()
bmesh.ops.create_uvsphere(bm_sky, u_segments=28, v_segments=14, radius=112.0)
kill_low = [f for f in bm_sky.faces if b2g(f.calc_center_median())[1] < -16.0]
if kill_low:
    bmesh.ops.delete(bm_sky, geom=kill_low, context='FACES')
bmesh.ops.reverse_faces(bm_sky, faces=bm_sky.faces)
for f in bm_sky.faces:
    f.smooth = True
me_sky = bpy.data.meshes.new('sun-court__sky')
bm_sky.to_mesh(me_sky); bm_sky.free()
mat_sky = bpy.data.materials.new('sky')
mat_sky.use_nodes = True; mat_sky.use_backface_culling = False
nt_sk = mat_sky.node_tree; nt_sk.nodes.clear()
o_sk = nt_sk.nodes.new('ShaderNodeOutputMaterial')
b_sk = nt_sk.nodes.new('ShaderNodeBsdfPrincipled')
vc_sk = nt_sk.nodes.new('ShaderNodeVertexColor'); vc_sk.layer_name = 'Color'
nt_sk.links.new(vc_sk.outputs['Color'], b_sk.inputs['Base Color'])
nt_sk.links.new(b_sk.outputs['BSDF'], o_sk.inputs['Surface'])
me_sky.materials.append(mat_sky)
ca_sky = reset_vcol(me_sky, (1.0, 1.0, 1.0, 1.0))
for poly in me_sky.polygons:
    for li in poly.loop_indices:
        d = mathutils.Vector(b2g(me_sky.vertices[me_sky.loops[li].vertex_index].co)).normalized()
        elev = max(0.0, min(1.0, (d.y + 0.022) / 0.105))
        # High-noon bright clear midday Mesopotamian sky: luminous pale desert-blue horizon -> crisp blazing azure blue!
        t = elev ** 0.62
        r = 0.86 * (1.0 - t) + 0.16 * t
        g = 0.86 * (1.0 - t) + 0.50 * t
        b = 0.84 * (1.0 - t) + 0.94 * t
        ca_sky.data[li].color = (r, g, b, 1.0)
sky_obj = bpy.data.objects.new('sun-court__sky', me_sky)
bpy.context.collection.objects.link(sky_obj)
sky_obj.hide_render = True


# ==============================================================================
# STEP 7: DISJOINT 2048x2048 LIGHTMAP/AO UV ATLAS (UVMap_Light -> TEXCOORD_1)
# ==============================================================================
print('Step 7: Packing non-overlapping 2048x2048 UVMap_Light across all 18 baked meshes...')
ATLAS_LAYOUT = {
    # Band 1 (v: 0.005 .. 0.340)
    'court__ritual-stone':       (0.005, 0.005, 0.320, 0.340),
    'sun-court__sandstone':      (0.330, 0.005, 0.690, 0.340),
    'sun-court__earthen-brick':  (0.700, 0.005, 0.995, 0.340),
    # Band 2 (v: 0.350 .. 0.695)
    'sun-court__sand':           (0.005, 0.350, 0.340, 0.695),
    'sun-court__guardian-stone': (0.350, 0.350, 0.595, 0.695),
    'sun-court__cloth-crimson':  (0.605, 0.350, 0.800, 0.695),
    'sun-court__cloth-cream':    (0.810, 0.350, 0.995, 0.695),
    # Band 3 (v: 0.705 .. 0.995)
    'sun-court__cloth-indigo':   (0.005, 0.705, 0.175, 0.995),
    'sun-court__law-relief':     (0.185, 0.705, 0.355, 0.995),
    'sun-court__aged-gold':      (0.365, 0.705, 0.545, 0.995),
    'sun-court__leaf':           (0.555, 0.705, 0.705, 0.995),
    'court__basalt':             (0.715, 0.705, 0.845, 0.845),
    'sun-court__lapis':          (0.855, 0.705, 0.995, 0.845),
    'sun-court__skin':           (0.715, 0.855, 0.810, 0.995),
    'sun-court__hair':           (0.818, 0.855, 0.908, 0.995),
    'sun-court__palm-bark':      (0.916, 0.855, 0.995, 0.995),
}

_PROJ_DIRS = []
for _n in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]:
    _nv = mathutils.Vector(_n).normalized()
    _up = mathutils.Vector((0, 0, 1)) if abs(_nv.z) < 0.9 else mathutils.Vector((0, 1, 0))
    _tx = _up.cross(_nv).normalized()
    _ty = _nv.cross(_tx).normalized()
    _PROJ_DIRS.append((_nv, _tx, _ty))


def pack_lm(me, u0, v0, u1, v1, atlas_px=2048, gutter_px=3.0, max_chart_faces=4000, group_by_side=False):
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    f_dir = {f.index: max(range(6), key=lambda di: f.normal.dot(_PROJ_DIRS[di][0])) for f in bm.faces}
    visited = set()
    chart_lists = []
    if group_by_side:
        for f in bm.faces:
            if f.index in visited:
                continue
            q = deque([f]); visited.add(f.index); isl = []
            while q:
                cur = q.popleft(); isl.append(cur)
                for e in cur.edges:
                    for nf in e.link_faces:
                        if nf.index not in visited:
                            visited.add(nf.index); q.append(nf)
            if len(isl) <= 180:
                avg_n = sum((cf.normal for cf in isl), mathutils.Vector())
                avg_n = avg_n.normalized() if avg_n.length > 1e-5 else mathutils.Vector((0, 0, 1))
                best_di = max(range(6), key=lambda d: avg_n.dot(_PROJ_DIRS[d][0]))
                # ALWAYS split closed islands into disjoint front & back halves (ZERO back-over-front black UV1 overlap!)
                fr = [cf for cf in isl if cf.normal.dot(avg_n) >= 0.0]
                bk = [cf for cf in isl if cf.normal.dot(avg_n) < 0.0]
                if fr: chart_lists.append((best_di, fr))
                if bk: chart_lists.append((best_di ^ 1, bk))
            else:
                sb = {}
                for cf in isl: sb.setdefault(f_dir[cf.index], []).append(cf)
                for di_k, fl in sb.items(): chart_lists.append((di_k, fl))
    else:
        for f in bm.faces:
            if f.index in visited:
                continue
            di = f_dir[f.index]
            q = deque([f]); visited.add(f.index); c_faces = []
            while q:
                cur = q.popleft(); c_faces.append(cur)
                if len(c_faces) >= max_chart_faces:
                    continue
                for e in cur.edges:
                    for nf in e.link_faces:
                        if nf.index not in visited and f_dir[nf.index] == di:
                            visited.add(nf.index); q.append(nf)
            chart_lists.append((di, c_faces))

    charts = []
    for di, c_faces in chart_lists:
        _, tx, ty = _PROJ_DIRS[di]
        c_gz = sum(b2g(cf.calc_center_median())[2] for cf in c_faces) / len(c_faces)
        sc = 0.25 if c_gz < -22.0 else 1.0
        raw_uvs = []; mn_u = mn_v = 1e9; mx_u = mx_v = -1e9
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
    total_area = sum((c[0] + 0.03) * (c[1] + 0.03) for c in charts)
    max_cw = max((c[0] for c in charts), default=1.0)
    lo_w = max(max_cw * 1.02, math.sqrt(total_area * tile_aspect) * 0.85)
    hi_w = lo_w * 4.5

    def try_pack(box_w, pad):
        x = y = row_h = 0.0; placed = []
        for cw, ch, norm_uvs in charts:
            if x > 0.0 and x + cw + pad > box_w:
                x = 0.0; y += row_h + pad; row_h = 0.0
            placed.append((x, y, norm_uvs)); x += cw + pad; row_h = max(row_h, ch)
        return y + row_h, placed

    pad_w = gutter_px / max(1.0, (tile_w * atlas_px) / max(1e-4, lo_w * 1.25))
    best_w = hi_w; best_h, best_placed = try_pack(hi_w, pad_w)
    for _ in range(14):
        mid = 0.5 * (lo_w + hi_w)
        hu, pl = try_pack(mid, pad_w)
        if hu <= mid / tile_aspect:
            best_w, best_h, best_placed = mid, hu, pl; hi_w = mid
        else:
            lo_w = mid

    inset = 2.0 / atlas_px
    iu0, iu1, iv0, iv1 = u0 + inset, u1 - inset, v0 + inset, v1 - inset
    sc_fit = min((iu1 - iu0) / max(1e-5, best_w), (iv1 - iv0) / max(1e-5, best_h))
    uv_lm = bm.loops.layers.uv['UVMap_Light']
    fmap = {f.index: f for f in bm.faces}
    for ox, oy, norm_uvs in best_placed:
        for fi, fuv in norm_uvs:
            for lp, (lu, lv) in zip(fmap[fi].loops, fuv):
                lp[uv_lm].uv = (iu0 + (ox + lu) * sc_fit, iv0 + (oy + lv) * sc_fit)
    bm.to_mesh(me); bm.free(); me.update()
    return len(charts)


bpy.context.view_layer.update()
for oname, (u0, v0, u1, v1) in ATLAS_LAYOUT.items():
    o = bpy.data.objects.get(oname)
    if not o:
        continue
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
                gx, gy, gz = b2g(me.vertices[me.loops[li].vertex_index].co)
                lu = min(1.0, max(0.0, (gx + 3.500) / 7.000))
                lv = min(1.0, max(0.0, (gz + 4.238) / 8.476))
                uv_lm.data[li].uv = (u0 + lu * (u1 - u0), (top_v0 + lv * (v1 - top_v0)) if gny > 0.5 else (v0 + lv * 0.014))
        info = 'planar top-only'
    elif oname == 'sun-court__leaf':
        # Planar crown projection across the canal palm strip (zero seam bloat!)
        for poly in me.polygons:
            for li in poly.loop_indices:
                gx, gy, gz = b2g(me.vertices[me.loops[li].vertex_index].co)
                lu = min(1.0, max(0.0, (gx - 11.2) / 7.2))
                lv = min(1.0, max(0.0, (-gz - 11.2) / 33.5))
                uv_lm.data[li].uv = (u0 + lu * (u1 - u0), v0 + lv * (v1 - v0))
        info = 'canal-strip planar'
    elif oname == 'sun-court__law-relief':
        # Map 3 stelae cleanly into 3 columns inside UV1 rect!
        for poly in me.polygons:
            cx = b2g(poly.center)[0]
            col_i = 0 if cx < -1.5 else (1 if cx < 1.5 else 2)
            px0, px1 = [(-4.15, -2.75), (-0.90, 0.90), (2.75, 4.15)][col_i]
            cu0 = u0 + (col_i / 3.0 + 0.015) * (u1 - u0)
            cu1 = u0 + ((col_i + 1) / 3.0 - 0.015) * (u1 - u0)
            for li in poly.loop_indices:
                gx, gy, gz = b2g(me.vertices[me.loops[li].vertex_index].co)
                lu = min(1.0, max(0.0, (gx - px0) / (px1 - px0)))
                lv = min(1.0, max(0.0, (gy - 1.30) / 3.85))
                uv_lm.data[li].uv = (cu0 + lu * (cu1 - cu0), v0 + lv * (v1 - v0))
        info = '3-stele columns'
    elif oname in ('sun-court__terracotta', 'sun-court__wax'):
        # Separate visible top/side tablet faces from buried desk-underside faces (ZERO black underside overwrite!)
        top_v0 = v0 + 0.008
        for poly in me.polygons:
            gny = poly.normal.z
            for li in poly.loop_indices:
                gx, gy, gz = b2g(me.vertices[me.loops[li].vertex_index].co)
                lu = min(1.0, max(0.0, (gx + 7.2) / 14.4))
                lv = min(1.0, max(0.0, (gz + 8.5) / 14.5))
                uv_lm.data[li].uv = (u0 + lu * (u1 - u0), (top_v0 + lv * (v1 - top_v0)) if gny > -0.25 else (v0 + lv * 0.005))
        info = 'clean top-only court-planar (zero underside bleed!)'
    elif oname in ('sun-court__guardian-stone', 'sun-court__aged-gold', 'sun-court__cloth-crimson',
                   'sun-court__cloth-cream', 'sun-court__cloth-indigo', 'sun-court__skin', 'sun-court__hair'):
        n_ch = pack_lm(me, u0, v0, u1, v1, group_by_side=True, gutter_px=3.0)
        info = f'{n_ch} non-overlapping front/back charts'
    else:
        n_ch = pack_lm(me, u0, v0, u1, v1, max_chart_faces=6000, gutter_px=3.0)
        info = f'{n_ch} charts'
    print(f'  Packed UVMap_Light for {oname:26s} -> [{u0:.3f}..{u1:.3f}] x [{v0:.3f}..{v1:.3f}] ({info})', flush=True)


# ==============================================================================
# STEP 8: CYCLES 256-SAMPLE METAL GPU BAKE — HIGH NOON HARD WHITE SUN + DEEP COOL SHADE!
# ==============================================================================
LM_SCALE = 2.6  # High-noon dynamic range matched in sun-court.js!
print(f'Step 8: Setting up Cycles Metal GPU ({BAKE_SAMPLES} samples) — HIGH NOON HARD WHITE SUN & DEEP COOL GALLERY SHADE...')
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
scene.cycles.adaptive_threshold = 0.012
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 1
scene.cycles.transmission_bounces = 0
scene.cycles.transparent_max_bounces = 4
scene.cycles.sample_clamp_indirect = 4.0

for hn in ('water__water', 'sun-court__flame', 'sun-court__lamp-glass', 'sun-court__sky'):
    ho = bpy.data.objects.get(hn)
    if ho:
        ho.hide_render = True

# 8A. HIGH NOON HARD WHITE SUN (~67 deg steep elevation, tight 1.05 deg razor-crisp shadow angle!)
sun_d = bpy.data.lights.new('NoonSun', type='SUN')
sun_d.energy = 5.65
sun_d.color = (1.00, 0.98, 0.93)  # Hard blazing midday white Mesopotamian sun!
sun_d.angle = math.radians(1.05)  # Razor-sharp high-noon shadow edges under awnings & colonnades!
sun_o = bpy.data.objects.new('NoonSun', sun_d)
bpy.context.collection.objects.link(sun_o)
sun_pos = g2b(-5.4, 18.5, 5.6)
sun_o.location = sun_pos
sun_o.rotation_euler = (-sun_pos).to_track_quat('-Z', 'Y').to_euler()

# 8B. Localized warm brazier firelight (flanking the 3 carved diorite law stelae) & intimate shaded gallery lanterns!
for idx, (lx, ly, lz, en) in enumerate([
    (-2.14, 2.58, -7.20, 72.0), (2.17, 2.58, -7.20, 72.0),
    (-4.92, 1.88, -3.95, 36.0), (-4.92, 1.88,  1.95, 36.0),
    ( 4.92, 1.88, -3.95, 36.0), ( 4.92, 1.88,  1.95, 28.0),
]):
    pl = bpy.data.lights.new(f'CourtFire_{idx}', type='POINT')
    pl.energy = en
    pl.color = (1.00, 0.50, 0.12)
    pl.shadow_soft_size = 0.18
    po = bpy.data.objects.new(f'CourtFire_{idx}', pl)
    po.location = g2b(lx, ly, lz)
    bpy.context.collection.objects.link(po)

# 8C. Deep cool azure midday sky dome (moderate strength so shaded galleries under awnings drop into DEEP COOL BLUE SHADE!)
world = scene.world or bpy.data.worlds.new('SunCourtWorld')
scene.world = world
world.use_nodes = True
wnt = world.node_tree; wnt.nodes.clear()
w_out = wnt.nodes.new('ShaderNodeOutputWorld')
w_bg = wnt.nodes.new('ShaderNodeBackground')
w_bg.inputs['Strength'].default_value = 0.72
w_tc = wnt.nodes.new('ShaderNodeTexCoord')
w_sep = wnt.nodes.new('ShaderNodeSeparateXYZ')
w_ramp = wnt.nodes.new('ShaderNodeValToRGB')
w_ramp.color_ramp.elements[0].position = 0.0
w_ramp.color_ramp.elements[0].color = (0.48, 0.45, 0.40, 1.0)
w_ramp.color_ramp.elements[1].position = 0.48
w_ramp.color_ramp.elements[1].color = (0.18, 0.44, 0.90, 1.0)  # Deep cool midday sky blue -> rich cool gallery shadows!
wnt.links.new(w_tc.outputs['Generated'], w_sep.inputs['Vector'])
wnt.links.new(w_sep.outputs['Z'], w_ramp.inputs['Fac'])
wnt.links.new(w_ramp.outputs['Color'], w_bg.inputs['Color'])
wnt.links.new(w_bg.outputs['Background'], w_out.inputs['Surface'])

# Unified bake proxy for single-pass Metal GPU + OIDN lightmap & AO!
baked_objs = [bpy.data.objects[n] for n in ATLAS_LAYOUT.keys() if n in bpy.data.objects]
lm_img = bpy.data.images.new('__sc_lm', width=2048, height=2048, alpha=False, float_buffer=True)
lm_img.colorspace_settings.name = 'Linear Rec.709'

proxy_copies = []
for o in baked_objs:
    cp = o.copy(); cp.data = o.data.copy()
    bpy.context.collection.objects.link(cp)
    cp.hide_render = False
    proxy_copies.append(cp)
    o.hide_render = True

bpy.ops.object.select_all(action='DESELECT')
for cp in proxy_copies: cp.select_set(True)
bpy.context.view_layer.objects.active = proxy_copies[0]
bpy.ops.object.join()
proxy_obj = bpy.context.view_layer.objects.active
proxy_obj.name = '__bake_proxy'
proxy_obj.data.uv_layers['UVMap'].active_render = True
proxy_obj.data.uv_layers.active = proxy_obj.data.uv_layers['UVMap_Light']

bake_nodes = []
for m in proxy_obj.data.materials:
    nt = m.node_tree
    tn = nt.nodes.new('ShaderNodeTexImage')
    tn.image = lm_img
    for n in nt.nodes: n.select = False
    tn.select = True; nt.nodes.active = tn
    bake_nodes.append((nt, tn))

scene.render.bake.margin = 10
scene.render.bake.margin_type = 'EXTEND'
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.use_pass_color = False
scene.render.bake.use_clear = True

t0 = time.time()
print(f'  Baking 2048x2048 Cycles High-Noon Lightmap ({BAKE_SAMPLES} samples)...', flush=True)
bpy.ops.object.bake(type='DIFFUSE')
print(f'  Lightmap bake finished in {time.time() - t0:.1f}s!', flush=True)

px = np.array(lm_img.pixels[:], dtype=np.float32).reshape((2048, 2048, 4))[:, :, :3]
print(f'  Lightmap linear HDR stats: min={px.min():.4f} p50={np.median(px):.4f} p95={np.percentile(px, 95):.4f} max={px.max():.3f}', flush=True)
norm_lin = np.clip(px / LM_SCALE, 0.0, 1.0)
srgb_px = np.where(norm_lin <= 0.0031308, norm_lin * 12.92, 1.055 * (norm_lin ** (1.0 / 2.4)) - 0.055)
lm_out = bpy.data.images.new('__lm_out', width=2048, height=2048, alpha=False)
lm_out.colorspace_settings.name = 'Non-Color'
out_rgba = np.ones((2048, 2048, 4), dtype=np.float32)
out_rgba[:, :, :3] = np.clip(srgb_px, 0.0, 1.0)
lm_out.pixels.foreach_set(out_rgba.ravel())
lm_path = os.path.join(OUT_DIR, 'suncourt_lightmap.png')
lm_out.filepath_raw = lm_path; lm_out.file_format = 'PNG'; lm_out.save()
print(f'  Saved Cycles lightmap -> {lm_path}', flush=True)

# 8D. Cycles Contact AO (64x4 = 256 rays/texel -> ~30s!)
t1 = time.time()
print('  Baking 2048x2048 Cycles Contact AO (64x4 = 256 rays/texel)...', flush=True)
ao_img = bpy.data.images.new('__sc_ao', width=2048, height=2048, alpha=False, float_buffer=True)
ao_img.colorspace_settings.name = 'Non-Color'
ao_mat = bpy.data.materials.new('__ao_bake_mat')
ao_mat.use_nodes = True
ant = ao_mat.node_tree; ant.nodes.clear()
a_out = ant.nodes.new('ShaderNodeOutputMaterial')
a_em = ant.nodes.new('ShaderNodeEmission')
a_ao = ant.nodes.new('ShaderNodeAmbientOcclusion')
a_ao.samples = 4
a_ao.inputs['Distance'].default_value = 2.2
a_tn = ant.nodes.new('ShaderNodeTexImage'); a_tn.image = ao_img; a_tn.select = True; ant.nodes.active = a_tn
ant.links.new(a_ao.outputs['AO'], a_em.inputs['Color'])
ant.links.new(a_em.outputs['Emission'], a_out.inputs['Surface'])
proxy_obj.data.materials.clear()
proxy_obj.data.materials.append(ao_mat)
scene.cycles.samples = 64
bpy.ops.object.bake(type='EMIT')
print(f'  AO bake finished in {time.time() - t1:.1f}s!', flush=True)

ao_px = np.array(ao_img.pixels[:], dtype=np.float32).reshape((2048, 2048, 4))[:, :, 0]
ao_l = np.clip(ao_px ** 1.08, 0.0, 1.0)
ao_out = bpy.data.images.new('__ao_out', width=2048, height=2048, alpha=False)
ao_out.colorspace_settings.name = 'Non-Color'
ao_rgba = np.ones((2048, 2048, 4), dtype=np.float32)
ao_rgba[:, :, 0] = ao_l; ao_rgba[:, :, 1] = ao_l; ao_rgba[:, :, 2] = ao_l
ao_out.pixels.foreach_set(ao_rgba.ravel())
ao_path = os.path.join(OUT_DIR, 'suncourt_ao.png')
ao_out.filepath_raw = ao_path; ao_out.file_format = 'PNG'; ao_out.save()
print(f'  Saved Cycles AO -> {ao_path}', flush=True)

# Clean up temporary proxy, bake nodes, lights (ZERO embedded lights in GLB!)
for nt, tn in bake_nodes:
    if tn.name in nt.nodes: nt.nodes.remove(tn)
bpy.data.objects.remove(proxy_obj, do_unlink=True)
for lo in list(bpy.data.objects):
    if lo.type == 'LIGHT': bpy.data.objects.remove(lo, do_unlink=True)
for im_r in (lm_img, lm_out, ao_img, ao_out):
    bpy.data.images.remove(im_r, do_unlink=True)
bpy.data.materials.remove(ao_mat, do_unlink=True)

for o in bpy.data.objects:
    if o.type == 'MESH':
        o.hide_render = False
        if o.data.uv_layers:
            o.data.uv_layers[0].active_render = True
            o.data.uv_layers.active = o.data.uv_layers[0]

bpy.ops.outliner.orphans_purge(do_recursive=True)
meshes = [o.name for o in bpy.data.objects if o.type == 'MESH']
print(f'Final mesh count: {len(meshes)} -> {sorted(meshes)}')

raw_glb = os.path.join(OUT_DIR, 'sun-court-raw.glb')
bpy.ops.export_scene.gltf(
    filepath=raw_glb,
    export_format='GLB',
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
    export_yup=True,
    export_apply=True,
    export_lights=False,
    export_cameras=False,
)
print(f'Exported raw GLB -> {raw_glb}')
