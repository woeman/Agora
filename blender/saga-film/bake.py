"""From one scene's two renders to the files the game loads: bake.py <arena id> <desk.exr> <phone.exr> <out dir> '<grade json>'

  <id>-desk.webp, <id>-phone.webp         the finished picture for each camera
  <id>-desk-live.webp, <id>-phone-live.webp   what may move: red = how much of the light is fire, green = water, blue = leaves and cloth
  <id>.json + <id>.bin                    a low relief of each picture's depth, so champions pass behind the pillars they should
"""
import sys, os, json, struct, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from grade import read, rgb, find, grade, soft
from stage_cams import CAMERAS

FLOOR = .036
FAR = 72.
LEVEL = {'black-land': (5.56, 6.05, .018), 'house-of-stone': (5.40, 6.15, .018), 'salt-road': (5.45, 6.0, .018), 'last-pool': (5.56, 6.05, .018), 'sealed-door': (5.30, 5.85, .018)} | {'horizon' + a: (5.30, 5.85, .018) for a in ('', '-2', '-3', '-4', '-5')}   # half width, half length and height of a floor of earth and worn brick, not slabs

def relief(z, cam, cols, target):
    """Depth map (distance along the view axis) to a triangle mesh in game coordinates, torn where one thing stands before another."""
    import bpy, bmesh
    look, pitch, radius, tx, ty = CAMERAS[cam[0]][cam[1]]
    H, W = z.shape; z = np.minimum(z, FAR); q = max(1, int(W / cols / 1.2)) | 1; z = cv2.medianBlur(z.astype(np.float32), min(5, max(3, q))); rows = int(round(cols * H / W)); z = np.minimum(z, FAR)
    px = np.linspace(0, W - 1, cols + 1); py = np.linspace(0, H - 1, rows + 1)
    d = z[np.round(py).astype(int)][:, np.round(px).astype(int)]
    u = ((px + .5) / W * 2 - 1) * tx * 1.0; v = (1 - (py + .5) / H * 2) * ty; u[0], u[-1], v[0], v[-1] = -tx, tx, ty, -ty
    U, V = np.meshgrid(u, v); cp, sp = np.cos(pitch), np.sin(pitch)
    eye = np.array([look[0], look[1] + radius * sp, look[2] + radius * cp])
    f = np.array([0, -sp, -cp]); up = np.array([0, cp, -sp]); r = np.array([1, 0, 0.])
    P = eye + d[..., None] * (f + U[..., None] * r + V[..., None] * up)
    if cam[0] in LEVEL:  # rough ground: the relief under the board is laid flat, so no clod pokes through a tile's hint and no kerb through a shadow
        hx, hz, y0 = LEVEL[cam[0]]; ray = f + U[..., None] * r + V[..., None] * up; t = (y0 - eye[1]) / np.minimum(ray[..., 1], -1e-3); Q = eye + t[..., None] * ray
        on = (np.abs(Q[..., 0]) < hx) & (np.abs(Q[..., 2]) < hz) & (np.abs(t - d) < .13); P[on] = Q[on]; d = np.where(on, t, d)
    i = np.arange(rows * (cols + 1)).reshape(rows, cols + 1)[:, :-1].ravel(); a, b, c, e = i, i + cols + 1, i + cols + 2, i + 1
    T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, e], 1)]); D = d.ravel()[T]
    torn = (D.max(1) - D.min(1)) > np.maximum(.55, D.min(1) * .045)
    # Leaves and reeds are left as they fall; anything torn away shows the backdrop below, which carries the same pixel.
    vs = [P.reshape(-1, 3)]; fs = [T[~torn]]
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('r'); me.from_pydata(np.concatenate(vs).tolist(), [], np.concatenate(fs).tolist())
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('r', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / max(1, len(me.polygons))); m.use_collapse_triangulate = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles()
    vv = np.zeros(len(ev.vertices) * 3, np.float32); ev.vertices.foreach_get('co', vv); tt = np.zeros(len(ev.loop_triangles) * 3, np.int32); ev.loop_triangles.foreach_get('vertices', tt)
    vv = vv.reshape(-1, 3); n = len(vv)
    # the backdrop: the whole picture on one far card, drawn last, so no gap can ever show
    card = [eye + (FAR + 1) * (f + a * tx * r + b * ty * up) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return np.concatenate([vv, np.array(card, np.float32)]), np.concatenate([tt, np.array([0, 1, 2, 0, 2, 3], np.int32) + n])

def main(arena, desk, phone, out, conf):
    os.makedirs(out, exist_ok=True); meta = {}; blob = b''
    for which, path in (('desk', desk), ('phone', phone)):
        ch = read(path); z = np.nan_to_num(find(ch, 'epth').astype(np.float32).squeeze(), nan=1e9, posinf=1e9); z[find(ch, 'Combined')[..., 3] < .5] = 1e9; lin = rgb(ch, 'Combined')
        g = dict(conf); g['cam'] = (arena, which); y = grade(lin, z, **soft(ch), **g)
        size = {'desk': 3400, 'phone': 1680}[which]; h, w = z.shape
        img = (y[..., ::-1] * 255 + .5).astype(np.uint8)
        if w > size: img = cv2.resize(img, (size, round(h * size / w)), interpolation=cv2.INTER_AREA)
        cv2.imwrite(f'{out}/{arena}-{which}.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 91])
        # what may move
        k = 640 / max(w, h); q = (round(w * k), round(h * k)); L = np.array([.2126, .7152, .0722], np.float32)
        fire = cv2.GaussianBlur(rgb(ch, 'Combined_fire') @ L, (0, 0), max(1, w / 700)); day = cv2.GaussianBlur(rgb(ch, 'Combined_day') @ L, (0, 0), max(1, w / 700))
        part = np.clip(fire / (fire + day + .02), 0, 1); idx = np.round(find(ch, 'ndex')).squeeze()
        m = np.stack([(idx == 2).astype(np.float32), (idx == 1).astype(np.float32), part], -1)
        m = cv2.resize(m, q, interpolation=cv2.INTER_AREA); m[..., 0] = cv2.GaussianBlur(m[..., 0], (0, 0), 1.2)
        cv2.imwrite(f'{out}/{arena}-{which}-live.webp', (m * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
        v, t = relief(z, (arena, which), 420 if which == 'desk' else 260, 15000 if which == 'desk' else 11000)
        lo, hi = v.min(0), v.max(0); qv = np.round((v - lo) / (hi - lo) * 65535).astype('<u2'); idx32 = len(v) > 65535
        pad = lambda b: b + b'\0' * (-len(b) % 4)
        a = pad(qv.tobytes()); b = pad(t.astype('<u4' if idx32 else '<u2').tobytes())
        look, pitch, radius, tx, ty = CAMERAS[arena][which]
        meta[which] = {'at': len(blob), 'verts': len(v), 'tris': len(t) // 3, 'wide': idx32, 'lo': [round(float(x), 4) for x in lo], 'size': [round(float(x), 4) for x in hi - lo], 'look': list(look), 'pitch': pitch, 'radius': radius, 'tx': tx, 'ty': ty}
        blob += a + b; print(which, img.shape, 'verts', len(v), 'tris', len(t) // 3)
    open(f'{out}/{arena}.bin', 'wb').write(blob); json.dump(meta, open(f'{out}/{arena}.json', 'w'), separators=(',', ':'))
    for f in sorted(os.listdir(out)):
        if f.startswith(arena): print(f, os.path.getsize(f'{out}/{f}') // 1024, 'KB')

if __name__ == '__main__': main(*sys.argv[1:5], json.loads(sys.argv[5]) if len(sys.argv) > 5 else {})
