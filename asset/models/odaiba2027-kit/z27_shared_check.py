"""Compare the shared z27_ / tp27_ materials across the 2027 site GLBs: identical factors, flags and texture bytes.

python asset/models/odaiba2027-kit/z27_shared_check.py <a.glb> <b.glb> ...
A material name shared by several GLBs must be byte-identical in its definition (factors, alpha mode, emissive,
extensions) and in the images it samples, so the city can merge them into one material. Prints PASS/FAIL lines.
"""
import hashlib
import json
import os
import struct
import sys


def load(path):
    data = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    gl = json.loads(data[20:20 + jlen])
    off = 20 + jlen + 8
    imgs = []
    for im in gl.get('images', []):
        v = gl['bufferViews'][im['bufferView']]
        blob = data[off + v.get('byteOffset', 0): off + v.get('byteOffset', 0) + v['byteLength']]
        imgs.append(hashlib.sha1(blob).hexdigest()[:12])
    mats = {}
    for m in gl.get('materials', []):
        d = json.loads(json.dumps(m))
        name = d.pop('name')

        def swap(o):
            if isinstance(o, dict):
                for k, v in list(o.items()):
                    if k == 'index' and isinstance(v, int):     # textureInfo.index -> the image's bytes
                        src = gl['textures'][v]['source']
                        o[k] = 'img:' + imgs[src]
                    else:
                        swap(v)
            elif isinstance(o, list):
                for v in o:
                    swap(v)
        swap(d)
        mats[name] = json.dumps(d, sort_keys=True)
    return mats


def main():
    paths = sys.argv[1:]
    sets = {os.path.basename(p): load(p) for p in paths}
    names = sorted({n for m in sets.values() for n in m})
    fails = 0
    for n in names:
        have = {f: m[n] for f, m in sets.items() if n in m}
        if len(have) < 2:
            continue
        same = len(set(have.values())) == 1
        print(('PASS ' if same else 'FAIL ') + f'{n}: shared by {len(have)} GLBs ({", ".join(sorted(have))})')
        if not same:
            fails += 1
            for f, d in have.items():
                print('     ', f, d[:300])
    only = {f: sorted(n for n in m if all(n not in o for g, o in sets.items() if g != f)) for f, m in sets.items()}
    for f, ns in only.items():
        print('  site-only', f, ns)
    print('SHARED', 'FAIL' if fails else 'OK', fails)
    sys.exit(1 if fails else 0)


main()
