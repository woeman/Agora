"""Lay a re-rendered part over a finished frame: patch.py <full.exr> <part.exr> x0,y0,x1,y1 (the crop it was rendered with)."""
import sys, numpy as np, OpenEXR
full, part, crop = sys.argv[1], sys.argv[2], list(map(float, sys.argv[3].split(',')))
a, b = OpenEXR.File(full), OpenEXR.File(part)
for A, B in zip(a.parts, b.parts):
    for name, ch in A.channels.items():
        new = np.asarray(B.channels[name].pixels); old = np.array(ch.pixels); H, W = old.shape[:2]; h, w = new.shape[:2]
        x, y = round(crop[0] * W), H - round(crop[3] * H); m = 6
        old[y + m:y + h - m, x + m:x + w - m] = new[m:h - m, m:w - m]; ch.pixels = old
a.write(full.replace('.exr', '-patched.exr')); print('patched', full, (w, h), 'at', (x, y))
