"""Q06-C strata tower (design .dream-loop/q06c/Q06-C_Design.md v1.0, target 増築されたお台場のオフィスビル.png, 2026-11-30):
a whole 2020s stone office block kept as it is, with one layer added per era on top, each wider and lighter than the one
below: a dark 2050 ribbon-window layer on a transfer band, a white 2080 layer of planted terraces, a 2120 roof of thin
columns under a paper-thin plate, and four crane drones lowering the next slab onto joint posts.

Building only (owner 2026-11-30, «背景はいらない。建物だけでいい»): no forecourt paving, trees, street lamps or terrace
seats; the cafe reads through its glazing (tables inside). No residents in the GLB.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_strata_tower.py
Writes q06c-strata-tower-2127.blend and .glb next to this file (glTF, no Meshopt/Draco). In a live Blender (MCP) session
run build_live() instead (rebuilds in place, no save/export).

Design coordinates are BLENDER (X along the 30 m front, entrance colonnade on -Y, sea +Y, Z up), origin on the ground at
the old block's centre; the GLB is three.js (x, y up, z = -Y): the entrance faces +z. Root node Q06C_STRATA_TOWER, one mesh
per static role named q06c_<role>. Runtime nodes (never merged):
  q06c_lift          empty at the new slab's bottom centre, the whole lift group (slab, cables, 5 drones). It rests at
                     (0, 0, LIFT_Z) = mid-descent; the runtime moves it (start +Y 60 m / Z 80, over the roof at Z 74,
                     down to Z 66.0 = 0.2 m above the joint posts). Children: q06c_lift_<role> meshes and the nodes below.
  q06c_rotor_00..27  rotor discs with two blades, pivot on the rotor axis (local Z up in Blender, three.js y): spin.
  q06c_navlight      drone navigation lights (#EEF6FF): slow blink on approach, fast before landing.
  q06c_slab_glow     pale-blue locator lights at the slab corners (#BFE0FF): flash once on landing.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'city-kit-2127'))
from geo_helpers import HEX, Acc, T, bbox, bsolid, bsurface, cyl, obox, ring_section, rrect_pts, sweep  # noqa: E402
import modules as M  # noqa: E402

TAU = math.pi * 2
OLD_HW, OLD_HD = 15.0, 11.0                    # old block 30 x 22
GF, FL, N_UP = 5.0, 3.8, 7                     # ground floor, upper floor height, upper floors (8 storeys)
OLD_TOP, CORNICE_TOP = GF + FL * N_UP, 32.2    # 31.6 m walls, 0.6 m cornice
WALL = 0.4                                     # facade depth (window reveals)
L50 = dict(hw=17.0, hd=13.0, r=3.0, z0=CORNICE_TOP, band=1.2, fl=3.6, n=3)          # 34 x 26, to 44.2
L80 = dict(hw=21.0, hd=17.0, r=4.0, z0=44.2, seam=.6, fl=3.8, n=3)                 # 42 x 34, to 56.2
DECK_Z = 56.2
PLATE = dict(hw=25.0, hd=18.5, r=3.0, z0=61.25, z1=61.6, edge=.15, taper=3.0)       # 50 x 37 roof plate
POST_TOP = 65.8
SLAB = dict(hw=22.0, hd=16.0, r=1.5, t=.3)                                          # 44 x 32 x 0.3 new slab
LIFT_Z = 70.0                                  # resting (mid-descent) height of the slab bottom in the GLB
CRANE_UP = 8.0                                 # crane drones hover this far above the slab top

# Linear-RGB recipes: (rgba, emission or None, strength).
COOL = (.855, .921, 1.0, 1)                    # #EEF6FF
PALE = (.521, .745, 1.0, 1)                    # #BFE0FF
Q06C_ROLES = {
    'stone': ((.694, .552, .366, 1), None, 0),        # #D9C4A3 beige stone
    'stone_b': ((.655, .520, .345, 1), None, 0),      # a shade darker (alternate courses)
    'stone_trim': ((.780, .650, .470, 1), None, 0),   # lighter: colonnade, pediment, cornice, sills, string courses
    'stone_dark': ((.520, .420, .290, 1), None, 0),   # plinth
    'joint': ((.540, .530, .500, 1), None, 0),        # light-grey floor joints
    'bronze': ((.110, .080, .055, 1), None, 0),       # dark bronze window and shopfront frames
    'glass_old': ((.140, .160, .180, 1), None, 0),    # old windows: grey glass, slightly reflective
    'glass_shop': ((.780, .860, .900, .16), None, 0), # cafe and lobby glazing (see-through)
    'cafe_floor': ((.420, .280, .170, 1), None, 0),
    'cafe_wall': ((.800, .720, .600, 1), None, 0),
    'lamp': (COOL, COOL, 3.0),                        # cafe ceiling light panels (static)
    'g50': ((.042, .047, .054, 1), None, 0),          # #3A3D42 2050 composite panels
    'g50_band': ((.022, .024, .028, 1), None, 0),     # transfer band, one shade darker
    'g50_mull': ((.012, .013, .015, 1), None, 0),
    'g50_glass': ((.090, .130, .180, 1), None, 0),    # cool ribbon glazing
    'w80': ((.888, .888, .855, 1), None, 0),          # #F2F2EE 2080 white metal
    'w80_glass': ((.300, .380, .440, .62), None, 0),      # tinted, so the white frame reads against it
    'w80_in': ((.600, .560, .490, 1), None, 0),       # warm room depth behind the 2080 glass
    'rail_glass': ((.850, .920, .950, .18), None, 0),
    'metal': ((.720, .740, .760, 1), None, 0),        # handrails, post caps
    'planter': ((.820, .820, .800, 1), None, 0),
    'shrub': ((.120, .320, .070, 1), None, 0),
    'shrub_l': ((.250, .480, .120, 1), None, 0),
    'deck': ((.600, .540, .450, 1), None, 0),         # 2120 roof lounge decking
    'pearl': ((.900, .900, .910, 1), None, 0),        # 2120 columns, roof plate, joint posts, new slab
    'slab_under': ((.560, .570, .590, 1), None, 0),   # new slab underside: reads against the sky
    'drone_white': ((.920, .920, .930, 1), None, 0),
    'drone_grey': ((.560, .580, .610, 1), None, 0),
    'rotor': ((.850, .880, .900, .22), None, 0),      # translucent rotor disc
    'cable': ((.080, .080, .090, 1), None, 0),
    'navlight': (COOL, COOL, 6.0),
    'slab_glow': (PALE, PALE, 6.0),
}
ROUGH = {'stone': .7, 'stone_b': .7, 'stone_trim': .65, 'stone_dark': .75, 'bronze': .4, 'glass_old': .08,
         'glass_shop': .05, 'g50': .45, 'g50_band': .45, 'g50_glass': .06, 'w80': .35, 'w80_glass': .05,
         'rail_glass': .05, 'metal': .3, 'pearl': .3, 'drone_white': .3, 'rotor': .2, 'shrub': .9, 'shrub_l': .9}
METAL = {'bronze': .6, 'glass_old': .2, 'g50_glass': .3, 'w80': .25, 'metal': .8}
SMOOTH = {'pearl': 40, 'w80': 40, 'g50': 40, 'g50_band': 40, 'drone_white': 50, 'shrub': 1, 'shrub_l': 1,
          'navlight': 60, 'slab_glow': 60, 'metal': 40, 'cable': 60}
DOUBLE = ('glass_shop', 'w80_glass', 'rail_glass', 'rotor')
LIFT_ROLES = ('pearl', 'slab_under', 'drone_white', 'drone_grey', 'cable', 'metal')     # lift group static parts


# ---------------------------------------------------------------- small helpers (Blender coordinates)

class Face:
    """One facade: centre (cx, cy) on the face plane, unit u along it (left to right seen from outside), outward n."""

    def __init__(self, cx, cy, u, n, w):
        self.cx, self.cy, self.u, self.n, self.w = cx, cy, u, n, w

    def p(self, s, d, z):
        return (self.cx + self.u[0] * s + self.n[0] * d, self.cy + self.u[1] * s + self.n[1] * d, z)

    def box(self, acc, s0, s1, d0, d1, z0, z1):
        bsolid(acc, [self.p(s, d, z) for z in (z0, z1) for s, d in ((s0, d0), (s1, d0), (s1, d1), (s0, d1))], HEX)

    def quad(self, acc, s0, s1, d, z0, z1):
        bsurface(acc, [self.p(s0, d, z0), self.p(s1, d, z0), self.p(s1, d, z1), self.p(s0, d, z1)], [(0, 1, 2, 3)],
                 lambda c: (self.n[0], self.n[1], 0))

    def ring(self, acc, s0, s1, z0, z1, d, t):
        """Flat picture-frame ring (window frame) on the plane d, outer rectangle inset t."""
        o = [(s0, z0), (s1, z0), (s1, z1), (s0, z1)]
        i = [(s0 + t, z0 + t), (s1 - t, z0 + t), (s1 - t, z1 - t), (s0 + t, z1 - t)]
        verts = [self.p(s, d, z) for s, z in o + i]
        faces = [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)]
        bsurface(acc, verts, faces, lambda c: (self.n[0], self.n[1], 0))


FACES = {
    'front': Face(0, -OLD_HD, (1, 0), (0, -1), 2 * OLD_HW),
    'right': Face(OLD_HW, 0, (0, 1), (1, 0), 2 * OLD_HD),
    'back': Face(0, OLD_HD, (-1, 0), (0, 1), 2 * OLD_HW),
    'left': Face(-OLD_HW, 0, (0, -1), (-1, 0), 2 * OLD_HD),
}
N_WIN = {'front': 7, 'back': 7, 'right': 5, 'left': 5}
QUOIN = 1.6


def rr(hw, hd, r, n=6):
    """Rounded-rect ring function for geo_helpers.sweep (three.js xz; symmetric, so Blender Y sign does not matter)."""
    return lambda k: rrect_pts(0, 0, hw, hd, (r,) * 4, n, k)


def perimeter(hw, hd, r, k, step, n=12):
    """Points every `step` metres round a rounded rectangle inset k: (X, Y, tangent (tx, ty), outward (nx, ny))."""
    pts = [(x, -z) for x, z in rrect_pts(0, 0, hw, hd, (r,) * 4, n, k)]
    m = len(pts)
    segs = [(pts[i], pts[(i + 1) % m]) for i in range(m)]
    total = sum(math.dist(a, b) for a, b in segs)
    count = max(4, round(total / step))
    out, acc_len, si = [], 0.0, 0
    for j in range(count):
        want = total * j / count
        while acc_len + math.dist(*segs[si]) < want:
            acc_len += math.dist(*segs[si])
            si += 1
        a, b = segs[si]
        ln = math.dist(a, b) or 1
        f = (want - acc_len) / ln
        x, y = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
        tx, ty = (b[0] - a[0]) / ln, (b[1] - a[1]) / ln
        nx, ny = ty, -tx
        if nx * x + ny * y < 0:
            nx, ny = -nx, -ny
        out.append((x, y, (tx, ty), (nx, ny)))
    return out


def obox_b(acc, c, along, up, depth, t, n):
    """Box centred c (Blender) with size along tangent t, height up, depth along outward n (both Blender XY units)."""
    obox(acc, T(c), (along, up, depth), (t[0], -t[1]), (n[0], -n[1]))


# ---------------------------------------------------------------- 2020s office block

def window_row(ctx, f, n, z_sill, z_head, shade):
    """Piers between n windows (1.5 m wide) across face f, the dark glass behind, frames with a cross, stone sills."""
    a = ctx.a
    w, half = f.w, f.w / 2
    pitch = (w - 2 * QUOIN) / n
    xs = [-half + QUOIN + pitch * (k + .5) for k in range(n)]
    edges = [-half] + [e for x in xs for e in (x - .75, x + .75)] + [half]
    for k in range(0, len(edges), 2):
        f.box(a[shade], edges[k], edges[k + 1], -WALL, 0, z_sill, z_head)
    f.quad(a['glass_old'], -half, half, -.3, z_sill, z_head)
    for x in xs:
        f.ring(a['bronze'], x - .75, x + .75, z_sill, z_head, -.28, .09)
        f.box(a['bronze'], x - .035, x + .035, -.31, -.24, z_sill, z_head)
        zt = z_sill + (z_head - z_sill) * .62
        f.box(a['bronze'], x - .75, x + .75, -.31, -.24, zt - .035, zt + .035)
        f.box(a['stone_trim'], x - .85, x + .85, -.05, .12, z_sill - .14, z_sill)


def old_block(ctx):
    a = ctx.a
    for name, f in FACES.items():
        half = f.w / 2
        f.box(a['stone_dark'], -half - .12, half + .12, -WALL, .12, 0, .5)                      # plinth
        # Upper floors: horizontal bands between window rows and the window rows themselves.
        rows = [(GF + FL * i + .9, GF + FL * i + 2.7) for i in range(N_UP)]
        bands = [(GF - .05, rows[0][0])] + [(rows[i][1], rows[i + 1][0]) for i in range(N_UP - 1)] + [(rows[-1][1], OLD_TOP)]
        for i, (z0, z1) in enumerate(bands):
            f.box(a['stone' if i % 2 == 0 else 'stone_b'], -half, half, -WALL, 0, z0, z1)
        for i, (zs, zh) in enumerate(rows):
            window_row(ctx, f, N_WIN[name], zs, zh, 'stone' if i % 2 else 'stone_b')
        for i in range(1, N_UP):                                                             # floor joints
            z = GF + FL * i
            f.box(a['joint'], -half - .04, half + .04, -.1, .04, z - .05, z + .05)
        for s0, s1 in ((-half, -half + QUOIN - .2), (half - QUOIN + .2, half)):           # corner quoins
            f.box(a['stone_trim'], s0, s1, -.1, .08, .5, OLD_TOP)
        f.box(a['stone_trim'], -half - .15, half + .15, -.2, .15, GF - .05, GF + .3)         # ground-floor string course
        ground_floor(ctx, name, f)
    # Cornice: stepped profile out to 0.5 m, then the 2050 transfer band sits on it.
    sweep(a['stone_trim'], rr(OLD_HW, OLD_HD, .01, 1), [(0, OLD_TOP - .2), (-.25, OLD_TOP), (-.5, OLD_TOP + .3),
                                                        (-.5, CORNICE_TOP)])


def ground_floor(ctx, name, f):
    """Shopfront glazing into the cafe hall on the front and sides; a pedimented colonnade on the front; back windows."""
    a = ctx.a
    half = f.w / 2
    if name == 'back':
        window_row(ctx, f, 7, 1.3, 3.7, 'stone')
        f.box(a['stone'], -half, half, -WALL, 0, .5, 1.3)
        f.box(a['stone'], -half, half, -WALL, 0, 3.7, GF - .05)
        return
    if name == 'front':
        glaze = [(-half + QUOIN, -4.4), (4.4, half - QUOIN)]
    else:
        glaze = [(-half + QUOIN, -.6), (.6, half - QUOIN)]
    edges = [-half] + [e for g in glaze for e in g] + [half]
    for k in range(0, len(edges), 2):
        s0, s1 = edges[k], edges[k + 1]
        if name == 'front' and s0 < 0 < s1:                                                  # portal wall with the door
            f.box(a['stone'], s0, -1.6, -WALL, 0, .5, 4.4)
            f.box(a['stone'], 1.6, s1, -WALL, 0, .5, 4.4)
            f.box(a['stone'], -1.6, 1.6, -WALL, 0, 3.9, 4.4)
            f.quad(a['glass_shop'], -1.6, 1.6, -.3, .3, 3.9)
            f.ring(a['bronze'], -1.6, 1.6, .3, 3.9, -.28, .12)
            f.box(a['bronze'], -.05, .05, -.32, -.24, .3, 3.9)
        else:
            f.box(a['stone'], s0, s1, -WALL, 0, .5, 4.4)
    f.box(a['stone'], -half, half, -WALL, 0, 4.4, GF - .05)                                  # lintel band
    for g0, g1 in glaze:                                                                     # shopfronts
        f.quad(a['glass_shop'], g0, g1, -.15, .5, 4.4)
        n = max(2, round((g1 - g0) / 2.2))
        for j in range(n + 1):
            x = g0 + (g1 - g0) * j / n
            f.box(a['bronze'], x - .06, x + .06, -.22, -.05, .5, 4.4)
        for z in (.5, 3.4, 4.4):
            f.box(a['bronze'], g0, g1, -.22, -.05, z - .05, z + .05)
    if name == 'front':
        portal(ctx, f)


def portal(ctx, f):
    """Colonnade entrance: 7 m wide, 2 m deep, pediment to 7.5 m, two column pairs, steps, wall lanterns."""
    a = ctx.a
    f.box(a['stone_trim'], -3.9, 3.9, 0, 2.6, 0, .15)
    f.box(a['stone_trim'], -3.6, 3.6, 0, 2.3, .15, .3)
    for s in (-3.0, -2.15, 2.15, 3.0):
        x, y, _ = f.p(s, 1.6, 0)
        bbox(a['stone_trim'], (x, y, .45), (.8, .8, .3))
        cyl(a['stone_trim'], x, -y, .3, .6, 5.3, 14, r_top=.27)
        bbox(a['stone_trim'], (x, y, 5.45), (.78, .78, .3))
    f.box(a['stone_trim'], -3.6, 3.6, -.05, 2.1, 5.6, 6.3)                                    # entablature
    f.box(a['stone'], -3.75, 3.75, -.05, 2.25, 6.3, 6.45)
    tri = [(-3.7, 6.45), (3.7, 6.45), (0, 7.5)]                                              # pediment prism
    verts = [f.p(s, d, z) for d in (-.05, 2.15) for s, z in tri]
    bsolid(a['stone_trim'], verts, [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)])
    for sg in (-1, 1):                                                                       # raking cornices
        s0, s1 = sg * 3.85, 0
        verts = [f.p(s0, d, 6.4 + dz) for d in (-.05, 2.3) for dz in (0, .18)]
        verts += [f.p(s1, d, 7.55 + dz) for d in (-.05, 2.3) for dz in (0, .18)]
        bsolid(a['stone'], [verts[0], verts[2], verts[6], verts[4], verts[1], verts[3], verts[7], verts[5]], HEX)
    for s in (-4.0, 4.0):                                                                    # wall lanterns
        x, y, _ = f.p(s, .15, 0)
        bbox(a['bronze'], (x, y, 2.9), (.3, .3, .5))
        x, y, _ = f.p(s, .31, 0)
        bbox(a['lamp'], (x, y, 2.9), (.2, .02, .34))


def cafe(ctx):
    """Ground-floor hall seen through the glazing: wood floor, warm walls, light panels, a core, cafe tables inside."""
    a = ctx.a
    x0, x1, y0, y1, z1 = -OLD_HW + WALL + .02, OLD_HW - WALL - .02, -OLD_HD + WALL + .02, OLD_HD - WALL - .02, 4.4
    bsurface(a['cafe_floor'], [(x0, y0, .32), (x1, y0, .32), (x1, y1, .32), (x0, y1, .32)], [(0, 1, 2, 3)], lambda c: (0, 0, 1))
    bsurface(a['cafe_wall'], [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], [(0, 1, 2, 3)], lambda c: (0, 0, -1))
    bbox(a['cafe_wall'], (0, 3.5, 2.2), (8.0, 7.0, 4.4))                                     # lift and stair core
    bbox(a['wood'], (0, -.05, 2.2), (6.0, .1, 3.6))
    for x in (-9.5, -5.5, 5.5, 9.5):                                                         # light panels
        for y in (-7.0, -1.0, 5.0):
            bbox(a['lamp'], (x, y, z1 - .03), (2.4, .5, .04))
    M.kit_prop(ctx, 'kitchen_counter', -6.0, .32, 1.0, 0)
    M.kit_prop(ctx, 'kitchen_counter', 6.0, .32, 1.0, 0)
    sets = [(-12.2, -8.6), (-9.2, -8.6), (-6.2, -8.6), (6.2, -8.6), (9.2, -8.6), (12.2, -8.6),
            (12.6, -3.5), (12.6, 3.5), (-12.6, -3.5), (-12.6, 3.5)]
    for x, y in sets:
        p = T((x, y, .32))
        M.kit_prop(ctx, 'cafe_set', p[0], p[1], p[2], 0 if abs(y) > 8 else math.pi / 2)


# ---------------------------------------------------------------- 2050 / 2080 / 2120 layers

def layer_2050(ctx):
    """Transfer band, then three ribbon-window floors in dark composite with R 3 m corners."""
    a, L = ctx.a, L50
    ring = rr(L['hw'], L['hd'], L['r'])
    zb = L['z0'] + L['band']
    sweep(a['g50_band'], ring, [(.6, L['z0']), (.1, L['z0'] + .25), (0, L['z0'] + .5), (0, zb)])
    top = zb + L['fl'] * L['n']
    sweep(a['g50'], ring, [(.3, zb), (.3, top)])                                             # core behind the glass
    for i in range(L['n']):
        z0 = zb + L['fl'] * i
        sweep(a['g50'], ring, [(0, z0 - (.35 if i else 0)), (0, z0 + 1.25)])                 # spandrel
        sweep(a['g50_glass'], ring, [(.28, z0 + 1.25), (.28, z0 + 3.25)], caps=(False, False),
              want=lambda c: (c[0], 0, c[2]))
        for x, y, t, n in perimeter(L['hw'], L['hd'], L['r'], .28, 1.6):
            obox_b(a['g50_mull'], (x + n[0] * .04, y + n[1] * .04, z0 + 2.25), .12, 2.0, .14, t, n)
    sweep(a['g50'], ring, [(0, top - .35), (0, top)])


def terrace_edge(ctx, z, trees, rng):
    """Glass railing, handrail, planter trough with shrubs (and a few small trees) round a 2080 slab edge at level z."""
    a, L = ctx.a, L80
    ring = rr(L['hw'], L['hd'], L['r'])
    sweep(a['rail_glass'], ring, [(.3, z), (.3, z + 1.05)], caps=(False, False), want=lambda c: (c[0], 0, c[2]))
    sweep(a['metal'], ring, ring_section(.25, .37, z + 1.02, z + 1.1), closed=True, caps=(False, False))
    sweep(a['planter'], ring, ring_section(.45, 1.15, z, z + .55), closed=True, caps=(False, False))
    for j, (x, y, t, n) in enumerate(perimeter(L['hw'], L['hd'], L['r'], .8, 2.3)):
        r0 = rng.uniform(.5, .7)
        M.facet_blob(a['shrub' if j % 3 else 'shrub_l'], T((x, y, z + .7)), (r0, r0 * .8, r0), rng, 6, 3, .18)
    for x, y, t, n in perimeter(L['hw'], L['hd'], L['r'], .8, 24.0)[:trees]:
        M.facet_tree(ctx, T((x, y, z + .55)), h=3.0, crown=1.1, trunk='bark', roles=('shrub', 'shrub_l'), blobs=4)


def layer_2080(ctx, rng):
    """White seam band, three terrace floors: rounded slab edges, glass wall 2 m back, railing, planters."""
    a, L = ctx.a, L80
    ring = rr(L['hw'], L['hd'], L['r'])
    slabs = [(L['z0'], L['z0'] + L['seam'])]
    z = L['z0'] + L['seam']
    for i in range(L['n']):
        z += L['fl']
        slabs.append((z - .9, z))                                                             # thick rounded terrace edges
    for z0, z1 in slabs:                                                                      # bullnose slab edges
        m = (z0 + z1) / 2
        sweep(a['w80'], ring, [(.3, z0), (.06, z0 + .07), (0, m), (.06, z1 - .07), (.3, z1)])
    for i in range(L['n']):
        z0, z1 = slabs[i][1], slabs[i + 1][0]
        sweep(a['w80_glass'], ring, [(2.0, z0), (2.0, z1)], caps=(False, False), want=lambda c: (c[0], 0, c[2]))
        sweep(a['w80_in'], ring, [(3.8, z0), (3.8, z1)])                                     # room depth behind the glass
        for j, (x, y, t, n) in enumerate(perimeter(L['hw'], L['hd'], L['r'], 2.0, 3.0)):
            wide = j % 3 == 0                                                                 # a white pier every ~9 m
            obox_b(a['w80'], (x + n[0] * .1, y + n[1] * .1, (z0 + z1) / 2), 1.4 if wide else .16, z1 - z0,
                   .4 if wide else .16, t, n)
        terrace_edge(ctx, z0, 5, rng)
    terrace_edge(ctx, DECK_Z, 4, rng)


def layer_2120(ctx):
    """Roof lounge: decking, slim columns every ~6 m, the thin roof plate, the lift core head, benches."""
    a, L = ctx.a, L80
    sweep(a['deck'], rr(L['hw'], L['hd'], L['r']), [(1.2, DECK_Z - .05), (1.2, DECK_Z + .04)])
    for x, y, t, n in perimeter(L['hw'], L['hd'], L['r'], 1.5, 6.0):
        cyl(a['pearl'], x, -y, .175, DECK_Z, PLATE['z0'] + .15, 10)
    P = PLATE
    sweep(a['pearl'], rr(P['hw'], P['hd'], P['r']), [(P['taper'], P['z0']), (0, P['z1'] - P['edge']), (0, P['z1'])])
    bbox(a['w80'], (0, 2.5, DECK_Z + 1.7), (8.0, 6.0, 3.4))                                   # lift / stair core head
    bbox(a['w80_glass'], (0, -.52, DECK_Z + 1.5), (3.0, .04, 2.6))
    for k, (x, y, t, n) in enumerate(perimeter(L['hw'], L['hd'], L['r'], 4.5, 9.0)):
        if k % 2:
            continue
        p = T((x, y, DECK_Z + .04))
        M.kit_prop(ctx, 'bench', p[0], p[1], p[2], math.atan2(n[0], -n[1]))


def joint_posts(ctx):
    a = ctx.a
    for x in (-20.0, -20 / 3, 20 / 3, 20.0):
        for y in (-14.0, 0.0, 14.0):
            bbox(a['metal'], (x, y, PLATE['z1'] + .06), (.7, .7, .12))
            cyl(a['pearl'], x, -y, .175, PLATE['z1'], POST_TOP - .12, 10)
            bbox(a['metal'], (x, y, POST_TOP - .06), (.6, .6, .12))


# ---------------------------------------------------------------- lift group (world coordinates at rest)

ROTORS = []                                                                                  # (centre, radius, blades acc, disc acc)


def rotor(c, r):
    disc, blades = Acc(), Acc()
    n = 18
    ring = [(c[0] + r * math.cos(TAU * i / n), c[1] + r * math.sin(TAU * i / n), c[2]) for i in range(n)]
    bsurface(disc, ring, [tuple(range(n))], lambda q: (0, 0, 1))
    for ang in (0.3, 0.3 + math.pi / 2):
        t = (math.cos(ang), math.sin(ang))
        obox_b(blades, (c[0], c[1], c[2] + .03), 2 * r * .96, .05, .14, t, (-t[1], t[0]))
    ROTORS.append((c, disc, blades))


def drone(ctx, c, arms, R, rr_, body, cables=()):
    """Multirotor: white body, light-grey arms to white motor pods, rotors above, nav lights under each pod, a hook."""
    a = ctx.a
    M.ell(a['drone_white'], T(c), (body[0], 0, 0), (0, body[2], 0), (0, 0, body[1]), 16, 8)
    M.ell(a['drone_grey'], T((c[0], c[1], c[2] - body[2] * .55)), (body[0] * .7, 0, 0), (0, body[2] * .5, 0),
          (0, 0, body[1] * .7), 12, 6)
    for i in range(arms):
        ang = TAU * (i + .5) / arms
        tip = (c[0] + R * math.cos(ang), c[1] + R * math.sin(ang), c[2] + .1)
        M.limb(a['drone_grey'], [T((c[0], c[1], c[2] + .05)), T(tip)], .15 * R / 3.2 + .04, .11 * R / 3.2 + .03, 6)
        cyl(a['drone_white'], tip[0], -tip[1], .3 * R / 3.2 + .05, tip[2] - .2, tip[2] + .3, 10)
        rotor((tip[0], tip[1], tip[2] + .4), rr_)
        M.ell(a['navlight'], T((tip[0], tip[1], tip[2] - .3)), (.15, 0, 0), (0, .15, 0), (0, 0, .15), 6, 4)
    M.ell(a['navlight'], T((c[0], c[1], c[2] + body[2] + .05)), (.18, 0, 0), (0, .12, 0), (0, 0, .18), 6, 4)
    if cables:
        hook = (c[0], c[1], c[2] - body[2] - .9)
        cyl(a['drone_grey'], c[0], -c[1], .18, hook[2], c[2] - body[2] * .6, 8)
        for p in cables:
            M.limb(a['cable'], [T(hook), T(p)], .05, .05, 5)


def lift(ctx):
    a, S = ctx.a, SLAB
    z0 = LIFT_Z
    ring = rr(S['hw'], S['hd'], S['r'])
    sweep(a['slab_under'], ring, [(.15, z0), (0, z0 + .08), (0, z0 + .1)])
    sweep(a['pearl'], ring, [(0, z0 + .1), (0, z0 + S['t'] - .05), (.1, z0 + S['t'])])
    zt = z0 + S['t']
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (S['hw'] - .55), sy * (S['hd'] - .55)
            M.ell(a['slab_glow'], T((cx, cy, z0 + .15)), (.3, 0, 0), (0, .22, 0), (0, 0, .3), 8, 5)
            anchors = [(sx * (S['hw'] - .6), sy * (S['hd'] - 5.5), zt), (sx * (S['hw'] - 6.0), sy * (S['hd'] - .6), zt)]
            drone(ctx, (sx * (S['hw'] - 3.0), sy * (S['hd'] - 3.0), zt + CRANE_UP), 6, 3.2, 1.25, (1.3, 1.3, .55),
                  anchors)
    drone(ctx, (0, -2.0, zt + 5.5), 4, 1.35, .6, (.6, .6, .28))                              # guide drone


# ---------------------------------------------------------------- assembly

def build(ctx, ctx_lift, rng):
    old_block(ctx)
    cafe(ctx)
    layer_2050(ctx)
    layer_2080(ctx, rng)
    layer_2120(ctx)
    joint_posts(ctx)
    ROTORS.clear()
    lift(ctx_lift)


def make_objects(bpy, root):
    from geo_helpers import finish_mesh, material
    mats = {}

    def mat(role):
        if role not in mats:
            rgba, emit, strength = Q06C_ROLES[role] if role in Q06C_ROLES else M.ROLES[role]
            m = material('q06c_' + role, rgba, ROUGH.get(role, .6), emit=emit, emit_strength=strength)
            bsdf = next(nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED')
            bsdf.inputs['Metallic'].default_value = METAL.get(role, 0.0)
            if role in DOUBLE:
                m.use_backface_culling = False
            mats[role] = m
        return mats[role]

    roles = [*M.ROLES, *Q06C_ROLES]
    rng = random.Random(2127)
    ctx = M.Ctx({k: Acc() for k in roles}, rng)
    ctx_lift = M.Ctx({k: Acc() for k in roles}, rng)
    build(ctx, ctx_lift, rng)
    tris, per = 0, {}

    def add(name, acc, role, parent, shift=(0, 0, 0)):
        nonlocal tris
        ob = finish_mesh(name, acc, mat(role), SMOOTH.get(role, 30))
        for v in ob.data.vertices:
            v.co.x -= shift[0]
            v.co.y -= shift[1]
            v.co.z -= shift[2]
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = parent
        n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        per[name] = n
        tris += n
        return ob

    for role, acc in ctx.a.items():
        if acc.v:
            add('q06c_' + role, acc, role, root)
    lift_ob = bpy.data.objects.new('q06c_lift', None)
    bpy.context.scene.collection.objects.link(lift_ob)
    lift_ob.parent = root
    lift_ob.location = (0, 0, LIFT_Z)
    origin = (0, 0, LIFT_Z)
    for role, acc in ctx_lift.a.items():
        if not acc.v:
            continue
        name = 'q06c_' + role if role in ('navlight', 'slab_glow') else 'q06c_lift_' + role
        add(name, acc, role, lift_ob, origin)
    for i, (c, disc, blades) in enumerate(ROTORS):
        ob = add('q06c_rotor_%02d' % i, disc, 'rotor', lift_ob, c)
        nb = len(ob.data.polygons)
        tmp = finish_mesh('tmp', blades, mat('drone_grey'), 30)
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        for v in tmp.data.vertices:
            v.co.x -= c[0]
            v.co.y -= c[1]
            v.co.z -= c[2]
        bm.from_mesh(tmp.data)
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.materials.append(mat('drone_grey'))
        for p in ob.data.polygons:
            p.material_index = 0 if p.index < nb else 1
        me = tmp.data
        bpy.data.objects.remove(tmp)
        bpy.data.meshes.remove(me)
        ob.location = (c[0] - origin[0], c[1] - origin[1], c[2] - origin[2])
        added = sum(len(p.vertices) - 2 for p in ob.data.polygons) - per[ob.name]
        per[ob.name] += added
        tris += added
    return tris, per


def summary(per):
    groups = {}
    for k, v in per.items():
        g = 'q06c_rotor_*' if k.startswith('q06c_rotor_') else k
        groups[g] = groups.get(g, 0) + v
    return dict(sorted(groups.items(), key=lambda kv: -kv[1])[:16])


def build_live():
    """Rebuild in the open Blender (MCP): replaces the previous Q06C objects, keeps everything else."""
    import bpy
    for ob in list(bpy.data.objects):
        if ob.name.startswith(('Q06C_', 'q06c_')):
            bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials):
        for d in list(coll):
            if d.name.startswith(('q06c_', 'tmp')) and d.users == 0:
                coll.remove(d)
    root = bpy.data.objects.new('Q06C_STRATA_TOWER', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    print('@@LIVE@@', {'tris': tris, 'top': summary(per)})
    return tris, per


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new('Q06C_STRATA_TOWER', None)
    bpy.context.scene.collection.objects.link(root)
    tris, per = make_objects(bpy, root)
    blend = os.path.join(HERE, 'q06c-strata-tower-2127.blend')
    glb = os.path.join(HERE, 'q06c-strata-tower-2127.glb')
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
