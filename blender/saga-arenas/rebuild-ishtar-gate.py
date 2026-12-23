#!/usr/bin/env python3
"""
Stage 1 Realism Overhaul & Cycles 256-Sample Lightmap/AO Baker for Saga V: Ishtar Gate.

Builds a film-set / museum-reconstruction Ishtar Gate from the existing base blend:
1. Fine sun-dried mudbrick (tan/grey-brown/rose + old plaster + damp/sand base staining + non-stretched UVs)
2. Cycles 256-sample GPU-baked colored directional Lightmap (one low warm afternoon sun + cool blue sky
   shadows + warm indirect sand bounce) & tight-radius Contact AO packed into UV1 (TEXCOORD_1)
3. Exact 7x8 battle floor (X [-3.5, 3.5], Y [-0.14, 0.0], Z [-4.238, 4.238]) mapped 1:1 to a unique
   2048x2048 ancient limestone slab texture (per-slab tone, worn edges, cracks, sand in joints, stains)
4. Rebuilt front steps, cheek-walls & upper gate landing with individual worn uneven stone blocks,
   rounded edges, and 3D windblown sand drifted into stair corners
5. Broken straight edges everywhere: chipped merlons/wall tops, uneven courses, missing bricks,
   and grounded 3D rubble chunks & dust talus at wall bases
6. Deep uneven crazed glazed lapis brick with clay chips, arc-length curved arch UVs (no stretching),
   and deeper 3D sculpted raised cream/ochre glazed-brick Mušḫuššu & Aurochs reliefs (non-metallic!)
7. Realistic date palms: real CC0 ringed palm bark trunks + slender arching dusty olive fronds +
   drooping dead dry brown skirt fronds below (with clean UVs & vertex shading; backlit in JS)
8. Single-stone weathered Lamassu guardian statues with baked Cycles cavity shadows & high-point wear
9. Organic desert sand banked smoothly against walls/steps/ruins + smooth atmospheric sky dome

Usage:
  blender --background --python blender/saga-arenas/rebuild-ishtar-gate.py -- \
      <src.blend> <tex_dir> <out_dir> [--samples 256] [--skip-bake]
"""
import bmesh
import bpy
import math
import mathutils
import numpy as np
import os
import random
import sys
from collections import deque


def parse_args():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    if len(args) < 3:
        raise SystemExit('Usage: rebuild-ishtar-gate.py -- <src.blend> <tex_dir> <out_dir> [--samples N] [--skip-bake]')
    samples = 256
    if '--samples' in args:
        samples = int(args[args.index('--samples') + 1])
    skip_bake = '--skip-bake' in args
    return args[0], args[1], args[2], samples, skip_bake


SRC_BLEND, TEX_DIR, OUT_DIR, BAKE_SAMPLES, SKIP_BAKE = parse_args()
os.makedirs(OUT_DIR, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)


# Coordinate conversions: glTF Y-up (gx, gy, gz) <-> Blender Z-up (gx, -gz, gy)
def g2b(gx, gy, gz):
    return mathutils.Vector((gx, -gz, gy))


def b2g(v):
    return (v.x, v.z, -v.y)


# Apply all quantized transforms immediately so every vertex is in clean world meters
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.select_set(True)
bpy.context.view_layer.objects.active = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Remove any stale lights/cameras so we set up a clean deterministic Cycles rig
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA') or o.name in ('ishtar__sky', 'ishtar__palm-bark', 'ishtar__rubble', '__lightmap_carrier'):
        bpy.data.objects.remove(o, do_unlink=True)


# ==============================================================================
# Helper geometry / UV / material builders
# ==============================================================================
def ensure_uv_layer(me, name='UVMap'):
    if name in me.uv_layers:
        return me.uv_layers[name]
    return me.uv_layers.new(name=name)


def build_pbr_material(name, tex_prefix, normal_strength=1.0, roughness_mult=1.0,
                       metallic_mult=1.0, double_sided=False, use_vcol=True):
    """Build or rebuild a clean glTF-ready Principled BSDF material explicitly bound to UVMap (UV0)."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()

    out_n = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out_n.inputs['Surface'])

    uv_node = nt.nodes.new('ShaderNodeUVMap')
    uv_node.uv_map = 'UVMap'

    def load_img(suffix, colorspace):
        p = os.path.join(TEX_DIR, f'{tex_prefix}_{suffix}.png')
        img = bpy.data.images.load(p, check_existing=True)
        img.colorspace_settings.name = colorspace
        img.pack()
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = img
        nt.links.new(uv_node.outputs['UV'], tex.inputs['Vector'])
        return tex

    t_alb = load_img('albedo', 'sRGB')
    if use_vcol:
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Color'
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        nt.links.new(t_alb.outputs['Color'], mix.inputs['A'])
        nt.links.new(vc.outputs['Color'], mix.inputs['B'])
        nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    else:
        nt.links.new(t_alb.outputs['Color'], bsdf.inputs['Base Color'])

    t_nrm = load_img('normal', 'Non-Color')
    nrm_map = nt.nodes.new('ShaderNodeNormalMap')
    nrm_map.inputs['Strength'].default_value = normal_strength
    nt.links.new(t_nrm.outputs['Color'], nrm_map.inputs['Color'])
    nt.links.new(nrm_map.outputs['Normal'], bsdf.inputs['Normal'])

    t_orm = load_img('orm', 'Non-Color')
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
    if roughness_mult != 1.0:
        rm = nt.nodes.new('ShaderNodeMath')
        rm.operation = 'MULTIPLY'
        rm.use_clamp = True
        rm.inputs[1].default_value = roughness_mult
        nt.links.new(sep.outputs['Green'], rm.inputs[0])
        nt.links.new(rm.outputs['Value'], bsdf.inputs['Roughness'])
    else:
        nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])

    if metallic_mult <= 0.0:
        bsdf.inputs['Metallic'].default_value = 0.0
    elif metallic_mult != 1.0:
        mm = nt.nodes.new('ShaderNodeMath')
        mm.operation = 'MULTIPLY'
        mm.use_clamp = True
        mm.inputs[1].default_value = metallic_mult
        nt.links.new(sep.outputs['Blue'], mm.inputs[0])
        nt.links.new(mm.outputs['Value'], bsdf.inputs['Metallic'])
    else:
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])

    return mat


def add_stone_block(bm, x0, x1, y0, y1, z0, z1, bevel=0.038, segs=1,
                    jitter=0.008, wear_dip=0.0, chip_seed=0):
    """Create a solid, weathered, bevelled individual stone block with subtle natural irregularity."""
    rng = random.Random(chip_seed)
    cx, cy, cz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
    sx, sy, sz = (x1 - x0), (y1 - y0), (z1 - z0)
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res['verts']
    for v in verts:
        v.co = mathutils.Vector((cx + v.co.x * sx, -cz + v.co.y * sz, cy + v.co.z * sy))
    edges = list({e for v in verts for e in v.link_edges})
    # Subdivide long edges so worn dip & irregular chiselled faces read cleanly without bloating polycount
    long_e = [e for e in edges if e.calc_length() > 1.05]
    if long_e:
        sub = bmesh.ops.subdivide_edges(bm, edges=long_e, cuts=1, use_grid_fill=True)
        verts = [v for v in (set(verts) | {g for g in sub['geom'] if isinstance(g, bmesh.types.BMVert)}) if v.is_valid]
    edges = list({e for v in verts if v.is_valid for e in v.link_edges if e.is_valid})
    if bevel > 0:
        bev_e = [e for e in edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > 0.5]
        if bev_e:
            bres = bmesh.ops.bevel(
                bm, geom=bev_e,
                offset=min(bevel, sx * 0.22, sy * 0.22, sz * 0.22),
                segments=segs, affect='EDGES', clamp_overlap=True
            )
            verts = [v for v in (set(verts) | set(bres['verts'])) if v.is_valid]
    # Organic hand-dressed stone irregularity + chipped corners + optional center foot-traffic dip
    tilt_x = rng.uniform(-0.006, 0.006)
    tilt_z = rng.uniform(-0.006, 0.006)
    y_settle = rng.uniform(-0.007, 0.007)
    for v in verts:
        if not v.is_valid:
            continue
        gx, gy, gz = b2g(v.co)
        # Keep bottom vertices solidly buried
        if gy <= y0 + 0.05:
            continue
        nx = (gx - cx) / max(0.1, sx * 0.5)
        nz = (gz - cz) / max(0.1, sz * 0.5)
        wob_y = (
            y_settle + tilt_x * nx + tilt_z * nz
            + jitter * math.sin(gx * 4.1 + gz * 3.3 + chip_seed) * math.cos(gy * 5.7 - gx * 2.2)
        )
        wob_x = jitter * 0.7 * math.sin(gy * 6.3 + gz * 3.7 + chip_seed)
        wob_z = jitter * 0.7 * math.cos(gx * 5.1 + gy * 4.9 - chip_seed)
        dip = 0.0
        if wear_dip > 0 and gy > y1 - 0.07:
            dip = wear_dip * math.exp(-(gx / 2.2) ** 2)
        # Slight corner chipping on top corners
        corner_f = max(0.0, abs(nx) - 0.72) * max(0.0, abs(nz) - 0.72)
        chip = -0.022 * corner_f * (0.5 + 0.5 * math.sin(chip_seed * 13.7 + nx * 5.0 + nz * 7.0)) if gy > y1 - 0.08 else 0.0
        v.co = g2b(gx + wob_x, gy + wob_y - dip + chip, gz + wob_z)
    return verts


def assign_triplanar_uv_nonstretched(bm, scale_u=0.45, scale_v=0.45, per_island_offset=False, seed=1):
    """
    Assign crisp non-stretched UVs using each face's true local horizontal tangent (eliminates 45-deg
    corner stretching and angled-wall shearing!) + optional per-island offset so adjacent blocks vary.
    """
    uv_l = bm.loops.layers.uv.verify()
    bm.normal_update()
    offsets = {}
    if per_island_offset:
        rng = random.Random(seed)
        bm.faces.ensure_lookup_table()
        visited = set()
        for f in bm.faces:
            if f.index in visited:
                continue
            q = deque([f])
            visited.add(f.index)
            ou, ov = rng.uniform(0.0, 1.0), rng.uniform(0.0, 1.0)
            while q:
                cur = q.popleft()
                offsets[cur.index] = (ou, ov)
                for e in cur.edges:
                    for nf in e.link_faces:
                        if nf.index not in visited:
                            visited.add(nf.index)
                            q.append(nf)

    for f in bm.faces:
        # Face normal in glTF Y-up space
        gnx, gny, gnz = b2g(f.normal)
        ou, ov = offsets.get(f.index, (0.0, 0.0))
        if abs(gny) > 0.72:
            # Horizontal face (floor/top/tread): project directly onto XZ
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv_l].uv = (gx * scale_u + ou, gz * scale_u + ov)
        else:
            # Vertical or sloped wall face: build orthonormal horizontal tangent in XZ!
            hl = math.hypot(gnx, gnz)
            if hl > 1e-5:
                tx, tz = -gnz / hl, gnx / hl
            else:
                tx, tz = 1.0, 0.0
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                u = (gx * tx + gz * tz) * scale_u + ou
                v = gy * scale_v + ov
                lp[uv_l].uv = (u, v)


def reset_vcol(me, color=(1.0, 1.0, 1.0, 1.0)):
    if me.color_attributes:
        ca = me.color_attributes[0]
    else:
        ca = me.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for item in ca.data:
        item.color = color
    return ca


def delete_faces_where(obj, pred_gltf):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        gx, gy, gz = b2g(c)
        if pred_gltf(gx, gy, gz, f):
            kill.append(f)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return len(kill)


# ==============================================================================
# STEP 1: BUILD ALL UPGRADED PBR MATERIALS
# ==============================================================================
print('Step 1: Building museum-grade PBR materials...')
mat_mudbrick = build_pbr_material('earthen-brick', 'earthen_brick', normal_strength=1.25, metallic_mult=0.0, use_vcol=True)
mat_cobalt = build_pbr_material('cobalt-brick', 'cobalt_brick', normal_strength=1.20, metallic_mult=0.0, use_vcol=True)
mat_relief = build_pbr_material('gate-relief', 'ishtar_relief', normal_strength=1.40, metallic_mult=0.0, double_sided=True, use_vcol=False)
mat_floor = build_pbr_material('ritual-stone', 'limestone_floor', normal_strength=0.90, metallic_mult=0.0, use_vcol=False)
mat_sandstone = build_pbr_material('sandstone', 'sandstone', normal_strength=1.15, metallic_mult=0.0, use_vcol=True)
mat_guardian = build_pbr_material('guardian-stone', 'guardian_stone', normal_strength=1.10, metallic_mult=0.0, use_vcol=True)
mat_sand = build_pbr_material('sand', 'sand', normal_strength=0.85, metallic_mult=0.0, double_sided=True, use_vcol=True)
mat_bark = build_pbr_material('palm-bark', 'palm_bark', normal_strength=1.30, metallic_mult=0.0, use_vcol=True)
mat_leaf = build_pbr_material('leaf', 'palm_leaf', normal_strength=0.95, metallic_mult=0.0, double_sided=True, use_vcol=True)
mat_lapis = build_pbr_material('lapis', 'lapis', normal_strength=1.00, metallic_mult=0.0, use_vcol=False)
mat_gold = build_pbr_material('aged-gold', 'aged_gold', normal_strength=1.05, metallic_mult=1.0, use_vcol=False)
mat_basalt = build_pbr_material('basalt', 'basalt', normal_strength=1.10, metallic_mult=0.0, use_vcol=False)
mat_rubble = build_pbr_material('rubble', 'rubble', normal_strength=1.20, metallic_mult=0.0, use_vcol=True)


# ==============================================================================
# STEP 2: EXACT 7x8 BATTLE FLOOR (court__ritual-stone)
# ==============================================================================
print('Step 2: Verifying exact 7x8 floor & mapping 1:1 2048px limestone UVs...')
floor_obj = bpy.data.objects['court__ritual-stone']
bm_fl = bmesh.new()
bm_fl.from_mesh(floor_obj.data)
uv_fl = bm_fl.loops.layers.uv.verify()
for f in bm_fl.faces:
    for lp in f.loops:
        gx, gy, gz = b2g(lp.vert.co)
        u = min(1.0, max(0.0, (gx + 3.500) / 7.000))
        v = min(1.0, max(0.0, (gz + 4.238) / 8.476))
        lp[uv_fl].uv = (u, v)
bm_fl.to_mesh(floor_obj.data)
bm_fl.free()
floor_obj.data.update()
reset_vcol(floor_obj.data, (1.0, 1.0, 1.0, 1.0))
fpts = [b2g(v.co) for v in floor_obj.data.vertices]
print(f'  7x8 floor bounds: X=[{min(p[0] for p in fpts):.3f},{max(p[0] for p in fpts):.3f}] Y=[{min(p[1] for p in fpts):.3f},{max(p[1] for p in fpts):.3f}] Z=[{min(p[2] for p in fpts):.3f},{max(p[2] for p in fpts):.3f}]')


# ==============================================================================
# STEP 3: REBUILD WORN UNEVEN FRONT STEPS, UPPER LANDING & WEATHER BORDERS (sandstone)
# ==============================================================================
print('Step 3: Rebuilding worn front steps, cheek-walls, upper landing, and weathering sandstone borders...')
ss_obj = bpy.data.objects['ishtar__sandstone']
# Remove old blocky front steps (keep intact front court curb |X|<=3.95 up to Z=4.61; trim old outer approach past Z=4.54)
# AND flat top of upper gate threshold (prevents z-fighting with new flagstones!)
removed_front = delete_faces_where(
    ss_obj,
    lambda gx, gy, gz, f: (
        gz > 4.61
        or (gz > 4.54 and abs(gx) > 3.95)
        or (-8.92 < gz < -7.02 and abs(gx) < 6.28 and gy > 1.16)
    )
)
print(f'  Removed {removed_front} blocky front-step & flat upper-landing faces')

bm_ss = bmesh.new()
bm_ss.from_mesh(ss_obj.data)

# Gently weather ONLY small individual border/curb blocks (span < 1.8m, NEVER tilt the huge 7x8 floor mortar bed!!)
bm_ss.faces.ensure_lookup_table()
visited = set()
rng_ss = random.Random(303)
for f in bm_ss.faces:
    if f.index in visited:
        continue
    q = deque([f])
    visited.add(f.index)
    isl_verts = set()
    isl_faces = []
    while q:
        cur = q.popleft()
        isl_faces.append(cur)
        for v in cur.verts:
            isl_verts.add(v)
        for e in cur.edges:
            for nf in e.link_faces:
                if nf.index not in visited:
                    visited.add(nf.index)
                    q.append(nf)
    pts = [b2g(v.co) for v in isl_verts]
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; zs = [p[2] for p in pts]
    span_x, span_z = max(xs) - min(xs), max(zs) - min(zs)
    cx = sum(xs) / len(xs); cy = sum(ys) / len(ys); cz = sum(zs) / len(zs)
    # Keep court mortar bed strictly flat at Y=-0.016 with upward normal (+Y) so seams show warm sandy mortar!
    if span_x > 5.0 and span_z > 5.0 and -0.08 < cy < 0.04 and abs(cx) < 1.0 and abs(cz) < 1.0:
        for v in isl_verts:
            gx, gy, gz = b2g(v.co)
            v.co = g2b(gx, -0.016, gz)
        for cf in isl_faces:
            cf.normal_update()
            if cf.normal.z < 0.0:
                cf.normal_flip()
        continue
    # Only weather small individual border/curb stones (NEVER rear stairs or huge slabs!)
    if -4.6 < cz < 4.6 and span_x < 1.8 and span_z < 1.8 and len(isl_verts) <= 80:
        dy = rng_ss.uniform(-0.008, 0.008)
        tx = rng_ss.uniform(-0.006, 0.006)
        tz = rng_ss.uniform(-0.006, 0.006)
        for v in isl_verts:
            gx, gy, gz = b2g(v.co)
            if gy > -0.35:
                w = 0.004 * math.sin(gx * 5.3 + gz * 4.7)
                v.co = g2b(gx, gy + dy + (gx - cx) * tx + (gz - cz) * tz + w, gz)

# Build ALL new sandstone geometry in a separate bmesh so recalc_face_normals ONLY touches closed new blocks
# and NEVER flips open imported faces (rear stairs, borders, Processional Way)!
bm_ss_new = bmesh.new()

# 3A. Broad solid front terrace landing (Z = 4.585..5.52) tucked cleanly right behind intact rounded front curb!
landing_cuts = [-4.48, -2.95, -1.48, 0.05, 1.52, 2.98, 4.48]
for i in range(len(landing_cuts) - 1):
    xa, xb = landing_cuts[i], landing_cuts[i + 1]
    add_stone_block(bm_ss_new, xa + 0.012, xb - 0.012, -1.55, -0.045, 4.585, 5.52,
                    bevel=0.042, segs=1, jitter=0.009, wear_dip=0.012, chip_seed=400 + i)
for sgn in (-1, 1):
    x_in, x_out = (4.44, 6.72) if sgn > 0 else (-6.72, -4.44)
    mid_x = 0.5 * (x_in + x_out)
    add_stone_block(bm_ss_new, min(x_in, mid_x) + 0.01, max(x_in, mid_x) - 0.01, -1.55, -0.14, 4.585, 5.35,
                    bevel=0.045, segs=1, jitter=0.012, chip_seed=420 + sgn)
    add_stone_block(bm_ss_new, min(mid_x, x_out) + 0.01, max(mid_x, x_out) - 0.01, -1.55, -0.16, 4.585, 5.35,
                    bevel=0.045, segs=1, jitter=0.012, chip_seed=425 + sgn)
    add_stone_block(bm_ss_new, min(x_in, x_out) + 0.01, max(x_in, x_out) - 0.01, -1.55, -0.20, 5.33, 6.08,
                    bevel=0.048, segs=1, jitter=0.014, chip_seed=430 + sgn)

# 3B. Five broad descending monumental front steps — EACH step built from staggered hand-worn individual stone blocks!
step_specs = [
    (3.16, -0.10, 5.48, 5.99, [-3.16, -1.92, -0.62, 0.72, 1.98, 3.16]),
    (3.26, -0.25, 5.96, 6.48, [-3.26, -2.18, -0.95, 0.35, 1.62, 3.26]),
    (3.38, -0.41, 6.45, 6.98, [-3.38, -2.02, -0.68, 0.68, 2.08, 3.38]),
    (3.52, -0.58, 6.95, 7.50, [-3.52, -2.28, -1.04, 0.28, 1.56, 2.65, 3.52]),
    (3.68, -0.76, 7.46, 8.05, [-3.68, -2.30, -0.88, 0.55, 1.92, 3.68]),
]
for si, (hw, y_top, z0, z1, cuts) in enumerate(step_specs):
    for bi in range(len(cuts) - 1):
        xa, xb = cuts[bi], cuts[bi + 1]
        add_stone_block(
            bm_ss_new, xa + 0.010, xb - 0.010, -1.60, y_top, z0, z1,
            bevel=0.036, segs=1, jitter=0.011, wear_dip=0.020, chip_seed=500 + si * 20 + bi
        )

# 3C. Solid stepped flanking cheek-walls (parapets) built from weathered dressed stone courses
for sgn in (-1, 1):
    cheek_blocks = [
        (3.12, 3.90, -1.58,  0.04, 5.44, 6.46),
        (3.24, 3.98, -1.58, -0.24, 6.42, 7.36),
        (3.40, 4.10, -1.58, -0.52, 7.32, 8.16),
    ]
    for ci_k, (a0, a1, yb, yt, za, zb) in enumerate(cheek_blocks):
        x0, x1 = (a0, a1) if sgn > 0 else (-a1, -a0)
        add_stone_block(bm_ss_new, x0, x1, yb, yt, za, zb, bevel=0.045, segs=1, jitter=0.013, chip_seed=610 + sgn * 17 + ci_k)

# 3D. Individual worn stone paving flagstones covering the upper gate landing (Y=1.298 cleanly above old slab -> ZERO z-fighting!)
ul_x = [-6.24, -4.72, -3.20, -1.68, -0.12, 1.42, 2.95, 4.55, 6.24]
ul_z = [-8.88, -7.95, -7.02]
for iz in range(len(ul_z) - 1):
    for ix in range(len(ul_x) - 1):
        xa, xb = ul_x[ix], ul_x[ix + 1]
        za, zb = ul_z[iz], ul_z[iz + 1]
        add_stone_block(bm_ss_new, xa + 0.012, xb - 0.012, 1.12, 1.300, za + 0.012, zb - 0.012,
                        bevel=0.022, segs=1, jitter=0.005, chip_seed=700 + iz * 15 + ix)

# Recalc outward normals ONLY on the newly created closed blocks, then merge into bm_ss!
bmesh.ops.recalc_face_normals(bm_ss_new, faces=bm_ss_new.faces)
me_tmp_ss = bpy.data.meshes.new('_tmp_ss_new')
bm_ss_new.to_mesh(me_tmp_ss)
bm_ss_new.free()
bm_ss.from_mesh(me_tmp_ss)
bpy.data.meshes.remove(me_tmp_ss)

assign_triplanar_uv_nonstretched(bm_ss, scale_u=0.38, scale_v=0.38, per_island_offset=True, seed=311)
bm_ss.to_mesh(ss_obj.data)
bm_ss.free()
ss_obj.data.update()

# Add subtle warm/cool weathering + ground-dust variation in vertex colors on sandstone
ca_ss = reset_vcol(ss_obj.data, (1.0, 1.0, 1.0, 1.0))
me_ss = ss_obj.data
for poly in me_ss.polygons:
    for li in poly.loop_indices:
        v = me_ss.vertices[me_ss.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        m1 = math.sin(gx * 0.55 + gz * 0.43) * math.cos(gx * 0.27 - gz * 0.61)
        shade = 0.94 + 0.06 * m1
        # Slight damp darkening right where lower steps & walls meet sand
        base_d = 0.90 + 0.10 * min(1.0, max(0.0, (gy + 0.9) / 0.8))
        ca_ss.data[li].color = (shade * base_d, shade * base_d * 0.99, shade * base_d * 0.97, 1.0)


# ==============================================================================
# STEP 4: FINE SUN-DRIED MUDBRICK + BROKEN EDGES + DAMP/SAND BASE (earthen-brick)
# ==============================================================================
print('Step 4: Stripping old palm trunks from earthen-brick, breaking straight edges, re-UVing at 1/3 brick size...')
eb_obj = bpy.data.objects['ishtar__earthen-brick']
# Remove the 3 old palm trunks that were merged into earthen-brick!
killed_trunks = delete_faces_where(
    eb_obj,
    lambda gx, gy, gz, f: (
        (gx < -9.2 and -5.2 < gz < 2.8) or
        (gx > 9.2 and -12.0 < gz < -8.0)
    )
)
print(f'  Stripped {killed_trunks} old palm-trunk faces from earthen-brick')

bm_eb = bmesh.new()
bm_eb.from_mesh(eb_obj.data)
# Subdivide long straight edges on foreground walls, gate foundation & left ruin (compact cuts=1!)
sub_edges = [
    e for e in bm_eb.edges
    if (e.calc_length() > 0.85 and max(b2g(e.verts[0].co)[2], b2g(e.verts[1].co)[2]) > -16.0)
    or (e.calc_length() > 1.60 and max(b2g(e.verts[0].co)[2], b2g(e.verts[1].co)[2]) > -42.0)
]
if sub_edges:
    bmesh.ops.subdivide_edges(bm_eb, edges=sub_edges, cuts=1, use_grid_fill=True)

# Break every ruler-straight edge: uneven courses, chipped tops, subtle missing-brick dips!
for v in bm_eb.verts:
    gx, gy, gz = b2g(v.co)
    if gz > -42.0:
        # Organic masonry hand-built wobble
        w_lat = 0.016 * math.sin(gy * 3.8 + gz * 2.1) * math.cos(gx * 2.7 - gy * 1.9)
        w_y = 0.014 * math.sin(gx * 2.9 + gz * 2.3)
        # Chipped/crumbled top edges on side balustrades (|X| in 4.7..6.3, Y > 0.68) and left stepped ruin (X < -12)
        top_chip = 0.0
        if -4.4 < gz < 5.0 and 4.6 < abs(gx) < 6.4 and gy > 0.64:
            # Periodic missing-brick / crumbled top edge notches!
            notch = math.sin(gz * 3.7 + (1.3 if gx > 0 else 0.0)) * math.cos(gz * 7.9 - 0.5)
            if notch > 0.38:
                top_chip = -0.075 * (notch - 0.38) / 0.62
            else:
                top_chip = -0.018 * abs(math.sin(gz * 5.2 + gx * 3.1))
        elif gx < -12.0 and -40.0 < gz < -31.0 and gy > 0.6:
            # Left stepped mudbrick ruin: stronger ancient crumbling & eroded corners!
            w_lat *= 2.8
            notch = math.sin(gx * 1.9 + gz * 2.3 + gy * 1.7)
            if notch > 0.25:
                top_chip = -0.14 * (notch - 0.25)
        v.co = g2b(gx + w_lat, gy + w_y + top_chip, gz + w_lat * 0.7)

# Add subtle crumbled missing-brick corner ledges in a separate bmesh (NEVER run recalc_face_normals on imported open mudbrick walls or distant ziggurat!!)
bm_eb_new = bmesh.new()
rng_eb = random.Random(419)
for sgn in (-1, 1):
    for cz in (-3.6, -1.9, 0.4, 2.1, 3.7):
        bx = sgn * rng_eb.uniform(5.65, 5.95)
        add_stone_block(bm_eb_new, bx - 0.14, bx + 0.14, 0.70, 0.84 + rng_eb.uniform(-0.04, 0.04),
                        cz - 0.10, cz + 0.10, bevel=0.015, segs=1, jitter=0.010, chip_seed=int((cz + 10) * 31) + sgn)
bmesh.ops.recalc_face_normals(bm_eb_new, faces=bm_eb_new.faces)
me_tmp_eb = bpy.data.meshes.new('_tmp_eb_new')
bm_eb_new.to_mesh(me_tmp_eb)
bm_eb_new.free()
bm_eb.from_mesh(me_tmp_eb)
bpy.data.meshes.remove(me_tmp_eb)

# Preserve existing outward normals verbatim — DO NOT call recalc_face_normals on bm_eb!
bm_eb.normal_update()
# Scale 0.62 on our 24x10 mudbrick texture -> ~1/3 the size of old blocky orange bricks!
assign_triplanar_uv_nonstretched(bm_eb, scale_u=0.62, scale_v=0.62, per_island_offset=False)
bm_eb.to_mesh(eb_obj.data)
bm_eb.free()
eb_obj.data.update()

# Bake world-space ground damp stain & dusty sand film + macro weathering into earthen-brick vertex colors!
ca_eb = reset_vcol(eb_obj.data, (1.0, 1.0, 1.0, 1.0))
me_eb = eb_obj.data
for poly in me_eb.polygons:
    for li in poly.loop_indices:
        v = me_eb.vertices[me_eb.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        # Approximate local ground height
        if gz < -14.5:
            g_y = -0.35
        elif gz < -8.0:
            g_y = 1.24 if abs(gx) < 6.4 else -0.45
        else:
            g_y = -0.10
        h_above = max(0.0, gy - g_y)
        # Rising damp tide-line (0.0..0.55m above ground): darkened, cooler desaturated base!
        n_damp = 0.5 + 0.5 * math.sin(gx * 1.3 + gz * 1.1) * math.cos(gx * 2.7 - gz * 1.9)
        damp_h = 0.42 + 0.25 * n_damp
        damp_t = max(0.0, 1.0 - h_above / damp_h)
        # Dusty windblown sand film right at base (0..0.22m)
        dust_t = max(0.0, 1.0 - h_above / 0.24) * 0.22
        # World-space macro non-repeating weathering patches
        macro = 0.94 + 0.08 * math.sin(gx * 0.43 + gz * 0.39) * math.cos(gy * 0.61 - gx * 0.23)
        r = macro * (1.0 - damp_t * 0.26) * (1.0 - dust_t) + 0.92 * dust_t
        g = macro * (1.0 - damp_t * 0.25) * (1.0 - dust_t) + 0.87 * dust_t
        b = macro * (1.0 - damp_t * 0.21) * (1.0 - dust_t) + 0.77 * dust_t
        ca_eb.data[li].color = (min(1.0, max(0.45, r)), min(1.0, max(0.45, g)), min(1.0, max(0.45, b)), 1.0)


# ==============================================================================
# STEP 5: WEATHER GLAZED LAPIS GATE, FIX ARCH CURVE UVs, UPGRADE RAISED RELIEFS
# ==============================================================================
print('Step 5: Weathering glazed lapis gate battlements, fixing curved arch UVs, upgrading reliefs...')
cb_obj = bpy.data.objects['ishtar__cobalt-brick']
bm_cb = bmesh.new()
bm_cb.from_mesh(cb_obj.data)

# Gently weather battlements & tower parapet tops so merlons aren't razor-sharp plastic blocks!
for v in bm_cb.verts:
    gx, gy, gz = b2g(v.co)
    if gz > -20.0:
        w = 0.008 * math.sin(gx * 3.7 + gy * 4.1 + gz * 2.9)
        # Subtle chipped corners & eroded merlon tops (Y > 9.4)
        chip = 0.0
        if gy > 9.55:
            n_ch = math.sin(gx * 5.1 + gz * 6.3) * math.cos(gx * 3.3 - gz * 4.7)
            if n_ch > 0.42:
                chip = -0.055 * (n_ch - 0.42) / 0.58
        v.co = g2b(gx + w * 0.6, gy + w + chip, gz + w * 0.6)

# Fix ALL UV stretching on cobalt-brick:
# - Curved arch barrel vault & arch ribs (|X| < 2.75, Y > 5.0, -14.5 < Z < -8.5) use true ARC-LENGTH cylindrical UVs!
# - All flat walls & Processional Way use true tangent-aligned non-stretching triplanar UVs!
bm_cb.normal_update()
uv_cb = bm_cb.loops.layers.uv.verify()
Y_SPRING = 5.20
for f in bm_cb.faces:
    c = f.calc_center_median()
    cgx, cgy, cgz = b2g(c)
    gnx, gny, gnz = b2g(f.normal)
    # Detect curved arch soffit / intrados & extrados faces (normal has both X and Y components inside arch span)
    in_arch_curve = (abs(cgx) < 2.72 and cgy > 5.05 and -14.45 < cgz < -8.70 and abs(gnz) < 0.35)
    if in_arch_curve:
        for lp in f.loops:
            gx, gy, gz = b2g(lp.vert.co)
            ang = math.atan2(max(0.0, gy - Y_SPRING), -gx)  # 0..pi along semicircle
            rad = math.hypot(gx, max(0.0, gy - Y_SPRING))
            arc_s = ang * max(2.2, rad)
            lp[uv_cb].uv = (gz * 0.46, arc_s * 0.46)
    elif abs(gny) > 0.72:
        for lp in f.loops:
            gx, gy, gz = b2g(lp.vert.co)
            lp[uv_cb].uv = (gx * 0.46, gz * 0.46)
    else:
        hl = math.hypot(gnx, gnz)
        tx, tz = (-gnz / hl, gnx / hl) if hl > 1e-5 else (1.0, 0.0)
        for lp in f.loops:
            gx, gy, gz = b2g(lp.vert.co)
            lp[uv_cb].uv = ((gx * tx + gz * tz) * 0.46, gy * 0.46)

bm_cb.to_mesh(cb_obj.data)
bm_cb.free()
cb_obj.data.update()

# Subtle weathering gradient on cobalt-brick vertex colors (slightly dustier near plinth base, subtle kiln patches)
ca_cb = reset_vcol(cb_obj.data, (1.0, 1.0, 1.0, 1.0))
me_cb = cb_obj.data
for poly in me_cb.polygons:
    for li in poly.loop_indices:
        v = me_cb.vertices[me_cb.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        w = 0.96 + 0.05 * math.sin(gx * 0.52 + gz * 0.41) * math.cos(gy * 0.58 - gx * 0.31)
        # Subtle dust film on horizontal merlon tops & near base plinth
        dust = max(0.0, 1.0 - max(0.0, gy - 1.4) / 1.5) * 0.06
        ca_cb.data[li].color = (min(1.0, w + dust), min(1.0, w + dust * 0.8), min(1.0, w), 1.0)

# Rebuild all 6 raised glazed-brick animal relief panels at higher mesh resolution (52x26) & bolder 3D relief (10.5cm)!
old_gr = bpy.data.objects.get('ishtar__gate-relief')
if old_gr:
    bpy.data.objects.remove(old_gr, do_unlink=True)

dragon_h = np.load(os.path.join(TEX_DIR, 'dragon_height.npy'))
bull_h = np.load(os.path.join(TEX_DIR, 'bull_height.npy'))

def add_relief_panel(bm, x0, x1, y0, y1, z_wall, height_arr, v_bot, v_top, mirror_u=False, relief_depth=0.108, nx=50, ny=24):
    uv_l = bm.loops.layers.uv.verify()
    hh, hw = height_arr.shape
    grid = []
    for iy in range(ny + 1):
        ty = iy / float(ny)
        y_val = y0 + ty * (y1 - y0)
        v_uv = v_bot + ty * (v_top - v_bot)
        row_h = int(np.clip((1.0 - ty) * (hh - 1), 0, hh - 1))
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            x_val = x0 + tx * (x1 - x0)
            u_tex = (1.0 - tx) if mirror_u else tx
            col_h = int(np.clip(u_tex * (hw - 1), 0, hw - 1))
            edge = min(1.0, min(tx, 1.0 - tx) / 0.035, min(ty, 1.0 - ty) / 0.045)
            h_val = float(height_arr[row_h, col_h]) * edge
            z_pos = z_wall + 0.006 + h_val * relief_depth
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
            for lp, uv in zip(f.loops, [(u00, w00), (u10, w10), (u11, w11), (u01, w01)]):
                lp[uv_l].uv = uv

bm_gr = bmesh.new()
Z_FRONT = -8.568
for sx0, sx1, mir in [(-6.38, -2.52, False), (2.52, 6.38, True)]:
    add_relief_panel(bm_gr, sx0, sx1, 2.64, 4.55, Z_FRONT, dragon_h, 0.504, 0.996, mirror_u=mir, relief_depth=0.108)
    add_relief_panel(bm_gr, sx0, sx1, 4.97, 7.01, Z_FRONT, bull_h,   0.004, 0.496, mirror_u=mir, relief_depth=0.110)
    add_relief_panel(bm_gr, sx0, sx1, 7.43, 9.09, Z_FRONT, dragon_h, 0.504, 0.996, mirror_u=mir, relief_depth=0.104)
bm_gr.normal_update()
bad_gr = [f for f in bm_gr.faces if b2g(f.normal)[2] < 0]
if bad_gr:
    bmesh.ops.reverse_faces(bm_gr, faces=bad_gr)
bm_gr.normal_update()
me_gr = bpy.data.meshes.new('ishtar__gate-relief')
bm_gr.to_mesh(me_gr)
bm_gr.free()
me_gr.materials.append(mat_relief)
gr_obj = bpy.data.objects.new('ishtar__gate-relief', me_gr)
bpy.context.collection.objects.link(gr_obj)

# Re-project clean UVs on lapis & basalt; KEEP continuous existing UV0 on aged-gold (prevents 3x vertex unweld bloat!)
for name, su, sv in [('ishtar__lapis', 0.55, 0.55), ('court__basalt', 0.50, 0.50)]:
    o = bpy.data.objects.get(name)
    if not o:
        continue
    bm = bmesh.new()
    bm.from_mesh(o.data)
    assign_triplanar_uv_nonstretched(bm, scale_u=su, scale_v=sv)
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
ag_obj = bpy.data.objects.get('ishtar__aged-gold')
if ag_obj:
    # Gently decimate overly dense ornamental harness/rosette trim (34.6k verts -> ~22k verts, saves ~340 KB with zero silhouette loss!)
    dec = ag_obj.modifiers.new(name='OptTrim', type='DECIMATE')
    dec.decimate_type = 'COLLAPSE'
    dec.ratio = 0.66
    dec.use_collapse_triangulate = True
    bpy.ops.object.select_all(action='DESELECT')
    ag_obj.select_set(True)
    bpy.context.view_layer.objects.active = ag_obj
    bpy.ops.object.modifier_apply(modifier=dec.name)
    print(f'  Optimized ishtar__aged-gold trim: {len(ag_obj.data.vertices)} verts')


# ==============================================================================
# STEP 6: SINGLE-STONE LAMASSU STATUES (CAVITY SHADOW + HIGH-POINT WEAR)
# ==============================================================================
print('Step 6: Sculpting cavity-shadow & worn-highpoint vertex shading on Lamassu guardian statues...')
gs_obj = bpy.data.objects['ishtar__guardian-stone']
bm_gs = bmesh.new()
bm_gs.from_mesh(gs_obj.data)
# KEEP existing smooth continuous UV0 (scaled gently) so 51k statue tris stay welded (~30k verts, saving 3.3 MB!)
uv_gs = bm_gs.loops.layers.uv.verify()
for f in bm_gs.faces:
    for lp in f.loops:
        u, v = lp[uv_gs].uv
        lp[uv_gs].uv = (u * 0.45, v * 0.45)
bm_gs.normal_update()

# Compute per-vertex mean curvature (concavity = carved shadow, convexity = worn pale high point!)
vert_curv = {}
for v in bm_gs.verts:
    if not v.link_edges:
        vert_curv[v.index] = 0.0
        continue
    avg_co = mathutils.Vector((0.0, 0.0, 0.0))
    for e in v.link_edges:
        avg_co += e.other_vert(v).co
    avg_co /= len(v.link_edges)
    # Positive dot((v - avg), normal) => convex high ridge; negative => concave carved crease!
    diff = v.co - avg_co
    c_val = diff.dot(v.normal) / max(0.015, diff.length + 0.012)
    vert_curv[v.index] = max(-1.0, min(1.0, c_val * 2.2))

bm_gs.to_mesh(gs_obj.data)
bm_gs.free()
gs_obj.data.update()

ca_gs = reset_vcol(gs_obj.data, (1.0, 1.0, 1.0, 1.0))
me_gs = gs_obj.data
for poly in me_gs.polygons:
    for li in poly.loop_indices:
        vi = me_gs.loops[li].vertex_index
        v = me_gs.vertices[vi]
        gx, gy, gz = b2g(v.co)
        c_val = vert_curv.get(vi, 0.0)
        if c_val < 0.0:
            # Carved crevice: noticeably deeper warm-cool stone shadow!
            t = min(1.0, -c_val)
            r = 1.0 - t * 0.34
            g = 1.0 - t * 0.35
            b = 1.0 - t * 0.32
        else:
            # Sun-worn high ridge (nose, brow, feather crests, hooves): subtle pale worn limestone highlight!
            t = min(1.0, c_val)
            r = 1.0 + t * 0.12
            g = 1.0 + t * 0.11
            b = 1.0 + t * 0.09
        # Subtle dust/weathering gradient toward plinth base
        base_d = 0.90 + 0.10 * min(1.0, max(0.0, (gy - 1.2) / 1.0))
        ca_gs.data[li].color = (min(1.0, max(0.45, r * base_d)), min(1.0, max(0.45, g * base_d)), min(1.0, max(0.45, b * base_d)), 1.0)


# ==============================================================================
# STEP 7: REALISTIC DATE PALMS (CC0 PALM BARK + SLENDER OLIVE FRONDS + DRY BROWN SKIRT!)
# ==============================================================================
print('Step 7: Building realistic desert date palms (palm_bark + slender olive & dry brown hanging fronds)...')
old_leaf = bpy.data.objects.get('ishtar__leaf')
if old_leaf:
    bpy.data.objects.remove(old_leaf, do_unlink=True)

bm_bark = bmesh.new()
bm_leaf = bmesh.new()
uv_bark = bm_bark.loops.layers.uv.verify()
uv_leaf = bm_leaf.loops.layers.uv.verify()
leaf_loop_colors = []


def add_realistic_date_palm(bx, by, bz, height=6.4, lean_x=0.5, lean_z=-0.25, scale=1.0, seed=1):
    rng = random.Random(seed)
    # 1. Gracefully curved, ringed date-palm trunk with fibrous root flare & crownshaft
    t_segs, t_rings = 10, 18
    rings = []
    top_pos = (bx, by + height, bz)
    for ri in range(t_rings + 1):
        t = ri / float(t_rings)
        cx = bx + lean_x * (t ** 1.55) + 0.08 * math.sin(t * math.pi * 2.0 + seed)
        cz = bz + lean_z * (t ** 1.55) + 0.06 * math.cos(t * math.pi * 1.5 - seed)
        cy = by + t * height
        if ri == t_rings:
            top_pos = (cx, cy, cz)
        flare = 0.15 * ((1.0 - min(1.0, t * 4.2)) ** 2)
        crown_swell = 0.10 * (max(0.0, (t - 0.84) / 0.16) ** 1.3)
        # Authentic stepped palm leaf-base rings
        ring_step = 0.018 * math.sin(t * t_rings * math.pi * 2.0)
        rad = (0.24 * (1.0 - 0.26 * t) + flare + crown_swell + ring_step) * scale
        ring = []
        for si in range(t_segs):
            a = 2.0 * math.pi * si / t_segs
            v = bm_bark.verts.new(g2b(cx + math.cos(a) * rad, cy, cz + math.sin(a) * rad))
            ring.append(v)
        rings.append((ring, t))

    for ri in range(t_rings):
        r0, t0 = rings[ri]
        r1, t1 = rings[ri + 1]
        for si in range(t_segs):
            si1 = (si + 1) % t_segs
            f = bm_bark.faces.new((r0[si], r0[si1], r1[si1], r1[si]))
            f.smooth = True
            u0, u1 = (si / float(t_segs)) * 1.6, ((si + 1) / float(t_segs)) * 1.6
            v0, v1 = t0 * height * 0.72, t1 * height * 0.72
            for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_bark].uv = uv
    c_top = bm_bark.verts.new(g2b(top_pos[0], top_pos[1] + 0.16 * scale, top_pos[2]))
    for si in range(t_segs):
        ft = bm_bark.faces.new((rings[-1][0][si], rings[-1][0][(si + 1) % t_segs], c_top))
        for lp in ft.loops:
            lp[uv_bark].uv = (0.5, 0.5)

    # 2. Slender, hanging 4-tier date-palm crown INCLUDING dry brown dead fronds drooping below!
    tx, ty, tz = top_pos
    tiers = [
        # (count, frond_len, rise_h, droop_h, y_off, phase, dry_tint, lf_width_scale)
        (4, 2.05 * scale, 1.55 * scale, 0.58 * scale,  0.12 * scale, 0.25, 'young', 0.90),  # upper slender rising fronds
        (7, 2.95 * scale, 1.10 * scale, 1.55 * scale,  0.02 * scale, 0.70, 'mid',   1.00),  # main graceful hanging fronds
        (5, 2.75 * scale, 0.52 * scale, 2.05 * scale, -0.10 * scale, 1.15, 'aged',  0.96),  # lower drooping sun-dried olive
        (6, 2.05 * scale, 0.06 * scale, 2.35 * scale, -0.24 * scale, 0.48, 'dead',  0.88),  # DRY BROWN hanging dead fronds below!
    ]

    for count, f_len, rise_h, droop_h, y_off, ph, kind, w_sc in tiers:
        for fi in range(count):
            az = ph + 2.0 * math.pi * fi / count + rng.uniform(-0.22, 0.22)
            fl = f_len * rng.uniform(0.86, 1.14)
            rh = rise_h * rng.uniform(0.85, 1.15)
            dh = droop_h * rng.uniform(0.85, 1.18)
            ca, sa = math.cos(az), math.sin(az)
            px, pz = -sa, ca

            # Per-frond dusty natural botanical color tint + dual-band UV (green olive band [0.52..0.98] vs dry brown dead band [0.02..0.48]!)
            if kind == 'young':
                fc = (rng.uniform(0.88, 0.96), rng.uniform(0.94, 1.00), rng.uniform(0.84, 0.92))
                v_lo, v_hi = 0.54, 0.96
            elif kind == 'mid':
                fc = (rng.uniform(0.84, 0.94), rng.uniform(0.88, 0.96), rng.uniform(0.78, 0.88))
                v_lo, v_hi = 0.54, 0.96
            elif kind == 'aged':
                fc = (rng.uniform(0.92, 1.00), rng.uniform(0.86, 0.94), rng.uniform(0.74, 0.82))
                v_lo, v_hi = 0.54, 0.96
            else:  # 'dead' -> uses dedicated DRY BROWN/STRAW bottom half of palm_leaf_albedo.png (V in [0.04..0.46])!
                fc = (rng.uniform(0.88, 1.00), rng.uniform(0.84, 0.96), rng.uniform(0.78, 0.90))
                v_lo, v_hi = 0.04, 0.46
            v_mid = 0.5 * (v_lo + v_hi)

            n_st = 14
            spine = []
            for k in range(n_st + 1):
                s = k / float(n_st)
                # Dead fronds hang much closer to the trunk!
                r_dist = (fl * (0.48 if kind == 'dead' else 1.0)) * (s ** (0.85 if kind == 'dead' else 1.0))
                if kind == 'dead':
                    y_cur = ty + y_off + rh * math.sin(s * math.pi * 0.5) - dh * (s ** 1.35)
                else:
                    y_cur = ty + y_off + rh * math.sin(s * math.pi * 0.72) - dh * (s ** 2.1)
                sway = 0.08 * scale * math.sin(s * math.pi + fi * 1.7)
                spine.append((tx + ca * r_dist + px * sway, y_cur, tz + sa * r_dist + pz * sway))

            # Slender tapered central rachis spine
            for k in range(n_st):
                s0, s1 = k / float(n_st), (k + 1) / float(n_st)
                w0 = 0.030 * scale * (1.0 - 0.78 * s0)
                w1 = 0.030 * scale * (1.0 - 0.78 * s1)
                p0, p1 = spine[k], spine[k + 1]
                vl0 = bm_leaf.verts.new(g2b(p0[0] - px * w0, p0[1], p0[2] - pz * w0))
                vr0 = bm_leaf.verts.new(g2b(p0[0] + px * w0, p0[1], p0[2] + pz * w0))
                vl1 = bm_leaf.verts.new(g2b(p1[0] - px * w1, p1[1], p1[2] - pz * w1))
                vr1 = bm_leaf.verts.new(g2b(p1[0] + px * w1, p1[1], p1[2] + pz * w1))
                f_sp = bm_leaf.faces.new((vl0, vr0, vr1, vl1))
                f_sp.smooth = True
                scol = (min(1.0, fc[0] * 1.02), min(1.0, fc[1] * 0.94), min(1.0, fc[2] * 0.84), 1.0)
                for lp, uv in zip(f_sp.loops, [(s0, v_mid - 0.02), (s0, v_mid + 0.02), (s1, v_mid + 0.02), (s1, v_mid - 0.02)]):
                    lp[uv_leaf].uv = uv
                    leaf_loop_colors.append(scol)

            # 14 pairs of fuller yet slender hanging lanceolate date-palm leaflets!
            for k in range(2, n_st + 1):
                s = k / float(n_st)
                env = math.sin(max(0.12, min(0.96, s)) * math.pi) ** 0.50
                lf_len = (0.78 * scale) * env * rng.uniform(0.86, 1.12) * (0.78 if kind == 'dead' else 1.0)
                # Slender feathery date-palm blades (fuller silhouette without wireframe gaps!)
                lf_w = (0.096 * scale * w_sc) * (0.68 + 0.32 * env)
                p_base, p_prev = spine[k], spine[k - 1]
                tdx, tdy, tdz = p_base[0] - p_prev[0], p_base[1] - p_prev[1], p_base[2] - p_prev[2]
                tlen = math.sqrt(tdx * tdx + tdy * tdy + tdz * tdz) + 1e-6
                tdx, tdy, tdz = tdx / tlen, tdy / tlen, tdz / tlen

                for side in (-1, 1):
                    # Natural V-fold & hanging droop!
                    fwd = 0.52 + 0.32 * s + rng.uniform(-0.08, 0.08)
                    out = (0.68 if kind == 'dead' else 0.85) * side
                    dir_x = tdx * fwd + px * out
                    dir_z = tdz * fwd + pz * out
                    d_len = math.hypot(dir_x, dir_z) + 1e-6
                    dir_x /= d_len
                    dir_z /= d_len

                    droop_mid = (-0.28 - 0.22 * s) if kind == 'dead' else (0.10 - 0.24 * s)
                    droop_tip = (-0.75 - 0.25 * s) if kind == 'dead' else (-0.36 - 0.38 * s)

                    mid_x = p_base[0] + dir_x * (lf_len * 0.50)
                    mid_y = p_base[1] + lf_len * droop_mid
                    mid_z = p_base[2] + dir_z * (lf_len * 0.50)

                    tip_x = p_base[0] + dir_x * lf_len
                    tip_y = p_base[1] + lf_len * droop_tip
                    tip_z = p_base[2] + dir_z * lf_len

                    wx, wz = tdx * lf_w * 0.5, tdz * lf_w * 0.5
                    vb0 = bm_leaf.verts.new(g2b(p_base[0] - wx * 0.65, p_base[1], p_base[2] - wz * 0.65))
                    vb1 = bm_leaf.verts.new(g2b(p_base[0] + wx * 0.65, p_base[1], p_base[2] + wz * 0.65))
                    vm0 = bm_leaf.verts.new(g2b(mid_x - wx, mid_y + 0.016 * scale, mid_z - wz))
                    vm1 = bm_leaf.verts.new(g2b(mid_x + wx, mid_y + 0.016 * scale, mid_z + wz))
                    vt  = bm_leaf.verts.new(g2b(tip_x, tip_y, tip_z))

                    # Subtle per-leaflet natural tint variation (occasional drier leaflet)
                    dry_f = rng.uniform(0.92, 1.08)
                    c_base = (min(1.0, fc[0] * dry_f * 0.95), min(1.0, fc[1] * dry_f * 0.95), min(1.0, fc[2] * dry_f * 0.92), 1.0)
                    c_tip = (min(1.0, fc[0] * dry_f * 1.08), min(1.0, fc[1] * dry_f * 0.96), min(1.0, fc[2] * dry_f * 0.85), 1.0)

                    f1 = bm_leaf.faces.new((vb0, vb1, vm1, vm0))
                    f1.smooth = True
                    for lp, uv, col in zip(f1.loops, [(0.02, v_lo), (0.02, v_hi), (0.55, v_hi), (0.55, v_lo)], [c_base, c_base, c_base, c_base]):
                        lp[uv_leaf].uv = uv
                        leaf_loop_colors.append(col)
                    f2 = bm_leaf.faces.new((vm0, vm1, vt))
                    f2.smooth = True
                    for lp, uv, col in zip(f2.loops, [(0.55, v_lo), (0.55, v_hi), (0.98, v_mid)], [c_base, c_base, c_tip]):
                        lp[uv_leaf].uv = uv
                        leaf_loop_colors.append(col)


add_realistic_date_palm(-10.78, -0.96,   1.51, height=6.6, lean_x= 0.62, lean_z=-0.34, scale=1.08, seed=31)
add_realistic_date_palm(-12.08, -0.86,  -3.99, height=5.5, lean_x= 0.48, lean_z= 0.30, scale=0.96, seed=47)
add_realistic_date_palm( 11.22, -0.78, -10.29, height=6.0, lean_x=-0.52, lean_z= 0.36, scale=1.02, seed=61)

bmesh.ops.recalc_face_normals(bm_bark, faces=bm_bark.faces)
me_bark = bpy.data.meshes.new('ishtar__palm-bark')
bm_bark.to_mesh(me_bark)
bm_bark.free()
me_bark.materials.append(mat_bark)
ca_bk = reset_vcol(me_bark, (1.0, 1.0, 1.0, 1.0))
# Dusty sand lightening right at the root base of palm trunks
for poly in me_bark.polygons:
    for li in poly.loop_indices:
        v = me_bark.vertices[me_bark.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        t_root = max(0.0, 1.0 - (gy + 0.95) / 1.1)
        ca_bk.data[li].color = (0.94 + 0.06 * t_root, 0.93 + 0.05 * t_root, 0.90 + 0.02 * t_root, 1.0)
bark_obj = bpy.data.objects.new('ishtar__palm-bark', me_bark)
bpy.context.collection.objects.link(bark_obj)

bmesh.ops.recalc_face_normals(bm_leaf, faces=bm_leaf.faces)
me_leaf = bpy.data.meshes.new('ishtar__leaf')
bm_leaf.to_mesh(me_leaf)
bm_leaf.free()
me_leaf.materials.append(mat_leaf)
ca_lf = me_leaf.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
if len(leaf_loop_colors) == len(ca_lf.data):
    for i, col in enumerate(leaf_loop_colors):
        ca_lf.data[i].color = col
else:
    for item in ca_lf.data:
        item.color = (0.9, 0.92, 0.85, 1.0)
leaf_obj = bpy.data.objects.new('ishtar__leaf', me_leaf)
bpy.context.collection.objects.link(leaf_obj)


# ==============================================================================
# STEP 8: BANK DESERT SAND AGAINST WALLS, STEPS, RUINS & PALMS + 3D RUBBLE!
# ==============================================================================
print('Step 8: Building single seamless organic desert terrain (zero stale custom normals!) & scattering rubble...')
sand_obj = bpy.data.objects['ishtar__sand']
# Build a brand-new pure non-uniform quad-grid desert heightfield from scratch (ZERO imported custom_split_normals,
# ZERO overlapping sand sheets, ZERO repeating parallel ripple stripes, dense 0.52m grid around the hero court!).
bm_sand = bmesh.new()


def _ss(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _axis_samples(lo, hi, hero_lo, hero_hi, hero_step, outer_step):
    pts = []
    x = lo
    while x < hero_lo - 1e-4:
        pts.append(x)
        t = (hero_lo - x) / max(1.0, hero_lo - lo)
        step = hero_step + (outer_step - hero_step) * (t ** 1.15)
        x = min(hero_lo, x + step)
    x = hero_lo
    while x < hero_hi - 1e-4:
        pts.append(x)
        x = min(hero_hi, x + hero_step)
    x = hero_hi
    while x < hi - 1e-4:
        pts.append(x)
        t = (x - hero_hi) / max(1.0, hi - hero_hi)
        step = hero_step + (outer_step - hero_step) * (t ** 1.15)
        x = min(hi, x + step)
    pts.append(hi)
    return pts


def _sand_height(gx, gz):
    ax = abs(gx)
    # Tuck sand underground ONLY strictly inside the interior of the court & recessed front steps!
    # Transitions happen INSIDE the solid balustrade walls (|X|=5.75..6.15) and cheek-walls (|X|=3.12..4.10)
    # so sand meets the outer stone flanks & front landing wings FLUSH with ZERO hard-edged excavated pits!
    out_main_x = _ss(5.45, 6.08, ax)
    out_main_z = max(1.0 - _ss(-14.2, -12.2, gz), _ss(4.65, 5.45, gz))
    out_main = max(out_main_x, out_main_z)

    # Recessed front stairs core ONLY (|X| < 3.65, 4.4 <= Z <= 7.80; cheek-walls span |X|=3.12..4.10!)
    out_step_x = _ss(3.40, 4.02, ax)
    out_step_z = _ss(7.45, 8.20, gz)
    out_steps = 1.0 if gz < 4.4 else max(out_step_x, out_step_z)

    outside_court = min(out_main, out_steps)

    # Organic non-repeating multi-directional rolling desert dune landscape + delicate wind-blown sand ripples!
    far_rise = 0.88 * (1.0 - _ss(-74.0, -28.0, gz)) + 0.58 * _ss(20.0, 48.0, ax)
    d1 = 0.42 * math.sin(gx * 0.055 + gz * 0.032 + 0.7) * math.cos(gx * 0.028 - gz * 0.061 + 1.2)
    d2 = 0.25 * math.sin(gx * 0.115 - gz * 0.088 + 2.4 + 0.8 * math.sin(gz * 0.045))
    d3 = 0.13 * math.cos(gx * 0.18 + gz * 0.14 - 0.5) * math.sin(gx * 0.09 - gz * 0.16 + 1.9)
    # Natural sinuous late-afternoon wind ripples catching low raking golden sunlight across the dunes!
    rwarp = 1.45 * math.sin(gx * 0.14 - gz * 0.11 + 0.6) + 0.75 * math.cos(gx * 0.23 + gz * 0.19)
    wind_rip = (0.042 * math.sin(gx * 0.88 + gz * 0.52 + rwarp) + 0.022 * math.sin(gx * 1.45 - gz * 0.38 - rwarp * 0.6)) * _ss(6.4, 8.8, ax)
    y_desert = -0.34 + far_rise + d1 + d2 + d3 + wind_rip
    # Foreground in front of monumental steps slopes gently down to -0.82m to meet the bottom step & front wings cleanly!
    front_dip = _ss(3.6, 8.6, gz) * math.exp(-(ax / 13.5) ** 2)
    y_desert -= 0.46 * front_dip

    gy = -1.38 * (1.0 - outside_court) + y_desert * outside_court

    # Wind-banked sand drifts nestled naturally against BOTH outer mudbrick balustrade walls AND front landing wings!
    if -5.8 < gz < 6.4 and 5.6 < ax < 11.8:
        d_wall = max(0.0, ax - (6.45 if gz > 4.2 else 6.15))
        bank_w = 0.62 * math.exp(-(d_wall / 2.3) ** 2) * (0.82 + 0.18 * math.sin(gz * 0.85 + (1.0 if gx > 0 else 0.0)))
        gy += bank_w * outside_court * (1.0 - 0.55 * _ss(4.6, 6.4, gz))

    # Gentle sand bank hugging the outer faces of the stepped front cheek-walls (|X| = 4.0..7.2, Z = 5.6..8.4) -> ZERO pits!
    if 5.2 < gz < 8.8 and 3.85 < ax < 8.2:
        d_cw = max(0.0, ax - 4.05)
        gy += 0.24 * math.exp(-(d_cw / 2.0) ** 2) * outside_court * (1.0 - _ss(6.2, 8.6, gz))

    # Wind-banked sand against outer flanks of Ishtar Gate towers
    if -16.0 < gz < -7.5 and 6.0 < ax < 13.5:
        d_gate = max(0.0, ax - 6.45)
        bank_g = 0.72 * math.exp(-(d_gate / 2.6) ** 2)
        gy += bank_g * outside_court

    # Organic wind-mounded sand collars around the 3 date palm trunks
    for px, pz in [(-10.78, 1.51), (-12.08, -3.99), (11.22, -10.29)]:
        dp = math.hypot(gx - px, gz - pz)
        if dp < 3.6:
            gy += 0.28 * math.exp(-(dp / 1.65) ** 2) * outside_court

    # Windward sand dune banking against left stepped mudbrick ruin
    if -22.0 < gx < -11.0 and -41.0 < gz < -29.0:
        dr = math.hypot((gx + 15.8) / 4.2, (gz + 35.0) / 4.2)
        if dr < 2.2:
            gy += 0.90 * math.exp(-(dr / 1.15) ** 2)

    # Keep Processional Way centerline behind the gate cleanly below its stone paving (Y=1.25)
    if gz < -12.0 and ax < 5.2:
        gy = min(gy, 0.25)

    # Keep sand tucked cleanly underneath the front landing wing top slabs (|X|<6.62, Z=4.55..6.04) WITHOUT digging an outside trench!
    if 4.45 < gz < 6.12 and 4.35 < ax < 6.70:
        wing_in = (1.0 - _ss(6.48, 6.72, ax)) * (1.0 - _ss(5.88, 6.12, gz))
        gy = gy * (1.0 - wing_in) + min(gy, -0.34) * wing_in

    # Guarantee sand stays safely buried under the court core & bottom step
    if outside_court < 0.08:
        gy = min(gy, -1.36)
    elif gz > 7.3 and gz < 8.55 and ax < 3.9:
        gy = min(gy, -0.82)
    return gy


xs_grid = _axis_samples(-52.0, 52.0, -17.0, 17.0, hero_step=0.52, outer_step=2.6)
zs_grid = _axis_samples(-95.0, 25.0, -16.0, 14.0, hero_step=0.52, outer_step=2.8)
sand_rows = []
for gz in zs_grid:
    row = []
    for gx in xs_grid:
        row.append(bm_sand.verts.new(g2b(gx, _sand_height(gx, gz), gz)))
    sand_rows.append(row)
for iz in range(len(zs_grid) - 1):
    r0, r1 = sand_rows[iz], sand_rows[iz + 1]
    for ix in range(len(xs_grid) - 1):
        f = bm_sand.faces.new((r0[ix], r1[ix], r1[ix + 1], r0[ix + 1]))
        f.smooth = True
print(f'  Built pure smooth desert grid: {len(xs_grid)}x{len(zs_grid)} ({len(bm_sand.faces)} quads, zero custom normals!)')


def add_sand_drift_wedge(bm, x0, x1, z0, z1, y_wall, y_floor, high_side='x0', nx=7, nz=7, seed=1, layer_id=10):
    """Build a smoothly feathered windblown sand drift wedge tucked solidly underground at ALL open edges (zero carpet flaps!)."""
    grid = []
    for iz in range(nz + 1):
        tz = iz / float(nz)
        gz = z0 + tz * (z1 - z0)
        row = []
        for ix in range(nx + 1):
            tx = ix / float(nx)
            gx = x0 + tx * (x1 - x0)
            if high_side == 'x0':
                slope = ((1.0 - tx) ** 1.7) * (math.sin(tz * math.pi) ** 0.65)
            elif high_side == 'x1':
                slope = (tx ** 1.7) * (math.sin(tz * math.pi) ** 0.65)
            elif high_side == 'corner_l':
                slope = ((1.0 - tx) ** 1.6) * ((1.0 - tz) ** 1.4) * (1.0 - max(0.0, tx - 0.85) / 0.15)
            elif high_side == 'corner_r':
                slope = (tx ** 1.6) * ((1.0 - tz) ** 1.4) * (1.0 - max(0.0, 0.15 - tx) / 0.15)
            else:
                slope = ((1.0 - tz) ** 1.6) * math.sin(tx * math.pi)
            ripple = 0.012 * math.sin(gx * 3.1 + gz * 2.7 + seed)
            # Outer perimeter tucks -0.14m below floor so edges vanish seamlessly into stone & sand!
            gy = (y_floor - 0.14) + (y_wall - y_floor + 0.14) * max(0.0, slope) + ripple * max(0.0, slope)
            row.append(bm.verts.new(g2b(gx, gy, gz)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            f = bm.faces.new((grid[iz][ix], grid[iz + 1][ix], grid[iz + 1][ix + 1], grid[iz][ix + 1]))
            f.smooth = True


# Sculpted sand drifts nestled smoothly into the inner corners of the front steps & cheek-walls!
add_sand_drift_wedge(bm_sand, -3.52, -2.00, 5.46, 7.98, y_wall=-0.16, y_floor=-0.88, high_side='corner_l', seed=11)
add_sand_drift_wedge(bm_sand,  2.00,  3.52, 5.46, 7.98, y_wall=-0.16, y_floor=-0.88, high_side='corner_r', seed=17)
# Smooth sand drifts along the inner paving corners near side balustrades (feathered seamlessly into stone!)
add_sand_drift_wedge(bm_sand, -5.80, -4.85, -3.80, 3.85, y_wall=0.10, y_floor=-0.12, high_side='x0', nx=5, nz=10, seed=37)
add_sand_drift_wedge(bm_sand,  4.85,  5.80, -3.80, 3.85, y_wall=0.10, y_floor=-0.12, high_side='x1', nx=5, nz=10, seed=41)

bmesh.ops.recalc_face_normals(bm_sand, faces=bm_sand.faces)
bad_s = [f for f in bm_sand.faces if b2g(f.normal)[1] < 0]
if bad_s:
    bmesh.ops.reverse_faces(bm_sand, faces=bad_s)
for f in bm_sand.faces:
    f.smooth = True
bm_sand.normal_update()
# Clean planar world-scale UVs on sand (scale=0.16; anti-tiled further in JS shader!)
uv_s = bm_sand.loops.layers.uv.verify()
for f in bm_sand.faces:
    for lp in f.loops:
        gx, gy, gz = b2g(lp.vert.co)
        lp[uv_s].uv = (gx * 0.16, gz * 0.16)

# CRITICAL: Write into a brand-new Mesh data-block so ZERO stale imported custom_split_normals survive
# (stale custom_split_normals on subdivided vertices caused checkerboard shadow artifacts!).
old_sand_me = sand_obj.data
me_sand_clean = bpy.data.meshes.new('ishtar__sand_clean')
bm_sand.to_mesh(me_sand_clean)
bm_sand.free()
me_sand_clean.materials.append(mat_sand)
me_sand_clean.update()
sand_obj.data = me_sand_clean
bpy.data.meshes.remove(old_sand_me)
me_sand_clean.name = 'ishtar__sand'

# Organic world-space macro color drift on desert sand (breaks any distant uniformity!)
ca_s = reset_vcol(sand_obj.data, (1.0, 1.0, 1.0, 1.0))
me_s = sand_obj.data
for poly in me_s.polygons:
    for li in poly.loop_indices:
        v = me_s.vertices[me_s.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        m1 = math.sin(gx * 0.08 + gz * 0.06) * math.cos(gx * 0.05 - gz * 0.09)
        m2 = math.sin(gx * 0.21 - gz * 0.17 + 1.2)
        shade = 0.96 + 0.06 * m1 + 0.03 * m2
        ca_s.data[li].color = (min(1.0, shade * 1.01), min(1.0, shade), min(1.0, shade * 0.97), 1.0)

# 8B. Grounded 3D Rubble, Crumbled Mudbricks & Stone Chunks at Wall Bases (ishtar__rubble)!
bm_rub = bmesh.new()
rng_r = random.Random(887)


def add_rubble_chunk(bm, cx, cy, cz, sx, sy, sz, yaw, pitch, seed):
    # Compact angular chiselled broken mudbrick/limestone block (8 verts -> 70% smaller & looks more like real broken bricks!)
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res['verts']
    rr = random.Random(seed)
    ca_y, sa_y = math.cos(yaw), math.sin(yaw)
    ca_p, sa_p = math.cos(pitch), math.sin(pitch)
    for v in verts:
        f_jit = rr.uniform(0.76, 1.24)
        lx = v.co.x * sx * f_jit
        ly = v.co.y * sz * f_jit
        lz = v.co.z * sy * f_jit
        if lz < -sy * 0.25:
            lz *= 0.60
        ly1 = ly * ca_p - lz * sa_p
        lz1 = ly * sa_p + lz * ca_p
        gx = cx + lx * ca_y - ly1 * sa_y
        gz = cz + lx * sa_y + ly1 * ca_y
        gy = cy + lz1
        v.co = g2b(gx, gy, gz)


# Scatter rubble along BOTH inner & outer bases of side balustrade walls, cheek-walls, gate flanks & left ruin!
rubble_zones = [
    # Inner & outer left balustrade base
    (-5.55, -4.85, -0.09, -3.7,  4.2, 22),
    (-6.95, -6.15, -0.25, -4.0,  4.8, 18),
    # Inner & outer right balustrade base
    ( 4.85,  5.55, -0.09, -3.7,  4.2, 22),
    ( 6.15,  6.95, -0.25, -4.0,  4.8, 18),
    # Front cheek-wall & bottom step corners
    (-4.40, -3.35, -0.68,  6.0,  8.4, 10),
    ( 3.35,  4.40, -0.68,  6.0,  8.4, 10),
    # Gate foundation outer flanks & statue plinth corners
    (-7.60, -6.30, -0.22, -13.5, -7.2, 12),
    ( 6.30,  7.60, -0.22, -13.5, -7.2, 12),
    # Left stepped mudbrick ruin base
    (-19.0, -11.8, -0.32, -33.8, -30.5, 16),
]
rc_idx = 0
for x0, x1, y_b, z0, z1, cnt in rubble_zones:
    for _ in range(cnt):
        rc_idx += 1
        cx = rng_r.uniform(x0, x1)
        cz = rng_r.uniform(z0, z1)
        sx = rng_r.uniform(0.10, 0.34)
        sy = rng_r.uniform(0.06, 0.18)
        sz = rng_r.uniform(0.09, 0.28)
        add_rubble_chunk(bm_rub, cx, y_b + sy * 0.22, cz, sx, sy, sz,
                         rng_r.uniform(0, 6.28), rng_r.uniform(-0.3, 0.3), seed=1000 + rc_idx)

# Scattered natural half-buried weathered desert stones & pebble clusters embedded in the honey-coloured sand!
# Organic eroded rock silhouettes (subdiv-1 sculpted cobbles, ZERO rectangular blocks!) merged into ishtar__rubble.
def add_desert_stone(bm, cx, cy, cz, rx, ry, rz, yaw, seed):
    res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    rr = random.Random(seed)
    ca_y, sa_y = math.cos(yaw), math.sin(yaw)
    for v in res['verts']:
        ux, uy, uz = v.co.x, v.co.z, -v.co.y
        jit = 0.76 + 0.48 * rr.random()
        # Flattened underside buried naturally in drifted sand, gently wind-carved upper stone dome
        ly = uy * ry * (0.45 if uy < 0 else 1.0) * jit
        lx = ux * rx * jit
        lz = uz * rz * jit
        gx = cx + lx * ca_y - lz * sa_y
        gz = cz + lx * sa_y + lz * ca_y
        v.co = g2b(gx, cy + ly, gz)


stone_scatter_zones = [
    (-17.5, -7.2, -11.5, 7.6, 24),   # Left dune slope, palm bases & outer left front approach
    (  7.2, 17.5, -13.5, 7.6, 26),   # Right dune slope, right palm & outer right front approach
    ( -7.8, -4.5,   6.0, 9.5,  8),   # Foreground left beside front steps
    (  4.5,  7.8,   6.0, 9.5,  8),   # Foreground right beside front steps
]
for sx0, sx1, sz0, sz1, scnt in stone_scatter_zones:
    for _ in range(scnt):
        rc_idx += 1
        cx = rng_r.uniform(sx0, sx1)
        cz = rng_r.uniform(sz0, sz1)
        # Cluster 2-3 varied wind-scoured cobbles together organically (like real desert scree!)
        n_cl = 3 if rng_r.random() < 0.30 else (2 if rng_r.random() < 0.55 else 1)
        for ki in range(n_cl):
            rc_idx += 1
            ox = cx + (rng_r.uniform(-0.48, 0.48) if ki > 0 else 0.0)
            oz = cz + (rng_r.uniform(-0.48, 0.48) if ki > 0 else 0.0)
            oy = _sand_height(ox, oz)
            sc_k = 1.0 if ki == 0 else rng_r.uniform(0.45, 0.72)
            rx = rng_r.uniform(0.11, 0.28) * sc_k
            ry = rng_r.uniform(0.06, 0.14) * sc_k
            rz = rng_r.uniform(0.09, 0.24) * sc_k
            # Embed ~40% below sand surface so every stone sits grounded in drifted honey sand!
            add_desert_stone(bm_rub, ox, oy + ry * 0.15, oz, rx, ry, rz, rng_r.uniform(0, 6.28), seed=2400 + rc_idx)

bmesh.ops.recalc_face_normals(bm_rub, faces=bm_rub.faces)
for f in bm_rub.faces:
    f.smooth = False
assign_triplanar_uv_nonstretched(bm_rub, scale_u=1.4, scale_v=1.4, per_island_offset=True, seed=909)
me_rub = bpy.data.meshes.new('ishtar__rubble')
bm_rub.to_mesh(me_rub)
bm_rub.free()
me_rub.materials.append(mat_rubble)
ca_rub = reset_vcol(me_rub, (1.0, 1.0, 1.0, 1.0))
# Vary rubble chunks subtly between dusty mudbrick & pale chipped limestone
for poly in me_rub.polygons:
    t = 0.84 + 0.24 * ((poly.index * 37) % 11) / 10.0
    for li in poly.loop_indices:
        ca_rub.data[li].color = (min(1.0, t), min(1.0, t * 0.96), min(1.0, t * 0.90), 1.0)
rub_obj = bpy.data.objects.new('ishtar__rubble', me_rub)
bpy.context.collection.objects.link(rub_obj)


# ==============================================================================
# STEP 9: ATMOSPHERIC DESERT SKY DOME (smooth horizon haze -> pale cool sky)
# ==============================================================================
print('Step 9: Building atmospheric desert sky dome (excluded from Cycles shadows)...')
bm_sky = bmesh.new()
bmesh.ops.create_uvsphere(bm_sky, u_segments=28, v_segments=14, radius=112.0)
# Keep upper hemisphere + slightly below horizon so zero gaps appear
kill_low = [f for f in bm_sky.faces if b2g(f.calc_center_median())[1] < -16.0]
if kill_low:
    bmesh.ops.delete(bm_sky, geom=kill_low, context='FACES')
# Flip inward so camera sees inside of sky dome
bmesh.ops.reverse_faces(bm_sky, faces=bm_sky.faces)
for f in bm_sky.faces:
    f.smooth = True
me_sky = bpy.data.meshes.new('ishtar__sky')
bm_sky.to_mesh(me_sky)
bm_sky.free()

mat_sky = bpy.data.materials.get('sky') or bpy.data.materials.new('sky')
mat_sky.use_nodes = True
mat_sky.use_backface_culling = False
nt_s = mat_sky.node_tree
nt_s.nodes.clear()
o_s = nt_s.nodes.new('ShaderNodeOutputMaterial')
b_s = nt_s.nodes.new('ShaderNodeBsdfPrincipled')
vc_s = nt_s.nodes.new('ShaderNodeVertexColor')
vc_s.layer_name = 'Color'
nt_s.links.new(vc_s.outputs['Color'], b_s.inputs['Base Color'])
b_s.inputs['Roughness'].default_value = 1.0
nt_s.links.new(b_s.outputs['BSDF'], o_s.inputs['Surface'])
me_sky.materials.append(mat_sky)

ca_sky = reset_vcol(me_sky, (1.0, 1.0, 1.0, 1.0))
# Late-afternoon warm sun direction (from left-front-west) for rich golden horizon fading smoothly into clear sky blue!
sun_dir = mathutils.Vector((-0.72, 0.32, 0.60)).normalized()
for poly in me_sky.polygons:
    for li in poly.loop_indices:
        v = me_sky.vertices[me_sky.loops[li].vertex_index]
        gx, gy, gz = b2g(v.co)
        d = mathutils.Vector((gx, gy, gz)).normalized()
        # Mapped cleanly across the camera's visible sky arc above distant Babylon so horizon glows warm gold
        # and upper frame grades unmistakably into clear late-afternoon blue (ZERO grey haze!).
        elev = max(0.0, min(1.0, (d.y + 0.010) / 0.19))
        # 3-stop photographic late-afternoon desert gradient calibrated for AgX:
        #   0.00 -> rich late-afternoon golden-amber horizon (matches A.fog = 0xebb970)
        #   0.36 -> luminous warm gold-apricot mid-horizon (keeps horizon unmistakably golden, zero grey!)
        #   1.00 -> crisp clear late-afternoon sky blue
        if elev < 0.36:
            u = elev / 0.36
            u = u * u * (3.0 - 2.0 * u)
            r = 1.00 * (1.0 - u) + 0.94 * u
            g = 0.72 * (1.0 - u) + 0.76 * u
            b = 0.36 * (1.0 - u) + 0.56 * u
        else:
            u = (elev - 0.36) / 0.64
            u = u ** 0.85
            r = 0.94 * (1.0 - u) + 0.18 * u
            g = 0.76 * (1.0 - u) + 0.48 * u
            b = 0.56 * (1.0 - u) + 0.90 * u
        # Warm golden solar atmospheric bloom on the left-west afternoon horizon
        s_dot = max(0.0, d.dot(sun_dir))
        glow = (s_dot ** 3.0) * 0.20 * (1.0 - elev * 0.50)
        ca_sky.data[li].color = (min(0.99, r + glow * 1.15), min(0.96, g + glow * 0.78), min(0.94, b + glow * 0.22), 1.0)
sky_obj = bpy.data.objects.new('ishtar__sky', me_sky)
bpy.context.collection.objects.link(sky_obj)
# CRITICAL: Hide sky dome from Cycles render/bake so it never blocks sun or world skylight!
sky_obj.hide_render = True


# ==============================================================================
# STEP 10: CLEAN DISJOINT LIGHTMAP UV ATLAS (UVMap_Light -> TEXCOORD_1)
# ==============================================================================
print('Step 10: Building non-overlapping 2048x2048 Lightmap/AO UV atlas (UVMap_Light)...')

# Explicit disjoint atlas rectangles (u0, v0, u1, v1) with >=20px gutter margins!
ATLAS_LAYOUT = {
    # Band 1 (v: 0.005 .. 0.360)
    'court__ritual-stone':    (0.005, 0.005, 0.340, 0.360),
    'ishtar__sandstone':      (0.350, 0.005, 0.720, 0.360),
    'ishtar__guardian-stone': (0.730, 0.005, 0.995, 0.360),
    # Band 2 (v: 0.370 .. 0.755)
    'ishtar__cobalt-brick':   (0.005, 0.370, 0.425, 0.755),
    'ishtar__sand':           (0.435, 0.370, 0.805, 0.755),
    'ishtar__lapis':          (0.815, 0.370, 0.995, 0.555),
    'ishtar__leaf':           (0.815, 0.565, 0.995, 0.755),
    # Band 3 (v: 0.765 .. 0.995)
    'ishtar__earthen-brick':  (0.005, 0.765, 0.360, 0.995),
    'ishtar__gate-relief':    (0.370, 0.765, 0.625, 0.995),
    'ishtar__aged-gold':      (0.635, 0.765, 0.790, 0.995),
    'ishtar__palm-bark':      (0.800, 0.765, 0.895, 0.875),
    'ishtar__rubble':         (0.905, 0.765, 0.995, 0.875),
    'court__basalt':          (0.800, 0.885, 0.995, 0.995),
}

# Clean 6-direction cardinal connected-chart bin packer (LOW chart count -> zero vertex bloat & smooth shadows!)
_PROJ_DIRS = []
for _n in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]:
    _nv = mathutils.Vector(_n).normalized()
    _up = mathutils.Vector((0, 0, 1)) if abs(_nv.z) < 0.9 else mathutils.Vector((0, 1, 0))
    _tx = _up.cross(_nv).normalized()
    _ty = _nv.cross(_tx).normalized()
    _PROJ_DIRS.append((_nv, _tx, _ty))


def pack_lightmap_charts(me, u0, v0, u1, v1, hero_weight=True, atlas_px=2048, gutter_px=3.0, max_chart_faces=4000, group_by_side=False):
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    f_dir = {}
    for f in bm.faces:
        fn = f.normal
        best_d, best_dot = 0, -2.0
        for di, (nv, _, _) in enumerate(_PROJ_DIRS):
            d = fn.dot(nv)
            if d > best_dot:
                best_dot, best_d = d, di
        f_dir[f.index] = best_d

    charts = []
    if group_by_side:
        # Pack by EXISTING connected mesh island (splits ONLY large closed shells >180 faces into front/back
        # along their principal axis) -> ZERO overlapping wings/beard curls AND ZERO vertex-seam bloat!!
        visited = set()
        chart_lists = []
        for f in bm.faces:
            if f.index in visited:
                continue
            q = deque([f])
            visited.add(f.index)
            isl = []
            while q:
                cur = q.popleft()
                isl.append(cur)
                for e in cur.edges:
                    for nf in e.link_faces:
                        if nf.index not in visited:
                            visited.add(nf.index)
                            q.append(nf)
            if len(isl) <= 180:
                # Project small sculpted island (wing feather, beard curl, rosette) along its single mean normal!
                # Zero new seam vertex splits -> saves ~0.8 MB while keeping EVERY island non-overlapping!
                avg_n = mathutils.Vector((0.0, 0.0, 0.0))
                for cf in isl:
                    avg_n += cf.normal
                if avg_n.length < 1e-5:
                    avg_n = mathutils.Vector((0.0, 0.0, 1.0))
                else:
                    avg_n.normalize()
                best_di = max(range(len(_PROJ_DIRS)), key=lambda d: avg_n.dot(_PROJ_DIRS[d][0]))
                if len(isl) <= 75:
                    chart_lists.append((best_di, isl))
                else:
                    front = [cf for cf in isl if cf.normal.dot(avg_n) >= -0.1]
                    back = [cf for cf in isl if cf.normal.dot(avg_n) < -0.1]
                    if front:
                        chart_lists.append((best_di, front))
                    if back:
                        chart_lists.append((best_di ^ 1, back))
            else:
                # Large statue torso/body shell: split cleanly by 6 cardinal axes (zero self-overlap on a single convex body!)
                sub_b = {}
                for cf in isl:
                    sub_b.setdefault(f_dir[cf.index], []).append(cf)
                for di_k, fl in sub_b.items():
                    chart_lists.append((di_k, fl))
    else:
        visited = set()
        chart_lists = []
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
            chart_lists.append((di, c_faces))

    for di, c_faces in chart_lists:
        nv, tx, ty = _PROJ_DIRS[di]
        c_gz = sum(b2g(cf.calc_center_median())[2] for cf in c_faces) / len(c_faces)
        if hero_weight:
            sc = 1.0 if c_gz > -18.0 else (0.48 if c_gz > -52.0 else 0.22)
        else:
            sc = 1.0

        raw_uvs = []
        mn_u = mn_v = 1e9
        mx_u = mx_v = -1e9
        for cf in c_faces:
            fuv = []
            for lp in cf.loops:
                pu = lp.vert.co.dot(tx) * sc
                pv = lp.vert.co.dot(ty) * sc
                if pu < mn_u: mn_u = pu
                if pu > mx_u: mx_u = pu
                if pv < mn_v: mn_v = pv
                if pv > mx_v: mx_v = pv
                fuv.append((pu, pv))
            raw_uvs.append((cf.index, fuv))
        cw = max(1e-4, mx_u - mn_u)
        ch = max(1e-4, mx_v - mn_v)
        rot = ch > cw * 1.15
        norm_uvs = []
        if rot:
            for fi, fuv in raw_uvs:
                norm_uvs.append((fi, [(pv - mn_v, pu - mn_u) for pu, pv in fuv]))
            cw, ch = ch, cw
        else:
            for fi, fuv in raw_uvs:
                norm_uvs.append((fi, [(pu - mn_u, pv - mn_v) for pu, pv in fuv]))
        charts.append((cw, ch, norm_uvs))

    charts.sort(key=lambda c: (-c[1], -c[0]))
    tile_w = u1 - u0
    tile_h = v1 - v0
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
                x = 0.0
                y += row_h + pad
                row_h = 0.0
            placed.append((x, y, norm_uvs))
            x += cw + pad
            if ch > row_h:
                row_h = ch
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
    iu0, iu1 = u0 + inset, u1 - inset
    iv0, iv1 = v0 + inset, v1 - inset
    scale_fit = min((iu1 - iu0) / max(1e-5, best_w), (iv1 - iv0) / max(1e-5, best_h))

    uv_lm_layer = bm.loops.layers.uv['UVMap_Light']
    face_map = {f.index: f for f in bm.faces}
    for ox, oy, norm_uvs in best_placed:
        for fi, fuv in norm_uvs:
            cf = face_map[fi]
            for lp, (lu, lv) in zip(cf.loops, fuv):
                lp[uv_lm_layer].uv = (
                    iu0 + (ox + lu) * scale_fit,
                    iv0 + (oy + lv) * scale_fit,
                )
    bm.to_mesh(me)
    bm.free()
    me.update()
    return len(charts)


# Ensure EVERY baked mesh has UVMap at index 0 and UVMap_Light at index 1
bpy.context.view_layer.update()
for oname, (u0, v0, u1, v1) in ATLAS_LAYOUT.items():
    o = bpy.data.objects.get(oname)
    if not o or o.type != 'MESH':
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
        # CRITICAL: Separate upward-facing top floor faces (gny > 0.5) from buried bottom/side slab faces
        # so dark undersides NEVER overwrite the sunlit 7x8 limestone floor!
        top_v0 = v0 + 0.020
        for poly in me.polygons:
            gny = poly.normal.z  # Blender Z == glTF Y!
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index]
                gx, gy, gz = b2g(v.co)
                lu = min(1.0, max(0.0, (gx + 3.500) / 7.000))
                lv = min(1.0, max(0.0, (gz + 4.238) / 8.476))
                if gny > 0.5:
                    uv_lm.data[li].uv = (u0 + lu * (u1 - u0), top_v0 + lv * (v1 - top_v0))
                else:
                    uv_lm.data[li].uv = (u0 + lu * (u1 - u0), v0 + lv * 0.014)
        info = 'planar top-only (no underside overlap!)'
    elif oname == 'ishtar__sand':
        # Pack each disconnected sand sheet/drift wedge into its own disjoint non-overlapping UV1 sub-box!
        n_ch = pack_lightmap_charts(me, u0, v0, u1, v1, hero_weight=True, max_chart_faces=20000, gutter_px=4.0)
        info = f'{n_ch} disjoint sand sheets'
    elif oname == 'ishtar__gate-relief':
        for poly in me.polygons:
            c = poly.center
            cgx, cgy, cgz = b2g(c)
            col_i = 0 if cgx < 0 else 1
            row_i = 0 if cgy < 4.75 else (1 if cgy < 7.20 else 2)
            px0, px1 = (-6.38, -2.52) if col_i == 0 else (2.52, 6.38)
            py0, py1 = [(2.64, 4.55), (4.97, 7.01), (7.43, 9.09)][row_i]
            cu0 = u0 + (col_i * 0.5 + 0.015) * (u1 - u0)
            cu1 = u0 + ((col_i + 1) * 0.5 - 0.015) * (u1 - u0)
            cv0 = v0 + (row_i / 3.0 + 0.015) * (v1 - v0)
            cv1 = v0 + ((row_i + 1) / 3.0 - 0.015) * (v1 - v0)
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index]
                gx, gy, gz = b2g(v.co)
                lu = min(1.0, max(0.0, (gx - px0) / (px1 - px0)))
                lv = min(1.0, max(0.0, (gy - py0) / (py1 - py0)))
                uv_lm.data[li].uv = (cu0 + lu * (cu1 - cu0), cv0 + lv * (cv1 - cv0))
        info = '6-panel grid'
    elif oname == 'ishtar__leaf':
        # Fast non-bloating crown-projection UV1 for palm leaves (each of the 3 palm crowns gets its own box!)
        crown_centers = [(-10.2, 1.2), (-11.6, -3.7), (10.7, -9.9)]
        for poly in me.polygons:
            cx, cy, cz = b2g(poly.center)
            ci = min(range(3), key=lambda k: math.hypot(cx - crown_centers[k][0], cz - crown_centers[k][1]))
            px_c, pz_c = crown_centers[ci]
            cu0 = u0 + (ci / 3.0 + 0.01) * (u1 - u0)
            cu1 = u0 + ((ci + 1) / 3.0 - 0.01) * (u1 - u0)
            for li in poly.loop_indices:
                v = me.vertices[me.loops[li].vertex_index]
                gx, gy, gz = b2g(v.co)
                lu = min(1.0, max(0.0, (gx - px_c + 3.4) / 6.8))
                lv = min(1.0, max(0.0, (gz - pz_c + 3.4) / 6.8))
                uv_lm.data[li].uv = (cu0 + lu * (cu1 - cu0), v0 + lv * (v1 - v0))
        info = '3-crown planar (zero seam splits!)'
    elif oname in ('ishtar__guardian-stone', 'ishtar__aged-gold'):
        n_ch = pack_lightmap_charts(me, u0, v0, u1, v1, hero_weight=False, group_by_side=True, gutter_px=4.0)
        info = f'{n_ch} cohesive charts'
    else:
        n_ch = pack_lightmap_charts(me, u0, v0, u1, v1, hero_weight=True, max_chart_faces=4000, gutter_px=3.5)
        info = f'{n_ch} charts'
    print(f'  Packed UVMap_Light for {oname:24s} -> [{u0:.3f}..{u1:.3f}] x [{v0:.3f}..{v1:.3f}] ({info})', flush=True)


# ==============================================================================
# STEP 11: CYCLES 256-SAMPLE GPU (METAL) LIGHTING & BAKE (LIGHTMAP + CONTACT AO)
# ==============================================================================
LM_SCALE = 2.4  # HDR normalization range (matches lightMapIntensity in ishtar-gate.js!)

if not SKIP_BAKE:
    print(f'Step 11: Setting up Cycles Metal GPU ({BAKE_SAMPLES} samples) & baking Lightmap + AO...')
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
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 1
    scene.cycles.transmission_bounces = 0
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.sample_clamp_indirect = 4.0

    # Hide non-shadow-casting water/flame/lamp-glass from blocking light during bake
    for hide_n in ('water__water', 'ishtar__flame', 'ishtar__lamp-glass', 'ishtar__sky'):
        ho = bpy.data.objects.get(hide_n)
        if ho:
            ho.hide_render = True

    # 11A. WARM LATE-AFTERNOON GOLDEN SUN FROM THE LEFT-FRONT + CLEAR BLUE SKY DOME!
    # Low ~28 deg elevation casts grounded diagonal shadows with warm amber sunlight on gate & honey sand vs. clear blue shadows!
    sun_data = bpy.data.lights.new('IshtarSun', type='SUN')
    sun_data.energy = 5.15
    sun_data.color = (1.00, 0.72, 0.38)  # Rich warm late-afternoon golden sun!
    sun_data.angle = math.radians(3.4)   # Crisp-yet-natural late-afternoon solar penumbra
    sun_obj = bpy.data.objects.new('IshtarSun', sun_data)
    bpy.context.collection.objects.link(sun_obj)
    # Point sun from g2b(-15, 9.2, 8.2) toward origin (0, 0, 0)
    sun_pos = g2b(-15.0, 9.2, 8.2)
    sun_obj.location = sun_pos
    sun_obj.rotation_euler = (-sun_pos).to_track_quat('-Z', 'Y').to_euler()

    # Flanking gate lantern warm bounce lights (subtle localized warm firelight near lantern stone & plinths!)
    for idx_l, (lx, ly, lz) in enumerate([(-6.85, 2.01, -7.20), (6.85, 2.01, -7.20)]):
        pl_d = bpy.data.lights.new(f'LanternBounce_{idx_l}', type='POINT')
        pl_d.energy = 42.0
        pl_d.color = (1.0, 0.56, 0.20)
        pl_d.shadow_soft_size = 0.22
        pl_o = bpy.data.objects.new(f'LanternBounce_{idx_l}', pl_d)
        pl_o.location = g2b(lx, ly, lz)
        bpy.context.collection.objects.link(pl_o)

    # Clear late-afternoon blue sky dome with warm golden horizon bounce (crisp cool blue shadows vs. golden sunlight!)
    world = bpy.data.worlds.get('IshtarWorld') or bpy.data.worlds.new('IshtarWorld')
    scene.world = world
    world.use_nodes = True
    wnt = world.node_tree
    wnt.nodes.clear()
    w_out = wnt.nodes.new('ShaderNodeOutputWorld')
    w_bg = wnt.nodes.new('ShaderNodeBackground')
    w_bg.inputs['Strength'].default_value = 0.88
    w_tc = wnt.nodes.new('ShaderNodeTexCoord')
    w_sep = wnt.nodes.new('ShaderNodeSeparateXYZ')
    w_ramp = wnt.nodes.new('ShaderNodeValToRGB')
    w_ramp.color_ramp.elements[0].position = 0.0
    w_ramp.color_ramp.elements[0].color = (0.82, 0.62, 0.36, 1.0)   # warm golden late-afternoon desert horizon
    w_ramp.color_ramp.elements[1].position = 0.52
    w_ramp.color_ramp.elements[1].color = (0.24, 0.50, 0.88, 1.0)   # clear late-afternoon blue sky zenith!
    wnt.links.new(w_tc.outputs['Generated'], w_sep.inputs['Vector'])
    wnt.links.new(w_sep.outputs['Z'], w_ramp.inputs['Fac'])
    wnt.links.new(w_ramp.outputs['Color'], w_bg.inputs['Color'])
    wnt.links.new(w_bg.outputs['Background'], w_out.inputs['Surface'])

    # Create 32-bit float 2048x2048 target image for HDR colored Cycles Lightmap!
    lm_img = bpy.data.images.new('cycles_lightmap_hdr', width=2048, height=2048, alpha=False, float_buffer=True)
    lm_img.colorspace_settings.name = 'Linear Rec.709'

    # Attach active bake image node on every baked material
    baked_objs = [bpy.data.objects[n] for n in ATLAS_LAYOUT.keys() if n in bpy.data.objects]
    bake_nodes = {}
    for o in baked_objs:
        m = o.data.materials[0]
        nt = m.node_tree
        bn = nt.nodes.new('ShaderNodeTexImage')
        bn.name = '__BAKE_TARGET'
        bn.image = lm_img
        nt.nodes.active = bn
        bake_nodes[m.name] = bn
        o.data.uv_layers['UVMap'].active_render = True
        o.data.uv_layers.active = o.data.uv_layers['UVMap_Light']

    # Join a temporary single proxy copy of all 13 baked meshes so Cycles runs ONE single 2048x2048
    # Metal GPU + OIDN pass instead of 13 separate full-image bake+denoise loops (~10x faster, identical quality!).
    import time as _time
    t_b0 = _time.time()
    proxy_copies = []
    for o in baked_objs:
        dup = o.copy()
        dup.data = o.data.copy()
        bpy.context.collection.objects.link(dup)
        proxy_copies.append(dup)
        o.hide_render = True  # hide originals so proxy doesn't self-z-fight!
    bpy.ops.object.select_all(action='DESELECT')
    for d in proxy_copies:
        d.select_set(True)
    bpy.context.view_layer.objects.active = proxy_copies[0]
    bpy.ops.object.join()
    proxy_obj = bpy.context.view_layer.objects.active
    proxy_obj.name = '__bake_proxy'
    proxy_obj.data.uv_layers['UVMap'].active_render = True
    proxy_obj.data.uv_layers.active = proxy_obj.data.uv_layers['UVMap_Light']

    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    scene.render.bake.margin = 10
    scene.render.bake.margin_type = 'ADJACENT_FACES'
    scene.render.bake.use_clear = True
    print(f'  Baking 2048x2048 Cycles colored Lightmap ({BAKE_SAMPLES} samples, unified proxy)...', flush=True)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=10, margin_type='ADJACENT_FACES', use_clear=True, uv_layer='UVMap_Light')
    print(f'  Lightmap bake finished in {_time.time() - t_b0:.1f}s!', flush=True)

    # Extract float32 HDR pixels -> encode cleanly into sRGB 8-bit PNG scaled by LM_SCALE!
    px = np.array(lm_img.pixels[:], dtype=np.float32).reshape(2048, 2048, 4)[:, :, :3]
    px = px[::-1, :, :]
    print(f'  Lightmap linear HDR stats: min={px.min():.3f} p50={np.median(px):.3f} p95={np.percentile(px,95):.3f} max={px.max():.3f}', flush=True)
    lm_norm = np.clip(px / LM_SCALE, 0.0, 1.0)
    lm_srgb = np.power(lm_norm, 1.0 / 2.2)
    lm_png_path = os.path.join(OUT_DIR, 'ishtar_lightmap.png')
    lm_out = bpy.data.images.new('lm_save', width=2048, height=2048, alpha=False)
    lm_out.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((2048, 2048, 4), dtype=np.float32)
    rgba[:, :, :3] = lm_srgb[::-1, :, :]
    lm_out.pixels.foreach_set(rgba.ravel())
    lm_out.filepath_raw = lm_png_path
    lm_out.file_format = 'PNG'
    lm_out.save()
    bpy.data.images.remove(lm_out)
    print(f'  Saved Cycles colored lightmap -> {lm_png_path}', flush=True)

    # 11B. PASS 2: High-Contrast Contact Ambient Occlusion (256 Cycles samples x 2 AO sub-samples = 512 AO rays/px!)
    # Architectural meshes use Distance=2.65m (deep wall-floor corners, under ledges, inside arch, behind statues!)
    # Sculpted guardian statues use Distance=0.72m (crisp carved beard/wing/muscle depth!)
    t_b1 = _time.time()
    ao_img = bpy.data.images.new('cycles_ao_bake', width=2048, height=2048, alpha=False, float_buffer=True)
    ao_img.colorspace_settings.name = 'Non-Color'

    saved_links = []
    temp_nodes = []
    for o in baked_objs:
        m = o.data.materials[0]
        nt = m.node_tree
        bn = bake_nodes[m.name]
        bn.image = ao_img
        nt.nodes.active = bn
        out_node = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        old_link = out_node.inputs['Surface'].links[0].from_socket if out_node.inputs['Surface'].links else None
        saved_links.append((nt, out_node, old_link))

        ao_n = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao_n.samples = 2  # 256 Cycles samples x 2 = 512 AO rays/pixel + OIDN denoising!
        ao_n.only_local = False
        ao_dist = 0.72 if m.name == 'guardian-stone' else (0.55 if m.name == 'gate-relief' else 2.65)
        ao_n.inputs['Distance'].default_value = ao_dist
        em_n = nt.nodes.new('ShaderNodeEmission')
        em_n.inputs['Strength'].default_value = 1.0
        nt.links.new(ao_n.outputs['AO'], em_n.inputs['Color'])
        nt.links.new(em_n.outputs['Emission'], out_node.inputs['Surface'])
        temp_nodes.append((nt, ao_n, em_n))

    print(f'  Baking 2048x2048 Cycles Contact AO ({BAKE_SAMPLES} samples, unified proxy)...', flush=True)
    bpy.ops.object.bake(type='EMIT', margin=10, margin_type='ADJACENT_FACES', use_clear=True, uv_layer='UVMap_Light')
    print(f'  AO bake finished in {_time.time() - t_b1:.1f}s!', flush=True)

    # Remove temporary proxy & unhide original meshes
    bpy.data.objects.remove(proxy_obj, do_unlink=True)
    for o in baked_objs:
        o.hide_render = False

    # Restore original Principled BSDF links and remove temporary bake nodes!
    for nt, out_node, old_link in saved_links:
        if old_link:
            nt.links.new(old_link, out_node.inputs['Surface'])
    for nt, ao_n, em_n in temp_nodes:
        nt.nodes.remove(ao_n)
        nt.nodes.remove(em_n)
    for o in baked_objs:
        m = o.data.materials[0]
        bn = bake_nodes.get(m.name)
        if bn:
            m.node_tree.nodes.remove(bn)

    ao_px = np.array(ao_img.pixels[:], dtype=np.float32).reshape(2048, 2048, 4)[:, :, 0]
    # Gentle contrast shaping so wall-floor seams & arch interior read solidly dark without muddying sunlit stone
    ao_shaped = np.clip(np.power(np.clip(ao_px, 0.0, 1.0), 1.12), 0.0, 1.0)
    print(f'  AO stats: min={ao_shaped.min():.3f} p10={np.percentile(ao_shaped,10):.3f} p50={np.median(ao_shaped):.3f} max={ao_shaped.max():.3f}')
    ao_png_path = os.path.join(OUT_DIR, 'ishtar_ao.png')
    ao_out = bpy.data.images.new('ao_save', width=2048, height=2048, alpha=False)
    ao_out.colorspace_settings.name = 'Non-Color'
    ao_rgba = np.ones((2048, 2048, 4), dtype=np.float32)
    ao_rgba[:, :, 0] = ao_shaped
    ao_rgba[:, :, 1] = ao_shaped
    ao_rgba[:, :, 2] = ao_shaped
    ao_out.pixels.foreach_set(ao_rgba.ravel())
    ao_out.filepath_raw = ao_png_path
    ao_out.file_format = 'PNG'
    ao_out.save()
    bpy.data.images.remove(ao_out)
    bpy.data.images.remove(lm_img)
    bpy.data.images.remove(ao_img)
    print(f'  Saved Cycles Contact AO -> {ao_png_path}')

    # Unhide water/flame/lamp-glass/sky and remove temporary Cycles lights before GLB export (zero embedded lights!)
    for hide_n in ('water__water', 'ishtar__flame', 'ishtar__lamp-glass', 'ishtar__sky'):
        ho = bpy.data.objects.get(hide_n)
        if ho:
            ho.hide_render = False
    for lo in list(bpy.data.objects):
        if lo.type == 'LIGHT':
            bpy.data.objects.remove(lo, do_unlink=True)


# ==============================================================================
# STEP 12: SAVE UPDATED .BLEND & EXPORT RAW GLB (WITH UV0 + UV1!)
# ==============================================================================
# Restore UVMap as active for clean viewport editing & glTF export order (UV0 = UVMap, UV1 = UVMap_Light)
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.uv_layers:
        o.data.uv_layers.active_index = 0
        o.data.uv_layers[0].active_render = True

bpy.ops.outliner.orphans_purge(do_recursive=True)
mesh_objs = [o for o in bpy.data.objects if o.type == 'MESH']
print(f'Final mesh count: {len(mesh_objs)} -> {[o.name for o in sorted(mesh_objs, key=lambda x: x.name)]}')

blend_out = os.path.join(OUT_DIR, 'ishtar-gate-rebuilt.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend_out)
print(f'Saved rebuilt Blender scene -> {blend_out}')

raw_glb = os.path.join(OUT_DIR, 'ishtar-gate-raw.glb')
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
