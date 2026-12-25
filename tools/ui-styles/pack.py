#!/usr/bin/env python3
"""Cuts one painted interface sheet into the pictures a UI style needs.

  python3 tools/ui-styles/pack.py <folder of painted sheets> [style ...]

Each sheet is <style>.png, transparent, painted over tools/ui-styles/layout.webp so that every piece
sits where RECTS says. Out come, in bestiary/art/ui/styles/:
  <style>-frames.webp   the pieces, at the same places as in bestiary/art/ui/nocturne.webp
  <style>-button.webp   the ordinary nine-sliced button     <style>-primary.webp   the main one
  <style>-stone.webp    the texture behind panels           <style>-pick.webp      picture for the picker
"""
import sys, pathlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'bestiary/art/ui/styles'
LAYOUT = (2400, 1350)
SHEET, SCALE = (1585, 992), 1.5
# piece on the layout (x, y, w, h) -> its box on nocturne.webp (x0, y0, x1, y1)
RECTS = [
    ((320, 40, 1760, 240), (346, 0, 1239, 122)),      # crown
    ((60, 360, 350, 198), (179, 668, 349, 764)),      # gold
    ((470, 360, 480, 193), (354, 667, 591, 763)),     # roll
    ((470, 360, 480, 193), (594, 667, 812, 763)),     # xp
    ((470, 360, 480, 193), (815, 667, 1016, 763)),    # lock
    ((1010, 320, 660, 258), (1026, 640, 1354, 768)),  # fight
    ((1730, 410, 380, 89), (1213, 516, 1393, 558)),   # slim plaque
    ((2170, 360, 200, 192), (460, 599, 531, 667)),    # bench ring
    ((60, 680, 660, 591), (421, 769, 669, 991)),      # shop card
]
# Swatches that came back in the old blue rock: keep the veins, take this colour instead.
TINT = {'stone': '#3b3d40', 'ember': '#3a2622', 'eclipse': '#37284a', 'winter': '#34474f',
        'drowned': '#123f40', 'serpent': '#153d2c', 'suntomb': '#3a2f22', 'ossuary': '#3a3027'}


def piece(src, box):
    k = src.width / LAYOUT[0]
    x, y, w, h = box
    return src.crop(tuple(round(v * k) for v in (x, y, x + w, y + h)))


# Main buttons painted too pale for ivory lettering: how much light to leave in the panel.
DIM = {'winter': .5, 'drowned': .72, 'ossuary': .72}


def dim(im, share):
    if not share:
        return im
    from PIL import ImageDraw, ImageFilter
    w, h = im.size
    m = Image.new('L', im.size)
    ImageDraw.Draw(m).rounded_rectangle((w * .2, h * .36, w * .8, h * .8), h * .12, fill=255)
    m = m.filter(ImageFilter.GaussianBlur(h * .06))
    a, k = np.asarray(im, dtype=np.float32).copy(), np.asarray(m, dtype=np.float32) / 255
    a[..., :3] *= (1 - k * (1 - share))[..., None]
    return Image.fromarray(a.astype('uint8'), 'RGBA')


def swatch(src, tint):
    t = piece(src, (1734, 704, 552, 552)).convert('RGB').resize((580, 580), Image.LANCZOS)
    a = np.asarray(t, dtype=np.float32)
    lum = a @ np.array([.3, .59, .11], np.float32)
    if tint:
        c = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        a = np.clip(c * (.35 + .65 * lum / lum.mean())[..., None], 0, 255)
    else:
        a = np.clip(a * min(1.6, 58 / lum.mean()), 0, 255)
    # fold the far edges over the near ones so that the texture repeats without a seam
    n, m = 512, 68
    ramp = np.linspace(0, 1, m, dtype=np.float32)
    a[:m] = a[:m] * ramp[:, None, None] + a[n:n + m] * (1 - ramp[:, None, None])
    a[:, :m] = a[:, :m] * ramp[None, :, None] + a[:, n:n + m] * (1 - ramp[None, :, None])
    return Image.fromarray(a[:n, :n].astype('uint8'))


def main():
    folder, names = pathlib.Path(sys.argv[1]), sys.argv[2:]
    OUT.mkdir(parents=True, exist_ok=True)
    for f in sorted(folder.glob('*.png')):
        if names and f.stem not in names:
            continue
        src = Image.open(f).convert('RGBA')
        sheet = Image.new('RGBA', tuple(round(v * SCALE) for v in SHEET))
        for box, to in RECTS:
            x0, y0, x1, y1 = (round(v * SCALE) for v in to)
            art = dim(piece(src, box), DIM.get(f.stem) if box[0] == 1010 else None)
            sheet.paste(art.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
        sheet.save(OUT / f'{f.stem}-frames.webp', quality=86, method=6)
        for name, y in (('button', 680), ('primary', 990)):
            art = dim(piece(src, (790, y, 840, 280)), DIM.get(f.stem) if name == 'primary' else None)
            art.resize((1100, 367), Image.LANCZOS).save(OUT / f'{f.stem}-{name}.webp', quality=84, method=6)
        stone = swatch(src, TINT.get(f.stem))
        stone.save(OUT / f'{f.stem}-stone.webp', quality=80, method=6)
        pick = stone.resize((480, 480)).crop((0, 100, 480, 340)).point(lambda v: int(v * .62)).convert('RGBA')
        for box, at, w in (((320, 40, 1760, 240), (10, 24), 460), ((1010, 320, 660, 258), (130, 126), 220)):
            p = dim(piece(src, box), DIM.get(f.stem) if box[0] == 1010 else None)
            p = p.resize((w, round(w * p.height / p.width)), Image.LANCZOS)
            pick.alpha_composite(p, at)
        pick.convert('RGB').save(OUT / f'{f.stem}-pick.webp', quality=82, method=6)
        print(f.stem, sum(p.stat().st_size for p in OUT.glob(f'{f.stem}-*')) // 1024, 'KB')


main()
