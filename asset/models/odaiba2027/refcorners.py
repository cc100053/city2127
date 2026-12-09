"""Round 7: fixed points for the reference cameras, read off the model (roof outline corners of a building group).

Blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup -P asset/models/odaiba2027/refcorners.py -- <object> [zmin]
Prints, per roof level (upward faces grouped by height, 0.5 m), the outline corners (convex hull, simplified) of the
object's faces at that level, highest level first: the corners a photo shows as roof / parapet corners.
"""
import sys
from collections import defaultdict

import bpy

argv = sys.argv[sys.argv.index('--') + 1:]
o = bpy.data.objects[argv[0]]
zmin = float(argv[1]) if len(argv) > 1 else 5.0
me = o.data
lv = defaultdict(list)
for p in me.polygons:
    if p.normal.z > .95 and p.center.z > zmin and p.area > .5:
        lv[round(p.center.z * 2) / 2].extend(tuple(me.vertices[i].co) for i in p.vertices)


def hull(pts):
    pts = sorted(set((round(x, 2), round(y, 2)) for x, y, _ in pts))
    if len(pts) < 3:
        return pts

    def cr(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    h = lo[:-1] + up[:-1]
    out = []
    for i, p in enumerate(h):                      # drop near-collinear points (< 2 m off the chord)
        a, b = h[i - 1], h[(i + 1) % len(h)]
        L = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** .5 or 1
        if abs(cr(a, p, b)) / L > 2.0:
            out.append(p)
    return out


tot = defaultdict(float)
for p in me.polygons:
    if p.normal.z > .95 and p.center.z > zmin:
        tot[round(p.center.z * 2) / 2] += p.area
for z in sorted(lv, reverse=True):
    if tot[z] < 40:
        continue
    print(f'LEVEL z={z} area={tot[z]:.0f}', hull(lv[z]), flush=True)
