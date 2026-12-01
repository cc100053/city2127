"""Q06-A tensegrity floors (design .dream-loop/q06a/Q06-A_Design.md v1.1, target 銀糸で浮かぶ五層の未来建築-1.png,
2026-12-01): the old block is gone; four thin elongated-hexagon floors and a roof plate hang in the air, each turned a
little, held only by slim straight struts that never touch each other and a few hundred silver cables. Glass rooms and
planted terraces sit on the floors; only four small metal feet touch the ground, so the park runs underneath. A glass
car rides four guide cables at the +X end, hung from a short arm off the roof plate.

Building only (owner rule 2026-11-30): no lawn, trees, paths or people under it; the feet, the flush landing disc and the
lift belong to the building. Terrace planters, shrubs, small trees and furniture ride on the floors.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_tensegrity_floors.py
Writes q06a-tensegrity-floors-2127.blend and .glb next to this file (glTF, no Meshopt/Draco). In a live Blender (MCP)
session run build_live() instead.

Design coordinates are BLENDER (X along the floors, lift at +X, sea +Y by convention, Z up), origin on the ground at the
centre of the four feet; the GLB is three.js (x, y up, z = -Y). Root Q06A_TENSEGRITY_FLOORS, one mesh per static role
named q06a_<role>. Runtime nodes (never merged):
  q06a_lift_car        glass car, origin on its floor centre, resting at L2 (24, 0, 16.0); the runtime changes only Z
                       (stops 0 / 8 / 16 / 24 / 32).
  q06a_cables_t0..t3   the cables of one tier each (t0 = the foot fans, t1 L1-L2, t2 L2-L3, t3 L3-L4), each with its own
                       material instance (q06a_cables_t*): emission colour #EEF6FF at strength 0; the runtime raises it
                       for the tension pulse (t0 -> t3, 0.6 s each, 0.4 s apart, every 8 s).
"""
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'city-kit-2127'))
from geo_helpers import Acc, T, bsolid, bsurface, bullnose, lathe_z, obox, rrect_pts, sweep  # noqa: E402
import modules as M  # noqa: E402

TAU = math.pi * 2
TIP = 2.0                                     # the hexagon's ends run 2 m past the straight long edges
EDGE_T, MID_T = .2, .6                        # slab thickness at the edge and at the middle (underside lens)
SLABS = [  # name, length (tip to tip), width, turn about Z (deg), centre X, top Z, room (w, d, local X) or None
    ('L1', 40.0, 15.0, -8.0, -1.5, 8.0, (16.0, 8.0, 2.0)),     # v1.1 (2026-12-01): turns 10-16 deg apart floor to floor
    ('L2', 38.0, 14.0, 8.0, 2.5, 16.0, (14.0, 8.0, -6.0)),
    ('L3', 36.0, 14.0, -7.0, 0.0, 24.0, (12.0, 7.0, 8.0)),
    ('L4', 38.0, 15.0, 7.0, 2.0, 32.0, (20.0, 9.0, 3.0)),
    ('R', 42.0, 17.0, -3.0, 0.0, 36.8, None),
]
ROOM_H, ROOF_T, ROOF_OVER = 3.6, .2, .6
STRUT_R, STRUT_TIP_R, BALL_R = .175, .1, .25
CABLE_R = .03                                 # 0.06 m, four-sided section
FEET = [(sx * 25.0, sy * 16.0) for sx in (-1, 1) for sy in (-1, 1)]
FOOT_R, FOOT_H, GROUND_STRUT_R = .8, .3, .225
LIFT_X, CAR_R, CAR_H = 24.0, 1.3, 3.0
CAR_REST = 16.0
LIFT_COLUMN = (22.6, 25.4, -1.4, 1.4, 0.0, 35.8)
GUIDES = [(LIFT_X + sx * 1.45, sy * 1.45) for sx in (-1, 1) for sy in (-1, 1)]
STRUT_ANGLE = 40.0                            # degrees above horizontal (gives 10-13 m struts on a 7.2 m rise)

COOL = (.855, .921, 1.0, 1)                   # #EEF6FF
SILVER = (.723, .768, .823, 1)                # #DDE3EA
Q06A_ROLES = {
    'slab': ((.905, .905, .871, 1), None, 0),        # #F4F4F0 pearl-white floor edges, room roofs
    'slab_under': ((.815, .823, .799, 1), None, 0),  # #E9EAE7 seamless underside, a shade greyer
    'room_roof': ((.905, .905, .871, 1), None, 0),   # room roofs (slab white; own mesh so the review can test it)
    'bridge': ((.905, .905, .871, 1), None, 0),      # lift bridge decks (slab white; own mesh for the review)
    'terrace': ((.700, .670, .620, 1), None, 0),     # light warm stone terrace floor
    'room_floor': ((.560, .410, .270, 1), None, 0),  # light wood inside the glass rooms
    'frame': ((.900, .900, .880, 1), None, 0),       # thin white mullions, handrails, gates
    'glass': ((.780, .860, .900, .20), None, 0),     # cool, low-reflection room and car glass (double-sided)
    'rail_glass': ((.850, .920, .950, .16), None, 0),
    'planter': ((.880, .880, .860, 1), None, 0),
    'shrub': ((.150, .360, .080, 1), None, 0),
    'shrub_l': ((.300, .540, .150, 1), None, 0),
    'tree': ((.180, .420, .090, 1), None, 0),
    'tree_l': ((.350, .600, .170, 1), None, 0),
    'strut': ((.584, .610, .644, 1), None, 0),       # #C9CDD2 brushed stainless struts
    'node': ((.800, .820, .850, 1), None, 0),        # polished balls and strut tips
    'foot': ((.750, .770, .800, 1), None, 0),        # polished steel feet
    'guide': (SILVER, None, 0),                      # lift guide cables (static)
    'lift': ((.920, .920, .910, 1), None, 0),        # white rounded lift head, arm, car bands
    'landing': ((.791, .753, .687, 1), None, 0),     # #E6E1D8 flush stone landing disc
    'groove': ((.300, .300, .300, 1), None, 0),
    'opening': ((.110, .110, .120, 1), None, 0),     # roof stair opening
    'cables_t0': (SILVER, COOL, 0.0), 'cables_t1': (SILVER, COOL, 0.0),
    'cables_t2': (SILVER, COOL, 0.0), 'cables_t3': (SILVER, COOL, 0.0),
}
TIERS = ('cables_t0', 'cables_t1', 'cables_t2', 'cables_t3')
ROUGH = {'slab': .35, 'slab_under': .35, 'room_roof': .35, 'bridge': .35, 'terrace': .7, 'glass': .05, 'rail_glass': .05, 'strut': .3, 'node': .15,
         'foot': .2, 'guide': .25, 'lift': .3, 'landing': .7, 'shrub': .9, 'shrub_l': .9, 'tree': .9, 'tree_l': .9,
         **{t: .25 for t in TIERS}}
METAL = {'strut': 1.0, 'node': 1.0, 'foot': 1.0, 'guide': .8, **{t: .8 for t in TIERS}}
SMOOTH = {'strut': 40, 'node': 50, 'foot': 40, 'lift': 40, 'shrub': 1, 'shrub_l': 1, 'tree': 1, 'tree_l': 1,
          **{t: 100 for t in TIERS}, 'guide': 100}                                   # cables: one smooth piece each
DOUBLE = ('glass', 'rail_glass')


# ---------------------------------------------------------------- slab geometry (Blender coordinates)

def offset_poly(pts, d):
    """Inward offset of a convex counter-clockwise polygon by d metres."""
    m = len(pts)
    lines = []
    for i in range(m):
        a, b = pts[i], pts[(i + 1) % m]
        ex, ey = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(ex, ey)
        nx, ny = -ey / ln, ex / ln
        lines.append(((a[0] + nx * d, a[1] + ny * d), (ex, ey)))
    out = []
    for i in range(m):
        (p, r), (q, s) = lines[i - 1], lines[i]
        den = r[0] * s[1] - r[1] * s[0]
        t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den
        out.append((p[0] + r[0] * t, p[1] + r[1] * t))
    return out


class Slab:
    def __init__(self, name, L, W, rot, dx, top, room):
        self.name, self.L, self.W, self.top, self.room = name, L, W, top, room
        self.th, self.dx = math.radians(rot), dx
        self.c, self.s = math.cos(self.th), math.sin(self.th)
        h, w = L / 2, W / 2
        self.local = [(h, 0), (h - TIP, w), (-h + TIP, w), (-h, 0), (-h + TIP, -w), (h - TIP, -w)]

    def w(self, lx, ly):
        return (self.dx + lx * self.c - ly * self.s, lx * self.s + ly * self.c)

    def inv(self, x, y):
        x -= self.dx
        return (x * self.c + y * self.s, -x * self.s + y * self.c)

    def poly(self, inset=0.0, scale=1.0):
        pts = offset_poly(self.local, inset) if inset else self.local
        return [(p[0] * scale, p[1] * scale) for p in pts]

    def wpoly(self, inset=0.0, scale=1.0, z=0.0):
        return [(*self.w(*p), z) for p in self.poly(inset, scale)]

    def under_z(self, inset):
        """Underside height at `inset` metres in from a long edge (edge band, then the lens to the middle)."""
        k1, k2 = self.W / 2 * .2, self.W / 2 * .5
        if inset <= k1:
            return self.top - EDGE_T - .25 * inset / k1
        return self.top - .45 - .15 * min(1.0, (inset - k1) / (k2 - k1))

    def edge_x(self):
        return self.L / 2 - TIP

    def tip(self):
        return self.w(self.L / 2, 0)


SL = [Slab(*s) for s in SLABS]


def rbox(acc, c, size, th):
    """Box centred c (Blender), size (along local X, along local Y, height), turned th about Z."""
    obox(acc, T(c), (size[0], size[2], size[1]), (math.cos(th), -math.sin(th)), (-math.sin(th), -math.cos(th)))


def slab_body(ctx, sl):
    a = ctx.a
    rings = [sl.wpoly(z=sl.top), sl.wpoly(z=sl.top - EDGE_T), sl.wpoly(scale=.8, z=sl.top - .45),
             sl.wpoly(scale=.5, z=sl.top - MID_T)]
    cx, cy = sl.dx, 0.0
    out = lambda c: (c[0] - cx, c[1] - cy, 0)
    down = lambda c: ((c[0] - cx) * .1, (c[1] - cy) * .1, -1)
    bsurface(a['terrace'], rings[0], [tuple(range(6))], lambda c: (0, 0, 1))
    for (r0, r1), role, want in (((0, 1), 'slab', out), ((1, 2), 'slab_under', down), ((2, 3), 'slab_under', down)):
        verts = rings[r0] + rings[r1]
        bsurface(a[role], verts, [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], want)
    bsurface(a['slab_under'], rings[3], [tuple(range(6))], lambda c: (0, 0, -1))


def railing(ctx, sl, gap_tip):
    """Glass railing with a white handrail round the slab edge; open at the +X tip where the lift bridge lands."""
    a = ctx.a
    pts = sl.poly(.15)
    m = len(pts)
    for i in range(m):
        p, q = pts[i], pts[(i + 1) % m]
        if gap_tip and i == 0:                                                 # tip -> back corner: start 1.4 m in
            p = (p[0] + (q[0] - p[0]) * 1.4 / math.dist(p, q), p[1] + (q[1] - p[1]) * 1.4 / math.dist(p, q))
        if gap_tip and i == m - 1:                                             # front corner -> tip: stop 1.4 m short
            q = (q[0] + (p[0] - q[0]) * 1.4 / math.dist(p, q), q[1] + (p[1] - q[1]) * 1.4 / math.dist(p, q))
        wp, wq = sl.w(*p), sl.w(*q)
        bsurface(a['rail_glass'], [(*wp, sl.top), (*wq, sl.top), (*wq, sl.top + 1.05), (*wp, sl.top + 1.05)],
                 [(0, 1, 2, 3)], lambda c: (c[0] - sl.dx, c[1], 0))
        ang = math.atan2(wq[1] - wp[1], wq[0] - wp[0])
        mid = ((wp[0] + wq[0]) / 2, (wp[1] + wq[1]) / 2, sl.top + 1.08)
        rbox(a['frame'], mid, (math.dist(wp, wq) + .06, .07, .06), ang)


# ---------------------------------------------------------------- rooms and terraces

def room(ctx, sl, ceiling=None):
    """Glass room on the slab: wood floor, double-sided glass, thin white mullions, white roof (or the slab above)."""
    a = ctx.a
    rw, rd, rx = sl.room
    th = sl.th
    z0 = sl.top
    z1 = ceiling if ceiling else z0 + ROOM_H
    cx, cy = sl.w(rx, 0)
    rbox(a['room_floor'], (cx, cy, z0 + .025), (rw, rd, .05), th)
    corners = [sl.w(rx + sx * rw / 2, sy * rd / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(4):
        p, q = corners[i], corners[(i + 1) % 4]
        bsurface(a['glass'], [(*p, z0 + .05), (*q, z0 + .05), (*q, z1), (*p, z1)], [(0, 1, 2, 3)],
                 lambda c: (c[0] - cx, c[1] - cy, 0))
        ln = math.dist(p, q)
        n = max(2, round(ln / 1.6))
        ang = math.atan2(q[1] - p[1], q[0] - p[0])
        for j in range(n + 1):
            f = j / n
            x, y = p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f
            rbox(a['frame'], (x, y, (z0 + z1) / 2), (.12 if j in (0, n) else .07, .07, z1 - z0), ang)
        for z in (z0 + .08, z1 - .05):
            rbox(a['frame'], ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z), (ln, .08, .08), ang)
    if not ceiling:
        rbox(a['room_roof'], (cx, cy, z0 + ROOM_H + ROOF_T / 2), (rw + 2 * ROOF_OVER, rd + 2 * ROOF_OVER, ROOF_T), th)
    furnish_room(ctx, sl)


ROOM_FURNITURE = {   # slab: [(kit prop, local x in the room, local y, yaw about the slab axis)]
    'L1': [('meeting_table', -4.5, -.8, 0), ('meeting_table', 1.0, -.8, 0), ('bookshelf', -5.5, 3.6, math.pi),
           ('bookshelf', -4.4, 3.6, math.pi), ('bookshelf', 5.0, 3.6, math.pi), ('sofa', 5.2, -2.2, 0)],
    'L2': [('cafe_set', -4.0, -1.5, 0), ('cafe_set', 0.0, -1.5, 0), ('cafe_set', 4.0, -1.5, 0),
           ('kitchen_counter', 0.0, 3.3, math.pi), ('cafe_set', -3.0, 1.5, 0)],
    'L3': [('bookshelf', -4.5, 3.1, math.pi), ('bookshelf', -3.4, 3.1, math.pi), ('bookshelf', -2.3, 3.1, math.pi),
           ('bookshelf', 3.2, 3.1, math.pi), ('meeting_table', 0.0, -.8, 0), ('sofa', 3.5, -2.0, 0)],
    'L4': [('meeting_table', -6.0, -1.0, 0), ('meeting_table', -1.0, -1.0, 0), ('meeting_table', 4.0, -1.0, 0),
           ('bookshelf', -8.0, 4.1, math.pi), ('bookshelf', -6.9, 4.1, math.pi), ('sofa', 7.5, 2.5, math.pi),
           ('tree_indoor', 8.8, -3.4, 0), ('kitchen_counter', 2.0, 3.8, math.pi)],
}


def furnish_room(ctx, sl):
    rx = sl.room[2]
    for name, lx, ly, yaw in ROOM_FURNITURE[sl.name]:
        x, y = sl.w(rx + lx, ly)
        p = T((x, y, sl.top + .05))
        M.kit_prop(ctx, name, p[0], p[1], p[2], sl.th + yaw)


def seg_dist(p, q, r, s):
    """Shortest distance between 3D segments pq and rs."""
    d1 = [q[i] - p[i] for i in range(3)]
    d2 = [s[i] - r[i] for i in range(3)]
    w = [p[i] - r[i] for i in range(3)]
    a = sum(x * x for x in d1)
    e = sum(x * x for x in d2)
    b = sum(d1[i] * d2[i] for i in range(3))
    c = sum(d1[i] * w[i] for i in range(3))
    f = sum(d2[i] * w[i] for i in range(3))
    den = a * e - b * b
    sc = 0.0 if den < 1e-9 else max(0.0, min(1.0, (b * f - c * e) / den))
    tc = (b * sc + f) / e if e > 1e-9 else 0.0
    if tc < 0:
        tc, sc = 0.0, max(0.0, min(1.0, -c / a))
    elif tc > 1:
        tc, sc = 1.0, max(0.0, min(1.0, (b - c) / a))
    return math.dist([p[i] + d1[i] * sc for i in range(3)], [r[i] + d2[i] * tc for i in range(3)])


STRUTS = []                                   # (p0, p1, radius, label)
ENDS = {}                                     # slab name -> plan points where struts already end (keep the next tier off)
TREES = []                                    # (x, y, z0, z1, radius)


def room_box(sl):
    """A slab's room as (slab, local x0, x1, y0, y1, z0, z1), roof overhang included."""
    rw, rd, rx = sl.room
    over = 0 if sl.name == 'L4' else ROOF_OVER
    z1 = SL[4].top - .55 if sl.name == 'L4' else sl.top + ROOM_H + ROOF_T
    return (sl, rx - rw / 2 - over, rx + rw / 2 + over, -rd / 2 - over, rd / 2 + over, sl.top, z1)


def strut_hits_room(p0, p1, r, n=60):
    """Does the segment, thickened by r, enter any room box (glass walls and roof)?"""
    for sl in SL:
        if not sl.room:
            continue
        s, x0, x1, y0, y1, z0, z1 = room_box(sl)
        for k in range(n + 1):
            f = k / n
            x, y, z = (p0[i] + (p1[i] - p0[i]) * f for i in range(3))
            lx, ly = s.inv(x, y)
            if x0 - r < lx < x1 + r and y0 - r < ly < y1 + r and z0 - r < z < z1 + r:
                return True
    return False


def clear_of_struts(x, y, z0, z1, r):
    return all(seg_dist((x, y, z0), (x, y, z1), p, q) > r + rad + .3 for p, q, rad, _ in STRUTS)


def terrace(ctx, sl, rng, trees, cafes):
    """Planters with shrubs round the terrace band, small trees in some, cafe sets beside the room."""
    a = ctx.a
    ring = sl.poly(1.5)
    m = len(ring)
    spots = []
    for i in range(m):
        p, q = ring[i], ring[(i + 1) % m]
        n = max(1, int(math.dist(p, q) / 4.5))
        for j in range(n):
            f = (j + .5) / n
            spots.append(((p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f), math.atan2(q[1] - p[1], q[0] - p[0])))
    rw, rd, rx = sl.room if sl.room else (0, 0, 0)
    placed = 0
    for k, ((lx, ly), ang) in enumerate(spots):
        if sl.room and abs(lx - rx) < rw / 2 + 1.2 and abs(ly) < rd / 2 + 1.2:
            continue
        if sl.name != 'R' and lx > sl.L / 2 - 4:                             # keep the bridge landing clear
            continue
        x, y = sl.w(lx, ly)
        tree_here = placed < trees and k % 2 == 0
        if not clear_of_struts(x, y, sl.top, sl.top + 4.0, 1.6 if tree_here else 1.0):
            continue
        wang = sl.th + ang
        rbox(a['planter'], (x, y, sl.top + .25), (1.8, .8, .5), wang)
        for d in (-.45, .45):
            px, py = x + math.cos(wang) * d, y + math.sin(wang) * d
            r0 = rng.uniform(.45, .6)
            M.facet_blob(a['shrub' if (k + int(d > 0)) % 3 else 'shrub_l'], T((px, py, sl.top + .7)), (r0, r0 * .75, r0),
                         rng, 6, 3, .18)
        if tree_here:
            h = rng.uniform(3.0, 3.4)
            M.facet_tree(ctx, T((x, y, sl.top + .5)), h=h, crown=1.2, trunk='bark', roles=('tree', 'tree_l'), blobs=6)
            TREES.append((x, y, sl.top + .5, sl.top + .5 + h, 1.4))
            placed += 1
    done = 0
    for lx in ((rx - rw / 2 - 3.0), (rx + rw / 2 + 3.0), (rx - rw / 2 - 6.0)):
        if done >= cafes or abs(lx) > sl.edge_x() - 2.5 or lx > sl.L / 2 - 6:
            continue
        x, y = sl.w(lx, 0)
        if not clear_of_struts(x, y, sl.top, sl.top + 1.2, 1.2):
            continue
        p = T((x, y, sl.top))
        M.kit_prop(ctx, 'cafe_set', p[0], p[1], p[2], sl.th + .4)
        done += 1


def roof_garden(ctx, sl, rng):
    """R: planters, shrubs and small trees (tops ≈ 40.5 m), benches, and the stair opening up from L4."""
    a = ctx.a
    terrace(ctx, sl, rng, 6, 0)
    l4 = SL[3]
    rx = l4.room[2]
    x, y = l4.w(rx - 7.0, 2.0)
    rbox(a['opening'], (x, y, sl.top + .01), (3.0, 1.6, .02), sl.th)
    lx, ly = sl.inv(x, y)
    for (ox, oy, sx, sy) in ((0, .85, 3.0, .06), (0, -.85, 3.0, .06), (-1.55, 0, .06, 1.7)):
        px, py = sl.w(lx + ox, ly + oy)
        rbox(a['rail_glass'], (px, py, sl.top + .55), (sx, sy, 1.1), sl.th)
        rbox(a['frame'], (px, py, sl.top + 1.1), (sx, max(sy, .07), .06), sl.th)
    for k, (bx, by) in enumerate(((-12.0, -3.5), (-6.0, 4.0), (6.0, -4.0), (12.0, 3.5))):
        px, py = sl.w(bx, by)
        p = T((px, py, sl.top))
        M.kit_prop(ctx, 'bench', p[0], p[1], p[2], sl.th + (0 if by < 0 else math.pi))


# ---------------------------------------------------------------- struts, nodes, cables

def strut(ctx, p0, p1, r=STRUT_R, label=''):
    """Straight strut with polished cone tips (r tip 0.1 m) and a polished ball at each end."""
    a = ctx.a
    STRUTS.append((p0, p1, r, label))
    d = [p1[i] - p0[i] for i in range(3)]
    ln = math.sqrt(sum(x * x for x in d))
    t = [x / ln for x in d]
    ref = (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0)
    u = M._unit(M._cross(t, ref))
    w = M._cross(t, u)
    n = 10

    def ring(f, rr):
        c = [p0[i] + d[i] * f for i in range(3)]
        return [tuple(c[i] + rr * (math.cos(TAU * j / n) * u[i] + math.sin(TAU * j / n) * w[i]) for i in range(3))
                for j in range(n)]
    ft = min(.12, 1.2 / ln)
    sections = [(0, STRUT_TIP_R), (ft, r), (1 - ft, r), (1, STRUT_TIP_R)]
    for (f0, r0), (f1, r1), role in ((sections[0], sections[1], 'node'), (sections[1], sections[2], 'strut'),
                                     (sections[2], sections[3], 'node')):
        verts = ring(f0, r0) + ring(f1, r1)
        faces = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)]
        bsurface(a[role], verts, faces, lambda c: _radial(c, p0, t))
    for p in (p0, p1):
        M.ell(a['node'], T(p), (BALL_R, 0, 0), (0, BALL_R, 0), (0, 0, BALL_R), 10, 6)


def _radial(c, p0, t):
    v = [c[i] - p0[i] for i in range(3)]
    k = sum(v[i] * t[i] for i in range(3))
    return tuple(v[i] - k * t[i] for i in range(3))


CABLES = {t: [] for t in TIERS}


def cable(ctx, tier, p0, p1):
    """Four-sided 0.06 m cable from p0 to p1 into one tier's mesh."""
    CABLES[tier].append((p0, p1))
    d = [p1[i] - p0[i] for i in range(3)]
    ln = math.sqrt(sum(x * x for x in d))
    t = [x / ln for x in d]
    ref = (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0)
    u = M._unit(M._cross(t, ref))
    w = M._cross(t, u)
    off = [tuple(CABLE_R * (math.cos(TAU * j / 4 + .785) * u[i] + math.sin(TAU * j / 4 + .785) * w[i]) for i in range(3))
           for j in range(4)]
    verts = [tuple(p0[i] + o[i] for i in range(3)) for o in off] + [tuple(p1[i] + o[i] for i in range(3)) for o in off]
    bsurface(ctx.a[tier], verts, [(j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j) for j in range(4)], lambda c: _radial(c, p0, t))


def clamp(sl, lx, side=None, inset=.05):
    """A cable clamp on the slab edge just under the top: local x on a long edge (side ±1) or a local point."""
    if side is None:
        x, y = sl.w(*lx)
    else:
        x, y = sl.w(lx, side * (sl.W / 2 - inset))
    return (x, y, sl.top - .1)


def long_edge_x(sl, x_world, side, inset):
    """Local x on a slab long edge (side ±1, `inset` in) whose world X is x_world (clamped to the straight edge)."""
    ly = side * (sl.W / 2 - inset)
    lx = ((x_world - sl.dx) + ly * sl.s) / sl.c
    return max(-sl.edge_x() + .8, min(sl.edge_x() - .8, lx))


PATTERNS = (  # per long edge: (fraction of the half edge where the lower end sits, rising direction ±X, inset)
    ((-.82, 1, .3), (-.12, -1, 2.0), (.30, 1, .3)),
    ((-.30, -1, .3), (.12, 1, 2.0), (.82, -1, .3)),
)


def tier(ctx, g):
    """Six struts between slab g and g + 1 (three a long edge, an X pair and a single), their nodes and cables."""
    A, B = SL[g], SL[g + 1]
    name = TIERS[g + 1]
    nodes = []
    for side in (-1, 1):
        pat = PATTERNS[(g + (side > 0)) % 2]
        for frac, direction, ins in pat:
            base = (frac + (g - 1) * .1) * A.edge_x()
            best = None
            alt = (ins, .75, 1.15, 1.6, 2.0 if ins < 1 else .3)                # insets to try (all within 2 m)
            offs = (0, 1.3, -1.3, 2.6, -2.6, 3.9, -3.9, 5.2, -5.2, 6.5, -6.5, 7.8, -7.8)
            dirs = (direction, -direction)                                      # flipping one keeps an X or V
            for off, ins, dr in [(o, i, d) for d in dirs for i in alt for o in offs]:
                lxa = base + off
                xa, ya = A.w(lxa, side * (A.W / 2 - ins))
                p0 = (xa, ya, A.top + BALL_R)
                rise = B.under_z(ins) - BALL_R - p0[2]
                xb_target = xa + dr * rise / math.tan(math.radians(STRUT_ANGLE))
                lxb = long_edge_x(B, xb_target, side, ins)
                xb, yb = B.w(lxb, side * (B.W / 2 - ins))
                p1 = (xb, yb, B.under_z(ins) - BALL_R)
                if abs(lxb) >= B.edge_x() - .81 or abs(lxa) >= A.edge_x() - .8:
                    continue
                gap = min([math.hypot(xa - e[0], ya - e[1]) - 2.4 for e in ENDS.get(A.name, [])] or [9])
                clear = min([seg_dist(p0, p1, q0, q1) - STRUT_R - rq - .7 for q0, q1, rq, _ in STRUTS] or [9])
                room_pen = -10 if strut_hits_room(p0, p1, STRUT_R + .3) else 0
                score = min(gap, clear, 0) + room_pen - abs(off) * .001 - (ins != alt[0]) * .01 - (dr != direction) * .05
                if best is None or score > best[0]:
                    best = (score, lxa, xa, ya, lxb, xb, yb, p0, p1, ins)
            _, lxa, xa, ya, lxb, xb, yb, p0, p1, ins = best
            ENDS.setdefault(A.name, []).append((xa, ya))
            ENDS.setdefault(B.name, []).append((xb, yb))
            strut(ctx, p0, p1, label=f'{A.name}-{B.name}')
            nodes.append((p0, 'low', side, lxa, A))
            nodes.append((p1, 'high', side, lxb, B))
            lo_x = long_edge_x(B, xa, side, .05)                               # node -> clamps on the other slab
            for dxl in (-2.5, 2.5):
                cable(ctx, name, p0, clamp(B, max(-B.edge_x(), min(B.edge_x(), lo_x + dxl)), side))
            hi_x = long_edge_x(A, xb, side, .05)
            for dxl in (-2.5, 2.5):
                cable(ctx, name, p1, clamp(A, max(-A.edge_x(), min(A.edge_x(), hi_x + dxl)), side))
    for side in (-1, 1):                                                       # node <-> neighbouring node
        ns = sorted([n for n in nodes if n[2] == side], key=lambda n: n[0][0])
        for i in range(0, len(ns) - 1):
            if ns[i][1] != ns[i + 1][1] and math.dist(ns[i][0], ns[i + 1][0]) > 1.5:
                cable(ctx, name, ns[i][0], ns[i + 1][0])
    for side in (-1, 1):                                                       # zigzag every ~4 m along the long edges
        ex = min(A.edge_x(), B.edge_x())
        n = int(2 * ex / 4)
        for k in range(n):
            ca = clamp(A, -ex + 1 + 4 * k, side)
            lxb = long_edge_x(B, ca[0] + (4 if k % 2 == 0 else -4), side, .05)
            cable(ctx, name, ca, clamp(B, lxb, side))


def feet(ctx):
    """Four polished foot discs with anchor seats, one long strut each to the near L1 corner node, ten fan cables."""
    a = ctx.a
    L1 = SL[0]
    for fx, fy in FEET:
        sx, sy = (1 if fx > 0 else -1), (1 if fy > 0 else -1)
        lathe_z(a['foot'], fx, fy, [(.05, 0), (FOOT_R, 0), (FOOT_R, FOOT_H - .05), (FOOT_R - .05, FOOT_H),
                                    (.05, FOOT_H)], 28)
        lathe_z(a['node'], fx, fy, [(.05, FOOT_H), (.42, FOOT_H), (.36, FOOT_H + .14), (.2, FOOT_H + .24),
                                    (.05, FOOT_H + .26)], 20)
        anchor = (fx, fy, FOOT_H + .2)
        cx, cy = L1.w(sx * (L1.edge_x() - .8), sy * (L1.W / 2 - .8))
        top = (cx, cy, L1.under_z(.8) - BALL_R)
        strut(ctx, anchor, top, r=GROUND_STRUT_R, label=f'foot{sx:+d}{sy:+d}')
        corner = (sx * L1.edge_x(), sy * L1.W / 2)
        tip = (sx * L1.L / 2, 0)
        pts = [(sx * (L1.edge_x() - d), sy * (L1.W / 2 - .05)) for d in (1.5, 3.2, 4.9, 6.6, 8.3, 10.0)]
        pts += [(corner[0] + (tip[0] - corner[0]) * f, corner[1] + (tip[1] - corner[1]) * f) for f in (.2, .4, .6, .8)]
        for p in pts:
            cable(ctx, 'cables_t0', (fx, fy, FOOT_H + .2), clamp(L1, p))


# ---------------------------------------------------------------- lift

CAR = {'glass': Acc(), 'lift': Acc(), 'room_floor': Acc()}


def lift(ctx):
    """Flush landing disc, four guide cables, the arm off R's +X tip with the rounded head, bridges, and the car."""
    a = ctx.a
    R = SL[4]
    lathe_z(a['landing'], LIFT_X, 0, [(.05, -.05), (2.45, -.05), (2.45, 0), (.05, 0)], 40)
    lathe_z(a['groove'], LIFT_X, 0, [(2.45, -.05), (2.52, -.05), (2.52, -.01), (2.45, -.01)], 40)
    arm_z0 = R.top - .5
    for gx, gy in GUIDES:
        cable_static(a['guide'], (gx, gy, 0), (gx, gy, arm_z0))
    tx, ty = R.tip()
    x0 = tx - 1.5
    obox(a['lift'], T(((x0 + LIFT_X + 1.6) / 2, 0, arm_z0 + .25)), (LIFT_X + 1.6 - x0, .5, 2.5))
    sweep(a['lift'], lambda k: rrect_pts(LIFT_X, 0, 1.5, 1.5, (.6,) * 4, 4, k), bullnose(R.top, R.top + 1.5, .35))
    for sl in SL[:4]:
        bridge(ctx, sl)
    car(CAR)


def cable_static(acc, p0, p1):
    d = [p1[i] - p0[i] for i in range(3)]
    ln = math.sqrt(sum(x * x for x in d))
    t = [x / ln for x in d]
    ref = (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0)
    u = M._unit(M._cross(t, ref))
    w = M._cross(t, u)
    off = [tuple(CABLE_R * (math.cos(TAU * j / 4 + .785) * u[i] + math.sin(TAU * j / 4 + .785) * w[i]) for i in range(3))
           for j in range(4)]
    verts = [tuple(p0[i] + o[i] for i in range(3)) for o in off] + [tuple(p1[i] + o[i] for i in range(3)) for o in off]
    bsurface(acc, verts, [(j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j) for j in range(4)], lambda c: _radial(c, p0, t))


BRIDGES = []


def bridge(ctx, sl):
    """2 m deck from 1 m inside the slab's +X tip to a square end 0.15 m short of the car (so no corner enters the lift
    column), glass railings on both sides, a gate across the car end."""
    a = ctx.a
    tx, ty = sl.tip()
    ex = LIFT_X - CAR_R - .15
    nx, ny = -sl.s, sl.c                                                       # the slab's local +Y in world
    sx, sy = sl.w(sl.L / 2 - 1.0, 0)
    start = [(sx - nx, sy - ny), (sx + nx, sy + ny)]                           # right (-Y), left (+Y)
    end = [(ex, -1.0), (ex, 1.0)]
    BRIDGES.append((sl.name, round(math.hypot(ex - tx, ty), 2)))
    z1, z0 = sl.top, sl.top - .2
    quad = [start[0], end[0], end[1], start[1]]
    verts = [(x, y, z0) for x, y in quad] + [(x, y, z1) for x, y in quad]
    bsolid(a['bridge'], verts, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    for side in (0, 1):                                                        # side railings, 5 cm in from the edge
        p, q = start[side], end[side]
        ln = math.dist(p, q)
        d = ((q[0] - p[0]) / ln, (q[1] - p[1]) / ln)
        perp = (-d[1], d[0])
        if perp[0] * (sx - p[0]) + perp[1] * (sy - p[1]) < 0:
            perp = (-perp[0], -perp[1])
        p = (p[0] + perp[0] * .05, p[1] + perp[1] * .05)
        q = (q[0] + perp[0] * .05 - d[0] * .2, q[1] + perp[1] * .05 - d[1] * .2)
        bsurface(a['rail_glass'], [(*p, z1), (*q, z1), (*q, z1 + 1.05), (*p, z1 + 1.05)], [(0, 1, 2, 3)],
                 lambda c, n=perp: (n[0], n[1], 0))
        ang = math.atan2(q[1] - p[1], q[0] - p[0])
        rbox(a['frame'], ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z1 + 1.08), (math.dist(p, q), .07, .06), ang)
    gx = ex - .12
    for gy in (-.93, .93):                                                     # gate posts and leaf
        rbox(a['frame'], (gx, gy, z1 + .6), (.1, .1, 1.2), 0)
    rbox(a['rail_glass'], (gx, 0, z1 + .55), (.03, 1.76, 1.0), 0)
    rbox(a['frame'], (gx, 0, z1 + 1.07), (.06, 1.76, .06), 0)


def car(parts):
    """Glass cylinder Ø 2.6 m, 3 m tall: a white 0.3 m band under the floor (the floor surface is the car origin, level
    with the bridge decks at every stop; at the ground stop it sits in a 0.3 m pit under the landing disc), glass to
    2.4 m, a white 0.3 m band and roof on top, a door frame toward -X. Built at its rest stop (floor at CAR_REST)."""
    z0 = CAR_REST
    top = z0 + CAR_H - .3
    lathe_z(parts['lift'], LIFT_X, 0, [(.05, z0 - .3), (CAR_R, z0 - .3), (CAR_R, z0), (.05, z0)], 32)
    lathe_z(parts['lift'], LIFT_X, 0, [(CAR_R - .06, top - .3), (CAR_R, top - .3), (CAR_R, top), (.05, top),
                                       (.05, top - .3)], 32)
    lathe_z(parts['glass'], LIFT_X, 0, [(CAR_R - .02, z0), (CAR_R - .02, top - .3)], 32, closed=False)
    for deg in (155, 205):                                                      # door frame posts facing -X
        th = math.radians(deg)
        x, y = LIFT_X + (CAR_R - .02) * math.cos(th), (CAR_R - .02) * math.sin(th)
        obox(parts['lift'], T((x, y, (z0 + top - .3) / 2)), (.08, top - .3 - z0, .08))
    lathe_z(parts['room_floor'], LIFT_X, 0, [(.05, z0), (CAR_R - .07, z0), (CAR_R - .07, z0 + .02), (.05, z0 + .02)], 24)


# ---------------------------------------------------------------- assembly

def build(ctx, rng):
    STRUTS.clear()
    ENDS.clear()
    TREES.clear()
    BRIDGES.clear()
    for t in TIERS:
        CABLES[t].clear()
    for k in CAR:
        CAR[k] = Acc()
    feet(ctx)
    for g in range(3):
        tier(ctx, g)
    for i, sl in enumerate(SL):
        slab_body(ctx, sl)
        railing(ctx, sl, gap_tip=sl.name != 'R')
        if sl.room:
            room(ctx, sl, ceiling=SL[4].top - .55 if sl.name == 'L4' else None)
        if sl.name == 'R':
            roof_garden(ctx, sl, rng)
        else:
            terrace(ctx, sl, rng, 3, 2)
    lift(ctx)


def checks():
    """Design-time measurements: strut-to-strut gaps (surface), struts vs rooms and trees, lift column, counts."""
    worst = (1e9, None)
    for i in range(len(STRUTS)):
        for j in range(i + 1, len(STRUTS)):
            p, q, r1, la = STRUTS[i]
            s, t, r2, lb = STRUTS[j]
            d = seg_dist(p, q, s, t) - r1 - r2
            if d < worst[0]:
                worst = (d, f'{la}#{i}/{lb}#{j}')
    trees_hit = sum(1 for (x, y, z0, z1, r) in TREES for p, q, rad, _ in STRUTS if seg_dist((x, y, z0), (x, y, z1), p, q) < r + rad)
    rooms_hit = sum(1 for p, q, rad, _ in STRUTS if strut_hits_room(p, q, rad))
    tips = {sl.name: (tuple(round(v, 2) for v in sl.w(sl.L / 2, 0)), tuple(round(v, 2) for v in sl.w(-sl.L / 2, 0)))
            for sl in SL}
    shifts = {f'{a.name}-{b.name}': (round(abs(b.w(b.L / 2, 0)[1] - a.w(a.L / 2, 0)[1]), 2),
                                     round(abs(b.w(-b.L / 2, 0)[1] - a.w(-a.L / 2, 0)[1]), 2)) for a, b in zip(SL, SL[1:])}
    lengths = [math.dist(p, q) for p, q, r, lab in STRUTS if not lab.startswith('foot')]
    angles = [math.degrees(math.asin(abs(q[2] - p[2]) / math.dist(p, q))) for p, q, r, lab in STRUTS
              if not lab.startswith('foot')]
    return {'struts': len(STRUTS), 'min_strut_gap_m': round(worst[0], 3), 'min_pair': worst[1], 'trees_hit': trees_hit,
            'rooms_hit': rooms_hit, 'tips_xy_plusX_minusX': tips, 'tip_y_shift_m_plusX_minusX': shifts,
            'tier_strut_len_m': (round(min(lengths), 2), round(max(lengths), 2)),
            'tier_strut_angle_deg': (round(min(angles), 1), round(max(angles), 1)),
            'cables': {t: len(v) for t, v in CABLES.items()}, 'cables_total': sum(len(v) for v in CABLES.values()),
            'bridges_m': BRIDGES}


def make_objects(bpy, root):
    from geo_helpers import finish_mesh, material
    import bmesh
    mats = {}

    def mat(role):
        if role not in mats:
            rgba, emit, strength = Q06A_ROLES[role] if role in Q06A_ROLES else M.ROLES[role]
            m = material('q06a_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
            bsdf = next(nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED')
            bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
            if role in DOUBLE:
                m.use_backface_culling = False
            mats[role] = m
        return mats[role]

    rng = random.Random(2127)
    ctx = M.Ctx({k: Acc() for k in [*M.ROLES, *Q06A_ROLES]}, rng)
    build(ctx, rng)
    tris, per = 0, {}
    for role, acc in ctx.a.items():
        if not acc.v:
            continue
        ob = finish_mesh('q06a_' + role, acc, mat(role), SMOOTH.get(role, 30))
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root
        per[ob.name] = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        tris += per[ob.name]
    # The car: one object, three material slots, origin on its floor centre.
    me = bpy.data.meshes.new('q06a_lift_car')
    bm = bmesh.new()
    order = [k for k in CAR if CAR[k].v]
    for idx, k in enumerate(order):
        tmp = finish_mesh('tmp', CAR[k], mat(k), 30)
        n0 = len(bm.faces)
        bm.from_mesh(tmp.data)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]:
            f.material_index = idx
        tm = tmp.data
        bpy.data.objects.remove(tmp)
        bpy.data.meshes.remove(tm)
    for v in bm.verts:
        v.co.x -= LIFT_X
        v.co.z -= CAR_REST
    bm.to_mesh(me)
    bm.free()
    for k in order:
        me.materials.append(mat(k))
    car_ob = bpy.data.objects.new('q06a_lift_car', me)
    car_ob.location = (LIFT_X, 0, CAR_REST)
    bpy.context.scene.collection.objects.link(car_ob)
    car_ob.parent = root
    per['q06a_lift_car'] = sum(len(p.vertices) - 2 for p in me.polygons)
    tris += per['q06a_lift_car']
    root['q06a_checks'] = json.dumps(checks())
    return tris, per


def summary(per):
    return dict(sorted(per.items(), key=lambda kv: -kv[1])[:16])


def build_live():
    import bpy
    for ob in list(bpy.data.objects):
        if ob.name.startswith(('Q06A_', 'q06a_')):
            bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials):
        for d in list(coll):
            if d.name.startswith(('q06a_', 'tmp')) and d.users == 0:
                coll.remove(d)
    root = bpy.data.objects.new('Q06A_TENSEGRITY_FLOORS', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    print('@@LIVE@@', {'tris': tris, 'top': summary(per), 'checks': json.loads(root['q06a_checks'])})
    return tris, per


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new('Q06A_TENSEGRITY_FLOORS', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    blend = os.path.join(HERE, 'q06a-tensegrity-floors-2127.blend')
    glb = os.path.join(HERE, 'q06a-tensegrity-floors-2127.glb')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [root, *root.children_recursive]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_materials='EXPORT', export_animations=False,
                              export_cameras=False, export_lights=False, export_extras=False)
    print('@@BUILD@@', {'tris': tris, 'glb_bytes': os.path.getsize(glb), 'top': summary(per),
                        'checks': json.loads(root['q06a_checks'])})


if __name__ == '__main__':
    main()
