#!/usr/bin/env python3
"""
Procedural Mesopotamian relief/brick texture synthesis AND quantized WebP GLB packing
for Saga arenas III-V (Buried Treasury, Sun Court, Ishtar Gate).

Usage:
  # 1. Generate high-res procedural PBR maps & heightfields (consumed by Blender build scripts + packer):
  python3 blender/saga-arenas/pack-arenas.py gen-art <art_dir> [--preview]

  # 2. Pack intermediate Blender GLB into final quantized WebP GLB (<= 5 MB):
  python3 blender/saga-arenas/pack-arenas.py <buried-treasury|sun-court|ishtar-gate> <mid.glb> <out.glb> [art_dir]
"""
import importlib.util
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('glb_pack_webp', os.path.join(HERE, 'glb-pack-webp.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
pack_glb = mod.pack_glb


# ==============================================================================
# Shared math / noise / normal-map / relief helpers
# ==============================================================================
def tileable_noise(h, w, freqs=(4, 8, 16, 32), weights=(0.45, 0.30, 0.16, 0.09), seed=42):
    """Fast deterministic periodic 2D multi-octave value noise in [0, 1]."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    yy = np.linspace(0, 1, h, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, w, endpoint=False, dtype=np.float32)
    for f, wt in zip(freqs, weights):
        grid = rng.random((f, f), dtype=np.float32)
        fx = xx * f
        fy = yy * f
        ix = np.floor(fx).astype(np.int32) % f
        iy = np.floor(fy).astype(np.int32) % f
        tx = fx - np.floor(fx)
        ty = fy - np.floor(fy)
        tx = tx * tx * (3.0 - 2.0 * tx)
        ty = ty * ty * (3.0 - 2.0 * ty)
        ix1 = (ix + 1) % f
        iy1 = (iy + 1) % f
        v00 = grid[iy[:, None], ix[None, :]]
        v10 = grid[iy[:, None], ix1[None, :]]
        v01 = grid[iy1[:, None], ix[None, :]]
        v11 = grid[iy1[:, None], ix1[None, :]]
        top = v00 * (1 - tx[None, :]) + v10 * tx[None, :]
        bot = v01 * (1 - tx[None, :]) + v11 * tx[None, :]
        out += wt * (top * (1 - ty[:, None]) + bot * ty[:, None])
    mn, mx = out.min(), out.max()
    return (out - mn) / max(1e-6, mx - mn)


def height_to_normal(height, strength=4.0, wrap=True):
    """Compute OpenGL/glTF tangent-space normal map RGB uint8 from float heightmap in [0, 1]."""
    if wrap:
        gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
        gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    else:
        gx = np.gradient(height, axis=1) * strength
        gy = np.gradient(height, axis=0) * strength
    # glTF tangent space: +X right, +Y up (image row 0 is top so +Y is -row)
    nx = -gx
    ny = gy
    nz = np.ones_like(height)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([(nx * inv * 0.5 + 0.5), (ny * inv * 0.5 + 0.5), (nz * inv * 0.5 + 0.5)], axis=-1)
    return Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), 'RGB')


def blur_f(arr, radius):
    if radius <= 0.1:
        return arr
    im = Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), 'L')
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius)), np.float32) / 255.0


def smoothstep(e0, e1, x):
    d = np.asarray(e1, np.float32) - np.asarray(e0, np.float32)
    safe_d = np.where(np.abs(d) < 1e-6, 1e-6, d)
    t = np.clip((x - e0) / safe_d, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def draw_poly_sdf_dome(h, w, poly_norm, power=0.65, max_h=1.0, blur_r=4.0):
    """Rasterize a closed normalized polygon [(u,v),...] into a smooth sculptural bas-relief dome."""
    im = Image.new('L', (w, h), 0)
    pts = [(u * w, v * h) for u, v in poly_norm]
    ImageDraw.Draw(im).polygon(pts, fill=255)
    mask = np.asarray(im, np.float32) / 255.0
    # Approximate smooth distance-from-edge dome via multi-scale blur inside mask
    b1 = blur_f(mask, blur_r)
    b2 = blur_f(mask, blur_r * 2.5)
    b3 = blur_f(mask, blur_r * 5.5)
    dome = mask * np.power(np.clip(0.35 * b1 + 0.35 * b2 + 0.30 * b3, 0.0, 1.0), power)
    dome = blur_f(dome, max(1.0, blur_r * 0.45))
    if dome.max() > 1e-5:
        dome = dome / dome.max()
    return dome * max_h, mask


def add_capsule(H, X, Y, x0, y0, x1, y1, r0, r1, h0, h1=None, mode='max', sharpness=1.0):
    """Add a smooth tapered 3D rounded capsule ridge (anatomical limb/neck/tail/horn) to heightfield H."""
    if h1 is None:
        h1 = h0
    dx, dy = x1 - x0, y1 - y0
    l2 = dx * dx + dy * dy + 1e-9
    t = np.clip(((X - x0) * dx + (Y - y0) * dy) / l2, 0.0, 1.0)
    px = x0 + t * dx
    py = y0 + t * dy
    dist = np.sqrt((X - px) ** 2 + (Y - py) ** 2)
    rad = r0 * (1.0 - t) + r1 * t
    ht = h0 * (1.0 - t) + h1 * t
    u = np.clip(1.0 - (dist / np.maximum(rad, 1e-5)) ** 2, 0.0, 1.0)
    val = ht * np.power(u, 0.55 / sharpness)
    if mode == 'max':
        np.maximum(H, val, out=H)
    elif mode == 'add':
        H += val
    elif mode == 'sub':
        H -= val
    return val


def add_ellipse(H, X, Y, cx, cy, rx, ry, angle_deg, height, mode='max', flatness=0.55):
    """Add a smooth tilted ellipsoid dome (torso, muscle mass, skull, shoulder) to heightfield H."""
    a = math.radians(angle_deg)
    ca, sa = math.cos(a), math.sin(a)
    lx = (X - cx) * ca + (Y - cy) * sa
    ly = -(X - cx) * sa + (Y - cy) * ca
    d2 = (lx / rx) ** 2 + (ly / ry) ** 2
    u = np.clip(1.0 - d2, 0.0, 1.0)
    val = height * np.power(u, flatness)
    if mode == 'max':
        np.maximum(H, val, out=H)
    elif mode == 'add':
        H += val
    elif mode == 'sub':
        H -= val
    return val


def add_polyline_tube(H, X, Y, pts, radii, heights, mode='max', sharpness=1.0):
    for i in range(len(pts) - 1):
        add_capsule(
            H, X, Y,
            pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1],
            radii[i], radii[i + 1], heights[i], heights[i + 1],
            mode=mode, sharpness=sharpness
        )


def stamp_cuneiform_wedge(D, X, Y, cx, cy, angle_deg, length, head_w, depth=1.0):
    """Stamp a crisp triangular-headed incised cuneiform nail wedge into depth map D (positive = deeper cut)."""
    # Bounding box slice for speed!
    h, w = D.shape
    pad = length * 1.35 + head_w * 1.5
    x0 = max(0, int((cx - pad) * w))
    x1 = min(w, int((cx + pad) * w) + 2)
    y0 = max(0, int((cy - pad) * h))
    y1 = min(h, int((cy + pad) * h) + 2)
    if x0 >= x1 or y0 >= y1:
        return
    xs = X[y0:y1, x0:x1] - cx
    ys = Y[y0:y1, x0:x1] - cy
    a = math.radians(angle_deg)
    ca, sa = math.cos(a), math.sin(a)
    # Local u along wedge shaft (0 at head, length at tail tip), v perpendicular
    u = xs * ca + ys * sa
    v = -xs * sa + ys * ca
    # Authentic stylus impression: crisp triangular head from u in [-head_w*0.55, head_w*0.65], tapering tail to u = length
    # Width profile: widens sharply from flat head back, peaks at u=0, tapers exponentially along shaft
    in_head = (u >= -head_w * 0.42) & (u <= length)
    t_shaft = np.clip(u / max(1e-5, length), 0.0, 1.0)
    half_w = np.where(
        u < 0.0,
        head_w * np.clip(1.0 + u / (head_w * 0.42), 0.0, 1.0),
        head_w * (0.20 + 0.80 * np.power(1.0 - t_shaft, 1.65)) * (1.0 - t_shaft)
    )
    # V-groove cross section (deepest at centerline & stylus head!)
    v_prof = np.clip(1.0 - np.abs(v) / np.maximum(half_w, 1e-5), 0.0, 1.0)
    u_prof = np.where(u < 0.0, np.clip(1.0 + u / (head_w * 0.42), 0.0, 1.0), np.power(1.0 - t_shaft, 0.55))
    cut = np.where(in_head, depth * v_prof * u_prof, 0.0)
    np.maximum(D[y0:y1, x0:x1], cut, out=D[y0:y1, x0:x1])


def stamp_cuneiform_sign(D, X, Y, cx, cy, scale, rng, depth=1.0):
    """Stamp an authentic Sumero-Akkadian compound cuneiform sign (3-7 varied nail wedges + Winkelhaken)."""
    kind = int(rng.integers(0, 10))
    j = lambda s: float(rng.uniform(-s, s))
    # Horizontal: angle ~0 (left-to-right), Vertical: angle ~90 (top-to-bottom), Oblique: ~35-50 or ~-35
    if kind == 0:  # DINGIR / AN star-like crossed wedges
        stamp_cuneiform_wedge(D, X, Y, cx - 0.35 * scale, cy + j(0.05 * scale), j(4), 0.85 * scale, 0.16 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx + j(0.05 * scale), cy - 0.38 * scale, 90 + j(4), 0.85 * scale, 0.16 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.28 * scale, cy - 0.28 * scale, 42 + j(5), 0.65 * scale, 0.14 * scale, depth * 0.9)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.25 * scale, cy + 0.26 * scale, -40 + j(5), 0.60 * scale, 0.14 * scale, depth * 0.85)
    elif kind == 1:  # Stacked horizontals + closing vertical (e.g., EN / LUGAL motif)
        for k in range(3):
            stamp_cuneiform_wedge(D, X, Y, cx - 0.42 * scale, cy + (-0.28 + 0.28 * k) * scale + j(0.03 * scale), j(3), 0.62 * scale, 0.14 * scale, depth * (0.9 + 0.1 * (k == 1)))
        stamp_cuneiform_wedge(D, X, Y, cx + 0.26 * scale, cy - 0.40 * scale, 90 + j(3), 0.88 * scale, 0.17 * scale, depth)
    elif kind == 2:  # Two verticals + oblique Winkelhaken chevrons
        for k in range(2):
            stamp_cuneiform_wedge(D, X, Y, cx + (-0.28 + 0.50 * k) * scale, cy - 0.38 * scale, 90 + j(3), 0.82 * scale, 0.16 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.10 * scale, cy - 0.16 * scale, 35 + j(6), 0.42 * scale, 0.18 * scale, depth * 0.95)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.08 * scale, cy + 0.14 * scale, 38 + j(6), 0.40 * scale, 0.18 * scale, depth * 0.9)
    elif kind == 3:  # Cluster of 3-4 stepped verticals + top horizontal bar
        stamp_cuneiform_wedge(D, X, Y, cx - 0.42 * scale, cy - 0.32 * scale, j(3), 0.92 * scale, 0.15 * scale, depth)
        for k in range(3):
            stamp_cuneiform_wedge(D, X, Y, cx + (-0.30 + 0.30 * k) * scale, cy - 0.20 * scale, 90 + j(4), 0.65 * scale, 0.14 * scale, depth * float(rng.uniform(0.82, 1.0)))
        stamp_cuneiform_wedge(D, X, Y, cx - 0.35 * scale, cy + 0.32 * scale, j(4), 0.78 * scale, 0.14 * scale, depth * 0.85)
    elif kind == 4:  # Paired Winkelhaken + twin horizontals
        stamp_cuneiform_wedge(D, X, Y, cx - 0.38 * scale, cy - 0.22 * scale, 32 + j(5), 0.46 * scale, 0.20 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.36 * scale, cy + 0.12 * scale, -30 + j(5), 0.46 * scale, 0.20 * scale, depth * 0.92)
        stamp_cuneiform_wedge(D, X, Y, cx + 0.02 * scale, cy - 0.18 * scale, j(4), 0.50 * scale, 0.14 * scale, depth * 0.9)
        stamp_cuneiform_wedge(D, X, Y, cx + 0.04 * scale, cy + 0.18 * scale, j(4), 0.48 * scale, 0.14 * scale, depth * 0.88)
        stamp_cuneiform_wedge(D, X, Y, cx + 0.38 * scale, cy - 0.36 * scale, 90 + j(3), 0.78 * scale, 0.15 * scale, depth)
    elif kind == 5:  # Tall royal sign (tall vertical + 2 crossing horizontals + small obliques)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.16 * scale, cy - 0.44 * scale, 90 + j(3), 0.92 * scale, 0.17 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.40 * scale, cy - 0.14 * scale, j(3), 0.82 * scale, 0.14 * scale, depth * 0.9)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.38 * scale, cy + 0.16 * scale, j(3), 0.76 * scale, 0.14 * scale, depth * 0.88)
        stamp_cuneiform_wedge(D, X, Y, cx + 0.16 * scale, cy - 0.26 * scale, 48 + j(6), 0.42 * scale, 0.15 * scale, depth * 0.85)
    elif kind == 6:  # Dense triangular cluster of Winkelhaken (plural/number motif)
        for dx, dy in [(-0.30, -0.20), (-0.02, -0.26), (0.24, -0.18), (-0.18, 0.14), (0.14, 0.16)]:
            stamp_cuneiform_wedge(D, X, Y, cx + dx * scale, cy + dy * scale, 36 + j(10), 0.36 * scale, 0.17 * scale, depth * float(rng.uniform(0.8, 1.0)))
    elif kind == 7:  # Wide horizontal wedge + 3 short descending teeth
        stamp_cuneiform_wedge(D, X, Y, cx - 0.44 * scale, cy - 0.04 * scale, j(3), 0.95 * scale, 0.18 * scale, depth)
        for k in range(3):
            stamp_cuneiform_wedge(D, X, Y, cx + (-0.28 + 0.28 * k) * scale, cy - 0.34 * scale, 90 + j(4), 0.34 * scale, 0.13 * scale, depth * 0.88)
        stamp_cuneiform_wedge(D, X, Y, cx + 0.18 * scale, cy + 0.04 * scale, 90 + j(4), 0.42 * scale, 0.15 * scale, depth * 0.9)
    elif kind == 8:  # Narrow double vertical + tiny oblique accent
        stamp_cuneiform_wedge(D, X, Y, cx - 0.18 * scale, cy - 0.40 * scale, 90 + j(3), 0.85 * scale, 0.16 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx + 0.14 * scale, cy - 0.36 * scale, 90 + j(3), 0.80 * scale, 0.15 * scale, depth * 0.92)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.32 * scale, cy + 0.05 * scale, -22 + j(5), 0.56 * scale, 0.14 * scale, depth * 0.85)
    else:  # Framed box-like sign (2 horizontals + 2 verticals + inner oblique)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.38 * scale, cy - 0.30 * scale, j(3), 0.78 * scale, 0.14 * scale, depth * 0.92)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.38 * scale, cy + 0.28 * scale, j(3), 0.78 * scale, 0.14 * scale, depth * 0.92)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.32 * scale, cy - 0.34 * scale, 90 + j(3), 0.70 * scale, 0.14 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx + 0.32 * scale, cy - 0.34 * scale, 90 + j(3), 0.70 * scale, 0.14 * scale, depth)
        stamp_cuneiform_wedge(D, X, Y, cx - 0.08 * scale, cy - 0.06 * scale, 35 + j(8), 0.38 * scale, 0.16 * scale, depth * 0.9)


# ==============================================================================
# 1. Varied Non-Repeating Mesopotamian Brown Brick (1024x1024, 16 courses x 8)
# ==============================================================================
def gen_earthen_brick(out_dir, size=1024):
    """Generate rich, natural, non-repeating 16-course sun-baked Mesopotamian mudbrick PBR maps."""
    rows, cols = 16, 8
    rng = np.random.default_rng(107)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)

    # Organic slight waviness in mortar courses so hand-laid ancient masonry never looks mechanical
    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.55, 0.30, 0.15), seed=11)
    n_hi = tileable_noise(size, size, freqs=(16, 32, 64, 128), weights=(0.35, 0.30, 0.20, 0.15), seed=23)
    n_grain = tileable_noise(size, size, freqs=(64, 128, 256), weights=(0.4, 0.35, 0.25), seed=37)

    yw = (Y + (n_lo - 0.5) * 0.0055) % 1.0
    row_f = yw * rows
    row_i = np.floor(row_f).astype(np.int32) % rows
    row_frac = row_f - np.floor(row_f)

    # Per-row staggered horizontal shift (running bond + slight natural offset)
    row_shifts = ((np.arange(rows) % 2) * 0.5 + rng.uniform(-0.08, 0.08, rows)).astype(np.float32)
    xw = (X * cols + row_shifts[row_i] + (n_lo - 0.5) * 0.05) % cols
    col_i = np.floor(xw).astype(np.int32) % cols
    col_frac = xw - np.floor(xw)

    # Per-brick subtle natural sun-baked clay palette (NO extreme outlier dark bricks that create visual stamps!)
    brick_luma = rng.uniform(0.86, 1.13, (rows, cols)).astype(np.float32)
    brick_warm = rng.uniform(-0.05, 0.06, (rows, cols)).astype(np.float32)
    brick_sat = rng.uniform(0.88, 1.12, (rows, cols)).astype(np.float32)
    brick_h_off = rng.uniform(-0.10, 0.10, (rows, cols)).astype(np.float32)

    bl = brick_luma[row_i, col_i]
    bw = brick_warm[row_i, col_i]
    bs = brick_sat[row_i, col_i]
    bh = brick_h_off[row_i, col_i]

    # Soft chamfered mortar joints (horizontal joint ~9% of course height, vertical ~4.5% of brick width)
    jh = 0.075 + 0.025 * n_hi
    jv = 0.038 + 0.014 * n_hi
    mh = np.minimum(smoothstep(0.0, jh, row_frac), smoothstep(0.0, jh, 1.0 - row_frac))
    mv = np.minimum(smoothstep(0.0, jv, col_frac), smoothstep(0.0, jv, 1.0 - col_frac))
    brick_mask = mh * mv

    # Heightmap: brick faces proud with subtle chipped/pitted clay surface, recessed dusty mortar
    H = brick_mask * (0.68 + bh + (n_hi - 0.5) * 0.20 + (n_grain - 0.5) * 0.10) + (1.0 - brick_mask) * (0.20 + n_grain * 0.10)
    H = np.clip(H, 0.0, 1.0)

    # Warm Mesopotamian mudbrick/terracotta-ochre base colour
    base_r, base_g, base_b = 0.58, 0.41, 0.26
    r = (base_r + bw * 0.55) * bl * (0.88 + 0.24 * n_lo) * (0.93 + 0.14 * n_hi)
    g = (base_g + bw * 0.20) * bl * (0.88 + 0.24 * n_lo) * (0.93 + 0.14 * n_hi)
    b = (base_b - bw * 0.25) * bl * (0.87 + 0.24 * n_lo) * (0.92 + 0.16 * n_hi)
    # Apply subtle saturation variation around brick luma
    lm = 0.299 * r + 0.587 * g + 0.114 * b
    r = lm + (r - lm) * bs
    g = lm + (g - lm) * bs
    b = lm + (b - lm) * bs

    # Dusty warm-taupe mortar in recessed joints (not harsh black grid!)
    mr = 0.34 * (0.88 + 0.24 * n_grain)
    mg = 0.26 * (0.88 + 0.24 * n_grain)
    mb = 0.18 * (0.88 + 0.24 * n_grain)

    albedo = np.stack([
        r * brick_mask + mr * (1.0 - brick_mask),
        g * brick_mask + mg * (1.0 - brick_mask),
        b * brick_mask + mb * (1.0 - brick_mask),
    ], axis=-1)
    # Subtle dusty surface grain
    albedo *= (0.95 + 0.10 * n_grain[:, :, None])

    im_alb = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), 'RGB')
    im_nrm = height_to_normal(H, strength=5.5, wrap=True)
    # ORM: AO slightly darker in mortar, roughness high matte (0.86-0.96), metalness=0
    ao = np.clip(0.76 + 0.24 * brick_mask, 0, 1)
    rough = np.clip(0.95 - 0.08 * brick_mask + (n_hi - 0.5) * 0.05, 0.84, 0.98)
    metal = np.zeros_like(ao)
    im_orm = Image.fromarray(np.clip(np.stack([ao, rough, metal], axis=-1) * 255.0, 0, 255).astype(np.uint8), 'RGB')

    im_alb.save(os.path.join(out_dir, 'earthen_brick_albedo.png'))
    im_nrm.save(os.path.join(out_dir, 'earthen_brick_normal.png'))
    im_orm.save(os.path.join(out_dir, 'earthen_brick_orm.png'))
    return im_alb, im_nrm, im_orm


# ==============================================================================
# 2. Glazed Babylonian Cobalt Brickwork with Crisp Mortar Joints (1024x1024)
# ==============================================================================
def gen_cobalt_brick(out_dir, size=1024):
    """Generate authentic Ishtar Gate glazed cobalt-blue brickwork with visible brick courses & joints."""
    rows, cols = 16, 6
    rng = np.random.default_rng(211)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)

    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.50, 0.32, 0.18), seed=41)
    n_hi = tileable_noise(size, size, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=59)
    n_glaze = tileable_noise(size, size, freqs=(32, 64, 128), weights=(0.45, 0.35, 0.20), seed=73)

    yw = (Y + (n_lo - 0.5) * 0.0025) % 1.0
    row_f = yw * rows
    row_i = np.floor(row_f).astype(np.int32) % rows
    row_frac = row_f - np.floor(row_f)

    row_shifts = ((np.arange(rows) % 2) * 0.5).astype(np.float32)
    xw = (X * cols + row_shifts[row_i] + (n_lo - 0.5) * 0.015) % cols
    col_i = np.floor(xw).astype(np.int32) % cols
    col_frac = xw - np.floor(xw)

    # Kiln-fired glazed cobalt blue variations across bricks (authentic Pergamon Museum rich cobalt + subtle turquoise-indigo shifts)
    b_val = rng.uniform(0.84, 1.18, (rows, cols)).astype(np.float32)
    b_turq = rng.uniform(-0.04, 0.06, (rows, cols)).astype(np.float32)
    b_h = rng.uniform(-0.06, 0.06, (rows, cols)).astype(np.float32)

    bv = b_val[row_i, col_i]
    bt = b_turq[row_i, col_i]
    bh = b_h[row_i, col_i]

    # Crisp visible mortar joints (slightly wider so brick courses read clearly from BOTH close-up AND battle distance!)
    jh = 0.095
    jv = 0.042
    mh = np.minimum(smoothstep(0.0, jh, row_frac), smoothstep(0.0, jh, 1.0 - row_frac))
    mv = np.minimum(smoothstep(0.0, jv, col_frac), smoothstep(0.0, jv, 1.0 - col_frac))
    brick_mask = mh * mv
    # Subtle inner glaze pillowing (glazed bricks slightly cushion toward their center)
    pillow = np.sin(np.clip(row_frac, 0, 1) * math.pi) ** 0.35 * np.sin(np.clip(col_frac, 0, 1) * math.pi) ** 0.25

    H = brick_mask * (0.68 + 0.14 * pillow + bh + (n_glaze - 0.5) * 0.07) + (1.0 - brick_mask) * (0.12 + 0.05 * n_hi)
    H = np.clip(H, 0.0, 1.0)

    # Rich deep Babylonian cobalt glaze
    r = np.clip((0.065 + bt * 0.15) * bv * (0.90 + 0.20 * n_lo) * (0.94 + 0.12 * n_glaze), 0.02, 0.24)
    g = np.clip((0.205 + bt * 0.90) * bv * (0.90 + 0.20 * n_lo) * (0.94 + 0.12 * n_glaze), 0.08, 0.45)
    b = np.clip((0.520 + bt * 0.45) * bv * (0.91 + 0.18 * n_lo) * (0.95 + 0.10 * n_glaze), 0.26, 0.80)
    # Slight pale-mineral edge highlight on kiln glaze rim
    rim = brick_mask * (1.0 - pillow) * 0.06
    r += rim * 0.5; g += rim * 0.7; b += rim * 0.9

    # Distinct warm mineral-grey/dark-indigo recessed bitumen-gypsum mortar so brick courses read unmistakably!
    mr = 0.16 * (0.90 + 0.20 * n_hi)
    mg = 0.18 * (0.90 + 0.20 * n_hi)
    mb = 0.23 * (0.90 + 0.20 * n_hi)

    albedo = np.stack([
        r * brick_mask + mr * (1.0 - brick_mask),
        g * brick_mask + mg * (1.0 - brick_mask),
        b * brick_mask + mb * (1.0 - brick_mask),
    ], axis=-1)

    im_alb = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), 'RGB')
    im_nrm = height_to_normal(H, strength=7.5, wrap=True)
    # Glazed brick faces have subtle ceramic sheen (~0.42), recessed mortar is strictly matte (~0.94)
    ao = np.clip(0.65 + 0.35 * brick_mask, 0, 1)
    rough = np.clip(0.94 - 0.50 * brick_mask + (n_glaze - 0.5) * 0.08, 0.34, 0.96)
    metal = np.zeros_like(ao)
    im_orm = Image.fromarray(np.clip(np.stack([ao, rough, metal], axis=-1) * 255.0, 0, 255).astype(np.uint8), 'RGB')

    im_alb.save(os.path.join(out_dir, 'cobalt_brick_albedo.png'))
    im_nrm.save(os.path.join(out_dir, 'cobalt_brick_normal.png'))
    im_orm.save(os.path.join(out_dir, 'cobalt_brick_orm.png'))
    return im_alb, im_nrm, im_orm


# ==============================================================================
# 3. Sun Court: Code of Hammurabi Carved Diorite/Basalt Stele Relief (1024x2048)
# ==============================================================================
def gen_hammurabi_relief(out_dir, w=1024, h=2048, plate_path=None):
    """
    Generate museum-grade carved diorite/basalt Code of Hammurabi stele PBR maps:
    - Upper lunette (top 48%): high-res Louvre-style carved bas-relief of Hammurabi before enthroned Shamash
      (loaded from plate_path when provided, with procedural fallback).
    - Lower register (bottom 52%): 7 dense vertical columns of authentic Old Babylonian cuneiform.
    """
    yy = np.linspace(0, 1, h, dtype=np.float32)
    xx = np.linspace(0, 1, w, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    U, V = X, Y * 2.0

    # 1. Lower register: 7 dense vertical columns of authentic Old Babylonian cuneiform!
    D_cune = np.zeros((h, w), np.float32)
    rng = np.random.default_rng(771)
    # Horizontal carved divider bar below the relief groundline (V around 0.985)
    D_cune += np.exp(-((V - 0.995) / 0.008) ** 2) * smoothstep(0.05, 0.08, U) * smoothstep(0.95, 0.92, U) * 0.65

    n_cols = 7
    col_edges = np.linspace(0.08, 0.92, n_cols + 1)
    for xe in col_edges:
        D_cune = np.maximum(D_cune, np.exp(-((U - xe) / 0.0026) ** 2) * smoothstep(1.00, 1.02, V) * smoothstep(1.95, 1.93, V) * 0.55)

    for ci in range(n_cols):
        col_w = col_edges[ci + 1] - col_edges[ci]
        y_cur = 0.520
        while y_cur < 0.956:
            n_signs = int(rng.integers(2, 4))
            for si in range(n_signs):
                sx = col_edges[ci] + col_w * (0.18 + 0.64 * (si + 0.5) / n_signs) + float(rng.uniform(-0.004, 0.004))
                sy = y_cur + float(rng.uniform(-0.0022, 0.0022))
                sc = float(rng.uniform(0.0145, 0.0195))
                stamp_cuneiform_sign(D_cune, X, Y, sx, sy, sc, rng, depth=float(rng.uniform(0.65, 1.0)))
            y_cur += float(rng.uniform(0.0160, 0.0198))

    stone_n = tileable_noise(h, w, freqs=(8, 24, 64, 128), weights=(0.35, 0.30, 0.20, 0.15), seed=91)

    if plate_path and os.path.exists(plate_path):
        # Load the museum-grade Louvre diorite relief plate into the upper lunette (rows 0..1024)
        pl = Image.open(plate_path).convert('RGB').resize((w, w), Image.LANCZOS)
        pl_arr = np.asarray(pl, np.float32) / 255.0
        # Normalize tone cleanly to match dark polished diorite basalt stele
        pl_luma = 0.299 * pl_arr[:, :, 0] + 0.587 * pl_arr[:, :, 1] + 0.114 * pl_arr[:, :, 2]
        # Extract smooth 3D sculptural relief height from local contrast & lit stone silhouette
        hi_blur = blur_f(pl_luma, 2.5)
        lo_blur = blur_f(pl_luma, 34.0)
        # Background diorite median brightness
        bg_med = float(np.percentile(pl_luma[20:140, 20:w - 20], 45))
        # Figures sit cleanly inside U=[0.11..0.90], V_plate=[0.08..0.88]
        px_grid, py_grid = np.meshgrid(np.linspace(0, 1, w, dtype=np.float32), np.linspace(0, 1, w, dtype=np.float32))
        fig_box = smoothstep(0.06, 0.13, px_grid) * smoothstep(0.95, 0.88, px_grid) * smoothstep(0.05, 0.12, py_grid) * smoothstep(0.94, 0.86, py_grid)
        # Sculptural height: fine carved detail + broad anatomical mass lift
        rel_detail = np.clip((hi_blur - lo_blur) * 2.2 + (hi_blur - bg_med) * 1.15, -0.35, 0.85)
        H_top = np.clip(0.32 + fig_box * (0.28 + 0.45 * np.clip(rel_detail + 0.25, 0.0, 1.0)), 0.0, 1.0)
        # Match lower register diorite colour seamlessly to the bottom border of the relief plate!
        bot_rgb = pl_arr[int(w * 0.90):int(w * 0.98), int(w * 0.10):int(w * 0.90)].mean(axis=(0, 1))
        low_alb = np.zeros((h - w, w, 3), np.float32)
        sn_low = stone_n[w:, :]
        dc_low = D_cune[w:, :]
        for ch in range(3):
            base_c = bot_rgb[ch] * (0.86 + 0.28 * sn_low)
            dust_c = (0.56 if ch == 0 else (0.51 if ch == 1 else 0.43))
            low_alb[:, :, ch] = base_c * (1.0 - dc_low * 0.55) + dust_c * (dc_low * 0.52)
        albedo = np.concatenate([pl_arr, low_alb], axis=0)
        # Soft seamless blend across the transition line (rows w-28..w+12)
        blend_rows = 36
        for k in range(blend_rows):
            t = k / float(blend_rows)
            r_idx = w - blend_rows + k
            albedo[r_idx] = albedo[r_idx] * (1.0 - t * 0.35) + bot_rgb[None, :] * (t * 0.35)
        # Slightly brighten dark diorite so carved detail reads clearly in game lighting (non-crushed!)
        albedo = np.clip(np.power(np.clip(albedo, 0.0, 1.0), 0.90) * 1.08, 0.0, 1.0)
        # Combine top relief height & bottom cuneiform height
        H_bot = np.clip(0.32 - D_cune[w:, :] * 0.28 + (sn_low - 0.5) * 0.03, 0.0, 1.0)
        H_final = np.concatenate([H_top, H_bot], axis=0)
        # Normal map: preserve fine chiselled micro-relief on top + crisp incised cuneiform on bottom
        H_nrm = np.concatenate([
            np.clip(0.45 + (pl_luma - bg_med) * 0.55 + (hi_blur - lo_blur) * 0.65, 0.0, 1.0),
            H_bot
        ], axis=0)
        im_alb = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8))
        im_nrm = height_to_normal(H_nrm, strength=9.5, wrap=False)
        ao = np.clip(0.82 + (H_final - 0.32) * 0.45 - D_cune * 0.28, 0.42, 1.0)
        rough = np.clip(0.76 - np.clip(H_final - 0.32, 0.0, 0.6) * 0.38 + D_cune * 0.16, 0.44, 0.92)
        metal = np.zeros_like(ao)
        im_orm = Image.fromarray(np.clip(np.stack([ao, rough, metal], axis=-1) * 255.0, 0, 255).astype(np.uint8))
        h_disp = np.clip((H_final - 0.32) / 0.68, 0.0, 1.0)
    else:
        # Procedural fallback (pure stone + cuneiform)
        H_final = np.clip(0.30 - D_cune * 0.25 + (stone_n - 0.5) * 0.04, 0.0, 1.0)
        base = 0.22 + (stone_n - 0.5) * 0.06
        albedo = np.stack([base, base * 0.96, base * 0.90], axis=-1)
        im_alb = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8))
        im_nrm = height_to_normal(H_final, strength=10.0, wrap=False)
        im_orm = Image.fromarray(np.clip(np.stack([np.ones_like(H_final) * 0.9, np.ones_like(H_final) * 0.72, np.zeros_like(H_final)], axis=-1) * 255.0, 0, 255).astype(np.uint8))
        h_disp = np.zeros_like(H_final)

    im_alb.resize((1024, 1024), Image.LANCZOS).save(os.path.join(out_dir, 'hammurabi_albedo.png'))
    im_nrm.resize((1024, 1024), Image.LANCZOS).save(os.path.join(out_dir, 'hammurabi_normal.png'))
    im_orm.resize((1024, 1024), Image.LANCZOS).save(os.path.join(out_dir, 'hammurabi_orm.png'))
    h_small = np.asarray(Image.fromarray(np.clip(h_disp * 255.0, 0, 255).astype(np.uint8)).resize((96, 192), Image.LANCZOS), np.float32) / 255.0
    np.save(os.path.join(out_dir, 'hammurabi_height.npy'), h_small)
    return im_alb, im_nrm, im_orm, H_final


# ==============================================================================
# 4. Buried Treasury: Tablet of Destinies (Incised Lapis + Soft Gold Glow in Cuts)
# ==============================================================================
def gen_tablet_of_destinies(out_dir, size=1024):
    """
    Generate dense, irregular Sumero-Akkadian cuneiform wedges carved into deep lapis lazuli,
    with soft warm amber-gold glow strictly inside the incised cuts (ZERO grid of white triangles!).
    """
    yy = np.linspace(0, 1, size, dtype=np.float32)
    xx = np.linspace(0, 1, size, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    rng = np.random.default_rng(31415)

    # Rich natural lapis lazuli background (deep royal ultramarine with subtle calcite wisps & tiny gold pyrite flecks)
    n_vein = tileable_noise(size, size, freqs=(4, 8, 16, 32), weights=(0.45, 0.30, 0.16, 0.09), seed=55)
    n_fine = tileable_noise(size, size, freqs=(32, 64, 128), weights=(0.40, 0.35, 0.25), seed=67)
    n_pyrite = tileable_noise(size, size, freqs=(64, 128, 256), weights=(0.3, 0.35, 0.35), seed=89)

    D = np.zeros((size, size), np.float32)

    # Subtle hand-carved archaic outer border rule + 2 gentle horizontal register divider grooves
    b_in = (X > 0.065) & (X < 0.935) & (Y > 0.055) & (Y < 0.945)
    border_d = np.minimum(np.minimum(np.abs(X - 0.068), np.abs(X - 0.932)), np.minimum(np.abs(Y - 0.058), np.abs(Y - 0.942)))
    border_cut = np.exp(-(border_d / 0.0052) ** 2) * ((X > 0.055) & (X < 0.945) & (Y > 0.045) & (Y < 0.955)) * 0.24
    D = np.maximum(D, border_cut)

    wave_y = (n_vein - 0.5) * 0.006
    for div_y in (0.315, 0.655):
        div_cut = np.exp(-((Y - div_y + wave_y) / 0.0040) ** 2) * b_in * 0.22
        D = np.maximum(D, div_cut)

    # Dense, irregular rows of compound Mesopotamian cuneiform wedges across all 3 registers!
    # Varied sign sizes, organic hand-pressed row spacing, occasional wider/narrower archaic royal signs!
    registers = [
        (0.095, 0.285, 0.058),   # Upper royal heading register (slightly bolder, grander signs)
        (0.350, 0.625, 0.048),   # Dense middle destiny decree register
        (0.690, 0.910, 0.050),   # Lower seal & curse register
    ]
    for y0, y1, row_step in registers:
        y_cur = y0
        while y_cur < y1:
            x_cur = 0.105 + float(rng.uniform(-0.010, 0.016))
            # Slightly irregular end margin (authentic scribal lines don't right-justify mechanically!)
            x_end = 0.895 - float(rng.uniform(0.0, 0.045))
            while x_cur < x_end:
                sc = row_step * float(rng.uniform(0.76, 1.12))
                jy = float(rng.uniform(-0.006, 0.006))
                # Occasional subtle ancient wear (slightly shallower cut on weathered edge)
                edge_wear = 1.0 - 0.35 * np.exp(-(((x_cur - 0.84) / 0.14) ** 2 + ((y_cur - 0.14) / 0.14) ** 2))
                dp = float(rng.uniform(0.74, 1.0)) * float(edge_wear)
                stamp_cuneiform_sign(D, X, Y, x_cur, y_cur + jy, sc, rng, depth=dp)
                x_cur += sc * float(rng.uniform(0.88, 1.24))
            y_cur += row_step * float(rng.uniform(0.95, 1.18))

    # Subtle weathered edge bevel + carved relief surface
    edge_bevel = smoothstep(0.0, 0.035, X) * smoothstep(0.0, 0.035, 1.0 - X) * smoothstep(0.0, 0.035, Y) * smoothstep(0.0, 0.035, 1.0 - Y)
    H = np.clip(0.75 * edge_bevel + 0.12 - D * 0.62 + (n_fine - 0.5) * 0.04, 0.0, 1.0)

    # Deep, sumptuous royal lapis lazuli stone surface
    vein_w = smoothstep(0.68, 0.88, n_vein) * 0.22
    pyrite = smoothstep(0.87, 0.94, n_pyrite) * 0.55
    lapis_r = 0.045 + 0.045 * n_vein + vein_w * 0.35 + pyrite * 0.65
    lapis_g = 0.095 + 0.075 * n_vein + vein_w * 0.34 + pyrite * 0.52
    lapis_b = 0.260 + 0.165 * n_vein + vein_w * 0.25 - pyrite * 0.08

    # Soft warm gold recessed inside the carved cuts!
    cut_mask = smoothstep(0.10, 0.65, D)
    cut_core = smoothstep(0.32, 0.90, D)
    gold_r = 0.88 + 0.12 * cut_core
    gold_g = 0.64 + 0.24 * cut_core
    gold_b = 0.18 + 0.18 * cut_core

    albedo = np.stack([
        lapis_r * (1.0 - cut_mask) + gold_r * cut_mask,
        lapis_g * (1.0 - cut_mask) + gold_g * cut_mask,
        lapis_b * (1.0 - cut_mask) + gold_b * cut_mask,
    ], axis=-1)

    # Soft gold emissive glow STRICTLY inside the carved cuneiform cuts (+ delicate micro-bloom along cut lips!)
    glow_soft = blur_f(np.clip(D, 0.0, 1.0), 3.0) * 0.42
    glow_core = np.power(np.clip(D, 0.0, 1.0), 1.25)
    # Border & dividers glow much softer than the main cuneiform runes
    is_rune = np.clip(smoothstep(0.08, 0.10, X) * smoothstep(0.92, 0.90, X) * smoothstep(0.07, 0.09, Y) * smoothstep(0.93, 0.91, Y), 0.35, 1.0)
    em_strength = np.clip((glow_core * 0.95 + glow_soft * 0.45) * is_rune, 0.0, 1.0)
    emissive = np.stack([
        em_strength * 1.00,
        em_strength * (0.68 + 0.20 * glow_core),
        em_strength * (0.14 + 0.22 * glow_core),
    ], axis=-1)

    im_alb = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), 'RGB')
    im_nrm = height_to_normal(H, strength=12.0, wrap=False)
    im_em = Image.fromarray(np.clip(emissive * 255.0, 0, 255).astype(np.uint8), 'RGB')
    ao = np.clip(0.95 - D * 0.22, 0.65, 1.0)
    rough = np.clip(0.46 + (n_fine - 0.5) * 0.10 - cut_mask * 0.16, 0.24, 0.62)
    metal = np.clip(cut_mask * 0.55 + pyrite * 0.4, 0.0, 0.75)
    im_orm = Image.fromarray(np.clip(np.stack([ao, rough, metal], axis=-1) * 255.0, 0, 255).astype(np.uint8), 'RGB')

    im_alb.save(os.path.join(out_dir, 'tablet_albedo.png'))
    im_nrm.save(os.path.join(out_dir, 'tablet_normal.png'))
    im_orm.save(os.path.join(out_dir, 'tablet_orm.png'))
    im_em.save(os.path.join(out_dir, 'tablet_emissive.png'))
    return im_alb, im_nrm, im_orm, im_em


# ==============================================================================
# 5. Ishtar Gate: Raised Glazed-Brick Mušḫuššu Dragon & Aurochs Bull Atlas (1024x1024)
# ==============================================================================
def _brick_grid_overlay(h, w, rows=11, cols=7, seed=303):
    """Return crisp brick-course mortar groove mask (0 in mortar, 1 on brick face) + subtle per-brick tone."""
    rng = np.random.default_rng(seed)
    yy = np.linspace(0, 1, h, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, w, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    rf = Y * rows
    ri = np.floor(rf).astype(np.int32) % rows
    rfrac = rf - np.floor(rf)
    shifts = ((np.arange(rows) % 2) * 0.5).astype(np.float32)
    xf = (X * cols + shifts[ri]) % cols
    ci = np.floor(xf).astype(np.int32) % cols
    cfrac = xf - np.floor(xf)
    mh = np.minimum(smoothstep(0.0, 0.075, rfrac), smoothstep(0.0, 0.075, 1.0 - rfrac))
    mv = np.minimum(smoothstep(0.0, 0.032, cfrac), smoothstep(0.0, 0.032, 1.0 - cfrac))
    tone = rng.uniform(0.92, 1.08, (rows, cols)).astype(np.float32)[ri, ci]
    return mh * mv, tone


def gen_ishtar_dragon_half(w=1024, h=512):
    """
    Sculpt authentic Pergamon Ishtar Gate raised glazed-brick Mušḫuššu dragon (facing right):
    - Slender muscular dragon body with overlapping imbricated diamond scales
    - Sinuous arched serpent neck, horned snake head, neck scroll-crest, forked serpent tongue
    - Muscular LION front legs with broad clawed feline paws
    - Feathered/scaled EAGLE back legs with four sharp splayed raptor talons
    - Long arched scaly tail ending in a barbed scorpion stinger
    """
    yy = np.linspace(0, 1, h, dtype=np.float32)
    xx = np.linspace(0, 1, w, dtype=np.float32)
    # Use isotropic coords: U in [0, 2.0] (width), V in [0, 1.0] (height, 0=top, 1=bottom)
    X, Y = np.meshgrid(xx * 2.0, yy)
    H = np.zeros((h, w), np.float32)
    # Region masks for polychrome Babylonian glazed-brick coloring (gold/ochre, ivory/cream, turquoise-blue accent, dark outline)
    M_scales = np.zeros((h, w), np.float32)
    M_turq = np.zeros((h, w), np.float32)
    M_ivory = np.zeros((h, w), np.float32)
    M_dark = np.zeros((h, w), np.float32)

    # 1. Slender muscular dragon torso (chest U~1.22, V~0.52 -> tucked waist U~0.92, V~0.55 -> muscular haunch U~0.68, V~0.50)
    add_ellipse(H, X, Y, 1.18, 0.51, 0.21, 0.125, -8, 0.88, flatness=0.48)   # ribcage/chest
    add_ellipse(H, X, Y, 0.96, 0.535, 0.22, 0.095, 5, 0.82, flatness=0.50)   # slender waist
    add_ellipse(H, X, Y, 0.72, 0.515, 0.16, 0.115, 14, 0.86, flatness=0.48)  # hindquarter/pelvis
    torso_m = (H > 0.18).astype(np.float32)

    # 2. Long sinuous S-curved serpent neck rising from chest (1.28,0.47) up to snake head (1.55,0.22)
    neck_pts = [(1.24, 0.49), (1.36, 0.44), (1.44, 0.34), (1.48, 0.23), (1.53, 0.20)]
    add_polyline_tube(H, X, Y, neck_pts, [0.095, 0.072, 0.058, 0.050, 0.044], [0.85, 0.84, 0.84, 0.85, 0.84])

    # 3. Horned snake head (sleek tapered reptilian skull facing right + straight horn + neck crest + forked tongue!)
    # Cranium + tapered snout
    add_ellipse(H, X, Y, 1.56, 0.205, 0.075, 0.042, 6, 0.88, flatness=0.48)
    add_capsule(H, X, Y, 1.59, 0.205, 1.695, 0.228, 0.032, 0.017, 0.85, 0.74)  # upper snout
    add_capsule(H, X, Y, 1.58, 0.232, 1.675, 0.246, 0.020, 0.011, 0.78, 0.68)  # lower jaw
    # Straight proud Babylonian dragon horn rising cleanly from crown (exact Pergamon profile!)
    horn = add_polyline_tube(H, X, Y, [(1.515, 0.175), (1.495, 0.115), (1.488, 0.068)], [0.017, 0.013, 0.008], [0.84, 0.82, 0.76])
    add_capsule(M_ivory, X, Y, 1.515, 0.175, 1.488, 0.068, 0.020, 0.011, 1.0)
    # Curled serpent lappet/scroll crest behind skull & neck (signature Pergamon Mušḫuššu detail!)
    add_polyline_tube(H, X, Y, [(1.48, 0.21), (1.425, 0.225), (1.395, 0.205), (1.415, 0.180)], [0.017, 0.015, 0.013, 0.011], [0.76, 0.76, 0.74, 0.70])
    add_capsule(M_turq, X, Y, 1.48, 0.21, 1.40, 0.20, 0.028, 0.025, 1.0)
    # Fierce eye ridge + dark pupil
    add_ellipse(H, X, Y, 1.585, 0.198, 0.020, 0.014, 0, 0.94, flatness=0.55)
    add_ellipse(M_dark, X, Y, 1.588, 0.198, 0.010, 0.009, 0, 1.0)
    # Slender FORKED SERPENT TONGUE flicking forward from snout!
    add_capsule(H, X, Y, 1.695, 0.236, 1.765, 0.242, 0.007, 0.005, 0.58)
    add_capsule(H, X, Y, 1.758, 0.241, 1.805, 0.222, 0.005, 0.0035, 0.54)
    add_capsule(H, X, Y, 1.758, 0.242, 1.805, 0.264, 0.005, 0.0035, 0.54)
    add_capsule(M_ivory, X, Y, 1.695, 0.236, 1.805, 0.242, 0.018, 0.026, 0.85)

    # 4. MUSCULAR LION FRONT LEGS with broad clawed lion paws!
    # Near (leading) lion foreleg striding forward
    add_ellipse(H, X, Y, 1.25, 0.56, 0.075, 0.088, 12, 0.90, flatness=0.45)  # strong feline shoulder muscle
    add_polyline_tube(H, X, Y,
        [(1.27, 0.59), (1.35, 0.71), (1.39, 0.84), (1.44, 0.875)],
        [0.052, 0.036, 0.032, 0.036], [0.88, 0.84, 0.82, 0.84])
    # Sculpted 3-4 clawed feline toes on leading lion paw
    for tx, ty in [(1.465, 0.865), (1.482, 0.878), (1.472, 0.892)]:
        add_ellipse(H, X, Y, tx, ty, 0.022, 0.013, 8, 0.82)
        add_capsule(M_ivory, X, Y, tx + 0.010, ty, tx + 0.028, ty + 0.010, 0.007, 0.004, 1.0)
    # Far (trailing) lion foreleg planted firmly (slightly lower relief height for true depth layering!)
    add_polyline_tube(H, X, Y,
        [(1.16, 0.59), (1.13, 0.72), (1.11, 0.855), (1.16, 0.880)],
        [0.048, 0.034, 0.030, 0.035], [0.76, 0.74, 0.72, 0.75])
    for tx, ty in [(1.185, 0.870), (1.202, 0.884), (1.192, 0.895)]:
        add_ellipse(H, X, Y, tx, ty, 0.020, 0.012, 8, 0.74)
        add_capsule(M_ivory, X, Y, tx + 0.008, ty, tx + 0.024, ty + 0.008, 0.006, 0.004, 0.9)

    # 5. POWERFUL EAGLE BACK LEGS (feathered avian thighs + scaled raptor tarsi + 4 sharp splayed talons!)
    # Near (leading) eagle hind leg
    add_ellipse(H, X, Y, 0.71, 0.58, 0.088, 0.095, -20, 0.90, flatness=0.45)  # feathered raptor thigh (drumstick)
    add_polyline_tube(H, X, Y,
        [(0.72, 0.63), (0.65, 0.74), (0.72, 0.845)],
        [0.045, 0.026, 0.022], [0.86, 0.82, 0.80])
    # Splayed raptor eagle talons (3 forward curving sharp claws + 1 backward hallux spur!)
    for p0, p1 in [
        ((0.72, 0.845), (0.815, 0.860)),
        ((0.72, 0.852), (0.805, 0.888)),
        ((0.715, 0.858), (0.775, 0.905)),
        ((0.715, 0.848), (0.635, 0.875)),  # backward eagle hallux claw!
    ]:
        add_capsule(H, X, Y, p0[0], p0[1], p1[0], p1[1], 0.013, 0.0055, 0.80, 0.68)
        add_capsule(M_ivory, X, Y, (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, p1[0], p1[1], 0.010, 0.006, 1.0)
    # Far (trailing) eagle hind leg
    add_ellipse(H, X, Y, 0.62, 0.59, 0.072, 0.080, -25, 0.76, flatness=0.48)
    add_polyline_tube(H, X, Y,
        [(0.60, 0.64), (0.51, 0.75), (0.56, 0.855)],
        [0.038, 0.024, 0.020], [0.74, 0.72, 0.70])
    for p0, p1 in [
        ((0.56, 0.855), (0.645, 0.868)),
        ((0.56, 0.860), (0.635, 0.892)),
        ((0.555, 0.858), (0.480, 0.882)),
    ]:
        add_capsule(H, X, Y, p0[0], p0[1], p1[0], p1[1], 0.011, 0.005, 0.70, 0.60)
        add_capsule(M_ivory, X, Y, (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, p1[0], p1[1], 0.009, 0.005, 0.9)
    # Subtle feathered thigh chevrons on eagle thighs
    thigh_m = ((X > 0.54) & (X < 0.80) & (Y > 0.52) & (Y < 0.68) & (H > 0.45)).astype(np.float32)
    M_turq = np.maximum(M_turq, thigh_m * 0.45)

    # 6. Long arched scaly dragon tail curving high behind back and ending in a BARBED SCORPION STINGER!
    tail_pts = [
        (0.60, 0.49), (0.46, 0.45), (0.35, 0.36), (0.29, 0.25),
        (0.31, 0.16), (0.38, 0.12), (0.46, 0.15), (0.50, 0.21)
    ]
    add_polyline_tube(H, X, Y, tail_pts,
        [0.054, 0.042, 0.034, 0.028, 0.024, 0.020, 0.018, 0.009],
        [0.82, 0.80, 0.78, 0.78, 0.76, 0.76, 0.78, 0.80])
    # Scorpion stinger bulb & curved barb tip!
    add_ellipse(H, X, Y, 0.465, 0.155, 0.028, 0.020, 35, 0.82)
    add_capsule(H, X, Y, 0.480, 0.172, 0.518, 0.228, 0.010, 0.004, 0.80, 0.70)
    add_ellipse(M_turq, X, Y, 0.465, 0.155, 0.032, 0.024, 35, 0.85)

    # 7. IMBRICATED OVERLAPPING SCALES embossed across torso, neck, and tail!
    scale_region = (
        ((X > 0.62) & (X < 1.38) & (Y > 0.36) & (Y < 0.64)) |
        ((X > 1.24) & (X < 1.54) & (Y > 0.19) & (Y < 0.50)) |
        ((X > 0.26) & (X < 0.64) & (Y > 0.10) & (Y < 0.52))
    ).astype(np.float32) * smoothstep(0.35, 0.68, H)
    # Overlapping hexagonal/diamond fish/dragon scale tiling
    su = X * 21.0
    sv = Y * 24.0
    row_s = np.floor(sv)
    fu = (su + (row_s % 2) * 0.5) % 1.0 - 0.5
    fv = sv % 1.0 - 0.5
    scale_dome = np.clip(1.0 - (fu * fu * 3.4 + fv * fv * 2.8), 0.0, 1.0) ** 0.65
    # Emboss crisp diamond scale bumps + recessed scale grooves directly into relief heightfield!
    H = np.clip(H + scale_region * (scale_dome * 0.11 - 0.035), 0.0, 1.0)
    M_scales = scale_region * scale_dome

    # 8. Incise authentic glazed-brick mortar joints RIGHT ACROSS the relief!
    brick_m, brick_t = _brick_grid_overlay(h, w, rows=11, cols=7, seed=303)
    body_mask = smoothstep(0.08, 0.22, H)
    # Keep background flat cobalt brick at H_bg ~ 0.08, animal rises to 0.80-1.00!
    H_relief = body_mask * (0.28 + H * 0.68) * (0.86 + 0.14 * brick_m) + (1.0 - body_mask) * (0.08 * brick_m)
    H_relief = np.clip(H_relief, 0.0, 1.0)

    # Polychrome Pergamon Ishtar Gate glazed ceramic palette!
    # Background: deep cobalt brick matching the tower wall
    n_g = tileable_noise(h, w, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=313)
    bg_r = (0.065 * brick_t * brick_m + 0.15 * (1 - brick_m)) * (0.93 + 0.14 * n_g)
    bg_g = (0.205 * brick_t * brick_m + 0.17 * (1 - brick_m)) * (0.93 + 0.14 * n_g)
    bg_b = (0.520 * brick_t * brick_m + 0.23 * (1 - brick_m)) * (0.93 + 0.14 * n_g)

    # Animal glaze: warm antique cream-gold / honey-ochre glazed terracotta-ceramic with scale highlight & subtle dark outline
    edge_out = smoothstep(0.08, 0.20, H) * (1.0 - smoothstep(0.24, 0.42, H))
    ar = (0.78 + 0.13 * M_scales) * brick_t * (0.94 + 0.12 * n_g)
    ag = (0.61 + 0.14 * M_scales) * brick_t * (0.94 + 0.12 * n_g)
    ab = (0.29 + 0.10 * M_scales) * brick_t * (0.94 + 0.12 * n_g)

    # Apply turquoise glazed-brick accents (neck crest, stinger, feathered thigh shading)
    tq = np.clip(M_turq, 0.0, 1.0)
    ar = ar * (1.0 - tq * 0.72) + 0.18 * (tq * 0.72)
    ag = ag * (1.0 - tq * 0.40) + 0.46 * (tq * 0.40)
    ab = ab * (1.0 - tq * 0.75) + 0.58 * (tq * 0.75)
    # Apply ivory-cream glaze (horn, claws/talons, forked tongue)
    iv = np.clip(M_ivory, 0.0, 1.0)
    ar = ar * (1.0 - iv * 0.65) + 0.90 * (iv * 0.65)
    ag = ag * (1.0 - iv * 0.65) + 0.82 * (iv * 0.65)
    ab = ab * (1.0 - iv * 0.65) + 0.62 * (iv * 0.65)
    # Apply subtle dark glazed contour outline & eye (authentic black-manganese glazed linework of Ishtar Gate!)
    dk = np.clip(M_dark + edge_out * 0.42 + (1.0 - brick_m) * 0.45, 0.0, 0.85)
    ar *= (1.0 - dk * 0.55)
    ag *= (1.0 - dk * 0.55)
    ab *= (1.0 - dk * 0.45)

    albedo = np.stack([
        bg_r * (1.0 - body_mask) + ar * body_mask,
        bg_g * (1.0 - body_mask) + ag * body_mask,
        bg_b * (1.0 - body_mask) + ab * body_mask,
    ], axis=-1)

    return albedo, H_relief, body_mask, brick_m


def gen_ishtar_bull_half(w=1024, h=512):
    """
    Sculpt authentic Pergamon Ishtar Gate raised glazed-brick Aurochs Bull (Rīmu, facing right):
    - Powerful arched muscular bull torso, withers hump, and broad haunches
    - Stylized Babylonian curled turquoise-blue mane, dewlap, shoulder curls, and belly ringlets
    - Noble profile bull head with sweeping forward-curved horn, alert ear, sculpted eye & muzzle
    - Four articulated muscular bull legs in stately stride with split cloven dark-glazed hooves
    - Long curving tufted tail + glazed-brick mortar joints running across the relief
    """
    yy = np.linspace(0, 1, h, dtype=np.float32)
    xx = np.linspace(0, 1, w, dtype=np.float32)
    X, Y = np.meshgrid(xx * 2.0, yy)
    H = np.zeros((h, w), np.float32)
    M_turq = np.zeros((h, w), np.float32)
    M_ivory = np.zeros((h, w), np.float32)
    M_dark = np.zeros((h, w), np.float32)

    # 1. Heavy muscular bull body (arched withers/shoulder hump -> deep chest -> powerful hindquarters)
    add_ellipse(H, X, Y, 1.24, 0.44, 0.25, 0.185, -14, 0.92, flatness=0.45)  # massive chest & withers hump
    add_ellipse(H, X, Y, 0.98, 0.47, 0.28, 0.160, 2, 0.88, flatness=0.46)    # barrel ribcage
    add_ellipse(H, X, Y, 0.69, 0.47, 0.20, 0.155, 10, 0.90, flatness=0.46)   # muscular rump/haunch
    # Thick arched bull neck
    add_ellipse(H, X, Y, 1.41, 0.36, 0.145, 0.115, -24, 0.88, flatness=0.48)

    # 2. Noble bull head in profile facing right + sweeping forward-curved horn + alert ear!
    add_ellipse(H, X, Y, 1.54, 0.31, 0.088, 0.068, 18, 0.90, flatness=0.48)
    add_capsule(H, X, Y, 1.56, 0.32, 1.675, 0.388, 0.050, 0.030, 0.88, 0.80)  # tapered bovine muzzle
    # Sweeping forward-curved conical Babylonian bull horn!
    add_polyline_tube(H, X, Y,
        [(1.535, 0.255), (1.595, 0.215), (1.670, 0.205), (1.725, 0.155)],
        [0.025, 0.021, 0.015, 0.007], [0.88, 0.88, 0.86, 0.80])
    add_polyline_tube(M_turq, X, Y,
        [(1.535, 0.255), (1.595, 0.215), (1.670, 0.205), (1.725, 0.155)],
        [0.030, 0.025, 0.018, 0.010], [0.9, 0.9, 0.85, 0.7])
    # Alert sculpted ear tucked behind horn base
    add_ellipse(H, X, Y, 1.485, 0.255, 0.032, 0.016, -28, 0.80)
    # Sculpted eye brow + dark eye + nostril
    add_ellipse(H, X, Y, 1.585, 0.312, 0.020, 0.014, 12, 0.95)
    add_ellipse(M_dark, X, Y, 1.588, 0.312, 0.010, 0.009, 0, 1.0)
    add_ellipse(M_dark, X, Y, 1.672, 0.388, 0.011, 0.008, 0, 0.8)

    # 3. Stylized Babylonian CURLED HAIR RINGLETS (turquoise-blue glazed ringlets on mane, dewlap, shoulder, belly!)
    curl_centers = [
        # Neck crest & forehead curls
        (1.44, 0.27), (1.39, 0.26), (1.33, 0.27), (1.27, 0.28),
        # Deep hanging dewlap & brisket ringlets
        (1.45, 0.44), (1.41, 0.49), (1.37, 0.54), (1.33, 0.58),
        # Shoulder curl band
        (1.26, 0.42), (1.23, 0.47), (1.21, 0.52),
        # Belly fringe ringlets
        (1.12, 0.59), (1.04, 0.60), (0.96, 0.60), (0.88, 0.59), (0.80, 0.58),
    ]
    for cx, cy in curl_centers:
        add_ellipse(H, X, Y, cx, cy, 0.032, 0.028, 0, 0.94, flatness=0.55)
        # Spiral ringlet dimple inside each curl
        add_ellipse(H, X, Y, cx, cy, 0.014, 0.012, 0, 0.08, mode='sub', flatness=0.7)
        add_ellipse(M_turq, X, Y, cx, cy, 0.036, 0.032, 0, 1.0, flatness=0.35)

    # 4. FOUR ARTICULATED MUSCULAR BULL LEGS + SPLIT CLOVEN HOOVES!
    # Near (leading) front leg
    add_ellipse(H, X, Y, 1.28, 0.55, 0.085, 0.092, 10, 0.90)
    add_polyline_tube(H, X, Y,
        [(1.29, 0.59), (1.35, 0.72), (1.38, 0.845)],
        [0.056, 0.036, 0.028], [0.88, 0.85, 0.84])
    # Knee joint & fetlock + split cloven hoof!
    add_ellipse(H, X, Y, 1.35, 0.72, 0.040, 0.030, 0, 0.88)
    add_capsule(H, X, Y, 1.375, 0.845, 1.425, 0.890, 0.028, 0.026, 0.84)
    add_capsule(M_dark, X, Y, 1.375, 0.850, 1.430, 0.892, 0.030, 0.028, 0.95)
    # Far (trailing) front leg
    add_polyline_tube(H, X, Y,
        [(1.18, 0.59), (1.15, 0.72), (1.13, 0.850)],
        [0.050, 0.033, 0.026], [0.76, 0.74, 0.74])
    add_capsule(H, X, Y, 1.13, 0.850, 1.175, 0.890, 0.025, 0.024, 0.75)
    add_capsule(M_dark, X, Y, 1.13, 0.855, 1.180, 0.892, 0.027, 0.026, 0.90)

    # Near (leading) hind leg
    add_ellipse(H, X, Y, 0.72, 0.56, 0.095, 0.105, -12, 0.90)
    add_polyline_tube(H, X, Y,
        [(0.72, 0.61), (0.68, 0.73), (0.74, 0.850)],
        [0.055, 0.034, 0.027], [0.88, 0.84, 0.84])
    add_capsule(H, X, Y, 0.74, 0.850, 0.790, 0.890, 0.026, 0.025, 0.84)
    add_capsule(M_dark, X, Y, 0.74, 0.855, 0.795, 0.892, 0.028, 0.027, 0.95)
    # Far (trailing) hind leg
    add_ellipse(H, X, Y, 0.61, 0.57, 0.080, 0.090, -16, 0.76)
    add_polyline_tube(H, X, Y,
        [(0.59, 0.62), (0.52, 0.74), (0.56, 0.855)],
        [0.048, 0.031, 0.025], [0.75, 0.73, 0.73])
    add_capsule(H, X, Y, 0.56, 0.855, 0.608, 0.892, 0.024, 0.023, 0.74)
    add_capsule(M_dark, X, Y, 0.56, 0.858, 0.612, 0.894, 0.026, 0.025, 0.90)

    # 5. Long curving bull tail with turquoise curled tuft!
    add_polyline_tube(H, X, Y,
        [(0.51, 0.45), (0.44, 0.53), (0.42, 0.66), (0.435, 0.78)],
        [0.028, 0.022, 0.018, 0.026], [0.80, 0.78, 0.76, 0.80])
    add_ellipse(H, X, Y, 0.44, 0.805, 0.032, 0.045, -8, 0.82)
    add_ellipse(M_turq, X, Y, 0.44, 0.805, 0.036, 0.050, -8, 0.95)

    # Subtle muscular rib & shoulder modelling
    add_ellipse(H, X, Y, 1.00, 0.46, 0.14, 0.08, 0, 0.05, mode='add')

    # 6. Glazed-brick mortar joints incised straight across the bull relief!
    brick_m, brick_t = _brick_grid_overlay(h, w, rows=11, cols=7, seed=409)
    body_mask = smoothstep(0.08, 0.22, H)
    H_relief = body_mask * (0.28 + H * 0.68) * (0.86 + 0.14 * brick_m) + (1.0 - body_mask) * (0.08 * brick_m)
    H_relief = np.clip(H_relief, 0.0, 1.0)

    n_g = tileable_noise(h, w, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=419)
    bg_r = (0.065 * brick_t * brick_m + 0.15 * (1 - brick_m)) * (0.93 + 0.14 * n_g)
    bg_g = (0.205 * brick_t * brick_m + 0.17 * (1 - brick_m)) * (0.93 + 0.14 * n_g)
    bg_b = (0.520 * brick_t * brick_m + 0.23 * (1 - brick_m)) * (0.93 + 0.14 * n_g)

    edge_out = smoothstep(0.08, 0.20, H) * (1.0 - smoothstep(0.24, 0.42, H))
    # Warm golden-ochre/honey terracotta glazed bull hide
    ar = 0.78 * brick_t * (0.93 + 0.14 * n_g)
    ag = 0.56 * brick_t * (0.93 + 0.14 * n_g)
    ab = 0.24 * brick_t * (0.93 + 0.14 * n_g)

    tq = np.clip(M_turq, 0.0, 1.0)
    ar = ar * (1.0 - tq * 0.78) + 0.14 * (tq * 0.78)
    ag = ag * (1.0 - tq * 0.42) + 0.42 * (tq * 0.42)
    ab = ab * (1.0 - tq * 0.80) + 0.62 * (tq * 0.80)

    dk = np.clip(M_dark + edge_out * 0.42 + (1.0 - brick_m) * 0.45, 0.0, 0.88)
    ar *= (1.0 - dk * 0.62)
    ag *= (1.0 - dk * 0.62)
    ab *= (1.0 - dk * 0.52)

    albedo = np.stack([
        bg_r * (1.0 - body_mask) + ar * body_mask,
        bg_g * (1.0 - body_mask) + ag * body_mask,
        bg_b * (1.0 - body_mask) + ab * body_mask,
    ], axis=-1)

    return albedo, H_relief, body_mask, brick_m


def process_ishtar_plate(plate_path, w=1024, h=512):
    """
    Convert an orthographic Pergamon glazed-brick animal relief plate into:
    - Colour-harmonized cobalt-blue & warm golden-ochre glazed ceramic albedo
    - True 3D sculptural relief heightmap (animal body rises smoothly proud of the cobalt brick wall,
      with crisp brick mortar joints and scale/curl micro-relief preserved!)
    - Tangent-space normal map + ORM map
    """
    im = Image.open(plate_path).convert('RGB')
    # Fit full height cleanly with subtle horizontal cobalt-brick margin extension (so horn tips & hooves NEVER touch edges!)
    iw, ih = im.size
    # Resize height to h (preserving full animal + top/bottom cobalt courses!), pad left & right symmetrically with mirrored edge bricks
    new_w = int(round(iw * (h / float(ih))))
    im_s = im.resize((min(w, new_w), h), Image.LANCZOS)
    if im_s.size[0] < w:
        pad_total = w - im_s.size[0]
        pl = pad_total // 2
        pr = pad_total - pl
        a_src = np.asarray(im_s, np.uint8)
        left_pad = a_src[:, :pl, :][:, ::-1, :]
        right_pad = a_src[:, -pr:, :][:, ::-1, :]
        arr = np.concatenate([left_pad, a_src, right_pad], axis=1).astype(np.float32) / 255.0
    else:
        im_s = im.resize((w, h), Image.LANCZOS)
        arr = np.asarray(im_s, np.float32) / 255.0

    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Segment raised golden/ochre/ivory/turquoise animal relief vs cobalt-blue background wall!
    # Background bricks have b > r + 0.08; warm animal bricks have r >= b - 0.02 (plus turquoise accents attached to warm body)
    warm_score = smoothstep(-0.04, 0.14, r - b)
    # Include turquoise-teal curls/horn/claws that sit directly on/bordering the warm animal body
    turq_score = smoothstep(0.05, 0.20, g - r) * smoothstep(0.28, 0.48, g) * smoothstep(0.0, 0.18, b - r)
    warm_dil = blur_f(warm_score, 14.0)
    animal_raw = np.clip(warm_score + turq_score * smoothstep(0.08, 0.35, warm_dil), 0.0, 1.0)
    # Close tiny brick-mortar gaps inside the animal silhouette so the whole creature rises as a solid brick-relief mass!
    animal_fill = smoothstep(0.18, 0.55, blur_f(animal_raw, 4.5))
    animal_mask = np.maximum(animal_raw, animal_fill * smoothstep(0.12, 0.45, blur_f(animal_raw, 9.0)))
    # Smooth outer relief bevel edge (authentic molded brick relief slope!)
    relief_base = blur_f(animal_mask, 3.0)

    # Extract brick mortar joints & fine scale/curl micro-relief from local luminance contrast
    luma_med = blur_f(luma, 10.0)
    micro = np.clip((luma - luma_med) * 2.2, -0.35, 0.35)
    # Dark mortar grooves are sharp local luminance dips across BOTH background and animal!
    mortar_dip = np.clip((luma_med - luma - 0.04) * 3.5, 0.0, 1.0)

    # True 3D sculptural relief heightmap: background flat cobalt bricks ~0.10, raised animal ~0.35..0.95!
    H_disp = np.clip(relief_base * (0.65 + 0.35 * smoothstep(0.18, 0.65, blur_f(animal_mask, 16.0))), 0.0, 1.0)
    H_nrm = np.clip(0.14 + H_disp * 0.68 + micro * 0.28 - mortar_dip * 0.16, 0.0, 1.0)

    # Harmonize background cobalt blue slightly deeper & richer to match our cobalt_brick_albedo.png seamlessly!
    bg_mask = 1.0 - animal_mask
    hr = r * (1.0 - bg_mask * 0.28)
    hg = g * (1.0 - bg_mask * 0.12)
    hb = np.clip(b * (1.0 + bg_mask * 0.24), 0.0, 1.0)
    # Slightly enrich golden relief glaze against the rich cobalt wall
    hr = np.clip(hr * (1.0 + animal_mask * 0.07), 0.0, 1.0)
    hg = np.clip(hg * (1.0 + animal_mask * 0.03), 0.0, 1.0)
    albedo = np.stack([hr, hg, hb], axis=-1)

    return albedo, H_disp, H_nrm, animal_mask, mortar_dip


def gen_ishtar_relief_atlas(out_dir, dragon_plate=None, bull_plate=None):
    """Pack Mušḫuššu Dragon (top half, V=[0,0.5]) and Aurochs Bull (bottom half, V=[0.5,1.0]) into a 1024x1024 glazed-brick atlas."""
    if dragon_plate and os.path.exists(dragon_plate) and bull_plate and os.path.exists(bull_plate):
        d_alb, d_disp, d_Hn, d_m, d_mort = process_ishtar_plate(dragon_plate, 1024, 512)
        b_alb, b_disp, b_Hn, b_m, b_mort = process_ishtar_plate(bull_plate, 1024, 512)
        alb = np.concatenate([d_alb, b_alb], axis=0)
        n_top = np.asarray(height_to_normal(d_Hn, strength=11.0, wrap=False))
        n_bot = np.asarray(height_to_normal(b_Hn, strength=11.0, wrap=False))
        mort = np.concatenate([d_mort, b_mort], axis=0)
        am = np.concatenate([d_m, b_m], axis=0)
        ao = np.clip(0.96 - mort * 0.34, 0.55, 1.0)
        rough = np.clip(0.44 + mort * 0.48, 0.38, 0.94)
        metal = np.clip(am * (1.0 - mort) * 0.08, 0.0, 0.10)
    else:
        d_alb, d_disp, d_m, d_bm = gen_ishtar_dragon_half(1024, 512)
        b_alb, b_disp, b_m, b_bm = gen_ishtar_bull_half(1024, 512)
        alb = np.concatenate([d_alb, b_alb], axis=0)
        n_top = np.asarray(height_to_normal(d_disp, strength=14.0, wrap=False))
        n_bot = np.asarray(height_to_normal(b_disp, strength=14.0, wrap=False))
        bm = np.concatenate([d_bm, b_bm], axis=0)
        am = np.concatenate([d_m, b_m], axis=0)
        ao = np.clip(0.68 + 0.32 * bm, 0.45, 1.0)
        rough = np.clip(0.94 - 0.52 * bm, 0.38, 0.96)
        metal = np.clip(am * bm * 0.08, 0.0, 0.10)

    im_alb = Image.fromarray(np.clip(alb * 255.0, 0, 255).astype(np.uint8))
    im_nrm = Image.fromarray(np.concatenate([n_top, n_bot], axis=0))
    im_orm = Image.fromarray(np.clip(np.stack([ao, rough, metal], axis=-1) * 255.0, 0, 255).astype(np.uint8))

    im_alb.save(os.path.join(out_dir, 'ishtar_relief_albedo.png'))
    im_nrm.save(os.path.join(out_dir, 'ishtar_relief_normal.png'))
    im_orm.save(os.path.join(out_dir, 'ishtar_relief_orm.png'))

    d_small = np.asarray(Image.fromarray(np.clip(d_disp * 255.0, 0, 255).astype(np.uint8)).resize((128, 64), Image.LANCZOS), np.float32) / 255.0
    b_small = np.asarray(Image.fromarray(np.clip(b_disp * 255.0, 0, 255).astype(np.uint8)).resize((128, 64), Image.LANCZOS), np.float32) / 255.0
    np.save(os.path.join(out_dir, 'dragon_height.npy'), d_small)
    np.save(os.path.join(out_dir, 'bull_height.npy'), b_small)
    return im_alb, im_nrm, im_orm


def render_lit_preview(albedo_im, normal_im, out_path, light_dir=(-0.45, 0.55, 0.70), emissive_im=None):
    """Render a quick shaded 3D relighting proof image so we can inspect relief carving quality directly."""
    alb = np.asarray(albedo_im.convert('RGB'), np.float32) / 255.0
    nrm = np.asarray(normal_im.convert('RGB'), np.float32) / 255.0 * 2.0 - 1.0
    ld = np.array(light_dir, np.float32)
    ld /= np.linalg.norm(ld)
    ndotl = np.clip(nrm[:, :, 0] * ld[0] + nrm[:, :, 1] * ld[1] + nrm[:, :, 2] * ld[2], 0.0, 1.0)
    lit = alb * (0.34 + 0.92 * ndotl[:, :, None])
    if emissive_im is not None:
        em = np.asarray(emissive_im.convert('RGB'), np.float32) / 255.0
        lit = lit + em * 1.15
    Image.fromarray(np.clip(lit * 255.0, 0, 255).astype(np.uint8)).save(out_path)


def gen_limestone_floor(out_dir, size=1024):
    """
    Generate pale worn desert limestone/sandstone 7x8 battle floor PBR maps:
    - Mapped directly to exact board bounds X=[-3.50, 3.50] (7 cols), Z=[-4.238, 4.238] (8 rows + 0.5m midline).
    - Calm, luminous pale warm worn limestone so dark red and black champions pop clearly on a 390px phone.
    - Subtle faint inlaid square lines framing every 1m x 1m battle tile + delicate double-line midline band.
    - Strictly matte stone (roughness 0.90-0.96, metalness 0) with zero harsh glare or muddy dark patches.
    """
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    U, V_img = np.meshgrid(xx, yy)
    # World coordinates on board: gx in [-3.5, 3.5], gz in [-4.238, 4.238] (symmetric in Z!)
    gx = U * 7.0 - 3.5
    gz = (1.0 - V_img) * 8.476 - 4.238

    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.50, 0.32, 0.18), seed=501)
    n_mid = tileable_noise(size, size, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=509)
    n_fine = tileable_noise(size, size, freqs=(64, 128, 256), weights=(0.40, 0.35, 0.25), seed=521)
    # Subtle horizontal sedimentary limestone strata veining
    strata = tileable_noise(size, size, freqs=(4, 12, 24), weights=(0.5, 0.3, 0.2), seed=541)
    strata_w = 0.5 + 0.5 * np.sin((gx * 0.85 + gz * 0.32 + strata * 1.8) * math.pi)

    # Exact 7 columns (X = -3.5, -2.5, ..., +3.5) and 8 rows + 0.5m midline (Z = -4.238, -3.25, -2.25, -1.25, -0.25, +0.25, +1.25, +2.25, +3.25, +4.238)
    col_edges = np.array([-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5], np.float32)
    row_edges = np.array([-4.238, -3.25, -2.25, -1.25, -0.25, 0.25, 1.25, 2.25, 3.25, 4.238], np.float32)

    # Distance to nearest column edge and nearest row edge (in meters)
    dx_edge = np.min(np.abs(gx[:, :, None] - col_edges[None, None, :]), axis=2)
    dz_edge = np.min(np.abs(gz[:, :, None] - row_edges[None, None, :]), axis=2)
    d_joint = np.minimum(dx_edge, dz_edge)

    # Subtle per-flagstone warm tone variation (kept super gentle: +/-2.5% so floor stays calm!)
    rng = np.random.default_rng(577)
    ci = np.clip(np.searchsorted(col_edges, gx, side='right') - 1, 0, len(col_edges) - 2)
    ri = np.clip(np.searchsorted(row_edges, gz, side='right') - 1, 0, len(row_edges) - 2)
    tile_luma = rng.uniform(0.972, 1.028, (len(row_edges) - 1, len(col_edges) - 1)).astype(np.float32)[ri, ci]
    tile_warm = rng.uniform(-0.015, 0.015, (len(row_edges) - 1, len(col_edges) - 1)).astype(np.float32)[ri, ci]

    # Organic hand-worn wobble on stone joints and inlaid lines (~3mm natural chiselled wobble)
    wob = (n_mid - 0.5) * 0.008
    # 1. Primary pale sandstone/taupe chiselled paving joint along every tile edge (~2.4cm soft worn groove)
    joint_groove = np.exp(-((np.maximum(0.0, d_joint + wob)) / 0.014) ** 2)
    # Exclude extreme outer border (already framed by court__sandstone curb)
    inner_mask = (np.abs(gx) < 3.44) & (np.abs(gz) < 4.18)
    joint_groove = joint_groove * inner_mask

    # 2. Faint inlaid square lines inside each 1m x 1m battle square (inset 5.5cm from tile edges, ~1.2cm hairline!)
    in_midline = np.abs(gz) < 0.25
    # Distance to the inset 5.5cm square frame inside each battle tile
    dx_inlay = np.abs(dx_edge - 0.058 + wob * 0.6)
    dz_inlay = np.abs(dz_edge - 0.058 + wob * 0.6)
    in_x_span = dx_edge >= 0.052
    in_z_span = dz_edge >= 0.052
    inlay_h = np.exp(-(dz_inlay / 0.009) ** 2) * in_x_span
    inlay_v = np.exp(-(dx_inlay / 0.009) ** 2) * in_z_span
    inlay_sq = np.maximum(inlay_h, inlay_v) * (~in_midline) * inner_mask
    # Soft ancient wear break along inlaid lines so they look authentically worn by centuries of footsteps!
    wear_break = 0.55 + 0.45 * smoothstep(0.20, 0.72, n_lo)
    inlay_sq *= wear_break

    # 3. Delicate ceremonial inlaid double-line along the central midline strip (Z = +/-0.175m)
    mid_inlay = np.exp(-(np.abs(np.abs(gz) - 0.175 + wob * 0.4) / 0.011) ** 2) * (np.abs(gx) < 3.38) * wear_break
    # Very subtle inlaid corner diamond dots at tile intersections
    corner_d = np.sqrt(dx_edge * dx_edge + dz_edge * dz_edge)
    corner_dot = np.exp(-(corner_d / 0.026) ** 2) * inner_mask * 0.65

    # Luminous pale worn warm limestone/sandstone base color (sRGB mean ~ [204, 186, 155] — sunlit ancient temple stone!)
    stone_tex = (0.945 + 0.080 * n_lo + 0.042 * n_mid + 0.024 * n_fine) * (0.980 + 0.040 * strata_w) * tile_luma
    base_r = np.clip((0.798 + tile_warm) * stone_tex, 0.0, 0.94)
    base_g = np.clip((0.728 + tile_warm * 0.4) * stone_tex, 0.0, 0.89)
    base_b = np.clip((0.606 - tile_warm * 0.5) * stone_tex, 0.0, 0.80)

    # Apply subtle dusty sandstone mortar in joints (warm muted sand-taupe, soft & weathered — NEVER harsh grid!)
    j_amt = np.clip(joint_groove * 0.40 * (0.72 + 0.28 * n_mid), 0.0, 0.45)
    mr, mg, mb = 0.58, 0.50, 0.39
    r = base_r * (1.0 - j_amt) + mr * j_amt
    g = base_g * (1.0 - j_amt) + mg * j_amt
    b = base_b * (1.0 - j_amt) + mb * j_amt

    # Apply faint warm inlaid square lines (delicate weathered sandstone inlay — subtle yet readable!)
    inl_amt = np.clip((inlay_sq * 0.22 + mid_inlay * 0.32 + corner_dot * 0.18), 0.0, 0.36)
    ir, ig, ib = 0.62, 0.52, 0.38
    r = r * (1.0 - inl_amt) + ir * inl_amt
    g = g * (1.0 - inl_amt) + ig * inl_amt
    b = b * (1.0 - inl_amt) + ib * inl_amt

    # Gentle weathered desert-dust warmth around outer edges near curb
    edge_dist = np.minimum(3.5 - np.abs(gx), 4.238 - np.abs(gz))
    curb_ao = 0.91 + 0.09 * smoothstep(0.0, 0.38, edge_dist)
    albedo = np.stack([r * curb_ao, g * curb_ao, b * curb_ao], axis=-1)

    # Calm subtle relief heightmap for chisel-inlaid joints & gentle travertine grain
    H = np.clip(
        0.72 + (n_mid - 0.5) * 0.09 + (n_fine - 0.5) * 0.06
        - joint_groove * 0.24 - inlay_sq * 0.10 - mid_inlay * 0.12,
        0.0, 1.0
    )

    im_alb = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), 'RGB')
    im_nrm = height_to_normal(H, strength=3.4, wrap=False)
    ao = np.clip(0.96 - joint_groove * 0.14 - inlay_sq * 0.05, 0.78, 1.0)
    rough = np.clip(0.93 + (n_mid - 0.5) * 0.05 + joint_groove * 0.03, 0.89, 0.98)
    metal = np.zeros_like(ao)
    im_orm = Image.fromarray(np.clip(np.stack([ao, rough, metal], axis=-1) * 255.0, 0, 255).astype(np.uint8), 'RGB')

    im_alb.save(os.path.join(out_dir, 'limestone_floor_albedo.png'))
    im_nrm.save(os.path.join(out_dir, 'limestone_floor_normal.png'))
    im_orm.save(os.path.join(out_dir, 'limestone_floor_orm.png'))
    return im_alb, im_nrm, im_orm


def gen_flame_texture(out_dir, size=128):
    """
    Generate rich warm golden-amber-orange fire gradient textures for sculpted 3D multi-tongue flames.
    UV convention: V=0 (bottom of image) = glowing ember base, V=1 (top of image) = licking orange-red tip;
    U wraps around flame tongues with subtle luminous vertical heat-wisp streaks. Never washes out to flat white!
    """
    yy = np.linspace(0, 1, size, dtype=np.float32)
    xx = np.linspace(0, 1, size, dtype=np.float32)
    U, Y_img = np.meshgrid(xx, yy)
    # V=0 at bottom (row size-1), V=1 at top (row 0)
    V = 1.0 - Y_img
    n_wisp = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.5, 0.35, 0.15), seed=613)
    # Vertical stretched flame streaks
    streak = 0.5 + 0.5 * np.sin((U * 6.0 + (n_wisp - 0.5) * 0.9) * math.pi)
    heat = np.clip(V + (streak - 0.5) * 0.12 + (n_wisp - 0.5) * 0.08, 0.0, 1.0)

    # Piece-wise rich natural fire spectrum:
    #   heat 0.00..0.28: bright warm amber-gold core (1.00, 0.72, 0.18) -> (1.00, 0.56, 0.09)
    #   heat 0.28..0.68: vivid fiery orange (1.00, 0.56, 0.09) -> (0.95, 0.28, 0.03)
    #   heat 0.68..1.00: deep ember crimson-orange tip (0.95, 0.28, 0.03) -> (0.62, 0.10, 0.01)
    t1 = smoothstep(0.0, 0.30, heat)
    t2 = smoothstep(0.28, 0.70, heat)
    t3 = smoothstep(0.68, 1.00, heat)

    r = 1.00 * (1 - t2) + 0.95 * t2
    r = r * (1 - t3) + 0.64 * t3
    g = 0.74 * (1 - t1) + 0.54 * t1
    g = g * (1 - t2) + 0.26 * t2
    g = g * (1 - t3) + 0.09 * t3
    b = 0.20 * (1 - t1) + 0.08 * t1
    b = b * (1 - t2) + 0.02 * t2
    b = b * (1 - t3) + 0.005 * t3

    # Subtle glowing inner-core warmth near bottom-center
    core = np.exp(-((V - 0.16) / 0.15) ** 2) * (0.7 + 0.3 * streak)
    r = np.clip(r + core * 0.08, 0.0, 1.0)
    g = np.clip(g + core * 0.18, 0.0, 0.92)
    b = np.clip(b + core * 0.12, 0.0, 0.42)

    rgb = np.stack([r, g, b], axis=-1)
    im = Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), 'RGB')
    im.save(os.path.join(out_dir, 'flame_albedo.png'))
    im.save(os.path.join(out_dir, 'flame_emissive.png'))
    return im


def gen_palm_leaf_texture(out_dir, size=256):
    """
    Generate natural sunlit Mesopotamian date-palm (Phoenix dactylifera) frond PBR maps:
    - U runs along leaflet length (0 = rachis base, 1 = tapered leaflet tip)
    - V runs across leaflet width (0..1) with crisp central midrib fold & parallel veins
    - Warm olive-emerald palm greens with sun-kissed ochre-olive rachis & dry golden tips (NOT flat grey strips!)
    """
    yy = np.linspace(0, 1, size, dtype=np.float32)
    xx = np.linspace(0, 1, size, dtype=np.float32)
    U, V = np.meshgrid(xx, yy)
    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.5, 0.3, 0.2), seed=701)
    n_hi = tileable_noise(size, size, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=719)

    # Parallel longitudinal palm frond veins + strong center rib at V=0.5
    veins = 0.5 + 0.5 * np.sin(V * 28.0 * math.pi + (n_lo - 0.5) * 0.6)
    rib = np.exp(-((V - 0.5) / 0.065) ** 2)
    tip_dry = smoothstep(0.76, 1.0, U)
    base_warm = 1.0 - smoothstep(0.0, 0.22, U)

    # Rich natural desert date-palm olive-emerald green (lush sunlit botanical tone, never washed-out grey!)
    r = 0.17 + 0.09 * n_lo + 0.03 * veins + 0.15 * rib + 0.12 * base_warm + 0.16 * tip_dry
    g = 0.33 + 0.12 * n_lo + 0.05 * veins + 0.14 * rib + 0.09 * base_warm + 0.07 * tip_dry
    b = 0.09 + 0.03 * n_lo + 0.02 * veins + 0.04 * rib + 0.02 * base_warm + 0.04 * tip_dry
    albedo = np.stack([np.clip(r, 0, 0.85), np.clip(g, 0, 0.85), np.clip(b, 0, 0.65)], axis=-1)

    H = np.clip(0.45 + 0.35 * rib + 0.12 * veins + (n_hi - 0.5) * 0.06, 0.0, 1.0)
    im_alb = Image.fromarray(np.clip(albedo * 255.0, 0, 255).astype(np.uint8), 'RGB')
    im_nrm = height_to_normal(H, strength=4.5, wrap=True)
    ao = np.clip(0.84 + 0.16 * (1.0 - np.abs(V - 0.5) * 1.4), 0.72, 1.0)
    rough = np.clip(0.78 - 0.10 * rib + (n_hi - 0.5) * 0.08, 0.62, 0.90)
    metal = np.zeros_like(ao)
    im_orm = Image.fromarray(np.clip(np.stack([ao, rough, metal], axis=-1) * 255.0, 0, 255).astype(np.uint8), 'RGB')

    im_alb.save(os.path.join(out_dir, 'palm_leaf_albedo.png'))
    im_nrm.save(os.path.join(out_dir, 'palm_leaf_normal.png'))
    im_orm.save(os.path.join(out_dir, 'palm_leaf_orm.png'))
    return im_alb, im_nrm, im_orm


def _build_single_stele_strip(w, h, plate_path, seed, n_cols=7):
    """Build one complete carved diorite stele (upper relief lunette + lower dense cuneiform columns)."""
    yy = np.linspace(0, 1, h, dtype=np.float32)
    xx = np.linspace(0, 1, w, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    U, V = X, Y * 2.0

    D_cune = np.zeros((h, w), np.float32)
    rng = np.random.default_rng(seed)
    D_cune += np.exp(-((V - 0.995) / 0.008) ** 2) * smoothstep(0.05, 0.08, U) * smoothstep(0.95, 0.92, U) * 0.65

    col_edges = np.linspace(0.08, 0.92, n_cols + 1)
    for xe in col_edges:
        D_cune = np.maximum(D_cune, np.exp(-((U - xe) / 0.0032) ** 2) * smoothstep(1.00, 1.02, V) * smoothstep(1.95, 1.93, V) * 0.55)

    for ci in range(n_cols):
        col_w = col_edges[ci + 1] - col_edges[ci]
        y_cur = 0.520
        while y_cur < 0.956:
            n_signs = int(rng.integers(2, 4))
            for si in range(n_signs):
                sx = col_edges[ci] + col_w * (0.18 + 0.64 * (si + 0.5) / n_signs) + float(rng.uniform(-0.004, 0.004))
                sy = y_cur + float(rng.uniform(-0.0022, 0.0022))
                sc = float(rng.uniform(0.0155, 0.0205))
                stamp_cuneiform_sign(D_cune, X, Y, sx, sy, sc, rng, depth=float(rng.uniform(0.65, 1.0)))
            y_cur += float(rng.uniform(0.0165, 0.0205))

    stone_n = tileable_noise(h, w, freqs=(8, 24, 64), weights=(0.40, 0.35, 0.25), seed=seed + 19)

    if plate_path and os.path.exists(plate_path):
        pl = Image.open(plate_path).convert('RGB').resize((w, w), Image.LANCZOS)
        pl_arr = np.asarray(pl, np.float32) / 255.0
        pl_luma = 0.299 * pl_arr[:, :, 0] + 0.587 * pl_arr[:, :, 1] + 0.114 * pl_arr[:, :, 2]
        hi_blur = blur_f(pl_luma, 2.0)
        lo_blur = blur_f(pl_luma, 22.0)
        bg_med = float(np.percentile(pl_luma[12:90, 12:w - 12], 45))
        # Harmonize mean diorite luminance across all 3 stelae so they belong to the same ancient basalt quarry!
        target_med = 0.31
        gain = np.clip(target_med / max(0.12, bg_med), 0.78, 1.28)
        pl_arr = np.clip(pl_arr * gain, 0.0, 1.0)
        pl_luma = 0.299 * pl_arr[:, :, 0] + 0.587 * pl_arr[:, :, 1] + 0.114 * pl_arr[:, :, 2]
        bg_med = float(np.percentile(pl_luma[12:90, 12:w - 12], 45))

        px_grid, py_grid = np.meshgrid(np.linspace(0, 1, w, dtype=np.float32), np.linspace(0, 1, w, dtype=np.float32))
        fig_box = smoothstep(0.05, 0.12, px_grid) * smoothstep(0.95, 0.88, px_grid) * smoothstep(0.05, 0.12, py_grid) * smoothstep(0.94, 0.86, py_grid)
        rel_detail = np.clip((hi_blur - lo_blur) * 2.2 + (hi_blur - bg_med) * 1.15, -0.35, 0.85)
        H_top = np.clip(0.32 + fig_box * (0.28 + 0.45 * np.clip(rel_detail + 0.25, 0.0, 1.0)), 0.0, 1.0)

        bot_rgb = pl_arr[int(w * 0.90):int(w * 0.98), int(w * 0.10):int(w * 0.90)].mean(axis=(0, 1))
        low_alb = np.zeros((h - w, w, 3), np.float32)
        sn_low = stone_n[w:, :]
        dc_low = D_cune[w:, :]
        for ch in range(3):
            base_c = bot_rgb[ch] * (0.86 + 0.28 * sn_low)
            dust_c = (0.58 if ch == 0 else (0.53 if ch == 1 else 0.45))
            low_alb[:, :, ch] = base_c * (1.0 - dc_low * 0.55) + dust_c * (dc_low * 0.52)
        albedo = np.concatenate([pl_arr, low_alb], axis=0)
        blend_rows = 24
        for k in range(blend_rows):
            t = k / float(blend_rows)
            r_idx = w - blend_rows + k
            albedo[r_idx] = albedo[r_idx] * (1.0 - t * 0.35) + bot_rgb[None, :] * (t * 0.35)
        albedo = np.clip(np.power(np.clip(albedo, 0.0, 1.0), 0.90) * 1.08, 0.0, 1.0)

        H_bot = np.clip(0.32 - D_cune[w:, :] * 0.28 + (sn_low - 0.5) * 0.03, 0.0, 1.0)
        H_final = np.concatenate([H_top, H_bot], axis=0)
        H_nrm = np.concatenate([
            np.clip(0.45 + (pl_luma - bg_med) * 0.55 + (hi_blur - lo_blur) * 0.65, 0.0, 1.0),
            H_bot
        ], axis=0)
        ao = np.clip(0.82 + (H_final - 0.32) * 0.45 - D_cune * 0.28, 0.42, 1.0)
        rough = np.clip(0.76 - np.clip(H_final - 0.32, 0.0, 0.6) * 0.38 + D_cune * 0.16, 0.44, 0.92)
        h_disp = np.clip((H_final - 0.32) / 0.68, 0.0, 1.0)
    else:
        H_final = np.clip(0.30 - D_cune * 0.25 + (stone_n - 0.5) * 0.04, 0.0, 1.0)
        H_nrm = H_final
        base = 0.24 + (stone_n - 0.5) * 0.06
        albedo = np.stack([base, base * 0.96, base * 0.90], axis=-1)
        ao = np.ones_like(H_final) * 0.90
        rough = np.ones_like(H_final) * 0.72
        h_disp = np.zeros_like(H_final)

    nrm = np.asarray(height_to_normal(H_nrm, strength=9.5, wrap=False))
    orm = np.clip(np.stack([ao, rough, np.zeros_like(ao)], axis=-1) * 255.0, 0, 255).astype(np.uint8)
    alb_u8 = np.clip(albedo * 255.0, 0, 255).astype(np.uint8)
    h_small = np.asarray(Image.fromarray(np.clip(h_disp * 255.0, 0, 255).astype(np.uint8)).resize((64, 128), Image.LANCZOS), np.float32) / 255.0
    return alb_u8, nrm, orm, h_small


def gen_sun_court_stelae_atlas(out_dir, left_plate=None, center_plate=None, right_plate=None):
    """
    Pack THREE genuinely DIFFERENT carved Mesopotamian diorite law stelae side-by-side into a 1536x1024 atlas:
      Col 0 (U 0.000..0.333): Left Stele   — Sippar Shamash Solar Disc, Law-Priests & Balance Scales
      Col 1 (U 0.333..0.667): Center Stele — Louvre Code of Hammurabi before Enthroned Shamash
      Col 2 (U 0.667..1.000): Right Stele  — Ur-Nammu Libation before Enthroned Goddess Nisaba
    """
    albs, nrms, orms = [], [], []
    specs = [
        ('stele_left_h.npy',   left_plate,   773, 6),
        ('stele_center_h.npy', center_plate, 771, 7),
        ('stele_right_h.npy',  right_plate,  779, 6),
    ]
    for h_file, plate, seed, ncols in specs:
        a, n, o, hs = _build_single_stele_strip(512, 1024, plate, seed=seed, n_cols=ncols)
        albs.append(a)
        nrms.append(n)
        orms.append(o)
        np.save(os.path.join(out_dir, h_file), hs)

    im_alb = Image.fromarray(np.concatenate(albs, axis=1), 'RGB')
    im_nrm = Image.fromarray(np.concatenate(nrms, axis=1), 'RGB')
    im_orm = Image.fromarray(np.concatenate(orms, axis=1), 'RGB')
    im_alb.save(os.path.join(out_dir, 'sun_stelae_albedo.png'))
    im_nrm.save(os.path.join(out_dir, 'sun_stelae_normal.png'))
    im_orm.save(os.path.join(out_dir, 'sun_stelae_orm.png'))
    return im_alb, im_nrm, im_orm


def generate_all_art(out_dir, preview=False, hammurabi_plate=None, shamash_plate=None, urnammu_plate=None, dragon_plate=None, bull_plate=None):
    os.makedirs(out_dir, exist_ok=True)
    eb_a, eb_n, _ = gen_earthen_brick(out_dir)
    cb_a, cb_n, _ = gen_cobalt_brick(out_dir)
    fl_a, fl_n, _ = gen_limestone_floor(out_dir)
    gen_flame_texture(out_dir)
    gen_palm_leaf_texture(out_dir)
    st_a, st_n, _ = gen_sun_court_stelae_atlas(
        out_dir, left_plate=shamash_plate, center_plate=hammurabi_plate, right_plate=urnammu_plate
    )
    tb_a, tb_n, _, tb_e = gen_tablet_of_destinies(out_dir)
    is_a, is_n, _ = gen_ishtar_relief_atlas(out_dir, dragon_plate=dragon_plate, bull_plate=bull_plate)
    print(f'Generated all procedural PBR art maps in {out_dir}')
    if preview:
        render_lit_preview(st_a, st_n, os.path.join(out_dir, 'preview_sun_stelae.png'))
        render_lit_preview(fl_a, fl_n, os.path.join(out_dir, 'preview_limestone_floor.png'))
        render_lit_preview(tb_a, tb_n, os.path.join(out_dir, 'preview_tablet.png'), emissive_im=tb_e)
        render_lit_preview(is_a, is_n, os.path.join(out_dir, 'preview_ishtar_reliefs.png'))
        render_lit_preview(cb_a, cb_n, os.path.join(out_dir, 'preview_cobalt_brick.png'))
        render_lit_preview(eb_a, eb_n, os.path.join(out_dir, 'preview_earthen_brick.png'))
        print('Saved lit proof previews in', out_dir)


# ==============================================================================
# Floor calming & arena-specific WebP packing transforms
# ==============================================================================
def calm_floor_albedo(im, gamma=1.18, tint=(0.86, 0.79, 0.70), flatten=0.62):
    """Calm busy blotches on ritual-stone floors while keeping warm stone texture so champions pop."""
    im_rgb = im.convert('RGB')
    soft = im_rgb.filter(ImageFilter.GaussianBlur(6.0))
    a = np.asarray(im_rgb, np.float32) / 255.0
    s = np.asarray(soft, np.float32) / 255.0
    mean = a.mean(axis=(0, 1), keepdims=True)
    # Remove loud dark/bright blotches, keep quiet subtle stone micro-texture
    high_freq = a - s
    calm = mean * flatten + s * (1.0 - flatten) + high_freq * 0.42
    calm = np.power(np.clip(calm, 0.0, 1.0), gamma)
    calm[:, :, 0] *= tint[0]
    calm[:, :, 1] *= tint[1]
    calm[:, :, 2] *= tint[2]
    return Image.fromarray(np.clip(calm * 255.0, 0, 255).astype(np.uint8), 'RGB')


def calm_floor_normal(im, keep=0.45):
    """Soften floor normal bumps so grazing sunlight never creates noisy floor chatter."""
    a = np.asarray(im.convert('RGB'), np.float32)
    flat = np.array([128.0, 128.0, 255.0], np.float32)
    out = flat * (1.0 - keep) + a * keep
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGB')


def matte_floor_orm(im):
    a = np.asarray(im.convert('RGB'), np.uint8).copy()
    a[:, :, 0] = np.maximum(a[:, :, 0], 215)   # calm AO variation
    a[:, :, 1] = np.maximum(a[:, :, 1], 244)   # strictly matte stone (zero glare)
    a[:, :, 2] = 0
    return Image.fromarray(a, 'RGB')


def load_replacement(art_dir, filename, tint=None):
    p = os.path.join(art_dir, filename)
    im = Image.open(p).convert('RGB')
    if tint is not None:
        a = np.asarray(im, np.float32) / 255.0
        a[:, :, 0] *= tint[0]
        a[:, :, 1] *= tint[1]
        a[:, :, 2] *= tint[2]
        im = Image.fromarray(np.clip(a * 255.0, 0, 255).astype(np.uint8), 'RGB')
    return im


def warm_guardian_stone(im):
    a = np.asarray(im.convert('RGB'), np.float32) / 255.0
    a = np.power(np.clip(a, 0, 1), 0.96)
    a[:, :, 0] *= 1.18
    a[:, :, 1] *= 1.03
    a[:, :, 2] *= 0.78
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), 'RGB')


def rich_lapis(im):
    a = np.asarray(im.convert('RGB'), np.float32) / 255.0
    a = np.power(np.clip(a, 0, 1), 0.82)
    a[:, :, 0] *= 0.72
    a[:, :, 1] *= 1.12
    a[:, :, 2] *= 1.48
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), 'RGB')


def darken_hair_mat(m):
    pbr = m.setdefault('pbrMetallicRoughness', {})
    pbr['baseColorFactor'] = [0.16, 0.12, 0.09, 1.0]
    pbr['roughnessFactor'] = 0.86
    pbr['metallicFactor'] = 0.0


def warm_skin_mat(m):
    pbr = m.setdefault('pbrMetallicRoughness', {})
    pbr['baseColorFactor'] = [0.80, 0.62, 0.47, 1.0]
    pbr['roughnessFactor'] = 0.78
    pbr['metallicFactor'] = 0.0


def warm_flame_mat(m):
    pbr = m.setdefault('pbrMetallicRoughness', {})
    pbr['baseColorFactor'] = [1.0, 0.72, 0.28, 1.0]
    pbr['roughnessFactor'] = 1.0
    pbr['metallicFactor'] = 0.0
    m['emissiveFactor'] = [1.0, 0.85, 0.65]


def pack_arena(arena, mid_path, out_path, art_dir):
    if arena == 'buried-treasury':
        pack_glb(
            mid_path, out_path,
            color_transforms={
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_albedo.png', tint=(0.98, 0.94, 0.89)),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_albedo.png', tint=(0.94, 0.92, 0.90)),
                'flame': lambda _: load_replacement(art_dir, 'flame_albedo.png'),
            },
            normal_transforms={
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_normal.png'),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_normal.png'),
            },
            orm_transforms={
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_orm.png'),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_orm.png'),
            },
            mat_tweaks={'flame': warm_flame_mat},
            mat_max_sizes={'tablet-glow': 1024, 'ritual-stone': 768, 'earthen-brick': 640, 'flame': 128},
            webp_q_color=76, webp_q_normal=80, webp_q_orm=72, webp_q_emissive=84, max_size=384,
        )
    elif arena == 'sun-court':
        pack_glb(
            mid_path, out_path,
            color_transforms={
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_albedo.png', tint=(1.01, 0.98, 0.94)),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_albedo.png', tint=(1.02, 1.00, 0.97)),
                'leaf': lambda _: load_replacement(art_dir, 'palm_leaf_albedo.png'),
                'flame': lambda _: load_replacement(art_dir, 'flame_albedo.png'),
            },
            normal_transforms={
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_normal.png'),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_normal.png'),
                'leaf': lambda _: load_replacement(art_dir, 'palm_leaf_normal.png'),
            },
            orm_transforms={
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_orm.png'),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_orm.png'),
                'leaf': lambda _: load_replacement(art_dir, 'palm_leaf_orm.png'),
            },
            mat_tweaks={'hair': darken_hair_mat, 'skin': warm_skin_mat, 'flame': warm_flame_mat},
            mat_max_sizes={'law-relief': 1536, 'ritual-stone': 768, 'earthen-brick': 640, 'leaf': 256, 'flame': 128},
            webp_q_color=76, webp_q_normal=80, webp_q_orm=72, max_size=448,
        )
    elif arena == 'ishtar-gate':
        pack_glb(
            mid_path, out_path,
            color_transforms={
                'cobalt-brick': lambda _: load_replacement(art_dir, 'cobalt_brick_albedo.png'),
                'lapis': rich_lapis,
                'guardian-stone': warm_guardian_stone,
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_albedo.png', tint=(1.02, 1.00, 0.96)),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_albedo.png', tint=(1.03, 0.99, 0.94)),
                'leaf': lambda _: load_replacement(art_dir, 'palm_leaf_albedo.png'),
                'flame': lambda _: load_replacement(art_dir, 'flame_albedo.png'),
            },
            normal_transforms={
                'cobalt-brick': lambda _: load_replacement(art_dir, 'cobalt_brick_normal.png'),
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_normal.png'),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_normal.png'),
                'leaf': lambda _: load_replacement(art_dir, 'palm_leaf_normal.png'),
            },
            orm_transforms={
                'cobalt-brick': lambda _: load_replacement(art_dir, 'cobalt_brick_orm.png'),
                'ritual-stone': lambda _: load_replacement(art_dir, 'limestone_floor_orm.png'),
                'earthen-brick': lambda _: load_replacement(art_dir, 'earthen_brick_orm.png'),
                'leaf': lambda _: load_replacement(art_dir, 'palm_leaf_orm.png'),
            },
            mat_tweaks={'flame': warm_flame_mat},
            mat_max_sizes={'gate-relief': 1024, 'ritual-stone': 768, 'cobalt-brick': 640, 'earthen-brick': 640, 'leaf': 256, 'flame': 128},
            webp_q_color=78, webp_q_normal=82, webp_q_orm=74, max_size=448,
        )
    else:
        raise SystemExit(f'Unknown arena: {arena}')


if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == 'gen-art':
        def opt(flag):
            return sys.argv[sys.argv.index(flag) + 1] if flag in sys.argv else None
        generate_all_art(
            sys.argv[2],
            preview='--preview' in sys.argv,
            hammurabi_plate=opt('--hammurabi'),
            shamash_plate=opt('--shamash'),
            urnammu_plate=opt('--urnammu'),
            dragon_plate=opt('--dragon'),
            bull_plate=opt('--bull'),
        )
    elif len(sys.argv) >= 4:
        art_dir = sys.argv[4] if len(sys.argv) >= 5 else os.path.join(HERE, '.art-cache')
        if not os.path.exists(os.path.join(art_dir, 'earthen_brick_albedo.png')):
            generate_all_art(art_dir, preview=False)
        pack_arena(sys.argv[1], sys.argv[2], sys.argv[3], art_dir)
    else:
        raise SystemExit('Usage: pack-arenas.py gen-art <art_dir> [--preview] | pack-arenas.py <arena> <mid.glb> <out.glb> [art_dir]')
