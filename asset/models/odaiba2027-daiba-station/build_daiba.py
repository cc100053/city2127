"""Odaiba 2027: Yurikamome Daiba station (ゆりかもめ 台場駅, U-07): guideway girders and piers through the station,
island platform with platform screen doors, lens roof, deck-level concourse with ticket gates, stairs and lifts,
the bridge to the pedestrian deck, a stretch of that deck walkway with its street stair, and the west link to
the masterplan's PUBLIC_LINK_BRIDGES.

Rebuild (Blender 5.2, from the repository root):
    Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-daiba-station/build_daiba.py

Writes odaiba2027_daiba_station.blend and odaiba2027_core_daiba_station.glb beside this script (world coordinates,
identity transforms). It replaces the masterplan's station box and the guideway / piers / guardrails between grid
u -34 and +34 (daiba_site.CUTS; the exact faces: masterplan_overlap.json). Prints the train-clearance check: no
vertex or face centre outside the guideway group may enter either track's envelope over the whole station length.
Sources and estimated (暫估) sizes: DIMENSIONS.md.
"""
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import daiba_site as S  # noqa: E402
import z27_kit as K  # noqa: E402
import z27_geom as G  # noqa: E402
from z27_geom import P, box, cyl, gbox, tube  # noqa: E402

G.set_grid(S.GRID_DEG, S.GRID_ORIGIN)
T = K.T
U0, U1 = -34.0, 34.0                      # guideway section this model replaces
STAIRS = [(6.7, 20.8), (-0.6, -14.7)]     # (top u at the platform, bottom u at the concourse), v 0, OSM 1557633579 / 1557633584
STAIR_W = 2.4
LIFT_U = -20.0                            # platform lift (concourse <-> platform), 暫估 position
OPEN = [(min(a, b) - .3, max(a, b) + .3, STAIR_W / 2 + .25) for a, b in STAIRS] + [(LIFT_U - 1.25, LIFT_U + 1.25, 1.25)]
ROOF_COLS = [-29.7, -17.0, 3.0, 24.5, 29.3]   # OSM column posts on the axis, shifted off the stair openings where they clash
Z_CEIL = 11.2                             # concourse ceiling
Z_CC_BOT = S.Z_CC - .7


def gp(acc, poly_uv, z0, z1, **kw):
    G.gprism(acc, G.ccw(poly_uv), z0, z1, **kw)


def rect(u0, u1, v0, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def segments(u0, u1, holes):
    """Pieces of [u0, u1] outside the u spans in holes [(a, b), ...]."""
    cuts = sorted((a, b) for a, b in holes if b > u0 and a < u1)
    out, cur = [], u0
    for a, b in cuts:
        if a > cur:
            out.append((cur, a))
        cur = max(cur, b)
    if cur < u1:
        out.append((cur, u1))
    return out


def faces_from(acc, faces, down=False):
    for f in faces:
        acc.face(f[::-1] if down else f)


# ============================================================ guideway, piers, cap beams

def guideway(b):
    # bridge pass (2026-12-12): the kit's Yurikamome roles, so the girders through the station match the masterplan
    # viaduct either side (pale blue-grey painted girder and guide walls as one band, grey-beige running surface)
    grp = 'guideway'
    for V in S.TRACKS:
        L = U1 - U0
        gbox(b.a(grp, 'yk_girder'), 0.0, V, (S.Z_RAIL + S.Z_GIRDER_BOT) / 2, L, 3.6, S.Z_RAIL - S.Z_GIRDER_BOT, faces={'+y', '-y', '-z'})
        gp(b.a(grp, 'yk_deck'), rect(U0, U1, V - 1.5, V + 1.5), S.Z_RAIL, S.Z_RAIL, top=True, sides=False)
        for side in (-1, 1):
            vw = V + side * 1.65
            gbox(b.a(grp, 'yk_girder'), 0.0, vw, S.Z_RAIL + .35, L, .3, .7, faces={'+y', '-y', '+z'})
            gbox(b.a(grp, 'alu_dark'), 0.0, V + side * 1.47, S.Z_RAIL + .45, L, .06, .22, faces={'+y', '-y', '+z', '-z'})
            gp(b.a(grp, 'yk_deck'), rect(U0, U1, min(V + side * 1.5, V + side * 1.8), max(V + side * 1.5, V + side * 1.8)),
               S.Z_RAIL, S.Z_RAIL, top=True, sides=False)
        # power rail (third-rail-like conductor on the outer guide wall) and drainage slots
        out = 1 if V > 0 else -1
        gbox(b.a(grp, 'steel_blue'), 0.0, V + out * 1.46, S.Z_RAIL + .2, L, .05, .1, faces={'+y', '-y', '+z', '-z'})


def piers(b):
    grp = 'piers'
    for u in S.PIERS:
        gp(b.a(grp, 'yk_pier'), rect(u - .9, u + .9, -1.6, 1.6), S.G0 - .5, 11.4, top=False, sides=True)
        # cap beam (crosshead) under both girders, haunched ends
        gbox(b.a(grp, 'yk_pier'), u, 0.0, 12.0, 2.0, 11.2, 1.2)
        for side in (-1, 1):
            gp(b.a(grp, 'yk_pier'), [(u - 1.0, side * 5.6), (u + 1.0, side * 5.6), (u + 1.0, side * 7.4), (u - 1.0, side * 7.4)][::side],
               11.9, 12.6, top=True, sides=True)
        # bearings under each girder and a dark plinth ring at the street
        for V in S.TRACKS:
            gbox(b.a(grp, 'rubber'), u, V, 12.62 - .01, 1.2, 1.4, .04)
        gp(b.a(grp, 'granite_dark'), rect(u - 1.05, u + 1.05, -1.75, 1.75), S.G0 - .5, S.G0 + .5, top=True, sides=True)


# ============================================================ platform, PSD, roof

def platform(b):
    grp = 'platform'
    holes_u = [(a, c) for a, c, _ in OPEN]
    for a, c in segments(-30.5, 30.5, holes_u):
        gp(b.a(grp, 'concrete'), rect(a, c, -2.9, 2.9), S.Z_GIRDER_BOT, 14.4, top=False, sides=True)
    holes = [rect(a, c, -w, w) for a, c, w in OPEN]
    outer = rect(S.PL_U[0], S.PL_U[1], -S.PL_V, S.PL_V)
    faces_from(b.a(grp, 'slabs'), G.boolean_top('db_platform', outer, holes, S.Z_PL, bpy.context.scene.collection))
    faces_from(b.a(grp, 'concrete'), G.boolean_top('db_platform_b', outer, holes, 14.4, bpy.context.scene.collection), down=True)
    gp(b.a(grp, 'granite'), outer, 14.4, S.Z_PL, top=False, sides=True)
    # edge strip (white nosing) and JIS tactile line 0.8 m in from each edge, broken at the openings
    for sgn in (-1, 1):
        gp(b.a(grp, 'nosing'), rect(S.PL_U[0], S.PL_U[1], sgn * (S.PL_V - .18), sgn * S.PL_V), S.Z_PL, S.Z_PL + .006, top=True, sides=False)
        v = sgn * (S.PL_V - .9)
        for a, c in segments(S.PL_U[0] + .5, S.PL_U[1] - .5, []):
            tactile(b, grp, a, c, v)
    # inner edges of the openings: glass balustrades and handrails
    for a, c, w in OPEN:
        for sgn in (-1, 1):
            K.railing(b.a(grp, 'stainless'), b.a(grp, 'stainless'), b.a(grp, 'glass'),
                      [P(a, sgn * w)[:2], P(c, sgn * w)[:2]], S.Z_PL, spacing=1.8)
    # stair heads open toward the platform centre: close the far ends
    for (top, bot), (a, c, w) in zip(STAIRS, OPEN):
        far = c if bot > top else a
        K.railing(b.a(grp, 'stainless'), b.a(grp, 'stainless'), b.a(grp, 'glass'), [P(far, -w)[:2], P(far, w)[:2]], S.Z_PL, spacing=1.2)
    # benches and the platform lift shaft
    # round 16 (support_r16.py): the u -6 bench stood over the -0.6 / -14.7 stair opening: dropped (u -0.3 .. 6.4 is
    # the landing between both stair heads, a bench there blocks them (stairs_r16.py); no other free 2.4 m clear of
    # the openings, the roof columns and the platform ends)
    for u in (-24.0, 23.0):
        assert not any(a - .1 < u + 1.2 and u - 1.2 < c + .1 for a, c, _ in OPEN), f'bench at u {u} over an opening'
        gbox(b.a(grp, 'alu_frame'), u, 0.0, S.Z_PL + .23, 2.4, .5, .46)
    lift(b, grp, LIFT_U, 0.0, S.Z_CC, S.Z_PL + 3.2)


def tactile(b, grp, u0, u1, v):
    acc = b.a(grp, 'tactile')
    L = u1 - u0
    c = [P(u0, v - .15), P(u1, v - .15), P(u1, v + .15), P(u0, v + .15)]
    top = [(x, y, S.Z_PL + .06) for x, y, _ in c]
    acc.quad(*top, uvs=[(0, 0), (L / .3, 0), (L / .3, .5), (0, .5)])
    for i in range(4):
        j = (i + 1) % 4
        acc.quad((c[i][0], c[i][1], S.Z_PL), (c[j][0], c[j][1], S.Z_PL), top[j], top[i], uvs=[(.02, .02)] * 4)


def lift(b, grp, u, v, z0, z1):
    gp(b.a(grp, 'glass_tint'), rect(u - 1.0, u + 1.0, v - 1.0, v + 1.0), z0, z1, top=False, sides=True)
    gp(b.a(grp, 'alu_dark'), rect(u - 1.05, u + 1.05, v - 1.05, v + 1.05), z1, z1 + .35, top=True, sides=True)
    for du in (-1.0, 1.0):
        for dv in (-1.0, 1.0):
            gbox(b.a(grp, 'alu_dark'), u + du, v + dv, (z0 + z1) / 2, .1, .1, z1 - z0)
    # round 16: the car parked at the lower stop (R1-R15: a bare 0.1 m floor plate hung mid-shaft, support_r16: 浮空),
    # on the shaft's pit slab (the street lift's shaft stood on nothing where the paving falls away from G0)
    gp(b.a(grp, 'alu_dark'), rect(u - 1.05, u + 1.05, v - 1.05, v + 1.05), z0 - .4, z0, top=True, sides=True)
    gbox(b.a(grp, 'interior_dark'), u, v, z0 + 1.2, 1.5, 1.5, 2.4)


def psd(b):
    """Platform screen doors on both edges: 6 cars x 2 doors (9 m car pitch), 1.7 m units with door headers."""
    grp = 'psd'
    z0, h = S.Z_PL, 1.7
    doors = []
    for k in range(6):
        cu = S.PL_U[0] + 4.5 + 1.0 + k * 9.0
        doors += [cu - 2.25, cu + 2.25]
    for sgn in (-1, 1):
        v = sgn * (S.PL_V - .12)
        edges = [S.PL_U[0] + .4]
        for d in doors:
            edges += [d - .65, d + .65]
        edges.append(S.PL_U[1] - .4)
        # fixed panels between the door openings: white base, glass upper, aluminium posts
        for a, c in zip(edges[0::2], edges[1::2]):
            gbox(b.a(grp, 'panel_white'), (a + c) / 2, v, z0 + .55, c - a, .12, 1.1)
            gbox(b.a(grp, 'glass'), (a + c) / 2, v, z0 + 1.4, c - a, .03, .6)
            for u in (a, c):
                gbox(b.a(grp, 'alu_frame'), u, v, z0 + h / 2, .14, .16, h)
        # door leaves (closed, glass in a frame) and the lit door header with the car / door number band
        for d in doors:
            gbox(b.a(grp, 'glass_tint'), d, v, z0 + .85, 1.26, .03, 1.5)
            gbox(b.a(grp, 'alu_frame'), d, v, z0 + .05, 1.3, .06, .1)
            gbox(b.a(grp, 'alu_frame'), d, v, z0 + h - .05, 1.3, .14, .1)
            gbox(b.a(grp, 'post_guard'), d, v, z0 + h + .06, 1.3, .1, .08)
        tube(b.a(grp, 'alu_frame'), [P(edges[0], v, z0 + h), P(edges[-1], v, z0 + h)], .04, n=6)


def roof_half(u):
    """Lens plan (OSM building 192618331): half width 8.6 m at the centre, pointed at u +-30.5."""
    return max(0.0, 8.6 * (1.0 - (u / 30.5) ** 2))


def roof(b):
    grp = 'roof'
    us = [-30.5 + 61.0 * k / 40 for k in range(41)]
    vs = [-1.0 + 2.0 * k / 8 for k in range(9)]
    z_under = 19.0

    def top(u, f):
        return P(u, f * roof_half(u), z_under + .2 + .3 * (1 - f * f))

    def bot(u, f):
        return P(u, f * roof_half(u), z_under)

    for a, c in zip(us[:-1], us[1:]):
        for f0, f1 in zip(vs[:-1], vs[1:]):
            q = [top(a, f0), top(c, f0), top(c, f1), top(a, f1)]
            if roof_half(a) < 1e-6:
                b.a(grp, 'alu_shell').tri(q[0], q[1], q[2])
            elif roof_half(c) < 1e-6:
                b.a(grp, 'alu_shell').tri(q[0], q[1], q[3])
            else:
                b.a(grp, 'alu_shell').quad(*q)
            qb = [bot(a, f0), bot(a, f1), bot(c, f1), bot(c, f0)]
            b.a(grp, 'soffit').quad(*qb)
        for f in (-1.0, 1.0):
            q = [bot(a, f), bot(c, f), top(c, f), top(a, f)]
            b.a(grp, 'alu_seam').quad(*(q if f < 0 else q[::-1]))
    # seams across the roof every 3 m and the ridge beam / columns on the axis
    for u in us[2:-2:2]:
        h = roof_half(u)
        gbox(b.a(grp, 'alu_seam'), u, 0.0, z_under + .5, .06, 2 * h * .98, .04)
    gbox(b.a(grp, 'charcoal'), 0.0, 0.0, z_under - .35, 60.0, .5, .7)
    for u in ROOF_COLS:
        z_base = S.Z_PL if S.PL_U[0] <= u <= S.PL_U[1] else 14.4
        cyl(b.a(grp, 'charcoal'), P(u, 0)[:2], .28, z_base, z_under - .7, n=12)
        for sgn in (-1, 1):   # tree branches to the roof edge beams
            G.seg_box(b.a(grp, 'charcoal'), P(u, 0, z_under - 1.6), P(u, sgn * min(5.5, roof_half(u) * .7), z_under - .1), .2, .2)
    # LED strips under the roof over the platform, edge beams over the tracks
    for sgn in (-1, 1):
        gbox(b.a(grp, 'led_cool'), 0.0, sgn * 1.6, z_under - .02, 52.0, .25, .03)
        for V in S.TRACKS:
            pass
    # station name boards hung under the ridge beam (both faces)
    for u in (-12.0, 12.0):
        for sgn in (-1, 1):
            q = [P(u + 1.6 * sgn, sgn * .04, 17.6), P(u - 1.6 * sgn, sgn * .04, 17.6), P(u - 1.6 * sgn, sgn * .04, 18.3), P(u + 1.6 * sgn, sgn * .04, 18.3)]
            b.a(grp, 'db_sign_name').quad(*q, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        gbox(b.a(grp, 'charcoal'), u, 0.0, 17.95, 3.3, .05, .8)
        for du in (-1.4, 1.4):
            gbox(b.a(grp, 'alu_dark'), u + du, 0.0, 18.3, .04, .04, .6)


def stairs(b):
    grp = 'stairs'
    for top, bot in STAIRS:
        # round 16: no pier cap beam (u +-1.0, 11.4 - 12.6) inside a flight's headroom (2.1 m over the nosing line) or
        # its 0.5 m deep structure
        for u in S.PIERS:
            if min(top, bot) - 1.0 < u < max(top, bot) + 1.0:
                for uu in (u - 1.0, u + 1.0):
                    f = min(1.0, max(0.0, (uu - bot) / (top - bot)))
                    z = S.Z_CC + f * (S.Z_PL - S.Z_CC)
                    assert z - .5 > 12.6 or z + 2.1 < 11.4, f'pier u {u} cap beam inside the stair {top} -> {bot} at z {z:.2f}'
        n = 47
        K.stair(b.a(grp, 'granite'), b.a(grp, 'panel_white'), P(bot, 0)[:2], P(top, 0)[:2], STAIR_W, S.Z_CC, S.Z_PL, n,
                nosing_acc=b.a(grp, 'nosing'))
        for sgn in (-1, 1):
            K.stair_handrail(b.a(grp, 'stainless'), P(bot, sgn * (STAIR_W / 2 - .05), S.Z_CC), P(top, sgn * (STAIR_W / 2 - .05), S.Z_PL),
                             rise=(S.Z_PL - S.Z_CC) / n)


# ============================================================ concourse, bridge, deck walkway

def concourse(b):
    grp = 'concourse'
    u0, u1 = S.CC_U
    V, VN = S.CC_V, S.CC_VN
    outer = rect(u0, u1, -V, VN)
    gp(b.a(grp, 'slabs_warm'), outer, S.Z_CC, S.Z_CC, top=True, sides=False)
    faces_from(b.a(grp, 'concrete_light'), [[P(*q, Z_CC_BOT) for q in outer]], down=True)
    gp(b.a(grp, 'panel_white'), outer, Z_CC_BOT, S.Z_CC, top=False, sides=True)
    # underside downlights (street lighting under the station) in a 6 m grid
    for u in range(int(u0) + 3, int(u1), 6):
        for v in (-6.0, 0.0, 4.5):
            gbox(b.a(grp, 'downlight'), u, v, Z_CC_BOT - .02, .5, .5, .03)
    # ceiling with the stair / lift openings, spandrel to the girders
    holes = [rect(a, c, -w, w) for a, c, w in OPEN]
    faces_from(b.a(grp, 'soffit'), G.boolean_top('db_ceiling', outer, holes, Z_CEIL, bpy.context.scene.collection), down=True)
    gp(b.a(grp, 'panel_white'), outer, Z_CEIL, S.Z_GIRDER_BOT, top=False, sides=True)
    gp(b.a(grp, 'concrete'), rect(u0, u1, -V, -6.5), S.Z_GIRDER_BOT, S.Z_GIRDER_BOT, top=True, sides=False)
    for u in range(int(u0) + 2, int(u1) - 1, 4):
        for v in (-6.5, -3.5, 3.5, 5.2):
            if not any(a <= u <= c and abs(v) <= w for a, c, w in OPEN):
                gbox(b.a(grp, 'downlight'), u, v, Z_CEIL - .02, .6, .6, .03)
    # glass walls with mullions on the long sides; end walls (west solid, east entrance)
    for sgn in (-1, 1):
        door_span = (-24.6, -19.7) if sgn > 0 else None
        vw = VN if sgn > 0 else -V
        for a, c in segments(u0, u1, [door_span] if door_span else []):
            gp(b.a(grp, 'glass_tint'), rect(a, c, vw - .02, vw + .02), S.Z_CC, Z_CEIL, top=False, sides=True)
        for u in range(int(u0), int(u1) + 1, 3):
            gbox(b.a(grp, 'alu_frame'), u, vw, (S.Z_CC + Z_CEIL) / 2, .1, .14, Z_CEIL - S.Z_CC)
        gbox(b.a(grp, 'alu_frame'), (u0 + u1) / 2, vw, S.Z_CC + 2.6, u1 - u0, .12, .1)
    gp(b.a(grp, 'panel_white'), rect(u0 - .2, u0, -V, VN), S.Z_CC, Z_CEIL, top=False, sides=True)
    for a, c in segments(-V, VN, [(-3.0, 3.6)]):
        gp(b.a(grp, 'glass_tint'), [(u1 - .02, a), (u1 + .02, a), (u1 + .02, c), (u1 - .02, c)], S.Z_CC, Z_CEIL, top=False, sides=True)
    gbox(b.a(grp, 'alu_frame'), u1, .3, S.Z_CC + 3.0, .2, 6.6, .3)
    for v in (-3.0, 3.6):
        gbox(b.a(grp, 'alu_frame'), u1, v, (S.Z_CC + 3.0) / 2 + S.Z_CC / 2, .2, .2, 3.0)
    # entrance sign over the doors (outside face) and gate sign inside
    sg = [P(u1 + .08, -3.6, Z_CEIL + .15), P(u1 + .08, 4.2, Z_CEIL + .15), P(u1 + .08, 4.2, Z_CEIL + 1.25), P(u1 + .08, -3.6, Z_CEIL + 1.25)]
    b.a(grp, 'db_sign_ext').quad(*sg, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    # ticket gates (7 lanes) at u 25.5, ticket machines on the north wall, station office on the south side
    gu = 25.5
    for k in range(8):
        v = -5.6 + k * 1.3
        gbox(b.a(grp, 'panel_grey'), gu, v, S.Z_CC + .5, 1.6, .22, 1.0)
        gbox(b.a(grp, 'led_cool'), gu - .8, v, S.Z_CC + .9, .04, .14, .12)
    q = [P(gu + .05, -3.6, 10.0), P(gu + .05, 3.6, 10.0), P(gu + .05, 3.6, 10.7), P(gu + .05, -3.6, 10.7)]
    b.a(grp, 'db_sign_gate').quad(*q, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    gbox(b.a(grp, 'charcoal'), gu, 0.0, 10.35, .06, 7.4, .8)
    for k in range(4):
        gbox(b.a(grp, 'interior_dark'), 27.0 + k * 1.0, VN - .6, S.Z_CC + .9, .8, .7, 1.8)
        gbox(b.a(grp, 'led_cool'), 27.0 + k * 1.0, VN - .96, S.Z_CC + 1.3, .5, .02, .4)
    gp(b.a(grp, 'interior_warm'), rect(19.0, 24.5, -V + .3, -6.2), S.Z_CC, S.Z_CC + 3.0, top=True, sides=True)
    gp(b.a(grp, 'glass_dark'), rect(19.0, 24.5, -6.24, -6.18), S.Z_CC + 1.0, S.Z_CC + 2.6, top=False, sides=True)
    # concourse floor tactile route from the entrance to the gates
    for a, c in ((gu + .9, u1 - .3),):
        L = c - a
        cc = [P(a, .15), P(c, .15), P(c, .45), P(a, .45)]
        top = [(x, y, S.Z_CC + .06) for x, y, _ in cc]
        b.a(grp, 'tactile').quad(*top, uvs=[(0, 0), (L / .3, 0), (L / .3, .5), (0, .5)])
        for i in range(4):
            j = (i + 1) % 4
            b.a(grp, 'tactile').quad((cc[i][0], cc[i][1], S.Z_CC), (cc[j][0], cc[j][1], S.Z_CC), top[j], top[i], uvs=[(.02, .02)] * 4)
    # west link deck to the masterplan PUBLIC_LINK_BRIDGES end (z 7.0, u -24.6 .. -19.7 at v 9 .. 12)
    walk(b, 'link', [(-22.15, VN), (-22.15, 12.2)], 4.9, rails=(True, True), piers=None)


def walk(b, grp, pts_uv, w, rails=(True, True), piers=6.0, z=None, canopy=False):
    z = S.Z_CC if z is None else z
    pts = [P(u, v)[:2] for u, v in pts_uv]
    # bridge pass (2026-12-12): the open deck walkway (OSM 363197685, the same deck as city_links A1) takes the Daiba
    # deck style of city_links (charcoal rails, grey concrete); the covered station bridge keeps its white panels
    pd = grp == 'deck'
    G.strip(b.a(grp, 'slabs_dark'), pts, w, z)
    G.strip(b.a(grp, 'pd_soffit' if pd else 'concrete_light'), pts, w, z - .7, down=True)
    lefts, rights = G.strip_edges(pts, w, z)
    for side, flip in ((lefts, True), (rights, False)):
        for p, q in zip(side[:-1], side[1:]):
            quad = [(p[0], p[1], z - .7), (q[0], q[1], z - .7), (q[0], q[1], z + .02), (p[0], p[1], z + .02)]
            b.a(grp, 'pd_edge' if pd else 'panel_white').quad(*(quad[::-1] if flip else quad))
    rail = 'pd_rail' if pd else 'stainless'
    for side, on in ((lefts, rails[0]), (rights, rails[1])):
        if on:
            inset = [(p[0] + (c[0] - p[0]) * .15 / (w / 2), p[1] + (c[1] - p[1]) * .15 / (w / 2)) for p, c in zip(side, pts)]
            K.railing(b.a(grp, rail), b.a(grp, rail), b.a(grp, 'glass'), inset, z, spacing=2.0)
    if canopy:
        G.strip(b.a(grp, 'alu_shell'), pts, w + .6, z + 3.4)
        G.strip(b.a(grp, 'soffit'), pts, w + .6, z + 3.25, down=True)
        for side in (lefts, rights):
            for p, q in zip(side[:-1], side[1:]):
                L = math.hypot(q[0] - p[0], q[1] - p[1])
                for k in range(int(L // 4) + 1):
                    f = k * 4 / L if L else 0
                    cyl(b.a(grp, 'alu_dark'), (p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f), .08, z, z + 3.25, n=6)
    if piers:
        tot, acc_d = 0.0, piers / 2
        for p, q in zip(pts[:-1], pts[1:]):
            L = math.hypot(q[0] - p[0], q[1] - p[1])
            while acc_d < tot + L:
                f = (acc_d - tot) / L
                cyl(b.a(grp, 'pd_pier' if pd else 'concrete_light'), (p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f), .4, S.G0 - .3, z - .7, n=12)
                acc_d += piers
            tot += L


def bridge_and_deck(b):
    # bridge 670067341: concourse east entrance -> deck walkway 363197685 (covered)
    walk(b, 'bridge', [(S.CC_U[1], .3), (S.DECK_U - 3.0, .3)], 5.0, piers=None, canopy=True)
    # deck walkway across the axis toward Aqua City / Hilton (north) and Hotel Nikko (south), 6 m wide
    left_gap = (-2.5, 3.1)
    walk(b, 'deck', [(S.DECK_U, -30.0), (S.DECK_U, left_gap[0])], 6.0, rails=(False, True), piers=8.0)
    walk(b, 'deck', [(S.DECK_U, left_gap[0]), (S.DECK_U, left_gap[1])], 6.0, rails=(False, False), piers=None)
    walk(b, 'deck', [(S.DECK_U, left_gap[1]), (S.DECK_U, 30.0)], 6.0, rails=(False, True), piers=8.0)
    # rails on the station side of the walkway, broken where the bridge arrives
    x0 = S.DECK_U - 2.85
    for a, c in ((-30.0, left_gap[0]), (left_gap[1], 30.0)):
        K.railing(b.a('deck', 'pd_rail'), b.a('deck', 'pd_rail'), b.a('deck', 'glass'), [P(x0, a)[:2], P(x0, c)[:2]], S.Z_CC, spacing=2.0)
    # street stair and lift at the south end (covered steps OSM 389244908 / 626297737: positions 暫估)
    n = 40
    bot, top = (S.DECK_U, -42.4), (S.DECK_U, -30.0 + .2)
    K.stair(b.a('deck', 'granite'), b.a('deck', 'panel_white'), P(*bot)[:2], P(*top)[:2], 3.0, S.G0 + .07, S.Z_CC, n, nosing_acc=b.a('deck', 'nosing'))
    for sgn in (-1, 1):
        K.stair_handrail(b.a('deck', 'stainless'), P(S.DECK_U + sgn * 1.45, bot[1], S.G0 + .07), P(S.DECK_U + sgn * 1.45, top[1], S.Z_CC),
                         rise=(S.Z_CC - S.G0 - .07) / n)
    gp(b.a('deck', 'slabs'), rect(S.DECK_U - 2.0, S.DECK_U + 2.0, -44.0, -42.4), S.G0 - .2, S.G0 + .07, top=True, sides=True)
    lift(b, 'deck', S.DECK_U + 4.3, -31.5, S.G0, S.Z_CC + 3.0)
    gp(b.a('deck', 'slabs_dark'), rect(S.DECK_U + 3.0, S.DECK_U + 3.3, -32.6, -30.4), S.Z_CC - .7, S.Z_CC, top=True, sides=True)
    # walkway direction sign at the bridge head
    q = [P(S.DECK_U + 2.9, -1.8, 9.4), P(S.DECK_U + 2.9, 2.4, 9.4), P(S.DECK_U + 2.9, 2.4, 10.1), P(S.DECK_U + 2.9, -1.8, 10.1)]
    b.a('deck', 'db_sign_way').quad(*q[::-1], uvs=[(1, 0), (1, 1), (0, 1), (0, 0)][::-1])


# ============================================================ train clearance (both ends and the whole station)

def clearance(b):
    bad = []
    for (group, role), acc in b.parts.items():
        if group == 'guideway':
            continue
        pts = list(acc.v) + [tuple(sum(acc.v[i][k] for i in f) / len(f) for k in range(3)) for f in acc.f]
        for x, y, z in pts:
            u, v = G.to_uv(x, y)
            if not (S.Z_RAIL + .05 < z < S.Z_RAIL + S.CAR_H) or abs(u) > U1 + 2:
                continue
            for V in S.TRACKS:
                if abs(v - V) < S.CAR_HALF:
                    bad.append((group, role, round(u, 2), round(v, 2), round(z, 2)))
    print('DB27 clearance envelope: half width', S.CAR_HALF, 'height', S.CAR_H, 'u', U0, '..', U1, 'violations', len(bad), bad[:6])
    return bad


TREES = [(10.0, -16.0), (24.0, -16.0), (-10.0, -16.0), (-24.0, 16.0), (8.0, 16.0)]


def lights_empties(b):
    heads = []
    for u, v in TREES:
        x, y, _ = P(u, v)
        b.empty('TREE27_round', x, y, S.G0 + .07, yaw=0.0, proxy='tree', height_m=7.0)
    for v in (-24.0, -12.0, 12.0, 24.0):
        x, y, _ = P(S.DECK_U + 2.8, v)
        b.empty('LAMP27_pedestrian', x, y, S.Z_CC, yaw=math.radians(S.GRID_DEG), proxy='lamp', height_m=4.0)
        heads.append((x, y, S.Z_CC + 4.0))
    return heads


def main():
    scn, site, prev, root = K.new_scene(S.TAG, S.NAME_PREFIX, {
        'anchor_world': list(S.ANCHOR), 'anchor': S.ANCHOR_DESC, 'zone': 'A (odaiba2027_core)', 'grid_deg': S.GRID_DEG,
        'site': 'Yurikamome Daiba station U-07 (ゆりかもめ 台場駅)', 'replaces': 'masterplan STATIONS box + guideway u -34..34 (masterplan_overlap.json)'})
    import tempfile
    tex_dir = tempfile.mkdtemp(prefix='db27_tex_')
    font, font_path = T.load_font()
    M = K.shared_materials(tex_dir, slabs=True, boards=False, tactile=True, asphalt=False, hedge=True)
    C = T.SignCanvas
    name = C('db_sign_name', 3.2, .7, 200, (.95, .95, .95))
    name.text(1.6, .30, '台場', .30, (.05, .05, .08), align='CENTER')
    name.text(1.6, .08, 'Daiba   U07', .13, (.05, .05, .08), align='CENTER')
    ext = C('db_sign_ext', 7.8, 1.1, 120, (.004, .004, .005))
    ext.text(3.9, .52, '台場駅  Daiba Sta.', .42, (1, 1, 1), align='CENTER')
    ext.text(3.9, .14, 'ゆりかもめ  U07', .24, (1, 1, 1), align='CENTER')
    gate = C('db_sign_gate', 7.2, .7, 140, (.004, .004, .005))
    gate.text(3.6, .2, '改札口  Ticket Gates', .32, (1, .85, .2), align='CENTER')
    way = C('db_sign_way', 4.2, .7, 140, (.03, .12, .32))
    way.text(2.1, .38, '← アクアシティ・ヒルトン   ホテル日航 →', .18, (1, 1, 1), align='CENTER')
    way.text(2.1, .12, 'Aqua City / Hilton      Hotel Nikko', .13, (1, 1, 1), align='CENTER')
    K.add_signs(M, tex_dir, 'db27_signs_WIN', {'db_sign_name': name, 'db_sign_ext': ext, 'db_sign_gate': gate, 'db_sign_way': way}, font)
    b = K.B(M)
    guideway(b)
    piers(b)
    platform(b)
    psd(b)
    roof(b)
    stairs(b)
    concourse(b)
    bridge_and_deck(b)
    bad = clearance(b)
    heads = lights_empties(b)
    lights = [('POINT', (h[0], h[1], h[2] - .3), 80, .2, (1, .85, .65)) for h in heads]
    for u in (-20.0, 0.0, 20.0):
        lights.append(('AREA', P(u, 0, 18.4), 900, 6.0, (.92, .96, 1)))
        lights.append(('AREA', P(u + 5, 0, Z_CEIL - .3), 700, 6.0, (1, .92, .8)))
        lights.append(('AREA', P(u + 5, 0, Z_CC_BOT - .3), 600, 8.0, (1, .9, .75)))
    cams = [('CAM_DB_AERIAL', P(-15.0, -45.0, 165.0), P(6.0, -4.0, 8.0), {'lens': 30.0}),
            ('CAM_DB_STREET', P(-44.0, -6.8, S.G0 + 1.6), P(-18.0, 0.0, 10.5), {'lens': 20.0}),
            ('CAM_DB_WALK', P(S.DECK_U + 1.0, -26.0, S.Z_CC + 1.6), P(S.CC_U[1], .3, S.Z_CC + 3.0), {'lens': 24.0}),
            ('CAM_DB_PLATFORM', P(24.0, -1.6, S.Z_PL + 1.6), P(-10.0, 1.0, S.Z_PL + 2.0), {'lens': 22.0}),
            ('CAM_DB_TRACK', P(-60.0, S.TRACKS[1] - 2.0, S.Z_RAIL + 2.5), P(0.0, 0.0, 16.0), {'lens': 30.0})]
    K.finish_scene(site, prev, root, b, M, S.TAG, {'tree': ('tree', 7.0, 2.6), 'lamp': ('lamp', 4.0, 0.0)},
                   os.path.join(HERE, S.BLEND), os.path.join(HERE, S.GLB), lights, cams)
    print('DB27 anchor', S.ANCHOR, 'font', font_path, 'clearance', 'OK' if not bad else 'FAIL')
    if bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
