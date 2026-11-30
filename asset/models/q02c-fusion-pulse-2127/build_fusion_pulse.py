"""Q02-C fusion pulse plant (design .dream-loop/q02c/Q02-C_Design.md v1.0, target お台場の巨大核融合発電所.png, 2026-11-30):
a 154 m white pulse tube on the Odaiba waterfront. Two plasma rings fly from the end halls along a bamboo-jointed tube
whose gaps show dense copper coils, meet in a spindle-shaped collision chamber over a round plaza, and the recovered power
leaves through porcelain insulators and silver conduits on the hall roofs into the ground. No fence, no warning signs.
Building only (owner 2026-11-30: «背景はいらない。建物だけでいい»): no ground slab, lawn, trees, benches, plaza paving or
sea rail; those belong to the place-building round. Leg footings, hall plinths and conduit ground wells are included.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_fusion_pulse.py
Writes q02c-fusion-pulse-2127.blend and .glb next to this file (glTF, no Meshopt/Draco). In a live Blender (MCP) session
run build_live() instead: it rebuilds the scene in place without saving or exporting.

Design coordinates are BLENDER (X along the tube, +Y to the sea, Z up), origin on the ground under the collision chamber;
the exported GLB is three.js (x, y up, z = -Y): the land / main-camera side faces +z. One node Q02C_FUSION_PULSE, one mesh
per static role named q02c_<role>; five runtime nodes stay separate and are never merged:
  q02c_pulse_w / q02c_pulse_e  glowing capsules (6 m, r 2.5), origin at their centre, resting at X -/+57 on the tube
                               axis; the runtime slides them to X -/+3 (0.0-1.4 s of a 3.6 s cycle)
  q02c_gaps                    glow film in every tube gap (UV v 0) and chamber seam (v 1); UV u = (X + 77) / 154 of
                               that gap, so the runtime lights the gaps within 3 m of a pulse
  q02c_flash                   star flare on both faces of the chamber, origin at its centre (0, 0, 15), plus a thin
                               light column to the plaza centre; animate opacity (1.4 s, 0.15 s up, 0.6 s down)
  q02c_current                 light strips on the conduits (UV v 0 at the insulator, 1 at the ground: scroll down) and
                               glow rims on the insulator sheds (v 0); 1.6-2.8 s
Glow colours only cool white #EEF6FF and pale blue #BFE0FF (never the concept-lot cyan #5fdcff).
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'city-kit-2127'))
from geo_helpers import Acc, cyl, obox, rrect_pts, sweep  # noqa: E402
import modules as M  # noqa: E402

TAU = math.pi * 2
AXZ = 15.0                      # tube axis height
TUBE_R, LINER_R = 5.0, 4.3      # outer shell, inner shell / coil liner
CH_R, CH_END = 11.0, 20.0       # chamber max radius, half length
SEG_N, CH_N = 48, 72            # facets round the tube and the chamber
GAPS = [22.8 + 4.8 * i for i in range(7)]  # gap centres on the +X side (pitch 4.8, width 0.6); mirrored to -X
GAP_W = 0.6
SEAMS = [6.0, 13.0]             # chamber seam centres on the +X side (width 0.8), five lobes
SEAM_W = 0.8
LEGS = [18.0, 27.6, 37.2, 46.8]
HALL_X0, HALL_X1, HALL_HD, HALL_H = 57.0, 77.0, 12.0, 28.0
INS_X, INS_Y, INS_Z = (68.0, 72.5), (-7.0, -2.5), 28.5    # insulator 2 x 2 (east hall; mirrored), on the roof deck
LANES = {(68.0, -7.0): 68.0, (72.5, -7.0): 72.5, (68.0, -2.5): 69.6, (72.5, -2.5): 74.1}   # conduit drop X per insulator
PLAZA_C = (0.0, -6.0)            # centre of the (separately sited) round plaza: the flash column lands here

# Linear-RGB recipes: (rgba, emission or None, strength).
COOL = (.855, .921, 1.0, 1)      # #EEF6FF
PALE = (.521, .745, 1.0, 1)      # #BFE0FF
Q02C_ROLES = {
    'shell': ((.90, .91, .92, 1), None, 0),          # pearl-white composite tube segments
    'chamber': ((.93, .94, .95, 1), None, 0),        # chamber lobes: a touch brighter and glossier
    'liner': ((.045, .05, .055, 1), None, 0),        # graphite lining inside the gaps
    'coil': ((.42, .20, .10, 1), None, 0),           # copper coils (not emissive), dark so idle gaps stay quiet
    'leg': ((.88, .87, .84, 1), None, 0),            # matte warm-white legs
    'hall': ((.86, .84, .79, 1), None, 0),           # warm off-white end halls
    'seam': ((.62, .63, .64, 1), None, 0),           # light-grey hall seams, frames, plinths, footings
    'door': ((.20, .23, .26, 1), None, 0),           # maintenance doors, louvres, ground wells
    'porcelain': ((.95, .95, .94, 1), None, 0),      # glazed insulator porcelain
    'metal': ((.80, .81, .83, 1), None, 0),          # insulator caps, roof deck, brackets
    'conduit': ((.60, .62, .64, 1), None, 0),        # brushed silver-grey cable conduits
    'pulse_w': ((*COOL[:3], .9), COOL, 6.0),
    'pulse_e': ((*COOL[:3], .9), COOL, 6.0),
    'gaps': ((*PALE[:3], .85), PALE, 5.0),
    'flash': ((*COOL[:3], .9), COOL, 9.0),
    'current': ((*PALE[:3], .9), PALE, 8.0),
}
DYNAMIC = ('pulse_w', 'pulse_e', 'gaps', 'flash', 'current')
ROUGH = {'shell': .4, 'chamber': .3, 'liner': .6, 'coil': .35, 'leg': .6, 'hall': .5, 'seam': .5, 'door': .5,
         'porcelain': .15, 'metal': .3, 'conduit': .35}
METAL = {'shell': .1, 'chamber': .1, 'coil': .8, 'metal': .9, 'conduit': .7}
SMOOTH = {'shell': 50, 'chamber': 50, 'porcelain': 60, 'conduit': 50, 'metal': 40, 'pulse_w': 80, 'pulse_e': 80,
          'gaps': 80, 'current': 80}
DOUBLE = ('flash', 'gaps', 'current')


def T(p):
    """Blender design coordinates -> three.js coordinates (what geo_helpers takes)."""
    return (p[0], p[2], -p[1])


def Tinv(c):
    return (c[0], -c[2], c[1])


class UAcc(Acc):
    """Accumulator that also keeps one UV per vertex (for the runtime-controlled glow nodes)."""

    def __init__(self):
        super().__init__()
        self.uv = []

    def solid(self, verts, faces, uvs=None):
        super().solid(verts, faces)
        self.uv += uvs or [(0.0, 0.0)] * len(verts)

    def surface(self, verts, faces, want, uvs=None):
        super().surface(verts, faces, want)
        self.uv += uvs or [(0.0, 0.0)] * len(verts)


def bsolid(acc, verts, faces, uvs=None):
    if uvs is None:
        acc.solid([T(p) for p in verts], faces)
    else:
        acc.solid([T(p) for p in verts], faces, uvs)


def bsurface(acc, verts, faces, want, uvs=None):
    w = lambda c: T(want(Tinv(c)))
    if uvs is None:
        acc.surface([T(p) for p in verts], faces, w)
    else:
        acc.surface([T(p) for p in verts], faces, w, uvs)


HEX = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def bbox(acc, c, s):
    """Axis-aligned box in Blender coordinates: centre c, size s."""
    obox(acc, T(c), (s[0], s[2], s[1]))


def lathe_x(acc, prof, n, cy=0.0, cz=AXZ, closed=True, uvf=None):
    """Solid (closed profile loop) or outward open surface of revolution about the X axis through (cy, cz); prof = (x, r)."""
    verts = []
    for x, r in prof:
        verts += [(x, cy + r * math.cos(TAU * i / n), cz + r * math.sin(TAU * i / n)) for i in range(n)]
    m = len(prof)
    faces = [(a * n + i, a * n + (i + 1) % n, ((a + 1) % m) * n + (i + 1) % n, ((a + 1) % m) * n + i)
             for a in range(m if closed else m - 1) for i in range(n)]
    uvs = [uvf(p) for p in verts] if uvf else None
    if closed:
        bsolid(acc, verts, faces, uvs)
    else:
        bsurface(acc, verts, faces, lambda c: (0, c[1] - cy, c[2] - cz), uvs)


def lathe_z(acc, cx, cy, prof, n, closed=True, uvf=None):
    """Same about a vertical axis through (cx, cy); prof = (r, z)."""
    verts = []
    for r, z in prof:
        verts += [(cx + r * math.cos(TAU * i / n), cy + r * math.sin(TAU * i / n), z) for i in range(n)]
    m = len(prof)
    faces = [(a * n + i, a * n + (i + 1) % n, ((a + 1) % m) * n + (i + 1) % n, ((a + 1) % m) * n + i)
             for a in range(m if closed else m - 1) for i in range(n)]
    uvs = [uvf(p) for p in verts] if uvf else None
    if closed:
        bsolid(acc, verts, faces, uvs)
    else:
        bsurface(acc, verts, faces, lambda c: (c[0] - cx, c[1] - cy, 0), uvs)


def disc_z(acc, cx, cy, r0, r1, z0, z1, n):
    """Flat annulus (r0 > 0) or disc (r0 == 0) from z0 to z1."""
    if r0 <= 0:
        lathe_z(acc, cx, cy, [(r1, z0), (r1, z1)], n, closed=False)
        ring = lambda z: [(cx + r1 * math.cos(TAU * i / n), cy + r1 * math.sin(TAU * i / n), z) for i in range(n)]
        bsurface(acc, ring(z1), [tuple(range(n))], lambda c: (0, 0, 1))
        return
    lathe_z(acc, cx, cy, [(r0, z0), (r1, z0), (r1, z1), (r0, z1)], n)


def pipe(acc, pts, r, n=10, uv=False):
    """Round tube along a polyline (Blender coords) with parallel-transport frames (no twist at the bends), capped."""
    m = len(pts)
    tans = []
    for i in range(m):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, m - 1)]
        d = [b[k] - a[k] for k in range(3)]
        ln = math.sqrt(sum(c * c for c in d)) or 1
        tans.append([c / ln for c in d])
    t0 = tans[0]
    ref = (0, 0, 1) if abs(t0[2]) < .9 else (1, 0, 0)
    u = M._unit(M._cross(t0, ref))
    verts = []
    for i, p in enumerate(pts):
        t = tans[i]
        if i:
            dot = sum(u[k] * t[k] for k in range(3))
            u = M._unit([u[k] - dot * t[k] for k in range(3)])
        w = M._cross(t, u)
        verts += [tuple(p[k] + r * (math.cos(TAU * j / n) * u[k] + math.sin(TAU * j / n) * w[k]) for k in range(3))
                  for j in range(n)]
    faces = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(m - 1) for k in range(n)]
    faces += [tuple(reversed(range(n))), tuple(range((m - 1) * n, m * n))]
    bsolid(acc, verts, faces)


def smooth_path(pts, r=1.2, segs=4):
    """Round the corners of a polyline with quadratic fillets of up to r metres."""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]
        da = math.dist(a, b)
        dc = math.dist(b, c)
        k0, k1 = min(r, da / 2) / da, min(r, dc / 2) / dc
        p0 = tuple(b[j] + (a[j] - b[j]) * k0 for j in range(3))
        p1 = tuple(b[j] + (c[j] - b[j]) * k1 for j in range(3))
        out += M._bez(p0, b, p1, segs)
    out.append(pts[-1])
    return out


# ---------------------------------------------------------------- tube and chamber

def ch_r(x):
    """Collision chamber radius: a full spindle (superellipse) 11 m at the centre, still >= 10.6 m over the middle 12 m,
    closing onto the tube radius at |x| = 20 at about 40 deg, so it reads round like the target, not as a barrel."""
    t = min(abs(x) / CH_END, 1.0)
    return TUBE_R + (CH_R - TUBE_R) * (1 - t ** 2.2) ** .9


def tube_segments():
    """+X side segment extents: a collar at the chamber, six full segments and the long end one into the hall."""
    edges = [CH_END]
    for g in GAPS:
        edges += [g - GAP_W / 2, g + GAP_W / 2]
    edges.append(HALL_X0)
    return [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2)]


def gap_insert(ctx, x, w, r_out):
    """Inside a gap or seam: a graphite liner, dense copper coil windings (a 0.2 m tooth every 0.5 m round) and the
    runtime glow film (q02c_gaps)."""
    a = ctx.a
    r_in = r_out - .7
    teeth = int(TAU * r_out / .5)
    lathe_x(a['liner'], [(x - w / 2 - .15, r_in), (x + w / 2 + .15, r_in)], SEG_N if r_out < 6 else CH_N, closed=False)
    for i in range(teeth):
        th = TAU * (i + .5) / teeth
        er, et = (0, math.cos(th), math.sin(th)), (0, -math.sin(th), math.cos(th))
        verts = []
        for r in (r_in, r_out - .32):
            for x0, t0 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                tw = .1
                verts.append((x + x0 * (w / 2 - .06), er[1] * r + et[1] * t0 * tw, AXZ + er[2] * r + et[2] * t0 * tw))
        bsolid(a['coil'], verts, HEX)
    u = (x + 77) / 154
    v = 0.0 if r_out < 6 else 1.0
    lathe_x(a['gaps'], [(x - w / 2, r_out - .1), (x + w / 2, r_out - .1)], SEG_N if r_out < 6 else CH_N, closed=False,
            uvf=lambda p: (u, v))


def tube(ctx):
    a = ctx.a
    for s in (-1, 1):
        for i, (x0, x1) in enumerate(tube_segments()):
            ro = 5.4 if i == 0 else TUBE_R                       # the collar where the tube meets the chamber
            if i == 0:
                prof = [(x0 - .2, LINER_R), (x0 - .2, ro - .2), (x0, ro), (x1 - .25, ro), (x1 - .08, ro - .2),
                        (x1, ro - .55), (x1, LINER_R)]
            else:
                prof = [(x0, LINER_R), (x0, ro - .28), (x0 + .1, ro - .08), (x0 + .32, ro), (x1 - .32, ro),
                        (x1 - .1, ro - .08), (x1, ro - .28), (x1, LINER_R)]
            if s < 0:
                prof = [(-x, r) for x, r in reversed(prof)]
            lathe_x(a['shell'], prof, SEG_N)
        for g in GAPS:
            gap_insert(ctx, s * g, GAP_W, TUBE_R)


def chamber(ctx):
    a = ctx.a
    edges = [-CH_END]
    for c in sorted([-s for s in SEAMS] + SEAMS):
        edges += [c - SEAM_W / 2, c + SEAM_W / 2]
    edges.append(CH_END)
    for k in range(0, len(edges), 2):
        x0, x1 = edges[k], edges[k + 1]
        n = max(4, int((x1 - x0) / .9))
        xs = [x0 + .38 + (x1 - x0 - .76) * j / n for j in range(n + 1)]
        outer = [(x0, ch_r(x0) - .42), (x0 + .12, ch_r(x0 + .12) - .12)] + [(x, ch_r(x)) for x in xs] + \
                [(x1 - .12, ch_r(x1 - .12) - .12), (x1, ch_r(x1) - .42)]
        inner = [(x, ch_r(x) - 1.0) for x in (x1, *reversed(xs), x0)]
        lathe_x(a['chamber'], outer + inner, CH_N)
    for c in SEAMS:
        for s in (-1, 1):
            r = ch_r(c) - .3
            gap_insert(ctx, s * c, SEAM_W, r)


def sector_x(acc, x0, x1, r0, r1, a0, a1, n):
    """Curved band (part of a ring about the tube axis) from angle a0 to a1 (radians; -pi/2 is straight down)."""
    verts = []
    for x in (x0, x1):
        for r in (r0, r1):
            verts += [(x, r * math.cos(a0 + (a1 - a0) * i / n), AXZ + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    m = n + 1
    idx = lambda xi, ri, i: (xi * 2 + ri) * m + i
    faces = []
    for i in range(n):
        faces += [(idx(0, 1, i), idx(0, 1, i + 1), idx(1, 1, i + 1), idx(1, 1, i)),      # outer
                  (idx(0, 0, i), idx(1, 0, i), idx(1, 0, i + 1), idx(0, 0, i + 1)),      # inner
                  (idx(0, 0, i), idx(0, 0, i + 1), idx(0, 1, i + 1), idx(0, 1, i)),      # x0 face
                  (idx(1, 0, i), idx(1, 1, i), idx(1, 1, i + 1), idx(1, 0, i + 1))]      # x1 face
    for i in (0, n):
        faces.append((idx(0, 0, i), idx(0, 1, i), idx(1, 1, i), idx(1, 0, i)))
    bsolid(acc, verts, faces)


def legs(ctx):
    """Paired trapezoid legs (top 1.6 x 2.2, foot 2.6 x 3.4, leaning out 8 deg) whose tops follow the tube underside;
    on the tube a curved saddle under each side of the joint they carry (the gap itself stays open)."""
    a = ctx.a
    for lx in LEGS:
        for sx in (-1, 1):
            x = sx * lx
            rad = (lambda xx: ch_r(xx)) if lx < CH_END else (lambda xx: TUBE_R)
            if lx > CH_END:
                for d0, d1 in ((-1.0, -GAP_W / 2 - .05), (GAP_W / 2 + .05, 1.0)):
                    sector_x(a['leg'], x + d0, x + d1, TUBE_R - .05, TUBE_R + .3, math.radians(200), math.radians(340), 14)
            for sy in (-1, 1):
                yt, yb = 3.6, 3.6 + 11.5 * math.tan(math.radians(8))
                bot = [(x - 1.3, sy * (yb - 1.7), 0), (x + 1.3, sy * (yb - 1.7), 0), (x + 1.3, sy * (yb + 1.7), 0),
                       (x - 1.3, sy * (yb + 1.7), 0)]
                top = []
                for (dx, dy) in ((-.8, -1.1), (.8, -1.1), (.8, 1.1), (-.8, 1.1)):
                    y = sy * (yt + dy)
                    R = rad(x + dx) + (.3 if lx > CH_END else 0)
                    top.append((x + dx, y, AXZ - math.sqrt(max(R * R - y * y, 0)) + .2))
                bsolid(a['leg'], bot + top, HEX)
                bbox(a['seam'], (x, sy * yb, .12), (3.1, 3.9, .24))          # footing plate


# ---------------------------------------------------------------- end halls, insulators, conduits

def hall(ctx, s):
    a = ctx.a
    cx = s * (HALL_X0 + HALL_X1) / 2
    hw = (HALL_X1 - HALL_X0) / 2
    ring = lambda k: rrect_pts(cx, 0, hw, HALL_HD, (2, 2, 2, 2), 4, k)
    sweep(a['seam'], ring, [(-.35, 0), (-.35, .3), (0, .3)])                    # plinth
    sweep(a['hall'], ring, [(0, .3), (0, 25.5), (1.5, HALL_H)])                   # walls, roof edge slopes in 1.5 m
    # Vertical seams on the tube pitch (4.8 m), proud strips in light grey.
    for X in (61.2, 66.0, 70.8):
        for Y in (-HALL_HD - .03, HALL_HD + .03):
            bbox(a['seam'], (s * X, Y, 13.0), (.16, .08, 25.0))
    for Y in (-9.6, -4.8, 0, 4.8, 9.6):
        bbox(a['seam'], (s * (HALL_X1 + .03), Y, 13.0), (.08, .16, 25.0))
    for Y in (-9.6, 9.6):
        bbox(a['seam'], (s * (HALL_X0 - .03), Y, 13.0), (.08, .16, 25.0))
    # Square flange where the tube enters (two steps, rounded corners).
    for half, x0, x1 in ((6.6, HALL_X0 - .9, HALL_X0), (5.9, HALL_X0 - 1.5, HALL_X0 - .9)):
        pts = rrect_pts(0, AXZ, half, half, (1.0,) * 4, 3)
        xa, xb = s * x0, s * x1
        verts = [(xa, y, z) for y, z in pts] + [(xb, y, z) for y, z in pts]
        m = len(pts)
        faces = [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)] + [tuple(reversed(range(m))), tuple(range(m, 2 * m))]
        bsolid(a['hall'] if half > 6 else a['seam'], verts, faces)
    for k in range(16):                                                         # flange bolts
        th = TAU * k / 16
        bbox(a['metal'], (s * (HALL_X0 - 1.55), 5.55 * math.cos(th), AXZ + 5.55 * math.sin(th)), (.16, .3, .3))
    # Maintenance door (2.4 x 3) and its equipment cabinet on the land face.
    dx = s * 60.6
    bbox(a['seam'], (dx, -HALL_HD - .05, 1.85), (2.8, .1, 3.3))
    bbox(a['door'], (dx, -HALL_HD - .1, 1.8), (2.4, .06, 3.0))
    bbox(a['metal'], (dx + s * .9, -HALL_HD - .16, 1.8), (.08, .06, .5))          # handle
    bbox(a['seam'], (s * 63.4, -HALL_HD - .45, 1.2), (1.4, .8, 1.8))
    for z in (.7, 1.0, 1.3, 1.6):
        bbox(a['door'], (s * 63.4, -HALL_HD - .86, z), (1.1, .04, .1))
    # Roof: insulator deck and the drone supply hatch (2 x 2) in the inner sea-side corner.
    bbox(a['metal'], (s * 70.25, -4.75, HALL_H + .25), (7.4, 7.4, .5))
    bbox(a['seam'], (s * 60.8, 8.2, HALL_H + .2), (2.6, 2.6, .4))
    bbox(a['door'], (s * 60.8, 8.2, HALL_H + .42), (2.0, 2.0, .06))


def insulator(ctx, X, Y):
    a = ctx.a
    z = INS_Z
    lathe_z(a['metal'], X, Y, [(.4, z), (1.0, z), (1.0, z + .2), (.78, z + .3), (.78, z + 1.0), (.4, z + 1.0)], 20)
    cyl(a['porcelain'], X, -Y, .4, z + 1.0, z + 7.6, 16)
    for k in range(12):
        zc = z + 1.45 + k * .54
        rm = 1.1 if k % 2 == 0 else .9                                          # sheds 2.2 / 1.8 m (target reads chunky)
        lathe_z(a['porcelain'], X, Y, [(.38, zc + .17), (rm, zc + .02), (rm, zc - .06), (.38, zc - .03)], 16)
        if k % 2 == 0:                                                          # glow rims for q02c_current
            lathe_z(a['current'], X, Y, [(rm + .015, zc - .07), (rm + .015, zc + .03)], 16, closed=False,
                    uvf=lambda p: (math.atan2(p[1] - Y, p[0] - X) / TAU + .5, 0.0))
    lathe_z(a['metal'], X, Y, [(.3, z + 7.5), (.6, z + 7.5), (.6, z + 8.3), (.45, z + 8.6), (.18, z + 8.8), (.05, z + 8.82),
                               (.05, z + 7.6)], 18)


def conduit_path(s, X, Y):
    """From the insulator base, across the roof deck, over the land-side roof edge and down the land face."""
    lane = LANES[(X, Y)]
    zr = INS_Z + .6
    pts = [(X, Y, zr)]
    if lane != X:
        pts += [(lane, Y - 1.6, zr)]
    pts += [(lane, -10.2, zr), (lane, -12.6, 27.2), (lane, -12.6, 1.4)]
    return [(s * p[0], p[1], p[2]) for p in smooth_path(pts, 1.4, 5)]


def conduits(ctx, s):
    a = ctx.a
    for (X, Y), lane in LANES.items():
        pts = conduit_path(s, X, Y)
        pipe(a['conduit'], pts, .3, 12)
        strip(ctx, pts)
        lathe_z(a['conduit'], s * lane, -12.6, [(.4, 0), (.62, 0), (.62, 1.3), (.5, 1.45), (.4, 1.45)], 16)   # ground well cap
        bbox(a['door'], (s * lane, -12.75, .02), (1.5, 1.6, .04))
    for z in range(3, 27, 3):                                                   # wall clamps every 3 m, behind each conduit
        for lane in LANES.values():
            bbox(a['metal'], (s * lane, -12.2, z), (.75, .4, .18))


def strip(ctx, pts):
    """Runtime current strip: a ribbon on the outside of a conduit, v from 0 (top) to 1 (ground)."""
    m = len(pts)
    L = [0.0]
    for i in range(1, m):
        L.append(L[-1] + math.dist(pts[i - 1], pts[i]))
    verts, uvs, nrm = [], [], []
    for i, p in enumerate(pts):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, m - 1)]
        t = M._unit([b[k] - a[k] for k in range(3)])
        n = (0, -t[2], t[1]) if (-t[2] * -1 + t[1]) >= 0 else (0, t[2], -t[1])  # in the YZ plane, toward -Y / +Z
        if abs(n[1]) + abs(n[2]) < 1e-6:
            n = (0, 0, 1)
        n = M._unit(n)
        side = M._unit(M._cross(t, n))
        for k, sg in enumerate((-1, 1)):
            verts.append(tuple(p[j] + n[j] * .31 + side[j] * .15 * sg for j in range(3)))
            uvs.append((k, L[i] / L[-1]))
        nrm.append(n)
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(m - 1)]

    def want(c):
        best = min(range(m), key=lambda i: math.dist(c, pts[i]))
        return nrm[best]
    bsurface(ctx.a['current'], verts, faces, want, uvs)


# ---------------------------------------------------------------- runtime glow nodes

def pulses(ctx):
    for role, x in (('pulse_w', -57.0), ('pulse_e', 57.0)):
        M.ell(ctx.a[role], T((x, 0, AXZ)), (3.0, 0, 0), (0, 2.5, 0), (0, 0, 2.5), 16, 8)


def flash(ctx):
    a = ctx.a['flash']
    rays = [(0, 18, 1.4), (90, 13, 1.2), (180, 18, 1.4), (270, 10, 1.2)] + [(d, 8, .9) for d in (45, 135, 225, 315)] + \
           [(d, 5, .6) for d in (22.5, 157.5, 202.5, 337.5)]
    for side in (-1, 1):
        y = side * (CH_R + .45)
        for deg, ln, w in rays:
            th = math.radians(deg)
            d, n = (math.cos(th), math.sin(th)), (-math.sin(th), math.cos(th))
            pts = [(-.6 * d[0], -.6 * d[1]), (w / 2 * n[0], w / 2 * n[1]), (ln * d[0], ln * d[1]), (-w / 2 * n[0], -w / 2 * n[1])]
            bsurface(a, [(px, y, AXZ + pz) for px, pz in pts], [(0, 1, 2, 3)], lambda c, sd=side: (0, sd, 0))
        ring = [(3.0 * math.cos(TAU * i / 20), y + side * .05, AXZ + 3.0 * math.sin(TAU * i / 20)) for i in range(20)]
        bsurface(a, ring, [tuple(range(20))], lambda c, sd=side: (0, sd, 0))
    cx, cy = PLAZA_C
    zt = AXZ - math.sqrt(CH_R ** 2 - cy ** 2)
    lathe_z(a, cx, cy, [(.22, .05), (.22, zt + .3)], 8, closed=False)            # thin light column to the plaza
    lathe_z(a, cx, cy, [(1.6, .06), (1.6, .07)], 24, closed=False)
    ring = [(cx + 1.6 * math.cos(TAU * i / 24), cy + 1.6 * math.sin(TAU * i / 24), .07) for i in range(24)]
    bsurface(a, ring, [tuple(range(24))], lambda c: (0, 0, 1))


# ---------------------------------------------------------------- assembly

def build(ctx):
    tube(ctx)
    chamber(ctx)
    legs(ctx)
    for s in (-1, 1):
        hall(ctx, s)
        for X in INS_X:
            for Y in INS_Y:
                insulator(ctx, s * X, Y)
        conduits(ctx, s)
    pulses(ctx)
    flash(ctx)


ORIGINS = {'pulse_w': (-57.0, 0, AXZ), 'pulse_e': (57.0, 0, AXZ), 'flash': (0, 0, AXZ)}


def make_objects(bpy, root):
    from geo_helpers import finish_mesh, material
    ctx = M.Ctx({k: (UAcc() if k in DYNAMIC else Acc()) for k in [*M.ROLES, *Q02C_ROLES]}, random.Random(2127))
    build(ctx)
    tris, per = 0, {}
    for role, acc in ctx.a.items():
        if not acc.v:
            continue
        rgba, emit, strength = Q02C_ROLES[role] if role in Q02C_ROLES else M.ROLES[role]
        mat = material('q02c_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
        bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
        if role in DOUBLE:
            mat.use_backface_culling = False
        ob = finish_mesh('q02c_' + role, acc, mat, SMOOTH.get(role, 30))
        if role in DYNAMIC:
            uvl = ob.data.uv_layers.new(name='UVMap')
            for lp in ob.data.loops:
                uvl.data[lp.index].uv = acc.uv[lp.vertex_index]
        if role in ORIGINS:                                                     # pivot at the node's own centre
            o = ORIGINS[role]
            for v in ob.data.vertices:
                v.co.x -= o[0]
                v.co.y -= o[1]
                v.co.z -= o[2]
            ob.location = o
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root
        per[role] = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        tris += per[role]
    return tris, per


def build_live():
    """Rebuild in the open Blender (MCP): replaces the previous Q02C objects, keeps everything else."""
    import bpy
    for ob in list(bpy.data.objects):
        if ob.name.startswith(('Q02C_', 'q02c_')):
            bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials):
        for d in list(coll):
            if d.name.startswith('q02c_') and d.users == 0:
                coll.remove(d)
    root = bpy.data.objects.new('Q02C_FUSION_PULSE', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    print('@@LIVE@@', {'tris': tris, 'top': dict(sorted(per.items(), key=lambda kv: -kv[1])[:14])})
    return tris, per


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new('Q02C_FUSION_PULSE', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    blend = os.path.join(HERE, 'q02c-fusion-pulse-2127.blend')
    glb = os.path.join(HERE, 'q02c-fusion-pulse-2127.glb')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [root, *root.children_recursive]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_texcoords=True, export_materials='EXPORT',
                              export_animations=False, export_cameras=False, export_lights=False, export_extras=False)
    print('@@BUILD@@', {'tris': tris, 'glb_bytes': os.path.getsize(glb),
                        'top': dict(sorted(per.items(), key=lambda kv: -kv[1])[:14])})


if __name__ == '__main__':
    main()
