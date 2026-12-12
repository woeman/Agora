#!/usr/bin/env python3
"""Cut the ChatGPT reference pictures out of their plain grey backgrounds, for the Bestiary's cards.

ChatGPT paints each creature on a flat light-grey ground (art/meshy-refs/<region>/<name>.png on the chatgpt/*-refs
branches). This removes that ground: everything of the border's grey that touches the edge of the picture turns
transparent, the outline is feathered over a few pixels and the grey fringe is taken back out of the edge colours.
The result is trimmed to the creature, centred on a square and saved as a small WebP for phones.

    python3 tools/cutout-refs.py OUT_DIR IN.png:ID [IN.png:ID ...]

writes OUT_DIR/ID.webp for each pair. Needs Pillow, NumPy and SciPy.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

SIZE = 384      # the square the creature is fitted into (cards show it at 60 to 200 CSS pixels)
CORE = 16       # how far from the ground's grey a pixel can be and still count as ground
SOFT = (10, 42) # over the outline, alpha ramps from 0 to 1 across this distance from the ground's grey
BAND = 3        # pixels of outline that get the ramp
HOLE = 7        # an enclosed patch this close to the ground's grey, and big enough, is a gap and goes too


def cut(path):
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(border, axis=0)
    d = np.abs(a - bg).max(axis=2)
    # the ground: near-grey pixels joined to the edge of the picture
    lab, _ = ndimage.label(d < CORE)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    ground = np.isin(lab, edge[edge > 0])
    # gaps the ground shows through inside the creature (between coils, under a raised leg): the same grey, nearly exact
    lab3, n3 = ndimage.label((d < HOLE) & ~ground)
    if n3:
        sizes = ndimage.sum(np.ones((h, w)), lab3, range(1, n3 + 1))
        ground |= np.isin(lab3, 1 + np.flatnonzero(sizes >= h * w * .0003))
    alpha = np.ones((h, w), np.float32)
    alpha[ground] = 0
    band = ndimage.binary_dilation(ground, iterations=BAND) & ~ground
    alpha[band] = np.clip((d[band] - SOFT[0]) / (SOFT[1] - SOFT[0]), 0, 1)
    # drop specks: small islands left in the ground
    lab2, n = ndimage.label(alpha > .5)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(alpha), lab2, range(1, n + 1))
        keep = np.zeros(n + 1, bool); keep[1:] = sizes >= max(60, sizes.max() * .002)
        alpha[(alpha > 0) & ~keep[lab2] & (lab2 > 0)] = 0
    alpha = ndimage.gaussian_filter(alpha, .6)
    alpha[ground & (ndimage.distance_transform_edt(ground) > 2)] = 0
    # take the grey ground back out of the half-covered outline pixels
    m = (alpha > .02) & (alpha < .98)
    am = alpha[m][:, None]
    a[m] = np.clip((a[m] - (1 - am) * bg) / am, 0, 255)
    rgba = np.dstack([a, alpha * 255]).astype(np.uint8)
    out = Image.fromarray(rgba, 'RGBA')
    box = out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    out = out.crop(box)
    s = max(out.size)
    pad = int(s * .04)
    sq = Image.new('RGBA', (s + 2 * pad, s + 2 * pad), (0, 0, 0, 0))
    # sit the creature on the bottom of the square so it stands on the card's floor
    sq.paste(out, ((s + 2 * pad - out.width) // 2, s + pad - out.height), out)
    return sq.resize((SIZE, SIZE), Image.LANCZOS)


if __name__ == '__main__':
    outdir = sys.argv[1]
    for pair in sys.argv[2:]:
        src, cid = pair.rsplit(':', 1)
        cut(src).save(f'{outdir}/{cid}.webp', 'WEBP', quality=82, method=6)
        print(cid)
