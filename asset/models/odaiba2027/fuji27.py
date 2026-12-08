"""Fuji TV headquarters as it stands in 2027, built over the 2127 civic frame (src/civicCore.ts, CIVIC k 1.35) so the
two eras share the hero pivot, the sphere and the HAL223 window.

Everything is laid out in civicCore local metres (three.js axes: x east, y up, z south; before the 1.35 scale) and
converted with city_lib.civic(). The frame's positions follow civicCore: corner piers at x -68 / 64, z -12 / 70, the
west wing x -67 .. -45, the east wing x 21 .. 59, the sphere centre (-18, 100, 23) r 28, transfer level y 62 / 130.
Today's look (estimates from photos, no logos): two glazed towers on a podium, the aluminium grid frame, three-storey
sky corridors across the void, the titanium-clad sphere, the outdoor escalator up to the 7th-floor terrace.
Floor pitch 4.95 local (22F at y 103.95, so the HAL223 window centre y 105.93 is 2 m above its floor; roof 123.75 =
167 m world, the spec's total height).
"""
import math

import z27_geom as G
import z27_kit as K
from city_lib import civic, HAL223
from city_mats import fj_cell_uv

FP = 4.95                         # floor pitch, local metres
ROOF = 25 * FP                    # 123.75
PODIUM_TOP = 21.0
WEST = (-66.111, -45.0)           # west tower x (west face on the HAL223 glass, world X -51.0)
EAST = (21.0, 64.0)               # east tower x (the corner piers at x 64 stand half proud)
DEPTH = (-21.0, 79.0)             # tower z (bay face north at -21)
PIERS = [(x, z) for x in (-68.0, 64.0) for z in (-12.0, 70.0)]
SPHERE_C, SPHERE_R = (-18.0, 100.0, 23.0), 28.0      # the 2127 civic sphere (civicCore); the 7F garden ring keeps it
# round 10, the 2027 ball (owner: size, height and front-back from the real building). Real: 32 m across, its observation
# floor at about 100 m (25F; FCG / tourism pages), set at the bay-side edge between the two towers (GSI orthophoto: the
# ball's north-west side on the bay face line, about 0.27 of the building depth in). Local metres here are the real
# building's (roof 123.75 ~ the real 123 m), so r 16 local = 21.6 m world = the 1.35 x model of a 32 m ball; centre height
# kept at local 100; moved from the depth middle (z 23) to z 4, 25 m in from the bay face (z -21). The 2127 sphere is
# unchanged (SPHERE_C / SPHERE_R): the HAL223 window, the hero pivot and the frame stay where 2127 has them.
SPHERE27_C, SPHERE27_R = (-18.0, 100.0, 4.0), 16.0
# round 11, orientation: the civic frame stands square to world X, but the real building's long side runs with the street
# grid. Measured on the GSI orthophoto + OSM (2026-12-06): road 台場青海線 between its two junctions (OSM 987049868)
# 33.36 deg, FCGビル long edge (OSM 287770734, 179 m) 33.43 deg, so real long side vs road 0.07 deg; model long side 0 deg,
# model road 33.29 deg (AQUA CiTY 33.5 / real 33.6: the street block is right, only Fuji is off). The 2027 building is
# turned as a whole by TURN_DEG about the HAL223 window centre, so the fly-in target point stays where 2127 has it; turned,
# its bay face lands on the real one (v 54 against the real 55 m from the window, square to the road). The 2127 frame
# (civic(), SPHERE_C, the REF facade) is not turned.
# Round 12 (rex 2026-12-08): back to the 2127 frame's direction (TURN_DEG 0, long side along X, HAL223 glass normal
# (-1, 0, 0)): the era switch twisted the whole building 33 deg and the fly-in crossed the glass 33 deg off square. The
# real 33.4 deg offset against the street grid is accepted as an artistic choice. The mechanism stays (turn_xy /
# turn_matrix are the identity at 0).
TURN_DEG = 0.0
TURN_PIVOT = (HAL223[0], HAL223[1])


def turn_xy(x, y, back=False):
    """World plan point turned with the 2027 building (back=True: the inverse)."""
    a = math.radians(-TURN_DEG if back else TURN_DEG)
    dx, dy = x - TURN_PIVOT[0], y - TURN_PIVOT[1]
    return TURN_PIVOT[0] + dx * math.cos(a) - dy * math.sin(a), TURN_PIVOT[1] + dx * math.sin(a) + dy * math.cos(a)


def turn_matrix():
    from mathutils import Matrix, Vector
    p = Vector((*TURN_PIVOT, 0.0))
    return Matrix.Translation(p) @ Matrix.Rotation(math.radians(TURN_DEG), 4, 'Z') @ Matrix.Translation(-p)


def footprint(x0=-80.0, x1=76.0, z0=-24.0, z1=82.0):
    """The turned world polygon (counter-clockwise) of a civic-local rectangle (default: plinth + 1 m)."""
    a, b = civic(x0, 0, z0), civic(x1, 0, z1)
    return [turn_xy(*p) for p in ((a[0], b[1]), (b[0], b[1]), (b[0], a[1]), (a[0], a[1]))]


HAL_C =(-66.111, 105.926, 16.0)  # local centre of the HAL223 window (= world HAL223)
HAL_W, HAL_H = 9.0 / 1.35, 4.5 / 1.35   # 9.0 x 4.5 m world opening (spec: at least 8 x 4, no mullion)
# round 5, the 7F roof garden between the towers (屋上庭園, under the sphere) and the grand stair (大階段) up to it from 3F.
# Sources (text only, no official plan found): the stair runs 3F -> 7F, about 12 m wide and 100 m long, its head lands
# right under the sphere; the deck from Daiba station meets the building's west side at 3F (visitor accounts, see the
# R5 notes). The model puts the stair on the sphere's axis (local x -18), climbing north from the podium's south face at
# 3F (local y 7.0 = 9.45 m) to the garden at 28.35 m: 7 flights of 17 risers (0.159 m) with 6 landings, the head at
# local z 34 (world Y -84.1), 15 m short of the point under the sphere's centre. Position and direction are estimates.
GS_X = (-22.4, -13.6)             # 8.9 local = 12.0 m wide
GS_Z = (34.0, 79.0)               # head .. foot (podium south face)
GS_Y3 = 7.0                       # 3F level, local
GARDEN = {}                       # report of the last build (grand stair / roof garden levels)
# sky corridors across the void (z0, z1, y0, y1): the bay face keeps its top open so the sphere crown reads from the hero
# round 12 (owner screenshot 07_27_34, from the south over the DiverCity parking roof): the rear top corridor ran from
# y 112 up to the roof, a solid 15.6 m block over the whole ball from the south and the east (only the ball's bottom
# showed). Photos from the bay (Commons 'Fuji Broadcasting Center and Aqua City Odaiba, North view 20190419' / '2018
# FCG Headquarters Building 1'): the top bridge runs just under the ball (its top at the ball's bottom, local 84),
# with sky over it up to the tower roofs. A first try at the equator (96 .. 104) cut the ball in half from the south.
# Depth (rear) kept; the ball stays put (HAL223 is in it): 暫估.
CORRIDORS = [(-21.0, -3.0, 62.0, 71.0), (61.0, 79.0, 41.0, 50.0), (61.0, 79.0, 62.0, 71.0), (61.0, 79.0, 76.0, 84.0)]


def lbox(acc, x0, x1, y0, y1, z0, z1, faces='all'):
    a, b = civic(x0, y0, z0), civic(x1, y1, z1)
    c = tuple((p + q) / 2 for p, q in zip(a, b))
    h = tuple(abs(q - p) / 2 for p, q in zip(a, b))
    # local axes -> world: +x -> +X, +y -> +Z, +z -> -Y (face keys below are world keys)
    G.box(acc, c, (h[0], 0, 0), (0, h[1], 0), (0, 0, h[2]), faces)


def wfaces(local):
    """Local face keys (+x -x +y -y +z -z, three.js axes) -> world box keys."""
    m = {'+x': '+x', '-x': '-x', '+y': '+z', '-y': '-z', '+z': '-y', '-z': '+y'}
    return {m[k] for k in local}


def wall_west(acc, x, z0, z1, y0, y1):
    """Quad facing world -X at local x, spanning local z0..z1 (z0 < z1) and y0..y1."""
    p = lambda z, y: civic(x, y, z)
    acc.quad(p(z0, y0), p(z1, y0), p(z1, y1), p(z0, y1))


# ---------------------------------------------------------------- round 6: facade cells (photo match, R6 notes)
# Each tower face is built cell by cell (one frame bay x one floor, explicit UVs into the fj27_facade_WIN atlas), so
# the windows sit between the modelled mullions and every face takes its own window type from the photos:
#   narrow bay / rear faces   punched single windows, the two middle bays a continuous glass strip (JPX p.19, right)
#   long outer faces          two windows per bay, the dense office grid (JPX p.15)
#   void faces                glass curtain behind the lattice (JPX p.3, Kikukawa aerial)
ROWS = [PODIUM_TOP] + [k * FP for k in range(5, 26)]       # 21 rows: the part floor over the podium, then floors 5..24


def newell(pts):
    n = [0.0, 0.0, 0.0]
    for i in range(len(pts)):
        a, b_ = pts[i], pts[(i + 1) % len(pts)]
        n[0] += (a[1] - b_[1]) * (a[2] + b_[2])
        n[1] += (a[2] - b_[2]) * (a[0] + b_[0])
        n[2] += (a[0] - b_[0]) * (a[1] + b_[1])
    return n


def oface(acc, pts, want, uvs=None):
    """Face with its normal turned towards `want` (world vector)."""
    if sum(p * q for p, q in zip(newell(pts), want)) < 0:
        pts = pts[::-1]
        uvs = uvs[::-1] if uvs else None
    acc.face(pts, uvs)


def cell(acc, P, a0, a1, y0, y1, slot, u=(0.0, 1.0), v=(0.0, 1.0)):
    """Cell quad on a face: P(a, y) -> local point, a left -> right as seen from outside."""
    acc.face([civic(*P(a0, y0)), civic(*P(a1, y0)), civic(*P(a1, y1)), civic(*P(a0, y1))],
             uvs=fj_cell_uv(slot, u[0], u[1], v[0], v[1]))


def tower_faces(x0, x1):
    z0, z1 = DEPTH
    nx = max(4, round((x1 - x0) / 3.5))
    return {'north': (lambda a, y: (x1 - a, y, z0), x1 - x0, nx), 'south': (lambda a, y: (x0 + a, y, z1), x1 - x0, nx),
            'west': (lambda a, y: (x0, y, z0 + a), z1 - z0, 30), 'east': (lambda a, y: (x1, y, z1 - a), z1 - z0, 30)}


def facade_slot(face, outer, i, n, row, seed):
    lit = (i * 7 + row * 3 + seed) % 5 != 0                 # night: one room in five dimmed (day colour identical)
    if row == 0:
        return 'panel'
    if face in ('north', 'south'):
        if i in (n // 2 - 1, n // 2):
            return 'strip'
        return 'punch1' if lit else 'punch1_dim'
    if face == outer:
        return 'punch2' if lit else 'punch2_dim'
    return 'curtain' if lit else 'curtain_dim'


FACADE = {}                       # report: cells per window type


def tower(b, x0, x1, west_hole=False, door=None):
    acc = b.a('FUJI27_towers', 'fuji_cell')
    y0, y1 = PODIUM_TOP, ROOF
    outer = 'west' if west_hole else 'east'
    hz0, hz1 = HAL_C[2] - HAL_W / 2, HAL_C[2] + HAL_W / 2
    hy0, hy1 = HAL_C[1] - HAL_H / 2, HAL_C[1] + HAL_H / 2
    for face, (P, L, n) in tower_faces(x0, x1).items():
        for i in range(n):
            a0, a1 = L * i / n, L * (i + 1) / n
            for r in range(len(ROWS) - 1):
                c0, c1 = ROWS[r], ROWS[r + 1]
                slot = facade_slot(face, outer, i, n, r, 0 if west_hole else 2)
                za, zb = DEPTH[0] + a0, DEPTH[0] + a1
                if door and face == 'west':
                    (dz0, dz1), (dy0, dy1) = door['z'], door['y']
                    if za < dz1 and zb > dz0 and c0 <= dy0 and c1 >= dy1:
                        # round 13: the bridge door (the cell's own window type round the opening)
                        for (p0, p1, q0, q1) in ((za, zb, c0, dy0), (za, zb, dy1, c1), (za, max(za, dz0), dy0, dy1),
                                                 (min(zb, dz1), zb, dy0, dy1)):
                            if p1 - p0 > 1e-3 and q1 - q0 > 1e-3:
                                cell(acc, P, p0 - DEPTH[0], p1 - DEPTH[0], q0, q1, slot, ((p0 - za) / (zb - za), (p1 - za) / (zb - za)),
                                     ((q0 - c0) / (c1 - c0), (q1 - c0) / (c1 - c0)))
                        FACADE['bridge_door'] = FACADE.get('bridge_door', 0) + 1
                        continue
                if west_hole and face == 'west' and za < hz1 and zb > hz0 and c0 <= hy0 and c1 >= hy1:
                    # the HAL223 bays: plain panel round the opening
                    for (p0, p1, q0, q1) in ((za, zb, c0, hy0), (za, zb, hy1, c1), (za, max(za, hz0), hy0, hy1), (min(zb, hz1), zb, hy0, hy1)):
                        if p1 - p0 > 1e-3 and q1 - q0 > 1e-3:
                            cell(acc, P, p0 - DEPTH[0], p1 - DEPTH[0], q0, q1, 'panel', ((p0 - za) / (zb - za), (p1 - za) / (zb - za)),
                                 ((q0 - c0) / (c1 - c0), (q1 - c0) / (c1 - c0)))
                    FACADE['hal_panel'] = FACADE.get('hal_panel', 0) + 1
                    continue
                cell(acc, P, a0, a1, c0, c1, slot)
                FACADE[slot] = FACADE.get(slot, 0) + 1
    lbox(b.a('FUJI27_towers', 'concrete_light'), x0, x1, y1 - .01, y1, DEPTH[0], DEPTH[1], wfaces({'+y'}))
    if door:
        # round 13: the 24F floor behind the bridge door (the tower is otherwise a hollow shell): a lift lobby 8 m deep,
        # its floor level with the deck, the lifts on the far wall (24F MAP: lifts and the walk on to the 22F lift)
        (dz0, dz1), (dy0, dy1) = door['z'], door['y']
        g, xb = 'FUJI27_towers', x0 + 6.0
        za_, zb_ = dz0 - 1.0, dz1 + 1.0
        lbox(b.a(g, 'slabs'), x0, xb, dy0 - .5, dy0, za_, zb_, wfaces({'+y'}))
        lbox(b.a(g, 'dark'), x0, xb, dy0 + 4.0, dy0 + 4.01, za_, zb_, wfaces({'-y'}))
        lbox(b.a(g, 'interior_warm'), xb, xb + .01, dy0, dy0 + 4.0, za_, zb_, wfaces({'-x'}))
        lbox(b.a(g, 'interior_warm'), x0, xb, dy0, dy0 + 4.0, za_, za_ + .01, wfaces({'+z'}))
        lbox(b.a(g, 'interior_warm'), x0, xb, dy0, dy0 + 4.0, zb_ - .01, zb_, wfaces({'-z'}))
        lbox(b.a(g, 'interior_warm'), x0, x0 + .01, dy1, dy0 + 4.0, za_, zb_, wfaces({'+x'}))      # inside, over the door
        for zc in ((dz0 + dz1) / 2 - 1.6, (dz0 + dz1) / 2 + 1.6):
            lbox(b.a(g, 'alu_dark'), xb - .05, xb, dy0, dy0 + 2.4, zc - .9, zc + .9, wfaces({'-x'}))
        lbox(b.a(g, 'downlight'), x0 + .5, xb - .5, dy0 + 3.98, dy0 + 3.99, (dz0 + dz1) / 2 - .4, (dz0 + dz1) / 2 + .4, wfaces({'-y'}))
        lbox(b.a('FUJI27_frame', 'alu_dark'), x0 - .2, x0 + .2, dy0, dy0 + .015, dz0, dz1, wfaces({'+y'}))     # threshold
    if west_hole:
        # the opening: one clear pane, no mullion, 3 m (local 2.2) of nothing behind it (the tower is a hollow shell)
        g = b.a('FUJI27_HAL223_glass', 'glass')
        wall_west(g, x0 + .02, hz0, hz1, hy0, hy1)
        p = lambda z, y: civic(x0 + .02, y, z)
        g.quad(p(hz1, hy0), p(hz0, hy0), p(hz0, hy1), p(hz1, hy1))
        # reveal: a deep aluminium surround so the opening reads from the hero shot
        fr = b.a('FUJI27_frame', 'alu_dark')
        for (za, zb, ya, yb) in ((hz0 - .5, hz1 + .5, hy1, hy1 + .5), (hz0 - .5, hz1 + .5, hy0 - .5, hy0),
                                 (hz0 - .5, hz0, hy0, hy1), (hz1, hz1 + .5, hy0, hy1)):
            lbox(fr, x0 - .45, x0, ya, yb, za, zb)
    roof(b, x0, x1, y1)


def roof(b, x0, x1, y1):
    """Tower roof (round 3), what the hero camera sees from above the bay: parapet with an aluminium coping, a 1.2 m
    maintenance walk inside the parapet and a spur to the stair / lift penthouse, and ONE plant yard behind a louvre
    screen (cooling towers on a plinth, a duct run into the penthouse). No photo shows the actual plant, so it is
    gathered into that one yard in simplified boxes rather than spread over the roof; nothing stands higher than the
    penthouse (y1 + 4.2 local = 5.7 m)."""
    g = 'FUJI27_towers'
    par, cop, walk = b.a(g, 'panel_grey'), b.a(g, 'alu_shell'), b.a(g, 'slabs')
    z0, z1 = DEPTH
    for (a0, a1, c0, c1) in ((x0, x1, z0, z0 + .6), (x0, x1, z1 - .6, z1), (x0, x0 + .6, z0, z1), (x1 - .6, x1, z0, z1)):
        lbox(par, a0, a1, y1, y1 + 1.4, c0, c1)
        lbox(cop, a0 - .08, a1 + .08, y1 + 1.4, y1 + 1.55, c0 - .08, c1 + .08)       # coping, drips both sides
    # maintenance walk 1.2 m wide, 1.0 m inside the parapet (paving on the roof membrane)
    i0, i1 = 1.35, 2.25
    for (a0, a1, c0, c1) in ((x0 + i0, x1 - i0, z0 + i0, z0 + i1), (x0 + i0, x1 - i0, z1 - i1, z1 - i0),
                             (x0 + i0, x0 + i1, z0 + i1, z1 - i1), (x1 - i1, x1 - i0, z0 + i1, z1 - i1)):
        lbox(walk, a0, a1, y1, y1 + .03, c0, c1, wfaces({'+y'}))
    cx, w = (x0 + x1) / 2, x1 - x0
    # penthouse (stair + lift overrun) on the bay half, its door facing the bay walk
    ph = min(5.0, w * .22)
    lbox(b.a(g, 'concrete_light'), cx - ph, cx + ph, y1, y1 + 4.2, 20.0, 30.0)
    lbox(b.a(g, 'louver'), cx - ph + .6, cx + ph - .6, y1 + 2.6, y1 + 3.8, 19.95, 20.0, wfaces({'-z'}))
    lbox(b.a(g, 'alu_dark'), cx - .7, cx + .7, y1, y1 + 2.0, 19.94, 20.0, wfaces({'-z'}))
    lbox(cop, cx - ph - .08, cx + ph + .08, y1 + 4.2, y1 + 4.32, 19.92, 30.08)
    lbox(walk, cx - .45, cx + .45, y1, y1 + .03, z0 + i1, 20.0, wfaces({'+y'}))             # spur: walk -> door
    # plant yard behind a louvre screen, gate on the penthouse side
    ya0, ya1, za0, za1 = x0 + 3.5, x1 - 3.5, 36.0, 64.0
    lbox(b.a(g, 'concrete_dark'), ya0, ya1, y1, y1 + .35, za0, za1)
    lou = b.a(g, 'louver')
    lbox(lou, ya0, ya1, y1, y1 + 3.2, za1 - .25, za1)
    lbox(lou, ya0, ya0 + .25, y1, y1 + 3.2, za0, za1)
    lbox(lou, ya1 - .25, ya1, y1, y1 + 3.2, za0, za1)
    dx = cx - ph + 1.2                                       # the duct run's line (it passes the screen in its own gap)
    for s0, s1 in ((ya0, dx - .9), (dx + .9, cx - 1.0), (cx + 1.0, ya1)):
        if s1 - s0 > .2:
            lbox(lou, s0, s1, y1, y1 + 3.2, za0, za0 + .25)
    lbox(walk, cx - .45, cx + .45, y1, y1 + .03, 30.0, za0, wfaces({'+y'}))                 # spur: door side -> gate
    n = 3 if w > 30 else 2
    for k in range(n):
        zc = za0 + (za1 - za0) * (k + .5) / n
        xc = cx + (w * .12 if n == 2 else 0.0)
        lbox(b.a(g, 'panel_grey'), xc - 2.8, xc + 2.8, y1 + .35, y1 + 3.1, zc - 3.2, zc + 3.2)
        c = civic(xc, 0, zc)
        G.cyl(b.a(g, 'alu_dark'), c[:2], 1.9 * 1.35, (y1 + 3.1) * 1.35, (y1 + 3.75) * 1.35, n=16, caps=(False, True))
    # duct run from the yard into the penthouse, on low supports
    G.seg_box(b.a(g, 'alu_shell'), civic(dx, y1 + 1.4, za0 + 2.0), civic(dx, y1 + 1.4, 29.9), 1.4 * 1.35, 1.2 * 1.35)
    for zz in (31.5, 34.0):
        lbox(b.a(g, 'alu_dark'), dx - .5, dx + .5, y1, y1 + .8, zz - .15, zz + .15)


def grid(b, x0, x1, west_hole=False, box=None):
    """box (round 13): (z0, z1, y0, y1) of the bridge box on the west face; the frame stops at it (R12: the heavy
    band at 103.95 stood 0.6 m proud across the walk at the tower door and a heavy mullion inside the passage)."""
    """Aluminium floor bands and mullions on a tower, the heavier frame every three floors and every fourth bay.
    Round 6: three depths that read apart in the photos' light: the heavy frame (white, 2.2 local proud), the light
    frame (pale grey-white, 0.9 proud), the window wall behind them (the facade cells)."""
    frh, frl = b.a('FUJI27_frame', 'steel_white'), b.a('FUJI27_frame', 'panel_white')
    hz0, hz1 = HAL_C[2] - HAL_W / 2 - .3, HAL_C[2] + HAL_W / 2 + .3
    hy0, hy1 = HAL_C[1] - HAL_H / 2 - .3, HAL_C[1] + HAL_H / 2 + .3
    for k in range(5, 26):
        y = k * FP
        heavy = k % 3 == 0
        fr = frh if heavy else frl
        # round 2: the frame stands well proud of the glass (heavy 2.2 / light 0.9 local) so it reads in front of the
        # curtain wall in the hero light; the curtain wall is the recessed plane behind it
        t, d = (.9, 2.2) if heavy else (.24, .45)       # R6: light frame halved so the 3-floor x 4-bay lattice leads
        lbox(fr, x0 - d, x1 + d, y - t / 2, y + t / 2, DEPTH[0] - d, DEPTH[0])
        lbox(fr, x0 - d, x1 + d, y - t / 2, y + t / 2, DEPTH[1], DEPTH[1] + d)
        lbox(fr, x1, x1 + d, y - t / 2, y + t / 2, DEPTH[0], DEPTH[1])
        if west_hole and hy0 < y < hy1:
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, DEPTH[0], hz0)
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, hz1, DEPTH[1])
        elif box and box[2] - t / 2 < y < box[3] + t / 2:
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, DEPTH[0], box[0])
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, box[1], DEPTH[1])
        else:
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, DEPTH[0], DEPTH[1])

    def mullions(along, fixed, a0, a1, n, face):
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            heavy = i % 4 == 0
            w, d = (1.3, 2.2) if heavy else (.22, .45)
            fr = frh if heavy else frl
            if along == 'x':
                zz = (fixed - d, fixed) if face < 0 else (fixed, fixed + d)
                lbox(fr, a - w / 2, a + w / 2, PODIUM_TOP, ROOF, *zz)
            else:
                xx = (fixed - d, fixed) if face < 0 else (fixed, fixed + d)
                if west_hole and face < 0 and hz0 < a < hz1:
                    lbox(fr, *xx, PODIUM_TOP, hy0, a - w / 2, a + w / 2)
                    lbox(fr, *xx, hy1, ROOF, a - w / 2, a + w / 2)
                elif box and face < 0 and box[0] - w / 2 < a < box[1] + w / 2:
                    lbox(fr, *xx, PODIUM_TOP, box[2], a - w / 2, a + w / 2)
                    lbox(fr, *xx, box[3], ROOF, a - w / 2, a + w / 2)
                else:
                    lbox(fr, *xx, PODIUM_TOP, ROOF, a - w / 2, a + w / 2)
    nx = max(4, round((x1 - x0) / 3.5))
    mullions('x', DEPTH[0], x0, x1, nx, -1)
    mullions('x', DEPTH[1], x0, x1, nx, 1)
    mullions('z', x0, DEPTH[0], DEPTH[1], 30, -1)
    mullions('z', x1, DEPTH[0], DEPTH[1], 30, 1)


def glass_sides(acc, x0, x1, y0, y1, zn, zs, n):
    """Curtain cells on the two long faces of a bridge (north face at local z zn, south face at zs), n bays."""
    rows = max(1, round((y1 - y0) / FP))
    for r in range(rows):
        c0, c1 = y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows
        for i in range(n):
            a0, a1 = (x1 - x0) * i / n, (x1 - x0) * (i + 1) / n
            cell(acc, lambda a, y: (x1 - a, y, zn), a0, a1, c0, c1, 'curtain')
            cell(acc, lambda a, y: (x0 + a, y, zs), a0, a1, c0, c1, 'curtain')


def corridors(b):
    for (z0, z1, y0, y1) in CORRIDORS:
        x0, x1 = WEST[1], EAST[0]
        # glass set 1.6 m (local) back from the frame on both faces: the corridor reads as a bridge with deep reveals
        glass_sides(b.a('FUJI27_corridors', 'fuji_cell'), x0, x1, y0 + .9, y1 - .9, z0 + 1.6, z1 - 1.6, 8)
        lbox(b.a('FUJI27_corridors', 'interior_warm'), x0, x1, y0 + .9, y0 + 1.0, z0 + 1.6, z1 - 1.6, wfaces({'+y'}))
        lbox(b.a('FUJI27_corridors', 'charcoal'), x0, x1, y0 - .02, y0, z0 - 1.0, z1 + 1.0, wfaces({'-y'}))     # dark soffit
        lbox(b.a('FUJI27_corridors', 'concrete_light'), x0, x1, y1 - .9, y1, z0, z1, wfaces({'+y', '+z', '-z'}))
        lbox(b.a('FUJI27_corridors', 'concrete_light'), x0, x1, y0, y0 + .9, z0, z1, wfaces({'-y', '+z', '-z'}))
        frh, frl = b.a('FUJI27_frame', 'steel_white'), b.a('FUJI27_frame', 'panel_white')
        n = 8
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            for zf, d in ((z0, -1), (z1, 1)):
                zz = (zf - 1.0, zf) if d < 0 else (zf, zf + 1.0)
                lbox(frh if i % 4 == 0 else frl, x - .5, x + .5, y0, y1, *zz)
        for zf, d in ((z0, -1), (z1, 1)):
            zz = (zf - 1.0, zf) if d < 0 else (zf, zf + 1.0)
            for yy in (y0, (y0 + y1) / 2, y1 - .9):
                lbox(frh if yy != (y0 + y1) / 2 else frl, x0, x1, yy, yy + .9, *zz)


# ---------------------------------------------------------------- round 6: the sphere (はちたま), from the photos
# Angles: azimuth th from world east (+X) towards north (+Y), latitude ph from the equator; the layout follows the
# photos in angle (round 6 drew it at the 2127 r 28 local; round 10 at SPHERE27_R, the angles scale with the ball):
#   JPX p.19 (from below): an observation ribbon of tall panes high on the ball, a row of single square windows under
#     it, three recessed dark joints (one under the ribbon, one at the equator, one low), no raised rings;
#   Kikukawa: 3,200 titanium panels with joints that run through to the poles (texture fj27_titan), a lattice gondola
#     girder from the crown down one meridian to the roof, square openings and junction panels where beams come in.
# The ribbon faces the bay and the hero camera (th 11.25 .. 172.5: north-east round to west), ends at the east bridge
# and short of the west tower; the rear (south) half is titanium with the square windows.
SPH_STEP = 3.75                          # geometry / panel grid, degrees
RIBBON, RIBBON_TH = (26.25, 40.0), (11.25, 172.5)
PUNCH, PUNCH_W = (12.0, 20.0), 7.5
PUNCH_TH = [t for t in (11.25 + 22.5 * k for k in range(16)) if min(abs(t), abs(t - 180.0), abs(t - 360.0)) > 15.0]
GROOVES = [(24.75, 25.5), (-.375, .375), (-20.25, -19.5)]
G_DEPTH, W_DEPTH, P_DEPTH = .35, .9, .4  # world metres: joint, ribbon reveal, square-window reveal
MULLION = 7.5
# round 13 (owner: walking out of the ball, the bridge end looks like it hangs in the air). Measured on the R12 build
# (bridge_probe_r13.py): the box started 2.0-2.2 local inside the ball at deck level but 0.7-1.0 local outside it at the
# ceiling corners, a solid junction collar filled its mouth, the ball skin had no door and no floor behind it; at the
# tower end it ran into the window wall (no door) of a hollow tower with no floor, its deck at 106.3 between the frame
# floor bands 103.95 / 108.9. Sources (opened 2026-12-07): フジテレビ 25F 球体展望室はちたま MAP (inside the ball only a lift
# and a stair down), 24F MAP (the ball's floor runs straight into the frame floor to the tower lifts), 館内ルート info4
# (25F -> lift -> 24F, walk on to the 22F lift). So the way out of the ball is on 24F, one floor under the ribbon's 25F,
# into the east block. Now: deck on the tower floor band one storey under 25F (local 103.95; the model's band numbering
# is not the real 24F, 暫估), a door cut in the ball skin with the ball's 24F lobby floor behind it, the box run into
# the ball so no corner shows a gap, an open collar, a door in the east tower's west wall with its floor behind.
# Tange's 1:2,000 section (architecture-history.org PDF) was not reachable (404): slab and threshold sizes 暫估.
BR_DECK = 21 * FP                                     # 103.95 deck finish = east tower floor band k 21
BR_CLEAR = 2.4                                        # door clear height, local (3.24 m)
_BY = (BR_DECK - .5, BR_DECK + 4.5)                   # deck slab 0.5 under the finish, roof slab top 4.5 over it
_BZ = (SPHERE27_C[2] - 3.2, SPHERE27_C[2] + 3.2)
BRIDGE = dict(x=(SPHERE27_C[0] + math.sqrt(SPHERE27_R ** 2 - (_BY[1] - SPHERE27_C[1]) ** 2 - 3.2 ** 2) - .1, EAST[0]),
              y=_BY, z=_BZ)
# ball door: +-11.25 deg about the bridge axis (th 0, world east before the turn), sill on the deck, head BR_CLEAR over it
BALL_DOOR = dict(th=11.25, lat=(math.degrees(math.asin((BR_DECK - SPHERE27_C[1]) / SPHERE27_R)),
                                math.degrees(math.asin((BR_DECK + BR_CLEAR - SPHERE27_C[1]) / SPHERE27_R))))
# tower door in the east tower's west wall: the bridge's clear width (inside its glass) x BR_CLEAR
TOWER_DOOR = dict(z=(_BZ[0] + .6, _BZ[1] - .6), y=(BR_DECK, BR_DECK + BR_CLEAR))
BRIDGE_REPORT = {}
SPHERE = {}                               # report


def sphere(b):
    g = 'FUJI27_sphere'
    c = civic(*SPHERE27_C)
    R = SPHERE27_R * 1.35
    rad = math.radians

    def S(th, ph, rr=R):
        t, p = rad(th), rad(ph)
        return (c[0] + rr * math.cos(p) * math.cos(t), c[1] + rr * math.cos(p) * math.sin(t), c[2] + rr * math.sin(p))

    def radial(th, ph):
        t, p = rad(th), rad(ph)
        return (math.cos(p) * math.cos(t), math.cos(p) * math.sin(t), math.sin(p))

    def t_ph(th, ph):                     # towards the north pole
        t, p = rad(th), rad(ph)
        return (-math.sin(p) * math.cos(t), -math.sin(p) * math.sin(t), math.cos(p))

    def t_th(th):                         # towards larger azimuth
        return (-math.sin(rad(th)), math.cos(rad(th)), 0.0)

    neg = lambda v: tuple(-x for x in v)
    uv = lambda th, ph: (th / 360.0, (ph + 90.0) / 180.0)
    phs = sorted({-90.0 + SPH_STEP * j for j in range(49)} | {v for gr in GROOVES for v in gr} | set(RIBBON) | set(PUNCH)
                 | set(BALL_DOOR['lat']))
    ths = [SPH_STEP * i for i in range(97)]
    in_groove = lambda pa, pb: any(g0 <= pa and pb <= g1 for g0, g1 in GROOVES)
    dth, (dl0, dl1) = BALL_DOOR['th'], BALL_DOOR['lat']
    in_door = lambda pa, pb, ta, tb: dl0 - 1e-6 <= pa and pb <= dl1 + 1e-6 and (tb <= dth + 1e-6 or ta >= 360.0 - dth - 1e-6)
    in_ribbon = lambda pa, pb, ta, tb: RIBBON[0] <= pa and pb <= RIBBON[1] and RIBBON_TH[0] <= ta and tb <= RIBBON_TH[1]
    in_punch = lambda pa, pb, ta, tb: PUNCH[0] <= pa and pb <= PUNCH[1] and any(
        tc - PUNCH_W / 2 <= ta and tb <= tc + PUNCH_W / 2 for tc in PUNCH_TH)
    # titanium skin
    ti = b.a(g, 'titan')
    for pa, pb in zip(phs, phs[1:]):
        if in_groove(pa, pb):
            continue
        for ta, tb in zip(ths, ths[1:]):
            if in_ribbon(pa, pb, ta, tb) or in_punch(pa, pb, ta, tb) or in_door(pa, pb, ta, tb):
                continue
            if pa <= -90.0:
                ti.tri(S(ta, pa), S(tb, pb), S(ta, pb), uvs=[uv((ta + tb) / 2, pa), uv(tb, pb), uv(ta, pb)])
            elif pb >= 90.0:
                ti.tri(S(ta, pa), S(tb, pa), S(ta, pb), uvs=[uv(ta, pa), uv(tb, pa), uv((ta + tb) / 2, pb)])
            else:
                ti.quad(S(ta, pa), S(tb, pa), S(tb, pb), S(ta, pb), uvs=[uv(ta, pa), uv(tb, pa), uv(tb, pb), uv(ta, pb)])
    # recessed joints: dark floor, darker-metal walls (a shadow line, not a raised ring)
    sm, rv = b.a(g, 'alu_seam'), b.a(g, 'alu_dark')
    for g0, g1 in GROOVES:
        for ta, tb in zip(ths, ths[1:]):
            tm = (ta + tb) / 2
            sm.quad(S(ta, g0, R - G_DEPTH), S(tb, g0, R - G_DEPTH), S(tb, g1, R - G_DEPTH), S(ta, g1, R - G_DEPTH))
            oface(rv, [S(ta, g0), S(tb, g0), S(tb, g0, R - G_DEPTH), S(ta, g0, R - G_DEPTH)], t_ph(tm, g0))
            oface(rv, [S(ta, g1), S(tb, g1), S(tb, g1, R - G_DEPTH), S(ta, g1, R - G_DEPTH)], neg(t_ph(tm, g1)))

    def opening(ta, tb, pa, pb, depth, glass_role, lit_rows, room=9.0, floor_role='interior_dark'):
        """Reveal, recessed glass and a dark room behind one opening (ta..tb, pa..pb)."""
        Rg = R - depth
        tl = [t for t in ths if ta <= t <= tb]
        pl = [p for p in phs if pa <= p <= pb]
        gl = b.a(g, glass_role)
        for t0, t1 in zip(tl, tl[1:]):
            tm = (t0 + t1) / 2
            oface(rv, [S(t0, pa), S(t1, pa), S(t1, pa, Rg), S(t0, pa, Rg)], t_ph(tm, pa))          # sill
            oface(rv, [S(t0, pb), S(t1, pb), S(t1, pb, Rg), S(t0, pb, Rg)], neg(t_ph(tm, pb)))     # head
            for p0, p1 in zip(pl, pl[1:]):
                gl.quad(S(t0, p0, Rg), S(t1, p0, Rg), S(t1, p1, Rg), S(t0, p1, Rg))
        for p0, p1 in zip(pl, pl[1:]):
            oface(rv, [S(ta, p0), S(ta, p1), S(ta, p1, Rg), S(ta, p0, Rg)], t_th(ta))               # jambs
            oface(rv, [S(tb, p0), S(tb, p1), S(tb, p1, Rg), S(tb, p0, Rg)], neg(t_th(tb)))
        # the room: floor and ceiling plates level with sill and head, a back wall 9 m in, closed at both ends
        fl, dk, lt = b.a(g, floor_role), b.a(g, 'dark'), b.a(g, 'downlight')
        zb, zt = c[2] + Rg * math.sin(rad(pa)), c[2] + Rg * math.sin(rad(pb))
        rb_, rt_ = Rg * math.cos(rad(pa)), Rg * math.cos(rad(pb))
        back = min(rb_, rt_) - room
        Q = lambda th, rho, z: (c[0] + rho * math.cos(rad(th)), c[1] + rho * math.sin(rad(th)), z)
        for t0, t1 in zip(tl, tl[1:]):
            oface(fl, [Q(t0, back, zb), Q(t1, back, zb), Q(t1, rb_, zb), Q(t0, rb_, zb)], (0, 0, 1))
            oface(dk, [Q(t0, back, zt), Q(t1, back, zt), Q(t1, rt_, zt), Q(t0, rt_, zt)], (0, 0, -1))
            tm = (t0 + t1) / 2
            oface(dk, [Q(t0, back, zb), Q(t1, back, zb), Q(t1, back, zt), Q(t0, back, zt)], radial(tm, 0))
            if lit_rows:
                oface(lt, [Q(t0, rt_ - 1.6, zt - .02), Q(t1, rt_ - 1.6, zt - .02), Q(t1, rt_ - 1.0, zt - .02), Q(t0, rt_ - 1.0, zt - .02)], (0, 0, -1))
        for th, s in ((ta, 1), (tb, -1)):
            d = t_th(th)
            oface(dk, [Q(th, back, zb), Q(th, rb_, zb), Q(th, rt_, zt), Q(th, back, zt)], tuple(s * v for v in d))
    # observation ribbon: recessed glass, mullions every 7.5 deg, a transom a third up
    opening(*RIBBON_TH, *RIBBON, W_DEPTH, 'glass_dark', True)
    mu = b.a(g, 'alu_frame')
    pl = [p for p in phs if RIBBON[0] <= p <= RIBBON[1]]
    th = RIBBON_TH[0] + MULLION
    n_mull = 0
    while th < RIBBON_TH[1] - 1e-6:
        for p0, p1 in zip(pl, pl[1:]):
            G.seg_box(mu, S(th, p0, R - W_DEPTH / 2), S(th, p1, R - W_DEPTH / 2), .22, W_DEPTH - .08, up=radial(th, (p0 + p1) / 2))
        th += MULLION
        n_mull += 1
    ptr = RIBBON[0] + (RIBBON[1] - RIBBON[0]) * .3
    k = int((RIBBON_TH[1] - RIBBON_TH[0]) / 1.875)
    G.tube(mu, [S(RIBBON_TH[0] + (RIBBON_TH[1] - RIBBON_TH[0]) * i / k, ptr, R - W_DEPTH * .55) for i in range(k + 1)], .15, n=6)
    # square windows
    for tc in PUNCH_TH:
        opening(tc - PUNCH_W / 2, tc + PUNCH_W / 2, *PUNCH, P_DEPTH, 'glass_dark', False, room=1.4, floor_role='dark')
    # gondola girder down the south meridian (th 270) from the crown to ph 35, then straight onto the rear roof corridor
    fr = b.a(g, 'steel_white')
    off = lambda p, s: tuple(a + s * 1.3 * v for a, v in zip(p, t_th(270.0)))
    lats = [90.0 - 5.0 * i for i in range(7)]                       # 90 .. 60 (round 10: the smaller ball's crown is below the roof)
    zc = CORRIDORS[-1][3]                                           # round 12: onto the (lowered) rear top corridor
    end_in, end_out = civic(SPHERE27_C[0], zc + .3, 62.0), civic(SPHERE27_C[0], zc + 2.6, 62.0)
    chords = {}
    for s in (-1, 1):
        inner = [off(S(270.0, p, R + .7), s) for p in lats] + [off(end_in, s)]
        outer = [off(S(270.0, p, R + 3.0), s) for p in lats] + [off(end_out, s)]
        G.tube(fr, inner, .16, n=6)
        G.tube(fr, outer, .16, n=6)
        for i in range(len(inner) - 1):
            G.seg_box(fr, inner[i] if i % 2 else outer[i], outer[i + 1] if i % 2 else inner[i + 1], .14, .14)
            G.seg_box(fr, inner[i], outer[i], .12, .12)
        chords[s] = (inner, outer)
    for i in range(len(chords[1][0])):
        G.seg_box(fr, chords[-1][0][i], chords[1][0][i], .12, .12)
        G.seg_box(fr, chords[-1][1][i], chords[1][1][i], .12, .12)
    top = S(0.0, 90.0, R)
    G.cyl(b.a(g, 'alu_dark'), top[:2], .35, top[2], top[2] + 3.4, n=8)
    G.cyl(b.a(g, 'red'), top[:2], .28, top[2] + 3.4, top[2] + 3.9, n=8)          # obstruction light
    # carrying structure: struts to the west and east towers and the rear corridor, each in a junction collar
    st, col = b.a('FUJI27_frame', 'steel_white'), b.a('FUJI27_frame', 'alu_dark')
    sx, sy, sz = SPHERE27_C
    sr = SPHERE27_R
    # round 10: the ball sits on a frame beam between the towers (photo aqua/020 from the bay: a lattice corridor under the
    # ball, not struts through its equator); the rear strut to the back corridor stays
    yb = sy - sr
    lbox(st, WEST[1] + .01, EAST[0] - .01, yb - 3.0, yb + .5, sz - 7.0, sz + 7.0)
    lbox(col, WEST[1] + .01, EAST[0] - .01, yb - 3.3, yb - 3.0, sz - 7.3, sz + 7.3)
    for x in (sx - 6.0, sx + 6.0):
        lbox(col, x - .9, x + .9, yb - .2, yb + 1.6, sz - .9, sz + .9)
    # round 14 (owner: seen from the ball, a white member in front ends in the air): the R10 'rear strut' ran level from
    # the ball's south equator (local y 100) 42 local (56.7 m) to z 61 and stopped there, attached at the ball only.
    # Measured (strut_probe_r14.py): 19.4 m of air under its free end to the rear corridor roof, nothing beyond it,
    # nothing under its whole length; it never met even the old rear top corridor (y 112 .. ROOF) and lost that
    # corridor altogether when R12 lowered it to 76 .. 84. No deck, railing or door, so neither a walk nor a platform;
    # the official 25F / 24F MAPs show no link out of the ball's south side, and the photos carry the ball on the frame
    # beam under it (above). Removed with its junction collar; the beam under the ball, the 24F bridge and the gondola
    # girder stay. (Tange's 1:2,000 section was not reachable: a structural tie elsewhere cannot be ruled out, 暫估.)
    # the visitors' bridge (photo p.19: a glazed box from the tower into the ball). Round 13: on 24F, one walk from the
    # ball's lobby through a door in the skin, over the deck, through a door in the east tower into its floor (BRIDGE)
    (bx0, bx1), (by0, by1), (bz0, bz1) = BRIDGE['x'], BRIDGE['y'], BRIDGE['z']
    glass_sides(b.a(g, 'fuji_cell'), bx0, bx1, by0 + .5, by1 - .5, bz0 + .6, bz1 - .6, 5)
    lbox(b.a(g, 'concrete_light'), bx0, bx1, by1 - .5, by1, bz0, bz1, wfaces({'+y', '+z', '-z', '-y'}))
    lbox(b.a(g, 'concrete_light'), bx0, bx1, by0, by0 + .5, bz0, bz1, wfaces({'-y', '+z', '-z', '+y'}))
    for i in range(6):
        x = bx0 + (bx1 - bx0) * i / 5
        for zf in (bz0, bz1 - .5):
            lbox(st, x - .3, x + .3, by0, by1, zf, zf + .5)
    # junction collar round the box where it enters the ball (R12: one solid block that filled the mouth)
    xs_sill = sx + math.sqrt(sr * sr - (BR_DECK - sy) ** 2)                 # ball skin at the sill, x (-2.50)
    ca, cb = bx0, xs_sill + .9
    for (y0_, y1_, z0_, z1_) in ((by1, by1 + .6, bz0 - .6, bz1 + .6), (by0 - .6, by0, bz0 - .6, bz1 + .6),
                                 (by0, by1, bz0 - .6, bz0), (by0, by1, bz1, bz1 + .6)):
        lbox(col, ca, cb, y0_, y1_, z0_, z1_)
    # ball door: header panel inside the box over the door head, a flush threshold on the sill line
    xs_head = sx + math.sqrt(sr * sr - (BR_DECK + BR_CLEAR - sy) ** 2)      # skin at the head, x (-3.31)
    lbox(b.a(g, 'panel_white'), xs_head - .2, xs_head, BR_DECK + BR_CLEAR, by1 - .5, bz0 + .6, bz1 - .6, wfaces({'+x', '-y'}))
    lbox(b.a(g, 'alu_dark'), xs_sill - .2, xs_sill + .2, BR_DECK, BR_DECK + .015, bz0 + .6, bz1 - .6, wfaces({'+y'}))
    # the ball's 24F lobby behind the door (24F MAP: the lift up to 25F on the far side); ceiling level with the box's
    lx0 = sx + 6.0
    fl, wl, dk = b.a(g, 'slabs'), b.a(g, 'interior_warm'), b.a(g, 'dark')
    lbox(fl, lx0, bx0, BR_DECK - .5, BR_DECK, sz - 4.0, sz + 4.0, wfaces({'+y'}))
    lbox(dk, lx0, bx0, by1 - .5, by1 - .5 + .01, sz - 4.0, sz + 4.0, wfaces({'-y'}))
    lbox(wl, lx0 - .01, lx0, BR_DECK, by1 - .5, sz - 4.0, sz + 4.0, wfaces({'+x'}))
    lbox(wl, lx0, bx0, BR_DECK, by1 - .5, sz - 4.0, sz - 3.99, wfaces({'+z'}))       # side walls, faces inward
    lbox(wl, lx0, bx0, BR_DECK, by1 - .5, sz + 3.99, sz + 4.0, wfaces({'-z'}))
    lbox(b.a(g, 'alu_dark'), lx0, lx0 + .05, BR_DECK, BR_DECK + 2.4, sz - 1.0, sz + 1.0, wfaces({'+x'}))   # lift doors
    lbox(b.a(g, 'downlight'), lx0 + .5, bx0, by1 - .52, by1 - .51, sz - .4, sz + .4, wfaces({'-y'}))
    BRIDGE_REPORT.update(deck_local=BR_DECK, deck_m=round(BR_DECK * 1.35, 3), clear_m=round(BR_CLEAR * 1.35, 2),
                         x_local=(round(bx0, 3), bx1), ball_door_lat=tuple(round(v, 2) for v in BALL_DOOR['lat']),
                         ball_door_th=(-BALL_DOOR['th'], BALL_DOOR['th']), tower_door=TOWER_DOOR, lobby_x=(lx0, round(bx0, 2)))
    SPHERE.update(radius_m=round(R, 2), centre=tuple(round(v, 2) for v in c), ribbon_lat=RIBBON, ribbon_azimuth=RIBBON_TH,
                  ribbon_mullions=n_mull, square_windows=len(PUNCH_TH), joints_lat=GROOVES, gondola='south meridian, crown -> rear corridor')


def podium(b):
    lbox(b.a('FUJI27_podium', 'granite'), -79.0, 75.0, 0.0, .4, -23.0, 81.0, wfaces({'+y', '+x', '-x', '+z', '-z'}))
    lbox(b.a('FUJI27_podium', 'fuji_curtain'), -74.0, 70.0, .4, 7.0, -18.0, 76.0, wfaces({'+x', '-x', '+z', '-z'}))
    lbox(b.a('FUJI27_podium', 'fuji_curtain'), -77.0, 73.0, 7.0, PODIUM_TOP, -21.0, 79.0, wfaces({'+x', '-x', '-z', '-y'}))
    # round 5: the south face and the roof leave the grand stair's canyon open (GS_X x GS_Z, down to the 3F level)
    for x0, x1 in ((-77.0, GS_X[0]), (GS_X[1], 73.0)):
        lbox(b.a('FUJI27_podium', 'fuji_curtain'), x0, x1, 7.0, PODIUM_TOP, 78.99, 79.0, wfaces({'+z'}))
    for x0, x1, z0, z1 in ((-77.0, GS_X[0], -21.0, 79.0), (GS_X[1], 73.0, -21.0, 79.0), (GS_X[0], GS_X[1], -21.0, GS_Z[0])):
        lbox(b.a('FUJI27_podium', 'granite'), x0, x1, PODIUM_TOP - .01, PODIUM_TOP, z0, z1, wfaces({'+y'}))
    fr = b.a('FUJI27_frame', 'alu_frame')
    # round 12 (owner screenshot 07_27_15): R5-R11 drew each floor band as ONE box over the whole footprint with its top
    # face, i.e. three solid slabs (world z 9.86 / 16.54 / 23.22) right across the grand stair's canyon: the grey plane
    # over the stair, and its south faces were the two bands across the canyon mouth. Now a perimeter ring of four
    # 0.6 m strips, the south strip broken at the canyon (GS_X)
    for y in (7.0, 7 + FP, 7 + 2 * FP):
        for x0, x1, z0, z1 in ((-77.6, 73.6, -21.6, -21.0), (-77.6, -77.0, -21.0, 79.0), (73.0, 73.6, -21.0, 79.0),
                               (-77.6, GS_X[0], 79.0, 79.6), (GS_X[1], 73.6, 79.0, 79.6)):
            lbox(fr, x0, x1, y - .3, y + .3, z0, z1)
    terrace(b)
    GARDEN['grand_stair'] = grand_stair(b)
    GARDEN['roof_garden'] = roof_garden(b)
    # ground-floor columns under the podium edge
    for x in range(-70, 72, 12):
        for z in (-19.5, 77.5):
            lbox(fr, x - .6, x + .6, .4, 7.0, z - .6, z + .6)


# ---------------------------------------------------------------- 7th-floor terrace and outdoor escalator (round 3)
# World metres from here on (Blender X east, Y north, Z up). Round 2 had the tube run from the plaza at local x 70 up to
# x 10, i.e. 32 local m UNDER the 7F terrace slab (x -58..42) and out through its top and the planters. Now: one 30 deg
# escalator (1000-type: 1.0 m steps, 1.6 m over the decks) climbs west from a landing plate on the plaza, passes under the
# terrace's east end and comes up through a slab opening cut for it; the upper comb lands flush with the terrace finish
# and the walk goes straight on, then left to the east tower's bay door. The glass tube covers the climb in the open
# (from over the lower flat steps to the slab edge) and stays clear of both landings.
TAN30 = math.tan(math.radians(30.0))
ESC_Y = civic(0.0, 0.0, -27.5)[1]                 # centre line (Y -1.075), as before
Z_TER = PODIUM_TOP * 1.35                         # 28.35 terrace finish (= podium roof)
Z_SOF = (PODIUM_TOP - 1.0) * 1.35                 # 27.00 terrace slab soffit
Z_LOW = -0.15                                     # lower landing finish (plaza paving at -0.19 after the ground pass)
X_BOT = civic(70.0, 0.0, 0.0)[0]                  # 132.75 lower comb (where the old tube met the plaza)
N_STEP = 124
RISER = (Z_TER - Z_LOW) / N_STEP                  # 0.230 m
TREAD = RISER / TAN30                             # 0.398 m
FLAT = 2.4                                        # six level steps at each end
X_IB = X_BOT - FLAT                               # foot of the incline
X_IT = X_IB - N_STEP * TREAD                      # head of the incline (80.99)
X_TOP = X_IT - FLAT                               # upper comb (78.59), on the terrace
TER_X0, TER_X1 = civic(-58.0, 0, 0)[0], civic(42.0, 0, 0)[0]          # terrace X -40.95 .. 95.85
TER_YS, TER_YN = civic(0, 0, -21.0)[1], civic(0, 0, -32.0)[1]         # Y -9.85 (tower / podium face) .. 5.00
HEADROOM = 2.3                                    # clear height over the step nosings under the slab
OPEN_X1 = X_IT + (Z_TER - Z_SOF + HEADROOM) / TAN30 + 1.2             # opening east edge (88.5)
OPEN_HW = .95                                     # opening half width (decks +-0.80, 15 cm gap)
TUBE_HW, TUBE_H = 1.5, 3.0
# east-tower bay door: the bay between its 1st and 2nd mullion (light ones), centred on the walk's south leg
_NX = max(4, round((EAST[1] - EAST[0]) / 3.5))
DOOR_X = (civic(EAST[0] + (EAST[1] - EAST[0]) * 1 / _NX, 0, 0)[0] + civic(EAST[0] + (EAST[1] - EAST[0]) * 2 / _NX, 0, 0)[0]) / 2
# what must stay clear of trees / lamps / benches: the escalator footprint + 4 m in front of the lower landing
ESC_CLEAR = (TER_X1 - 1.0, X_BOT + 6.0, ESC_Y - TUBE_HW - 1.0, ESC_Y + TUBE_HW + 1.0)


def esc_raw(x):
    if x >= X_IB:
        return Z_LOW
    if x <= X_IT:
        return Z_TER
    return Z_LOW + (X_IB - x) * TAN30


def esc_line(x, r=1.0):
    """Nosing line of the steps, the level-to-incline transitions rounded over +-1 m (as the step chain does)."""
    n = 10
    return sum(esc_raw(x - r + 2 * r * (k + .5) / n) for k in range(n)) / n


def esc_xs(xa, xb):
    s = {xa, xb}
    for c in (X_IB, X_IT):
        for k in range(-5, 6):
            x = c + k * .25
            if min(xa, xb) < x < max(xa, xb):
                s.add(x)
    return sorted(s, reverse=True)


def wbox(acc, x0, x1, y0, y1, z0, z1, faces='all'):
    G.box(acc, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) / 2, 0, 0), (0, (y1 - y0) / 2, 0), (0, 0, (z1 - z0) / 2), faces)


def vband(acc, xs, y, f0, f1, facing):
    """Vertical ribbon at Y = y over the X samples xs (descending), between z = f0(x) and f1(x); facing +1 / -1 (Y)."""
    for a, b_ in zip(xs, xs[1:]):
        p = [(a, y, f0(a)), (b_, y, f0(b_)), (b_, y, f1(b_)), (a, y, f1(a))]
        acc.face(p if facing > 0 else p[::-1])


def hband(acc, xs, y0, y1, f, up=True):
    for a, b_ in zip(xs, xs[1:]):
        p = [(a, y0, f(a)), (b_, y0, f(b_)), (b_, y1, f(b_)), (a, y1, f(a))]
        acc.face(p[::-1] if up else p)


def escalator(b):
    g = 'FUJI27_escalator'
    st, riser, yel = b.a(g, 'stainless'), b.a(g, 'alu_dark'), b.a(g, 'tactile')
    y0, y1 = ESC_Y - .5, ESC_Y + .5
    line_uv = [(0, 0), (1, 0), (1, .5), (0, .5)]

    def tread(xa, xb, z, edge=True):          # xa > xb, the nosing at xa (faces the rider coming from the east)
        st.quad((xa, y0, z), (xa, y1, z), (xb, y1, z), (xb, y0, z))
        if edge:
            yel.face([(xa, y0, z + .003), (xa, y1, z + .003), (xa - .05, y1, z + .003), (xa - .05, y0, z + .003)], uvs=line_uv)
    # six level steps at the foot, 124 risers, six level steps at the head
    for k in range(6):
        tread(X_BOT - k * .4, X_BOT - (k + 1) * .4 + .01, Z_LOW, edge=k > 0)
    for i in range(N_STEP):
        xr = X_IB - i * TREAD
        z0, z1 = Z_LOW + i * RISER, Z_LOW + (i + 1) * RISER
        riser.quad((xr, y0, z0), (xr, y1, z0), (xr, y1, z1), (xr, y0, z1))
        tread(xr, xr - TREAD + .006, z1)
    for k in range(6):
        tread(X_IT - k * .4, X_IT - (k + 1) * .4 + .01, Z_TER, edge=k > 0)
    # comb plates (yellow) and landing plates: on the plaza (with a warning strip before it) and on the terrace
    wbox(st, X_BOT, X_BOT + 1.6, ESC_Y - .85, ESC_Y + .85, Z_LOW - .15, Z_LOW)
    yel.face([(X_BOT + .25, ESC_Y - .5, Z_LOW + .003), (X_BOT + .25, ESC_Y + .5, Z_LOW + .003), (X_BOT, ESC_Y + .5, Z_LOW + .003),
              (X_BOT, ESC_Y - .5, Z_LOW + .003)], uvs=line_uv)
    yel.face([(X_BOT + 2.2, ESC_Y - .8, Z_LOW - .02), (X_BOT + 2.2, ESC_Y + .8, Z_LOW - .02), (X_BOT + 1.6, ESC_Y + .8, Z_LOW - .02),
              (X_BOT + 1.6, ESC_Y - .8, Z_LOW - .02)], uvs=[(0, .5), (1, .5), (1, 1), (0, 1)])
    wbox(st, X_TOP - 1.6, X_TOP - .005, ESC_Y - .85, ESC_Y + .85, Z_TER + .008, Z_TER + .014, {'+z', '+x', '-x', '+y', '-y'})
    yel.face([(X_TOP, ESC_Y - .5, Z_TER + .013), (X_TOP, ESC_Y + .5, Z_TER + .013), (X_TOP - .25, ESC_Y + .5, Z_TER + .013),
              (X_TOP - .25, ESC_Y - .5, Z_TER + .013)], uvs=line_uv)
    # balustrades: skirts, inner decks, glass, continuous black handrails with newel returns over both landings
    xs_rail = esc_xs(X_BOT + .6, X_TOP - .6)
    deck, glass, hr, clad = b.a(g, 'alu_frame'), b.a(g, 'glass'), b.a(g, 'charcoal'), b.a(g, 'alu_shell')
    x_plinth = X_IB - (2.4 + 1.3 - Z_LOW) / TAN30
    for s in (-1, 1):
        vband(st, esc_xs(X_BOT, X_TOP + .03), ESC_Y + s * .52, lambda x: esc_line(x) - .45, lambda x: esc_line(x) + .1, -s)
        hband(deck, xs_rail, *sorted((ESC_Y + s * .52, ESC_Y + s * .62)), lambda x: esc_line(x) + .1)
        for f in (1, -1):
            vband(glass, xs_rail, ESC_Y + s * .6, lambda x: esc_line(x) + .12, lambda x: esc_line(x) + .9, f)
        yh = ESC_Y + s * .61
        pts = [(X_BOT + .68, yh, Z_LOW + .62), (X_BOT + .66, yh, Z_LOW + .84), (X_BOT + .58, yh, Z_LOW + .93)]
        pts += [(x, yh, esc_line(x) + .95) for x in esc_xs(X_BOT + .45, X_TOP - .45)]
        pts += [(X_TOP - .58, yh, Z_TER + .93), (X_TOP - .66, yh, Z_TER + .84), (X_TOP - .68, yh, Z_TER + .62)]
        G.tube(hr, pts, .045, n=8, caps=True)
        # outer deck + truss cladding; at the low end the cladding runs down to the plaza (nobody walks under < 2.4 m)
        hband(clad, xs_rail, *sorted((ESC_Y + s * .62, ESC_Y + s * .8)), lambda x: esc_line(x) + .12)
        vband(clad, esc_xs(X_BOT, X_TOP + .03), ESC_Y + s * .8,
              lambda x: -0.45 if x >= x_plinth else esc_line(x) - 1.3, lambda x: esc_line(x) + .12, s)
        # newel bases over the landings (the decks above them run on to the newel ends)
        wbox(clad, X_BOT, X_BOT + .6, *sorted((ESC_Y + s * .62, ESC_Y + s * .8)), Z_LOW, Z_LOW + .12, {'+x', '+y', '-y'})
        wbox(clad, X_TOP - .6, X_TOP + .03, *sorted((ESC_Y + s * .62, ESC_Y + s * .8)), Z_TER + .004, Z_TER + .12, {'-x', '+y', '-y'})
    xs_soffit = esc_xs(x_plinth, X_TOP + .03)
    hband(clad, xs_soffit, ESC_Y - .8, ESC_Y + .8, lambda x: esc_line(x) - 1.3, up=False)
    zp = esc_line(x_plinth) - 1.3
    clad.face([(x_plinth, ESC_Y + .8, -0.45), (x_plinth, ESC_Y - .8, -0.45), (x_plinth, ESC_Y - .8, zp), (x_plinth, ESC_Y + .8, zp)])
    clad.face([(X_TOP + .03, ESC_Y - .8, Z_TER - 1.3), (X_TOP + .03, ESC_Y + .8, Z_TER - 1.3), (X_TOP + .03, ESC_Y + .8, Z_TER + .12),
               (X_TOP + .03, ESC_Y - .8, Z_TER + .12)][::-1])
    # glass tube over the open climb: portal frames every ~3.1 m, side and roof glass, edge rails, side decks
    fr, tg = b.a(g, 'steel_white'), b.a(g, 'glass')
    xf = [X_BOT - 1.2, X_IB] + [X_IB - (X_IB - TER_X1) * k / 11 for k in range(1, 12)]
    for x in xf:
        z = esc_line(x)
        for s in (-1, 1):
            wbox(fr, x - .06, x + .06, ESC_Y + s * TUBE_HW - .06, ESC_Y + s * TUBE_HW + .06, z - .12, z + TUBE_H)
        wbox(fr, x - .06, x + .06, ESC_Y - TUBE_HW - .06, ESC_Y + TUBE_HW + .06, z + TUBE_H, z + TUBE_H + .14)
    for a, c in zip(xf, xf[1:]):
        za, zc = esc_line(a), esc_line(c)
        for s in (-1, 1):
            y = ESC_Y + s * TUBE_HW
            p = [(a, y, za - .1), (c, y, zc - .1), (c, y, zc + TUBE_H - .02), (a, y, za + TUBE_H - .02)]
            tg.face(p)
            tg.face(p[::-1])
        p = [(a, ESC_Y - TUBE_HW, za + TUBE_H), (c, ESC_Y - TUBE_HW, zc + TUBE_H), (c, ESC_Y + TUBE_HW, zc + TUBE_H), (a, ESC_Y + TUBE_HW, za + TUBE_H)]
        tg.face(p)
        tg.face(p[::-1])
    for s in (-1, 1):
        y = ESC_Y + s * TUBE_HW
        G.tube(fr, [(x, y, esc_line(x) + TUBE_H + .07) for x in xf], .07, n=6, caps=True)
        G.tube(fr, [(x, y, esc_line(x) - .1) for x in xf], .06, n=6, caps=True)
        hband(b.a(g, 'panel_grey'), xf, *sorted((ESC_Y + s * .8, ESC_Y + s * TUBE_HW)), lambda x: esc_line(x) - .12)
        hband(b.a(g, 'panel_grey'), xf, *sorted((ESC_Y + s * .8, ESC_Y + s * TUBE_HW)), lambda x: esc_line(x) - .32, up=False)
    # two columns with cross-heads in the open, two hangers from the slab edge under the terrace
    for x in (118.0, 104.0):
        zt = esc_line(x) - 1.3
        wbox(b.a(g, 'concrete_light'), x - .35, x + .35, ESC_Y - .35, ESC_Y + .35, -0.45, zt - .4)
        wbox(fr, x - .3, x + .3, ESC_Y - TUBE_HW, ESC_Y + TUBE_HW, zt - .4, zt)
    for s in (-1, 1):
        x = 92.0
        G.seg_box(fr, (x, ESC_Y + s * .85, esc_line(x) + .12), (x, ESC_Y + s * .85, Z_SOF - .005), .08, .08)


def terrace(b):
    """7th-floor public terrace: slab with the escalator opening, edge upstand + glass balustrade with end posts at the
    building, drain channel inside the edge, planters with granite seat edges along the bay rail (not in the walk), a
    paving grid, and the walk from the upper comb to the east tower's bay door (guide blocks down its centre)."""
    g = 'FUJI27_podium'
    gr = b.a(g, 'granite')
    ox0, ox1, oy0, oy1 = X_TOP, OPEN_X1, ESC_Y - OPEN_HW, ESC_Y + OPEN_HW
    wbox(gr, TER_X0, ox0, TER_YS, TER_YN, Z_SOF, Z_TER)
    wbox(gr, ox1, TER_X1, TER_YS, TER_YN, Z_SOF, Z_TER)
    wbox(gr, ox0, ox1, oy1, TER_YN, Z_SOF, Z_TER, {'+z', '-z', '+y', '-y'})
    wbox(gr, ox0, ox1, TER_YS, oy0, Z_SOF, Z_TER, {'+z', '-z', '-y', '+y'})
    # slab edge: upstand (0.15 high) and an aluminium fascia on the bay face and the two ends
    up, fas = b.a(g, 'granite_warm'), b.a(g, 'alu_frame')
    zu = Z_TER + .15
    wbox(up, TER_X0, TER_X1, TER_YN - .3, TER_YN, Z_TER, zu, {'+z', '-y', '+x', '-x'})
    wbox(up, TER_X1 - .3, TER_X1, TER_YS, TER_YN - .3, Z_TER, zu, {'+z', '-x', '-y'})
    wbox(up, TER_X0, TER_X0 + .3, TER_YS, TER_YN - .3, Z_TER, zu, {'+z', '+x', '-y'})
    wbox(fas, TER_X0 - .04, TER_X1 + .04, TER_YN, TER_YN + .04, Z_SOF - .05, zu + .01)
    wbox(fas, TER_X1, TER_X1 + .04, TER_YS, TER_YN, Z_SOF - .05, zu + .01)
    wbox(fas, TER_X0 - .04, TER_X0, TER_YS, TER_YN, Z_SOF - .05, zu + .01)
    # glass balustrade on the upstand, end posts where it meets the podium edge / the east tower
    post, rail, gl = b.a(g, 'stainless'), b.a(g, 'stainless'), b.a(g, 'glass')
    edge = [(TER_X0 + .15, TER_YS + .12), (TER_X0 + .15, TER_YN - .15), (TER_X1 - .15, TER_YN - .15), (TER_X1 - .15, TER_YS + .12)]
    K.railing(post, rail, gl, edge, zu, h=1.1, spacing=1.5)
    for x, y in (edge[0], edge[-1]):
        wbox(post, x - .07, x + .07, y - .07, y + .07, zu, zu + 1.14)
    # guard round the escalator opening (the comb side stays open)
    K.railing(post, rail, gl, [(ox0 + .05, oy1 + .06), (ox1 + .06, oy1 + .06), (ox1 + .06, oy0 - .06), (ox0 + .05, oy0 - .06)], Z_TER,
              h=1.1, spacing=1.5)
    # drain channel inside the upstand (grating), bay side and east end
    drn = b.a(g, 'louver')
    wbox(drn, TER_X0 + .3, TER_X1 - .3, TER_YN - .58, TER_YN - .34, Z_TER, Z_TER + .006, {'+z'})
    wbox(drn, TER_X1 - .58, TER_X1 - .34, TER_YS + .2, TER_YN - .58, Z_TER, Z_TER + .006, {'+z'})
    # planters along the bay rail, west of the escalator zone: granite seat edge 0.45 m, low hedge inside
    seat, hedge = b.a(g, 'granite_warm'), b.a(g, 'hedge')
    py0, py1 = TER_YN - 2.6, TER_YN - .75
    x = TER_X0 + 1.5
    n_pl = 0
    while x + 6.0 <= DOOR_X - 6.0:
        x1 = x + 6.0
        for (a0, a1, c0, c1) in ((x, x1, py0, py0 + .35), (x, x1, py1 - .35, py1), (x, x + .35, py0 + .35, py1 - .35), (x1 - .35, x1, py0 + .35, py1 - .35)):
            wbox(seat, a0, a1, c0, c1, Z_TER, Z_TER + .45)
        wbox(hedge, x + .35, x1 - .35, py0 + .35, py1 - .35, Z_TER, Z_TER + .8, {'+z', '+x', '-x', '+y', '-y'})
        x += 7.5
        n_pl += 1
    # paving grid: 3.6 m bays (joints), and the walk comb -> door in lighter slabs with guide blocks
    jt = b.a(g, 'charcoal')
    zj = Z_TER + .003
    for y in (TER_YS + 3.6, TER_YS + 7.2, TER_YS + 10.8):
        wbox(jt, TER_X0 + .3, TER_X1 - .6, y - .01, y + .01, Z_TER, zj, {'+z'})
    k = 1
    while TER_X0 + 3.6 * k < TER_X1 - .6:
        xj = TER_X0 + 3.6 * k
        spans = [(TER_YS, py0 if xj < DOOR_X - 6.0 else TER_YN - .6)]
        if ox0 - 1.7 < xj < ox1 + .1:      # the opening and the escalator's upper floor plate
            spans = [(TER_YS, oy0 - .1), (oy1 + .1, TER_YN - .6)]
        for s0, s1 in spans:
            wbox(jt, xj - .01, xj + .01, s0, s1, Z_TER, zj, {'+z'})
        k += 1
    pv = b.a(g, 'slabs')
    zw = Z_TER + .006
    wx0, wx1 = DOOR_X - 1.8, DOOR_X + 1.8
    wbox(pv, wx0, X_TOP - 1.6, ESC_Y - 1.6, ESC_Y + 1.6, Z_TER, zw, {'+z'})
    wbox(pv, wx0, wx1, TER_YS, ESC_Y - 1.6, Z_TER, zw, {'+z'})
    tac = b.a(g, 'tactile')
    zt = Z_TER + .009
    tac.face([(X_TOP - 1.6, ESC_Y - .6, zt), (X_TOP - 1.6, ESC_Y + .6, zt), (X_TOP - 2.2, ESC_Y + .6, zt), (X_TOP - 2.2, ESC_Y - .6, zt)],
             uvs=[(0, .5), (1, .5), (1, 1), (0, 1)])
    tac.face([(X_TOP - 2.2, ESC_Y - .15, zt), (X_TOP - 2.2, ESC_Y + .15, zt), (DOOR_X + .15, ESC_Y + .15, zt), (DOOR_X + .15, ESC_Y - .15, zt)],
             uvs=[(0, 0), (1, 0), (1, .5), (0, .5)])
    tac.face([(DOOR_X - .3, ESC_Y + .3, zt), (DOOR_X + .3, ESC_Y + .3, zt), (DOOR_X + .3, ESC_Y - .3, zt), (DOOR_X - .3, ESC_Y - .3, zt)][::-1],
             uvs=[(0, .5), (1, .5), (1, 1), (0, 1)])
    tac.face([(DOOR_X - .15, ESC_Y - .3, zt), (DOOR_X + .15, ESC_Y - .3, zt), (DOOR_X + .15, TER_YS + .9, zt), (DOOR_X - .15, TER_YS + .9, zt)][::-1],
             uvs=[(0, 0), (1, 0), (1, .5), (0, .5)])
    tac.face([(DOOR_X - .6, TER_YS + .9, zt), (DOOR_X + .6, TER_YS + .9, zt), (DOOR_X + .6, TER_YS + .3, zt), (DOOR_X - .6, TER_YS + .3, zt)][::-1],
             uvs=[(0, .5), (1, .5), (1, 1), (0, 1)])
    # the east tower's bay door: glass pair in a frame, a canopy between the mullions, downlights
    dz = Z_TER
    wbox(b.a(g, 'glass_dark'), DOOR_X - 1.8, DOOR_X + 1.8, TER_YS - .02, TER_YS + .02, dz, dz + 3.0, {'+y'})
    fr = b.a(g, 'alu_frame')
    for xx in (DOOR_X - 1.8, DOOR_X, DOOR_X + 1.8):
        wbox(fr, xx - .06, xx + .06, TER_YS, TER_YS + .08, dz, dz + 3.0)
    for zz in (dz + 2.4, dz + 3.0):
        wbox(fr, DOOR_X - 1.86, DOOR_X + 1.86, TER_YS, TER_YS + .08, zz - .05, zz + .05)
    wbox(b.a(g, 'steel_white'), DOOR_X - 2.1, DOOR_X + 2.1, TER_YS, TER_YS + 1.6, dz + 3.7, dz + 3.86)
    for xx in (DOOR_X - 1.0, DOOR_X + 1.0):
        G.cyl(b.a(g, 'downlight'), (xx, TER_YS + .8), .16, dz + 3.69, dz + 3.7, n=10, caps=(True, False))
    return n_pl


def _X(x):
    return civic(x, 0.0, 0.0)[0]


def _Y(z):
    return civic(0.0, 0.0, z)[1]


GS_NF, GS_NR, GS_TREAD, GS_FOOT = 7, 17, .32, 3.0


def grand_stair(b):
    """Round 5 grand stair (大階段), 3F -> 7F garden, cut into the podium on the sphere's axis: a 3 m foot landing at 3F
    behind the south face (balustrade on the open side, the 3F lobby doors in its west wall), 7 flights x 17 risers with
    6 landings, granite canyon walls with an LED line rising with the flights, glass balustrades on both garden edges.
    Returns the levels for the report."""
    g = 'FUJI27_garden'
    zt, z3 = PODIUM_TOP * 1.35, GS_Y3 * 1.35
    xw, xe = _X(GS_X[0]), _X(GS_X[1])
    yh, yf = _Y(GS_Z[0]), _Y(GS_Z[1])          # head (north, -84.1) / foot face (south, -144.85)
    xc, w = (xw + xe) / 2, xe - xw
    rise = (zt - z3) / (GS_NF * GS_NR)
    run = GS_NR * GS_TREAD
    land = ((yh - yf) - GS_FOOT - GS_NF * run) / (GS_NF - 1)
    tr, side, nos = b.a(g, 'granite'), b.a(g, 'granite_warm'), b.a(g, 'nosing')
    wbox(tr, xw, xe, yf, yf + GS_FOOT, z3 - .3, z3)                     # foot landing (3F)
    prof = [(yf, z3), (yf + GS_FOOT, z3)]
    y, z = yf + GS_FOOT, z3
    for k in range(GS_NF):
        K.stair(tr, side, (xc, y), (xc, y + run), w - .1, z, z + GS_NR * rise, GS_NR, nosing_acc=nos)
        y, z = y + run, z + GS_NR * rise
        prof.append((y, z))
        if k < GS_NF - 1:
            wbox(tr, xw, xe, y, y + land, z - .3, z)
            for s in (-1, 1):                                         # planter troughs at the landing sides
                xa = xw + .15 if s < 0 else xe - 1.35
                wbox(b.a(g, 'granite_warm'), xa, xa + 1.2, y + .4, y + land - .4, z, z + .5)
                wbox(b.a(g, 'hedge'), xa + .1, xa + 1.1, y + .5, y + land - .5, z + .5, z + .85, {'+z', '+x', '-x', '+y', '-y'})
            y += land
            prof.append((y, z))
    # canyon walls from the stair line up to the garden, LED line 0.95 m above the stair line
    wall, led = b.a(g, 'granite_warm'), b.a(g, 'downlight')
    for (y0, z0), (y1, z1) in zip(prof, prof[1:]):
        b.a(g, 'granite_warm').quad((xw, y0, z0 - .3), (xw, y1, z1 - .3), (xw, y1, zt), (xw, y0, zt))
        wall.quad((xe, y1, z1 - .3), (xe, y0, z0 - .3), (xe, y0, zt), (xe, y1, zt))
        led.quad((xw + .02, y0, z0 + .9), (xw + .02, y1, z1 + .9), (xw + .02, y1, z1 + .98), (xw + .02, y0, z0 + .98))
        led.quad((xe - .02, y1, z1 + .9), (xe - .02, y0, z0 + .9), (xe - .02, y0, z0 + .98), (xe - .02, y1, z1 + .98))
    post, rail, gl = b.a(g, 'stainless'), b.a(g, 'stainless'), b.a(g, 'glass')
    for x in (xw - .2, xe + .2):
        K.railing(post, rail, gl, [(x, yf + .1), (x, yh)], zt, h=1.1, spacing=1.8)
        wbox(b.a(g, 'granite_warm'), x - .2, x + .2, yf, yh, zt, zt + .12, {'+z', '+x', '-x'})
    K.railing(post, rail, gl, [(xw + .1, yf + .12), (xe - .1, yf + .12)], z3, h=1.1, spacing=1.5)
    # 3F lobby doors in the foot landing's west wall (the "3F 大階段下" of the visitor guides)
    wbox(b.a(g, 'glass_dark'), xw + .02, xw + .06, yf + .4, yf + GS_FOOT - .4, z3, z3 + 2.6, {'+x'})
    fr = b.a(g, 'alu_frame')
    for yy in (yf + .4, yf + GS_FOOT / 2, yf + GS_FOOT - .4):
        wbox(fr, xw, xw + .1, yy - .05, yy + .05, z3, z3 + 2.6)
    wbox(fr, xw, xw + .1, yf + .35, yf + GS_FOOT - .35, z3 + 2.55, z3 + 2.7)
    return dict(width_m=round(w, 2), foot=(round(xc, 2), round(yf, 2), round(z3, 2)), head=(round(xc, 2), round(yh, 2), round(zt, 2)),
                flights=GS_NF, risers=GS_NF * GS_NR, riser_m=round(rise, 4), tread_m=GS_TREAD, landing_m=round(land, 2),
                plan_length_m=round(yh - yf, 2))


def vestibule(b, g, xf, yc, s, zt, w=8.0, d=4.0, h=3.6):
    """Glass entrance box standing out d from a tower face at x = xf (s = +1: it projects to +X): sliding door pair
    on the garden side, lit warm floor / back wall, roof slab with a lit sign band, a 2 m canopy."""
    x0, x1 = sorted((xf, xf + s * d))
    xo = xf + s * d                                   # outer (door) face
    wbox(b.a(g, 'granite_warm'), x0, x1, yc - w / 2, yc + w / 2, zt, zt + .02, {'+z'})
    wbox(b.a(g, 'interior_warm'), xf + s * .05 - .02, xf + s * .05 + .02, yc - w / 2, yc + w / 2, zt, zt + h)
    wbox(b.a(g, 'concrete_light'), x0, x1, yc - w / 2 - .2, yc + w / 2 + .2, zt + h, zt + h + .35, {'+z', '+x', '-x', '+y', '-y'})
    wbox(b.a(g, 'led_cool'), xo + s * .02 - .01, xo + s * .02 + .01, yc - w / 2 + .6, yc + w / 2 - .6, zt + h + .05, zt + h + .3)
    gl, fr = b.a(g, 'glass'), b.a(g, 'alu_frame')
    wbox(gl, xo - .01, xo + .01, yc - w / 2, yc + w / 2, zt, zt + h, {'+x', '-x'})
    for yy in (yc - w / 2, yc + w / 2):
        wbox(gl, x0, x1, yy - .01, yy + .01, zt, zt + h, {'+y', '-y'})
    for yy in (yc - w / 2, yc - 1.6, yc, yc + 1.6, yc + w / 2):
        wbox(fr, xo - .06, xo + .06, yy - .05, yy + .05, zt, zt + h)
    wbox(fr, xo - .06, xo + .06, yc - w / 2, yc + w / 2, zt + 2.5, zt + 2.6)
    ca0, ca1 = sorted((xo, xo + s * 2.0))
    wbox(b.a(g, 'steel_white'), ca0, ca1, yc - w / 2 - .4, yc + w / 2 + .4, zt + h - .2, zt + h - .05)
    for yy in (yc - 1.0, yc + 1.0):
        G.cyl(b.a(g, 'downlight'), (xo + s * 1.0, yy), .16, zt + h - .21, zt + h - .2, n=10, caps=(True, False))


def roof_garden(b):
    """Round 5: the 7F roof garden between the towers, the big white platform under the sphere in the hero shot
    (R4: one granite face, 89 x 135 m). Permanent layout only (no event stalls / stage):
      - north plaza under the sphere: a 14 m paving circle centred under the sphere, dark granite ring band, 8 granite
        benches and a ring of in-ground lights; the main axis (8 m, warm slabs) from the bay terrace to the stair head,
        joined on the terrace to the escalator's landing walk; a cross axis between two glass entrance vestibules (the
        towers' 7F lobbies: west tower east face, east tower west face);
      - four lawns with granite seat edges in the plaza's quadrants;
      - south of the plaza, either side of the stair canyon: lawn beds between a 3 m walk along each tower face and a
        3 m walk along the canyon balustrade; the podium's south edge gets a glass balustrade."""
    g = 'FUJI27_garden'
    zt = PODIUM_TOP * 1.35
    z1, z2 = zt + .006, zt + .009
    xW, xE = _X(WEST[1]), _X(EAST[0])
    yN, yS = _Y(DEPTH[0]), _Y(DEPTH[1])
    xw, xe = _X(GS_X[0]), _X(GS_X[1])
    yh = _Y(GS_Z[0])
    cx, cy = civic(SPHERE_C[0], 0.0, SPHERE_C[2])[:2]
    R = 14.0
    ax0, ax1 = cx - 4.0, cx + 4.0
    pav, warm, dark = b.a(g, 'slabs'), b.a(g, 'slabs_warm'), b.a(g, 'granite_dark')
    seat, lawn, hedge = b.a(g, 'granite_warm'), b.a(g, 'lawn'), b.a(g, 'hedge')
    n = 48
    ring = [(cx + R * math.cos(2 * math.pi * i / n), cy + R * math.sin(2 * math.pi * i / n)) for i in range(n)]
    ring2 = [(cx + (R + .8) * math.cos(2 * math.pi * i / n), cy + (R + .8) * math.sin(2 * math.pi * i / n)) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        warm.tri((cx, cy, z1), (*ring[i], z1), (*ring[j], z1))
        dark.quad((*ring[i], z2), (*ring2[i], z2), (*ring2[j], z2), (*ring[j], z2))
    for i in range(24):
        a = 2 * math.pi * (i + .5) / 24
        G.cyl(b.a(g, 'downlight'), (cx + (R + .4) * math.cos(a), cy + (R + .4) * math.sin(a)), .14, z2, z2 + .012, n=8, caps=(False, True))
    for i in range(8):
        a = 2 * math.pi * (i + .5) / 8
        p = (cx + (R - 2.2) * math.cos(a), cy + (R - 2.2) * math.sin(a))
        t = (-math.sin(a), math.cos(a), 0)
        G.box(seat, (p[0], p[1], zt + .225), (t[0] * 1.6, t[1] * 1.6, 0), (math.cos(a) * .3, math.sin(a) * .3, 0), (0, 0, .225))
    # main axis: stair head -> ring, ring -> bay terrace -> escalator walk (on the terrace, west of the R3 walk)
    wbox(warm, ax0, ax1, yh, cy - R - .9, zt, z1, {'+z'})
    wbox(warm, ax0, ax1, cy + R + .9, ESC_Y - 1.6, zt, z1, {'+z'})
    wbox(warm, ax0, DOOR_X - 1.8, ESC_Y - 1.6, ESC_Y + 1.6, zt, z1, {'+z'})
    # cross axis between the two entrances
    wbox(warm, xW, cx - R - .9, cy - 2.0, cy + 2.0, zt, z1, {'+z'})
    wbox(warm, cx + R + .9, xE, cy - 2.0, cy + 2.0, zt, z1, {'+z'})
    vestibule(b, g, xW, cy, +1, zt)
    vestibule(b, g, xE, cy, -1, zt)

    def bed(x0, x1, y0, y1, grass=True):
        if x1 - x0 < 2.0 or y1 - y0 < 2.0:
            return 0
        for (a0, a1, c0, c1) in ((x0, x1, y0, y0 + .35), (x0, x1, y1 - .35, y1), (x0, x0 + .35, y0 + .35, y1 - .35), (x1 - .35, x1, y0 + .35, y1 - .35)):
            wbox(seat, a0, a1, c0, c1, zt, zt + .45)
        wbox(lawn if grass else hedge, x0 + .35, x1 - .35, y0 + .35, y1 - .35, zt, zt + .38, {'+z'})
        return (x1 - x0) * (y1 - y0)
    area = 0.0
    # plaza quadrants (clear of the ring, the axes and a 3 m walk along the tower faces / the terrace)
    xa, xb = cx - R - 2.5, cx + R + 2.5
    for x0, x1 in ((xW + 3.0, xa), (xb, xE - 3.0)):
        area += bed(x0, x1, cy + 5.0, yN - 3.0)
        area += bed(x0, x1, yh + 1.5, cy - 5.0)
    # south strips beside the canyon: walks along tower face and canyon, beds between with 2.4 m cross paths
    for x0, x1 in ((xW, xw - .4), (xe + .4, xE)):
        wbox(pav, x0, x0 + 3.0, yS, yh, zt, z1, {'+z'})
        wbox(pav, x1 - 3.0, x1, yS, yh, zt, z1, {'+z'})
        nb = 3
        L = (yh - 1.5) - (yS + 2.0)
        for k in range(nb):
            ya = yS + 2.0 + k * L / nb
            area += bed(x0 + 3.6, x1 - 3.6, ya, ya + L / nb - 2.4, grass=(k != 1))
    post, rail, gl = b.a(g, 'stainless'), b.a(g, 'stainless'), b.a(g, 'glass')
    for x0, x1 in ((xW, xw - .4), (xe + .4, xE)):
        K.railing(post, rail, gl, [(x0, yS + .15), (x1, yS + .15)], zt, h=1.1, spacing=1.8)
    return dict(sphere_centre_xy=(round(cx, 2), round(cy, 2)), ring_r=R, axis_x=(round(ax0, 2), round(ax1, 2)), entrances_y=round(cy, 2),
                entrance_x=(round(xW, 2), round(xE, 2)), planted_m2=round(area), court=(round(xW, 2), round(xE, 2), round(yS, 2), round(yN, 2)))


def piers(b):
    fr = b.a('FUJI27_frame', 'steel_white')
    for x, z in PIERS:
        lbox(fr, x - 4.5, x + 4.5, .4, ROOF + 1.5, z - 4.5, z + 4.5)


def build(M, coll):
    """Builds the FUJI27_ objects into coll; returns (objects, stats)."""
    G.set_grid(0.0, (0.0, 0.0))
    b = K.B(M)
    podium(b)
    tower(b, *WEST, west_hole=True)
    tower(b, *EAST, door=TOWER_DOOR)
    grid(b, *WEST, west_hole=True)
    grid(b, *EAST, box=(*BRIDGE['z'], *BRIDGE['y']))
    piers(b)
    corridors(b)
    sphere(b)
    escalator(b)
    groups = {}
    for (g, role), acc in b.parts.items():
        if acc.f:
            groups.setdefault(g, []).append((g, role, acc))
    obs = []
    tm = turn_matrix()
    for g, parts in sorted(groups.items()):
        ob = K.merged_mesh(g, parts, M, coll, None)
        ob.data.transform(tm)                   # round 11: the whole building turned about the HAL223 window centre
        ob.data.update()
        obs.append(ob)
    import bpy
    e = bpy.data.objects.new('FUJI27_HAL223', None)
    e.empty_display_type = 'SINGLE_ARROW'
    e.empty_display_size = 6.0
    e.location = HAL223          # identity rotation: the Empty's -X is world -X, out of the west window (spec)
    a = math.radians(TURN_DEG)
    e['facing'] = '-X (west) out of the window; window 9.0 m wide x 4.5 m high, no mullion; 3 m clear behind'
    # round 11: the turned 2027 glass; + 0.0 so TURN_DEG 0 writes (-1.0, 0.0, 0.0), not -0.0
    e['pane_normal_2027'] = (round(-math.cos(a), 4) + 0.0, round(-math.sin(a), 4) + 0.0, 0.0)
    coll.objects.link(e)
    obs.append(e)
    return obs
