#!/usr/bin/env python3
"""
Pack rebuilt Sun Court GLB with KHR_mesh_quantization + EXT_texture_webp (<= 2048px)
+ embedded Cycles 256-sample High-Noon Lightmap & Contact AO (UV1), verifying all limits.

Usage:
  python3 blender/saga-arenas/pack-suncourt-realism.py <raw.glb> <lightmap.png> <ao.png> <out.glb>
"""
import importlib.util
import io
import json
import os
import struct
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('glb_pack_webp', os.path.join(HERE, 'glb-pack-webp.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

BAKED_MATS = {
    'ritual-stone', 'basalt', 'law-relief', 'earthen-brick', 'sandstone',
    'guardian-stone', 'lapis', 'aged-gold', 'sand', 'palm-bark', 'leaf',
    'cloth-crimson', 'cloth-cream', 'cloth-indigo', 'skin', 'hair',
}


def warm_flame_mat(m):
    pbr = m.setdefault('pbrMetallicRoughness', {})
    pbr['baseColorFactor'] = [1.0, 0.72, 0.28, 1.0]
    pbr['roughnessFactor'] = 1.0
    pbr['metallicFactor'] = 0.0
    m['emissiveFactor'] = [1.0, 0.84, 0.60]


def verify_glb(path):
    sz = os.path.getsize(path)
    with open(path, 'rb') as f:
        _, _, _ = struct.unpack('<4sII', f.read(12))
        jl, _ = struct.unpack('<I4s', f.read(8))
        g = json.loads(f.read(jl))
        bl, _ = struct.unpack('<I4s', f.read(8))
        bd = f.read(bl)
    meshes = len(g.get('meshes', []))
    lights = len(g.get('extensions', {}).get('KHR_lights_punctual', {}).get('lights', []))
    max_dim = 0
    non_webp = []
    for i, img in enumerate(g.get('images', [])):
        if img.get('mimeType') != 'image/webp':
            non_webp.append((i, img.get('mimeType')))
        bv = g['bufferViews'][img['bufferView']]
        raw = bd[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        im = Image.open(io.BytesIO(raw))
        max_dim = max(max_dim, im.size[0], im.size[1])
    uv1_meshes = sum(1 for m in g.get('meshes', []) if 'TEXCOORD_1' in m['primitives'][0]['attributes'])
    occ_uv1 = sum(1 for m in g.get('materials', []) if m.get('occlusionTexture', {}).get('texCoord') == 1)
    print(f'VERIFY {path}:')
    print(f'  Size: {sz/1e6:.2f} MB decimal ({sz/1024/1024:.2f} MiB, {sz:,} bytes; limit < 8.00 MB) -> {"PASS" if sz < 8_000_000 else "FAIL"}')
    print(f'  Meshes: {meshes} (limit <= 25) -> {"PASS" if meshes <= 25 else "FAIL"}')
    print(f'  Max tex dim: {max_dim}px (limit <= 2048) -> {"PASS" if max_dim <= 2048 else "FAIL"}')
    print(f'  Non-WebP images: {len(non_webp)} -> {"PASS" if not non_webp else "FAIL"}')
    print(f'  Embedded lights: {lights} -> {"PASS" if lights == 0 else "FAIL"}')
    print(f'  Meshes w/ UV1: {uv1_meshes}, Mats w/ UV1 AO: {occ_uv1}')
    assert sz < 8_000_000, f'GLB exceeds 8,000,000 bytes: {sz}'
    assert meshes <= 25, f'Mesh count exceeds 25: {meshes}'
    assert max_dim <= 2048, f'Texture exceeds 2048px: {max_dim}'
    assert not non_webp, f'Non-WebP images found: {non_webp}'
    assert lights == 0, f'Embedded lights found: {lights}'


def pack_suncourt(raw_glb, lightmap_png, ao_png, out_glb):
    mod.pack_glb(
        raw_glb, out_glb,
        mat_tweaks={'flame': warm_flame_mat},
        mat_max_sizes={
            ('ritual-stone', 'color'): 1280, ('ritual-stone', 'normal'): 768,  ('ritual-stone', 'orm'): 512,
            ('law-relief', 'color'): 1536,   ('law-relief', 'normal'): 1024,   ('law-relief', 'orm'): 512,
            ('earthen-brick', 'color'): 1024,('earthen-brick', 'normal'): 640, ('earthen-brick', 'orm'): 512,
            ('sandstone', 'color'): 768,     ('sandstone', 'normal'): 512,     ('sandstone', 'orm'): 384,
            ('guardian-stone', 'color'): 768,('guardian-stone', 'normal'): 512,('guardian-stone', 'orm'): 384,
            ('sand', 'color'): 768,          ('sand', 'normal'): 512,          ('sand', 'orm'): 384,
            ('cloth-crimson', 'color'): 512, ('cloth-crimson', 'normal'): 384, ('cloth-crimson', 'orm'): 256,
            ('cloth-cream', 'color'): 512,   ('cloth-cream', 'normal'): 384,   ('cloth-cream', 'orm'): 256,
            ('cloth-indigo', 'color'): 512,  ('cloth-indigo', 'normal'): 384,  ('cloth-indigo', 'orm'): 256,
            ('palm-bark', 'color'): 512,     ('palm-bark', 'normal'): 384,     ('palm-bark', 'orm'): 256,
            ('leaf', 'color'): 512,          ('leaf', 'normal'): 384,          ('leaf', 'orm'): 256,
            ('lapis', 'color'): 512,         ('lapis', 'normal'): 384,         ('lapis', 'orm'): 256,
            ('aged-gold', 'color'): 512,     ('aged-gold', 'normal'): 384,     ('aged-gold', 'orm'): 256,
            ('basalt', 'color'): 512,        ('basalt', 'normal'): 384,        ('basalt', 'orm'): 256,
            ('skin', 'color'): 256,          ('skin', 'normal'): 256,          ('skin', 'orm'): 128,
            ('hair', 'color'): 256,          ('hair', 'normal'): 256,          ('hair', 'orm'): 128,
            ('terracotta', 'color'): 256,    ('terracotta', 'normal'): 256,    ('terracotta', 'orm'): 128,
            ('wax', 'color'): 256,           ('wax', 'normal'): 256,           ('wax', 'orm'): 128,
            'flame': 128,
        },
        webp_q_color=76,
        webp_q_normal=74,
        webp_q_orm=70,
        webp_q_emissive=80,
        max_size=512,
        quantize=True,
        lightmap_path=lightmap_png,
        ao_path=ao_png,
        baked_materials=BAKED_MATS,
        webp_q_lightmap=84,
        webp_q_ao=80,
    )
    verify_glb(out_glb)


if __name__ == '__main__':
    if len(sys.argv) < 5:
        raise SystemExit('Usage: pack-suncourt-realism.py <raw.glb> <lightmap.png> <ao.png> <out.glb>')
    pack_suncourt(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
