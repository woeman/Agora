#!/usr/bin/env python3
# Shop-card art: a wider, half-length crop of each champion's splash painting (art/s), so the crowd shows
# the figure and not only the face. Output: art/c/<id>.webp, 4:3, 360x270. The face (ART_META fx, fy)
# sits about a quarter of the way down the crop.
#   python3 -I tools/gen-cards.py            # all 60
#   python3 -I tools/gen-cards.py plato kant # some
import json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
meta = json.loads(re.search(r'ART_META=(\{.*?\});', open(os.path.join(ROOT, 'js/meta.js')).read()).group(1))
W, H, SHOW, FACE = 360, 270, 0.64, 0.26   # output size; share of the painting's height shown; face height in the crop
os.makedirs(os.path.join(ROOT, 'art/c'), exist_ok=True)
for id in (sys.argv[1:] or sorted(meta)):
    m = meta[id]; im = Image.open(os.path.join(ROOT, 'art/s', id + '.webp')).convert('RGB'); iw, ih = im.size
    ch = ih * SHOW; cw = ch * W / H
    if cw > iw: cw = iw; ch = cw * H / W
    x = min(max(m['fx'] * iw - cw / 2, 0), iw - cw); y = min(max(m['fy'] * ih - ch * FACE, 0), ih - ch)
    im.crop((round(x), round(y), round(x + cw), round(y + ch))).resize((W, H), Image.LANCZOS).save(os.path.join(ROOT, 'art/c', id + '.webp'), quality=80, method=6)
print('cards:', len(sys.argv[1:]) or len(meta))
