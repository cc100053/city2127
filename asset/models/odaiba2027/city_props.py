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


def parking(b, lot, cells, max_cells=260):
    """Surface car park on the free cells: one asphalt pad 8 cm proud, stall rows (2.5 x 5 m, lines 6 cm above the pad)
    between 5 m aisles, an attendant booth."""
    g = f'LOT27_{lot}'
    cells = largest_cluster(nearest(lot, cells, max_cells))
    if not cells:
        return 0
    top = max(c[4] for c in cells) + .08
    surface(b.a(g, 'asphalt'), cells, top, min(c[4] for c in cells) - .15)
    line = b.a(g, 'marking')
    h = CELL / 2
    for i, j, x, y, gz in cells:
        if j % 4 in (0, 1):
            G.box(line, (x - h + .08, y, top + .07), (.06, 0, 0), (0, h, 0), (0, 0, .01), faces={'+z', '+x', '-x'})
    i, j, x, y, gz = cells[0]
    G.box(b.a(g, 'panel_white'), (x, y, top + 1.3), (1.5, 0, 0), (0, 1.0, 0), (0, 0, 1.3))
    G.box(b.a(g, 'glass_tint'), (x, y - 1.02, top + 1.6), (1.2, 0, 0), (0, .02, 0), (0, 0, .5))
    return len(cells)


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
