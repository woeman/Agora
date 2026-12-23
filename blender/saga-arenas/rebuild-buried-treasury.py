#!/usr/bin/env python3
"""
Rebuild Saga III · Buried Treasury as a fully underground drowned royal vault
deep below the Drowned Shrine — NO desert, NO sky, NO dunes, NO outside.

Grey-box + Cycles lighting pass (--mode greybox, default):
  - Preserves exact 7x8 battle floor bounds (X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238])
  - Preserves incised deep-blue lapis Tablet of Destinies with gold light strictly in the cut writing
  - Builds thick stepped piers, heavy corbelled/pointed arches, soaring vault ribs vanishing into darkness
  - Leaves the front completely open to the camera (nothing blocks the board on a 390x844 phone)
  - Carves sunken flood channels around the board for shallow black reflective water
  - Adds cracked-open sealed alcoves along both sides with irregular treasure piles half sunk in silt
  - Sculpts ONE dramatic collapsed corner with rough stratified bedrock, fallen masonry, rubble & silt
  - Lights the vault strictly from THREE sources baked in Blender Cycles (Metal GPU, 256 samples):
      1. One narrow shaft of cold pale light falling through a high ceiling crack onto the 7x8 floor (+ dust)
      2. The Tablet of Destinies' deep warm amber glow inside its dark rear stone recess
      3. Six small oil lamps casting intimate warm amber pools & reflections on the black water

Usage:
  blender --background --python blender/saga-arenas/rebuild-buried-treasury.py -- \\
    <orig.blend> <out_dir> [--samples 256] [--mode greybox]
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
    if len(args) < 2:
        raise SystemExit('Usage: rebuild-buried-treasury.py -- <orig.blend> <out_dir> [--samples 256] [--mode greybox]')
    orig_blend = os.path.abspath(args[0])
    out_dir = os.path.abspath(args[1])
    samples = 256
    mode = 'greybox'
    if '--samples' in args:
        samples = int(args[args.index('--samples') + 1])
    if '--mode' in args:
        mode = args[args.index('--mode') + 1]
    return orig_blend, out_dir, samples, mode


ORIG_BLEND, OUT_DIR, BAKE_SAMPLES, BUILD_MODE = parse_args()
os.makedirs(OUT_DIR, exist_ok=True)


def g2b(gx, gy, gz):
    """glTF Y-up (X right, Y up, Z toward camera) -> Blender Z-up (X right, Y back, Z up)."""
    return mathutils.Vector((gx, -gz, gy))


def b2g(v):
    """Blender Z-up -> glTF Y-up."""
    return (v.x, v.z, -v.y)


def hnoise(x, y, z, seed=0.0):
    a = math.sin(x * 1.31 + y * 2.17 - z * 0.97 + seed) * math.cos(z * 1.53 - x * 0.89 + y * 1.23)
    b = math.sin(x * 3.07 - z * 2.63 + y * 2.41 - seed * 1.7) * math.cos(y * 3.19 + x * 1.91)
    c = math.sin(z * 5.71 + x * 4.19 - y * 3.83 + seed * 0.6)
    return 0.55 * a + 0.30 * b + 0.15 * c


# ==============================================================================
# STEP 0: LOAD ORIGINAL FLOOR & TABLET OF DESTINIES, CLEAR EVERYTHING ELSE
# ==============================================================================
print(f'Step 0: Loading exact 7x8 floor & Tablet of Destinies from {ORIG_BLEND} (mode={BUILD_MODE})...')
bpy.ops.wm.open_mainfile(filepath=ORIG_BLEND)

# Apply transforms cleanly to floor and tablet, remove all other desert/old-vault objects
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
    o = bpy.data.objects[name]
    o.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects['court__ritual-stone']
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Purge orphaned materials/meshes/lights (keeping tablet textures intact!)
for _ in range(3):
    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)


# ==============================================================================
# STEP 1: GREY-BOX NEUTRAL MATTE MATERIALS (+ TABLET LAPIS/GOLD & OIL FLAMES)
# ==============================================================================
print('Step 1: Creating grey-box materials (cold neutral stone, bedrock, silt, treasure, tablet, water, dust)...')


def make_greybox_mat(name, base_rgb, roughness=0.92, metalness=0.0, double_sided=False):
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
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.28 if metalness < 0.1 else 0.55
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


# Pale cool-limestone 7x8 floor so it stands out clearly as the brightest large surface for dark red/black champions!
mat_floor = make_greybox_mat('ritual-stone', (0.74, 0.78, 0.84), roughness=0.90, metalness=0.0)
# Deep cold blue-grey subterranean stone for piers, corbelled/pointed arches, vault ribs, carved walls & steps
mat_stone = make_greybox_mat('vault-stone', (0.24, 0.30, 0.38), roughness=0.92, metalness=0.0)
# Darker damp cold slate-grey bedrock in the collapsed corner & broken masonry patches
mat_bedrock = make_greybox_mat('bedrock', (0.16, 0.21, 0.28), roughness=0.95, metalness=0.0)
# Dark wet flood silt & mud banks
mat_silt = make_greybox_mat('silt', (0.14, 0.17, 0.21), roughness=0.88, metalness=0.0)
# Neutral muted bronze/gold-grey grey-box shapes for half-sunk treasure piles (catches warm oil-lamp glints!)
mat_treasure = make_greybox_mat('treasure', (0.42, 0.39, 0.34), roughness=0.44, metalness=0.38)
# Dark matte bronze/stone oil-lamp bowls & brackets
mat_lamps = make_greybox_mat('oil-lamps', (0.20, 0.19, 0.18), roughness=0.72, metalness=0.25)

# Emissive oil-lamp flames (warm deep amber)
mat_flame = bpy.data.materials.new('flame')
mat_flame.use_nodes = True
nt_f = mat_flame.node_tree
nt_f.nodes.clear()
o_f = nt_f.nodes.new('ShaderNodeOutputMaterial')
b_f = nt_f.nodes.new('ShaderNodeBsdfPrincipled')
b_f.inputs['Base Color'].default_value = (1.0, 0.72, 0.28, 1.0)
b_f.inputs['Emission Color'].default_value = (1.0, 0.62, 0.16, 1.0)
b_f.inputs['Emission Strength'].default_value = 4.0
b_f.inputs['Roughness'].default_value = 0.8
nt_f.links.new(b_f.outputs['BSDF'], o_f.inputs['Surface'])

# Shallow black water placeholder (overridden by mirror-reflecting ripple shader in buried-treasury.js)
mat_water = make_greybox_mat('water', (0.02, 0.04, 0.06), roughness=0.10, metalness=0.15)
# Translucent volumetric cold dust shaft, dust motes & subtle drips (overridden cleanly in buried-treasury.js)
mat_shaft = make_greybox_mat('dust-shaft', (0.76, 0.87, 1.00), roughness=1.0, metalness=0.0, double_sided=True)
mat_motes = make_greybox_mat('dust-motes', (0.82, 0.90, 1.00), roughness=1.0, metalness=0.0, double_sided=True)
mat_drips = make_greybox_mat('drips', (0.55, 0.65, 0.75), roughness=0.18, metalness=0.0, double_sided=True)

# Assign grey-box floor material cleanly to exact 7x8 floor (preserving exact geometry; unused vcol is omitted at export)
floor_obj = bpy.data.objects['court__ritual-stone']
floor_obj.data.materials.clear()
floor_obj.data.materials.append(mat_floor)
fpts = [b2g(v.co) for v in floor_obj.data.vertices]
print(f'  Exact 7x8 floor preserved: X=[{min(p[0] for p in fpts):.3f},{max(p[0] for p in fpts):.3f}] Y=[{min(p[1] for p in fpts):.3f},{max(p[1] for p in fpts):.3f}] Z=[{min(p[2] for p in fpts):.3f},{max(p[2] for p in fpts):.3f}]')

# Reposition & slightly scale the preserved Tablet of Destinies into the deep dark rear recess!
tablet_obj = bpy.data.objects['treasury__tablet-glow']
bm_tab = bmesh.new()
bm_tab.from_mesh(tablet_obj.data)
t_pts = [b2g(v.co) for v in bm_tab.verts]
tcx = 0.5 * (min(p[0] for p in t_pts) + max(p[0] for p in t_pts))
tcy = 0.5 * (min(p[1] for p in t_pts) + max(p[1] for p in t_pts))
tcz = 0.5 * (min(p[2] for p in t_pts) + max(p[2] for p in t_pts))
# Target Tablet center: (0.0, 2.74, -8.35), grand monolithic presence (1.28x width & height, thickened backing slab)
for v in bm_tab.verts:
    gx, gy, gz = b2g(v.co)
    nx = (gx - tcx) * 1.28
    ny = 2.74 + (gy - tcy) * 1.28
    nz = -8.35 + (gz - tcz) * 1.5
    v.co = g2b(nx, ny, nz)
bm_tab.to_mesh(tablet_obj.data)
bm_tab.free()
tablet_obj.data.update()
# Ensure Tablet's material glows warmly in Cycles (gold ONLY inside the incised writing!)
mat_tab = tablet_obj.data.materials[0]
for n in mat_tab.node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED':
        if 'Emission Strength' in n.inputs:
            n.inputs['Emission Strength'].default_value = 3.6
        if 'Roughness' in n.inputs:
            n.inputs['Roughness'].default_value = 0.55
        if 'Metallic' in n.inputs:
            n.inputs['Metallic'].default_value = 0.15


# ==============================================================================
# GEOMETRY PRIMITIVE HELPERS (HEAVY ANCIENT MASONRY, CORBEL ARCHES, BEDROCK, SILT)
# ==============================================================================
def add_stone_block(bm, x0, x1, y0, y1, z0, z1, bevel=0.04, segs=1, jitter=0.012, seed=1, wear_dip=0.0):
    """Create a heavy bevelled, subtly hand-worn stone masonry block in glTF Y-up coords (strictly outward normals!)."""
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1)
    sx, sy, sz = abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)
    if sx < 1e-4 or sy < 1e-4 or sz < 1e-4:
        return
    # Build in an isolated mini-bmesh so recalc_face_normals ALWAYS makes every block 100% outward-facing!
    bmt = bmesh.new()
    res = bmesh.ops.create_cube(bmt, size=1.0)
    verts = res['verts']
    # Positive-determinant transform: g2b(cx + x*sx, cy + z*sy, cz - y*sz) == (cx + x*sx, -cz + y*sz, cy + z*sy)!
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
    # Copy cleanly into main bmesh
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
    """
    Build a heavy subterranean pointed/corbelled stone arch rib curving up from side piers
    toward the dark vault apex. Optionally break/shear one side at `break_t` for the collapsed corner!
    """
    rr = random.Random(seed)
    # Build left and right arch halves meeting at pointed apex (0, y_apex)
    sides = (-1, 1) if side_only is None else (side_only,)
    for sgn in sides:
        # Each half-arch sweeps parametrically t in [0, 1] from spring (sgn*half_span, y_spring) to apex (0, y_apex)
        t_max = 1.0
        if break_t is not None and sgn == 1:
            t_max = break_t
        steps = max(2, int(round(n_segs * 0.5 * t_max)))
        # Pointed Gothic-Mesopotamian heavy arch curve (blunt corbelled-pointed profile!)
        # Build each rib half in an isolated bmesh so recalc_face_normals guarantees 100% outward normals!
        bmt = bmesh.new()
        ring_verts = []
        for k in range(steps + 1):
            t = (k / float(steps)) * t_max
            ang = t * (math.pi * 0.5)
            x_in = sgn * half_span * (1.0 - (math.sin(ang) ** 0.88) * 0.82 - t * 0.18)
            y_in = y_spring + (y_apex - y_spring) * (math.sin(ang) ** 0.76)
            dt = 0.01
            t2 = min(1.0, t + dt)
            ang2 = t2 * (math.pi * 0.5)
            x2 = sgn * half_span * (1.0 - (math.sin(ang2) ** 0.88) * 0.82 - t2 * 0.18)
            y2 = y_spring + (y_apex - y_spring) * (math.sin(ang2) ** 0.76)
            tx, ty = x2 - x_in, y2 - y_in
            tl = math.hypot(tx, ty) or 1.0
            tx, ty = tx / tl, ty / tl
            nx, ny = (ty * sgn, -tx * sgn)
            if ny < 0 and t > 0.35:
                nx, ny = -nx, -ny
            j = 0.03 if (break_t is not None and sgn == 1 and k == steps) else 0.014
            ox = x_in + nx * rib_depth
            oy = y_in + ny * rib_depth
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
    """Heavy Mesopotamian stepped corbelled arch spanning over a side wall alcove."""
    n_courses = 6
    h_c = (y_top - y_spring) / float(n_courses)
    for ci in range(n_courses):
        t0 = ci / float(n_courses)
        t1 = (ci + 1) / float(n_courses)
        y0 = y_spring + t0 * (y_top - y_spring)
        y1 = y_spring + t1 * (y_top - y_spring) + 0.01
        # Corbels step progressively inward from both sides until meeting at the heavy capstone!
        span_left = half_w * (1.0 - (t0 ** 0.85) * 0.82)
        if ci < n_courses - 1:
            for sz in (-1, 1):
                za = z_c + sz * span_left
                zb = z_c + sz * (half_w + 0.35)
                add_stone_block(bm, min(x_inner, x_outer), max(x_inner, x_outer), y0, y1,
                                min(za, zb), max(za, zb), bevel=0.032, jitter=0.012, seed=seed + ci * 7 + sz)
        else:
            # Heavy monolithic keystone lintel capping the corbelled opening
            add_stone_block(bm, min(x_inner, x_outer), max(x_inner, x_outer), y0, y1 + 0.30,
                            z_c - half_w - 0.35, z_c + half_w + 0.35, bevel=0.038, jitter=0.014, seed=seed + 99)


def add_rough_bedrock_mass(bm, cx, cy, cz, rx, ry, rz, subdiv=3, seed=1, flat_bottom_y=None):
    """Sculpt rugged, jagged stratified subterranean bedrock cliff (crisp irregular ledges & fissures, no flat boxes or spheres!)."""
    bmt = bmesh.new()
    res = bmesh.ops.create_cube(bmt, size=2.0)
    bmesh.ops.subdivide_edges(bmt, edges=list(bmt.edges), cuts=max(3, subdiv + 2), use_grid_fill=True)
    for v in bmt.verts:
        ux, uy, uz = v.co.x, v.co.z, -v.co.y  # [-1..1] box coords in glTF Y-up
        # Multi-frequency horizontal rock strata + deep vertical fracture clefts!
        s_band = math.sin(uy * 6.5 + ux * 1.4 + seed) * 0.24 + math.sin(uy * 14.5 - uz * 2.1 + seed * 1.7) * 0.11
        fissure = -0.26 * math.exp(-((uz - 0.25 * math.sin(uy * 3.0 + seed)) / 0.28) ** 2)
        crag = 0.34 * hnoise(ux * 2.2, uy * 2.8, uz * 2.2, seed=seed) + 0.14 * hnoise(ux * 5.1, uy * 6.2, uz * 5.1, seed=seed + 7)
        taper = 0.90 - 0.16 * abs(uy)
        gx = cx + ux * rx * taper + (s_band + crag + fissure) * rx * 0.48
        gy = cy + uy * ry + crag * ry * 0.24
        gz = cz + uz * rz * taper + (crag * 0.38 - s_band * 0.22) * rz
        if flat_bottom_y is not None and gy < flat_bottom_y:
            gy = flat_bottom_y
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


# ==============================================================================
# STEP 2: BUILD UNDERGROUND DROWNED ROYAL VAULT ARCHITECTURE (vault-stone)
# ==============================================================================
print('Step 2: Building underground drowned vault architecture (curbs, steps, thick piers, corbelled arches, vault ribs, Tablet recess)...')
bm_stone = bmesh.new()

# 2A. WORN STONE CURB AROUND EXACT 7x8 FLOOR (X=[-3.50..3.50], Z=[-4.238..4.238])
# Side curbs (left X=[-3.88..-3.50], right X=[3.50..3.88])
for sgn in (-1, 1):
    x0, x1 = (3.50, 3.88) if sgn > 0 else (-3.88, -3.50)
    n_blk = 12
    for bi in range(n_blk):
        za = -4.34 + bi * (8.92 / n_blk)
        zb = -4.34 + (bi + 1) * (8.92 / n_blk) - 0.015
        add_stone_block(bm_stone, x0, x1, -0.58, 0.085, za, zb, bevel=0.032, jitter=0.008, seed=100 + sgn * 30 + bi)
# Front curb (Z=[4.24..4.58]) & Rear curb flanks outside steps (Z=[-4.58..-4.24], |X|=[2.45..3.88])
n_fb = 11
for bi in range(n_fb):
    xa = -3.86 + bi * (7.72 / n_fb)
    xb = -3.86 + (bi + 1) * (7.72 / n_fb) - 0.015
    add_stone_block(bm_stone, xa, xb, -0.58, 0.082, 4.24, 4.58, bevel=0.032, jitter=0.008, seed=200 + bi)
for sgn in (-1, 1):
    xa, xb = (2.42, 3.88) if sgn > 0 else (-3.88, -2.42)
    add_stone_block(bm_stone, xa, xb, -0.58, 0.085, -4.58, -4.24, bevel=0.032, jitter=0.009, seed=240 + sgn)
# Heavy stone sub-foundation plinth under the 7x8 board (visible at channel edges under black water)
add_stone_block(bm_stone, -3.84, 3.84, -0.68, -0.145, -4.54, 4.54, bevel=0.02, jitter=0.0, seed=250)

# 2B. BROAD WORN FRONT STEPS & OPEN FOREGROUND CHAMBER THRESHOLD (Z > 4.58, completely open to camera!)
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
                        bevel=0.035, jitter=0.010, wear_dip=0.016, seed=300 + si * 20 + bi)
# Low flanking stone step cheek-walls on the front approach (low enough so phone view is 100% clear!)
for sgn in (-1, 1):
    xa, xb = (4.16, 4.82) if sgn > 0 else (-4.82, -4.16)
    add_stone_block(bm_stone, xa, xb, -0.85, 0.14, 4.56, 5.86, bevel=0.04, jitter=0.012, seed=380 + sgn)
    add_stone_block(bm_stone, xa, xb, -0.85, -0.06, 5.84, 7.22, bevel=0.04, jitter=0.012, seed=390 + sgn)
# Broad submerged foreground chamber floor slabs extending past the front steps (Z=[7.1..16.5], below/near black water)
add_stone_block(bm_stone, -13.0, 13.0, -0.95, -0.48, -12.5, 16.5, bevel=0.0, jitter=0.0, seed=399)

# 2C. WORN ASCENDING STEPS TO THE TABLET OF DESTINIES (Z=[-4.35..-6.65], X=[-2.42..2.42])
rear_steps = [
    (0.18, -4.35, -4.74),
    (0.37, -4.72, -5.12),
    (0.57, -5.10, -5.50),
    (0.77, -5.48, -5.88),
    (0.98, -5.86, -6.26),
    (1.20, -6.24, -6.66),
]
for si, (yt, zb, zf) in enumerate(rear_steps):
    nb = 5
    w = 4.84 / nb
    for bi in range(nb):
        add_stone_block(bm_stone, -2.42 + bi * w + 0.01, -2.42 + (bi + 1) * w - 0.01, -0.60, yt, zf, zb,
                        bevel=0.032, jitter=0.009, wear_dip=0.018, seed=420 + si * 15 + bi)
# Stepped stone balustrades & low oil-lamp pedestals flanking the rear steps (right above the black water!)
for sgn in (-1, 1):
    xa, xb = (2.40, 2.96) if sgn > 0 else (-2.96, -2.40)
    # Front low lamp plinth at foot of steps (holds oil lamp at (sgn*2.62, 0.56, -4.55)!)
    add_stone_block(bm_stone, xa - 0.06, xb + 0.06, -0.60, 0.44, -4.85, -4.25, bevel=0.035, jitter=0.010, seed=500 + sgn)
    # Stepped ascending cheek-wall rising beside steps to altar platform
    add_stone_block(bm_stone, xa, xb, -0.60, 0.86, -5.75, -4.82, bevel=0.035, jitter=0.010, seed=510 + sgn)
    add_stone_block(bm_stone, xa, xb, -0.60, 1.38, -6.72, -5.72, bevel=0.035, jitter=0.010, seed=520 + sgn)

# Altar platform at top of worn steps (Z=[-6.64..-8.15], X=[-3.20..3.20], Y=1.22)
plat_x = [-3.15, -1.95, -0.65, 0.65, 1.95, 3.15]
for i in range(len(plat_x) - 1):
    add_stone_block(bm_stone, plat_x[i] + 0.012, plat_x[i + 1] - 0.012, -0.60, 1.24, -8.10, -6.64,
                    bevel=0.032, jitter=0.009, seed=540 + i)
# Recessed dark sanctuary floor inside the Tablet niche (Z=[-8.05..-11.6], Y=1.28)
add_stone_block(bm_stone, -2.60, 2.60, -0.60, 1.28, -11.60, -8.05, bevel=0.02, jitter=0.008, seed=560)

# Heavy monolithic stepped stone pedestal holding the Tablet of Destinies (center Z=-8.35, Y=[1.28..1.98])
add_stone_block(bm_stone, -1.08, 1.08, 1.26, 1.50, -8.92, -7.78, bevel=0.035, jitter=0.008, seed=570)
add_stone_block(bm_stone, -0.82, 0.82, 1.48, 1.88, -8.74, -7.96, bevel=0.030, jitter=0.008, seed=572)
add_stone_block(bm_stone, -0.68, 0.68, 1.86, 2.02, -8.62, -8.08, bevel=0.024, jitter=0.006, seed=574)
# Heavy dark stone backing stele framing the Tablet tightly so gold light reads strictly inside the carved blue face!
add_stone_block(bm_stone, -0.60, 0.60, 2.00, 3.54, -8.56, -8.37, bevel=0.025, jitter=0.006, seed=576)

# 2D. MONUMENTAL REAR WALL, 3-TIER CORBELLED DARK TABLET RECESS & CARVED RELIEF WALLS (Z=[-7.8..-11.8])
# Three stepped recessed portal frames leading deep into the dark Tablet recess!
portal_tiers = [
    # (half_opening_x, y_lintel, z_front, z_back, jamb_w)
    (2.35, 6.25, -7.55, -8.35, 1.05),
    (1.92, 5.45, -8.30, -9.20, 0.85),
    (1.52, 4.72, -9.15, -10.30, 0.75),
]
for ti, (hw, yl, zf, zb, jw) in enumerate(portal_tiers):
    for sgn in (-1, 1):
        xa, xb = (hw, hw + jw) if sgn > 0 else (-hw - jw, -hw)
        # Stepped jamb courses (subdivided vertically so light & carving read cleanly!)
        for ci in range(4):
            y0 = 0.0 + ci * (yl / 4.0)
            y1 = 0.0 + (ci + 1) * (yl / 4.0)
            add_stone_block(bm_stone, xa, xb, y0, y1, zb, zf, bevel=0.038, jitter=0.010, seed=600 + ti * 30 + ci * 3 + sgn)
    # Heavy corbelled stepped lintel / pointed arch header over each portal tier!
    for ci in range(3):
        in_step = ci * 0.24
        y0 = yl - 0.55 + ci * 0.38
        y1 = y0 + 0.42
        if ci < 2:
            for sgn in (-1, 1):
                xa, xb = (hw - in_step - 0.22, hw + jw) if sgn > 0 else (-hw - jw, -hw + in_step + 0.22)
                add_stone_block(bm_stone, xa, xb, y0, y1, zb, zf, bevel=0.032, jitter=0.010, seed=660 + ti * 20 + ci * 4 + sgn)
        else:
            add_stone_block(bm_stone, -hw - jw, hw + jw, y0, y1 + 0.45, zb, zf, bevel=0.042, jitter=0.012, seed=690 + ti)

# Deep enclosed back wall & ceiling of the Tablet recess (Z=-11.2, dark carved stone behind Tablet!)
add_stone_block(bm_stone, -3.4, 3.4, -0.60, 7.2, -11.65, -10.85, bevel=0.02, jitter=0.015, seed=700)
add_stone_block(bm_stone, -3.4, 3.4, 6.20, 7.6, -11.40, -7.55, bevel=0.02, jitter=0.012, seed=702)
# Subtle vertical carved architectural pilaster strips inside the back of the recess (catches Tablet amber!)
for px in (-1.10, -0.42, 0.42, 1.10):
    add_stone_block(bm_stone, px - 0.14, px + 0.14, 1.28, 5.2, -10.90, -10.65, bevel=0.022, jitter=0.008, seed=705 + int(px * 10))

# Monumental flanking rear chamber walls (|X|=[3.2..11.2], Z=[-8.5..-9.8], Y=[-0.6..12.8])
for sgn in (-1, 1):
    x_in, x_out = (3.25, 11.4) if sgn > 0 else (-11.4, -3.25)
    # Main heavy masonry wall mass (built in courses so horizontal masonry shadows show in dim light!)
    for ci in range(6):
        y0 = -0.6 + ci * 2.25
        y1 = -0.6 + (ci + 1) * 2.25
        add_stone_block(bm_stone, min(x_in, x_out), max(x_in, x_out), y0, y1, -9.80, -8.35,
                        bevel=0.035, jitter=0.014, seed=720 + sgn * 20 + ci)
    # CARVED ARCHITECTURAL RELIEF NICHES & RECESSED PILASTERS on the rear flanking walls!
    # (You should just make out ancient carving in the shadowed stone!)
    for rx_off in (3.95, 5.15, 6.35):
        rx = sgn * rx_off
        # Projecting stepped carved pilaster rib
        add_stone_block(bm_stone, rx - 0.24, rx + 0.24, 0.35, 6.45, -8.40, -8.08, bevel=0.028, jitter=0.008, seed=750 + int(rx * 10))
        # Stepped horizontal carved frieze/cornice moulding catching overhead cold raking light!
        add_stone_block(bm_stone, min(x_in, sgn * 7.2), max(x_in, sgn * 7.2), 4.65, 5.02, -8.42, -8.02, bevel=0.03, jitter=0.010, seed=760 + sgn)
        add_stone_block(bm_stone, min(x_in, sgn * 7.2), max(x_in, sgn * 7.2), 2.15, 2.42, -8.42, -8.12, bevel=0.025, jitter=0.008, seed=765 + sgn)
    # Recessed carved blind-arch relief framing each flanking rear bay (X ~ sgn*4.55, Y=[2.45..4.65])
    cx_r = sgn * 4.55
    for bi in range(3):
        # 3 stepped carved cuneiform/relief stele-like vertical bands subtly projecting 8-14cm
        bx = cx_r + (bi - 1) * 0.34
        add_stone_block(bm_stone, bx - 0.11, bx + 0.11, 2.55, 4.42, -8.38, -8.22, bevel=0.018, jitter=0.006, seed=770 + sgn * 10 + bi)
    # Submerged flood plinth & tide-line shelf along rear wall base
    add_stone_block(bm_stone, min(x_in, sgn * 7.8), max(x_in, sgn * 7.8), -0.65, 0.58, -8.45, -7.85, bevel=0.04, jitter=0.012, seed=780 + sgn)

# Heavy upper rear tympanum / spandrel wall above the Tablet recess (X=[-3.5..3.5], Y=[6.5..12.8], Z=[-7.8..-9.8])
for ci in range(3):
    y0 = 6.55 + ci * 2.1
    y1 = y0 + 2.12
    add_stone_block(bm_stone, -3.55, 3.55, y0, y1, -9.80, -7.85, bevel=0.038, jitter=0.014, seed=790 + ci)
# Carved horizontal lintel relief band above Tablet portal (catches soft cold raking light from ceiling crack!)
add_stone_block(bm_stone, -3.50, 3.50, 6.75, 7.22, -7.90, -7.45, bevel=0.032, jitter=0.010, seed=798)
for kx in (-2.4, -1.6, -0.8, 0.0, 0.8, 1.6, 2.4):
    add_stone_block(bm_stone, kx - 0.22, kx + 0.22, 7.25, 7.85, -7.90, -7.64, bevel=0.020, jitter=0.007, seed=800 + int(kx * 10))


# 2E. THICK STEPPED PIERS, HEAVY CORBELLED SIDE ALCOVES & CRACKED SEAL SLABS ALONG BOTH SIDES!
# Pier Z bays: -8.0 (rear corner), -4.1, -0.2, +3.7, +7.6 (open front flanks!)
# Right pier at Z=-0.2 (index 2 on right side) is BROKEN/COLLAPSED as part of the ONE collapsed corner!
pier_zs = [-8.0, -4.1, -0.2, 3.7, 7.6]
for sgn in (-1, 1):
    x_face = sgn * 6.25
    x_back = sgn * 7.75
    for pi, pz in enumerate(pier_zs):
        is_collapsed_pier = (sgn == 1 and pi == 2)  # Right mid pier (X=+6.25, Z=-0.2) is collapsed!
        if is_collapsed_pier:
            # Sheared jagged broken pier stump rising only to Y=1.45 (rest tumbled into rubble/silt!)
            add_stone_block(bm_stone, min(x_face, x_back), max(x_face, x_back), -0.68, 0.58, pz - 0.84, pz + 0.84,
                            bevel=0.045, jitter=0.025, seed=900 + pi)
            add_stone_block(bm_stone, min(x_face + 0.15, x_back), max(x_face + 0.15, x_back), 0.54, 1.52, pz - 0.72, pz + 0.45,
                            bevel=0.055, jitter=0.045, seed=905 + pi)
            continue

        # 1. Heavy submerged plinth base rising out of black water with sculpted flood tide-line ledge (Y=0.58)
        add_stone_block(bm_stone, min(x_face - sgn * 0.26, x_back), max(x_face - sgn * 0.26, x_back),
                        -0.68, 0.56, pz - 0.92, pz + 0.92, bevel=0.042, jitter=0.012, seed=910 + sgn * 30 + pi)
        # 2. Thick lower & upper pier shaft built from heavy dressed courses
        for ci in range(3):
            y0 = 0.54 + ci * 1.55
            y1 = 0.54 + (ci + 1) * 1.55
            add_stone_block(bm_stone, min(x_face, x_back), max(x_face, x_back),
                            y0, y1, pz - 0.76, pz + 0.76, bevel=0.038, jitter=0.013, seed=930 + sgn * 40 + pi * 5 + ci)
        # 3. Carved vertical pilaster & recessed relief bands on the chamber-facing pier face (catches amber & cold light!)
        px_in = x_face - sgn * 0.14
        add_stone_block(bm_stone, min(px_in, x_face), max(px_in, x_face), 0.70, 5.10, pz - 0.46, pz - 0.18,
                        bevel=0.022, jitter=0.008, seed=960 + sgn * 20 + pi)
        add_stone_block(bm_stone, min(px_in, x_face), max(px_in, x_face), 0.70, 5.10, pz + 0.18, pz + 0.46,
                        bevel=0.022, jitter=0.008, seed=970 + sgn * 20 + pi)
        # Carved horizontal band at Y=2.85
        add_stone_block(bm_stone, min(px_in - sgn * 0.05, x_face), max(px_in - sgn * 0.05, x_face), 2.75, 3.04,
                        pz - 0.80, pz + 0.80, bevel=0.025, jitter=0.009, seed=980 + sgn * 20 + pi)
        # 4. Stepped monumental corbelled pier capital (Y=5.15..6.20) supporting arches & vault ribs!
        add_stone_block(bm_stone, min(x_face - sgn * 0.22, x_back + sgn * 0.1), max(x_face - sgn * 0.22, x_back + sgn * 0.1),
                        5.15, 5.62, pz - 0.86, pz + 0.86, bevel=0.038, jitter=0.012, seed=990 + sgn * 20 + pi)
        add_stone_block(bm_stone, min(x_face - sgn * 0.36, x_back + sgn * 0.15), max(x_face - sgn * 0.36, x_back + sgn * 0.15),
                        5.60, 6.18, pz - 0.94, pz + 0.94, bevel=0.040, jitter=0.013, seed=1010 + sgn * 20 + pi)

    # Outer side containment wall behind the alcoves (|X|=[9.2..10.8], Y=[-0.6..12.6], Z=[-9.8..+9.5])
    # Leaves a jagged breach on the right collapsed corner (sgn==1, Z in [-2.6..+3.8]) where raw bedrock erupts!
    x_w0, x_w1 = (9.15, 10.65) if sgn > 0 else (-10.65, -9.15)
    for bi in range(4):
        za = pier_zs[bi]
        zb = pier_zs[bi + 1]
        z_mid = 0.5 * (za + zb)
        is_collapsed_bay = (sgn == 1 and bi in (1, 2))  # Right mid-front bays form the ONE collapsed corner!
        if not is_collapsed_bay:
            # Deep solid alcove back wall + carved horizontal stone bands inside the alcove shadow
            add_stone_block(bm_stone, min(x_w0, x_w1), max(x_w0, x_w1), -0.65, 12.60, za - 0.2, zb + 0.2,
                            bevel=0.03, jitter=0.016, seed=1100 + sgn * 20 + bi)
            # Alcove floor sill slightly above black water (Y=-0.05..+0.08)
            add_stone_block(bm_stone, min(sgn * 6.65, x_w0), max(sgn * 6.65, x_w0), -0.65, 0.06, za + 0.65, zb - 0.65,
                            bevel=0.035, jitter=0.012, seed=1120 + sgn * 20 + bi)
            # Heavy stepped corbelled arch spanning over the cracked-open alcove!
            add_corbelled_alcove_arch(bm_stone, sgn * 6.32, sgn * 7.72, z_mid, half_w=1.22,
                                      y_spring=3.10, y_top=5.55, seed=1140 + sgn * 30 + bi)
            # Thick stone vault spandrel wall above the side alcove arch rising to ceiling (Y=5.7..12.6)
            add_stone_block(bm_stone, min(sgn * 6.55, sgn * 8.15), max(sgn * 6.55, sgn * 8.15),
                            5.70, 12.60, za - 0.15, zb + 0.15, bevel=0.035, jitter=0.015, seed=1160 + sgn * 20 + bi)
            # CRACKED-OPEN SEALED ALCOVE SLABS!
            # Left & rear-right alcoves were originally sealed with massive dressed stone slabs, now cracked open!
            if bi in (0, 1, 2):
                # One jagged remaining half-slab still wedged upright against the rear jamb
                add_stone_block(bm_stone, min(sgn * 6.58, sgn * 6.96), max(sgn * 6.58, sgn * 6.96),
                                0.04, 2.35 if bi != 1 else 1.75, za + 0.72, za + 1.52,
                                bevel=0.038, jitter=0.025, seed=1200 + sgn * 20 + bi)
                # Broken other half fallen & leaning cleanly beside the jamb (never intersecting treasure jars!)
                bmt_s = bmesh.new()
                res_s = bmesh.ops.create_cube(bmt_s, size=1.0)
                ang_lean = sgn * 0.42
                ang_yaw = sgn * (0.24 + 0.10 * bi)
                rot_m = mathutils.Euler((0.20, ang_lean, ang_yaw), 'XYZ').to_matrix()
                for v in res_s['verts']:
                    p = rot_m @ mathutils.Vector((v.co.x * 0.30, -v.co.y * 0.95, v.co.z * 1.40))
                    v.co = g2b(sgn * 6.55 + p.x, 0.36 + p.z, zb - 1.05 + p.y)
                bmesh.ops.recalc_face_normals(bmt_s, faces=bmt_s.faces)
                bmt_s.verts.ensure_lookup_table()
                vmap_s = {v.index: bm_stone.verts.new(v.co) for v in bmt_s.verts}
                for f in bmt_s.faces:
                    try:
                        bm_stone.faces.new([vmap_s[v.index] for v in f.verts])
                    except ValueError:
                        pass
                bmt_s.free()
        else:
            # Collapsed corner right side (bi==1,2): jagged remaining upper masonry stub + broken hanging arch edge
            if bi == 1:
                add_stone_block(bm_stone, 6.80, 9.60, 7.60, 12.60, za - 0.15, za + 2.2, bevel=0.05, jitter=0.04, seed=1250)
                add_stone_block(bm_stone, 8.80, 10.65, -0.65, 5.20, za - 0.15, za + 1.3, bevel=0.05, jitter=0.035, seed=1252)
            else:
                add_stone_block(bm_stone, 6.80, 9.60, 7.80, 12.60, zb - 1.8, zb + 0.15, bevel=0.05, jitter=0.04, seed=1254)
                add_stone_block(bm_stone, 8.80, 10.65, -0.65, 5.80, zb - 1.5, zb + 0.15, bevel=0.05, jitter=0.035, seed=1256)

# 2F. SOARING POINTED/CORBELLED TRANSVERSE VAULT RIBS & HIGH DARK CEILING (VANISHING INTO DARKNESS ABOVE!)
# Ribs arch from |X|=6.35, Y=5.90 up to high pointed apex Y=13.35 so they soar into subterranean gloom on phone & desktop!
for ri, pz in enumerate([-8.0, -4.1, -0.2]):
    if ri == 2:
        add_pointed_arch_rib(bm_stone, pz, half_span=6.35, y_spring=5.90, y_apex=13.35,
                             thickness_z=0.92, rib_depth=0.95, side_only=-1, seed=1300 + ri)
        add_pointed_arch_rib(bm_stone, pz, half_span=6.35, y_spring=5.90, y_apex=13.35,
                             thickness_z=0.92, rib_depth=0.95, side_only=1, break_t=0.40, seed=1310 + ri)
    else:
        add_pointed_arch_rib(bm_stone, pz, half_span=6.35, y_spring=5.90, y_apex=13.35,
                             thickness_z=0.92, rib_depth=0.95, seed=1300 + ri)
# Front flanking arches stay high & open above camera on phones (partial side haunches only!)
add_pointed_arch_rib(bm_stone, 3.7, half_span=6.35, y_spring=5.90, y_apex=13.35,
                     thickness_z=0.88, rib_depth=0.92, side_only=-1, break_t=0.65, seed=1320)
add_pointed_arch_rib(bm_stone, 3.7, half_span=6.35, y_spring=5.90, y_apex=13.35,
                     thickness_z=0.88, rib_depth=0.92, side_only=1, break_t=0.52, seed=1322)

# Longitudinal ridge rib running along high dark vault apex (Y=13.2..14.0)
add_stone_block(bm_stone, -0.55, 0.55, 13.20, 14.05, -9.6, 5.6, bevel=0.04, jitter=0.02, seed=1340)

# Heavy enclosing dark stone ceiling vault slabs (Y=13.4..14.4) with ONE NARROW JAGGED CRACK high upper-left-rear!
# Crack opening strictly at X in [-3.15, -1.65], Z in [-3.10, -1.15] -> narrow diagonal cold shaft onto center of 7x8 floor!
add_stone_block(bm_stone, -10.8, -3.15, 13.35, 14.45, -10.0, 5.6, bevel=0.04, jitter=0.025, seed=1350)
add_stone_block(bm_stone, -1.65,  10.8, 13.35, 14.45, -10.0, 5.6, bevel=0.04, jitter=0.025, seed=1352)
add_stone_block(bm_stone, -3.35, -1.45, 13.35, 14.45, -10.0, -3.10, bevel=0.04, jitter=0.025, seed=1354)
add_stone_block(bm_stone, -3.35, -1.45, 13.35, 14.45, -1.15,  5.6, bevel=0.04, jitter=0.025, seed=1356)
# Jagged fractured rim stones lining the ceiling crack
crack_rim = [
    (-3.25, -2.90, 13.05, 13.90, -3.10, -2.10),
    (-3.30, -2.94, 13.12, 13.95, -2.15, -1.15),
    (-1.86, -1.52, 13.08, 13.90, -3.10, -2.00),
    (-1.80, -1.48, 13.15, 13.95, -2.05, -1.15),
]
for ci, (xa, xb, ya, yb, za, zb) in enumerate(crack_rim):
    add_stone_block(bm_stone, xa, xb, ya, yb, za, zb, bevel=0.04, jitter=0.045, seed=1360 + ci)

# Subtle dark masonry baffle wall FAR behind camera (Z=+15.8..16.8, Y=-1..15) so zero outside sky leaks into Cycles!
add_stone_block(bm_stone, -14.0, 14.0, -1.2, 15.2, 15.8, 16.8, bevel=0.0, jitter=0.0, seed=1390)
# High upper vault roof slab extending cleanly behind camera (Y=13.6..14.4, Z=+5.5..+16.2) -> completely sealed underground!
add_stone_block(bm_stone, -14.0, 14.0, 13.6, 14.4, 5.5, 16.2, bevel=0.0, jitter=0.0, seed=1392)
# Extend rear/side upper walls cleanly up to meet the raised Y=13.6 ceiling with zero seams!
add_stone_block(bm_stone, -11.4, 11.4, 12.2, 14.2, -9.85, -7.85, bevel=0.0, jitter=0.0, seed=1393)
for sgn in (-1, 1):
    xa, xb = (6.5, 11.4) if sgn > 0 else (-11.4, -6.5)
    add_stone_block(bm_stone, xa, xb, 12.2, 14.2, -9.8, 8.0, bevel=0.0, jitter=0.0, seed=1394 + sgn)
    xa2, xb2 = (9.5, 14.0) if sgn > 0 else (-14.0, -9.5)
    add_stone_block(bm_stone, xa2, xb2, -1.2, 14.4, 7.2, 16.2, bevel=0.0, jitter=0.0, seed=1395 + sgn)

# 2G. FALLEN MASONRY BLOCKS & BROKEN ARCH VOUSSOIRS IN THE COLLAPSED CORNER + CHANNEL RUBBLE!
rng_f = random.Random(1404)
fallen_monoliths = [
    # Huge tumbled vault rib blocks & pier slabs spilled out of the right collapsed corner (X=4.6..8.6, Z=-2.4..+3.0)
    (6.45, 0.65, -0.55, 1.35, 0.72, 1.05, 0.22, -0.35, 0.42),
    (5.55, 0.12,  0.35, 1.10, 0.58, 0.92, -0.18, 0.28, -0.55),
    (7.35, 1.15,  0.95, 1.45, 0.80, 1.15, 0.30, -0.22, 0.18),
    (4.95, -0.10, -1.35, 0.95, 0.52, 0.78, 0.14, 0.20, 0.80),
    (6.05, 0.32,  1.85, 1.15, 0.62, 0.88, -0.25, -0.18, 0.62),
    (7.85, 1.55, -1.45, 1.30, 0.75, 1.10, 0.18, 0.35, -0.30),
    (5.15, -0.14,  2.55, 0.82, 0.46, 0.74, -0.12, 0.26, 0.25),
    # A few half-submerged fallen blocks resting quietly in the left dark channel
    (-5.15, -0.18, -3.20, 0.85, 0.42, 0.65, 0.08, -0.14, 0.35),
    (-5.45, -0.15,  1.45, 0.78, 0.38, 0.62, -0.10, 0.12, -0.45),
    (-4.85, -0.22,  4.40, 0.72, 0.36, 0.58, 0.06, 0.10, 0.72),
]
for fi, (cx, cy, cz, sx, sy, sz, rx, ry, rz) in enumerate(fallen_monoliths):
    bmt_m = bmesh.new()
    res = bmesh.ops.create_cube(bmt_m, size=1.0)
    vs = res['verts']
    rot = mathutils.Euler((rx, ry, rz), 'XYZ').to_matrix()
    for v in vs:
        p = rot @ mathutils.Vector((v.co.x * sx, -v.co.y * sz, v.co.z * sy))
        v.co = g2b(cx + p.x, cy + p.z, cz + p.y)
    es = list({e for v in vs for e in v.link_edges})
    bmesh.ops.bevel(bmt_m, geom=es, offset=0.045, segments=1, affect='EDGES', clamp_overlap=True)
    for v in bmt_m.verts:
        gx, gy, gz = b2g(v.co)
        v.co = g2b(gx + rng_f.uniform(-0.025, 0.025), gy + rng_f.uniform(-0.02, 0.02), gz + rng_f.uniform(-0.025, 0.025))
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

# Normals are already 100% strictly outward on every block & rib (never run global recalc on touching blocks!)
for f in bm_stone.faces:
    f.smooth = False
me_stone = bpy.data.meshes.new('treasury__vault-stone')
bm_stone.to_mesh(me_stone)
bm_stone.free()
me_stone.materials.append(mat_stone)
stone_obj = bpy.data.objects.new('treasury__vault-stone', me_stone)
bpy.context.collection.objects.link(stone_obj)


# ==============================================================================
# STEP 3: ROUGH SUBTERRANEAN BEDROCK (COLLAPSED CORNER + BROKEN MASONRY PATCHES!)
# ==============================================================================
print('Step 3: Sculpting rough subterranean bedrock in the collapsed corner and fallen wall patches...')
bm_rock = bmesh.new()

# Massive stratified bedrock eruption filling the collapsed right corner (X=+6.4..+12.2, Z=-3.5..+4.2, Y=-0.5..+11.5)
bedrock_masses = [
    # Main collapsed-corner bedrock cliff & overhanging fractured rock roof
    (9.40, 3.60, -0.30, 2.85, 3.90, 3.55, 3, 21),
    (8.60, 6.80,  0.40, 2.65, 3.20, 3.30, 3, 29),
    (9.60, 2.20,  2.35, 2.40, 2.95, 2.65, 3, 37),
    (7.90, 1.35,  0.20, 1.95, 1.85, 2.25, 3, 43),
    (8.30, 4.90, -1.95, 2.15, 2.80, 2.15, 3, 51),
    (9.20, 9.50,  0.10, 3.10, 2.80, 3.80, 3, 59),
    # Rough living bedrock peeking out where masonry has flaked away on the upper left wall & high rear vault
    (-8.85, 5.80, -5.80, 1.55, 2.25, 2.10, 3, 67),
    (-8.95, 4.40,  1.65, 1.35, 1.90, 1.75, 2, 73),
    (-4.80, 8.85, -8.35, 2.15, 1.85, 1.25, 2, 79),
    ( 4.65, 8.65, -8.35, 2.25, 1.95, 1.35, 2, 83),
    # Fractured bedrock jutting cleanly around the raised ceiling fissure
    (-3.60, 13.35, -2.10, 1.25, 0.80, 1.75, 2, 91),
    (-1.05, 13.30, -2.00, 1.20, 0.78, 1.65, 2, 97),
]
for cx, cy, cz, rx, ry, rz, sub, sd in bedrock_masses:
    add_rough_bedrock_mass(bm_rock, cx, cy, cz, rx, ry, rz, subdiv=sub, seed=sd, flat_bottom_y=-0.70)

# Angular fallen rock chunks & shattered masonry rubble spilling down from the collapsed corner
rng_rb = random.Random(2026)
for i in range(68):
    t = rng_rb.random()
    gx = 4.35 + (1.0 - t * 0.62) * rng_rb.uniform(0.0, 3.8)
    gz = -2.45 + rng_rb.uniform(0.0, 6.0)
    slope_y = -0.25 + max(0.0, (gx - 4.4) * 0.36) * math.exp(-((gz - 0.3) / 3.2) ** 2)
    rad = rng_rb.uniform(0.14, 0.42)
    add_rough_bedrock_mass(bm_rock, gx, slope_y + rad * 0.35, gz,
                           rad * rng_rb.uniform(0.8, 1.5), rad * rng_rb.uniform(0.55, 1.05),
                           rad * rng_rb.uniform(0.8, 1.4), subdiv=1, seed=300 + i)

# Normals are already strictly outward on every bedrock cliff & rubble piece (no global recalc!)
for f in bm_rock.faces:
    f.smooth = False
me_rock = bpy.data.meshes.new('treasury__bedrock')
bm_rock.to_mesh(me_rock)
bm_rock.free()
me_rock.materials.append(mat_bedrock)
rock_obj = bpy.data.objects.new('treasury__bedrock', me_rock)
bpy.context.collection.objects.link(rock_obj)


# ==============================================================================
# STEP 4: FLOOD SILT BANKS (COLLAPSED CORNER + CRACKED ALCOVE SILT TONGUES)
# ==============================================================================
print('Step 4: Sculpting flood silt banks slumping out of the collapsed corner and cracked alcoves...')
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
                profile = (tx ** 1.45) * (math.sin(tz * math.pi) ** 0.55)
            elif peak_side == 'x0':
                profile = ((1.0 - tx) ** 1.45) * (math.sin(tz * math.pi) ** 0.55)
            else:
                d = math.hypot((tx - 0.62) * 1.4, (tz - 0.5) * 1.6)
                profile = max(0.0, 1.0 - d) ** 1.4
            n = 0.08 * hnoise(gx * 0.9, 0.0, gz * 0.9, seed=seed)
            gy = y_base + (y_peak - y_base) * profile + n * (0.3 + 0.7 * profile)
            # Keep perimeter cleanly submerged below water (Y=-0.48) so edges never clip awkwardly
            if ix == 0 or ix == nx or iz == 0 or iz == nz:
                gy = min(gy, y_base)
            row.append(bm.verts.new(g2b(gx, gy, gz)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            f = bm.faces.new((grid[iz][ix], grid[iz + 1][ix], grid[iz + 1][ix + 1], grid[iz][ix + 1]))
            f.smooth = True


# Main slumped flood-silt & mud debris cone pouring out of the collapsed right corner into the right channel!
add_silt_bank(bm_silt, 4.10, 9.20, -2.80, 3.90, y_peak=1.45, y_base=-0.52, peak_side='x1', nx=18, nz=20, seed=11)
# Silt tongues oozing out of all intact cracked-open side alcoves (treasure half-sunk right in these banks!)
add_silt_bank(bm_silt, -9.20, -5.20, -7.20, -4.40, y_peak=0.46, y_base=-0.50, peak_side='x0', nx=10, nz=10, seed=21)
add_silt_bank(bm_silt, -9.20, -4.95, -3.60, -0.55, y_peak=0.52, y_base=-0.50, peak_side='x0', nx=10, nz=10, seed=31)
add_silt_bank(bm_silt, -9.20, -5.05,  0.30,  3.40, y_peak=0.44, y_base=-0.50, peak_side='x0', nx=10, nz=10, seed=41)
add_silt_bank(bm_silt,  5.20,  9.20, -7.20, -4.40, y_peak=0.48, y_base=-0.50, peak_side='x1', nx=10, nz=10, seed=51)
# Subtle damp silt drifts tucked in the rear-flank water corners beside the steps
add_silt_bank(bm_silt, -6.50, -3.20, -8.30, -6.40, y_peak=0.22, y_base=-0.50, peak_side='x0', nx=8, nz=8, seed=61)
add_silt_bank(bm_silt,  3.20,  6.50, -8.30, -6.40, y_peak=0.24, y_base=-0.50, peak_side='x1', nx=8, nz=8, seed=71)

bmesh.ops.recalc_face_normals(bm_silt, faces=bm_silt.faces)
bad_st = [f for f in bm_silt.faces if b2g(f.normal)[1] < 0]
if bad_st:
    bmesh.ops.reverse_faces(bm_silt, faces=bad_st)
for f in bm_silt.faces:
    f.smooth = True
me_silt = bpy.data.meshes.new('treasury__silt')
bm_silt.to_mesh(me_silt)
bm_silt.free()
me_silt.materials.append(mat_silt)
silt_obj = bpy.data.objects.new('treasury__silt', me_silt)
bpy.context.collection.objects.link(silt_obj)


# ==============================================================================
# STEP 5: HALF-SUNK TREASURE PILES IN THE CRACKED ALCOVES (NO NEAT CHEST ROWS!)
# ==============================================================================
print('Step 5: Sculpting irregular half-sunk royal treasure piles (broken jars, bowls, ingots, cylinder seals, plaques)...')
bm_tr = bmesh.new()


def add_lathe_vessel(bm, cx, cy, cz, profile_ry, segs=12, rot_euler=(0, 0, 0), broken_top=False, seed=1):
    """Build a Mesopotamian amphora/jar/bowl/chalice from (radius, y) profile points, tilted & optionally broken."""
    rr = random.Random(seed)
    rot = mathutils.Euler(rot_euler, 'XYZ').to_matrix()
    rings = []
    for ri, (rad, py) in enumerate(profile_ry):
        ring = []
        for si in range(segs):
            a = 2.0 * math.pi * si / segs
            # Broken jagged rim on shattered jars!
            dy = -rr.uniform(0.0, 0.14) if (broken_top and ri >= len(profile_ry) - 2 and si % 3 != 0) else 0.0
            local = mathutils.Vector((math.cos(a) * rad, math.sin(a) * rad, py + dy))
            p = rot @ local
            ring.append(bm.verts.new(g2b(cx + p.x, cy + p.z, cz + p.y)))
        rings.append(ring)
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for si in range(segs):
            s1 = (si + 1) % segs
            f = bm.faces.new((r0[si], r0[s1], r1[s1], r1[si]))
            f.smooth = True
    # Close base & gently cap top slightly recessed (zero pitch-black inside-out single-sided hollow artifacts!)
    try:
        bm.faces.new(list(reversed(rings[0])))
    except ValueError:
        pass
    try:
        bm.faces.new(rings[-1])
    except ValueError:
        pass


def add_ingot_or_seal(bm, cx, cy, cz, kind='ingot', scale=1.0, rot_euler=(0, 0, 0)):
    rot = mathutils.Euler(rot_euler, 'XYZ').to_matrix()
    if kind == 'ingot':
        res = bmesh.ops.create_cube(bm, size=1.0)
        for v in res['verts']:
            # Trapezoidal Mesopotamian bronze/gold talent bar
            top_taper = 0.78 if v.co.z > 0 else 1.0
            p = rot @ mathutils.Vector((v.co.x * 0.32 * scale * top_taper,
                                        v.co.y * 0.15 * scale * top_taper,
                                        v.co.z * 0.09 * scale))
            v.co = g2b(cx + p.x, cy + p.z, cz + p.y)
    elif kind == 'seal':
        # Grooved cylinder seal drum
        res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=10,
                                    radius1=0.07 * scale, radius2=0.07 * scale, depth=0.22 * scale)
        for v in res['verts']:
            p = rot @ mathutils.Vector((v.co.x, v.co.y, v.co.z))
            v.co = g2b(cx + p.x, cy + p.z, cz + p.y)
    elif kind == 'plaque':
        # Tilted broken votive lapis/bronze tablet plaque
        res = bmesh.ops.create_cube(bm, size=1.0)
        for v in res['verts']:
            p = rot @ mathutils.Vector((v.co.x * 0.34 * scale, v.co.y * 0.06 * scale, v.co.z * 0.44 * scale))
            v.co = g2b(cx + p.x, cy + p.z, cz + p.y)


JAR_PROF = [(0.11, 0.0), (0.24, 0.16), (0.28, 0.38), (0.22, 0.56), (0.12, 0.68), (0.15, 0.76)]
BOWL_PROF = [(0.14, 0.0), (0.26, 0.08), (0.31, 0.18), (0.28, 0.21)]
URN_PROF = [(0.14, 0.0), (0.32, 0.22), (0.35, 0.48), (0.25, 0.70), (0.16, 0.84), (0.20, 0.92)]

# Irregular half-sunk treasure clusters spilling from BOTH side alcoves & the collapsed corner silt (clean clearance from slabs!)
rng_t = random.Random(555)
treasure_clusters = [
    (-7.10, 0.16, -6.05, 1.02),
    (-6.95, 0.20, -2.35, 1.12),
    (-7.00, 0.16,  1.55, 1.08),
    ( 6.95, 0.18, -5.85, 1.10),
    ( 5.85, 0.26,  2.20, 1.08),
    (-3.45, 0.02, -6.55, 0.72),
    ( 3.45, 0.02, -6.55, 0.72),
]
for ci, (cx, cy, cz, sc) in enumerate(treasure_clusters):
    # 2-3 broken/tilted jars & urns half buried in the silt
    for ji in range(3):
        ox = rng_t.uniform(-0.75, 0.75) * sc
        oz = rng_t.uniform(-0.85, 0.85) * sc
        oy = rng_t.uniform(-0.18, 0.14)
        prof = [(r * sc * rng_t.uniform(0.75, 1.15), h * sc * rng_t.uniform(0.75, 1.15))
                for r, h in (URN_PROF if ji == 0 else JAR_PROF)]
        add_lathe_vessel(bm_tr, cx + ox, cy + oy, cz + oz, prof, segs=12,
                         rot_euler=(rng_t.uniform(-0.95, 0.95), rng_t.uniform(-0.85, 0.85), rng_t.uniform(0, 6.28)),
                         broken_top=(ji > 0), seed=600 + ci * 20 + ji)
    # 2 tarnished bronze platters / offering bowls
    for bi in range(2):
        ox = rng_t.uniform(-0.65, 0.65) * sc
        oz = rng_t.uniform(-0.75, 0.75) * sc
        prof = [(r * sc * rng_t.uniform(0.8, 1.2), h * sc) for r, h in BOWL_PROF]
        add_lathe_vessel(bm_tr, cx + ox, cy + rng_t.uniform(-0.08, 0.18), cz + oz, prof, segs=12,
                         rot_euler=(rng_t.uniform(-0.6, 0.6), rng_t.uniform(-0.6, 0.6), rng_t.uniform(0, 6.28)),
                         seed=700 + ci * 20 + bi)
    # Tumbled dull gold/bronze ingots, cylinder seals & broken votive plaques
    for ki in range(6):
        kind = ('ingot', 'ingot', 'seal', 'seal', 'plaque', 'ingot')[ki]
        ox = rng_t.uniform(-0.85, 0.85) * sc
        oz = rng_t.uniform(-0.95, 0.95) * sc
        add_ingot_or_seal(bm_tr, cx + ox, cy + rng_t.uniform(-0.05, 0.22), cz + oz,
                          kind=kind, scale=sc * rng_t.uniform(0.85, 1.25),
                          rot_euler=(rng_t.uniform(-0.5, 0.5), rng_t.uniform(-0.5, 0.5), rng_t.uniform(0, 6.28)))

bmesh.ops.recalc_face_normals(bm_tr, faces=bm_tr.faces)
me_tr = bpy.data.meshes.new('treasury__treasure')
bm_tr.to_mesh(me_tr)
bm_tr.free()
me_tr.materials.append(mat_treasure)
tr_obj = bpy.data.objects.new('treasury__treasure', me_tr)
bpy.context.collection.objects.link(tr_obj)


# ==============================================================================
# STEP 6: SIX SMALL OIL LAMPS (BOWLS + TINY WARM FLAMES) & BLACK FLOOD WATER
# ==============================================================================
print('Step 6: Placing 6 small oil lamps and shallow black floodwater channels...')
# Exact coordinates shared with buried-treasury.js for analytic water reflections!
OIL_LAMPS = [
    (-2.65, 0.56, -4.55),  # 0: Left foot of Tablet steps (beside black water)
    ( 2.65, 0.56, -4.55),  # 1: Right foot of Tablet steps (beside black water)
    (-5.88, 1.88, -3.95),  # 2: Left mid pier ledge (illuminates left alcoves & water)
    (-5.88, 1.62,  3.55),  # 3: Left front pier ledge (illuminates front-left alcove & water)
    ( 5.88, 1.88, -4.05),  # 4: Right rear pier ledge (illuminates right-rear intact alcove & water)
    ( 5.55, 0.92,  3.35),  # 5: Right front broken pier/ledge beside collapsed corner & water
]

bm_lamp = bmesh.new()
bm_flame = bmesh.new()

LAMP_BOWL = [(0.06, 0.0), (0.14, 0.04), (0.17, 0.11), (0.13, 0.14), (0.09, 0.10)]
for li, (lx, ly, lz) in enumerate(OIL_LAMPS):
    # Stone/bronze wall bracket if perched high on a pier (ly > 1.0)
    if ly > 1.0:
        sgn_x = -1 if lx < 0 else 1
        add_stone_block(bm_lamp, min(lx - sgn_x * 0.18, sgn_x * 6.32), max(lx - sgn_x * 0.18, sgn_x * 6.32),
                        ly - 0.22, ly - 0.08, lz - 0.22, lz + 0.22, bevel=0.02, jitter=0.005, seed=810 + li)
    # Small ancient Mesopotamian saucer oil lamp bowl
    add_lathe_vessel(bm_lamp, lx, ly - 0.10, lz, LAMP_BOWL, segs=12, seed=820 + li)
    # Sculpted tiny teardrop flame tongue (warm amber)
    res_fl = bmesh.ops.create_icosphere(bm_flame, subdivisions=2, radius=1.0)
    for v in res_fl['verts']:
        ux, uy, uz = v.co.x, v.co.z, -v.co.y
        taper = max(0.12, 1.0 - max(0.0, uy) * 0.82)
        fx = lx + ux * 0.048 * taper
        fy = ly + 0.06 + uy * 0.105
        fz = lz + uz * 0.048 * taper
        v.co = g2b(fx, fy, fz)

bmesh.ops.recalc_face_normals(bm_lamp, faces=bm_lamp.faces)
me_lamp = bpy.data.meshes.new('treasury__oil-lamps')
bm_lamp.to_mesh(me_lamp)
bm_lamp.free()
me_lamp.materials.append(mat_lamps)
lamp_obj = bpy.data.objects.new('treasury__oil-lamps', me_lamp)
bpy.context.collection.objects.link(lamp_obj)

bmesh.ops.recalc_face_normals(bm_flame, faces=bm_flame.faces)
for f in bm_flame.faces:
    f.smooth = True
me_flame = bpy.data.meshes.new('treasury__flame')
bm_flame.to_mesh(me_flame)
bm_flame.free()
me_flame.materials.append(mat_flame)
flame_obj = bpy.data.objects.new('treasury__flame', me_flame)
bpy.context.collection.objects.link(flame_obj)

# Shallow black water sheet covering all channels around the board & foreground threshold (Y=-0.22)
bm_wat = bmesh.new()
wx_pts = [x for x in np.linspace(-9.2, 9.2, 34)]
wz_pts = [z for z in np.linspace(-8.4, 15.2, 42)]
w_rows = []
for gz in wz_pts:
    row = []
    for gx in wx_pts:
        row.append(bm_wat.verts.new(g2b(float(gx), -0.22, float(gz))))
    w_rows.append(row)
for iz in range(len(wz_pts) - 1):
    for ix in range(len(wx_pts) - 1):
        # Skip quads strictly inside the solid elevated 7x8 court & steps core so water never pokes under floor seams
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
wat_obj = bpy.data.objects.new('water__water', me_wat)
bpy.context.collection.objects.link(wat_obj)


# ==============================================================================
# STEP 7: VOLUMETRIC COLD LIGHT SHAFT, FLOATING DUST MOTES & THIN WATER DRIPS
# ==============================================================================
print('Step 7: Building translucent cold light shaft, dust motes & thin wet drips (excluded from Cycles shadows)...')
# Diagonal shaft axis: from narrow upper-left-rear ceiling crack (-2.40, 13.40, -2.10) down onto middle of 7x8 board (0.15, 0.02, 0.25)!
SHAFT_TOP = mathutils.Vector((-2.40, 13.40, -2.10))
SHAFT_BOT = mathutils.Vector(( 0.15,  0.02,  0.25))
shaft_vec = SHAFT_BOT - SHAFT_TOP
shaft_dir = shaft_vec.normalized()
up_ref = mathutils.Vector((0.0, 0.0, 1.0))
s_right = shaft_dir.cross(up_ref).normalized()
s_fwd = s_right.cross(shaft_dir).normalized()

bm_shaft = bmesh.new()
uv_sh = bm_shaft.loops.layers.uv.verify()
# 3 nested gossamer cones (inner crisp beam, mid shaft, soft outer haze) descending from ceiling crack onto middle of 7x8 board!
for cone_i, (r_top_x, r_top_z, r_bot_x, r_bot_z) in enumerate([
    (0.42, 0.56, 1.45, 1.85),
    (0.68, 0.88, 2.25, 2.75),
    (0.98, 1.25, 3.05, 3.55),
]):
    segs = 24
    rings = 10
    grid_s = []
    for ri in range(rings + 1):
        t = ri / float(rings)  # 0 at top crack, 1 at board floor
        c = SHAFT_TOP.lerp(SHAFT_BOT, t)
        rx = r_top_x + (r_bot_x - r_top_x) * t
        rz = r_top_z + (r_bot_z - r_top_z) * t
        ring = []
        for si in range(segs):
            a = 2.0 * math.pi * si / segs
            p = c + s_right * (math.cos(a) * rx) + s_fwd * (math.sin(a) * rz)
            ring.append(bm_shaft.verts.new(g2b(p.x, p.y, p.z)))
        grid_s.append((ring, t))
    for ri in range(rings):
        r0, t0 = grid_s[ri]
        r1, t1 = grid_s[ri + 1]
        for si in range(segs):
            s1 = (si + 1) % segs
            f = bm_shaft.faces.new((r0[si], r0[s1], r1[s1], r1[si]))
            f.smooth = True
            # Store cone layer index in U (0.15, 0.50, 0.85) and vertical t in V (0=top..1=floor)
            u_layer = 0.15 + cone_i * 0.35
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

# Suspended floating dust motes strictly inside the cold light shaft (soft circular particles via UV!)
bm_motes = bmesh.new()
uv_mt = bm_motes.loops.layers.uv.verify()
rng_m = random.Random(777)
for mi in range(260):
    t = rng_m.uniform(0.08, 0.94)
    c = SHAFT_TOP.lerp(SHAFT_BOT, t)
    rad = math.sqrt(rng_m.random())
    ang = rng_m.uniform(0, 6.283)
    rx = (0.48 + 1.80 * t) * rad
    rz = (0.64 + 2.15 * t) * rad
    p = c + s_right * (math.cos(ang) * rx) + s_fwd * (math.sin(ang) * rz)
    sz = rng_m.uniform(0.016, 0.034)
    # Quad facing camera (+Z/+Y slightly tilted) with standard 0..1 corner UVs for circular radial soft falloff!
    v0 = bm_motes.verts.new(g2b(p.x - sz, p.y - sz * 0.85, p.z + sz * 0.5))
    v1 = bm_motes.verts.new(g2b(p.x + sz, p.y - sz * 0.85, p.z + sz * 0.5))
    v2 = bm_motes.verts.new(g2b(p.x + sz, p.y + sz * 0.85, p.z - sz * 0.5))
    v3 = bm_motes.verts.new(g2b(p.x - sz, p.y + sz * 0.85, p.z - sz * 0.5))
    f = bm_motes.faces.new((v0, v1, v2, v3))
    for lp, corner_uv in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        lp[uv_mt].uv = corner_uv
me_motes = bpy.data.meshes.new('treasury__dust-motes')
bm_motes.to_mesh(me_motes)
bm_motes.free()
me_motes.materials.append(mat_motes)
motes_obj = bpy.data.objects.new('treasury__dust-motes', me_motes)
bpy.context.collection.objects.link(motes_obj)
motes_obj.hide_render = True

# A few thin subtle vertical water-drip threads hanging beneath broken wet arch/bedrock lips
bm_drips = bmesh.new()
drip_locs = [
    (5.65, 5.4, -1.65, 2.6),
    (6.25, 4.8,  1.15, 2.1),
    (4.95, 5.1, -3.40, 1.8),
    (-5.75, 5.3, -2.50, 2.2),
    (-5.85, 5.2,  1.20, 1.9),
    (-3.20, 6.1, -7.35, 1.7),
    ( 3.25, 6.0, -7.35, 1.9),
]
for dx, dy_top, dz, dlen in drip_locs:
    res_d = bmesh.ops.create_cone(bm_drips, cap_ends=True, cap_tris=False, segments=6,
                                  radius1=0.008, radius2=0.022, depth=dlen)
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
# STEP 8: CLEAN NON-OVERLAPPING 2048x2048 LIGHTMAP/AO UV ATLAS (UVMap_Light)
# ==============================================================================
print('Step 8: Packing non-overlapping 2048x2048 UVMap_Light (TEXCOORD_1) for Cycles lightmap & AO...')

ATLAS_LAYOUT = {
    'court__ritual-stone':   (0.005, 0.005, 0.340, 0.360),  # Hero 7x8 floor (planar top-only!)
    'treasury__vault-stone': (0.350, 0.005, 0.995, 0.660),  # Massive vaulted stone chamber, piers, arches, recess
    'treasury__bedrock':     (0.005, 0.370, 0.340, 0.720),  # Collapsed corner bedrock & rubble
    'treasury__silt':        (0.005, 0.730, 0.340, 0.995),  # Flood silt banks
    'treasury__treasure':    (0.350, 0.670, 0.830, 0.995),  # Half-sunk royal treasure piles
    'treasury__oil-lamps':   (0.840, 0.670, 0.995, 0.995),  # 6 oil lamp bowls & brackets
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
    # Ensure UV0 exists (planar world UVs ready for future Stage 2 texture pass!)
    uv0_l = bm.loops.layers.uv[0] if bm.loops.layers.uv else bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        gnx, gny, gnz = b2g(f.normal)
        if abs(gny) > 0.72:
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv0_l].uv = (gx * 0.35, gz * 0.35)
        else:
            hl = math.hypot(gnx, gnz) or 1.0
            tx, tz = -gnz / hl, gnx / hl
            for lp in f.loops:
                gx, gy, gz = b2g(lp.vert.co)
                lp[uv0_l].uv = ((gx * tx + gz * tz) * 0.35, gy * 0.35)

    f_dir = {}
    for f in bm.faces:
        fn = f.normal
        f_dir[f.index] = max(range(6), key=lambda di: fn.dot(_PROJ_DIRS[di][0]))
    # Collapse narrow bevel strips & tiny corner triangles onto their largest neighbor's cardinal axis
    # -> cuts 9,074 fragmented charts down to ~900 big crisp charts (4x sharper shadows!)
    for f in bm.faces:
        if f.calc_area() < 0.09:
            best_n = None
            best_a = 0.0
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
        # Give slightly lower atlas weight to unseen far-behind-camera sealing baffle faces (Z > 12)
        c_gz = sum(b2g(cf.calc_center_median())[2] for cf in c_faces) / len(c_faces)
        c_gy = sum(b2g(cf.calc_center_median())[1] for cf in c_faces) / len(c_faces)
        sc = 0.25 if (c_gz > 10.5 or c_gy > 11.8) else 1.0

        raw_uvs = []
        mn_u = mn_v = 1e9
        mx_u = mx_v = -1e9
        for cf in c_faces:
            fuv = []
            for lp in cf.loops:
                pu = lp.vert.co.dot(tx) * sc
                pv = lp.vert.co.dot(ty) * sc
                mn_u = min(mn_u, pu); mx_u = max(mx_u, pu)
                mn_v = min(mn_v, pv); mx_v = max(mx_v, pv)
                fuv.append((pu, pv))
            raw_uvs.append((cf.index, fuv))
        cw = max(1e-4, mx_u - mn_u)
        ch = max(1e-4, mx_v - mn_v)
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
    iu0, iu1 = u0 + inset, u1 - inset
    iv0, iv1 = v0 + inset, v1 - inset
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
        # Map ONLY top upward-facing 7x8 floor surfaces to the hero UV1 box (zero underside overwrite!)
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
        print(f'  Packed UVMap_Light for {oname:24s} -> [{u0:.3f}..{u1:.3f}] x [{v0:.3f}..{v1:.3f}] (planar top-only)', flush=True)
    else:
        n_ch = pack_lightmap_charts(me, u0, v0, u1, v1)
        print(f'  Packed UVMap_Light for {oname:24s} -> [{u0:.3f}..{u1:.3f}] x [{v0:.3f}..{v1:.3f}] ({n_ch} charts)', flush=True)


# ==============================================================================
# STEP 9: CYCLES METAL GPU 256-SAMPLE BAKE — STRICTLY THREE LIGHT SOURCES ONLY!
# ==============================================================================
LM_SCALE = 1.6  # HDR scale range tuned for interior subterranean dynamic range (matches buried-treasury.js!)

print(f'Step 9: Setting up Cycles Metal GPU ({BAKE_SAMPLES} samples) with THREE light sources only...')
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
scene.cycles.adaptive_threshold = 0.009
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
scene.cycles.max_bounces = 3
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 1
scene.cycles.transmission_bounces = 0
scene.cycles.transparent_max_bounces = 4
scene.cycles.sample_clamp_indirect = 2.5

# Hide water, flames, dust shaft, motes, drips from blocking light rays during Cycles bake
for hn in ('water__water', 'treasury__flame', 'treasury__dust-shaft', 'treasury__dust-motes', 'treasury__drips'):
    ho = bpy.data.objects.get(hn)
    if ho:
        ho.hide_render = True

# World background: near-zero deep subterranean cold blue-slate gloom (chamber is fully sealed!)
world = scene.world or bpy.data.worlds.new('VaultWorld')
scene.world = world
world.use_nodes = True
wnt = world.node_tree
wnt.nodes.clear()
w_out = wnt.nodes.new('ShaderNodeOutputWorld')
w_bg = wnt.nodes.new('ShaderNodeBackground')
w_bg.inputs['Color'].default_value = (0.09, 0.16, 0.28, 1.0)
w_bg.inputs['Strength'].default_value = 0.06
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


# SOURCE 1: ONE NARROW SHAFT OF COLD PALE LIGHT FALLING DIAGONALLY THROUGH THE HIGH CEILING CRACK ONTO THE BOARD!
# Crisp bright pale-cold shaft illuminating the 7x8 floor as UNMISTAKABLY the brightest large surface in the tomb!
add_aimed_light(
    'CrackShaft_Key', 'SPOT',
    pos_gltf=(-2.75, 14.95, -2.42),
    target_gltf=(0.15, 0.0, 0.25),
    color=(0.66, 0.85, 1.00),     # Cold pale blue-white light
    energy=54000.0,
    spot_size=math.radians(28.0),
    spot_blend=0.62,
    shadow_soft_size=0.40,
)
# Low, hushed cold blue-slate indirect scatter entering strictly through the SAME crack:
# gives the piers, carved rear walls & collapsed bedrock a moody cold blue-grey twilight (carving just legible,
# NEVER plain flat black!) while upper vault ribs fade naturally into deep subterranean darkness above!
add_aimed_light(
    'CrackShaft_SkyScatter', 'SPOT',
    pos_gltf=(-2.25, 12.60, -2.05),
    target_gltf=(0.0, -0.8, -1.8),
    color=(0.24, 0.50, 0.96),     # Deep cold subterranean blue-grey
    energy=1350.0,
    spot_size=math.radians(102.0),
    spot_blend=0.88,
    shadow_soft_size=1.30,
)

# SOURCE 2: THE TABLET OF DESTINIES' WARM AMBER GLOW (CONTAINED INSIDE ITS DARK REAR RECESS + TOP OF WORN STEPS!)
# Tight directional amber spill so the dark recess glows sacred warm gold while flanking walls stay cold blue-grey!
add_aimed_light(
    'Tablet_AmberArea', 'AREA',
    pos_gltf=(0.0, 2.74, -8.12),
    target_gltf=(0.0, 1.55, -4.5),
    color=(1.00, 0.44, 0.05),     # Deep molten amber-gold
    energy=210.0,
    shape='RECTANGLE',
    size=0.95,
    size_y=1.35,
    spread=math.radians(92.0),
)
# Intimate warm local glow strictly inside the dark 3-tier recess immediately around & behind the Tablet!
add_aimed_light(
    'Tablet_RecessGlow', 'POINT',
    pos_gltf=(0.0, 2.75, -8.55),
    target_gltf=None,
    color=(1.00, 0.40, 0.04),
    energy=85.0,
    shadow_soft_size=0.35,
)

# SOURCE 3: SIX SMALL OIL LAMPS (SMALL INTIMATE WARM AMBER HALOS — NEVER FLOODING THE UPPER VAULT!)
for li, (lx, ly, lz) in enumerate(OIL_LAMPS):
    e_lamp = 28.0 if li < 2 else 48.0
    add_aimed_light(
        f'OilLamp_{li}', 'POINT',
        pos_gltf=(lx, ly + 0.14, lz),
        target_gltf=None,
        color=(1.00, 0.42, 0.04),
        energy=e_lamp,
        shadow_soft_size=0.10,
    )

# Join temporary copies of all 6 baked meshes into ONE unified __bake_proxy for fast single-pass Metal GPU baking!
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

# Hide original baked meshes during bake so proxy doesn't self-occlude against originals!
for bn in baked_names:
    bpy.data.objects[bn].hide_render = True

# 9A. BAKE 2048x2048 CYCLES COLORED DIFFUSE LIGHTMAP (DIRECT + INDIRECT, NO ALBEDO COLOR)
import time
t0 = time.time()
print(f'  Baking 2048x2048 Cycles colored Lightmap ({BAKE_SAMPLES} samples, 3 sources)...', flush=True)
lm_img = bpy.data.images.new('__bake_lm', width=2048, height=2048, alpha=False, float_buffer=True)
lm_img.colorspace_settings.name = 'Linear Rec.709'

# Attach bake target image node to every material on proxy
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

# Read linear HDR pixels, encode with LM_SCALE & sRGB transfer, save cleanly as Non-Color PNG (no double gamma!)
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

# 9B. BAKE 2048x2048 CYCLES CONTACT AO (ShaderNodeAmbientOcclusion -> EMIT)
t1 = time.time()
print(f'  Baking 2048x2048 Cycles Contact AO ({BAKE_SAMPLES} samples)...', flush=True)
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
ao_l = np.clip(ao_px[:, :, 0], 0.0, 1.0)
# Subtle artistic contrast lift so deep crevices read crisp without turning broad walls black
ao_l = np.clip(ao_l ** 0.92, 0.0, 1.0)
print(f'  AO stats: min={ao_l.min():.3f} p10={np.percentile(ao_l, 10):.3f} p50={np.median(ao_l):.3f} max={ao_l.max():.3f}', flush=True)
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

# Clean up temporary bake proxy, bake nodes, and Cycles lights (ZERO embedded lights in GLB!)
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

# Restore render visibility on all real scene meshes
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.hide_render = False
        if o.data.uv_layers:
            o.data.uv_layers[0].active_render = True
            o.data.uv_layers.active = o.data.uv_layers[0]

final_meshes = sorted(o.name for o in bpy.data.objects if o.type == 'MESH')
print(f'Final mesh count: {len(final_meshes)} -> {final_meshes}')

# Save rebuilt scene & export raw GLB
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
