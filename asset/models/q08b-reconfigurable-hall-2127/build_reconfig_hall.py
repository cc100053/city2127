"""Q08-B reconfigurable hall (design .dream-loop/q08b/Q08-B_Design.md v1.0, target 殻は動かず、中の床と壁が組み替わる大広間.png,
2026-12-03): a low, flat oval hall. Its thick white band and glass roof never move; inside, floor panels rise into a
seating fan round a stage, and walls hung from ceiling rails slide to cut the east third into small rooms. The city
system sets the plan each day from the bookings.

Building only (owner rule 2026-11-30): no people, trees, plaza or sea. The market stalls, room tables and chairs, the
lounge benches and the gallery machinery belong to the hall.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_reconfig_hall.py
Writes q08b-reconfigurable-hall-2127.blend and .glb (exported in TODAY's plan) next to this file. In a live Blender (MCP)
session run build_live(); apply(bpy, state_at(t)) or apply(bpy, STATES[name]) re-poses the moving parts.

Design coordinates are BLENDER (X along the long axis, sea +Y, Z up), origin on the ground at the oval's centre; the GLB
is three.js (x, y up, z = -Y). West (-X) seating, middle market, east (+X) rooms. Root Q08B_RECONFIG_HALL; static groups
q08b_shell, _gallery, _floor, _roof, _roof_glass (glass only, its own material), _rails, _room_rows, _stalls, _furniture,
_doors. Runtime nodes (translation only, never rotation; not merged with the static meshes):
  q08b_stage                   stage; origin bottom centre (-17, 0, skirt foot). Z 0 (down, top 0.15) <-> +0.9 (top
                               1.05); exported up (origin Z -0.35).
  q08b_panel_r{i}_{k}          40 floor panels, row i 0-7 out from the stage, k 0-4 from -Y to +Y (1 and 3 are aisles).
                               Origin at the footprint centroid on the skirt foot. Z 0 (flush, top 0.15) <-> +0.42(i+1);
                               exported up (origin Z -0.35).
  q08b_panel_r7_{k}_rail,      railings, children of their panel: row 7's back edge and the fan's two side edges (k 0, 4).
  q08b_panel_r{i}_{0|4}_rail   Local Z 0 = up (exported) <-> -1.15 = sunk inside the panel.
  q08b_panel_r{i}_{1|3}_step   aisle half-step filler, child of its aisle panel: local Z 0 = two 0.21 m steps (exported)
                               <-> +0.21 = flush with the panel top (flat floor). Design addition (handoff).
  q08b_wall_n1..n4, _s1..s4    north (+Y) / south (-Y) sliding walls with their trolley; origin at the wall's bottom
                               centre (x, +-4.8, 0.2); X only. Exported at x 6.0, 9.6, 13.4, 17.0.
Only glow: the band's two base lines (#BFE0FF) and the gallery ceiling strip (#EEF6FF), static.
"""
import bisect
import math
import os
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
for _p in (MODELS, os.path.join(MODELS, 'city-kit-2127'), os.path.join(MODELS, 'q08a-calendar-hall-2127')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
from geo_helpers import Acc, bbox, bsolid, bsurface, lathe_z  # noqa: E402
from build_calendar_hall import box3, cross, quad, unit  # noqa: E402  (Q08-A helpers, same lot)

NAME = 'q08b-reconfigurable-hall-2127'
ROOT = 'Q08B_RECONFIG_HALL'
TAU = math.pi * 2

# ---------------------------------------------------------------- dimensions (Blender metres, design section 2)
A_OUT, B_OUT, BAND = 23.5, 17.0, 2.0          # band outer semi-axes and depth
A_IN, B_IN = A_OUT - BAND, B_OUT - BAND       # inner face (hall) semi-axes 21.5 x 15
FLOOR = .15
Z_SILL, Z_HEAD, Z_TOP = 1.8, 4.4, 6.0
GLASS_D = .15                                  # clerestory glass set back from the outer face
LIGHTS = (.45, 1.35)
ROOF_RISE = 3.8                                # crown 9.8
ENTRY_X, ENTRY_H = 3.0, 3.2
GAL = (.15, 1.85)                              # gallery between the outer skin and the inner face
N_RING = 192
V_PITCH = 3.0

SC = (-17.0, 0.0)                              # stage centre
STAGE_R, STAGE_RISE, STAGE_SKIRT = 3.0, .9, 1.4
FOOT = -.35                                    # skirt foot of every raised panel and the raised stage
HALF = math.radians(62.0)
R0, ROW_D, ROWS, STEP = 4.2, .9, 8, .42
AISLE_PHI, AISLE_HW, GAP = math.radians(20.7), .6, .02
ORDER = (0, 4, 1, 3, 2)                        # rise order inside a row, centre last
RAIL_H, RAIL_IN, RAIL_SINK = 1.1, .08, 1.15
SLOT = (RAIL_IN - .04, RAIL_IN + .04)            # railing slot in the tread, metres in from the panel edge
ARC_STEP = math.radians(1.5)
EDGE = .05                                     # system-colour strip at the top of a riser

RAIL_Y = (1.6, 4.8, 8.0)
RAIL_X0, RAIL_END_GAP = 5.6, .5
RZ0, RZ1, FLANGE, TF, WEB = 5.0, 5.3, .2, .03, .02
WALL_Y0, WALL_Y1, WALL_T, WALL_Z0, WALL_Z1, WALL_BASE = 1.8, 7.8, .2, .2, 4.6, .12
TODAY_X = (6.0, 9.6, 13.4, 17.0)
YESTERDAY_X = {'n': (6.0, 9.6, 15.0, 17.0), 's': (6.0, 12.0, 13.4, 17.0)}
FRONT_Y, BACK_Y, ROW_T = 1.6, 8.0, .1
DOORS = (6.1, 9.7, 13.5)                       # west jamb of each room's 1.2 m doorway (today's rooms)
FRONT_SEGS = ((7.3, 9.7), (10.9, 13.5), (14.7, 17.1))
BACK_SEGS = ((5.9, 17.1),)
FURNISHED = {'n': (0, 1), 's': (0, 2)}         # rooms with a table set; north 3 and south 2 are being prepared
STALLS = [(x, y) for x in (-2.0, 3.0) for y in (-9.0, -5.0, 5.0, 9.0)]
PASSAGE_X = .5                                 # the market's north-south passage between the two stall lines

TRANS_X = (-17.0, -13.0, -9.0, -5.0, -1.5, 2.5, 6.0, 10.0, 14.0, 18.0)   # ribs along Y
MAIN_X = (-5.0, 6.0)                           # heavier ribs over the zone boundaries
LONG_Y = (-12.0, -8.0, -4.0, 0.0, 4.0, 8.0, 12.0)                         # ribs along X
RIB, MAIN_RIB = (.18, .35), (.35, .6)          # width, depth

COOL = (.855, .922, 1.0, 1)                    # #EEF6FF
BLUE = (.521, .746, 1.0, 1)                    # #BFE0FF
Q08B_ROLES = {
    'shell': ((.905, .905, .871, 1), None, 0),      # #F4F4F0 pearl-white band
    'brace': ((.855, .871, .855, 1), None, 0),      # #EEF0EE V braces, posts, frames, handrails
    'band_glass': ((.62, .74, .80, .2), None, 0),   # clerestory, slightly cool
    'machine': ((.069, .078, .095, 1), None, 0),    # #4A4F57 drives
    'gallery': ((.36, .38, .40, 1), None, 0),       # gallery floor and back wall, lighter than the drives
    'steel': ((.584, .610, .644, 1), None, 0),      # #C9CDD2 brushed: pipes, ceiling rails, wheels
    'glow_cool': (COOL, COOL, 4.0),
    'glow_blue': (BLUE, BLUE, 2.5),
    'rib': ((.807, .823, .839, 1), None, 0),        # #E8EAEC
    'roof_glass': ((.88, .94, .97, .05), None, 0),  # clear, nearly invisible
    'floor': ((.694, .716, .701, 1), None, 0),      # #D9DCDA ceramic
    'seam': ((.30, .31, .32, 1), None, 0),
    'oak': ((.687, .485, .262, 1), None, 0),        # #D8B98C treads, stage, counters, chairs
    'riser': ((.888, .888, .855, 1), None, 0),      # #F2F2EE risers, skirts, tables
    'system': ((.159, .392, .366, 1), None, 0),     # #6FA8A3 moving parts, not lit
    'partition': ((.847, .823, .768, 1), None, 0),  # #EDEAE3 hung walls
    'rail_glass': ((.85, .92, .95, .18), None, 0),
    'canvas': ((.930, .930, .888, 1), None, 0),     # #F7F7F2 stall awnings
    'crate_g': ((.17, .38, .08, 1), None, 0),
    'crate_o': ((.80, .30, .04, 1), None, 0),
}
ROUGH = {'shell': .35, 'brace': .35, 'band_glass': .05, 'machine': .45, 'gallery': .7, 'steel': .3, 'rib': .3,
         'roof_glass': .02, 'floor': .55, 'seam': .7, 'oak': .55, 'riser': .5, 'system': .5, 'partition': .6,
         'rail_glass': .05, 'canvas': .8, 'crate_g': .7, 'crate_o': .7}
METAL = {'shell': .1, 'brace': .2, 'machine': .6, 'steel': .85, 'rib': .5}
SMOOTH = {'steel': 40, 'oak': 20, 'riser': 20, 'system': 20}
DOUBLE = ('band_glass', 'roof_glass', 'rail_glass', 'canvas')
SPECULAR = {'roof_glass': .2, 'band_glass': .3}     # weak reflection so the interior reads through the glass


# ---------------------------------------------------------------- geometry helpers (Blender coordinates)

def P(t, d=0.0, z=0.0):
    """Point on the band: parameter t, d metres in from the outer face (axes shrink by d), height z."""
    return ((A_OUT - d) * math.cos(t), (B_OUT - d) * math.sin(t), z)


def radial(t):
    return (math.cos(t), math.sin(t), 0.0)


def tangent(t):
    return unit((-A_OUT * math.sin(t), B_OUT * math.cos(t), 0.0))


def roof_z(x, y):
    return Z_TOP + ROOF_RISE * (1 - (x / A_IN) ** 2 - (y / B_IN) ** 2)


def half_y(x):
    return B_IN * math.sqrt(max(0.0, 1 - (x / A_IN) ** 2))


def half_x(y):
    return A_IN * math.sqrt(max(0.0, 1 - (y / B_IN) ** 2))


def polar(r, th, z=None):
    p = (SC[0] + r * math.cos(th), SC[1] + r * math.sin(th))
    return p if z is None else (p[0], p[1], z)


TE = math.acos(ENTRY_X / A_IN)                 # entrance: inner face x within +-3
ENTRIES = ((TE, math.pi - TE), (math.pi + TE, TAU - TE))


def near_entry(t, margin=0.0):
    t %= TAU
    return any(a - margin < t < b + margin for a, b in ENTRIES)


def ring_ts():
    """Band samples, unwrapped from the sea entrance's east jamb round to it again."""
    t0 = ENTRIES[0][1]
    ts = {TAU * i / N_RING for i in range(N_RING)} | {a for e in ENTRIES for a in e}
    ts = sorted(t if t >= t0 - 1e-9 else t + TAU for t in ts)
    return ts + [ts[0] + TAU]


def runs():
    """The band outside the entrances: two runs of t samples (west, east)."""
    ts = ring_ts()
    out, cur = [], [ts[0]]
    for a, b in zip(ts, ts[1:]):
        if near_entry((a + b) / 2):
            if len(cur) > 1:
                out.append(cur)
            cur = [b]
        else:
            cur.append(b)
    if len(cur) > 1:
        out.append(cur)
    return out


def entry_runs():
    ts = ring_ts()
    out, cur = [], []
    for a, b in zip(ts, ts[1:]):
        if near_entry((a + b) / 2):
            cur = cur or [a]
            cur.append(b)
        elif cur:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def arc_table(d=0.0, n=4096):
    ts = [TAU * i / n for i in range(n + 1)]
    ss = [0.0]
    for a, b in zip(ts, ts[1:]):
        ss.append(ss[-1] + math.dist(P(a, d)[:2], P(b, d)[:2]))
    return ts, ss


def t_at(s, table):
    ts, ss = table
    s %= ss[-1]
    j = min(bisect.bisect_right(ss, s) - 1, len(ts) - 2)
    f = (s - ss[j]) / (ss[j + 1] - ss[j])
    return ts[j] + f * (ts[j + 1] - ts[j])


def loft(acc, rings, caps=True):
    """Closed solid through rings of equal length (reversed first cap, last cap as is: consistent winding)."""
    verts = [p for r in rings for p in r]
    m = len(rings[0])
    faces = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i)
             for j in range(len(rings) - 1) for i in range(m)]
    if caps:
        faces += [tuple(reversed(range(m))), tuple(range((len(rings) - 1) * m, len(rings) * m))]
    bsolid(acc, verts, faces)


def cyl_ax(acc, c, ax, r, hl, n=12):
    """Cylinder centred c along unit axis ax, radius r, half length hl."""
    ax = unit(ax)
    e1 = unit(cross(ax, (0, 0, 1) if abs(ax[2]) < .9 else (1, 0, 0)))
    e2 = cross(ax, e1)
    rings = [[tuple(c[j] + s * hl * ax[j] + r * (math.cos(TAU * i / n) * e1[j] + math.sin(TAU * i / n) * e2[j])
                    for j in range(3)) for i in range(n)] for s in (-1, 1)]
    loft(acc, rings)


def strut(acc, p0, p1, w, t, side_hint):
    """Box from p0 to p1, width w across side_hint's plane, thickness t along side_hint."""
    c = tuple((p0[i] + p1[i]) / 2 for i in range(3))
    h = tuple((p1[i] - p0[i]) / 2 for i in range(3))
    n = unit(side_hint)
    s = unit(cross(h, n))
    box3(acc, c, h, tuple(w / 2 * v for v in s), tuple(t / 2 * v for v in n))


def strip(acc, p0, p1, z0, z1, want):
    quad(acc, [(p0[0], p0[1], z0), (p1[0], p1[1], z0), (p1[0], p1[1], z1), (p0[0], p0[1], z1)], want)


# ---------------------------------------------------------------- band: outer skin, top, inner face, gallery, entrances

FASCIA_R = .8


def fascia():
    """Rounded eaves band 4.4-6.0: a bevel under it, then a 0.8 m round over the top outer edge."""
    pts = [(0.0, 4.55, 'shell'), (0.0, Z_TOP - FASCIA_R, 'shell')]
    for k in range(1, 9):
        a = math.radians(90 * k / 8)
        pts.append((FASCIA_R - FASCIA_R * math.cos(a), Z_TOP - FASCIA_R + FASCIA_R * math.sin(a), 'shell'))
    return pts


def outer_profile():
    """(d, z, role of the edge to the next point): foot outside, up the skin, over the top, down the inner face."""
    pts = [(0.0, 0.0, 'shell')]
    for z in LIGHTS:
        pts += [(0.0, z - .03, 'glow_blue'), (-.02, z - .03, 'glow_blue'), (-.02, z + .03, 'glow_blue'),
                (0.0, z + .03, 'shell')]
    pts += [(0.0, Z_SILL, 'shell'), (GLASS_D, Z_SILL, 'band_glass'), (GLASS_D, Z_HEAD, 'shell')]
    pts += fascia() + [(BAND, Z_TOP, 'shell'), (BAND, FLOOR, None)]
    return pts


def entry_profile():
    return [(BAND, ENTRY_H, 'shell'), (0.0, ENTRY_H, 'shell')] + fascia() + [(BAND, Z_TOP, 'shell'), (BAND, ENTRY_H, None)]


GALLERY_PROFILE = [(GAL[0], FLOOR, 'gallery'), (GAL[1], FLOOR, 'gallery'), (GAL[1], Z_HEAD, 'shell'), (GAL[0], Z_HEAD, None)]
STRIP_PROFILE = [(1.1, Z_HEAD - .01, 'glow_cool'), (.9, Z_HEAD - .01, None)]


def sweep_profile(parts, ts, prof):
    """Open surfaces: each profile edge swept over consecutive t samples, facing the profile's left (CCW) side."""
    for ta, tb in zip(ts, ts[1:]):
        tm = (ta + tb) / 2
        for (d0, z0, role), (d1, z1, _) in zip(prof, prof[1:]):
            if role is None:
                continue
            wd, wz = -(z1 - z0), d1 - d0                    # CCW normal in (d, z); +d is inward
            want = (-wd * math.cos(tm), -wd * math.sin(tm), wz)
            quad(parts[role], [P(ta, d0, z0), P(tb, d0, z0), P(tb, d1, z1), P(ta, d1, z1)], want)


def band(parts):
    for ts in runs():
        sweep_profile(parts, ts, outer_profile())
    for ts in entry_runs():
        sweep_profile(parts, ts, entry_profile())
        mid = sum(ts) / len(ts)
        to_mid = lambda t: unit((P(mid)[0] - P(t)[0], P(mid)[1] - P(t)[1], 0))
        for tj in (ts[0], ts[-1]):
            w = to_mid(tj)
            a, b = P(tj, 0), P(tj, BAND)
            quad(parts['shell'], [(a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], ENTRY_H), (a[0], a[1], ENTRY_H)], w)
            g0, g1 = P(tj, GAL[0]), P(tj, GAL[1])                                    # gallery end wall
            quad(parts['gallery'], [(g0[0], g0[1], FLOOR), (g1[0], g1[1], FLOOR), (g1[0], g1[1], Z_HEAD),
                                    (g0[0], g0[1], Z_HEAD)], tuple(-v for v in w))
            s0, s1 = P(tj, 0), P(tj, GLASS_D)                                         # cap over the glass recess
            quad(parts['shell'], [(s0[0], s0[1], Z_SILL), (s1[0], s1[1], Z_SILL), (s1[0], s1[1], 4.55),
                                  (s0[0], s0[1], 4.55)], tuple(-v for v in w))
        for ta, tb in zip(ts, ts[1:]):                                                # ramp, 1:13
            quad(parts['floor'], [P(ta, 0, 0), P(tb, 0, 0), P(tb, BAND, FLOOR), P(ta, BAND, FLOOR)], (0, 0, 1))
    # Inner face: a reveal at the gallery ceiling line.
    for ts in runs():
        for ta, tb in zip(ts, ts[1:]):
            tm = (ta + tb) / 2
            a, b = P(ta, BAND + .004), P(tb, BAND + .004)
            strip(parts['seam'], a, b, Z_HEAD - .02, Z_HEAD + .02, (-math.cos(tm), -math.sin(tm), 0))
    # Ring beam inside the top edge, where the roof lands.
    rings = [[P(t, BAND + .002, 5.6), P(t, BAND + .3, 5.6), P(t, BAND + .3, Z_TOP), P(t, BAND + .002, Z_TOP)]
             for t in ring_ts()]
    loft(parts['rib'], rings, caps=False)
    braces(parts)


def braces(parts):
    """White V braces in the clerestory, one V every 3 m along the outer face."""
    tab = arc_table(.07)
    n = 2 * round(tab[1][-1] / (2 * V_PITCH))
    pitch = tab[1][-1] / n
    margin = .35 / 18
    for k in range(n):
        s = k * pitch
        tb = t_at(s, tab)
        for sg in (-1, 1):
            tt = t_at(s + sg * pitch / 2, tab)
            if any(near_entry(t, margin) for t in (tb, tt, (tb + tt) / 2)):
                continue
            strut(parts['brace'], P(tb, .07, Z_SILL), P(tt, .07, Z_HEAD), .22, .12, radial((tb + tt) / 2))
        if not near_entry(tb, margin):                                                # panel joints under each V
            T, N = tangent(tb), radial(tb)
            for z0, z1 in ((0.0, LIGHTS[0] - .03), (LIGHTS[0] + .03, LIGHTS[1] - .03), (LIGHTS[1] + .03, Z_SILL)):
                c = P(tb, -.004, (z0 + z1) / 2)
                quad(parts['seam'], [(c[0] - .012 * T[0], c[1] - .012 * T[1], z0), (c[0] + .012 * T[0], c[1] + .012 * T[1], z0),
                                     (c[0] + .012 * T[0], c[1] + .012 * T[1], z1), (c[0] - .012 * T[0], c[1] - .012 * T[1], z1)], N)
        th = t_at(s + pitch / 2, tab)                                                 # and on the eaves over each V top
        if not near_entry(th, margin):
            T, N = tangent(th), radial(th)
            c = P(th, -.004, 0)
            quad(parts['seam'], [(c[0] - .012 * T[0], c[1] - .012 * T[1], 4.6), (c[0] + .012 * T[0], c[1] + .012 * T[1], 4.6),
                                 (c[0] + .012 * T[0], c[1] + .012 * T[1], Z_TOP - FASCIA_R),
                                 (c[0] - .012 * T[0], c[1] - .012 * T[1], Z_TOP - FASCIA_R)], N)


def gallery(parts):
    """Drives behind the clerestory: a unit under every V's top, two pipes along the back wall, a cool-white strip."""
    for ts in runs():
        sweep_profile(parts, ts, GALLERY_PROFILE)
        sweep_profile(parts, ts, STRIP_PROFILE)
        for z in (2.75, 3.15):
            sub = ts[::2] if ts[-1] in ts[::2] else ts[::2] + [ts[-1]]
            rings = [[(p[0] + .07 * math.cos(TAU * i / 6) * math.cos(t), p[1] + .07 * math.cos(TAU * i / 6) * math.sin(t),
                       z + .07 * math.sin(TAU * i / 6)) for i in range(6)] for t in sub for p in (P(t, 1.72),)]
            loft(parts['steel'], rings)
    tab = arc_table(.07)
    n = 2 * round(tab[1][-1] / (2 * V_PITCH))
    pitch = tab[1][-1] / n
    for k in range(n):
        t = t_at((k + .5) * pitch, tab)
        if near_entry(t, 1.2 / 18):
            continue
        T, N = tangent(t), radial(t)
        c = P(t, 1.25, FLOOR + .6)
        box3(parts['machine'], c, tuple(.6 * v for v in T), tuple(.35 * v for v in N), (0, 0, .6))
        cyl_ax(parts['steel'], P(t, 1.25, FLOOR + 1.42), T, .22, .45, 12)
        cyl_ax(parts['machine'], tuple(P(t, 1.25, FLOOR + 1.42)[j] + .5 * T[j] for j in range(3)), T, .15, .06, 12)
        top = P(t, 1.62, 2.75)
        bbox(parts['steel'], (top[0], top[1], (FLOOR + 1.2 + 2.75) / 2), (.1, .1, 2.75 - FLOOR - 1.2))


def entrance_doors(parts):
    """Glass sliding doors on the inner face of both entrances, parked open beside the 6 m opening: two leaves a side
    on a track along the inner face (they close the opening by sliding to the middle)."""
    for sy in (-1, 1):
        for sx in (-1, 1):
            for x0, off in ((3.06, -.08), (3.2, -.16)):
                a = (sx * x0, sy * (half_y(x0) + off))
                b = (sx * (x0 + 1.5), sy * (half_y(x0 + 1.5) + off))
                strip(parts['band_glass'], a, b, FLOOR + .03, 3.06, (0, -sy, 0))
                for p in (a, b):
                    bbox(parts['brace'], (p[0], p[1], (FLOOR + 3.08) / 2), (.05, .05, 3.08 - FLOOR))
                for z in (FLOOR + .05, 3.06):
                    strut(parts['brace'], (a[0], a[1], z), (b[0], b[1], z), .05, .05, (0, 0, 1))
        for x0, x1 in ((-4.9, 0.0), (0.0, 4.9)):                                     # track
            strut(parts['brace'], (x0, sy * (half_y(x0) - .24), 3.16), (x1, sy * (half_y(x1) - .24), 3.16),
                  .12, .1, (0, 0, 1))


# ---------------------------------------------------------------- hall floor

def floor_surface(parts):
    """Ceramic floor with holes for the stage and the seating fan (panels and stage fill them)."""
    import bmesh
    bm = bmesh.new()
    loops = [[(A_IN * math.cos(t), B_IN * math.sin(t)) for t in ring_ts()[:-1]],
             [polar(STAGE_R + .01, TAU * i / 64) for i in range(64)]]
    h = HALF + .01 / R0
    ro, ri = R0 + ROW_D * ROWS + .01, R0 - .01
    fan = [polar(ro, -h + 2 * h * j / 48) for j in range(49)] + [polar(ri, h - 2 * h * j / 24) for j in range(25)]
    loops.append(fan)
    edges = []
    for lp in loops:
        vs = [bm.verts.new((x, y, FLOOR)) for x, y in lp]
        edges += [bm.edges.new((a, b)) for a, b in zip(vs, vs[1:] + vs[:1])]
    res = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges, normal=(0, 0, 1))
    tris = [[tuple(v.co) for v in f.verts] for f in res['geom'] if isinstance(f, bmesh.types.BMFace)]
    bm.free()
    verts = [p for tri in tris for p in tri]
    bsurface(parts['floor'], verts, [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(tris))], lambda c: (0, 0, 1))
    # 3 x 3 m seams over the market and rooms (their panels stay put in this version).
    z = FLOOR + .004
    for k in range(10):
        x = -5.0 + 3.0 * k
        hy = half_y(x) - .05
        if hy > .1:
            quad(parts['seam'], [(x - .015, -hy, z), (x + .015, -hy, z), (x + .015, hy, z), (x - .015, hy, z)], (0, 0, 1))
    for y in (-13.5, -10.5, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.5, 13.5):
        x1 = half_x(y) - .05
        x0 = max(-5.0, -x1)
        if x1 > x0:
            quad(parts['seam'], [(x0, y - .015, z), (x1, y - .015, z), (x1, y + .015, z), (x0, y + .015, z)], (0, 0, 1))


# ---------------------------------------------------------------- roof

def roof(parts):
    """Ribs (top on the dome, glass laid on them) and the hangers' landing; glass is a separate group."""
    for x in TRANS_X:
        w, dp = MAIN_RIB if x in MAIN_X else RIB
        hy = half_y(x)
        rings = []
        for j in range(29):
            y = -hy + 2 * hy * j / 28
            rings.append([(x - w / 2, y, roof_z(x - w / 2, y) - dp), (x + w / 2, y, roof_z(x + w / 2, y) - dp),
                          (x + w / 2, y, roof_z(x + w / 2, y)), (x - w / 2, y, roof_z(x - w / 2, y))])
        loft(parts['rib'], rings)
    for y in LONG_Y:
        w, dp = RIB
        hx = half_x(y)
        rings = []
        for j in range(41):
            x = -hx + 2 * hx * j / 40
            rings.append([(x, y + w / 2, roof_z(x, y + w / 2) - dp), (x, y - w / 2, roof_z(x, y - w / 2) - dp),
                          (x, y - w / 2, roof_z(x, y - w / 2)), (x, y + w / 2, roof_z(x, y + w / 2))])
        loft(parts['rib'], rings)


def roof_glass(parts, nr=14, nphi=128):
    verts = [(0.0, 0.0, roof_z(0, 0) + .015)]
    for j in range(1, nr + 1):
        rho = j / nr
        for i in range(nphi):
            f = TAU * i / nphi
            x, y = A_IN * rho * math.cos(f), B_IN * rho * math.sin(f)
            verts.append((x, y, roof_z(x, y) + .015))
    faces = [(0, 1 + i, 1 + (i + 1) % nphi) for i in range(nphi)]
    for j in range(nr - 1):
        a, b = 1 + j * nphi, 1 + (j + 1) * nphi
        faces += [(a + i, a + (i + 1) % nphi, b + (i + 1) % nphi, b + i) for i in range(nphi)]
    bsurface(parts['roof_glass'], verts, faces, lambda c: (0, 0, 1))


def rib_bottom(x, y):
    """Underside of the transverse rib at x (if any) above (x, y)."""
    w, dp = MAIN_RIB if x in MAIN_X else RIB
    return roof_z(x, y) - dp


# ---------------------------------------------------------------- room zone: ceiling rails, rows, sliding walls

def rail_span(y):
    return RAIL_X0, half_x(y) - RAIL_END_GAP


def ceiling_rails(parts):
    s = parts['steel']
    for y in RAIL_Y:
        x0, x1 = rail_span(y)
        xc, ln = (x0 + x1) / 2, x1 - x0
        for sy in (-1, 1):
            yy = sy * y
            bbox(s, (xc, yy, RZ0 + TF / 2), (ln, FLANGE, TF))
            bbox(s, (xc, yy, (RZ0 + RZ1) / 2), (ln, WEB, RZ1 - RZ0 - 2 * TF))
            bbox(s, (xc, yy, RZ1 - TF / 2), (ln, FLANGE, TF))
            for xe, sg in ((x0, -1), (x1, 1)):                                       # end stops
                bbox(s, (xe + sg * .04, yy, (RZ0 + RZ1) / 2), (.08, FLANGE + .04, RZ1 - RZ0))
            for x in TRANS_X:                                                         # hangers to the ribs
                if x0 + .1 < x < x1 - .1:
                    zb = rib_bottom(x, yy)
                    bbox(s, (x, yy, (RZ1 + zb) / 2), (.05, .05, zb - RZ1))


def panel_row(parts, segs, y):
    """Hung panels about 1.2 m wide, 0.1 thick, from 0.2 to 4.6, with two hangers each up to the rail."""
    for a, b in segs:
        n = max(1, round((b - a) / 1.2))
        w = (b - a - (n - 1) * GAP) / n
        for j in range(n):
            xc = a + j * (w + GAP) + w / 2
            bbox(parts['partition'], (xc, y, (WALL_Z0 + WALL_Z1) / 2), (w, ROW_T, WALL_Z1 - WALL_Z0))
            for dx in (-w / 2 + .22, w / 2 - .22):
                bbox(parts['steel'], (xc + dx, y, (WALL_Z1 + RZ0 - .005) / 2), (.05, .05, RZ0 - .005 - WALL_Z1))


def room_rows(parts):
    for sy in (-1, 1):
        panel_row(parts, FRONT_SEGS, sy * FRONT_Y)
        panel_row(parts, BACK_SEGS, sy * BACK_Y)


def trolley(parts, x, y):
    """Two-wheel-pair trolley on the rail's bottom flange (wheels 5 mm above it), yoke below, hanger to the wall."""
    sy_ = parts['system']
    bbox(sy_, (x, y, (WALL_Z1 - .01 + 4.80) / 2), (.24, .12, 4.80 - WALL_Z1 + .01))
    bbox(sy_, (x, y, 4.875), (.6, .27, .15))
    for s in (-1, 1):
        bbox(sy_, (x, y + s * .125, 4.98), (.6, .02, .36))
        for dx in (-.2, .2):
            cyl_ax(parts['steel'], (x + dx, y + s * .055, 5.095), (0, 1, 0), .06, .02, 12)
            cyl_ax(parts['steel'], (x + dx, y + s * .095, 5.095), (0, 1, 0), .015, .02, 6)


def sliding_wall(parts, x, sy):
    y0, y1 = sorted((sy * WALL_Y0, sy * WALL_Y1))
    yc, ln = (y0 + y1) / 2, y1 - y0
    bbox(parts['system'], (x, yc, WALL_Z0 + WALL_BASE / 2), (WALL_T, ln, WALL_BASE))
    bbox(parts['partition'], (x, yc, (WALL_Z0 + WALL_BASE + WALL_Z1) / 2), (WALL_T, ln, WALL_Z1 - WALL_Z0 - WALL_BASE))
    for k in range(1, 5):                                                             # fine vertical seams
        y = y0 + 1.2 * k
        for sx in (-1, 1):
            xf = x + sx * (WALL_T / 2 + .003)
            quad(parts['seam'], [(xf, y - .01, WALL_Z0 + WALL_BASE), (xf, y + .01, WALL_Z0 + WALL_BASE),
                                 (xf, y + .01, WALL_Z1 - .02), (xf, y - .01, WALL_Z1 - .02)], (sx, 0, 0))
    trolley(parts, x, sy * RAIL_Y[1])


def table_set(parts, x, y, a0=math.radians(30)):
    """White round table (dia 1.2) and six light-wood chairs facing it."""
    F = FLOOR
    lathe_z(parts['riser'], x, y, [(.001, F + .72), (.6, F + .72), (.6, F + .76), (.001, F + .76)], 24)
    lathe_z(parts['riser'], x, y, [(.001, F + .02), (.05, F + .02), (.05, F + .72), (.001, F + .72)], 8)
    lathe_z(parts['riser'], x, y, [(.001, F), (.3, F), (.3, F + .02), (.001, F + .02)], 16)
    for j in range(6):
        a = a0 + TAU * j / 6
        u, v = (math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), 0)
        c = (x + .85 * u[0], y + .85 * u[1])
        box3(parts['oak'], (c[0], c[1], F + .45), tuple(.22 * k for k in u), tuple(.22 * k for k in v), (0, 0, .025))
        b = (c[0] + .2 * u[0], c[1] + .2 * u[1])
        box3(parts['oak'], (b[0], b[1], F + .7), tuple(.02 * k for k in u), tuple(.22 * k for k in v), (0, 0, .2))
        for lu in (-.18, .18):
            for lv in (-.18, .18):
                q = (c[0] + lu * u[0] + lv * v[0], c[1] + lu * u[1] + lv * v[1])
                bbox(parts['oak'], (q[0], q[1], F + .2125), (.035, .035, .425))


def furniture(parts):
    for side, rooms in FURNISHED.items():
        sy = 1 if side == 'n' else -1
        for r in rooms:
            x0, x1 = TODAY_X[r], TODAY_X[r + 1]
            table_set(parts, (x0 + x1) / 2, sy * (WALL_Y0 + WALL_Y1) / 2)
    for sy in (-1, 1):                                                                # lounge at the corridor's end
        y = sy * 1.0
        bbox(parts['oak'], (19.4, y, FLOOR + .43), (1.6, .45, .05))
        for dx in (-.65, .65):
            bbox(parts['brace'], (19.4 + dx, y, FLOOR + .2), (.06, .4, .4))


def stall(parts, x, y):
    """Market stall: white posts, gabled canvas awning (eaves 2.4, ridge 2.9), wooden counter at 0.9, crates."""
    face = 1 if x < PASSAGE_X else -1
    for dx in (-1.15, 1.15):
        for dy in (-.95, .95):
            bbox(parts['brace'], (x + dx, y + dy, (FLOOR + 2.4) / 2), (.06, .06, 2.4 - FLOOR))
    hx, hy, ze, zr = 1.4, 1.2, 2.4, 2.9
    c = parts['canvas']
    for sg in (-1, 1):
        quad(c, [(x - hx, y + sg * hy, ze), (x + hx, y + sg * hy, ze), (x + hx, y, zr), (x - hx, y, zr)], (0, sg, 1))
        bsurface(c, [(x + sg * hx, y - hy, ze), (x + sg * hx, y + hy, ze), (x + sg * hx, y, zr)], [(0, 1, 2)],
                 lambda q, s=sg: (s, 0, 0))
        quad(c, [(x - hx, y + sg * hy, ze - .18), (x + hx, y + sg * hy, ze - .18), (x + hx, y + sg * hy, ze),
                 (x - hx, y + sg * hy, ze)], (0, sg, 0))
        quad(c, [(x + sg * hx, y - hy, ze - .18), (x + sg * hx, y + hy, ze - .18), (x + sg * hx, y + hy, ze),
                 (x + sg * hx, y - hy, ze)], (sg, 0, 0))
    fx = x + face * .9                                                                # front counter
    bbox(parts['oak'], (fx, y, (FLOOR + .9) / 2), (.6, 2.0, .9 - FLOOR))
    bx = x - face * .95                                                               # back table
    bbox(parts['oak'], (bx, y, .78), (.5, 1.9, .04))
    for dy in (-.8, .8):
        bbox(parts['oak'], (bx, y + dy, (FLOOR + .76) / 2), (.04, .04, .76 - FLOOR))
    roles = ('crate_g', 'crate_o')
    for j, dy in enumerate((-.62, 0, .62)):
        bbox(parts[roles[(j + (y > 0)) % 2]], (fx, y + dy, .9 + .1), (.4, .5, .2))
    for j, dy in enumerate((-.45, .45)):
        bbox(parts[roles[(j + 1 + (x > 0)) % 2]], (bx, y + dy, .8 + .09), (.36, .44, .18))
    bbox(parts[roles[(x > 0)]], (x, y - face * .6, FLOOR + .11), (.44, .36, .22))


def stalls(parts):
    for x, y in STALLS:
        stall(parts, x, y)


# ---------------------------------------------------------------- seating fan and stage (moving parts, built raised)

def rise(i):
    return STEP * (i + 1)


def row_radii(i):
    r_in = R0 + ROW_D * i + (GAP / 2 if i > 0 else 0)
    r_out = R0 + ROW_D * (i + 1) - (GAP / 2 if i < ROWS - 1 else 0)
    return r_in, r_out


def bounds_lines(k):
    """Panel k's -theta and +theta edges as lines (phi, c): r * sin(theta - phi) = c."""
    a, h, g = AISLE_PHI, AISLE_HW, GAP
    return [((-HALF, 0.0), (-a, -h - g)), ((-a, -h), (-a, h)), ((-a, h + g), (a, -h - g)),
            ((a, -h), (a, h)), ((a, h + g), (HALF, 0.0))][k]


def theta(line, r, inset=0.0):
    phi, c = line
    return phi + math.asin(max(-1.0, min(1.0, (c + inset) / r)))


def edge_pts(k, r, inset_lo=0.0, inset_hi=0.0, n=None):
    lo, hi = bounds_lines(k)
    a0, a1 = theta(lo, r, inset_lo), theta(hi, r, -inset_hi)
    n = n or max(2, math.ceil((a1 - a0) / ARC_STEP))
    return [polar(r, a0 + (a1 - a0) * j / n) for j in range(n + 1)]


def arc(r, a, b, n):
    """Arc at radius r from boundary a = (line, offset) to boundary b, offsets toward +theta."""
    a0, a1 = theta(a[0], r, a[1]), theta(b[0], r, b[1])
    return [polar(r, a0 + (a1 - a0) * j / n) for j in range(n + 1)]


def treads(acc, k, ra, rb, z, n, back, fan_side):
    """Tread from ra to rb, with an 8 cm slot where a railing rises out of the panel: along the back edge (row 7)
    and along the fan's side edge."""
    lo, hi = bounds_lines(k)
    s0, s1 = SLOT
    a = (lo, s1 if fan_side == -1 else 0.0)
    b = (hi, -s1 if fan_side == 1 else 0.0)
    top_strip(acc, arc(ra, a, b, n), arc(rb - s1 if back else rb, a, b, n), z)
    if back:                                                                          # outer lip beyond the slot
        a2, b2 = (lo, s0 if fan_side == -1 else 0.0), (hi, -s0 if fan_side == 1 else 0.0)
        top_strip(acc, arc(rb - s0, a2, b2, n), arc(rb, a2, b2, n), z)
    if fan_side:                                                                      # side lip beyond the slot
        e = ((lo, 0.0), (lo, s0)) if fan_side < 0 else ((hi, -s0), (hi, 0.0))
        top_strip(acc, arc(ra, *e, 1), arc(rb, *e, 1), z)


def side_want(k, side):
    """Outward horizontal normal of panel k's side edge (side -1 = lo, +1 = hi)."""
    phi = bounds_lines(k)[0 if side < 0 else 1][0]
    return (side * -math.sin(phi), side * math.cos(phi), 0)


def footprint_centroid(k, r_in, r_out):
    pts = edge_pts(k, r_out) + list(reversed(edge_pts(k, r_in)))
    ar = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        cr = x0 * y1 - x1 * y0
        ar += cr
        cx += (x0 + x1) * cr
        cy += (y0 + y1) * cr
    return cx / (3 * ar), cy / (3 * ar)


def arc_skirt(parts, pts, z0, z1, out, edge=True):
    """Vertical skirt along pts from z0 to z1, outward = +1 away from the stage centre; top EDGE in system colour."""
    zs = z1 - EDGE if edge else z1
    for p, q in zip(pts, pts[1:]):
        m = ((p[0] + q[0]) / 2 - SC[0], (p[1] + q[1]) / 2 - SC[1])
        w = (out * m[0], out * m[1], 0)
        strip(parts['riser'], p, q, z0, zs, w)
        if edge:
            strip(parts['system'], p, q, zs, z1, w)


def side_skirt(parts, p, q, z0, z1, want, edge):
    zs = z1 - EDGE if edge else z1
    strip(parts['riser'], p, q, z0, zs, want)
    if edge:
        strip(parts['system'], p, q, zs, z1, want)


def top_strip(acc, inner, outer, z):
    for j in range(len(inner) - 1):
        quad(acc, [(inner[j][0], inner[j][1], z), (inner[j + 1][0], inner[j + 1][1], z),
                   (outer[j + 1][0], outer[j + 1][1], z), (outer[j][0], outer[j][1], z)], (0, 0, 1))


def panel(i, k):
    """Return (body parts, rail parts or None, step parts or None), world coordinates, raised (today)."""
    body = defaultdict(Acc)
    r_in, r_out = row_radii(i)
    top = FLOOR + rise(i)
    n = max(2, math.ceil((theta(bounds_lines(k)[1], r_out) - theta(bounds_lines(k)[0], r_out)) / ARC_STEP))
    outer, inner = edge_pts(k, r_out, n=n), edge_pts(k, r_in, n=n)
    fan_side = {0: -1, 4: 1}.get(k)
    arc_skirt(body, outer, FOOT, top, 1, edge=(i == ROWS - 1))
    step = None
    if k in (1, 3):
        r_mid = (r_in + r_out) / 2
        mid = edge_pts(k, r_mid, n=n)
        low = top - STEP / 2
        treads(body['oak'], k, r_mid, r_out, top, n, i == ROWS - 1, None)
        arc_skirt(body, mid, low, top, -1)                                            # riser between the two steps
        arc_skirt(body, inner, FOOT, low, -1)
        for side, idx in ((-1, 0), (1, -1)):
            w = side_want(k, side)
            side_skirt(body, inner[idx], mid[idx], FOOT, low, w, False)
            side_skirt(body, mid[idx], outer[idx], FOOT, top, w, False)
        step = defaultdict(Acc)                                                       # half-step filler, 5 mm inside
        e = .005
        si, sm = edge_pts(k, r_in + e, e, e, n), edge_pts(k, r_mid - e, e, e, n)
        top_strip(step['oak'], si, sm, low)
        arc_skirt(step, si, low - .3, low, -1)
        arc_skirt(step, sm, low - .3, low, 1, edge=False)
        for side, idx in ((-1, 0), (1, -1)):
            side_skirt(step, si[idx], sm[idx], low - .3, low, side_want(k, side), False)
    else:
        treads(body['oak'], k, r_in, r_out, top, n, i == ROWS - 1, fan_side)
        arc_skirt(body, inner, FOOT, top, -1)
        for side, idx in ((-1, 0), (1, -1)):
            side_skirt(body, inner[idx], outer[idx], FOOT, top, side_want(k, side), fan_side == side)
    rail = None
    if i == ROWS - 1 or fan_side:
        rail = defaultdict(Acc)
        lo_in = RAIL_IN if fan_side == -1 else .05
        hi_in = RAIL_IN if fan_side == 1 else .05
        if i == ROWS - 1:
            balustrade(rail, edge_pts(k, r_out - RAIL_IN, lo_in, hi_in), top)
        if fan_side:
            line = bounds_lines(k)[0 if fan_side < 0 else 1]
            r1 = r_out - (RAIL_IN if i == ROWS - 1 else .05)
            pts = [polar(r, theta(line, r, -fan_side * RAIL_IN)) for r in (r_in + .05, r1)]
            balustrade(rail, pts, top)
    return body, rail, step


def balustrade(parts, pts, top):
    """Glass railing 1.1 m high with a white handrail, in the tread's slot; its foot stays 5 cm below the tread."""
    for p, q in zip(pts, pts[1:]):
        d = (q[1] - p[1], -(q[0] - p[0]), 0)
        strip(parts['rail_glass'], p, q, top - .05, top + RAIL_H - .06, d)
        strut(parts['brace'], (p[0], p[1], top + RAIL_H - .03), (q[0], q[1], top + RAIL_H - .03), .06, .06, (0, 0, 1))


def stage_parts():
    parts = defaultdict(Acc)
    zt = FLOOR + STAGE_RISE
    r1 = STAGE_R - .18
    n = 64
    ring = [polar(r1, TAU * i / n) for i in range(n)]
    bsurface(parts['oak'], [(SC[0], SC[1], zt)] + [(x, y, zt) for x, y in ring],
             [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], lambda c: (0, 0, 1))
    for i in range(n):
        a, b = TAU * i / n, TAU * (i + 1) / n
        quad(parts['riser'], [polar(r1, a, zt), polar(r1, b, zt), polar(STAGE_R, b, zt), polar(STAGE_R, a, zt)], (0, 0, 1))
    lathe_z(parts['riser'], SC[0], SC[1], [(STAGE_R, zt - STAGE_SKIRT), (STAGE_R, zt - EDGE)], n, closed=False)
    lathe_z(parts['system'], SC[0], SC[1], [(STAGE_R, zt - EDGE), (STAGE_R, zt)], n, closed=False)
    return parts


# ---------------------------------------------------------------- states and timeline (design section 5)

def has_rail(i, k):
    return i == ROWS - 1 or k in (0, 4)


def pname(i, k):
    return f'q08b_panel_r{i}_{k}'


def ease(u):
    u = min(1.0, max(0.0, u))
    return u * u * (3 - 2 * u)


def panel_start(i, k):
    return 2.5 + .7 * i + .1 * ORDER.index(k)


def state_at(t):
    """Pose at t seconds after the vote reaches B (0 = yesterday, >= 10.5 = today)."""
    st = {'stage': ease((t - 2.0) / 1.5), 'panel': {}, 'rail': {}, 'step': {}}
    for i in range(ROWS):
        for k in range(5):
            s0 = panel_start(i, k)
            f = ease((t - s0) / 1.6)
            st['panel'][(i, k)] = f
            if has_rail(i, k):
                st['rail'][(i, k)] = ease((t - s0 - 1.6 - .5) / .6)
            if k in (1, 3):
                st['step'][(i, k)] = f
    n, s = list(YESTERDAY_X['n']), list(YESTERDAY_X['s'])
    s[1] = 12.0 + (9.6 - 12.0) * ease((t - 4.0) / 2.5)
    n[2] = 15.0 + (13.4 - 15.0) * ease((t - 6.0) / 3.5)
    st['walls'] = {'n': tuple(n), 's': tuple(s)}
    return st


def moment_state():
    """The target's moment: today's plan, row 7's centre panel half up (railing still sunk), n3 sliding at x 14.2."""
    st = state_at(99)
    st['panel'][(7, 2)] = .5
    st['rail'][(7, 2)] = 0.0
    n = list(st['walls']['n'])
    n[2] = 14.2
    st['walls']['n'] = tuple(n)
    return st


STATES = {'yesterday': state_at(0), 'half': state_at(5.6), 'moment': moment_state(), 'today': state_at(99)}


def apply(bpy, st):
    O = bpy.data.objects
    O['q08b_stage'].location.z = FOOT - STAGE_RISE * (1 - st['stage'])
    for (i, k), f in st['panel'].items():
        O[pname(i, k)].location.z = FOOT - rise(i) * (1 - f)
    for (i, k), f in st['rail'].items():
        O[pname(i, k) + '_rail'].location.z = -RAIL_SINK * (1 - f)
    for (i, k), f in st['step'].items():
        O[pname(i, k) + '_step'].location.z = STEP / 2 * (1 - f)
    for side, xs in st['walls'].items():
        for j, x in enumerate(xs):
            O[f'q08b_wall_{side}{j + 1}'].location.x = x
    bpy.context.view_layer.update()


# ---------------------------------------------------------------- assembly

STATIC = {
    'q08b_shell': (band,), 'q08b_gallery': (gallery,), 'q08b_floor': (floor_surface,), 'q08b_roof': (roof,),
    'q08b_roof_glass': (roof_glass,), 'q08b_rails': (ceiling_rails,), 'q08b_room_rows': (room_rows,),
    'q08b_stalls': (stalls,), 'q08b_furniture': (furniture,), 'q08b_doors': (entrance_doors,),
}


def make_objects(bpy, root):
    from geo_helpers import finish_mesh, material
    import bmesh
    mats = {}

    def mat(role):
        if role not in mats:
            rgba, emit, strength = Q08B_ROLES[role]
            m = material('q08b_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
            bsdf = next(nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED')
            bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
            if role in SPECULAR:
                bsdf.inputs['Specular IOR Level'].default_value = SPECULAR[role]
            if role in DOUBLE:
                m.use_backface_culling = False
            mats[role] = m
        return mats[role]

    tris, per = 0, {}

    def multi(name, parts, parent, shift=(0, 0, 0), location=(0, 0, 0)):
        """One object from several role accumulators (one material slot each), vertices moved by -shift."""
        nonlocal tris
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
        bmesh.ops.translate(bm, verts=bm.verts, vec=tuple(-v for v in shift))
        bm.to_mesh(me)
        bm.free()
        for k in order:
            me.materials.append(mat(k))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = parent
        ob.location = location
        n = sum(len(p.vertices) - 2 for p in me.polygons)
        per[name] = n
        tris += n
        return ob

    for name, fns in STATIC.items():
        parts = defaultdict(Acc)
        for fn in fns:
            fn(parts)
        multi(name, parts, root)
    org = (SC[0], SC[1], FOOT)
    ob = multi('q08b_stage', stage_parts(), root, org, org)
    ob['q08b_rise'] = STAGE_RISE
    for i in range(ROWS):
        r_in, r_out = row_radii(i)
        for k in range(5):
            body, rail, step = panel(i, k)
            cx, cy = footprint_centroid(k, r_in, r_out)
            org = (cx, cy, FOOT)
            ob = multi(pname(i, k), body, root, org, org)
            ob['q08b_rise'] = rise(i)
            if rail:
                multi(pname(i, k) + '_rail', rail, ob, org)
            if step:
                multi(pname(i, k) + '_step', step, ob, org)
    for side, sy in (('n', 1), ('s', -1)):
        for j, x in enumerate(TODAY_X):
            parts = defaultdict(Acc)
            sliding_wall(parts, x, sy)
            org = (x, sy * RAIL_Y[1], WALL_Z0)
            multi(f'q08b_wall_{side}{j + 1}', parts, root, org, org)
    apply(bpy, STATES['today'])
    return tris, per


def summary(per):
    return dict(sorted(per.items(), key=lambda kv: -kv[1])[:12])


def clear_live(bpy):
    for ob in list(bpy.data.objects):
        if ob.name.startswith(('Q08B_', 'q08b_')):
            bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials):
        for d in list(coll):
            if d.name.startswith(('q08b_', 'tmp')) and d.users == 0:
                coll.remove(d)


def build_live():
    import bpy
    clear_live(bpy)
    root = bpy.data.objects.new(ROOT, None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    print('@@LIVE@@', {'tris': tris, 'top': summary(per)})
    return tris, per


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
    print('@@BUILD@@', {'tris': tris, 'glb_bytes': os.path.getsize(glb), 'top': summary(per)})


if __name__ == '__main__':
    main()
