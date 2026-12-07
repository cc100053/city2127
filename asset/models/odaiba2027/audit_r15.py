"""Round 15: city-wide automatic audit of the built 2027 Odaiba (or of its GLBs re-imported into an empty scene).

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/audit_r15.py -- <out.json> [--glb dir]

A. floating clusters: every mesh is split into islands (shared vertices); two islands 'touch' when a vertex of one
   lies within TOUCH m of a triangle of the other; touching islands form clusters. A cluster is grounded when one of
   its islands touches the terrain (ground / roads / sea / lot ground) or reaches z <= GROUND_Z. Every cluster that is
   not grounded is listed (bbox, objects, materials, the air under its lowest point).
B. walk edges: on walk surfaces (decks, bridges, slabs, boards, paving, tactile, stone of the links / sites, z > 2 m),
   every top-face edge that has no walk surface continuing beyond it, no guard (railing / wall / glass) at 0.5 and
   1.0 m above it, and more than 0.5 m of drop is an open edge; open edges are joined into runs per object.
C. roads under buildings: road faces with any building / site geometry between 0.3 and 4.2 m above them.
"""
import json
import math
import os
import sys
from collections import defaultdict

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

a = sys.argv[sys.argv.index('--') + 1:]
out = a[0]
if '--glb' in a:
    d = a[a.index('--glb') + 1]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(d, n))
TOUCH = 0.12
GROUND_Z = 0.6
TERRAIN = ('_ground', '_roads', 'PREVIEW_sea', 'groundfill', 'Z27_A_ground', 'Z27_B_ground')
SKIP = ('CITY27_PROXY', 'PREVIEW_sea')


def base(n):
    return n.split('.')[0]


objs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not base(o.name).startswith(SKIP)
        and len(o.data.polygons)]
V, P, PO, PI, PM = [], [], [], [], []          # world verts, polys, poly->object idx, poly->island, poly material
isl_obj, isl_vmin, isl_vmax, isl_verts = [], [], [], []
voff = 0
for oi, o in enumerate(objs):
    me = o.data
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float64)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)
    M = np.array(o.matrix_world)
    w = co @ M[:3, :3].T + M[:3, 3]
    # islands by union-find over edges
    par = np.arange(n)

    def find(x):
        r = x
        while par[r] != r:
            r = par[r]
        while par[x] != r:
            par[x], x = r, par[x]
        return r
    ed = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get('vertices', ed)
    ed = ed.reshape(-1, 2)
    # vectorised pointer jumping union
    while True:
        ra, rb = par[ed[:, 0]], par[ed[:, 1]]
        lo = np.minimum(ra, rb)
        changed = False
        for arr in (ra, rb):
            m = lo < par[arr]
            if m.any():
                np.minimum.at(par, arr[m], lo[m])
                changed = True
        # compress
        while True:
            pp = par[par]
            if np.array_equal(pp, par):
                break
            par = pp
        if not changed:
            break
    roots, lab = np.unique(par, return_inverse=True)
    base_isl = len(isl_obj)
    for k in range(len(roots)):
        isl_obj.append(oi)
    vi_by = defaultdict(list)
    for vi, l in enumerate(lab):
        vi_by[l].append(vi)
    for k in range(len(roots)):
        idx = vi_by[k]
        pts = w[idx]
        isl_vmin.append(pts.min(0))
        isl_vmax.append(pts.max(0))
        # sample: bbox-extreme verts + up to 30 others
        sel = set(np.argmin(pts, 0).tolist() + np.argmax(pts, 0).tolist())
        step = max(1, len(idx) // 30)
        sel |= set(range(0, len(idx), step))
        isl_verts.append(pts[sorted(sel)])
    V.extend(map(tuple, w))
    mats = [m.name if m else '' for m in me.materials]
    for p in me.polygons:
        P.append([voff + v for v in p.vertices])
        PO.append(oi)
        PI.append(base_isl + lab[p.vertices[0]])
        PM.append(mats[p.material_index] if p.material_index < len(mats) else '')
    voff += n
print('AUDIT meshes', len(objs), 'islands', len(isl_obj), 'polys', len(P), flush=True)
bvh = BVHTree.FromPolygons(V, P, epsilon=0.0)
PI = np.array(PI)
NI = len(isl_obj)
isl_vmin = np.array(isl_vmin)
isl_vmax = np.array(isl_vmax)
# touch graph
upar = list(range(NI))


def uf(x):
    while upar[x] != x:
        upar[x] = upar[upar[x]]
        x = upar[x]
    return x


grounded = np.zeros(NI, bool)
terrain_obj = {i for i, o in enumerate(objs) if any(t in base(o.name) for t in TERRAIN)}
for i in range(NI):
    if isl_obj[i] in terrain_obj or isl_vmin[i][2] <= GROUND_Z:
        grounded[i] = True
for i in range(NI):
    for c in isl_verts[i]:
        for (_loc, _n, pi, _d) in bvh.find_nearest_range(Vector(c), TOUCH):
            j = int(PI[pi])
            if j != i:
                ri, rj = uf(i), uf(j)
                if ri != rj:
                    upar[ri] = rj
clusters = defaultdict(list)
for i in range(NI):
    clusters[uf(i)].append(i)
floating = []
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
for r, mem in clusters.items():
    if grounded[mem].any():
        continue
    lo = isl_vmin[mem].min(0)
    hi = isl_vmax[mem].max(0)
    # air under the lowest point: ray down from the centre of the lowest island's bottom
    k = mem[int(np.argmin(isl_vmin[mem][:, 2]))]
    c = (isl_vmin[k] + isl_vmax[k]) / 2
    p = Vector((c[0], c[1], isl_vmin[k][2] - .02))
    ok, loc, _n, _i, ob, _m = scn.ray_cast(dg, p, Vector((0, 0, -1)), distance=500)
    obn = sorted({base(objs[isl_obj[i]].name) for i in mem})
    floating.append(dict(objects=obn, islands=len(mem), min=[round(v, 2) for v in lo], max=[round(v, 2) for v in hi],
                         size=round(float(np.linalg.norm(hi - lo)), 2),
                         air_below_m=round((p - loc).length + .02, 2) if ok else None,
                         below=base(ob.name) if ok else None))
floating.sort(key=lambda f: -f['size'])
print('AUDIT floating clusters', len(floating), flush=True)

# ---- B. open walk edges
WALK_OBJ = ('links', 'slabs', 'boards', 'paving', 'tactile', 'stone', 'LINK27', 'decks', 'FUJI27_podium', 'FUJI27_garden',
            'marinepark', 'teleport', 'daiba', 'arena')
WALK_MAT = ('slab', 'board', 'paving', 'tactile', 'stone', 'deck', 'concrete', 'granite', 'tile', 'wood', 'asphalt')
NOTWALK_MAT = ('roof', 'WIN', 'GLASS', 'glass', 'facade', 'paint', 'metal', 'hedge', 'leaf', 'water', 'sign')
edges_open = defaultdict(list)
n_top = 0
for oi, o in enumerate(objs):
    nm = base(o.name)
    if oi in terrain_obj or not any(k in nm for k in WALK_OBJ):
        continue
    me = o.data
    mw = o.matrix_world
    mats = [m.name if m else '' for m in me.materials]
    for p in me.polygons:
        mt = mats[p.material_index] if p.material_index < len(mats) else ''
        if any(k in mt for k in NOTWALK_MAT) or not any(k in mt.lower() for k in WALK_MAT):
            continue
        nw = (mw.to_3x3() @ p.normal).normalized()
        if nw.z < .97 or p.area < 1.0:
            continue
        cw = mw @ p.center
        if cw.z < 2.0:
            continue
        n_top += 1
        vs = [mw @ me.vertices[v].co for v in p.vertices]
        for k in range(len(vs)):
            e0, e1 = vs[k], vs[(k + 1) % len(vs)]
            L = (e1 - e0).length
            if L < .8:
                continue
            m = (e0 + e1) / 2
            t = (e1 - e0).normalized()
            out_ = Vector((t.y, -t.x, 0))
            if (m - cw).dot(out_) < 0:
                out_ = -out_
            # beyond the edge: a walk surface within 0.6 m below / 0.3 above?
            q = m + out_ * .35 + Vector((0, 0, .3))
            ok, loc, _n, _i, ob, _x = scn.ray_cast(dg, q, Vector((0, 0, -1)), distance=60)
            drop = (q.z - loc.z - .3) if ok else 60.0
            if drop <= .5:
                continue
            # guard: from 0.3 m inside, horizontal rays out at 0.5 / 1.0 m
            gd = True
            for hz in (.5, 1.0):
                g0 = m - out_ * .3 + Vector((0, 0, hz))
                ok2, l2, *_ = scn.ray_cast(dg, g0, out_, distance=.9)
                if not ok2:
                    gd = False
            if gd:
                continue
            edges_open[nm].append((round(m.x, 2), round(m.y, 2), round(m.z, 2), round(L, 2), round(drop, 2)))
open_summary = {}
for nm, es in edges_open.items():
    tot = sum(e[3] for e in es)
    big = sorted(es, key=lambda e: -e[4])[:40]
    open_summary[nm] = dict(edges=len(es), length_m=round(tot, 1), worst=big)
print('AUDIT walk tops', n_top, 'objects with open edges', len(open_summary), flush=True)

# ---- C. roads under buildings
road_hits = []
BUILD_SKIP = ('roads', 'ground', 'PREVIEW', 'links', 'transit')
for oi, o in enumerate(objs):
    nm = base(o.name)
    if '_roads' not in nm:
        continue
    me = o.data
    mw = o.matrix_world
    for p in me.polygons:
        if p.area < 4.0:
            continue
        cw = mw @ p.center
        ok, loc, _n, _i, ob, _x = scn.ray_cast(dg, cw + Vector((0, 0, .3)), Vector((0, 0, 1)), distance=3.9)
        if ok and not any(k in base(ob.name) for k in BUILD_SKIP):
            road_hits.append((base(ob.name), round(cw.x, 1), round(cw.y, 1), round(loc.z - cw.z, 2), round(p.area, 1)))
rh = defaultdict(list)
for h in road_hits:
    rh[h[0]].append(h[1:])
road_summary = {k: dict(faces=len(v), area_m2=round(sum(x[3] for x in v), 1), sample=v[:12]) for k, v in rh.items()}
print('AUDIT roads under geometry', {k: v['faces'] for k, v in road_summary.items()}, flush=True)
json.dump(dict(floating=floating, open_walk_edges=open_summary, roads_under=road_summary,
               counts=dict(meshes=len(objs), islands=NI, polys=len(P), floating=len(floating))),
          open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('AUDIT done', out)
