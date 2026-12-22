#!/usr/bin/env python3
# Turns Agora's rigged philosopher models (art/m/<id>.agm + <id>.webp, see js/skin3d.js) into glTF files the Bestiary
# can load like its creatures: bestiary/models/ph-<id>.glb (Will, Dec 13: sandbox philosophers should be the 3D characters).
# Clips are renamed to the Bestiary's: idle, attack (strike), cast, hit, death (fall), taunt (deny).
# The champions keep to their cells, so each clip's sideways root drift is taken out.
#   python3 tools/agm-to-glb.py socrates plato ...
# id=source[:texture] writes ph-<id>.glb from another thinker's model, optionally with another texture file:
#   python3 tools/agm-to-glb.py ibnsina=avicenna
import sys, os, gzip, json, struct, io
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIPS = {'idle': 'idle', 'strike': 'attack', 'cast': 'cast', 'hit': 'hit', 'fall': 'death', 'deny': 'taunt'}

def conv(arg):
    out_id, _, pid = arg.partition('='); pid, _, tex = (pid or out_id).partition(':')
    b = open(os.path.join(ROOT, 'art/m', pid + '.agm'), 'rb').read()
    if b[:2] == b'\x1f\x8b': b = gzip.decompress(b)
    assert b[:4] == b'AGM1'
    hl = struct.unpack('<I', b[4:8])[0]; H = json.loads(b[8:8 + hl]); o = 8 + hl
    def blob(k, fmt):
        off, ln = H['blobs'][k]; n = ln // struct.calcsize(fmt); return struct.unpack('<%d%s' % (n, fmt), b[o + off:o + off + ln])
    nv, nj, q = H['nv'], len(H['joints']), H['q']
    P = blob('pos', 'h'); N = blob('nor', 'b'); U = blob('uv', 'H'); J = blob('jnt', 'B'); W = blob('wgt', 'B'); I = blob('idx', 'H'); IBM = blob('ibm', 'f')
    pos, nor, uv, wgt = [], [], [], []
    for v in range(nv):
        p = [P[v * 4 + c] / 32767 * q[3] + q[c] for c in range(3)]; pos += p
        n = [N[v * 4 + c] / 127 for c in range(3)]; l = sum(x * x for x in n) ** .5 or 1; nor += [x / l for x in n]
        uv += [U[v * 2] / 65535, U[v * 2 + 1] / 65535]
        w = [W[v * 4 + c] / 255 for c in range(4)]; s = sum(w) or 1; wgt += [x / s for x in w]
    lo = [min(pos[c::3]) for c in range(3)]; hi = [max(pos[c::3]) for c in range(3)]
    bin_, views, accs = bytearray(), [], []
    def add(data, fmt, comp, typ, count, target=None, mm=False, norm=False):
        while len(bin_) % 4: bin_.append(0)
        raw = struct.pack('<%d%s' % (len(data), fmt), *data); views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(raw), **({'target': target} if target else {})}); bin_.extend(raw)
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': count, 'type': typ}
        if norm: a['normalized'] = True
        if mm:
            k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[typ]; a['min'] = [min(data[c::k]) for c in range(k)]; a['max'] = [max(data[c::k]) for c in range(k)]
        accs.append(a); return len(accs) - 1
    aP = add(pos, 'f', 5126, 'VEC3', nv, 34962, mm=True); aN = add(nor, 'f', 5126, 'VEC3', nv, 34962); aU = add(uv, 'f', 5126, 'VEC2', nv, 34962)
    aJ = add(J, 'B', 5121, 'VEC4', nv, 34962); aW = add(wgt, 'f', 5126, 'VEC4', nv, 34962); aI = add(I, 'H', 5123, 'SCALAR', len(I), 34963)
    aB = add(IBM, 'f', 5126, 'MAT4', nj)
    # texture: JPEG keeps the file small and every glTF reader opens it
    im = Image.open(tex or os.path.join(ROOT, 'art/m', pid + '.webp')).convert('RGB'); bio = io.BytesIO(); im.save(bio, 'JPEG', quality=86); jpg = bio.getvalue()
    while len(bin_) % 4: bin_.append(0)
    views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(jpg)}); bin_.extend(jpg); vImg = len(views) - 1
    # nodes 0..nj-1 the joints, nj the centimetre-to-metre wrapper over the hips, nj+1 the mesh
    nodes = []
    for j in H['joints']:
        nodes.append({'name': j['name'], 'translation': j['t'], 'rotation': j['r'], 'scale': j['s']})
    for i, j in enumerate(H['joints']):
        if j['parent'] >= 0: nodes[j['parent']].setdefault('children', []).append(i)
    nodes.append({'name': 'Armature', 'matrix': H['pre'], 'children': [H['root']]})
    nodes.append({'name': pid, 'mesh': 0, 'skin': 0})
    anims = []
    for c in H['clips']:
        if c['name'] not in CLIPS: continue
        n, fps = c['frames'], H.get('fps', 20); R = blob('rot.' + c['name'], 'h'); T = list(blob('tra.' + c['name'], 'f'))
        rt = H['joints'][H['root']]['t']
        for f in range(n): T[f * 3] = rt[0]; T[f * 3 + 2] = rt[2]  # stays on its cell
        aT = add([i / fps for i in range(n)], 'f', 5126, 'SCALAR', n, mm=True)
        ch, sm = [], []
        for j in range(nj):
            qs = []
            for f in range(n):
                v = [R[(f * nj + j) * 4 + k] / 32767 for k in range(4)]; l = sum(x * x for x in v) ** .5 or 1; qs += [x / l for x in v]
            sm.append({'input': aT, 'output': add(qs, 'f', 5126, 'VEC4', n), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': j, 'path': 'rotation'}})
        sm.append({'input': aT, 'output': add(T, 'f', 5126, 'VEC3', n), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': H['root'], 'path': 'translation'}})
        anims.append({'name': CLIPS[c['name']], 'channels': ch, 'samplers': sm})
    gl = {'asset': {'version': '2.0', 'generator': 'agm-to-glb.py'}, 'scene': 0, 'scenes': [{'nodes': [nj, nj + 1]}], 'nodes': nodes,
          'meshes': [{'primitives': [{'attributes': {'POSITION': aP, 'NORMAL': aN, 'TEXCOORD_0': aU, 'JOINTS_0': aJ, 'WEIGHTS_0': aW}, 'indices': aI, 'material': 0}]}],
          'skins': [{'joints': list(range(nj)), 'inverseBindMatrices': aB, 'skeleton': nj}],
          'materials': [{'name': pid, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .85}}],
          'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'images': [{'bufferView': vImg, 'mimeType': 'image/jpeg'}],
          'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(bin_) % 4: bin_.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    dst = os.path.join(ROOT, 'bestiary/models', 'ph-' + out_id + '.glb'); open(dst, 'wb').write(out)
    print(dst, len(out), [a['name'] for a in anims], 'height', round(hi[1] - lo[1], 3))

for p in sys.argv[1:]: conv(p)
