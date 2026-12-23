#!/usr/bin/env python3
"""
Pack rebuilt Buried Treasury GLB with KHR_mesh_quantization + EXT_texture_webp (<= 2048px)
+ embedded Cycles 256-sample Lightmap & Contact AO (UV1), verifying all production limits.

Usage:
  python3 blender/saga-arenas/pack-treasury-realism.py <raw.glb> <lightmap.png> <ao.png> <out.glb>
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
    'ritual-stone', 'vault-stone', 'carved-relief', 'bedrock', 'silt',
    'tarnished-bronze', 'dull-gold', 'broken-pottery', 'oil-lamps',
}


def warm_flame_mat(m):
    pbr = m.setdefault('pbrMetallicRoughness', {})
    pbr['baseColorFactor'] = [1.0, 0.74, 0.30, 1.0]
    pbr['roughnessFactor'] = 0.85
    pbr['metallicFactor'] = 0.0
    m['emissiveFactor'] = [1.0, 0.65, 0.18]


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


def pack_treasury(raw_glb, lightmap_png, ao_png, out_glb):
    mod.pack_glb(
        raw_glb, out_glb,
        mat_tweaks={'flame': warm_flame_mat},
        mat_max_sizes={
            ('ritual-stone', 'color'): 1536,    ('ritual-stone', 'normal'): 768,    ('ritual-stone', 'orm'): 512,
            ('vault-stone', 'color'): 1024,     ('vault-stone', 'normal'): 768,     ('vault-stone', 'orm'): 512,
            ('carved-relief', 'color'): 1024,   ('carved-relief', 'normal'): 768,   ('carved-relief', 'orm'): 512,
            ('bedrock', 'color'): 1024,         ('bedrock', 'normal'): 640,         ('bedrock', 'orm'): 512,
            ('silt', 'color'): 768,             ('silt', 'normal'): 512,            ('silt', 'orm'): 384,
            ('tarnished-bronze', 'color'): 512, ('tarnished-bronze', 'normal'): 512,('tarnished-bronze', 'orm'): 384,
            ('dull-gold', 'color'): 512,        ('dull-gold', 'normal'): 512,       ('dull-gold', 'orm'): 384,
            ('broken-pottery', 'color'): 512,   ('broken-pottery', 'normal'): 512,  ('broken-pottery', 'orm'): 384,
            ('oil-lamps', 'color'): 384,        ('oil-lamps', 'normal'): 384,       ('oil-lamps', 'orm'): 256,
            ('tablet-glow', 'color'): 1024,     ('tablet-glow', 'emissive'): 1024,
            ('tablet-glow', 'normal'): 512,     ('tablet-glow', 'orm'): 512,
        },
        webp_q_color=80,
        webp_q_normal=78,
        webp_q_orm=74,
        webp_q_emissive=84,
        max_size=1024,
        quantize=True,
        lightmap_path=lightmap_png,
        ao_path=ao_png,
        baked_materials=BAKED_MATS,
        webp_q_lightmap=85,
        webp_q_ao=82,
    )
    verify_glb(out_glb)


if __name__ == '__main__':
    if len(sys.argv) < 5:
        raise SystemExit('Usage: pack-treasury-realism.py <raw.glb> <lightmap.png> <ao.png> <out.glb>')
    pack_treasury(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
