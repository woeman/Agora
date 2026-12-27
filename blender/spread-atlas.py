"""Moves the pieces of a Meshy texture apart, so that no colour bleeds into its neighbour when the model is seen small.

Meshy packs the pieces a texel or two apart. The game draws a philosopher a few hundred pixels tall, where the card reads
the texture at an eighth of its size, and white linen then shows as bright specks along the folds of a black gown.
Same mesh, same skeleton: only the UVs and the pictures change. Pieces are never turned, so the normal map stays right.

  <python with bpy, numpy and opencv> blender/spread-atlas.py rigged.glb spread.glb [gap in texels at 4096, default 20]
"""
import json, struct, sys
import bpy, cv2, numpy as np

src, out, gap = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 20
data = open(src, 'rb').read()
n = struct.unpack('<I', data[12:16])[0]
gltf, buf = json.loads(data[20:20 + n]), bytearray(data[28 + n:])

def accessor(i):
    a = gltf['accessors'][i]; v = gltf['bufferViews'][a['bufferView']]
    kind, wide = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    assert v.get('byteStride') in (None, wide * np.dtype(kind).itemsize), 'interleaved'
    return np.frombuffer(data[28 + n:], kind, a['count'] * wide, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, wide)

prim, = [p for m in gltf['meshes'] for p in m['primitives']]
pos, uv, tri = accessor(prim['attributes']['POSITION']), accessor(prim['attributes']['TEXCOORD_0']).copy(), accessor(prim['indices']).reshape(-1, 3).astype(np.int64)

# Blender packs the pieces: scaled together, never turned
mesh = bpy.data.meshes.new('m'); mesh.from_pydata(pos.tolist(), [], tri.tolist(), shade_flat=False)
assert len(mesh.polygons) == len(tri)
layer = mesh.uv_layers.new(name='uv'); layer.data.foreach_set('uv', uv[tri].astype('f4').ravel())
ob = bpy.data.objects.new('m', mesh); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=False, scale=True, margin_method='FRACTION', margin=gap / 2 / 4096, shape_method='CONCAVE')
bpy.ops.object.mode_set(mode='OBJECT')
flat = np.empty(len(tri) * 6, 'f4'); mesh.uv_layers['uv'].data.foreach_get('uv', flat); flat = flat.reshape(-1, 3, 2)
new = np.zeros_like(uv); new[tri.ravel()] = flat.reshape(-1, 2)
assert np.abs(new[tri] - flat).max() < 1e-5, 'a point was given two places'

# where each texel of the new picture came from in the old one
S = 4096
frm, seen = np.zeros((S, S, 2), 'f4'), np.zeros((S, S), 'u1')
for a, b in zip(new[tri] * S - .5, uv[tri] * S - .5):
    x0, y0 = np.maximum(np.floor(a.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(a.max(0)).astype(int) + 2, S)
    d = np.array([a[1] - a[0], a[2] - a[0]]).T; det = np.linalg.det(d)
    if x1 <= x0 or y1 <= y0 or abs(det) < 1e-9: continue
    gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); q = np.stack([gx - a[0][0], gy - a[0][1]], -1) @ np.linalg.inv(d).T
    inside = (q[..., 0] > -1e-4) & (q[..., 1] > -1e-4) & (q.sum(-1) < 1 + 1e-4)
    frm[y0:y1, x0:x1][inside] = (b[0] + q @ np.array([b[1] - b[0], b[2] - b[0]]))[inside]; seen[y0:y1, x0:x1][inside] = 1
# every texel between the pieces takes the colour of the nearest one
_, near = cv2.distanceTransformWithLabels(1 - seen, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
ys, xs = np.nonzero(seen); table = np.zeros(near.max() + 1, 'i8'); table[near[ys, xs]] = ys * S + xs; frm = frm.reshape(-1, 2)[table[near]]

def view(blob):
    while len(buf) % 4: buf.append(0)
    gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(blob)}); buf.extend(blob); return len(gltf['bufferViews']) - 1
for image in gltf['images']:
    v = gltf['bufferViews'][image['bufferView']]; o = v.get('byteOffset', 0)
    pic = cv2.imdecode(np.frombuffer(bytes(buf[o:o + v['byteLength']]), 'u1'), cv2.IMREAD_COLOR); k = pic.shape[0] / S
    moved = cv2.remap(pic, frm * k + (k - 1) / 2, None, cv2.INTER_LINEAR if k >= 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    image.update(bufferView=view(cv2.imencode('.jpg', moved, [cv2.IMWRITE_JPEG_QUALITY, 97])[1].tobytes()), mimeType='image/jpeg')
i = prim['attributes']['TEXCOORD_0']; gltf['accessors'][i].update(bufferView=view(new.astype('<f4').tobytes()), byteOffset=0, min=new.min(0).tolist(), max=new.max(0).tolist())
gltf['buffers'][0]['byteLength'] = len(buf)
head = json.dumps(gltf).encode(); head += b' ' * (-len(head) % 4); buf.extend(b'\0' * (-len(buf) % 4))
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(buf)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(buf), 0x004E4942) + buf)
area = lambda t: np.abs((t[:, 1, 0] - t[:, 0, 0]) * (t[:, 2, 1] - t[:, 0, 1]) - (t[:, 1, 1] - t[:, 0, 1]) * (t[:, 2, 0] - t[:, 0, 0])).sum()
print(out, 'covered', round(float(seen.mean()), 3), 'pieces at', round(float((area(new[tri]) / area(uv[tri])) ** .5), 3), 'of their size')
