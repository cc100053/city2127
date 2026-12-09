"""Round 12: every planting piece (hedge / lawn / planter material islands) must stand on something.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/float_check_r12.py -- <out.json> [mat_substr,...]
For each connected island of faces with a matching material, rays go down from 5 points just under its lowest
vertices; the gap to the first surface below is recorded. gap > 0.05 m = floating, no hit = nothing under it.
Also lists the scene's materials with their base colour (to identify a colour seen in a screenshot).
"""
import bmesh
import json
import sys

import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
out = a[0]
keys = a[1].split(',') if len(a) > 1 else ['hedge', 'lawn', 'grass', 'planter', 'green']
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
mats = {}
for m in bpy.data.materials:
    col = None
    if m.use_nodes and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                v = n.inputs['Base Color'].default_value
                col = [round(v[0], 3), round(v[1], 3), round(v[2], 3)]
    mats[m.name] = dict(color=col or [round(c, 3) for c in m.diffuse_color[:3]], users=m.users)
islands = []
for ob in scn.objects:
    if ob.type != 'MESH':
        continue
    names = [s.material.name if s.material else '' for s in ob.material_slots]
    want = {i for i, n in enumerate(names) if any(k in n.lower() for k in keys)}
    if not want:
        continue
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.transform(ob.matrix_world)
    bm.faces.ensure_lookup_table()
    seen = set()
    for f in bm.faces:
        if f.index in seen or f.material_index not in want:
            continue
        stack, comp = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            comp.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen and h.material_index in want:
                        seen.add(h.index)
                        stack.append(h)
        vs = {v for g in comp for v in g.verts}
        zmin = min(v.co.z for v in vs)
        low = [v.co for v in vs if v.co.z < zmin + .02]
        cx = sum(v.co.x for v in vs) / len(vs)
        cy = sum(v.co.y for v in vs) / len(vs)
        pts = [Vector((cx, cy, 0))] + [Vector((p.x * .8 + cx * .2, p.y * .8 + cy * .2, 0)) for p in low[:4]]
        gaps = []
        for p in pts:
            ok, loc, nrm, idx, hob, _ = scn.ray_cast(dg, Vector((p.x, p.y, zmin - .002)), Vector((0, 0, -1)), distance=50.0)
            gaps.append(round(zmin - loc.z, 3) if ok else None)
        sx = max(v.co.x for v in vs) - min(v.co.x for v in vs)
        sy = max(v.co.y for v in vs) - min(v.co.y for v in vs)
        # a planter's own walls: horizontal rays from just outside the island's box at its foot (nested bed = held)
        walls = 0
        for d, h in ((Vector((1, 0, 0)), sx / 2), (Vector((-1, 0, 0)), sx / 2), (Vector((0, 1, 0)), sy / 2), (Vector((0, -1, 0)), sy / 2)):
            o = Vector((cx, cy, zmin + .03)) + d * (h + .01)
            ok, *_ = scn.ray_cast(dg, o, d, distance=.7)
            walls += bool(ok)
        islands.append(dict(ob=ob.name, mat=names[comp[0].material_index], faces=len(comp), xy=(round(cx, 1), round(cy, 1)), zmin=round(zmin, 3),
                            size=(round(sx, 2), round(sy, 2), round(max(v.co.z for v in vs) - zmin, 2)), gaps=gaps, walls=walls))
    bm.free()
bad = [i for i in islands if all(g is None or g > .05 for g in i['gaps']) and i['walls'] < 3 and max(i['size'][:2]) < 40]
json.dump(dict(materials=mats, islands=len(islands), floating=bad), open(out, 'w', encoding='utf-8'), indent=1)
print('FLOAT islands', len(islands), 'floating', len(bad))
for i in bad[:60]:
    print('FLOAT', i['ob'], i['mat'], i['xy'], i['zmin'], i['size'], i['gaps'])
