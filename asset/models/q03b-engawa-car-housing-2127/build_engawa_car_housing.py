"""Q03-B engawa car housing (design .dream-loop/q03b/Q03-B_Design.md v1.0, target お台場の卵型可動茶室住宅.png v3,
2026-12-03): a low four-storey housing block whose ground floor is the protagonist. Residents share five large egg
cars; when nobody needs one, it plugs its tail into a round socket in the ground-floor wall, lifts its roof, lowers its
front flap onto the wooden engawa and becomes a small room for the neighbours (tea, picture books, shogi). When someone
has booked it, it closes and drives off over the engawa; a returning car backs into a socket and opens again.

Building only (owner rule 2026-11-30): no people, ring road, surrounding ground or trees. The engawa, the deep eave,
terrace planters, the green roof and the five cars (their own nodes) belong to the building.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_engawa_car_housing.py
Writes q03b-engawa-car-housing-2127.blend and .glb next to this file, posed in the GLB state (the target moment:
sockets 2-4 rooms, socket 1 the returning car with its flap down and roof half open, socket 5 empty and dark, its car
4 m out on the engawa, closed). apply(bpy, state_at(t)) or apply(bpy, STATES[name]) re-poses the moving parts.

Design coordinates are BLENDER (X along the facade, front -Y, Z up), origin on the ground at the same point as Q03-A
(`DRAWER_HOUSING`; the city turns both by pi, so Blender -Y = world -Z and Blender +X = world -X); the GLB is three.js
(x, y up, z = -Y). Root Q03B_ENGAWA_CAR_HOUSING. Static groups q03b_house (upper floors, terraces, roof, core, store),
q03b_ground (ground-floor wall and posts), q03b_eave, q03b_engawa (deck and railing), q03b_green (planting); sockets
q03b_socket_1..5 (one shared mesh: steel ring, tube, round door).
Cars: q03b_car_2 / _3 / _4 (static rooms), q03b_car_in (socket 1), q03b_car_out (socket 5's car). Each car node holds
the shared body mesh (q03b_car_body) with children _roof (shared q03b_car_roof), _flap (shared q03b_car_flap) and _room
(its own interior). Origin of a car: bottom centre on the wheel contact, front -Y local.
Runtime nodes (not merged with the static meshes):
  q03b_car_out, q03b_car_in   translate in X / Y / Z and turn about Z (rotation_euler.z = heading; 0 = front to -Y).
  q03b_car_*_roof             roof and upper sides, origin on the hinge (local (0, 1.0, ROOF_HZ)): rotation_euler.x =
                              -angle opens (front up); ROOF_OPEN fully open.
  q03b_car_*_flap             front flap, origin on its hinge at the floor front edge (local (0, Y_H, 0.40)):
                              rotation_euler.x = +angle lowers it; FLAP_OPEN rests on the engawa.
  q03b_socket_light_1..5      #BFE0FF ring light inside each socket: runtime switches the material (on / off).
Only glow: socket lights (#BFE0FF), car end light bands, room lamps and eave downlights (#EEF6FF).
"""
import math
import os
import random
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
for _p in (MODELS, os.path.join(MODELS, 'city-kit-2127'), os.path.join(MODELS, 'q08a-calendar-hall-2127'),
           os.path.join(MODELS, 'q08c-module-shelf-2127'), os.path.join(MODELS, 'car-family-2127')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
from geo_helpers import Acc, T, bbox, blob, rrect_pts, volume  # noqa: E402
from build_calendar_hall import box3, cross, quad, unit  # noqa: E402  (Q08-A helpers)
from build_module_shelf import (add, band, bar, bush, circle, cyl, disc, lin, loft, mul, prism, rod, rrect, seg,  # noqa: E402
                                sub, torus)
from build_car import lerp_table  # noqa: E402  (car-family profile interpolation)
import modules as M  # noqa: E402

NAME = 'q03b-engawa-car-housing-2127'
ROOT = 'Q03B_ENGAWA_CAR_HOUSING'
TAU = math.pi * 2

# ---------------------------------------------------------------- site and building (Blender metres, design section 2)
ROAD_X, ROAD_Y0, ROAD_Y1 = 30.9, -9.4, 15.9      # inside edge of the fixed ring road (not in the GLB)
HX = 24.0                                       # building X -24 ... +24
HY0, HY1 = 2.0, 15.0
FLOORS = (5.4, 8.8, 12.2)                       # floor tops 2F, 3F, 4F
ROOF_Z = 15.6                                   # 4F ceiling = roof slab bottom
SLAB = .3
WALL_Y = (2.0, 3.2, 4.4)                        # exterior walls 2F, 3F, 4F
EDGE_Y = (.2, 1.4, 2.6)                         # terrace edges
CORE_X = 18.0                                   # entrance and stair-lift core X 18 ... 24
STORE_X = -18.0                                 # shared store X -24 ... -18
UNIT_W = (CORE_X + HX) / 6                      # 7.0 m, six homes a floor
WALL1_Z1 = 5.0                                  # ground-floor wall and eave underside
EAVE_X, EAVE_Y0, EAVE_Z1 = 26.0, -7.0, 5.4      # eave X -26 ... 26, Y -7 ... 2, structure top 5.4
RAFTER = 1.2
POST_X = (-25.4, -18.0, -10.8, -3.6, 3.6, 10.8, 18.0, 25.4)
POST_Y, POST_R = -6.4, .15
DECK_X, DECK_Y0, DECK_Z = 26.0, -9.2, .15       # engawa X -26 ... 26, Y -9.2 ... 2, top 0.15
CHAMFER = .4                                    # front edge slopes to the road over 0.4 m
ROAD_Z = .03
RAIL_Y, RAIL_H, GAP = -9.0, .9, 4.4               # gap widened from 3.6 (design allows 4.4): see the route check
SOCK_X = (-14.4, -7.2, 0.0, 7.2, 14.4)
SOCK_Z = 1.75
RING_IN, RING_OUT, TUBE_OUT = 1.4, 1.72, 1.5
RING_Y0, TUBE_Y1 = 1.88, 2.9                    # ring front face, tube bottom (round door)
DOOR_R = 1.0

# ---------------------------------------------------------------- the shared car (local: front -Y, origin bottom centre)
Y_NOSE, Y_TAIL, Y_PLUG = -3.0, 2.3, 3.0         # egg nose, egg tail, plug end: 6.0 m long
Y_H = -2.62                                     # flap hinge = floor front edge (bottom of the egg there at 0.40)
Y_ROOF = 1.0                                    # roof hinge station: rear 2 m fixed
PLUG_R, PLUG_Z = 1.25, 1.6                      # plug radius, axis (world 1.75 on the engawa)
FLOOR_Z = .42
SHELL = .05
WHEEL_R, WHEEL_Y, WHEEL_X = .3, 1.9, .98
PARK_Y = 2.5 - Y_PLUG                           # plug end 0.5 m into the socket (wall face Y 2.0): origin Y -0.5
REF = WHEEL_Y                                   # route reference: the rear axle (local +1.9)
OUT_DIST = 4.0                                  # GLB: socket 5's car 4 m out

TOP = [(-3.0, 1.62), (-2.97, 1.95), (-2.9, 2.25), (-2.75, 2.55), (-2.5, 2.82), (-2.1, 3.03), (-1.5, 3.16),
       (-.8, 3.2), (.2, 3.2), (1.0, 3.16), (1.7, 3.06), (2.3, 2.85)]
BOT = [(-3.0, 1.45), (-2.97, 1.1), (-2.9, .8), (-2.78, .55), (-2.62, .40), (-2.4, .26), (-2.1, .17), (-1.6, .14),
       (1.6, .14), (2.0, .2), (2.3, .35)]
WID = [(-3.0, .25), (-2.97, .55), (-2.9, .8), (-2.75, 1.03), (-2.5, 1.2), (-2.1, 1.3), (-1.4, 1.35), (.6, 1.35),
       (1.6, 1.32), (2.0, 1.29), (2.3, 1.25)]
MID = [(-3.0, 1.55), (-2.5, 1.45), (-1.5, 1.4), (1.0, 1.45), (2.3, 1.6)]
NT = [(-3.0, 2.3), (1.6, 2.3), (2.3, 2.0)]
NB = [(-3.0, 3.5), (1.4, 3.5), (2.3, 2.0)]
WAIST = [(-3.0, 1.33), (-2.62, 1.33), (-1.6, 1.4), (-.4, 1.55), (.4, 1.72), (1.0, 1.95), (2.3, 2.1)]
WIN_Y = (-2.9, .7)                               # window band stations
LIGHT_FRONT, LIGHT_REAR = -2.05, 1.85            # end light bands: waist band ahead of / behind these stations
SEAM = .004                                      # half seam between the moving shell pieces and the body
ROOF_HZ = 3.19                                   # hinge axis on top of the shell at Y_ROOF

COOL = (.855, .922, 1.0, 1)                      # #EEF6FF
BLUE = (.521, .746, 1.0, 1)                      # #BFE0FF

Q03B_ROLES = {
    'car_body': (lin('ABC46F'), None, 0),        # wakakusa green, also the engawa railing
    'car_skirt': (lin('8FA85A'), None, 0),
    'car_glass': ((.42, .46, .48, .6), None, 0),
    'car_lining': (lin('EFE6D2'), None, 0),
    'car_steel': (lin('BFC5CC'), None, 0),
    'tyre': (lin('2B2D30'), None, 0),
    'cool': (COOL, COOL, 4.0),                   # car light bands, room lamps, eave downlights
    'tatami': (lin('D8C98F'), None, 0),
    'tatami_edge': (lin('5E6B4A'), None, 0),
    'wood': (lin('D9B98C'), None, 0),            # furniture, window frames, posts, flap tread
    'wood_dark': (lin('8A6844'), None, 0),       # shogi board, tea tray
    'cushion': (lin('EEE8DA'), None, 0),
    'cushion_b': (lin('A9B6C2'), None, 0),
    'book_r': (lin('D98C6A'), None, 0),
    'book_b': (lin('7FA6C9'), None, 0),
    'book_y': (lin('E6C35C'), None, 0),
    'white': (lin('F2F0EA'), None, 0),           # upper walls, slabs, railings, planters, cups
    'plaster': (lin('EFEBE2'), None, 0),         # ground-floor wall
    'deck': (lin('C8A57A'), None, 0),
    'deck_b': (lin('BE9A6E'), None, 0),
    'eave_wood': (lin('DCC197'), None, 0),
    'steel': (lin('C9CDD2'), None, 0),           # socket rings, gutters, roof edge
    'gasket': (lin('6E7277'), None, 0),
    'sock_on': (BLUE, BLUE, 6.0),
    'sock_off': (lin('8C9298'), None, 0),
    'glass': ((.80, .88, .92, .22), None, 0),
    'curtain': ((.97, .96, .93, .85), None, 0),
    'interior': (lin('D6CFC2'), None, 0),
    'dark': (lin('3A3D40'), None, 0),            # gaps, back windows
    'sedum': (lin('8FA35E'), None, 0),
    'grass': (lin('6E9A4E'), None, 0),
}
ROUGH = {'car_body': .35, 'car_skirt': .4, 'car_glass': .05, 'car_steel': .3, 'steel': .3, 'glass': .05,
         'tyre': .8, 'white': .6, 'plaster': .8, 'deck': .7, 'deck_b': .7, 'eave_wood': .7, 'wood': .55,
         'tatami': .9, 'sedum': .9, 'grass': .9, 'curtain': .9}
METAL = {'car_body': .3, 'car_skirt': .3, 'car_steel': .9, 'steel': 1.0}
SMOOTH = {'car_body': 60, 'car_skirt': 60, 'car_glass': 60, 'car_lining': 60, 'car_steel': 40, 'cool': 60,
          'wood': 30, 'steel': 40, 'cushion': 50, 'cushion_b': 50}
DOUBLE = ('car_glass', 'glass', 'curtain')
SPECULAR = {'car_glass': .4, 'glass': .3}


def lt(table, y):
    return lerp_table(table, y)


# ---------------------------------------------------------------- the egg shell

def sec(y, k=0.0):
    """Section at station y, inset by k: top, bottom, half width, z of the widest line, top / bottom exponents."""
    top, bot, mid = lt(TOP, y) - k, lt(BOT, y) + k, lt(MID, y)
    return top, bot, max(lt(WID, y) - k, .02), mid, lt(NT, y), lt(NB, y)


def pt(y, a, k=0.0, side=1):
    """Surface point at station y, section angle a (-pi/2 bottom centre ... pi/2 top centre), right side (side=1)."""
    top, bot, w, mid, nt, nb = sec(y, k)
    s, c = math.sin(a), max(math.cos(a), 0.0)
    n = nt if s >= 0 else nb
    h = max(top - mid, .01) if s >= 0 else max(mid - bot, .01)
    return (side * w * c ** (2 / n), y, mid + math.copysign(abs(s) ** (2 / n), s) * h)


def a_of_z(y, z, k=0.0):
    top, bot, w, mid, nt, nb = sec(y, k)
    if z >= mid:
        v = min((z - mid) / max(top - mid, .01), 1.0)
        return math.asin(v ** (nt / 2))
    v = min((mid - z) / max(mid - bot, .01), 1.0)
    return -math.asin(v ** (nb / 2))


# rows of the right half, bottom centre to top centre: (anchor, subdivisions to the next anchor)
SUB = (4, 5, 1, 3, 9)


def anchors(y, k, dz=0.0):
    zw = lt(WAIST, y) + dz
    zt = lt(TOP, y) - .3
    a = [-math.pi / 2, a_of_z(y, .55, k), a_of_z(y, zw, k), a_of_z(y, min(zw + .07, zt), k),
         a_of_z(y, min(zw + .78, zt), k), math.pi / 2]
    for i in range(1, len(a)):
        a[i] = max(a[i], a[i - 1])
    return a


def half_rows(y, k, dz=0.0):
    """Row angles (ascending) and the band of each interval: 0 skirt, 1 lower body, 2 waist band, 3 window band, 4 top."""
    a = anchors(y, k, dz)
    rows, bands = [a[0]], []
    for i, n in enumerate(SUB):
        for j in range(1, n + 1):
            rows.append(a[i] + (a[i + 1] - a[i]) * j / n)
            bands.append(i)
    return rows, bands


WAIST_ROW = SUB[0] + SUB[1]


def ring_pts(y, k, part, dz=0.0, yk=None):
    """Points across both halves for one station: 'upper' = right waist over the top to the left waist, 'lower' = right
    waist under the bottom to the left waist. Also the band of each interval."""
    rows, bands = half_rows(y, k, dz)
    yy = y if yk is None else yk
    if part == 'upper':
        r, b = rows[WAIST_ROW:], bands[WAIST_ROW:]
    else:
        r, b = list(reversed(rows[:WAIST_ROW + 1])), list(reversed(bands[:WAIST_ROW]))
    right = [pt(y, ai, k) for ai in r]
    right = [(p[0], yy, p[2]) for p in right]
    left = [(-p[0], p[1], p[2]) for p in reversed(right)]
    return right + left[1:], b + list(reversed(b))


def emit_solid(parts, verts, faces, mats):
    """Faces with consistent winding (fixed by the total volume) handed to the accumulator of their material,
    vertices shared within a material so the shell shades smooth."""
    if volume(verts, faces) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    by = defaultdict(list)
    for f, m in zip(faces, mats):
        by[m].append(f)
    for m, fs in by.items():
        remap, vs = {}, []
        out = []
        for f in fs:
            g = []
            for i in f:
                if i not in remap:
                    remap[i] = len(vs)
                    vs.append(verts[i])
                g.append(remap[i])
            out.append(tuple(g))
        parts[m]._push(vs, out)


def slab(parts, stations, part, mat_out, mat_in, mat_edge, dz=0.0, cap=False, edges=(1, 1, 1, 1)):
    """Thick shell piece over `stations` for the 'upper' or 'lower' part of each section, closed into a solid: outer
    and inner grids, the four edge strips (first station, last station, first row, last row; `edges` turns a strip
    off where a cap or another piece closes it) and an optional nose cap. mat_out(i, b) gives the outer material of
    the interval between stations i, i+1 in band b."""
    O, I, B = [], [], None
    for y in stations:
        o, b = ring_pts(y, 0.0, part, dz)
        k = SHELL if part == 'upper' else max(.003, min(SHELL, (lt(WAIST, y) + dz - lt(BOT, y)) * .45))
        n, _ = ring_pts(y, k, part, dz)
        O.append(o)
        I.append(n)
        B = b
    ns, nr = len(stations), len(O[0])
    verts = [p for r in O for p in r] + [p for r in I for p in r]
    oi = lambda i, j: i * nr + j
    ii = lambda i, j: ns * nr + i * nr + j
    faces, mats = [], []
    for i in range(ns - 1):
        for j in range(nr - 1):
            faces.append((oi(i, j), oi(i + 1, j), oi(i + 1, j + 1), oi(i, j + 1)))
            mats.append(mat_out(i, B[j]))
            faces.append((ii(i, j), ii(i, j + 1), ii(i + 1, j + 1), ii(i + 1, j)))
            mats.append(mat_in(i, B[j]))
    if edges[0]:
        for j in range(nr - 1):
            faces.append((oi(0, j), oi(0, j + 1), ii(0, j + 1), ii(0, j)))
            mats.append(mat_edge)
    if edges[1]:
        for j in range(nr - 1):
            faces.append((oi(ns - 1, j), ii(ns - 1, j), ii(ns - 1, j + 1), oi(ns - 1, j + 1)))
            mats.append(mat_edge)
    for j, flag in ((0, edges[2]), (nr - 1, edges[3])):
        if flag:
            for i in range(ns - 1):
                f = (oi(i, j), ii(i, j), ii(i + 1, j), oi(i + 1, j))
                faces.append(f if j == 0 else tuple(reversed(f)))
                mats.append(mat_edge)
    if cap:
        tip_o, tip_i = len(verts), len(verts) + 1
        c0 = [sum(p[k] for p in O[0]) / nr for k in range(3)]
        c1 = [sum(p[k] for p in I[0]) / nr for k in range(3)]
        verts += [(c0[0], stations[0] - .012, c0[2]), (c1[0], stations[0] + .01, c1[2])]
        for j in range(nr - 1):
            faces.append((oi(0, j), oi(0, j + 1), tip_o))
            mats.append(mat_out(0, B[j]))
            faces.append((ii(0, j + 1), ii(0, j), tip_i))
            mats.append(mat_in(0, B[j]))
    emit_solid(parts, verts, faces, mats)


def stations(y0, y1, step, extra=()):
    n = max(1, int(math.ceil((y1 - y0) / step - 1e-9)))
    out = sorted(set([round(y0 + (y1 - y0) * i / n, 5) for i in range(n + 1)] + [e for e in extra if y0 < e < y1]))
    return out


NOSE = [-3.0, -2.995, -2.985, -2.97, -2.95, -2.92, -2.88, -2.83, -2.77, -2.70]


def roof_parts():
    """Roof and upper sides over the front 4 m, hinge on top at Y_ROOF; local to the hinge (0, Y_ROOF, ROOF_HZ)."""
    p = defaultdict(Acc)
    st = NOSE + stations(-2.62, Y_ROOF - SEAM * 1.5, .2)
    ys = st

    def mo(i, b):
        ym = (ys[i] + ys[i + 1]) / 2
        if b == 3 and WIN_Y[0] <= ym <= WIN_Y[1]:
            return 'car_glass'
        if b == 2 and ym < LIGHT_FRONT:
            return 'cool'
        return 'car_body'

    def mi(i, b):
        ym = (ys[i] + ys[i + 1]) / 2
        return 'car_glass' if b == 3 and WIN_Y[0] <= ym <= WIN_Y[1] else 'car_lining'

    slab(p, st, 'upper', mo, mi, 'car_body', dz=SEAM, cap=True, edges=(0, 1, 1, 1))
    # room lamp under the crown
    disc(p['cool'], (0, -.9, lt(TOP, -.9) - SHELL - .015), (0, 0, 1), .2, 16, (0, 0, -1))
    return shift(p, (0, -Y_ROOF, -ROOF_HZ))


def flap_parts():
    """Front flap: the egg's chin below the waist ahead of the hinge; local to the hinge (0, Y_H, 0.40)."""
    p = defaultdict(Acc)
    lo, hi = -3.0, -2.9                              # first station: where the chin below the waist begins
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if lt(BOT, m) > lt(WAIST, m) - SEAM - .002 else (lo, m)
    st = [hi] + [y for y in NOSE if y > hi + .004] + [-2.66, Y_H - SEAM]
    st = sorted(set(st))
    slab(p, st, 'lower', lambda i, b: 'car_skirt' if b == 0 else 'car_body', lambda i, b: 'wood', 'car_body',
         dz=-SEAM, edges=(1, 1, 1, 1))
    return shift(p, (0, -Y_H, -.40))


def body_parts():
    """Fixed body: lower tub from the hinge of the flap to the tail, the rear 2 m full section, the plug with its round
    hatch, wheels, floor, back wall with the hatch and bookshelves, roof hinge barrel."""
    p = defaultdict(Acc)
    low = stations(Y_H, Y_TAIL, .2, (Y_ROOF, LIGHT_REAR))
    ys = low

    def mo(i, b):
        ym = (ys[i] + ys[i + 1]) / 2
        return 'car_skirt' if b == 0 else 'car_body'

    slab(p, low, 'lower', mo, lambda i, b: 'car_lining', 'car_body', dz=-SEAM)
    up = stations(Y_ROOF, Y_TAIL, .2, (LIGHT_REAR,))

    def mo2(i, b):
        ym = (up[i] + up[i + 1]) / 2
        return 'cool' if b == 2 and ym > LIGHT_REAR else 'car_body'

    slab(p, up, 'upper', mo2, lambda i, b: 'car_lining', 'car_body', dz=-SEAM)
    # plug: steel collar r 1.25 from the tail to the end, round hatch (1.8) on its face
    lathe_y(p['car_steel'], 0.0, PLUG_Z, [(PLUG_R, Y_TAIL), (PLUG_R, Y_PLUG - .06), (PLUG_R - .06, Y_PLUG),
                                          (.98, Y_PLUG), (0.0, Y_PLUG), (0.0, Y_TAIL)], 40)
    lathe_y(p['dark'], 0.0, PLUG_Z, [(.97, Y_PLUG - .002), (.97, Y_PLUG + .004), (.9, Y_PLUG + .004), (.9, Y_PLUG - .002)], 40)
    lathe_y(p['car_lining'], 0.0, PLUG_Z, [(.895, Y_PLUG - .002), (.895, Y_PLUG + .006), (0.0, Y_PLUG + .006),
                                           (0.0, Y_PLUG - .002)], 40)
    # wheels (hidden in the skirt; bottoms on the ground)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lathe_x_at(p['tyre'], sx * WHEEL_X, sy * WHEEL_Y, WHEEL_R, [(-.1, .2), (-.1, 1.0), (.1, 1.0), (.1, .2)], 16)
    # floor (tatami, three mats) from just behind the flap hinge to the back wall
    fy0, fy1 = Y_H + .07, Y_ROOF
    fl = stations(fy0, fy1, .25)
    def outer_hw(y, z):
        return pt(y, a_of_z(y, z, 0.0), 0.0)[0]

    def outline(ys, z_low):                      # inside both the inner face at the floor and the outer face below
        h = [min(inner_halfwidth(y, FLOOR_Z), outer_hw(y, z_low)) - .01 for y in ys]
        return [(w, y) for w, y in zip(h, ys)] + [(-w, y) for w, y in zip(reversed(h), reversed(ys))]
    prism_xy(p['tatami'], outline(fl, FLOOR_Z - .015), FLOOR_Z - .015, FLOOR_Z)        # the mat
    base = [y for y in fl if lt(BOT, y) < FLOOR_Z - .11]                               # its base, where the hull is deep
    prism_xy(p['tatami'], outline(base, FLOOR_Z - .1), FLOOR_Z - .1, FLOOR_Z - .015)
    for yb in (fy0 + 1.2, fy0 + 2.4):
        bbox(p['tatami_edge'], (0, yb, FLOOR_Z + .002), (2 * inner_halfwidth(yb, FLOOR_Z) - .1, .05, .006))
    # wheel wells of the front axle as low wooden boxes along the walls
    for sx in (-1, 1):
        w0 = min(inner_halfwidth(y, z) for y in (-2.3, -1.5) for z in (FLOOR_Z, FLOOR_Z + .24))
        bbox(p['wood'], (sx * (w0 - .2), -1.9, FLOOR_Z + .12), (.38, .8, .24))
    # back wall of the room with the round hatch (1.8, on the plug axis) and bookshelves either side
    back_wall(p)
    # roof hinge barrel
    rod(p['car_steel'], (-.7, Y_ROOF + .06, ROOF_HZ), (.7, Y_ROOF + .06, ROOF_HZ), .045, 10)
    return p


def inner_halfwidth(y, z):
    """Half width of the inner shell surface at height z (bottom half) at station y."""
    a = a_of_z(y, z, SHELL)
    return pt(y, a, SHELL)[0]


def back_wall(p):
    y0, y1 = Y_ROOF + .006, Y_ROOF + .07
    n = 48
    out = []
    for i in range(n + 1):           # inner outline above the floor, right floor corner over the top to the left
        a = -math.pi / 2 + math.pi * i / n
        q = pt(y0, a, SHELL + .005)
        if q[2] >= FLOOR_Z:
            out.append((q[0], q[2]))
    out = [(inner_halfwidth(y0, FLOOR_Z) - .005, FLOOR_Z)] + out
    out = out + [(-x, z) for x, z in reversed(out)]
    holed_shape(p['car_lining'], out, (0.0, PLUG_Z), .92, y0, y1)
    torus(p['car_steel'], (0, y0 - .01, PLUG_Z), (0, 1, 0), .92, .035, 40, 6)
    disc(p['wood'], (0, y0 + .03, PLUG_Z), (0, 1, 0), .9, 40, (0, -1, 0))
    rod(p['car_steel'], (.62, y0 - .03, PLUG_Z - .1), (.62, y0 - .03, PLUG_Z + .1), .02, 6)
    for sx in (-1, 1):                               # narrow shelves beside the hatch
        x0 = sx * .98
        for k, z in enumerate((FLOOR_Z, FLOOR_Z + .45, FLOOR_Z + .9, FLOOR_Z + 1.35)):
            # each shelf as wide as the shell allows over its own height, at the shelf's rear edge
            x1 = sx * (min(inner_halfwidth(yy, zz) for yy in (.73, .99) for zz in (z, z + .18, z + .36)) - .03)
            bbox(p['wood'], ((x0 + x1) / 2, .86, z + .015), (abs(x1 - x0), .26, .03))
            if k < 3:
                for j in range(4):
                    w = abs(x1 - x0) - .04
                    bx = min(x0, x1) + .02 + w * (j + .5) / 4
                    bbox(p[('book_r', 'book_b', 'book_y', 'cushion')[(j + k + (sx > 0)) % 4]],
                         (bx, .88, z + .03 + .16), (w / 4 - .01, .18, .3 - .04 * ((j + k) % 3)))
        bbox(p['wood'], (sx * .985, .86, FLOOR_Z + .7), (.03, .26, 1.4))


def shift(p, d):
    for acc in p.values():
        acc.v = [(v[0] + d[0], v[1] + d[1], v[2] + d[2]) for v in acc.v]
    return p


# ---------------------------------------------------------------- extra primitives

def lathe_y(acc, cx, cz, prof, n):
    """Solid of revolution about a Y-parallel axis through (cx, cz); prof = closed loop of (r, y)."""
    verts = []
    for r, y in prof:
        verts += [(cx + r * math.cos(TAU * i / n), y, cz + r * math.sin(TAU * i / n)) for i in range(n)]
    m = len(prof)
    faces = [(a * n + i, a * n + (i + 1) % n, ((a + 1) % m) * n + (i + 1) % n, ((a + 1) % m) * n + i)
             for a in range(m) for i in range(n)]
    from geo_helpers import bsolid
    bsolid(acc, verts, faces)


def lathe_x_at(acc, cx, cy, cz, prof, n):
    """Wheel-like solid about an X-parallel axis through (cx, cy, cz): prof = (dx, r) loop, r scaled by cz."""
    verts = []
    for dx, r in prof:
        verts += [(cx + dx, cy + cz * r * math.cos(TAU * i / n), cz + cz * r * math.sin(TAU * i / n)) for i in range(n)]
    m = len(prof)
    faces = [(a * n + i, a * n + (i + 1) % n, ((a + 1) % m) * n + (i + 1) % n, ((a + 1) % m) * n + i)
             for a in range(m) for i in range(n)]
    from geo_helpers import bsolid
    bsolid(acc, verts, faces)


def prism_xy(acc, pts, z0, z1):
    loft(acc, [[(x, y, z0) for x, y in pts], [(x, y, z1) for x, y in pts]])


def holed_shape(acc, outline, hole_c, hole_r, y0, y1, n=40):
    """Plate in an XZ plane (y0 ... y1) with outline (x, z) points (any convex-ish loop) and a round hole: each outline
    point joins its nearest hole point by angle, so the face is a quad ring."""
    verts = []
    m = len(outline)
    ang = [math.atan2(z - hole_c[1], x - hole_c[0]) for x, z in outline]
    hole = [(hole_c[0] + hole_r * math.cos(a), hole_c[1] + hole_r * math.sin(a)) for a in ang]
    ring = []
    for (x, z), (hx, hz) in zip(outline, hole):
        ring.append(((x, z), (hx, hz)))
    for yy in (y0, y1):
        verts += [(x, yy, z) for (x, z), _ in ring] + [(hx, yy, hz) for _, (hx, hz) in ring]
    o0, h0, o1, h1 = 0, m, 2 * m, 3 * m
    faces = []
    for i in range(m):
        j = (i + 1) % m
        faces += [(o0 + i, o0 + j, h0 + j, h0 + i), (o1 + i, h1 + i, h1 + j, o1 + j),
                  (o0 + i, o1 + i, o1 + j, o0 + j), (h0 + i, h0 + j, h1 + j, h1 + i)]
    from geo_helpers import bsolid
    bsolid(acc, verts, faces)


def holed_plate(acc, x0, x1, z0, z1, y0, y1, c, r, n=48):
    """Rectangular plate X x0..x1, Z z0..z1, Y y0..y1 with a round hole (centre c = (x, z), radius r)."""
    angs = sorted(set([TAU * i / n for i in range(n)] +
                      [math.atan2(zz - c[1], xx - c[0]) % TAU for xx in (x0, x1) for zz in (z0, z1)]))
    outline = []
    for a in angs:
        dx, dz = math.cos(a), math.sin(a)
        ts = []
        if abs(dx) > 1e-9:
            ts += [(x0 - c[0]) / dx, (x1 - c[0]) / dx]
        if abs(dz) > 1e-9:
            ts += [(z0 - c[1]) / dz, (z1 - c[1]) / dz]
        t = min(t for t in ts if t > 0)
        outline.append((c[0] + dx * t, c[1] + dz * t))
    holed_shape(acc, outline, c, r, y0, y1)


# ---------------------------------------------------------------- building

def ground(p):
    """Ground-floor wall at Y 2.0 with the five socket holes, wooden posts between them, store and entrance fronts."""
    z0, z1 = DECK_Z, WALL1_Z1
    edges = [-CORE_X] + [(SOCK_X[i] + SOCK_X[i + 1]) / 2 for i in range(4)] + [CORE_X]
    for i, cx in enumerate(SOCK_X):
        holed_plate(p['plaster'], edges[i], edges[i + 1], z0, z1, HY0, HY0 + .3, (cx, SOCK_Z), TUBE_OUT)
    for x in edges:                                  # posts between the sockets and at the wall ends
        bbox(p['wood'], (x, HY0 - .05, (z0 + z1) / 2), (.3, .12, z1 - z0))
    bbox(p['wood'], (0, HY0 - .04, z0 + .06), (2 * CORE_X, .1, .12))   # skirting
    # store (X -24 ... -18): plaster front, wooden double door
    bbox(p['plaster'], (-(HX + CORE_X) / 2, HY0 + .15, (z0 + z1) / 2), (HX - CORE_X, .3, z1 - z0))
    bbox(p['wood'], (-21.0, HY0 - .02, z0 + 1.2), (2.2, .06, 2.4))
    bbox(p['dark'], (-21.0, HY0 - .05, z0 + 1.2), (.02, .02, 2.3))
    # entrance (X 18 ... 24): glass doors in a wooden frame, plaster above
    bbox(p['plaster'], ((HX + CORE_X) / 2, HY0 + .15, 4.15), (HX - CORE_X, .3, 1.7))
    bbox(p['plaster'], (CORE_X + .35, HY0 + .15, 1.7), (.7, .3, 3.1))
    bbox(p['plaster'], (HX - .35, HY0 + .15, 1.7), (.7, .3, 3.1))
    gx0, gx1 = CORE_X + .7, HX - .7
    quad(p['glass'], [(gx0, HY0 + .15, z0), (gx1, HY0 + .15, z0), (gx1, HY0 + .15, 3.3), (gx0, HY0 + .15, 3.3)], (0, -1, 0))
    for x in (gx0, (gx0 + gx1) / 2 - .6, (gx0 + gx1) / 2, (gx0 + gx1) / 2 + .6, gx1):
        bbox(p['wood'], (x, HY0 + .15, (z0 + 3.3) / 2), (.08, .1, 3.3 - z0))
    for z in (z0 + .03, 2.6, 3.27):
        bbox(p['wood'], ((gx0 + gx1) / 2, HY0 + .15, z), (gx1 - gx0, .1, .06))
    # lobby behind the glass: floor, back wall, lift doors
    bbox(p['interior'], ((gx0 + gx1) / 2, HY0 + 3.3, 1.7), (gx1 - gx0, .2, 3.4))
    bbox(p['steel'], ((gx0 + gx1) / 2, HY0 + 3.18, 1.25), (1.2, .04, 2.2))
    bbox(p['deck_b'], ((gx0 + gx1) / 2, HY0 + 1.7, z0 - .01), (gx1 - gx0, 3.2, .02))
    # ground-floor box behind the wall (shared doma and storage, closed)
    bbox(p['plaster'], (0, (TUBE_Y1 + .06 + HY1) / 2, z1 / 2), (2 * HX, HY1 - TUBE_Y1 - .06, z1))


def socket_parts():
    """One socket, local to its centre on the wall face (x, 2.0, 1.75): steel ring flange, tube to the round door."""
    p = defaultdict(Acc)
    y0, y1 = RING_Y0 - HY0, TUBE_Y1 - HY0
    lathe_y(p['steel'], 0, 0, [(RING_IN, y0 + .02), (RING_IN + .02, y0), (RING_OUT - .04, y0), (RING_OUT, y0 + .04),
                               (RING_OUT, .06), (TUBE_OUT, .06), (TUBE_OUT, .12), (RING_IN, .12)], 56)
    lathe_y(p['gasket'], 0, 0, [(RING_IN, .12), (TUBE_OUT, .12), (TUBE_OUT, .26), (RING_IN, .26)], 56)
    lathe_y(p['steel'], 0, 0, [(RING_IN, .34), (TUBE_OUT, .34), (TUBE_OUT, y1), (RING_IN, y1)], 56)
    # back plate with the round door
    holed_plate(p['white'], -TUBE_OUT, TUBE_OUT, -TUBE_OUT, TUBE_OUT, y1, y1 + .05, (0, 0), DOOR_R, 40)
    torus(p['steel'], (0, y1 - .01, 0), (0, 1, 0), DOOR_R + .03, .04, 40, 6)
    disc(p['wood'], (0, y1 + .025, 0), (0, 1, 0), DOOR_R, 40, (0, -1, 0))
    for dz in (-.05, .05):
        bbox(p['dark'], (0, y1 + .02, dz * 6), (1.6, .01, .012))
    rod(p['steel'], (.62, y1 - .03, -.12), (.62, y1 - .03, .12), .025, 6)
    return p


def light_parts():
    """Ring light inside a socket: a band on the tube between the gasket and the steel (Y 2.26 ... 2.34 local)."""
    p = defaultdict(Acc)
    band(p['sock_on'], (0, .30, 0), (0, 1, 0), RING_IN + .002, .08, 56, inward=True)
    return p


def eave(p):
    """Deep eave: X -26 ... 26, wall Y 2.0 to Y -7.0, rafters every 1.2 m (bottoms at 5.0), board ceiling, fascia,
    gutter and rain chains, posts and front beam, downlights, sedum on top beyond the 2F terrace."""
    z0, z1 = WALL1_Z1, EAVE_Z1
    zc = z0 + .2
    pl = rrect_eave(EAVE_X, (EAVE_Y0 + HY0) / 2, (HY0 - EAVE_Y0) / 2)
    prism_xy(p['white'], pl, zc + .02, z1)                      # structure
    prism_xy(p['eave_wood'], [(x, y) for x, y in rrect_eave(EAVE_X - .05, (EAVE_Y0 + HY0) / 2, (HY0 - EAVE_Y0) / 2 - .05)],
             zc, zc + .02)                                       # board ceiling
    n = int(2 * (EAVE_X - .6) / RAFTER)
    for i in range(n + 1):
        x = -(EAVE_X - .6) + i * RAFTER
        y0 = EAVE_Y0 + .5 + max(0.0, abs(x) - (EAVE_X - 3.0)) * .5
        bbox(p['eave_wood'], (x, (y0 + HY0) / 2, z0 + .1), (.12, HY0 - y0, .2))
    bbox(p['eave_wood'], (0, POST_Y, z0 + .1), (2 * EAVE_X - .6, .3, .2))        # front beam over the posts
    for x in POST_X:
        cyl(p['eave_wood'], (x, POST_Y), POST_R, DECK_Z, z0, 16)
        cyl(p['steel'], (x, POST_Y), POST_R + .02, DECK_Z, DECK_Z + .08, 16)
    # fascia and gutter along the rounded front
    path_band(p['white'], eave_front(EAVE_X + .04), z0 - .12, z1 + .1, .08)
    path_band(p['steel'], eave_front(EAVE_X + .085), z1 - .06, z1 + .02, .012)
    rod(p['steel'], (-(EAVE_X - 2.5), EAVE_Y0 - .1, z1 - .07), (EAVE_X - 2.5, EAVE_Y0 - .1, z1 - .07), .07, 10)
    for x in (-22.0, 22.0):                                       # rain chains to stone basins
        z = z1 - .1
        while z > DECK_Z + .45:
            lathe_z_cup(p['steel'], x, EAVE_Y0 - .12, z)
            z -= .26
        lathe_z_cup(p['dark'], x, EAVE_Y0 - .12, DECK_Z + .02, r=.32, h=.16)
    # downlights in the ceiling between the rafters
    for y in (-1.2, -4.6):
        for k in range(-6, 7):
            x = k * 3.6 + .6
            if abs(x) < EAVE_X - 1.5:
                disc(p['cool'], (x, y, zc - .004), (0, 0, 1), .09, 12, (0, 0, -1))
                torus(p['steel'], (x, y, zc - .006), (0, 0, 1), .11, .015, 12, 4)
    # sedum beyond the 2F terrace and planter
    sed = [(x, y) for x, y in rrect_eave(EAVE_X - .35, (EAVE_Y0 + EDGE_Y[0]) / 2 - .1, (EDGE_Y[0] - EAVE_Y0) / 2 - .4)]
    prism_xy(p['sedum'], sed, z1, z1 + .06)
    rng = random.Random(5)
    for i in range(70):                                           # low sedum cushions (tops at about 5.5)
        x, y = rng.uniform(-EAVE_X + 1.2, EAVE_X - 1.2), rng.uniform(EAVE_Y0 + .8, EDGE_Y[0] - .9)
        if abs(x) > EAVE_X - 2.8 and y < EAVE_Y0 + 2.4:
            continue
        blob(p['grass' if i % 3 == 0 else 'sedum'], T((x, y, z1 + .06)), (rng.uniform(.5, 1.0), .05, rng.uniform(.4, .8)),
             sub=1, seed=i * .7, noise=.2, flat=.2)


def eave_front(hx):
    """Front edge of the eave plan: from the wall along the -X end, round the front corners, back along +X."""
    pts = [q for q in rrect_eave(hx, (EAVE_Y0 + HY0) / 2, (HY0 - EAVE_Y0) / 2 + (hx - EAVE_X)) if q[1] < 0]
    return [(-hx, HY0 - .25)] + pts + [(hx, HY0 - .25)]


def rrect_eave(hx, cy, hy, r=2.5):
    """Plan of the eave / deck: rounded front corners (radius r), square back corners against the building."""
    pts = rrect_pts(0.0, cy, hx, hy, (0.0, 0.0, r, r), 5)
    return pts


def path_band(acc, pts, z0, z1, w):
    """Vertical band of width w along an open plan polyline (x, y)."""
    if len(pts) < 2:
        return
    prof = [(-w / 2, z0), (w / 2, z0), (w / 2, z1), (-w / 2, z1)]
    rings = []
    for i, (x, y) in enumerate(pts):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        t = unit((b[0] - a[0], b[1] - a[1], 0.0))
        nx, ny = -t[1], t[0]
        rings.append([(x + nx * s, y + ny * s, z) for s, z in prof])
    loft(acc, rings)


def lathe_z_cup(acc, x, y, z, r=.07, h=.14, n=8):
    from geo_helpers import lathe_z
    lathe_z(acc, x, y, [(r * .45, z - h), (r, z - h * .2), (r, z), (r * .8, z), (r * .3, z - h * .8)], n)


def engawa(p, rng):
    """Wooden engawa X -26 ... 26, Y -9.2 ... 2.0, top 0.15: substructure, planks along X (0.3 m, staggered joints,
    two tones), front chamfer down to the road, railing in the car colour with a 3.6 m gap before every socket."""
    y0 = DECK_Y0 + CHAMFER
    bbox(p['dark'], (0, (y0 + HY0) / 2, .05), (2 * DECK_X, HY0 - y0, .1))
    # chamfer: a wedge along the front
    loft(p['deck'], [[(x, DECK_Y0, 0.0), (x, y0, 0.0), (x, y0, DECK_Z), (x, DECK_Y0, ROAD_Z)] for x in (-DECK_X, DECK_X)])
    w = .3
    rows = int((HY0 - y0) / w)
    for r in range(rows):
        yc = y0 + (r + .5) * (HY0 - y0) / rows
        x = -DECK_X + rng.uniform(0, 3.5) - 3.5 * (r % 2 == 0)
        x = max(x, -DECK_X)
        xs = [-DECK_X]
        while True:
            x += rng.uniform(3.8, 6.2)
            if x >= DECK_X - .5:
                break
            xs.append(x)
        xs.append(DECK_X)
        for a, b in zip(xs[:-1], xs[1:]):
            mat = 'deck' if rng.random() < .65 else 'deck_b'
            bbox(p[mat], ((a + b) / 2, yc, DECK_Z - .025), (b - a - .012, (HY0 - y0) / rows - .012, .05))
    # railing: front with gaps, both ends back to the building
    col = 'car_body'
    gaps = [(x - GAP / 2, x + GAP / 2) for x in SOCK_X]
    runs, x = [], -DECK_X + .15
    for g0, g1 in gaps:
        runs.append((x, g0))
        x = g1
    runs.append((x, DECK_X - .15))
    zt = DECK_Z + RAIL_H
    for a, b in runs:
        rod(p[col], (a, RAIL_Y, zt), (b, RAIL_Y, zt), .03, 8)
        rod(p[col], (a, RAIL_Y, DECK_Z + .45), (b, RAIL_Y, DECK_Z + .45), .015, 6)
        n = max(1, int(round((b - a) / 1.8)))
        for i in range(n + 1):
            xx = a + (b - a) * i / n
            rod(p[col], (xx, RAIL_Y, deck_top(RAIL_Y)), (xx, RAIL_Y, zt), .025, 6)
    for sx in (-1, 1):
        xx = sx * (DECK_X - .15)
        rod(p[col], (xx, RAIL_Y, zt), (xx, HY0 - .3, zt), .03, 8)
        rod(p[col], (xx, RAIL_Y, DECK_Z + .45), (xx, HY0 - .3, DECK_Z + .45), .015, 6)
        n = int((HY0 - .3 - RAIL_Y) / 1.8)
        for i in range(1, n + 1):
            yy = RAIL_Y + (HY0 - .3 - RAIL_Y) * i / n
            rod(p[col], (xx, yy, DECK_Z), (xx, yy, zt), .025, 6)


def deck_top(y):
    if y >= DECK_Y0 + CHAMFER:
        return DECK_Z
    if y <= DECK_Y0:
        return ROAD_Z
    return ROAD_Z + (DECK_Z - ROAD_Z) * (y - DECK_Y0) / CHAMFER


def house(p, rng):
    """Upper three floors stepping back, terraces with planters and slim white railings, slab edges, roof with
    a thin metal edge, core and store."""
    tops = FLOORS + (ROOF_Z + SLAB + .05,)
    for k, z0 in enumerate(FLOORS):
        wy, ey = WALL_Y[k], EDGE_Y[k]
        z1 = (FLOORS[k + 1] if k < 2 else ROOF_Z) - SLAB      # ceiling under the next slab
        z1 = FLOORS[k + 1] - SLAB if k < 2 else ROOF_Z
        if k > 0:                                            # slab with a rounded edge (2F stands on the eave)
            slab_edge(p, ey, z0)
        bbox(p['deck'], (0, (ey + wy) / 2, z0 + .02), (2 * HX - .4, wy - ey - .05, .04))
        facade(p, rng, k, wy, z0, z1)
        terrace(p, rng, k, ey, z0)
    # roof slab over 4F, overhanging its terrace, metal edge, grass
    zr = ROOF_Z
    pl = rrect_pts(0.0, (HY0 + HY1) / 2, HX + .3, (HY1 - HY0) / 2, (0.0, 0.0, 1.5, 1.5), 4)
    prism_xy(p['white'], pl, zr, zr + .35)
    edge = [q for q in rrect_pts(0.0, (HY0 + HY1) / 2, HX + .33, (HY1 - HY0) / 2 + .03, (0.0, 0.0, 1.53, 1.53), 4)
            if q[1] < 0]
    edge = [(-(HX + .33), HY1 - .3)] + edge + [(HX + .33, HY1 - .3)]
    path_band(p['steel'], edge, zr - .05, zr + .45, .06)
    bbox(p['white'], (0, (HY0 + HY1) / 2, (WALL1_Z1 + FLOORS[0]) / 2), (2 * HX, HY1 - HY0, FLOORS[0] - WALL1_Z1))
    prism_xy(p['grass'], rrect_pts(0.0, (HY0 + HY1) / 2, HX - .1, (HY1 - HY0) / 2 - .4, (1.2,) * 4, 3), zr + .35, zr + .42)
    # back and end walls of the upper floors
    bbox(p['white'], (0, HY1 - .15, (WALL1_Z1 + ROOF_Z) / 2), (2 * HX, .3, ROOF_Z - WALL1_Z1))
    for k, z0 in enumerate(FLOORS):
        z1 = FLOORS[k + 1] - SLAB if k < 2 else ROOF_Z
        for i in range(12):
            x = -HX + 2.0 + i * 3.8
            if x > CORE_X - 1:
                continue
            bbox(p['dark'], (x, HY1 + .005, z0 + 1.6), (1.4, .02, 1.8))
        for sx in (-1, 1):
            bbox(p['white'], (sx * (HX - .15), (WALL_Y[k] + HY1) / 2, (z0 + z1) / 2), (.3, HY1 - WALL_Y[k], z1 - z0))
            for y in (WALL_Y[k] + 2.5, WALL_Y[k] + 6.5):
                bbox(p['dark'], (sx * (HX + .005), y, z0 + 1.6), (.02, 1.6, 1.8))
    # stair-lift core above the entrance: white tower with a tall glass slot, machine room to 16.4
    cx = (HX + CORE_X) / 2
    for k, z0 in enumerate(FLOORS):
        z1 = FLOORS[k + 1] - SLAB if k < 2 else ROOF_Z
        wy = WALL_Y[k]
        bbox(p['white'], (cx, wy + .15, (z0 + z1) / 2), (HX - CORE_X, .3, z1 - z0))
        quad(p['glass'], [(cx - .9, wy - .01, z0 + .2), (cx + .9, wy - .01, z0 + .2), (cx + .9, wy - .01, z1 - .2),
                          (cx - .9, wy - .01, z1 - .2)], (0, -1, 0))
        for x in (cx - .9, cx, cx + .9):
            bbox(p['wood'], (x, wy - .03, (z0 + z1) / 2), (.06, .06, z1 - z0 - .4))
        bbox(p['interior'], (cx, wy + .6, (z0 + z1) / 2), (1.8, .1, z1 - z0))
    bbox(p['white'], (cx + 1.0, 9.0, (zr + 16.4) / 2), (3.6, 5.0, 16.4 - zr))


def slab_edge(p, ey, z0):
    """White slab z0 - 0.3 ... z0 from the terrace edge back into the building, front edge rounded, rounded corners."""
    hy = (HY1 - ey) / 2
    pl = rrect_pts(0.0, ey + hy, HX + .3, hy, (0.0, 0.0, 1.2, 1.2), 4)
    prism_xy(p['white'], pl, z0 - SLAB, z0 - .1)
    pl2 = rrect_pts(0.0, ey + hy + .04, HX + .26, hy - .04, (0.0, 0.0, 1.16, 1.16), 4)
    prism_xy(p['white'], pl2, z0 - .1, z0)


def facade(p, rng, k, wy, z0, z1):
    """Six homes a floor (7.0 m): white piers, a wooden-framed glass wall with white curtains, a white wall piece;
    every other home mirrored. A shallow room behind the glass."""
    zh = z1 - z0
    for u in range(6):
        xa = -HX + u * UNIT_W
        flip = (u + k) % 2
        glass_w, wall_w, pier = 5.0, 1.6, .2
        if flip:
            gx0 = xa + pier + wall_w
        else:
            gx0 = xa + pier
        gx1 = gx0 + glass_w
        wx0 = xa + pier if flip else gx1
        wx1 = wx0 + wall_w
        bbox(p['white'], (xa + pier / 2, wy + .15, z0 + zh / 2), (pier, .34, zh))
        bbox(p['white'], (xa + UNIT_W - pier / 2, wy + .15, z0 + zh / 2), (pier, .34, zh))
        bbox(p['white'], ((wx0 + wx1) / 2, wy + .15, z0 + zh / 2), (wall_w, .3, zh))
        bbox(p['white'], ((gx0 + gx1) / 2, wy + .15, z1 - .15), (glass_w, .3, .3))
        gz0, gz1 = z0 + .02, z1 - .3
        quad(p['glass'], [(gx0, wy + .1, gz0), (gx1, wy + .1, gz0), (gx1, wy + .1, gz1), (gx0, wy + .1, gz1)], (0, -1, 0))
        panes = 4
        for i in range(panes + 1):
            x = gx0 + (gx1 - gx0) * i / panes
            bbox(p['wood'], (x, wy + .1, (gz0 + gz1) / 2), (.07, .08, gz1 - gz0))
        for z in (gz0 + .03, gz1 - .03):
            bbox(p['wood'], ((gx0 + gx1) / 2, wy + .1, z), (gx1 - gx0, .08, .06))
        # curtains: pleated white panels pulled to the sides of some panes
        for i in range(panes):
            pa, pb = gx0 + (gx1 - gx0) * i / panes, gx0 + (gx1 - gx0) * (i + 1) / panes
            cover = rng.choice((.25, .35, .5, .7, .3, .0))
            if cover == 0:
                continue
            side = rng.random() < .5
            ca, cb = (pa + .05, pa + (pb - pa) * cover) if side else (pb - (pb - pa) * cover, pb - .05)
            pleats(p['curtain'], ca, cb, wy + .3, gz0 + .05, gz1 - .05)
        # room behind
        bbox(p['interior'], ((gx0 + gx1) / 2, wy + 3.2, z0 + zh / 2), (glass_w, .1, zh))
        bbox(p['interior'], ((gx0 + gx1) / 2, wy + 1.7, z1 - .02), (glass_w, 3.0, .04))
        bbox(p['deck_b'], ((gx0 + gx1) / 2, wy + 1.7, z0 + .01), (glass_w, 3.0, .02))
        bbox(p['white'], (gx0 - .02, wy + 1.7, z0 + zh / 2), (.04, 3.0, zh))
        bbox(p['white'], (gx1 + .02, wy + 1.7, z0 + zh / 2), (.04, 3.0, zh))


def pleats(acc, x0, x1, y, z0, z1):
    n = max(2, int((x1 - x0) / .09))
    rings = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        d = .035 if i % 2 else -.035
        rings.append([(x, y + d, z0), (x, y + d, z1)])
    verts, faces = [], []
    for i, r in enumerate(rings):
        verts += r
        if i:
            a = 2 * (i - 1)
            faces.append((a, a + 2, a + 3, a + 1))
    from geo_helpers import bsurface
    bsurface(acc, verts, faces, lambda c: (0, -1, 0))


def terrace(p, rng, k, ey, z0):
    """Slim white railing on the terrace edge (posts every 1.4 m, top rail, two wires) and white planters inside it,
    planted in the green group."""
    zt = z0 + 1.1
    yr = ey + .08
    rod(p['white'], (-HX - .1, yr, zt), (HX + .1, yr, zt), .025, 6)
    for z in (z0 + .45, z0 + .78):
        rod(p['white'], (-HX - .1, yr, z), (HX + .1, yr, z), .008, 4)
    n = int(2 * HX / 1.4)
    for i in range(n + 1):
        x = -HX - .1 + (2 * HX + .2) * i / n
        bbox(p['white'], (x, yr, (z0 + zt) / 2), (.04, .04, zt - z0))
    for sx in (-1, 1):
        x = sx * (HX + .1)
        wy = WALL_Y[k]
        rod(p['white'], (x, yr, zt), (x, wy, zt), .025, 6)
        bbox(p['white'], (x, (yr + wy) / 2, (z0 + zt) / 2), (.04, .04, zt - z0))
    for u in range(6):
        xa = -HX + u * UNIT_W
        if (u + k) % 3 == 1:
            continue
        x0, x1 = xa + .6, xa + UNIT_W - .6
        bbox(p['white'], ((x0 + x1) / 2, ey + .45, z0 + .25), (x1 - x0, .5, .5))
        bbox(p['dark'], ((x0 + x1) / 2, ey + .45, z0 + .49), (x1 - x0 - .08, .42, .02))
    # 2F: planter along the sedum edge is the same railing line; nothing else


def greenery(p, rng):
    """Planting: full planters along every terrace (leaf clumps, trailing strands over the slab edge), small trees on
    the terraces, low shrubs on the roof (tops under 16.5)."""
    kit = {r: p['kit_' + r] for r in M.ROLES}
    ctx = M.Ctx(kit, rng)
    for k, z0 in enumerate(FLOORS):
        ey = EDGE_Y[k]
        for u in range(6):
            xa = -HX + u * UNIT_W
            x0, x1 = xa + .45, xa + UNIT_W - .45
            n = int((x1 - x0) / .5)
            for j in range(n + 1):
                x = x0 + .2 + (x1 - x0 - .4) * j / n + rng.uniform(-.12, .12)
                bush(p, (x, ey + .42 + rng.uniform(-.12, .1), z0 + .5), rng.uniform(.55, .85), rng.random() * 9,
                     rng.random() < .55)
                if rng.random() < .5:
                    M.leaf_strand(ctx, T((x + rng.uniform(-.2, .2), ey + .08, z0 + .5)), rng.uniform(.5, 1.2),
                                  (0, 0, 1), role='green', size=.34, step=.17)
            if (u + k) % 2 == 0 or u == 5:
                for dx in ((-1.6, 1.4) if k == 0 else (rng.uniform(-1.2, 1.2),)):
                    M.leafy_tree(ctx, T((xa + UNIT_W / 2 + dx, ey + .55, z0 + .5)), h=2.3 if k == 0 else 2.2,
                                 crown=1.0, n=64, size=.34)
    for i in range(34):
        x = -HX + 1.2 + i * (2 * HX - 2.4) / 33 + rng.uniform(-.3, .3)
        y = HY0 + .6 + rng.uniform(0, 1.2) if i % 2 else rng.uniform(HY0 + 2.5, HY1 - 1.0)
        if x > CORE_X - .5:
            continue
        bush(p, (x, y, ROOF_Z + .42), rng.uniform(.15, .2), rng.random() * 9, i % 2)


# ---------------------------------------------------------------- rooms in the cars (car local)

def cushion(p, x, y, mat='cushion'):
    prism_xy(p[mat], [(x + q[0], y + q[1]) for q in rrect(.25, .25, .07, 2)], FLOOR_Z, FLOOR_Z + .09)


def low_table(p, x, y, w=.8, d=1.2, h=.35, top='wood'):
    zt = FLOOR_Z + h
    prism_xy(p[top], [(x + q[0], y + q[1]) for q in rrect(w / 2, d / 2, .05, 2)], zt - .04, zt)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bbox(p['wood'], (x + sx * (w / 2 - .07), y + sy * (d / 2 - .07), (FLOOR_Z + zt - .04) / 2), (.06, .06, h - .04))
    return zt


def room_parts(kind):
    p = defaultdict(Acc)
    tx, ty = 0.0, -.75
    if kind in ('tea', 'books', 'shogi'):
        zt = low_table(p, tx, ty)
        seats = [(-.72, ty - .32), (-.72, ty + .32), (.72, ty - .32), (.72, ty + .32), (0, ty - .95), (0, ty + .95)]
        for i, (x, y) in enumerate(seats):
            cushion(p, x, y, 'cushion' if (i + (kind == 'books')) % 2 == 0 else 'cushion_b')
        if kind == 'tea':
            bbox(p['wood_dark'], (tx, ty, zt + .01), (.32, .45, .02))
            from geo_helpers import lathe_z
            lathe_z(p['white'], tx, ty - .1, [(.0, zt + .02), (.07, zt + .03), (.08, zt + .09), (.05, zt + .14),
                                             (.0, zt + .15)], 10)
            for dx, dy in ((-.24, -.3), (.24, -.3), (-.24, .3), (.24, .3), (0, .45)):
                cyl(p['white'], (tx + dx, ty + dy), .035, zt, zt + .06, 8)
            cyl(p['wood'], (tx + .06, ty + .12), .04, zt + .02, zt + .12, 8)        # small vase
            blob(p['kit_leaf_l'], T((tx + .06, ty + .12, zt + .2)), (.09, .1, .09), sub=1, seed=3.0)
        elif kind == 'books':
            for i, (dx, dy, m) in enumerate(((-.15, -.2, 'book_r'), (.18, .25, 'book_b'))):
                book(p, tx + dx, ty + dy, zt, m, .3 * (i - .5))
            for dx, dy, m, a in ((-.4, ty - 1.25, 'book_y', .4), (.45, ty + 1.35, 'book_r', -.3)):
                book(p, dx, dy, FLOOR_Z, m, a)
            x = inner_halfwidth(-.2, FLOOR_Z) - .16                  # low bookshelf along the right wall
            bbox(p['wood'], (x, -.2, FLOOR_Z + .3), (.28, 1.0, .6))
            for j in range(7):
                bbox(p[('book_r', 'book_b', 'book_y')[j % 3]], (x - .02, -.62 + j * .14, FLOOR_Z + .36),
                     (.22, .1, .36 - .03 * (j % 3)))
        else:
            bbox(p['wood_dark'], (tx, ty, zt + .05), (.36, .4, .1))                  # shogi board on the table
            for i in range(10):
                bbox(p['dark'], (tx - .16 + .32 * i / 9, ty, zt + .101), (.004, .38, .002))
                bbox(p['dark'], (tx, ty - .18 + .36 * i / 9, zt + .101), (.34, .004, .002))
            for i in range(14):
                sx = tx - .14 + .035 * (i % 9)
                sy = ty + (-.15 if i < 9 else .15) + (.035 if i % 2 else 0)
                bbox(p['eave_wood'], (sx, sy, zt + .112), (.022, .026, .014))
    else:   # bench mode: two facing benches along the sides (drive), a folded low table between (room)
        for sx in (-1, 1):
            x = sx * (inner_halfwidth(-.7, FLOOR_Z) - .26)
            bbox(p['wood'], (x, -.7, FLOOR_Z + .2), (.48, 2.6, .4))
            prism_xy(p['cushion_b' if sx > 0 else 'cushion'], [(x + q[0], -.7 + q[1]) for q in rrect(.22, 1.26, .06, 2)],
                     FLOOR_Z + .4, FLOOR_Z + .48)
        low_table(p, 0, -.7, .5, .9, .3)
    return p


def book(p, x, y, z, mat, a):
    c, s = math.cos(a), math.sin(a)
    for side in (-1, 1):
        cx, cy = x + side * .09 * c, y + side * .09 * s
        box3(p[mat], (cx, cy, z + .012 + .006 * (side > 0)), (.09 * c, .09 * s, 0), (-.12 * s, .12 * c, 0), (0, 0, .006))
        box3(p['white'], (cx, cy, z + .02 + .006 * (side > 0)), (.085 * c, .085 * s, 0), (-.115 * s, .115 * c, 0), (0, 0, .003))


ROOMS = {'car_in': 'bench', 'car_2': 'tea', 'car_3': 'books', 'car_4': 'shogi', 'car_out': 'bench'}
CAR_SOCKET = {'car_in': 0, 'car_2': 1, 'car_3': 2, 'car_4': 3, 'car_out': 4}


# ---------------------------------------------------------------- routes and timeline (design section 5)

class Route:
    """Reference point (rear axle) path: lines and arcs; heading of motion along it. front_first: the car's front
    leads (departing), else the tail leads (backing into a socket)."""

    def __init__(self, start, segs, front_first):
        self.p0, self.segs, self.front_first = start, segs, front_first
        self.parts, p, L = [], start, 0.0
        for s in segs:
            if s[0] == 'line':
                q = s[1]
                d = math.dist(p, q)
                self.parts.append(('line', p, q, L, d))
                p, L = q, L + d
            else:
                _, c, r, a0, a1 = s
                d = abs(a1 - a0) * r
                self.parts.append(('arc', c, r, a0, a1, L, d))
                p, L = (c[0] + r * math.cos(a1), c[1] + r * math.sin(a1)), L + d
        self.length = L

    def at(self, s):
        s = max(0.0, min(s, self.length))
        for part in self.parts:
            if part[0] == 'line':
                _, a, b, L0, d = part
                if s <= L0 + d + 1e-9:
                    u = (s - L0) / d if d else 0
                    m = ((b[0] - a[0]) / d, (b[1] - a[1]) / d)
                    return (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u), m
            else:
                _, c, r, a0, a1, L0, d = part
                if s <= L0 + d + 1e-9:
                    th = a0 + (a1 - a0) * (s - L0) / d
                    sg = 1 if a1 > a0 else -1
                    return (c[0] + r * math.cos(th), c[1] + r * math.sin(th)), (-sg * math.sin(th), sg * math.cos(th))
        raise ValueError(s)

    def pose(self, s):
        """Car origin (x, y), heading angle (rotation about Z, 0 = front to -Y)."""
        q, m = self.at(s)
        f = m if self.front_first else (-m[0], -m[1])
        yaw = math.atan2(f[0], -f[1])
        return (q[0] + REF * f[0], q[1] + REF * f[1]), yaw


OUT_ROUTE = Route((SOCK_X[4], PARK_Y + REF), [('line', (SOCK_X[4], -7.5)),
                                              ('arc', (SOCK_X[4] + 5.0, -7.5), 5.0, math.pi, 1.5 * math.pi),
                                              ('line', (40.0, -12.5))], True)
IN_ROUTE = Route((40.0 - REF, -14.0), [('line', (SOCK_X[0] + 5.0, -14.0)),
                                       ('arc', (SOCK_X[0] + 5.0, -9.0), 5.0, 1.5 * math.pi, math.pi),
                                       ('line', (SOCK_X[0], PARK_Y + REF))], False)
OUT_S1 = 8.9                                          # end of the straight run out (rear axle at Y -7.5)
IN_S1 = IN_ROUTE.parts[0][4]                          # start of the turn in


def surface_z(x, y):
    if abs(x) <= DECK_X and DECK_Y0 <= y <= HY0:
        return deck_top(y)
    return ROAD_Z


def car_z(origin, yaw):
    """Height of the car origin: the highest point any of the four tyres must clear, the tyre round taken along the
    car and its width across (so a tyre rolling onto the chamfer rises before it reaches it; pitch and roll ignored)."""
    f = (math.sin(yaw), -math.cos(yaw))
    l = (-f[1], f[0])
    best = ROAD_Z
    for s in (-1, 1):
        for q in (-1, 1):
            for k in range(13):
                d = WHEEL_R * (k / 6 - 1)
                drop = WHEEL_R - math.sqrt(max(0.0, WHEEL_R ** 2 - d * d))
                for w in (-.1, .1):
                    x = origin[0] + (s * WHEEL_Y + d) * f[0] + (q * WHEEL_X + w) * l[0]
                    y = origin[1] + (s * WHEEL_Y + d) * f[1] + (q * WHEEL_X + w) * l[1]
                    best = max(best, surface_z(x, y) - drop)
    return best


def hermite(t, keys):
    """Monotone travel s(t) through keyframes (t, s, v)."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, s0, v0), (t1, s1, v1) in zip(keys[:-1], keys[1:]):
        if t <= t1:
            h = t1 - t0
            u = (t - t0) / h
            return ((2 * u ** 3 - 3 * u ** 2 + 1) * s0 + (u ** 3 - 2 * u ** 2 + u) * h * v0 +
                    (-2 * u ** 3 + 3 * u ** 2) * s1 + (u ** 3 - u ** 2) * h * v1)
    return keys[-1][1]


ROOF_OPEN = 24.5        # degrees; roof_open_limit() at build time gives the largest angle with 0.5 m under the eave
FLAP_OPEN = 91.75       # degrees; flap_open_angle() at build time must agree (lowest flap point 5 mm over the deck)
OUT_KEYS = [(4.5, 0.0, 0.0), (6.0, OUT_S1, 7.0), (10.0, OUT_S1 + 5.0 * math.pi / 2 + 12.0, 6.0)]
IN_KEYS = [(2.0, 0.0, 0.0), (5.5, IN_S1, 13.0), (6.5, IN_ROUTE.length - .8, 1.6), (7.0, IN_ROUTE.length, 0.0)]
T_END = 13.0


def parked(name):
    return (SOCK_X[CAR_SOCKET[name]], PARK_Y), 0.0


def state_at(t):
    st = {'t': t}
    # departing car (socket 5)
    if t < 4.5:
        (x, y), yaw = parked('car_out')
    else:
        (x, y), yaw = OUT_ROUTE.pose(hermite(t, OUT_KEYS))
    st['car_out'] = (x, y, car_z((x, y), yaw), yaw, ROOF_OPEN * (1 - seg(t, 3.0, 4.0)), FLAP_OPEN * (1 - seg(t, 4.0, 4.5)))
    # returning car (socket 1)
    (x, y), yaw = IN_ROUTE.pose(hermite(t, IN_KEYS))
    st['car_in'] = (x, y, car_z((x, y), yaw), yaw, ROOF_OPEN * seg(t, 7.5, 9.0), FLAP_OPEN * seg(t, 7.0, 7.5))
    st['lights'] = [t >= 7.0, True, True, True, t < 4.5]
    st['show_out'] = True
    return st


def glb_state():
    (x, y), yaw = parked('car_out')
    y -= OUT_DIST
    (xi, yi), _ = parked('car_in')
    return {'t': None, 'car_out': (x, y, DECK_Z, 0.0, 0.0, 0.0),
            'car_in': (xi, yi, DECK_Z, 0.0, ROOF_OPEN / 2, FLAP_OPEN),
            'lights': [True, True, True, True, False], 'show_out': True}


def normal_state():
    st = glb_state()
    st['car_in'] = st['car_in'][:4] + (ROOF_OPEN, FLAP_OPEN)
    st['show_out'] = False
    return st


def make_states():
    return {'start': state_at(3.0), 'leave': state_at(5.6), 'moment': glb_state(), 'normal': normal_state(),
            'glb': glb_state()}


STATES = {}


def apply(bpy, st):
    O = bpy.data.objects
    for name in ('car_out', 'car_in'):
        x, y, z, yaw, roof, flap = st[name]
        ob = O['q03b_' + name]
        ob.location = (x, y, z)
        ob.rotation_euler = (0, 0, yaw)
        O[f'q03b_{name}_roof'].rotation_euler = (-math.radians(roof), 0, 0)
        O[f'q03b_{name}_flap'].rotation_euler = (math.radians(flap), 0, 0)
    for i, on in enumerate(st['lights']):
        O[f'q03b_socket_light_{i + 1}'].data.materials[0] = bpy.data.materials['q03b_sock_on' if on else 'q03b_sock_off']
    for n in ('q03b_car_out', 'q03b_car_out_roof', 'q03b_car_out_flap', 'q03b_car_out_room'):
        O[n].hide_render = not st.get('show_out', True)


# ---------------------------------------------------------------- open angles from the meshes

def flap_open_angle(verts):
    """Largest flap angle (0.05 deg steps) at which its lowest point stays 5 mm above the engawa."""
    hinge_z = DECK_Z + .40
    best = 0.0
    a = 60.0
    while a < 160.0:
        r = math.radians(a)
        c, s = math.cos(r), math.sin(r)
        low = min(hinge_z + v[1] * s + v[2] * c for v in verts)
        if low < DECK_Z + .005:
            break
        best = a
        a += .05
    return best


def roof_open_limit(verts, clear=.5):
    """Largest roof angle (0.1 deg steps, up to 35) keeping `clear` under the eave."""
    hz = DECK_Z + ROOF_HZ
    best = 0.0
    a = 0.0
    while a <= 35.0 + 1e-9:
        r = -math.radians(a)
        c, s = math.cos(r), math.sin(r)
        top = max(hz + v[1] * s + v[2] * c for v in verts)
        if top > WALL1_Z1 - clear:
            break
        best = a
        a += .1
    return best


# ---------------------------------------------------------------- assembly

STATIC = {'q03b_ground': ground, 'q03b_eave': eave}


def make_objects(bpy, root):
    from geo_helpers import finish_mesh, material
    import bmesh
    global STATES
    mats = {}

    def mat(role):
        if role not in mats:
            if role.startswith('kit_'):
                rgba, emit, strength = M.ROLES[role[4:]][0], None, 0
            else:
                rgba, emit, strength = Q03B_ROLES[role]
            m = material('q03b_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
            bsdf = next(nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED')
            bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
            if role in SPECULAR:
                bsdf.inputs['Specular IOR Level'].default_value = SPECULAR[role]
            if role in DOUBLE or role.startswith('kit_'):
                m.use_backface_culling = False
            mats[role] = m
        return mats[role]

    tris, per = 0, {}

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

    def obj(name, me, parent, location=(0, 0, 0), rot=(0, 0, 0)):
        nonlocal tris
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = parent
        ob.location = location
        ob.rotation_euler = rot
        if me is not None:
            n = sum(len(pl.vertices) - 2 for pl in me.polygons)
            per[name] = n
            tris += n
        return ob

    rng = random.Random(2127)
    for name, fn in STATIC.items():
        parts = defaultdict(Acc)
        fn(parts)
        obj(name, mesh(name, parts), root)
    parts = defaultdict(Acc)
    house(parts, rng)
    obj('q03b_house', mesh('q03b_house', parts), root)
    parts = defaultdict(Acc)
    engawa(parts, rng)
    obj('q03b_engawa', mesh('q03b_engawa', parts), root)
    parts = defaultdict(Acc)
    greenery(parts, rng)
    obj('q03b_green', mesh('q03b_green', parts), root)
    # sockets: one shared mesh, lights their own nodes
    sock = mesh('q03b_socket', socket_parts())
    light = mesh('q03b_socket_light', light_parts())
    unique = {'q03b_socket': sum(len(pl.vertices) - 2 for pl in sock.polygons)}
    for i, x in enumerate(SOCK_X):
        so = obj(f'q03b_socket_{i + 1}', sock, root, (x, HY0, SOCK_Z))
        lm = light if i == 0 else light.copy()
        lo = obj(f'q03b_socket_light_{i + 1}', lm, so)
    mat('sock_off')
    # cars: shared body, roof, flap; own rooms
    roof_p, flap_p = roof_parts(), flap_parts()
    fit = flap_open_angle([v for a in flap_p.values() for v in a.v])
    lim = roof_open_limit([v for a in roof_p.values() for v in a.v])
    assert abs(fit - FLAP_OPEN) < .06 and ROOF_OPEN <= lim, (fit, lim)
    body, roof, flap = mesh('q03b_car_body', body_parts()), mesh('q03b_car_roof', roof_p), mesh('q03b_car_flap', flap_p)
    for k, me in (('q03b_car_body', body), ('q03b_car_roof', roof), ('q03b_car_flap', flap)):
        unique[k] = sum(len(pl.vertices) - 2 for pl in me.polygons)
    for name in ('car_in', 'car_2', 'car_3', 'car_4', 'car_out'):
        (x, y), yaw = parked(name)
        car = obj('q03b_' + name, body, root, (x, y, DECK_Z), (0, 0, yaw))
        obj(f'q03b_{name}_roof', roof, car, (0, Y_ROOF, ROOF_HZ), (-math.radians(ROOF_OPEN), 0, 0))
        obj(f'q03b_{name}_flap', flap, car, (0, Y_H, .40), (math.radians(FLAP_OPEN), 0, 0))
        obj(f'q03b_{name}_room', mesh(f'q03b_{name}_room', room_parts(ROOMS[name])), car)
    STATES.update(make_states())
    apply(bpy, STATES['glb'])
    shared = sum(n for k, n in per.items() if k.startswith('q03b_car_') and not k.endswith('_room')) + \
        sum(n for k, n in per.items() if k.startswith('q03b_socket_') and 'light' not in k)
    file_tris = tris - shared + sum(unique.values())
    return {'expanded': tris, 'file': file_tris, 'unique': unique, 'flap_open': round(fit, 2),
            'roof_open_limit': round(lim, 1), 'roof_open': ROOF_OPEN}, per


def summary(per):
    return dict(sorted(per.items(), key=lambda kv: -kv[1])[:14])


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new(ROOT, None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    blend = os.path.join(HERE, NAME + '.blend')
    glb = os.path.join(HERE, NAME + '.glb')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [root, *root.children_recursive]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_materials='EXPORT', export_animations=False,
                              export_cameras=False, export_lights=False, export_extras=False)
    print('@@BUILD@@', {'tris': tris['expanded'], 'file_tris': tris['file'], 'glb_bytes': os.path.getsize(glb),
                        'flap_open': tris['flap_open'], 'roof_open_limit': tris['roof_open_limit'],
                        'roof_open': tris['roof_open'], 'top': summary(per), 'unique': tris['unique']})


if __name__ == '__main__':
    main()
