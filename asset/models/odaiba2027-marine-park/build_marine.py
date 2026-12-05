"""Odaiba 2027: Odaiba Marine Park (お台場海浜公園) at the Statue of Liberty: statue, stone pedestal, statue plaza,
ring viewing deck, Skywalk with statue lookout, West Promenade bridge stub and the stair to the lower coastal walk.

Rebuild (Blender 5.2, from the repository root):
    Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-marine-park/build_marine.py

Writes odaiba2027_marine_park.blend and odaiba2027_core_marinepark.glb beside this script, geometry in world
coordinates (identity transforms). The statue and its plaza stand inside land lot Q05, so they are the single
object LOT27_Q05 (spec: land-lot content is its own object, <= 30 m). Sea and Rainbow Bridge come from the program.
Sources and estimated (暫估) sizes: DIMENSIONS.md.
"""
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import marine_site as S  # noqa: E402
import z27_kit as K  # noqa: E402
import z27_geom as G  # noqa: E402
from z27_geom import box, cyl, tube, vadd, vmul  # noqa: E402

G.set_grid(0.0, (0.0, 0.0))
T = K.T
LOT = 'LOT27_Q05'
ZP = S.PLAZA_Z + S.PED_H                      # statue foot level (pedestal top)
FW = (math.cos(S.FACE), math.sin(S.FACE))     # statue forward (plan)
RT = (FW[1], -FW[0])                          # statue right hand side (plan)
SLAB = .55                                    # deck structure depth


def L(a, b, z):
    """Statue frame: a to the statue's right, b forward, z above the pedestal top."""
    return (S.STATUE_C[0] + a * RT[0] + b * FW[0], S.STATUE_C[1] + a * RT[1] + b * FW[1], ZP + z)


def ring(c, r, n, a0=0.0, a1=2 * math.pi, closed=True):
    m = n if closed else n + 1
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * k / n), c[1] + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(m)]


def annulus(acc, c, r0, r1, z, n, a0=0.0, a1=2 * math.pi, down=False, z1=None):
    z1 = z if z1 is None else z1
    for k in range(n):
        t0, t1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
        q = [(c[0] + r0 * math.cos(t0), c[1] + r0 * math.sin(t0), z), (c[0] + r1 * math.cos(t0), c[1] + r1 * math.sin(t0), z1),
             (c[0] + r1 * math.cos(t1), c[1] + r1 * math.sin(t1), z1), (c[0] + r0 * math.cos(t1), c[1] + r0 * math.sin(t1), z)]
        acc.quad(*(q[::-1] if down else q))


def wall_arc(acc, c, r, z0, z1, n, a0=0.0, a1=2 * math.pi, inward=False):
    for k in range(n):
        t0, t1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
        q = [(c[0] + r * math.cos(t0), c[1] + r * math.sin(t0), z0), (c[0] + r * math.cos(t1), c[1] + r * math.sin(t1), z0),
             (c[0] + r * math.cos(t1), c[1] + r * math.sin(t1), z1), (c[0] + r * math.cos(t0), c[1] + r * math.sin(t0), z1)]
        acc.quad(*(q[::-1] if inward else q))


def disc(acc, c, r, z, n):
    acc.face([(x, y, z) for x, y in ring(c, r, n)])


# ============================================================ statue (bronze-patina figure, 11 m heel to torch tip)

ROBE = [  # z above pedestal top, half-width across (rx), half-depth (ry), forward shift
    (0.0, 1.50, 1.30, .00), (.6, 1.46, 1.25, .02), (2.4, 1.28, 1.06, .05), (4.3, 1.08, .92, .05),
    (5.6, 1.12, .86, .04), (6.25, 1.24, .74, .00), (6.62, .44, .44, .02),
]
HEAD = [(6.62, .40, .44, .04), (7.0, .45, .52, .08), (7.5, .50, .55, .06), (7.95, .44, .48, .02), (8.12, .16, .18, .0)]


def loft(acc_a, acc_b, prof, n=16, cap_top=True):
    rings_ = [[L(rx * math.cos(2 * math.pi * k / n), dy + ry * math.sin(2 * math.pi * k / n), z) for k in range(n)]
              for z, rx, ry, dy in prof]
    for i in range(len(rings_) - 1):
        for k in range(n):
            m = (k + 1) % n
            (acc_b if k % 4 == 0 else acc_a).quad(rings_[i][k], rings_[i][m], rings_[i + 1][m], rings_[i + 1][k])
    if cap_top:
        acc_a.face(rings_[-1])


def statue(b):
    grp = LOT + '/statue'
    pat, pat_d, pat_e, gilt = b.a(grp, 'patina'), b.a(grp, 'patina_dark'), b.a(grp, 'patina_edge'), b.a(grp, 'gilt')
    loft(pat, pat_d, ROBE, cap_top=False)        # robe: four deep folds (shadow facets) between lit drapery
    loft(pat_e, pat_e, HEAD)
    # crown: band and seven rays fanned around the front, tilted up
    zc = 7.78
    for k in range(16):
        t0, t1 = 2 * math.pi * k / 16, 2 * math.pi * (k + 1) / 16
        p = [L(.56 * math.cos(t), .06 + .58 * math.sin(t), zc) for t in (t0, t1)]
        q = [L(.56 * math.cos(t), .06 + .58 * math.sin(t), zc + .22) for t in (t0, t1)]
        pat.quad(p[0], p[1], q[1], q[0])
    for k in range(7):
        t = math.pi / 2 + math.radians(-72 + k * 24)
        base = L(.55 * math.cos(t), .06 + .57 * math.sin(t), zc + .12)
        tip = L(1.45 * math.cos(t), .06 + 1.45 * math.sin(t), zc + .12 + .75)
        side = (-math.sin(t) * .09, math.cos(t) * .09)
        s_ = (side[0] * RT[0] + side[1] * FW[0], side[0] * RT[1] + side[1] * FW[1])
        b0 = (base[0] + s_[0], base[1] + s_[1], base[2])
        b1 = (base[0] - s_[0], base[1] - s_[1], base[2])
        top = (base[0], base[1], base[2] + .14)
        pat_e.tri(b0, b1, tip)
        pat_e.tri(b1, top, tip)
        pat_e.tri(top, b0, tip)
    # face: brow shadow and nose read at walkway distance
    box(pat_d, L(0, .55, 7.38), vmul((RT[0], RT[1], 0), .28), vmul((FW[0], FW[1], 0), .03), (0, 0, .05))
    box(pat_e, L(0, .58, 7.22), vmul((RT[0], RT[1], 0), .05), vmul((FW[0], FW[1], 0), .06), (0, 0, .12))
    # raised right arm with the torch
    sh, el, ha = L(1.02, .02, 6.15), L(1.28, .12, 7.85), L(1.16, .10, 9.25)
    tube(pat, [sh, el, ha], .26, n=8)
    hx, hy = ha[0], ha[1]
    cyl(pat_d, (hx, hy), .16, ha[2] - .1, ha[2] + .7, n=10)
    cyl(gilt, (hx, hy), .2, ha[2] + .7, ha[2] + 1.0, n=12, r1=.46, caps=(True, True))
    cyl(gilt, (hx, hy), .46, ha[2] + 1.0, ha[2] + 1.08, n=12, caps=(False, True))
    cyl(gilt, (hx, hy), .36, ha[2] + 1.08, ZP + S.STATUE_H, n=10, r1=.0)
    # left arm holding the tablet (JULY IV MDCCLXXVI) against the side
    sl, el2, hl = L(-1.02, .0, 6.0), L(-1.26, .26, 4.85), L(-.92, .86, 5.3)
    tube(pat, [sl, el2, hl], .23, n=8)
    tc = L(-1.12, .52, 5.55)
    tilt = math.radians(14)
    ax_w = vmul((FW[0], FW[1], 0), .44)                                       # tablet width (forward)
    ax_t = vmul((RT[0], RT[1], 0), .14)                                       # thickness (sideways)
    ax_h = (-math.sin(tilt) * FW[0] * .98, -math.sin(tilt) * FW[1] * .98, math.cos(tilt) * .98)   # height, leaning back
    box(pat_e, tc, ax_t, ax_w, ax_h)
    # feet and hem edge
    box(pat_d, L(.4, 1.25, .12), vmul((RT[0], RT[1], 0), .22), vmul((FW[0], FW[1], 0), .32), (0, 0, .12))


def pedestal(b):
    grp = LOT + '/pedestal'
    steps = [  # half-size, z0, z1, role
        (3.7, S.PLAZA_Z, S.PLAZA_Z + .45, 'granite_warm'), (3.3, S.PLAZA_Z + .45, S.PLAZA_Z + .9, 'granite_warm'),
        (2.75, S.PLAZA_Z + .9, S.PLAZA_Z + 1.5, 'stone_rough'), (2.3, S.PLAZA_Z + 1.5, S.PLAZA_Z + 4.05, 'granite'),
        (2.6, S.PLAZA_Z + 4.05, S.PLAZA_Z + 4.45, 'granite_warm'), (1.95, S.PLAZA_Z + 4.45, ZP, 'granite'),
    ]
    for h, z0, z1, role in steps:
        c = (S.STATUE_C[0], S.STATUE_C[1], (z0 + z1) / 2)
        box(b.a(grp, role), c, vmul((RT[0], RT[1], 0), h), vmul((FW[0], FW[1], 0), h), (0, 0, (z1 - z0) / 2))
    # recessed panels on the shaft (dark reveal 4 cm proud lines) and the name plaque on the front
    for a_sign in (1, -1):
        for axis in (FW, RT):
            n_ = (axis[0] * a_sign, axis[1] * a_sign, 0)
            perp = (-axis[1], axis[0], 0)
            c = (S.STATUE_C[0] + n_[0] * 2.31, S.STATUE_C[1] + n_[1] * 2.31, S.PLAZA_Z + 2.8)
            box(b.a(grp, 'granite_dark'), c, vmul(n_, .02), vmul(perp, 1.6), (0, 0, .03))
            c2 = (c[0], c[1], S.PLAZA_Z + 1.75)
            box(b.a(grp, 'granite_dark'), c2, vmul(n_, .02), vmul(perp, 1.6), (0, 0, .03))
    pc = (S.STATUE_C[0] + FW[0] * 2.33, S.STATUE_C[1] + FW[1] * 2.33, S.PLAZA_Z + 2.25)
    q = [vadd(pc, vadd(vmul((RT[0], RT[1], 0), s * .8), (0, 0, t * .3))) for s, t in ((1, -1), (-1, -1), (-1, 1), (1, 1))]
    b.a(grp, 'mp_sign_plaque').quad(*q, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])


def plaza(b):
    """Statue plaza (granite rings, r 14 m) one low step above the masterplan terrain, kerb, benches, uplights."""
    grp = LOT + '/plaza'
    c = S.STATUE_C
    disc(b.a(grp, 'slabs_warm'), c, 4.2, S.PLAZA_Z, 32)
    annulus(b.a(grp, 'granite'), c, 4.2, 5.2, S.PLAZA_Z, 48)
    annulus(b.a(grp, 'slabs'), c, 5.2, 13.6, S.PLAZA_Z, 64)
    annulus(b.a(grp, 'granite_dark'), c, 13.6, 14.0, S.PLAZA_Z, 64)
    wall_arc(b.a(grp, 'granite_dark'), c, 14.0, S.TERRAIN_Z - .6, S.PLAZA_Z, 64)
    annulus(b.a(grp, 'lawn'), c, 14.0, S.PLAZA_R + 1.6, S.TERRAIN_Z, 64)
    wall_arc(b.a(grp, 'soil'), c, S.PLAZA_R + 1.6, -1.0, S.TERRAIN_Z, 64, inward=True)
    # radial joints (6 cm proud brass lines, spec ground-mark rule) pointing at the statue
    for k in range(16):
        t = 2 * math.pi * k / 16
        a = (c[0] + 5.4 * math.cos(t), c[1] + 5.4 * math.sin(t), S.PLAZA_Z + .03)
        e = (c[0] + 13.4 * math.cos(t), c[1] + 13.4 * math.sin(t), S.PLAZA_Z + .03)
        G.seg_box(b.a(grp, 'alu_champagne'), a, e, .06, .06)
    # curved stone benches on the north (sea) side, facing the statue
    for k in range(4):
        t0 = math.radians(40 + k * 28)
        acc = b.a(grp, 'granite')
        annulus(acc, c, 10.6, 11.2, S.PLAZA_Z + .45, 4, t0, t0 + math.radians(18))
        wall_arc(acc, c, 11.2, S.PLAZA_Z, S.PLAZA_Z + .45, 4, t0, t0 + math.radians(18))
        wall_arc(acc, c, 10.6, S.PLAZA_Z, S.PLAZA_Z + .45, 4, t0, t0 + math.radians(18), inward=True)
    for k in range(4):
        t = math.radians(45 + 90 * k) + S.FACE
        p = (c[0] + 4.7 * math.cos(t), c[1] + 4.7 * math.sin(t))
        cyl(b.a(grp, 'lamp'), p, .18, S.PLAZA_Z, S.PLAZA_Z + .06, n=8)


# ============================================================ ring viewing deck, skywalk, bridge, stair

GAPS = [(0.0, 9.0), (-56.0, 10.0), (S.STAIR_A, 6.0)]     # ring bearings (deg) where the outer railing opens


def gap_runs(n=96):
    ok = []
    for k in range(n + 1):
        a = -180.0 + 360.0 * k / n
        ok.append(all(abs((a - g + 180) % 360 - 180) > w for g, w in GAPS))
    runs, cur = [], []
    for k in range(n + 1):
        a = -180.0 + 360.0 * k / n
        if ok[k]:
            cur.append(a)
        elif cur:
            runs.append(cur)
            cur = []
    if cur:
        runs.append(cur)
    if len(runs) > 1 and runs[0][0] == -180.0 and runs[-1][-1] == 180.0:
        runs[0] = runs[-1][:-1] + runs[0]
        runs.pop()
    return runs


def deck_ring(b):
    grp = 'deck'
    c, r0, r1, z = S.RING_C, S.RING_R0, S.RING_R1, S.DECK
    annulus(b.a(grp, 'boards'), c, r0, r1, z, 96)
    annulus(b.a(grp, 'concrete'), c, r0, r1, z - SLAB, 96, down=True)
    wall_arc(b.a(grp, 'panel_white'), c, r1, z - SLAB, z + .02, 96)
    wall_arc(b.a(grp, 'panel_white'), c, r0, z - SLAB, z + .02, 96, inward=True)
    for run in gap_runs():
        pts = [(c[0] + (r1 - .15) * math.cos(math.radians(a)), c[1] + (r1 - .15) * math.sin(math.radians(a))) for a in run]
        K.railing(b.a(grp, 'stainless'), b.a(grp, 'stainless'), b.a(grp, 'glass'), pts, z, spacing=2.4)
    pts = ring(c, r0 + .15, 64) + ring(c, r0 + .15, 64)[:1]
    K.railing(b.a(grp, 'stainless'), b.a(grp, 'stainless'), b.a(grp, 'glass'), pts, z, spacing=2.4)
    for k in range(12):
        t = 2 * math.pi * (k + .5) / 12
        for r in (r0 + 1.2, r1 - 1.2):
            cyl(b.a(grp, 'concrete_light'), (c[0] + r * math.cos(t), c[1] + r * math.sin(t)), .38, S.TERRAIN_Z - .3, z - SLAB, n=12)
    # ground under the ring: lawn court inside, gravel ring under the deck (replaces the masterplan terrain there)
    disc(b.a(grp, 'lawn'), c, r0 - .5, S.TERRAIN_Z, 48)
    annulus(b.a(grp, 'concrete_dark'), c, r0 - .5, r1 + 1.5, S.TERRAIN_Z, 64)
    wall_arc(b.a(grp, 'soil'), c, r1 + 1.5, -1.0, S.TERRAIN_Z, 64, inward=True)
    # deck lights: low bollard lights on the inner rail line (lamps as Empties go on the outer side)
    for k in range(24):
        t = 2 * math.pi * k / 24
        p = (c[0] + (r0 + .5) * math.cos(t), c[1] + (r0 + .5) * math.sin(t))
        box(b.a(grp, 'lamp'), (p[0], p[1], z + .02), (.15, 0, 0), (0, .15, 0), (0, 0, .02))


def walkway(b, grp, pts, w, z, rails=(True, True), piers=8.0):
    """Elevated walkway along a plan polyline: boards on a concrete slab, white fascia, glass rails, round piers."""
    G.strip(b.a(grp, 'boards'), pts, w, z)
    G.strip(b.a(grp, 'concrete'), pts, w, z - SLAB, down=True)
    lefts, rights = G.strip_edges(pts, w, z)
    for side, flip in ((lefts, True), (rights, False)):
        for p, q in zip(side[:-1], side[1:]):
            quad = [(p[0], p[1], z - SLAB), (q[0], q[1], z - SLAB), (q[0], q[1], z + .02), (p[0], p[1], z + .02)]
            b.a(grp, 'panel_white').quad(*(quad[::-1] if flip else quad))
    for side, on in ((lefts, rails[0]), (rights, rails[1])):
        if on:
            inset = [(p[0] + (c[0] - p[0]) * .15 / (w / 2), p[1] + (c[1] - p[1]) * .15 / (w / 2)) for p, c in zip(side, pts)]
            K.railing(b.a(grp, 'stainless'), b.a(grp, 'stainless'), b.a(grp, 'glass'), inset, z, spacing=2.4)
    tot, acc_d = 0.0, piers / 2
    for p, q in zip(pts[:-1], pts[1:]):
        L_ = math.hypot(q[0] - p[0], q[1] - p[1])
        while acc_d < tot + L_:
            f = (acc_d - tot) / L_
            cyl(b.a(grp, 'concrete_light'), (p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f), .35, S.TERRAIN_Z - .3, z - SLAB, n=12)
            acc_d += piers
        tot += L_


def ring_edge(bearing, r=None):
    r = S.RING_R1 - .3 if r is None else r
    return (S.RING_C[0] + r * math.cos(math.radians(bearing)), S.RING_C[1] + r * math.sin(math.radians(bearing)))


def skywalk(b):
    grp = 'skywalk'
    pts = [ring_edge(0.0)] + S.SKYWALK[1:] + [(S.LOOKOUT_C[0] - 2.8, S.LOOKOUT_C[1] - 2.2)]
    walkway(b, grp, pts, 4.0, S.DECK)
    # statue lookout: round platform with a full railing except where the skywalk and the east stair arrive
    c, r = S.LOOKOUT_C, S.LOOKOUT_R
    disc(b.a(grp, 'boards'), c, r, S.DECK, 32)
    disc(b.a(grp, 'concrete'), c, r, S.DECK - SLAB, 32)
    wall_arc(b.a(grp, 'panel_white'), c, r, S.DECK - SLAB, S.DECK + .02, 32)
    arc = [math.radians(a) for a in range(-12, 196, 8)]
    K.railing(b.a(grp, 'stainless'), b.a(grp, 'stainless'), b.a(grp, 'glass'),
              [(c[0] + (r - .15) * math.cos(t), c[1] + (r - .15) * math.sin(t)) for t in arc], S.DECK, spacing=2.0)
    cyl(b.a(grp, 'concrete_light'), c, .6, S.TERRAIN_Z - .3, S.DECK - SLAB, n=16)
    # stair east from the lookout down to the park path (49 risers, 3 m wide, solid cheeks)
    n = 49
    top = (c[0] + r - .2, c[1] - .2)
    bot = (top[0] + n * .3, top[1])
    K.stair(b.a(grp, 'granite'), b.a(grp, 'concrete'), bot, top, 3.0, S.TERRAIN_Z, S.DECK, n, nosing_acc=b.a(grp, 'nosing'))
    for off in (-1.38, 1.38):
        tube(b.a(grp, 'stainless'), [(bot[0], bot[1] + off, S.TERRAIN_Z + .9), (top[0], top[1] + off, S.DECK + .9)], .03, n=6)
    G.prism(b.a(grp, 'slabs'), G.ccw([(bot[0], bot[1] - 2.0), (bot[0] + 3.0, bot[1] - 2.0), (bot[0] + 3.0, bot[1] + 2.0), (bot[0], bot[1] + 2.0)]),
            S.TERRAIN_Z - .4, S.TERRAIN_Z + .02, top=True, sides=True)


def bridge_south(b):
    """West Promenade bridge (OSM 682445873) from the ring toward the Aqua City deck; ends at its south abutment."""
    grp = 'bridge'
    a = ring_edge(-56.0)
    pts = [a, S.BRIDGE_S[0]]
    walkway(b, grp, pts, 5.0, S.DECK)
    e = S.BRIDGE_S[0]
    G.prism(b.a(grp, 'concrete_light'), G.ccw([(e[0] - 3.0, e[1] - 2.2), (e[0] + 3.0, e[1] - 2.2), (e[0] + 3.0, e[1] + 2.2), (e[0] - 3.0, e[1] + 2.2)]),
            S.TERRAIN_Z - .3, S.DECK - SLAB, top=True, sides=True)


def stair_down(b):
    """Stair from the ring deck down to the lower west coastal walk: 38 risers, landing, 12 risers (OSM 606111742 / 606111744)."""
    grp = 'stair'
    t = math.radians(S.STAIR_A)
    d = (math.cos(t), math.sin(t))
    r_top = S.RING_R1 - .3
    p = lambda r: (S.RING_C[0] + r * d[0], S.RING_C[1] + r * d[1])  # noqa: E731
    r1 = r_top + 38 * .3
    r2 = r1 + 3.0
    r3 = r2 + 12 * .3
    tr, sd, ns = b.a(grp, 'granite'), b.a(grp, 'concrete'), b.a(grp, 'nosing')
    K.stair(tr, sd, p(r1), p(r_top), 3.2, S.LAND_Z, S.DECK, 38, nosing_acc=ns)
    K.stair(tr, sd, p(r3), p(r2), 3.2, S.PROM_Z, S.LAND_Z, 12, nosing_acc=ns)
    n = (-d[1] * 1.6, d[0] * 1.6)
    pa, pb = p(r1), p(r2)
    land = [(pa[0] - n[0], pa[1] - n[1]), (pb[0] - n[0], pb[1] - n[1]), (pb[0] + n[0], pb[1] + n[1]), (pa[0] + n[0], pa[1] + n[1])]
    G.prism(b.a(grp, 'slabs'), G.ccw(land), S.TERRAIN_Z - .3, S.LAND_Z, top=True, sides=True)
    for s_ in (-1.55, 1.55):
        pts = [(p(r_top)[0] + n[0] * s_ / 1.6, p(r_top)[1] + n[1] * s_ / 1.6, S.DECK + .9),
               (pa[0] + n[0] * s_ / 1.6, pa[1] + n[1] * s_ / 1.6, S.LAND_Z + .9),
               (pb[0] + n[0] * s_ / 1.6, pb[1] + n[1] * s_ / 1.6, S.LAND_Z + .9),
               (p(r3)[0] + n[0] * s_ / 1.6, p(r3)[1] + n[1] * s_ / 1.6, S.PROM_Z + .9)]
        tube(b.a(grp, 'stainless'), pts, .03, n=6)
    # foot pad joining the lower coastal walk (masterplan WATERFRONT_PROMENADE level)
    pc = p(r3 + 1.5)
    G.prism(b.a(grp, 'slabs'), G.ccw([(pc[0] - 2.5, pc[1] - 2.5), (pc[0] + 2.5, pc[1] - 2.5), (pc[0] + 2.5, pc[1] + 2.5), (pc[0] - 2.5, pc[1] + 2.5)]),
            S.PROM_Z - .4, S.PROM_Z + .02, top=True, sides=True)
    # path from the foot pad to the lower west coastal walk (masterplan WATERFRONT_PROMENADE, 6 cm proud of terrain)
    G.strip(b.a(grp, 'slabs'), [pc, (pc[0] - 6.0, pc[1] + 5.0), (-299.0, 96.0)], 3.0, S.PROM_Z + .02)
    return p(r_top), pc


def signs(b):
    """Park name panel at the lookout's east rail (beside the stair head), facing the lookout: clear of the statue view."""
    grp = 'signs'
    c = S.LOOKOUT_C
    x = c[0] + S.LOOKOUT_R - .35
    y0, y1 = c[1] + .9, c[1] + 2.9
    G.prism(b.a(grp, 'charcoal'), G.ccw([(x, y0), (x + .1, y0), (x + .1, y1), (x, y1)]), S.DECK, S.DECK + 1.0, top=True, sides=True)
    q = [(x - .02, y1, S.DECK + .35), (x - .02, y0, S.DECK + .35), (x - .02, y0, S.DECK + .95), (x - .02, y1, S.DECK + .95)]
    b.a(grp, 'mp_sign_deck').quad(*q, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])


TREES = [(-232.0, 128.0), (-236.0, 116.0), (-200.0, 118.0), (-204.0, 104.0), (-236.0, 133.0), (-255.3, 95.0),
         (-250.0, 99.0), (-260.0, 91.0), (-238.0, 76.0), (-270.0, 112.0)]


def planting_lights(b, stair_top, stair_foot):
    for k, (x, y) in enumerate(TREES):
        z = S.TERRAIN_Z
        b.empty('TREE27_round', x, y, z, yaw=(k * 1.3) % 6.28, scale=1.0, proxy='tree', height_m=6.0)
    heads = []
    lamps = [ring_edge(a, S.RING_R1 - .25) for a in (40, 100, 160, 260, 320)]
    lamps += [(S.SKYWALK[2][0], S.SKYWALK[2][1] - 1.85), (S.LOOKOUT_C[0] + 2.6, S.LOOKOUT_C[1] + 2.6)]
    for x, y in lamps:
        b.empty('LAMP27_pedestrian', x, y, S.DECK, proxy='lamp', height_m=4.0)
        heads.append((x, y, S.DECK + 4.0))
    for t in (20, 160, 250):
        x, y = S.STATUE_C[0] + 12.8 * math.cos(math.radians(t)), S.STATUE_C[1] + 12.8 * math.sin(math.radians(t))
        b.empty('LAMP27_pedestrian', x, y, S.PLAZA_Z, proxy='lamp', height_m=4.0)
        heads.append((x, y, S.PLAZA_Z + 4.0))
    return heads


def main():
    scn, site, prev, root = K.new_scene(S.TAG, S.NAME_PREFIX, {
        'anchor_world': list(S.ANCHOR), 'anchor': S.ANCHOR_DESC, 'zone': 'A (odaiba2027_core)', 'lot': 'Q05 (statue inside)',
        'site': 'Odaiba Marine Park, Statue of Liberty (お台場海浜公園・自由の女神像)'})
    import tempfile
    tex_dir = tempfile.mkdtemp(prefix='mp27_tex_')
    font, font_path = T.load_font()
    M = K.shared_materials(tex_dir, slabs=True, boards=True, asphalt=False)
    C = T.SignCanvas
    plaque = C('mp_sign_plaque', 1.6, .6, 300, (.20, .16, .10))
    plaque.text(.8, .33, '自由の女神像', .16, (.95, .85, .55), align='CENTER')
    plaque.text(.8, .12, 'STATUE OF LIBERTY', .09, (.95, .85, .55), align='CENTER')
    deck = C('mp_sign_deck', 2.0, .6, 240, (.004, .004, .005))
    deck.text(1.0, .34, 'お台場海浜公園', .16, (1, 1, 1), align='CENTER')
    deck.text(1.0, .12, 'ODAIBA MARINE PARK', .09, (1, 1, 1), align='CENTER')
    K.add_signs(M, tex_dir, 'mp27_signs_WIN', {'mp_sign_plaque': plaque, 'mp_sign_deck': deck}, font)
    b = K.B(M)
    statue(b)
    pedestal(b)
    plaza(b)
    deck_ring(b)
    skywalk(b)
    bridge_south(b)
    stair_top, stair_foot = stair_down(b)
    signs(b)
    heads = planting_lights(b, stair_top, stair_foot)
    lights = [('POINT', (h[0], h[1], h[2] - .3), 80, .2, (1, .85, .65)) for h in heads]
    sc = S.STATUE_C
    for k in range(4):     # statue floodlights from the plaza
        t = S.FACE + math.radians(-35 + k * 23)
        lights.append(('POINT', (sc[0] + 6 * math.cos(t), sc[1] + 6 * math.sin(t), S.PLAZA_Z + 4.0), 2500, .3, (1, .93, .8)))
    look = (sc[0], sc[1], ZP + 7.0)
    lk = S.LOOKOUT_C
    cams = [('CAM_MP_AERIAL', (-330.0, -10.0, 150.0), (-236.0, 104.0, 2.0), {'lens': 35.0}),
            ('CAM_MP_EYE', (lk[0] + 1.0, lk[1] - 2.6, S.DECK + 1.6), (sc[0], sc[1], ZP + 4.6), {'lens': 26.0}),
            ('CAM_MP_DECK', ring_edge(225, S.RING_R1 - 2.2) + (S.DECK + 1.6,), (sc[0], sc[1], ZP + 5.0), {'lens': 24.0}),
            ('CAM_MP_SHORE', (stair_foot[0] - 6.0, stair_foot[1] - 9.0, S.PROM_Z + 1.6), (S.RING_C[0], S.RING_C[1], S.DECK), {'lens': 22.0})]
    K.finish_scene(site, prev, root, b, M, S.TAG, {'tree': ('tree', 6.0, 2.4), 'lamp': ('lamp', 4.0, 0.0)},
                   os.path.join(HERE, S.BLEND), os.path.join(HERE, S.GLB), lights, cams)
    print('MP27 anchor', S.ANCHOR, 'font', font_path)


if __name__ == '__main__':
    main()
