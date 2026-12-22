#!/usr/bin/env python3
"""
Apply arena-specific texture/material adjustments and pack intermediate Blender GLBs
into quantized WebP GLBs (<= 5 MB) in bestiary/saga/.

Usage:
  python3 blender/saga-arenas/pack-arenas.py <buried-treasury|sun-court|ishtar-gate> <mid.glb> <out.glb>
"""
import importlib.util
import os
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('glb_pack_webp', os.path.join(HERE, 'glb-pack-webp.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
pack_glb = mod.pack_glb


def matte_floor_orm(im):
    a = np.asarray(im, np.uint8).copy()
    a[:, :, 1] = np.maximum(a[:, :, 1], 238)
    a[:, :, 2] = 0
    return Image.fromarray(a)


def treasury_floor(im):
    a = np.asarray(im, np.float32) / 255.0
    a = np.power(np.clip(a, 0, 1), 1.15)
    a[:, :, 0] *= 0.86
    a[:, :, 1] *= 0.80
    a[:, :, 2] *= 0.72
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


def boost_tablet_mat(m):
    pbr = m.setdefault('pbrMetallicRoughness', {})
    pbr['baseColorFactor'] = [1.0, 0.96, 0.80, 1.0]
    pbr['roughnessFactor'] = 0.22
    pbr['metallicFactor'] = 0.04
    m['emissiveFactor'] = [1.0, 0.88, 0.40]
    m['doubleSided'] = True


def sun_court_floor(im):
    arr = np.asarray(im.convert('RGB'), dtype=np.float32) / 255.0
    arr = np.power(np.clip(arr, 0, 1), 1.32)
    arr[..., 0] *= 0.90
    arr[..., 1] *= 0.82
    arr[..., 2] *= 0.72
    m = arr.mean(axis=(0, 1), keepdims=True)
    arr = np.clip(m + (arr - m) * 1.15, 0.0, 1.0)
    return Image.fromarray((arr * 255.0).round().astype(np.uint8), 'RGB')


def rich_cobalt(im):
    a = np.asarray(im, np.float32) / 255.0
    a = np.power(np.clip(a, 0, 1), 0.78)
    a[:, :, 0] *= 0.76
    a[:, :, 1] *= 1.18
    a[:, :, 2] *= 1.54
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


def rich_lapis(im):
    a = np.asarray(im, np.float32) / 255.0
    a = np.power(np.clip(a, 0, 1), 0.82)
    a[:, :, 0] *= 0.72
    a[:, :, 1] *= 1.12
    a[:, :, 2] *= 1.48
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


def warm_guardian_stone(im):
    a = np.asarray(im, np.float32) / 255.0
    a = np.power(np.clip(a, 0, 1), 0.96)
    a[:, :, 0] *= 1.18
    a[:, :, 1] *= 1.03
    a[:, :, 2] *= 0.78
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


def soft_ishtar_floor(im):
    a = np.asarray(im, np.float32) / 255.0
    a = np.power(np.clip(a, 0, 1), 1.10)
    a[:, :, 0] *= 0.88
    a[:, :, 1] *= 0.83
    a[:, :, 2] *= 0.76
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


ARENAS = {
    'buried-treasury': dict(
        color_transforms={'ritual-stone': treasury_floor},
        orm_transforms={'ritual-stone': matte_floor_orm},
        mat_tweaks={'tablet-glow': boost_tablet_mat},
    ),
    'sun-court': dict(
        color_transforms={'ritual-stone': sun_court_floor},
    ),
    'ishtar-gate': dict(
        color_transforms={
            'cobalt-brick': rich_cobalt,
            'lapis': rich_lapis,
            'guardian-stone': warm_guardian_stone,
            'ritual-stone': soft_ishtar_floor,
        },
        orm_transforms={'ritual-stone': matte_floor_orm},
    ),
}


if __name__ == '__main__':
    if len(sys.argv) < 4 or sys.argv[1] not in ARENAS:
        raise SystemExit('Usage: python3 pack-arenas.py <buried-treasury|sun-court|ishtar-gate> <mid.glb> <out.glb>')
    arena, mid_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
    pack_glb(mid_path, out_path, webp_q_color=82, webp_q_normal=88, webp_q_orm=80, max_size=512, **ARENAS[arena])
