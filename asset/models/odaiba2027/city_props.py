"""'Today's things' on the land lots (spec rule 1: parking, low shops, small parks, at most 30 m), placed only on free
ground inside the ring: a 2.5 m cell grid is tested against the base map (ground below, no road / walk / building /
tree on the cell), so nothing lands on a street or under a tree.
"""
import math

from mathutils import Vector
from mathutils.bvhtree import BVHTree

import z27_geom as G
import z27_kit as K
from city_lib import LOTS, convex_hull

CELL = 2.5


def bvh_of(obs, box=None):
    verts, polys = [], []
    for o in obs:
        me = o.data
        if box is not None:
            xs = [v[0] for v in o.bound_box]
            ys = [v[1] for v in o.bound_box]
            if max(xs) < box[0] or min(xs) > box[1] or max(ys) < box[2] or min(ys) > box[3]:
                continue
        base = len(verts)
        verts.extend(v.co.copy() for v in me.vertices)
        polys.extend([base + i for i in p.vertices] for p in me.polygons)
    return BVHTree.FromPolygons(verts, polys) if polys else None


def free_cells(lot, ground, blockers, trees, r_max=None, margin=3.0):
    x0, y0, d = LOTS[lot]
    r = min(d / 2 - margin, r_max or 1e9)
    box = (x0 - r, x0 + r, y0 - r, y0 + r)
    gb = bvh_of(ground, box)
    bb = bvh_of(blockers, box)
    cells = []
    n = int(r // CELL)
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            x, y = x0 + i * CELL, y0 + j * CELL
            if math.hypot(x - x0, y - y0) > r:
                continue
            hit = gb.ray_cast(Vector((x, y, 300.0)), Vector((0, 0, -1)), 400.0) if gb else (None,)
            if hit[0] is None:
                continue
            gz = hit[0].z
            ok = True
            for dx, dy in ((0, 0), (1, 1), (-1, 1), (1, -1), (-1, -1)):
                p = Vector((x + dx * CELL * .45, y + dy * CELL * .45, 300.0))
                h = bb.ray_cast(p, Vector((0, 0, -1)), 400.0) if bb else (None,)
                if h[0] is not None and h[0].z > gz + .01:     # something on or above the surface (not a layer under it)
                    ok = False
                    break
            if ok and any(math.hypot(x - tx, y - ty) < 3.0 for tx, ty in trees):
                ok = False
            if ok:
                cells.append((i, j, x, y, gz))
    return cells


def largest_cluster(cells):
    idx = {(c[0], c[1]): c for c in cells}
    seen, best = set(), []
    for k in idx:
        if k in seen:
            continue
        stack, comp = [k], []
        seen.add(k)
        while stack:
            a = stack.pop()
            comp.append(idx[a])
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                b = (a[0] + d[0], a[1] + d[1])
                if b in idx and b not in seen:
                    seen.add(b)
                    stack.append(b)
        if len(comp) > len(best):
            best = comp
    return best


def surface(acc, cells, top, bottom):
    """One continuous surface over the cells (top quads at one height) with a kerb on the outer edges only."""
    h = CELL / 2
    have = {(c[0], c[1]) for c in cells}
    edges = []
    for i, j, x, y, gz in cells:
        acc.quad((x - h, y - h, top), (x + h, y - h, top), (x + h, y + h, top), (x - h, y + h, top))
        for di, dj, a, b in ((1, 0, (x + h, y - h), (x + h, y + h)), (-1, 0, (x - h, y + h), (x - h, y - h)),
                             (0, 1, (x + h, y + h), (x - h, y + h)), (0, -1, (x - h, y - h), (x + h, y - h))):
            if (i + di, j + dj) not in have:
                acc.quad((a[0], a[1], bottom), (b[0], b[1], bottom), (b[0], b[1], top), (a[0], a[1], top))
                edges.append((a, b))
    return edges


def nearest(lot, cells, n):
    return sorted(cells, key=lambda c: math.hypot(c[2] - LOTS[lot][0], c[3] - LOTS[lot][1]))[:n]


# round 12 (owner screenshot 07_27_28): R4-R11 laid the asphalt cell by cell on a world-axis 2.5 m grid of free cells,
# so the pad had stair-stepped edges and tree holes, every stall line broke at the cell edges, nothing joined a road and
# the 33 deg street grid was ignored. Now: the largest free rectangle square to the streets, one pad, stall rows in
# 16 m modules (5 m stalls | 6 m aisle | 5 m stalls) with a 6 m cross aisle on the entrance side, and a 6 m driveway
# traced over the real surface (grass, then the footway as a crossing) to the nearest road.
STREET_DEG = 33.36                 # street grid (fuji27 round 11: road 台場青海線 33.36 deg, OSM / GSI)
ROADS = ('ROAD_ACCESS', 'ROAD_MAJOR', 'ROAD_SECONDARY')
PARKING = {}                       # report per lot: rectangle, stalls, entrance side, driveway


def _top(scn, dg, x, y, zref=None):
    """Top surface at (x, y). With zref: the surface just under zref + 3 m, so a deck or guideway overhead (Q03: the
    Yurikamome over ROAD_MAJOR) is not taken for the ground."""
    import bpy  # noqa: F401
    ok, loc, _n, _i, ob, _m = scn.ray_cast(dg, Vector((x, y, 300.0 if zref is None else zref + 3.0)), Vector((0, 0, -1)))
    return (loc.z, ob.name) if ok else (None, None)


def _march(scn, dg, p0, out, z0, kmax):
    """Walk from p0 along out in 1 m steps at ground level: [(point, z, name)] up to the first ROAD_* (inclusive), or
    None when a wall / kerb over 0.6 m stands in the way or the ground is lost."""
    pts, z = [], z0
    for k in range(1, kmax + 1):
        p = p0 + out * k
        hit = scn.ray_cast(dg, Vector((*(p0 + out * (k - 1)).xy, z + .9)), out, distance=1.0)
        if hit[0]:
            MARCH_LOG.append((round(p.x, 1), round(p.y, 1), k, 'wall', hit[4].name))
            return None
        z1, name = _top(scn, dg, *p.xy, zref=z)
        if z1 is None or abs(z1 - z) > .6:
            MARCH_LOG.append((round(p.x, 1), round(p.y, 1), k, 'step', name, None if z1 is None else round(z1 - z, 2)))
            return None
        z = z1
        # the masterplan road faces lie a few cm under TERRAIN / SIDEWALK faces in places (measured round 12: the
        # top hit is never ROAD_* within 70 m of Q03 / Q08 / Q02C), so ask the roads themselves
        rh = _road_bvh().ray_cast(Vector((p.x, p.y, z + .5)), Vector((0, 0, -1)), 1.0)
        if rh[0] is not None:
            name = 'ROAD'
        pts.append((p, z, name))
        if name == 'ROAD' or name in ROADS:
            return pts
    MARCH_LOG.append((round(p.x, 1), round(p.y, 1), kmax, 'far', name))
    return None


MARCH_LOG = []
_RB = []


def _road_bvh():
    import bpy
    if not _RB:
        vs, ps = [], []
        for n in ROADS:
            o = bpy.data.objects.get(n)
            if o is None:
                continue
            mw, base = o.matrix_world, len(vs)
            vs.extend(mw @ v.co for v in o.data.vertices)
            ps.extend([base + i for i in p.vertices] for p in o.data.polygons)
        _RB.append(BVHTree.FromPolygons(vs, ps))
    return _RB[0]


def _max_rect(grid, nu, nv):
    """Largest all-True rectangle in grid[iu][iv] (histogram method): (area, iu0, iu1, iv0, iv1), inclusive."""
    h = [0] * nv
    best = (0, 0, -1, 0, -1)
    for iu in range(nu):
        for iv in range(nv):
            h[iv] = h[iv] + 1 if grid[iu][iv] else 0
        st = []
        for iv in range(nv + 1):
            cur = h[iv] if iv < nv else 0
            start = iv
            while st and st[-1][1] >= cur:
                s0, hh = st.pop()
                area = hh * (iv - s0)
                if area > best[0]:
                    best = (area, iu - hh + 1, iu, s0, iv - 1)
                start = s0
            st.append((start, cur))
    return best


def parking(b, lot, cells, max_cells=260):
    import bpy
    g = f'LOT27_{lot}'
    if not cells:
        return 0
    x0, y0, _d = LOTS[lot]
    free = {(c[0], c[1]): c[4] for c in cells}
    isfree = lambda x, y: (round((x - x0) / CELL), round((y - y0) / CELL)) in free  # noqa: E731
    a = math.radians(STREET_DEG)
    U, V = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    R = max(math.hypot(c[2] - x0, c[3] - y0) for c in cells) + CELL
    s = CELL / 2
    n = int(2 * R / s) + 1
    P = lambda u, v: Vector((x0, y0, 0)) + U * u + V * v  # noqa: E731
    grid = [[all(isfree(*(P(-R + iu * s + du, -R + iv * s + dv)).xy) for du in (-s / 2, s / 2) for dv in (-s / 2, s / 2))
             for iv in range(n)] for iu in range(n)]
    area, iu0, iu1, iv0, iv1 = _max_rect(grid, n, n)
    if area == 0:
        return 0
    m = .6                                                     # kerb margin inside the free ground
    u0, u1 = -R + iu0 * s - s / 2 + m, -R + iu1 * s + s / 2 - m
    v0, v1 = -R + iv0 * s - s / 2 + m, -R + iv1 * s + s / 2 - m
    # cap the size (max_cells x 6.25 m2) keeping the rectangle's centre
    while (u1 - u0) * (v1 - v0) > max_cells * CELL * CELL:
        if u1 - u0 >= v1 - v0:
            u0, u1 = u0 + .5, u1 - .5
        else:
            v0, v1 = v0 + .5, v1 - .5
    scn, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    zs = [_top(scn, dg, *P(u, v).xy)[0] for u in [u0 + (u1 - u0) * k / 8 for k in range(9)] for v in [v0 + (v1 - v0) * k / 8 for k in range(9)]]
    zs = [z for z in zs if z is not None]
    top, bot = max(zs) + .08, min(zs) - .15
    # entrance side: the rectangle side whose outward march (1 m steps, <= 40 m) meets a road first
    sides = {'u0': (P(u0, (v0 + v1) / 2), -U, v1 - v0), 'u1': (P(u1, (v0 + v1) / 2), U, v1 - v0),
             'v0': (P((u0 + u1) / 2, v0), -V, u1 - u0), 'v1': (P((u0 + u1) / 2, v1), V, u1 - u0)}
    best = None
    MARCH_LOG.clear()
    for key, (mid, out, span) in sides.items():
        path = _march(scn, dg, mid, out, top, 70)              # Q03 measured: ROAD_MAJOR 43 m off the lot centre
        if path and (best is None or len(path) < best[1]):
            best = (key, len(path), path)
    ent = best[0] if best else min(sides, key=lambda k: -sides[k][2])
    # local frame: A runs from the entrance side into the car park, B along the entrance side
    mid, out, span = sides[ent]
    A = -out
    B = Vector((-A.y, A.x, 0))
    depth = (u1 - u0) if ent in ('u0', 'u1') else (v1 - v0)
    Q = lambda a_, b_, z: tuple(mid + A * a_ + B * b_) [:2] + (z,)  # noqa: E731
    pad = [Q(0, -span / 2, 0), Q(0, span / 2, 0), Q(depth, span / 2, 0), Q(depth, -span / 2, 0)]
    G.prism(b.a(g, 'asphalt'), G.ccw([p[:2] for p in pad]), bot, top, top=True, sides=True)
    # stalls: modules across B, rows running along A behind the 6 m cross aisle
    line = b.a(g, 'marking')
    zl = top + .02
    mods, stalls = [], 0
    nb = int((span - 1.0) // 16.0)
    rest = span - 1.0 - 16.0 * nb
    single = rest >= 11.0
    w_used = 16.0 * nb + (11.0 if single else 0.0)
    bstart = -w_used / 2
    for k in range(nb):
        mods.append((bstart + 16 * k, 2))
    if single:
        mods.append((bstart + 16 * nb, 1))
    a_start, a_end = 6.0, depth - .8
    ns = int((a_end - a_start) // 2.5)
    a_end = a_start + ns * 2.5
    for b0, rows in mods:
        bands = [(b0, b0 + 5.0)] + ([(b0 + 11.0, b0 + 16.0)] if rows == 2 else [])
        for c0, c1 in bands:
            for i in range(ns + 1):
                aa = a_start + i * 2.5
                G.seg_box(line, Q(aa, c0 + .15, zl), Q(aa, c1 - .15, zl), .1, .02, faces={'+z'})
            far = c0 + .1 if c0 == b0 else c1 - .1                      # back line at the outer end of the stalls
            G.seg_box(line, Q(a_start, far, zl), Q(a_end, far, zl), .1, .02, faces={'+z'})
            stalls += ns
    # driveway: 6 m wide from the entrance side to the road, on the surface it crosses (grass +8 cm, footway +2 cm)
    drive = []
    if best:
        pts = [(mid.copy(), top)]
        for p, z, name in best[2]:
            pts.append((p, z + (.012 if name in ROADS or name == 'ROAD' else .02 if name == 'SIDEWALK_NETWORK' else .08)))
        acc = b.a(g, 'asphalt')
        for (p, z), (q, z2) in zip(pts, pts[1:]):
            l0, r0, l1, r1 = p - B * 3.0, p + B * 3.0, q - B * 3.0, q + B * 3.0
            acc.quad((*l0.xy, z), (*r0.xy, z), (*r1.xy, z2), (*l1.xy, z2))
            for e0, e1 in ((l0, l1), (r1, r0)):
                acc.quad((*e0.xy, z - .25), (*e1.xy, z2 - .25), (*e1.xy, z2), (*e0.xy, z))
        drive = [tuple(round(c, 2) for c in pts[0][0].xy), tuple(round(c, 2) for c in pts[-1][0].xy)]
        # entrance markings: a stop line across the driveway at the pad edge
        G.seg_box(line, Q(.6, -2.8, zl), Q(.6, 2.8, zl), .3, .02, faces={'+z'})
    # attendant booth and barrier at the entrance, standing on the pad beside the driveway
    bc = Vector(Q(2.0, 4.8, 0)[:2] + (0,))
    G.box(b.a(g, 'panel_white'), (bc.x, bc.y, top + 1.3), tuple(A * 1.0), tuple(B * 1.2), (0, 0, 1.3))
    G.box(b.a(g, 'glass_tint'), tuple(bc - B * 1.22) [:2] + (top + 1.7,), tuple(A * .8), tuple(B * .02), (0, 0, .5))
    G.seg_box(b.a(g, 'paint_grey'), Q(1.0, 3.4, top + 1.0), Q(1.0, -2.6, top + 1.0), .08, .08)
    # round 16 (support_r16.py 浮空): the boom hung in the air 0.2 m off the booth; its gate post (hinge housing)
    G.box(b.a(g, 'panel_white'), Q(1.0, 3.5, top + .6), tuple(A * .18), tuple(B * .18), (0, 0, .6))
    PARKING[lot] = dict(rect_m=(round(depth, 1), round(span, 1)), stalls=stalls, entrance=ent, road_m=best[1] if best else None,
                        driveway=drive, pad_top=round(top, 2), frame_deg=STREET_DEG,
                        pad=[tuple(round(c, 2) for c in p[:2]) for p in pad], sides_not_taken=list(MARCH_LOG))
    return stalls


def vacant(b, lot, cells, max_cells=300):
    """Fenced vacant lot (空地圈圍欄): gravel 6 cm proud, a 2 m panel fence on the outline, a site cabin."""
    g = f'LOT27_{lot}'
    cells = largest_cluster(nearest(lot, cells, max_cells))
    if not cells:
        return 0
    top = max(c[4] for c in cells) + .06
    edges = surface(b.a(g, 'concrete_dark'), cells, top, min(c[4] for c in cells) - .15)
    fence, post = b.a(g, 'panel_white'), b.a(g, 'paint_grey')
    for a, bb in edges:
        G.seg_box(fence, (a[0], a[1], top + 1.0), (bb[0], bb[1], top + 1.0), .04, 2.0)
        G.box(post, (a[0], a[1], top + 1.05), (.06, 0, 0), (0, .06, 0), (0, 0, 1.05))
    i, j, x, y, gz = cells[0]
    G.box(b.a(g, 'panel_white'), (x, y, top + 1.3), (3.0, 0, 0), (0, 1.2, 0), (0, 0, 1.3))
    return len(cells)


def park(b, lot, cells, max_cells=60):
    """Small park corner: paved patch, a kiosk with a canopy, benches."""
    g = f'LOT27_{lot}'
    cells = largest_cluster(nearest(lot, cells, max_cells))
    if not cells:
        return 0
    top = max(c[4] for c in cells) + .07
    surface(b.a(g, 'concrete_light'), cells, top, min(c[4] for c in cells) - .15)
    cells = [(i, j, x, y, top - .08) for i, j, x, y, gz in cells]
    i, j, x, y, gz = cells[0]
    z = gz + .08
    G.box(b.a(g, 'panel_warm'), (x, y, z + 1.4), (2.0, 0, 0), (0, 1.6, 0), (0, 0, 1.4))
    G.box(b.a(g, 'paint_grey'), (x, y, z + 2.95), (2.8, 0, 0), (0, 2.4, 0), (0, 0, .15))
    for k, (i2, j2, x2, y2, gz2) in enumerate(cells[3:15:3]):
        G.box(b.a(g, 'boards'), (x2, y2, gz2 + .08 + .45), (.9, 0, 0), (0, .25, 0), (0, 0, .05))
        for sx in (-.75, .75):
            G.box(b.a(g, 'paint_grey'), (x2 + sx, y2, gz2 + .08 + .21), (.05, 0, 0), (0, .22, 0), (0, 0, .21))
    return len(cells)


def low_shop(b, lot, pts, gz, h=9.0):
    """Two-storey shop block on a footprint hull (replaces a base-map block taller than the 30 m lot limit)."""
    g = f'LOT27_{lot}'
    hull = convex_hull(pts)
    if len(hull) < 3:
        return
    G.prism(b.a(g, 'shop_wall'), hull, gz, gz + h, top=False)
    G.prism(b.a(g, 'concrete_dark'), hull, gz + h, gz + h + .01, top=True, sides=False)
    cx = sum(p[0] for p in hull) / len(hull)
    cy = sum(p[1] for p in hull) / len(hull)
    G.box(b.a(g, 'paint_grey'), (cx, cy, gz + h + 1.2), (2.5, 0, 0), (0, 2.0, 0), (0, 0, 1.2))
