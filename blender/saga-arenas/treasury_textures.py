#!/usr/bin/env python3
"""
Synthesize sharp photographic PBR texture sets for Saga III · Buried Treasury
(Underground Drowned Royal Vault) using 100% CC0 Poly Haven 2K scans + procedural
Mesopotamian carving, wet flood tide-lines, mineral salt crust, tarnished bronze,
dull old gold, broken pottery, and a unique 2048x2048 7x8 limestone battle floor.

Usage:
  python3 blender/saga-arenas/treasury_textures.py <cc0_dir> <out_dir>
"""
import importlib.util
import math
import os
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('realism_textures', os.path.join(HERE, 'realism_textures.py'))
rt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rt)


def load_cc0_any(cc0_dir, asset_id, size):
    """Load CC0 Poly Haven asset supporting both .png and .jpg files."""
    return rt.load_cc0_set(cc0_dir, asset_id, size)


# ==============================================================================
# 1. SHARP WET DARK SUBTERRANEAN LIMESTONE MASONRY (vault_stone, 1024x1024)
# ==============================================================================
def gen_vault_stone(cc0_dir, out_dir, size=1024):
    """
    Crisp dressed wet subterranean Mesopotamian limestone blocks:
    - Real photographic stone ashlar & chisel grain (CC0 castle_brick_07 + sandstone_blocks_04 + sandstone_cracks)
    - Cool dark blue-grey limestone palette (sharp micro-detail up close, ZERO blurry speckle!)
    - Subtle vertical water mineral streaks & pale damp lime/salt crust traces
    """
    cb = load_cc0_any(cc0_dir, 'castle_brick_07', size)
    sb = load_cc0_any(cc0_dir, 'sandstone_blocks_04', size)
    sc = load_cc0_any(cc0_dir, 'sandstone_cracks', size)

    n_lo = rt.tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.5, 0.3, 0.2), seed=3101)
    n_hi = rt.tileable_noise(size, size, freqs=(32, 64, 128), weights=(0.45, 0.35, 0.20), seed=3107)
    # Vertical subterranean water seepage mineral streaks (stretched along Y!)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    n_streak_x = rt.tileable_noise(size, size, freqs=(12, 24, 48), weights=(0.45, 0.35, 0.20), seed=3113)
    streak = rt.smoothstep(0.56, 0.80, np.roll(n_streak_x, 0, axis=0) * 0.72 + 0.28 * np.sin(X * 22.0 * math.pi + n_lo * 2.5) * 0.5 + 0.14)
    # Crisp fine mineral salt efflorescence specks along porous stone seams
    salt_vein = rt.smoothstep(0.76, 0.90, n_hi * 0.65 + streak * 0.45) * 0.32

    # Combine photographic ashlar blocks (castle_brick_07) with dressed limestone micro-grain (sandstone_blocks_04 + cracks)
    base_rgb = cb['Diffuse'] * 0.62 + sb['Diffuse'] * 0.24 + sc['Diffuse'] * 0.14
    # Re-grade to crisp cold dark blue-grey wet subterranean limestone (sharp mortar contrast, zero blurry speckle!)
    alb = rt.desaturate_and_grade(base_rgb, sat=0.20, gain=(0.60, 0.66, 0.76), gamma=1.10)
    # Darken damp water seepage streaks & add subtle pale calcareous mineral salt traces
    alb *= (1.0 - streak[:, :, None] * 0.26)
    alb = alb * (1.0 - salt_vein[:, :, None]) + np.array([0.56, 0.59, 0.62], np.float32) * salt_vein[:, :, None]

    # Sharp high-definition photographic normals (RNM blend of castle_brick_07 + sandstone_cracks!)
    nrm = rt.blend_normals_rnm(cb['nor_gl'], sc['nor_gl'], w2=0.58)
    nrm = rt.blend_normals_rnm(nrm, sb['nor_gl'], w2=0.38)

    ao = np.clip(cb['arm'][:, :, 0] * 0.65 + sb['arm'][:, :, 0] * 0.35, 0.38, 1.0)
    # Damp mineral streaks are noticeably glossier (wet sheen) while rough dry limestone stays matte!
    rough = np.clip(0.84 - streak * 0.34 + (cb['arm'][:, :, 1] - 0.5) * 0.22 + salt_vein * 0.14, 0.36, 0.96)
    orm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    rt.save_rgb(alb, os.path.join(out_dir, 'vault_stone_albedo.png'))
    rt.save_rgb(nrm, os.path.join(out_dir, 'vault_stone_normal.png'))
    rt.save_rgb(orm, os.path.join(out_dir, 'vault_stone_orm.png'))
    print('  Built vault_stone (sharp wet dark blue-grey limestone + mineral streaks + salt traces)')


# ==============================================================================
# 2. WORN CARVED MESOPOTAMIAN RELIEF STONE (carved_relief, 1024x1024)
# ==============================================================================
def gen_carved_relief(cc0_dir, out_dir, size=1024):
    """
    Sharp worn carved subterranean Mesopotamian reliefs for pier panels, rear shrine walls & portal jambs:
    - Real limestone micro-grain (CC0 old_sandstone_02 + sandstone_cracks)
    - Incised Babylonian architectural registers: stepped dentils, sacred rosettes, wave-scroll friezes & fluted channels
    - Deep dark mineral patina inside carved grooves, pale worn stone on high carved ridges!
    """
    os2 = load_cc0_any(cc0_dir, 'old_sandstone_02', size)
    sc = load_cc0_any(cc0_dir, 'sandstone_cracks', size)

    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    n_lo = rt.tileable_noise(size, size, freqs=(4, 8, 16), weights=(0.5, 0.3, 0.2), seed=3201)
    n_hi = rt.tileable_noise(size, size, freqs=(32, 64, 128), weights=(0.45, 0.35, 0.20), seed=3209)

    # Build authentic Mesopotamian carved architectural relief heightfield!
    H = np.full((size, size), 0.55, dtype=np.float32)
    # 1. Stepped horizontal frieze registers (4 bands per tile)
    band_y = (Y * 4.0) % 1.0
    # Crisp carved double border grooves framing each register
    groove = (
        (1.0 - rt.smoothstep(0.0, 0.032, np.abs(band_y - 0.08)))
        + (1.0 - rt.smoothstep(0.0, 0.032, np.abs(band_y - 0.92)))
        + (1.0 - rt.smoothstep(0.0, 0.025, np.abs(band_y - 0.16)))
        + (1.0 - rt.smoothstep(0.0, 0.025, np.abs(band_y - 0.84)))
    )
    H -= np.clip(groove, 0.0, 1.0) * 0.26

    # 2. Alternating carved Babylonian 8-petal rosettes & stepped cuneiform/chevron relief blocks inside registers!
    in_reg = rt.smoothstep(0.18, 0.22, band_y) * (1.0 - rt.smoothstep(0.78, 0.82, band_y))
    cell_x = (X * 6.0) % 1.0
    cell_i = np.floor(X * 6.0).astype(np.int32)
    band_i = np.floor(Y * 4.0).astype(np.int32)
    # Local coords centered in each carved medallion/panel
    dx = (cell_x - 0.5) * 2.0
    dy = ((band_y - 0.5) / 0.30)
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    # Carved 8-petal Babylonian sacred rosette (on alternating cells)
    petal = 0.5 + 0.5 * np.cos(ang * 8.0)
    rosette_rim = rt.smoothstep(0.88, 0.72, r) * rt.smoothstep(0.18, 0.30, r) * (0.45 + 0.55 * petal)
    rosette_core = rt.smoothstep(0.24, 0.12, r)
    rosette = np.clip(rosette_rim * 0.85 + rosette_core, 0.0, 1.0)

    # Carved stepped recessed cuneiform-like vertical wedges & stepped ziggurat chevron (on alternate cells)
    wg_x = (cell_x * 4.0) % 1.0
    wg_y = ((band_y - 0.22) / 0.56 * 3.0) % 1.0
    wedge = rt.smoothstep(0.12, 0.28, wg_x) * (1.0 - rt.smoothstep(0.55, 0.72, wg_x)) * rt.smoothstep(0.15, 0.32, wg_y) * (1.0 - rt.smoothstep(0.68, 0.85, wg_y))
    panel_frame = rt.smoothstep(0.08, 0.14, cell_x) * (1.0 - rt.smoothstep(0.86, 0.92, cell_x))

    is_ros = (((cell_i + band_i) % 2) == 0).astype(np.float32)
    carve_pos = in_reg * (is_ros * rosette * 0.28 + (1.0 - is_ros) * panel_frame * (0.14 - wedge * 0.30))
    # Erode/weather some relief regions so ancient wear feels organic (NOT machine-stamped!)
    wear = rt.smoothstep(0.32, 0.72, n_lo)
    H += carve_pos * (0.55 + 0.45 * wear)
    # Subtle stone micro-pitting & cracks
    H += (n_hi - 0.5) * 0.08 - (1.0 - sc['arm'][:, :, 0]) * 0.16
    H = np.clip(H, 0.0, 1.0)

    # Photographic stone base re-graded to cold blue-grey subterranean carved limestone
    base = rt.desaturate_and_grade(os2['Diffuse'] * 0.65 + sc['Diffuse'] * 0.35, sat=0.20, gain=(0.60, 0.66, 0.76), gamma=1.06)
    # Deep dark mineral patina trapped inside recessed carved cuts, pale worn silver-grey stone on high relief crests!
    crevice = rt.smoothstep(0.54, 0.26, H)
    ridge = rt.smoothstep(0.58, 0.78, H)
    alb = base * (1.0 - crevice[:, :, None] * 0.56) * (1.0 + ridge[:, :, None] * 0.32)
    alb = np.clip(alb, 0.0, 1.0)

    nrm_carve = rt.height_to_normal_arr(H, strength=9.5, wrap=True)
    nrm = rt.blend_normals_rnm(nrm_carve, os2['nor_gl'], w2=0.45)
    nrm = rt.blend_normals_rnm(nrm, sc['nor_gl'], w2=0.34)

    ao = np.clip(0.95 - crevice * 0.52 - (1.0 - sc['arm'][:, :, 0]) * 0.20, 0.32, 1.0)
    rough = np.clip(0.82 - ridge * 0.12 + crevice * 0.10 + (n_hi - 0.5) * 0.10, 0.52, 0.96)
    orm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    rt.save_rgb(alb, os.path.join(out_dir, 'carved_relief_albedo.png'))
    rt.save_rgb(nrm, os.path.join(out_dir, 'carved_relief_normal.png'))
    rt.save_rgb(orm, os.path.join(out_dir, 'carved_relief_orm.png'))
    print('  Built carved_relief (worn Babylonian rosettes, stepped registers & incised grooves)')


# ==============================================================================
# 3. UNIQUE 2048x2048 PALE COLD-LIMESTONE 7x8 FLOOR (limestone_floor, 2048x2048)
# ==============================================================================
def gen_vault_floor_2k(cc0_dir, out_dir, size=2048):
    """
    Unique 2048x2048 7x8 subterranean limestone floor slabs:
    - Pale cool worn limestone (clearly brightest large surface so dark red & black champions pop on 390px phone!)
    - Individual tonal shift per slab, chipped worn edges, hairline cracks, damp silt & mineral salt in joints!
    """
    sc = load_cc0_any(cc0_dir, 'sandstone_cracks', 1024)
    os2 = load_cc0_any(cc0_dir, 'old_sandstone_02', 1024)
    mud = load_cc0_any(cc0_dir, 'brown_mud_dry', 1024)

    cols, rows = 7, 8
    rng = np.random.default_rng(3307)
    alb = np.zeros((size, size, 3), dtype=np.float32)
    nrm = np.zeros((size, size, 3), dtype=np.float32)
    ao = np.ones((size, size), dtype=np.float32)
    rough = np.full((size, size), 0.86, dtype=np.float32)
    H = np.full((size, size), 0.72, dtype=np.float32)

    cw, ch = size / float(cols), size / float(rows)
    n_macro = rt.tileable_noise(size, size, freqs=(3, 6, 12, 24), weights=(0.35, 0.30, 0.20, 0.15), seed=3313)
    n_fine = rt.tileable_noise(size, size, freqs=(32, 64, 128), weights=(0.45, 0.35, 0.20), seed=3319)

    for r in range(rows):
        y0, y1 = int(round(r * ch)), int(round((r + 1) * ch))
        sh = y1 - y0
        for c in range(cols):
            x0, x1 = int(round(c * cw)), int(round((c + 1) * cw))
            sw = x1 - x0
            # Independent tangent-safe random photographic crop per slab (ZERO countable repeat!)
            src = sc if ((r * 7 + c * 3) % 3 != 0) else os2
            ry = int(rng.integers(0, src['Diffuse'].shape[0]))
            rx = int(rng.integers(0, src['Diffuse'].shape[1]))
            patch_d = np.roll(src['Diffuse'], (ry, rx), axis=(0, 1))[:sh, :sw]
            patch_n = np.roll(src['nor_gl'], (ry, rx), axis=(0, 1))[:sh, :sw]
            patch_a = np.roll(src['arm'], (ry, rx), axis=(0, 1))[:sh, :sw]

            # Pale cool-neutral worn limestone per-slab tone (high readability for dark red & black champions, authentic stone!)
            tone = rng.uniform(0.90, 1.08)
            cool_shift = rng.uniform(-0.02, 0.025)
            slab_rgb = rt.desaturate_and_grade(patch_d, sat=0.20, gain=(1.04 * tone, 1.06 * tone, (1.10 + cool_shift) * tone), gamma=0.92)
            # Keep every slab pale enough for strong dark-champion contrast while preserving rich ancient stone texture!
            slab_rgb = slab_rgb * 0.74 + np.array([0.65 * tone, 0.68 * tone, 0.71 * tone], np.float32) * 0.26

            yy_l = np.linspace(0, 1, sh, dtype=np.float32)[:, None]
            xx_l = np.linspace(0, 1, sw, dtype=np.float32)[None, :]
            ex = np.minimum(xx_l, 1.0 - xx_l)
            ey = np.minimum(yy_l, 1.0 - yy_l)
            ed = np.minimum(ex, ey)
            nf = n_fine[y0:y1, x0:x1]

            # Chipped worn slab bevel + recessed damp silt joint!
            j_w = 0.024 + 0.014 * nf
            slab_mask = rt.smoothstep(j_w * 0.45, j_w * 1.55, ed)
            # Subtle pale worn scuff along bevel shoulder
            bevel_band = rt.smoothstep(j_w, j_w * 2.2, ed) * (1.0 - rt.smoothstep(j_w * 2.2, j_w * 4.5, ed))

            # Damp dark flood silt + faint mineral salt caught inside mortar joints
            silt_rgb = np.array([0.24, 0.27, 0.30], np.float32) * (0.85 + 0.30 * nf[:, :, None])
            tile_col = slab_rgb * slab_mask[:, :, None] + silt_rgb * (1.0 - slab_mask[:, :, None])
            tile_col += np.array([0.04, 0.04, 0.05], np.float32) * bevel_band[:, :, None]

            # Occasional hairline stone fracture across slab
            if rng.random() < 0.48:
                ang = rng.uniform(0, math.pi)
                off = rng.uniform(-0.25, 0.25)
                dist_c = np.abs((xx_l - 0.5) * math.cos(ang) + (yy_l - 0.5) * math.sin(ang) - off + (nf - 0.5) * 0.08)
                crack = (1.0 - rt.smoothstep(0.0, 0.011, dist_c)) * slab_mask
                tile_col *= (1.0 - crack[:, :, None] * 0.28)
                H[y0:y1, x0:x1] -= crack * 0.22

            alb[y0:y1, x0:x1] = tile_col
            nrm[y0:y1, x0:x1] = patch_n
            ao[y0:y1, x0:x1] = np.clip((0.52 + 0.48 * slab_mask) * (0.86 + 0.14 * patch_a[:, :, 0]), 0.42, 1.0)
            # Slightly damp sheen right near outer board edges & joints; matte worn stone centers!
            rough[y0:y1, x0:x1] = np.clip(0.88 - (1.0 - slab_mask) * 0.26 + (patch_a[:, :, 1] - 0.5) * 0.10, 0.54, 0.96)
            H[y0:y1, x0:x1] = np.clip(H[y0:y1, x0:x1] * slab_mask + 0.18 * (1.0 - slab_mask), 0.0, 1.0)

    # Subtle macro damp mineral staining near the outer 1-tile perimeter of the 7x8 floor (where floodwater lapped!)
    gy, gx = np.meshgrid(np.linspace(-1, 1, size, dtype=np.float32), np.linspace(-1, 1, size, dtype=np.float32), indexing='ij')
    edge_prox = rt.smoothstep(0.68, 1.0, np.maximum(np.abs(gx), np.abs(gy)))
    damp_stain = edge_prox * (0.45 + 0.55 * n_macro)
    alb *= (1.0 - damp_stain[:, :, None] * 0.16)
    rough = np.clip(rough - damp_stain * 0.22, 0.44, 0.96)

    nrm_h = rt.height_to_normal_arr(H, strength=5.0, wrap=False)
    nrm_final = rt.blend_normals_rnm(nrm_h, nrm, w2=0.55)
    orm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    rt.save_rgb(np.clip(alb, 0, 1), os.path.join(out_dir, 'limestone_floor_albedo.png'))
    rt.save_rgb(nrm_final, os.path.join(out_dir, 'limestone_floor_normal.png'))
    rt.save_rgb(orm, os.path.join(out_dir, 'limestone_floor_orm.png'))
    print('  Built limestone_floor (2048x2048 unique 7x8 worn pale cold limestone + damp joints)')


# ==============================================================================
# 4. ROUGH WET BEDROCK, FLOOD SILT, TARNISHED BRONZE, DULL GOLD, BROKEN POTTERY
# ==============================================================================
def gen_rock_silt_and_hoard(cc0_dir, out_dir, size=1024):
    rf = load_cc0_any(cc0_dir, 'rock_face', size)
    rw = load_cc0_any(cc0_dir, 'rock_wall_04', size)
    mud = load_cc0_any(cc0_dir, 'brown_mud_dry', size)
    grv = load_cc0_any(cc0_dir, 'sandy_gravel_02', size)
    rm = load_cc0_any(cc0_dir, 'rusty_metal_02', 512)
    bp = load_cc0_any(cc0_dir, 'blue_plaster_weathered', 512)
    cl = load_cc0_any(cc0_dir, 'clay_plaster', 512)
    os2 = load_cc0_any(cc0_dir, 'old_sandstone_02', 512)

    # 4A. Wet stratified subterranean bedrock (CC0 rock_face + rock_wall_04)
    n_s = rt.tileable_noise(size, size, freqs=(6, 12, 24), weights=(0.5, 0.3, 0.2), seed=3401)
    bed_rgb = rt.desaturate_and_grade(rf['Diffuse'] * 0.68 + rw['Diffuse'] * 0.32, sat=0.20, gain=(0.58, 0.65, 0.76), gamma=1.06)
    wet_mask = rt.smoothstep(0.42, 0.72, n_s)
    bed_rgb *= (1.0 - wet_mask[:, :, None] * 0.20)
    bed_nrm = rt.blend_normals_rnm(rf['nor_gl'], rw['nor_gl'], w2=0.48)
    bed_ao = np.clip(rf['arm'][:, :, 0] * 0.7 + rw['arm'][:, :, 0] * 0.3, 0.40, 1.0)
    bed_r = np.clip(0.84 - wet_mask * 0.38 + (rf['arm'][:, :, 1] - 0.5) * 0.18, 0.30, 0.94)
    rt.save_rgb(bed_rgb, os.path.join(out_dir, 'bedrock_albedo.png'))
    rt.save_rgb(bed_nrm, os.path.join(out_dir, 'bedrock_normal.png'))
    rt.save_rgb(np.stack([bed_ao, bed_r, np.zeros_like(bed_ao)], axis=-1), os.path.join(out_dir, 'bedrock_orm.png'))

    # 4B. Damp dark flood silt & waterborne grit (CC0 brown_mud_dry + sandy_gravel_02)
    silt_rgb = rt.desaturate_and_grade(mud['Diffuse'] * 0.62 + grv['Diffuse'] * 0.38, sat=0.30, gain=(0.42, 0.45, 0.48), gamma=1.18)
    silt_nrm = rt.blend_normals_rnm(mud['nor_gl'], grv['nor_gl'], w2=0.45)
    silt_ao = np.clip(mud['arm'][:, :, 0], 0.42, 1.0)
    silt_r = np.clip(0.58 + (mud['arm'][:, :, 1] - 0.5) * 0.28, 0.32, 0.86)
    rt.save_rgb(silt_rgb, os.path.join(out_dir, 'silt_albedo.png'))
    rt.save_rgb(silt_nrm, os.path.join(out_dir, 'silt_normal.png'))
    rt.save_rgb(np.stack([silt_ao, silt_r, np.zeros_like(silt_ao)], axis=-1), os.path.join(out_dir, 'silt_orm.png'))

    # 4C. Tarnished ancient Mesopotamian bronze + verdigris patina (512x512)
    sz = 512
    n_p = rt.tileable_noise(sz, sz, freqs=(6, 12, 24, 48), weights=(0.4, 0.3, 0.2, 0.1), seed=3501)
    verdigris = rt.smoothstep(0.56, 0.76, n_p * 0.72 + (1.0 - rm['arm'][:, :, 0]) * 0.45)
    rm_l = 0.299 * rm['Diffuse'][:, :, 0] + 0.587 * rm['Diffuse'][:, :, 1] + 0.114 * rm['Diffuse'][:, :, 2]
    rm_det = (rm_l - float(rm_l.mean())) * 0.65
    bronze_base = np.stack([
        0.46 + 0.22 * rm_det,
        0.34 + 0.16 * rm_det,
        0.19 + 0.09 * rm_det,
    ], axis=-1)
    verd_col = rt.desaturate_and_grade(bp['Diffuse'], sat=0.58, gain=(0.56, 0.88, 0.78)) * 0.65 + np.array([0.22, 0.39, 0.35], np.float32) * 0.35
    brz_alb = np.clip(bronze_base * (1.0 - verdigris[:, :, None] * 0.72) + verd_col * (verdigris[:, :, None] * 0.72), 0.0, 1.0)
    brz_nrm = rt.blend_normals_rnm(rm['nor_gl'], bp['nor_gl'], w2=0.35)
    brz_ao = np.clip(0.88 - verdigris * 0.22, 0.50, 1.0)
    brz_r = np.clip(0.36 + verdigris * 0.44 + (rm['arm'][:, :, 1] - 0.5) * 0.16, 0.28, 0.88)
    brz_m = np.clip(0.84 * (1.0 - verdigris * 0.82), 0.08, 0.90)
    rt.save_rgb(brz_alb, os.path.join(out_dir, 'tarnished_bronze_albedo.png'))
    rt.save_rgb(brz_nrm, os.path.join(out_dir, 'tarnished_bronze_normal.png'))
    rt.save_rgb(np.stack([brz_ao, brz_r, brz_m], axis=-1), os.path.join(out_dir, 'tarnished_bronze_orm.png'))

    # 4D. Heavy antique hammered dull old gold (512x512 — catches warm oil-lamp gleams cleanly!)
    silt_dust = rt.smoothstep(0.62, 0.82, n_p * 0.65 + (1.0 - os2['arm'][:, :, 0]) * 0.40)
    gold_base = np.stack([
        0.74 + 0.20 * rm_det,
        0.56 + 0.16 * rm_det,
        0.24 + 0.08 * rm_det,
    ], axis=-1)
    tarnish = np.array([0.28, 0.23, 0.16], np.float32)
    gld_alb = np.clip(gold_base * (1.0 - silt_dust[:, :, None] * 0.65) + tarnish * (silt_dust[:, :, None] * 0.65), 0.0, 1.0)
    gld_nrm = rt.blend_normals_rnm(rm['nor_gl'], os2['nor_gl'], w2=0.35)
    gld_ao = np.clip(0.90 - silt_dust * 0.25, 0.50, 1.0)
    gld_r = np.clip(0.30 + silt_dust * 0.48 + (rm['arm'][:, :, 1] - 0.5) * 0.14, 0.24, 0.86)
    gld_m = np.clip(0.90 * (1.0 - silt_dust * 0.78), 0.12, 0.95)
    rt.save_rgb(gld_alb, os.path.join(out_dir, 'dull_gold_albedo.png'))
    rt.save_rgb(gld_nrm, os.path.join(out_dir, 'dull_gold_normal.png'))
    rt.save_rgb(np.stack([gld_ao, gld_r, gld_m], axis=-1), os.path.join(out_dir, 'dull_gold_orm.png'))

    # 4E. Damp ancient Mesopotamian broken pottery (512x512 — wheel-thrown ribs + damp mineral stain)
    yy = np.linspace(0, 1, sz, endpoint=False, dtype=np.float32)[:, None]
    wheel_ribs = 0.5 + 0.5 * np.sin(yy * 46.0 * math.pi + n_p * 1.4)
    pot_rgb = rt.desaturate_and_grade(cl['Diffuse'] * 0.70 + os2['Diffuse'] * 0.30, sat=0.52, gain=(0.82, 0.68, 0.54), gamma=1.06)
    pot_rgb *= (0.92 + 0.12 * wheel_ribs[:, :, None]) * (1.0 - silt_dust[:, :, None] * 0.28)
    pot_nrm = rt.blend_normals_rnm(cl['nor_gl'], rt.height_to_normal_arr(wheel_ribs * 0.35 + n_p * 0.25, strength=3.6), w2=0.55)
    pot_ao = np.clip(cl['arm'][:, :, 0] * 0.88, 0.52, 1.0)
    pot_r = np.clip(0.76 - silt_dust * 0.16 + (cl['arm'][:, :, 1] - 0.5) * 0.16, 0.52, 0.94)
    rt.save_rgb(np.clip(pot_rgb, 0, 1), os.path.join(out_dir, 'broken_pottery_albedo.png'))
    rt.save_rgb(pot_nrm, os.path.join(out_dir, 'broken_pottery_normal.png'))
    rt.save_rgb(np.stack([pot_ao, pot_r, np.zeros_like(pot_ao)], axis=-1), os.path.join(out_dir, 'broken_pottery_orm.png'))

    # 4F. Soot-darkened bronze/stone oil lamps (512x512)
    lmp_alb = rt.desaturate_and_grade(rm['Diffuse'] * 0.5 + rw['Diffuse'][:sz, :sz] * 0.5, sat=0.30, gain=(0.40, 0.37, 0.33), gamma=1.15)
    lmp_orm = np.stack([np.clip(rm['arm'][:, :, 0], 0.5, 1.0), np.full((sz, sz), 0.64, np.float32), np.full((sz, sz), 0.35, np.float32)], axis=-1)
    rt.save_rgb(lmp_alb, os.path.join(out_dir, 'oil_lamps_albedo.png'))
    rt.save_rgb(rm['nor_gl'], os.path.join(out_dir, 'oil_lamps_normal.png'))
    rt.save_rgb(lmp_orm, os.path.join(out_dir, 'oil_lamps_orm.png'))
    print('  Built bedrock, silt, tarnished_bronze, dull_gold, broken_pottery, and oil_lamps PBR sets')


def build_all(cc0_dir, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    print(f'Synthesizing Buried Treasury PBR textures -> {out_dir}')
    gen_vault_stone(cc0_dir, out_dir, size=1024)
    gen_carved_relief(cc0_dir, out_dir, size=1024)
    gen_vault_floor_2k(cc0_dir, out_dir, size=2048)
    gen_rock_silt_and_hoard(cc0_dir, out_dir, size=1024)
    print('Done synthesizing Buried Treasury PBR maps.')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit('Usage: treasury_textures.py <cc0_dir> <out_dir>')
    build_all(sys.argv[1], sys.argv[2])
