"""Round 15: inventory of the built 2027 city: every object with its world bbox, triangle count and materials.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/inventory_r15.py -- <out.json>
"""
import json
import sys

import bpy
from mathutils import Vector

out = sys.argv[sys.argv.index('--') + 1]
rows = []
for o in bpy.context.scene.objects:
    r = dict(name=o.name, type=o.type, parent=o.parent.name if o.parent else '',
             coll=[c.name for c in o.users_collection])
    if o.type == 'MESH':
        mw = o.matrix_world
        vs = [mw @ Vector(c) for c in o.bound_box]
        r['min'] = [round(min(v[i] for v in vs), 1) for i in range(3)]
        r['max'] = [round(max(v[i] for v in vs), 1) for i in range(3)]
        r['tris'] = sum(len(p.vertices) - 2 for p in o.data.polygons)
        r['mats'] = [m.name for m in o.data.materials if m][:12]
    elif o.type == 'EMPTY':
        r['loc'] = [round(v, 1) for v in o.matrix_world.translation]
    rows.append(r)
json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('INV', len(rows), out)
