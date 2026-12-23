#!/usr/bin/env python3
"""
Synthesize museum-grade photographic PBR texture sets for Saga IV · Sun Court
(High-Noon Mesopotamian Law Senate) using 100% CC0 Poly Haven 2K scans + procedural
Mesopotamian architecture, woven linen awnings & muted mineral-dyed robes, fine 1/3-size
sun-dried mudbrick (zero cartoon orange!), worn limestone steps, unique 2048x2048 7x8 floor,
and sunlit desert sand.

Usage:
  python3 blender/saga-arenas/suncourt_textures.py <cc0_dir> <out_dir>
"""
import importlib.util
import math
import os
import sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('realism_textures', os.path.join(HERE, 'realism_textures.py'))
rt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rt)


def gen_woven_linen_set(cc0_dir, out_dir, name, dye_rgb, stripe_rgb, sat=0.52, size=512, seed=4100):
    """
    Authentic hand-loomed Mesopotamian woven linen/wool PBR set from CC0 rough_linen:
    - Crisp woven warp/weft thread normal & roughness variation
    - Muted ancient mineral dyes (sun-faded madder rust-crimson, dusty slate-indigo, raw unbleached flax)
    - Subtle woven selvedge/stripe band & sun-bleached tonal variation (zero flat toy color!)
    """
    lin = rt.load_cc0_set(cc0_dir, 'rough_linen', size)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)

    n_fade = rt.tileable_noise(size, size, freqs=(3, 6, 12), weights=(0.50, 0.32, 0.18), seed=seed)
    n_slub = rt.tileable_noise(size, size, freqs=(16, 48, 96), weights=(0.35, 0.40, 0.25), seed=seed + 7)
    # Fine woven warp & weft slub threads augmenting CC0 rough_linen
    warp = 0.5 + 0.5 * np.sin(X * 140.0 * math.pi + n_slub * 1.2)
    weft = 0.5 + 0.5 * np.sin(Y * 140.0 * math.pi + n_slub * 1.2)
    weave = 0.5 * warp + 0.5 * weft

    # Base woven thread luminance from CC0 rough_linen
    lin_l = 0.299 * lin['Diffuse'][:, :, 0] + 0.587 * lin['Diffuse'][:, :, 1] + 0.114 * lin['Diffuse'][:, :, 2]
    lin_rel = np.clip(lin_l / max(0.2, float(lin_l.mean())), 0.62, 1.32)

    # Subtle traditional Mesopotamian woven border bands ONLY at the extreme edge V=[0.88..0.97]
    # (used cleanly on sagging awning edge valances, while lawmakers sample V in [0.05..0.82] -> ZERO plaid stripes on robes!)
    stripe_mask = (
        rt.smoothstep(0.875, 0.888, Y) * (1.0 - rt.smoothstep(0.935, 0.948, Y))
        + rt.smoothstep(0.955, 0.963, Y) * (1.0 - rt.smoothstep(0.978, 0.986, Y)) * 0.72
    )
    stripe_mask = np.clip(stripe_mask, 0.0, 1.0)

    base_col = np.array(dye_rgb, np.float32)[None, None, :]
    str_col = np.array(stripe_rgb, np.float32)[None, None, :]
    col = base_col * (1.0 - stripe_mask[:, :, None] * 0.72) + str_col * (stripe_mask[:, :, None] * 0.72)

    # Sun-faded bleaching variation across fabric (desert noon sun gently fades exposed weave!)
    bleach = rt.smoothstep(0.30, 0.82, n_fade) * 0.18
    col = col * (1.0 - bleach[:, :, None]) + np.array([0.74, 0.69, 0.60], np.float32)[None, None, :] * bleach[:, :, None]
    col = col * (0.86 + 0.26 * (lin_rel[:, :, None] - 0.5)) * (0.94 + 0.10 * weave[:, :, None])
    col = rt.desaturate_and_grade(np.clip(col, 0.0, 1.0), sat=sat, gain=(1.0, 1.0, 1.0), gamma=1.02)

    # Crisp woven linen normal map (CC0 rough_linen + subtle slub weave height)
    n_slub_nrm = rt.height_to_normal_arr(weave * 0.35 + n_slub * 0.25, strength=2.6, wrap=True)
    nrm = rt.blend_normals_rnm(lin['nor_gl'], n_slub_nrm, w2=0.45)

    ao = np.clip(lin['arm'][:, :, 0] * 0.85 + 0.15, 0.65, 1.0)
    rough = np.clip(0.91 + (lin['arm'][:, :, 1] - 0.5) * 0.14, 0.84, 0.99)
    orm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    rt.save_rgb(col, os.path.join(out_dir, f'{name}_albedo.png'))
    rt.save_rgb(nrm, os.path.join(out_dir, f'{name}_normal.png'))
    rt.save_rgb(orm, os.path.join(out_dir, f'{name}_orm.png'))
    print(f'  Built {name} (CC0 rough_linen woven cloth in muted mineral dye)')


def gen_lawmaker_skin_hair_and_desk(cc0_dir, out_dir, size=512):
    """Matte natural sun-weathered Mesopotamian skin, dark textured beard/hair, clay tablets & ochre parchment."""
    cl = rt.load_cc0_set(cc0_dir, 'clay_plaster', size)
    os2 = rt.load_cc0_set(cc0_dir, 'old_sandstone_02', size)
    pb = rt.load_cc0_set(cc0_dir, 'palm_bark', size)
    lin = rt.load_cc0_set(cc0_dir, 'rough_linen', size)

    # 1. Natural warm sun-weathered Mediterranean/Mesopotamian olive-bronze matte skin (warm readable tones even in deep gallery shade!)
    n_sk = rt.tileable_noise(size, size, freqs=(8, 24, 64), weights=(0.45, 0.35, 0.20), seed=4201)
    sk_base = rt.desaturate_and_grade(cl['Diffuse'], sat=0.38, gain=(1.14, 0.94, 0.76), gamma=0.92)
    sk_alb = np.clip(sk_base * 0.40 + np.array([0.74, 0.56, 0.43], np.float32) * 0.60 * (0.94 + 0.12 * n_sk[:, :, None]), 0.0, 1.0)
    flat_n = np.array([0.5, 0.5, 1.0], np.float32)[None, None, :]
    sk_nrm = cl['nor_gl'] * 0.25 + flat_n * 0.75
    sk_orm = np.stack([np.full((size, size), 0.96, np.float32), np.full((size, size), 0.76, np.float32), np.zeros((size, size), np.float32)], axis=-1)
    rt.save_rgb(sk_alb, os.path.join(out_dir, 'skin_albedo.png'))
    rt.save_rgb(sk_nrm, os.path.join(out_dir, 'skin_normal.png'))
    rt.save_rgb(sk_orm, os.path.join(out_dir, 'skin_orm.png'))

    # 2. Natural dark chestnut-umber & charcoal Mesopotamian hair & beards (readable sculpted texture, NEVER ink-black!)
    yy = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(xx, yy)
    strands = 0.5 + 0.5 * np.sin(X * 160.0 * math.pi + np.sin(Y * 26.0 * math.pi) * 2.2)
    h_alb = np.clip(rt.desaturate_and_grade(pb['Diffuse'], sat=0.32, gain=(0.48, 0.39, 0.31), gamma=1.08) * (0.84 + 0.34 * strands[:, :, None]), 0.08, 0.56)
    h_nrm = rt.blend_normals_rnm(pb['nor_gl'], rt.height_to_normal_arr(strands * 0.45, strength=3.4, wrap=True), w2=0.65)
    h_orm = np.stack([np.clip(0.80 + 0.20 * strands, 0.65, 1.0), np.full((size, size), 0.84, np.float32), np.zeros((size, size), np.float32)], axis=-1)
    rt.save_rgb(h_alb, os.path.join(out_dir, 'hair_albedo.png'))
    rt.save_rgb(h_nrm, os.path.join(out_dir, 'hair_normal.png'))
    rt.save_rgb(h_orm, os.path.join(out_dir, 'hair_orm.png'))

    # 3. Warm sunlit Mesopotamian terracotta cuneiform clay seals/tablets on senate desks (baked clay, never dark mud!)
    rows_w = 0.5 + 0.5 * np.sin(Y * 42.0 * math.pi) * (0.5 + 0.5 * np.sin(X * 88.0 * math.pi))
    tc_alb = rt.desaturate_and_grade(cl['Diffuse'] * 0.55 + os2['Diffuse'] * 0.45, sat=0.58, gain=(1.38, 1.04, 0.78), gamma=0.84)
    tc_alb = np.clip(tc_alb * 0.60 + np.array([0.74, 0.49, 0.34], np.float32) * 0.40, 0.0, 1.0)
    tc_alb *= (0.92 + 0.12 * rows_w[:, :, None])
    tc_nrm = rt.blend_normals_rnm(cl['nor_gl'], rt.height_to_normal_arr(rows_w * 0.35, strength=3.0, wrap=True), w2=0.5)
    tc_orm = np.stack([cl['arm'][:, :, 0], np.clip(0.82 + (cl['arm'][:, :, 1] - 0.5) * 0.12, 0.72, 0.94), np.zeros((size, size), np.float32)], axis=-1)
    rt.save_rgb(np.clip(tc_alb, 0, 1), os.path.join(out_dir, 'terracotta_albedo.png'))
    rt.save_rgb(tc_nrm, os.path.join(out_dir, 'terracotta_normal.png'))
    rt.save_rgb(tc_orm, os.path.join(out_dir, 'terracotta_orm.png'))

    # 4. Warm golden-ochre royal beeswax seals & writing boards on senate desks
    wx_alb = rt.desaturate_and_grade(lin['Diffuse'] * 0.50 + os2['Diffuse'] * 0.50, sat=0.52, gain=(1.26, 1.08, 0.80), gamma=0.86)
    wx_alb = np.clip(wx_alb * 0.65 + np.array([0.82, 0.68, 0.44], np.float32) * 0.35, 0.0, 1.0)
    wx_orm = np.stack([np.full((size, size), 0.94, np.float32), np.full((size, size), 0.76, np.float32), np.zeros((size, size), np.float32)], axis=-1)
    rt.save_rgb(np.clip(wx_alb, 0, 1), os.path.join(out_dir, 'wax_albedo.png'))
    rt.save_rgb(lin['nor_gl'] * 0.40 + flat_n * 0.60, os.path.join(out_dir, 'wax_normal.png'))
    rt.save_rgb(wx_orm, os.path.join(out_dir, 'wax_orm.png'))
    print('  Built skin, hair, terracotta, and wax PBR sets')


def gen_noon_sand(cc0_dir, out_dir, size=1024):
    """Bright high-noon Mesopotamian desert sand with organic wind ripples & fine grit (pale sunlit sand, never grey or cartoon orange)."""
    ds = rt.load_cc0_set(cc0_dir, 'dense_sand', size)
    sg = rt.load_cc0_set(cc0_dir, 'sandy_gravel_02', size)
    n_mix = rt.tileable_noise(size, size, freqs=(3, 6, 12), weights=(0.55, 0.30, 0.15), seed=4301)
    n_w1 = rt.tileable_noise(size, size, freqs=(2, 4, 8), weights=(0.55, 0.30, 0.15), seed=4309)

    ds_rot = np.rot90(ds['Diffuse'], 1)
    ds_n_rot = np.rot90(ds['nor_gl'], 1).copy()
    nx_o, ny_o = ds_n_rot[:, :, 0] * 2.0 - 1.0, ds_n_rot[:, :, 1] * 2.0 - 1.0
    ds_n_rot[:, :, 0] = (-ny_o) * 0.5 + 0.5
    ds_n_rot[:, :, 1] = nx_o * 0.5 + 0.5

    w_mix = rt.smoothstep(0.28, 0.72, n_mix)[:, :, None]
    base = (ds['Diffuse'] * (1.0 - w_mix * 0.45) + ds_rot * (w_mix * 0.45)) * 0.66 + sg['Diffuse'] * 0.34

    yy, xx = np.meshgrid(np.linspace(0, 1, size, endpoint=False, dtype=np.float32),
                         np.linspace(0, 1, size, endpoint=False, dtype=np.float32), indexing='ij')
    phase = (xx * 7.0 + yy * 3.0) * 2.0 * math.pi + (n_w1 - 0.5) * 9.0
    rip = (0.5 + 0.5 * np.sin(phase + 0.3 * np.sin(phase))) * (0.4 + 0.6 * rt.smoothstep(0.25, 0.75, n_mix))

    # High-noon sun-bleached warm pale desert sand with crisp sunlit wind-ripple relief!
    alb = rt.desaturate_and_grade(base, sat=0.66, gain=(1.22, 1.08, 0.86), gamma=0.88)
    lum = float((0.299 * alb[:, :, 0] + 0.587 * alb[:, :, 1] + 0.114 * alb[:, :, 2]).mean())
    alb = np.clip(alb * (0.71 / max(0.2, lum)) * (0.91 + 0.17 * rip[:, :, None]), 0.22, 0.92)

    nrm = rt.blend_normals_rnm(rt.height_to_normal_arr(rip, strength=5.0, wrap=True),
                               rt.blend_normals_rnm(ds['nor_gl'], sg['nor_gl'], w2=0.35), w2=0.65)
    ao = np.clip(0.86 + 0.14 * ds['arm'][:, :, 0], 0.74, 1.0)
    rough = np.clip(0.91 + (ds['arm'][:, :, 1] - 0.5) * 0.10, 0.86, 0.98)
    rt.save_rgb(alb, os.path.join(out_dir, 'sand_albedo.png'))
    rt.save_rgb(nrm, os.path.join(out_dir, 'sand_normal.png'))
    rt.save_rgb(np.stack([ao, rough, np.zeros_like(ao)], axis=-1), os.path.join(out_dir, 'sand_orm.png'))
    print('  Built sand (high-noon sunlit Mesopotamian desert sand + curved wind ripples)')


def build_all(cc0_dir, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    print(f'Synthesizing Sun Court realism PBR textures -> {out_dir}')
    # Reuse proven museum-grade CC0 Mesopotamian architectural materials from realism_textures.py!
    rt.gen_sun_dried_mudbrick(cc0_dir, out_dir, size=1024)
    rt.gen_limestone_floor_2k(cc0_dir, out_dir, size=2048)
    rt.gen_worn_sandstone(cc0_dir, out_dir, size=1024)
    rt.gen_guardian_stone(cc0_dir, out_dir, size=1024)
    rt.gen_palm_textures(cc0_dir, out_dir, size=512)
    rt.gen_trim_and_accent_textures(cc0_dir, out_dir, size=512)
    # Override basalt with monolithic dark carved Mesopotamian diorite matching the 3 carved black-diorite law stelae & throne!
    # (Smooth fine-grained chiseled charcoal-slate stone — NEVER garden cobblestones on Hammurabi's royal throne!)
    sc_r = rt.load_cc0_set(cc0_dir, 'sandstone_cracks', 512)
    n_dio = rt.tileable_noise(512, 512, freqs=(6, 18, 48, 110), weights=(0.35, 0.30, 0.20, 0.15), seed=4511)
    dio_alb = rt.desaturate_and_grade(sc_r['Diffuse'], sat=0.14, gain=(0.30, 0.30, 0.31), gamma=1.18)
    dio_alb = np.clip(dio_alb * (0.86 + 0.28 * n_dio[:, :, None]), 0.07, 0.32)
    dio_nrm = rt.blend_normals_rnm(sc_r['nor_gl'], rt.height_to_normal_arr(n_dio * 0.40, strength=2.2, wrap=True), w2=0.45)
    dio_orm = np.stack([np.clip(0.84 + 0.16 * sc_r['arm'][:, :, 0], 0.65, 1.0),
                        np.clip(0.56 + (sc_r['arm'][:, :, 1] - 0.5) * 0.18 + (0.5 - n_dio) * 0.08, 0.44, 0.76),
                        np.zeros((512, 512), np.float32)], axis=-1)
    rt.save_rgb(dio_alb, os.path.join(out_dir, 'basalt_albedo.png'))
    rt.save_rgb(dio_nrm, os.path.join(out_dir, 'basalt_normal.png'))
    rt.save_rgb(dio_orm, os.path.join(out_dir, 'basalt_orm.png'))
    # Sun Court bespoke high-noon sand, woven linen awnings/robes (muted dyes!) & natural lawmaker skin/hair/tablets!
    gen_noon_sand(cc0_dir, out_dir, size=1024)
    # Muted ancient mineral dyes (sun-faded madder terracotta-crimson, dusty slate-indigo, warm raw unbleached flax linen!)
    gen_woven_linen_set(cc0_dir, out_dir, 'cloth_crimson',
                        dye_rgb=(0.50, 0.23, 0.19), stripe_rgb=(0.72, 0.60, 0.42), sat=0.66, seed=4101)
    gen_woven_linen_set(cc0_dir, out_dir, 'cloth_indigo',
                        dye_rgb=(0.24, 0.31, 0.42), stripe_rgb=(0.66, 0.60, 0.48), sat=0.58, seed=4113)
    gen_woven_linen_set(cc0_dir, out_dir, 'cloth_cream',
                        dye_rgb=(0.74, 0.65, 0.50), stripe_rgb=(0.48, 0.34, 0.24), sat=0.60, seed=4127)
    gen_lawmaker_skin_hair_and_desk(cc0_dir, out_dir, size=512)
    print('Done synthesizing all Sun Court PBR maps.')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit('Usage: suncourt_textures.py <cc0_dir> <out_dir>')
    build_all(sys.argv[1], sys.argv[2])
