"""Odaiba 2027: TOYOTA ARENA TOKYO (トヨタアリーナ東京), main bowl, MAIN GATE, podium deck, grand stair and plaza.

Rebuild (Blender 5.2, from the repository root):
    Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-toyota-arena/build_arena.py

Writes odaiba2027_toyota_arena.blend and odaiba2027_mid_arena.glb beside this script. Geometry is drawn in world
coordinates (site grid = the OSM parcel axis, site.py), so every GLB node has an identity transform. Shared z27_
materials come from asset/models/odaiba2027-kit/z27_kit.py (same definitions as the Teleport station). Sources and
estimated (暫估) sizes: DIMENSIONS.md. Massing follows Toyota's official photos and aerial rendering (2022, 2025).
"""
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import arena_site as S  # noqa: E402
import z27_kit as K  # noqa: E402
import z27_geom as G  # noqa: E402
from z27_geom import P, box, cyl, tube, vsub, vnorm, vmul, vadd  # noqa: E402

G.set_grid(S.GRID_DEG, S.GRID_ORIGIN)
T = K.T


def gp(acc, poly_uv, z0, z1, **kw):
    G.gprism(acc, G.ccw(poly_uv), z0, z1, **kw)
N_RING = 144            # drum panels (2.5 m wide); every ring is drawn with the same parameter steps


def ept(t, d=0.0, z=0.0):
    u, v = S.ell(t, d)
    return P(u, v, z)


def ts(t0, t1, n):
    return [t0 + (t1 - t0) * k / n for k in range(n + 1)]


def in_gate(t):
    d = (t - S.GATE_T + math.pi) % (2 * math.pi) - math.pi
    return abs(d) <= S.GATE_HALF


def ring_wall(acc, d, z0, z1, tl, flip=False):
    for a, b in zip(tl[:-1], tl[1:]):
        q = [ept(a, d, z0), ept(b, d, z0), ept(b, d, z1), ept(a, d, z1)]
        acc.quad(*(q[::-1] if flip else q))


def ring_band(acc, d0, d1, z0, z1, tl, down=False):
    """Annulus between offsets d0 < d1 (z0 at d0, z1 at d1); faces up unless down."""
    for a, b in zip(tl[:-1], tl[1:]):
        q = [ept(a, d0, z0), ept(a, d1, z1), ept(b, d1, z1), ept(b, d0, z0)]
        acc.quad(*(q[::-1] if down else q))


def full_ring(n=N_RING):
    return ts(-math.pi, math.pi, n)


def split_arcs(n=N_RING):
    """Parameter lists for the ring outside the gate span and for the gate span itself."""
    g0, g1 = S.GATE_T - S.GATE_HALF, S.GATE_T + S.GATE_HALF
    k = max(4, int(round(n * 2 * S.GATE_HALF / (2 * math.pi))))
    return ts(g1, g0 + 2 * math.pi, n - k), ts(g0, g1, k)


# ============================================================ ground

def ground(b):
    grp = 'ground'
    gate_ring = [S.ell(t, 5.0) for t in full_ring(96)[:-1]]
    holes = [gate_ring, SUB_UV, STAIR_FOOT_UV, PATH_UV] + [poly for poly, _ in BEDS]
    faces = G.boolean_top('ar_plaza', S.PARCEL_UV, holes, S.G0, bpy.context.scene.collection)
    acc = b.a(grp, 'slabs')
    for f in faces:
        acc.face(f)
    # main route: 6 m band of warm slabs inlaid from the south-corner pavement to the MAIN GATE (same level, no overlay)
    faces = G.boolean_top('ar_path', PATH_UV, [gate_ring], S.G0, bpy.context.scene.collection)
    acc = b.a(grp, 'slabs_path')
    for f in faces:
        acc.face(f)
    tactile_line(b, grp, [PATH_A, S.ell(S.GATE_T, 6.2)], S.G0)
    tactile_pad(b, grp, S.ell(S.GATE_T, 5.9), .9, S.G0, yaw_pt=PATH_A)
    tactile_pad(b, grp, PATH_A, .9, S.G0, yaw_pt=S.ell(S.GATE_T, 6.2))
    # pavement and street on the south-east side (toward Aomi station), kerb face 0.15 m
    side = b.a(grp, 'slabs_dark')
    gp(side, [(-12.0, -146.4), (190.0, -146.4), (190.0, -153.0), (-12.0, -153.0)], S.G0 - 1.0, S.G0, top=True, sides=False)
    for (u0, v0, u1, v1) in ((-12.0, 12.0, 0.0, -146.4), (176.7, 12.0, 190.0, -146.4), (0.0, 12.0, 176.7, 0.0)):
        gp(side, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], S.G0 - 1.0, S.G0, top=True, sides=False)
    road = b.a(grp, 'asphalt')
    gp(road, [(-12.0, -153.0), (190.0, -153.0), (190.0, -175.0), (-12.0, -175.0)], S.G0 - 1.0, S.G0 - .15, top=True, sides=False)
    kerb = b.a(grp, 'concrete')
    gp(kerb, [(-12.0, -153.0), (190.0, -153.0), (190.0, -153.18), (-12.0, -153.18)], S.G0 - .15, S.G0, top=True, sides=True)
    # lane lines inlaid (marking role on the asphalt material, holes not needed: 6 cm proud strips)
    mk = b.a(grp, 'marking')
    for v in (-164.0,):
        for k in range(20):
            u = -10 + k * 10.0
            gp(mk, [(u, v - .07), (u + 5.0, v - .07), (u + 5.0, v + .07), (u, v + .07)], S.G0 - .15, S.G0 - .15 + .06, top=True, sides=True)
    # skirt: the site edge drops to -1.0 where neighbouring ground (masterplan or none) is lower
    sk = b.a(grp, 'concrete_dark')
    edge = [(-12.0, 12.0), (-12.0, -175.0), (190.0, -175.0), (190.0, 12.0)]
    for i in range(4):
        (u0, v0), (u1, v1) = edge[i], edge[(i + 1) % 4]
        z = S.G0 - .15 if v0 < -150 and v1 < -150 else S.G0
        sk.quad(P(u0, v0, -1.0), P(u1, v1, -1.0), P(u1, v1, z), P(u0, v0, z))
    # tree pits and planting beds (kerbed, hedge top)
    for poly, h in BEDS:
        gp(b.a(grp, 'granite'), poly, S.G0, S.G0 + h, top=False, sides=True)
        gp(b.a(grp, 'granite'), [q for q in G.offset_poly(poly, -.25)], S.G0 + h - .02, S.G0 + h, top=False, sides=True)
        # round 16 (support_r16.py): the hedge was its top face only, 0.35 m over the kerb: from the side a green sheet
        # hovering over an empty bed. Now a hedge body down to the kerb top
        gp(b.a(grp, 'hedge'), G.offset_poly(poly, -.25), S.G0 + h - .02, S.G0 + h + .35, top=True, sides=True)
        ring_top(b.a(grp, 'granite'), poly, .25, S.G0 + h)
    # drainage channel under the canopy drip line (steel cover 0.3 m wide, 6 cm proud: spec ground-mark rule)
    ch = b.a(grp, 'alu_dark')
    arc = [t for t in full_ring(96) if not stair_gap(t)]
    runs, cur = [], []
    for t in arc:
        if cur and t - cur[-1] > .1:
            runs.append(cur)
            cur = []
        cur.append(t)
    runs.append(cur)
    for run in runs:
        if len(run) > 1:
            G.strip(ch, [P(*S.ell(t, 9.7))[:2] for t in run], .3, S.G0 + .06)


TACT_SIDE = [(.02, .02)] * 4


def tactile_line(b, grp, pts_uv, z):
    """JIS line blocks (300 mm wide) 6 cm proud along a grid polyline, textured from the tactile atlas."""
    acc = b.a(grp, 'tactile')
    for (u0, v0), (u1, v1) in zip(pts_uv[:-1], pts_uv[1:]):
        L = math.hypot(u1 - u0, v1 - v0)
        du, dv = (u1 - u0) / L, (v1 - v0) / L
        nu, nv = -dv * .15, du * .15
        c = [P(u0 - nu, v0 - nv), P(u1 - nu, v1 - nv), P(u1 + nu, v1 + nv), P(u0 + nu, v0 + nv)]
        top = [(x, y, z + .06) for x, y, _ in c]
        acc.quad(*top, uvs=[(0, 0), (L / .3, 0), (L / .3, .5), (0, .5)])
        for i in range(4):
            j = (i + 1) % 4
            acc.quad((c[i][0], c[i][1], z), (c[j][0], c[j][1], z), top[j], top[i], uvs=TACT_SIDE)


def tactile_pad(b, grp, c_uv, size, z, yaw_pt):
    """Warning (dot) blocks, size x size, 6 cm proud, square to the route."""
    acc = b.a(grp, 'tactile')
    du, dv = yaw_pt[0] - c_uv[0], yaw_pt[1] - c_uv[1]
    L = math.hypot(du, dv)
    du, dv = du / L * size / 2, dv / L * size / 2
    nu, nv = -dv, du
    cu, cv = c_uv
    c = [P(cu - du - nu, cv - dv - nv), P(cu + du - nu, cv + dv - nv), P(cu + du + nu, cv + dv + nv), P(cu - du + nu, cv - dv + nv)]
    top = [(x, y, z + .06) for x, y, _ in c]
    k = size / .3
    acc.quad(*top, uvs=[(0, .5), (k, .5), (k, 1), (0, 1)])
    for i in range(4):
        j = (i + 1) % 4
        acc.quad((c[i][0], c[i][1], z), (c[j][0], c[j][1], z), top[j], top[i], uvs=TACT_SIDE)


def ring_top(acc, poly, w, z):
    inner = G.offset_poly(poly, -w)
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        acc.quad(P(*poly[i], z), P(*poly[j], z), P(*inner[j], z), P(*inner[i], z))


# planting beds: (grid polygon, kerb height) along the north-west edge and the plaza
BEDS = []
for k in range(7):
    u0 = 14.0 + k * 22.0
    BEDS.append(([(u0, -8.0), (u0 + 14.0, -8.0), (u0 + 14.0, -3.5), (u0, -3.5)], .45))
for (u, v) in ((10.0, -110.0), (22.0, -138.0), (36.0, -124.0)):
    BEDS.append(([(u - 3.0, v - 3.0), (u + 3.0, v - 3.0), (u + 3.0, v + 3.0), (u - 3.0, v + 3.0)], .45))

# sub-arena / clubhouse block footprint (grid): inner face follows the bowl at 24 m, outer face the parcel edge
SUB_UV = [S.ell(t, 24.0) for t in ts(math.radians(-98), math.radians(-40), 10)] + [(167.5, -112.0), (166.4, -143.0), (80.0, -143.0)]
SUB_H = 16.0
# grand stair from the plaza (south) to the podium deck at the stair-top landing
STAIR_TOP = S.ell(math.radians(-112), 9.0)
STAIR_DIR = (-.28, -.96)
STAIR_RUN = 47 * .34
STAIR_W = 20.0
_sx, _sy = STAIR_DIR
STAIR_BOT = (STAIR_TOP[0] + _sx * STAIR_RUN, STAIR_TOP[1] + _sy * STAIR_RUN)
_nx, _ny = -_sy * STAIR_W / 2, _sx * STAIR_W / 2
# main pedestrian route (6 m) from the south-corner pavement to the MAIN GATE
PATH_A = (10.0, -146.0)
_pb = S.ell(S.GATE_T, 9.6)
_pl = math.hypot(_pb[0] - PATH_A[0], _pb[1] - PATH_A[1])
_pn = (-(_pb[1] - PATH_A[1]) / _pl * 3.0, (_pb[0] - PATH_A[0]) / _pl * 3.0)
_pf = 4.6 / _pl
PATH_UV = [(PATH_A[0] - _pn[0], PATH_A[1] - _pn[1]), (PATH_A[0] + _pn[0], PATH_A[1] + _pn[1]),
           (_pb[0] + _pn[0] + (_pb[0] - PATH_A[0]) * _pf, _pb[1] + _pn[1] + (_pb[1] - PATH_A[1]) * _pf),
           (_pb[0] - _pn[0] + (_pb[0] - PATH_A[0]) * _pf, _pb[1] - _pn[1] + (_pb[1] - PATH_A[1]) * _pf)]
STAIR_FOOT_UV = [(STAIR_TOP[0] - _nx, STAIR_TOP[1] - _ny), (STAIR_BOT[0] - _nx, STAIR_BOT[1] - _ny),
                 (STAIR_BOT[0] + _nx, STAIR_BOT[1] + _ny), (STAIR_TOP[0] + _nx, STAIR_TOP[1] + _ny)]


# ============================================================ main bowl

def podium(b):
    """Ground floor (glass line at +5 m, columns at +8.3 m) under the podium deck (+9 m edge) that rings the bowl."""
    grp = 'podium'
    full = full_ring()
    outer, gate = split_arcs()
    D = S.DECK
    ceil = S.G0 + 6.6
    # deck surface from the drum face to the edge, edge fascia, soffit
    ring_band(b.a(grp, 'slabs_warm'), 0.0, 9.0, D, D, full)
    ring_wall(b.a(grp, 'charcoal'), 9.0, ceil, D + .12, full)
    ring_band(b.a(grp, 'soffit'), -8.0, 9.0, ceil, ceil, full, down=True)
    # coping and glass balustrade on the deck edge
    ring_band(b.a(grp, 'alu_dark'), 8.75, 9.0, D + .12, D + .12, full)
    for a, c in zip(full[:-1], full[1:]):
        p, q = ept(a, 8.85), ept(c, 8.85)
        b.a(grp, 'glass').quad((p[0], p[1], D + .15), (q[0], q[1], D + .15), (q[0], q[1], D + 1.1), (p[0], p[1], D + 1.1))
    tube(b.a(grp, 'stainless'), [ept(t, 8.85, D + 1.12) for t in full], .03, n=6, caps=False)
    # ground floor glass: dark (back of house) around the ring, clear at the MAIN GATE
    ring_wall(b.a(grp, 'glass_dark'), 5.0, S.G0, ceil, outer)
    ring_wall(b.a(grp, 'glass'), 5.0, S.G0, ceil, gate)
    mull = b.a(grp, 'alu_dark')
    for t in ts(-math.pi, math.pi, 192)[:-1]:
        p = ept(t, 5.02)
        box(mull, (p[0], p[1], (S.G0 + ceil) / 2), (.05, 0, 0), (0, .05, 0), (0, 0, (ceil - S.G0) / 2))
    G.tube(mull, [ept(t, 5.03, S.G0 + 3.2) for t in full], .05, n=4, caps=False)
    # interior behind the glass: lobby ring floor, inner wall (lit warm at the gate, dark elsewhere)
    ring_band(b.a(grp, 'slabs_warm'), -8.0, 5.0, S.G0, S.G0, full)
    ring_wall(b.a(grp, 'interior_dark'), -8.0, S.G0, ceil, outer, flip=False)
    ring_wall(b.a(grp, 'interior_warm'), -8.0, S.G0, ceil, gate, flip=False)
    # doors into the bowl at the gate, ticket/info counters, downlights
    for t in ts(S.GATE_T - S.GATE_HALF * .8, S.GATE_T + S.GATE_HALF * .8, 6):
        p = ept(t, -7.95)
        tan = vnorm(vsub(ept(t + .01, -7.95), ept(t - .01, -7.95)))
        box(b.a(grp, 'interior_dark'), (p[0], p[1], S.G0 + 1.3), vmul(tan, 1.1), vmul((tan[1], -tan[0], 0), .06), (0, 0, 1.3))
    for t in ts(-math.pi, math.pi, 72)[:-1]:
        for d in (-3.0, 2.0, 7.0):
            p = ept(t, d)
            box(b.a(grp, 'downlight'), (p[0], p[1], ceil - .03), (.3, 0, 0), (0, .3, 0), (0, 0, .02))
    # columns on the podium edge: big round ones at the MAIN GATE, slimmer ones around the ring
    for t in ts(S.GATE_T - S.GATE_HALF * .92, S.GATE_T + S.GATE_HALF * .92, 5):
        p = ept(t, 8.2)
        cyl(b.a(grp, 'charcoal'), p[:2], .55, S.G0, ceil, n=16)
        cyl(b.a(grp, 'alu_dark'), p[:2], .62, S.G0, S.G0 + .35, n=16, caps=(False, True))
    for t in ts(-math.pi, math.pi, 56)[:-1]:
        if not in_gate(t) and not stair_gap(t):
            p = ept(t, 8.2)
            cyl(b.a(grp, 'charcoal'), p[:2], .32, S.G0, ceil, n=10)
    # canopy edge gutter and drip line at the gate (drainage edge under the deck edge)
    tube(b.a(grp, 'alu_dark'), [ept(t, 9.05, ceil + .1) for t in ts(S.GATE_T - S.GATE_HALF, S.GATE_T + S.GATE_HALF, 12)], .09, n=6)
    # main beams under the gate canopy (radial, between the columns and the glass line)
    for t in ts(S.GATE_T - S.GATE_HALF * .92, S.GATE_T + S.GATE_HALF * .92, 5):
        G.seg_box(b.a(grp, 'charcoal'), ept(t, 4.6, ceil - .45), ept(t, 9.0, ceil - .45), .6, .9)


def stair_gap(t):
    return abs((t - math.radians(-112) + math.pi) % (2 * math.pi) - math.pi) < math.radians(12)


def drum(b):
    """Upper wall: vertical folded panels (the 'drape' of the arena mark), the MAIN GATE glass band and sign."""
    grp = 'drum'
    outer, gate = split_arcs()
    z0, z1 = S.DECK, S.DRUM_TOP
    a_lit, a_shade = b.a(grp, 'panel_warm'), b.a(grp, 'panel_grey')
    for a, c in zip(outer[:-1], outer[1:]):
        m = (a + c) / 2
        a_lit.quad(ept(a, 0.0, z0), ept(m, .45, z0), ept(m, .45, z1), ept(a, 0.0, z1))
        a_shade.quad(ept(m, .45, z0), ept(c, 0.0, z0), ept(c, 0.0, z1), ept(m, .45, z1))
    # base plinth line and a shadow reveal under the eave
    ring_wall(b.a(grp, 'charcoal'), .5, z0, z0 + .5, outer)
    ring_band(b.a(grp, 'charcoal'), 0.0, .5, z0 + .5, z0 + .5, outer)
    # MAIN GATE: dark frame box projecting 1.2 m, double-height glass, sign band
    fr = b.a(grp, 'charcoal')
    g0, g1 = gate[0], gate[-1]
    ring_wall(fr, 1.2, z0, z0 + 3.0, gate)
    ring_wall(fr, 1.2, z0 + 12.0, z1, gate)
    ring_band(fr, 0.0, 1.2, z1, z1, gate)
    for t, flip in ((g0, True), (g1, False)):
        q = [ept(t, 0.0, z0), ept(t, 1.2, z0), ept(t, 1.2, z1), ept(t, 0.0, z1)]
        fr.quad(*(q if flip else q[::-1]))
    ring_wall(b.a(grp, 'glass_tint'), 1.0, z0 + 3.0, z0 + 12.0, gate)
    ring_band(fr, 0.0, 1.2, z0 + 3.0, z0 + 3.0, gate)
    ring_band(fr, 0.0, 1.2, z0 + 12.0, z0 + 12.0, gate, down=True)
    for t in ts(g0, g1, 18):
        p = ept(t, 1.05)
        box(b.a(grp, 'alu_dark'), (p[0], p[1], z0 + 7.5), (.06, 0, 0), (0, .06, 0), (0, 0, 4.5))
    tube(b.a(grp, 'alu_dark'), [ept(t, 1.06, z0 + 7.5) for t in gate], .06, n=4, caps=False)
    # upper concourse seen through the glass: floor, lit ceiling strips, back wall
    ring_band(b.a(grp, 'interior_warm'), -6.0, 1.0, z0 + 3.0, z0 + 3.0, gate)
    ring_band(b.a(grp, 'soffit'), -6.0, 1.0, z0 + 11.9, z0 + 11.9, gate, down=True)
    ring_wall(b.a(grp, 'interior_warm'), -6.0, z0 + 3.0, z0 + 11.9, gate)
    for d in (-4.5, -1.5):
        for a, c in zip(gate[:-1], gate[1:]):
            q = [ept(a, d, z0 + 11.85), ept(a, d + .4, z0 + 11.85), ept(c, d + .4, z0 + 11.85), ept(c, d, z0 + 11.85)]
            b.a(grp, 'led_cool').quad(*q[::-1])
    # sign: TOYOTA ARENA TOKYO on the frame (6 cm proud of the frame face)
    sg = b.a(grp, 'ar_sign_main')
    sub = ts(S.GATE_T - S.GATE_HALF * .78, S.GATE_T + S.GATE_HALF * .78, 10)
    for i, (a, c) in enumerate(zip(sub[:-1], sub[1:])):
        u0, u1 = i / 10, (i + 1) / 10
        sg.quad(ept(a, 1.26, z0 + 13.2), ept(c, 1.26, z0 + 13.2), ept(c, 1.26, z0 + 15.4), ept(a, 1.26, z0 + 15.4),
                uvs=[(u0, 0), (u1, 0), (u1, 1), (u0, 1)])


def eave_and_roof(b):
    grp = 'roof'
    full = full_ring()
    z = S.DRUM_TOP
    ring_band(b.a(grp, 'wood_soffit'), 0.0, 4.5, z, z + 1.5, full, down=True)
    ring_wall(b.a(grp, 'alu_dark'), 4.5, z + 1.5, z + 2.6, full)
    ring_band(b.a(grp, 'alu_shell'), -4.0, 4.5, z + 3.2, z + 2.6, full)
    # green roof (Toyota's aerial rendering) as a shallow dome inside a metal rim
    prev = -4.0
    zprev = z + 3.2
    for d, zz in ((-14.0, z + 4.6), (-26.0, z + 5.7), (-38.0, z + 6.3)):
        ring_band(b.a(grp, 'lawn'), d, prev, zz, zprev, full)
        prev, zprev = d, zz
    c = P(*S.BOWL_C, z + 6.5)
    lawn = b.a(grp, 'lawn')
    for a, t in zip(full[:-1], full[1:]):
        lawn.tri(c, ept(a, -38.0, z + 6.3), ept(t, -38.0, z + 6.3))
    # maintenance walkway ring and roof drains on the rim
    ring_band(b.a(grp, 'alu_frame'), -5.0, -4.0, z + 3.26, z + 3.26, full)


def grand_stair(b):
    grp = 'stair'
    D = S.DECK
    n = 47
    rise = (D - S.G0) / n
    run = STAIR_RUN / n
    tr, sd, nos = b.a(grp, 'granite'), b.a(grp, 'concrete'), b.a(grp, 'granite_dark')
    ux, uy = -_sx, -_sy        # climbing direction (bottom -> top)
    for k in range(n):
        s0, s1 = k * run, (k + 1) * run
        zt = S.G0 + (k + 1) * rise
        a0 = (STAIR_BOT[0] + ux * s0, STAIR_BOT[1] + uy * s0)
        a1 = (STAIR_BOT[0] + ux * s1, STAIR_BOT[1] + uy * s1)
        L0, R0 = (a0[0] + _nx, a0[1] + _ny), (a0[0] - _nx, a0[1] - _ny)
        L1, R1 = (a1[0] + _nx, a1[1] + _ny), (a1[0] - _nx, a1[1] - _ny)
        tr.quad(P(*R0, zt - rise), P(*L0, zt - rise), P(*L0, zt), P(*R0, zt))
        tr.quad(P(*R0, zt), P(*L0, zt), P(*L1, zt), P(*R1, zt))
        nos.quad(P(*R0, zt + .012), P(*L0, zt + .012), P(L0[0] + ux * .06, L0[1] + uy * .06, zt + .012), P(R0[0] + ux * .06, R0[1] + uy * .06, zt + .012))
        # solid cheeks down to the plaza
        sd.quad(P(*L0, S.G0), P(*L1, S.G0), P(*L1, zt), P(*L0, zt))
        sd.quad(P(*R1, S.G0), P(*R0, S.G0), P(*R0, zt), P(*R1, zt))
    # handrails on the cheeks and two middle rails
    for off in (-1.0, -.33, .33, 1.0):
        bx, by = STAIR_BOT[0] + _nx * off * .97, STAIR_BOT[1] + _ny * off * .97
        tx, ty = STAIR_TOP[0] + _nx * off * .97, STAIR_TOP[1] + _ny * off * .97
        tube(b.a(grp, 'stainless'), [P(bx, by, S.G0 + .9), P(tx, ty, D + .9)], .03, n=6)
        for f in (0.0, .25, .5, .75, 1.0):
            p = P(bx + (tx - bx) * f, by + (ty - by) * f, 0)
            zz = S.G0 + (D - S.G0) * f
            box(b.a(grp, 'stainless'), (p[0], p[1], zz + .45), (.025, 0, 0), (0, .025, 0), (0, 0, .45))
    # top landing between the stair head and the podium deck edge
    gp(b.a(grp, 'slabs_warm'), [(STAIR_TOP[0] - _nx, STAIR_TOP[1] - _ny), (STAIR_TOP[0] + _nx, STAIR_TOP[1] + _ny),
                                      (S.ell(math.radians(-104), 8.0)), (S.ell(math.radians(-120), 8.0))], S.G0 + 6.6, D, top=True, sides=False)


def sub_arena(b):
    """Clubhouse / sub-arena block on the plaza's south-east side: three floors, roof terrace at deck level."""
    grp = 'sub'
    poly = G.ccw(SUB_UV)
    pts = [P(u, v)[:2] for u, v in poly]
    G.prism(b.a(grp, 'panel_white'), pts, S.G0, S.G0 + SUB_H, top=False, sides=True)
    G.prism(b.a(grp, 'slabs'), pts, S.G0 + SUB_H, S.G0 + SUB_H, top=True, sides=False)
    # ribbon windows (dark glass bands proud by 4 cm) and the red/white store band at the ground floor
    for z0, z1, role in ((S.G0, S.G0 + 4.2, 'glass_dark'), (S.G0 + 6.4, S.G0 + 9.0, 'glass_tint'), (S.G0 + 11.0, S.G0 + 13.6, 'glass_tint')):
        G.prism(b.a(grp, role), [P(*q)[:2] for q in G.offset_poly(poly, .04)], z0, z1, top=False, sides=True)
    G.prism(b.a(grp, 'red'), [P(*q)[:2] for q in G.offset_poly(poly, .06)], S.G0 + 4.2, S.G0 + 4.9, top=False, sides=True)
    # parapet glass railing and pergola on the roof terrace
    ring = [P(u, v)[:2] for u, v in G.offset_poly(poly, -.3)]
    K.railing(b.a(grp, 'alu_dark'), b.a(grp, 'stainless'), b.a(grp, 'glass'), ring + ring[:1], S.G0 + SUB_H, spacing=3.0)
    for k in range(5):
        u = 100.0 + k * 12.0
        for v in (-128.0, -136.0):
            cyl(b.a(grp, 'alu_dark'), P(u, v)[:2], .1, S.G0 + SUB_H, S.G0 + SUB_H + 3.0, n=6)
        G.gbox(b.a(grp, 'wood_soffit'), u, -132.0, S.G0 + SUB_H + 3.05, .3, 9.0, .25)
    for k in range(4):
        G.gbox(b.a(grp, 'hedge'), 104.0 + k * 13.0, -140.0, S.G0 + SUB_H + .35, 6.0, 1.2, .7)


def signs_furniture(b):
    grp = 'furniture'
    # MAIN GATE sign on the podium fascia, small name band over the doors, monolith by the stair
    sub = ts(S.GATE_T - S.GATE_HALF * .45, S.GATE_T + S.GATE_HALF * .45, 6)
    ceil = S.G0 + 6.6
    for i, (a, c) in enumerate(zip(sub[:-1], sub[1:])):
        u0, u1 = i / 6, (i + 1) / 6
        b.a(grp, 'ar_sign_gate').quad(ept(a, 9.07, ceil + .25), ept(c, 9.07, ceil + .25), ept(c, 9.07, ceil + 1.05), ept(a, 9.07, ceil + 1.05),
                                       uvs=[(u0, 0), (u1, 0), (u1, 1), (u0, 1)])
    sub = ts(S.GATE_T - S.GATE_HALF * .55, S.GATE_T + S.GATE_HALF * .55, 6)
    for i, (a, c) in enumerate(zip(sub[:-1], sub[1:])):
        u0, u1 = i / 6, (i + 1) / 6
        b.a(grp, 'ar_sign_door').quad(ept(a, 5.08, S.G0 + 3.6), ept(c, 5.08, S.G0 + 3.6), ept(c, 5.08, S.G0 + 4.2), ept(a, 5.08, S.G0 + 4.2),
                                       uvs=[(u0, 0), (u1, 0), (u1, 1), (u0, 1)])
    mu, mv = STAIR_BOT[0] + _nx * 1.25, STAIR_BOT[1] + _ny * 1.25
    G.gbox(b.a(grp, 'charcoal'), mu, mv, S.G0 + 1.0, 1.3, .35, 2.0)
    q = [P(mu - .6, mv - .18, S.G0 + .3), P(mu + .6, mv - .18, S.G0 + .3), P(mu + .6, mv - .18, S.G0 + 1.9), P(mu - .6, mv - .18, S.G0 + 1.9)]
    b.a(grp, 'ar_sign_monolith').quad(*q, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    # benches (stone blocks) and bollards on the plaza
    for k in range(6):
        t = math.radians(-170 + k * 14)
        if stair_gap(t):        # round 16 (support_r16.py): the -114 deg bench stood under the grand stair's flight
            continue
        p = S.ell(t, 22.0)
        G.gbox(b.a(grp, 'granite'), p[0], p[1], S.G0 + .22, 2.4, .6, .44, yaw=t)
    for k in range(9):
        p = S.ell(math.radians(-150 + k * 3.5), 30.0)
        cyl(b.a(grp, 'alu_dark'), P(*p)[:2], .1, S.G0, S.G0 + .9, n=8)


TREES = [(u0 + 7.0, -5.75) for u0 in (14.0 + k * 22.0 for k in range(7))] + [(10.0, -110.0), (22.0, -138.0), (36.0, -124.0)] + \
        [(u, -149.6) for u in (8.0, 26.0, 44.0, 62.0, 80.0, 98.0, 116.0, 134.0, 152.0, 170.0)]
LAMPS = [(u, -151.8) for u in (0.0, 30.0, 60.0, 90.0, 120.0, 150.0, 180.0)] + [S.ell(math.radians(a), 28.0) for a in (-175, -155, -118, -98)]


def planting_lights(b):
    for k, (u, v) in enumerate(TREES):
        x, y, _ = P(u, v)
        z = S.G0 + (.45 if v > -140 else 0.0)
        b.empty('TREE27_round', x, y, z, yaw=(k * 1.7) % 6.28, scale=1.0, proxy='tree', height_m=7.0)
    heads = []
    for u, v in LAMPS:
        x, y, _ = P(u, v)
        b.empty('LAMP27_pedestrian', x, y, S.G0, yaw=math.radians(S.GRID_DEG), proxy='lamp', height_m=5.0)
        heads.append((x, y, S.G0 + 5.0))
    return heads


def main():
    scn, site, prev, root = K.new_scene(S.TAG, S.NAME_PREFIX, {
        'anchor_world': list(S.ANCHOR), 'anchor': S.ANCHOR_DESC, 'zone': 'B (odaiba2027_mid)', 'grid_deg': S.GRID_DEG,
        'site': 'TOYOTA ARENA TOKYO (トヨタアリーナ東京)'})
    import tempfile
    tex_dir = tempfile.mkdtemp(prefix='ar27_tex_')
    font, font_path = T.load_font()
    M = K.shared_materials(tex_dir, slabs=True, boards=True, tactile=True)
    C = T.SignCanvas
    main_sign = C('ar_sign_main', 24.0, 2.2, 80, (.004, .004, .005))
    main_sign.text(12.0, .55, 'TOYOTA ARENA TOKYO', 1.25, (1, 1, 1), align='CENTER')
    gate = C('ar_sign_gate', 9.0, .8, 160, (.004, .004, .005))
    gate.text(4.5, .22, 'MAIN GATE', .42, (1, 1, 1), align='CENTER')
    door = C('ar_sign_door', 7.0, .6, 160, (.004, .004, .005))
    door.text(3.5, .2, 'TOYOTA ARENA TOKYO', .26, (1, 1, 1), align='CENTER')
    mono = C('ar_sign_monolith', 1.2, 1.6, 300, (.06, .06, .07))
    mono.text(.6, .9, 'TOYOTA', .17, (1, 1, 1), align='CENTER')
    mono.text(.6, .7, 'ARENA', .17, (1, 1, 1), align='CENTER')
    mono.text(.6, .5, 'TOKYO', .17, (1, 1, 1), align='CENTER')
    K.add_signs(M, tex_dir, 'ar27_signs_WIN', {'ar_sign_main': main_sign, 'ar_sign_gate': gate, 'ar_sign_door': door,
                                              'ar_sign_monolith': mono}, font)
    M.role('slabs_path', 'z27_slabs', (.60, .54, .46), K.SLAB_MEAN, uv_scale=6.0)
    b = K.B(M)
    ground(b)
    podium(b)
    drum(b)
    eave_and_roof(b)
    grand_stair(b)
    sub_arena(b)
    signs_furniture(b)
    heads = planting_lights(b)
    D = S.DECK
    lights = [('POINT', (h[0], h[1], h[2] - .3), 120, .2, (1, .85, .65)) for h in heads]
    for t in ts(S.GATE_T - S.GATE_HALF, S.GATE_T + S.GATE_HALF, 4):
        lights.append(('AREA', ept(t, 1.0, S.G0 + 6.2), 900, 5.0, (1, .9, .78)))
        lights.append(('AREA', ept(t, 7.0, S.G0 + 6.3), 500, 4.0, (1, .9, .78)))
        lights.append(('AREA', ept(t, -2.0, D + 11.3), 800, 5.0, (.92, .96, 1)))
    gp = ept(S.GATE_T, 22.0)
    gx, gy, _ = gp
    ax, ay, _ = ept(S.GATE_T, 5.0)
    cams = [('CAM_AR_AERIAL', ept(math.radians(-150), 230.0, 210.0), P(*S.BOWL_C, 8.0), {'lens': 35.0}),
            ('CAM_AR_PLAZA', P(8.0, -138.0, S.G0 + 1.6), ept(S.GATE_T - .05, 0.0, S.G0 + 11.0), {'lens': 20.0}),
            ('CAM_AR_WALK', P(-6.0, -150.0, S.G0 + 1.6), ept(S.GATE_T + .02, 4.0, S.G0 + 4.0), {'lens': 26.0}),
            ('CAM_AR_EYE', (gx, gy, S.G0 + 1.6), (ax, ay, S.G0 + 3.8), {'lens': 22.0})]
    K.finish_scene(site, prev, root, b, M, S.TAG, {'tree': ('tree', 7.0, 2.6), 'lamp': ('lamp', 5.0, 0.0)},
                   os.path.join(HERE, S.BLEND), os.path.join(HERE, S.GLB), lights, cams)
    print('AR27 anchor', S.ANCHOR, 'font', font_path)


if __name__ == '__main__':
    main()
