"""Turn a rendered multilayer EXR into the picture the game shows: haze by distance, bloom, a filmic curve and a light grade."""
import sys, json, numpy as np, OpenEXR, cv2

def read(path):
    f = OpenEXR.File(path); c = f.parts[0].channels if len(f.parts) == 1 else {k: v for p in f.parts for k, v in p.channels.items()}
    out = {}
    for name, ch in c.items():
        out[name] = np.asarray(ch.pixels)
    return out

def find(ch, *want):
    for k, v in ch.items():
        if all(w in k for w in want): return v
    raise KeyError((want, list(ch)))

def rgb(ch, name):
    for k, v in ch.items():
        if name in k and v.ndim == 3: return v[..., :3].astype(np.float32)
    return np.stack([find(ch, name + '.' + c).astype(np.float32) for c in 'RGB'], -1)

def aces(x):  # Hill's fit, softer in the shoulder than the usual one
    a = np.array([[.59719, .35458, .04823], [.076, .90834, .01566], [.0284, .13383, .83777]], np.float32)
    b = np.array([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]], np.float32)
    x = x @ a.T; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081)
    return np.clip(x @ b.T, 0, 1)

def srgb(x): return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)

def paint_sky(cam, h, w, haze, zenith, clouds=.35, seed=3, glow=None, crop=(0, 0, 1, 1), stars=0, moon=None):
    """Sky in scene light, from the camera's own rays: haze at the horizon, blue above, thin wind-drawn cloud."""
    from stage_cams import CAMERAS
    look, pitch, radius, tx, ty = CAMERAS[cam[0]][cam[1]]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); u = ((crop[0] + (xx + .5) / w * (crop[2] - crop[0])) * 2 - 1) * tx; v = ((crop[3] - (yy + .5) / h * (crop[3] - crop[1])) * 2 - 1) * ty
    cp, sp = np.cos(pitch), np.sin(pitch); fy = cp + v * sp; fz = -sp + v * cp; n = np.sqrt(u * u + fy * fy + fz * fz); el = fz / n
    k = np.clip(el / .34, 0, 1) ** .8
    c = np.array(haze, np.float32) * (1 - k[..., None]) + np.array(zenith, np.float32) * k[..., None]
    if clouds:
        from stage_cams import fbm
        e = np.maximum(el, .012); px, py = u / n / (e + .10), fy / n / (e + .10)
        q = fbm(px * .55 + py * .10 + 5, py * .20 + 9, octaves=6, seed=seed) + .35 * fbm(px * 2.6, py * .9, octaves=4, seed=seed + 5)
        a = np.clip((q - .05) * 1.3, 0, 1) * clouds * np.clip(el / .05, 0, 1)
        c = c * (1 - a[..., None]) + np.array((1.25, 1.10, .92), np.float32) * a[..., None]
    if stars:  # as many as there are to see, most of them faint, thicker along the Milky Way; dimmed by the haze low down
        R = np.random.default_rng(seed); N = 60000; d = R.normal(size=(N, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; pole = np.array([.62, -.30, .72]); pole /= np.linalg.norm(pole); off = d @ pole; m = (R.random(N) ** -.62) * .055 * stars
        keep = (R.random(N) < .16 + .84 * np.exp(-(off / .16) ** 2)) & (d[:, 2] > .01); d, m = d[keep], m[keep]; f = d @ np.array([0, cp, -sp]); on = f > .1; d, m, f = d[on], m[on], f[on]
        a_ = ((d[:, 0] / f / tx + 1) / 2 - crop[0]) / (crop[2] - crop[0]) * w; b_ = (crop[3] - (d @ np.array([0, sp, cp]) / f / ty + 1) / 2) / (crop[3] - crop[1]) * h; r0 = max(.55, h / (crop[3] - crop[1]) / 1545 * .80); tint = np.stack([1 + .25 * R.normal(size=len(m)), np.ones(len(m)), 1 + .25 * R.normal(size=len(m))], 1).clip(.6, 1.5); sky_ = np.zeros((h, w, 3), np.float32)
        for x, y, q, t, e in zip(a_, b_, m, tint, d[:, 2]):
            i, j = int(y), int(x); n_ = 4
            if n_ <= i < h - n_ and n_ <= j < w - n_: yy_, xx_ = np.mgrid[i - n_:i + n_ + 1, j - n_:j + n_ + 1]; sky_[i - n_:i + n_ + 1, j - n_:j + n_ + 1] += (min(q, 2.6) * np.clip(e / .16, 0, 1) * np.exp(-((xx_ + .5 - x) ** 2 + (yy_ + .5 - y) ** 2) / (2 * r0 ** 2)))[..., None] * t
        from stage_cams import fbm
        D = np.stack([u / n, fy / n, el], -1); band = np.exp(-((D @ pole) / .15) ** 2) * (.55 + .9 * fbm(D[..., 0] * 5, D[..., 1] * 5, D[..., 2] * 5, octaves=6, seed=seed + 9)); c = c + sky_ + (np.clip(band, 0, 2) * np.clip(el / .18, 0, 1))[..., None] * np.array((.034, .036, .050), np.float32) * stars
    if moon:  # azimuth, elevation, radius (degrees), brightness
        az, me, mr, mb = moon[cam[1]] if isinstance(moon, dict) else moon; az, me, mr = np.radians([az, me, mr]); md = np.array([np.sin(az) * np.cos(me), np.cos(az) * np.cos(me), np.sin(me)]); gap = np.arccos(np.clip(u / n * md[0] + fy / n * md[1] + el * md[2], -1, 1)); from stage_cams import fbm
        disc = np.clip((mr - gap) / (mr * .05) + .5, 0, 1); qx, qy = (u / n - md[0]) / mr, (el - md[2]) / mr; seas = 1 - .42 * np.clip(fbm(qx * .9 + 3, qy * .9, octaves=5, seed=seed + 20) * 2.2 + .1, 0, 1)
        c = c * (1 - disc[..., None]) + (disc * seas * mb)[..., None] * np.array((1., .93, .80), np.float32) + (np.exp(-gap / (mr * 2.6)) * .10 * mb + np.exp(-gap / (mr * 14)) * .030 * mb)[..., None] * np.array((.80, .86, 1.), np.float32)
    if glow:  # sunlit haze round a point of the sky (u, v)
        g = np.exp(-((u - glow[0]) ** 2 + (v - glow[1]) ** 2) / glow[2] ** 2)[..., None]; c = c + g * np.array(glow[3], np.float32)
    return c

def grade(lin, z, exposure=1., haze=(.8, .68, .5), start=30, density=.012, far=.9, bloom=.06, threshold=1.6, sat=1.05, contrast=1.04, warm=(1, 1, 1), vignette=.0, sky=None, cam=None, alpha=None, mist=None, melt=False):
    x = lin * exposure; a = np.ones_like(z) if alpha is None else np.clip(alpha, 0, 1)
    if mist is not None: z = np.where(a > .02, np.clip((mist - (1 - a)) / np.maximum(a, .02), 0, 1) * 400, 400)  # averaged over each pixel, so leaf edges stay clean
    d = np.where(z > 1e6, 1e6, z); k = np.clip(1 - np.exp(-np.maximum(0, d - start) * density), 0, far)[..., None]
    air = paint_sky(cam, *z.shape, haze, **sky) if sky else 0
    x = x * (1 - k) + (air if melt else np.array(haze, np.float32)) * k * a[..., None]  # melt: the far end fades into the painted air itself, so no edge shows
    if sky: x = x + air * (1 - a[..., None])
    if bloom:
        h, w = x.shape[:2]; q = cv2.resize(np.maximum(0, np.minimum(x, 12) - threshold), (w // 4, h // 4), interpolation=cv2.INTER_AREA); g = 0
        for s, a in ((h / 260, .5), (h / 90, .3), (h / 32, .2)): g = g + a * cv2.GaussianBlur(q, (0, 0), s / 1.0)
        x = x + bloom * 6 * cv2.resize(g.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
    x = aces(x * np.array(warm, np.float32) * 1.0)
    y = srgb(x); l = (y @ np.array([.2126, .7152, .0722], np.float32))[..., None]
    y = l + (y - l) * sat; y = (y - .5) * contrast + .5
    if vignette:
        h, w = y.shape[:2]; yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]; y = y * (1 - vignette * np.clip((xx ** 2 + yy ** 2) - .5, 0, 2))[..., None]
    return np.clip(y, 0, 1).astype(np.float32)

def parts(ch):
    return rgb(ch, 'Combined'), find(ch, 'epth').astype(np.float32).squeeze()

def soft(ch):
    """Coverage and distance averaged over each pixel. Water is seen through as well as reflected, so it uses the plain depth."""
    a = find(ch, 'Combined')[..., 3].astype(np.float32).copy(); m = find(ch, 'Mist').astype(np.float32).squeeze().copy()
    z = np.nan_to_num(find(ch, 'epth').astype(np.float32).squeeze(), nan=1e9, posinf=1e9)
    wet = cv2.dilate((np.round(find(ch, 'ndex')).squeeze() == 1).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    wet &= z < 400; a[wet] = 1; m[wet] = z[wet] / 400
    return {'alpha': a, 'mist': m}

if __name__ == '__main__':
    src, dst = sys.argv[1:3]; kw = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
    ch = read(src)
    import os
    if os.environ.get('CROP') and kw.get('sky'): kw['sky']['crop'] = list(map(float, os.environ['CROP'].split(',')))
    if '-v' in sys.argv: print({k: v.shape for k, v in ch.items()})
    y = grade(*parts(ch), **soft(ch), **kw)
    cv2.imwrite(dst, (y[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
