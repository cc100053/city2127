"""Environment pass 2 (2026-12-14): the far view of the 2027 city (odaiba2027_backdrop.glb, preview collection).

Low-cost silhouettes at their real places so the horizon is not empty: the bay-shore skyline clusters (Shiodome,
Hamamatsucho, Shibaura / Tamachi, Shinagawa, Tennozu, Kachidoki / Harumi, Tsukishima, Toyosu, Toranomon / Azabudai,
Shinjuku far off), Tokyo Tower, Tokyo Skytree, the Rainbow Bridge (towers 126 m, main span 570 m, double deck) and
the container cranes of the Aomi and Oi terminals. Positions are WGS84 -> model metres through the same Web-Mercator
tiles the GSI orthophoto overlay uses (R10 / pass 2 georeference: model metres = ground metres, north = +Y).
Atmospheric perspective is baked: each face's colour leans to the horizon haze with distance (1 - exp(-d / 5.5 km)).
Not part of the three city GLBs (their spec checks): its own file, like the tree / prop libraries. Building heights are
the published heights of the named towers; the clusters' other towers are 0.6-1.0 of the cluster's typical height,
seeded per cluster, each a stepped block with a crown (no random white boxes in the city: only beyond 1.5 km).
"""
import math
import random

import bpy

import z27_geom as G
import z27_kit as K

S = 124.26043531782595                       # z18 tile metres at this latitude (gsi index.json)
TX0, TY0, X0, Y0 = 232848, 103273, -559.6048491490025, 293.4627325614312
HAZE = (.70, .76, .84)                        # horizon colour, linear-ish 0..1 (matches the preview sky ramp low end)


def xy(lat, lon):
    n = 2 ** 18
    tx = (lon + 180.0) / 360.0 * n
    ty = (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * n
    return X0 + (tx - TX0) * S, Y0 - (ty - TY0) * S


# (name, lat, lon, radius m, n towers, typical h, tone)
CLUSTERS = [
    ('shiodome', 35.6645, 139.7605, 260, 14, 175, '#B7BEC6'),
    ('hamamatsucho', 35.6552, 139.7575, 220, 9, 150, '#C2C6CB'),
    ('shibaura_tamachi', 35.6455, 139.7500, 320, 12, 140, '#BCC2C8'),
    ('shinagawa', 35.6290, 139.7420, 300, 12, 135, '#B9BFC6'),
    ('tennozu', 35.6215, 139.7505, 200, 8, 110, '#C5C8CC'),
    ('kachidoki_harumi', 35.6570, 139.7780, 320, 12, 175, '#C9CCCE'),
    ('tsukishima', 35.6640, 139.7840, 260, 9, 160, '#C6C9CB'),
    ('toyosu', 35.6545, 139.7955, 330, 12, 160, '#C8CBCD'),
    ('toranomon', 35.6665, 139.7470, 260, 8, 190, '#B4BBC4'),
    ('shinjuku', 35.6905, 139.6945, 420, 12, 210, '#AEB6C0'),
    ('ariake_far', 35.6340, 139.7950, 300, 8, 90, '#CBCDCE'),
]
LANDMARKS = [
    # (name, lat, lon, kind, height)
    ('tokyo_tower', 35.65858, 139.74543, 'lattice', 333.0),
    ('skytree', 35.71006, 139.81070, 'mast', 634.0),
    ('azabudai_hills', 35.66040, 139.73990, 'tower', 330.0),
    ('toranomon_hills', 35.66690, 139.74950, 'tower', 255.0),
    ('wtc_hamamatsucho', 35.65560, 139.75710, 'tower', 235.0),
    ('kachidoki_the_tower', 35.65900, 139.77620, 'tower', 199.0),
]
# Rainbow Bridge: the two towers (WGS84, from the bridge's published centre 35.6364 N 139.7636 E and its NW-SE line)
RAINBOW = ((35.6385, 139.7604), (35.6343, 139.7658))
# container cranes: (lat, lon) of the first crane, step (dlat, dlon), count, boom bearing (deg)
CRANES = [((35.6168, 139.7792), (-.0009, .0002), 6, 120.0),      # Aomi container terminal
          ((35.6100, 139.7690), (-.0011, -.0001), 8, 95.0)]      # Oi container terminal (east quay)


def _hex(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def haze(rgb, d):
    k = 1.0 - math.exp(-d / 5500.0)
    return tuple(c * (1 - k) + hz * k for c, hz in zip(rgb, HAZE))


def build(M, coll):
    """One merged object per distance band (near < 3 km, far), roles = haze-baked tints on z27_paint."""
    rnd = random.Random(127)
    roles = {}

    def role(rgb, d):
        c = haze(rgb, d)
        key = tuple(round(v * 32) for v in c)
        if key not in roles:
            nm = f'bk_{len(roles)}'
            M.role(nm, 'z27_paint', tuple(k / 32 for k in key))
            roles[key] = nm
        return roles[key]
    b = K.B(M)
    rep = dict(towers=0, landmarks=0, cranes=0)

    def tower(x, y, w, dpt, h, rgb, rot):
        d = math.hypot(x, y)
        cr, sr = math.cos(rot), math.sin(rot)
        tiers = [(0.0, h * .72, 1.0), (h * .72, h * .93, .82), (h * .93, h, .55)]
        for z0, z1, k in tiers:
            pts = [(x + (sx * w * k) * cr - (sy * dpt * k) * sr, y + (sx * w * k) * sr + (sy * dpt * k) * cr)
                   for sx, sy in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]
            acc_side = b.a('bk', role(tuple(c * .92 for c in rgb), d))
            acc_top = b.a('bk', role(tuple(c * 1.0 for c in rgb), d))
            G.prism(acc_side, pts, z0, z1, top=True, top_acc=acc_top)
    for name, lat, lon, rad, n, hh, tone in CLUSTERS:
        cx, cy = xy(lat, lon)
        rgb = _hex(tone)
        # the made ground the towers stand on (r1: the clusters floated on the bay), an irregular low plate
        dg_ = math.hypot(cx, cy)
        ring = [(cx + rad * 1.8 * (1 + .18 * math.sin(3 * t + rad)) * math.cos(t), cy + rad * 1.8 * (1 + .18 * math.sin(3 * t + rad)) * math.sin(t))
                for t in [2 * math.pi * i / 16 for i in range(16)]]
        G.prism(b.a('bk', role(_hex('#8F948C'), dg_)), ring, -1.0, 1.5, top=True)
        for i in range(n):
            a, r = rnd.uniform(0, 6.283), rad * math.sqrt(rnd.random())
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            h = hh * rnd.uniform(.55, 1.0)
            w = rnd.uniform(28, 55)
            tower(x, y, w, w * rnd.uniform(.6, 1.0), h, tuple(c * rnd.uniform(.9, 1.04) for c in rgb), rnd.uniform(0, 1.5))
            rep['towers'] += 1
        # low mid-rise fabric round the towers
        for i in range(n * 2):
            a, r = rnd.uniform(0, 6.283), rad * 1.4 * math.sqrt(rnd.random())
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            tower(x, y, rnd.uniform(40, 90), rnd.uniform(30, 60), rnd.uniform(25, 55), tuple(c * .95 for c in rgb), rnd.uniform(0, 1.5))
    for name, lat, lon, kind, h in LANDMARKS:
        x, y = xy(lat, lon)
        d = math.hypot(x, y)
        if kind == 'lattice':                  # Tokyo Tower: tapering square frustum, orange with white bands
            for z0, z1, w0, w1, col in ((0, 120, 80, 30, '#D2522C'), (120, 125, 30, 29, '#E8E6E0'), (125, 223, 29, 13, '#D2522C'),
                                        (223, 250, 13, 10, '#E8E6E0'), (250, 333, 10, 1.5, '#D2522C')):
                acc = b.a('bk', role(_hex(col), d))
                for i in range(4):
                    a0, a1 = math.pi / 4 + i * math.pi / 2, math.pi / 4 + (i + 1) * math.pi / 2
                    p = [(x + w0 * .7 * math.cos(a0), y + w0 * .7 * math.sin(a0), z0), (x + w0 * .7 * math.cos(a1), y + w0 * .7 * math.sin(a1), z0),
                         (x + w1 * .7 * math.cos(a1), y + w1 * .7 * math.sin(a1), z1), (x + w1 * .7 * math.cos(a0), y + w1 * .7 * math.sin(a0), z1)]
                    acc.face(p)
        elif kind == 'mast':                   # Skytree: slim tapering shaft, two observation decks
            acc = b.a('bk', role(_hex('#C9D0D6'), d))
            G.cyl(acc, (x, y), 34, 0, 350, n=10, r1=16)
            G.cyl(acc, (x, y), 22, 340, 360, n=10)
            G.cyl(acc, (x, y), 16, 360, 440, n=10, r1=12)
            G.cyl(acc, (x, y), 15, 440, 455, n=10)
            G.cyl(acc, (x, y), 9, 455, h, n=8, r1=2)
        else:
            tower(x, y, 55, 50, h, _hex('#AFB8C2'), rnd.uniform(0, 1.5))
        rep['landmarks'] += 1
    # Rainbow Bridge
    (a_lat, a_lon), (b_lat, b_lon) = RAINBOW
    ax, ay = xy(a_lat, a_lon)
    bx_, by_ = xy(b_lat, b_lon)
    d = math.hypot((ax + bx_) / 2, (ay + by_) / 2)
    white, deck = b.a('bk', role(_hex('#E6E8E8'), d)), b.a('bk', role(_hex('#C8CCCE'), d))
    ux, uy = (bx_ - ax), (by_ - ay)
    L = math.hypot(ux, uy)
    ux, uy = ux / L, uy / L
    nx, ny = -uy, ux
    for tx, ty in ((ax, ay), (bx_, by_)):
        for s in (-1, 1):
            G.box(white, (tx + nx * 11 * s, ty + ny * 11 * s, 63), (2.5, 0, 0), (0, 2.5, 0), (0, 0, 63))
        G.box(white, (tx, ty, 120), (nx * 13, ny * 13, 0), (ux * 2.5, uy * 2.5, 0), (0, 0, 3))
        G.box(white, (tx, ty, 58), (nx * 13, ny * 13, 0), (ux * 2.5, uy * 2.5, 0), (0, 0, 3))
    ex = 285.0                                  # side spans
    p0 = (ax - ux * ex, ay - uy * ex)
    p1 = (bx_ + ux * ex, by_ + uy * ex)
    for z in (52.0, 44.0):
        G.seg_box(deck, (p0[0], p0[1], z), (p1[0], p1[1], z), 28.0, 2.0)
    G.seg_box(deck, (p0[0], p0[1], 48.0), (p1[0], p1[1], 48.0), 26.0, 8.0, faces={'+y', '-y'})     # truss faces
    for s in (-1, 1):                           # main cables: catenary through the tower tops
        pts = []
        for i in range(25):
            t = i / 24
            x = p0[0] + (p1[0] - p0[0]) * t
            y = p0[1] + (p1[1] - p0[1]) * t
            along = t * (L + 2 * ex) - ex
            if along < 0:
                z = 126 - (126 - 54) * (-along / ex)
            elif along > L:
                z = 126 - (126 - 54) * ((along - L) / ex)
            else:
                q = along / L
                z = 60 + 66 * (2 * q - 1) ** 2
            pts.append((x + nx * 11 * s, y + ny * 11 * s, z))
        G.tube(white, pts, .8, n=4, caps=False)
    for i in range(3):                          # approach piers
        for p in (p0, p1):
            q = (p[0] - ux * 90 * (i + 1) * (1 if p is p0 else -1), p[1] - uy * 90 * (i + 1) * (1 if p is p0 else -1))
            G.box(deck, (q[0], q[1], 26 - i * 7), (3, 0, 0), (0, 3, 0), (0, 0, 26 - i * 7))
    # container cranes
    for (lat0, lon0), (dla, dlo), n, brg in CRANES:
        for i in range(n):
            x, y = xy(lat0 + dla * i, lon0 + dlo * i)
            d = math.hypot(x, y)
            red, wht = b.a('bk', role(_hex('#C0473B'), d)), b.a('bk', role(_hex('#E4E4E0'), d))
            ba = math.radians(90 - brg)
            bu, bv = (math.cos(ba), math.sin(ba)), (-math.sin(ba), math.cos(ba))
            for su in (-1, 1):
                for sv in (-1, 1):
                    G.seg_box(red if i % 2 else wht, (x + bu[0] * 9 * su + bv[0] * 12 * sv, y + bu[1] * 9 * su + bv[1] * 12 * sv, 0),
                              (x + bu[0] * 6 * su + bv[0] * 12 * sv, y + bu[1] * 6 * su + bv[1] * 12 * sv, 48), 1.6, 1.6)
            G.seg_box(red if i % 2 else wht, (x - bu[0] * 40, y - bu[1] * 40, 46), (x + bu[0] * 60, y + bu[1] * 60, 46), 3.0, 4.0)
            G.seg_box(red if i % 2 else wht, (x, y, 46), (x, y, 66), 2.0, 2.0)
            rep['cranes'] += 1
    parts = [(g, r, acc) for (g, r), acc in b.parts.items() if acc.f]
    ob = K.merged_mesh('BACK27_skyline', parts, M, coll, None)
    rep['tris'] = sum(acc.count_tris() for _g, _r, acc in parts)
    return ob, rep
