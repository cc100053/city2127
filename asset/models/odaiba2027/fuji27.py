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

FP = 4.95                         # floor pitch, local metres
ROOF = 25 * FP                    # 123.75
PODIUM_TOP = 21.0
WEST = (-66.111, -45.0)           # west tower x (west face on the HAL223 glass, world X -51.0)
EAST = (21.0, 64.0)               # east tower x (the corner piers at x 64 stand half proud)
DEPTH = (-21.0, 79.0)             # tower z (bay face north at -21)
PIERS = [(x, z) for x in (-68.0, 64.0) for z in (-12.0, 70.0)]
SPHERE_C, SPHERE_R = (-18.0, 100.0, 23.0), 28.0
HAL_C = (-66.111, 105.926, 16.0)  # local centre of the HAL223 window (= world HAL223)
HAL_W, HAL_H = 9.0 / 1.35, 4.5 / 1.35   # 9.0 x 4.5 m world opening (spec: at least 8 x 4, no mullion)
# sky corridors across the void (z0, z1, y0, y1): the bay face keeps its top open so the sphere crown reads from the hero
CORRIDORS = [(-21.0, -3.0, 62.0, 71.0), (61.0, 79.0, 41.0, 50.0), (61.0, 79.0, 62.0, 71.0), (61.0, 79.0, 112.0, ROOF)]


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


def tower(b, x0, x1, west_hole=False):
    curt = b.a('FUJI27_towers', 'fuji_curtain')
    y0, y1 = PODIUM_TOP, ROOF
    keep = {'+x', '+z', '-z'} | (set() if west_hole else {'-x'})
    lbox(curt, x0, x1, y0, y1, DEPTH[0], DEPTH[1], wfaces(keep))
    lbox(b.a('FUJI27_towers', 'concrete_light'), x0, x1, y1 - .01, y1, DEPTH[0], DEPTH[1], wfaces({'+y'}))
    if west_hole:
        hz0, hz1 = HAL_C[2] - HAL_W / 2, HAL_C[2] + HAL_W / 2
        hy0, hy1 = HAL_C[1] - HAL_H / 2, HAL_C[1] + HAL_H / 2
        wall_west(curt, x0, DEPTH[0], hz0, y0, y1)
        wall_west(curt, x0, hz1, DEPTH[1], y0, y1)
        wall_west(curt, x0, hz0, hz1, y0, hy0)
        wall_west(curt, x0, hz0, hz1, hy1, y1)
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
    # parapet and roof plant
    par = b.a('FUJI27_towers', 'panel_grey')
    for (a0, a1, c0, c1) in ((x0, x1, DEPTH[0], DEPTH[0] + .6), (x0, x1, DEPTH[1] - .6, DEPTH[1]),
                             (x0, x0 + .6, DEPTH[0], DEPTH[1]), (x1 - .6, x1, DEPTH[0], DEPTH[1])):
        lbox(par, a0, a1, y1, y1 + 1.4, c0, c1)
    for k in range(3):
        cx = x0 + (x1 - x0) * (.25 + .25 * k)
        lbox(par, cx - 2.5, cx + 2.5, y1, y1 + 3.2, 30 + 12 * k - 4, 30 + 12 * k + 4)


def grid(b, x0, x1, west_hole=False):
    """Aluminium floor bands and mullions on a tower, the heavier frame every three floors and every fourth bay."""
    fr = b.a('FUJI27_frame', 'alu_frame')
    hz0, hz1 = HAL_C[2] - HAL_W / 2 - .3, HAL_C[2] + HAL_W / 2 + .3
    hy0, hy1 = HAL_C[1] - HAL_H / 2 - .3, HAL_C[1] + HAL_H / 2 + .3
    for k in range(5, 26):
        y = k * FP
        heavy = k % 3 == 0
        t, d = (.9, 1.1) if heavy else (.32, .55)
        lbox(fr, x0 - d, x1 + d, y - t / 2, y + t / 2, DEPTH[0] - d, DEPTH[0])
        lbox(fr, x0 - d, x1 + d, y - t / 2, y + t / 2, DEPTH[1], DEPTH[1] + d)
        lbox(fr, x1, x1 + d, y - t / 2, y + t / 2, DEPTH[0], DEPTH[1])
        if west_hole and hy0 < y < hy1:
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, DEPTH[0], hz0)
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, hz1, DEPTH[1])
        else:
            lbox(fr, x0 - d, x0, y - t / 2, y + t / 2, DEPTH[0], DEPTH[1])

    def mullions(along, fixed, a0, a1, n, face):
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            heavy = i % 4 == 0
            w, d = (1.0, 1.1) if heavy else (.28, .5)
            if along == 'x':
                zz = (fixed - d, fixed) if face < 0 else (fixed, fixed + d)
                lbox(fr, a - w / 2, a + w / 2, PODIUM_TOP, ROOF, *zz)
            else:
                xx = (fixed - d, fixed) if face < 0 else (fixed, fixed + d)
                if west_hole and face < 0 and hz0 < a < hz1:
                    lbox(fr, *xx, PODIUM_TOP, hy0, a - w / 2, a + w / 2)
                    lbox(fr, *xx, hy1, ROOF, a - w / 2, a + w / 2)
                else:
                    lbox(fr, *xx, PODIUM_TOP, ROOF, a - w / 2, a + w / 2)
    nx = max(4, round((x1 - x0) / 3.5))
    mullions('x', DEPTH[0], x0, x1, nx, -1)
    mullions('x', DEPTH[1], x0, x1, nx, 1)
    mullions('z', x0, DEPTH[0], DEPTH[1], 30, -1)
    mullions('z', x1, DEPTH[0], DEPTH[1], 30, 1)


def corridors(b):
    for (z0, z1, y0, y1) in CORRIDORS:
        x0, x1 = WEST[1], EAST[0]
        lbox(b.a('FUJI27_corridors', 'fuji_curtain'), x0, x1, y0 + .9, y1 - .9, z0 + .4, z1 - .4, wfaces({'+z', '-z'}))
        lbox(b.a('FUJI27_corridors', 'concrete_light'), x0, x1, y1 - .9, y1, z0, z1, wfaces({'+y', '+z', '-z'}))
        lbox(b.a('FUJI27_corridors', 'concrete_light'), x0, x1, y0, y0 + .9, z0, z1, wfaces({'-y', '+z', '-z'}))
        fr = b.a('FUJI27_frame', 'alu_frame')
        n = 8
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            for zf, d in ((z0, -1), (z1, 1)):
                zz = (zf - 1.0, zf) if d < 0 else (zf, zf + 1.0)
                lbox(fr, x - .5, x + .5, y0, y1, *zz)
        for zf, d in ((z0, -1), (z1, 1)):
            zz = (zf - 1.0, zf) if d < 0 else (zf, zf + 1.0)
            for yy in (y0, (y0 + y1) / 2, y1 - .9):
                lbox(fr, x0, x1, yy, yy + .9, *zz)


def sphere(b):
    c = civic(*SPHERE_C)
    r = SPHERE_R * 1.35
    ti = b.a('FUJI27_sphere', 'fuji_titan')
    nu, nv = 48, 24
    ring = lambda j, rr=r: [(c[0] + rr * math.sin(math.pi * j / nv) * math.cos(2 * math.pi * i / nu),
                             c[1] + rr * math.sin(math.pi * j / nv) * math.sin(2 * math.pi * i / nu),
                             c[2] - rr * math.cos(math.pi * j / nv)) for i in range(nu)]
    rings = [ring(j) for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            k = (i + 1) % nu
            a, bb, cc, d = rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]
            if j == 0:
                ti.tri(a, cc, d)
            elif j == nv - 1:
                ti.tri(a, bb, cc)
            else:
                ti.quad(a, bb, cc, d)
    sm = b.a('FUJI27_sphere', 'alu_seam')
    for j in range(3, nv, 3):
        pts = ring(j, r + .08)
        G.tube(sm, pts + pts[:1], .16, n=4, caps=False)
    for i in range(0, nu, 4):
        pts = [(c[0] + (r + .08) * math.sin(math.pi * j / nv) * math.cos(2 * math.pi * i / nu),
                c[1] + (r + .08) * math.sin(math.pi * j / nv) * math.sin(2 * math.pi * i / nu),
                c[2] - (r + .08) * math.cos(math.pi * j / nv)) for j in range(1, nv)]
        G.tube(sm, pts, .16, n=4, caps=False)
    # carrying structure: the transfer beam to the bay corridor, struts to the east tower and the rear corridor
    st = b.a('FUJI27_frame', 'alu_frame')
    sx, sy, sz = SPHERE_C
    for a, bb, w in (((EAST[0], 100.0, -12.0), (-18.0, 100.0, -1.0), 2.6), ((sx + SPHERE_R - 1, sy, sz), (EAST[0], sy, sz), 3.2),
                     ((sx, sy, sz + SPHERE_R - 1), (sx, sy, 61.0), 3.2), ((sx - SPHERE_R + 1, sy, sz), (WEST[1], sy, sz), 3.2),
                     ((sx, sy + SPHERE_R - 2, sz), (sx, ROOF, sz), 2.4)):
        G.seg_box(st, civic(*a), civic(*bb), w * 1.35, w * .7 * 1.35)


def podium(b):
    lbox(b.a('FUJI27_podium', 'granite'), -79.0, 75.0, 0.0, .4, -23.0, 81.0, wfaces({'+y', '+x', '-x', '+z', '-z'}))
    lbox(b.a('FUJI27_podium', 'fuji_curtain'), -74.0, 70.0, .4, 7.0, -18.0, 76.0, wfaces({'+x', '-x', '+z', '-z'}))
    lbox(b.a('FUJI27_podium', 'fuji_curtain'), -77.0, 73.0, 7.0, PODIUM_TOP, -21.0, 79.0, wfaces({'+x', '-x', '+z', '-z', '-y'}))
    lbox(b.a('FUJI27_podium', 'granite'), -77.0, 73.0, PODIUM_TOP - .01, PODIUM_TOP, -21.0, 79.0, wfaces({'+y'}))
    fr = b.a('FUJI27_frame', 'alu_frame')
    for y in (7.0, 7 + FP, 7 + 2 * FP):
        lbox(fr, -77.6, 73.6, y - .3, y + .3, -21.6, 79.6, wfaces({'+x', '-x', '+z', '-z', '+y'}))
    # 7th-floor terrace on the bay side, with its railing and planters
    lbox(b.a('FUJI27_podium', 'granite'), -58.0, 42.0, PODIUM_TOP - 1.0, PODIUM_TOP, -32.0, -21.0)
    rail = b.a('FUJI27_podium', 'glass_tint')
    a, bb = civic(-58.0, PODIUM_TOP, -31.8), civic(42.0, PODIUM_TOP, -31.8)
    rail.quad((a[0], a[1], a[2] + .1), (bb[0], bb[1], bb[2] + .1), (bb[0], bb[1], bb[2] + 1.4), (a[0], a[1], a[2] + 1.4))
    rail.quad((bb[0], bb[1], bb[2] + .1), (a[0], a[1], a[2] + .1), (a[0], a[1], a[2] + 1.4), (bb[0], bb[1], bb[2] + 1.4))
    for x in range(-52, 40, 14):
        lbox(b.a('FUJI27_podium', 'hedge'), x, x + 7, PODIUM_TOP, PODIUM_TOP + .9, -30.5, -27.0)
    # ground-floor columns under the podium edge
    for x in range(-70, 72, 12):
        for z in (-19.5, 77.5):
            lbox(fr, x - .6, x + .6, .4, 7.0, z - .6, z + .6)


def escalator(b):
    """The outdoor escalator tube from the plaza (east) up to the 7th-floor terrace."""
    a, bb = civic(70.0, .4, -27.5), civic(10.0, PODIUM_TOP, -27.5)
    tube = b.a('FUJI27_escalator', 'glass_tint')
    G.seg_box(tube, (a[0], a[1], a[2] + 2.6), (bb[0], bb[1], bb[2] + 2.6), 6.0, 4.6, faces={'+y', '-y', '+z'})
    fr = b.a('FUJI27_escalator', 'alu_frame')
    G.seg_box(fr, (a[0], a[1], a[2] + .3), (bb[0], bb[1], bb[2] + .3), 6.4, .9)
    for f in (.12, .37, .62, .87):
        p = tuple(a[i] + (bb[i] - a[i]) * f for i in range(3))
        G.box(fr, (p[0], p[1], p[2] / 2), (.5, 0, 0), (0, .5, 0), (0, 0, p[2] / 2))


def piers(b):
    fr = b.a('FUJI27_frame', 'alu_frame')
    for x, z in PIERS:
        lbox(fr, x - 4.5, x + 4.5, .4, ROOF + 1.5, z - 4.5, z + 4.5)


def build(M, coll):
    """Builds the FUJI27_ objects into coll; returns (objects, stats)."""
    G.set_grid(0.0, (0.0, 0.0))
    b = K.B(M)
    podium(b)
    tower(b, *WEST, west_hole=True)
    tower(b, *EAST)
    grid(b, *WEST, west_hole=True)
    grid(b, *EAST)
    piers(b)
    corridors(b)
    sphere(b)
    escalator(b)
    groups = {}
    for (g, role), acc in b.parts.items():
        if acc.f:
            groups.setdefault(g, []).append((g, role, acc))
    obs = []
    for g, parts in sorted(groups.items()):
        ob = K.merged_mesh(g, parts, M, coll, None)
        obs.append(ob)
    import bpy
    e = bpy.data.objects.new('FUJI27_HAL223', None)
    e.empty_display_type = 'SINGLE_ARROW'
    e.empty_display_size = 6.0
    e.location = HAL223          # identity rotation: the Empty's -X is world -X, out of the west window (spec)
    e['facing'] = '-X (west) out of the window; window 9.0 m wide x 4.5 m high, no mullion; 3 m clear behind'
    coll.objects.link(e)
    obs.append(e)
    return obs
