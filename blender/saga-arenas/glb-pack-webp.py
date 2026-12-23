#!/usr/bin/env python3
"""
Optimize & pack a Blender-exported GLB to match bestiary/saga/drowned-shrine.glb:
- KHR_mesh_quantization: POSITION -> int16 (node translation/scale), NORMAL -> int8 normalized
- COLOR_0 -> uint8 VEC4 normalized
- Drop unused TEXCOORD_0 on untextured materials
- Downcast indices to uint16 whenever max index < 65535
- Deduplicate identical ORM (occlusion + metallicRoughness) textures
- Re-encode all embedded images to WebP (EXT_texture_webp)
- Optionally adjust specific material baseColor / ORM textures & material factors
- Strip heavy KHR_materials_transmission/volume/ior on water (shaded cheaply in JS)
"""
import io
import json
import os
import struct
import sys
import numpy as np
from PIL import Image

COMP_DTYPE = {
    5120: np.int8,
    5121: np.uint8,
    5122: np.int16,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
TYPE_COMPS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read_glb(path):
    with open(path, 'rb') as f:
        magic, version, total_len = struct.unpack('<4sII', f.read(12))
        assert magic == b'glTF'
        json_len, json_type = struct.unpack('<I4s', f.read(8))
        assert json_type == b'JSON'
        gltf = json.loads(f.read(json_len).decode('utf-8'))
        bin_data = b''
        if f.tell() < total_len:
            bin_len, bin_type = struct.unpack('<I4s', f.read(8))
            assert bin_type == b'BIN\x00'
            bin_data = f.read(bin_len)
    return gltf, bin_data


def write_glb(path, gltf, bin_data):
    if len(bin_data) % 4:
        bin_data += b'\x00' * (4 - len(bin_data) % 4)
    if 'buffers' in gltf and gltf['buffers']:
        gltf['buffers'][0]['byteLength'] = len(bin_data)
    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    if len(json_bytes) % 4:
        json_bytes += b' ' * (4 - len(json_bytes) % 4)
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_data)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total))
        f.write(struct.pack('<I4s', len(json_bytes), b'JSON'))
        f.write(json_bytes)
        f.write(struct.pack('<I4s', len(bin_data), b'BIN\x00'))
        f.write(bin_data)


def read_accessor(gltf, bin_data, acc_idx):
    acc = gltf['accessors'][acc_idx]
    bv = gltf['bufferViews'][acc['bufferView']]
    dt = np.dtype(COMP_DTYPE[acc['componentType']])
    nc = TYPE_COMPS[acc['type']]
    count = acc['count']
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    stride = bv.get('byteStride', dt.itemsize * nc)
    if stride == dt.itemsize * nc:
        arr = np.frombuffer(bin_data, dtype=dt, count=count * nc, offset=off).reshape(count, nc).copy()
    else:
        raw = np.frombuffer(bin_data, dtype=np.uint8, count=count * stride, offset=off).reshape(count, stride)
        arr = np.ascontiguousarray(raw[:, :dt.itemsize * nc]).view(dt).reshape(count, nc).copy()
    if acc.get('normalized'):
        if acc['componentType'] == 5121:
            arr = arr.astype(np.float32) / 255.0
        elif acc['componentType'] == 5123:
            arr = arr.astype(np.float32) / 65535.0
        elif acc['componentType'] == 5122:
            arr = np.maximum(arr.astype(np.float32) / 32767.0, -1.0)
        elif acc['componentType'] == 5120:
            arr = np.maximum(arr.astype(np.float32) / 127.0, -1.0)
    return arr


def get_image_bytes(gltf, bin_data, img_idx):
    img = gltf['images'][img_idx]
    bv = gltf['bufferViews'][img['bufferView']]
    off = bv.get('byteOffset', 0)
    return bin_data[off:off + bv['byteLength']]


def tex_source(gltf, tex_idx):
    t = gltf['textures'][tex_idx]
    if 'source' in t:
        return t['source']
    return t.get('extensions', {}).get('EXT_texture_webp', {}).get('source')


def mat_uses_tex(m):
    pbr = m.get('pbrMetallicRoughness', {})
    return any(k in pbr for k in ('baseColorTexture', 'metallicRoughnessTexture')) or \
           any(k in m for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture'))


def pack_glb(in_path, out_path, color_transforms=None, orm_transforms=None, normal_transforms=None,
             mat_tweaks=None, mat_max_sizes=None,
             webp_q_color=82, webp_q_normal=88, webp_q_orm=80, webp_q_emissive=86, max_size=512,
             quantize=True, lightmap_path=None, ao_path=None, baked_materials=None,
             webp_q_lightmap=88, webp_q_ao=84):
    gltf, bin_data = read_glb(in_path)
    color_transforms = color_transforms or {}
    orm_transforms = orm_transforms or {}
    normal_transforms = normal_transforms or {}
    mat_tweaks = mat_tweaks or {}
    mat_max_sizes = mat_max_sizes or {}

    img_role = {}
    for m in gltf.get('materials', []):
        mname = m.get('name', '')
        pbr = m.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' in pbr:
            si = tex_source(gltf, pbr['baseColorTexture']['index'])
            if si is not None:
                img_role[si] = ('color', mname)
        if 'normalTexture' in m:
            si = tex_source(gltf, m['normalTexture']['index'])
            if si is not None:
                img_role[si] = ('normal', mname)
        if 'emissiveTexture' in m:
            si = tex_source(gltf, m['emissiveTexture']['index'])
            if si is not None:
                img_role[si] = ('emissive', mname)
        if 'metallicRoughnessTexture' in pbr:
            si = tex_source(gltf, pbr['metallicRoughnessTexture']['index'])
            if si is not None:
                img_role[si] = ('orm', mname)
        if 'occlusionTexture' in m:
            si = tex_source(gltf, m['occlusionTexture']['index'])
            if si is not None and si not in img_role:
                img_role[si] = ('orm', mname)
        if mname == 'water' and 'extensions' in m:
            for ext in ('KHR_materials_transmission', 'KHR_materials_volume', 'KHR_materials_ior'):
                m['extensions'].pop(ext, None)
            if not m['extensions']:
                del m['extensions']
        if mname in mat_tweaks:
            mat_tweaks[mname](m)

    new_bin = bytearray()
    new_bvs = []
    new_accs = []

    def add_bv(raw_bytes, target=None, stride=None):
        while len(new_bin) % 4:
            new_bin.append(0)
        off = len(new_bin)
        new_bin.extend(raw_bytes)
        bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(raw_bytes)}
        if target is not None:
            bv['target'] = target
        if stride is not None:
            bv['byteStride'] = stride
        idx = len(new_bvs)
        new_bvs.append(bv)
        return idx

    def add_acc(bv_idx, comp_type, count, acc_type, normalized=False, mn=None, mx=None):
        acc = {
            'bufferView': bv_idx,
            'componentType': comp_type,
            'count': int(count),
            'type': acc_type,
        }
        if normalized:
            acc['normalized'] = True
        if mn is not None:
            acc['min'] = mn
        if mx is not None:
            acc['max'] = mx
        idx = len(new_accs)
        new_accs.append(acc)
        return idx

    mesh_nodes = {}
    for n in gltf.get('nodes', []):
        if 'mesh' in n:
            mesh_nodes.setdefault(n['mesh'], []).append(n)

    for mi, mesh in enumerate(gltf.get('meshes', [])):
        nodes = mesh_nodes.get(mi, [])
        can_quantize_pos = quantize and len(mesh['primitives']) == 1 and all(
            'matrix' not in n and 'rotation' not in n and 'scale' not in n and 'translation' not in n
            for n in nodes
        )
        for prim in mesh['primitives']:
            mat = gltf['materials'][prim['material']] if 'material' in prim else {}
            uses_tex = mat_uses_tex(mat)
            attrs = prim['attributes']
            new_attrs = {}

            pos = read_accessor(gltf, bin_data, attrs['POSITION']).astype(np.float32)
            if can_quantize_pos and len(pos) > 0:
                pmin = pos.min(axis=0)
                pmax = pos.max(axis=0)
                center = (pmin + pmax) * 0.5
                half = np.maximum((pmax - pmin) * 0.5, 1e-5)
                q = np.clip(np.round((pos - center) / half * 32767.0), -32767, 32767).astype(np.int16)
                padded = np.zeros((len(q), 4), dtype=np.int16)
                padded[:, :3] = q
                bv_i = add_bv(padded.tobytes(), target=34962, stride=8)
                qmin = q.min(axis=0).astype(int).tolist()
                qmax = q.max(axis=0).astype(int).tolist()
                new_attrs['POSITION'] = add_acc(bv_i, 5122, len(q), 'VEC3', normalized=False, mn=qmin, mx=qmax)
                sc = (half / 32767.0).astype(float).tolist()
                tr = center.astype(float).tolist()
                for n in nodes:
                    n['translation'] = tr
                    n['scale'] = sc
            else:
                bv_i = add_bv(pos.tobytes(), target=34962)
                new_attrs['POSITION'] = add_acc(
                    bv_i, 5126, len(pos), 'VEC3',
                    mn=pos.min(0).astype(float).tolist(), mx=pos.max(0).astype(float).tolist()
                )

            if 'NORMAL' in attrs:
                nrm = read_accessor(gltf, bin_data, attrs['NORMAL']).astype(np.float32)
                lens = np.linalg.norm(nrm, axis=1, keepdims=True)
                nrm = np.where(lens > 1e-8, nrm / np.maximum(lens, 1e-8), np.array([[0, 1, 0]], np.float32))
                if quantize:
                    qn = np.clip(np.round(nrm * 127.0), -127, 127).astype(np.int8)
                    padded = np.zeros((len(qn), 4), dtype=np.int8)
                    padded[:, :3] = qn
                    bv_i = add_bv(padded.tobytes(), target=34962, stride=4)
                    new_attrs['NORMAL'] = add_acc(bv_i, 5120, len(qn), 'VEC3', normalized=True)
                else:
                    bv_i = add_bv(nrm.tobytes(), target=34962)
                    new_attrs['NORMAL'] = add_acc(bv_i, 5126, len(nrm), 'VEC3')

            if 'TEXCOORD_0' in attrs and (uses_tex or mat.get('name') in ('dust-shaft', 'dust-motes')):
                uv = read_accessor(gltf, bin_data, attrs['TEXCOORD_0']).astype(np.float32)
                bv_i = add_bv(uv.tobytes(), target=34962)
                new_attrs['TEXCOORD_0'] = add_acc(bv_i, 5126, len(uv), 'VEC2')

            if 'TEXCOORD_1' in attrs:
                uv1 = read_accessor(gltf, bin_data, attrs['TEXCOORD_1']).astype(np.float32)
                if quantize and len(uv1) > 0 and float(uv1.min()) >= -1e-4 and float(uv1.max()) <= 1.0001:
                    q1 = np.clip(np.round(uv1 * 65535.0), 0, 65535).astype(np.uint16)
                    bv_i = add_bv(q1.tobytes(), target=34962)
                    new_attrs['TEXCOORD_1'] = add_acc(bv_i, 5123, len(q1), 'VEC2', normalized=True)
                else:
                    bv_i = add_bv(uv1.tobytes(), target=34962)
                    new_attrs['TEXCOORD_1'] = add_acc(bv_i, 5126, len(uv1), 'VEC2')

            if 'COLOR_0' in attrs:
                col = read_accessor(gltf, bin_data, attrs['COLOR_0']).astype(np.float32)
                if col.shape[1] == 3:
                    col = np.concatenate([col, np.ones((len(col), 1), np.float32)], axis=1)
                qc = np.clip(np.round(col * 255.0), 0, 255).astype(np.uint8)
                bv_i = add_bv(qc.tobytes(), target=34962)
                new_attrs['COLOR_0'] = add_acc(bv_i, 5121, len(qc), 'VEC4', normalized=True)

            prim['attributes'] = new_attrs

            if 'indices' in prim:
                idx_arr = read_accessor(gltf, bin_data, prim['indices']).reshape(-1)
                if idx_arr.max() < 65535:
                    idx_u = idx_arr.astype(np.uint16)
                    bv_i = add_bv(idx_u.tobytes(), target=34963)
                    prim['indices'] = add_acc(bv_i, 5123, len(idx_u), 'SCALAR')
                else:
                    idx_u = idx_arr.astype(np.uint32)
                    bv_i = add_bv(idx_u.tobytes(), target=34963)
                    prim['indices'] = add_acc(bv_i, 5125, len(idx_u), 'SCALAR')

    encoded_cache = {}
    old_to_new_img = {}
    new_images = []
    for i, img in enumerate(gltf.get('images', [])):
        raw = get_image_bytes(gltf, bin_data, i)
        role, mname = img_role.get(i, ('color', ''))
        im = Image.open(io.BytesIO(raw))
        has_alpha = im.mode in ('RGBA', 'LA') or ('transparency' in im.info)
        im = im.convert('RGBA' if has_alpha else 'RGB')
        m_max = mat_max_sizes.get((mname, role), mat_max_sizes.get(mname, max_size))
        if role == 'color' and mname in color_transforms:
            im = color_transforms[mname](im)
        elif role == 'orm' and mname in orm_transforms:
            im = orm_transforms[mname](im)
        elif role == 'normal' and mname in normal_transforms:
            im = normal_transforms[mname](im)
        if max(im.size) > m_max:
            im.thumbnail((m_max, m_max), Image.LANCZOS)
        key = (role, im.mode, im.size, im.tobytes())
        if key in encoded_cache:
            old_to_new_img[i] = encoded_cache[key]
            continue
        buf = io.BytesIO()
        q = webp_q_normal if role == 'normal' else (webp_q_orm if role == 'orm' else (webp_q_emissive if role == 'emissive' else webp_q_color))
        im.save(buf, 'WEBP', quality=q, method=6)
        wbytes = buf.getvalue()
        bv_idx = add_bv(wbytes)
        new_img_idx = len(new_images)
        nimg = {'bufferView': bv_idx, 'mimeType': 'image/webp'}
        if img.get('name'):
            nimg['name'] = img['name']
        new_images.append(nimg)
        encoded_cache[key] = new_img_idx
        old_to_new_img[i] = new_img_idx

    new_textures = []
    tex_remap = {}
    tex_cache = {}
    for ti, t in enumerate(gltf.get('textures', [])):
        si = tex_source(gltf, ti)
        nsi = old_to_new_img[si]
        sampler = t.get('sampler')
        tkey = (sampler, nsi)
        if tkey in tex_cache:
            tex_remap[ti] = tex_cache[tkey]
            continue
        nt = {'extensions': {'EXT_texture_webp': {'source': nsi}}}
        if sampler is not None:
            nt['sampler'] = sampler
        nti = len(new_textures)
        new_textures.append(nt)
        tex_cache[tkey] = nti
        tex_remap[ti] = nti

    for m in gltf.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {})
        for k in ('baseColorTexture', 'metallicRoughnessTexture'):
            if k in pbr:
                pbr[k]['index'] = tex_remap[pbr[k]['index']]
        for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if k in m:
                m[k]['index'] = tex_remap[m[k]['index']]

    # Optional unified UV1 baked Cycles AO & Lightmap WebP injection (kept strictly <= 2048!)
    def append_webp_texture(img_path, name, quality, clamp=True):
        im = Image.open(img_path).convert('RGB')
        if max(im.size) > 2048:
            im.thumbnail((2048, 2048), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=quality, method=6)
        wbytes = buf.getvalue()
        bv_idx = add_bv(wbytes)
        img_idx = len(new_images)
        new_images.append({'bufferView': bv_idx, 'mimeType': 'image/webp', 'name': name})
        samplers = gltf.setdefault('samplers', [])
        clamp_samp = {'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}
        samp_idx = None
        if clamp:
            for si_i, sp in enumerate(samplers):
                if sp == clamp_samp:
                    samp_idx = si_i
                    break
            if samp_idx is None:
                samp_idx = len(samplers)
                samplers.append(clamp_samp)
        tex_idx = len(new_textures)
        nt = {'extensions': {'EXT_texture_webp': {'source': img_idx}}}
        if samp_idx is not None:
            nt['sampler'] = samp_idx
        new_textures.append(nt)
        return tex_idx, len(wbytes)

    baked_set = set(baked_materials) if baked_materials is not None else None
    if ao_path and os.path.exists(ao_path):
        ao_tex_idx, ao_bytes = append_webp_texture(ao_path, 'cycles_ao', webp_q_ao, clamp=True)
        for m in gltf.get('materials', []):
            mn = m.get('name', '')
            if baked_set is None or mn in baked_set:
                m['occlusionTexture'] = {'index': ao_tex_idx, 'texCoord': 1, 'strength': 1.0}
        print(f'  Embedded Cycles AO WebP: {ao_bytes/1024:.1f} KB (texCoord=1)')

    if lightmap_path and os.path.exists(lightmap_path):
        lm_tex_idx, lm_bytes = append_webp_texture(lightmap_path, 'cycles_lightmap', webp_q_lightmap, clamp=True)
        # Bind to existing __lightmap carrier material if present
        found_carrier = False
        for m in gltf.get('materials', []):
            if m.get('name') == '__lightmap':
                m.setdefault('pbrMetallicRoughness', {})['baseColorTexture'] = {'index': lm_tex_idx, 'texCoord': 0}
                found_carrier = True
                break
        if not found_carrier:
            # Create a tiny zero-area carrier mesh so GLTFLoader decodes the WebP lightmap natively
            c_mat_idx = len(gltf.setdefault('materials', []))
            gltf['materials'].append({
                'name': '__lightmap',
                'pbrMetallicRoughness': {
                    'baseColorTexture': {'index': lm_tex_idx, 'texCoord': 0},
                    'roughnessFactor': 1.0,
                    'metallicFactor': 0.0,
                },
            })
            zero_pos = np.zeros((3, 3), dtype=np.float32)
            zero_uv = np.array([[0, 0], [1, 0], [0, 1]], dtype=np.float32)
            zero_idx = np.array([0, 1, 2], dtype=np.uint16)
            p_acc = add_acc(add_bv(zero_pos.tobytes(), target=34962), 5126, 3, 'VEC3', mn=[0.0, 0.0, 0.0], mx=[0.0, 0.0, 0.0])
            u_acc = add_acc(add_bv(zero_uv.tobytes(), target=34962), 5126, 3, 'VEC2')
            i_acc = add_acc(add_bv(zero_idx.tobytes(), target=34963), 5123, 3, 'SCALAR')
            c_mesh_idx = len(gltf.setdefault('meshes', []))
            gltf['meshes'].append({
                'name': '__lightmap_carrier',
                'primitives': [{'attributes': {'POSITION': p_acc, 'TEXCOORD_0': u_acc}, 'indices': i_acc, 'material': c_mat_idx}],
            })
            c_node_idx = len(gltf.setdefault('nodes', []))
            gltf['nodes'].append({'name': '__lightmap_carrier', 'mesh': c_mesh_idx})
            gltf['scenes'][gltf.get('scene', 0)].setdefault('nodes', []).append(c_node_idx)
        print(f'  Embedded Cycles Lightmap WebP: {lm_bytes/1024:.1f} KB')

    gltf['bufferViews'] = new_bvs
    gltf['accessors'] = new_accs
    gltf['images'] = new_images
    gltf['textures'] = new_textures

    used = set(gltf.get('extensionsUsed', []))
    used.add('EXT_texture_webp')
    if quantize:
        used.add('KHR_mesh_quantization')
    for ext in ('KHR_materials_transmission', 'KHR_materials_volume', 'KHR_materials_ior'):
        if not any(ext in m.get('extensions', {}) for m in gltf.get('materials', [])):
            used.discard(ext)
    gltf['extensionsUsed'] = sorted(used)
    req = set(gltf.get('extensionsRequired', []))
    if quantize:
        req.add('KHR_mesh_quantization')
    for ext in ('KHR_materials_transmission', 'KHR_materials_volume', 'KHR_materials_ior'):
        req.discard(ext)
    if req:
        gltf['extensionsRequired'] = sorted(req)
    elif 'extensionsRequired' in gltf:
        del gltf['extensionsRequired']

    write_glb(out_path, gltf, bytes(new_bin))
    sz = os.path.getsize(out_path)
    img_bvs = {i['bufferView'] for i in new_images}
    ib = sum(new_bvs[i]['byteLength'] for i in img_bvs)
    gb = sum(bv['byteLength'] for i, bv in enumerate(new_bvs) if i not in img_bvs)
    print(f'Packed {out_path}: {sz/1024/1024:.2f} MB (geo={gb/1024/1024:.2f} MB, imgs={ib/1024/1024:.2f} MB) | meshes={len(gltf.get("meshes",[]))} mats={len(gltf.get("materials",[]))} imgs={len(new_images)} exts={gltf.get("extensionsUsed")}')
    return gltf


if __name__ == '__main__':
    pack_glb(sys.argv[1], sys.argv[2])
