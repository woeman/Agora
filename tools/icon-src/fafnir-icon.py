from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
import numpy as np
src = Image.open('tools/icon-src/fafnir-render.png').convert('RGB'); A = np.asarray(src).astype(float); H, W, _ = A.shape
# background model: per row, blend the left and right edge colours across the width
L = A[:, 2:6].mean(1); R = A[:, W-6:W-2].mean(1); t = np.linspace(0, 1, W)[None, :, None]
BG = L[:, None, :] * (1 - t) + R[:, None, :] * t
d = np.abs(A - BG).max(2)
matte = Image.fromarray(np.clip((d - 12) * 18, 0, 255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(.8))
dragon = ImageEnhance.Color(ImageEnhance.Contrast(src).enhance(1.12)).enhance(1.15)
def backdrop(size, cx, cy):
    y, x = np.mgrid[0:size, 0:size] / size; r = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    g = np.clip(1 - r / .62, 0, 1) ** 1.6
    base = np.array([10, 7, 12.]); ember = np.array([150, 62, 14.])
    return Image.fromarray((base + (ember - base) * g[..., None]).astype('uint8'))
def frame(box, size, cx=.42, cy=.38):
    x0, y0, x1, y1 = box; s = (x1 - x0)
    dr = dragon.crop(box).resize((size, size), Image.LANCZOS); mk = matte.crop(box).resize((size, size), Image.LANCZOS)
    im = backdrop(size, cx, cy); im.paste(dr, (0, 0), mk)
    vig = Image.new('L', (size, size), 0); ImageDraw.Draw(vig).ellipse([-size*.2, -size*.2, size*1.2, size*1.2], fill=255)
    return Image.composite(im, Image.new('RGB', (size, size), (6, 4, 8)), vig.filter(ImageFilter.GaussianBlur(size/7)))
out = 'icons/'
a = frame((30, 0, 450, 420), 1024)
for s, n in [(512, 'icon-512.png'), (192, 'icon-192.png'), (180, 'apple-touch-icon.png')]: a.resize((s, s), Image.LANCZOS).save(out + n)
f = frame((115, 25, 325, 235), 256, .45, .45).resize((32, 32), Image.LANCZOS); f.save(out + 'favicon-32.png')
m = frame((-60, -30, 600, 630), 1024, .4, .36)
for s, n in [(512, 'icon-maskable-512.png'), (192, 'icon-maskable-192.png')]: m.resize((s, s), Image.LANCZOS).save(out + n)
pv = Image.new('RGB', (900, 360), (20, 18, 24))
i1 = a.resize((280, 280), Image.LANCZOS); k1 = Image.new('L', (280, 280), 0); ImageDraw.Draw(k1).rounded_rectangle([0, 0, 279, 279], radius=62, fill=255); pv.paste(i1, (30, 40), k1)
i2 = m.resize((280, 280), Image.LANCZOS); k2 = Image.new('L', (280, 280), 0); ImageDraw.Draw(k2).ellipse([0, 0, 279, 279], fill=255); pv.paste(i2, (350, 40), k2)
pv.paste(f.resize((128, 128), Image.NEAREST), (700, 116)); pv.save('/tmp/agora-icon-preview.png')
