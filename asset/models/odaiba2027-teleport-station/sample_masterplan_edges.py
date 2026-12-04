"""Sample odaiba-masterplan ground heights along the station site edge (run inside the masterplan .blend).

Blender -b asset/models/odaiba-masterplan/odaiba_masterplan_v01_phase03d.blend --factory-startup \
    -P asset/models/odaiba2027-teleport-station/sample_masterplan_edges.py

Writes masterplan_edge_heights.json beside this script: for every 2 m along the site rectangle (station grid u, v)
the masterplan's top ground surface (terrain, sidewalk, road, plaza) relative to the station's local Z = 0.
The builder lifts the outer 2 m apron of its ground to meet these heights.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from site_frame import ORIGIN_WORLD, SITE  # noqa: E402
from tp_geom import P  # noqa: E402

GROUND = {'TERRAIN_LOW_DENSITY', 'SIDEWALK_NETWORK', 'ROAD_MAJOR', 'ROAD_SECONDARY', 'ROAD_ACCESS', 'PHASE03C_PLAZA',
          'PHASE03C_SERVICE_AREA', 'PHASE03C_LANDSCAPE', 'BUILDING_PADS', 'WATERFRONT_PROMENADE'}
dg = bpy.context.evaluated_depsgraph_get()
scn = bpy.context.scene
for ob in scn.objects:
    if ob.type == 'MESH' and ob.name not in GROUND:
        ob.hide_viewport = True
dg.update()


def ground_z(x, y):
    o = Vector((x, y, 60.0))
    for _ in range(8):
        hit, loc, _n, _i, ob, _m = scn.ray_cast(dg, o, Vector((0, 0, -1)))
        if not hit:
            return None
        if ob.name in GROUND:
            return loc.z
        o = loc - Vector((0, 0, 1e-3))
    return None


u0, u1, v0, v1 = SITE
pts = []
step = 2.0
edges = [((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))]
for (a, b) in edges:
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    n = max(1, round(L / step))
    for k in range(n):
        f = k / n
        u, v = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
        x, y, _ = P(u, v)
        z = ground_z(x + ORIGIN_WORLD[0], y + ORIGIN_WORLD[1])
        pts.append({'u': round(u, 2), 'v': round(v, 2), 'dz': None if z is None else round(z - ORIGIN_WORLD[2], 3)})
grid = []
for u in range(int(u0), int(u1) + 1, 10):
    for v in range(int(v0), int(v1) + 1, 10):
        x, y, _ = P(u, v)
        z = ground_z(x + ORIGIN_WORLD[0], y + ORIGIN_WORLD[1])
        grid.append({'u': u, 'v': v, 'dz': None if z is None else round(z - ORIGIN_WORLD[2], 3)})
vals = [p['dz'] for p in pts if p['dz'] is not None]
out = {'source': os.path.basename(bpy.data.filepath), 'origin_world': ORIGIN_WORLD, 'site_uv': SITE, 'step_m': step,
       'edge_dz_min': min(vals), 'edge_dz_max': max(vals), 'edge': pts, 'interior_grid_10m': grid}
with open(os.path.join(HERE, 'masterplan_edge_heights.json'), 'w', encoding='utf-8') as f:
    json.dump(out, f, indent=1)
print('EDGE dz range', min(vals), max(vals), 'samples', len(pts), 'missing', sum(p['dz'] is None for p in pts))
