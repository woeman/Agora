#!/usr/bin/env python3
# Stand-in looks for Al-Farabi and Al-Ghazali, who have no art of their own yet: the main game's Avicenna and Averroes
# with their robes recoloured. Writes art/h/<id>.webp and bestiary/models/ph-<id>.glb. Delete this once they have real models.
#   python3 tools/recolour-counsel.py      (needs Pillow and numpy)
# then shrink each model: npx @gltf-transform/cli meshopt <in.glb> <out.glb>
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageOps
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# id: (source, mirror the head, [(from hue, to hue, half-width, least saturation, saturation x, value x)]), hues 0-255 as Pillow has them
LOOKS = {
    'alfarabi': ('avicenna', True, [(160, 108, 34, 60, .85, 1.1), (250, 26, 12, 105, .95, 1.25)]),
    'alghazali': ('averroes', False, [(2, 196, 10, 140, .62, .95), (155, 190, 45, 25, .8, .6)]),
}

def recolour(im, moves, top=0):  # top: leave the rows above this share alone (a face), and keep any transparency
    a = np.asarray(im.convert('RGB').convert('HSV')).astype(np.int16); out = a.copy()
    for src, dst, wide, sat, ks, kv in moves:
        off = (a[..., 0] - src + 128) % 256 - 128
        m = (abs(off) <= wide) & (a[..., 1] >= sat)
        m[:int(top * len(m))] = False
        out[..., 0][m] = (dst + off[m] // 3) % 256
        out[..., 1][m] = np.clip(a[..., 1][m] * ks, 0, 255); out[..., 2][m] = np.clip(a[..., 2][m] * kv, 0, 255)
    new = Image.fromarray(out.astype(np.uint8), 'HSV').convert('RGB')
    if 'A' in im.getbands(): new.putalpha(im.getchannel('A'))
    return new

for pid, (src, mirror, moves) in LOOKS.items():
    head = recolour(Image.open(f'{ROOT}/art/h/{src}.webp'), moves, .7)
    (ImageOps.mirror(head) if mirror else head).save(f'{ROOT}/art/h/{pid}.webp', quality=88)
    with tempfile.TemporaryDirectory() as t:
        recolour(Image.open(f'{ROOT}/art/m/{src}.webp'), moves).save(t + '/skin.png')
        subprocess.run([sys.executable, f'{ROOT}/tools/agm-to-glb.py', f'{pid}={src}:{t}/skin.png'], check=True)
