"""Pass 6 (2026-12-13): hidden vehicle test of the 2027 road network (odaiba2027_roadnet.json) in the built city.

No vehicle is added to the scene: two invisible envelopes are swept along every lane of the same network the road
mesh was made from (city_roadnet.py):
    car    4.8 x 1.9 x 1.7 m   on every car lane
    large 12.0 x 2.5 x 3.8 m   on lanes whose class allows large vehicles (LARGE_OK in city_roadnet)
Samples every 0.5 m (0.25 m where the heading turns more than 3 deg per 0.5 m). At each sample:
    on-road   rays down at the four body corners and the centre: the first surface under each must be carriageway
              (z27_road / z27_asphalt / z27_paint / lane marks) within 0.3 m of the lane. Lawn -> grass, paving ->
              sidewalk, a step > 0.3 m -> kerb, nothing -> fall (off the deck / sea)
    overhead  rays up from 0.35 m to the body height + 0.1 m at the corners and the centre (bridges, lids, signs)
    body      rays from each corner to the same corner of the next sample, at 0.4 m and at body height - 0.2 m, and
              across the front edge (buildings, piers, guardrails, walls, parapets)
    props     trees (trunk + crown), poles, benches, parked cars of the instanced props, as boxes / cylinders
Network: dead ends (model edge / real cul-de-sac / abnormal), strongly connected components, links that jump in
plan (> 3 m) or level (> 1 m), reverse links, duplicate lanes, unlinked crossings of lanes at the same level and
lanes crossing with too little headroom, and A* routes between the landmarks.

Run: blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup --python-exit-code 1
         -P asset/models/odaiba2027/city_drive_check.py
Writes drive_report.json next to this file (summary + failure points for the viewer). Exit 1 if a hard check fails:
an abnormal dead end, a level/plan jump, a reverse link, a duplicate lane, an unlinked same-level crossing, or a car
envelope failure on a lane the network marks drivable.
"""
import collections
import heapq
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
NET = os.path.join(HERE, 'odaiba2027_roadnet.json')
OUT = os.path.join(HERE, 'drive_report.json')
VEH = dict(car=(4.8, 1.9, 1.7), large=(12.0, 2.5, 3.8))
# second, physical on-road test: the wheels' contact points (wheelbase, track) must stand on the carriageway; the body
# may overhang a kerb top (the body sweep at 0.4 m / H - 0.2 m still catches walls, posts and raised islands)
WHEELS = dict(car=(2.85, 1.62), large=(6.5, 2.05))
DRIVE = ('z27_road', 'z27_asphalt', 'z27_paint', 'z27_mark', 'z27_tunnel')
EXT = (-750, 907, -1337, 535)
TREES = ('broadleaf', 'cherry', 'columnar', 'compact', 'grove', 'round', 'waterfront')
POLES = ('lamp', 'signal', 'sign', 'pole', 'mirror', 'psign', 'speed', 'ped_signal', 'bus_pole')
FLAT = ('grass', 'groundcover', 'flowerbed', 'road', 'deck')     # lying on the ground: on-road ray covers them
t0 = time.time()


def log(*a):
    print('DRIVE %6.1fs' % (time.time() - t0), *a, flush=True)


net = json.load(open(NET, encoding='utf-8'))
lanes = {ln['id']: ln for ln in net['lanes']}
roads = {r['id']: r for r in net['roads']}
nodes = {n['id']: n for n in net['nodes']}


def resample(pts):
    """0.5 m spacing, 0.25 m on curves; returns [(p Vector3, heading Vector2)]."""
    P = [Vector(p) for p in pts]
    out = []
    for a, b in zip(P, P[1:]):
        e = b - a
        L = e.xy.length
        if L < 1e-4:
            continue
        n = max(1, int(math.ceil(L / .5)))
        for i in range(n):
            out.append(a + e * (i / n))
    if P:
        out.append(P[-1])
    res = []
    for i, p in enumerate(out):
        q0, q1 = out[max(0, i - 1)], out[min(len(out) - 1, i + 1)]
        h = (q1 - q0).xy
        res.append((p, h.normalized() if h.length > 1e-6 else Vector((1, 0))))
    fine = []
    for i, (p, h) in enumerate(res):
        fine.append((p, h))
        if i + 1 < len(res):
            p2, h2 = res[i + 1]
            if abs(h.angle_signed(h2, 0)) > math.radians(3):
                m = (h + h2)
                fine.append(((p + p2) / 2, m.normalized() if m.length > 1e-6 else h))
    return fine


# ------------------------------------------------------------------ obstacle geometry near the lanes
lane_samples = {lid: resample(ln['pts']) for lid, ln in lanes.items() if len(ln['pts']) >= 2}
cells = set()
zmax = -1e9
for s in lane_samples.values():
    for p, _h in s:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                cells.add((int(p.x // 10) + dx, int(p.y // 10) + dy))
        zmax = max(zmax, p.z)
SKIP = ('PREVIEW', 'REF', 'CLASH', 'PROXY27', 'BACK27', 'CAM')
V, T, meta, mats = [], [], [], []
mat_ix = {}
for o in bpy.context.scene.objects:
    if o.type != 'MESH' or o.name.startswith(SKIP) or o.hide_render:
        continue
    me = o.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    if not nt:
        continue
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    M = np.array(o.matrix_world, np.float64)
    co = (co @ M[:3, :3].T + M[:3, 3]).astype(np.float64)
    tri = np.empty(nt * 3, np.int64)
    me.loop_triangles.foreach_get('vertices', tri)
    tri = tri.reshape(-1, 3)
    mi = np.empty(nt, np.int64)
    me.loop_triangles.foreach_get('material_index', mi)
    tz = co[tri][:, :, 2]
    cx = co[tri][:, :, 0].mean(1)
    cy = co[tri][:, :, 1].mean(1)
    keep = tz.min(1) < zmax + 6.0
    keep &= np.array([(int(x // 10), int(y // 10)) in cells for x, y in zip(cx, cy)], bool) if keep.any() else keep
    if not keep.any():
        continue
    tri = tri[keep]
    mi = mi[keep]
    used, inv = np.unique(tri, return_inverse=True)
    base = len(V)
    V.extend(map(tuple, co[used]))
    T.extend(map(tuple, (inv.reshape(-1, 3) + base)))
    names = [m.name if m else '' for m in me.materials] or ['']
    for k in mi:
        nm = names[k] if k < len(names) else ''
        if nm not in mat_ix:
            mat_ix[nm] = len(mats)
            mats.append(nm)
        meta.append((o.name, mat_ix[nm]))
log('obstacle triangles', len(T), 'vertices', len(V))
BVH = BVHTree.FromPolygons(V, T, all_triangles=True)
del V, T


def drivable(mname):
    return mname.startswith(DRIVE) or 'asphalt' in mname or mname.startswith('z27_road')


def surface_kind(mname):
    m = mname.lower()
    if 'lawn' in m or 'grass' in m or 'turf' in m:
        return 'grass'
    if 'pave' in m or 'granite' in m or 'tile' in m or 'deck' in m or 'wood' in m:
        return 'sidewalk'
    return 'off_road'


# instanced props: boxes / cylinders
props = []
PB = {}
for o in bpy.context.scene.objects:
    if o.type != 'EMPTY' or not o.instance_collection:
        continue
    cn = o.instance_collection.name.replace('CITY27_PROXY_', '')
    if cn.endswith(('_lod1', '_lod2')) or cn in FLAT:
        continue
    if cn not in PB:
        src = [m for m in o.instance_collection.objects if m.type == 'MESH']
        if not src:
            continue
        bb = [Vector(c) for m in src for c in m.bound_box]
        PB[cn] = (Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb))),
                  Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb))))
    lo, hi = PB[cn]
    M = o.matrix_world
    cs = [M @ Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    x0, x1 = min(c.x for c in cs), max(c.x for c in cs)
    y0, y1 = min(c.y for c in cs), max(c.y for c in cs)
    z0, z1 = min(c.z for c in cs), max(c.z for c in cs)
    loc = M.translation
    if cn.startswith(TREES):
        H = z1 - z0
        props.append(dict(k='tree trunk', c=(loc.x, loc.y), r=.25, z=(z0, z0 + .3 * H), name=o.name))
        props.append(dict(k='tree crown', c=(loc.x, loc.y), r=.85 * max(x1 - x0, y1 - y0) / 2, z=(z0 + .3 * H, z1), name=o.name))
    elif any(t in cn for t in POLES) or o.name.startswith('LAMP27'):
        props.append(dict(k='pole', c=(loc.x, loc.y), r=.15, z=(z0, min(z1, z0 + 4.5)), name=o.name))
    else:
        props.append(dict(k=cn, box=(x0, x1, y0, y1), z=(z0, z1), name=o.name))
grid = {}
for i, pr in enumerate(props):
    if 'box' in pr:
        x0, x1, y0, y1 = pr['box']
    else:
        x0, x1, y0, y1 = pr['c'][0] - pr['r'], pr['c'][0] + pr['r'], pr['c'][1] - pr['r'], pr['c'][1] + pr['r']
    for gx in range(int(x0 // 8), int(x1 // 8) + 1):
        for gy in range(int(y0 // 8), int(y1 // 8) + 1):
            grid.setdefault((gx, gy), []).append(i)
log('props', len(props))


def prop_hit(p, h, L, W, H):
    """Body box (centre p, heading h) against the props near it."""
    n = Vector((-h.y, h.x))
    hl, hw = L / 2, W / 2
    for gx in range(int((p.x - 8) // 8), int((p.x + 8) // 8) + 1):
        for gy in range(int((p.y - 8) // 8), int((p.y + 8) // 8) + 1):
            for i in grid.get((gx, gy), ()):
                pr = props[i]
                if pr['z'][1] < p.z + .15 or pr['z'][0] > p.z + H:
                    continue
                if 'box' in pr:
                    x0, x1, y0, y1 = pr['box']
                    q = Vector(((x0 + x1) / 2, (y0 + y1) / 2))
                    ex, ey = (x1 - x0) / 2, (y1 - y0) / 2
                    d = q - p.xy
                    # SAT: body axes and world axes
                    ok = False
                    for ax in (h, n, Vector((1, 0)), Vector((0, 1))):
                        rb = hl * abs(h.dot(ax)) + hw * abs(n.dot(ax))
                        rp = ex * abs(ax.x) + ey * abs(ax.y)
                        if abs(d.dot(ax)) > rb + rp:
                            ok = True
                            break
                    if not ok:
                        return pr
                else:
                    d = Vector(pr['c']) - p.xy
                    lx = max(-hl, min(hl, d.dot(h)))
                    ly = max(-hw, min(hw, d.dot(n)))
                    if (d - h * lx - n * ly).length < pr['r']:
                        return pr
    return None


def test(lid, kind, wheel=False):
    L, W, H = VEH[kind]
    WB, TR = WHEELS[kind]
    smp = lane_samples[lid]
    fails = []
    prev = None
    for p, h in smp:
        n = Vector((-h.y, h.x))
        corners = [p.xy + h * (sx * L / 2) + n * (sy * W / 2) for sx in (1, -1) for sy in (1, -1)]
        foot = [p.xy + h * (sx * WB / 2) + n * (sy * TR / 2) for sx in (1, -1) for sy in (1, -1)] if wheel else corners
        bad = None
        # on road (body corners, or the wheels in the second test, + centre)
        for c in foot + [p.xy]:
            hit = BVH.ray_cast(Vector((c.x, c.y, p.z + 1.2)), Vector((0, 0, -1)), 2.6)
            if hit[0] is None:
                bad = ('fall', None)
                break
            obj, mi = meta[hit[2]]
            mn = mats[mi]
            dz = hit[0].z - p.z
            if dz > .3:
                bad = ('kerb', obj + '|' + mn)
                break
            if not drivable(mn) and abs(dz) <= .06 and mn.startswith(('d27_concrete', 'd27_steel', 'tp27_tactile')):
                continue                       # flush gutter band, grating, manhole: part of the carriageway
            if not drivable(mn) and dz > -.3:
                bad = (surface_kind(mn), obj + '|' + mn)
                break
            if dz < -.3:
                bad = ('fall', obj)
                break
        if bad is None:
            for c in corners + [p.xy]:
                # from the road under that corner (on a 6 % ramp a 12 m vehicle's uphill corner is 0.36 m above the
                # lane point: a ray from p.z + 0.35 started under the road and hit its underside)
                g = BVH.ray_cast(Vector((c.x, c.y, p.z + 1.2)), Vector((0, 0, -1)), 2.6)[0]
                zc = max(p.z, g.z) if g is not None else p.z
                hit = BVH.ray_cast(Vector((c.x, c.y, zc + .35)), Vector((0, 0, 1)), H - .25)
                if hit[0] is not None:
                    bad = ('overhead', meta[hit[2]][0])
                    break
        if bad is None and prev is not None:
            pc, pp = prev
            for zz in (.4, H - .2):
                for a, b in zip(pc, corners):
                    e = Vector((b.x - a.x, b.y - a.y, p.z - pp.z))
                    if e.length < 1e-4:
                        continue
                    hit = BVH.ray_cast(Vector((a.x, a.y, pp.z + zz)), e.normalized(), e.length)
                    if hit[0] is not None:
                        bad = ('body', meta[hit[2]][0])
                        break
                if bad:
                    break
                a, b = corners[0], corners[1]
                e = Vector((b.x - a.x, b.y - a.y, 0))
                hit = BVH.ray_cast(Vector((a.x, a.y, p.z + zz)), e.normalized(), e.length)
                if hit[0] is not None:
                    bad = ('body', meta[hit[2]][0])
                    break
        if bad is None:
            pr = prop_hit(p, h, L, W, H)
            if pr:
                bad = ('tree' if pr['k'].startswith('tree') else 'prop', pr['name'])
        if bad:
            fails.append((bad[0], bad[1], (round(p.x, 1), round(p.y, 1), round(p.z, 2))))
        prev = (corners, p)
    return fails, len(smp)


# ------------------------------------------------------------------ envelope sweep
res = {}
res_w = {}
nsamp = {'car': 0, 'large': 0}
for kind in ('car', 'large'):
    for lid, ln in lanes.items():
        if lid not in lane_samples:
            continue
        if kind == 'large' and not ln.get('large'):
            continue
        f, n = test(lid, kind)
        nsamp[kind] += n
        res[(kind, lid)] = f
        res_w[(kind, lid)] = test(lid, kind, wheel=True)[0]
    log('sweep', kind, 'samples', nsamp[kind])


def lane_len(ln):
    return sum((Vector(a) - Vector(b)).length for a, b in zip(ln['pts'], ln['pts'][1:]))


# ------------------------------------------------------------------ network checks
inside = lambda x, y, m=25: EXT[0] + m < x < EXT[1] - m and EXT[2] + m < y < EXT[3] - m   # noqa: E731
lane_node = {}
for ln in net['lanes']:
    if ln.get('connector'):
        continue
    r = roads.get(ln['road'])
    if not r:
        continue
    a, b = r['nodes'] if ln['dir'] == 1 else r['nodes'][::-1]
    lane_node[ln['id']] = (a, b)
removed = {j['node'] for j in net.get('removed_junctions', [])}
dead = {'model_edge': [], 'cul_de_sac': [], 'abnormal': []}
for lid, ln in lanes.items():
    if ln['next'] or ln.get('connector'):
        continue
    a, b = lane_node.get(lid, (None, None))
    nd = nodes.get(b)
    p = ln['pts'][-1]
    if nd is None:
        dead['abnormal'].append(dict(lane=lid, at=p[:2], why='no node'))
    elif not inside(p[0], p[1]) or (len(nd['roads']) == 1 and nd['degree'] >= 2):
        dead['model_edge'].append(dict(lane=lid, at=p[:2]))
    elif nd.get('turnaround'):
        dead['cul_de_sac'].append(dict(lane=lid, at=p[:2]))
    else:
        dead['abnormal'].append(dict(lane=lid, at=p[:2], node=b, roads=nd['roads'], removed_junction=b in removed))
starts = {}
for lid, ln in lanes.items():
    for m in ln['next']:
        starts.setdefault(m, []).append(lid)
sources = [lid for lid, ln in lanes.items() if not ln.get('connector') and lid not in starts]
# links: plan / level jumps, reverse links
jumps, reverse = [], []
for lid, ln in lanes.items():
    for m in ln['next']:
        lo = lanes.get(m)
        if lo is None:
            jumps.append(dict(lane=lid, next=m, why='missing lane'))
            continue
        if ln['turn'].get(m) == 'turnaround':
            continue
        a, b = Vector(ln['pts'][-1]), Vector(lo['pts'][0])
        if (a - b).xy.length > 3.0 or abs(a.z - b.z) > 1.0:
            jumps.append(dict(lane=lid, next=m, d_plan=round((a - b).xy.length, 2), dz=round(b.z - a.z, 2)))
        h0 = (Vector(ln['pts'][-1]) - Vector(ln['pts'][max(0, len(ln['pts']) - 3)])).xy
        h1 = (Vector(lo['pts'][min(len(lo['pts']) - 1, 2)]) - Vector(lo['pts'][0])).xy
        if h0.length > .1 and h1.length > .1 and abs(math.degrees(h0.angle_signed(h1, 0))) > 150:
            reverse.append(dict(lane=lid, next=m))
# SCC (iterative Tarjan) with virtual edges: model-edge sinks -> boundary sources (traffic leaves and comes back)
sinks = [d['lane'] for d in dead['model_edge']]
G = {lid: list(ln['next']) for lid, ln in lanes.items()}
VS = '__outside__'
G[VS] = list(sources)
for s in sinks:
    G[s] = G[s] + [VS]
idx, low, onst, st, comp = {}, {}, set(), [], {}
counter = [0]
ncomp = 0
for root in G:
    if root in idx:
        continue
    work = [(root, 0)]
    while work:
        v, i = work.pop()
        if i == 0:
            idx[v] = low[v] = counter[0]
            counter[0] += 1
            st.append(v)
            onst.add(v)
        recurse = False
        nb = G.get(v, [])
        for j in range(i, len(nb)):
            w = nb[j]
            if w not in G:
                continue
            if w not in idx:
                work.append((v, j + 1))
                work.append((w, 0))
                recurse = True
                break
            elif w in onst:
                low[v] = min(low[v], idx[w])
        if recurse:
            continue
        if low[v] == idx[v]:
            while True:
                w = st.pop()
                onst.discard(w)
                comp[w] = ncomp
                if w == v:
                    break
            ncomp += 1
        if work:
            u = work[-1][0]
            low[u] = min(low[u], low[v])
sizes = {}
for lid, c in comp.items():
    if lid in lanes:
        sizes[c] = sizes.get(c, 0) + lane_len(lanes[lid])
main = max(sizes, key=sizes.get)
off_main = [lid for lid in lanes if comp.get(lid) != main]
# duplicates
dups = []
keyed = {}
for lid, ln in lanes.items():
    if ln.get('connector') or len(ln['pts']) < 2:
        continue
    a, b = ln['pts'][0], ln['pts'][-1]
    keyed.setdefault((round(a[0] / 2), round(a[1] / 2), round(b[0] / 2), round(b[1] / 2)), []).append(lid)
for k, ls in keyed.items():
    if len(ls) > 1:
        dups.append(ls)
# crossings between lanes of different roads that are not linked
segs = {}
for lid, ln in lanes.items():
    if ln.get('connector'):
        continue
    for i, (a, b) in enumerate(zip(ln['pts'], ln['pts'][1:])):
        for gx in range(int(min(a[0], b[0]) // 20), int(max(a[0], b[0]) // 20) + 1):
            for gy in range(int(min(a[1], b[1]) // 20), int(max(a[1], b[1]) // 20) + 1):
                segs.setdefault((gx, gy), []).append((lid, a, b))


def xing(a, b, c, d):
    def cr(o, p, q):
        return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])
    d1, d2, d3, d4 = cr(c, d, a), cr(c, d, b), cr(a, b, c), cr(a, b, d)
    if (d1 > 0) != (d2 > 0) and (d3 > 0) != (d4 > 0):
        t = d1 / (d1 - d2)
        u = d3 / (d3 - d4)
        return t, u
    return None


same_level, low_head = [], []
seen = set()
for cell, ss in segs.items():
    for i in range(len(ss)):
        for j in range(i + 1, len(ss)):
            l1, a, b = ss[i]
            l2, c, d = ss[j]
            r1, r2 = lanes[l1]['road'], lanes[l2]['road']
            if r1 == r2:
                continue
            n1, n2 = set(roads[r1]['nodes']), set(roads[r2]['nodes'])
            if n1 & n2:
                continue
            x = xing(a, b, c, d)
            if not x:
                continue
            key = (min(r1, r2), max(r1, r2))
            if key in seen:
                continue
            seen.add(key)
            za = a[2] + (b[2] - a[2]) * x[0]
            zc = c[2] + (d[2] - c[2]) * x[1]
            at = [round(a[0] + (b[0] - a[0]) * x[0], 1), round(a[1] + (b[1] - a[1]) * x[0], 1)]
            dz = abs(za - zc)
            rec = dict(roads=list(key), at=at, dz=round(dz, 2), levels=[roads[r1]['level'], roads[r2]['level']])
            if dz < 1.0:
                same_level.append(rec)
            elif dz < 3.8 + .5 + .8:     # large body + margin + deck depth
                low_head.append(rec)
# A* between landmarks
LM = {}
for name, pat in (('Fuji TV', 'FUJI27_'), ('Hilton', 'Z27_A_hilton'), ('Grand Nikko', 'Z27_A_nikko'), ('AQUA CITY', 'Z27_A_aquacity'),
                  ('DECKS', 'Z27_A_decks'), ('DiverCity', 'Z27_A_divercity'), ('Telecom Center', 'Z27_B_telecom'),
                  ('Daiba station', 'Z27_A_daiba'), ('Tokyo Teleport station', 'Z27_A_teleport')):
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith(pat)]
    if not obs:
        continue
    bb = [o.matrix_world @ Vector(c) for o in obs for c in o.bound_box]
    LM[name] = Vector((sum(v.x for v in bb) / len(bb), sum(v.y for v in bb) / len(bb)))


def near_lane(p, want_start, large=False):
    """Access lane of a landmark: the nearest local-street lane (not motorway / trunk: buildings are reached from the
    street grid), of the main component; for large vehicles one that allows them."""
    best = None
    for lid, ln in lanes.items():
        if ln.get('connector') or comp.get(lid) != main:
            continue
        r = roads.get(ln['road'])
        if r is None or r['highway'] in ('motorway', 'motorway_link', 'trunk', 'trunk_link'):
            continue
        if large and not ln.get('large'):
            continue
        q = Vector(ln['pts'][0 if want_start else -1][:2])
        d = (q - p).length
        if best is None or d < best[0]:
            best = (d, lid)
    return best


def astar(a, b, large=False):
    goal = Vector(lanes[b]['pts'][-1][:2])
    pq = [(0, 0, a)]
    g = {a: 0}
    par = {}
    while pq:
        _f, gc, v = heapq.heappop(pq)
        if v == b:
            path = [v]
            while v in par:
                v = par[v]
                path.append(v)
            return gc, path[::-1]
        if gc > g.get(v, 1e18):
            continue
        for w in lanes[v]['next']:
            if large and not lanes[w].get('large'):
                continue
            c = gc + lane_len(lanes[w]) + .1
            if c < g.get(w, 1e18):
                g[w] = c
                par[w] = v
                heapq.heappush(pq, (c + (Vector(lanes[w]['pts'][-1][:2]) - goal).length, c, w))
    return None, None


routes = []
names = list(LM)
for i, na in enumerate(names):
    for nb in names:
        if na == nb:
            continue
        for large in (False, True):
            sa, sb = near_lane(LM[na], True, large), near_lane(LM[nb], False, large)
            if not sa or not sb:
                continue
            cost, path = astar(sa[1], sb[1], large)
            routes.append(dict(frm=na, to=nb, vehicle='large' if large else 'car', ok=cost is not None,
                               length_m=round(cost) if cost else None, lanes=len(path) if path else 0,
                               start_lane=sa[1], end_lane=sb[1], access_m=[round(sa[0]), round(sb[0])]))
log('routes', sum(r['ok'] for r in routes), '/', len(routes))
# ------------------------------------------------------------------ Yurikamome: curvature and platform edges
# (the car envelope, girder x building, piers on carriageways and footbridges x buildings are city_clash.py's checks,
# clash_report.json; here: the track geometry itself and the platform edge offset along the stations)
rail = {}
try:
    for _p in (HERE, os.path.join(os.path.dirname(HERE), 'odaiba2027-kit'), os.path.join(os.path.dirname(HERE), 'odaiba2027-teleport-station')):
        if _p not in sys.path:
            sys.path.insert(0, _p)
    import city_clash as CC
    import city_detail as CDT
    tracks = CC.tracks_from_masterplan(os.path.dirname(HERE))
    zr = CDT.Z_RAIL
    DG = bpy.context.evaluated_depsgraph_get()
    radii = []
    for ti, pts in enumerate(tracks):
        rs = [CC._radius(pts, i) for i in range(1, len(pts) - 1)]
        rs = [r for r in rs if r < 1e8]
        if rs:
            radii.append(dict(track=ti, min_r_m=round(min(rs), 1), pts=len(pts),
                              under_30m=sum(1 for r in rs if r < 30.0)))
    edges = []
    for ti, pts in enumerate(tracks):
        P = [Vector((p[0], p[1])) for p in pts]
        for a, b in zip(P, P[1:]):
            e = b - a
            L = e.length
            if L < 1e-6:
                continue
            t = e / L
            n = Vector((-t.y, t.x))
            k = 0.0
            while k < L:
                c = a + t * k
                for sd in (1, -1):
                    o3 = Vector((c.x, c.y, zr + .45))
                    h = bpy.context.scene.ray_cast(DG, o3, Vector((n.x * sd, n.y * sd, 0)), distance=3.0)
                    if h[0] and abs(h[2].z) < .3 and h[4].name.startswith(('Z27_A_daiba', 'Z27_B_daiba', 'TP27', 'Z27_A_teleport', 'Z27_B_teleport', 'D27_concrete')):
                        edges.append((ti, round(c.x), round(c.y), round((h[1] - o3).length, 3), h[4].name))
                k += 2.0
    by = {}
    names = {}
    for ti, x, y, d, nm in edges:
        by.setdefault((ti, round(x / 60), round(y / 60)), []).append(d)
        names.setdefault((ti, round(x / 60), round(y / 60)), set()).add(nm)
    plat = []
    for (ti, gx, gy), ds in sorted(by.items()):
        if len(ds) < 8:
            continue
        m = sum(ds) / len(ds)
        sdv = (sum((d - m) ** 2 for d in ds) / len(ds)) ** .5
        if sdv > .25:
            continue      # not a straight platform face (walls, abutments)
        plat.append(dict(track=ti, near=[gx * 60, gy * 60], objects=sorted(names[(ti, gx, gy)]), samples=len(ds), edge_offset_m=round(m, 3), sd_m=round(sdv, 3),
                         min_m=round(min(ds), 3), max_m=round(max(ds), 3)))
    # guided-car clearance between the guide walls: every 1 m, both sides at rail + 0.45 (guide wall, platform edge),
    # 1.6 and 2.8 m (body): where both sides hit, the clear width must hold the 2.47 m car + the curve overhang of a
    # 9 m car on 6 m bogie centres; where one side is open (platform gap, turnout), the one-sided distance must hold
    # the half width less the chord sagitta of that polyline segment (the walls follow the same chords)
    wbad = []
    n_st = 0
    minw = 99.0
    for ti, pts in enumerate(tracks):
        P = [Vector((p[0], p[1])) for p in pts]
        for i, (a, b) in enumerate(zip(P, P[1:])):
            Ls = (b - a).length
            if Ls < 1e-6:
                continue
            t = (b - a) / Ls
            n = Vector((-t.y, t.x))
            R = min(CC._radius(pts, i), CC._radius(pts, i + 1))
            sag = Ls * Ls / (8 * R) if R < 1e8 else 0.0
            over = max(CC.CAR_A ** 2 / (8 * R), (CC.CAR_L ** 2 - CC.CAR_A ** 2) / (8 * R)) if R < 1e8 else 0.0
            need = 2 * CC.CAR_HW + over
            k = 0.5
            while k < Ls:
                c = a + t * k
                n_st += 1
                for dz in (.45, 1.6, 2.8):
                    o3 = Vector((c.x, c.y, zr + dz))
                    d, nm = [], []
                    for sd in (1, -1):
                        h = bpy.context.scene.ray_cast(DG, o3, Vector((n.x * sd, n.y * sd, 0)), distance=3.5)
                        d.append((h[1] - o3).length if h[0] else None)
                        nm.append(h[4].name if h[0] else None)
                    if d[0] is not None and d[1] is not None:
                        minw = min(minw, d[0] + d[1])
                        if d[0] + d[1] < need:
                            wbad.append(dict(track=ti, at=[round(c.x, 1), round(c.y, 1), round(zr + dz, 2)], width_m=round(d[0] + d[1], 2),
                                             need_m=round(need, 2), objs=nm))
                    else:
                        for dd, o in zip(d, nm):
                            if dd is not None and dd < CC.CAR_HW - sag - .05:
                                wbad.append(dict(track=ti, at=[round(c.x, 1), round(c.y, 1), round(zr + dz, 2)], one_side_m=round(dd, 2),
                                                 sag_m=round(sag, 2), objs=[o]))
                k += 1.0
    rail_width = dict(stations=n_st, min_width_m=round(minw, 2), failing_samples=len(wbad), fails=wbad[:200],
                      car_w_m=round(2 * CC.CAR_HW, 3))
    rail = dict(tracks=len(tracks), radii=radii, platform_edges=plat, z_rail=zr, width_test=rail_width,
                track_pts=[[[round(p[0], 2), round(p[1], 2)] for p in pts] for pts in tracks],
                note='edge offset = horizontal distance from the track centre to a straight vertical face at rail + 0.45 m (platform edge), 60 m cells, sd <= 0.25 m')
except Exception as ex:      # reported, not hidden: the rail section then reads 'not verified'
    rail = dict(error=repr(ex), verified=False)
log('rail', json.dumps({k: v for k, v in rail.items() if k not in ('track_pts', 'platform_edges')}, ensure_ascii=False)[:1500])
# ------------------------------------------------------------------ summary
by = {}
pts = []
fail_lanes = {'car': set(), 'large': set()}
for (kind, lid), f in res.items():
    for k, obj, p in f:
        by.setdefault(kind, {}).setdefault(k, 0)
        by[kind][k] += 1
    if f:
        fail_lanes[kind].add(lid)
        seen_c = set()
        for k, obj, p in f:
            c = (k, round(p[0] / 4), round(p[1] / 4))
            if c in seen_c:
                continue
            seen_c.add(c)
            pts.append(dict(v=kind, k=k, lane=lid, obj=obj, at=p))
tot_len = sum(lane_len(ln) for ln in lanes.values())
ok_len = sum(lane_len(ln) for lid, ln in lanes.items() if lid not in fail_lanes['car'] and comp.get(lid) == main)
# length share: every 0.5 m sample of a main-component lane that passes all car checks counts its step
fail_at = {}
for (kind, lid), f in res.items():
    if kind == 'car':
        fail_at[lid] = len(f)
ok_samp = sum(len(lane_samples[lid]) - fail_at.get(lid, 0) for lid in lane_samples if comp.get(lid) == main)
# how badly each lane fails: share of its car samples that fail (a junction corner clipping a kerb is a few %, a lane
# drawn over a footway is most of it), split into road lanes and junction connectors
hist = {'road': collections.Counter(), 'connector': collections.Counter()}
worst = []
for lid, smp in lane_samples.items():
    if not smp:
        continue
    sh = fail_at.get(lid, 0) / len(smp)
    b = '0' if sh == 0 else '<5%' if sh < .05 else '5-25%' if sh < .25 else '25-50%' if sh < .5 else '>50%'
    kind_l = 'connector' if lanes[lid].get('connector') else 'road'
    hist[kind_l][b] += 1
    if sh >= .25 and kind_l == 'road':
        ks = collections.Counter(k for k, _o, _p in res.get(('car', lid), []))
        r = roads.get(lanes[lid]['road'], {})
        worst.append(dict(lane=lid, share=round(sh, 2), samples=len(smp), why=dict(ks.most_common(3)), osm=r.get('osm'),
                          highway=r.get('highway'), lanes_osm=r.get('lanes_osm'), narrow=r.get('narrow')))
worst.sort(key=lambda w: -w['share'] * w['samples'])
lane_fail_hist = {k: dict(v) for k, v in hist.items()}
# the wheel test (same lanes, same body sweep and props; the on-road rays at the wheels instead of the body corners)
wheel = {}
for kind in ('car', 'large'):
    fl = {lid for (k, lid), f in res_w.items() if k == kind and f}
    by_w = collections.Counter(x[0] for (k, _l), f in res_w.items() if k == kind for x in f)
    fa = {lid: len(f) for (k, lid), f in res_w.items() if k == kind}
    ok_w = sum(len(lane_samples[lid]) - fa.get(lid, 0) for lid in lane_samples if comp.get(lid) == main and (kind == 'car' or lanes[lid].get('large')))
    all_w = sum(len(lane_samples[lid]) for lid in lane_samples if kind == 'car' or lanes[lid].get('large'))
    wheel[kind] = dict(fail_lanes=len(fl), fail_samples=dict(by_w), drivable_ratio=round(ok_w / max(1, all_w), 4),
                       clean_lane_ratio=round(sum(lane_len(ln) for lid, ln in lanes.items() if lid not in fl and comp.get(lid) == main
                                                  and (kind == 'car' or ln.get('large'))) /
                                              max(1e-9, sum(lane_len(ln) for ln in lanes.values() if kind == 'car' or ln.get('large'))), 4))
for kind in ('car', 'large'):
    oc = collections.Counter((x[0], (x[1] or '').split('|')[0]) for (k, _l), f in res_w.items() if k == kind for x in f)
    wheel[kind]['top_causes'] = [[a, b, n] for (a, b), n in oc.most_common(15)]
    pts_w = {}
    for (k, lid), f in res_w.items():
        if k == kind and f:
            for x in f:
                pts_w.setdefault((x[0], round(x[2][0] / 20), round(x[2][1] / 20)), [x[2], 0])[1] += 1
    wheel[kind]['hot_cells'] = sorted([[a, v[0], v[1]] for (a, _gx, _gy), v in pts_w.items()], key=lambda r: -r[2])[:25]
log('wheel test', json.dumps(wheel))
# per lane, for the viewer's debug colours: share of failing car samples (wheel test) and the strict share
lane_status = {}
for lid, smp in lane_samples.items():
    if not smp:
        continue
    fw = len(res_w.get(('car', lid), []))
    fs = fail_at.get(lid, 0)
    if fw or fs:
        lane_status[lid] = [round(fw / len(smp), 3), round(fs / len(smp), 3)]
all_samp = sum(len(s) for s in lane_samples.values())
by_level = {}
for r in net['roads']:
    if r['level'] != 'surface':
        by_level.setdefault(r['level'], []).append(dict(id=r['id'], osm=r['osm'], name=r.get('name'), highway=r['highway'],
                                                        length_m=r['length_m'], layer=r.get('layer')))
summary = dict(
    lanes=len(lanes), lane_km=round(tot_len / 1000, 2), samples=nsamp,
    car_fail_lanes=len(fail_lanes['car']), large_lanes=sum(1 for ln in lanes.values() if ln.get('large')),
    large_fail_lanes=len(fail_lanes['large']), fail_samples=by,
    drivable_ratio=round(ok_samp / all_samp, 4), clean_lane_ratio=round(ok_len / tot_len, 4),
    main_component_share=round(sizes[main] / tot_len, 4), components=len(sizes), off_main_lanes=len(off_main),
    dead_ends={k: len(v) for k, v in dead.items()}, link_jumps=len(jumps), reverse_links=len(reverse),
    duplicate_lanes=len(dups), same_level_unlinked_crossings=len(same_level), low_headroom_crossings=len(low_head),
    routes_ok=sum(r['ok'] for r in routes), routes=len(routes),
    by_level={k: dict(roads=len(v), km=round(sum(x['length_m'] for x in v) / 1000, 2)) for k, v in by_level.items()})
hard = dict(abnormal_dead_ends=len(dead['abnormal']), link_jumps=len(jumps), reverse_links=len(reverse),
            duplicate_lanes=len(dups), same_level_unlinked_crossings=len(same_level), car_fail_lanes=len(fail_lanes['car']))
rep = dict(summary=summary, hard=hard, wheel_test=wheel, lane_status=lane_status, rail=rail, lane_fail_hist=lane_fail_hist, worst_lanes=worst[:40], dead_ends=dead, jumps=jumps, reverse=reverse, duplicates=dups, same_level=same_level,
           low_headroom=low_head, off_main=off_main[:400], routes=routes, levels=by_level, fails=pts[:6000],
           envelopes={k: dict(L=v[0], W=v[1], H=v[2]) for k, v in VEH.items()}, step_m=.5)
with open(OUT, 'w', encoding='utf-8') as fh:
    json.dump(rep, fh, ensure_ascii=False, separators=(',', ':'))
log('summary', json.dumps(summary, ensure_ascii=False))
log('hard', hard)
if any(hard.values()):
    log('FAIL')
    sys.exit(1)
log('PASS')
