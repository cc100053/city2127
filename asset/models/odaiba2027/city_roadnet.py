"""Pass 6 (2026-12-13): the 2027 road network as data, and the Fuji TV underpass.

One source for both the drawn roads and the future car simulation: OpenStreetMap car ways (osm_2027.json, ODbL; tags
kept: highway, lanes, oneway, bridge, tunnel, layer, access, service, junction, maxspeed, turn:lanes) projected with
the masterplan's scaled Web Mercator (z27_kit.lonlat_xy). Each way is sampled every 2 m and snapped sideways onto the
carriageway the city draws (road / asphalt / paint faces of the street and lot meshes), so its lanes lie on the drawn
asphalt; z comes from the same faces. Japan drives on the left: a two-way road's forward lanes are on the left of its
direction, lane 0 is the kerb (left-most) lane of its direction.

Fuji TV (team lead 2026-12-13): the 2027 building keeps the 2127 civic frame (1.35 x, 75 m south of the real FCG
building), so it stands on the real 首都高速湾岸線 / 東京湾岸道路 (国道357) corridor. A detour is impossible (DiverCity
to the south, AQUA CiTY to the north), so the corridor goes under it: the 台場アンダーパス (not real; the name is ours).
All motorway / trunk carriageways and links between the cross streets east and west of Fuji drop at 6 % into a
cut-and-cover box (road at ZB, 5.5 m clear under the lid), under both cross streets (which stay at grade on the lid)
and under Fuji; open ramps with retaining walls and parapets beyond. The six at-grade junctions on that stretch go
(turning traffic uses the next junctions outside the portals); the cross streets keep running over the box.

Output: odaiba2027_roadnet.json (roads, lanes with next lanes and turn classes, nodes, the underpass, the sea-plane
mask for the open ramps -- the app's sea plane sits at -0.8 and must not be drawn inside them), the underpass meshes
(city file, group 'roads': floor, walls, lid, portals; detail file: lane paint, tunnel lights) and a report.
"""
import json
import math
import os

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
OSM_PATH = os.path.join(HERE, 'osm_2027.json')
OUT_PATH = os.path.join(HERE, 'odaiba2027_roadnet.json')
EXTENT = (-750.0, 907.0, -1337.0, 535.0)              # the city ground
ROADISH = ('z27_road', 'z27_asphalt', 'z27_paint')
COR = ('motorway', 'motorway_link', 'trunk', 'trunk_link')
LARGE_OK = ('motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
            'tertiary', 'tertiary_link')
LANE_W = {'motorway': 3.5, 'motorway_link': 3.5, 'trunk': 3.25, 'trunk_link': 3.25, 'primary': 3.25, 'secondary': 3.0,
          'tertiary': 3.0, 'service': 2.75}
SPEED = {'motorway': 80, 'motorway_link': 40, 'trunk': 60, 'trunk_link': 40, 'primary': 50, 'secondary': 50,
         'secondary_link': 40, 'tertiary': 40, 'tertiary_link': 30, 'unclassified': 30, 'residential': 30, 'service': 20}
STEP = 2.0
# underpass
ZB = -6.6            # road surface in the box
LID_SOFFIT = ZB + 5.5
GRADE = .06
BOX_PAD = 4.0        # beyond the Fuji footprint / cross-street strip, along the axis
LAST_TG = None
LID_CLEAR = 4.5     # pass 8: a lid street's half width (3.6) + 0.9 m clear of an open ramp / its parapet
TUNNEL_NAME = '台場アンダーパス'


def _lw(h):
    return LANE_W.get(h, 3.0)


def _lanes(t):
    h = t.get('highway')
    one = t.get('oneway') in ('yes', '1', 'true', '-1') or t.get('junction') == 'roundabout' or h in ('motorway', 'motorway_link')
    try:
        n = int(str(t.get('lanes', '')).split(';')[0])
    except ValueError:
        n = 0
    if one:
        if not n:
            n = {'motorway': 2, 'trunk': 2, 'primary': 2}.get(h, 1)
        return n, 0, t.get('oneway') == '-1'
    if not n:
        n = 4 if h in ('trunk', 'primary') else 2
    f = int(t.get('lanes:forward', 0) or 0) or (n + 1) // 2
    b = int(t.get('lanes:backward', 0) or 0) or max(1, n - f)
    return f, b, False


# ---------------------------------------------------------------------------------------------- surfaces
class Surf:
    """BVH over the drawn road faces (street, lot and court meshes: materials ROADISH) and over all ground-ish faces."""

    def __init__(self):
        rv, rf, gv, gf = [], [], [], []
        for o in bpy.data.objects:
            if o.type != 'MESH' or not o.name.startswith(('Z27_', 'D27_')):
                continue
            g = o.get('z27_group', '')
            # D27_ detail: the raised kerbs and median kerbs (D27_granite) sit there, over the road mesh; their top
            # faces end a carriageway run (ground BVH only, never road)
            if not (o.name.endswith(('_roads', '_ground')) or g in ('roads', 'ground', 'hotels') or o.name.startswith('D27_')):
                continue
            me = o.data
            mw = o.matrix_world
            mats = [m.name if m else '' for m in me.materials]
            vs = [mw @ v.co for v in me.vertices]
            br, bg = len(rv), len(gv)
            rv += vs
            gv += vs
            for p in me.polygons:
                if p.normal.z < .5:
                    continue
                m = mats[p.material_index] if p.material_index < len(mats) else ''
                gf.append([bg + i for i in p.vertices])
                if m.startswith(ROADISH):
                    rf.append([br + i for i in p.vertices])
        self.road = BVHTree.FromPolygons(rv, rf, all_triangles=False)
        self.ground = BVHTree.FromPolygons(gv, gf, all_triangles=False)

    def hits(self, bvh, x, y, z0=60.0):
        out, o = [], Vector((x, y, z0))
        for _ in range(6):
            loc, _n, _i, _d = bvh.ray_cast(o, Vector((0, 0, -1)), 200.0)
            if loc is None:
                break
            out.append(loc.z)
            o = loc - Vector((0, 0, .05))
        return out

    def road_z(self, x, y, high=False):
        h = self.hits(self.road, x, y)
        if not h:
            return None
        h = [z for z in h if z > -1.0] or h
        return h[0] if high else h[-1]

    def ground_z(self, x, y):
        h = self.hits(self.ground, x, y)
        h = [z for z in h if -1.0 < z < 3.0]
        return h[0] if h else None


# ---------------------------------------------------------------------------------------------- ways
def _resample(pts, step):
    out = [Vector(pts[0])]
    acc = [0.0]
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        L = (b - a).length
        n = max(1, int(math.ceil(L / step)))
        for k in range(1, n + 1):
            out.append(a.lerp(b, k / n))
            acc.append(acc[-1] + L / n)
    return out, acc


def _inb(p):
    return EXTENT[0] <= p[0] <= EXTENT[1] and EXTENT[2] <= p[1] <= EXTENT[3]


class Way:
    def __init__(self, rec):
        self.id = rec['id']
        self.t = rec['tags']
        self.h = self.t.get('highway')
        self.node_ids = rec['nodes']
        self.raw = rec['pts']
        self.nf, self.nb, rev = _lanes(self.t)
        if rev:                                   # oneway=-1: draw it the other way
            self.raw = self.raw[::-1]
            self.node_ids = self.node_ids[::-1]
        self.lw = _lw(self.h)
        self.corridor = self.h in COR
        self.layer = int(self.t.get('layer', '0') or 0) if str(self.t.get('layer', '0')).lstrip('-').isdigit() else 0
        self.bridge = self.t.get('bridge') not in (None, 'no')
        self.tunnel = self.t.get('tunnel') not in (None, 'no')

    def sample(self):
        """2 m samples; node index -> sample index."""
        self.P, self.S = [], []
        self.node_at = {}
        for i in range(len(self.raw)):
            if i == 0:
                self.P.append(Vector(self.raw[0]))
                self.S.append(0.0)
                self.node_at[0] = 0
                continue
            a, b = Vector(self.raw[i - 1]), Vector(self.raw[i])
            L = (b - a).length
            n = max(1, int(math.ceil(L / STEP)))
            for k in range(1, n + 1):
                self.P.append(a.lerp(b, k / n))
                self.S.append(self.S[-1] + L / n)
            self.node_at[i] = len(self.P) - 1
        n = len(self.P)
        self.T = []
        for k in range(n):
            a, b = self.P[max(0, k - 1)], self.P[min(n - 1, k + 1)]
            d = (b - a)
            self.T.append(d.normalized() if d.length > 1e-6 else Vector((1, 0)))
        self.N = [Vector((-t.y, t.x)) for t in self.T]      # left normal
        self.W = (self.nf + self.nb) * self.lw


def _runs(flags, step, tol=2):
    """Contiguous True runs in a lateral scan (gaps <= tol samples bridged); returns [(a, b)] in metres."""
    runs, cur, gap = [], None, 0
    for i, f in flags:
        if f:
            if cur is None:
                cur = [i, i]
            cur[1] = i
            gap = 0
        elif cur is not None:
            gap += 1
            if gap > tol:
                runs.append(cur)
                cur, gap = None, 0
    if cur is not None:
        runs.append(cur)
    return [(a * step, b * step) for a, b in runs]


def snap(way, S):
    """Sideways offset of the lanes' centre onto the drawn carriageway, its usable width, z, and on-mesh flags."""
    n = len(way.P)
    reach = way.W / 2 + 12.0
    st = .25                    # pass 6: a 0.25-0.5 m median kerb must not fall between two samples
    ks = list(range(-int(reach / st), int(reach / st) + 1))
    off = [None] * n
    wid = [way.W] * n
    down = Vector((0, 0, -1))

    def carriage(x, y, z0):
        # pass 6 fix: carriageway only where the road face is the top surface (a raised granite kerb or median over
        # the road mesh ends the run; before, the scan saw through it and merged both carriageways)
        r = S.road.ray_cast(Vector((x, y, z0)), down, 200.0)[0]
        if r is None:
            return False
        g = S.ground.ray_cast(Vector((x, y, z0)), down, 200.0)[0]
        return g is None or g.z <= r.z + .05

    meas = []
    for k in range(n):
        p, nn = way.P[k], way.N[k]
        if not _inb(p):
            meas.append(None)
            continue
        if way.bridge or way.layer > 0:
            z0 = 60.0
        else:
            # surface road: look from just above it, not from the sky (a viaduct deck over it is not its carriageway)
            zr = S.road_z(p.x, p.y, high=False)
            z0 = (zr if zr is not None else 0.0) + 2.5
        flags = [(i, carriage(p.x + nn.x * i * st, p.y + nn.y * i * st, z0)) for i in ks]
        runs = _runs(flags, st, tol=0)
        best = None
        for a, b in runs:
            if a <= 0 <= b:
                best = (a, b)
                break
        if best is None and runs:
            a, b = min(runs, key=lambda r: min(abs(r[0]), abs(r[1])))
            if min(abs(a), abs(b)) <= 8.0:
                best = (a, b)
        if best is None:
            meas.append(None)
            continue
        a, b = best
        meas.append((a - st / 2, b + st / 2))
    # pass 6: a drawn carriageway narrower than OSM's lane count carries the lanes that fit (>= 2.75 m each);
    # the OSM count stays in the road record (lanes_osm)
    way.meas = meas
    ws = sorted(m[1] - m[0] for m in meas if m and m[1] - m[0] >= 2.5)
    # where a broken median lets the run spill into the opposite carriageway, judge by the unmerged samples
    narrow = [x for x in ws if x <= way.W + 3.5]
    if len(narrow) >= .2 * len(ws):
        ws = narrow
    way.lanes_osm = (way.nf, way.nb)
    if ws:
        med_w = ws[len(ws) // 10]       # 10th percentile: junction flares must not lend the lanes their width, and a
        # local narrowing (channelising island, pinch point) must not carry more lanes than it holds (drive test)
        fit = max(1, int((med_w + .3) // 2.75))
        tot = way.nf + way.nb
        if fit < tot:
            if way.nb == 0:
                way.nf = fit
            else:
                fit = max(2, fit)
                nf = max(1, round(fit * way.nf / tot))
                way.nf, way.nb = nf, max(1, fit - nf)
            way.W = (way.nf + way.nb) * way.lw
            wid = [way.W] * n
    for k in range(n):
        if not meas[k]:
            continue
        a, b = meas[k]
        W = way.W
        if b - a >= W:
            off[k] = min(max(0.0, a + W / 2), b - W / 2)
        else:
            off[k] = (a + b) / 2
            wid[k] = max(b - a, 2.0 * (way.nf + way.nb) + .5)
    # smooth: fill short holes, median then mean over +-6 m
    good = [k for k in range(n) if off[k] is not None]
    way.on = [off[k] is not None for k in range(n)]
    if not good:
        way.off = [0.0] * n
        way.wid = wid
        return
    filled = []
    for k in range(n):
        if off[k] is not None:
            filled.append(off[k])
        else:
            prev = max((g for g in good if g < k), default=None)
            nxt = min((g for g in good if g > k), default=None)
            if prev is not None and nxt is not None:
                t = (k - prev) / (nxt - prev)
                filled.append(off[prev] * (1 - t) + off[nxt] * t)
            else:
                filled.append(off[prev if prev is not None else nxt])
    med = [sorted(filled[max(0, k - 3):k + 4])[len(filled[max(0, k - 3):k + 4]) // 2] for k in range(n)]
    way.off = [sum(med[max(0, k - 2):k + 3]) / len(med[max(0, k - 2):k + 3]) for k in range(n)]
    way.wid = wid


# ---------------------------------------------------------------------------------------------- underpass design
def _poly_dist(p, poly):
    best = 1e9
    for a, b in zip(poly, poly[1:] + poly[:1]):
        a, b = Vector(a), Vector(b)
        e = b - a
        t = max(0.0, min(1.0, (p - a).dot(e) / e.length_squared))
        best = min(best, (a + e * t - p).length)
    return best


def _inpoly(p, poly):
    x, y = p[0], p[1]
    ins = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / ((y2 - y1) or 1e-12) + x1:
            ins = not ins
    return ins


class Underpass:
    """Axis frame (s along the corridor, l across), the plateau (box) s-range and the profile z(s)."""

    def __init__(self, ways, fuji_poly, S, rep):
        self.fuji = [tuple(p) for p in fuji_poly]
        cen = sum((Vector(p) for p in self.fuji), Vector((0, 0))) / len(self.fuji)
        near = [p for w in ways if w.h == 'motorway' for p in w.P if _poly_dist(p, self.fuji) < 200]
        mx = sum(p.x for p in near) / len(near)
        my = sum(p.y for p in near) / len(near)
        sxx = sum((p.x - mx) ** 2 for p in near)
        syy = sum((p.y - my) ** 2 for p in near)
        sxy = sum((p.x - mx) * (p.y - my) for p in near)
        ang = .5 * math.atan2(2 * sxy, sxx - syy)
        self.u = Vector((math.cos(ang), math.sin(ang)))
        self.v = Vector((-self.u.y, self.u.x))
        self.o = Vector((mx, my)) + self.u * (cen - Vector((mx, my))).dot(self.u)
        self.rep = rep
        self.S = S

    def sl(self, p):
        d = Vector((p[0], p[1])) - self.o
        return d.dot(self.u), d.dot(self.v)

    def xy(self, s, l):
        return self.o + self.u * s + self.v * l

    def design(self, ways):
        cor = [w for w in ways if w.corridor]
        # lateral band of the corridor next to Fuji
        ls = [self.sl(w.P[k] + w.N[k] * w.off[k])[1] for w in cor for k in range(len(w.P))
              if _poly_dist(w.P[k], self.fuji) < 60 and w.h in ('motorway', 'trunk')]
        self.l0, self.l1 = min(ls) - 6, max(ls) + 6
        # Fuji footprint inside the band, along s
        ss = []
        F = self.fuji
        for i in range(len(F)):
            a, b = Vector(F[i]), Vector(F[(i + 1) % len(F)])
            for k in range(41):
                q = a.lerp(b, k / 40)
                s, l = self.sl(q)
                if self.l0 <= l <= self.l1:
                    ss.append(s)
        # interior grid (the footprint can span the band entirely)
        xs = [p[0] for p in F]
        ys = [p[1] for p in F]
        for i in range(31):
            for j in range(31):
                q = (min(xs) + (max(xs) - min(xs)) * i / 30, min(ys) + (max(ys) - min(ys)) * j / 30)
                if _inpoly(q, F):
                    s, l = self.sl(q)
                    if self.l0 <= l <= self.l1:
                        ss.append(s)
        lo, hi = min(ss) - BOX_PAD, max(ss) + BOX_PAD
        # cross streets over the band within 120 m of the box: the box runs under them as well
        self.cross = []
        for w in ways:
            if w.corridor:
                continue
            for k in range(len(w.P)):
                c = w.P[k] + w.N[k] * w.off[k]
                s, l = self.sl(c)
                if self.l0 - 4 <= l <= self.l1 + 4 and lo - 120 <= s <= hi + 120:
                    self.cross.append((w, k, s))
        cs = [s for _w, _k, s in self.cross]
        if cs:
            # widen the plateau to every cross street sample near it (+ half width + pad)
            for w, k, s in self.cross:
                hw = w.wid[k] / 2 + 3.5
                lo = min(lo, s - hw - BOX_PAD)
                hi = max(hi, s + hw + BOX_PAD)
        self.lo, self.hi = lo, hi
        zs = []
        for s in (lo, hi):
            for l in (self.l0 + 5, (self.l0 + self.l1) / 2, self.l1 - 5):
                p = self.xy(s, l)
                z = self.S.road_z(p.x, p.y)
                if z is not None:
                    zs.append(z)
        self.zs = sorted(zs)[len(zs) // 2] if zs else 0.1
        self.L = (self.zs - ZB) / GRADE
        self.a, self.b = lo - self.L, hi + self.L
        self.rep['underpass'] = dict(name=TUNNEL_NAME, axis_deg=round(math.degrees(math.atan2(self.u.y, self.u.x)), 2),
                                    origin=[round(self.o.x, 1), round(self.o.y, 1)], band_l=[round(self.l0, 1), round(self.l1, 1)],
                                    box_s=[round(lo, 1), round(hi, 1)], box_len_m=round(hi - lo, 1), ramp_len_m=round(self.L, 1),
                                    grade=GRADE, floor_z=ZB, lid_soffit_z=LID_SOFFIT, clear_m=round(LID_SOFFIT - ZB, 2),
                                    surface_z=round(self.zs, 2), cross_streets=sorted({w.id for w, _k, _s in self.cross}))

    def z(self, s, zsurf):
        if self.lo <= s <= self.hi:
            return ZB
        d = self.lo - s if s < self.lo else s - self.hi
        return min(zsurf, ZB + GRADE * d)

    def in_zone(self, p, pad=0.0):
        s, l = self.sl(p)
        return self.a - pad <= s <= self.b + pad and self.l0 - 90 <= l <= self.l1 + 90

    def straighten(self, ways):
        """Inside the zone the corridor lanes leave the old surface: their sideways offset is interpolated across it
        (the snap there would catch forecourt or lot pieces)."""
        for w in ways:
            if not w.corridor:
                continue
            ks = [k for k in range(len(w.P)) if self.in_zone(w.P[k], 2.0)]
            if not ks:
                continue
            zone = set(ks)
            out = [k for k in range(len(w.P)) if k not in zone]
            for k in ks:
                prev = max((g for g in out if g < k), default=None)
                nxt = min((g for g in out if g > k), default=None)
                if prev is not None and nxt is not None:
                    t = (k - prev) / (nxt - prev)
                    w.off[k] = w.off[prev] * (1 - t) + w.off[nxt] * t
                elif prev is not None or nxt is not None:
                    w.off[k] = w.off[prev if prev is not None else nxt]
                w.wid[k] = w.W
                w.on[k] = True


# ---------------------------------------------------------------------------------------------- network
def build_network(ways, S, U, rep):
    """Lanes per way piece between graph nodes, lane z, connections. Returns the JSON dict."""
    cnt = {}
    for w in ways:
        for nid in w.node_ids:
            cnt[nid] = cnt.get(nid, 0) + 1
    roads, lanes, nodes = [], [], {}
    lane_ends = {}         # node id -> list of (lane dict, 'in'|'out')
    unmodelled, gaps = [], []
    for w in ways:
        cuts = sorted({0, len(w.raw) - 1} | {i for i, nid in enumerate(w.node_ids) if cnt.get(nid, 0) > 1})
        for ci in range(len(cuts) - 1):
            i0, i1 = w.node_at[cuts[ci]], w.node_at[cuts[ci + 1]]
            ks = list(range(i0, i1 + 1))
            if len(ks) < 2:
                continue
            if not any(_inb(w.P[k]) for k in ks):
                continue
            rid = f'R{w.id}_{ci}'
            n0, n1 = w.node_ids[cuts[ci]], w.node_ids[cuts[ci + 1]]
            # z of the centre line
            under = []
            zc, onm = [], []
            for k in ks:
                c = w.P[k] + w.N[k] * w.off[k]
                zsurf = S.road_z(c.x, c.y, high=w.layer > 0 or w.bridge)
                inz = w.corridor and U is not None and U.in_zone(c)
                if inz:
                    s, _l = U.sl(c)
                    z = U.z(s, zsurf if zsurf is not None else U.zs)
                    under.append(z < (zsurf if zsurf is not None else U.zs) - .05)
                    onm.append(True)
                else:
                    z = zsurf
                    under.append(False)
                    onm.append(zsurf is not None and w.on[k])
                zc.append(z)
            ratio = sum(onm) / len(onm)
            inside = sum(1 for k in ks if _inb(w.P[k])) / len(ks)
            seg_len = w.S[ks[-1]] - w.S[ks[0]]
            if ratio < .5:
                unmodelled.append(dict(road=rid, osm=w.id, highway=w.h, length_m=round(seg_len, 1), on_mesh=round(ratio, 2)))
                continue
            # fill z holes
            good = [i for i, z in enumerate(zc) if z is not None]
            for i in range(len(zc)):
                if zc[i] is None:
                    j = min(good, key=lambda g: abs(g - i))
                    zc[i] = zc[j]
            hole = []
            for i, ok in enumerate(onm):
                if not ok:
                    hole.append(i)
                elif hole:
                    gaps.append(dict(road=rid, from_m=round(w.S[ks[hole[0]]] - w.S[ks[0]], 1), len_m=round(len(hole) * STEP, 1)))
                    hole = []
            if hole:
                gaps.append(dict(road=rid, from_m=round(w.S[ks[hole[0]]] - w.S[ks[0]], 1), len_m=round(len(hole) * STEP, 1)))
            level = 'underpass' if any(under) else ('bridge' if w.bridge or w.layer > 0 else ('tunnel' if w.tunnel or w.layer < 0 else 'surface'))
            road = dict(id=rid, osm=w.id, highway=w.h, name=w.t.get('name'), oneway=w.nb == 0, lanes_f=w.nf, lanes_b=w.nb,
                        lanes_osm=list(getattr(w, 'lanes_osm', (w.nf, w.nb))),
                        lane_w=w.lw, layer=w.layer, bridge=w.bridge, tunnel=w.tunnel or any(under), level=level,
                        access=w.t.get('access'), service=w.t.get('service'), junction=w.t.get('junction'),
                        maxspeed=int(str(w.t.get('maxspeed', SPEED.get(w.h, 30))).split()[0]) if str(w.t.get('maxspeed', SPEED.get(w.h, 30))).split()[0].isdigit() else SPEED.get(w.h, 30),
                        large=w.h in LARGE_OK, narrow=w.nb > 0 and min(w.wid[k] for k in ks) < 2 * (1.9 + .5),
                        nodes=[n0, n1], length_m=round(seg_len, 1), on_mesh=round(ratio, 3),
                        centre=[[round(c.x, 2), round(c.y, 2), round(z, 2)] for c, z in
                                ((w.P[k] + w.N[k] * w.off[k], zc[i]) for i, k in enumerate(ks))][::2] + [None])
            road['centre'] = [p for p in road['centre'] if p]
            roads.append(road)
            for nid, k in ((n0, ks[0]), (n1, ks[-1])):
                if nid not in nodes:
                    nodes[nid] = dict(id=nid, x=round(w.P[k].x, 2), y=round(w.P[k].y, 2), degree=cnt.get(nid, 1), roads=[])
                nodes[nid]['roads'].append(rid)
            # lanes
            for direction, nl in ((1, w.nf), (-1, w.nb)):
                for li in range(nl):
                    pts = []
                    for i, k in enumerate(ks):
                        wd = w.wid[k]
                        lw = min(w.lw, (wd - .7) / max(1, w.nf + w.nb))     # 0.35 m clear of each kerb
                        if direction == 1:
                            lat = w.off[k] + (w.nf + w.nb) * lw / 2 - (li + .5) * lw
                        else:
                            lat = w.off[k] - (w.nf + w.nb) * lw / 2 + (li + .5) * lw
                        c = w.P[k] + w.N[k] * lat
                        z = zc[i]
                        if not under[i]:
                            zz = S.road_z(c.x, c.y, high=w.layer > 0 or w.bridge)
                            if zz is not None and abs(zz - z) < 1.5:
                                z = zz
                        pts.append((c.x, c.y, z, lw))
                    if direction == -1:
                        pts = pts[::-1]
                    lane = dict(id=f'{rid}{"F" if direction == 1 else "B"}{li}', road=rid, dir=direction, index=li,
                                width=round(sum(p[3] for p in pts) / len(pts), 2),
                                pts=[[round(p[0], 2), round(p[1], 2), round(p[2], 2)] for p in pts], next=[], turn={},
                                large=road['large'], level=level)
                    lanes.append(lane)
                    a, b = (n0, n1) if direction == 1 else (n1, n0)
                    lane_ends.setdefault(a, []).append((lane, 'out', road))
                    lane_ends.setdefault(b, []).append((lane, 'in', road))
    rep['roads'] = len(roads)
    rep['lanes'] = len(lanes)
    rep['unmodelled_pieces'] = len(unmodelled)
    rep['unmodelled_m'] = round(sum(u['length_m'] for u in unmodelled))
    rep['gaps'] = len(gaps)
    rep['gaps_m'] = round(sum(g['len_m'] for g in gaps))
    return dict(roads=roads, lanes=lanes, nodes=nodes, lane_ends=lane_ends, unmodelled=unmodelled, gaps=gaps)


def _heading(pts, at_end):
    if at_end:
        a, b = Vector(pts[max(0, len(pts) - 4)][:2]), Vector(pts[-1][:2])
    else:
        a, b = Vector(pts[0][:2]), Vector(pts[min(len(pts) - 1, 3)][:2])
    d = b - a
    return d.normalized() if d.length > 1e-6 else Vector((1, 0))


def _bez(p0, t0, p1, t1, z0, z1):
    L = (p1 - p0).length
    c0, c1 = p0 + t0 * (L / 3), p1 - t1 * (L / 3)
    n = max(2, int(L / 1.0))
    out = []
    for i in range(n + 1):
        t = i / n
        q = p0 * (1 - t) ** 3 + c0 * 3 * t * (1 - t) ** 2 + c1 * 3 * t * t * (1 - t) + p1 * t ** 3
        out.append([round(q.x, 2), round(q.y, 2), round(z0 + (z1 - z0) * t, 2)])
    return out


def _plen(pts):
    return sum((Vector(a) - Vector(b)).length for a, b in zip(pts, pts[1:]))


def _trim(pts, s, at_end):
    """Cut length s (m) off one end of a polyline [[x, y, z], ...]."""
    if s <= 0 or len(pts) < 2:
        return pts
    P = [Vector(p) for p in (pts[::-1] if at_end else pts)]
    acc = 0.0
    for i in range(len(P) - 1):
        L = (P[i + 1] - P[i]).length
        if acc + L >= s:
            q = P[i].lerp(P[i + 1], (s - acc) / L if L > 1e-9 else 0.0)
            out = [q] + P[i + 1:]
            out = [[round(v.x, 2), round(v.y, 2), round(v.z, 2)] for v in out]
            return out[::-1] if at_end else out
        acc += L
    return pts


def connect(net, U, rep):
    """Lane-to-lane links at every node. Through nodes (two pieces) join lane i to lane i (kerb-aligned); junctions get
    turn classes (left / straight / right, no U-turn) with Japan's lane rules (left turns from the kerb lane, right
    turns from the off-side lane) and a Bezier connector lane. Corridor and other roads meeting inside the underpass
    zone at different levels are not joined (removed junctions)."""
    removed, conn = [], []
    cut_nodes = set()
    for nid, ends in net['lane_ends'].items():
        ins = [(ln, r) for ln, io, r in ends if io == 'in']
        outs = [(ln, r) for ln, io, r in ends if io == 'out']
        rids = {r['id'] for _ln, _io, r in ends}
        levels = {}
        for ln, _io, r in ends:
            zz = ln['pts'][-1][2] if _io == 'in' else ln['pts'][0][2]
            levels.setdefault(r['id'], zz)
        if levels and max(levels.values()) - min(levels.values()) > 1.0:
            cut_nodes.add(nid)
            nd = net['nodes'].get(nid)
            removed.append(dict(node=nid, at=[nd['x'], nd['y']] if nd else None, roads=sorted(rids),
                                levels={k: round(v, 2) for k, v in levels.items()}))
        nd = net['nodes'].get(nid)
        if len(rids) == 1 and nd and nd['degree'] == 1:
            # a real dead end of a two-way street (OSM node used by one way only): turnaround (three-point turn /
            # turning bulb) from every arriving lane to the kerb lane going back; no connector geometry
            nd['turnaround'] = True
            for li, ri in ins:
                for lo, ro in outs:
                    if lo['index'] == 0 and lo['dir'] != li['dir']:
                        li['next'].append(lo['id'])
                        li['turn'][lo['id']] = 'turnaround'
            continue
        for li, ri in ins:
            hin = _heading(li['pts'], True)
            zin = li['pts'][-1][2]
            for lo, ro in outs:
                if ro['id'] == ri['id'] and ri['oneway'] is False and lo['dir'] != li['dir']:
                    continue                                  # U-turn on the same road
                zout = lo['pts'][0][2]
                if abs(zout - zin) > 1.0:
                    continue
                hout = _heading(lo['pts'], False)
                ang = math.degrees(math.atan2(hin.x * hout.y - hin.y * hout.x, hin.dot(hout)))
                if abs(ang) > 150:
                    continue
                turn = 'straight' if abs(ang) < 35 else ('left' if ang > 0 else 'right')
                n_in = ri['lanes_f'] if li['dir'] == 1 else ri['lanes_b']
                n_out = ro['lanes_f'] if lo['dir'] == 1 else ro['lanes_b']
                if len(rids) <= 2 and len(outs) <= n_out:          # through node: lane i -> lane i
                    ok = lo['index'] == min(li['index'], n_out - 1) or (li['index'] >= n_out and lo['index'] == n_out - 1) \
                        or (n_out > n_in and li['index'] == n_in - 1 and lo['index'] >= n_in - 1)
                elif turn == 'straight':
                    ok = lo['index'] == min(li['index'], n_out - 1)
                elif turn == 'left':
                    ok = li['index'] == 0 and lo['index'] == 0
                else:
                    ok = li['index'] == n_in - 1 and lo['index'] == n_out - 1
                if not ok:
                    continue
                li['next'].append(lo['id'])
                li['turn'][lo['id']] = turn
                conn.append((li, lo, turn))
    # pass 6: stop lines. At a junction (3+ roads) every lane ends / starts short of the node by the widest half
    # carriageway there + 1.5 m (3 .. 10 m, at most 40 % of the lane): the turn connectors then run inside the junction
    # box instead of backing up from a lane end that overshot the node
    trimmed = set()
    for nid, ends in net['lane_ends'].items():
        rids = {r['id'] for _ln, _io, r in ends}
        keys = {(ln['id'], io) for ln, io, _r in ends}
        loops = {r['id'] for ln, _io, r in ends if (ln['id'], 'in') in keys and (ln['id'], 'out') in keys}   # a ring: both ends here
        if len(rids) + len(loops) < 3:
            continue
        hw = max((r['lanes_f'] + r['lanes_b']) * r['lane_w'] / 2 for _ln, _io, r in ends)
        sb = max(3.0, min(10.0, hw + 1.5))
        for ln, io, _r in ends:
            key = (ln['id'], io)
            if key in trimmed:
                continue
            trimmed.add(key)
            ln['pts'] = _trim(ln['pts'], min(sb, .4 * _plen(ln['pts'])), at_end=io == 'in')
    # connector geometry for junction turns (a lane's last point -> the next lane's first point)
    connectors = []
    for li, lo, turn in conn:
        p0, p1 = Vector(li['pts'][-1][:2]), Vector(lo['pts'][0][:2])
        if (p1 - p0).length < .3:
            continue
        cid = f"C{li['id']}>{lo['id']}"
        pts = _bez(p0, _heading(li['pts'], True), p1, _heading(lo['pts'], False), li['pts'][-1][2], lo['pts'][0][2])
        connectors.append(dict(id=cid, road='junction', dir=1, index=0, width=min(li['width'], lo['width']), pts=pts,
                               next=[lo['id']], turn={lo['id']: turn}, large=li['large'] and lo['large'], level=li['level'],
                               connector=True))
        li['next'] = [cid if n == lo['id'] else n for n in li['next']]
        li['turn'][cid] = li['turn'].pop(lo['id'])
    net['lanes'] += connectors
    rep['connections'] = len(conn)
    rep['connectors'] = len(connectors)
    rep['removed_junctions'] = removed
    return cut_nodes


def load():
    d = json.load(open(OSM_PATH, encoding='utf-8'))
    return [Way(r) for r in d['car']], d


# ---------------------------------------------------------------------------------------------- underpass geometry
BIN = 8.0


def trough(U, net):
    """Plan of the lowered carriageways: per 4 m bin along the axis, the lateral intervals covered by lowered lanes
    (+ half lane, 0.75 m shoulder); intervals closer than 3 m merge. Returns [(s, [(l0, l1), ...])]."""
    acc = {}
    for ln in net['lanes']:
        if ln['level'] != 'underpass':
            continue
        hw = ln['width'] / 2 + .75
        pts = ln['pts']
        for a, b in zip(pts, pts[1:]):
            # pass 6: every 1 m (segment ends and mid-points only left a lane curving inside a bin outside its walls:
            # city_drive_check body hits on the trough walls)
            nseg = max(2, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]))))
            for j in range(nseg):
                t = j / nseg
                x, y, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t
                if z > U.zs - .08:
                    continue
                s, l = U.sl((x, y))
                i = int(math.floor((s - U.a) / BIN))
                acc.setdefault(i, []).append((l - hw, l + hw))
    # each bin's walls hold the lanes of its neighbours too: the stepped walls never cut a lane at a bin boundary
    acc = {i: acc.get(i - 1, []) + acc[i] + acc.get(i + 1, []) for i in acc}
    bins = []
    for i in sorted(acc):
        iv = sorted(acc[i])
        m = [list(iv[0])]
        for lo, hi in iv[1:]:
            if lo <= m[-1][1] + 3.0:
                m[-1][1] = max(m[-1][1], hi)
            else:
                m.append([lo, hi])
        bins.append((U.a + (i + .5) * BIN, [tuple(v) for v in m]))
    return bins


def _strip_polys(net, roads, extra=3.5):
    """Plan strips (centre line +- half width + sidewalk) of the given road pieces, as segment lists."""
    out = []
    for r in roads:
        c = r['centre']
        hw = (r['lanes_f'] + r['lanes_b']) * r['lane_w'] / 2 + extra
        out.append((r['id'], [(Vector(p[:2]), Vector(q[:2])) for p, q in zip(c, c[1:])], hw))
    return out


def _in_strips(p, strips):
    p = Vector((p[0], p[1]))
    for _rid, segs, hw in strips:
        for a, b in segs:
            e = b - a
            L2 = e.length_squared
            if L2 < 1e-9:
                continue
            t = max(0.0, min(1.0, (p - a).dot(e) / L2))
            if (a + e * t - p).length <= hw:
                return True
    return False


def _groups(iv0, iv1):
    """Pass 8: the trough intervals of two neighbouring bins that overlap, as connected groups ([A at s0], [B at s1]):
    1:1 a carriageway running on, 1:n a split (the median starts at s1), n:1 a merge (it ends at s0)."""
    out, used = [], set()
    for i in range(len(iv0)):
        if i in used:
            continue
        A, B, grow = {i}, set(), True
        while grow:
            grow = False
            for j, b in enumerate(iv1):
                if j not in B and any(iv0[k][0] <= b[1] and b[0] <= iv0[k][1] for k in A):
                    B.add(j)
                    grow = True
            for k, a in enumerate(iv0):
                if k not in A and any(a[0] <= iv1[j][1] and iv1[j][0] <= a[1] for j in B):
                    A.add(k)
                    grow = True
        used |= A
        if B:
            out.append(([iv0[k] for k in sorted(A)], [iv1[j] for j in sorted(B)]))
    return out


class TroughGeo:
    def __init__(self, U, bins):
        self.U, self.bins = U, bins
        self.idx = {round((s - U.a) / BIN - .5): iv for s, iv in bins}
        # pass 8 (2026-12-14): the walls, floor and lid run straight from bin centre to bin centre (s0 -> s1); the
        # old stepped tests (one interval set per 8 m bin) left old lawn over the lanes and holes beside the walls.
        # segs: (s0, s1, groups), split at the two portals so the lid ends exactly at the headwall
        self.segs = []
        for (s0, iv0), (s1, iv1) in zip(bins, bins[1:]):
            if s1 - s0 > BIN * 1.5:
                continue
            gs = _groups(iv0, iv1)
            cut = [s for s in (U.lo, U.hi) if s0 + 1e-6 < s < s1 - 1e-6]
            if not cut:
                self.segs.append((s0, s1, gs))
                continue
            se = cut[0]
            t = (se - s0) / (s1 - s0)
            mid = [(A[0][0] + (B[0][0] - A[0][0]) * t, A[-1][1] + (B[-1][1] - A[-1][1]) * t) for A, B in gs]
            self.segs.append((s0, se, [(A, [m]) for (A, _B), m in zip(gs, mid)]))
            self.segs.append((se, s1, [([m], B) for (_A, B), m in zip(gs, mid)]))

    def _seg_at(self, s):
        for s0, s1, gs in self.segs:
            if s0 <= s <= s1:
                return s0, s1, gs
        return None

    def exact(self, x, y, band=False, pad=0.0):
        """Inside a trough (band=True: anywhere between the outermost walls, medians included), on the same straight
        wall lines the geometry is built on."""
        s, l = self.U.sl((x, y))
        sg = self._seg_at(s)
        if sg is None:
            return False
        s0, s1, gs = sg
        t = (s - s0) / ((s1 - s0) or 1.0)
        if not gs:
            return False
        if band:
            lo = gs[0][0][0][0] + (gs[0][1][0][0] - gs[0][0][0][0]) * t
            hi = gs[-1][0][-1][1] + (gs[-1][1][-1][1] - gs[-1][0][-1][1]) * t
            return lo - pad <= l <= hi + pad
        for A, B in gs:
            lo = A[0][0] + (B[0][0] - A[0][0]) * t
            hi = A[-1][1] + (B[-1][1] - A[-1][1]) * t
            if lo - pad <= l <= hi + pad:
                # a split / merge: the median between B's (A's) intervals starts at the nose, inside the hull
                return True
        return False

    def open_at(self, x, y, pad=0.0):
        """Over an open (uncovered) stretch of trough, or within pad of one."""
        s, _l = self.U.sl((x, y))
        if not self.exact(x, y, pad=pad):
            return False
        return not (self.covered(s - pad) and self.covered(s + pad))

    def inside(self, x, y, pad=0.0):
        s, l = self.U.sl((x, y))
        if not (self.U.a - pad <= s <= self.U.b + pad):
            return False
        i = int(math.floor((s - self.U.a) / BIN))
        for j in (i, i - 1, i + 1) if pad else (i,):
            for lo, hi in self.idx.get(j, []):
                if lo - pad <= l <= hi + pad:
                    return True
        return False

    def band(self, x, y):
        """Between the outermost walls of a bin (medians between the troughs included)."""
        s, l = self.U.sl((x, y))
        if not (self.U.a <= s <= self.U.b):
            return False
        iv = self.idx.get(int(math.floor((s - self.U.a) / BIN)), [])
        return bool(iv) and iv[0][0] <= l <= iv[-1][1]

    def covered(self, s):
        return self.U.lo <= s <= self.U.hi


def _zat(r, nid):
    return r['centre'][0][2] if r['nodes'][0] == nid else r['centre'][-1][2]


def lid_streets(U, net, S, TG, fuji, rep):
    """Side streets cut off by the underpass (their only junction was with the corridor) are joined over the lid to
    the nearest at-grade node: a two-lane street at grade on the box (or along the trough edge)."""
    cnt = {}
    for r in net['roads']:
        for nid in r['nodes']:
            cnt.setdefault(nid, []).append(r)
    dead = []
    for nid, rs in cnt.items():
        side = [r for r in rs if r['highway'] not in COR]
        cor = [r for r in rs if r['highway'] in COR and r['level'] == 'underpass']
        if side and cor and len(side) == 1:
            zs_ = _zat(side[0], nid)
            # cut off only where the corridor really runs below the street here (> 1 m), else the junction stays
            if any(_zat(r, nid) < zs_ - 1.0 for r in cor):
                dead.append((nid, side[0]))
    made = []
    used = set()
    nodes = net['nodes']
    for nid, r in dead:
        if nid in used:
            continue
        p = Vector((nodes[nid]['x'], nodes[nid]['y']))
        cands = []
        for mid, rs in cnt.items():
            if mid == nid or mid in used:
                continue
            if any(x['id'] == r['id'] for x in rs):
                continue
            ok_side = [x for x in rs if x['highway'] not in COR]
            if not ok_side:
                continue
            q = Vector((nodes[mid]['x'], nodes[mid]['y']))
            d = (q - p).length
            if d > 110 or d < 4:
                continue
            # the link must not run through Fuji nor across an open ramp
            # pass 8 (2026-12-14): every metre, with its 3.6 m half width + 0.9 m clear of an open ramp and its
            # parapet (the 40-sample test let L4365620642_4365620640 cross the NE ramp wall and a car park)
            bad = False
            n_s = max(40, int((q - p).length))
            for k in range(1, n_s):
                m = p.lerp(q, k / n_s)
                if _inpoly((m.x, m.y), fuji):
                    bad = True
                    break
                s, _l = U.sl(m)
                if (TG.inside(m.x, m.y) and not TG.covered(s)) or TG.open_at(m.x, m.y, LID_CLEAR):
                    bad = True
                    break
            if not bad:
                pair = any(mid == dn for dn, _r in dead)
                cands.append((d - (30 if pair else 0), mid, q))
        if not cands:
            rep.setdefault('dead_side_streets', []).append(dict(node=nid, road=r['id'], highway=r['highway'], at=[round(p.x, 1), round(p.y, 1)]))
            continue
        _d, mid, q = min(cands)
        used |= {nid, mid}
        rid = f'L{nid}_{mid}'
        L = (q - p).length
        n = max(2, int(L / 2))
        z = U.zs + .06
        cen = [[round(p.lerp(q, k / n).x, 2), round(p.lerp(q, k / n).y, 2), round(z, 2)] for k in range(n + 1)]
        road = dict(id=rid, osm=None, highway='tertiary', name='台場アンダーパス上部連絡路', oneway=False, lanes_f=1, lanes_b=1,
                    lane_w=3.0, layer=0, bridge=False, tunnel=False, level='surface', access=None, service=None, junction=None,
                    maxspeed=30, large=True, nodes=[nid, mid], length_m=round(L, 1), on_mesh=1.0, centre=cen, generated='lid_street')
        net['roads'].append(road)
        nrm = (q - p).normalized()
        nl = Vector((-nrm.y, nrm.x))
        for direction, li in ((1, 0), (-1, 0)):
            lat = 1.5 if direction == 1 else -1.5
            pts = [[round(c[0] + nl.x * lat, 2), round(c[1] + nl.y * lat, 2), c[2]] for c in cen]
            if direction == -1:
                pts = pts[::-1]
            lane = dict(id=f'{rid}{"F" if direction == 1 else "B"}{li}', road=rid, dir=direction, index=li, width=3.0, pts=pts,
                        next=[], turn={}, large=True, level='surface')
            net['lanes'].append(lane)
            a, b = (nid, mid) if direction == 1 else (mid, nid)
            net['lane_ends'].setdefault(a, []).append((lane, 'out', road))
            net['lane_ends'].setdefault(b, []).append((lane, 'in', road))
        nodes[nid]['roads'].append(rid)
        nodes[mid]['roads'].append(rid)
        made.append(dict(id=rid, from_node=nid, to_node=mid, length_m=round(L, 1)))
    rep['lid_streets'] = made
    return made


def _mat(name, rgb, rough=.7, emit=None):
    import city_hotels as CH
    return CH._mat(name, rgb, rough=rough, emit=emit)


def build_geometry(U, TG, net, S, coll, dcoll, rep):
    """Floor, walls with parapets, lid (soffit, lawn top), portal headwalls, lid streets (city file); lane paint and
    tunnel lights (detail file)."""
    import city_hotels as CH
    M = bpy.data.materials
    road = M.get('z27_road') or _mat('z27_road', (.38, .39, .39))
    wall = M.get('z27_stone') or _mat('z27_stone', (.7, .7, .68))
    cope = M.get('z27_granite') or _mat('z27_granite', (.8, .79, .71))
    lawn = M.get('z27_lawn') or _mat('z27_lawn', (.55, .58, .49))
    white = M.get('z27_mark_white') or _mat('z27_mark_white', (.92, .92, .9), .5)
    yellow = M.get('z27_mark_yellow') or _mat('z27_mark_yellow', (.95, .75, .15), .5)
    lamp = _mat('z27_tunnel_light', (1, .95, .85), .3, emit=(1, .93, .8))
    sign = M.get('z27_fascia_navy') or _mat('z27_fascia_navy', (.1, .15, .3))
    C, D = CH.B(), CH.B()
    zs = U.zs
    X = U.xy

    def P(s, l, z):
        q = X(s, l)
        return (q.x, q.y, z)

    bins = TG.bins
    n_floor = n_wall = n_nose = n_median = 0
    pa = .55
    ZMED = zs - .08                  # median and lid lawn level

    def top(s, l, zf):
        """Ground just outside a wall line (old surface, sampled before the cut), never under the floor."""
        q = X(s, l)
        g = S.ground_z(q.x, q.y)
        return max(zs if g is None else g, zf)

    def side_wall(s0, s1, la, lb, side, za, zb, open_):
        nonlocal n_wall
        ta, tb = top(s0, la + side * .4, za), top(s1, lb + side * .4, zb)
        if ta - za < .25 and tb - zb < .25:
            return
        if not open_:
            # under the lid: the wall carries the soffit; the street over the lid stays one surface
            C.poly([P(s0, la, za), P(s1, lb, zb), P(s1, lb, LID_SOFFIT), P(s0, la, LID_SOFFIT)][::side], wall)
            n_wall += 1
            return
        # wall face (to the road), 0.4 m thick, coping and a 1.1 m parapet on the open ramps
        C.poly([P(s0, la, za), P(s1, lb, zb), P(s1, lb, tb + pa), P(s0, la, ta + pa)][::side], wall)
        o = side * .4
        C.poly([P(s0, la, ta + pa), P(s1, lb, tb + pa), P(s1, lb + o, tb + pa), P(s0, la + o, ta + pa)][::side], cope)
        # back face down past the median lawn (zs - .08) and the ground beside: no slit under the parapet where the
        # sea mask shows the clear colour (02: blue lines along the parapet foot)
        fa, fb = min(ta, ZMED) - .05, min(tb, ZMED) - .05
        C.poly([P(s0, la + o, fa), P(s1, lb + o, fb), P(s1, lb + o, tb + pa), P(s0, la + o, ta + pa)][::-side], wall)
        n_wall += 1

    def nose(s, g0, g1, face, zf, open_):
        """Pass 8: the end wall of a median where a carriageway splits (face -1, the median starts at s) or merges
        (face +1, it ends at s): the old code built no wall in such a bin, which left a hole to the sky."""
        nonlocal n_nose
        if g1 - g0 < .05:
            return
        t = top(s + face * -.4, (g0 + g1) / 2, zf)
        zt = (t + pa) if open_ else LID_SOFFIT
        if zt - zf < .25:
            return
        q = [P(s, g0, zf), P(s, g1, zf), P(s, g1, zt), P(s, g0, zt)]          # this order faces +u
        C.poly(q[::-1] if face < 0 else q, wall)
        if open_:
            d = -face * .4                                                         # into the median
            C.poly([P(s, g0, zt), P(s + d, g0, zt), P(s + d, g1, zt), P(s, g1, zt)][::(1 if d > 0 else -1)], cope)
            b = [P(s + d, g0, min(t, ZMED) - .05), P(s + d, g1, min(t, ZMED) - .05), P(s + d, g1, zt), P(s + d, g0, zt)]
            C.poly(b if d > 0 else b[::-1], wall)
        n_nose += 1

    n_lid = 0
    for s0, s1, gs in TG.segs:
        za, zb = U.z(s0, zs), U.z(s1, zs)
        open_ = not (TG.covered(s0) and TG.covered(s1))
        for A, B in gs:
            # floor: the hull of the group (a split's gore runs on to its nose)
            C.poly([P(s0, A[0][0], za), P(s1, B[0][0], zb), P(s1, B[-1][1], zb), P(s0, A[-1][1], za)], road)
            n_floor += 1
            side_wall(s0, s1, A[0][0], B[0][0], -1, za, zb, open_)
            side_wall(s0, s1, A[-1][1], B[-1][1], 1, za, zb, open_)
            for (_x, g0), (g1, _y) in zip(B, B[1:]):
                nose(s1, g0, g1, -1, zb, open_)
            for (_x, g0), (g1, _y) in zip(A, A[1:]):
                nose(s0, g0, g1, 1, za, open_)
            if not open_:
                # soffit over the group's carriageway
                C.poly([P(s0, A[0][0], LID_SOFFIT), P(s0, A[-1][1], LID_SOFFIT), P(s1, B[-1][1], LID_SOFFIT), P(s1, B[0][0], LID_SOFFIT)], wall)
        if not open_:
            # lid: one lawn top from the outermost wall to the outermost wall, medians included, a little under the
            # kept cross-street surfaces (pass 8: was one cell per interval and 8 m bin, half a bin off the walls)
            lo0, lo1, hi0, hi1 = gs[0][0][0][0], gs[0][1][0][0], gs[-1][0][-1][1], gs[-1][1][-1][1]
            C.poly([P(s0, lo0, zs - .08), P(s1, lo1, zs - .08), P(s1, hi1, zs - .08), P(s0, hi0, zs - .08)], lawn)
            n_lid += 1
            continue
        # open: medians between the groups, lawn at grade between the parapets' outer faces
        for (A, B), (A2, B2) in zip(gs, gs[1:]):
            la0, la1 = A[-1][1] + .4, A2[0][0] - .4
            lb0, lb1 = B[-1][1] + .4, B2[0][0] - .4
            if la1 - la0 < .05 and lb1 - lb0 < .05:
                continue
            # one level with the lid lawn (zs - .08): the old-ground level left a step and a slit at the portal
            q = []
            for s_, l0_, l1_, zf in ((s0, la0, la1, za), (s1, lb0, lb1, zb)):
                if l1_ - l0_ < .05:                  # the median closes here: a point (the parapets meet)
                    m_ = (l0_ + l1_) / 2
                    q.append([P(s_, m_, ZMED)])
                else:
                    q.append([P(s_, l0_, ZMED), P(s_, l1_, ZMED)])
            a_, b_ = q
            C.poly([a_[0], b_[0]] + ([b_[1]] if len(b_) > 1 else []) + ([a_[1]] if len(a_) > 1 else []), lawn)
            n_median += 1
    # portals: headwall faces at both box ends (soffit -> parapet), a navy band with the name plate, lights in the box
    portals = []
    for s_end, facing in ((U.lo, -1), (U.hi, 1)):
        # pass 8: the carriageways exactly at the portal (TG.segs are split there), not the nearest bin's (up to 4 m off)
        at_end = [(A[0][0], A[-1][1]) for s0, _s1, gs in TG.segs if abs(s0 - s_end) < 1e-6 for A, _B in gs] or \
                 [(B[0][0], B[-1][1]) for _s0, s1, gs in TG.segs if abs(s1 - s_end) < 1e-6 for _A, B in gs] or \
                 min(bins, key=lambda bi: abs(bi[0] - s_end))[1]
        for lo, hi in at_end:
            q0, q1 = (s_end, lo), (s_end, hi)
            C.poly([P(s_end, lo, LID_SOFFIT), P(s_end, hi, LID_SOFFIT), P(s_end, hi, zs + 1.1), P(s_end, lo, zs + 1.1)][::-facing], wall)
            C.poly([P(s_end + facing * .5, lo, zs + 1.1), P(s_end + facing * .5, hi, zs + 1.1), P(s_end, hi, zs + 1.1), P(s_end, lo, zs + 1.1)][::-facing], cope)
            C.poly([P(s_end + facing * .5, lo, zs + 1.1), P(s_end + facing * .5, hi, zs + 1.1), P(s_end + facing * .5, hi, zs - .08), P(s_end + facing * .5, lo, zs - .08)][::facing], wall)
            # soffit edge beam face
            C.poly([P(s_end + facing * .02, lo, LID_SOFFIT - .9), P(s_end + facing * .02, hi, LID_SOFFIT - .9), P(s_end + facing * .02, hi, LID_SOFFIT), P(s_end + facing * .02, lo, LID_SOFFIT)][::-facing], sign)
            C.poly([P(s_end + facing * .02, lo, LID_SOFFIT - .9), P(s_end - facing * .6, lo, LID_SOFFIT - .9), P(s_end - facing * .6, hi, LID_SOFFIT - .9), P(s_end + facing * .02, hi, LID_SOFFIT - .9)][::facing], sign)
            mid = (lo + hi) / 2
            D.poly([P(s_end + facing * .05, mid - 6, LID_SOFFIT - .7), P(s_end + facing * .05, mid + 6, LID_SOFFIT - .7), P(s_end + facing * .05, mid + 6, LID_SOFFIT - .2), P(s_end + facing * .05, mid - 6, LID_SOFFIT - .2)][::-facing], lamp)
            portals.append(dict(s=round(s_end, 1), at=[round(X(s_end, mid).x, 1), round(X(s_end, mid).y, 1)], width_m=round(hi - lo, 1)))
    n_light = 0
    for s, iv in bins:
        if not TG.covered(s):
            continue
        for lo, hi in iv:
            for l, side in ((lo + .45, -1), (hi - .45, 1)):
                D.box(X(s, l), U.u, U.v, .6, .12, LID_SOFFIT - .75, LID_SOFFIT - .55, lamp, bottom=True)
                n_light += 1
    # lane paint in the trough: dashed lane lines between same-direction lanes, solid edge lines
    by_road = {}
    for ln in net['lanes']:
        if ln['level'] == 'underpass' and not ln.get('connector'):
            by_road.setdefault((ln['road'], ln['dir']), []).append(ln)
    n_paint = 0

    def paint(pts, side_off, w, dash, mat, acc):
        nonlocal n_paint
        run = 0.0
        for a, b in zip(pts, pts[1:]):
            A, Bv = Vector(a[:2]), Vector(b[:2])
            e = Bv - A
            L = e.length
            if L < 1e-3:
                continue
            nn = Vector((-e.y, e.x)) / L
            k = 0.0
            while k < L - 1e-6:
                if dash:
                    ph = (run + k) % 10.0
                    k2 = min(L, k + ((5.0 - ph) if ph < 5.0 else (10.0 - ph)))
                    on = ph < 5.0
                else:
                    k2 = L
                    on = True
                if on and k2 - k > .05:
                    p0, p1 = A + e * (k / L), A + e * (k2 / L)
                    za = a[2] + (b[2] - a[2]) * (k / L) + .03
                    zb = a[2] + (b[2] - a[2]) * (k2 / L) + .03
                    o0, o1 = nn * (side_off - w / 2), nn * (side_off + w / 2)
                    acc.poly([(p0.x + o0.x, p0.y + o0.y, za), (p1.x + o0.x, p1.y + o0.y, zb), (p1.x + o1.x, p1.y + o1.y, zb), (p0.x + o1.x, p0.y + o1.y, za)], mat)
                    n_paint += 1
                k = k2
            run += L

    for (_rid, _d), lns in by_road.items():
        lns.sort(key=lambda x: x['index'])
        for ln in lns[:-1]:
            paint(ln['pts'], -ln['width'] / 2, .15, True, white, D)
        paint(lns[0]['pts'], lns[0]['width'] / 2 - .2, .15, False, white, D)
        paint(lns[-1]['pts'], -lns[-1]['width'] / 2 + .2, .15, False, yellow if lns[-1]['dir'] == -1 else white, D)
    # lid streets: asphalt at grade on the lid, centre and edge lines
    for r in net['roads']:
        if r.get('generated') != 'lid_street':
            continue
        c = r['centre']
        for a, b in zip(c, c[1:]):
            A, Bv = Vector(a[:2]), Vector(b[:2])
            e = (Bv - A).normalized()
            nn = Vector((-e.y, e.x)) * 3.6
            C.poly([(A.x - nn.x, A.y - nn.y, a[2]), (Bv.x - nn.x, Bv.y - nn.y, b[2]), (Bv.x + nn.x, Bv.y + nn.y, b[2]), (A.x + nn.x, A.y + nn.y, a[2])], road)
        paint(c, 0.0, .15, False, yellow, C)
        paint(c, 3.3, .15, False, white, D)
        paint(c, -3.3, .15, False, white, D)
    objs = [o for o in (C.obj('Z27_A_underpass', coll, 'roads'), D.obj('D27_underpass', dcoll, 'detail')) if o]
    # sea-plane mask over the open stretches: one quad per segment and carriageway group on the wall lines (pass 8: the
    # per-bin rectangles were half a bin off the walls; where the lanes shift the sea showed through beside them)
    sea_mask = []
    for s0, s1, gs in TG.segs:
        if TG.covered(s0) and TG.covered(s1):
            continue
        for A, B in gs:
            sea_mask.append([[round(v, 2) for v in X(s0 - .1, A[0][0] - .5)], [round(v, 2) for v in X(s1 + .1, B[0][0] - .5)],
                             [round(v, 2) for v in X(s1 + .1, B[-1][1] + .5)], [round(v, 2) for v in X(s0 - .1, A[-1][1] + .5)]])
    rep['underpass'].update(floor_quads=n_floor, wall_segments=n_wall, noses=n_nose, medians=n_median, lid_cells=n_lid, lights=n_light, paint_quads=n_paint,
                            portals=portals, tris_city=sum(len(f) - 2 for f in C.f), tris_detail=sum(len(f) - 2 for f in D.f))
    return objs, sea_mask


def cut_existing(U, TG, net, objs, empties, rep):
    """Old surface inside the trough goes (cut on its outline), except the cross streets kept on the lid; trees,
    lamps and props standing there go too."""
    keep_roads = [r for r in net['roads'] if r['highway'] not in COR and r['level'] != 'underpass' and
                  any(TG.inside(p[0], p[1], 2.0) for p in r['centre'])]
    strips = _strip_polys(net, keep_roads)
    rep['kept_cross_streets'] = sorted({r['osm'] or r['id'] for r in keep_roads}, key=str)
    segs = []
    # pass 8: the wall lines the geometry is built on (group hulls, segments split at the portals) and the noses
    for s0, s1, gs in TG.segs:
        for A, B in gs:
            segs += [(U.xy(s0, A[0][0]), U.xy(s1, B[0][0])), (U.xy(s0, A[-1][1]), U.xy(s1, B[-1][1]))]
            for (_x, g0), (g1, _y) in zip(B, B[1:]):
                segs.append((U.xy(s1, g0), U.xy(s1, g1)))
            for (_x, g0), (g1, _y) in zip(A, A[1:]):
                segs.append((U.xy(s0, g0), U.xy(s0, g1)))
    for s_end in (TG.bins[0][0], TG.bins[-1][0]):
        for lo, hi in dict(TG.bins)[s_end]:
            segs.append((U.xy(s_end, lo - 1), U.xy(s_end, hi + 1)))
    for _rid, ss, hw in strips:
        for a, b in ss:
            e = (b - a)
            if e.length < 1e-6:
                continue
            nn = Vector((-e.y, e.x)).normalized() * hw
            if TG.inside(a.x, a.y, 3.0) or TG.inside(b.x, b.y, 3.0):
                segs += [(a + nn, b + nn), (a - nn, b - nn)]

    def kill(x, y, z):
        # pass 8: on the wall lines (TG.exact), and a kept cross street protects its surface only over the lid -- over
        # an open ramp nothing of the old surface stays (the service roads 1575289906 / 7 left asphalt wedges hanging
        # into the NE ramp)
        if z >= 3.0 or not TG.exact(x, y):
            return False
        s, _l = U.sl((x, y))
        return not _in_strips((x, y), strips) or not TG.covered(s)

    allp = [p for a, b in segs for p in (a, b)]
    box = (min(p.x for p in allp) - 2, max(p.x for p in allp) + 2, min(p.y for p in allp) - 2, max(p.y for p in allp) + 2)

    total = {}
    for o in objs:
        if o.type != 'MESH' or not len(o.data.polygons):
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        bm.transform(mw)
        cand = {f for f in bm.faces if f.calc_center_median().z < 3.5 and _bb(f, *box)}
        touched = False
        for a, b in segs:
            if not cand:
                break
            x0, x1 = min(a.x, b.x) - .5, max(a.x, b.x) + .5
            y0, y1 = min(a.y, b.y) - .5, max(a.y, b.y) + .5
            near = [f for f in cand if f.is_valid and _bb(f, x0, x1, y0, y1)]
            if not near:
                continue
            e = b - a
            no = Vector((e.y, -e.x)).normalized()
            geom = list({ed for f in near for ed in f.edges}) + list({v for f in near for v in f.verts}) + near
            ret = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0))
            cand = {f for f in cand if f.is_valid} | {g for g in ret['geom'] if isinstance(g, bmesh.types.BMFace)}
            touched = True
        mats = [m.name if m else '' for m in o.data.materials]

        def kill_f(f):
            c = f.calc_center_median()
            if kill(*c):
                return True
            # the old asphalt / paint left between the troughs (now medians): goes, lawn below takes its place
            # pass 8: every old surface between the outermost walls goes (lawn, kerbs, rails too): the medians and the
            # lid get one new lawn top (build_geometry); four lawn layers within 18 cm fought there (R02, the SW lid).
            # The Fuji forecourt keeps the old rule (asphalt / paint only)
            m = mats[f.material_index] if f.material_index < len(mats) else ''
            if c.z >= 3.0 or not TG.exact(c.x, c.y, band=True) or _in_strips((c.x, c.y), strips):
                return False
            return m.startswith(ROADISH) or not o.name.endswith('_forecourt')
        dead = [f for f in (cand if touched else bm.faces) if f.is_valid and kill_f(f)]
        if dead:
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            total[o.name] = len(dead)
        if touched or dead:
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    lid = _strip_polys(net, [r for r in net['roads'] if r.get('generated') == 'lid_street'], .9)
    gone = []
    for e in list(empties):
        x, y, z = e['loc']
        if kill(x, y, z) or (z < 3.0 and _in_strips((x, y), lid)):
            empties.remove(e)
            ob = e.get('obj')
            if ob is not None and ob.name in bpy.data.objects:
                bpy.data.objects.remove(ob, do_unlink=True)
            gone.append(e['name'].split('.')[0][:14])
    rep['cut_faces'] = total
    rep['empties_removed'] = len(gone)
    return strips


def _bb(f, x0, x1, y0, y1):
    xs = [v.co.x for v in f.verts]
    ys = [v.co.y for v in f.verts]
    return min(xs) <= x1 and max(xs) >= x0 and min(ys) <= y1 and max(ys) >= y0


def _simplify(pts, tol=.08):
    """Douglas-Peucker in 3D."""
    if len(pts) < 3:
        return pts
    a, b = Vector(pts[0]), Vector(pts[-1])
    e = b - a
    L2 = e.length_squared
    best, bi = -1, 0
    for i in range(1, len(pts) - 1):
        p = Vector(pts[i])
        t = 0 if L2 < 1e-9 else max(0, min(1, (p - a).dot(e) / L2))
        d = (a + e * t - p).length
        if d > best:
            best, bi = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return _simplify(pts[:bi + 1], tol)[:-1] + _simplify(pts[bi:], tol)


def export(net, U, sea_mask, osm, rep, path=OUT_PATH):
    lanes = []
    for ln in net['lanes']:
        d = dict(ln)
        d['pts'] = _simplify(ln['pts']) if not ln.get('connector') else ln['pts'][::2] + ([ln['pts'][-1]] if len(ln['pts']) % 2 == 0 else [])
        lanes.append(d)
    ped = [dict(id=w['id'], highway=w['tags'].get('highway'), bridge=w['tags'].get('bridge'), layer=w['tags'].get('layer'),
                pts=w['pts']) for w in osm['ped']]
    out = dict(
        version='pass6-2026-12-13', units='m', frame='world: +X east, +Y north, +Z up (three.js x, y, z = X, Z, -Y)',
        traffic='left-hand (Japan); lane index 0 = kerb lane of its direction; dir +1 = OSM way direction',
        source=osm.get('source'),
        roads=[{k: v for k, v in r.items() if k != 'centre'} | dict(centre=_simplify(r['centre'], .15)) for r in net['roads']],
        lanes=lanes, nodes=list(net['nodes'].values()), unmodelled=net['unmodelled'], gaps=net['gaps'],
        underpass=dict(rep['underpass'], sea_mask=sea_mask), removed_junctions=rep.get('removed_junctions', []),
        lid_streets=rep.get('lid_streets', []), pedestrian=ped)
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    rep['json_bytes'] = os.path.getsize(path)


def add_hotel_drive(ways, geo, rep, street=333682052):
    """The Hilton arrival drive drawn by city_hotels.py (pass 5 court, pass 6 levels): a two-way service drive from the
    public street to a one-way clockwise ring round the island in front of the porte-cochere. A node is inserted in the
    street's way where the drive meets it, so the junction is an ordinary network node. OSM maps the real hotel drive
    as one-way service ways 265010608 / 356912951 / 265010586 (north street -> porte-cochere -> west); the model's
    court layout (pass 5) is kept and drawn here."""
    if not geo:
        return []
    W = next((w for w in ways if w.id == street), None)
    if W is None:
        rep['hotel_drive'] = 'street way missing'
        return []
    end = Vector(geo['end'])
    best = None
    for i, (a, b) in enumerate(zip(W.raw, W.raw[1:])):
        a, b = Vector(a), Vector(b)
        e = b - a
        t = max(0.0, min(1.0, (end - a).dot(e) / e.length_squared))
        q = a + e * t
        if best is None or (q - end).length < best[0]:
            best = ((q - end).length, i, q, t)
    d, i, q, t = best
    jn = -1001
    if 0.02 < t < 0.98:
        W.raw = W.raw[:i + 1] + [[round(q.x, 2), round(q.y, 2)]] + W.raw[i + 1:]
        W.node_ids = W.node_ids[:i + 1] + [jn] + W.node_ids[i + 1:]
    else:
        jn = W.node_ids[i + (1 if t >= .98 else 0)]
        q = Vector(W.raw[i + (1 if t >= .98 else 0)])
    c = Vector(geo['ring_c'])
    r = geo['ring_r']
    u = (q - c).normalized()
    re_ = c + u * r
    th0 = math.atan2(u.y, u.x)
    drive = dict(id=-1, tags={'highway': 'service', 'service': 'driveway', 'name': 'ヒルトン東京お台場 車寄せ', 'access': 'destination'},
                 nodes=[jn, -1002], pts=[[q.x, q.y], [re_.x, re_.y]])
    ring_pts, ring_nodes = [], []
    for k in range(37):
        th = th0 - math.radians(10 * k)                 # clockwise
        ring_pts.append([c.x + r * math.cos(th), c.y + r * math.sin(th)])
        ring_nodes.append(-1002 if k in (0, 36) else -2000 - k)
    ring = dict(id=-2, tags={'highway': 'service', 'service': 'driveway', 'oneway': 'yes', 'junction': 'roundabout',
                             'name': 'ヒルトン東京お台場 車寄せ（ロータリー）', 'access': 'destination'},
                nodes=ring_nodes, pts=ring_pts)
    out = []
    for rec in (drive, ring):
        w = Way(rec)
        w.fixed = True
        ways.append(w)
        out.append(w)
    rep['hotel_drive'] = dict(street=street, junction=[round(q.x, 1), round(q.y, 1)], node=jn, drive_m=round((re_ - q).length, 1),
                              ring_r=r, sense='clockwise', gap_to_drawn_end_m=round(d, 1))
    return out


def run(fuji_poly, rep, coll=None, dcoll=None, empties=None, cut_objs=(), S=None, out_path=OUT_PATH, hotel_drive=None):
    ways, osm = load()
    S = S or Surf()
    add_hotel_drive(ways, hotel_drive, rep)
    for w in ways:
        w.sample()
        if getattr(w, 'fixed', False):
            n = len(w.P)
            w.off, w.on, w.wid, w.lanes_osm = [0.0] * n, [True] * n, [w.W] * n, (w.nf, w.nb)
            continue
        snap(w, S)
    U = Underpass(ways, fuji_poly, S, rep)
    U.design(ways)
    U.straighten(ways)
    net = build_network(ways, S, U, rep)
    TG = TroughGeo(U, trough(U, net))
    global LAST_TG
    LAST_TG = TG                     # pass 8 (city_fix8.py) keeps the site props and car-park kit off the trough
    lid_streets(U, net, S, TG, [tuple(p) for p in fuji_poly], rep)
    connect(net, U, rep)
    objs, sea_mask = [], []
    if coll is not None:
        cut_existing(U, TG, net, list(cut_objs), empties if empties is not None else [], rep)
        objs, sea_mask = build_geometry(U, TG, net, S, coll, dcoll, rep)
    export(net, U, sea_mask, osm, rep, out_path)
    rep['_sea_mask'] = sea_mask
    return ways, U, net, osm, objs
