"""Round 7: footprint check, model against the OpenStreetMap outline, per building (1 m raster).

Blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup -P asset/models/odaiba2027/reffoot.py -- <outlines.json> <name>=<object>[+<object>] ...
Model footprint: every face of the objects between z 0.5 and 60 m projected to plan (walls, roofs, overhangs). OSM: the
named outlines of outlines.json joined as one ring (pieces of a multipolygon in any order). Prints area, IoU, and the
extent along / across the building frame (angle from the outline's long side) for both.
"""
import json
import math
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
OL = json.load(open(argv[0], encoding='utf-8-sig'))


def ring(name):
    segs = [list(map(tuple, o['pts'])) for o in OL if o['name'] == name]
    if len(segs) == 1:
        return segs[0]
    r = segs.pop(0)
    while segs:
        end = r[-1]
        best = min(range(len(segs)), key=lambda i: min(math.dist(end, segs[i][0]), math.dist(end, segs[i][-1])))
        s = segs.pop(best)
        if math.dist(end, s[-1]) < math.dist(end, s[0]):
            s = s[::-1]
        r += s[1:]
    return r


def raster_poly(poly, X, Y):
    inside = np.zeros(X.shape, bool)
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        cond = ((y1 > Y) != (y2 > Y)) & (X < (x2 - x1) * (Y - y1) / ((y2 - y1) or 1e-9) + x1)
        inside ^= cond
    return inside


for spec in argv[1:]:
    name, objs = spec.split('=')
    poly = ring(name)
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    obs = [bpy.data.objects[n] for n in objs.split('+')]
    tris = []
    for o in obs:
        mw = o.matrix_world
        co = [mw @ v.co for v in o.data.vertices]
        for p in o.data.polygons:
            vs = [co[i] for i in p.vertices]
            if all(.5 <= v.z <= 60 for v in vs) or (max(v.z for v in vs) > .5 and min(v.z for v in vs) < 60):
                for k in range(1, len(vs) - 1):
                    tris.append(((vs[0].x, vs[0].y), (vs[k].x, vs[k].y), (vs[k + 1].x, vs[k + 1].y)))
    allx = xs + [t[i][0] for t in tris for i in range(3)]
    ally = ys + [t[i][1] for t in tris for i in range(3)]
    x0, x1, y0, y1 = min(allx) - 2, max(allx) + 2, min(ally) - 2, max(ally) + 2
    X, Y = np.meshgrid(np.arange(x0, x1, 1.0) + .5, np.arange(y0, y1, 1.0) + .5)
    osm = raster_poly(poly, X, Y)
    mod = np.zeros(X.shape, bool)
    for (ax, ay), (bx, by), (cx, cy) in tris:
        tx0, tx1 = int(max(0, min(ax, bx, cx) - x0)), int(min(X.shape[1] - 1, max(ax, bx, cx) - x0 + 1))
        ty0, ty1 = int(max(0, min(ay, by, cy) - y0)), int(min(X.shape[0] - 1, max(ay, by, cy) - y0 + 1))
        if tx1 < tx0 or ty1 < ty0:
            continue
        sx, sy = X[ty0:ty1 + 1, tx0:tx1 + 1], Y[ty0:ty1 + 1, tx0:tx1 + 1]
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9:
            continue
        l1 = ((by - cy) * (sx - cx) + (cx - bx) * (sy - cy)) / d
        l2 = ((cy - ay) * (sx - cx) + (ax - cx) * (sy - cy)) / d
        mod[ty0:ty1 + 1, tx0:tx1 + 1] |= (l1 >= 0) & (l2 >= 0) & (1 - l1 - l2 >= 0)
    # frame: the outline's longest edge
    L = [(math.dist(poly[i], poly[(i + 1) % len(poly)]), i) for i in range(len(poly))]
    _, i = max(L)
    a = math.atan2(poly[(i + 1) % len(poly)][1] - poly[i][1], poly[(i + 1) % len(poly)][0] - poly[i][0])
    U, V = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))

    def ext(m):
        u = X[m] * U[0] + Y[m] * U[1]
        v = X[m] * V[0] + Y[m] * V[1]
        return (round(float(u.max() - u.min()), 1), round(float(v.max() - v.min()), 1), round(float(u.mean()), 1), round(float(v.mean()), 1))
    inter, uni = (osm & mod).sum(), (osm | mod).sum()
    print(f'FOOT {name}: osm {osm.sum()} m2, model {mod.sum()} m2, IoU {inter / uni:.2f}, frame {math.degrees(a) % 180:.1f} deg, '
          f'extent u x v (centre u, v): osm {ext(osm)}  model {ext(mod)}', flush=True)
