"""Q03-C garden eave housing (design .dream-loop/q03c/Q03-C_Design.md v1.1, target 光る軒の未来庭園住宅 v2;
v1.0 2026-12-03, v1.1 2026-12-04): three rounded white blocks of terraced housing that keep no car. The -X wing (five
storeys), the centre block (seven) and the +X wing (six) stand at the back of the lot in a shallow arc, the wings turned
12 deg towards the front garden they hold (the garden, 11-17 m deep, is built in the city round, not here). Terraces
reach 2.5-4.0 m out at the front and outer sides, their edges staggered floor by floor; the back is a second front
with 1.8 m terraces and floor-to-ceiling glass; a 6 m passage runs through the centre block's ground floor from the
front garden to the back garden, where the shared kitchen opens onto a timber deck; a glass stair-lift core stands in
each seam; each block carries one flat rounded sunshade, reaching forward, at its own height. Along the street, at
the garden's edge, runs one long thin timber eave on Y-forked posts (unchanged from v1.0). When a resident calls a car,
one 6 m bay of the eave's street-edge light band and its pick-up spot light up, and one of the city's white egg cars
(car-family-2127 car_pod, not in this GLB) slides in under that light.

Building only (owner rule 2026-11-30): no people, garden (beds, fruit trees, lawn, paths), ring road or cars. Terrace
planters, the roof gardens, the back deck, the eave and its boarding platform belong to the building and are modelled.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 \
      -P build_garden_eave_housing.py [-- --massing]
Writes q03c-garden-eave-housing-2127.blend and .glb next to this file in the GLB state (the target moment: bay 6 lit,
the other nine dark). --massing writes the grey-model pass (plain storeys, staggered slabs and planters, cores,
sunshades, eave and posts; no facade detail or planting) to massing.blend and no GLB. apply(bpy, STATES[name])
switches the bay lights.

Design coordinates are BLENDER (X along the street, front/street -Y, Z up), origin on the ground at the same point as
Q03-A (`DRAWER_HOUSING`; the city turns it by pi like drawer-housing-2127, so Blender -Y = world -Z and Blender +X =
world -X); the GLB is three.js (x, y up, z = -Y). Root Q03C_GARDEN_EAVE_HOUSING. Static groups q03c_house (plinths,
storeys, slabs, planters, guards, columns, passage, back deck, cores, roofs), q03c_green (planting), q03c_shades
(three sunshade plates and their posts), q03c_eave (eave, posts, beam, gutter), q03c_platform (boarding platform,
kerb, guide tiles, spot rims, benches).
Runtime nodes (not merged with the static meshes; one mesh each):
  q03c_bay_light_01 .. _10   light band under the eave's street edge, bay k = X -30 + 6(k-1) .. -30 + 6k;
                             origin (bay centre X, -10.6, 3.2); material q03c_band_on (#BFE0FF glow) / q03c_band_off.
  q03c_bay_spot_01 .. _10    pick-up spot on the platform, origin on the platform top at the spot centre;
                             material q03c_spot_on (#EEF6FF glow) / q03c_spot_off.
Only glow in the GLB: bay 6's band and spot.
"""
import math
import os
import random
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
for _p in (MODELS, os.path.join(MODELS, 'city-kit-2127'), os.path.join(MODELS, 'q08a-calendar-hall-2127'),
           os.path.join(MODELS, 'q08c-module-shelf-2127')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
from geo_helpers import Acc, T, bsurface, rrect_pts  # noqa: E402
from build_calendar_hall import box3, quad, unit  # noqa: E402  (Q08-A helpers)
from build_module_shelf import cyl, disc, lin, loft, prism, rod  # noqa: E402  (Q08-C primitives)
import modules as M  # noqa: E402

NAME = 'q03c-garden-eave-housing-2127'
ROOT = 'Q03C_GARDEN_EAVE_HOUSING'
MASSING = '--massing' in sys.argv
TAU = math.pi * 2

# ---------------------------------------------------------------- site (Blender metres, design section 2)
ROAD_X, ROAD_Y0 = 30.9, -9.4                     # inside edge of the ring road's sides / front run (not in the GLB)
ROAD_Y1 = 31.0                                   # v1.1: the house covers the ring's back run, folded into garden in C
ROAD_HALF = 3.1
RING = {+1: ((24, -12.5), (29.5, -12.5), (34, -8), (34, -2)),          # ring centre line round the two front
        -1: ((-34, -6.5), (-34, -9.8), (-31.3, -12.5), (-28, -12.5))}  # corners (streetKit drawerHousingAccess)
NEIGHBOUR, NEIGHBOUR_CLEAR = (36.0, 28.0), 6.0   # nearest corner of the tower behind the +X side

# ---------------------------------------------------------------- the house (v1.1: three rounded blocks)
LEVELS = (.15, 4.2, 7.6, 11.0, 14.4, 17.8, 21.2)  # floor tops 1F ... 7F
ROOF_Z = 24.6
SLAB = .35
BLOCKS = {   # centre, half width, half depth, corner radius, turn (deg, counter-clockwise), storeys, front set-back
    'mid': ((0.0, 21.0), 9.0, 6.0, 3.0, 0.0, 7, {5: 1.5, 6: 3.0}),
    'wingL': ((-17.0, 17.0), 8.0, 6.0, 3.0, 12.0, 5, {4: 1.5}),      # -X wing, its front turned towards +X
    'wingR': ((17.0, 17.0), 8.0, 6.0, 3.0, -12.0, 6, {5: 1.5}),      # +X wing
}
WAVE_MEAN, WAVE_AMP, WAVE_L = 3.25, .75, 12.0    # front terrace depth d = 3.25 + 0.75 sin(2 pi s / 12 + k pi / 2)
SIDE_MAX, BACK_D, SEAM_D, PLINTH_D, ROOF_D = 3.0, 1.8, .15, .3, .4
STEP = 1.0                                       # plan sampling along straight walls (arcs: 8 per quarter)
SEAM = (8.92, 17.4)                              # where each wing touches the centre block (mirrored in X)
CORE = ((9.5, 20.0), 3.0, 1.2)                   # stair-lift core in each seam: centre, half length, half width
CORE_TOP = 27.1
COL_LINE, COL_R = 2.5, .175
COL_GAP = {'mid': 9.0, 'wingL': 6.0, 'wingR': 6.0}   # centre: X +-4.5, either side of the passage
PLANTER = {'front': (.6, .7), 'back': (.4, .5), 'roof': (.6, .6)}    # width, height
PASSAGE = (-3.0, 3.0)                            # 1F passage through the centre block (X), Y 15 ... 27
DECK = (8.0, 30.0)                               # back timber deck X -8 ... 8, back edge Y
SHADES = {   # plan centre (block-local), width, depth, highest top Z, posts (block-local)
    'mid': ((0.0, -2.0), 16.0, 11.0, 28.4, ((-5.0, -1.5), (5.0, -1.5), (-5.0, 2.5), (5.0, 2.5))),
    'wingR': ((0.0, -1.5), 13.0, 10.0, 25.0, ((-4.2, -2.0), (4.2, -2.0), (-4.2, 2.5), (4.2, 2.5))),
    'wingL': ((0.0, -1.5), 13.0, 10.0, 21.6, ((-4.2, -2.0), (4.2, -2.0), (-4.2, 2.5), (4.2, 2.5))),
}
SHADE_R, SHADE_T, SHADE_TILT = 1.5, .14, 3.0      # rising 3 deg to the front

# ---------------------------------------------------------------- the eave and the boarding platform (unchanged)
EAVE_X, EAVE_Y0, EAVE_Y1 = 30.0, -10.8, -5.8     # X -30 ... 30, street edge, garden edge
SOFFIT = (3.2, 3.5)                              # underside at the street / garden edge
EAVE_T = .1                                      # thin deck; slats on top (see handoff: gutter on the street edge)
GUTTER_Y = (-10.79, -10.68)                      # slim metal edge = gutter, street side (light face outside it)
POST_Y, POST_R, FORK_Z, ARM = -6.6, .125, 2.6, .9
POST_X = (-29.0,) + tuple(-24.0 + 6.0 * i for i in range(9)) + (29.0,)   # end posts 1 m in (see handoff)
SEG_X0, SEG_W, SEGS, LIT = -30.0, 6.0, 10, 6
LIGHT_Y, LIGHT_W = -10.6, .14
SPOT_Y, SPOT_R, SPOT_T = -8.8, .6, .01
PLAT_Y0, PLAT_Y1, PLAT_Z = -9.4, -6.0, .15
GUIDE_Y = (-7.75, -7.45)
BENCH_BAYS = (2, 6, 9)
CAR = (3.0, -10.4)                               # car_pod centre when stopped (review only)
CAR_Z = .034                                     # ring road top in the city

COOL = lin('EEF6FF')
BLUE = lin('BFE0FF')
Q03C_ROLES = {
    'panel': (lin('F1F0EB'), None, 0),           # slab edges, columns, sunshades, planters, core frames
    'wall': (lin('F2F0EA'), None, 0),
    'frame': (lin('D9B98C'), None, 0),           # window and door frames, light wood
    'glass': ((.80, .88, .92, .22), None, 0),
    'rail_glass': ((.86, .92, .95, .16), None, 0),
    'curtain': ((.97, .96, .93, .85), None, 0),
    'interior': (lin('D6CFC2'), None, 0),
    'core': (lin('A3B3BC'), None, 0),            # the lift shaft seen through the cores' glass
    'deck': (lin('CDB08A'), None, 0),            # terrace and floor decking
    'soil': (lin('5A4632'), None, 0),
    'stone': (lin('D9D6CF'), None, 0),           # platform, plinths, passage floor
    'kerb': (lin('BDB8AE'), None, 0),
    'guide': (lin('D8CFA8'), None, 0),           # tactile guide tiles
    'eave': (lin('C8A57A'), None, 0),            # eave deck (soffit and roof surface), bench seats, back deck
    'slat': (lin('D2B488'), None, 0),            # soffit battens
    'post': (lin('E6D8BE'), None, 0),            # posts, forks, beam, roof slats: pale wood against the warm deck
    'metal': (lin('C9CDD2'), None, 0),           # edges, gutter, shoes, collars, spot rims, bench legs, lift doors
    'band_off': (lin('C3C8CE'), None, 0),
    'band_on': (BLUE, BLUE, 6.0),
    'spot_off': (lin('CDD1D5'), None, 0),
    'spot_on': (COOL, COOL, 5.0),
    'dark': (lin('3A3D40'), None, 0),
    'fruit': (lin('E8C84A'), None, 0),
    'bloom': (lin('B9A6D9'), None, 0),
    'bloom_w': (lin('F4F1E8'), None, 0),
}
ROUGH = {'panel': .5, 'wall': .6, 'glass': .05, 'rail_glass': .05, 'curtain': .9, 'deck': .7, 'soil': .95,
         'stone': .8, 'kerb': .8, 'guide': .8, 'eave': .7, 'slat': .7, 'post': .6, 'metal': .35, 'frame': .55}
METAL = {'metal': .9}
SMOOTH = {'panel': 30, 'eave': 30, 'post': 40, 'metal': 40, 'frame': 30}
DOUBLE = ('glass', 'rail_glass', 'curtain')
SPECULAR = {'glass': .3, 'rail_glass': .3}


# ---------------------------------------------------------------- plan helpers (Blender x, y)

def bez(P, t):
    u = 1 - t
    return tuple(u ** 3 * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t ** 3 * P[3][k] for k in range(2))


def bez_tan(P, t):
    u = 1 - t
    d = [3 * (u * u * (P[1][k] - P[0][k]) + 2 * u * t * (P[2][k] - P[1][k]) + t * t * (P[3][k] - P[2][k]))
         for k in range(2)]
    m = math.hypot(*d)
    return d[0] / m, d[1] / m


def ring_inner(side, n=32):
    """Inner edge of the ring road round its front corner on side +1 (+X) / -1 (-X), counter-clockwise."""
    P = RING[side]
    pts = []
    for i in range(n + 1):
        t = i / n
        b, d = bez(P, t), bez_tan(P, t)
        nr = (-d[1], d[0])
        if nr[0] * -b[0] + nr[1] * (3 - b[1]) < 0:
            nr = (-nr[0], -nr[1])
        pts.append((b[0] + ROAD_HALF * nr[0], b[1] + ROAD_HALF * nr[1]))
    return pts


def inner_region():
    """Convex plan of the area inside the ring road near the front (counter-clockwise)."""
    return [(-ROAD_X, 40.0)] + ring_inner(-1) + ring_inner(+1) + [(ROAD_X, 40.0)]


def inside_region(p, region=None, tol=0.0):
    region = region or inner_region()
    for i in range(len(region)):
        a, b = region[i], region[(i + 1) % len(region)]
        if (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < -tol * math.hypot(b[0] - a[0], b[1] - a[1]):
            return False
    return True


def clip(subject, clipper):
    """Sutherland-Hodgman: subject polygon clipped to the convex counter-clockwise clipper."""
    out = list(subject)
    for i in range(len(clipper)):
        a, b = clipper[i], clipper[(i + 1) % len(clipper)]
        cr = lambda p: (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
        inp, out = out, []
        if not inp:
            break
        s = inp[-1]
        for e in inp:
            if cr(e) >= -1e-9:
                if cr(s) < -1e-9:
                    out.append(_cut(s, e, cr))
                out.append(e)
            elif cr(s) >= -1e-9:
                out.append(_cut(s, e, cr))
            s = e
    return out


def _cut(p, q, cr):
    t = cr(p) / (cr(p) - cr(q))
    return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)


def densify(pts, step, closed=False):
    out = []
    m = len(pts) if closed else len(pts) - 1
    for i in range(m):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        k = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step - 1e-9)))
        out += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    if not closed:
        out.append(pts[-1])
    return out


def normals(pts, closed=True):
    """Outward unit normals of a counter-clockwise polyline."""
    out, n = [], len(pts)
    for i in range(n):
        a = pts[i - 1] if (closed or i > 0) else pts[i]
        b = pts[(i + 1) % n] if (closed or i < n - 1) else pts[i]
        tx, ty = b[0] - a[0], b[1] - a[1]
        m = math.hypot(tx, ty) or 1
        out.append((ty / m, -tx / m))
    return out


def grow(pts, d, closed=True):
    return [(p[0] + n[0] * d, p[1] + n[1] * d) for p, n in zip(pts, normals(pts, closed))]


def lengths(pts):
    s = [0.0]
    for a, b in zip(pts, pts[1:]):
        s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    return s


def smooth01(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


# ---------------------------------------------------------------- facade frames

class Run:
    """A straight wall run from a to b with outward normal n: P(s, d, z) = a + u s + n d."""

    def __init__(self, a, b, n):
        self.a, self.n = a, n
        self.L = math.hypot(b[0] - a[0], b[1] - a[1])
        self.u = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L)

    def P(self, s, d, z):
        return (self.a[0] + self.u[0] * s + self.n[0] * d, self.a[1] + self.u[1] * s + self.n[1] * d, z)

    def box(self, acc, s, d, z, ls, ld, lz):
        box3(acc, self.P(s, d, z), (self.u[0] * ls / 2, self.u[1] * ls / 2, 0), (self.n[0] * ld / 2, self.n[1] * ld / 2, 0),
             (0, 0, lz / 2))

    def quad(self, acc, s0, s1, d, z0, z1):
        quad(acc, [self.P(s0, d, z0), self.P(s1, d, z0), self.P(s1, d, z1), self.P(s0, d, z1)], (self.n[0], self.n[1], 0))

    def pleats(self, acc, s0, s1, d, z0, z1):
        n = max(2, int((s1 - s0) / .09))
        rings = [[self.P(s0 + (s1 - s0) * i / n, d + (.035 if i % 2 else -.035), z) for z in (z0, z1)] for i in range(n + 1)]
        loft(acc, rings, caps=False, ring_closed=False, want=lambda c: (self.n[0], self.n[1], 0))


def lerp2(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def area2(pts):
    return sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts))) / 2


def ccw(pts):
    return list(pts) if area2(pts) >= 0 else list(reversed(pts))


def clip_half(poly, p0, n):
    """Polygon clipped to the half-plane dot(p - p0, n) >= 0 (Sutherland-Hodgman, one edge)."""
    f = lambda p: (p[0] - p0[0]) * n[0] + (p[1] - p0[1]) * n[1]
    out = []
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        fa, fb = f(a), f(b)
        if fb >= 0:
            if fa < 0:
                out.append(lerp2(a, b, fa / (fa - fb)))
            out.append(b)
        elif fa >= 0:
            out.append(lerp2(a, b, fa / (fa - fb)))
    return out


def point_in_poly(q, poly):
    inside = False
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        if (a[1] > q[1]) != (b[1] > q[1]):
            if q[0] < a[0] + (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]):
                inside = not inside
    return inside


def edge_dist(q, poly):
    best = 1e9
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = dx * dx + dy * dy or 1e-12
        t = min(max(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L, 0.0), 1.0)
        best = min(best, math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t))
    return best


def cut(a, b, inside):
    """Point on segment a-b where `inside` changes (bisection)."""
    ia, lo, hi = inside(a), 0.0, 1.0
    for _ in range(24):
        m = (lo + hi) / 2
        if inside(lerp2(a, b, m)) == ia:
            lo = m
        else:
            hi = m
    return lerp2(a, b, (lo + hi) / 2)


def clip_run(pts, inside, min_len=.8):
    """Open polyline split into the pieces where `inside` holds, cut exactly at the boundary."""
    runs, cur, prev = [], [], None
    for p in pts:
        if inside(p):
            if not cur and prev is not None:
                cur.append(cut(prev, p, inside))
            cur.append(p)
        elif cur:
            cur.append(cut(cur[-1], p, inside))
            runs.append(cur)
            cur = []
        prev = p
    if cur:
        runs.append(cur)
    return [r for r in runs if len(r) >= 2 and lengths(r)[-1] > min_len]


def level(f):
    return LEVELS[f] if f < len(LEVELS) else ROOF_Z


def seam(sx):
    """Seam between the centre block and the wing on side sx (+1 / -1): point, unit direction (backwards, bisecting the
    centre block's side and the wing's inner face), unit normal towards the centre block."""
    t = math.radians(12.0)
    d = unit((sx * math.sin(t), 1 + math.cos(t), 0))[:2]
    return (sx * SEAM[0], SEAM[1]), d, (-sx * d[1], sx * d[0])


def core_frame(sx):
    _, d, n = seam(sx)
    return (sx * CORE[0][0], CORE[0][1]), d, n


def in_core(p, pad=0.0):
    for sx in (-1, 1):
        c, d, n = core_frame(sx)
        q = (p[0] - c[0], p[1] - c[1])
        if abs(q[0] * d[0] + q[1] * d[1]) <= CORE[1] + pad and abs(q[0] * n[0] + q[1] * n[1]) <= CORE[2] + pad:
            return True
    return False


def core_pts(sx, inset=0.0):
    c, d, n = core_frame(sx)
    a, b = CORE[1] - inset, CORE[2] - inset
    return ccw([(c[0] + d[0] * u * a + n[0] * v * b, c[1] + d[1] * u * a + n[1] * v * b)
                for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


class Block:
    """One rounded block in its own frame (local -y = its front), turned about its centre."""

    def __init__(self, name):
        c, hw, hd, r, deg, storeys, setback = BLOCKS[name]
        self.name, self.c, self.hw, self.hd, self.r = name, c, hw, hd, r
        self.deg = deg
        self.co, self.si = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        self.storeys, self.setback = storeys, setback
        self.sx = 0 if name == 'mid' else (1 if c[0] > 0 else -1)
        self.roles = {'front': 'wave', 'back': 'back',
                      'left': 'side' if self.sx < 0 else 'seam', 'right': 'side' if self.sx > 0 else 'seam'}
        self.roof_z = level(storeys)

    def W(self, lx, ly):
        return (self.c[0] + lx * self.co - ly * self.si, self.c[1] + lx * self.si + ly * self.co)

    def Wv(self, vx, vy):
        return (vx * self.co - vy * self.si, vx * self.si + vy * self.co)

    def rect(self, f):
        return -self.hw, self.hw, -self.hd + self.setback.get(f, 0.0), self.hd

    def keep(self):
        """Half-planes (point, normal) the block's slabs are clipped to: its own side of each seam."""
        if self.sx == 0:
            return [(seam(sx)[0], seam(sx)[2]) for sx in (-1, 1)]
        s, _, n = seam(self.sx)
        return [(s, (-n[0], -n[1]))]

    def inside(self, p, pad=0.0):
        return all((p[0] - s[0]) * n[0] + (p[1] - s[1]) * n[1] >= pad for s, n in self.keep())

    def clip(self, poly):
        for s, n in self.keep():
            poly = clip_half(poly, s, n)
        return poly

    def plan(self, f, inset=0.0, rr=None, n=8):
        x0, x1, y0, y1 = self.rect(f)
        r = self.r - inset if rr is None else rr
        pts = rrect_pts((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - inset, (y1 - y0) / 2 - inset, (r,) * 4, n)
        return [self.W(*q) for q in pts]

    def edge(self, f, step=STEP, n_arc=8):
        """Wall line of floor f, counter-clockwise from the -X end of the front: [(local xy, local normal, face a,
        face b, blend t)] and the arc length s along it."""
        x0, x1, y0, y1 = self.rect(f)
        r = self.r
        segs = (('L', (x0 + r, y0), (x1 - r, y0), (0, -1), 'front'), ('A', (x1 - r, y0 + r), 270, 'front', 'right'),
                ('L', (x1, y0 + r), (x1, y1 - r), (1, 0), 'right'), ('A', (x1 - r, y1 - r), 0, 'right', 'back'),
                ('L', (x1 - r, y1), (x0 + r, y1), (0, 1), 'back'), ('A', (x0 + r, y1 - r), 90, 'back', 'left'),
                ('L', (x0, y1 - r), (x0, y0 + r), (-1, 0), 'left'), ('A', (x0 + r, y0 + r), 180, 'left', 'front'))
        out = []
        for g in segs:
            if g[0] == 'L':
                _, a, b, nr, face = g
                k = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step - 1e-9)))
                out += [(lerp2(a, b, j / k), nr, face, face, 0.0) for j in range(k)]
            else:
                _, c, a0, fa, fb = g
                for j in range(n_arc):
                    a = math.radians(a0 + 90.0 * j / n_arc)
                    out.append(((c[0] + r * math.cos(a), c[1] + r * math.sin(a)), (math.cos(a), math.sin(a)), fa, fb,
                                j / n_arc))
        s = [0.0]
        for i in range(1, len(out)):
            s.append(s[-1] + math.hypot(out[i][0][0] - out[i - 1][0][0], out[i][0][1] - out[i - 1][0][1]))
        return out, s

    @staticmethod
    def depth(role, s, k):
        w = WAVE_MEAN + WAVE_AMP * math.sin(TAU * s / WAVE_L + k * math.pi / 2)
        return {'wave': w, 'side': 2.5 + (w - 2.5) * (SIDE_MAX - 2.5) / (WAVE_MEAN + WAVE_AMP - 2.5),
                'back': BACK_D, 'seam': SEAM_D}[role]

    def outline(self, f, mode='terrace'):
        """Slab edge of floor f: [(world point, world wall point, zone, depth, s)]. terrace: wave / side / back / seam
        depths with phase k = f - 1, blended round the corners; plinth / roof: one depth all round."""
        pts, s = self.edge(f)
        out = []
        for (lp, ln, fa, fb, t), si in zip(pts, s):
            ra, rb = self.roles[fa], self.roles[fb]
            if mode == 'terrace':
                u = smooth01(t)
                d = (1 - u) * self.depth(ra, si, f - 1) + u * self.depth(rb, si, f - 1)
            else:
                d = PLINTH_D if mode == 'plinth' else ROOF_D
            out.append((self.W(lp[0] + ln[0] * d, lp[1] + ln[1] * d), self.W(*lp), ra if t < .5 else rb, d, si))
        return out

    def facade(self, f):
        """World runs (front, right, back, left) and corner arcs (world centre, start angle, faces) of floor f."""
        x0, x1, y0, y1 = self.rect(f)
        r, W, Wv = self.r, self.W, self.Wv
        runs = {'front': Run(W(x0 + r, y0), W(x1 - r, y0), Wv(0, -1)),
                'right': Run(W(x1, y0 + r), W(x1, y1 - r), Wv(1, 0)),
                'back': Run(W(x1 - r, y1), W(x0 + r, y1), Wv(0, 1)),
                'left': Run(W(x0, y1 - r), W(x0, y0 + r), Wv(-1, 0))}
        arcs = [(W(x1 - r, y0 + r), 270 + self.deg), (W(x1 - r, y1 - r), 0 + self.deg),
                (W(x0 + r, y1 - r), 90 + self.deg), (W(x0 + r, y0 + r), 180 + self.deg)]
        return runs, arcs


BLK = {k: Block(k) for k in BLOCKS}


# ---------------------------------------------------------------- facades

def homes(p, rng, R, k, z0, z1, s0=0.0, s1=None):
    """Glazed homes along a run: white piers every bay (~4.2 m), some bays with a solid white panel, wood-framed
    floor-to-ceiling glass with a white head, sheer curtains pulled to the sides of some panes. Bays inside a
    stair-lift core stay plain white wall."""
    s1 = R.L if s1 is None else s1
    L = s1 - s0
    if L < .2:
        return
    nb = max(1, round(L / 4.2))
    bw = L / nb
    zh = z1 - z0
    for i in range(nb + 1):
        R.box(p['wall'], s0 + i * bw, -.12, z0 + zh / 2, .3, .38, zh)
    for i in range(nb):
        g0, g1 = s0 + i * bw + .15, s0 + (i + 1) * bw - .15
        if in_core(R.P((g0 + g1) / 2, 0, 0), .1):
            R.box(p['wall'], (g0 + g1) / 2, -.16, z0 + zh / 2, g1 - g0, .32, zh)
            continue
        if (i + k) % 3 == 0 and g1 - g0 > 2.4:
            side = (i + k) % 2
            pw = 1.1
            R.box(p['wall'], (g0 + pw / 2) if side else (g1 - pw / 2), -.16, z0 + zh / 2, pw, .32, zh)
            g0, g1 = (g0 + pw, g1) if side else (g0, g1 - pw)
        R.box(p['wall'], (g0 + g1) / 2, -.16, z1 - .15, g1 - g0, .32, .3)
        gz0, gz1 = z0, z1 - .3
        R.quad(p['glass'], g0, g1, -.08, gz0, gz1)
        panes = max(2, round((g1 - g0) / 1.6))
        for j in range(panes + 1):
            R.box(p['frame'], g0 + (g1 - g0) * j / panes, -.08, (gz0 + gz1) / 2, .07, .09, gz1 - gz0)
        for z in (gz0 + .04, gz1 - .03):
            R.box(p['frame'], (g0 + g1) / 2, -.08, z, g1 - g0, .09, .07)
        for j in range(panes):
            cover = rng.choice((.0, .3, .45, .25, .6, .0, .35))
            if not cover:
                continue
            pa, pb = g0 + (g1 - g0) * j / panes, g0 + (g1 - g0) * (j + 1) / panes
            ca, cb = (pa + .05, pa + (pb - pa) * cover) if rng.random() < .5 else (pb - (pb - pa) * cover, pb - .05)
            R.pleats(p['curtain'], ca, cb, -.32, gz0 + .05, gz1 - .05)


def sliding(p, rng, R, s0, s1, z0, z1, opened=()):
    """Tall glass sliding doors in a wood frame (ground floor), white head above; panes in `opened` stand slid behind
    their neighbour."""
    zt = 3.3
    R.box(p['wall'], (s0 + s1) / 2, -.16, (zt + z1) / 2, s1 - s0, .32, z1 - zt)
    n = max(2, round((s1 - s0) / 1.8))
    w = (s1 - s0) / n
    for j in range(n):
        a, b = s0 + j * w, s0 + (j + 1) * w
        d = -.08
        if j in opened:
            a, b, d = a - w * .85, b - w * .85, -.16
        R.quad(p['glass'], a, b, d, z0, zt)
        for s in (a + .03, b - .03):
            R.box(p['frame'], s, d, (z0 + zt) / 2, .06, .07, zt - z0)
        for z in (z0 + .04, zt - .04):
            R.box(p['frame'], (a + b) / 2, d, z, b - a, .07, .08)
        R.box(p['frame'], b - .18, d - .04, 1.15, .03, .04, .45)        # pull
    R.box(p['frame'], (s0 + s1) / 2, -.08, zt + .02, s1 - s0, .14, .06)


def glazed_arc(p, rng, c, r, a0, z0, z1, n=6):
    """Quarter-round corner in floor-to-ceiling glass: facets in wood mullions, white head band; facets inside a
    stair-lift core stay plain white wall."""
    zt = z1 - .3
    angs = [math.radians(a0 + 90.0 * i / n) for i in range(n + 1)]
    at = lambda rr, a: (c[0] + rr * math.cos(a), c[1] + rr * math.sin(a))
    prism(p['wall'], [at(r, a) for a in angs] + [at(r - .32, a) for a in reversed(angs)], zt, z1)
    for i in range(n):
        a, b = angs[i], angs[i + 1]
        if in_core(at(r, (a + b) / 2), .1):
            prism(p['wall'], [at(r, a), at(r, b), at(r - .32, b), at(r - .32, a)], z0, zt)
            continue
        pa, pb = at(r - .08, a), at(r - .08, b)
        m = (a + b) / 2
        quad(p['glass'], [(pa[0], pa[1], z0), (pb[0], pb[1], z0), (pb[0], pb[1], zt), (pa[0], pa[1], zt)],
             (math.cos(m), math.sin(m), 0))
        if rng.random() < .3:
            ca, cb = at(r - .3, a + (b - a) * .1), at(r - .3, a + (b - a) * .55)
            loft(p['curtain'], [[(ca[0], ca[1], z0 + .05), (ca[0], ca[1], zt - .05)],
                                [(cb[0], cb[1], z0 + .05), (cb[0], cb[1], zt - .05)]],
                 caps=False, ring_closed=False, want=lambda q: (q[0] - c[0], q[1] - c[1], 0))
    for a in angs:
        q = at(r - .08, a)
        box3(p['frame'], (q[0], q[1], (z0 + zt) / 2), (-math.sin(a) * .035, math.cos(a) * .035, 0),
             (math.cos(a) * .045, math.sin(a) * .045, 0), (0, 0, (zt - z0) / 2))
    prism(p['frame'], [at(r - .03, a) for a in angs] + [at(r - .13, a) for a in reversed(angs)], z0, z0 + .07)


def interior(p, b, f, z0, z1, inset=3.2):
    """The rooms behind the glass: an interior block `inset` in, so the glass never shows the void."""
    prism(p['interior'], b.plan(f, inset, .5, 2), z0, z1)


def storey(p, rng, b, f):
    z0, z1 = level(f), level(f + 1) - SLAB
    if MASSING:
        prism(p['wall'], b.plan(f), z0, z1)
        return
    runs, arcs = b.facade(f)
    if f == 0 and b.name == 'mid':
        ground_mid(p, rng, b, runs, arcs, z0, z1)
        return
    for c, a0 in arcs:
        glazed_arc(p, rng, c, b.r, a0, z0, z1)
    if f == 0 and b.name == 'wingL':
        F, Bk = runs['front'], runs['back']
        sliding(p, rng, F, 0, F.L, z0, z1, (1,))
        sliding(p, rng, Bk, 0, Bk.L, z0, z1)
        homes(p, rng, runs['left'], f, z0, z1)
        homes(p, rng, runs['right'], f, z0, z1)
        interior(p, b, f, z0, z1)
        x0, x1, y0, y1 = b.rect(0)
        for i in range(4):                                          # tool racks (front), seedling shelves (back)
            lx = -4.5 + i * 3.0
            box3(p['frame'], (*b.W(lx, y0 + 3.0), 1.3), (*b.Wv(.6, 0), 0), (*b.Wv(0, .18), 0), (0, 0, 1.15))
            box3(p['dark'], (*b.W(lx, y0 + 3.0 - .19), 1.3), (*b.Wv(.52, 0), 0), (*b.Wv(0, .01), 0), (0, 0, 1.05))
            for z in (.75, 1.35, 1.95):
                box3(p['frame'], (*b.W(lx, y1 - 2.9), z), (*b.Wv(1.2, 0), 0), (*b.Wv(0, .25), 0), (0, 0, .02))
                for j in range(5):
                    M.ell(p['kit_leaf_l'], T((*b.W(lx - 1.0 + j * .5, y1 - 2.9), z + .09)), (.12, 0, 0), (0, .08, 0),
                          (0, 0, .12), 4, 2)
        return
    for side in ('front', 'right', 'back', 'left'):
        homes(p, rng, runs[side], f, z0, z1)
    interior(p, b, f, z0, z1)


def ground_mid(p, rng, b, runs, arcs, z0, z1):
    """Centre block 1F: the 6 m passage X -3 ... 3 open from the front garden to the back garden (glass walls, the
    lobby door on its -X side, the kitchen door on its +X side, timber ceiling), lobby with mailboxes (-X), shared
    kitchen and dining room (+X) behind glass sliding doors at the front and the back (open towards the deck)."""
    x0, x1 = PASSAGE
    for c, a0 in arcs:
        glazed_arc(p, rng, c, b.r, a0, z0, z1)
    F, Bk = runs['front'], runs['back']                         # front runs -X -> +X, back +X -> -X
    fs = lambda x: x - F.a[0]
    bs = lambda x: Bk.a[0] - x
    homes(p, rng, F, 0, z0, z1, fs(-6.0), fs(x0 - .2))            # lobby glass (its pier clear of the passage)
    sliding(p, rng, F, fs(x1), fs(6.0), z0, z1, (1,))             # kitchen
    sliding(p, rng, Bk, bs(6.0), bs(x1), z0, z1, (0,))            # kitchen to the deck, one pane open
    homes(p, rng, Bk, 0, z0, z1, bs(x0 - .2), bs(-6.0))           # lobby glass
    for side in ('left', 'right'):
        homes(p, rng, runs[side], 0, z0, z1)
    yf, yb = F.a[1], Bk.a[1]
    for x in (x0, x1):                                          # passage glass walls, doors, piers
        sg = -1 if x < 0 else 1
        R = Run((x, yf), (x, yb), (-sg, 0))
        for s in (0.0, R.L):
            R.box(p['wall'], s, -.2, (z0 + z1) / 2, .4, .4, z1 - z0)
        R.box(p['wall'], R.L / 2, -.16, (3.5 + z1) / 2, R.L, .32, z1 - 3.5)
        R.quad(p['glass'], .2, R.L - .2, -.08, z0, 3.5)
        dy = 4.5 if x < 0 else 7.0                                 # door position along the wall
        for s in [.2 + i * (R.L - .4) / 6 for i in range(7)] + [dy - .9, dy + .9]:
            R.box(p['frame'], s, -.08, (z0 + 3.5) / 2, .07, .09, 3.5 - z0)
        for z in (z0 + .04, 2.45, 3.46):
            R.box(p['frame'], R.L / 2, -.08, z, R.L - .4, .09, .07)
        R.box(p['metal'], dy - .25, -.02, 1.15, .03, .05, .5)
        R.box(p['metal'], dy + .25, -.02, 1.15, .03, .05, .5)
    # timber ceiling with battens, stone joints on the floor
    zc = z1 - .02
    box3(p['eave'], (0, (yf + yb) / 2, zc), ((x1 - x0) / 2 - .2, 0, 0), (0, (yb - yf) / 2, 0), (0, 0, .02))
    for i in range(9):
        x = x0 + .6 + i * (x1 - x0 - 1.2) / 8
        box3(p['slat'], (x, (yf + yb) / 2, zc - .05), (.03, 0, 0), (0, (yb - yf) / 2, 0), (0, 0, .03))
    for i in range(1, 10):
        y = yf + i * (yb - yf) / 10
        quad(p['kerb'], [(x0 + .2, y - .006, z0 + .001), (x1 - .2, y - .006, z0 + .001), (x1 - .2, y + .006, z0 + .001),
                         (x0 + .2, y + .006, z0 + .001)], (0, 0, 1))
    # lobby: mail and lift-lobby core with mailboxes facing the passage; kitchen: pantry, counter, dining tables
    prism(p['interior'], rrect_pts(-6.1, 21.0, 1.5, 2.4, (.3,) * 4, 2), z0, z1)
    R = Run((-4.6, 18.8), (-4.6, 23.2), (1, 0))
    R.box(p['frame'], R.L / 2, .03, 1.2, R.L - .2, .06, 1.6)
    for i in range(8):
        for j in range(4):
            R.box(p['dark'], .4 + i * .52, .065, .65 + j * .36, .4, .01, .26)
    prism(p['interior'], rrect_pts(6.4, 21.0, 1.4, 1.5, (.3,) * 4, 2), z0, z1)
    box3(p['frame'], (4.4, 21.0, .6), (.4, 0, 0), (0, 2.0, 0), (0, 0, .45))
    box3(p['panel'], (4.4, 21.0, 1.07), (.45, 0, 0), (0, 2.05, 0), (0, 0, .02))
    for yc in (17.0, 25.0):
        box3(p['frame'], (6.0, yc, .74), (1.8, 0, 0), (0, .45, 0), (0, 0, .03))
        for dx in (-1.6, 1.6):
            box3(p['frame'], (6.0 + dx, yc, .37), (.04, 0, 0), (0, .35, 0), (0, 0, .36))
        for dy in (-.75, .75):
            box3(p['frame'], (6.0, yc + dy, .44), (1.7, 0, 0), (0, .15, 0), (0, 0, .03))


# ---------------------------------------------------------------- slabs, planters, guards, columns

def slab(p, z, poly):
    """White slab z - 0.35 ... z on the (clipped, staggered) outline; decking as one top face."""
    prism(p['panel'], poly, z - SLAB, z)
    if not MASSING:
        bsurface(p['deck'], [(x, y, z + .006) for x, y in grow(poly, -.12)], [tuple(range(len(poly)))],
                 lambda c: (0, 0, 1))


def planter(p, run, z, w, h):
    """White planter along the slab edge (open run), w wide, h high, filled by the planting in greenery(); returns the
    inner face line (glass guard) and the planting line."""
    nr = normals(run, closed=False)
    rings = []
    for (x, y), n in zip(run, nr):
        q = lambda d, zz: (x - n[0] * d, y - n[1] * d, zz)
        rings.append([q(.04, z), q(.04, z + h), q(.04 + w, z + h), q(.04 + w, z)])
    loft(p['panel'], rings)
    inner = [(x - n[0] * (.06 + w), y - n[1] * (.06 + w)) for (x, y), n in zip(run, nr)]
    mid = [(x - n[0] * (.04 + w / 2), y - n[1] * (.04 + w / 2)) for (x, y), n in zip(run, nr)]
    return inner, mid


def glass_rail(p, line, z, h=1.1):
    """Clear glass guard, slim white top rail, posts every ~3 m."""
    if MASSING or len(line) < 2:
        return
    rings = [[(x, y, z + .02), (x, y, z + h)] for x, y in line]
    nr = normals(line, closed=False)
    loft(p['rail_glass'], rings, caps=False, ring_closed=False, want=lambda c: (0, 0, 1e-6))
    top = [[(x + n[0] * a, y + n[1] * a, z + h + bb) for a, bb in ((-.03, -.02), (.03, -.02), (.03, .03), (-.03, .03))]
           for (x, y), n in zip(line, nr)]
    loft(p['panel'], top)
    s = lengths(line)
    nxt = 0.0
    for i, (x, y) in enumerate(line):
        if s[i] >= nxt or i == len(line) - 1:
            bbox_z(p['panel'], (x, y), .05, z, z + h)
            nxt = s[i] + 3.0


def bbox_z(acc, c, w, z0, z1):
    box3(acc, (c[0], c[1], (z0 + z1) / 2), (w / 2, 0, 0), (0, w / 2, 0), (0, 0, (z1 - z0) / 2))


def edge_runs(b, items, group):
    """Contiguous runs of the cyclic outline `items` sharing a planter group (None = no planter), each extended to the
    first point of the next run so neighbouring planters meet; clipped to the block's seams and kept out of the
    stair-lift cores."""
    g = [group(it) for it in items]
    n = len(items)
    start = next((i for i in range(n) if g[i] != g[i - 1]), None)
    out = []
    if start is None:
        if g[0]:
            out.append((g[0], [it[0] for it in items] + [items[0][0]]))
    else:
        cur, key = [], None
        for j in range(n + 1):
            i = (start + j) % n
            if j < n and cur and g[i] == key:
                cur.append(items[i][0])
                continue
            if cur and key:
                if g[i]:
                    cur.append(items[i][0])
                out.append((key, cur))
            if j == n:
                break
            cur, key = [items[i][0]], g[i]
    keep = lambda q: b.inside(q) and not in_core(q, .3)
    return [(key, r) for key, pts in out for r in clip_run(pts, keep)]


_PLANS = {}


def solid_at(q, f):
    """Inside a stair-lift core or inside any block's walls on floor f."""
    if in_core(q, .15):
        return True
    for o in BLK.values():
        if f < o.storeys:
            if (o.name, f) not in _PLANS:
                _PLANS[o.name, f] = o.plan(f)
            if point_in_poly(q, _PLANS[o.name, f]):
                return True
    return False


def cut_guards(p, b, poly, z, f):
    """Glass screen along a slab edge cut at a seam (a drop where the neighbour's terrace stops short, a screen
    between neighbours where both run on), outside walls and cores."""
    if MASSING:
        return
    for s0, n in b.keep():
        fn = lambda q: (q[0] - s0[0]) * n[0] + (q[1] - s0[1]) * n[1]
        for i in range(len(poly)):
            a, c = poly[i - 1], poly[i]
            if abs(fn(a)) > 1e-6 or abs(fn(c)) > 1e-6 or math.hypot(c[0] - a[0], c[1] - a[1]) < .5:
                continue
            m = lerp2(a, c, .5)
            if not point_in_poly((m[0] + n[0] * .1, m[1] + n[1] * .1), poly):
                continue
            k = max(2, int(math.hypot(c[0] - a[0], c[1] - a[1]) / .5))
            line = [lerp2((a[0] + n[0] * .05, a[1] + n[1] * .05), (c[0] + n[0] * .05, c[1] + n[1] * .05), j / k)
                    for j in range(k + 1)]
            for run in clip_run(line, lambda q: not solid_at(q, f), .6):
                glass_rail(p, run, z)


def columns(p, b, slabs):
    """Straight white columns, Ø 0.35, on the 2.5 m line of the front and outer side (every ~6 m on the wings, X +-4.5
    either side of the passage on the centre block; at s = 1.5 + 3n, where the staggered depths never fall below
    2.7 m), from the ground up to the highest slab that still holds them."""
    pts, s = b.edge(0)
    S = s[-1]
    gap = COL_GAP[b.name]
    for m in range(int(S // gap) + 1):
        sc = 1.5 + gap * m
        if sc >= S:
            break
        i = max(j for j in range(len(s)) if s[j] <= sc)
        j = (i + 1) % len(pts)
        lp, ln, fa, fb, t = pts[i]
        if b.roles[fa] not in ('wave', 'side') or b.roles[fb] not in ('wave', 'side'):
            continue
        u = (sc - s[i]) / ((s[j] if j else S) - s[i] or 1)
        lp = lerp2(lp, pts[j][0], u)
        ln = unit((*lerp2(ln, pts[j][1], u), 0))[:2]
        q, nr = b.W(*lp), b.Wv(*ln)
        c = (q[0] + nr[0] * COL_LINE, q[1] + nr[1] * COL_LINE)
        if not b.inside(c, 1.0) or in_core(c, .5):
            continue
        top = 0
        for f in range(1, b.storeys):
            poly = slabs.get(f)
            if poly and point_in_poly(c, poly) and edge_dist(c, poly) > COL_R + .02:
                top = f
            else:
                break
        if top:
            cyl(p['panel'], c, COL_R, 0.0, level(top) - SLAB, 16)


# ---------------------------------------------------------------- house

def block(p, rng, b, beds):
    """Plinth, storeys, staggered terrace slabs with planters and glass guards, columns and the roof garden's slab,
    planter ring and guard of one block."""
    prism(p['stone'], b.clip([o[0] for o in b.outline(0, 'plinth')]), 0.0, LEVELS[0])
    for f in range(b.storeys):
        storey(p, rng, b, f)
    slabs = {}
    for f in range(1, b.storeys + 1):
        roof = f == b.storeys
        z = level(f)
        items = b.outline(f - 1 if roof else f, 'roof' if roof else 'terrace')
        poly = b.clip([o[0] for o in items])
        slabs[f] = poly
        slab(p, z, poly)
        cut_guards(p, b, poly, z, f)
        if roof:
            runs = edge_runs(b, items, lambda o: None if o[2] == 'seam' else 'roof')
        else:
            runs = edge_runs(b, items, lambda o: None if o[3] < .6 or o[2] == 'seam'
                             else ('back' if o[2] == 'back' else 'front'))
        for key, run in runs:
            w, h = PLANTER[key]
            inner, mid = planter(p, run, z, w, h)
            glass_rail(p, inner, z)
            kind = key if key != 'front' else ('open' if f >= b.storeys - 2 else 'covered')
            beds.append((mid, z + h, w, kind, f))
    columns(p, b, slabs)
    return slabs


def core(p, sx):
    """Glass stair-lift shaft in the seam on side sx, 0 ... 27.1 m: an opaque inner shaft just inside the glass,
    white corner posts, a white band at every floor and roof, a white cap; glass doors onto the roofs it passes."""
    outer = core_pts(sx)
    if MASSING:
        prism(p['wall'], outer, 0.0, CORE_TOP)
        return
    prism(p['core'], core_pts(sx, .07), 0.0, CORE_TOP - .05)
    loft(p['glass'], [[(x, y, 0.0) for x, y in outer], [(x, y, CORE_TOP) for x, y in outer]], caps=False,
         want=lambda q: (q[0] - sx * CORE[0][0], q[1] - CORE[0][1], 0))
    for x, y in outer:
        bbox_z(p['panel'], (x, y), .16, 0.0, CORE_TOP)
    for z in LEVELS[1:] + (ROOF_Z,):
        ring = core_pts(sx, -.04)
        inner = core_pts(sx, .05)
        loft(p['panel'], [[(x, y, z - .3) for x, y in ring], [(x, y, z) for x, y in ring]], caps=False,
             want=lambda q: (q[0] - sx * CORE[0][0], q[1] - CORE[0][1], 0))
        del inner
    cap = core_pts(sx, -.2)
    prism(p['panel'], cap, CORE_TOP, CORE_TOP + .14)
    c, d, n = core_frame(sx)
    for z, toward in ((ROOF_Z, (-sx, 0)), (BLK['wingL' if sx < 0 else 'wingR'].roof_z, (sx, 0))):
        # door on the face towards the roof it serves (frame only: the glass shaft is the door's glass)
        nn = n if toward[0] * n[0] > 0 else (-n[0], -n[1])
        q = (c[0] + nn[0] * (CORE[2] + .01), c[1] + nn[1] * (CORE[2] + .01))
        for u in (-.65, .65):
            box3(p['frame'], (q[0] + d[0] * u, q[1] + d[1] * u, z + 1.15), (d[0] * .04, d[1] * .04, 0),
                 (nn[0] * .04, nn[1] * .04, 0), (0, 0, 1.15))
        box3(p['frame'], (q[0], q[1], z + 2.32), (d[0] * .69, d[1] * .69, 0), (nn[0] * .04, nn[1] * .04, 0),
             (0, 0, .04))


def back_deck(p):
    """Timber deck behind the centre block (X -8 ... 8 to Y 30), its front edge on the plinth, top 0.16."""
    xs = [8.0 - 16.0 * i / 24 for i in range(25)]
    yb = lambda x: 27.0 + PLINTH_D - .05 if abs(x) <= 6 else 24.0 + math.sqrt(max((3 + PLINTH_D) ** 2 - (abs(x) - 6) ** 2, 0)) - .05
    pts = [(x, yb(x)) for x in xs] + [(-DECK[0], DECK[1]), (DECK[0], DECK[1])]
    prism(p['eave'], ccw(pts), 0.0, .16)
    if MASSING:
        return
    for i in range(1, 32):
        x = -DECK[0] + i * 2 * DECK[0] / 32
        quad(p['slat'], [(x - .01, yb(x) + .05, .161), (x + .01, yb(x) + .05, .161), (x + .01, DECK[1] - .02, .161),
                         (x - .01, DECK[1] - .02, .161)], (0, 0, 1))


def roof_garden(p, rng, b, extras):
    """Raised vegetable beds and potted fruit trees on a block's roof, clear of the sunshade posts and the cores."""
    z = b.roof_z
    if b.name == 'mid':
        bed_at = ((-2.2, -.5), (2.2, -.5), (-2.2, 3.5), (2.2, 3.5))
        pots = ((0.0, 1.5), (-7.0, 4.6), (7.0, 4.6), (-7.0, .5), (7.0, .5))
    else:
        bed_at = ((0.0, -.9), (0.0, 3.4))
        o = b.sx
        pots = ((6.0 * o, 4.2), (6.0 * o, -2.6), (-5.0 * o, -2.8))
    for lx, ly in bed_at:
        cx, cy = b.W(lx, ly)
        box3(p['panel'], (cx, cy, z + .22), (*b.Wv(1.6, 0), 0), (*b.Wv(0, .55), 0), (0, 0, .22))
        box3(p['soil'], (cx, cy, z + .445), (*b.Wv(1.52, 0), 0), (*b.Wv(0, .47), 0), (0, 0, .005))
        extras.append(('roofbed', (cx, cy), z + .45, b))
    for lx, ly in pots:
        cx, cy = b.W(lx, ly)
        cyl(p['panel'], (cx, cy), .55, z, z + .55, 16)
        disc(p['soil'], (cx, cy, z + .5), (0, 0, 1), .5, 16, (0, 0, 1))
        extras.append(('pot', (cx, cy), z + .5, b))


def shade(p, b):
    """A thin flat white rounded plate (no points, not radial) on four straight Ø 0.3 m posts, reaching forward over
    the block's highest terrace, rising 3 deg to the front."""
    lc, w, dp, top, posts = SHADES[b.name]
    tg = math.tan(math.radians(SHADE_TILT))
    tt = SHADE_T / math.cos(math.radians(SHADE_TILT))
    zlow = top - tt - dp * tg                                       # underside at the back edge
    under = lambda ly: zlow + (lc[1] + dp / 2 - ly) * tg
    pts = rrect_pts(lc[0], lc[1], w / 2, dp / 2, (SHADE_R,) * 4, 6)
    loft(p['panel'], [[(*b.W(x, y), under(y)) for x, y in pts], [(*b.W(x, y), under(y) + tt) for x, y in pts]])
    for px, py in posts:
        q = b.W(px, py)
        cyl(p['panel'], q, .15, b.roof_z, under(py) + .02, 16)
        cyl(p['metal'], q, .2, b.roof_z, b.roof_z + .12, 16)


def shades(p):
    for b in BLK.values():
        shade(p, b)


def house(p, rng):
    """The three blocks, the cores in the seams, the back deck and the roof gardens. Returns the planters' beds and
    the roof beds and pots for greenery()."""
    beds, extras = [], []
    for name in ('mid', 'wingL', 'wingR'):
        block(p, rng, BLK[name], beds)
    for sx in (-1, 1):
        core(p, sx)
    back_deck(p)
    if not MASSING:
        for b in BLK.values():
            roof_garden(p, rng, b, extras)
    return beds, extras


# ---------------------------------------------------------------- eave and platform

def soffit(y):
    return SOFFIT[0] + (SOFFIT[1] - SOFFIT[0]) * (y - EAVE_Y0) / (EAVE_Y1 - EAVE_Y0)


def eave_top(y):
    return soffit(y) + EAVE_T


def strip(acc, x, w, y0, y1, zf, d):
    """Open three-sided strip (two sides and the face away from the surface) of width w (X) from y0 to y1 on the
    surface z = zf(y), standing d proud of it (d < 0: hanging under it)."""
    rings = []
    for y in (y0, y1):
        z = zf(y)
        rings.append([(x - w / 2, y, z), (x - w / 2, y, z + d), (x + w / 2, y, z + d), (x + w / 2, y, z)])
    s = 1 if d > 0 else -1
    loft(acc, rings, caps=False, ring_closed=False, want=lambda c: (c[0] - x, 0, s * abs(d) * 2))


def beam_z():
    return soffit(POST_Y - .11) - .24


def eave(p):
    """Long thin timber eave: a 0.1 m deck whose underside rises from 3.2 m at the street to 3.5 m at the garden, fine
    wood slats across it, soffit battens, a slim metal edge on the street side that is also the gutter (the bay light
    band sits just inside it), a thin metal edge on the garden side, a beam on the post line and eleven wood posts that
    fork into two short arms at 2.6 m (a Y, not a tree)."""
    sec = [(EAVE_Y0, soffit(EAVE_Y0)), (EAVE_Y1, soffit(EAVE_Y1)), (EAVE_Y1, eave_top(EAVE_Y1)), (EAVE_Y0, eave_top(EAVE_Y0))]
    loft(p['eave'], [[(x, y, z) for y, z in sec] for x in (-EAVE_X, EAVE_X)])
    if not MASSING:
        n = int(2 * EAVE_X / .25)
        for i in range(n):
            x = -EAVE_X + (i + .5) * 2 * EAVE_X / n
            strip(p['post'], x, .12, GUTTER_Y[1] + .02, EAVE_Y1 - .05, eave_top, .04)
        for i in range(61):
            x = -EAVE_X + .25 + i * (2 * EAVE_X - .5) / 60
            strip(p['slat'], x, .05, -9.95, EAVE_Y1 - .1, soffit, -.05)    # batten bottoms stay above 3.2 m
        # street edge: slim metal gutter, its underside on 3.2 m; garden edge: thin metal edge; end plates
        y0, y1 = GUTTER_Y
        loft(p['metal'], [[(x, y0, SOFFIT[0]), (x, y1, SOFFIT[0]), (x, y1, eave_top(y1) + .06), (x, y0, eave_top(y0) + .06)]
                          for x in (-EAVE_X, EAVE_X)])
        box3(p['dark'], (0, (y0 + y1) / 2, eave_top(y0) + .061), (EAVE_X - .03, 0, 0), (0, (y1 - y0) / 2 - .02, 0), (0, 0, .001))
        loft(p['metal'], [[(x, EAVE_Y1 - .03, soffit(EAVE_Y1) - .01), (x, EAVE_Y1 + .005, soffit(EAVE_Y1) - .01),
                           (x, EAVE_Y1 + .005, eave_top(EAVE_Y1) + .05), (x, EAVE_Y1 - .03, eave_top(EAVE_Y1) + .05)]
                          for x in (-EAVE_X, EAVE_X)])
        for sx in (-1, 1):
            loft(p['metal'], [[(sx * (EAVE_X + d), y, z) for y, z in
                               ((EAVE_Y0, SOFFIT[0]), (EAVE_Y1, SOFFIT[1]), (EAVE_Y1, eave_top(EAVE_Y1) + .05),
                                (EAVE_Y0, eave_top(EAVE_Y0) + .06))] for d in (-.01, .005)])
    # beam on the post line
    zb = beam_z()
    box3(p['post'], (0, POST_Y, zb + .14), (EAVE_X - .3, 0, 0), (0, .11, 0), (0, 0, .14))
    for x in POST_X:
        cyl(p['post'], (x, POST_Y), POST_R, PLAT_Z, FORK_Z + .04, 14)
        if MASSING:
            for sx in (-1, 1):
                rod(p['post'], (x, POST_Y, FORK_Z), (x + sx * ARM, POST_Y, zb), .085, 8)
            continue
        cyl(p['metal'], (x, POST_Y), .16, PLAT_Z, PLAT_Z + .1, 14)            # shoe
        cyl(p['metal'], (x, POST_Y), .14, FORK_Z - .06, FORK_Z + .06, 14)     # collar at the fork
        for sx in (-1, 1):
            a, b = (x, POST_Y, FORK_Z), (x + sx * ARM, POST_Y, zb)
            mid = (x + sx * ARM * .55, POST_Y, FORK_Z + (zb - FORK_Z) * .42)
            M.limb(p['post'], [T(a), T(mid), T(b)], .1, .075, 10)


def platform_plan():
    rect = [(-EAVE_X, PLAT_Y0), (EAVE_X, PLAT_Y0), (EAVE_X, PLAT_Y1), (-EAVE_X, PLAT_Y1)]
    return clip(rect, inner_region())


def street_edge(poly):
    """The platform outline without its garden edge: from the garden end of the -X side round to the +X side."""
    i = next(j for j in range(len(poly)) if abs(poly[j][1] - PLAT_Y1) < 1e-6 and abs(poly[j - 1][1] - PLAT_Y1) < 1e-6)
    return poly[i:] + poly[:i]


def spot_xy(k):
    """Pick-up spot centre of bay k: the bay centre on Y -8.8, except bay 10, whose centre lies on the ring road's
    rounded +X corner, moved onto the platform (see handoff)."""
    x = SEG_X0 + SEG_W * (k - .5)
    return (25.4, -8.6) if k == 10 else (x, SPOT_Y)


def platform(p):
    """Boarding platform X -30 ... 30, Y -9.4 ... -6.0, top 0.15, light stone, clipped to the ring road's rounded front
    corners; low kerb along the street edge, a tactile guide line with a pad at each pick-up spot, metal spot rims,
    three wood benches beside the posts of bays 2, 6 and 9."""
    poly = platform_plan()
    prism(p['stone'], poly, 0.0, PLAT_Z)
    if MASSING:
        return
    edge = densify(street_edge(poly), 3.0)
    rings = []
    nr = normals(edge, closed=False)
    for (x, y), n in zip(edge, nr):
        rings.append([(x, y, 0.0), (x, y, PLAT_Z + .005), (x - n[0] * .2, y - n[1] * .2, PLAT_Z + .005),
                      (x - n[0] * .2, y - n[1] * .2, 0.0)])
    loft(p['kerb'], rings)
    xmax = max(x for x, _ in poly)
    for i in range(int(2 * EAVE_X / 1.2)):                          # paving joints every 1.2 m
        x = -EAVE_X + 1.2 * (i + 1)
        if x > xmax - .05:
            break
        y0 = max(PLAT_Y0, min(y for _, y in poly_at_x(poly, x))) + .22
        quad(p['kerb'], [(x - .006, y0, PLAT_Z + .001), (x + .006, y0, PLAT_Z + .001), (x + .006, PLAT_Y1, PLAT_Z + .001),
                         (x - .006, PLAT_Y1, PLAT_Z + .001)], (0, 0, 1))
    gx0, gx1 = span_at_y(poly, GUIDE_Y[0])
    gx0, gx1 = gx0 + .5, gx1 - .5
    box3(p['guide'], ((gx0 + gx1) / 2, sum(GUIDE_Y) / 2, PLAT_Z + .004), ((gx1 - gx0) / 2, 0, 0),
         (0, (GUIDE_Y[1] - GUIDE_Y[0]) / 2, 0), (0, 0, .004))
    for dy in (-.09, 0.0, .09):                                      # raised bars along the walking line
        box3(p['guide'], ((gx0 + gx1) / 2, sum(GUIDE_Y) / 2 + dy, PLAT_Z + .01), ((gx1 - gx0) / 2 - .05, 0, 0),
             (0, .015, 0), (0, 0, .003))
    for k in range(1, SEGS + 1):
        x, y = spot_xy(k)
        cyl(p['metal'], (x, y), SPOT_R, PLAT_Z, PLAT_Z + .006, 24)           # rim: outer edge = the design's 1.2 m
        top = y + SPOT_R + .02
        if GUIDE_Y[0] - top > .15:                                   # warning pad between spot and guide line
            box3(p['guide'], (x, (top + GUIDE_Y[0]) / 2, PLAT_Z + .004), (.45, 0, 0), (0, (GUIDE_Y[0] - top) / 2, 0),
                 (0, 0, .004))
            for dx in (-.3, 0.0, .3):
                box3(p['guide'], (x + dx, (top + GUIDE_Y[0]) / 2, PLAT_Z + .01), (.03, 0, 0),
                     (0, (GUIDE_Y[0] - top) / 2 - .04, 0), (0, 0, .003))
    for k in BENCH_BAYS:
        x0 = SEG_X0 + SEG_W * (k - 1) + .45
        x1 = x0 + 1.8
        yc = -6.98
        for dy in (-.15, 0.0, .15):
            box3(p['eave'], ((x0 + x1) / 2, yc + dy, .45), ((x1 - x0) / 2, 0, 0), (0, .065, 0), (0, 0, .025))
        for x in (x0 + .2, x1 - .2):
            box3(p['metal'], (x, yc, (PLAT_Z + .425) / 2), (.03, 0, 0), (0, .2, 0), (0, 0, (.425 - PLAT_Z) / 2))
            box3(p['metal'], (x, yc, .418), (.03, 0, 0), (0, .21, 0), (0, 0, .008))


def poly_at_x(poly, x):
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        if (a[0] - x) * (b[0] - x) <= 0 and a[0] != b[0]:
            t = (x - a[0]) / (b[0] - a[0])
            out.append((x, a[1] + (b[1] - a[1]) * t))
    return out or [(x, PLAT_Y0)]


def span_at_y(poly, y):
    xs = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        if (a[1] - y) * (b[1] - y) <= 0 and a[1] != b[1]:
            xs.append(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]))
    return min(xs), max(xs)


def light_parts():
    """A bay's light, local to its node origin (bay centre X, LIGHT_Y, 3.2): a slim bar whose underside sits 5 mm
    under the street edge of the soffit, and a thin strip on the street face of the metal edge so the lit bay also
    reads from above."""
    p = defaultdict(Acc)
    hx = SEG_W / 2 - .04
    box3(p['band_off'], (0, 0, .02), (hx, 0, 0), (0, LIGHT_W / 2, 0), (0, 0, .015))
    yf = EAVE_Y0 - LIGHT_Y                                          # street face, local
    box3(p['band_off'], (0, yf + .005, .1), (hx, 0, 0), (0, .005, 0), (0, 0, .05))     # 3.25 ... 3.35, on the edge
    return p


def spot_parts():
    p = defaultdict(Acc)
    cyl(p['spot_off'], (0, 0), SPOT_R - .04, 0.0, SPOT_T, 24)
    return p


# ---------------------------------------------------------------- planting (terrace planters and the roof gardens)

def plant(ctx, rng, x, y, z, kind):
    """A roof-bed crop: three lettuce rosettes or a tomato plant with fruit."""
    t = lambda dx, dy, dz: T((x + dx, y + dy, z + dz))
    if kind == 'lettuce':
        for i in range(3):
            M.leaf_clump(ctx, t((i - 1) * .3, rng.uniform(-.08, .08), .06), (.17, .09, .17), ('leaf_l',), None, 6, .17, 0,
                         1, up=True)
    elif kind == 'tomato':
        M.leaf_clump(ctx, t(0, 0, .4), (.25, .42, .25), ('green',), 'green', 10, .22, .3, 1, up=True)
        for i in range(3):
            M.ell(ctx.a['crop'], t(rng.uniform(-.17, .17), rng.uniform(-.17, .17), rng.uniform(.25, .55)),
                  (.06, 0, 0), (0, .06, 0), (0, 0, .06), 4, 2)


def fruit_tree(ctx, rng, x, y, z, h=2.3, crown=1.0, fruit=4):
    M.leafy_tree(ctx, T((x, y, z)), h=h, crown=crown, trunk='wood', roles=('leaf_l', 'green'), core='green', n=32,
                 size=.34, branches=3)
    for i in range(fruit):
        a = rng.uniform(0, TAU)
        r = rng.uniform(.3, .7) * crown
        M.ell(ctx.a['fruit'], T((x + r * math.cos(a), y + r * math.sin(a), z + h * rng.uniform(.62, .85))),
              (.06, 0, 0), (0, .065, 0), (0, 0, .06), 4, 2)


def mound(p, mid, z, depth, base, amp, ph, role):
    """Continuous leafy mass filling a planter (a lumpy low ridge along its mid line, spilling just over the outer rim);
    returns its sampled line with normals, arc lengths and crest heights for the leaves, strands and crops on it."""
    pts = densify(mid, .5)
    nr = normals(pts, closed=False)
    s = lengths(pts)
    w = depth - .1
    rings, hs = [], []
    for (x, y), n, si in zip(pts, nr, s):
        h = base + amp * (.5 + .3 * math.sin(si * 1.7 + ph) + .2 * math.sin(si * .63 + 2.1 * ph))
        hs.append(h)
        q = lambda d, zz: (x - n[0] * d, y - n[1] * d, zz)
        rings.append([q(-w / 2 - .09, z - .07), q(-w / 4, z + .75 * h), q(0, z + h), q(w / 4, z + .8 * h), q(w / 2, z)])
    loft(p['kit_' + role], rings)
    return pts, nr, s, hs


GREEN = {   # kind: mound base, amp, role; leaf / strand / accent spacing (m); strand length; tree spacing (0 = none)
    'covered': (.3, .32, 'green', .45, .8, 1.2, (1.0, 2.4), 11.0),
    'open': (.18, .22, 'leaf_l', .5, 1.6, 1.0, (.5, 1.2), 5.0),
    'back': (.16, .2, 'green', .5, .8, 1.2, (.6, 1.6), 0.0),
    'roof': (.16, .2, 'leaf_l', .6, 0.0, 1.3, (0, 0), 0.0),
}


def greenery(p, rng, beds, extras):
    """Every planter full: on the covered lower terraces a dark leafy hedge with leaves breaking its outline, flowers
    and long trailing strands; on the open upper terraces a lighter vegetable bed (leafy rows, crops), shorter strands
    and small fruit trees; on the back terraces a low herb bed with a few strands and flowers; round the roofs a
    leafy ring; raised beds (lettuce, tomatoes) and potted fruit trees on the roofs."""
    roles = {r: p['kit_' + r] for r in M.ROLES}
    roles.update({'fruit': p['fruit'], 'bloom': p['bloom'], 'bloom_w': p['bloom_w']})
    ctx = M.Ctx(roles, rng)
    for mid, zt, depth, kind, f in beds:
        base, amp, role, leaf_d, strand_d, accent_d, strand_l, tree_d = GREEN[kind]
        pts, nr, s, hs = mound(p, mid, zt, depth, base, amp, zt + f, role)
        S = s[-1]
        tree_at = 3.0 + rng.uniform(0, 4) if tree_d else 1e9
        nxt_leaf, nxt_strand, nxt_accent = .4, .6 + rng.uniform(0, 1), .5
        dense = kind == 'covered'
        for (x, y), n, si, h in zip(pts, nr, s, hs):
            if si > S - .3:
                break
            if si > tree_at and si < S - 1.6:
                fruit_tree(ctx, rng, x, y, zt + h * .5, h=1.9 if dense else 2.3, crown=.85 if dense else 1.05,
                           fruit=3 if dense else 5)
                tree_at = si + tree_d * rng.uniform(.8, 1.2)
            if si >= nxt_leaf:
                nxt_leaf = si + leaf_d * rng.uniform(.8, 1.2)
                M.leaf_clump(ctx, T((x, y, zt + h * .75)), (depth * .5, h * .45 + .08, depth * .5),
                             ('leaf_l', 'green') if dense else ('leaf_l',), None, 7 if depth > .4 else 5,
                             .3 if dense else .24, .5 if dense else 0, 1, up=not dense)
            if strand_d and si >= nxt_strand:
                nxt_strand = si + strand_d * rng.uniform(.7, 1.3)
                e = depth / 2 + .07
                M.leaf_strand(ctx, T((x + n[0] * e, y + n[1] * e, zt - .04)), rng.uniform(*strand_l), (n[0], 0, -n[1]),
                              role='green' if rng.random() < .6 else 'leaf_l', size=.34, step=.25)
            if si >= nxt_accent:
                nxt_accent = si + accent_d * rng.uniform(.7, 1.3)
                for j in range(2):
                    d = rng.uniform(-depth * .3, depth * .3)
                    if kind in ('covered', 'back'):
                        r_ = rng.choice(('bloom', 'bloom_w'))
                    else:
                        r_ = rng.choice(('crop', 'crop', 'fruit'))
                    r = .08 if dense else .065
                    M.ell(ctx.a[r_], T((x - n[0] * d, y - n[1] * d, zt + h * rng.uniform(.75, 1.0) + .03)),
                          (r, 0, 0), (0, r * .7, 0), (0, 0, r), 4, 2)
    for what, (cx, cy), z, b in extras:
        if what == 'roofbed':
            for i in range(3):
                for j in range(2):
                    lx, ly = -1.0 + i * 1.0, -.2 + j * .4
                    ox, oy = b.Wv(lx, ly)
                    plant(ctx, rng, cx + ox, cy + oy, z, 'lettuce' if (i + j) % 3 else 'tomato')
        else:
            fruit_tree(ctx, rng, cx, cy, z, h=2.0, crown=.9, fruit=4)


# ---------------------------------------------------------------- states (the lights; the car is review only)

STATES = {
    'normal': {'lit': ()},                                  # city's usual state: all ten bays dark
    'moment': {'lit': (LIT,), 'car': (7.6, -10.95, -95.0)},   # the target moment: bay 6 lit, the car sliding in
    'stopped': {'lit': (LIT,), 'car': (CAR[0], CAR[1], -90.0)},
    'glb': {'lit': (LIT,)},
}


def apply(bpy, st):
    mats = bpy.data.materials
    for k in range(1, SEGS + 1):
        on = k in st['lit']
        for kind in ('light', 'spot'):
            ob = bpy.data.objects.get(f'q03c_bay_{kind}_{k:02d}')
            if ob is not None:
                ob.data.materials[0] = mats['q03c_' + ('band' if kind == 'light' else 'spot') + ('_on' if on else '_off')]


# ---------------------------------------------------------------- assembly

def make_objects(bpy, root):
    from geo_helpers import finish_mesh, material
    import bmesh
    mats = {}

    def mat(role):
        if role not in mats:
            if role.startswith('kit_'):
                rgba, emit, strength = M.ROLES[role[4:]][0], None, 0
            else:
                rgba, emit, strength = Q03C_ROLES[role]
            m = material('q03c_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
            bsdf = next(nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED')
            bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
            if role in SPECULAR:
                bsdf.inputs['Specular IOR Level'].default_value = SPECULAR[role]
            if role in DOUBLE or role.startswith('kit_'):
                m.use_backface_culling = False
            mats[role] = m
        return mats[role]

    per = {}

    def mesh(name, parts):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        order = [k for k in sorted(parts) if parts[k].v]
        for idx, k in enumerate(order):
            tmp = finish_mesh('tmp', parts[k], mat(k), SMOOTH.get(k, 30))
            n0 = len(bm.faces)
            bm.from_mesh(tmp.data)
            bm.faces.ensure_lookup_table()
            for f in bm.faces[n0:]:
                f.material_index = idx
            tm = tmp.data
            bpy.data.objects.remove(tmp)
            bpy.data.meshes.remove(tm)
        bm.to_mesh(me)
        bm.free()
        for k in order:
            me.materials.append(mat(k))
        return me

    def obj(name, me, parent, location=(0, 0, 0)):
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = parent
        ob.location = location
        if me is not None:
            per[name] = sum(len(pl.vertices) - 2 for pl in me.polygons)
        return ob

    rng = random.Random(2127)
    parts = defaultdict(Acc)
    beds, extras = house(parts, rng)
    obj('q03c_house', mesh('q03c_house', parts), root)
    if not MASSING:
        parts = defaultdict(Acc)
        greenery(parts, random.Random(3), beds, extras)
        obj('q03c_green', mesh('q03c_green', parts), root)
    for name, fn in (('q03c_shades', shades), ('q03c_eave', eave), ('q03c_platform', platform)):
        parts = defaultdict(Acc)
        fn(parts)
        obj(name, mesh(name, parts), root)
    for role in ('band_on', 'band_off', 'spot_on', 'spot_off'):
        mat(role)
    for k in range(1, SEGS + 1):
        x = SEG_X0 + SEG_W * (k - .5)
        obj(f'q03c_bay_light_{k:02d}', mesh(f'q03c_bay_light_{k:02d}', light_parts()), root, (x, LIGHT_Y, SOFFIT[0]))
        sx, sy = spot_xy(k)
        obj(f'q03c_bay_spot_{k:02d}', mesh(f'q03c_bay_spot_{k:02d}', spot_parts()), root, (sx, sy, PLAT_Z))
    apply(bpy, STATES['glb'])
    return sum(per.values()), per


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new(ROOT, None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    bpy.context.preferences.filepaths.save_version = 0
    if MASSING:
        blend = os.path.join(HERE, 'massing.blend')
        bpy.ops.wm.save_as_mainfile(filepath=blend)
        print('@@BUILD@@', {'massing': blend, 'tris': tris})
        return
    blend = os.path.join(HERE, NAME + '.blend')
    glb = os.path.join(HERE, NAME + '.glb')
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [root, *root.children_recursive]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_materials='EXPORT', export_animations=False,
                              export_cameras=False, export_lights=False, export_extras=False)
    print('@@BUILD@@', {'tris': tris, 'glb_bytes': os.path.getsize(glb), 'materials': len(bpy.data.materials),
                        'per': dict(sorted(per.items(), key=lambda kv: -kv[1])[:8])})


if __name__ == '__main__':
    main()
