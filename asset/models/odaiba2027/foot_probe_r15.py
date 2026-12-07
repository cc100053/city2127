"""Round 15: what lies around a stair foot / landing: nearest paved surface (not grass) and nearest road, per direction.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/foot_probe_r15.py -- <out.json> name:x:y:z[:dir_deg] ...
  [--glb dir]
For each point: 72 directions x 0.25 m steps up to 60 m at ground level (ray down from z + 2), the first cell whose
material is not grass (z27_hedge / *grass*), and the first road (Z27_*_roads) cell; plus the material right under the
foot. dir_deg (optional) = the stair's run direction; the report gives the distance straight ahead as well.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
out = a[0]
if '--glb' in a:
    d = a[a.index('--glb') + 1]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(d, n))
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
GRASS = ('hedge', 'grass', 'lawn', 'turf')


def under(x, y, z):
    ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, Vector((x, y, z + 2.0)), Vector((0, 0, -1)), distance=6.0)
    if not ok:
        return None
    try:
        mt = ob.data.materials[ob.data.polygons[idx].material_index].name
    except Exception:
        mt = ''
    return dict(ob=ob.name.split('.')[0], mat=mt, z=round(loc.z, 3))


res = {}
for spec in a[1:]:
    if spec.startswith('--') or ':' not in spec:
        continue
    parts = spec.split(':')
    nm, x, y, z = parts[0], float(parts[1]), float(parts[2]), float(parts[3])
    dd = float(parts[4]) if len(parts) > 4 else None
    best_pave, best_road, ahead = None, None, None
    for k in range(72):
        t = math.radians(k * 5)
        for i in range(1, 241):
            r = i * .25
            u = under(x + math.cos(t) * r, y + math.sin(t) * r, z)
            if u is None:
                continue
            g = any(s in u['mat'].lower() for s in GRASS)
            road = '_roads' in u['ob']
            if not g and best_pave is None or (not g and r < best_pave[0]):
                if not g:
                    best_pave = (r, k * 5, u)
            if road and (best_road is None or r < best_road[0]):
                best_road = (r, k * 5, u)
            if not g:
                break
        if dd is not None and abs(((k * 5 - dd + 180) % 360) - 180) < 2.6:
            for i in range(1, 241):
                u = under(x + math.cos(t) * i * .25, y + math.sin(t) * i * .25, z)
                if u and not any(s in u['mat'].lower() for s in GRASS):
                    ahead = (i * .25, u)
                    break
    res[nm] = dict(at=[x, y, z], under=under(x, y, z), nearest_not_grass=best_pave, nearest_road=best_road,
                   straight_ahead_not_grass=ahead)
    print('FOOT', nm, json.dumps(res[nm], ensure_ascii=False), flush=True)
json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
