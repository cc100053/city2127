"""List what of odaiba-masterplan a 2027 site replaces (read-only), into <site>/masterplan_overlap.json.

Blender -b asset/models/odaiba-masterplan/odaiba_masterplan_v01_phase03d.blend --factory-startup --python-exit-code 1 \
    -P asset/models/odaiba2027-kit/z27_overlap.py -- asset/models/<site>/site.py

Records the site's cut polygons, the masterplan objects with faces under each cut (counts and face indices),
whole islands (CTX blocks, station boxes) to drop, tree/streetlight instance indices inside a cut and within 10 m
of one, and the clearance of the site's GLB footprint (from the site's EXPECT polygon) to every lot ring.
"""
import json
import math
import os
import sys

import bmesh
import bpy

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import z27_site as ZS  # noqa: E402
import z27_kit as K  # noqa: E402

S = ZS.load(sys.argv[sys.argv.index('--') + 1])
MP = os.path.join(K.MODELS, 'odaiba-masterplan')
out = {'site': S.TAG, 'source': os.path.basename(bpy.data.filepath), 'anchor_world': S.ANCHOR, 'anchor': S.ANCHOR_DESC,
       'cuts': [{k: v for k, v in c.items()} for c in S.CUTS], 'objects': [], 'islands_remove': []}


def islands(bm):
    seen, res = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, isl = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        res.append(isl)
    return res


for ob in bpy.data.objects:
    if ob.type != 'MESH':
        continue
    mw = ob.matrix_world
    hits = {}
    for p in ob.data.polygons:
        c = mw @ p.center
        for cut in S.CUTS:
            if ZS.face_cut(cut, ob.name, c):
                hits.setdefault(cut['name'], []).append(p.index)
                break
    for cut_name, idx in hits.items():
        out['objects'].append({'name': ob.name, 'collection': ob.users_collection[0].name, 'cut': cut_name,
                               'faces_inside': len(idx), 'faces_total': len(ob.data.polygons), 'face_indices': idx})
    for cut in S.CUTS:
        if ob.name not in cut.get('islands', []):
            continue
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.transform(mw)
        for isl in islands(bm):
            pts = [v.co for g in isl for v in g.verts]
            c = (sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts), sum(p.z for p in pts) / len(pts))
            z = cut.get('z')
            if ZS.point_in_poly(c, cut['poly']) and (z is None or z[0] <= c[2] <= z[1]):
                out['islands_remove'].append({'object': ob.name, 'cut': cut['name'], 'centre': [round(v, 2) for v in c],
                                              'z': [round(min(p.z for p in pts), 2), round(max(p.z for p in pts), 2)],
                                              'face_indices': sorted(g.index for g in isl)})
        bm.free()
out['objects'].sort(key=lambda o: -o['faces_inside'])


def in_any(p, pad=0.0):
    for cut in S.CUTS:
        if cut.get('objects') is not None or cut.get('z') is not None and cut['z'][0] > 2.0:
            continue   # instance lists only care about ground cuts
        poly = cut['poly']
        if ZS.point_in_poly(p, poly):
            return True
        if pad:
            for i in range(len(poly)):
                a, b = poly[i], poly[(i + 1) % len(poly)]
                dx, dy = b[0] - a[0], b[1] - a[1]
                t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy + 1e-9)))
                if math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < pad:
                    return True
    return False


for fn, key in (('tree_instances.json', 'tree_instances'), ('streetlight_instances.json', 'streetlight_instances')):
    d = json.load(open(os.path.join(MP, fn), encoding='utf-8'))
    rem = [i for i, ins in enumerate(d['instances']) if in_any(ins['position'])]
    near = [i for i, ins in enumerate(d['instances']) if i not in rem and in_any(ins['position'], pad=10.0)]
    out[key + '_remove'] = [{'index': i, 'type': d['instances'][i]['type'], 'position': d['instances'][i]['position']} for i in rem]
    out[key + '_within_10m_kept'] = [{'index': i, 'type': d['instances'][i]['type'], 'position': d['instances'][i]['position']} for i in near]

foot = S.FOOTPRINT   # world polygon of everything the GLB places (for lot clearance)
samples = []
for i in range(len(foot)):
    a, b = foot[i], foot[(i + 1) % len(foot)]
    samples += [(a[0] + (b[0] - a[0]) * k / 50, a[1] + (b[1] - a[1]) * k / 50) for k in range(50)]
lots = {}
for name, (lx, ly, dia) in K.LOTS.items():
    inside = ZS.point_in_poly((lx, ly), foot)
    dmin = 0.0 if inside else min(math.hypot(x - lx, y - ly) for x, y in samples)
    clear = K.SEA_LOT_CLEAR if name in K.SEA_LOTS else K.LOT_BUFFER
    lots[name] = {'type': 'sea' if name in K.SEA_LOTS else 'land', 'distance_to_centre': round(dmin, 1),
                  'clear_of_ring': round(dmin - dia / 2, 1), f'clear_of_{int(clear)}m_buffer': round(dmin - dia / 2 - clear, 1)}
out['lots'] = lots
path = os.path.join(S.HERE, 'masterplan_overlap.json')
with open(path, 'w', encoding='utf-8') as fh:
    json.dump(out, fh, indent=1)
print(f'{S.TAG} overlap objects', [(o['name'], o['cut'], o['faces_inside']) for o in out['objects']])
print(f'{S.TAG} islands', [(i['object'], i['centre']) for i in out['islands_remove']])
print(f'{S.TAG} trees', len(out['tree_instances_remove']), 'lights', len(out['streetlight_instances_remove']),
      'near', len(out['tree_instances_within_10m_kept']), len(out['streetlight_instances_within_10m_kept']))
print(f'{S.TAG} lots', {k: v for k, v in lots.items() if v['clear_of_ring'] < 120})
print(f'{S.TAG} wrote', path)
