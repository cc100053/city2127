"""Pass 7 (2026-12-13): the surface car parks beside DiverCity rebuilt from one outline each.

What was wrong (owner screenshot 2, measured on the pass-6 city): three generations of data drew the same lots.
  1. city_env.parking() (environment pass 2) laid stall lines, wheel stops, lamps, a gate and edge hedges on the
     masterplan's PHASE03C_SERVICE_AREA islands, which are not where the lots are (the east lot ran north-west to
     DiverCity's south face, over the park strip of シンボルプロムナード公園);
  2. city_lots.py (pass 6) moved the lot asphalt onto the OSM outlines (amenity=parking) and turned the old islands to
     lawn, but the stall lines had been merged into the Z27_*_roads meshes (z27_paint) and the wheel stops / hedges
     are Empties: 185 wheel stops and the white stall grid stayed on the lawn, and the OSM area the masterplan had
     left as lawn became 98,000 m2 of blank asphalt with the city road texture (1.25 m cloud noise, wheel-path bands);
  3. the triangle notches: the old islands cut on the OSM edges.
GSI orthophoto (~/city2127-evidence/odaiba2027-pass7/refs/gsi_lots.jpg) and OSM agree on the land use: 青海第二臨時駐車場
(way 246628657) and 青海臨時駐車場 (way 149833596) are surface car parks (rows of stalls, buses parked), the strip
between the east lot and DiverCity and the round park between the two lots are シンボルプロムナード公園 (lawn, trees,
paths) -- they stay park.

Rule (one source per lot): the OSM outline P. Everything on the ground inside P is deleted (lot asphalt, lawn, old
stall paint, kerbs, trees, the old lot kit) and ONE surface is built in its place, cut on a grid in the lot's own frame
(u along its longest edge direction): stalls 2.5 x 5.0 m in 16 m double rows (5 | 6 m two-way aisle | 5), one 6 m
spine across the rows (two where the rows are long), a 2.5 m pedestrian path beside the entrance spine out to the far
(park) edge, a kerbed 2.5 m planting strip inside the outline, planted islands every 13th stall and wherever the
outline leaves less than a whole stall (never a cut stall), 2 accessible stalls (3.5 m + 1.5 m transfer zone) by the
path at the entrance. The entrance is the spine end nearest a kerb-side surface lane of the OSM road network
(odaiba2027_roadnet.json): a 6 m driveway out to the carriageway edge (sidewalk / kerb / lawn under it removed, side
kerbs), gates and pay booth (the temporary lots are gated pay parks), P sign, stop line on the exit lane. Stall
lines, back lines, the accessible stall, the path and the stop line are cells of the surface (inlaid); arrows, the
wheelchair symbol, hatching and drain grates are small decals 1 cm over it. Asphalt: z27_lot, a new fine-grain
texture (4 m repeat, no cloud noise). No vehicles (owner rule). Aisles, spines, driveway and stalls go into
odaiba2027_roadnet.json 'parking' (city_lot7_check.py tests them with the hidden vehicle envelope).

run(rep, empties, coll, tex_dir, roadnet_path, osm_path) -> city objects.
"""
import json
import math
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import city_p7lib as L

LOTS7 = {246628657: '青海第二臨時駐車場', 149833596: '青海臨時駐車場'}
BAY_W, BAY_D, AISLE = 2.5, 5.0, 6.0
MOD = 2 * BAY_D + AISLE         # 16 m double row
EDGE = 2.5                      # kerbed planting strip inside the outline
WALK = 2.5                      # pedestrian path beside the entrance spine
LINE = .12                      # stall side line
BACKW = .15                     # stall back line
ACC_W = 3.5                     # accessible stall (+1.5 m transfer zone = two stall slots)
ISLAND_EVERY = 13               # every 13th slot of a row is a planted island
KERB_H = .15
NEAR = 90.0                     # old lot kit / stall paint searched this far round the outline
SRC = 'pass 7 parking'
OLD_SRC = 'environment pass 2 parking'
OLD_KIT = ('PROP27_wheelstop', 'PROP27_gate', 'PROP27_booth', 'PROP27_psign')
COL = dict(lot='#606367', aisle='#505357', kerb='#A4A5A2', line='#E8E6DC', acc='#477DA6', walk='#AC9A7D',
           green='#657C4B', grate='#3D3F41')
ZONES = ('bay', 'aisle', 'spine', 'drive_out', 'walk', 'line', 'acc', 'green', 'kerb', 'stall0', 'stall1')
ZMAT = {'stall0': ('stall', 'white'), 'stall1': ('stall', 'white'), 'bay': ('lot', 'lot'), 'aisle': ('lot', 'aisle'), 'spine': ('lot', 'aisle'), 'drive_out': ('lot', 'aisle'),
        'walk': ('lot', 'walk'), 'line': ('paint', 'line'), 'acc': ('paint', 'acc'), 'green': ('lawn', 'green'),
        'kerb': ('kerb', 'kerb')}


# ------------------------------------------------------------------------------------------------ geometry helpers

def _poly(osm_pts):
    P = [tuple(p) for p in osm_pts]
    if P[0] == P[-1]:
        P = P[:-1]
    out = []
    for p in P:
        if not out or math.dist(p, out[-1]) > .05:
            out.append(p)
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(out, out[1:] + out[:1])) < 0:
        out = out[::-1]
    return out


def _frame(P):
    """Long-side direction: length-weighted histogram of the edge bearings (mod 180, 1 deg, +-2 deg smoothing)."""
    h = np.zeros(180)
    for a, b in zip(P, P[1:] + P[:1]):
        d = (b[0] - a[0], b[1] - a[1])
        ln = math.hypot(*d)
        if ln < 1:
            continue
        k = int(round(math.degrees(math.atan2(d[1], d[0])) % 180.0)) % 180
        for j in range(-2, 3):
            h[(k + j) % 180] += ln * (1.0 - abs(j) * .2)
    th = math.radians(int(np.argmax(h)))
    return Vector((math.cos(th), math.sin(th))), math.degrees(th)


def _np_inside(xs, ys, P):
    ins = np.zeros(xs.shape, bool)
    n = len(P)
    for i in range(n):
        x1, y1 = P[i]
        x2, y2 = P[(i + 1) % n]
        if y1 == y2:
            continue
        cond = (y1 > ys) != (y2 > ys)
        xi = x1 + (ys - y1) * (x2 - x1) / (y2 - y1)
        ins ^= cond & (xs < xi)
    return ins


def _np_dist(xs, ys, P):
    d = np.full(xs.shape, 1e9)
    n = len(P)
    for i in range(n):
        ax, ay = P[i]
        bx, by = P[(i + 1) % n]
        ex, ey = bx - ax, by - ay
        l2 = max(ex * ex + ey * ey, 1e-12)
        t = np.clip(((xs - ax) * ex + (ys - ay) * ey) / l2, 0, 1)
        d = np.minimum(d, np.hypot(ax + ex * t - xs, ay + ey * t - ys))
    return d


class Grid:
    """OK map on a 0.5 m (u, v) grid: inside P, >= margin from its edge, not over a road / under a building; 2D prefix
    sums give an O(1) 'is this rectangle all OK' test."""

    def __init__(self, P, c, U, margin, blocked):
        self.c, self.U = c, U
        self.V = Vector((-U.y, U.x))
        uv = [self.uv(p) for p in P]
        self.h = .5
        self.u0, self.u1 = math.floor(min(p[0] for p in uv)) - 1, math.ceil(max(p[0] for p in uv)) + 1
        self.v0, self.v1 = math.floor(min(p[1] for p in uv)) - 1, math.ceil(max(p[1] for p in uv)) + 1
        us = np.arange(self.u0, self.u1 + 1e-6, self.h)
        vs = np.arange(self.v0, self.v1 + 1e-6, self.h)
        UU, VV = np.meshgrid(us, vs, indexing='ij')
        X = c.x + UU * U.x + VV * self.V.x
        Y = c.y + UU * U.y + VV * self.V.y
        ins = _np_inside(X, Y, P)
        ok = ins & (_np_dist(X, Y, P) >= margin)
        blk = np.zeros(ok.shape, bool)
        for i in range(0, ok.shape[0], 2):
            for j in range(0, ok.shape[1], 2):
                if ins[i, j] and blocked(X[i, j], Y[i, j]):
                    blk[max(0, i - 2):i + 3, max(0, j - 2):j + 3] = True
        self.blocked_n = int(blk.sum())
        self.ok = ok & ~blk
        bad = (~self.ok).astype(np.int32)
        self.S = np.zeros((bad.shape[0] + 1, bad.shape[1] + 1), np.int32)
        self.S[1:, 1:] = bad.cumsum(0).cumsum(1)

    def uv(self, p):
        d = Vector((p[0] - self.c.x, p[1] - self.c.y))
        return (d.dot(self.U), d.dot(self.V))

    def xy(self, u, v):
        return self.c + self.U * u + self.V * v

    def rect_ok(self, ua, ub, va, vb):
        if ua < self.u0 or ub > self.u1 or va < self.v0 or vb > self.v1:
            return False
        i0 = int(math.ceil((ua - self.u0) / self.h - 1e-6))
        i1 = int(math.floor((ub - self.u0) / self.h + 1e-6))
        j0 = int(math.ceil((va - self.v0) / self.h - 1e-6))
        j1 = int(math.floor((vb - self.v0) / self.h + 1e-6))
        if i1 < i0 or j1 < j0:
            return False
        S = self.S
        return S[i1 + 1, j1 + 1] - S[i0, j1 + 1] - S[i1 + 1, j0] + S[i0, j0] == 0


# ------------------------------------------------------------------------------------------------ layout

def _runs(flags, u0, h):
    out, start = [], None
    for i, f in enumerate(list(flags) + [False]):
        if f and start is None:
            start = i
        elif not f and start is not None:
            out.append((u0 + start * h, u0 + i * h))
            start = None
    return out


def _layout(G):
    """Rows, spines, stall slots. Tries the row phase (v, 1 m steps) and keeps the plan with the most stalls."""
    best = None
    us = np.arange(G.u0, G.u1 - .5, .5)
    for ph in np.arange(0.0, MOD, 1.0):
        rows = []
        v = G.v0 + ph
        while v + MOD <= G.v1:
            rows.append(v)
            v += MOD
        if not rows:
            continue
        aisle = {r: _runs([G.rect_ok(u, u + .5, vr + BAY_D, vr + BAY_D + AISLE) for u in us], G.u0, .5) for r, vr in enumerate(rows)}
        cand = []
        for u in us:
            run, cur = [], []
            for r, vr in enumerate(rows):
                cov = any(a <= u + 1e-6 and u + AISLE <= b + 1e-6 for a, b in aisle[r])
                link = (not cur) or G.rect_ok(u, u + AISLE, rows[r - 1] + BAY_D, vr + BAY_D + AISLE)
                if cov and link:
                    cur.append(r)
                else:
                    if len(cur) > len(run):
                        run = cur
                    cur = [r] if cov else []
            if len(cur) > len(run):
                run = cur
            if run:
                cand.append((len(run), float(u), run))
        if not cand:
            continue
        cand.sort(key=lambda t: (-t[0], abs(t[1] - (G.u0 + G.u1) / 2)))
        top = cand[0][0]
        for n1, u1, run1 in [c for c in cand if c[0] >= top - 1][:12]:
            spines = [dict(u=u1, rows=run1)]
            sec = [c for c in cand if abs(c[1] - u1) >= 40.0 and len(set(c[2]) & set(run1)) >= 2]
            if sec:
                sec.sort(key=lambda t: (-len(set(t[2]) & set(run1)), -abs(t[1] - u1)))
                spines.append(dict(u=sec[0][1], rows=[r for r in sec[0][2] if r in run1]))
            plan = _fill(G, rows, aisle, spines)
            if plan and (best is None or plan['n'] > best['n']):
                best = plan
    return best


def _fill(G, rows, aisle, spines):
    spines = sorted(spines, key=lambda s: s['u'])
    served = sorted({r for s in spines for r in s['rows']})
    slots, n = {}, 0
    for r in served:
        vr = rows[r]
        sp = [(si, s) for si, s in enumerate(spines) if r in s['rows']]
        run = next(((a, b) for a, b in aisle[r] if all(a <= s['u'] + 1e-6 and s['u'] + AISLE <= b + 1e-6 for _i, s in sp)), None)
        if run is None:
            continue
        for side, (va, vb) in ((0, (vr, vr + BAY_D)), (1, (vr + BAY_D + AISLE, vr + MOD))):
            lst = []
            for j, (si, s) in enumerate(sp):
                dirs = [1] if j > 0 else [-1, 1]
                for dirn in dirs:
                    k = 0
                    u = s['u'] + AISLE if dirn > 0 else s['u'] - BAY_W
                    nxt = sp[j + 1][1]['u'] if (dirn > 0 and j + 1 < len(sp)) else 1e9
                    while run[0] - 1e-6 <= u and u + BAY_W <= run[1] + 1e-6 and u + BAY_W <= nxt + 1e-6:
                        ok = G.rect_ok(u, u + BAY_W, va, vb)
                        lst.append(dict(u=u, k=k, spine=si, ok=ok, dir=dirn))
                        n += ok
                        k += 1
                        u += BAY_W * dirn
            slots[(r, side)] = lst
    return dict(n=n, rows=rows, served=served, spines=spines, slots=slots, aisle=aisle)


# ------------------------------------------------------------------------------------------------ the lot

class Lot:
    def __init__(self, osm_id, name, P, blocked, old_bvh):
        self.id, self.name, self.P = osm_id, name, P
        xs = [p[0] for p in P]
        ys = [p[1] for p in P]
        self.c = Vector((sum(xs) / len(xs), sum(ys) / len(ys)))
        self.U, self.deg = _frame(P)
        self.V = Vector((-self.U.y, self.U.x))
        self.old = old_bvh
        self.blocked = blocked
        self.G = Grid(P, self.c, self.U, EDGE, blocked)
        self.plan = _layout(self.G)

    def xy(self, u, v):
        return self.G.xy(u, v)

    def uv(self, p):
        return self.G.uv(p)


def _lanes(path):
    try:
        rn = json.load(open(path, encoding='utf-8'))
    except OSError:
        return None, []
    return rn, [ln for ln in rn['lanes'] if ln.get('level') == 'surface']


def _nearest_lane(lanes, p):
    """Nearest surface lane point to p whose left (kerb side, left-hand traffic) faces p."""
    best = None
    for ln in lanes:
        pts = ln['pts']
        s_acc = 0.0
        for i in range(len(pts) - 1):
            a, b = Vector(pts[i][:2]), Vector(pts[i + 1][:2])
            e = b - a
            l2 = e.length_squared
            if l2 < 1e-6:
                continue
            t = max(0.0, min(1.0, (p - a).dot(e) / l2))
            q = a + e * t
            d = (q - p).length
            tn = e.normalized()
            if (best is None or d < best[0]) and (p - q).dot(Vector((-tn.y, tn.x))) > 0:
                z = pts[i][2] + (pts[i + 1][2] - pts[i][2]) * t
                best = (d, ln['id'], (q.x, q.y, z), round(s_acc + (q - a).length, 2), tn, ln['index'], ln['width'])
            s_acc += e.length
    return best


def _road_hit(road_bvh, x, y):
    """Carriageway asphalt at grade under (x, y): z, else None (decks above and underpasses below are skipped)."""
    if road_bvh is None:
        return None
    o = Vector((x, y, 30.0))
    for _ in range(6):
        h = road_bvh.ray_cast(o, L.DOWN, 40.0)
        if h[0] is None:
            return None
        if -1.5 < h[0].z < 3.0:
            return h[0].z
        if h[0].z < -1.5:
            return None
        o = h[0] + L.DOWN * .02
    return None


def run(rep, empties, coll, tex_dir, roadnet_path, osm_path):
    osm = json.load(open(osm_path, encoding='utf-8'))
    T = L.Tones()
    mats = dict(lot=L.lot_material(tex_dir), paint=T.mat('z27_paint'), lawn=T.mat('z27_lawn'), kerb=T.mat('z27_granite'),
                stall=L.stall_material(tex_dir))
    tint = {k: T.tint(m, COL[k]) for k, m in (('lot', 'z27_lot'), ('aisle', 'z27_lot'), ('walk', 'z27_lot'), ('line', 'z27_paint'),
                                               ('acc', 'z27_paint'), ('grate', 'z27_paint'), ('green', 'z27_lawn'), ('kerb', 'z27_granite'))}
    tint['white'] = (1.0, 1.0, 1.0)          # z27_lot_stall: colours baked in its texture
    rep['tints'] = {k: [round(c, 3) for c in v] for k, v in tint.items()}
    rn, lanes = _lanes(roadnet_path)
    objs = bpy.data.objects
    ground = [o for o in objs if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_ground')]
    roads = [o for o in objs if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_roads')]
    detail = [o for o in objs if o.type == 'MESH' and o.name.startswith('D27_')]
    road_bvh, _t = L.face_bvh(roads, lambda o, mn, p: mn == 'z27_road' and p.normal.z > .7)
    out_city, net = [], []
    rep['lots'] = {}
    for osm_id, name in LOTS7.items():
        rec = next((r for r in osm['parking'] if r['id'] == osm_id), None)
        if rec is None:
            raise RuntimeError(f'pass 7 lot {osm_id} not in osm_2027.json')
        P = _poly(rec['pts'])
        # structures over the lot (buildings, decks, canopies: any mesh face 1.3-8 m up), one BVH per lot (a scene
        # ray cast per grid sample took minutes)
        bb = (min(p[0] for p in P) - 40, max(p[0] for p in P) + 40, min(p[1] for p in P) - 40, max(p[1] for p in P) + 40)

        def obj_near(o):
            if o.type != 'MESH' or o.name.startswith(('PROXY', 'PREVIEW', 'CLASH', 'REF')) or o.hide_render:
                return False
            w = [o.matrix_world @ Vector(c) for c in o.bound_box]
            return not (max(v.x for v in w) < bb[0] or min(v.x for v in w) > bb[1] or max(v.y for v in w) < bb[2] or min(v.y for v in w) > bb[3])

        def over(o, mn, p):
            c = o.matrix_world @ p.center
            return bb[0] <= c.x <= bb[1] and bb[2] <= c.y <= bb[3] and 1.3 < c.z < 8.0
        bld_bvh, _ = L.face_bvh([o for o in objs if obj_near(o)], over)

        def blocked(x, y, bld_bvh=bld_bvh):
            if _road_hit(road_bvh, x, y) is not None:
                return True
            return bld_bvh is not None and bld_bvh.ray_cast(Vector((x, y, 1.2)), L.UP, 7.0)[0] is not None
        R = rep['lots'][str(osm_id)] = dict(name=name, osm_way=osm_id, outline_m2=round(0.5 * abs(sum(
            a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])))))
        # ---- 1. the old ground in and at P: its heights first (the new surface is laid at the old level)
        t0 = time.time()
        T_ = R['secs'] = {}
        bx = (min(p[0] for p in P) - 5, max(p[0] for p in P) + 5, min(p[1] for p in P) - 5, max(p[1] for p in P) + 5)

        def near_p(o, mn, p):
            c = o.matrix_world @ p.center
            if not (bx[0] <= c.x <= bx[1] and bx[2] <= c.y <= bx[3]) or p.normal.z <= .7 or c.z >= 3.0:
                return False
            return L.inpoly(c.x, c.y, P) or L.dpoly(c.x, c.y, P) < 4.0
        old_bvh, _ = L.face_bvh(ground, near_p)
        T_['old_bvh'] = round(time.time() - t0, 1)
        lot = Lot(osm_id, name, P, blocked, old_bvh)
        if lot.plan is None:
            raise RuntimeError(f'pass 7 lot {osm_id}: no stall row fits')
        R['frame_deg'] = round(lot.deg, 1)
        R['blocked_samples'] = lot.G.blocked_n
        T_['plan'] = round(time.time() - t0, 1)
        # ---- 2. delete what was on the ground inside P (every layer), the old stall paint round it, the old kit
        R['deleted_ground_m2'] = L.cut_and_delete(ground, P, lambda o, mn, f: f.calc_center_median().z < 3.0, '_g', {})
        R['deleted_roads_m2'] = L.cut_and_delete(roads, P, lambda o, mn, f: f.calc_center_median().z < 3.0 and not (
            mn == 'z27_road' and f.normal.z > .7 and _road_hit(road_bvh, *f.calc_center_median().xy) is not None), '_r', {})
        R['deleted_detail_m2'] = L.cut_and_delete(detail, P, lambda o, mn, f: f.calc_center_median().z < 3.0, '_d', {})
        R['old_stall_paint_faces_removed'] = _old_paint(roads, P, road_bvh)
        R['empties_removed'] = L.drop_empties(empties, lambda e: L.inpoly(e['loc'][0], e['loc'][1], P) or (
            L.dpoly(e['loc'][0], e['loc'][1], P) < NEAR and (e.get('src') == OLD_SRC or e['name'].split('.')[0] in OLD_KIT)))
        T_['delete'] = round(time.time() - t0, 1)
        # ---- 3. plan the zones, build the surface
        S, info = _build(lot, lanes, road_bvh, ground, roads, detail, empties, R)
        T_['build'] = round(time.time() - t0, 1)
        o = _mesh(lot, S, info, mats, tint, coll)
        T_['mesh'] = round(time.time() - t0, 1)
        R['cells'] = info['cells']
        top_bvh, _ = L.face_bvh([o], lambda ob, mn, p: p.normal.z > .5)
        dec = _decals(lot, info, mats, tint, coll, top_bvh, ground + roads)
        _kit(lot, info, empties, R, top_bvh)
        for ob in [o] + ([dec] if dec is not None else []):
            out_city += L.split_by_zone(ob, coll)
        net.append(info['net'])
        R['faces'] = len(o.data.polygons) + (len(dec.data.polygons) if dec is not None else 0)
        T_['done'] = round(time.time() - t0, 1)
    rep['roadnet'] = _write_net(roadnet_path, rn, net)
    return out_city


def _old_paint(roads, P, road_bvh):
    """Stall paint of the old lots round P: z27_paint faces of the roads meshes within NEAR of P that do not lie on
    carriageway asphalt (road markings all do)."""
    out = 0
    xs = [p[0] for p in P]
    ys = [p[1] for p in P]
    bx0, bx1, by0, by1 = min(xs) - NEAR, max(xs) + NEAR, min(ys) - NEAR, max(ys) + NEAR
    for o in roads:
        mats = [m.name if m else '' for m in o.data.materials]
        if 'z27_paint' not in mats:
            continue
        pi = mats.index('z27_paint')
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        dead = []
        for f in bm.faces:
            if f.material_index != pi:
                continue
            c = mw @ f.calc_center_median()
            if not (bx0 <= c.x <= bx1 and by0 <= c.y <= by1) or c.z > 3.0:
                continue
            if not L.inpoly(c.x, c.y, P) and L.dpoly(c.x, c.y, P) > NEAR:
                continue
            h = road_bvh.ray_cast(Vector((c.x, c.y, c.z + .3)), L.DOWN, .8) if road_bvh else (None,)
            if h[0] is None:
                dead.append(f)
        if dead:
            out += len(dead)
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    return out


# ------------------------------------------------------------------------------------------------ zones

def _build(lot, lanes, road_bvh, ground, roads, detail, empties, R):
    """Entrance, path, stalls, islands, accessible pair; then the surface cut on the zone lines. -> (Surf, info)"""
    G, pl = lot.G, lot.plan
    rows, served, spines = pl['rows'], pl['served'], pl['spines']
    v_first, v_last = rows[served[0]], rows[served[-1]] + MOD
    # ---- entrance: the spine end (low / high v) nearest a kerb-side surface lane, through P's edge to the road
    best = None
    for si, s in enumerate(spines):
        rs = sorted(s['rows'])
        for end, v_start, sgn in (('low', rows[rs[0]] + BAY_D, -1), ('high', rows[rs[-1]] + BAY_D + AISLE, 1)):
            uc = s['u'] + AISLE / 2
            v = v_start
            while L.inpoly(*lot.xy(uc, v + sgn * .25), lot.P) and abs(v - v_start) < 80:
                v += sgn * .25
            v_exit = v
            if any(lot.blocked(*lot.xy(uu, vv)) for uu in (s['u'] + .5, uc, s['u'] + AISLE - .5)
                   for vv in np.arange(min(v_start, v_exit), max(v_start, v_exit), .5)):
                continue
            reach = {}
            for side_u in (s['u'] + .3, uc, s['u'] + AISLE - .3):
                t, hit = 0.0, None
                while t < 30.0:
                    p = lot.xy(side_u, v_exit + sgn * t)
                    if _road_hit(road_bvh, p.x, p.y) is not None:
                        hit = t
                        break
                    if lot.blocked(p.x, p.y) and t > 1.0:
                        break
                    t += .25
                reach[side_u] = hit
            if any(h is None for h in reach.values()):
                continue
            pc = lot.xy(uc, v_exit + sgn * reach[uc])
            ln = _nearest_lane(lanes, pc)
            if ln is None or ln[0] > 12.0:
                continue
            score = max(reach.values()) + ln[0]
            if best is None or score < best[0]:
                best = (score, si, end, v_start, v_exit, sgn, reach, ln)
    if best is None:
        raise RuntimeError(f'pass 7 lot {lot.id}: no entrance reaches a kerb-side lane')
    _sc, si, end, v_start, v_exit, sgn, reach, ln = best
    s = spines[si]
    R['entrance'] = dict(spine=si, end=end, driveway_m=round(max(reach.values()), 1), lane=ln[1], lane_dist_m=round(ln[0], 1))
    # ---- pedestrian path: WALK m beside the entrance spine (-u side, else +u), from the outline at the entrance to the
    # outline at the far end
    rs = sorted(s['rows'])
    # the path takes the stall column next to the spine (WALK = one stall width) on the side where that column holds
    # more stalls; it runs on from the rows to the outline at both ends (through the planting strip, out to the park)
    walk = None
    best_n = 0
    for wu0, wu1 in ((s['u'] - WALK, s['u']), (s['u'] + AISLE, s['u'] + AISLE + WALK)):
        if any(x is not s and wu0 < x['u'] + AISLE and wu1 > x['u'] for x in spines):
            continue
        n_ = sum(1 for (r_, _sd), lst in pl['slots'].items() for sl in lst if sl['ok'] and abs(sl['u'] - wu0) < .01)
        if n_ > best_n:
            walk, best_n = (wu0, wu1), n_
    if walk:
        wc = (walk[0] + walk[1]) / 2
        v = v_start
        while L.inpoly(*lot.xy(wc, v - sgn * .25), lot.P) and abs(v - v_start) < 400:
            v -= sgn * .25
        v_far = v
        v = v_start
        while L.inpoly(*lot.xy(wc, v + sgn * .25), lot.P) and abs(v - v_start) < 80:
            v += sgn * .25
        walk = dict(u=walk, v=(min(v, v_far), max(v, v_far)))
    R['walk'] = dict(ok=walk is not None, u=[round(c, 2) for c in walk['u']] if walk else None)
    # ---- stalls: the path takes its slots, islands every ISLAND_EVERY, the accessible pair next to the path
    bays = []
    ent_row = rs[0] if sgn < 0 else rs[-1]
    ent_side = 0 if sgn < 0 else 1
    for (r, side), lst in pl['slots'].items():
        vr = rows[r]
        va, vb = (vr, vr + BAY_D) if side == 0 else (vr + BAY_D + AISLE, vr + MOD)
        for sl in lst:
            u = sl['u']
            if walk and not (u + BAY_W <= walk['u'][0] + 1e-6 or u >= walk['u'][1] - 1e-6):
                continue
            if not sl['ok']:
                continue
            kind = 'island' if sl['k'] % ISLAND_EVERY == ISLAND_EVERY - 1 else 'bay'
            bays.append(dict(r=r, side=side, u=u, va=va, vb=vb, kind=kind, spine=sl['spine'], dir=sl['dir'], k=sl['k']))
    pairs = 0
    # rows nearest the entrance first, both sides of the aisle; the two pairs go where whole free slot pairs are
    order = sorted(((r_, sd) for r_ in rs for sd in (0, 1)), key=lambda t: (abs(t[0] - ent_row), t[1] != ent_side))
    for r_, sd in (order if walk else []):
        if pairs >= 2:
            break
        cand = [b for b in bays if b['r'] == r_ and b['side'] == sd and b['kind'] == 'bay']
        for edge, dirn in ((walk['u'][0], -1), (walk['u'][1], 1)):
            for i in range(2):
                if pairs >= 2:
                    break
                # slots at edge + dirn * (0..1) and (2..3) slot widths
                base = edge + dirn * BAY_W * 2 * i
                a = next((b for b in cand if abs((b['u'] if dirn > 0 else b['u'] + BAY_W) - base) < .01), None)
                bnext = next((b for b in cand if abs((b['u'] if dirn > 0 else b['u'] + BAY_W) - (base + dirn * BAY_W)) < .01), None)
                if a is None or bnext is None or a['kind'] != 'bay' or bnext['kind'] != 'bay':
                    continue
                lo = min(a['u'], bnext['u'])
                # the blue stall on the path side, the transfer zone beyond it
                acc_u = (lo + 2 * BAY_W - ACC_W, lo + 2 * BAY_W) if dirn < 0 else (lo, lo + ACC_W)
                for b in (a, bnext):
                    b['kind'], b['pair'], b['acc_u'] = 'acc_slot', pairs, acc_u
                pairs += 1
    R['stalls'] = sum(1 for b in bays if b['kind'] == 'bay')
    R['accessible'] = pairs
    R['islands'] = sum(1 for b in bays if b['kind'] == 'island')
    aisle_ext = {}
    for r in served:
        us = [b['u'] for b in bays if b['r'] == r] + [b['u'] + BAY_W for b in bays if b['r'] == r]
        sp = [x for x in spines if r in x['rows']]
        aisle_ext[r] = (min(us + [x['u'] for x in sp]), max(us + [x['u'] + AISLE for x in sp]))
    R['rows_dbg'] = {r: [round(a, 1), round(b, 1), sum(1 for x in bays if x['r'] == r)] for r, (a, b) in aisle_ext.items()}
    R['spines_dbg'] = [[round(x['u'], 1), x['rows']] for x in spines]
    # ---- driveway outside P (to the carriageway edge); what lies under it goes
    du0, du1 = s['u'], s['u'] + AISLE
    side_us = sorted(reach)
    v_in = v_exit - sgn * 3.0
    dP = [lot.xy(du0, v_in), lot.xy(du1, v_in), lot.xy(du1, v_exit + sgn * reach[side_us[-1]]), lot.xy(du0, v_exit + sgn * reach[side_us[0]])]
    dP = [(p.x, p.y) for p in dP]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(dP, dP[1:] + dP[:1])) < 0:
        dP = dP[::-1]

    # the kerb / edge line at the carriageway edge stands on its first 0.5 m: road-mesh parts are cleared 0.8 m further
    dPx = [lot.xy(du0, v_in), lot.xy(du1, v_in), lot.xy(du1, v_exit + sgn * (reach[side_us[-1]] + .8)),
           lot.xy(du0, v_exit + sgn * (reach[side_us[0]] + .8))]
    dPx = [(p.x, p.y) for p in dPx]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(dPx, dPx[1:] + dPx[:1])) < 0:
        dPx = dPx[::-1]

    dPd = [lot.xy(du0, v_in), lot.xy(du1, v_in), lot.xy(du1, v_exit + sgn * (reach[side_us[-1]] + 3.0)),
           lot.xy(du0, v_exit + sgn * (reach[side_us[0]] + 3.0))]
    dPd = [(p.x, p.y) for p in dPd]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(dPd, dPd[1:] + dPd[:1])) < 0:
        dPd = dPd[::-1]

    def outside(f):
        c = f.calc_center_median()
        return c.z < 3.0 and not L.inpoly(c.x, c.y, lot.P)
    R['driveway_deleted_m2'] = dict(
        ground=L.cut_and_delete(ground, dP, lambda o, mn, f: outside(f), '_x', {}),
        roads=L.cut_and_delete(roads, dPx, lambda o, mn, f: outside(f) and not (mn == 'z27_road' and f.normal.z > .7 and
                                                                               _road_hit(road_bvh, *f.calc_center_median().xy) is not None), '_x', {}),
        # detail kerbs / edge stones across the mouth go up to the carriageway (a dropped kerb at the crossing)
        detail=L.cut_and_delete(detail, dPd, lambda o, mn, f: outside(f), '_x', {}))
    R['driveway_empties_removed'] = L.drop_empties(empties, lambda e: L.inpoly(e['loc'][0], e['loc'][1], dP) or L.dpoly(e['loc'][0], e['loc'][1], dP) < 1.0)
    road_z = [z for z in (_road_hit(road_bvh, *lot.xy(su, v_exit + sgn * (reach[su] + .4))) for su in side_us) if z is not None]
    info = dict(bays=bays, aisle_ext=aisle_ext, spine=s, spines=spines, walk=walk, v_first=v_first, v_last=v_last,
                v_start=v_start, v_exit=v_exit, sgn=sgn, reach=reach, drive=(du0, du1), dP=dP, lane=ln,
                road_z=sum(road_z) / len(road_z) if road_z else None, ent_row=ent_row)
    # ---- the surface. One tensor grid in the lot frame over P's box, its lines = every zone edge (rows, aisles,
    # stall slots and their painted lines, spines, the path, the stop line); cut on P's edges, cells outside dropped,
    # the driveway's outer part added; then (in _mesh) every cell gets its zone and equal-zone cells are dissolved.
    # (pass 7, round 1 cut a polygon with ~6000 local bisects: 10 minutes per run; the grid takes seconds.)
    v_stop = v_exit - sgn * 2.0
    info['v_stop'] = v_stop
    info['served_set'] = set(served)
    # stall slots run from each spine edge: the -u side keeps the spine's phase, the +u side is 6 m (not a whole
    # number of 2.5 m slots) further on
    info['phases'] = sorted({round(x['u'] % BAY_W, 3) for x in spines} | {round((x['u'] + AISLE) % BAY_W, 3) for x in spines})
    info['slot'] = {(b['r'], b['side'], round(b['u'], 2)): b for b in bays}
    Ul = {G.u0, G.u1, du0 + AISLE / 2}
    for x in spines:
        Ul |= {x['u'], x['u'] + AISLE}
    if walk:
        Ul |= {walk['u'][0], walk['u'][1], walk['u'][0] + .15, walk['u'][1] - .15}
    for a, b in aisle_ext.values():
        Ul |= {a, b}
    for b in bays:
        Ul |= {b['u'], b['u'] + BAY_W}
        if b['kind'] == 'acc_slot':
            lo, hi = b['acc_u']
            Ul |= {lo - LINE / 2, lo + LINE / 2, hi - LINE / 2, hi + LINE / 2, b['u'] + LINE / 2, b['u'] + BAY_W - LINE / 2}
    Vl = {G.v0, G.v1, v_stop - .225, v_stop + .225}
    for r in served:
        vr = rows[r]
        Vl |= {vr, vr + BACKW, vr + BAY_D, vr + BAY_D + AISLE, vr + MOD - BACKW, vr + MOD}
    if walk:
        Vl |= {walk['v'][0], walk['v'][1]}
    Vl |= {v_start, v_exit}
    Ul = sorted({round(x, 3) for x in Ul if G.u0 - 1e-6 <= x <= G.u1 + 1e-6})
    Vl = sorted({round(x, 3) for x in Vl if G.v0 - 1e-6 <= x <= G.v1 + 1e-6})
    S = L.Surf()
    bm = S.bm
    vg = [[bm.verts.new((*lot.xy(u, v), 0.0)) for v in Vl] for u in Ul]
    for i in range(len(Ul) - 1):
        for j in range(len(Vl) - 1):
            bm.faces.new((vg[i][j], vg[i + 1][j], vg[i + 1][j + 1], vg[i][j + 1]))
    # cut on P's edges (only the cells round each edge), then drop the cells outside P
    for i in range(len(lot.P)):
        a, b = Vector(lot.P[i]), Vector(lot.P[(i + 1) % len(lot.P)])
        e = b - a
        if e.length < .05:
            continue
        x0, x1, y0, y1 = min(a.x, b.x) - .1, max(a.x, b.x) + .1, min(a.y, b.y) - .1, max(a.y, b.y) + .1
        fs = [f for f in bm.faces if max(v.co.x for v in f.verts) >= x0 and min(v.co.x for v in f.verts) <= x1
              and max(v.co.y for v in f.verts) >= y0 and min(v.co.y for v in f.verts) <= y1
              and min(L.dseg(v.co.x, v.co.y, a, b) for v in f.verts) < 60]
        fs = [f for f in fs if _crosses(f, a, b)]
        if not fs:
            continue
        g = list({ed for f in fs for ed in f.edges}) + list({v for f in fs for v in f.verts}) + fs
        no = Vector((e.y, -e.x)).normalized()
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0), dist=1e-4)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not L.inpoly(*f.calc_center_median().xy, lot.P)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # the driveway's part outside P, cut on P's edges
    S2 = L.Surf()
    S2.poly([(p[0], p[1], 0.0) for p in dP])
    for i in range(len(lot.P)):
        a, b = Vector(lot.P[i]), Vector(lot.P[(i + 1) % len(lot.P)])
        e = b - a
        if e.length >= .05:
            S2.cut(a, Vector((e.y, -e.x)).normalized())
    for f in S2.bm.faces:
        c = f.calc_center_median()
        if not L.inpoly(c.x, c.y, lot.P) and f.calc_area() > .01:
            S.poly([(v.co.x, v.co.y, 0.0) for v in f.verts])
    S2.bm.free()
    S.weld()
    return S, info


def _crosses(f, a, b):
    """Face f (2D) touches segment ab: its vertices lie on both sides of the line, within the segment's span."""
    e = (b - a)
    n = Vector((e.y, -e.x))
    sd = [(Vector(v.co.xy) - a).dot(n) for v in f.verts]
    if min(sd) > 1e-6 or max(sd) < -1e-6:
        return False
    L2 = e.length_squared
    ts = [(Vector(v.co.xy) - a).dot(e) / L2 for v in f.verts]
    return max(ts) >= -1e-6 and min(ts) <= 1 + 1e-6


def _exit_low_u(info):
    """Left-hand traffic: entering keeps left. Inward +v: its left is -u, so the entry lane is the low-u half and the
    exit lane the high-u half; inward -v: the other way round."""
    return info['sgn'] > 0          # sgn > 0: entrance at high v, inward -v, entry on +u, exit on -u (low u)


def _zone(lot, info, c):
    """Zone of a surface cell from its centre: O(1) (row by division, stall slot by the spines' slot phase)."""
    u, v = lot.uv(c)
    if not L.inpoly(c.x, c.y, lot.P):
        return 'drive_out'
    e = 1e-3
    du0, du1 = info['drive']
    sgn, v_exit, v_start = info['sgn'], info['v_exit'], info['v_start']
    rows = lot.plan['rows']
    # 1. the spine's run from the outline to the first / last row (the driveway inside P), with the stop line
    if du0 - e < u < du1 + e and min(v_exit, v_start) - e < v < max(v_exit, v_start) + e:
        if abs(v - info['v_stop']) < .225 + e and ((u < du0 + AISLE / 2) == _exit_low_u(info)):
            return 'line'
        return 'spine'
    r = int(math.floor((v - rows[0]) / MOD))
    vr = rows[r] if 0 <= r < len(rows) else None
    in_rows = r in info['served_set'] and vr - e < v < vr + MOD + e
    in_aisle = in_rows and vr + BAY_D - e < v < vr + BAY_D + AISLE + e
    # 2. the pedestrian path (white edge lines where it crosses an aisle)
    w = info['walk']
    if w and w['u'][0] - e < u < w['u'][1] + e and w['v'][0] - e < v < w['v'][1] + e:
        if in_aisle:
            return 'aisle'          # the crossing is aisle asphalt with zebra bars (decals)
        return 'walk'
    if not in_rows:
        for x in info['spines']:
            rs = sorted(x['rows'])
            if x['u'] - e < u < x['u'] + AISLE + e and rows[rs[0]] - e < v < rows[rs[-1]] + MOD + e:
                return 'spine'
        return 'green'
    # 3. the rows
    if any(x['u'] - e < u < x['u'] + AISLE + e for x in info['spines'] if r in x['rows']):
        return 'spine'
    if in_aisle:
        a, b = info['aisle_ext'][r]
        return 'aisle' if a - e < u < b + e else 'green'
    side = 0 if v < vr + BAY_D else 1
    bb = None
    for ph in info['phases']:
        us = ph + math.floor((u - ph) / BAY_W) * BAY_W
        bb = info['slot'].get((r, side, round(us, 2)))
        if bb is not None:
            break
    if bb is None or bb['kind'] == 'island':
        return 'green'
    if bb['kind'] == 'bay':
        # ordinary stalls: the stall texture carries their lines; the two sides of a module get different ids so
        # back-to-back bands never merge into one face (their UVs run opposite ways)
        return 'stall0' if bb['side'] == 0 else 'stall1'
    back = bb['va'] if bb['side'] == 0 else bb['vb']
    if abs(v - back) < BACKW + e:
        return 'line'
    lo_s, hi_s = bb['u'], bb['u'] + BAY_W
    if bb['kind'] == 'acc_slot':
        lo, hi = bb['acc_u']
        if any(abs(u - x) < LINE / 2 + e for x in (lo, hi)):
            return 'line'
        if lo < u < hi:
            return 'acc'
        # the transfer zone: its outer edges are lines too
        mates = [x for x in (info['slot'].get((r, side, round(lo_s - BAY_W, 2))), info['slot'].get((r, side, round(hi_s, 2))))
                 if x is not None and x.get('pair') == bb.get('pair') and x['kind'] == 'acc_slot']
        plo = min([lo_s] + [m['u'] for m in mates] + [lo])
        phi = max([hi_s] + [m['u'] + BAY_W for m in mates] + [hi])
        if abs(u - plo) < LINE / 2 + e or abs(u - phi) < LINE / 2 + e:
            return 'line'
        return 'bay'
    if abs(u - lo_s) < LINE / 2 + e or abs(u - hi_s) < LINE / 2 + e:
        return 'line'
    return 'bay'


def _mesh(lot, S, info, mats, tint, coll):
    bm = S.bm
    zl = bm.faces.layers.int.get('zone')
    for f in bm.faces:
        f.material_index = ZONES.index(_zone(lot, info, f.calc_center_median()))
    # equal-zone cells merge (the grid lines run across the whole lot): flat yet, so only the zone edges stay
    n_cells = len(bm.faces)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(.5), use_dissolve_boundaries=False, verts=bm.verts[:],
                             edges=bm.edges[:], delimit={'MATERIAL'})
    for f in bm.faces:
        f[zl] = f.material_index
    info['cells'] = [n_cells, len(bm.faces)]
    # heights: the old surface inside P; the driveway (its outer part and its mouth on the outline) ramps from the
    # outline level to the carriageway
    sgn, v_exit = info['sgn'], info['v_exit']
    zs_edge = []
    nan = []
    for vt in bm.verts:
        u, v = lot.uv(vt.co.xy)
        if (v - v_exit) * sgn > -.05 and info['drive'][0] - .05 < u < info['drive'][1] + .05:
            nan.append(vt)
            continue
        z = L.z_on(lot.old, vt.co.x, vt.co.y)
        if z is None:
            for dx, dy in ((.3, 0), (-.3, 0), (0, .3), (0, -.3), (.3, .3), (-.3, -.3), (.3, -.3), (-.3, .3)):
                z = L.z_on(lot.old, vt.co.x + dx, vt.co.y + dy)
                if z is not None and L.inpoly(vt.co.x, vt.co.y, lot.P) or (z is not None and L.dpoly(vt.co.x, vt.co.y, lot.P) < .05):
                    break
                z = None
        if z is not None and (L.inpoly(vt.co.x, vt.co.y, lot.P) or L.dpoly(vt.co.x, vt.co.y, lot.P) < .05):
            vt.co.z = z
            u, v = lot.uv(vt.co.xy)
            if abs(v - v_exit) < 1.0 and info['drive'][0] - .5 < u < info['drive'][1] + .5:
                zs_edge.append(z)
        else:
            nan.append(vt)
    z_edge = sum(zs_edge) / len(zs_edge) if zs_edge else 0.5
    z_road = info['road_z'] if info['road_z'] is not None else z_edge
    far = max(info['reach'].values())
    for vt in nan:
        u, v = lot.uv(vt.co.xy)
        t = max(0.0, min(1.0, (v - v_exit) * sgn / max(far, .1)))
        vt.co.z = z_edge + (z_road - z_edge) * t
    info['z_edge'], info['z_road'] = z_edge, z_road
    # planted cells: raised KERB_H (extruded region: its side walls are the kerb)
    green = [f for f in bm.faces if ZONES[f[zl]] == 'green']
    ret = bmesh.ops.extrude_face_region(bm, geom=green)
    for vt in [g for g in ret['geom'] if isinstance(g, bmesh.types.BMVert)]:
        vt.co.z += KERB_H
    bmesh.ops.delete(bm, geom=[f for f in green if f.is_valid], context='FACES')
    bm.normal_update()
    for f in bm.faces:
        if abs(f.normal.z) < .5:
            f[zl] = ZONES.index('kerb')
    o_uv = (lot.c.x, lot.c.y)
    uvs = {'lot': L.planar_uv(o_uv, lot.U, 2.0), 'paint': L.planar_uv(o_uv, lot.U, 4.0), 'lawn': L.planar_uv(o_uv, lot.U, 16.0),
           'kerb': L.planar_uv(o_uv, lot.U, 2.4)}
    rows = lot.plan['rows']

    def stall_uv(f):
        """a run of stalls: u counts slots from one of its slots (lines at whole numbers), v from the back line"""
        u, v = lot.uv(f.calc_center_median().xy)
        r = int(math.floor((v - rows[0]) / MOD))
        side = 0 if v < rows[r] + BAY_D else 1
        bb = None
        for ph in info['phases']:
            bb = info['slot'].get((r, side, round(ph + math.floor((u - ph) / BAY_W) * BAY_W, 2)))
            if bb is not None:
                break
        u0 = bb['u'] if bb is not None else 0.0
        back = rows[r] if side == 0 else rows[r] + MOD
        sg = 1.0 if side == 0 else -1.0

        def fn(co):
            uu, vv = lot.uv(co.xy)
            return ((uu - u0) / BAY_W, sg * (vv - back) / BAY_D)
        return fn

    def style(f):
        mk, tk = ZMAT[ZONES[f[zl]]]
        if mk == 'stall':
            return mats[mk], tint[tk], stall_uv(f)
        return mats[mk], tint[tk], uvs[mk]
    info['zone_m2'] = {}
    for f in bm.faces:
        k = ZONES[f[zl]]
        info['zone_m2'][k] = info['zone_m2'].get(k, 0.0) + f.calc_area()
    return L.to_object(bm, style, 'Z27_A_lot7_%d' % lot.id, coll, 'parking')


# ------------------------------------------------------------------------------------------------ decals and kit

def _decals(lot, info, mats, tint, coll, top_bvh, side_objs):
    """Arrows (spine, aisles, driveway), the wheelchair symbol, transfer-zone hatching, drain grates: small faces 1 cm
    over the surface; the driveway's side kerbs where it cut a raised sidewalk / lawn."""
    S = L.Surf()
    zl = S.bm.faces.layers.int.get('zone')
    keys = ['line', 'grate', 'kerb']
    U, V = lot.U, lot.V

    def z_at(p):
        z = L.z_on(top_bvh, p.x, p.y)
        return (z if z is not None else info['z_edge']) + .01

    def quad(pts, key):
        z = z_at(sum(pts, Vector((0, 0))) / len(pts))
        f = S.poly([(p.x, p.y, z) for p in pts])
        if f is not None:
            f[zl] = keys.index(key)

    def arrow(c, d):
        n = Vector((-d.y, d.x))
        quad([c - d * 1.6 - n * .1, c + d * .5 - n * .1, c + d * .5 + n * .1, c - d * 1.6 + n * .1], 'line')
        quad([c + d * 1.5, c + d * .5 + n * .5, c + d * .5 - n * .5], 'line')
    sgn = info['sgn']
    du0, du1 = info['drive']
    inward = V * (-sgn)
    left_in = Vector((-inward.y, inward.x))
    rows = lot.plan['rows']
    # driveway: in-arrow on the entry lane (left of the inward direction), out-arrow on the exit lane
    for k in (5.0, 13.0):
        cin = lot.xy((du0 + du1) / 2, info['v_exit'] - sgn * k)
        arrow(cin + left_in * 1.5, inward)
        arrow(cin - left_in * 1.5, -inward)
    # aisles: keep-left arrow pairs every 24 m (driving +u keeps to the +v half, -u to the -v half)
    for r in lot.plan['served']:
        a, b = info['aisle_ext'][r]
        vc = rows[r] + BAY_D + AISLE / 2
        u = a + 10.0
        while u < b - 8.0:
            if not any(x['u'] - 4 < u < x['u'] + AISLE + 4 for x in info['spines']) and not (
                    info['walk'] and info['walk']['u'][0] - 4 < u < info['walk']['u'][1] + 4):
                p = lot.xy(u, vc)
                arrow(p + V * 1.5, U)
                arrow(p - V * 1.5, -U)
            u += 24.0
    # zebra crossings where the path crosses an aisle: bars along the walking direction, 0.45 m wide and apart
    w = info['walk']
    if w:
        for r in lot.plan['served']:
            va = rows[r] + BAY_D + .3
            vb = rows[r] + BAY_D + AISLE - .3
            if not (w['v'][0] < va and vb < w['v'][1]):
                continue
            uu = w['u'][0] + .2
            while uu + .45 <= w['u'][1] - .15:
                quad([lot.xy(uu, va), lot.xy(uu + .45, va), lot.xy(uu + .45, vb), lot.xy(uu, vb)], 'line')
                uu += .9
    # wheelchair symbol (ring + seat bar) on the blue stall, hatching on the transfer zone
    done = set()
    for bb in info['bays']:
        if bb['kind'] != 'acc_slot' or (bb['r'], bb['pair']) in done:
            continue
        done.add((bb['r'], bb['pair']))
        lo, hi = bb['acc_u']
        c = lot.xy((lo + hi) / 2, (bb['va'] + bb['vb']) / 2)
        ring = [c + (U * math.cos(t) + V * math.sin(t)) * .6 for t in np.linspace(0, 2 * math.pi, 17)[:-1]]
        inner = [c + (U * math.cos(t) + V * math.sin(t)) * .45 for t in np.linspace(0, 2 * math.pi, 17)[:-1]]
        for i in range(16):
            quad([inner[i], ring[i], ring[(i + 1) % 16], inner[(i + 1) % 16]], 'line')
        quad([c - U * .08 + V * .1, c + U * .08 + V * .1, c + U * .08 + V * .75, c - U * .08 + V * .75], 'line')
        mates = [x for x in info['bays'] if x.get('pair') == bb['pair'] and x['r'] == bb['r']]
        plo, phi = min(x['u'] for x in mates), max(x['u'] + BAY_W for x in mates)
        zu = (plo, lo) if lo - plo > .5 else (hi, phi)
        vv = bb['va'] + .4
        while vv < bb['vb'] - .7:
            quad([lot.xy(zu[0] + .15, vv), lot.xy(zu[1] - .15, vv + .45), lot.xy(zu[1] - .15, vv + .6), lot.xy(zu[0] + .15, vv + .15)], 'line')
            vv += .7
    # drain grates on the spine centre lines every 20 m
    for x in info['spines']:
        rs = sorted(x['rows'])
        vv = rows[rs[0]] + 3
        while vv < rows[rs[-1]] + MOD - 3:
            c = lot.xy(x['u'] + AISLE / 2, vv)
            quad([c - U * .3 - V * .3, c + U * .3 - V * .3, c + U * .3 + V * .3, c - U * .3 + V * .3], 'grate')
            vv += 20.0
    # driveway side kerbs: where the cut neighbour (sidewalk / lawn) stands higher than the driveway, a wall up to it
    nb_bvh, _ = L.face_bvh(side_objs, lambda o, mn, p: p.normal.z > .7 and (o.matrix_world @ p.center).z < 3.0)
    far = max(info['reach'].values())
    walls = 0
    for su, sn in ((du0, -1), (du1, 1)):
        t = .0
        while t < far:
            p0 = lot.xy(su, info['v_exit'] + sgn * t)
            p1 = lot.xy(su, info['v_exit'] + sgn * min(far, t + 1.0))
            z0, z1 = z_at(p0) - .01, z_at(p1) - .01
            q0, q1 = p0 + U * (sn * .25), p1 + U * (sn * .25)
            n0, n1 = L.z_on(nb_bvh, q0.x, q0.y, 5.0), L.z_on(nb_bvh, q1.x, q1.y, 5.0)
            if n0 is not None and n1 is not None and max(n0 - z0, n1 - z1) > .02:
                f = S.poly([(p0.x, p0.y, z0), (p1.x, p1.y, z1), (p1.x, p1.y, max(n1, z1)), (p0.x, p0.y, max(n0, z0))])
                if f is not None:
                    f[zl] = keys.index('kerb')
                    walls += 1
            t += 1.0
    info['driveway_kerb_quads'] = walls
    if not S.bm.faces:
        S.bm.free()
        return None
    u4 = L.planar_uv((lot.c.x, lot.c.y), U, 4.0)
    k24 = L.planar_uv((lot.c.x, lot.c.y), U, 2.4)

    def sty(f):
        k = keys[f[zl]]
        if k == 'kerb':
            return mats['kerb'], tint['kerb'], k24
        return mats['paint'], tint[k], u4
    return L.to_object(S.bm, sty, 'Z27_A_lot7_marks_%d' % lot.id, coll, 'parking')


def _kit(lot, info, empties, R, top_bvh):
    """Wheel stops, lamps, island trees, edge hedges, the entrance gates / booth / P sign (library Empties), and the
    lot's road-network record."""
    U, V = lot.U, lot.V

    def z_at(p):
        z = L.z_on(top_bvh, p.x, p.y)
        return z if z is not None else info['z_edge']
    rows = lot.plan['rows']
    cnt = {}

    def put(name, p, yaw, proxy, species):
        L.emp(empties, name, p.x, p.y, z_at(p), yaw, proxy, species, SRC)
        cnt[name] = cnt.get(name, 0) + 1
    for bb in info['bays']:
        out = V if bb['side'] == 0 else -V                 # stall -> aisle
        back = bb['va'] if bb['side'] == 0 else bb['vb']
        if bb['kind'] == 'bay':
            put('PROP27_wheelstop', lot.xy(bb['u'] + BAY_W / 2, back) + out * .75, math.atan2(out.y, out.x), 'prop', 'wheelstop')
        elif bb['kind'] == 'acc_slot' and bb['acc_u'][0] - 1e-3 <= bb['u'] + BAY_W / 2 <= bb['acc_u'][1] + 1e-3:
            put('PROP27_wheelstop', lot.xy(sum(bb['acc_u']) / 2, back) + out * .75, math.atan2(out.y, out.x), 'prop', 'wheelstop')
        elif bb['kind'] == 'island':
            p = lot.xy(bb['u'] + BAY_W / 2, (bb['va'] + bb['vb']) / 2)
            if (bb['k'] // ISLAND_EVERY + bb['r']) % 2 == 0:
                sp = 'round' if bb['r'] % 2 else 'compact'
                put('TREE27_' + sp, p, (bb['u'] * 7.3) % 6.28, 'tree', sp)
            elif bb['side'] == 0:
                put('LAMP27_road', p, math.atan2(V.y, V.x), 'lamp', 'road')
    # planting strip: hedges every 2.4 m on its centre line, a tree every 7th, a lamp every 12th; gaps at the mouth / path
    P = lot.P
    du0, du1 = info['drive']
    w = info['walk']
    k_all = 0
    for i in range(len(P)):
        a, b = Vector(P[i]), Vector(P[(i + 1) % len(P)])
        e = b - a
        ln = e.length
        if ln < 3.0:
            continue
        d = e / ln
        n = Vector((-d.y, d.x))                 # CCW outline: inward
        t = 1.5
        while t < ln - 1.5:
            p = a + d * t + n * (EDGE / 2)
            u, v = lot.uv(p)
            gap = (du0 - 2.0 < u < du1 + 2.0 and abs(v - info['v_exit']) < 8) or (w and w['u'][0] - 1.0 < u < w['u'][1] + 1.0)
            if not gap and L.inpoly(p.x, p.y, P) and L.dpoly(p.x, p.y, P) > .8 and _zone(lot, info, p) == 'green':
                if k_all % 12 == 6:
                    put('LAMP27_road', p, math.atan2(n.y, n.x), 'lamp', 'road')
                elif k_all % 7 == 3:
                    put('TREE27_round', p, (t * 3.1) % 6.28, 'tree', 'round')
                else:
                    put('TREE27_hedge', p, math.atan2(d.y, d.x), 'tree', 'hedge')
                k_all += 1
            t += 2.4
    # entrance: two gates 9 m in (post on the left of each lane, arm along local +Y across it), booth beside the
    # exit lane on the side away from the path, P sign at the mouth on the entry side
    sgn = info['sgn']
    inward = V * (-sgn)
    left = Vector((-inward.y, inward.x))
    mid = lot.xy((du0 + du1) / 2, info['v_exit'] - sgn * 9.0)
    post_in, post_out = mid + left * (AISLE / 2 - .3), mid - left * (AISLE / 2 - .3)
    put('PROP27_gate', post_in, math.atan2(left.x, -left.y), 'prop', 'gate')          # arm toward -left
    put('PROP27_gate', post_out, math.atan2(-left.x, left.y), 'prop', 'gate')         # arm toward +left
    # pay booth: beside the exit lane at the gates, else in the planting strip at the mouth (first green spot)
    mouth = lot.xy((du0 + du1) / 2, info['v_exit'] - sgn * 1.25)
    for q in [mid - left * (AISLE / 2 + 1.4), mid + left * (AISLE / 2 + 1.4)] + \
             [mouth + left * s_ * (AISLE / 2 + k) for k in (1.5, 3.0, 4.5) for s_ in (-1, 1)]:
        if _zone(lot, info, q) == 'green' and L.dpoly(q.x, q.y, P) > .9:
            put('PROP27_booth', q, math.atan2(inward.y, inward.x), 'prop', 'booth')
            break
    for side in (1, -1):
        ps = lot.xy((du0 + du1) / 2, info['v_exit'] - sgn * 1.3) + left * side * (AISLE / 2 + 1.0)
        if _zone(lot, info, ps) == 'green':
            put('PROP27_psign', ps, math.atan2(-inward.y, -inward.x), 'prop', 'psign')
            break
    R['kit'] = cnt
    info['gates'] = [(post_in.x, post_in.y), (post_out.x, post_out.y)]

    def pt3(u, v):
        p = lot.xy(u, v)
        return [round(p.x, 2), round(p.y, 2), round(z_at(p), 2)]
    s = info['spine']
    net = dict(osm_way=lot.id, name=lot.name, outline=[[round(x, 2), round(y, 2)] for x, y in P], frame_deg=round(lot.deg, 2),
               stall_m=[BAY_W, BAY_D], aisle_m=AISLE, spines=[], aisles=[], stalls=[],
               walk=dict(width=WALK, pts=[pt3(sum(w['u']) / 2, w['v'][0]), pt3(sum(w['u']) / 2, w['v'][1])]) if w else None)
    for si, x in enumerate(info['spines']):
        rs = sorted(x['rows'])
        v0, v1 = rows[rs[0]] + BAY_D, rows[rs[-1]] + BAY_D + AISLE
        if x is s:
            v0, v1 = (info['v_exit'], v1) if sgn < 0 else (v0, info['v_exit'])
        net['spines'].append(dict(id='S%d' % si, width=AISLE, two_way=True, pts=[pt3(x['u'] + AISLE / 2, v0), pt3(x['u'] + AISLE / 2, v1)]))
    for r in lot.plan['served']:
        a, b = info['aisle_ext'][r]
        vc = rows[r] + BAY_D + AISLE / 2
        net['aisles'].append(dict(id='A%d' % r, width=AISLE, two_way=True, pts=[pt3(a, vc), pt3(b, vc)],
                                  joins=[dict(spine='S%d' % si, at=pt3(x['u'] + AISLE / 2, vc)) for si, x in enumerate(info['spines']) if r in x['rows']]))
    for bb in info['bays']:
        if bb['kind'] == 'bay':
            lo, hi, acc = bb['u'], bb['u'] + BAY_W, False
        elif bb['kind'] == 'acc_slot' and bb['acc_u'][0] - 1e-3 <= bb['u'] + BAY_W / 2 <= bb['acc_u'][1] + 1e-3:
            lo, hi, acc = bb['acc_u'][0], bb['acc_u'][1], True
        else:
            continue
        cs = [lot.xy(lo, bb['va']), lot.xy(hi, bb['va']), lot.xy(hi, bb['vb']), lot.xy(lo, bb['vb'])]
        front = bb['vb'] if bb['side'] == 0 else bb['va']
        net['stalls'].append(dict(id='%s%d_%d_%d' % ('H' if acc else 'P', bb['r'], bb['side'], int(round(lo * 10))), aisle='A%d' % bb['r'],
                                  accessible=acc, corners=[[round(p.x, 2), round(p.y, 2)] for p in cs], entry=pt3((lo + hi) / 2, front),
                                  inward=[round(-(V if bb['side'] == 0 else -V).x, 4), round(-(V if bb['side'] == 0 else -V).y, 4)]))
    ln = info['lane']
    far = max(info['reach'].values())
    net['driveway'] = dict(id='D0', width=AISLE, two_way=True, spine='S%d' % info['spines'].index(s),
                           pts=[pt3((du0 + du1) / 2, info['v_exit'] - sgn * 0.0), pt3((du0 + du1) / 2, info['v_exit'] + sgn * far)],
                           lane=ln[1], lane_point=[round(c, 2) for c in ln[2]], lane_s=ln[3], lane_index=ln[5], lane_dist_m=round(ln[0], 2),
                           turn_in='left', turn_out='left', entry_lane_side='left of the inward direction',
                           gates=[[round(a, 2), round(b, 2)] for a, b in info['gates']],
                           gates_note='barrier arms are operable (raised for a vehicle); the hidden test treats them as open')
    net['counts'] = dict(stalls=sum(1 for x in net['stalls'] if not x['accessible']), accessible=sum(1 for x in net['stalls'] if x['accessible']))
    net['zone_m2'] = {k: round(v, 1) for k, v in info['zone_m2'].items()}
    info['net'] = net


def _write_net(path, rn, net):
    if rn is None:
        return 'roadnet json missing'
    rn['parking'] = net
    rn['parking_note'] = ('pass 7: surface car parks (the OSM outline is the only source). aisles / spines two-way 6 m; '
                          'stalls 2.5 x 5.0 m (accessible 3.5 m + 1.5 m transfer zone); the driveway joins the kerb lane '
                          '(left in, left out, left-hand traffic).')
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(rn, fh, ensure_ascii=False, separators=(',', ':'))
    return dict(lots=len(net), stalls=sum(len(n['stalls']) for n in net), aisles=sum(len(n['aisles']) for n in net))
