"""List what of odaiba-masterplan this station replaces, for the odaiba2027_core integration (read-only).

Blender -b asset/models/odaiba-masterplan/odaiba_masterplan_v01_phase03d.blend --factory-startup --python-exit-code 1 \
    -P asset/models/odaiba2027-teleport-station/masterplan_overlap.py

Writes masterplan_overlap.json beside this script:
- cut_world: the ground replaced by the asset, as world (Blender X, Y) polygons; the masterplan faces inside go.
- objects: masterplan meshes with faces inside, and how many.
- ctx_blocks_remove: CTX_north_east_unknown blocks that duplicate the station's hoods and BUILDINGS (whole blocks).
- tree_instances_remove / streetlight_instances_remove: indices into the masterplan instance JSON files, and the
  ones within 10 m outside the cut (kept, listed for a look).
- lots: clearance from the cut and the bridge to each 2027 lot ring and its 20 m buffer.
"""
import json
import math
import os
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import site_frame as S  # noqa: E402
from tp_geom import P, to_uv  # noqa: E402

OX, OY, OZ = S.ORIGIN_WORLD
MP = os.path.join(HERE, '..', 'odaiba-masterplan')


def uv(x, y):
    return to_uv(x - OX, y - OY)


def in_cut(x, y, pad=0.0):
    u, v = uv(x, y)
    return any(a - pad < u < b + pad and c - pad < v < d + pad for a, b, c, d in S.CUT_RECTS)


def world(u, v):
    x, y, _ = P(u, v)
    return [round(x + OX, 3), round(y + OY, 3)]


out = {'source': os.path.basename(bpy.data.filepath), 'anchor_world': S.ORIGIN_WORLD, 'grid_deg': 33.5,
       'cut_world': [[world(a, c), world(b, c), world(b, d), world(a, d)] for a, b, c, d in S.CUT_RECTS]}
objs = []
for ob in bpy.data.objects:
    if ob.type != 'MESH':
        continue
    mw = ob.matrix_world
    n = sum(1 for p in ob.data.polygons if in_cut(*(mw @ p.center)[:2]))
    if n:
        objs.append({'name': ob.name, 'collection': ob.users_collection[0].name, 'faces_inside': n, 'faces_total': len(ob.data.polygons)})
out['objects'] = sorted(objs, key=lambda o: -o['faces_inside'])

ob = bpy.data.objects['CTX_north_east_unknown']
bm = bmesh.new()
bm.from_mesh(ob.data)
bm.transform(ob.matrix_world)
seen, blocks = set(), []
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
    pts = [v.co for g in isl for v in g.verts]
    cx, cy = sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts)
    if in_cut(cx, cy, pad=3.0):
        cu, cv = uv(cx, cy)
        blocks.append({'centre_world': [round(cx, 2), round(cy, 2)], 'centre_grid': [round(cu, 1), round(cv, 1)],
                       'height': round(max(p.z for p in pts), 2), 'face_indices': sorted(g.index for g in isl)})
bm.free()
out['ctx_blocks_remove'] = blocks

for fn, key in (('tree_instances.json', 'tree_instances'), ('streetlight_instances.json', 'streetlight_instances')):
    d = json.load(open(os.path.join(MP, fn), encoding='utf-8'))
    rem = [i for i, ins in enumerate(d['instances']) if in_cut(*ins['position'][:2])]
    near = [i for i, ins in enumerate(d['instances']) if in_cut(*ins['position'][:2], pad=10.0) and i not in rem]
    out[key + '_remove'] = [{'index': i, 'type': d['instances'][i]['type'], 'position': d['instances'][i]['position']} for i in rem]
    out[key + '_within_10m_kept'] = [{'index': i, 'type': d['instances'][i]['type'], 'position': d['instances'][i]['position']} for i in near]

# lot clearances: nearest point of the cut rectangle or the bridge axis (to the north stair foot) to each lot centre
samples = []
for a, b, c, d in S.CUT_RECTS:
    for k in range(201):
        f = k / 200
        samples += [P(a + (b - a) * f, c), P(a + (b - a) * f, d), P(a, c + (d - c) * f), P(b, c + (d - c) * f)]
v_foot = S.V_BRIDGE_END + 30.0
samples += [P(S.BRIDGE_U, S.SITE[3] + (v_foot - S.SITE[3]) * k / 200) for k in range(201)]
lots = {}
for name, (lx, ly, dia) in S.LOTS.items():
    dmin = min(math.hypot(x + OX - lx, y + OY - ly) for x, y, _ in samples)
    lots[name] = {'distance_to_centre': round(dmin, 1), 'clear_of_ring': round(dmin - dia / 2, 1),
                  'clear_of_buffer': round(dmin - dia / 2 - S.LOT_BUFFER, 1)}
out['lots'] = lots
path = os.path.join(HERE, 'masterplan_overlap.json')
with open(path, 'w', encoding='utf-8') as fh:
    json.dump(out, fh, indent=1)
print('TP27 overlap: objects', [(o['name'], o['faces_inside']) for o in out['objects']])
print('TP27 overlap: ctx blocks', len(blocks), 'trees', len(out['tree_instances_remove']), 'lights', len(out['streetlight_instances_remove']),
      'near trees', len(out['tree_instances_within_10m_kept']), 'near lights', len(out['streetlight_instances_within_10m_kept']))
print('TP27 overlap: Q07', lots['Q07'], 'Q08', lots['Q08'], 'Q02C', lots['Q02C'], 'Q09', lots['Q09'])
print('TP27 wrote', path)
