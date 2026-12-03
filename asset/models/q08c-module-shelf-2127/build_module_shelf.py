"""Q08-C module shelf (design .dream-loop/q08c/Q08-C_Design.md v1.1, target 船で届く部屋を差し込む摩天楼.png, 2026-12-03):
a white shelf of thick rounded columns and beams, 4 cells wide x 2 rows x 5 levels over a ground arcade. Each cell takes
one room module that its users rent, furnish and have flown in by airship; the airship lowers it down the front, a guide
trolley on the top beam rings the cable, and forks reach out of the cell to take the module in. What stands in the shelf
depends on who comes.

Building only (owner rule 2026-11-30): no people, plaza or surrounding trees. The modules, guide trolleys, airship
(its own node), roof-garden trees, arcade storefronts and corridor docking frames belong to the building.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_module_shelf.py
Writes q08c-module-shelf-2127.blend and .glb next to this file, posed in the GLB state (module inserted, lock lit,
trolley at X +5 with its ring open, airship at the delivery position with the hook stowed). apply(bpy, state_at(t)) or
apply(bpy, STATES[name]) re-poses the moving parts.

Design coordinates are BLENDER (X along the long side, front -Y, Z up), origin on the ground at the plan centre; the GLB is
three.js (x, y up, z = -Y). Root Q08CS_MODULE_SHELF. Static groups q08cs_frame (columns, beams, slabs, rounded joints,
corner legs and roots, top beams, the flush forks of the other cells), q08cs_corridor, q08cs_cores, q08cs_arcade,
q08cs_roof (garden, trees, railings). Static modules q08cs_module_{f|b}{level}_{column} (front / back row, level 0-4,
column 0-3 from -X) each with a child _shell; one mesh per chassis (q08cs_chassis) and per shell kind and colour, shared.
Runtime nodes (not merged with the static meshes):
  q08cs_airship              airship with gondola, ducted-fan housings, fins and lights; origin at the envelope centre,
                             delivery position (5, -16.1, 54).
  q08cs_fan_1..4             fan blades, children of the airship; origin on the fan axis (local X): spin about X.
  q08cs_cable                main cable, child of the airship; 1 m long down -Z from the winch (origin, gondola floor):
                             scale Z to the winch-hook distance every frame.
  q08cs_hook                 hook, 4 champagne slings, spreader and 4 drops to the chassis lugs, child of the airship;
                             origin at the hook top (cable end): translate along Z only. Module bottom = hook top - 7.55
                             while attached.
  q08cs_module_hoist         the module being inserted (pod with a roof planter), child _shell; origin at the chassis
                             bottom centre: (5, -16.1, 29.0) hanging at the start, (5, -6.2, 22.0) inserted (exported).
  q08cs_guide_f, _b          front / back guide trolleys (two 4 m rings on the top beam, arm out to the guide ring);
                             origin on the beam axis (x, -+11.2, 36): translate along X (-15 ... 15). Exported at 5 / -5.
  q08cs_guide_f_ring         empty at the front guide ring centre (local (0, -4.9, 1)); its children
  q08cs_guide_f_ring_l, _r   the two halves: X -0.55 / +0.55 open (exported), 0 closed.
  q08cs_forks_t              target cell's fork tip stage: origin at its retracted tip (5, -11.2, 22.0); translate -Y 9.9.
  q08cs_forks_t_mid          its middle stage (design addition): same origin, translate -Y half as far.
  q08cs_lock_t               target docking frame's lock light (#BFE0FF): runtime switches its emission (lit exported).
Only glow: lock lights (#BFE0FF), the airship's navigation lights (#EEF6FF / #BFE0FF), lift-core lights (#EEF6FF).
"""
import math
import os
import random
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
for _p in (MODELS, os.path.join(MODELS, 'city-kit-2127'), os.path.join(MODELS, 'q08a-calendar-hall-2127')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
from geo_helpers import Acc, T, bbox, blob, bsolid, bsurface, rrect_pts  # noqa: E402
from build_calendar_hall import box3, cross, lathe_x, quad, unit  # noqa: E402  (Q08-A helpers, same lot)
import modules as M  # noqa: E402

NAME = 'q08c-module-shelf-2127'
ROOT = 'Q08CS_MODULE_SHELF'
TAU = math.pi * 2

# ---------------------------------------------------------------- grid (Blender metres, design section 2)
COL_X = (-20.0, -10.0, 0.0, 10.0, 20.0)
COL_Y = (-11.2, -1.2, 1.2, 11.2)
CELL_X = (-15.0, -5.0, 5.0, 15.0)
ROW_Y = {'f': -6.2, 'b': 6.2}
SILLS = tuple(7.0 + 5.0 * k for k in range(5))  # 7 12 17 22 27
ROOF = 32.0
LEVELS = SILLS + (ROOF,)
COL, COL_R = 1.0, .12
BEAM_W, BEAM_D = 1.0, .8
SLAB_T, FLOOR_DROP = .3, .06                    # slab top 6 cm under the sill: the forks lie on it, tops at the sill
R_TOP, R_BOT, R_ARCH, R_CORR = 1.15, .45, 3.0, .7  # rounded joints: cell top / bottom corners, ground arches, corridor
LEG, LEG_X, LEG_R = 1.8, 20.4, .35              # corner legs, moved 0.4 out in X so their inner face meets the cells
TOP_Z, TOP_S, TOP_ARC = 36.0, 1.6, 4.5
LEG_TOP, TOP_END = TOP_Z - TOP_ARC, LEG_X - TOP_ARC   # 31.5, 15.9
X_OUT, Y_OUT = 23.5, 15.0                       # roots splay to these outer faces

# ---------------------------------------------------------------- modules
MOD, MOD_H, CH = 8.4, 4.0, .4                   # module 8.4 x 8.4 x 4.0, chassis 0.4
RAIL_X, RAIL_H = 2.5, .06
SHELL_X = 3.8                                   # shells stay inside +-3.8 so the spreader's drops (+-4.0) clear them
LUG = .15
HANG_Y = 16.1
HOIST_Z0, HOIST_Z1 = 29.0, 22.2
FORK_TRAVEL, FORK_TIP = 9.9, 11.2
TARGET = ('f', 3, 2)
FORK_W, MID_W = .3, .12

# ---------------------------------------------------------------- guide trolleys, rig and airship
GUIDE_F_X, GUIDE_B_X = 5.0, -5.0
GUIDE_ARM, GUIDE_DZ = 4.9, 1.0                   # guide ring centre (x, -+16.1, 37)
RING_R, RING_T, RING_DX = 1.75, .25, .8
GRING_R, GRING_T, GRING_OPEN = .5, .09, .55
HOOK_H, SLING_H, DROP, SPREAD = .5, 2.6, 3.9, 4.0
RIG_TOP = CH + LUG + DROP + SLING_H + HOOK_H     # 7.55 hook top over the module bottom
AIR_C = (5.0, -16.1, 54.0)
AIR_A, AIR_B, AIR_H = 30.0, 8.0, 7.0
WINCH = -8.5                                     # gondola floor, local to the airship (world 45.5)
HOOK_STOW = WINCH - .1
AIR_BACK = 1.5                                   # after release the airship backs 1.5 m away from the facade

COOL = (.855, .922, 1.0, 1)                      # #EEF6FF
BLUE = (.521, .746, 1.0, 1)                      # #BFE0FF


def lin(h, a=1.0):
    h = h.lstrip('#')
    f = lambda x: x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)


Q08CS_ROLES = {
    'frame': (lin('F2F2EE'), None, 0),           # columns, beams, legs: pearl white
    'steel': (lin('C9CDD2'), None, 0),           # forks, rails, ring liners
    'trolley': (lin('EEF0EE'), None, 0),         # guide trolleys, spreader
    'gold': (lin('CDB27A'), None, 0),            # slings
    'cable': (lin('3A3D42'), None, 0),
    'deck': (lin('E2C9A0'), None, 0),            # corridor and roof decks, light wood
    'rail_glass': ((.85, .92, .95, .18), None, 0),
    'core_glass': ((.80, .88, .92, .22), None, 0),
    'shop_glass': ((.72, .82, .86, .32), None, 0),
    'lock_on': (BLUE, BLUE, 6.0),
    'lock_off': (lin('8C9298'), None, 0),
    'core_light': (COOL, COOL, 4.0),
    'nav_cool': (COOL, COOL, 8.0),
    'nav_blue': (BLUE, BLUE, 8.0),
    'planter': (lin('F2F2EE'), None, 0),
    'soil': (lin('5A4632'), None, 0),
    'grass': (lin('6E9A4E'), None, 0),
    'hull': (lin('F4F4F0'), None, 0),
    'hull_seam': (lin('D4D6D2'), None, 0),
    'gondola': (lin('D8DBDE'), None, 0),         # gondola, fan ducts, fins
    'blade': (lin('8E949A'), None, 0),
    'dark': (lin('2A2D31'), None, 0),            # winch mouth, door glass of the chassis
    'chassis': (lin('F2F2EE'), None, 0),
    'm_white': (lin('F7F5F0'), None, 0),
    'm_pink': (lin('F2B8C6'), None, 0),
    'm_lilac': (lin('C9B3E6'), None, 0),
    'm_aqua': (lin('9FD8E0'), None, 0),
    'm_amber': (lin('E8C27A'), None, 0),
    'm_mint': (lin('BFE3C8'), None, 0),
    'm_wood': (lin('D2A46C'), None, 0),
    'g_clear': ((.86, .93, .96, .22), None, 0),
    'g_aqua': (lin('9FD8E0', .55), None, 0),
    'g_pink': (lin('F2B8C6', .6), None, 0),
    'g_window': ((.20, .28, .34, .7), None, 0),
    'furn': (lin('EDEBE6'), None, 0),
    'furn_wood': (lin('C89B64'), None, 0),
    'plant': (lin('5E8F45'), None, 0),
    'plant_l': (lin('8DB45A'), None, 0),
}
ROUGH = {'frame': .35, 'steel': .3, 'trolley': .3, 'gold': .3, 'cable': .5, 'deck': .6, 'rail_glass': .05,
         'core_glass': .05, 'shop_glass': .05, 'hull': .5, 'hull_seam': .5, 'gondola': .4, 'blade': .4, 'dark': .3,
         'chassis': .35, 'g_clear': .05, 'g_aqua': .05, 'g_pink': .05, 'g_window': .1, 'm_white': .4, 'm_wood': .6,
         'm_lilac': .7, 'plant': .9, 'plant_l': .9, 'grass': .9, 'soil': .9}
METAL = {'frame': .1, 'steel': .85, 'trolley': .3, 'gold': 1.0, 'cable': .5, 'gondola': .2, 'blade': .5}
SMOOTH = {'frame': 40, 'hull': 60, 'trolley': 40, 'gold': 60, 'cable': 60, 'm_white': 45, 'm_pink': 45, 'm_mint': 45,
          'g_clear': 60, 'g_aqua': 60, 'g_pink': 60, 'm_lilac': 60, 'm_wood': 40, 'plant': 1, 'plant_l': 1}
DOUBLE = ('rail_glass', 'core_glass', 'shop_glass', 'g_clear', 'g_aqua', 'g_pink', 'g_window', 'm_lilac', 'm_wood',
          'm_white', 'hull_seam')
SPECULAR = {'rail_glass': .3, 'core_glass': .3, 'shop_glass': .3, 'g_clear': .3, 'g_aqua': .3, 'g_pink': .3}


# ---------------------------------------------------------------- vector helpers (Blender coordinates)

def add(a, b):
    return tuple(x + y for x, y in zip(a, b))


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def mul(a, s):
    return tuple(x * s for x in a)


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def circle(r, n):
    return [(r * math.cos(TAU * i / n), r * math.sin(TAU * i / n)) for i in range(n)]


def rrect(hw, hd, r, n=2):
    return rrect_pts(0.0, 0.0, hw, hd, (r,) * 4, n)


# ---------------------------------------------------------------- primitives (Blender coordinates)

def loft(acc, rings, caps=True, closed_path=False, ring_closed=True, want=None):
    """Faces between consecutive point rings (equal counts). Solid (winding fixed) unless want is given."""
    verts, idx = [], []
    for r in rings:
        idx.append(list(range(len(verts), len(verts) + len(r))))
        verts += list(r)
    faces = []
    for a in range(len(rings) if closed_path else len(rings) - 1):
        r0, r1 = idx[a], idx[(a + 1) % len(rings)]
        m = len(r0)
        faces += [(r0[i], r0[(i + 1) % m], r1[(i + 1) % m], r1[i]) for i in range(m if ring_closed else m - 1)]
    if caps and not closed_path:
        faces += [tuple(reversed(idx[0])), tuple(idx[-1])]
    if want is None:
        bsolid(acc, verts, faces)
    else:
        bsurface(acc, verts, faces, want)


def prism(acc, pts, z0, z1, cx=0.0, cy=0.0):
    loft(acc, [[(cx + x, cy + y, z0) for x, y in pts], [(cx + x, cy + y, z1) for x, y in pts]])


def extrude(acc, pts, vec):
    loft(acc, [list(pts), [add(p, vec) for p in pts]])


def frame_of(t, s):
    """Section axes for tangent t: s (side, perpendicular to a planar path) and u = t x s."""
    return s, unit(cross(t, s))


def sweep_path(acc, pts, secs, side, caps=True):
    """Sweep sections secs[i] = [(s, u), ...] along the planar polyline pts (side = unit normal of the path's plane)."""
    rings = []
    for i, p in enumerate(pts):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        s, u = frame_of(unit(sub(b, a)), side)
        rings.append([add(p, add(mul(s, q[0]), mul(u, q[1]))) for q in secs[i]])
    loft(acc, rings, caps=caps)


def side_for(t):
    ref = (0.0, 0.0, 1.0) if abs(t[2]) < .95 else (1.0, 0.0, 0.0)
    return unit(cross(ref, t))


def bar(acc, a, b, w, h, r=0.0, n=2, side=None):
    """Straight bar a -> b, section w (side) x h (up), corners rounded r."""
    t = unit(sub(b, a))
    side = side or side_for(t)
    sec = rrect(w / 2, h / 2, min(r, w / 2 - 1e-3, h / 2 - 1e-3), n) if r > 0 else \
        [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)]
    sweep_path(acc, [a, b], [sec, sec], side)


def rod(acc, a, b, r, n=8):
    t = unit(sub(b, a))
    sec = circle(r, n)
    sweep_path(acc, [a, b], [sec, sec], side_for(t))


def path_rod(acc, pts, r, n=8, side=None):
    sec = circle(r, n)
    side = side or side_for(unit(sub(pts[-1], pts[0])))
    sweep_path(acc, pts, [sec] * len(pts), side)


def basis(ax):
    ax = unit(ax)
    ref = (0.0, 0.0, 1.0) if abs(ax[2]) < .9 else (1.0, 0.0, 0.0)
    e1 = unit(cross(ax, ref))
    return ax, e1, cross(ax, e1)


def torus(acc, c, ax, R, r, nM, nm, a0=0.0, a1=TAU, e1=None):
    ax, b1, b2 = basis(ax)
    if e1 is not None:
        b1 = unit(e1)
        b2 = cross(ax, b1)
    full = abs(a1 - a0 - TAU) < 1e-6
    rings = []
    for i in range(nM if full else nM + 1):
        u = a0 + (a1 - a0) * i / nM
        d = add(mul(b1, math.cos(u)), mul(b2, math.sin(u)))
        cen = add(c, mul(d, R))
        rings.append([add(cen, add(mul(d, r * math.cos(v)), mul(ax, r * math.sin(v))))
                      for v in (TAU * j / nm for j in range(nm))])
    loft(acc, rings, caps=not full, closed_path=full)


def band(acc, c, ax, r, w, n, inward=True):
    """Open cylindrical band (radius r, width w along ax) looking inward or outward."""
    ax, b1, b2 = basis(ax)
    rings = [[add(add(c, mul(ax, s)), add(mul(b1, r * math.cos(TAU * i / n)), mul(b2, r * math.sin(TAU * i / n))))
              for i in range(n)] for s in (-w / 2, w / 2)]
    sg = -1 if inward else 1
    loft(acc, rings, caps=False, want=lambda q: mul(sub(sub(q, c), mul(ax, sum((q[k] - c[k]) * ax[k] for k in range(3)))), sg))


def cyl(acc, c, r, z0, z1, n=12):
    prism(acc, circle(r, n), z0, z1, c[0], c[1])


def disc(acc, c, ax, r, n, want):
    ax, b1, b2 = basis(ax)
    pts = [add(c, add(mul(b1, r * math.cos(TAU * i / n)), mul(b2, r * math.sin(TAU * i / n)))) for i in range(n)]
    bsurface(acc, pts, [tuple(range(n))], lambda q: want)


def dome(acc, c, rx, ry, rz, nu, nv, solid=False, lat_top=90.0):
    """Upper half-ellipsoid from its equator at c (z up); pole closed; bottom capped when solid, else open surface."""
    verts, rings = [], []
    for j in range(nv):
        la = math.radians(lat_top * j / nv)
        rings.append(list(range(len(verts), len(verts) + nu)))
        verts += [(c[0] + rx * math.cos(la) * math.cos(TAU * i / nu), c[1] + ry * math.cos(la) * math.sin(TAU * i / nu),
                   c[2] + rz * math.sin(la)) for i in range(nu)]
    pole = len(verts)
    verts.append((c[0], c[1], c[2] + rz))
    faces = []
    for j in range(nv - 1):
        r0, r1 = rings[j], rings[j + 1]
        faces += [(r0[i], r0[(i + 1) % nu], r1[(i + 1) % nu], r1[i]) for i in range(nu)]
    faces += [(rings[-1][i], rings[-1][(i + 1) % nu], pole) for i in range(nu)]
    if solid:
        faces.append(tuple(reversed(rings[0])))
        bsolid(acc, verts, faces)
    else:
        bsurface(acc, verts, faces, lambda q: ((q[0] - c[0]) / rx ** 2, (q[1] - c[1]) / ry ** 2, (q[2] - c[2]) / rz ** 2))


def bush(parts, p, r, seed=0.0, dark=False):
    """Leafy shrub (city kit leaf_clump: leaf cards round a dark core) standing on p (Blender)."""
    ctx = M.Ctx({k: parts['kit_' + k] for k in M.ROLES}, random.Random(int(seed * 977) + 31))
    roles = ('green', 'leaf_l') if dark else ('leaf_l', 'green')
    M.leaf_clump(ctx, T((p[0], p[1], p[2] + r * .55)), (r, r * .7, r), roles, 'green', max(10, int(30 * r)), .16 + .2 * r,
                 .3, 2)


def flower(acc, p, r, seed=0.0):
    blob(acc, T(p), (r, r * .8, r), sub=1, seed=seed, noise=.16, flat=.5)


def fillet(acc, corner, du, dv, R, wdir, w, n=6):
    """Concave rounded joint filling the corner between two faces: du runs along one member away from the other,
    dv along the other; wdir/w = the member width it spans."""
    prof = [(0.0, 0.0)] + [(R - R * math.sin(math.radians(90 * j / n)), R - R * math.cos(math.radians(90 * j / n)))
                           for j in range(n + 1)]
    half = mul(wdir, w / 2)
    pts = [sub(add(corner, add(mul(du, u), mul(dv, v))), half) for u, v in prof]
    extrude(acc, pts, mul(wdir, w))


def bezier(p0, p1, p2, n):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
            for t in (i / n for i in range(n + 1))]


# ---------------------------------------------------------------- the shelf frame

def face_y(x, y):
    """Inner face of the member at column point (x, y) along Y (legs are wider)."""
    return .9 if abs(x) == 20 and abs(y) == 11.2 else .5


def frame(p):
    f = p['frame']
    for x in COL_X:
        for y in COL_Y:
            if abs(x) == 20 and abs(y) == 11.2:
                continue
            prism(f, rrect(COL / 2, COL / 2, COL_R), 0.0, ROOF - FLOOR_DROP, x, y)
    for z in LEVELS:
        top = z - FLOOR_DROP
        bbox(f, (0, 0, top - SLAB_T / 2), (41.0, 23.4, SLAB_T))
        for y in COL_Y:
            bar(f, (-20.5, y, top - BEAM_D / 2), (20.5, y, top - BEAM_D / 2), BEAM_W, BEAM_D, .1)
        for x in COL_X:
            bar(f, (x, -11.7, top - BEAM_D / 2), (x, 11.7, top - BEAM_D / 2), BEAM_W, BEAM_D, .1)
    # rounded joints: every cell opening has rounded corners; arches at the ground arcade
    for z in LEVELS:
        top = z - FLOOR_DROP
        soffit = top - BEAM_D
        for y in COL_Y:
            for xa, xb in zip(COL_X, COL_X[1:]):
                for xf, du in ((xa + .5, (1, 0, 0)), (xb - .5, (-1, 0, 0))):
                    if z == SILLS[0]:
                        fillet(f, (xf, y, soffit), du, (0, 0, -1), R_ARCH, (0, 1, 0), BEAM_W, 9)
                    else:
                        fillet(f, (xf, y, soffit), du, (0, 0, -1), R_TOP, (0, 1, 0), BEAM_W, 6)
                    if z < ROOF:
                        fillet(f, (xf, y, top), du, (0, 0, 1), R_BOT, (0, 1, 0), BEAM_W, 5)
        for x in COL_X:
            for ya, yb in zip(COL_Y, COL_Y[1:]):
                corr = ya == -1.2
                for yf, du in ((ya + face_y(x, ya), (0, 1, 0)), (yb - face_y(x, yb), (0, -1, 0))):
                    r = R_CORR if corr else (R_ARCH if z == SILLS[0] else R_TOP)
                    fillet(f, (x, yf, soffit), du, (0, 0, -1), r, (1, 0, 0), BEAM_W, 9 if r == R_ARCH else 6)
                    if z < ROOF and not corr:
                        fillet(f, (x, yf, top), du, (0, 0, 1), R_BOT, (1, 0, 0), BEAM_W, 5)
    legs(f)
    forks_static(p)


def leg_sec(s):
    return rrect(s / 2, s / 2, LEG_R, 3)


def legs(f):
    """Corner legs rising into the two top beams (arcs of R 4.5 at the ends), and their roots below 7 m."""
    for sy in (-1, 1):
        y = sy * 11.2
        pts, sizes = [], []
        pts += [(-LEG_X, y, SILLS[0] + .5), (-LEG_X, y, LEG_TOP)]
        sizes += [LEG, LEG]
        n = 12
        for i in range(1, n + 1):
            a = math.pi / 2 * i / n
            pts.append((-TOP_END - TOP_ARC * math.cos(a), y, LEG_TOP + TOP_ARC * math.sin(a)))
            sizes.append(LEG + (TOP_S - LEG) * i / n)
        for x in (-8.0, 0.0, 8.0):
            pts.append((x, y, TOP_Z))
            sizes.append(TOP_S)
        for i in range(n, 0, -1):
            a = math.pi / 2 * i / n
            pts.append((TOP_END + TOP_ARC * math.cos(a), y, LEG_TOP + TOP_ARC * math.sin(a)))
            sizes.append(LEG + (TOP_S - LEG) * i / n)
        pts += [(LEG_X, y, LEG_TOP), (LEG_X, y, SILLS[0] + .5)]
        sizes += [LEG, LEG]
        sweep_path(f, pts, [leg_sec(s) for s in sizes], (0.0, 1.0, 0.0))
        for sx in (-1, 1):
            x = sx * LEG_X
            # trunk to the ground with a flared foot
            loft(f, [[(x + a, y + b, z) for a, b in leg_sec(s)] for s, z in
                     ((2.3, 0.0), (2.0, .5), (1.75, 1.6), (1.75, 5.5), (LEG, SILLS[0] + .6))])
            for foot, side in (((sx * (X_OUT - 1.0), y, 0.0), (0.0, 1.0, 0.0)),
                               ((x, sy * (Y_OUT - 1.0), 0.0), (1.0, 0.0, 0.0))):
                start = (x, y, SILLS[0] + 1.8)
                ctrl = (foot[0] if side[1] else x, foot[1] if side[0] else y, 7.2)
                pts = bezier(start, ctrl, (foot[0], foot[1], .5), 14) + [foot]
                sizes = [1.7 - .45 * i / 14 for i in range(15)] + [2.0]
                sizes[-2], sizes[-3] = 1.6, 1.38
                sweep_path(f, pts, [leg_sec(s) for s in sizes], side)


def cells():
    for row in 'fb':
        for k in range(5):
            for c in range(4):
                yield row, k, c


def forks_static(p):
    """Flush forks lying in every cell's floor (the target's are runtime nodes)."""
    for row, k, c in cells():
        if (row, k, c) == TARGET:
            continue
        sy = -1 if row == 'f' else 1
        z = SILLS[k]
        for dx in (-RAIL_X, RAIL_X):
            bbox(p['steel'], (CELL_X[c] + dx, sy * 6.7, z - FLOOR_DROP / 2), (FORK_W + MID_W, 9.0, FLOOR_DROP))


def forks_parts(stage):
    """Target fork stage in its own frame (origin at the retracted tip, extends toward -Y)."""
    parts = defaultdict(Acc)
    z0 = -FLOOR_DROP + .005
    for dx in (-RAIL_X, RAIL_X):
        if stage == 'tip':
            bar(parts['steel'], (dx, 0.0, z0 / 2), (dx, 9.3, z0 / 2), FORK_W, -z0)
        else:
            ox = dx + (FORK_W + MID_W) / 2 * (1 if dx > 0 else -1)
            bar(parts['steel'], (ox, .15, z0 / 2), (ox, 9.15, z0 / 2), MID_W, -z0)
    return parts


# ---------------------------------------------------------------- corridor, cores, arcade, roof

def occupied(cell):
    return cell in OCC or cell == TARGET


def corridor(p):
    for k, z in enumerate(SILLS):
        bbox(p['deck'], (0, 0, z - FLOOR_DROP / 2), (41.0, 2.4, FLOOR_DROP))
        for row in 'fb':
            y = -1.2 if row == 'f' else 1.2
            sy = -1 if row == 'f' else 1
            for c, cx in enumerate(CELL_X):
                for xa, xb in ((cx - 4.5, cx - 1.05), (cx + 1.05, cx + 4.5)):
                    quad(p['rail_glass'], [(xa, y, z), (xb, y, z), (xb, y, z + 1.05), (xa, y, z + 1.05)], (0, sy, 0))
                    rod(p['trolley'], (xa, y, z + 1.08), (xb, y, z + 1.08), .03, 6)
                docking(p, cx, y, sy, z, (row, k, c))


def docking(p, cx, y, sy, z, cell):
    """Docking frame at the corridor edge with a short gangway to the module's door and a lock light on top."""
    t = p['trolley']
    for dx in (-1.0, 1.0):
        bbox(t, (cx + dx, y + sy * .35, z + 1.4), (.14, .7, 2.8))
    bbox(t, (cx, y + sy * .35, z + 2.73), (2.14, .7, .14))
    bbox(p['gondola'], (cx, y + sy * .35, z + 2.62), (1.86, .7, .08))
    if not occupied(cell):
        quad(p['rail_glass'], [(cx - .93, y, z), (cx + .93, y, z), (cx + .93, y, z + 2.66), (cx - .93, y, z + 2.66)],
             (0, sy, 0))
    if cell != TARGET:
        bbox(p['lock_on' if occupied(cell) else 'lock_off'], (cx, y + sy * .35, z + 2.85), (.42, .3, .1))


def lock_parts():
    parts = defaultdict(Acc)
    bbox(parts['lock_on'], (0, 0, 0), (.42, .3, .1))
    return parts


def cores(p):
    t, g = p['frame'], p['core_glass']
    for sx in (-1, 1):
        xi, xo = sx * 20.5, sx * 23.5
        xm = (xi + xo) / 2
        for x in (sx * 20.65, sx * 23.35):
            for y in (-2.85, 2.85):
                prism(t, rrect(.15, .15, .06), 0.0, 33.0, x, y)
        for z in LEVELS + (33.0,):
            for y in (-2.85, 2.85):
                bar(t, (xi, y, z - .2), (xo, y, z - .2), .3, .4, .05)
            bar(t, (sx * 23.35, -3.0, z - .2), (sx * 23.35, 3.0, z - .2), .3, .4, .05)
            bbox(p['deck'], (xm, 0, z - .03), (2.9, 5.7, .06))
        bbox(t, (xm, 0, 33.15), (3.0, 6.1, .3))
        for z in LEVELS:                                       # white spandrel bands behind the glass at every floor
            bbox(t, (xo - sx * .06, 0, z - .55), (.1, 5.7, 1.1))
            for y in (-2.89, 2.89):
                bbox(t, (xm, y, z - .55), (2.7, .1, 1.1))
        for (a, b), want in ((((xo, -2.95), (xo, 2.95)), (sx, 0, 0)), (((xi, -2.95), (xo, -2.95)), (0, -1, 0)),
                             (((xi, 2.95), (xo, 2.95)), (0, 1, 0))):
            quad(g, [(a[0], a[1], 0.0), (b[0], b[1], 0.0), (b[0], b[1], 33.0), (a[0], a[1], 33.0)], want)
        # lift shaft and car (outer half, +Y), scissor stair (-Y)
        lx, ly = sx * 22.55, 1.75
        for a, b, want in (((-.8, -.8), (.8, -.8), (0, -1, 0)), ((.8, -.8), (.8, .8), (1, 0, 0)),
                           ((.8, .8), (-.8, .8), (0, 1, 0)), ((-.8, .8), (-.8, -.8), (-1, 0, 0))):
            quad(g, [(lx + a[0], ly + a[1], 0.0), (lx + b[0], ly + b[1], 0.0), (lx + b[0], ly + b[1], 33.0),
                     (lx + a[0], ly + a[1], 33.0)], want)
        for dx in (-.8, .8):
            for dy in (-.8, .8):
                prism(t, rrect(.05, .05, .02), 0.0, 33.0, lx + dx, ly + dy)
        bbox(t, (lx, ly, 17.0 + 1.25), (1.4, 1.4, 2.5))
        bases = (0.0, 2.0) + LEVELS[:-1]               # flights from the ground and between the levels
        for z0, z1 in zip(bases, bases[1:] + (ROOF,)):
            mid = (z0 + z1) / 2
            bar(t, (sx * 21.35, -2.2, z0 + .1), (sx * 21.35, .3, mid), 1.0, .2)
            bar(t, (sx * 22.45, .3, mid), (sx * 22.45, -2.2, z1 + .1), 1.0, .2)
            bbox(t, (sx * 21.9, .75, mid), (2.3, .9, .2))
            bbox(p['core_light'], (xm, -1.0, z1 - .6), (1.6, .12, .03))


def arcade(p):
    """Glass storefronts (front) and lobby (back) under the cells, kept below the arches."""
    for c, cx in enumerate(CELL_X):
        for sy in (-1, 1):
            y0, y1 = sorted((sy * 2.6, sy * 9.6))
            ym = (y0 + y1) / 2
            for a, b, want in (((cx - 3.8, y0), (cx + 3.8, y0), (0, -1, 0)), ((cx + 3.8, y0), (cx + 3.8, y1), (1, 0, 0)),
                               ((cx + 3.8, y1), (cx - 3.8, y1), (0, 1, 0)), ((cx - 3.8, y1), (cx - 3.8, y0), (-1, 0, 0))):
                quad(p['shop_glass'], [(a[0], a[1], 0.0), (b[0], b[1], 0.0), (b[0], b[1], 3.0), (a[0], a[1], 3.0)], want)
            bbox(p['frame'], (cx, ym, 3.12), (7.9, 7.3, .24))
            for x in (cx - 3.8, cx - 1.9, cx, cx + 1.9, cx + 3.8):
                for y in (y0, y1):
                    bbox(p['frame'], (x, y, 1.5), (.1, .1, 3.0))
            for y in (y0 + 2.4, y1 - 2.4):
                for x in (cx - 3.8, cx + 3.8):
                    bbox(p['frame'], (x, y, 1.5), (.1, .1, 3.0))
            bbox(p['furn'], (cx - 1.0, ym + sy * 1.5, .55), (3.2, .7, 1.1))
            for dx in (-2.4, 1.6):
                cyl(p['furn'], (cx + dx, ym - sy * 1.2), .45, .72, .76, 10)
                cyl(p['furn'], (cx + dx, ym - sy * 1.2), .06, 0.0, .72, 6)


def roof(p, rng):
    z = ROOF
    bbox(p['deck'], (0, 0, z - FLOOR_DROP / 2), (40.0, 22.4, FLOOR_DROP))
    kit = {r: p['kit_' + r] for r in M.ROLES}
    ctx = M.Ctx(kit, rng)
    beds = [(cx, cy) for cy in (-4.4, 4.4) for cx in (-15.0, -5.0, 5.0, 15.0)]
    for i, (cx, cy) in enumerate(beds):
        prism(p['planter'], rrect(3.7, 2.0, .8, 3), z, z + .6, cx, cy)
        prism(p['grass'], rrect(3.55, 1.85, .7, 3), z + .6, z + .62, cx, cy)
        for j in range(7):
            bush(p, (cx - 3.0 + 1.0 * j, cy + rng.uniform(-1.1, 1.1), z + .62), rng.uniform(.5, .75), i * 7 + j, j % 2)
        for dx in (-1.8, 1.7):     # tops stay under 35.5 (design) and 3 m inside the top beams
            M.leafy_tree(ctx, T((cx + dx, cy + rng.uniform(-.4, .4), z + .62)), h=2.0, crown=1.25, n=72, size=.42)
    for y in (-11.45, 11.45):
        for xa, xb in ((-19.1, -.6), (.6, 19.1)):
            quad(p['rail_glass'], [(xa, y, z), (xb, y, z), (xb, y, z + 1.1), (xa, y, z + 1.1)], (0, 1 if y > 0 else -1, 0))
            rod(p['trolley'], (xa, y, z + 1.12), (xb, y, z + 1.12), .03, 6)
    for x in (-20.25, 20.25):
        for ya, yb in ((-10.0, -3.2), (3.2, 10.0)):
            quad(p['rail_glass'], [(x, ya, z), (x, yb, z), (x, yb, z + 1.1), (x, ya, z + 1.1)], (1 if x > 0 else -1, 0, 0))
            rod(p['trolley'], (x, ya, z + 1.12), (x, yb, z + 1.12), .03, 6)


# ---------------------------------------------------------------- guide trolleys

def trolley_parts(sy, ring_open=None):
    """Guide trolley in its own frame: origin on the top beam axis; the arm reaches out to sy (front -1, back +1).
    ring_open None leaves the guide ring halves out (runtime nodes); a number builds them in, opened that far."""
    p = defaultdict(Acc)
    for dx in (-RING_DX, RING_DX):
        torus(p['trolley'], (dx, 0.0, 0.0), (1, 0, 0), RING_R, RING_T, 40, 10)
        band(p['steel'], (dx, 0.0, 0.0), (1, 0, 0), RING_R - RING_T * .92, RING_T * 1.2, 40)
        for dy in (-.38, .38):
            rod(p['steel'], (dx, dy - .1, BEAM_D + .227), (dx, dy + .1, BEAM_D + .227), .22, 12)
        bbox(p['trolley'], (dx, 0.0, BEAM_D + .26), (.14, 1.0, .3))
    bar(p['trolley'], (-RING_DX - .1, 0.0, 1.36), (RING_DX + .1, 0.0, 1.36), .7, .24, .08)
    yr = math.sqrt(RING_R ** 2 - GUIDE_DZ ** 2)
    bar(p['trolley'], (-RING_DX, sy * yr, GUIDE_DZ), (RING_DX, sy * yr, GUIDE_DZ), .34, .34, .1)
    tip = sy * (GUIDE_ARM - GRING_R - .15)
    bar(p['trolley'], (0.0, sy * yr, GUIDE_DZ), (0.0, tip, GUIDE_DZ), .46, .38, .12)
    bar(p['steel'], (-1.35, tip, GUIDE_DZ + .06), (1.35, tip, GUIDE_DZ + .06), .16, .16, .04)
    if ring_open is not None:
        for s in (-1, 1):
            ring_half(p, s, sy, s * ring_open, (0.0, sy * GUIDE_ARM, GUIDE_DZ))
    return p


GRING_SHUT = .008                                # halves stop 8 mm short of each other when closed


def ring_half(p, s, sy, dx, c):
    """Half of the guide ring (s -1 left, +1 right) centred at c and moved dx along X; a bracket from the half ring's
    building side runs to its slider on the arm's crossbar (sy = side the arm reaches out to: the building is at -sy)."""
    cc = (c[0] + dx, c[1], c[2])
    a0 = math.pi / 2 if s < 0 else -math.pi / 2
    torus(p['trolley'], cc, (0, 0, 1), GRING_R, GRING_T, 12, 8, a0, a0 + math.pi, e1=(1, 0, 0))
    a = math.radians(90 - s * 25) if sy < 0 else math.radians(270 + s * 25)
    near = (cc[0] + GRING_R * math.cos(a), cc[1] + GRING_R * math.sin(a), cc[2])
    tip = c[1] - sy * (GRING_R + .15)
    bar(p['steel'], near, (near[0], tip, cc[2]), .12, .12)
    bbox(p['steel'], (near[0], tip, cc[2] + .06), (.3, .26, .26))


def ring_half_parts(s):
    """Front guide ring half in the ring-centre frame (the arm comes from +Y)."""
    p = defaultdict(Acc)
    ring_half(p, s, -1, 0.0, (0.0, 0.0, 0.0))
    return p


# ---------------------------------------------------------------- hook rig and airship

def hook_parts():
    """Hook, champagne slings, spreader and drops; origin at the hook top (cable end)."""
    p = defaultdict(Acc)
    cyl(p['steel'], (0, 0), .09, -.1, 0.0, 10)
    prism(p['trolley'], rrect(.2, .2, .07), -HOOK_H + .06, -.1)
    torus(p['steel'], (0, 0, -HOOK_H), (1, 0, 0), .12, .035, 12, 6)
    apex = (0.0, 0.0, -HOOK_H - .06)
    zs = -HOOK_H - SLING_H
    for sx in (-1, 1):
        for sy in (-1, 1):
            corner = (sx * SPREAD, sy * SPREAD, zs)
            rod(p['gold'], apex, corner, .035, 6)
            rod(p['gold'], corner, (sx * SPREAD, sy * SPREAD, zs - DROP + .06), .03, 6)
            torus(p['steel'], (sx * SPREAD, sy * SPREAD, zs - DROP + .03), (1, 0, 0), .06, .02, 8, 4)
            bbox(p['trolley'], (sx * SPREAD, sy * SPREAD, zs), (.34, .34, .3))
    for s in (-1, 1):
        bar(p['trolley'], (-SPREAD, s * SPREAD, zs), (SPREAD, s * SPREAD, zs), .18, .22)
        bar(p['trolley'], (s * SPREAD, -SPREAD, zs), (s * SPREAD, SPREAD, zs), .18, .22)
    return p


def cable_parts():
    p = defaultdict(Acc)
    prism(p['cable'], circle(.04, 8), -1.0, 0.0)
    return p


def hull_x(acc, a, b, h, nu, nv):
    verts, rings = [], []
    for i in range(1, nv):
        s = math.pi * i / nv
        x, rho = a * math.cos(s), math.sin(s)
        rings.append(list(range(len(verts), len(verts) + nu)))
        verts += [(x, b * rho * math.cos(TAU * j / nu), h * rho * math.sin(TAU * j / nu)) for j in range(nu)]
    bow, stern = len(verts), len(verts) + 1
    verts += [(a, 0.0, 0.0), (-a, 0.0, 0.0)]
    faces = [(bow, rings[0][(j + 1) % nu], rings[0][j]) for j in range(nu)]
    for r0, r1 in zip(rings, rings[1:]):
        faces += [(r0[j], r0[(j + 1) % nu], r1[(j + 1) % nu], r1[j]) for j in range(nu)]
    faces += [(rings[-1][j], rings[-1][(j + 1) % nu], stern) for j in range(nu)]
    bsolid(acc, verts, faces)


def hull_point(s, phi, k=1.0):
    return (AIR_A * math.cos(s), k * AIR_B * math.sin(s) * math.cos(phi), k * AIR_H * math.sin(s) * math.sin(phi))


FANS = [(sx * 11.5, sy * 9.6, -2.2) for sx in (1, -1) for sy in (-1, 1)]


def airship_parts():
    """Hybrid airship in its own frame (origin at the envelope centre, bow +X)."""
    p = defaultdict(Acc)
    hull_x(p['hull'], AIR_A, AIR_B, AIR_H, 48, 36)
    for j in range(10):                                         # gore seams
        phi = TAU * (j + .5) / 10
        rings = []
        for i in range(2, 35):
            s = math.pi * i / 36
            rings.append([hull_point(s, phi - .006, 1.004), hull_point(s, phi + .006, 1.004)])
        loft(p['hull_seam'], rings, caps=False, ring_closed=False, want=lambda q: (0, q[1], q[2]))
    for xs in (-.62, -.25, .25, .62):                          # ring seams
        s = math.acos(xs)
        rings = [[hull_point(s + d, TAU * j / 48, 1.004) for j in range(48)] for d in (-.004, .004)]
        loft(p['hull_seam'], rings, caps=False, want=lambda q: (0, q[1], q[2]))
    g = p['gondola']
    loft(g, [[(x, y, z) for x, y in rrect_pts(0, 0, 6.0 - k, 1.5 - k, (1.3 - k,) * 4, 3)] for k, z in
             ((.5, WINCH), (.15, WINCH + .12), (0.0, WINCH + .5), (0.0, -6.3))])
    disc(p['dark'], (0.0, 0.0, WINCH - .004), (0, 0, 1), .5, 16, (0, 0, -1))
    torus(p['steel'], (0.0, 0.0, WINCH + .05), (0, 0, 1), .55, .05, 16, 6)
    for x in (-6.02, 6.02):                                    # gondola navigation lights on its ends
        bbox(p['nav_cool'], (x, 0.0, WINCH + .9), (.1, .5, .14))
    for fx, fy, fz in FANS:
        sy = 1 if fy > 0 else -1
        hull_y = AIR_B * math.sqrt(max(0.0, 1 - (fx / AIR_A) ** 2 - (fz / AIR_H) ** 2)) * .98
        bar(g, (fx, sy * (hull_y - .4), fz), (fx, fy - sy * 1.45, fz), .9, .35, .12)
        lathe_x(g, fy, fz, [(fx - .7, 1.32), (fx + .7, 1.32), (fx + .55, 1.5), (fx - .55, 1.5)], 24)
        for a in (math.pi / 2, math.pi / 2 + TAU / 3, math.pi / 2 + 2 * TAU / 3):
            bar(p['blade'], (fx - .35, fy, fz), (fx - .35, fy + 1.33 * math.cos(a), fz + 1.33 * math.sin(a)), .06, .2)
        lathe_x(p['blade'], fy, fz, [(fx - .6, .001), (fx - .6, .22), (fx - .1, .22), (fx - .1, .001)], 10)
    for k in range(4):                                         # X tail
        phi = math.pi / 4 + k * math.pi / 2
        d = (0.0, math.cos(phi), math.sin(phi))
        def at(x, out):
            s = math.acos(max(-1.0, min(1.0, x / AIR_A)))
            r = math.hypot(AIR_B * math.sin(s) * d[1], AIR_H * math.sin(s) * d[2])
            return (x, d[1] * (r + out), d[2] * (r + out))
        root = [at(-21.0, -.3), at(-28.4, -.3)]
        tip = [at(-25.2, 3.4), at(-28.9, 3.2)]
        n = cross((1, 0, 0), d)
        pts = [root[0], root[1], tip[1], tip[0]]
        extrude(g, [add(q, mul(n, -.12)) for q in pts], mul(n, .24))
        bbox(p['nav_blue'], at(-28.6, 3.35), (.3, .3, .3))
    dome(p['nav_cool'], (AIR_A - .05, 0, 0), .25, .25, .25, 10, 4, solid=True)
    return p


def fan_parts(i):
    """Fan blades and spinner in the fan's own frame (origin on its axis, axis local X)."""
    p = defaultdict(Acc)
    for k in range(5):
        a = TAU * k / 5 + i * .3
        d = (0.0, math.cos(a), math.sin(a))
        n = (0.0, -math.sin(a), math.cos(a))
        c = mul(d, .75)
        box3(p['blade'], c, mul(d, .53), add(mul(n, .17), (.06, 0, 0)), add(mul(n, -.01), (.03, 0, 0)))
    lathe_x(p['gondola'], 0.0, 0.0, [(.05, .001), (.05, .24), (.3, .18), (.5, .001)], 12)
    return p


# ---------------------------------------------------------------- modules: one chassis, eight shells

def chassis_parts():
    """The common chassis: base with two slide rails, four lugs on its top corners, the door vestibule at the back
    (+Y local; the display face is -Y)."""
    p = defaultdict(Acc)
    c = p['chassis']
    loft(c, [[(x, y, z) for x, y in rrect(MOD / 2 - k, MOD / 2 - k, .3 - k, 3)] for k, z in
             ((.1, RAIL_H), (0.0, RAIL_H + .1), (0.0, CH))])
    for dx in (-RAIL_X, RAIL_X):
        bbox(p['steel'], (dx, 0, RAIL_H / 2), (.3, MOD - .2, RAIL_H))
    for sx in (-1, 1):
        for sy in (-1, 1):
            bbox(p['steel'], (sx * SPREAD, sy * SPREAD, CH + .03), (.22, .22, .06))
            torus(p['steel'], (sx * SPREAD, sy * SPREAD, CH + .1), (1, 0, 0), .06, .02, 8, 4)
    prism(c, rrect(1.05, .895, .12), CH, 3.05, 0.0, 3.3)
    quad(p['dark'], [(-.6, 4.2, CH + .02), (.6, 4.2, CH + .02), (.6, 4.2, CH + 2.42), (-.6, 4.2, CH + 2.42)],
         (0, 1, 0))
    return p


def furnish(p, kind, at=(0.0, -1.2)):
    x0, y0 = at
    if kind in ('tables', 'cafe'):
        for dx, dy in ((-1.4, -.6), (1.3, .5)):
            cyl(p['furn'], (x0 + dx, y0 + dy), .5, CH + .72, CH + .76, 12)
            cyl(p['furn'], (x0 + dx, y0 + dy), .06, CH, CH + .72, 6)
            for a in (0, 2.1, 4.2):
                cyl(p['furn_wood'], (x0 + dx + .8 * math.cos(a), y0 + dy + .8 * math.sin(a)), .2, CH, CH + .45, 8)
    if kind in ('gallery', 'cafe'):
        for dx in (-2.2, 2.2):
            bbox(p['furn'], (x0 + dx, y0 + 1.6, CH + .45), (.9, .9, .9))
    if kind == 'bench':
        for dy in (-1.2, .4):
            bbox(p['furn_wood'], (x0, y0 + dy, CH + .22), (4.4, .45, .44))
    for dx, dy, r in ((2.6, 1.6, .5), (-2.7, 1.9, .4)):
        cyl(p['furn'], (x0 + dx, y0 + dy), .25, CH, CH + .4, 8)
        bush(p, (x0 + dx, y0 + dy, CH + .4), r, dx)


def ring_curb(acc, cx, cy, rx, ry, w, h, n=24):
    outer = [(cx + (rx + w) * math.cos(TAU * i / n), cy + (ry + w) * math.sin(TAU * i / n)) for i in range(n)]
    inner = [(cx + rx * math.cos(TAU * i / n), cy + ry * math.sin(TAU * i / n)) for i in range(n)]
    verts = [(x, y, CH) for x, y in outer] + [(x, y, CH + h) for x, y in outer] + \
            [(x, y, CH) for x, y in inner] + [(x, y, CH + h) for x, y in inner]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (2 * n + j, 2 * n + i, 3 * n + i, 3 * n + j), (n + i, n + j, 3 * n + j, 3 * n + i),
              (j, i, 2 * n + i, 2 * n + j)]
    bsolid(acc, verts, f)


def shell_bubble(p, glass='g_clear'):
    for cx, cy, rx, ry, rz in ((-1.75, -1.65, 2.0, 2.05, 2.5), (1.6, -1.15, 2.15, 2.45, 3.45), (-.2, 1.15, 2.25, 1.7, 2.65)):
        dome(p[glass], (cx, cy, CH + .12), rx, ry, rz, 24, 7)
        ring_curb(p['m_white'], cx, cy, rx - .05, ry - .05, .14, .14)
    bbox(p['furn_wood'], (0, -.4, CH + .02), (6.6, 6.0, .04))
    for i, (x, y, r) in enumerate(((-1.9, -1.8, .8), (-1.2, -.9, .55), (2.0, -.6, .9), (1.2, .3, .6), (.2, 1.6, .7))):
        bush(p, (x, y, CH + .04), r, i * 3.1)
    furnish(p, 'tables', (.2, -1.6))


def scallop_r(y, phi):
    t = (y + 4.2) / 6.8
    R = 3.65 - 1.3 * t ** 1.3
    return R * (1 - .07 * (.5 - .5 * math.cos(16 * phi)))


def shell_scallop(p, shell='m_wood'):
    ys = [-4.1 + 6.7 * i / 6 for i in range(7)]
    rings = []
    for y in ys:
        rings.append([(scallop_r(y, ph) * math.cos(ph), y, CH + .96 * scallop_r(y, ph) * math.sin(ph))
                      for ph in (math.pi * j / 48 for j in range(49))])
    loft(p[shell], rings, caps=False, ring_closed=False, want=lambda q: (q[0], 0, q[2] - CH))
    path_rod(p['m_white'], rings[0], .09, 6, side=(0.0, 1.0, 0.0))
    back = rings[-1]
    bsurface(p['m_white'], back + [(0.0, ys[-1], CH)], [tuple(range(len(back))) + (len(back),)], lambda q: (0, 1, 0))
    front = [(x * .97, -3.7, CH + (z - CH) * .97) for x, _, z in rings[0]]
    bsurface(p['g_clear'], front + [(0.0, -3.7, CH)], [tuple(range(len(front))) + (len(front),)], lambda q: (0, -1, 0))
    bbox(p['furn_wood'], (0, -.8, CH + .02), (7.2, 6.8, .04))
    furnish(p, 'bench', (0.0, -1.0))


def shell_barrel(p):
    R = 3.45
    arc = [(R * math.cos(math.pi * j / 20), R * math.sin(math.pi * j / 20)) for j in range(21)]
    rings = [[(x, y, CH + z) for x, z in arc] for y in (-4.0, 2.8)]
    loft(p['g_pink'], rings, caps=False, ring_closed=False, want=lambda q: (q[0], 0, q[2] - CH))
    for y in (-4.0, -2.3, -.6, 1.1, 2.8):
        path = [(x * 1.005, y, CH + z * 1.005) for x, z in arc]
        sweep_path(p['m_white'], path, [[(.07, .1), (-.07, .1), (-.07, -.08), (.07, -.08)]] * len(path), (0.0, 1.0, 0.0))
    for sx in (-1, 1):
        bbox(p['m_white'], (sx * 3.5, -.6, CH + .15), (.24, 6.9, .3))
    front = [(x, -4.0, CH + z) for x, z in arc]
    bsurface(p['g_pink'], front, [tuple(range(len(front)))], lambda q: (0, -1, 0))
    back = [(x, 2.8, CH + z) for x, z in arc]
    bsurface(p['m_pink'], back, [tuple(range(len(back)))], lambda q: (0, 1, 0))
    bbox(p['m_pink'], (0, -.6, CH + .02), (6.9, 6.8, .04))
    for y in (-2.6, -.4):
        bbox(p['furn'], (0, y, CH + .74), (3.6, 1.0, .06))
        bbox(p['furn'], (0, y, CH + .36), (.2, .6, .72))
    furnish(p, 'gallery', (0.0, -1.0))


def shell_membrane(p):
    """Pleated lilac membrane vault over a glass-fronted room: 24 pleats run front to back, white edge ribs."""
    ys = (-3.95, -2.3, -.6, 1.1, 2.75)
    n = 48
    arc = []
    for j in range(n + 1):
        ph = math.pi * j / n
        a = .2 if j % 2 else 0.0
        arc.append(((3.55 + a) * math.cos(ph), CH + (3.4 + a) * math.sin(ph)))
    rings = [[(x, y, z) for x, z in arc] for y in ys]
    loft(p['m_lilac'], rings, caps=False, ring_closed=False, want=lambda q: (q[0], 0, q[2] - CH))
    smooth = [(3.62 * math.cos(math.pi * j / 24), CH + 3.47 * math.sin(math.pi * j / 24)) for j in range(25)]
    for y in (ys[0], ys[-1]):
        path_rod(p['m_white'], [(x, y, z) for x, z in smooth], .08, 6, side=(0.0, 1.0, 0.0))
    front = [(x * .97, -3.75, CH + (z - CH) * .97) for x, z in smooth]
    bsurface(p['g_clear'], front, [tuple(range(len(front)))], lambda q: (0, -1, 0))
    for x in (-1.2, 1.2):
        bbox(p['m_white'], (x, -3.75, CH + 1.6), (.08, .08, 3.2))
    back = [(x, ys[-1] - .02, z) for x, z in smooth]
    bsurface(p['m_white'], back, [tuple(range(len(back)))], lambda q: (0, 1, 0))
    bbox(p['furn_wood'], (0, -.6, CH + .02), (7.0, 6.5, .04))
    furnish(p, 'cafe', (0.0, -1.4))


def shell_pod(p, body='m_white', garden=False):
    top = 2.9 if garden else 3.85
    hw, hd, cy, rp = 3.7, 3.45, -.65, 1.6
    rb, rt = .3, .9 if not garden else .6
    prof = [(rb - rb * math.sin(math.radians(90 * j / 4)), CH + .05 + rb - rb * math.cos(math.radians(90 * j / 4)))
            for j in range(5)]
    prof += [(rt - rt * math.cos(math.radians(90 * j / 6)), top - rt + rt * math.sin(math.radians(90 * j / 6)))
             for j in range(7)]
    rings = [[(x, y, z) for x, y in rrect_pts(0.0, cy, hw, hd, (rp,) * 4, 5, k)] for k, z in prof]
    loft(p[body], rings)
    yf = cy - hd
    wz = 1.85 if not garden else 1.6
    wr = .85 if garden else 1.05
    disc(p['g_window'], (0.0, yf - .01, wz), (0, 1, 0), wr, 24, (0, -1, 0))
    torus(p['m_white'], (0.0, yf, wz), (0, 1, 0), wr + .03, .07, 24, 6)
    for sx in (-1, 1):
        for y in (-2.0, -.7, .6):
            disc(p['g_window'], (sx * (hw + .01), y, 2.0 if not garden else 1.7), (1, 0, 0), .38, 14, (sx, 0, 0))
            torus(p['m_white'], (sx * hw, y, 2.0 if not garden else 1.7), (1, 0, 0), .4, .045, 14, 4)
    if garden:
        prism(p['planter'], rrect_pts(0.0, cy, hw - .5, hd - .5, (rp - .5,) * 4, 4), top - .05, top + .3)
        prism(p['soil'], rrect_pts(0.0, cy, hw - .65, hd - .65, (rp - .65,) * 4, 4), top + .3, top + .31)
        rng = random.Random(7)
        for i in range(9):
            a = TAU * i / 9
            bush(p, (2.0 * math.cos(a), cy + 1.8 * math.sin(a), top + .31),
                 rng.uniform(.34, .44), i)
        bush(p, (0.0, cy, top + .31), .44, 11)
        for i in range(5):
            a = TAU * i / 5 + .3
            flower(p['m_pink'], (1.0 * math.cos(a), cy + .9 * math.sin(a), top + .45), .2, i * 2)


def shell_lattice(p):
    c, rx, ry, rz = (0.0, -.65, CH + .05), 3.7, 3.45, 3.45
    nu, nv = 18, 5
    rng = random.Random(3)

    def S(i, j):
        la = math.radians(82.0 * j / nv)
        lo = TAU * i / nu - math.pi / 2
        return (c[0] + rx * math.cos(la) * math.cos(lo), c[1] + ry * math.cos(la) * math.sin(lo), c[2] + rz * math.sin(la))
    w = p['m_white']
    want = lambda q: ((q[0] - c[0]) / rx ** 2, (q[1] - c[1]) / ry ** 2, (q[2] - c[2]) / rz ** 2)
    for j in range(nv):
        for i in range(nu):
            a, b, cc, d = S(i, j), S(i + 1, j), S(i + 1, j + 1), S(i, j + 1)
            front = j < 2 and (i in (0, 1, 17))
            if front:
                continue
            mid = [lerp(a, b, .5), lerp(b, cc, .5), lerp(cc, d, .5), lerp(d, a, .5)]
            outer = [a, mid[0], b, mid[1], cc, mid[2], d, mid[3]]
            cen = mul(add(add(a, b), add(cc, d)), .25)
            s = rng.uniform(.58, .8)
            inner = [lerp(cen, q, s * (.82 if k % 2 == 0 else 1.0)) for k, q in enumerate(outer)]
            verts = outer + inner
            faces = [(k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k) for k in range(8)]
            bsurface(w, verts, faces, want)
    top = [S(i, nv) for i in range(nu)]
    bsurface(w, top + [(c[0], c[1], c[2] + rz)], [(k, (k + 1) % nu, nu) for k in range(nu)], want)
    dome(p['g_clear'], c, rx - .12, ry - .12, rz - .12, 18, 5)
    ring_curb(p['m_white'], 0.0, -.65, rx - .1, ry - .1, .16, .16, 24)
    bbox(p['m_amber'], (0, -.6, CH + .02), (6.4, 5.8, .04))
    furnish(p, 'gallery', (0.0, -.9))


def shell_terrace(p, accent='m_mint'):
    tiers = ((.6, 2.8, 2.85), (-1.6, .6, 2.0), (-3.9, -1.6, 1.2))
    rng = random.Random(5)
    for n, (y0, y1, zt) in enumerate(tiers):
        lo = tiers[n + 1][2] + .2 if n < 2 else CH
        for sx in (-1, 1):
            bbox(p['m_white'], (sx * 3.55, (y0 + y1) / 2, (CH + zt) / 2), (.16, y1 - y0, zt - CH))
        quad(p['g_clear'], [(-3.47, y0, lo), (3.47, y0, lo), (3.47, y0, zt), (-3.47, y0, zt)], (0, -1, 0))
        bar(p[accent], (-3.7, (y0 + y1) / 2 - .08, zt + .1), (3.7, (y0 + y1) / 2 - .08, zt + .1), y1 - y0 + .16, .2, .08)
        py = y0 + .32
        bbox(p['planter'], (0, py, zt + .38), (6.6, .5, .36))
        for k in range(6):
            bush(p, (-2.8 + 1.12 * k, py, zt + .56), rng.uniform(.22, .28), n * 9 + k)
    quad(p['m_white'], [(3.47, 2.8, CH), (-3.47, 2.8, CH), (-3.47, 2.8, 2.85), (3.47, 2.8, 2.85)], (0, 1, 0))
    bbox(p['furn_wood'], (0, -.6, CH + .02), (7.0, 6.6, .04))
    furnish(p, 'tables', (0.0, -2.2))


def shell_ribbed(p):
    R, zt, hw = 1.2, 3.7, 3.55
    path = [(hw, CH + .2), (hw, zt - R)]
    path += [(hw - R + R * math.cos(math.pi / 2 * j / 5), zt - R + R * math.sin(math.pi / 2 * j / 5)) for j in range(1, 6)]
    path += [(-x, z) for x, z in reversed(path)]
    rings = [[(x, y, z) for x, z in path] for y in (-4.0, 2.8)]
    loft(p['g_aqua'], rings, caps=False, ring_closed=False, want=lambda q: (q[0], 0, q[2] - 2.0))
    for k in range(9):
        y = -4.0 + 6.8 * k / 8
        pts = [(x * 1.01, y, z + (.01 if z > 3 else 0)) for x, z in path]
        sweep_path(p['m_white'], pts, [[(.06, .14), (-.06, .14), (-.06, -.04), (.06, -.04)]] * len(pts), (0.0, 1.0, 0.0))
    front = [(x, -4.0, z) for x, z in path]
    bsurface(p['g_aqua'], front, [tuple(range(len(front)))], lambda q: (0, -1, 0))
    back = [(x, 2.8, z) for x, z in path]
    bsurface(p['m_white'], back, [tuple(range(len(back)))], lambda q: (0, 1, 0))
    for sx in (-1, 1):
        bbox(p['m_white'], (sx * 3.5, -.6, CH + .1), (.2, 6.9, .2))
    bbox(p['m_aqua'], (0, -.6, CH + .02), (6.9, 6.8, .04))
    furnish(p, 'tables', (0.0, -1.0))


SHELLS = {
    'bubble_c': (shell_bubble, {'glass': 'g_clear'}), 'bubble_a': (shell_bubble, {'glass': 'g_aqua'}),
    'scallop_w': (shell_scallop, {'shell': 'm_wood'}), 'scallop_p': (shell_scallop, {'shell': 'm_white'}),
    'barrel': (shell_barrel, {}), 'membrane': (shell_membrane, {}),
    'pod_p': (shell_pod, {'body': 'm_white'}), 'pod_m': (shell_pod, {'body': 'm_mint'}),
    'pod_k': (shell_pod, {'body': 'm_pink'}), 'pod_garden': (shell_pod, {'body': 'm_white', 'garden': True}),
    'lattice': (shell_lattice, {}), 'terrace_m': (shell_terrace, {'accent': 'm_mint'}),
    'terrace_a': (shell_terrace, {'accent': 'm_amber'}), 'ribbed': (shell_ribbed, {}),
}
KIND = {k: k.split('_')[0] if k != 'pod_garden' else 'pod' for k in SHELLS}   # shell kind (the eight in the design)
HOIST_SHELL = 'pod_garden'

# today's occupancy, 28 modules (front row f, back row b; level k; column c from -X); the target cell stays empty
OCC = {
    ('f', 0, 0): 'terrace_m', ('f', 0, 1): 'pod_p', ('f', 0, 2): 'barrel', ('f', 0, 3): 'scallop_w',
    ('b', 0, 0): 'membrane', ('b', 0, 1): 'ribbed', ('b', 0, 2): 'bubble_c', ('b', 0, 3): 'lattice',
    ('f', 1, 0): 'bubble_a', ('f', 1, 1): 'membrane', ('f', 1, 2): 'lattice', ('f', 1, 3): 'pod_m',
    ('b', 1, 0): 'barrel', ('b', 1, 2): 'terrace_a', ('b', 1, 3): 'ribbed',
    ('f', 2, 0): 'scallop_p', ('f', 2, 2): 'ribbed', ('f', 2, 3): 'terrace_m',
    ('b', 2, 0): 'pod_k', ('b', 2, 2): 'membrane', ('b', 2, 3): 'bubble_a',
    ('f', 3, 0): 'pod_k', ('f', 3, 3): 'scallop_w',
    ('b', 3, 0): 'bubble_c', ('b', 3, 2): 'lattice',
    ('f', 4, 1): 'barrel', ('b', 4, 0): 'ribbed', ('b', 4, 3): 'terrace_a',
}


def mname(cell):
    row, k, c = cell
    return f'q08cs_module_{row}{k}_{c}'


def cell_origin(cell):
    row, k, c = cell
    return (CELL_X[c], ROW_Y[row], SILLS[k])


# ---------------------------------------------------------------- states (design section 5 timeline)

def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def seg(t, t0, t1):
    return ease((t - t0) / (t1 - t0))


def state_at(t):
    tx, ty = CELL_X[TARGET[2]], ROW_Y['f']
    z_in = SILLS[TARGET[1]]
    st = {'t': t}
    mz = HOIST_Z0 - (HOIST_Z0 - HOIST_Z1) * seg(t, 2.8, 6.5) - (HOIST_Z1 - z_in) * seg(t, 7.3, 7.8)
    my = -HANG_Y + FORK_TRAVEL * seg(t, 7.8, 9.8)
    st['module'] = (tx, my, mz)
    st['fork'] = FORK_TRAVEL * (seg(t, 6.5, 7.3) - seg(t, 7.8, 9.8))
    st['ring'] = 1.0 - seg(t, 2.0, 2.8) + seg(t, 9.8, 10.2)
    st['guide_f'] = GUIDE_F_X - 8.0 * seg(t, 10.8, 11.6) + 8.0 * seg(t, 14.0, 16.0)
    st['guide_b'] = GUIDE_B_X
    st['lock'] = t >= 9.8
    dy = -AIR_BACK * seg(t, 10.2, 10.8)
    dz = 8.0 * seg(t, 13.0, 16.0)
    dx = max(0.0, t - 16.0) * 2.5
    st['air'] = (dx, dy, dz)
    free = z_in + RIG_TOP + .5 * seg(t, 7.8, 8.2)
    stow = AIR_C[2] + HOOK_STOW
    if t < 7.8:
        hook = mz + RIG_TOP
    else:
        hook = free + (stow - free) * seg(t, 11.0, 12.8) + dz
    st['hook'] = hook                                      # world Z of the hook top (stowed, it rises with the airship)
    st['attached'] = t < 7.8
    return st


def glb_state():
    st = state_at(12.0)
    st.update({'guide_f': GUIDE_F_X, 'ring': 1.0, 'air': (0.0, 0.0, 0.0), 'hook': AIR_C[2] + HOOK_STOW, 't': None})
    return st


T_END = 18.0
STATES = {'start': state_at(1.0), 'moment': state_at(4.5), 'catch': state_at(7.8), 'done': state_at(17.0),
          'glb': glb_state()}


def apply(bpy, st):
    O = bpy.data.objects
    O['q08cs_module_hoist'].location = st['module']
    tx = CELL_X[TARGET[2]]
    z_in = SILLS[TARGET[1]]
    O['q08cs_forks_t'].location = (tx, -FORK_TIP - st['fork'], z_in)
    O['q08cs_forks_t_mid'].location = (tx, -FORK_TIP - st['fork'] / 2, z_in)
    O['q08cs_guide_f'].location = (st['guide_f'], -11.2, TOP_Z)
    O['q08cs_guide_b'].location = (st['guide_b'], 11.2, TOP_Z)
    d = GRING_SHUT + (GRING_OPEN - GRING_SHUT) * st['ring']
    O['q08cs_guide_f_ring_l'].location = (-d, 0, 0)
    O['q08cs_guide_f_ring_r'].location = (d, 0, 0)
    lock = O['q08cs_lock_t']
    lock.data.materials[0] = bpy.data.materials['q08cs_lock_on' if st['lock'] else 'q08cs_lock_off']
    ax = (AIR_C[0] + st['air'][0], AIR_C[1] + st['air'][1], AIR_C[2] + st['air'][2])
    O['q08cs_airship'].location = ax
    O['q08cs_hook'].location = (0, 0, st['hook'] - ax[2])
    O['q08cs_cable'].scale = (1, 1, max(.05, (ax[2] + WINCH) - st['hook']))


# ---------------------------------------------------------------- assembly

STATIC = {'q08cs_frame': frame, 'q08cs_corridor': corridor, 'q08cs_cores': cores, 'q08cs_arcade': arcade}


def make_objects(bpy, root):
    from geo_helpers import finish_mesh, material
    import bmesh
    mats = {}

    def mat(role):
        if role not in mats:
            if role.startswith('kit_'):
                rgba, emit, strength = M.ROLES[role[4:]][0], None, 0
            else:
                rgba, emit, strength = Q08CS_ROLES[role]
            m = material('q08cs_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
            bsdf = next(nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED')
            bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
            if role in SPECULAR:
                bsdf.inputs['Specular IOR Level'].default_value = SPECULAR[role]
            if role in DOUBLE or role.startswith('kit_'):
                m.use_backface_culling = False
            mats[role] = m
        return mats[role]

    tris, per = 0, {}

    def mesh(name, parts, shift=(0, 0, 0)):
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
        return me

    def obj(name, me, parent, location=(0, 0, 0), rot_z=0.0):
        nonlocal tris
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = parent
        ob.location = location
        ob.rotation_euler = (0, 0, rot_z)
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
    roof(parts, rng)
    obj('q08cs_roof', mesh('q08cs_roof', parts), root)
    # modules: one shared chassis mesh, one mesh per shell variant
    chassis = mesh('q08cs_chassis', chassis_parts())
    shells = {}
    for key, (fn, kw) in SHELLS.items():
        parts = defaultdict(Acc)
        fn(parts, **kw)
        shells[key] = mesh('q08cs_shell_' + key, parts)
    unique = {'q08cs_chassis': sum(len(pl.vertices) - 2 for pl in chassis.polygons)}
    unique.update({'q08cs_shell_' + k: sum(len(pl.vertices) - 2 for pl in me.polygons) for k, me in shells.items()})
    for cell, key in OCC.items():
        ob = obj(mname(cell), chassis, root, cell_origin(cell), 0.0 if cell[0] == 'f' else math.pi)
        obj(mname(cell) + '_shell', shells[key], ob)
    hoist = obj('q08cs_module_hoist', chassis, root, cell_origin(TARGET))
    obj('q08cs_module_hoist_shell', shells[HOIST_SHELL], hoist)
    # target forks and lock light
    z_in = SILLS[TARGET[1]]
    obj('q08cs_forks_t', mesh('q08cs_forks_t', forks_parts('tip')), root)
    obj('q08cs_forks_t_mid', mesh('q08cs_forks_t_mid', forks_parts('mid')), root)
    obj('q08cs_lock_t', mesh('q08cs_lock_t', lock_parts()), root, (CELL_X[TARGET[2]], -1.2 - .35, z_in + 2.85))
    mat('lock_off')
    # guide trolleys
    gf = obj('q08cs_guide_f', mesh('q08cs_guide_f', trolley_parts(-1)), root, (GUIDE_F_X, -11.2, TOP_Z))
    obj('q08cs_guide_b', mesh('q08cs_guide_b', trolley_parts(1, GRING_OPEN)), root, (GUIDE_B_X, 11.2, TOP_Z))
    ring = obj('q08cs_guide_f_ring', None, gf, (0, -GUIDE_ARM, GUIDE_DZ))
    for s, n in ((-1, 'l'), (1, 'r')):
        obj(f'q08cs_guide_f_ring_{n}', mesh(f'q08cs_guide_f_ring_{n}', ring_half_parts(s)), ring)
    # airship, fans, cable, hook
    air = obj('q08cs_airship', mesh('q08cs_airship', airship_parts()), root, AIR_C)
    for i, c in enumerate(FANS):
        obj(f'q08cs_fan_{i + 1}', mesh(f'q08cs_fan_{i + 1}', fan_parts(i)), air, c)
    obj('q08cs_cable', mesh('q08cs_cable', cable_parts()), air, (0, 0, WINCH))
    obj('q08cs_hook', mesh('q08cs_hook', hook_parts()), air, (0, 0, HOOK_STOW))
    apply(bpy, STATES['glb'])
    module_objs = sum(n for k, n in per.items() if k.startswith('q08cs_module_'))
    file_tris = tris - module_objs + sum(unique.values())          # each shared mesh counted once
    return {'expanded': tris, 'file': file_tris, 'unique': unique}, per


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
                        'top': summary(per), 'unique': tris['unique']})


if __name__ == '__main__':
    main()
