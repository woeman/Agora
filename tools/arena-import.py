#!/usr/bin/env python3
"""Imports painted arena art (Meshy text-to-image PNGs) into the game.
   python3 tools/arena-import.py <dir with <arena>_far.png, <arena>_tall.png, <arena>_floor.png>
Writes assets/arenas/<arena>/far.webp (16:9), farp.webp (9:16, phones held upright), floor.webp (floor material),
and js/content/arenaglow.js: the light sources found in each backdrop (torches, candles, windows, furnaces),
which the game makes flicker and breathe. Run node tools/gen-manifest.js afterwards. Needs Pillow and numpy."""
import sys, os, json
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1]
IDS = ['citadel', 'cathedral', 'exchange', 'labyrinth', 'academy', 'garden', 'oblivion', 'orrery', 'wilds', 'forge', 'tribunal', 'mirrors', 'wheel']

def glows(im, n=16):
    """Bright, small light sources: local maxima of luminance that stand well above their surroundings."""
    s = im.convert('RGB').resize((im.width // 8, im.height // 8), Image.BILINEAR)
    a = np.asarray(s).astype(np.float32) / 255; L = a @ np.array([.3, .59, .11], np.float32)
    h, w = L.shape
    # surroundings: a wide box blur
    k = 6; pad = np.pad(L, k, mode='edge'); cs = pad.cumsum(0).cumsum(1)
    box = (cs[2 * k:, 2 * k:] - cs[:-2 * k, 2 * k:] - cs[2 * k:, :-2 * k] + cs[:-2 * k, :-2 * k]) / (2 * k) ** 2
    box = box[:h, :w]
    score = (L - box) * L
    pts = []
    order = np.argsort(score.ravel())[::-1]
    for idx in order[:4000]:
        y, x = divmod(int(idx), w)
        if L[y, x] < .55 or score[y, x] < .06: break
        if any((x - p[0]) ** 2 + (y - p[1]) ** 2 < (w * .045) ** 2 for p in pts): continue
        # size: how far the brightness stays above half its peak
        r = 1
        while r < 8 and y - r >= 0 and y + r < h and x - r >= 0 and x + r < w and L[y, x - r:x + r + 1].mean() > (L[y, x] + box[y, x]) / 2: r += 1
        c = a[max(0, y - 1):y + 2, max(0, x - 1):x + 2].reshape(-1, 3).mean(0)
        c = c / max(1e-3, c.max())  # the light's hue at full brightness
        pts.append((x, y, r, '#%02x%02x%02x' % tuple(int(v * 255) for v in c), float(score[y, x])))
        if len(pts) >= n: break
    return [[round(p[0] / w, 4), round(p[1] / h, 4), round(p[2] / w, 4), p[3], round(min(1, p[4] * 4), 2)] for p in pts]

out = {}
for id in IDS:
    d = os.path.join(ROOT, 'assets', 'arenas', id); os.makedirs(d, exist_ok=True); out[id] = {}
    for src, dst, q in [('far', 'far', 80), ('tall', 'farp', 80), ('floor', 'floor', 84)]:
        p = os.path.join(SRC, f'{id}_{src}.png')
        if not os.path.exists(p): print('missing', p); continue
        im = Image.open(p).convert('RGB')
        im.save(os.path.join(d, dst + '.webp'), 'WEBP', quality=q, method=6)
        if dst != 'floor': out[id][dst] = glows(im)
    print(id, {k: len(v) for k, v in out[id].items()})
js = ("'use strict';\n// Light sources found in each painted arena backdrop by tools/arena-import.py: [x, y, radius, colour, strength],\n"
      "// with x, y and radius as fractions of the image. The arena makes them flicker and casts their glow (cosmetic only).\n"
      "const ARENA_GLOW = " + json.dumps(out, separators=(',', ':')) + ";\n")
open(os.path.join(ROOT, 'js', 'content', 'arenaglow.js'), 'w').write(js)
print('wrote js/content/arenaglow.js')
