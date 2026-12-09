"""Round 16: what holds each part up. Every loose part (mesh island) of the city is checked for what it touches and what
is under it, so a part that should stand on something (roof equipment, planters, benches, kiosks, column feet) but
hovers over it is reported as 底部有間隙 (bottom gap), and a part that touches nothing at all as 浮空 (floating).

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/support_r16.py -- <out.json>
    [--glb dir] [--marks out_dir]

Why a new check: audit_r15 counted a part as held when any of ~36 sampled vertices came within 12 cm of another
triangle, so a box lifted 5 - 11 cm off its roof, or one grazing a parapet beside it, passed.

Per island (bbox diagonal 0.15 - 40 m, not terrain / sea / glass-only / text):
  contact   vertices of the island within TOUCH (2 cm) of a triangle of another island (BVH find_nearest_range);
  standing  the island has a flat bottom: down-facing faces at its lowest level cover >= 40 % of its footprint, and it
            is a solid (height >= 0.15 m);
  gap       rays down from the bottom's corners and centre (from 2 mm under it): distance to the first surface below;
  底部有間隙  standing, no bottom vertex in contact (contact point not above the vertex), no bottom ray starting inside
            another solid (its first hit facing down), and every bottom ray finds a surface 0.02 - 1.5 m below: the
            part hovers over what it should sit on. 'side' lists lateral contacts (a part
            hung on a wall is then a candidate cantilever and is listed, not excused);
  浮空       no other geometry within FLOAT_R (15 cm) of any sampled vertex (facade panes / fins a few cm off their
            wall are by design).
Importable: islands(objs), check(objs, scn, dg) for selftest_r16.py.
"""
import json
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TOUCH = .02
FLOAT_R = .15
GAP = (.02, 1.5)
SKIP = ('REF', 'CITY27_PROXY', 'PREVIEW', 'Z27_A_ground', 'Z27_B_ground', 'sea', 'SEA', 'Terrain', 'TERRAIN', 'MP_GROUND')


def _world_mesh(o):
    me = o.data
    n, nf = len(me.vertices), len(me.polygons)
    co = np.empty(n * 3)
    me.vertices.foreach_get('co', co)
    M = np.array(o.matrix_world)
    w = co.reshape(n, 3) @ M[:3, :3].T + M[:3, 3]
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, dtype=np.int64)
    me.loop_triangles.foreach_get('vertices', tri)
    tpoly = np.empty(len(me.loop_triangles), dtype=np.int64)
    me.loop_triangles.foreach_get('polygon_index', tpoly)
    ed = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get('vertices', ed)
    mi = np.empty(nf, dtype=np.int64)
    me.polygons.foreach_get('material_index', mi)
    return w, tri.reshape(-1, 3), tpoly, ed.reshape(-1, 2), mi


def _labels(n, ed):
    lab = np.arange(n)
    if not len(ed):
        return lab
    a, b = ed[:, 0], ed[:, 1]
    while True:
        m = np.minimum(lab[a], lab[b])
        old = lab.copy()
        np.minimum.at(lab, a, m)
        np.minimum.at(lab, b, m)
        while True:
            nl = lab[lab]
            if np.array_equal(nl, lab):
                break
            lab = nl
        if np.array_equal(lab, old):
            return lab


def islands(objs):
    """All islands of the given objects in one table: verts (world), tris, tri->island, island records."""
    V, T, TI, recs = [], [], [], []
    off = 0
    for o in objs:
        if o.type != 'MESH' or not o.data.polygons:
            continue
        w, tri, tpoly, ed, mi = _world_mesh(o)
        lab = _labels(len(w), ed)
        uniq, inv = np.unique(lab, return_inverse=True)
        base = len(recs)
        mats = [s.material.name if s.material else '' for s in o.material_slots]
        tri_isl = inv[tri[:, 0]]
        for k, u in enumerate(uniq):
            recs.append(dict(obj=o.name, idx=k, mats=set()))
        tm = mi[tpoly]
        for k in np.unique(tri_isl):
            for m in np.unique(tm[tri_isl == k]):
                if m < len(mats):
                    recs[base + k]['mats'].add(mats[m])
        for k in range(len(uniq)):
            recs[base + k]['v'] = None
        order = np.argsort(inv, kind='stable')
        cuts = np.searchsorted(inv[order], np.arange(len(uniq) + 1))
        for k in range(len(uniq)):
            recs[base + k]['v'] = off + order[cuts[k]:cuts[k + 1]]
        V.append(w)
        T.append(tri + off)
        TI.append(tri_isl + base)
        off += len(w)
    V = np.concatenate(V) if V else np.zeros((0, 3))
    T = np.concatenate(T) if T else np.zeros((0, 3), dtype=np.int64)
    TI = np.concatenate(TI) if TI else np.zeros(0, dtype=np.int64)
    return V, T, TI, recs


def check(objs, scn, dg, log=print):
    V, T, TI, recs = islands(objs)
    log(f'SUPPORT islands {len(recs)} verts {len(V)} tris {len(T)}')
    bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(t) for t in T], all_triangles=True)
    # per-island triangle lists (for the bottom test)
    tri_by = {}
    order = np.argsort(TI, kind='stable')
    cuts = np.searchsorted(TI[order], np.arange(len(recs) + 1))
    for k in range(len(recs)):
        tri_by[k] = order[cuts[k]:cuts[k + 1]]
    out = []
    for k, r in enumerate(recs):
        if r['obj'].startswith(SKIP):
            continue
        vi = r['v']
        if len(vi) < 3:
            continue
        P = V[vi]
        lo, hi = P.min(0), P.max(0)
        diag = float(np.linalg.norm(hi - lo))
        if not (.15 <= diag <= 40.0):
            continue
        mats = sorted(r['mats'])
        if mats and all(('GLASS' in m.upper() or 'TEXT' in m.upper() or 'SIGN' in m.upper()) for m in mats):
            continue
        h = float(hi[2] - lo[2])
        # bottom: down-facing triangles at the lowest level
        tris = T[tri_by[k]]
        a, b, c = V[tris[:, 0]], V[tris[:, 1]], V[tris[:, 2]]
        nrm = np.cross(b - a, c - a)
        area = np.linalg.norm(nrm, axis=1) / 2
        nz = nrm[:, 2] / np.maximum(1e-12, 2 * area)
        zc = (a[:, 2] + b[:, 2] + c[:, 2]) / 3
        bot = (nz < -.95) & (zc < lo[2] + .02)
        fp = max(1e-6, float((hi[0] - lo[0]) * (hi[1] - lo[1])))
        standing = h >= .15 and float(area[bot].sum()) >= .4 * fp
        # contacts: sample up to 60 vertices, prefer the bottom ones
        bmask = P[:, 2] < lo[2] + .02
        bidx = np.flatnonzero(bmask)
        oidx = np.flatnonzero(~bmask)
        rng = np.random.default_rng(k)
        samp_b = bidx if len(bidx) <= 30 else rng.choice(bidx, 30, replace=False)
        samp_o = oidx if len(oidx) <= 30 else rng.choice(oidx, 30, replace=False)
        bottom_touch = side_touch = False
        side_with = set()
        # points spread over the bottom faces too: a support under the middle of a long duct touches no vertex
        bpts = []
        if bot.any():
            ar = area[bot]
            ns = int(min(150, max(20, ar.sum() * 20)))
            pick = rng.choice(np.flatnonzero(bot), ns, p=ar / ar.sum())
            u, v = rng.random(ns), rng.random(ns)
            flip = u + v > 1
            u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
            bpts = a[pick] + (b[pick] - a[pick]) * u[:, None] + (c[pick] - a[pick]) * v[:, None]
            # and the middle of the bottom: a table top on a central stem touches it there only
            bpts = np.vstack([bpts, [((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2])]])
        for idxs, is_bot in ((samp_b, True), (samp_o, False), (range(len(bpts)), 'face')):
            for i in idxs:
                co = Vector(bpts[i]) if is_bot == 'face' else Vector(P[i])
                for loc, _n, ti, _d in bvh.find_nearest_range(co, TOUCH):
                    if ti is None or TI[ti] == k:
                        continue
                    if is_bot and loc.z <= co.z + .01:
                        bottom_touch = True
                    else:
                        side_touch = True
                        side_with.add(recs[TI[ti]]['obj'])
                if bottom_touch and side_touch:
                    break
        on_ground = lo[2] < -.3 or False
        res = None
        if standing and not bottom_touch:
            # rays down from the bottom corners and centre
            gaps, under, inside = [], set(), False
            for x, y in ((lo[0] + .05, lo[1] + .05), (hi[0] - .05, lo[1] + .05), (lo[0] + .05, hi[1] - .05),
                         (hi[0] - .05, hi[1] - .05), ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2)):
                hit = bvh.ray_cast(Vector((x, y, lo[2] - .002)), Vector((0, 0, -1)), 50.0)
                if hit[0] is None:
                    gaps.append(None)
                    continue
                # the foot is inside a solid (a post set into a stair body, a mast into a plinth), i.e. held: the first
                # surface under it faces down, or the first surface of another part over it faces up (within 1 m)
                inside |= hit[1].z < -.3 and TI[hit[2]] != k
                o_ = Vector((x, y, lo[2] - .002))
                for _ in range(6):
                    up = bvh.ray_cast(o_, Vector((0, 0, 1)), 1.0 - (o_.z - lo[2]))
                    if up[0] is None:
                        break
                    if TI[up[2]] != k:
                        inside |= up[1].z > .3
                        break
                    o_ = up[0] + Vector((0, 0, 1e-4))
                gaps.append(round(float(lo[2] - hit[0].z), 3))
                under.add(recs[TI[hit[2]]]['obj'])
            g = [x for x in gaps if x is not None]
            if not inside and g and len(g) == len(gaps) and GAP[0] <= min(g) and max(g) <= GAP[1]:
                res = dict(kind='底部有間隙', gap_min=min(g), gap_max=max(g), under=sorted(under), side=sorted(side_with)[:6])
        if res is None and not bottom_touch and not side_touch and not on_ground:
            # facade parts (panes, fins, panels) sit a few cm proud of their wall by design: floating means nothing
            # at all within FLOAT_R of any sampled vertex
            near = None
            for co in [Vector(P[i]) for i in np.concatenate([samp_b, samp_o])] + [Vector(p) for p in bpts]:
                for loc, _n, ti, d in bvh.find_nearest_range(co, FLOAT_R):
                    if ti is not None and TI[ti] != k and (near is None or d < near):
                        near = d
            if near is None:
                res = dict(kind='浮空', side=[])
        if res:
            res.update(obj=r['obj'], island=int(r['idx']), mats=mats[:6], bbox=[round(float(x), 2) for x in (*lo, *hi)],
                       height=round(h, 2), standing=bool(standing), n_verts=int(len(vi)))
            out.append(res)
    return out


def main():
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
    objs = [o for o in scn.objects if o.type == 'MESH' and not o.hide_render and not o.name.startswith(('REF', 'CITY27_PROXY', 'PREVIEW'))]
    res = check(objs, scn, dg, log=lambda s: print(s, flush=True))
    gap = [r for r in res if r['kind'] == '底部有間隙']
    flo = [r for r in res if r['kind'] == '浮空']
    json.dump(dict(source=bpy.data.filepath or a[a.index('--glb') + 1], gap=gap, floating=flo), open(out, 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    print('SUPPORT gap', len(gap), 'floating', len(flo), flush=True)
    for r in gap[:80]:
        print('SUPPORT GAP', r['obj'], r['mats'][:3], r['bbox'], 'gap', r['gap_min'], r['gap_max'], 'under', r['under'][:3], 'side', r['side'][:3], flush=True)


if __name__ == '__main__':
    main()
