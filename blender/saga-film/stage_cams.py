"""Cameras and noise shared by the Blender side (stage.py) and the picture side (grade.py, bake.py)."""
import numpy as np

CAMERAS = {           # look and pitch as in each arena's cameraPose(); ty = tan(half height), tx = tan(half width) of the frame
    'ishtar-gate':     {'desk': ((0, 3.15, -2.5), .41, 19.6, 1.24, .563), 'phone': ((0, 2.85, -2.75), .45, 19.6, .603, .804)},
    'sun-court':       {'desk': ((0, 1.95, -2.0), .49, 18.5, .99, .450), 'phone': ((0, 1.55, -2.35), .54, 18.5, .544, .725)},
    'buried-treasury': {'desk': ((0, 1.85, -1.9), .50, 18.5, 1.076, .489), 'phone': ((0, 1.65, -2.25), .54, 18.5, .542, .723)},
    'drowned-shrine':  {'desk': ((0, 1.4, -1.6), .52, 18, .884, .402), 'phone': ((0, 1.0, -2.0), .60, 18, .521, .695)},
    'black-land':      {'desk': ((0, 2.55, -2.45), .41, 19.0, 1.166, .53), 'phone': ((0, 1.75, -2.5), .49, 18.8, .560, .747)},
    'house-of-stone':  {'desk': ((0, 2.55, -2.45), .41, 19.0, 1.166, .53), 'phone': ((0, 1.75, -2.5), .49, 18.8, .560, .747)},
    'last-pool':       {'desk': ((0, 3.0, -2.6), .40, 19.2, 1.22, .565), 'phone': ((0, 2.5, -2.8), .45, 19.2, .592, .790)},
    'sealed-door':     {'desk': ((0, 3.0, -2.6), .40, 19.2, 1.22, .565), 'phone': ((0, 2.5, -2.8), .45, 19.2, .592, .790)},
    'horizon':         {'desk': ((0, 3.65, -2.8), .30, 19.2, 1.22, .565), 'phone': ((0, 3.3, -2.8), .345, 19.2, .592, .790)},
    'salt-road':       {'desk': ((0, 2.55, -2.45), .41, 19.0, 1.166, .53), 'phone': ((0, 1.75, -2.5), .49, 18.8, .560, .747)},
}
for _act in range(2, 6): CAMERAS[f'horizon-{_act}'] = CAMERAS['horizon']  # one place, five hours of the same night


def value_noise(x, y, z=None, seed=0):
    """Smooth lattice noise in -1..1 for arrays of points."""
    z = np.zeros_like(x) if z is None else z
    xi, yi, zi = (np.floor(a).astype(np.int64) for a in (x, y, z))
    fx, fy, fz = x - xi, y - yi, z - zi
    fx, fy, fz = (t * t * t * (t * (t * 6 - 15) + 10) for t in (fx, fy, fz))
    def h(i, j, k):
        n = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 1274126177) & 0xffffffff
        n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
        n = ((n ^ (n >> 16)) * 2246822519) & 0xffffffff
        return ((n ^ (n >> 13)) & 0xffff) / 32767.5 - 1
    out = 0
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1):
                w = (fx if i else 1 - fx) * (fy if j else 1 - fy) * (fz if k else 1 - fz)
                out = out + w * h(xi + i, yi + j, zi + k)
    return out


def fbm(x, y, z=None, octaves=5, seed=0, gain=.5, lac=2.03):
    out, a, f = 0, 1, 1
    for o in range(octaves):
        out = out + a * value_noise(x * f, y * f, None if z is None else z * f, seed + o * 17); a *= gain; f *= lac
    return out
