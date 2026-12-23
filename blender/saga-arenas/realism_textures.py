#!/usr/bin/env python3
"""
Museum-grade realistic PBR texture synthesizer for Saga arenas (Stage 1: Ishtar Gate).

Combines genuine CC0 photogrammetry textures from Poly Haven (credited in docs/art/saga-arenas/README.md)
with bespoke Mesopotamian architectural layers (fine sun-dried mudbrick + peeling plaster + damp/sand
staining, deep uneven crazed lapis glaze with clay chips, raised cream/ochre glazed-brick dragon & bull
reliefs, unique 2048x2048 7x8 limestone flagstones with hairline cracks & sand joints, single-stone
weathered sandstone, natural desert sand, real date-palm bark, and dusty olive palm fronds).

Usage:
  python3 blender/saga-arenas/realism_textures.py <cc0_dir> <existing_tex_dir> <out_dir>
"""
import json
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


# ==============================================================================
# Core image / noise / normal / color utilities
# ==============================================================================
def load_img_f(path, size=None, mode='RGB'):
    im = Image.open(path).convert(mode)
    if size is not None and im.size != size:
        im = im.resize(size, Image.LANCZOS)
    return np.asarray(im, np.float32) / 255.0


def save_rgb(arr, path):
    Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), 'RGB').save(path)


def smoothstep(e0, e1, x):
    d = np.asarray(e1, np.float32) - np.asarray(e0, np.float32)
    safe = np.where(np.abs(d) < 1e-6, 1e-6, d)
    t = np.clip((x - e0) / safe, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def blur_f(arr, radius):
    if radius <= 0.1:
        return arr
    im = Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), 'L')
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius)), np.float32) / 255.0


def tileable_noise(h, w, freqs=(4, 8, 16, 32), weights=(0.45, 0.30, 0.16, 0.09), seed=42):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    yy = np.linspace(0, 1, h, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, w, endpoint=False, dtype=np.float32)
    for f, wt in zip(freqs, weights):
        grid = rng.random((f, f), dtype=np.float32)
        fx, fy = xx * f, yy * f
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
        top = v00 * (1.0 - tx[None, :]) + v10 * tx[None, :]
        bot = v01 * (1.0 - tx[None, :]) + v11 * tx[None, :]
        out += wt * (top * (1.0 - ty[:, None]) + bot * ty[:, None])
    mn, mx = float(out.min()), float(out.max())
    return (out - mn) / max(1e-6, mx - mn)


def tileable_voronoi_crackle(size, n_cells=48, seed=101):
    """Return periodic distance-to-cell-edge map (0 along cracks, 1 inside cell) for realistic glaze crazing."""
    rng = np.random.default_rng(seed)
    # Use a fast grid-jittered Voronoi (1 point per cell in a G x G periodic grid)
    G = int(round(math.sqrt(n_cells)))
    px = (np.arange(G)[None, :] + rng.uniform(0.12, 0.88, (G, G))).astype(np.float32) / G
    py = (np.arange(G)[:, None] + rng.uniform(0.12, 0.88, (G, G))).astype(np.float32) / G
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    # Slight warp so crackle lines bend organically like fired ceramic glaze
    wx = (tileable_noise(size, size, freqs=(8, 16, 32), weights=(0.5, 0.35, 0.15), seed=seed + 1) - 0.5) * (0.28 / G)
    wy = (tileable_noise(size, size, freqs=(8, 16, 32), weights=(0.5, 0.35, 0.15), seed=seed + 2) - 0.5) * (0.28 / G)
    Xw = (X + wx) % 1.0
    Yw = (Y + wy) % 1.0

    gx = np.floor(Xw * G).astype(np.int32) % G
    gy = np.floor(Yw * G).astype(np.int32) % G
    d1 = np.full((size, size), 1e9, np.float32)
    d2 = np.full((size, size), 1e9, np.float32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            nx = (gx + dx) % G
            ny = (gy + dy) % G
            cx = px[ny, nx]
            cy = py[ny, nx]
            ddx = Xw - cx
            ddx = ddx - np.round(ddx)
            ddy = Yw - cy
            ddy = ddy - np.round(ddy)
            dist = np.sqrt(ddx * ddx + ddy * ddy)
            closer = dist < d1
            d2 = np.where(closer, d1, np.minimum(d2, dist))
            d1 = np.where(closer, dist, d1)
    edge_dist = (d2 - d1) * G
    return np.clip(edge_dist, 0.0, 1.0)


def height_to_normal_arr(height, strength=4.0, wrap=True):
    if wrap:
        gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
        gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    else:
        gx = np.gradient(height, axis=1) * strength
        gy = np.gradient(height, axis=0) * strength
    nx, ny, nz = -gx, gy, np.ones_like(height)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    return np.stack([nx * inv * 0.5 + 0.5, ny * inv * 0.5 + 0.5, nz * inv * 0.5 + 0.5], axis=-1)


def blend_normals_rnm(n1_rgb, n2_rgb, w2=0.5):
    """Reoriented normal blending (preserves both macro shape and CC0 micro-surface normal detail)."""
    a = n1_rgb * 2.0 - 1.0
    b = n2_rgb * 2.0 - 1.0
    b[:, :, 0] *= w2
    b[:, :, 1] *= w2
    b[:, :, 2] = np.sqrt(np.clip(1.0 - b[:, :, 0] ** 2 - b[:, :, 1] ** 2, 0.01, 1.0))
    # Whiteout / RNM blend
    out = np.stack([
        a[:, :, 0] + b[:, :, 0],
        a[:, :, 1] + b[:, :, 1],
        a[:, :, 2] * b[:, :, 2],
    ], axis=-1)
    ln = np.linalg.norm(out, axis=-1, keepdims=True) + 1e-8
    return np.clip((out / ln) * 0.5 + 0.5, 0.0, 1.0)


def desaturate_and_grade(rgb, sat=0.80, gain=(1.0, 1.0, 1.0), gamma=1.0):
    rgb = np.power(np.clip(rgb, 0.0, 1.0), gamma)
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    out = luma[:, :, None] + (rgb - luma[:, :, None]) * sat
    out[:, :, 0] *= gain[0]
    out[:, :, 1] *= gain[1]
    out[:, :, 2] *= gain[2]
    return np.clip(out, 0.0, 1.0)


def load_cc0_set(cc0_dir, asset_id, size):
    """Load Diffuse, nor_gl, arm (AO, Roughness, Metallic) from downloaded Poly Haven CC0 manifest."""
    adir = os.path.join(cc0_dir, asset_id)
    out = {}
    for key in ('Diffuse', 'nor_gl', 'arm', 'Displacement'):
        for ext in ('png', 'jpg'):
            p = os.path.join(adir, f'{key}.{ext}')
            if os.path.exists(p):
                out[key] = load_img_f(p, (size, size), 'RGB')
                break
    return out


def sample_transformed_tile(arr, rng):
    """Randomly roll, rotate (90*k), and flip a seamless tile so every slab has unique stone grain."""
    h, w = arr.shape[:2]
    a = np.roll(arr, (int(rng.integers(0, h)), int(rng.integers(0, w))), axis=(0, 1))
    k = int(rng.integers(0, 4))
    if k:
        a = np.rot90(a, k, axes=(0, 1))
    if rng.random() < 0.5:
        a = np.flip(a, axis=1)
    return np.ascontiguousarray(a)


# ==============================================================================
# 1. SUN-DRIED MESOPOTAMIAN MUDBRICK (1024x1024, 24 courses x 10 bricks + old plaster)
# ==============================================================================
def gen_sun_dried_mudbrick(cc0_dir, out_dir, size=1024):
    """
    Fine sun-dried Mesopotamian mudbrick (~1/3 size of old blocky orange brick):
    - Muted sun-dried palette: tan, grey-brown, pale clay, faint dusty rose
    - Brick-by-brick tonal variation, chipped edges, crumbled corners
    - Peeling patches of ancient lime/mud plaster (CC0 damaged_plaster + clay_plaster)
    - Real photographic micro-grain from CC0 brick_wall_006 + clay_plaster
    """
    clay = load_cc0_set(cc0_dir, 'clay_plaster', size)
    plaster = load_cc0_set(cc0_dir, 'damaged_plaster', size)
    brick_scan = load_cc0_set(cc0_dir, 'brick_wall_006', size)

    rows, cols = 24, 10
    rng = np.random.default_rng(1409)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)

    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.50, 0.32, 0.18), seed=101)
    n_mid = tileable_noise(size, size, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=103)
    n_hi = tileable_noise(size, size, freqs=(64, 128, 256), weights=(0.40, 0.35, 0.25), seed=107)
    n_chip = tileable_noise(size, size, freqs=(24, 48, 96), weights=(0.45, 0.35, 0.20), seed=109)

    # Hand-laid ancient mudbrick course irregularity
    yw = (Y + (n_lo - 0.5) * 0.0045 + (n_mid - 0.5) * 0.0020) % 1.0
    row_f = yw * rows
    row_i = np.floor(row_f).astype(np.int32) % rows
    row_frac = row_f - np.floor(row_f)

    row_shifts = ((np.arange(rows) % 2) * 0.5 + rng.uniform(-0.10, 0.10, rows)).astype(np.float32)
    xw = (X * cols + row_shifts[row_i] + (n_lo - 0.5) * 0.06) % cols
    col_i = np.floor(xw).astype(np.int32) % cols
    col_frac = xw - np.floor(xw)

    # Diverse sun-dried mudbrick palette per brick: tan, grey-brown, dusty buff, subtle muted rose!
    palette = np.array([
        [0.54, 0.47, 0.38],  # warm dusty tan
        [0.48, 0.43, 0.36],  # weathered grey-brown
        [0.58, 0.51, 0.42],  # sun-bleached pale mudbrick
        [0.45, 0.41, 0.36],  # cool ash-brown clay
        [0.54, 0.43, 0.37],  # muted dusty rose-clay
        [0.51, 0.45, 0.36],  # dry straw-ochre adobe
        [0.43, 0.38, 0.33],  # darker weathered mudbrick
        [0.56, 0.46, 0.40],  # warm faded rose-tan
    ], dtype=np.float32)
    p_idx = rng.integers(0, len(palette), (rows, cols))
    b_col = palette[p_idx] * rng.uniform(0.90, 1.10, (rows, cols, 1)).astype(np.float32)
    b_h = rng.uniform(-0.14, 0.14, (rows, cols)).astype(np.float32)
    # Occasional deeply crumbled / eroded bricks
    b_erode = (rng.random((rows, cols)) < 0.14).astype(np.float32) * rng.uniform(0.35, 0.85, (rows, cols)).astype(np.float32)

    bc = b_col[row_i, col_i]  # (H, W, 3)
    bh = b_h[row_i, col_i]
    be = b_erode[row_i, col_i]

    # Chipped edges & crumbled corners!
    # Distance from nearest brick corner in brick-local coords
    dx_c = np.minimum(col_frac, 1.0 - col_frac)
    dy_c = np.minimum(row_frac, 1.0 - row_frac)
    corner_d = np.sqrt((dx_c * 2.1) ** 2 + dy_c ** 2)
    chip_eat = smoothstep(0.54, 0.78, n_chip) * (0.14 + 0.22 * be)
    corner_crumble = smoothstep(0.28, 0.04, corner_d) * smoothstep(0.45, 0.72, n_chip)

    jh = 0.095 + 0.055 * n_mid + chip_eat * 0.45
    jv = 0.045 + 0.032 * n_mid + chip_eat * 0.35
    mh = np.minimum(smoothstep(0.0, jh, row_frac), smoothstep(0.0, jh, 1.0 - row_frac))
    mv = np.minimum(smoothstep(0.0, jv, col_frac), smoothstep(0.0, jv, 1.0 - col_frac))
    brick_mask = np.clip(mh * mv * (1.0 - corner_crumble * 0.85), 0.0, 1.0)

    # Extract high-frequency photographic surface texture from CC0 clay_plaster + brick_wall_006
    clay_diff = clay['Diffuse']
    clay_luma = 0.299 * clay_diff[:, :, 0] + 0.587 * clay_diff[:, :, 1] + 0.114 * clay_diff[:, :, 2]
    clay_detail = (clay_luma - blur_f(clay_luma, 12.0)) * 0.75 + (clay_luma - float(clay_luma.mean())) * 0.35

    bs_diff = brick_scan['Diffuse']
    bs_luma = 0.299 * bs_diff[:, :, 0] + 0.587 * bs_diff[:, :, 1] + 0.114 * bs_diff[:, :, 2]
    bs_micro = (bs_luma - blur_f(bs_luma, 6.0)) * 0.55

    # Mudbrick face albedo modulated by photographic clay grain & subtle straw flecks
    straw_flecks = smoothstep(0.84, 0.94, n_hi) * 0.06
    brick_rgb = bc * (1.0 + clay_detail[:, :, None] + bs_micro[:, :, None] + (n_lo[:, :, None] - 0.5) * 0.12)
    brick_rgb += np.array([0.14, 0.12, 0.08], np.float32) * straw_flecks[:, :, None]

    # Dusty pale-brown earthen mortar (slightly recessed, crumbled clay & windblown sand!)
    mortar_base = np.array([0.41, 0.36, 0.30], np.float32)[None, None, :]
    mortar_rgb = mortar_base * (0.86 + 0.28 * n_hi[:, :, None] + clay_detail[:, :, None] * 0.5)

    # Chipped edges reveal slightly paler dusty unweathered inner clay
    chip_edge = smoothstep(0.15, 0.45, brick_mask) * (1.0 - smoothstep(0.45, 0.85, brick_mask))
    wall_rgb = brick_rgb * brick_mask[:, :, None] + mortar_rgb * (1.0 - brick_mask[:, :, None])
    wall_rgb = wall_rgb * (1.0 - chip_edge[:, :, None] * 0.16) + np.array([0.59, 0.53, 0.44], np.float32) * (chip_edge[:, :, None] * 0.16)

    # Brick heightmap (proud brick faces, recessed mortar, eroded patches)
    H_brick = brick_mask * (0.62 + bh * 0.35 - be * 0.22 + clay_detail * 0.45) + (1.0 - brick_mask) * (0.18 + 0.12 * n_hi)

    # Authentic peeling patches of old sun-baked lime/mud plaster (~16% coverage, crisp fractured edges!)
    n_plaster = tileable_noise(size, size, freqs=(3, 6, 12, 24, 48), weights=(0.38, 0.26, 0.16, 0.12, 0.08), seed=197)
    pl_field = n_plaster + (n_hi - 0.5) * 0.14
    plaster_mask = smoothstep(0.655, 0.675, pl_field)
    # Tight crisp directional shadow lip just under the lower-right fractured plaster edge (no blurry halo!)
    pl_shift = np.roll(np.roll(plaster_mask, 3, axis=0), 2, axis=1)
    plaster_edge = np.clip(pl_shift - plaster_mask, 0.0, 1.0)
    pl_src = desaturate_and_grade(plaster['Diffuse'], sat=0.52, gain=(0.94, 0.89, 0.80), gamma=1.02)
    # Harmonize plaster to warm dusty sun-aged Babylonian lime/mud plaster
    pl_rgb = pl_src * 0.58 + np.array([0.65, 0.59, 0.50], np.float32)[None, None, :] * 0.42
    pl_rgb *= (0.94 + 0.12 * clay_detail[:, :, None])

    albedo = wall_rgb * (1.0 - plaster_mask[:, :, None]) + pl_rgb * plaster_mask[:, :, None]
    # Crisp tight 3px cast-edge shadow right beneath fractured plaster lips
    albedo *= (1.0 - plaster_edge[:, :, None] * 0.34)
    # Keep overall saturation authentically muted!
    albedo = desaturate_and_grade(albedo, sat=0.80, gain=(0.99, 0.97, 0.94))

    H_final = np.clip(H_brick * (1.0 - plaster_mask) + (0.86 + clay_detail * 0.18) * plaster_mask, 0.0, 1.0)
    nrm_macro = height_to_normal_arr(H_final, strength=6.8, wrap=True)
    # Blend real CC0 micro-normals (clay_plaster + damaged_plaster)
    nrm_cc0 = clay['nor_gl'] * (1.0 - plaster_mask[:, :, None]) + plaster['nor_gl'] * plaster_mask[:, :, None]
    nrm = blend_normals_rnm(nrm_macro, nrm_cc0, w2=0.58)

    ao = np.clip((0.70 + 0.30 * brick_mask) * (1.0 - plaster_edge * 0.28), 0.45, 1.0)
    ao = ao * (1.0 - plaster_mask) + np.clip(0.92 + clay_detail * 0.2, 0.78, 1.0) * plaster_mask
    rough = np.clip(0.94 - 0.05 * brick_mask + (n_mid - 0.5) * 0.06, 0.86, 0.98)
    metal = np.zeros_like(ao)
    orm = np.stack([ao, rough, metal], axis=-1)

    save_rgb(albedo, os.path.join(out_dir, 'earthen_brick_albedo.png'))
    save_rgb(nrm, os.path.join(out_dir, 'earthen_brick_normal.png'))
    save_rgb(orm, os.path.join(out_dir, 'earthen_brick_orm.png'))
    print('  Built earthen_brick (fine sun-dried mudbrick + chipped edges + old plaster)')


# ==============================================================================
# 2. DEEP UNEVEN GLAZED LAPIS BRICK (1024x1024, crazing + clay chips + soft shine)
# ==============================================================================
def gen_glazed_lapis_brick(cc0_dir, out_dir, size=1024):
    """
    Authentic museum Ishtar Gate glazed lapis-blue brick:
    - Deep, uneven lapis/indigo blue from brick to brick (no neon cartoon royal blue!)
    - Ceramic glaze crazing (fine crackle lines in normal, albedo & roughness)
    - Chipped corners & flaked glaze spots exposing matte buff terracotta clay underneath
    - Soft ceramic satin sheen on intact glaze vs strictly matte chips & recessed mortar
    """
    clay = load_cc0_set(cc0_dir, 'clay_plaster', size)
    patina = load_cc0_set(cc0_dir, 'blue_plaster_weathered', size)

    rows, cols = 20, 8
    rng = np.random.default_rng(2411)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)

    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.50, 0.32, 0.18), seed=201)
    n_mid = tileable_noise(size, size, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=203)
    n_hi = tileable_noise(size, size, freqs=(64, 128, 256), weights=(0.40, 0.35, 0.25), seed=207)
    n_chip = tileable_noise(size, size, freqs=(16, 32, 64, 128), weights=(0.35, 0.30, 0.20, 0.15), seed=209)

    # Fine delicate ceramic crazing network! (dense hairline crackle inside glazed brick faces)
    crackle_d = tileable_voronoi_crackle(size, n_cells=625, seed=223)
    crazing = 1.0 - smoothstep(0.0, 0.068, crackle_d)

    yw = (Y + (n_lo - 0.5) * 0.0028) % 1.0
    row_f = yw * rows
    row_i = np.floor(row_f).astype(np.int32) % rows
    row_frac = row_f - np.floor(row_f)

    row_shifts = ((np.arange(rows) % 2) * 0.5 + rng.uniform(-0.02, 0.02, rows)).astype(np.float32)
    xw = (X * cols + row_shifts[row_i] + (n_lo - 0.5) * 0.015) % cols
    col_i = np.floor(xw).astype(np.int32) % cols
    col_frac = xw - np.floor(xw)

    # Rich uneven antique lapis kiln variation brick-by-brick (deep museum Pergamon lapis, NOT neon, NOT muddy black)
    lapis_palette = np.array([
        [0.085, 0.175, 0.360],  # deep museum lapis
        [0.062, 0.135, 0.295],  # dark indigo-lapis
        [0.105, 0.215, 0.410],  # sunlit kiln cobalt-lapis
        [0.095, 0.210, 0.340],  # mineral turquoise-lapis
        [0.118, 0.185, 0.310],  # dusty sun-faded slate lapis
        [0.075, 0.155, 0.330],  # Prussian mineral lapis
    ], dtype=np.float32)
    p_idx = rng.integers(0, len(lapis_palette), (rows, cols))
    bc = lapis_palette[p_idx] * rng.uniform(0.84, 1.18, (rows, cols, 1)).astype(np.float32)
    bh = rng.uniform(-0.08, 0.08, (rows, cols)).astype(np.float32)
    # Authentic localized corner/edge chips on ~28% of bricks showing baked clay underneath
    b_chipped = (rng.random((rows, cols)) < 0.28).astype(np.float32) * rng.uniform(0.65, 1.0, (rows, cols)).astype(np.float32)

    brick_col = bc[row_i, col_i]
    brick_h = bh[row_i, col_i]
    brick_ch = b_chipped[row_i, col_i]

    # Crisp recessed mortar joints
    jh = 0.090 + 0.018 * n_mid
    jv = 0.042 + 0.010 * n_mid
    mh = np.minimum(smoothstep(0.0, jh, row_frac), smoothstep(0.0, jh, 1.0 - row_frac))
    mv = np.minimum(smoothstep(0.0, jv, col_frac), smoothstep(0.0, jv, 1.0 - col_frac))
    brick_mask = mh * mv

    # Subtle kiln glaze pillowing (soft rounded glazed faces)
    pillow = (np.sin(np.clip(row_frac, 0, 1) * math.pi) ** 0.30) * (np.sin(np.clip(col_frac, 0, 1) * math.pi) ** 0.22)

    # Crisp authentic glaze chips tightly concentrated on brick corners & edges showing warm buff clay underneath!
    dx_e = np.minimum(col_frac, 1.0 - col_frac)
    dy_e = np.minimum(row_frac, 1.0 - row_frac)
    corner_d = np.sqrt((dx_e * 2.0) ** 2 + dy_e ** 2)
    near_corner = smoothstep(0.36, 0.04, corner_d)
    near_edge = np.maximum(smoothstep(0.12, 0.01, dx_e), smoothstep(0.18, 0.02, dy_e))
    chip_zone = np.maximum(near_corner * 1.0, near_edge * 0.62)
    chip_mask = brick_mask * smoothstep(0.65, 0.72, n_chip * 0.60 + brick_ch * chip_zone * 0.74)

    # Mineral weathering from CC0 blue_plaster_weathered + clay_plaster
    pat_luma = 0.299 * patina['Diffuse'][:, :, 0] + 0.587 * patina['Diffuse'][:, :, 1] + 0.114 * patina['Diffuse'][:, :, 2]
    pat_var = (pat_luma - float(pat_luma.mean())) * 0.55
    clay_diff = desaturate_and_grade(clay['Diffuse'], sat=0.72, gain=(1.12, 1.02, 0.88))
    clay_chip_rgb = clay_diff * 0.65 + np.array([0.56, 0.47, 0.37], np.float32)[None, None, :] * 0.35

    # Glazed blue surface with subtle mineral dust patina & pale dusty crazing hairlines
    glaze_rgb = brick_col * (1.0 + pat_var[:, :, None] + (n_lo[:, :, None] - 0.5) * 0.16)
    # Subtle pale dusty sediment caught inside crazing cracks & along bottom edge of bricks
    dust_crazing = np.array([0.28, 0.31, 0.36], np.float32)[None, None, :]
    glaze_rgb = glaze_rgb * (1.0 - crazing[:, :, None] * 0.30) + dust_crazing * (crazing[:, :, None] * 0.24)
    # Slight dusty film near mortar shoulders
    glaze_rgb = glaze_rgb * (1.0 - (1.0 - pillow[:, :, None]) * 0.10) + np.array([0.30, 0.30, 0.29], np.float32) * ((1.0 - pillow[:, :, None]) * 0.08)

    # Blend exposed matte clay inside chipped glaze patches
    face_rgb = glaze_rgb * (1.0 - chip_mask[:, :, None]) + clay_chip_rgb * chip_mask[:, :, None]

    # Dusty warm-grey bitumen-gypsum mortar (realistic ancient Mesopotamian mortar, dusty with sand)
    mortar_rgb = np.array([0.29, 0.27, 0.25], np.float32)[None, None, :] * (0.85 + 0.30 * n_hi[:, :, None])

    albedo = face_rgb * brick_mask[:, :, None] + mortar_rgb * (1.0 - brick_mask[:, :, None])
    albedo = np.clip(albedo, 0.02, 0.90)

    # Heightmap: intact glaze proud, chipped clay recessed slightly, crazing crisp hairline groove, mortar deep
    H = (
        brick_mask * (0.72 + 0.14 * pillow + brick_h * 0.45 - chip_mask * 0.24 - crazing * 0.07 + pat_var * 0.08)
        + (1.0 - brick_mask) * (0.14 + 0.06 * n_hi)
    )
    H = np.clip(H, 0.0, 1.0)
    nrm_macro = height_to_normal_arr(H, strength=7.2, wrap=True)
    nrm_micro = patina['nor_gl'] * (1.0 - chip_mask[:, :, None]) + clay['nor_gl'] * chip_mask[:, :, None]
    nrm = blend_normals_rnm(nrm_macro, nrm_micro, w2=0.38)

    # ORM: Soft ceramic satin sheen (~0.40-0.52) on intact glaze, strictly matte (~0.92-0.96) on chips/crazing/mortar
    ao = np.clip(0.62 + 0.38 * brick_mask - chip_mask * 0.10 - crazing * 0.08, 0.42, 1.0)
    intact_glaze = brick_mask * (1.0 - chip_mask) * (1.0 - crazing * 0.75)
    rough = np.clip(0.94 - 0.50 * intact_glaze + (n_mid - 0.5) * 0.10 + pat_var * 0.12, 0.36, 0.97)
    metal = np.zeros_like(ao)
    orm = np.stack([ao, rough, metal], axis=-1)

    save_rgb(albedo, os.path.join(out_dir, 'cobalt_brick_albedo.png'))
    save_rgb(nrm, os.path.join(out_dir, 'cobalt_brick_normal.png'))
    save_rgb(orm, os.path.join(out_dir, 'cobalt_brick_orm.png'))
    print('  Built cobalt_brick (deep uneven lapis + crazing + clay chips + soft shine)')


# ==============================================================================
# 3. RAISED GLAZED-BRICK DRAGON & BULL RELIEFS (1024x1024 -> cream & ochre glaze!)
# ==============================================================================
def gen_ishtar_relief_realistic(cc0_dir, existing_tex_dir, out_dir, size=1024):
    """
    Upgrade the Pergamon Mušḫuššu dragon & Aurochs bull relief atlas:
    - Deep uneven lapis background seamlessly matching cobalt_brick (with crazing & clay chips!)
    - Animals rendered as authentic RAISED GLAZED CERAMIC BRICK in warm cream, pale ivory,
      ochre, and weathered muted turquoise curls (metalness=0, soft ceramic glaze, NOT flat gold stickers!)
    - Re-extracts crisp high-res 3D displacement heightfields for deeper sculpted mesh relief.
    """
    src_alb = load_img_f(os.path.join(existing_tex_dir, 'gate-relief__ishtar_relief_albedo.png'), (size, size), 'RGB')
    src_nrm = load_img_f(os.path.join(existing_tex_dir, 'gate-relief__ishtar_relief_normal.png'), (size, size), 'RGB')
    patina = load_cc0_set(cc0_dir, 'blue_plaster_weathered', size)
    clay = load_cc0_set(cc0_dir, 'clay_plaster', size)

    r, g, b = src_alb[:, :, 0], src_alb[:, :, 1], src_alb[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Cleanly segment warm animal bricks vs blue lapis background bricks
    warm = smoothstep(-0.02, 0.15, r - b)
    turq = smoothstep(0.04, 0.18, g - r) * smoothstep(0.24, 0.45, g) * smoothstep(-0.02, 0.18, b - r)
    warm_dil = blur_f(warm, 14.0)
    animal_raw = np.clip(warm + turq * smoothstep(0.06, 0.30, warm_dil), 0.0, 1.0)
    animal_mask = np.maximum(animal_raw, smoothstep(0.18, 0.55, blur_f(animal_raw, 4.0)))
    bg_mask = 1.0 - animal_mask

    # Extract brick mortar joints & scale/curl micro-carving
    luma_med = blur_f(luma, 10.0)
    mortar_dip = np.clip((luma_med - luma - 0.035) * 3.8, 0.0, 1.0)
    micro = np.clip((luma - luma_med) * 2.0, -0.35, 0.35)

    # Add fine ceramic crazing & subtle small clay edge chips!
    crackle_d = tileable_voronoi_crackle(size, n_cells=529, seed=313)
    crazing = 1.0 - smoothstep(0.0, 0.068, crackle_d)
    n_chip = tileable_noise(size, size, freqs=(24, 48, 96), weights=(0.45, 0.35, 0.20), seed=317)
    n_var = tileable_noise(size, size, freqs=(8, 16, 32), weights=(0.50, 0.30, 0.20), seed=319)
    near_m = blur_f(mortar_dip, 3.0)
    chip_m = bg_mask * smoothstep(0.79, 0.86, n_chip * 0.72 + near_m * 0.42) * (1.0 - mortar_dip)

    # 1. Background lapis bricks: shift & desaturate to match our deep antique cobalt_brick seamlessly!
    bg_r = r * 0.62 + 0.024
    bg_g = g * 0.66 + 0.036
    bg_b = b * 0.62 + 0.052
    # Keep brick-to-brick variation strong, add subtle crazing dust & tiny edge clay chips
    bg_rgb = np.stack([bg_r, bg_g, bg_b], axis=-1)
    bg_rgb = desaturate_and_grade(bg_rgb, sat=0.78, gain=(0.98, 1.00, 1.04))
    clay_rgb = desaturate_and_grade(clay['Diffuse'], sat=0.70, gain=(1.05, 0.96, 0.84))
    bg_rgb = bg_rgb * (1.0 - chip_m[:, :, None]) + clay_rgb * chip_m[:, :, None]

    # 2. Animal relief: warm glazed CREAM & OCHRE ceramic bricks (NOT orange-gold metal!)
    # Identify turquoise curls vs cream/ochre body
    turq_on_body = np.clip(turq * animal_mask, 0.0, 1.0)
    # Shift dragon/bull body to authentic Pergamon warm CREAM & HONEY-OCHRE glazed brick (rich, NOT chalky white, NOT metallic gold!)
    an_lum = np.clip(luma, 0.08, 0.95)
    cream_ochre = np.stack([
        np.clip(r * 0.94 + 0.08 * an_lum, 0.0, 0.93),
        np.clip(g * 0.90 + 0.07 * an_lum, 0.0, 0.84),
        np.clip(b * 0.98 + 0.08 * an_lum, 0.0, 0.64),
    ], axis=-1)
    cream_ochre = desaturate_and_grade(cream_ochre, sat=0.78, gain=(1.05, 1.00, 0.90))
    # Keep subtle dark outlines & brick joints authentic
    turq_muted = desaturate_and_grade(src_alb, sat=0.68, gain=(0.82, 0.92, 0.92))
    an_rgb = cream_ochre * (1.0 - turq_on_body[:, :, None]) + turq_muted * turq_on_body[:, :, None]
    # Highlight ridges slightly creamier like real Pergamon cream-ochre glazed bricks
    ridge_hi = smoothstep(0.04, 0.24, micro) * (1.0 - turq_on_body) * (1.0 - mortar_dip)
    an_rgb = an_rgb * (1.0 - ridge_hi[:, :, None] * 0.24) + np.array([0.86, 0.77, 0.58], np.float32) * (ridge_hi[:, :, None] * 0.24)

    albedo = bg_rgb * bg_mask[:, :, None] + an_rgb * animal_mask[:, :, None]
    # Add fine glaze crazing & subtle desert dust in mortar crevices
    albedo = albedo * (1.0 - crazing[:, :, None] * 0.18) + np.array([0.36, 0.34, 0.32], np.float32) * (crazing[:, :, None] * 0.14)
    albedo = albedo * (1.0 - mortar_dip[:, :, None] * 0.20) + np.array([0.27, 0.25, 0.23], np.float32) * (mortar_dip[:, :, None] * 0.16)
    albedo = np.clip(albedo, 0.02, 0.92)

    # Blend existing crisp relief normal with crazing & subtle ceramic glaze micro-normal
    H_craz = np.clip(0.60 - crazing * 0.22 - chip_m * 0.35 - mortar_dip * 0.18, 0.0, 1.0)
    nrm_craz = height_to_normal_arr(H_craz, strength=3.6, wrap=False)
    nrm = blend_normals_rnm(src_nrm, nrm_craz, w2=0.42)
    nrm = blend_normals_rnm(nrm, patina['nor_gl'], w2=0.22)

    # ORM: PURE CERAMIC GLAZE (metalness = 0.0!!), soft satin shine on glazed faces, matte mortar/crazing/chips!
    ao = np.clip(0.95 - mortar_dip * 0.36 - crazing * 0.08 - chip_m * 0.12, 0.48, 1.0)
    intact = (1.0 - mortar_dip) * (1.0 - chip_m) * (1.0 - crazing * 0.7)
    rough = np.clip(0.93 - 0.48 * intact + (n_var - 0.5) * 0.08, 0.38, 0.96)
    metal = np.zeros_like(ao)
    orm = np.stack([ao, rough, metal], axis=-1)

    save_rgb(albedo, os.path.join(out_dir, 'ishtar_relief_albedo.png'))
    save_rgb(nrm, os.path.join(out_dir, 'ishtar_relief_normal.png'))
    save_rgb(orm, os.path.join(out_dir, 'ishtar_relief_orm.png'))

    # Extract clean smooth 3D mesh displacement heightfields (top half = dragon, bottom half = bull)
    half = size // 2
    for name, sl in [('dragon_height.npy', slice(0, half)), ('bull_height.npy', slice(half, size))]:
        am = animal_mask[sl, :]
        # Smooth bevelled molded-brick projection profile
        h_disp = np.clip(blur_f(am, 2.5) * (0.62 + 0.38 * smoothstep(0.15, 0.65, blur_f(am, 14.0))), 0.0, 1.0)
        h_small = np.asarray(
            Image.fromarray(np.clip(h_disp * 255.0, 0, 255).astype(np.uint8)).resize((128, 64), Image.LANCZOS),
            np.float32
        ) / 255.0
        np.save(os.path.join(out_dir, name), h_small)
    print('  Built ishtar_relief (raised cream/ochre glazed brick + crazed lapis bg + heightfields)')


# ==============================================================================
# 4. UNIQUE 2048x2048 7x8 WORN LIMESTONE FLOOR (individual slabs, cracks, sand, stains)
# ==============================================================================
def gen_limestone_floor_2k(cc0_dir, out_dir, size=2048):
    """
    Unique 2048x2048 ancient Babylonian limestone 7x8 fighting floor (ZERO repeated tiles!):
    - Pale enough for dark red/black champions to stand out clearly on a 390px phone
    - Every slab has its own stone grain transform (CC0 sandstone_cracks + old_sandstone_02) and tone
    - Worn chipped edges, organic branching hairline cracks, sand drifted into joints & outer corners
    - Faint old water/mineral stains & foot-worn patina (NO plain cream sheet!)
    """
    ss_cr = load_cc0_set(cc0_dir, 'sandstone_cracks', 1024)
    ss_old = load_cc0_set(cc0_dir, 'old_sandstone_02', 1024)
    sand_s = load_cc0_set(cc0_dir, 'dense_sand', 1024)

    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    U, V_img = np.meshgrid(xx, yy)
    gx = U * 7.0 - 3.5
    gz = (1.0 - V_img) * 8.476 - 4.238

    col_edges = np.array([-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5], np.float32)
    row_edges = np.array([-4.238, -3.25, -2.25, -1.25, -0.25, 0.25, 1.25, 2.25, 3.25, 4.238], np.float32)
    n_cols = len(col_edges) - 1   # 7
    n_rows = len(row_edges) - 1   # 9 (4 top + 1 midline + 4 bottom)

    ci = np.clip(np.searchsorted(col_edges, gx, side='right') - 1, 0, n_cols - 1)
    ri = np.clip(np.searchsorted(row_edges, gz, side='right') - 1, 0, n_rows - 1)

    dx_edge = np.min(np.abs(gx[:, :, None] - col_edges[None, None, :]), axis=2)
    dz_edge = np.min(np.abs(gz[:, :, None] - row_edges[None, None, :]), axis=2)
    d_joint = np.minimum(dx_edge, dz_edge)

    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.50, 0.32, 0.18), seed=501)
    n_mid = tileable_noise(size, size, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=509)
    n_hi = tileable_noise(size, size, freqs=(64, 128, 256), weights=(0.40, 0.35, 0.25), seed=521)

    # Assemble unique per-slab photographic limestone base & normal!
    rng = np.random.default_rng(5771)
    slab_alb = np.zeros((size, size, 3), np.float32)
    slab_nrm = np.zeros((size, size, 3), np.float32)
    slab_rough_var = np.zeros((size, size), np.float32)

    # Pre-normalize CC0 sandstone_cracks into pale desert limestone base
    base_tile_a = desaturate_and_grade(ss_cr['Diffuse'], sat=0.52, gain=(1.04, 1.00, 0.94), gamma=0.88)
    # Normalize mean luminance to ~0.77 (pale sunlit ancient limestone)
    cur_lum = float((0.299 * base_tile_a[:, :, 0] + 0.587 * base_tile_a[:, :, 1] + 0.114 * base_tile_a[:, :, 2]).mean())
    base_tile_a = np.clip(base_tile_a * (0.77 / max(0.2, cur_lum)), 0.0, 0.94)
    base_tile_n = ss_cr['nor_gl']

    old_tile_a = desaturate_and_grade(ss_old['Diffuse'], sat=0.45, gain=(1.15, 1.10, 1.04), gamma=0.84)
    old_lum = float((0.299 * old_tile_a[:, :, 0] + 0.587 * old_tile_a[:, :, 1] + 0.114 * old_tile_a[:, :, 2]).mean())
    old_tile_a = np.clip(old_tile_a * (0.76 / max(0.2, old_lum)), 0.0, 0.94)
    old_tile_n = ss_old['nor_gl']

    # Distinct natural limestone slab tone palette (calm pale tones, each slab visibly individual!)
    slab_tones = np.array([
        [1.03, 1.01, 0.97],  # pale sunlit cream limestone
        [0.97, 0.95, 0.92],  # weathered warm ash-limestone
        [1.01, 0.97, 0.91],  # warm desert buff stone
        [0.93, 0.91, 0.88],  # slightly darker cool limestone
        [1.04, 0.99, 0.94],  # bleached pale travertine
        [0.96, 0.92, 0.87],  # dusty ochre-limestone
        [0.98, 0.94, 0.90],  # faint dusty rose-limestone
    ], dtype=np.float32)

    # Populate each slab individually with unique crop/rotation/flip & subtle tone
    for r_idx in range(n_rows):
        for c_idx in range(n_cols):
            mask = (ri == r_idx) & (ci == c_idx)
            ys, xs = np.where(mask)
            if len(ys) == 0:
                continue
            y0, y1 = int(ys.min()), int(ys.max()) + 1
            x0, x1 = int(xs.min()), int(xs.max()) + 1
            sh, sw = y1 - y0, x1 - x0

            # Mix sandstone_cracks and old_sandstone_02 differently per slab
            use_mix = float(rng.uniform(0.15, 0.45))
            # Pick random 512x512 sub-window from 1024x1024 CC0 scans
            ox = int(rng.integers(0, 1024))
            oy = int(rng.integers(0, 1024))
            rot = int(rng.integers(0, 4))
            flip = rng.random() < 0.5
            win = 384
            # Periodic crop
            iy = (oy + np.linspace(0, win, sh, endpoint=False).astype(np.int32)) % 1024
            ix = (ox + np.linspace(0, win, sw, endpoint=False).astype(np.int32)) % 1024
            patch_a = base_tile_a[iy[:, None], ix[None, :]] * (1.0 - use_mix) + old_tile_a[iy[:, None], ix[None, :]] * use_mix
            patch_n = base_tile_n[iy[:, None], ix[None, :]] * (1.0 - use_mix) + old_tile_n[iy[:, None], ix[None, :]] * use_mix
            if rot == 2:
                patch_a = patch_a[::-1, ::-1]
                patch_n = patch_n[::-1, ::-1].copy()
                patch_n[:, :, 0] = 1.0 - patch_n[:, :, 0]
                patch_n[:, :, 1] = 1.0 - patch_n[:, :, 1]
            if flip:
                patch_a = patch_a[:, ::-1]
                patch_n = patch_n[:, ::-1].copy()
                patch_n[:, :, 0] = 1.0 - patch_n[:, :, 0]

            tone = slab_tones[int(rng.integers(0, len(slab_tones)))] * float(rng.uniform(0.955, 1.045))
            # Midline slabs slightly cooler/paler travertine strip
            if r_idx == 4:
                tone = tone * np.array([0.97, 0.96, 0.95], np.float32)

            sub_m = mask[y0:y1, x0:x1]
            slab_alb[y0:y1, x0:x1] = np.where(sub_m[:, :, None], patch_a * tone[None, None, :], slab_alb[y0:y1, x0:x1])
            slab_nrm[y0:y1, x0:x1] = np.where(sub_m[:, :, None], patch_n, slab_nrm[y0:y1, x0:x1])
            slab_rough_var[y0:y1, x0:x1] = np.where(sub_m, float(rng.uniform(-0.04, 0.04)), slab_rough_var[y0:y1, x0:x1])

    # Organic branching hairline cracks drawn across ~45% of slabs!
    crack_im = Image.new('L', (size, size), 0)
    cdraw = ImageDraw.Draw(crack_im)
    for r_idx in range(n_rows):
        for c_idx in range(n_cols):
            if rng.random() > 0.48:
                continue
            sx0 = (col_edges[c_idx] + 3.5) / 7.0 * size
            sx1 = (col_edges[c_idx + 1] + 3.5) / 7.0 * size
            sy0 = (1.0 - (row_edges[r_idx + 1] + 4.238) / 8.476) * size
            sy1 = (1.0 - (row_edges[r_idx] + 4.238) / 8.476) * size
            # Start crack near a slab edge or corner and wander organically across the slab
            edge_side = int(rng.integers(0, 4))
            if edge_side == 0:
                px, py = float(rng.uniform(sx0, sx1)), sy0 + 4
                ang = float(rng.uniform(0.35, 2.75))
            elif edge_side == 1:
                px, py = float(rng.uniform(sx0, sx1)), sy1 - 4
                ang = float(rng.uniform(-2.75, -0.35))
            elif edge_side == 2:
                px, py = sx0 + 4, float(rng.uniform(sy0, sy1))
                ang = float(rng.uniform(-1.1, 1.1))
            else:
                px, py = sx1 - 4, float(rng.uniform(sy0, sy1))
                ang = float(rng.uniform(2.0, 4.2))
            n_steps = int(rng.integers(10, 26))
            pts = [(px, py)]
            for st in range(n_steps):
                ang += float(rng.uniform(-0.48, 0.48))
                step_l = float(rng.uniform(6.0, 14.0))
                px = np.clip(px + math.cos(ang) * step_l, sx0 + 3, sx1 - 3)
                py = np.clip(py + math.sin(ang) * step_l, sy0 + 3, sy1 - 3)
                pts.append((px, py))
                # Occasional fine Y-branch crack
                if st == n_steps // 2 and rng.random() < 0.55:
                    bx, by, bang = px, py, ang + float(rng.choice([-0.8, 0.8]))
                    bpts = [(bx, by)]
                    for _ in range(int(rng.integers(4, 10))):
                        bang += float(rng.uniform(-0.4, 0.4))
                        bx = np.clip(bx + math.cos(bang) * 8.0, sx0 + 3, sx1 - 3)
                        by = np.clip(by + math.sin(bang) * 8.0, sy0 + 3, sy1 - 3)
                        bpts.append((bx, by))
                    cdraw.line(bpts, fill=int(rng.integers(120, 185)), width=1)
            cdraw.line(pts, fill=int(rng.integers(160, 235)), width=int(rng.choice([1, 1, 2])))
    crack_map = np.asarray(crack_im.filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255.0

    # Worn edges, chipped slab shoulders & sand-packed joints!
    wob = (n_mid - 0.5) * 0.016 + (n_hi - 0.5) * 0.006
    d_wob = np.maximum(0.0, d_joint + wob)
    inner_mask = (np.abs(gx) < 3.46) & (np.abs(gz) < 4.20)
    # Recessed mortar/sand joint (~2.6cm soft weathered groove)
    joint_groove = np.exp(-(d_wob / 0.018) ** 2) * inner_mask
    # Chipped/worn bevel shoulder extending ~4.5cm from joint
    worn_shoulder = np.exp(-(d_wob / 0.048) ** 2) * (1.0 - joint_groove) * inner_mask
    # Extra chipping at slab corners
    corner_d = np.sqrt(dx_edge * dx_edge + dz_edge * dz_edge)
    corner_chip = np.exp(-(corner_d / 0.065) ** 2) * smoothstep(0.45, 0.78, n_mid) * inner_mask

    # Faint old mineral/water stains & ancient foot-traffic patina
    n_stain = tileable_noise(size, size, freqs=(3, 6, 12), weights=(0.55, 0.30, 0.15), seed=547)
    stain_ring = smoothstep(0.58, 0.78, n_stain) * (0.55 + 0.45 * n_lo)
    # Subtle darker damp/mineral patches mostly near outer edges & scattered quietly across board
    edge_dist = np.minimum(3.5 - np.abs(gx), 4.238 - np.abs(gz))
    outer_dust = (1.0 - smoothstep(0.0, 0.75, edge_dist)) * (0.45 + 0.55 * n_lo)

    # Windblown desert sand color drifted into joints and creeping softly along outer curb corners!
    sand_tile = desaturate_and_grade(sand_s['Diffuse'], sat=0.68, gain=(1.04, 1.00, 0.92))
    # Tile 1024 -> 2048
    sand_2k = np.tile(sand_tile, (2, 2, 1))
    sand_in_joints = np.clip(joint_groove * (0.65 + 0.35 * n_mid) + corner_chip * 0.55 + outer_dust * 0.42, 0.0, 0.88)

    # Combine slab stone + faint stains + worn edges + hairline cracks + sand in joints
    albedo = slab_alb.copy()
    # Faint old warm-taupe stains (quiet enough to never confuse gameplay!)
    stain_col = np.array([0.62, 0.56, 0.48], np.float32)[None, None, :]
    albedo = albedo * (1.0 - stain_ring[:, :, None] * 0.14) + stain_col * (stain_ring[:, :, None] * 0.14)
    # Worn slightly paler/dustier beveled slab edges
    albedo = albedo * (1.0 - worn_shoulder[:, :, None] * 0.07) + np.array([0.74, 0.69, 0.60], np.float32) * (worn_shoulder[:, :, None] * 0.05)
    # Hairline cracks (dark recessed micro-fissures with faint dust)
    albedo = albedo * (1.0 - crack_map[:, :, None] * 0.34) + np.array([0.46, 0.41, 0.35], np.float32) * (crack_map[:, :, None] * 0.16)
    # Sand drifted in joints & outer border!
    sand_joint_col = sand_2k * 0.72 + np.array([0.58, 0.52, 0.42], np.float32)[None, None, :] * 0.28
    albedo = albedo * (1.0 - sand_in_joints[:, :, None]) + sand_joint_col * sand_in_joints[:, :, None]
    # Keep pale & calm (mean sRGB ~ 0.72-0.78 so dark champions ALWAYS pop!)
    albedo = np.clip(albedo, 0.18, 0.90)

    # Height & normals: blend slab micro-grain with recessed joints, worn bevels, corner chips & hairline cracks
    H = np.clip(
        0.74 - joint_groove * 0.34 - corner_chip * 0.18 - worn_shoulder * 0.05 - crack_map * 0.24 + (n_hi - 0.5) * 0.04,
        0.0, 1.0
    )
    nrm_macro = height_to_normal_arr(H, strength=4.2, wrap=False)
    nrm = blend_normals_rnm(nrm_macro, slab_nrm, w2=0.35)

    # ORM: matte limestone (worn center slabs ~0.85, dusty joints/edges ~0.96, zero metalness)
    ao = np.clip(0.96 - joint_groove * 0.22 - crack_map * 0.18 - corner_chip * 0.12, 0.62, 1.0)
    center_wear = np.exp(-((gx / 2.6) ** 2 + (gz / 3.2) ** 2)) * 0.06
    rough = np.clip(0.91 - center_wear + slab_rough_var + sand_in_joints * 0.07 + crack_map * 0.05, 0.82, 0.98)
    metal = np.zeros_like(ao)
    orm = np.stack([ao, rough, metal], axis=-1)

    save_rgb(albedo, os.path.join(out_dir, 'limestone_floor_albedo.png'))
    save_rgb(nrm, os.path.join(out_dir, 'limestone_floor_normal.png'))
    save_rgb(orm, os.path.join(out_dir, 'limestone_floor_orm.png'))
    print('  Built limestone_floor (2048x2048 unique 7x8 slabs, hairline cracks, sand joints, stains)')


# ==============================================================================
# 5. WORN DESERT SANDSTONE FOR STEPS, BORDERS & LANDINGS (1024x1024 CC0)
# ==============================================================================
def gen_worn_sandstone(cc0_dir, out_dir, size=1024):
    """Worn, pitted, uneven ancient sandstone for front/rear steps, curbs, borders & Processional Way."""
    ss_cr = load_cc0_set(cc0_dir, 'sandstone_cracks', size)
    ss_bl = load_cc0_set(cc0_dir, 'sandstone_blocks_04', size)

    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.5, 0.3, 0.2), seed=601)
    # Blend sandstone_cracks (70%) + sandstone_blocks_04 eroded surface (30%) for heavy authentic weathered stone
    diff = ss_cr['Diffuse'] * 0.72 + ss_bl['Diffuse'] * 0.28
    # Slightly warmer/deeper weathered desert sandstone so pale 7x8 limestone floor frames crisply!
    albedo = desaturate_and_grade(diff, sat=0.60, gain=(0.89, 0.84, 0.77), gamma=1.10)
    albedo *= (0.92 + 0.16 * n_lo[:, :, None])
    albedo = np.clip(albedo, 0.14, 0.86)

    nrm = blend_normals_rnm(ss_cr['nor_gl'], ss_bl['nor_gl'], w2=0.45)
    ao = np.clip(ss_cr['arm'][:, :, 0] * 0.7 + ss_bl['arm'][:, :, 0] * 0.3, 0.55, 1.0)
    rough = np.clip(0.88 + (ss_cr['arm'][:, :, 1] - 0.5) * 0.16, 0.82, 0.98)
    orm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    save_rgb(albedo, os.path.join(out_dir, 'sandstone_albedo.png'))
    save_rgb(nrm, os.path.join(out_dir, 'sandstone_normal.png'))
    save_rgb(orm, os.path.join(out_dir, 'sandstone_orm.png'))
    print('  Built sandstone (CC0 sandstone_cracks + sandstone_blocks_04)')


# ==============================================================================
# 6. SINGLE-STONE CARVED GUARDIAN STATUES (1024x1024 CC0 limestone monolith)
# ==============================================================================
def gen_guardian_stone(cc0_dir, out_dir, size=1024):
    """Unified single-stone weathered Mesopotamian carved limestone/sandstone for Lamassu statues."""
    old_s = load_cc0_set(cc0_dir, 'old_sandstone_02', size)
    cr_s = load_cc0_set(cc0_dir, 'sandstone_cracks', size)

    # Blend fine sedimentary limestone pitting with chiseled mineral warmth (one cohesive pale stone!)
    diff = cr_s['Diffuse'] * 0.65 + old_s['Diffuse'] * 0.35
    albedo = desaturate_and_grade(diff, sat=0.42, gain=(0.98, 0.95, 0.90), gamma=0.98)
    # Normalize to calm museum pale limestone (~0.66 mean) so carved AO shadows & worn highlights sculpt dramatically!
    lum = float((0.299 * albedo[:, :, 0] + 0.587 * albedo[:, :, 1] + 0.114 * albedo[:, :, 2]).mean())
    albedo = np.clip(albedo * (0.67 / max(0.2, lum)), 0.16, 0.88)

    nrm = blend_normals_rnm(cr_s['nor_gl'], old_s['nor_gl'], w2=0.35)
    ao = np.clip(cr_s['arm'][:, :, 0] * 0.75 + 0.25, 0.68, 1.0)
    rough = np.clip(0.84 + (cr_s['arm'][:, :, 1] - 0.5) * 0.18, 0.76, 0.96)
    orm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    save_rgb(albedo, os.path.join(out_dir, 'guardian_stone_albedo.png'))
    save_rgb(nrm, os.path.join(out_dir, 'guardian_stone_normal.png'))
    save_rgb(orm, os.path.join(out_dir, 'guardian_stone_orm.png'))
    print('  Built guardian_stone (single-stone weathered carved limestone)')


# ==============================================================================
# 7. NATURAL WINDBLOWN DESERT SAND (1024x1024 CC0 dense_sand + sandy_gravel_02, NO stripes!)
# ==============================================================================
def gen_desert_sand(cc0_dir, out_dir, size=1024):
    """Sunlit late-afternoon honey-coloured desert sand with organic curved wind ripples & desert grit (no straight repeating stripes)."""
    ds = load_cc0_set(cc0_dir, 'dense_sand', size)
    sg = load_cc0_set(cc0_dir, 'sandy_gravel_02', size)

    n_mix = tileable_noise(size, size, freqs=(3, 6, 12), weights=(0.55, 0.30, 0.15), seed=701)
    n_warp1 = tileable_noise(size, size, freqs=(2, 4, 8), weights=(0.55, 0.30, 0.15), seed=719)
    n_warp2 = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.50, 0.32, 0.18), seed=733)

    # Combine two rotated CC0 sand scans + fine desert grit to break photographic tile repeats
    ds_rot = np.rot90(ds['Diffuse'], 1)
    ds_n_rot = np.rot90(ds['nor_gl'], 1).copy()
    nx_o = ds_n_rot[:, :, 0] * 2.0 - 1.0
    ny_o = ds_n_rot[:, :, 1] * 2.0 - 1.0
    ds_n_rot[:, :, 0] = (-ny_o) * 0.5 + 0.5
    ds_n_rot[:, :, 1] = nx_o * 0.5 + 0.5

    w_mix = smoothstep(0.28, 0.72, n_mix)[:, :, None]
    sand_base = ds['Diffuse'] * (1.0 - w_mix * 0.45) + ds_rot * (w_mix * 0.45)
    sand_base = sand_base * 0.66 + sg['Diffuse'] * 0.34

    # Organic wind-blown curved desert ripples (domain-warped sinuous sand waves with patchy wind-scoured calm areas!)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    phase_a = (X * 7.0 + Y * 4.0) * 2.0 * math.pi + (n_warp1 - 0.5) * 9.5 + (n_warp2 - 0.5) * 3.2
    phase_b = (X * 11.0 - Y * 3.0) * 2.0 * math.pi + (n_warp2 - 0.5) * 8.0
    # Asymmetric aeolian ripple profile (steeper leeward slope, gentler windward face)
    rip_a = 0.5 + 0.5 * np.sin(phase_a + 0.32 * np.sin(phase_a))
    rip_b = 0.5 + 0.5 * np.sin(phase_b + 0.25 * np.sin(phase_b))
    rip_mask = smoothstep(0.22, 0.76, n_mix * 0.65 + n_warp1 * 0.35)
    ripple_h = (rip_a * 0.68 + rip_b * 0.32) * (0.35 + 0.65 * rip_mask)

    # Rich sunlit late-afternoon honey-coloured Mesopotamian desert sand (warm golden-amber, ZERO grey!)
    albedo = desaturate_and_grade(sand_base, sat=0.78, gain=(1.26, 1.03, 0.70), gamma=0.90)
    lum = float((0.299 * albedo[:, :, 0] + 0.587 * albedo[:, :, 1] + 0.114 * albedo[:, :, 2]).mean())
    albedo = np.clip(albedo * (0.67 / max(0.2, lum)), 0.18, 0.89)
    # Subtle warm sunlit crest highlight & cooler shadowed ripple trough tint so wind ripples read crisply!
    albedo *= (0.94 + 0.11 * ripple_h[:, :, None])
    albedo = np.clip(albedo, 0.18, 0.90)

    # Blend organic curved wind-ripple normals with CC0 dense_sand + sandy_gravel_02 micro-grain!
    nrm_rip = height_to_normal_arr(ripple_h, strength=4.6, wrap=True)
    nrm_base = blend_normals_rnm(ds['nor_gl'], ds_n_rot, w2=0.45)
    nrm_grain = blend_normals_rnm(nrm_base, sg['nor_gl'], w2=0.35)
    nrm = blend_normals_rnm(nrm_rip, nrm_grain, w2=0.62)

    ao = np.clip(0.84 + 0.16 * ds['arm'][:, :, 0] - (1.0 - ripple_h) * 0.08, 0.70, 1.0)
    rough = np.clip(0.90 + (ds['arm'][:, :, 1] - 0.5) * 0.12, 0.84, 0.98)
    orm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    save_rgb(albedo, os.path.join(out_dir, 'sand_albedo.png'))
    save_rgb(nrm, os.path.join(out_dir, 'sand_normal.png'))
    save_rgb(orm, os.path.join(out_dir, 'sand_orm.png'))
    print('  Built desert_sand (late-afternoon honey-coloured sand + organic curved wind ripples + grit)')


# ==============================================================================
# 8. DATE PALM BARK (512x512 CC0) & DUSTY OLIVE PALM FRONDS (512x512)
# ==============================================================================
def gen_palm_textures(cc0_dir, out_dir, size=512):
    pb = load_cc0_set(cc0_dir, 'palm_bark', size)
    # Warm rugged fibrous desert date-palm bark with deeper ring contrast!
    bark_alb = desaturate_and_grade(pb['Diffuse'], sat=0.68, gain=(1.18, 1.06, 0.90), gamma=1.08)
    bark_nrm = pb['nor_gl']
    bark_ao = np.clip(pb['arm'][:, :, 0] * 0.75 + 0.25, 0.50, 1.0)
    bark_r = np.clip(0.90 + (pb['arm'][:, :, 1] - 0.5) * 0.12, 0.85, 0.98)
    bark_orm = np.stack([bark_ao, bark_r, np.zeros_like(bark_ao)], axis=-1)

    save_rgb(bark_alb, os.path.join(out_dir, 'palm_bark_albedo.png'))
    save_rgb(bark_nrm, os.path.join(out_dir, 'palm_bark_normal.png'))
    save_rgb(bark_orm, os.path.join(out_dir, 'palm_bark_orm.png'))

    # Dual-band Date-Palm Leaflet PBR texture:
    #   Top half    (V_img in [0.0, 0.5], i.e. UV v in [0.5, 1.0]): dusty desert olive-sage green fronds!
    #   Bottom half (V_img in [0.5, 1.0], i.e. UV v in [0.0, 0.5]): dry sun-baked golden-brown dead fronds!
    yy = np.linspace(0, 1, size, dtype=np.float32)
    xx = np.linspace(0, 1, size, dtype=np.float32)
    U, V_img = np.meshgrid(xx, yy)
    # Local V_blade in [0, 1] inside EACH half!
    V_blade = (V_img * 2.0) % 1.0
    is_dry_band = (V_img >= 0.5).astype(np.float32)
    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.5, 0.3, 0.2), seed=801)
    n_hi = tileable_noise(size, size, freqs=(16, 32, 64), weights=(0.45, 0.35, 0.20), seed=809)

    veins = 0.5 + 0.5 * np.sin(V_blade * 32.0 * math.pi + (n_lo - 0.5) * 0.5)
    rib = np.exp(-((V_blade - 0.5) / 0.060) ** 2)
    tip_dry = smoothstep(0.66, 1.0, U)
    base_stem = 1.0 - smoothstep(0.0, 0.18, U)
    edge_dry = smoothstep(0.42, 0.50, np.abs(V_blade - 0.5))

    # Band 1: Dusty desert date-palm olive-sage green (ZERO mint!)
    gr = 0.28 + 0.06 * n_lo + 0.025 * veins + 0.13 * rib + 0.11 * base_stem + 0.20 * tip_dry + 0.08 * edge_dry
    gg = 0.34 + 0.06 * n_lo + 0.030 * veins + 0.12 * rib + 0.09 * base_stem + 0.09 * tip_dry + 0.05 * edge_dry
    gb = 0.19 + 0.03 * n_lo + 0.015 * veins + 0.05 * rib + 0.04 * base_stem + 0.04 * tip_dry + 0.02 * edge_dry

    # Band 2: Authentic sun-baked DRY BROWN / STRAW dead hanging fronds below the green crown!
    dr = 0.48 + 0.10 * n_lo + 0.04 * veins + 0.11 * rib - 0.06 * base_stem + 0.06 * tip_dry
    dg = 0.36 + 0.08 * n_lo + 0.03 * veins + 0.09 * rib - 0.05 * base_stem + 0.04 * tip_dry
    db = 0.21 + 0.05 * n_lo + 0.02 * veins + 0.05 * rib - 0.03 * base_stem + 0.02 * tip_dry

    r = gr * (1.0 - is_dry_band) + dr * is_dry_band
    g = gg * (1.0 - is_dry_band) + dg * is_dry_band
    b = gb * (1.0 - is_dry_band) + db * is_dry_band
    leaf_alb = desaturate_and_grade(np.stack([r, g, b], axis=-1), sat=0.74, gain=(0.98, 0.98, 0.96))

    H = np.clip(0.46 + 0.36 * rib + 0.10 * veins + (n_hi - 0.5) * 0.05, 0.0, 1.0)
    leaf_nrm = height_to_normal_arr(H, strength=4.2, wrap=True)
    leaf_ao = np.clip(0.84 + 0.16 * (1.0 - np.abs(V_blade - 0.5) * 1.4), 0.72, 1.0)
    leaf_r = np.clip(0.80 - 0.08 * rib + 0.10 * tip_dry + 0.08 * is_dry_band + (n_hi - 0.5) * 0.08, 0.68, 0.96)
    leaf_orm = np.stack([leaf_ao, leaf_r, np.zeros_like(leaf_ao)], axis=-1)

    save_rgb(leaf_alb, os.path.join(out_dir, 'palm_leaf_albedo.png'))
    save_rgb(leaf_nrm, os.path.join(out_dir, 'palm_leaf_normal.png'))
    save_rgb(leaf_orm, os.path.join(out_dir, 'palm_leaf_orm.png'))
    print('  Built palm_bark (CC0 palm_bark) & palm_leaf (dusty olive green + dry tips)')


# ==============================================================================
# 9. WEATHERED LAPIS TRIM, AGED OCHRE/BRONZE TRIM, BASALT & RUBBLE
# ==============================================================================
def gen_trim_and_accent_textures(cc0_dir, out_dir, size=512):
    pat = load_cc0_set(cc0_dir, 'blue_plaster_weathered', size)
    rock = load_cc0_set(cc0_dir, 'rock_wall_04', size)
    clay = load_cc0_set(cc0_dir, 'clay_plaster', size)
    mud = load_cc0_set(cc0_dir, 'brown_mud_dry', size)

    # 1. Weathered deep crazed lapis frieze trim (matches cobalt-brick!)
    crackle_d = tileable_voronoi_crackle(size, n_cells=81, seed=901)
    crazing = 1.0 - smoothstep(0.0, 0.085, crackle_d)
    n_lo = tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.5, 0.3, 0.2), seed=907)
    pat_luma = 0.299 * pat['Diffuse'][:, :, 0] + 0.587 * pat['Diffuse'][:, :, 1] + 0.114 * pat['Diffuse'][:, :, 2]
    lapis_rgb = np.stack([
        0.070 + 0.040 * pat_luma + 0.025 * n_lo,
        0.135 + 0.065 * pat_luma + 0.035 * n_lo,
        0.265 + 0.090 * pat_luma + 0.055 * n_lo,
    ], axis=-1)
    lapis_rgb = lapis_rgb * (1.0 - crazing[:, :, None] * 0.28) + np.array([0.30, 0.32, 0.35], np.float32) * (crazing[:, :, None] * 0.20)
    lapis_nrm = blend_normals_rnm(height_to_normal_arr(1.0 - crazing * 0.22, strength=3.8), pat['nor_gl'], w2=0.35)
    lapis_orm = np.stack([
        np.clip(0.92 - crazing * 0.14, 0.72, 1.0),
        np.clip(0.48 + crazing * 0.40 + (n_lo - 0.5) * 0.10, 0.38, 0.92),
        np.zeros((size, size), np.float32),
    ], axis=-1)
    save_rgb(np.clip(lapis_rgb, 0, 1), os.path.join(out_dir, 'lapis_albedo.png'))
    save_rgb(lapis_nrm, os.path.join(out_dir, 'lapis_normal.png'))
    save_rgb(lapis_orm, os.path.join(out_dir, 'lapis_orm.png'))

    # 2. Aged glazed ochre-cream & tarnished bronze trim (with real mineral micro-grain & patina!)
    n_hi = tileable_noise(size, size, freqs=(16, 32, 64, 128), weights=(0.35, 0.30, 0.20, 0.15), seed=919)
    rock_l = 0.299 * rock['Diffuse'][:, :, 0] + 0.587 * rock['Diffuse'][:, :, 1] + 0.114 * rock['Diffuse'][:, :, 2]
    rock_det = (rock_l - float(rock_l.mean())) * 0.55
    gold_rgb = np.stack([
        0.60 + 0.20 * rock_det + 0.08 * (n_hi - 0.5),
        0.48 + 0.17 * rock_det + 0.07 * (n_hi - 0.5),
        0.28 + 0.11 * rock_det + 0.04 * (n_hi - 0.5),
    ], axis=-1)
    # Subtle darker oxidation in crazing crevices
    gold_rgb = gold_rgb * (1.0 - crazing[:, :, None] * 0.28) + np.array([0.24, 0.21, 0.16], np.float32) * (crazing[:, :, None] * 0.20)
    gold_rgb = desaturate_and_grade(gold_rgb, sat=0.72, gain=(0.98, 0.97, 0.94))
    gold_nrm = blend_normals_rnm(rock['nor_gl'], height_to_normal_arr(1.0 - crazing * 0.20, strength=3.4), w2=0.45)
    gold_orm = np.stack([
        np.clip(0.84 + 0.16 * rock['arm'][:, :, 0] - crazing * 0.12, 0.58, 1.0),
        np.clip(0.54 + (n_hi - 0.5) * 0.16 + crazing * 0.28, 0.42, 0.90),
        np.clip(0.28 * (1.0 - crazing * 0.7), 0.0, 0.36),
    ], axis=-1)
    save_rgb(np.clip(gold_rgb, 0, 1), os.path.join(out_dir, 'aged_gold_albedo.png'))
    save_rgb(gold_nrm, os.path.join(out_dir, 'aged_gold_normal.png'))
    save_rgb(gold_orm, os.path.join(out_dir, 'aged_gold_orm.png'))

    # 3. Dusty weathered desert basalt/diorite plinth stone (CC0 rock_wall_04 — warm weathered stone, NOT pitch black trench!)
    bas_alb = desaturate_and_grade(rock['Diffuse'], sat=0.38, gain=(1.18, 1.12, 1.02), gamma=0.94)
    bas_nrm = rock['nor_gl']
    bas_orm = np.stack([
        np.clip(rock['arm'][:, :, 0], 0.55, 1.0),
        np.clip(0.88 + (rock['arm'][:, :, 1] - 0.5) * 0.12, 0.82, 0.97),
        np.zeros((size, size), np.float32),
    ], axis=-1)
    save_rgb(bas_alb, os.path.join(out_dir, 'basalt_albedo.png'))
    save_rgb(bas_nrm, os.path.join(out_dir, 'basalt_normal.png'))
    save_rgb(bas_orm, os.path.join(out_dir, 'basalt_orm.png'))

    # 4. Dusty earthen rubble/debris (CC0 brown_mud_dry + clay_plaster)
    rub_alb = desaturate_and_grade(mud['Diffuse'] * 0.65 + clay['Diffuse'] * 0.35, sat=0.58, gain=(1.15, 1.08, 0.96), gamma=0.95)
    rub_nrm = blend_normals_rnm(mud['nor_gl'], clay['nor_gl'], w2=0.4)
    rub_orm = np.stack([
        np.clip(mud['arm'][:, :, 0], 0.55, 1.0),
        np.clip(0.92 + (mud['arm'][:, :, 1] - 0.5) * 0.08, 0.86, 0.98),
        np.zeros((size, size), np.float32),
    ], axis=-1)
    save_rgb(rub_alb, os.path.join(out_dir, 'rubble_albedo.png'))
    save_rgb(rub_nrm, os.path.join(out_dir, 'rubble_normal.png'))
    save_rgb(rub_orm, os.path.join(out_dir, 'rubble_orm.png'))
    print('  Built lapis, aged_gold, basalt, and rubble PBR sets')


def build_all(cc0_dir, existing_tex_dir, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    print(f'Synthesizing realistic Ishtar Gate PBR textures -> {out_dir}')
    gen_sun_dried_mudbrick(cc0_dir, out_dir, size=1024)
    gen_glazed_lapis_brick(cc0_dir, out_dir, size=1024)
    gen_ishtar_relief_realistic(cc0_dir, existing_tex_dir, out_dir, size=1024)
    gen_limestone_floor_2k(cc0_dir, out_dir, size=2048)
    gen_worn_sandstone(cc0_dir, out_dir, size=1024)
    gen_guardian_stone(cc0_dir, out_dir, size=1024)
    gen_desert_sand(cc0_dir, out_dir, size=1024)
    gen_palm_textures(cc0_dir, out_dir, size=512)
    gen_trim_and_accent_textures(cc0_dir, out_dir, size=512)
    print('Done synthesizing all PBR maps.')


if __name__ == '__main__':
    if len(sys.argv) < 4:
        raise SystemExit('Usage: realism_textures.py <cc0_dir> <existing_tex_dir> <out_dir>')
    build_all(sys.argv[1], sys.argv[2], sys.argv[3])
