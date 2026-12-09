"""Fuji outdoor escalator: intersections, walking clearances and the long section (round 3).

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/fuji_escalator_check.py -- --out=<file.json>

Writes JSON: triangle intersections of FUJI27_escalator with every other mesh (where, above / below the ground), the
clear envelopes (upper run-off, walk to the bay door, lower run-off, the riders' space over the steps) tested against all
meshes, the headroom over the nosing line along the climb, and the section of every mesh cut on the escalator centre line
(Y -1.075) between X 44 and 150 for the drawing.
"""
import json
import math
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = next(a.split('=', 1)[1] for a in argv if a.startswith('--out='))
ESC_Y = -1.075
X_RANGE = (44.0, 150.0)


def world_bvh(o):
    me = o.data
    mw = o.matrix_world
    vs = [mw @ v.co for v in me.vertices]
    return BVHTree.FromPolygons(vs, [list(p.vertices) for p in me.polygons]), vs


def box_bvh(x0, x1, y0, y1, z0, z1):
    vs = [Vector((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return BVHTree.FromPolygons(vs, fs)


meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.visible_get() is not False]
near = []
for o in meshes:
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    if max(v.x for v in bb) < 40 or min(v.x for v in bb) > 170 or max(v.y for v in bb) < -15 or min(v.y for v in bb) > 10:
        continue
    near.append(o)
trees = {o.name: world_bvh(o) for o in near}
esc = bpy.data.objects.get('FUJI27_escalator')
res = {'objects_near': [o.name for o in near]}

# 1. intersections of the escalator with everything else
inter = {}
if esc:
    et, ev = trees[esc.name]
    ep = esc.data.polygons
    for o in near:
        if o is esc:
            continue
        pairs = et.overlap(trees[o.name][0])
        if not pairs:
            continue
        pts = [ep[i].center for i, _ in pairs]
        pts = [esc.matrix_world @ p for p in pts]
        above = [p for p in pts if p.z > 0.1]
        inter[o.name] = dict(pairs=len(pairs), above_ground=len(above),
                             x=(round(min(p.x for p in pts), 1), round(max(p.x for p in pts), 1)),
                             z=(round(min(p.z for p in pts), 2), round(max(p.z for p in pts), 2)),
                             x_above=(round(min(p.x for p in above), 1), round(max(p.x for p in above), 1)) if above else None,
                             z_above=(round(min(p.z for p in above), 2), round(max(p.z for p in above), 2)) if above else None,
                             samples=[(round(p.x, 1), round(p.z, 2)) for p in above[:: max(1, len(above) // 40)]])
res['intersections'] = inter

# 2. clear envelopes (round-3 layout); every mesh tested, the walking surfaces stay 3 cm below the envelopes
import os  # noqa: E402
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), 'odaiba2027-kit')]
import fuji27 as F  # noqa: E402
env = {
    'upper_runoff_2.5m': (F.X_TOP - 2.5, F.X_TOP, ESC_Y - .5, ESC_Y + .5, F.Z_TER + .03, F.Z_TER + 2.3),
    'walk_west_leg': (F.DOOR_X - 1.75, F.X_TOP - 2.5, ESC_Y - 1.55, ESC_Y + 1.55, F.Z_TER + .03, F.Z_TER + 2.3),
    'walk_south_leg': (F.DOOR_X - 1.75, F.DOOR_X + 1.75, F.TER_YS + .1, ESC_Y - 1.55, F.Z_TER + .03, F.Z_TER + 2.3),
    'lower_runoff_4m': (F.X_BOT + .75, F.X_BOT + 4.75, ESC_Y - .8, ESC_Y + .8, F.Z_LOW + .03, F.Z_LOW + 2.3),
    'lower_landing': (F.X_BOT, F.X_BOT + .75, ESC_Y - .5, ESC_Y + .5, F.Z_LOW + .03, F.Z_LOW + 2.3),
}
clear = {}
for k, bx in env.items():
    t = box_bvh(*bx)
    hits = {o.name: len(t.overlap(trees[o.name][0])) for o in near}
    clear[k] = dict(box=[round(v, 2) for v in bx], intruders={n: c for n, c in hits.items() if c})
res['envelopes'] = clear

# 3. riders' space over the steps and headroom above the nosing line (vertical / perpendicular to the 30 deg slope)
head = []
dg = bpy.context.evaluated_depsgraph_get()
scn = bpy.context.scene
x = F.X_BOT - .3
while x > F.X_TOP + .3:
    z = F.esc_line(x)
    best = None
    for dy in (-.45, 0.0, .45):
        o = Vector((x, ESC_Y + dy, z + .3))          # above the treads (they stand up to one riser over the line)
        ok, loc, nrm, idx, ob, _ = scn.ray_cast(dg, o, Vector((0, 0, 1)), distance=40.0)
        if ok:
            d = loc.z - z
            if best is None or d < best[0]:
                best = (d, ob.name)
    head.append((round(x, 2), round(z, 3), round(best[0], 2) if best else None, best[1] if best else None))
    x -= .25
inc = [h for h in head if F.X_IT < h[0] < F.X_IB and h[2] is not None]
mn = min(inc, key=lambda h: h[2]) if inc else None
under = [h for h in head if F.X_TOP < h[0] < F.TER_X1 and h[3] and h[3].startswith('FUJI27_podium')]
res['headroom'] = dict(min_vertical=mn[2] if mn else None, min_perpendicular=round(mn[2] * math.cos(math.radians(30)), 2) if mn else None,
                       at_x=mn[0] if mn else None, by=mn[3] if mn else None,
                       under_slab_min_vertical=min((h[2] for h in under), default=None),
                       under_slab_x=[h[0] for h in under][:1] + [h[0] for h in under][-1:], samples=head[::4])
# riders' envelope: a 1.0 x 2.1 m prism over the step line, tested against everything but the escalator's own steps
rid = {}
for o in near:
    if o is esc:
        continue
    n = 0
    t = trees[o.name][0]
    x = F.X_IB
    while x > F.X_IT:
        z = F.esc_line(x)
        bt = box_bvh(x - .2, x + .2, ESC_Y - .5, ESC_Y + .5, z + .05, z + 2.1)
        n += len(bt.overlap(t))
        x -= .4
    if n:
        rid[o.name] = n
res['riders_envelope_intruders'] = rid

# 4. the long section on the centre line
sec = {}
for o in near:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
    r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, ESC_Y, 0), plane_no=(0, 1, 0))
    segs = []
    for e in [g for g in r['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]:
        a, b = e.verts[0].co, e.verts[1].co
        if max(a.x, b.x) >= X_RANGE[0] and min(a.x, b.x) <= X_RANGE[1] and max(a.z, b.z) > -3 and min(a.z, b.z) < 45:
            segs.append((round(a.x, 3), round(a.z, 3), round(b.x, 3), round(b.z, 3)))
    bm.free()
    if segs:
        sec[o.name] = segs
res['section'] = sec
json.dump(res, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('ESC CHECK', OUT, json.dumps({k: res[k] for k in ('intersections', 'envelopes', 'riders_envelope_intruders')}, ensure_ascii=False)[:4000])
print('ESC HEAD', {k: v for k, v in res['headroom'].items() if k != 'samples'})
