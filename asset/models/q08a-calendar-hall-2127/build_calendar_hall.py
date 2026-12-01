"""Q08-A calendar hall (design .dream-loop/q08a/Q08-A_Design.md v1.0, target 開く壁、彩る未来会堂.png, 2026-12-01): a long
hall between two light ceramic-tile towers under a thin silver roof. On one day fixed long ago by the calendar, its two
thick walls lower outward on chains like drawbridges; their inner faces are tiered seats, one bright colour a row, and
the hall becomes an open stage with two stands.

Building only (owner rule 2026-11-30): no people, stalls, trees or plaza. Streamers, flags, the stage plinth, hinges,
towers and counterweights belong to the building.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_calendar_hall.py
Writes q08a-calendar-hall-2127.blend and .glb (exported OPEN, both walls at 25 deg) next to this file. In a live Blender
(MCP) session run build_live(); pose(n_deg, s_deg) re-poses walls, chains, streamers and counterweights.

Design coordinates are BLENDER (X along the hall, sea +Y, Z up), origin on the ground at the stage centre; the GLB is
three.js (x, y up, z = -Y). Root Q08A_CALENDAR_HALL, one mesh per static role named q08a_<role>. Runtime nodes:
  q08a_wall_n / q08a_wall_s     sea (+Y) / front (-Y) wall with seats, railings and chain lugs; origin on the hinge axis
                                (0, ±6.2, 2.2). Rotation about X: 0 = closed (upright, 90 deg), ∓65 deg = open (25 deg);
                                exported open (wall_n -65, wall_s +65).
  q08a_chain_nw/_ne/_sw/_se     chains, origin at the drum's lower edge; links laid drum -> wall lug. Re-lay every frame
                                with q08a_chain_link (one link, origin at its centre, long axis +X; parked inside the
                                plinth at (0, 0, 1)) as an InstancedMesh, adding or removing links rather than stretching.
  q08a_streamer_*               streamers, children of their chain (chain-local), cloth, double-sided.
  q08a_drum_nw/_ne/_sw/_se      winch drums, origin on the drum axis (axis along X): turn with the chain length.
  q08a_counterweight_w / _e     counterweights in the towers (centre Z 4.5 open, 18.5 closed).
  q08a_flag_w / _e              ribbon flags, origin at the pole top: sway.
Only glow: cool-white roof downlights (#EEF6FF), static.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'city-kit-2127'))
from geo_helpers import Acc, T, bbox, bsolid, bsurface, lathe_z  # noqa: E402
import modules as M  # noqa: E402

TAU = math.pi * 2
OPEN, CLOSED = 25.0, 90.0
PLINTH = (18.0, 6.2, 2.0)                     # half X, half Y, height
AXIS_Y, AXIS_Z, PIN_R = 6.2, 2.2, .6
WALL_HX, WALL_H, WALL_T = 17.8, 13.0, 1.8
ROWS, ROW = 14, .9
AISLES = (-9.0, 9.0)
AISLE_W = 1.2
BEARINGS = (-14.0, -7.0, 0.0, 7.0, 14.0)
NOTCH_W, NOTCH_U = 1.2, 1.8                   # wall cut-outs over the bearings (rows 0-1)
TOWER_X, TOWER_HW, TOWER_H = 21.0, 2.25, 24.0
BEAM = (9.5, .6, 24.0, 25.6)                  # half Y, half X, z0, z1
DRUM_X, DRUM_Y, DRUM_Z, DRUM_R, DRUM_L = 19.8, 8.9, 24.8, .8, 1.05
LUG = (17.3, 13.4, 1.5)                       # chain lug: |X|, U up the wall, V into the wall
POLE = (25.6, 31.6, .15)
ROOF = (20.0, 5.0, 16.4, 16.6, 17.0)          # half X, half Y, underside, edge top, crown top
COLS = [(sx * (16.0 + dx), sy * 4.5) for sx in (-1, 1) for sy in (-1, 1) for dx in (-.45, .45)]
SCREEN_X = 18.4
LINK = dict(straight=.25, r=.16, wire=.045, pitch=.48)
CW = dict(size=(1.2, 1.2, 3.0), z_open=4.5, z_closed=18.5)

COOL = (.855, .921, 1.0, 1)                   # #EEF6FF
SEAT = ['seat_y', 'seat_c', 'seat_g', 'seat_b', 'seat_v']
CLOTH = ['cloth_y', 'cloth_c', 'cloth_g', 'cloth_b', 'cloth_v', 'cloth_p']
Q08A_ROLES = {
    'frame': ((.879, .888, .855, 1), None, 0),        # #F1F2EE white tower frame, mullions, handrails
    'tile_a': ((.520, .780, .730, 1), None, 0),       # pale aqua ceramic tile (#CFE9E4, a touch deeper to read)
    'tile_b': ((.660, .860, .780, 1), None, 0),       # mint (#E3F1EC, a touch deeper)
    'tile_c': ((.900, .905, .880, 1), None, 0),       # pearl
    'tower_glass': ((.700, .820, .880, .35), None, 0),
    'tower_in': ((.180, .190, .200, 1), None, 0),     # tower shaft lining seen through the window
    'counterweight': ((.069, .080, .095, 1), None, 0),  # #4A4F57
    'steel': ((.700, .720, .750, 1), None, 0),        # brushed beam, winches, lugs (#C9CDD2 family)
    'steel_pol': ((.780, .800, .830, 1), None, 0),    # polished drum faces, hinge pins
    'chain': ((.485, .515, .552, 1), None, 0),        # #B9BEC4
    'wall_out': ((.905, .905, .871, 1), None, 0),     # #F4F4F0 pearl-white wall skin
    'seam': ((.700, .710, .720, 1), None, 0),         # diagonal panel joints
    'seat_y': ((.905, .651, .110, 1), None, 0),       # #F4D35E
    'seat_c': ((.922, .366, .270, 1), None, 0),       # #F6A38E
    'seat_g': ((.392, .672, .168, 1), None, 0),       # #A8D672
    'seat_b': ((.262, .578, .838, 1), None, 0),       # #8CC8EC
    'seat_v': ((.485, .372, .745, 1), None, 0),       # #B9A4E0
    'riser': ((.920, .920, .900, 1), None, 0),
    'aisle': ((.700, .700, .680, 1), None, 0),
    'stage': ((.600, .450, .280, 1), None, 0),        # light oak stage floor
    'plinth': ((.620, .620, .600, 1), None, 0),       # light grey stone plinth and steps
    'bearing': ((.120, .130, .140, 1), None, 0),
    'roof': ((.807, .823, .838, 1), None, 0),         # #E8EAEC silver-white
    'roof_under': ((.880, .890, .900, 1), None, 0),
    'downlight': (COOL, COOL, 4.0),
    'glass': ((.780, .860, .900, .22), None, 0),      # end screens, doors
    'rail_glass': ((.850, .920, .950, .18), None, 0),
    'cloth_y': ((.905, .651, .110, 1), None, 0), 'cloth_c': ((.922, .366, .270, 1), None, 0),
    'cloth_g': ((.392, .672, .168, 1), None, 0), 'cloth_b': ((.262, .578, .838, 1), None, 0),
    'cloth_v': ((.485, .372, .745, 1), None, 0), 'cloth_p': ((.930, .392, .578, 1), None, 0),   # #F7A8C8
}
ROUGH = {'frame': .35, 'tile_a': .25, 'tile_b': .25, 'tile_c': .25, 'tower_glass': .05, 'steel': .3, 'steel_pol': .15,
         'chain': .35, 'wall_out': .35, 'stage': .55, 'plinth': .75, 'roof': .3, 'roof_under': .4, 'glass': .05,
         'rail_glass': .05, 'counterweight': .4, **{s: .6 for s in SEAT}, **{c: .8 for c in CLOTH}}
METAL = {'tile_a': .1, 'tile_b': .1, 'tile_c': .1, 'steel': .8, 'steel_pol': 1.0, 'chain': 1.0, 'roof': .6,
         'counterweight': .7}
SMOOTH = {'steel_pol': 40, 'chain': 60, 'roof': 30, **{c: 60 for c in CLOTH}}
DOUBLE = ('tower_glass', 'glass', 'rail_glass', *CLOTH)


# ---------------------------------------------------------------- helpers (Blender coordinates)

def box3(acc, c, ax, ay, az):
    """Box from centre c and three half-extent vectors."""
    verts = [tuple(c[i] + sa * ax[i] + sb * ay[i] + sc * az[i] for i in range(3))
             for sc in (-1, 1) for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bsolid(acc, verts, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def lathe_x(acc, cy, cz, prof, n, closed=True):
    """Solid of revolution about an X-parallel axis through (cy, cz); prof = (x, r) closed loop (or open surface)."""
    verts = []
    for x, r in prof:
        verts += [(x, cy + r * math.cos(TAU * i / n), cz + r * math.sin(TAU * i / n)) for i in range(n)]
    m = len(prof)
    faces = [(a * n + i, a * n + (i + 1) % n, ((a + 1) % m) * n + (i + 1) % n, ((a + 1) % m) * n + i)
             for a in range(m if closed else m - 1) for i in range(n)]
    if closed:
        bsolid(acc, verts, faces)
    else:
        bsurface(acc, verts, faces, lambda c: (0, c[1] - cy, c[2] - cz))


def cyl_x(acc, x0, x1, cy, cz, r, n=16):
    lathe_x(acc, cy, cz, [(x0, .001), (x0, r), (x1, r), (x1, .001)], n)


def unit(v):
    m = math.sqrt(sum(c * c for c in v)) or 1
    return tuple(c / m for c in v)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def quad(acc, pts, want):
    bsurface(acc, pts, [(0, 1, 2, 3)], lambda c: want)


# ---------------------------------------------------------------- the walls (built in wall-local, closed orientation)

def wall_axes(s, theta):
    """World unit vectors up the wall (u) and into the wall (v) at angle theta (deg); s = +1 sea, -1 front."""
    t = math.radians(theta)
    return (0, s * math.cos(t), math.sin(t)), (0, s * math.sin(t), -math.cos(t))


def wall_point(s, theta, x, U, V):
    u, v = wall_axes(s, theta)
    return (x, s * AXIS_Y + U * u[1] + V * v[1], AXIS_Z + U * u[2] + V * v[2])


def profile(start_row=0):
    """Wall cross-section loop in (U, V) with the role of each edge: sawtooth treads/risers that are level at 25 deg."""
    t = math.radians(OPEN)
    a = ROW * math.cos(t)
    q = (a * math.cos(t), a * math.sin(t))
    pts, roles = [], []
    for i in range(start_row, ROWS):
        pts.append((ROW * i, 0.0))
        roles.append(('tread', i))
        pts.append((ROW * i + q[0], q[1]))
        roles.append(('riser', i))
    pts += [(ROW * ROWS, 0.0), (WALL_H, 0.0), (WALL_H, WALL_T), (ROW * start_row, WALL_T)]
    roles += [('margin', None), ('top', None), ('outer', None), ('bottom', None)]
    return pts, roles


def wall_segments():
    """X spans of a wall: (x0, x1, notched?) with notches over the bearings."""
    cuts = sorted(BEARINGS)
    spans, x = [], -WALL_HX
    for b in cuts:
        spans.append((x, b - NOTCH_W / 2, False))
        spans.append((b - NOTCH_W / 2, b + NOTCH_W / 2, True))
        x = b + NOTCH_W / 2
    spans.append((x, WALL_HX, False))
    return spans


def seat_spans(x0, x1):
    """Split an X span at the aisles: (x0, x1, is_aisle)."""
    marks = sorted({x0, x1, *[a + d for a in AISLES for d in (-AISLE_W / 2, AISLE_W / 2) if x0 < a + d < x1]})
    out = []
    for a, b in zip(marks, marks[1:]):
        mid = (a + b) / 2
        out.append((a, b, any(abs(mid - c) < AISLE_W / 2 for c in AISLES)))
    return out


def build_wall(parts, s):
    """One wall in its local frame (closed, origin on the hinge axis): local (x, s*V, U)."""
    L = lambda x, U, V: (x, s * V, U)
    for x0, x1, notched in wall_segments():
        pts, roles = profile(2 if notched else 0)
        n = len(pts)
        for xa, xb, aisle in seat_spans(x0, x1):
            for k in range(n):
                (U0, V0), (U1, V1) = pts[k], pts[(k + 1) % n]
                kind, row = roles[k]
                if kind == 'tread':
                    role = 'aisle' if aisle else SEAT[row % 5]
                else:
                    role = 'riser' if kind in ('riser', 'margin') else 'wall_out'
                quad(parts[role], [L(xa, U0, V0), L(xb, U0, V0), L(xb, U1, V1), L(xa, U1, V1)],
                     _wall_want(s, k, pts))
        for xe, sign in ((x0, -1), (x1, 1)):                                     # end caps (concave polygon)
            bsurface(parts['wall_out'], [L(xe, U, V) for U, V in pts], [tuple(range(n))], lambda c, sg=sign: (sg, 0, 0))
    # Diagonal panel joints on the outer face and one horizontal joint.
    for x0 in [-WALL_HX - WALL_H + 4.0 * k for k in range(13)]:
        a = (max(-WALL_HX, x0), max(-WALL_HX, x0) - x0)
        b = (min(WALL_HX, x0 + WALL_H), min(WALL_HX, x0 + WALL_H) - x0)
        if b[0] - a[0] < .5:
            continue
        c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        ln = math.dist(a, b)
        box3(parts['seam'], L(c[0], c[1], WALL_T + .015), (ln / 2 * .7071, 0, ln / 2 * .7071), (0, s * .015, 0),
             (-.05 * .7071, 0, .05 * .7071))
    box3(parts['seam'], L(0, WALL_H / 2, WALL_T + .015), (WALL_HX, 0, 0), (0, s * .015, 0), (0, 0, .05))
    # Railings, upright when open: along the top (stopping short of the chain lugs) and up both ends.
    t = math.radians(OPEN)
    r = (math.sin(t), -math.cos(t))                                             # (dU, dV) of world-vertical at 25 deg
    U0, H = ROW * ROWS + .2, 1.1
    top = (U0 + H * r[0], H * r[1])
    quad(parts['rail_glass'], [L(-16.6, U0, 0), L(16.6, U0, 0), L(16.6, *top), L(-16.6, *top)], (0, -s, 0))
    box3(parts['frame'], L(0, top[0], top[1]), (16.6, 0, 0), (0, s * .04, 0), (0, 0, .04))
    for xe in (-WALL_HX + .2, WALL_HX - .2):
        Ue = 11.4
        quad(parts['rail_glass'], [L(xe, 0, 0), L(xe, Ue, 0), L(xe, Ue + H * r[0], H * r[1]), L(xe, H * r[0], H * r[1])],
             (1, 0, 0))
        a, b = L(xe, H * r[0], H * r[1]), L(xe, Ue + H * r[0], H * r[1])
        c = tuple((a[i] + b[i]) / 2 for i in range(3))
        h = tuple((b[i] - a[i]) / 2 for i in range(3))
        side = unit(cross(h, (1, 0, 0)))
        box3(parts['frame'], c, h, (.04, 0, 0), tuple(.04 * w for w in side))
    # Chain lugs at the top outer corners.
    for sx in (-1, 1):
        x = sx * LUG[0]
        box3(parts['steel'], L(x, WALL_H + .15, 1.5), (.25, 0, 0), (0, s * .3, 0), (0, 0, .35))
        cyl_x(parts['steel'], x - .3, x + .3, s * LUG[2], LUG[1], .18, 12)


def _wall_want(s, k, pts):
    """Outward normal (wall-local) of profile edge k, from the loop's winding (the sawtooth defeats a centroid test)."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    (U0, V0), (U1, V1) = pts[k], pts[(k + 1) % n]
    nu, nv = (V1 - V0), -(U1 - U0)                                              # right of the edge: outward if CCW
    if area < 0:
        nu, nv = -nu, -nv
    return (0, s * nv, nu)


# ---------------------------------------------------------------- chains, drums, streamers, flags

def drum_centre(sx, s):
    return (sx * DRUM_X, s * DRUM_Y, DRUM_Z)


def chain_ends(sx, s, theta):
    """Chain start (drum lower edge) and end (wall lug eye) in world coordinates at wall angle theta."""
    d = drum_centre(sx, s)
    return (d[0], d[1], d[2] - DRUM_R), wall_point(s, theta, sx * LUG[0], LUG[1], LUG[2])


def link_template(acc, c=(0, 0, 0), ax=(1, 0, 0), ay=(0, 1, 0), n_wire=4):
    """One stadium link centred c, long axis ax, ring plane (ax, ay)."""
    az = cross(ax, ay)
    st, r, w = LINK['straight'] / 2, LINK['r'], LINK['wire']
    path = []
    for k in range(6):                                                          # +x end
        a = -math.pi / 2 + math.pi * k / 5
        path.append((st + r * math.cos(a), r * math.sin(a)))
    for k in range(6):                                                          # -x end
        a = math.pi / 2 + math.pi * k / 5
        path.append((-st + r * math.cos(a), r * math.sin(a)))
    m = len(path)
    verts = []
    for i, (px, py) in enumerate(path):
        nx, ny = path[(i + 1) % m][0] - path[i - 1][0], path[(i + 1) % m][1] - path[i - 1][1]
        ln = math.hypot(nx, ny)
        ox, oy = ny / ln, -nx / ln                                              # outward in the ring plane
        if ox * px + oy * py < 0:
            ox, oy = -ox, -oy
        for j in range(n_wire):
            g = TAU * j / n_wire + math.pi / 4
            e = (math.cos(g) * w, math.sin(g) * w)                              # (along outward, along az)
            q = (px + ox * e[0], py + oy * e[0], e[1])
            verts.append(tuple(c[i] + q[0] * ax[i] + q[1] * ay[i] + q[2] * az[i] for i in range(3)))
    faces = [(i * n_wire + j, i * n_wire + (j + 1) % n_wire, ((i + 1) % m) * n_wire + (j + 1) % n_wire,
              ((i + 1) % m) * n_wire + j) for i in range(m) for j in range(n_wire)]
    bsolid(acc, verts, faces)


def chain_links(acc, p0, p1):
    """Links from p0 to p1 in coordinates relative to p0 (alternating 90 deg), never stretched."""
    d = tuple(p1[i] - p0[i] for i in range(3))
    ln = math.sqrt(sum(c * c for c in d))
    ax = unit(d)
    e1 = unit(cross(ax, (1, 0, 0)))
    e2 = cross(ax, e1)
    n = max(1, int(ln / LINK['pitch']))
    for k in range(n):
        c = tuple(ax[i] * LINK['pitch'] * (k + .5) for i in range(3))
        link_template(acc, c, ax, e1 if k % 2 == 0 else e2)
    return n


def streamers(parts, p0, p1, seed):
    """5-6 cloth streamers tied along the chain (relative to p0), hanging with a little wave and drift."""
    d = tuple(p1[i] - p0[i] for i in range(3))
    count = 5 + seed % 2
    for k in range(count):
        f = .18 + .62 * k / (count - 1)
        c = tuple(d[i] * f for i in range(3))
        ln = 1.5 + 1.0 * ((seed * 7 + k * 3) % 5) / 4
        role = CLOTH[(seed + k) % len(CLOTH)]
        rows = []
        for j in range(6):
            g = j / 5
            dx = .35 * g + .12 * math.sin(g * 5 + k + seed)
            rows.append([(c[0] + dx + sg * .17, c[1] + .05 * math.sin(g * 4 + k), c[2] - .05 - ln * g) for sg in (-1, 1)])
        verts = [p for row in rows for p in row]
        faces = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(5)]
        bsurface(parts[role], verts, faces, lambda q: (0, 1, 0))


def flag(parts, top, seed, wind=(.35, .94)):
    """Five long ribbons streaming downwind (mostly toward the sea, so the plan stays inside 48 m) from the pole top,
    relative to the attach point."""
    dx, dy = wind
    px, py = -dy, dx                                                            # sideways, for the flutter
    for k in range(5):
        role = CLOTH[(seed + k) % len(CLOTH)]
        ln = 4.0 + 1.2 * ((k * 2 + seed) % 3)
        z0 = -k * .28
        rows = []
        for j in range(9):
            g = j / 8
            a = ln * g
            side = .3 * math.sin(g * 4 + k * 1.3) * g
            z = z0 + .45 * math.sin(g * 6 + k) * g - .6 * g
            rows.append([(a * dx + side * px, a * dy + side * py, z + sg * .16) for sg in (-1, 1)])
        verts = [p for row in rows for p in row]
        faces = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(8)]
        bsurface(parts[role], verts, faces, lambda q: (px, py, 0))


def drum(parts):
    """Drum about a local X axis: polished barrel, flanges with spokes, a few wound chain turns."""
    h = DRUM_L / 2
    cyl_x(parts['steel_pol'], -h, h, 0, 0, DRUM_R, 24)
    for x in (-h - .06, h + .06):
        cyl_x(parts['steel'], x - .05, x + .05, 0, 0, DRUM_R + .18, 24)
        for k in range(3):                                                      # spokes show the turn
            a = TAU * k / 3
            box3(parts['steel'], (x + (.06 if x > 0 else -.06), .5 * math.cos(a), .5 * math.sin(a)),
                 (.02, 0, 0), (0, .45 * math.cos(a), .45 * math.sin(a)), (0, -.06 * math.sin(a), .06 * math.cos(a)))
    for k in range(4):
        x = -h + .2 + k * .22
        lathe_x(parts['chain'], 0, 0, [(x - .05, DRUM_R), (x - .05, DRUM_R + .07), (x + .05, DRUM_R + .07),
                                      (x + .05, DRUM_R)], 20)


# ---------------------------------------------------------------- static parts

def plinth(ctx):
    a = ctx.a
    hx, hy, h = PLINTH
    bbox(a['plinth'], (0, 0, (h - .05) / 2), (2 * hx, 2 * hy, h - .05))
    bbox(a['stage'], (0, 0, h - .025), (2 * hx, 2 * hy, .05))
    for sx in (-1, 1):
        bbox(a['plinth'], (sx * (hx + .375), 0, (h - .05) / 2), (.75, 2 * TOWER_HW + .3, h - .05))   # landing to the tower
        bbox(a['stage'], (sx * (hx + .375), 0, h - .025), (.75, 2 * TOWER_HW + .3, .05))
        for sy in (-1, 1):
            y0, y1 = sy * (TOWER_HW + .15), sy * hy
            yc, yw = (y0 + y1) / 2, abs(y1 - y0)
            bbox(a['plinth'], (sx * (hx + .5), yc, (h - .05) / 2), (1.0, yw, h - .05))          # landing under the screen
            bbox(a['stage'], (sx * (hx + .5), yc, h - .025), (1.0, yw, .05))
            for k in range(12):                                                  # 12 steps down outward
                x0 = hx + 1.0 + .3 * k
                top = h - h / 12 * (k + 1)
                bbox(a['plinth'], (sx * (x0 + .15), yc, top / 2), (.3, yw, top))
            for yy in (y1 - sy * .1,):                                           # handrail on the outer side
                p0, p1 = (sx * (hx + 1.0), yy, h + 1.0), (sx * (hx + 4.6), yy, 1.0)
                c = tuple((p0[i] + p1[i]) / 2 for i in range(3))
                hv = tuple((p1[i] - p0[i]) / 2 for i in range(3))
                box3(a['frame'], c, hv, (0, .03, 0), tuple(.03 * w for w in unit(cross(hv, (0, 1, 0)))))
                for f in (0, .5, 1):
                    q = tuple(p0[i] + (p1[i] - p0[i]) * f for i in range(3))
                    bbox(a['frame'], (q[0], q[1], q[2] - .5), (.05, .05, 1.0))


def hinges(ctx):
    a = ctx.a
    for s in (-1, 1):
        y = s * AXIS_Y
        cyl_x(a['steel_pol'], -WALL_HX, WALL_HX, y, AXIS_Z, PIN_R, 20)
        for b in BEARINGS:
            bbox(a['bearing'], (b, s * 6.15, AXIS_Z / 2), (.9, .9, AXIS_Z))
            cyl_x(a['bearing'], b - .45, b + .45, y, AXIS_Z, .85, 20)


def tower(ctx, sx):
    a = ctx.a
    cx, hw, H = sx * TOWER_X, TOWER_HW, TOWER_H
    bbox(a['frame'], (cx, 0, .2), (2 * hw + .4, 2 * hw + .4, .4))
    for ox in (-1, 1):
        for oy in (-1, 1):
            bbox(a['frame'], (cx + ox * (hw - .2), oy * (hw - .2), H / 2), (.4, .4, H))
    faces = [((1, 0), (0, 1)), ((-1, 0), (0, -1)), ((0, 1), (-1, 0)), ((0, -1), (1, 0))]   # (normal, along)
    for (nx, ny), (ux, uy) in faces:
        window = ny != 0
        for i in range(6):
            for j in range(32):
                s0, s1 = -hw + .75 * i, -hw + .75 * (i + 1)
                z0, z1 = .4 + j * .74, .4 + (j + 1) * .74
                if window and i in (2, 3) and 3 <= z0 and z1 <= 21.5:
                    continue
                role = ('tile_a', 'tile_b', 'tile_c')[(i * 7 + j * 3 + (i * j) % 5 + (sx > 0)) % 3]
                p = lambda s, z: (cx + nx * hw + ux * s, ny * hw + uy * s, z)
                quad(a[role], [p(s0 + .02, z0 + .02), p(s1 - .02, z0 + .02), p(s1 - .02, z1 - .02), p(s0 + .02, z1 - .02)],
                     (nx, ny, 0))
        if window:
            p = lambda s, z, d=0: (cx + ux * s, ny * (hw - d), z)
            quad(a['tower_glass'], [p(-.75, 3), p(.75, 3), p(.75, 21.5), p(-.75, 21.5)], (0, ny, 0))
            for s in (-.75, .75):
                bbox(a['frame'], (cx + ux * s, ny * (hw + .05), 12.25), (.12 if ux else .12, .12, 18.5))
        for lv in range(7):                                                      # ring beams
            z = min(H - .15, .4 + lv * 3.95)
            bbox(a['frame'], (cx + nx * (hw + .05), ny * (hw + .05), z), _ring_size(nx, ny))
        for lv in range(6):                                                      # X braces per bay
            z0, z1 = .4 + lv * 3.95, .4 + (lv + 1) * 3.95
            for d in (-1, 1):
                if window and lv in range(1, 5):
                    continue
                p0 = (cx + nx * (hw + .08) + ux * -d * (hw - .3), ny * (hw + .08) + uy * -d * (hw - .3), z0 + .2)
                p1 = (cx + nx * (hw + .08) + ux * d * (hw - .3), ny * (hw + .08) + uy * d * (hw - .3), z1 - .2)
                c = tuple((p0[i] + p1[i]) / 2 for i in range(3))
                h = tuple((p1[i] - p0[i]) / 2 for i in range(3))
                side = unit(cross(h, (nx, ny, 0)))
                box3(a['frame'], c, h, tuple(.08 * w for w in side), (nx * .07, ny * .07, 0))
    # Shaft lining (inward faces) for the windows.
    li = hw - .35
    for (nx, ny), (ux, uy) in faces:
        p = lambda s, z: (cx + nx * li + ux * s, ny * li + uy * s, z)
        quad(a['tower_in'], [p(-li, .4), p(li, .4), p(li, H), p(-li, H)], (-nx, -ny, 0))
    # Top: beam along Y, knee braces, cap, flag pole.
    hy, hx, z0, z1 = BEAM
    bbox(a['steel'], (cx, 0, (z0 + z1) / 2), (2 * hx, 2 * hy, z1 - z0))
    for s in (-1, 1):
        p0, p1 = (cx, s * (hw - .2), 20.0), (cx, s * 6.5, z0)
        c = tuple((p0[i] + p1[i]) / 2 for i in range(3))
        h = tuple((p1[i] - p0[i]) / 2 for i in range(3))
        box3(a['steel'], c, h, (.25, 0, 0), tuple(.25 * w for w in unit(cross(h, (1, 0, 0)))))
        cyl_x(a['steel'], sx * (DRUM_X + DRUM_L / 2 + .1), sx * (TOWER_X - hx), s * DRUM_Y, DRUM_Z, .15, 10)   # drum axle
        bbox(a['steel'], (sx * (TOWER_X - hx - .05), s * DRUM_Y, DRUM_Z), (.1, .7, .7))                 # bearing plate
    bbox(a['frame'], (cx, 0, z1 + .2), (1.4, 1.4, .4))
    lathe_z(a['frame'], cx, 0, [(.001, z1 + .4), (POLE[2], z1 + .4), (POLE[2], POLE[1]), (.001, POLE[1])], 10)
    M.ell(a['steel_pol'], T((cx, 0, POLE[1] + .15)), (.22, 0, 0), (0, .22, 0), (0, 0, .22), 10, 6)


def _ring_size(nx, ny):
    return (.3, 4.5 + .4, .3) if nx else (4.5 + .4, .3, .3)


def roof(ctx):
    a = ctx.a
    hx, hy, zb, ze, zc = ROOF
    n = 12
    top = [(hy - 2 * hy * k / n, ze + (zc - ze) * (1 - ((hy - 2 * hy * k / n) / hy) ** 2)) for k in range(n + 1)]
    for xs in ((-hx, hx),):
        x0, x1 = xs
        for (y0, z0_), (y1, z1_) in zip(top, top[1:]):
            quad(a['roof'], [(x0, y0, z0_), (x1, y0, z0_), (x1, y1, z1_), (x0, y1, z1_)], (0, 0, 1))
        quad(a['roof_under'], [(x0, -hy, zb), (x1, -hy, zb), (x1, hy, zb), (x0, hy, zb)], (0, 0, -1))
        for s in (-1, 1):
            quad(a['roof'], [(x0, s * hy, zb), (x1, s * hy, zb), (x1, s * hy, ze), (x0, s * hy, ze)], (0, s, 0))
        for x, sg in ((x0, -1), (x1, 1)):
            loop = [(x, -hy, zb), (x, hy, zb)] + [(x, y, z) for y, z in top]
            bsurface(a['roof'], loop, [tuple(range(len(loop)))], lambda c, g=sg: (g, 0, 0))
    for x in [-18 + 4 * k for k in range(10)]:
        for y in (-2.5, 2.5):
            lathe_z(a['downlight'], x, y, [(.001, zb - .03), (.2, zb - .03), (.2, zb - .005), (.001, zb - .005)], 12)
    for x, y in COLS:
        lathe_z(a['frame'], x, y, [(.001, PLINTH[2]), (.175, PLINTH[2]), (.175, zb), (.001, zb)], 12)


def screens(ctx):
    """End glass screens at X ±18.4 beside each tower, with white mullions and a double door each."""
    a = ctx.a
    z0, z1 = PLINTH[2], 15.2
    for sx in (-1, 1):
        x = sx * SCREEN_X
        for sy in (-1, 1):
            y0, y1 = sy * TOWER_HW, sy * AXIS_Y
            quad(a['glass'], [(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], (sx, 0, 0))
            for k in range(5):
                y = y0 + (y1 - y0) * k / 4
                bbox(a['frame'], (x, y, (z0 + z1) / 2), (.1, .1, z1 - z0))
            for z in (z0 + .05, 5.0, 10.0, z1):
                bbox(a['frame'], (x, (y0 + y1) / 2, z), (.1, abs(y1 - y0), .1))
            yc = (y0 + y1) / 2
            for y in (yc - 1.0, yc, yc + 1.0):                                    # double door
                bbox(a['frame'], (x + sx * .03, y, z0 + 1.5), (.08, .08, 3.0))
            bbox(a['frame'], (x + sx * .03, yc, z0 + 3.0), (.08, 2.1, .1))


# ---------------------------------------------------------------- assembly

def build_static(ctx):
    plinth(ctx)
    hinges(ctx)
    for sx in (-1, 1):
        tower(ctx, sx)
    roof(ctx)
    screens(ctx)


CHAINS = {'nw': (-1, 1), 'ne': (1, 1), 'sw': (-1, -1), 'se': (1, -1)}
WALLS = {'n': 1, 's': -1}


def make_objects(bpy, root, n_deg=OPEN, s_deg=OPEN):
    from geo_helpers import finish_mesh, material
    import bmesh
    mats = {}

    def mat(role):
        if role not in mats:
            rgba, emit, strength = Q08A_ROLES[role] if role in Q08A_ROLES else M.ROLES[role]
            m = material('q08a_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
            bsdf = next(nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED')
            bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
            if role in DOUBLE:
                m.use_backface_culling = False
            mats[role] = m
        return mats[role]

    def multi(name, parts, parent, location=(0, 0, 0)):
        """One object from several role accumulators (one material slot each)."""
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        order = [k for k, acc in parts.items() if acc.v]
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
        ob = bpy.data.objects.new(name, me)
        ob.location = location
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = parent
        return ob

    roles = [*M.ROLES, *Q08A_ROLES]
    import random
    ctx = M.Ctx({k: Acc() for k in roles}, random.Random(2127))
    build_static(ctx)
    tris, per = 0, {}

    def count(ob):
        nonlocal tris
        n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        per[ob.name] = n
        tris += n

    for role, acc in ctx.a.items():
        if acc.v:
            ob = finish_mesh('q08a_' + role, acc, mat(role), SMOOTH.get(role, 30))
            bpy.context.scene.collection.objects.link(ob)
            ob.parent = root
            count(ob)
    for key, s in WALLS.items():
        parts = {k: Acc() for k in Q08A_ROLES}
        build_wall(parts, s)
        ob = multi(f'q08a_wall_{key}', parts, root, (0, s * AXIS_Y, AXIS_Z))
        count(ob)
    for key, (sx, s) in CHAINS.items():
        parts = {'steel': Acc(), 'steel_pol': Acc(), 'chain': Acc()}
        drum(parts)
        count(multi(f'q08a_drum_{key}', parts, root, drum_centre(sx, s)))
        ch = bpy.data.objects.new(f'q08a_chain_{key}', bpy.data.meshes.new(f'q08a_chain_{key}'))
        bpy.context.scene.collection.objects.link(ch)
        ch.parent = root
        st = bpy.data.objects.new(f'q08a_streamer_{key}', bpy.data.meshes.new(f'q08a_streamer_{key}'))
        bpy.context.scene.collection.objects.link(st)
        st.parent = ch
    tpl = {'chain': Acc()}
    link_template(tpl['chain'])
    count(multi('q08a_chain_link', tpl, root, (0, 0, 1.0)))
    for key, sx in (('w', -1), ('e', 1)):
        cw = {'counterweight': Acc()}
        sz = CW['size']
        bbox(cw['counterweight'], (0, 0, 0), sz)
        count(multi(f'q08a_counterweight_{key}', cw, root, (sx * TOWER_X, 0, CW['z_open'])))
        fl = {c: Acc() for c in CLOTH}
        flag(fl, (0, 0, 0), 3 if sx < 0 else 0)
        count(multi(f'q08a_flag_{key}', fl, root, (sx * TOWER_X, 0, POLE[1] - .2)))
    pose(bpy, n_deg, s_deg, mats=mat)
    for key in CHAINS:
        for nm in (f'q08a_chain_{key}', f'q08a_streamer_{key}'):
            count(bpy.data.objects[nm])
    return tris, per


def pose(bpy, n_deg, s_deg, mats=None):
    """Pose walls, re-lay chains and streamers, move counterweights for wall angles n_deg (sea) and s_deg (front)."""
    from geo_helpers import finish_mesh
    import bmesh
    ang = {'n': n_deg, 's': s_deg}
    for key, s in WALLS.items():
        bpy.data.objects[f'q08a_wall_{key}'].rotation_euler = (math.radians(-s * (90 - ang[key])), 0, 0)
    for key, (sx, s) in CHAINS.items():
        theta = ang['n' if s > 0 else 's']
        p0, p1 = chain_ends(sx, s, theta)
        ch = bpy.data.objects[f'q08a_chain_{key}']
        st = bpy.data.objects[f'q08a_streamer_{key}']
        acc = Acc()
        chain_links(acc, p0, p1)
        _swap_mesh(bpy, ch, {'chain': acc}, mats)
        parts = {c: Acc() for c in CLOTH}
        streamers(parts, p0, p1, sum(map(ord, key)))
        _swap_mesh(bpy, st, parts, mats)
        ch.location = p0
    for key, sx in (('w', -1), ('e', 1)):
        f = (sum(ang.values()) / 2 - OPEN) / (CLOSED - OPEN)
        bpy.data.objects[f'q08a_counterweight_{key}'].location.z = CW['z_open'] + (CW['z_closed'] - CW['z_open']) * f


def _swap_mesh(bpy, ob, parts, mats):
    from geo_helpers import finish_mesh
    import bmesh
    me = bpy.data.meshes.new(ob.name)
    bm = bmesh.new()
    order = [k for k, acc in parts.items() if acc.v]
    for idx, k in enumerate(order):
        m = mats(k) if mats else bpy.data.materials.get('q08a_' + k)
        tmp = finish_mesh('tmp', parts[k], m, SMOOTH.get(k, 30))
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
        me.materials.append(mats(k) if mats else bpy.data.materials.get('q08a_' + k))
    old = ob.data
    ob.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)


def summary(per):
    return dict(sorted(per.items(), key=lambda kv: -kv[1])[:16])


def build_live():
    import bpy
    for ob in list(bpy.data.objects):
        if ob.name.startswith(('Q08A_', 'q08a_')):
            bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials):
        for d in list(coll):
            if d.name.startswith(('q08a_', 'tmp')) and d.users == 0:
                coll.remove(d)
    root = bpy.data.objects.new('Q08A_CALENDAR_HALL', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    print('@@LIVE@@', {'tris': tris, 'top': summary(per)})
    return tris, per


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new('Q08A_CALENDAR_HALL', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    blend = os.path.join(HERE, 'q08a-calendar-hall-2127.blend')
    glb = os.path.join(HERE, 'q08a-calendar-hall-2127.glb')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [root, *root.children_recursive]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_materials='EXPORT', export_animations=False,
                              export_cameras=False, export_lights=False, export_extras=False)
    print('@@BUILD@@', {'tris': tris, 'glb_bytes': os.path.getsize(glb), 'top': summary(per)})


if __name__ == '__main__':
    main()
