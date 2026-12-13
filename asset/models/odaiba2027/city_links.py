"""Round 5: the walking links from Daiba station to AQUA CiTY and DECKS, and DECKS' 3F wood deck entrances.

Data (OpenStreetMap ways, read 2026-12-05 with the masterplan projection z27_kit.lonlat_xy; raw file and the ids in
~/city2127-evidence/odaiba2027-r5/ref): in R4 none of the elevated links existed, every route below met only street
level. Built here, each on the OSM line:
  A  Daiba station deck -> AQUA CiTY 3F (station side): the station's deck walkway (363197685) north end -> deck
     363197683 -> bridge 363197673 over the street -> deck 207807396 / 207807415 (it crosses the West Promenade
     line at (-193.8, 2.9)) -> bridge 1048318849 over the street -> AQUA CiTY 3F door (way 207807420 'アクアシティお台場
     ;3階'). Level 7.0 (station concourse / masterplan PUBLIC_LINK_BRIDGES) rising 1:45 to AQUA 3F at 9.0.
  B  AQUA CiTY 3F <-> DECKS 3F: bridge 251501716 (layer 2) over the street between them, 9.0 -> 10.2.
  C  DECKS 3F wood deck -> Odaiba Seaside Park: bridge 704585577 from the deck across the bay-side street, then the
     16-step (1120342629) and 47-step (704585578) flights down to the park.
Not in OSM / not confirmed, so not built: any other crossing. Round 10 adds the West Promenade deck itself (W1, OSM
area 164410014, see wp_deck); A3 and P1 are walk lines on it.
Widths are not in OSM: 6.0 m decks (the station walkway's own width), 5.0 m bridges, stairs 5.0 / 3.0 m (estimates).
Ends: each link stops on a wall found by a ray along its last leg (within 25 m of the OSM end) and gets a glass
vestibule (city_streets.porch) on a landing slab; DECKS' deck gets the same on the walls round it.
"""
import math

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import city_detail as CD
import city_roofs as CR
import city_streets as CS
import fuji27 as F27
import z27_geom as G
import z27_kit as K

G_LINK = 'LINK27'
Z_DECK, Z_AQUA3, Z_DECKS3 = 7.0, 9.0, 10.2
SLAB_T = .65
W_DECK, W_BRIDGE = 6.0, 5.0
PIER_STEP = 12.0
DECKS_F = (149.96, 255.17, 33.5)
# round 7: DECKS stands turned 180 deg about this pivot (city_landmarks); the deck slot, passage and portals are parts of
# the building and follow it (frame turned with it), the OSM routes stay where OSM puts them
DECKS_PIVOT = None


def decks_frame():
    if DECKS_PIVOT is None:
        return CS.Frame(*DECKS_F)
    return CS.Frame(2 * DECKS_PIVOT[0] - DECKS_F[0], 2 * DECKS_PIVOT[1] - DECKS_F[1], DECKS_F[2] + 180.0)
# Daiba station grid (daiba_site.py): the deck walkway runs along v at u 41.8 and ends at v +30
_DB_O, _DB_A = (-254.669, -95.398), math.radians(34.0)


def _db(u, v):
    c, s = math.cos(_DB_A), math.sin(_DB_A)
    return (_DB_O[0] + u * c - v * s, _DB_O[1] + u * s + v * c)


ROUTES = [
    dict(key='A1', route='A', kind='deck', w=W_DECK, osm=[363197685, 363197683], z=(Z_DECK, Z_DECK),
         pts=[_db(41.8, 30.0), (-237.0, -40.0), (-239.3, -32.2), (-240.6, -28.6), (-233.8, -23.7)],
         a='台場站 2F 甲板步道北端 (z 7.0)', b='過街天橋 A2 起點'),
    dict(key='A2', route='A', kind='bridge', w=W_BRIDGE, osm=[363197673], z=(Z_DECK, 7.4),
         pts=[(-233.8, -23.7), (-213.6, -10.4)], a='甲板 A1', b='甲板 A3（跨過道路）'),
    dict(key='A3', route='A', kind='deck', w=W_DECK, osm=[207807396, 207807415], z=(7.4, 8.45),
         pts=[(-213.6, -10.4), (-193.8, 2.9), (-175.9, 14.8)], a='天橋 A2', b='過街天橋 A4（途經 West Promenade 交會點）'),
    dict(key='A4', route='A', kind='bridge', w=W_BRIDGE, osm=[1048318849, 207807420], z=(8.45, Z_AQUA3),
         pts=[(-175.9, 14.8), (-159.3, 26.0), (-156.7, 27.6)], a='甲板 A3', b='AQUA CiTY 3F 台場站側入口', door='aquacity'),
    dict(key='B1', route='B', kind='bridge', w=W_BRIDGE, osm=[251501716], z=(Z_AQUA3, Z_DECKS3),
         pts=[(22.6, 217.2), (46.1, 232.7)], a='AQUA CiTY 3F 東端入口', b='DECKS 3F 西端入口', door='both'),
]


# round 8, route P1: the West Promenade bridge of the marine site (OSM 682445873) stops at its OSM end (-225.45, 50.44),
# deck 7.5, 61 m short of the station deck; nothing carried it on (a concrete block in the lawn). It is carried on along
# its own axis (from the ring edge at bearing -56 deg: (-246.52, 81.98)) to the north-west edge of deck A3, which it
# meets square; finish level 7.5 -> A3's level at the joint, A3's upstand and rails open for the bridge width.
P1_FROM, P1_START, P1_Z0 = (-246.52, 81.98), (-225.45, 50.44), 7.5


def promenade_link():
    a3 = next(s for s in ROUTES if s['key'] == 'A3')
    d = Vector((P1_START[0] - P1_FROM[0], P1_START[1] - P1_FROM[1])).normalized()
    s0 = Vector(P1_START)
    best = None
    acc = 0.0
    L3 = _length(a3['pts'])
    for p, q in zip(a3['pts'], a3['pts'][1:]):
        A, E = Vector(p), Vector(q) - Vector(p)
        den = d.x * E.y - d.y * E.x
        if abs(den) > 1e-6:
            w = A - s0
            t = (w.x * E.y - w.y * E.x) / den
            s = (w.x * d.y - w.y * d.x) / den
            if 0 <= s <= 1 and t > 0:
                z = a3['z'][0] + (a3['z'][1] - a3['z'][0]) * (acc + s * E.length) / L3
                sin_a = abs(den) / E.length
                best = (t, z, sin_a)
        acc += E.length
    t, z, sin_a = best
    t_end = t - (W_DECK / 2) / max(sin_a, .2)
    end = s0 + d * t_end
    return dict(pts=[P1_START, (end.x, end.y)], z=(P1_Z0, z), gap=(end.x, end.y, W_BRIDGE / 2 + .1),
                meets_a3_deg=round(math.degrees(math.asin(min(1.0, sin_a))), 1))


# round 10, W1: the West Promenade deck itself (OSM man_made=bridge area 164410014 'ウエストプロムナード', layer 1, read
# 2026-12-06 through Overpass; GSI seamless orthophoto shows the same pink-paved deck, ~45 m wide, over two streets).
# R5-R9 built only the walk lines on it (A3, P1), so the plaza was lawn and street under two 5-6 m strips with glass rails
# across the middle of what is one open deck. The outline below is OSM's, south of the marine bridge's end (the neck to
# the ring stays the marine site's 5 m bridge: not widened here). A3's two ends are vertices of this outline (A2 lands on
# the west corner, A4 leaves from the east corner). Level: the plane through A3's ends (7.4, 8.45) and the marine bridge
# end (7.5), so A2, A4 and the marine bridge meet it flush; rails round the edge, open where those three come in.
WP_POLY = [(-128.92, -115.93), (-140.48, -123.5), (-159.62, -94.3), (-171.55, -76.1), (-156.44, -66.19), (-162.92, -56.31),
           (-185.1, -22.45), (-186.37, -20.52), (-197.01, -27.5), (-208.91, -9.35), (-210.33, -10.29), (-212.65, -11.81),
           (-213.6, -10.36), (-241.2, 31.74), (-245.69, 38.58), (-234.23, 46.1), (-239.36, 53.92), (-249.54, 69.46),
           (-254.54, 77.09), (-261.14, 73.06), (-267.79, 83.2), (-262.91, 86.4), (-258.1, 89.56), (-255.94, 86.28),
           (-247.45, 91.85), (-249.44, 94.89), (-243.9, 98.51), (-239.75, 101.23), (-233.03, 90.98), (-239.04, 87.34),
           (-234.01, 79.73), (-223.72, 64.01), (-220.64, 59.3), (-218.7, 56.34), (-207.95, 63.39), (-204.04, 57.42),
           (-175.92, 14.79), (-174.44, 12.27), (-179.09, 9.23), (-167.66, -8.22), (-169.97, -9.73), (-168.12, -12.57),
           (-146.22, -45.96), (-142.0, -52.42), (-140.07, -55.36), (-133.63, -51.14), (-113.19, -37.75), (-86.13, -20.0),
           (-80.89, -28.0), (-103.31, -42.69), (-112.33, -48.6), (-127.72, -58.69), (-104.07, -94.75), (-101.84, -98.17),
           (-112.46, -105.13), (-119.47, -109.73)]
WP_PIER_STEP = 13.0


def wp_outline():
    """WP_POLY clipped to the half plane south-east of the marine bridge's end (line through P1_START square to the
    bridge axis); counter-clockwise."""
    d = Vector((P1_START[0] - P1_FROM[0], P1_START[1] - P1_FROM[1])).normalized()
    u = lambda p: (p[0] - P1_START[0]) * d.x + (p[1] - P1_START[1]) * d.y
    out = []
    for p, q in zip(WP_POLY, WP_POLY[1:] + WP_POLY[:1]):
        up_, uq = u(p), u(q)
        if up_ >= 0:
            out.append(p)
        if (up_ >= 0) != (uq >= 0):
            t = up_ / (up_ - uq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    # round 11: the east arm (OSM goes on into the real building) stops at the turned Fuji podium's west face; the
    # entrance porch (wp_fuji_door) stands on its end
    global WP_DOOR_V, WP_NECK
    u_end = WP_FACE_U - 0.9
    uf = lambda p: u_end - _fuji_u(p)
    src, out = out, []
    for p, q in zip(src, src[1:] + src[:1]):
        up_, uq = uf(p), uf(q)
        if up_ >= 0:
            out.append(p)
        if (up_ >= 0) != (uq >= 0):
            t = up_ / (up_ - uq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    # round 12 (rex 2026-12-08): unturned, the podium's upper west face is at world X -65.7 and the arm's OSM end edge
    # ((-86.13, -20.0) .. (-80.89, -28.0)) stops 15-20 m short of it, so the cut above takes nothing. The arm is carried
    # on from that end edge square to the face (a neck as wide as the edge, its sides along u) to 0.9 m short of the face,
    # the same rule as R11; the porch stands on the neck's centre line.
    n = len(out)
    i = max(range(n), key=lambda k: _fuji_u(out[k]) + _fuji_u(out[(k + 1) % n]))
    p, q = out[i], out[(i + 1) % n]
    WP_NECK = None
    if u_end - max(_fuji_u(p), _fuji_u(q)) > .05 and abs(_fuji_v(p) - _fuji_v(q)) > WP_DOOR_W + 1.0:
        fp, fq = _fuji_p(u_end, _fuji_v(p)), _fuji_p(u_end, _fuji_v(q))
        WP_DOOR_V = (_fuji_v(p) + _fuji_v(q)) / 2
        # the deck plane rises 2.4 % toward the face, so a level porch floor laid over its end would stand 6-9 cm proud
        # at its front: the neck stops at the porch front over the porch's width (a notch the porch floor fills), the
        # glass porch sides stand on the notch sides, and the threshold takes the deck's level at the porch front
        s = 1 if _fuji_v(p) > _fuji_v(q) else -1
        un, hwn = WP_FACE_U - CS.PORCH_D, WP_NOTCH_HW
        notch = [_fuji_p(u_end, WP_DOOR_V + s * hwn), _fuji_p(un, WP_DOOR_V + s * hwn), _fuji_p(un, WP_DOOR_V - s * hwn),
                 _fuji_p(u_end, WP_DOOR_V - s * hwn)]
        out = out[:i + 1] + [fp] + notch + [fq] + out[i + 1:]
        WP_NECK = dict(from_edge=[tuple(round(c, 2) for c in p), tuple(round(c, 2) for c in q)],
                       to_face=[tuple(round(c, 2) for c in fp), tuple(round(c, 2) for c in fq)],
                       length_m=(round(u_end - _fuji_u(p), 2), round(u_end - _fuji_u(q), 2)),
                       width_m=round(abs(_fuji_v(p) - _fuji_v(q)), 2), gap_to_face_m=round(WP_FACE_U - u_end, 2))
    area = sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(out, out[1:] + out[:1])) / 2
    return out if area > 0 else out[::-1], abs(area)


# round 11: Fuji TV turned to the street grid (fuji27.TURN_DEG about the HAL223 window). In its frame (u along the long
# side from the window, v toward the bay) the podium's upper west face (civic x -77, from 3F up) is at u -14.7 and its
# 0.8 m frame band at 3F at u -15.5; W1's east arm runs along u at v 43 .. 52.5 and so meets that face square.
# Round 12: unturned (TURN_DEG 0) the frame is world-aligned (u = X - HAL223 X, v = Y - HAL223 Y); WP_DOOR_V is then set
# by wp_outline() to the centre of the neck that carries the arm on to the face.
WP_FACE_U = F27.civic(-77.0, 0, 0)[0] - F27.TURN_PIVOT[0]
WP_DOOR_V, WP_DOOR_W = 47.15, 5.4
WP_NOTCH_HW = WP_DOOR_W / 2 + .15          # = the porch floor's half width (city_streets.porch)
WP_NECK = None


def _fuji_u(p):
    a = math.radians(F27.TURN_DEG)
    return (p[0] - F27.TURN_PIVOT[0]) * math.cos(a) + (p[1] - F27.TURN_PIVOT[1]) * math.sin(a)


def _fuji_v(p):
    a = math.radians(F27.TURN_DEG)
    return -(p[0] - F27.TURN_PIVOT[0]) * math.sin(a) + (p[1] - F27.TURN_PIVOT[1]) * math.cos(a)


def _fuji_p(u, v):
    a = math.radians(F27.TURN_DEG)
    return (F27.TURN_PIVOT[0] + u * math.cos(a) - v * math.sin(a), F27.TURN_PIVOT[1] + u * math.sin(a) + v * math.cos(a))


def wp_fuji_door(b, g, zf):
    """Wind-break porch on the podium's west face at the end of W1's east arm (threshold = deck level there)."""
    fx, fy = _fuji_p(WP_FACE_U, 0.0)
    Fr = CS.Frame(fx, fy, F27.TURN_DEG + 90.0)          # U along the face (toward the bay), V out of it (west)
    # round 12: with the neck, the threshold is the deck's level where the porch floor meets it (the notch front, 4.5 m
    # out); R11 took the level 2 m out
    u_thr = WP_FACE_U - (CS.PORCH_D if WP_NECK else 2.0)
    z = zf(*_fuji_p(u_thr, WP_DOOR_V))
    rep = CS.porch(b, g, Fr, WP_DOOR_V, WP_DOOR_W, 0.0, z, 'Fuji TV 3F 西入口（W1 東端）')
    rep['note'] = 'OSM 164410014 east arm continues into the real building; door position / level estimated (3F 9.45 m model)'
    # measured on the deck plane along the porch front (centre and both ends of the notch front) and at the deck end
    zs_front = [zf(*_fuji_p(WP_FACE_U - CS.PORCH_D, WP_DOOR_V + k)) for k in (-WP_NOTCH_HW, 0.0, WP_NOTCH_HW)]
    z_end = zf(*_fuji_p(WP_FACE_U - 0.9, WP_DOOR_V))
    rep['r12'] = dict(door_v=round(WP_DOOR_V, 2), threshold_z=round(z, 3), deck_z_along_porch_front=[round(v, 3) for v in zs_front],
                      max_step_at_porch_front_m=round(max(abs(z - v) for v in zs_front), 3), deck_z_at_deck_end=round(z_end, 3),
                      porch_floor='face -> 4.5 m out, fills the notch (no deck under it)', porch_to_face_gap_m=0.0,
                      deck_end_to_face_m=0.9, neck=WP_NECK, face_x_world=round(_fuji_p(WP_FACE_U, 0.0)[0], 2),
                      floor_3f_z=round(F27.GS_Y3 * 1.35, 2))
    return rep


def wp_plane():
    """z(x, y) of the plane through A3's ends and the marine bridge end."""
    a3 = next(s for s in ROUTES if s['key'] == 'A3')
    P = [Vector((*a3['pts'][0], a3['z'][0])), Vector((*a3['pts'][-1], a3['z'][1])), Vector((*P1_START, P1_Z0))]
    n = (P[1] - P[0]).cross(P[2] - P[0])
    return lambda x, y: P[0].z - (n.x * (x - P[0].x) + n.y * (y - P[0].y)) / n.z


def wp_deck(b, g, net, empties, report):
    """W1: the promenade deck slab, fascia, soffit, edge rails (open at A2, A4 and the marine bridge), columns on a
    13 m grid off the streets, trees / lamps under it moved off. Returns the outline."""
    from mathutils.geometry import tessellate_polygon
    poly, area = wp_outline()
    zf = wp_plane()
    # ground pass (2026-12-13): red-brown pavers with the light stone band grid of the real deck (Commons Daiba deck photo)
    top, edge, sof, col, cap = b.a(g, 'deck_brick'), b.a(g, _s('edge')), b.a(g, _s('soffit')), b.a(g, _s('col')), b.a(g, _s('cap'))
    tris = tessellate_polygon([[Vector((x, y, 0)) for x, y in poly]])
    for i, j, k in tris:
        A, B, C = (poly[i], poly[j], poly[k])
        if (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0:
            A, C = C, A
        top.tri(*[(p[0], p[1], zf(*p)) for p in (A, B, C)])
        sof.tri(*[(p[0], p[1], zf(*p) - SLAB_T) for p in (A, C, B)])
    a3 = next(s for s in ROUTES if s['key'] == 'A3')
    gaps = [(*a3['pts'][0], W_BRIDGE / 2 + .1), (*a3['pts'][-1], W_BRIDGE / 2 + .1), (*P1_START, W_BRIDGE / 2 + .1)]
    if not WP_NECK:
        gaps += [(*_fuji_p(WP_FACE_U - .9, WP_DOOR_V), WP_DOOR_W / 2 + .1)]
    # round 12: with the neck, the notch front is the door and has no rail (skipped below, not by a gap: a gap point on
    # the door axis lies exactly 4 m from both neck sides, the reach of _open_runs); the deck-end edges 0.9 m from the
    # face and the notch sides (beside the porch glass) keep their rails
    u_front = WP_FACE_U - CS.PORCH_D
    is_door = lambda p, q: WP_NECK is not None and abs(_fuji_u(p) - u_front) < .01 and abs(_fuji_u(q) - u_front) < .01  # noqa: E731
    door = wp_fuji_door(b, g, zf)
    _e3 = Vector((a3['pts'][-1][0] - a3['pts'][0][0], a3['pts'][-1][1] - a3['pts'][0][1]))
    CD.deck_plaza(poly, zf, (_e3.x, _e3.y), CD.STATE['rep'].setdefault('decks', {}), gaps=gaps, slab_t=SLAB_T)    # detail pass 4
    for p, q in zip(poly, poly[1:] + poly[:1]):
        if math.hypot(q[0] - p[0], q[1] - p[1]) < .05:
            continue
        zp, zq = zf(*p), zf(*q)
        edge.quad((p[0], p[1], zp - SLAB_T), (q[0], q[1], zq - SLAB_T), (q[0], q[1], zq), (p[0], p[1], zp))
        t = Vector((q[0] - p[0], q[1] - p[1], 0)).normalized()
        inn = Vector((-t.y, t.x, 0))                       # counter-clockwise outline: left is inside
        if is_door(p, q):
            continue
        rail_edge(b, g, Vector((p[0], p[1], zp)) + inn * .15, Vector((q[0], q[1], zq)) + inn * .15, inn, gaps)
    # columns: a 13 m grid along the A3 axis, inside by 2 m, never on a street
    e = Vector((a3['pts'][-1][0] - a3['pts'][0][0], a3['pts'][-1][1] - a3['pts'][0][1])).normalized()
    n_ = Vector((-e.y, e.x))
    o = Vector(a3['pts'][0])
    piers_out, road_spans = [], 0

    def inside_by(x, y, m):
        if not G.point_in_poly((x, y), poly):
            return False
        for p, q in zip(poly, poly[1:] + poly[:1]):
            ax, ay = q[0] - p[0], q[1] - p[1]
            L2 = ax * ax + ay * ay or 1.0
            tt = max(0.0, min(1.0, ((x - p[0]) * ax + (y - p[1]) * ay) / L2))
            if math.hypot(x - p[0] - tt * ax, y - p[1] - tt * ay) < m:
                return False
        return True
    for i in range(-14, 15):
        for j in range(-14, 15):
            c = o + e * (i * WP_PIER_STEP + 6.5) + n_ * (j * WP_PIER_STEP)
            if not inside_by(c.x, c.y, 2.0):
                continue
            kind, zg = net.surface(c.x, c.y)
            if kind == 'road':
                road_spans += 1
                continue
            zg = 0.0 if zg is None else zg
            z = zf(c.x, c.y)
            G.cyl(col, (c.x, c.y), .5, zg - .2, z - SLAB_T - .3, n=14, caps=(False, False))
            G.box(cap, (c.x, c.y, z - SLAB_T - .15), (e.x * .9, e.y * .9, 0), (n_.x * .9, n_.y * .9, 0), (0, 0, .15))
            piers_out.append((round(c.x, 1), round(c.y, 1), round(zg, 2)))
    drop = []
    for em in list(empties):
        x, y = em['loc'][:2]
        if G.point_in_poly((x, y), poly) or inside_by(x, y, 0.0) or any(
                math.hypot(x - p[0], y - p[1]) < 1.5 for p in poly):
            CS._drop(empties, em)
            drop.append(em['name'])
    # ground pass (2026-12-13): the deck's own lamps, slim white poles along the rail line (Commons Daiba deck photo):
    # every ~24 m on each edge longer than 10 m, 0.7 m in from the edge, standing on the slab
    deck_lamps = 0
    for p, q in zip(poly, poly[1:] + poly[:1]):
        L = math.hypot(q[0] - p[0], q[1] - p[1])
        if L < 10.0 or is_door(p, q):
            continue
        t = Vector((q[0] - p[0], q[1] - p[1], 0)).normalized()
        inn = Vector((-t.y, t.x, 0))
        k = max(1, int(round(L / 24.0)))
        for j in range(k):
            s = (j + .5) / k
            x, y = p[0] + (q[0] - p[0]) * s + inn.x * .7, p[1] + (q[1] - p[1]) * s + inn.y * .7
            if any(math.hypot(x - gx, y - gy) < hw + 1.5 for gx, gy, hw in gaps):
                continue
            empties.append(dict(name='LAMP27_deck', loc=(x, y, zf(x, y)), rot=math.atan2(t.y, t.x), scale=1.0, proxy='bollard',
                                src='ground pass W1 deck lamp'))
            deck_lamps += 1
    zs = [zf(*p) for p in poly]
    report.update(kind='deck', route='W', osm=[164410014], area_m2=round(area, 1), z=(round(min(zs), 2), round(max(zs), 2)),
                  outline=[tuple(round(c, 2) for c in p) for p in poly], a='West Promenade 甲板（海濱公園橋南端起）',
                  b='A2（西角）、A4（東角）、海濱公園橋（北緣）', piers=piers_out, grid_points_on_streets=road_spans,
                  trees_lamps_moved_off=drop, fuji_door=door, deck_lamps=deck_lamps,
                  not_built=['ウエストパークブリッジ (OSM 682445869) south end -> DiverCity: railing',
                             'OSM 287770733 (W1 south corner -> the real FCG west end, u -45): the model podium face is 30 m further east (2127 frame); railing',
                             'north neck to the ring wider than the marine 5 m bridge'])
    return poly


def _lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def _length(pts):
    return sum(math.hypot(q[0] - p[0], q[1] - p[1]) for p, q in zip(pts, pts[1:]))


def _zs(pts, z0, z1):
    L = _length(pts) or 1.0
    out, d = [z0], 0.0
    for p, q in zip(pts, pts[1:]):
        d += math.hypot(q[0] - p[0], q[1] - p[1])
        out.append(z0 + (z1 - z0) * d / L)
    return out


class Ground:
    """What is underfoot at (x, y): ('road' | 'ground', z) from the city's own road / ground meshes (z27_group 'roads'
    / 'ground' at this point of the build; city_streets.Net looks for masterplan names that are gone by now)."""

    def __init__(self):
        self.road = Rays._tree([o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == 'roads'])
        self.ground = Rays._tree([o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == 'ground'])

    def surface(self, x, y):
        best = ('ground', None)
        for kind, t in (('ground', self.ground), ('road', self.road)):
            if t is None:
                continue
            h = t.ray_cast(Vector((x, y, 6.0)), Vector((0, 0, -1)), 12.0)[0]
            if h is not None and (best[1] is None or h.z > best[1] - .02):
                best = (kind, h.z)
        return best


class Rays:
    @staticmethod
    def _tree(obs):
        vs, ps = [], []
        for o in obs:
            mw = o.matrix_world
            b0 = len(vs)
            vs += [mw @ v.co for v in o.data.vertices]
            ps += [[b0 + i for i in p.vertices] for p in o.data.polygons]
        return BVHTree.FromPolygons(vs, ps) if ps else None

    def __init__(self, groups):
        self.t = {}
        for gname in groups:
            obs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == gname]
            vs, ps = [], []
            for o in obs:
                mw = o.matrix_world
                b0 = len(vs)
                vs += [mw @ v.co for v in o.data.vertices]
                ps += [[b0 + i for i in p.vertices] for p in o.data.polygons]
            self.t[gname] = BVHTree.FromPolygons(vs, ps) if ps else None

    def cast(self, gname, o, d, dist):
        t = self.t.get(gname)
        if t is None:
            return None, None
        h = t.ray_cast(Vector(o), Vector(d).normalized(), dist)
        return (h[0], h[1]) if h[0] is not None else (None, None)


def _open_runs(q0, q1, gaps):
    """Sub-intervals (t0, t1) of the edge q0 -> q1 left after the gaps (x, y, half width) that lie on it (within 4 m)."""
    d = q1 - q0
    seg = Vector((d.x, d.y)).length
    runs = [(0.0, 1.0)]
    for gx, gy, hw in gaps:
        rel = Vector((gx - q0.x, gy - q0.y))
        t = rel.dot(Vector((d.x, d.y))) / (seg * seg)
        lat = abs(rel.x * d.y - rel.y * d.x) / seg
        if lat > 4.0 or not (-hw / seg < t < 1 + hw / seg):
            continue
        a, c = t - hw / seg, t + hw / seg
        runs = [r for r0, r1 in runs for r in ((r0, min(r1, a)), (max(r0, c), r1)) if r[1] - r[0] > .02]
    return runs


# Bridge pass (2026-12-12): per-route colour style for the link parts (kit roles, vertex tints only). 'pd': the Daiba
# station decks, West Promenade and marine bridge (routes A, W, P): dark charcoal steel railings and grey concrete
# (Commons: Aqua-City-Odaiba-01, FCG Headquarters Building and Yurikamome viaduct, Yurikamome at Daiba 170827-1).
# 'b1': AQUA <-> DECKS (route B): cream railings, warm beige girder (Commons: DECKS Tokyo Beach -01, identity 推定).
# None (route C, doors, portals): the round 5-16 roles, no daytime photo of the DECKS seaside bridge was found.
STYLES = {
    'pd': dict(edge='pd_edge', soffit='pd_soffit', upstand='pd_edge', post='pd_rail', rail='pd_rail', col='pd_pier', cap='pd_pier'),
    'b1': dict(edge='b1_girder', soffit='b1_soffit', upstand='b1_girder', post='b1_rail', rail='b1_rail', col='pd_pier', cap='pd_pier'),
}
BASE = dict(edge='concrete_light', soffit='soffit', upstand='granite_warm', post='alu_frame', rail='stainless', col='concrete_light',
            cap='concrete')
_STYLE = {'cur': None}


def _s(part):
    st = STYLES.get(_STYLE['cur'])
    return st[part] if st else BASE[part]


def walk_slab(b, g, pts, zs, w, top_role, report, gaps=()):
    """Deck slab along the polyline: paved top (sloping with zs), concrete edges, soffit; an upstand, a glass railing
    with a stainless handrail and an LED strip under it on both sides. gaps: (x, y, half width) where a joining walk
    comes in from the side; upstand and railing stop there (round 8)."""
    L, R = G.strip_edges(pts, w, 0.0)
    top, edge, sof = b.a(g, top_role), b.a(g, _s('edge')), b.a(g, _s('soffit'))
    n = len(pts)
    for i in range(n - 1):
        z0, z1 = zs[i], zs[i + 1]
        l0, l1, r0, r1 = L[i], L[i + 1], R[i], R[i + 1]
        top.quad((r0[0], r0[1], z0), (r1[0], r1[1], z1), (l1[0], l1[1], z1), (l0[0], l0[1], z0))
        sof.quad((l0[0], l0[1], z0 - SLAB_T), (l1[0], l1[1], z1 - SLAB_T), (r1[0], r1[1], z1 - SLAB_T), (r0[0], r0[1], z0 - SLAB_T))
        edge.quad((l1[0], l1[1], z1 - SLAB_T), (l0[0], l0[1], z0 - SLAB_T), (l0[0], l0[1], z0), (l1[0], l1[1], z1))
        edge.quad((r0[0], r0[1], z0 - SLAB_T), (r1[0], r1[1], z1 - SLAB_T), (r1[0], r1[1], z1), (r0[0], r0[1], z0))
        for side, (p0, p1) in (('l', (l0, l1)), ('r', (r0, r1))):
            d = Vector((p1[0] - p0[0], p1[1] - p0[1], 0))
            seg = d.length
            if seg < .2:
                continue
            t = d / seg
            inn = Vector((-t.y, t.x, 0)) * (1 if side == 'r' else -1)       # toward the deck centre
            e0, e1 = Vector((p0[0], p0[1], z0)) + inn * .15, Vector((p1[0], p1[1], z1)) + inn * .15
            rail_edge(b, g, e0, e1, inn, gaps)
    report['area_m2'] = report.get('area_m2', 0.0) + _length(pts) * w
    CD.walk_detail(pts, zs, w, SLAB_T, CD.STATE['rep'].setdefault('walks', {}))    # detail pass 4: trims, bands, beams


def rail_edge(b, g, e0, e1, inn, gaps=()):
    """Upstand, glass railing, posts, handrail and LED strip along e0 -> e1 (deck edge, 0.15 m in), stopped at gaps."""
    up, post, rail, gl, led = b.a(g, _s('upstand')), b.a(g, _s('post')), b.a(g, _s('rail')), b.a(g, 'glass'), b.a(g, 'downlight')
    for r0, r1 in _open_runs(e0, e1, gaps):
        q0, q1 = e0.lerp(e1, r0), e0.lerp(e1, r1)
        sl = (q1 - q0).length
        G.seg_box(up, (q0 + Vector((0, 0, .12))).to_tuple(), (q1 + Vector((0, 0, .12))).to_tuple(), .3, .24)
        k = max(1, int(round(sl / 1.8)))
        for j in range(k + 1):
            p = q0.lerp(q1, j / k)
            G.box(post, (p.x, p.y, p.z + .24 + .55), (.03, 0, 0), (0, .03, 0), (0, 0, .55))
        a0, a1 = q0 + Vector((0, 0, .3)), q1 + Vector((0, 0, .3))
        gl.quad(a0.to_tuple(), a1.to_tuple(), (a1 + Vector((0, 0, .95))).to_tuple(), (a0 + Vector((0, 0, .95))).to_tuple())
        gl.quad(a1.to_tuple(), a0.to_tuple(), (a0 + Vector((0, 0, .95))).to_tuple(), (a1 + Vector((0, 0, .95))).to_tuple())
        G.tube(rail, [(q0 + Vector((0, 0, 1.35))).to_tuple(), (q1 + Vector((0, 0, 1.35))).to_tuple()], .03, n=6, caps=True)
        G.seg_box(led, (q0 + inn * .04 + Vector((0, 0, 1.3))).to_tuple(), (q1 + inn * .04 + Vector((0, 0, 1.3))).to_tuple(), .03, .02)
        CD.rail_detail(q0, q1, inn, k, CD.STATE['rep'].setdefault('railings', {}))    # detail pass 4: plates, clamps
        # round 9: where a run stops at a side opening, a stouter end post and the handrail turned down onto it
        for rr, q in ((r0, q0), (1 - r1, q1)):
            if rr > 1e-3:
                G.box(post, (q.x, q.y, q.z + .24 + .58), (.06, 0, 0), (0, .06, 0), (0, 0, .58))
                G.tube(rail, [(q + Vector((0, 0, 1.35))).to_tuple(), (q + Vector((0, 0, .45))).to_tuple()], .03, n=6, caps=True)


def joint_plate(b, g, p, q, w, z):
    """Round 8/9: stainless expansion-joint cover plate across a walk where a bridge meets a deck or a landing: 0.3 m
    wide, 8 mm proud, at p (the joint), the walk heading from p toward q."""
    t = Vector((q[0] - p[0], q[1] - p[1])).normalized()
    n = Vector((-t.y, t.x))
    G.box(b.a(g, 'stainless'), (p[0], p[1], z + .004), (t.x * .15, t.y * .15, 0), (n.x * (w / 2 - .3), n.y * (w / 2 - .3), 0), (0, 0, .004))


def piers(b, g, net, pts, zs, w, avoid_end=4.0):
    """Round columns with a cross-head under the slab every ~12 m, never on a road, never within avoid_end of the ends
    (the ends rest on landings / walls). Returns the pier positions."""
    col, cap = b.a(g, _s('col')), b.a(g, _s('cap'))
    L = _length(pts)
    out = []
    d = avoid_end
    while d <= L - avoid_end:
        acc, p, z = 0.0, None, None
        for i in range(len(pts) - 1):
            seg = math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
            if acc + seg >= d:
                t = (d - acc) / seg
                p = _lerp(pts[i], pts[i + 1], t)
                z = zs[i] + (zs[i + 1] - zs[i]) * t
                tx, ty = (pts[i + 1][0] - pts[i][0]) / seg, (pts[i + 1][1] - pts[i][1]) / seg
                break
            acc += seg
        kind, zg = net.surface(*p)
        if kind == 'road':
            d += 2.0
            continue
        zg = 0.0 if zg is None else zg
        G.cyl(col, p, .45, zg - .2, z - SLAB_T - .56, n=14, caps=(False, False))
        G.box(cap, (p[0], p[1], z - SLAB_T - .31), (tx * .6, ty * .6, 0), (-ty * (w / 2 - .3), tx * (w / 2 - .3), 0), (0, 0, .25))
        # round 9: two elastomeric bearings between the cross-head and the slab (6 cm)
        for s_ in (-1, 1):
            o = w / 2 - .9
            G.box(b.a(g, 'rubber'), (p[0] - ty * o * s_, p[1] + tx * o * s_, z - SLAB_T - .03), (tx * .25, ty * .25, 0), (-ty * .2, tx * .2, 0), (0, 0, .03))
        out.append((round(p[0], 1), round(p[1], 1), round(zg, 2)))
        d += PIER_STEP
    return out


def door(b, g, rays, gname, end, prev, zf, label):
    """Find the wall of gname along prev -> end (from 12 m back, up to 25 m past the end), put a vestibule on it
    facing back along the link, a landing slab under it. Returns (porch report, point where the walk must stop)."""
    d = Vector((end[0] - prev[0], end[1] - prev[1], 0)).normalized()
    o = Vector((end[0], end[1], zf + 1.6)) - d * 12.0
    hit, nrm = rays.cast(gname, o, d, 62.0)
    if hit is None:
        return dict(label=label, wall='not found: freestanding on the OSM end'), end
    n = Vector((nrm.x, nrm.y, 0))
    n = n.normalized() if n.length > .1 else -d
    if n.dot(d) > 0:
        n = -n
    a = math.atan2(-n.x, n.y)
    F = CS.Frame(hit.x, hit.y, math.degrees(a))
    w = 5.4
    G.box(b.a(g, 'concrete_light'), F.P(0, CS.PORCH_D / 2, zf - .5), tuple(F.U * (w / 2 + .5)), tuple(F.V * (CS.PORCH_D / 2)), (0, 0, .3),
          faces={'+x', '-x', '+y', '-z'})
    r = CS.porch(b, g, F, 0.0, w, 0.0, zf, label)
    r['wall_hit'] = (round(hit.x, 2), round(hit.y, 2))
    r['ray_from_osm_end_m'] = round((Vector((hit.x, hit.y)) - Vector(end)).length, 2)
    stop = F.P(0, CS.PORCH_D)[:2]
    return r, stop


PLAZA_U, PLAZA_D = 14.0, 7.0      # AQUA 3F deck plaza: half length along the wall, depth out of it


def aqua_plaza(b, g, rays, net, end, prev, zf, label):
    """Round 8: route A's end at AQUA CiTY. R5 stopped the bridge at a glass vestibule hung on the blank wall of the
    south-west block. The 2022 photo from the station deck (Commons, aqua_station camera) shows a deck plaza along
    that face at the deck level, a glazed entrance and shop fronts on it. Here: a 28 x 7 m plaza slab on the wall
    (finish = the bridge's end level), glass rails on its open sides with the bridge's width left open, a 6 m entrance
    portal on the wall facing the bridge, glazed shop-front bays either side, columns off the carriageway.
    Returns (report, the point where the bridge must stop: the plaza edge on its axis)."""
    d = Vector((end[0] - prev[0], end[1] - prev[1], 0)).normalized()
    o = Vector((end[0], end[1], zf + 1.6)) - d * 12.0
    hit, nrm = rays.cast('aquacity', o, d, 62.0)
    if hit is None:
        return dict(label=label, wall='not found: freestanding on the OSM end'), end
    n = Vector((nrm.x, nrm.y, 0))
    n = n.normalized() if n.length > .1 else -d
    if n.dot(d) > 0:
        n = -n
    F = CS.Frame(hit.x, hit.y, math.degrees(math.atan2(-n.x, n.y)))
    U, V = F.U, F.V
    pu, pd = PLAZA_U, PLAZA_D
    top, edge, sof = b.a(g, 'deck_brick'), b.a(g, _s('edge')), b.a(g, _s('soffit'))
    c = [F.P(-pu, 0.05), F.P(pu, 0.05), F.P(pu, pd), F.P(-pu, pd)]
    top.quad(*[(p[0], p[1], zf) for p in c])
    sof.quad(*[(p[0], p[1], zf - SLAB_T) for p in c[::-1]])
    for p, q in zip(c[1:] + c[:1], c[2:] + c[:2]):
        if p is c[0] and q is c[1]:
            continue
        edge.quad((p[0], p[1], zf - SLAB_T), (q[0], q[1], zf - SLAB_T), (q[0], q[1], zf), (p[0], p[1], zf))
    hw = W_BRIDGE / 2 + .1
    post, rail, gl = b.a(g, _s('post')), b.a(g, _s('rail')), b.a(g, 'glass')
    runs = [[F.P(-pu + .15, .3), F.P(-pu + .15, pd - .15), F.P(-hw, pd - .15)], [F.P(hw, pd - .15), F.P(pu - .15, pd - .15), F.P(pu - .15, .3)]]
    for r in runs:
        K.railing(post, rail, gl, [p[:2] for p in r], zf, spacing=1.8)
    portal(b, g, F, 6.0, zf, depth=.8)
    CD.deck_plaza([p[:2] for p in c], lambda x, y: zf, (U.x, U.y), CD.STATE['rep'].setdefault('decks', {}),
                  gaps=[(*F.P(0, pd)[:2], hw)], slab_t=SLAB_T)    # detail pass 4
    # shop-front bays either side of the entrance: glass on the wall, mullions every 2.4 m, a transom at 2.6 m
    fr = b.a(g, 'alu_frame')
    for s_ in (-1, 1):
        u0, u1 = 4.0, pu - 1.0
        mid = s_ * (u0 + u1) / 2
        G.box(gl, F.P(mid, .04, zf + 1.6), tuple(U * ((u1 - u0) / 2)), tuple(V * .01), (0, 0, 1.6), faces={'+y'})
        G.box(b.a(g, 'downlight'), F.P(mid, .02, zf + 1.6), tuple(U * ((u1 - u0) / 2)), tuple(V * .01), (0, 0, 1.4), faces={'+y'})
        k = u0
        while k <= u1 + .01:
            G.box(fr, F.P(s_ * k, .07, zf + 1.6), tuple(U * .04), tuple(V * .04), (0, 0, 1.6))
            k += 2.4
        G.box(fr, F.P(mid, .07, zf + 2.6), tuple(U * ((u1 - u0) / 2)), tuple(V * .04), (0, 0, .04))
    cols = []
    for uu in (-pu + 2.0, -5.0, 5.0, pu - 2.0):
        p = F.P(uu, pd - 1.3)
        kind, zg = net.surface(p[0], p[1])
        if kind == 'road':
            continue
        zg = 0.0 if zg is None else zg
        G.cyl(b.a(g, _s('col')), p[:2], .4, zg - .2, zf - SLAB_T, n=14, caps=(False, False))
        cols.append((round(p[0], 1), round(p[1], 1), round(zg, 2)))
    stop = F.P(0, pd)[:2]
    return dict(label=label, kind='deck plaza + entrance', wall_hit=(round(hit.x, 2), round(hit.y, 2)), threshold_z=round(zf, 2),
                plaza_corners=[tuple(round(v, 1) for v in p[:2]) for p in c], columns=cols,
                ray_from_osm_end_m=round((Vector((hit.x, hit.y)) - Vector(end)).length, 2)), stop


def portal(b, g, F, w, zf, depth=.8, h=3.0, sign=True):
    """Shallow entrance portal on a wall (frame F: origin on the wall, V out of it): granite jambs and head standing
    depth out, a lit lobby recess behind sliding glass doors (warm back panel, downlight strip, floor), aluminium door
    frames with push bars, a lit sign band over the head and a 1.4 m steel canopy."""
    U, V = F.U, F.V

    def c(u, v, z):
        return F.P(u, v, z)
    gr, fr, gl = b.a(g, 'granite'), b.a(g, 'alu_frame'), b.a(g, 'glass')
    for s_ in (-1, 1):
        G.box(gr, c(s_ * (w / 2 + .2), depth / 2, zf + h / 2 + .2), tuple(U * .2), tuple(V * (depth / 2)), (0, 0, h / 2 + .2))
    G.box(gr, c(0, depth / 2, zf + h + .3), tuple(U * (w / 2 + .4)), tuple(V * (depth / 2)), (0, 0, .3))
    # round 9: dark lobby behind the doors (a lit back panel read as a closed wall from the bridge); lit ceiling strip stays
    G.box(b.a(g, 'interior_dark'), c(0, .03, zf + h / 2), tuple(U * (w / 2)), tuple(V * .02), (0, 0, h / 2), faces={'+y'})
    G.box(b.a(g, 'granite_warm'), c(0, depth / 2, zf + .005), tuple(U * (w / 2)), tuple(V * (depth / 2)), (0, 0, .005), faces={'+z'})
    G.box(b.a(g, 'downlight'), c(0, depth * .45, zf + h - .01), tuple(U * (w / 2 - .3)), tuple(V * .12), (0, 0, .01), faces={'-z'})
    vg = depth - .12
    G.box(gl, c(0, vg, zf + h / 2), tuple(U * (w / 2)), tuple(V * .01), (0, 0, h / 2), faces={'+y', '-y'})
    for uu in (-w / 2, -w / 4, 0.0, w / 4, w / 2):
        G.box(fr, c(uu, vg, zf + h / 2), tuple(U * .04), tuple(V * .05), (0, 0, h / 2))
    G.box(fr, c(0, vg, zf + 2.4), tuple(U * (w / 2)), tuple(V * .05), (0, 0, .04))
    for s_ in (-1, 1):
        G.box(b.a(g, 'stainless'), c(s_ * w / 4, vg + .06, zf + 1.0), tuple(U * (w / 4 - .3)), tuple(V * .02), (0, 0, .02))
    if sign:
        G.box(b.a(g, 'led_cool'), c(0, depth + .01, zf + h + .3), tuple(U * min(w / 2, 2.6)), tuple(V * .01), (0, 0, .18), faces={'+y'})
    G.box(b.a(g, 'steel_white'), c(0, depth + .7, zf + h + .05), tuple(U * (w / 2 + .5)), tuple(V * .7), (0, 0, .06))
    CD.entrance(F, w, zf, depth, h, CD.STATE['rep'].setdefault('entrances', {}))    # detail pass 4: doors, lobby, mat, guide
    return dict(centre=tuple(round(x, 1) for x in c(0, depth, zf)[:2]), threshold_z=round(zf, 3), width=w, depth=depth)


def deck_doors(b, g, rays, report):
    """DECKS' 3F wood deck in the masterplan (scanned in R5): a 6 m open slot between the bay mall and the inland
    mall (v -7.1 .. -1.1, u -73 .. 32.6, z 10.2) and a 4 m cross passage out to the bay face (u 28.6 .. 32.6) by the
    stair tower; R4 had no door on any of it. Portals: the main one at the passage's far end (inland mall wall, on
    the view axis from the seaside bridge), one each side of the passage, three along the slot. The restaurants'
    yellow awnings with terrace tables run along the slot's bay-mall wall (photo: DECKS bay side, Commons
    9490384375, yellow awnings over terrace seating). Returns (deck level, passage u0, u1)."""
    F = decks_frame()
    t = rays.t.get('decks')
    p = F.P(30.6, 20.0)
    hz = t.ray_cast(Vector((p[0], p[1], 30.0)), Vector((0, 0, -1)), 40.0)[0] if t else None
    zd = hz.z if hz is not None and 8.5 < hz.z < 12.0 else Z_DECKS3

    def wall(u, v, d):
        o = Vector((*F.P(u, v)[:2], zd + 1.6))
        hit, nrm = rays.cast('decks', o, d, 40.0)
        return hit
    hu1, hu0 = wall(30.6, 20.0, F.U), wall(30.6, 20.0, -F.U)
    pu0 = F.uv(hu0.x, hu0.y)[0] if hu0 is not None else 28.6
    pu1 = F.uv(hu1.x, hu1.y)[0] if hu1 is not None else 32.6
    pc = (pu0 + pu1) / 2
    hs0, hs1 = wall(0.0, -4.0, -F.V), wall(0.0, -4.0, F.V)
    sv0 = F.uv(hs0.x, hs0.y)[1] if hs0 is not None else -7.1
    sv1 = F.uv(hs1.x, hs1.y)[1] if hs1 is not None else -1.1
    out = []
    a0 = math.degrees(math.atan2(F.U.y, F.U.x))

    def frame_at(u, v, facing):
        x, y = F.P(u, v)[:2]
        return CS.Frame(x, y, a0 + {'+v': 0, '-v': 180, '+u': -90, '-u': 90}[facing])
    specs = [('passage end (main)', pc, sv0, '+v', min(3.6, pu1 - pu0 - .6)),
             ('passage west side', pu0, 18.0, '+u', 2.4), ('passage east side', pu1, 12.0, '-u', 2.4),
             ('slot, bay mall', 8.0, sv1, '-v', 3.6), ('slot, inland mall', -24.0, sv0, '+v', 3.6), ('slot, bay mall west', -52.0, sv1, '-v', 3.6)]
    for nm, u, v, facing, w in specs:
        r = portal(b, g, frame_at(u, v, facing), w, zd, depth=.8 if facing in ('+v', '-v') else .45)
        r['where'] = nm
        out.append(r)
    # awnings + tables along the slot's bay-mall wall (between the portals)
    aw, fr, ch = b.a(g, 'post_guard'), b.a(g, 'steel_white'), b.a(g, 'charcoal')
    Fa = frame_at(0.0, sv1, '-v')                       # Fa.U = -F.U, Fa.V = -F.V; u measured along -F.U from u 0
    n_tab = 0
    for ua, ub in ((-26.0, -12.0), (-4.0, 18.0), (34.0, 46.0)):     # in Fa's u (= -F.u)
        p00, p10 = Fa.P(ua, .05, zd + 3.4), Fa.P(ub, .05, zd + 3.4)
        p01, p11 = Fa.P(ua, 1.8, zd + 2.95), Fa.P(ub, 1.8, zd + 2.95)
        aw.quad(p00, p10, p11, p01)
        aw.quad(p01, p11, p10, p00)
        aw.quad(p01, p11, Fa.P(ub, 1.8, zd + 2.7), Fa.P(ua, 1.8, zd + 2.7))
        for uu in (ua + .3, (ua + ub) / 2, ub - .3):
            G.seg_box(fr, Fa.P(uu, 1.7, zd + 2.95), Fa.P(uu, .05, zd + 2.2), .05, .05)
        k = ua + 1.5
        while k < ub - 1.0:
            q = Fa.P(k, 2.9)
            G.cyl(fr, q[:2], .4, zd + .72, zd + .76, n=12, caps=(True, True))
            G.cyl(ch, q[:2], .05, zd, zd + .72, n=6, caps=(False, False))
            for cs in (-1, 1):
                r_ = Fa.P(k + cs * .7, 2.9)
                G.box(ch, (r_[0], r_[1], zd + .23), tuple(Fa.U * .2), tuple(Fa.V * .2), (0, 0, .23))
            n_tab += 1
            k += 2.8
    # the passage itself: a planter run along its west wall, wall lights every 6 m on both walls, a lit name band over
    # the main portal's axis at the bay end (so the way in reads from the bridge, day and night)
    for v0_, v1_ in ((22.0, 30.0), (33.0, 41.0)):
        G.box(b.a(g, 'granite_warm'), F.P(pu0 + .35, (v0_ + v1_) / 2, zd + .25), tuple(F.U * .35), tuple(F.V * ((v1_ - v0_) / 2)), (0, 0, .25))
        G.box(b.a(g, 'hedge'), F.P(pu0 + .35, (v0_ + v1_) / 2, zd + .62), tuple(F.U * .28), tuple(F.V * ((v1_ - v0_) / 2 - .1)), (0, 0, .12))
    vv = -1.0
    while vv < 43.0:
        for uu, s_ in ((pu0 + .06, 1), (pu1 - .06, -1)):
            G.box(b.a(g, 'downlight'), F.P(uu, vv, zd + 3.2), tuple(F.U * .05), tuple(F.V * .45), (0, 0, .07))
        vv += 6.0
    # step LEDs at the foot of both walls of the passage and the slot (the deck edge reads at night)
    st = b.a(g, 'downlight')
    for uu in (pu0 + .03, pu1 - .03):
        G.box(st, F.P(uu, (sv0 + 44.4) / 2, zd + .1), tuple(F.U * .03), tuple(F.V * ((44.4 - sv0) / 2)), (0, 0, .03))
    for vv_ in (sv0 + .03, sv1 - .03):
        G.box(st, F.P((-72.5 + pu0) / 2, vv_, zd + .1), tuple(F.U * ((pu0 + 72.5) / 2)), tuple(F.V * .03), (0, 0, .03))
    report['deck_level'] = round(zd, 2)
    report['deck_passage_u'] = (round(pu0, 2), round(pu1, 2))
    report['deck_slot_v'] = (round(sv0, 2), round(sv1, 2))
    report['deck_doors'] = out
    report['deck_tables'] = n_tab
    return zd, pu0, pu1


def cut_faces(group, F, u0, u1, v0, v1, z0, z1):
    """Remove the faces of group's meshes lying wholly inside the frame box (the glass screen across the passage
    mouth, where the seaside bridge comes in). Returns the count."""
    import bmesh
    n = 0
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.get('z27_group') != group or o.name.startswith(('ENTRY27', 'FACADE27')):
            continue
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        kill = []
        for f in bm.faces:
            ok = True
            for v in f.verts:
                w_ = mw @ v.co
                uu, vv = F.uv(w_.x, w_.y)
                if not (u0 <= uu <= u1 and v0 <= vv <= v1 and z0 <= w_.z <= z1):
                    ok = False
                    break
            if ok:
                kill.append(f)
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES_ONLY')
            bm.to_mesh(o.data)
            n += len(kill)
        bm.free()
    return n


def slit(group, F, u0, u1, v0, v1, z0, z1):
    """Open a gap in a long wall (R7: the 3F terrace parapet where the seaside bridge lands): the faces of group's
    meshes crossing the frame box are split at u0 and u1, then the pieces wholly inside the box are removed."""
    import bmesh
    n = 0
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.get('z27_group') != group or o.name.startswith(('ENTRY27', 'FACADE27')):
            continue
        mw, mi = o.matrix_world, o.matrix_world.inverted()
        bm = bmesh.new()
        bm.from_mesh(o.data)

        def near(f):
            ws = [mw @ v.co for v in f.verts]
            us, vs = [F.uv(w_.x, w_.y) for w_ in ws], ws
            return (min(p[0] for p in us) < u1 and max(p[0] for p in us) > u0 and min(p[1] for p in us) < v1 and
                    max(p[1] for p in us) > v0 and min(w_.z for w_ in vs) < z1 and max(w_.z for w_ in vs) > z0)
        fs = [f for f in bm.faces if near(f)]
        if not fs:
            bm.free()
            continue
        for uu in (u0, u1):
            co = mi @ Vector((*F.P(uu, 0.0)[:2], 0.0))
            no = (mi.to_3x3() @ Vector((F.U[0], F.U[1], 0.0))).normalized()
            geom = list({e for f in fs for e in f.edges}) + fs + list({v for f in fs for v in f.verts})
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
            fs = [f for f in bm.faces if near(f)]
        bm.to_mesh(o.data)
        bm.free()
    return n + cut_faces(group, F, u0 - .02, u1 + .02, v0, v1, z0, z1)


def seaside(b, g, net, rays, zd, pu0, pu1, empties, report):
    """Route C: DECKS 3F seaside terrace -> bridge over the bay-side street -> 16 risers down to a landing -> 47 risers
    down to Odaiba Seaside Park. OSM puts the bridge at the deck's east end (u 25.7, world frame DECKS_F). R7: with the
    mall turned to face the bay (city_landmarks), the bay face carries the continuous 3F terrace (z 10.3, v 42 .. 50,
    photo: Commons panoramio 2009 from the north, awnings over the terrace tables); the bridge lands on its edge and
    its parapet is opened for the bridge width. (R5 landed it on the cross passage's mouth, which now faces inland.)"""
    F = CS.Frame(*DECKS_F)
    uc, w = 25.7, W_BRIDGE
    t = rays.t.get('decks')
    p = F.P(uc, 46.0)
    h = t.ray_cast(Vector((p[0], p[1], 13.0)), Vector((0, 0, -1)), 6.0)[0] if t else None
    if h is not None and 8.5 < h.z < 12.0:
        zd = h.z
    v_e = 45.6
    v = 42.0
    while v < 60.0 and t is not None:                        # terrace edge: last v with terrace surface at zd
        p = F.P(uc, v)
        h = t.ray_cast(Vector((p[0], p[1], zd + 3)), Vector((0, 0, -1)), 6.0)[0]
        if h is None or abs(h.z - zd) > .3:
            break
        v_e = v
        v += .25
    report['C_parapet_faces_removed'] = slit('decks', F, uc - w / 2, uc + w / 2, v_e - .2, v_e + 2.0, zd + .05, zd + 2.0)
    report['C_terrace'] = dict(z=round(zd, 2), edge_v=round(v_e, 2), u=uc)
    v_b1, nr1 = 74.0, 16
    r1 = (zd - 7.6) / nr1
    v_s1 = v_b1 + nr1 * .30
    v_l1 = v_s1 + 3.8
    zl = zd - nr1 * r1
    pts = [F.P(uc, v_e - .3)[:2], F.P(uc, v_b1)[:2]]
    walk_slab(b, g, pts, [zd, zd], w, 'boards', report.setdefault('C1', {}))
    report['C1'].update(kind='bridge', osm=[704585577], pts=[tuple(round(c, 1) for c in p) for p in pts], z=(round(zd, 2), round(zd, 2)), w=w,
                        a='DECKS 3F 木棧道東端', b='16 級樓梯頂', piers=piers(b, g, net, pts, [zd, zd], w, avoid_end=3.0))
    CR.OPENINGS.append((*F.P(uc, v_e)[:2], zd, w / 2 + .3))
    tr, sd, nos = b.a(g, 'boards'), b.a(g, 'concrete_light'), b.a(g, 'post_guard')
    K.stair(tr, sd, F.P(uc, v_s1)[:2], F.P(uc, v_b1)[:2], w, zl, zd, nr1, nosing_acc=nos)
    G.box(b.a(g, 'boards'), F.P(uc, (v_s1 + v_l1) / 2, zl - .3), tuple(F.U * (w / 2)), tuple(F.V * ((v_l1 - v_s1) / 2)), (0, 0, .3))
    post, rail, gl = b.a(g, 'alu_frame'), b.a(g, 'stainless'), b.a(g, 'glass')
    blocks = Rays._tree([o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == 'blocks'])

    def base(xy):
        # a pier standing over a park kiosk starts on the kiosk's roof, not through it
        h = blocks.ray_cast(Vector((xy[0], xy[1], zl - .7)), Vector((0, 0, -1)), 20.0)[0] if blocks else None
        return h.z if h is not None else -.3
    for s in (-1, 1):
        x = uc + s * (w / 2 - .1)
        K.stair_handrail(rail, F.P(x, v_s1, zl), F.P(x, v_b1, zd), h=1.0, rise=r1)      # round 16: on posts
        for vv in (v_l1 - .4, v_s1 + .2):
            q = F.P(x, vv)[:2]
            G.cyl(b.a(g, 'concrete_light'), q, .3, base(q), zl - .6, n=10, caps=(False, False))
    K.railing(post, rail, gl, [F.P(uc + w / 2 - .1, v_s1)[:2], F.P(uc + w / 2 - .1, v_l1 - .1)[:2], F.P(uc - w / 2 + 3.1, v_l1 - .1)[:2]], zl, h=1.1, spacing=1.5)
    # 47 risers down to the park along -u from the landing's west side
    kind, zg = net.surface(*F.P(uc - w / 2 - 14.1, (v_s1 + v_l1) / 2)[:2])
    zg = 0.0 if zg is None else zg
    nr2 = 47
    run2 = nr2 * .30
    uf = uc - w / 2 - run2
    vm = (v_s1 + v_l1) / 2 + .3
    K.stair(tr, sd, F.P(uf, vm)[:2], F.P(uc - w / 2, vm)[:2], 3.0, zg, zl, nr2, nosing_acc=nos)
    for s in (-1, 1):
        K.stair_handrail(rail, F.P(uf, vm + s * 1.45, zg), F.P(uc - w / 2, vm + s * 1.45, zl), h=1.0,
                         rise=(zl - zg) / nr2)                                                          # round 16: on posts
    for uu in (uc - w / 2 - run2 / 3, uc - w / 2 - 2 * run2 / 3):
        zz = zg + (zl - zg) * (uu - uf) / run2
        G.cyl(b.a(g, 'concrete_light'), F.P(uu, vm)[:2], .25, zg - .2, zz - .5, n=10, caps=(False, False))
    report['C2'] = dict(kind='stairs', osm=[1120342629], risers=nr1, riser_m=round(r1, 3), z=(round(zd, 2), round(zl, 2)), w=w,
                        pts=[tuple(round(c, 1) for c in F.P(uc, v_b1)[:2]), tuple(round(c, 1) for c in F.P(uc, v_s1)[:2])],
                        a='天橋 C1', b='中間平台')
    report['C3'] = dict(kind='stairs', osm=[704585578], risers=nr2, riser_m=round((zl - zg) / nr2, 3), z=(round(zl, 2), round(zg, 2)), w=3.0,
                        pts=[tuple(round(c, 1) for c in F.P(uc - w / 2, vm)[:2]), tuple(round(c, 1) for c in F.P(uf, vm)[:2])],
                        a='中間平台', b='台場海濱公園步道（地面）')
    # trees / lamps under the bridge and the stairs move off
    drop = []
    for e in list(empties):
        uu, vv = F.uv(*e['loc'][:2])
        if (uc - w / 2 - 1.5 <= uu <= uc + w / 2 + 1.5 and v_e - 1 <= vv <= v_l1 + 1.5) or (uf - 1.5 <= uu <= uc and vm - 3 <= vv <= vm + 3):
            CS._drop(empties, e)
            drop.append(e['name'])
    report['C_trees_lamps_moved_off'] = drop


def build(M, coll, empties):
    """Builds LINK27 (tagged z27_group 'links'); returns the report (segments for the route map, doors, checks)."""
    G.set_grid(0.0, (0.0, 0.0))
    b = K.B(M)
    g = G_LINK
    net = Ground()
    rays = Rays(('aquacity', 'decks'))
    rep = dict(segments={})
    p1 = promenade_link()
    for spec in ROUTES:
        pts = list(spec['pts'])
        z0, z1 = spec['z']
        r = rep['segments'].setdefault(spec['key'], {})
        doors = []
        _STYLE['cur'] = 'b1' if spec['route'] == 'B' else 'pd'
        if spec.get('door') == 'aquacity':
            pr, stop = aqua_plaza(b, g, rays, net, pts[-1], pts[-2], z1, spec['b'])
            pts[-1] = stop
            doors.append(pr)
        elif spec.get('door') == 'both':
            mid = _lerp(pts[0], pts[-1], .5)
            pa, sa = door(b, g, rays, 'aquacity', pts[0], mid, z0, spec['a'])
            pb, sb = door(b, g, rays, 'decks', pts[-1], mid, z1, spec['b'])
            pts = [sa, sb]
            doors += [pa, pb]
        zs = _zs(pts, z0, z1)
        if spec['key'] == 'A3':
            # round 10: A3 is a walk line across the West Promenade deck (W1), not a railed strip of its own
            r.update(kind='deck', route='A', osm=spec['osm'], w=spec['w'], z=(round(z0, 2), round(z1, 2)),
                     pts=[tuple(round(c, 1) for c in p) for p in pts], a=spec['a'], b=spec['b'], doors=[],
                     slope=round((z1 - z0) / max(_length(pts), .1), 4), piers=[], on='W1', trees_lamps_moved_off=[])
            continue
        # ground pass (2026-12-13): the plain white 'slabs' decks read as one blank sheet; Daiba-side decks (routes A / P)
        # take the station deck's red-brown pavers, bridges and the AQUA <-> DECKS link granite slabs
        top_role = 'deck_brick' if spec['kind'] == 'deck' and spec['route'] in ('A', 'P') else 'deck_granite'
        walk_slab(b, g, pts, zs, spec['w'], top_role, r)
        if spec['kind'] == 'bridge':
            joint_plate(b, g, pts[0], pts[1], spec['w'], zs[0])
            joint_plate(b, g, pts[-1], pts[-2], spec['w'], zs[-1])
        r.update(kind=spec['kind'], route=spec['route'], osm=spec['osm'], w=spec['w'], z=(round(z0, 2), round(z1, 2)),
                 pts=[tuple(round(c, 1) for c in p) for p in pts], a=spec['a'], b=spec['b'], doors=doors,
                 slope=round((z1 - z0) / max(_length(pts), .1), 4),
                 piers=piers(b, g, net, pts, zs, spec['w'], avoid_end=3.0 if spec['kind'] == 'bridge' else 1.0))
        drop = []
        Lp, Rp = G.strip_edges(pts, spec['w'] + 2.0, 0.0)
        poly = [(p[0], p[1]) for p in Lp + Rp[::-1]]
        for e in list(empties):
            if G.point_in_poly(e['loc'][:2], poly):
                CS._drop(empties, e)
                drop.append(e['name'])
        r['trees_lamps_moved_off'] = drop
    # round 10: W1, the West Promenade deck; route P1 (round 8, the marine bridge carried on to A3) is now a walk line on it
    _STYLE['cur'] = 'pd'
    wp_deck(b, g, net, empties, rep['segments'].setdefault('W1', {}))
    _STYLE['cur'] = None
    zf = wp_plane()
    joint_plate(b, g, P1_START, p1['pts'][1], W_BRIDGE, zf(*P1_START))      # marine bridge end -> W1
    r = rep['segments'].setdefault('P1', {})
    zs = [zf(*p) for p in p1['pts']]
    r.update(kind='deck', route='P', osm=[682445873], w=W_BRIDGE, z=tuple(round(v, 2) for v in zs),
             pts=[tuple(round(c, 1) for c in p) for p in p1['pts']], a='West Promenade 橋（海濱公園環形木棧道）南端',
             b='甲板 A3 西北緣（台場站 ↔ AQUA CiTY）', meets_a3_deg=p1['meets_a3_deg'],
             slope=round((zs[1] - zs[0]) / max(_length(p1['pts']), .1), 4), piers=[], on='W1', trees_lamps_moved_off=[])
    zd, pu0, pu1 = deck_doors(b, g, rays, rep)
    seaside(b, g, net, rays, zd, pu0, pu1, empties, rep['segments'])
    parts = [(gg, ro, a) for (gg, ro), a in b.parts.items() if a.f]
    ob = K.merged_mesh(g, parts, M, coll, None)
    ob['z27_group'] = 'links'
    rep['tris'] = sum(a.count_tris() for _, _, a in parts)
    # clearance: the slab soffit over the streets it crosses
    rep['clear_over_road_m'] = {}
    for k, s in rep['segments'].items():
        if not isinstance(s, dict) or s.get('kind') != 'bridge':
            continue
        lo = None
        pts = s['pts']
        zs = _zs(pts, *s['z'])
        for i in range(len(pts) - 1):
            for j in range(21):
                p = _lerp(pts[i], pts[i + 1], j / 20)
                kind, zg = net.surface(*p)
                if kind == 'road' and zg is not None:
                    z = zs[i] + (zs[i + 1] - zs[i]) * j / 20 - SLAB_T
                    lo = z - zg if lo is None else min(lo, z - zg)
        rep['clear_over_road_m'][k] = None if lo is None else round(lo, 2)
    poly, lo = wp_outline()[0], None
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    for i in range(int(min(xs)), int(max(xs)) + 1, 2):
        for j in range(int(min(ys)), int(max(ys)) + 1, 2):
            if G.point_in_poly((i, j), poly):
                kind, zg = net.surface(i, j)
                if kind == 'road' and zg is not None:
                    lo = min(lo, zf(i, j) - SLAB_T - zg) if lo is not None else zf(i, j) - SLAB_T - zg
    rep['clear_over_road_m']['W1'] = None if lo is None else round(lo, 2)
    return ob, rep
