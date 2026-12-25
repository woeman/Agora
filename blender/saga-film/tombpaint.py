"""The painted walls of the Sealed Door, drawn as Theban painters drew them: flat colour inside a thin red-brown line.

No figures and no writing. The left wall is a garden by its canal (date palms, dom palms, sycamore figs, poppies and cornflowers),
the right wall a papyrus marsh with ducks, lotus and fish. Both stand on a banded dado under a block border and a frieze
of kheker knots. python3 tombpaint.py <folder> writes wall.png and pillar.png.
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw

GROUND, RED, OCHRE, BLUE, GREEN, DARK, WHITE = (226, 205, 164), (146, 56, 34), (212, 152, 60), (46, 98, 142), (70, 118, 84), (38, 30, 26), (240, 228, 200)
DEEP, LINE, LEAF, TAN = (30, 70, 108), (92, 40, 26), (104, 146, 88), (186, 118, 66)


class Wall:
    """A canvas in the wall's own units, y up."""
    def __init__(self, w, h, ppu, ss=2, seed=1):
        self.k = ppu * ss; self.w, self.h, self.ss = w, h, ss; self.R = np.random.default_rng(seed)
        self.im = Image.new('RGB', (round(w * self.k), round(h * self.k)), GROUND); self.d = ImageDraw.Draw(self.im)
    def p(self, pts): return [(x * self.k, (self.h - y) * self.k) for x, y in pts]
    def poly(self, pts, fill, line=LINE, w=.010):
        q = self.p(pts); self.d.polygon(q, fill=fill)
        if line: self.d.line(q + q[:1], fill=line, width=max(1, round(w * self.k)), joint='curve')
    def stroke(self, pts, colour, w): self.d.line(self.p(pts), fill=colour, width=max(1, round(w * self.k)), joint='curve')
    def rect(self, x0, y0, x1, y1, fill, line=None, w=.01): self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], fill, line, w)
    def oval(self, x, y, a, b, fill, line=LINE, turn=0., w=.008):
        t = np.linspace(0, 2 * np.pi, 36, endpoint=False); c, s = math.cos(turn), math.sin(turn)
        self.poly([(x + a * math.cos(q) * c - b * math.sin(q) * s, y + a * math.cos(q) * s + b * math.sin(q) * c) for q in t], fill, line, w)
    def leaf(self, x, y, a, l, w, fill, line=LINE, bend=0., lw=.007):
        """A pointed leaf from (x, y) in direction a, curving by bend."""
        t = np.linspace(0, 1, 14); q = a + bend * t; cx = x + np.r_[0, np.cumsum(np.cos(q[1:]) * l / 13)]; cy = y + np.r_[0, np.cumsum(np.sin(q[1:]) * l / 13)]; r = w * np.sin(np.pi * t ** .75)
        self.poly([*zip(cx - np.sin(q) * r, cy + np.cos(q) * r), *zip((cx + np.sin(q) * r)[::-1], (cy - np.cos(q) * r)[::-1])], fill, line, lw)
    def done(self): return self.im.resize((round(self.w * self.k / self.ss), round(self.h * self.k / self.ss)), Image.LANCZOS)


def water(c, x0, x1, y0, y1, rows=4):
    c.rect(x0, y0, x1, y1, BLUE)
    for i in range(rows):
        y = y0 + (i + .5) * (y1 - y0) / rows; x = np.arange(x0, x1 + .05, .05); c.stroke([(a, y + (.018 if j % 2 else -.018)) for j, a in enumerate(x)], DEEP if i % 2 else (118, 160, 180), .011)


def lotus(c, x, y, s, open_=True, a=math.pi / 2):
    if open_:
        for q in (-1.0, 1.0, -.62, .62): c.leaf(x, y, a + q, s, s * .17, BLUE)
        for q in (-.32, .32, 0): c.leaf(x, y, a + q, s * 1.04, s * .15, WHITE if q else BLUE)
        for q in (-.85, .85): c.leaf(x, y, a + q, s * .55, s * .16, GREEN)
    else:
        c.leaf(x, y, a, s, s * .26, BLUE)
        for q in (-.2, .2): c.leaf(x, y, a + q, s * .72, s * .15, GREEN)


def umbel(c, x, y, s, lean=0.):
    """A papyrus head: a fan on a green stalk."""
    a = np.linspace(math.pi * .20, math.pi * .80, 15) - lean; top = [(x + s * math.cos(q), y + s * math.sin(q) * .92) for q in a]; c.poly([(x - .02, y), *top[::-1], (x + .02, y)], LEAF)
    for q, t in zip(a, top): c.stroke([(x, y), t], GREEN, .010)
    c.stroke(top, OCHRE, .026); c.stroke([(p[0], p[1] + .014) for p in top], RED, .010)
    for q in (-.5, 0, .5): c.leaf(x, y - .02, math.pi / 2 + q * .9, s * .42, s * .10, TAN)


def date_palm(c, x, y, h):
    n = 18
    c.poly([(x - .075, y), (x - .048, y + h), (x + .048, y + h), (x + .075, y)], TAN)
    for i in range(n): z = y + (i + .5) * h / n; r = .070 - .022 * i / n; c.stroke([(x - r, z + .03), (x, z - .015), (x + r, z + .03)], RED, .012)
    for q in np.linspace(-1.95, 1.95, 13): L = .50 * (1 - .10 * abs(q)); a = math.pi / 2 + q * .82; c.leaf(x, y + h, a, L * 1.12, .070, GREEN if int(round(q * 3)) % 2 else LEAF, bend=-.62 * q / 1.95 * -1.0)
    for q in (-1, 1):
        for i in range(9): c.oval(x + q * (.115 + .034 * (i % 3 - 1)), y + h - .10 - .055 * (i // 3) - .02 * (i % 2), .023, .032, RED, LINE, w=.005)
        c.stroke([(x, y + h), (x + q * .115, y + h - .08)], OCHRE, .014)


def dom_palm(c, x, y, h):
    """A dom palm: the trunk forks, and each arm ends in a stiff fan."""
    f = y + h * .52
    for q in (-1, 1): c.poly([(x - .045, f - .02), (x + q * .235 - .028, y + h), (x + q * .235 + .028, y + h), (x + .045, f - .02)], TAN)
    c.poly([(x - .062, y), (x - .045, f), (x + .045, f), (x + .062, y)], TAN)
    for i in range(7): z = y + (i + .5) * h * .5 / 7; c.stroke([(x - .05, z), (x + .05, z)], LINE, .008)
    for q in (-1, 1):
        for a in np.linspace(.05, math.pi - .05, 11): c.leaf(x + q * .235, y + h, a, .275, .036, LEAF if int(a * 9) % 2 else GREEN)
        for i in range(4): c.oval(x + q * .235 + (i - 1.5) * .055, y + h - .045 - .02 * (i % 2), .030, .034, OCHRE, LINE, w=.005)


def sycamore(c, x, y, h):
    c.poly([(x - .085, y), (x - .05, y + h * .46), (x + .05, y + h * .46), (x + .085, y)], TAN)
    for q in (-1, 1): c.stroke([(x, y + h * .34), (x + q * .17, y + h * .60)], TAN, .045)
    cy, a, b = y + h * .70, .40, h * .34; c.oval(x, cy, a, b, GREEN, LINE, w=.014)
    for i in range(-5, 6):
        for j in range(-5, 6):
            u, v = (i + .5 * (j % 2)) * .078, j * .076
            if (u / (a - .035)) ** 2 + (v / (b - .035)) ** 2 < 1:
                if (i * 3 + j) % 5 == 0: c.oval(x + u, cy + v, .025, .025, OCHRE if (i + j) % 2 else RED, LINE, w=.005)
                else: c.leaf(x + u, cy + v - .03, math.pi / 2 + .5 * (1 if u > 0 else -1), .070, .020, LEAF, None)


def flowers(c, x, y, h, kind):
    for q in (-.055, .0, .055):
        t = (x + q * 1.5, y + h * (1 - abs(q) * 3)); c.stroke([(x, y), t], GREEN, .012)
        if kind == 0: c.oval(t[0], t[1], .040, .034, RED, LINE, w=.005); c.oval(t[0], t[1] - .006, .012, .012, DARK, None)
        elif kind == 1:
            for a in np.linspace(.3, math.pi - .3, 5): c.leaf(t[0], t[1] - .02, a, .070, .013, BLUE, LINE, lw=.004)
        else: c.oval(t[0], t[1], .032, .038, OCHRE, LINE, w=.005)
    for q in (-1, 1): c.leaf(x, y, math.pi / 2 + q * .9, h * .55, .024, LEAF)


def duck(c, x, y, s, face=1, up=.1, tone=0):
    """A pintail in flight: long neck, pointed tail, one wing raised and one below."""
    T = lambda pts: [(x + face * (a * math.cos(up) - b * math.sin(up)) * s, y + (a * math.sin(up) + b * math.cos(up)) * s) for a, b in pts]
    wing = lambda f, col, tip: (c.poly(T([(.10, .02 * f), (.16, .34 * f), (.02, .78 * f), (-.20, .86 * f), (-.27, .60 * f), (-.24, .28 * f), (-.16, .02 * f)]), col), c.poly(T([(.02, .78 * f), (-.20, .86 * f), (-.27, .60 * f), (-.14, .56 * f)]), tip), [c.stroke(T([(.06 - .07 * i, .30 * f), (-.03 - .062 * i, .72 * f)]), LINE, .008) for i in range(3)])
    wing(-.62, TAN, DARK); c.poly(T([(-.42, .0), (-.92, .055), (-.44, .10)]), DARK)
    body = [(-.50, .05), (-.30, .16), (.02, .185), (.24, .13), (.42, .11), (.56, .155), (.68, .165), (.735, .115), (.90, .085), (.735, .070), (.66, .055), (.44, .03), (.22, -.06), (-.05, -.115), (-.32, -.055)]
    c.poly(T(body), WHITE if tone else (206, 178, 128)); c.poly(T([(.56, .155), (.68, .165), (.735, .115), (.735, .070), (.66, .055), (.54, .05)]), RED if tone else GREEN); c.oval(*T([(.665, .118)])[0], .013 * s * 2, .013 * s * 2, DARK, None)
    for i in range(5): c.stroke(T([(-.30 + .1 * i, -.06), (-.26 + .1 * i, .02)]), LINE, .007)
    wing(1, BLUE if tone else TAN, DARK)


def fish(c, x, y, s, face=1):
    P = lambda pts: [(x + face * a * s, y + b * s) for a, b in pts]
    c.poly(P([(-.5, 0), (-.75, .22), (-.70, 0), (-.75, -.22)]), RED); c.poly(P([(-.35, .18), (-.05, .42), (.28, .20)]), RED); c.poly(P([(.55, 0), (.36, .20), (0, .28), (-.35, .18), (-.52, 0), (-.35, -.18), (0, -.28), (.36, -.20)]), OCHRE); c.oval(x + face * .36 * s, y + .05 * s, .045 * s, .045 * s, DARK, None)
    for i in range(3): c.stroke(P([(.14 - i * .17, .20), (.07 - i * .17, 0), (.14 - i * .17, -.20)]), LINE, .008)


def border(c, x0, x1, y0, y1, step=.24):
    """The painters' ladder border: coloured blocks between white and dark bars."""
    c.rect(x0, y0, x1, y1, DARK); x = x0; i = 0; pad = (y1 - y0) * .16
    while x < x1:
        w = min(step, x1 - x); c.rect(x + .018, y0 + pad, x + w - .018, y1 - pad, (BLUE, OCHRE, GREEN, RED)[i % 4])
        for q in (.010, w - .010): c.rect(x + q - .006, y0 + pad, x + q + .006, y1 - pad, WHITE)
        x += step; i += 1


def kheker(c, x0, x1, y0, y1, step=.26):
    """Bundles of reeds tied at the top: the frieze above every painted Theban wall."""
    c.rect(x0, y0, x1, y1, (214, 188, 140)); h = y1 - y0; n = int(round((x1 - x0) / step)); st = (x1 - x0) / n
    for i in range(n):
        x = x0 + (i + .5) * st; w = st * .40; a, b = (BLUE, GREEN) if i % 2 else (GREEN, BLUE)
        c.poly([(x - w, y0), (x - w * .92, y0 + h * .22), (x - w * .42, y0 + h * .56), (x + w * .42, y0 + h * .56), (x + w * .92, y0 + h * .22), (x + w, y0)], a)
        for q in (-.5, 0, .5): c.stroke([(x + q * w * 1.5, y0), (x + q * w * .7, y0 + h * .54)], WHITE, .011)
        c.rect(x - w * .50, y0 + h * .55, x + w * .50, y0 + h * .62, RED, LINE); c.poly([(x - w * .38, y0 + h * .62), (x - w * .85, y0 + h * .95), (x + w * .85, y0 + h * .95), (x + w * .38, y0 + h * .62)], b); c.oval(x, y0 + h * .13, w * .36, w * .36, OCHRE)


def wall(w=13.2, h=3.5, door=1.62, ppu=230):
    c = Wall(w, h, ppu, seed=4); R = c.R; m = w / 2; lo, hi = .62, 2.16
    c.rect(0, 0, w, .10, DARK); c.rect(0, .10, w, .36, (128, 46, 30)); c.rect(0, .36, w, .385, WHITE); c.rect(0, .385, w, .47, OCHRE); c.rect(0, .47, w, .495, WHITE); c.rect(0, .495, w, .545, DARK)
    border(c, 0, w, 2.20, 2.33); kheker(c, 0, w, 2.35, 2.74); c.rect(0, 2.74, w, h, (200, 172, 122))
    # the garden, by its canal
    water(c, 0, m, .545, .735, 3); y = .735; c.rect(0, y, m, y + .035, DARK); y += .035; x = .42; i = 0
    while x < m - door / 2 - .3:
        k = i % 4; j = R.normal(0, .02); (date_palm(c, x, y, .90 + j) if k == 0 else dom_palm(c, x, y, 1.0 + j) if k == 2 else sycamore(c, x, y, 1.22 + j)); flowers(c, x + .37, y, .32, i % 3); x += .745; i += 1
    # the marsh
    water(c, m, w, .545, .90, 5)
    for q, f in ((1.35, 1), (2.75, -1), (3.6, 1), (4.7, 1), (5.7, -1)): fish(c, m + q, .70, .20, f)
    for i, q in enumerate(np.arange(1.1, 6.5, .52)): x = m + q + R.normal(0, .03); c.stroke([(x, .84), (x, 1.02)], GREEN, .016); lotus(c, x, 1.0, .15, i % 2 == 0)
    stalks = np.r_[np.arange(1.95, 5.05, .115)]
    for i, q in enumerate(stalks):
        x = m + q; t = (q - 3.5) / 1.6; top = 1.72 - .40 * t * t - (.17 if i % 2 else 0) + R.normal(0, .015); lean = t * .16; c.stroke([(x - lean * .25, .88), (x + lean, top)], GREEN if i % 3 else LEAF, .024); umbel(c, x + lean, top, .185 if i % 2 else .20, -lean)
    for q, y, s, f, u, t in ((1.35, 1.78, .50, -1, .25, 0), (1.60, 1.36, .44, -1, .05, 1), (2.45, 1.99, .36, -1, .20, 1), (5.25, 1.95, .48, 1, .28, 1), (5.55, 1.45, .50, 1, .10, 0), (6.05, 1.80, .42, 1, .22, 1)): duck(c, m + q, y, s, f, u, t)
    c.rect(m - .02, .545, m + .02, 2.2, GROUND)
    for q in (0, w - .13): c.rect(q, .545, q + .13, 2.2, RED); c.rect(q + .04, .545, q + .09, 2.2, OCHRE)
    return c.done()


def pillar(w=.80, h=3.5, ppu=300):
    """One tall bound bouquet of lotus and papyrus on a white ground, inside coloured bands."""
    c = Wall(w, h, ppu, seed=9); x = w / 2; c.rect(0, 0, w, h, (232, 216, 180)); c.rect(0, 0, w, .10, DARK); c.rect(0, .10, w, .42, (128, 46, 30)); c.rect(0, .42, w, .50, OCHRE); c.rect(0, .50, w, .53, DARK)
    for q, col, b in ((.03, BLUE, .05), (.09, RED, .022)):
        for s in (0, 1): a = q if not s else w - q - b; c.rect(a, .53, a + b, h - .25, col)
    border(c, 0, w, h - .32, h - .18, .2); c.rect(0, h - .18, w, h, OCHRE)
    c.stroke([(x, .70), (x, 2.9)], GREEN, .07)
    for k in range(3): c.rect(x - .075, .78 + k * .06, x + .075, .815 + k * .06, (RED, OCHRE, BLUE)[k], LINE, .006)
    for i, z in enumerate((1.18, 1.62, 2.06, 2.46)):
        for s in (-1, 1): lotus(c, x + s * .055, z - .06, .20, i % 2 == 0, math.pi / 2 - s * .80)
        lotus(c, x, z, .24, True)
    umbel(c, x, 2.74, .27); return c.done()


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True); wall().save(sys.argv[1] + '/wall.png'); pillar().save(sys.argv[1] + '/pillar.png')
