"""Round 15: walkable reach (flood fill) from a seed point, on a cell grid, over the built city or its re-imported GLBs.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/reach_r15.py -- <out_dir> <tag>
    name:x0:x1:y0:y1:s:sx:sy:sz [--glb dir] [--plan plan.png]
Each cell: the walking surface is the highest up-facing face under (z_neighbour + 1.2) and over z_neighbour - 1.0
(a stair tread or a ramp joins, a 3 m drop does not). Moving to a neighbour needs |dz| <= 0.45 and a clear horizontal
ray at 1.0 m between the two cells (walls, glass, railings stop it). Writes <tag>_<name>_reach.json (reached cells, the
objects / materials walked on, the objects that stop the frontier) and, with --plan (an orthographic plan of the same
window and scale from plan_r15.py), <tag>_<name>_reach.png: reached cells tinted by height (blue low .. red high).
"""
import json
import os
import sys
from collections import Counter, deque

import bpy
import numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
out, tag, spec = a[0], a[1], a[2]
opt = {a[i]: (a[i + 1] if i + 1 < len(a) else '') for i in range(3, len(a)) if a[i].startswith('--')}
nm, x0, x1, y0, y1, s, sx, sy, sz = spec.split(':')
x0, x1, y0, y1, s, sx, sy, sz = map(float, (x0, x1, y0, y1, s, sx, sy, sz))
os.makedirs(out, exist_ok=True)
if '--glb' in opt:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(opt['--glb'], n))
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
NX, NY = int(round((x1 - x0) / s)), int(round((y1 - y0) / s))


def base(n):
    return n.split('.')[0]


def surf(i, j, zref):
    x, y = x0 + (i + .5) * s, y1 - (j + .5) * s
    p = Vector((x, y, zref + 1.2))
    reach = 2.2
    for _ in range(5):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, p, Vector((0, 0, -1)), distance=reach)
        if not ok:
            return None
        if nrm.z > .6:
            return loc.z, base(ob.name)
        reach -= (p.z - loc.z) + .01
        p = loc - Vector((0, 0, .01))
        if reach <= 0:
            return None
    return None


Z = np.full((NY, NX), np.nan)
OB = {}
i0, j0 = int((sx - x0) / s), int((y1 - sy) / s)
s0 = surf(i0, j0, sz)
assert s0, 'seed has no surface'
Z[j0, i0] = s0[0]
OB[(i0, j0)] = s0[1]
q = deque([(i0, j0)])
stops = Counter()
walked = Counter()
while q:
    i, j = q.popleft()
    zc = Z[j, i]
    walked[OB[(i, j)]] += 1
    for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ni, nj = i + di, j + dj
        if not (0 <= ni < NX and 0 <= nj < NY) or not np.isnan(Z[nj, ni]):
            continue
        r = surf(ni, nj, zc)
        if r is None or abs(r[0] - zc) > .45:
            continue
        p0 = Vector((x0 + (i + .5) * s, y1 - (j + .5) * s, zc + 1.0))
        p1 = Vector((x0 + (ni + .5) * s, y1 - (nj + .5) * s, r[0] + 1.0))
        dv = p1 - p0
        ok, loc, _n, _i, hob, _m = scn.ray_cast(dg, p0, dv.normalized(), distance=dv.length)
        if ok:
            stops[base(hob.name)] += 1
            continue
        Z[nj, ni] = r[0]
        OB[(ni, nj)] = r[1]
        q.append((ni, nj))
n = int((~np.isnan(Z)).sum())
print('REACH', nm, 'cells', n, 'area m2', round(n * s * s), flush=True)
json.dump(dict(window=[x0, x1, y0, y1, s], seed=[sx, sy, sz], cells=n, area_m2=round(n * s * s),
               walked_on=walked.most_common(40), stopped_by=stops.most_common(40),
               z_range=[float(np.nanmin(Z)), float(np.nanmax(Z))]),
          open(os.path.join(out, f'{tag}_{nm}_reach.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
np.save(os.path.join(out, f'{tag}_{nm}_reachZ.npy'), Z)
if opt.get('--plan'):
    im = bpy.data.images.load(opt['--plan'])
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]      # row 0 = top
    zz = np.kron(np.nan_to_num(Z, nan=-99), np.ones((max(1, h // NY), max(1, w // NX))))[:h, :w]
    m = zz > -98
    t = np.clip((zz - 0.0) / 14.0, 0, 1)
    col = np.stack([t, .25 + 0 * t, 1 - t], -1)
    px[..., :3][m] = px[..., :3][m] * .45 + col[m] * .55
    o = bpy.data.images.new('R', w, h, alpha=True)
    o.pixels[:] = px[::-1].ravel()
    o.filepath_raw = os.path.join(out, f'{tag}_{nm}_reach.png')
    o.file_format = 'PNG'
    o.save()
    print('REACHPNG', o.filepath_raw)
