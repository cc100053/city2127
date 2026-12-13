"""Fuji TV 22F Forum, the exhibition venue, as a stylised-real room for the opening (style rounds).

Run headless:  /Applications/Blender.app/Contents/MacOS/Blender -b -P asset/models/venue-22f-forum/build_venue.py
Writes venue-22f-forum.blend / .glb and the generated textures next to this file.

Coordinates are the opening's window-local metres (three.js): +X east, +Y up, +Z into the room (south), origin at the
centre of the Fuji exit pane; floor y = -2.4. The layout numbers are the ones in opening/holoRoom.js, so the solid room
and the hologram register exactly. The HAL223 counter has one central tablet cradle. Site-only (LIBRARY.md route 4): the real venue's shell and its booths.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from geo_helpers import Acc, obox, rrect_pts, sweep  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FLOOR, CEIL = -2.4, -2.4 + 12
WEST, EAST, SOUTH = -33.6, 15.55, 17.298
X0, X1 = WEST, EAST
COLUMNS = [-33, -23.35, -20.15, -10.6, -7.4, 2.2, 5.4, 14.95]
# The Fuji exit pane (holoCamera FUJI_EXIT.bounds): left in open, the city shows through it.
EXIT_L, EXIT_R, EXIT_B, EXIT_T, BAY = -4.31, 1.31, -2.24, 5.99, 5.956875
MULLIONS = [-32.4, -28.2, -24, -19.55, -15.35, -11.2, EXIT_L - BAY, EXIT_L, EXIT_R, EXIT_R + BAY, EXIT_R + 2 * BAY]
# 2127 treatment (rex accepted the round-5 sample and asked for it hall-wide): every booth but HAL223, every inner
# column and every lighting bar. HAL223 uses its own cabinet.
future = lambda x: True
BOOTH_X = [-31.65, -28.4, -25.15, -18.85, -15.6, -12.35, -5.9, -2.65, .6, 6.85, 10.1, 13.35]
ROWS = [  # z, facing (-1 faces the window), ids per BOOTH_X (holoRoom boothRows)
    (.62, 1, [401, 402, 403, 404, 405, 406, 202, 460, 461, 459, 453, 444]),
    (5.28, -1, [407, 408, 409, 410, 411, 412, 203, 226, 227, 458, 446, 445]),
    (6.03, 1, [413, 414, 415, 416, 417, 418, 204, 224, 225, 457, 447, 448]),
    (10.97, -1, [419, 420, 421, 422, 423, 424, 205, 222, 223, 456, 449, None]),
    (11.72, 1, [425, 426, 427, 428, 429, 201, 206, 219, 220, 455, 450, None]),
    (16.68, -1, [462, 463, 464, 465, 466, 207, 208, 209, 221, 454, 451, 210]),
]

MATS = {  # name: (rgba, roughness, metallic, emission rgb, strength, texture)
    'venue_white': ((.86, .86, .84, 1), .55, 0, None, 0, None),
    'venue_panel': ((.93, .93, .92, 1), .35, 0, None, 0, None),
    'venue_wallpanel': ((.74, .75, .75, 1), .45, .1, None, 0, None),
    'venue_metal': ((.66, .68, .70, 1), .32, .7, None, 0, None),
    'venue_frame': ((.30, .33, .36, 1), .35, .6, None, 0, None),
    'venue_dark': ((.07, .08, .09, 1), .25, .1, None, 0, None),
    'venue_carpet': ((1, 1, 1, 1), .95, 0, None, 0, ('carpet', 4.0)),
    'venue_stripe': ((.70, .69, .64, 1), .95, 0, None, 0, None),
    'venue_marble': ((1, 1, 1, 1), .18, 0, None, 0, ('marble', 3.0)),
    'venue_perf': ((1, 1, 1, 1), .2, .4, None, 0, ('perf', 1.05)),
    'venue_ceiling': ((.90, .90, .89, 1), .7, 0, None, 0, None),
    'venue_sky': ((.80, .88, .96, 1), .1, 0, (.80, .88, .96), 1.6, None),
    'venue_lamp': ((.95, .92, .85, 1), .3, 0, (1, .93, .80), 3.0, None),
    'venue_glow': ((.50, .84, .77, 1), .4, 0, (.50, .84, .77), 1.4, None),
    'venue_glow_white': ((.88, .95, 1, 1), .4, 0, (.88, .95, 1), 1.6, None),
    'venue_amber': ((.91, .72, .45, 1), .4, 0, (.91, .72, .45), 1.6, None),
    'venue_glass': ((.62, .80, .82, .35), .08, 0, None, 0, None),
    'venue_frost': ((.90, .94, .96, .62), .25, 0, None, 0, None),
    'venue_under': ((.88, .95, 1, 1), .4, 0, (.88, .95, 1), .8, None),
    # HAL223, rex's own booth (concept sheet 12-02): gunmetal cabinet, neon trim, hazard stripes.
    'hal_body': ((.045, .05, .06, 1), .35, .6, None, 0, None),
    'hal_panel': ((.10, .115, .135, 1), .45, .45, None, 0, None),
    'hal_top': ((.018, .022, .028, 1), .24, .2, None, 0, None),
    'hal_hazard': ((.92, .56, .10, 1), .5, 0, None, 0, None),
    'hal_cyan': ((.25, .85, 1, 1), .4, 0, (.25, .85, 1), 1.8, None),
    'hal_blue': ((.16, .42, 1, 1), .4, 0, (.16, .42, 1), 1.8, None),
    'hal_orange': ((1, .55, .12, 1), .4, 0, (1, .55, .12), 1.6, None),
    'hal_green': ((.35, 1, .55, 1), .4, 0, (.35, 1, .55), 1.6, None),
    'hal_tube': ((.45, .95, 1, 1), .3, 0, (.45, .95, 1), 2.2, None),
}
acc = {k: Acc() for k in MATS}


def box(mat, x0, x1, y0, y1, z0, z1):
    obox(acc[mat], ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0))


def quad_y(mat, x0, x1, z0, z1, y):
    """Upward-facing floor quad."""
    acc[mat].surface([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], lambda c: (0, 1, 0))


def quad_z(mat, x0, x1, y0, y1, z, facing):
    acc[mat].surface([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], lambda c: (0, 0, facing))


# ── Textures (generated, deterministic) ─────────────────────────────────────────
def smooth_noise(n, cells, seed):
    rng = np.random.default_rng(seed)
    g = rng.random((cells + 1, cells + 1))
    g[-1, :] = g[0, :]
    g[:, -1] = g[:, 0]
    t = np.linspace(0, cells, n, endpoint=False)
    i = t.astype(int)
    f = t - i
    f = f * f * (3 - 2 * f)
    a = g[np.ix_(i, i)]
    b = g[np.ix_(i, i + 1)]
    c = g[np.ix_(i + 1, i)]
    d = g[np.ix_(i + 1, i + 1)]
    fx, fy = f[None, :], f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(n, seed, octaves=5, base=4):
    out = np.zeros((n, n))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        out += amp * smooth_noise(n, base * 2 ** o, seed + o)
        total += amp
        amp *= .5
    return out / total


def save_png(name, rgb):
    n = rgb.shape[0]
    img = bpy.data.images.new(name, n, n, alpha=False)
    rgba = np.concatenate([rgb, np.ones((n, n, 1))], axis=2)
    img.pixels.foreach_set(rgba[::-1].astype(np.float32).ravel())
    img.filepath_raw = os.path.join(HERE, f'tex_{name}.png')
    img.file_format = 'PNG'
    img.save()
    return img


def make_textures():
    n = 1024
    # Blue-grey loop carpet: fine speckle over a soft mottle.
    rng = np.random.default_rng(7)
    mottle = fbm(n, 3, 4, 3)
    speck = rng.random((n, n))
    v = .82 + .12 * (mottle - .5) + .10 * (speck - .5)
    carpet = np.stack([.205 * v, .275 * v, .355 * v], axis=2)
    # White Carrara: veins from a turbulent sine, warm-white base.
    turb = fbm(n, 11, 6, 2)
    y, x = np.mgrid[0:n, 0:n] / n
    vein = np.abs(np.sin((x * 2.2 + y * 1.1 + turb * 3.4) * math.pi * 2))
    vein = np.clip(1 - vein, 0, 1) ** 18          # thin dark veins
    fine = fbm(n, 23, 5, 6)
    cloud = fbm(n, 41, 4, 3)
    m = np.clip(.95 - .16 * vein - .06 * (cloud - .5) - .03 * (fine - .5), 0, 1)
    marble = np.stack([m * 1.0, m * .995, m * .985], axis=2)
    # Perforated glass: dark smoked glass with a 10 x 10 grid of white dots per 1.05 m tile.
    pn = 512
    yy, xx = np.mgrid[0:pn, 0:pn] / pn * 10
    d = np.hypot(xx % 1 - .5, yy % 1 - .5)
    dots = np.clip((.30 - d) / .04, 0, 1)
    sheen = .30 + .06 * fbm(pn, 31, 3, 2)
    p = sheen * (1 - dots) + .80 * dots
    perf = np.stack([p * .95, p, p * 1.03], axis=2)
    return {'carpet': save_png('carpet', np.clip(carpet, 0, 1)), 'marble': save_png('marble', marble),
            'perf': save_png('perf', np.clip(perf, 0, 1))}


# ── Room ──────────────────────────────────────────────────────────────────────────
def build():
    # Carpet with groups of six white strips running from the window to the south wall (holoRoom: every 10 m).
    quad_y('venue_carpet', X0, X1, 0, SOUTH, FLOOR)
    start = WEST + 1.2
    while start < EAST - 4:
        for i in range(6):
            x = start + i * .7
            quad_y('venue_stripe', x, x + .2, .22, SOUTH - .18, FLOOR + .0015)
        start += 10

    for x in COLUMNS:
        # Window-row column, flush with the glass.
        box('venue_white', x - .6, x + .6, FLOOR, CEIL, .145, .65)
        # Inner column: two piers with three spandrels, leaving the two square openings of the photos.
        for off in (-.43, .43):
            box('venue_metal', x + off - .17, x + off + .17, FLOOR, CEIL, 3.73, 4.83)
        for b, t in ((FLOOR, 1.95), (3.5, 5.65), (7.3, CEIL)):
            box('venue_white', x - .26, x + .26, b, t, 3.74, 4.82)
        for off in (-.43, .43):   # 2127: a faint light seam on each pier's room face
            box('venue_glow_white', x + off - .008, x + off + .008, FLOOR + .3, CEIL - .3, 4.83, 4.84)
    # 23F/24F corridor slabs between the column rows, cut where the camera leaves through the exit pane.
    for y in (2.08, 5.6):
        for a, b in ((WEST + .08, EXIT_L), (EXIT_R, EAST - .08)):
            box('venue_white', a, b, y, y + .72, .025, 4.06)
            box('venue_frame', a, b, y + .72, y + .82, 3.9, 4.045)          # guard rail cap
            box('venue_glass', a, b, y + .82, y + 1.9, 3.98, 4.0)           # glass balustrade
            box('venue_glow', a, b, y + .26, y + .29, 4.06, 4.07)

    # Recessed acoustic fins under the 23F gallery. Each run terminates at a pier,
    # leaving the full flight aperture open. A return along the front hides the ends.
    for left, right in ((WEST, EXIT_L), (EXIT_R, EAST)):
        box('venue_metal', left + .04, right - .04, 1.95, 2.08, 3.52, 3.65)
        x = left + .2
        while x < right - .08:
            box('venue_frame', x - .036, x + .036, 2, 2.08, .7, 3.52)
            x += .38

    window_wall()
    end_walls()
    light_bars()

    # South wall: marble to 4 m, a light seam, then perforated glass to the ceiling; steel double doors.
    wall_z = SOUTH
    doors = [-27.1, -14.7, .75, 10.1]
    edges = [X0] + [e for d in doors for e in (d - .9, d + .9)] + [X1]
    for a, b in zip(edges[::2], edges[1::2]):
        box('venue_marble', a, b, FLOOR, FLOOR + 3.96, wall_z, wall_z + .16)
    for door_x in doors:
        box('venue_marble', door_x - .9, door_x + .9, FLOOR + 2.7, FLOOR + 3.96, wall_z, wall_z + .16)
        box('venue_metal', door_x - .84, door_x + .84, FLOOR, FLOOR + 2.6, wall_z + .04, wall_z + .12)
        box('venue_dark', door_x - .012, door_x + .012, FLOOR, FLOOR + 2.6, wall_z + .02, wall_z + .04)
        for dx in (-.1, .1):
            box('venue_metal', door_x + dx - .012, door_x + dx + .012, FLOOR + 1, FLOOR + 1.45, wall_z - .02, wall_z + .045)
        box('venue_glow', door_x - .16, door_x + .16, FLOOR + 2.72, FLOOR + 2.85, wall_z - .02, wall_z)
    box('venue_glow_white', X0, X1, FLOOR + 3.96, FLOOR + 3.98, wall_z - .01, wall_z + .1)
    quad_z('venue_perf', X0, X1, FLOOR + 4.02, CEIL, wall_z + .02, -1)
    x = X0 + .08
    while x <= X1:
        box('venue_metal', x - .02, x + .02, FLOOR + 4.02, CEIL, wall_z - .03, wall_z + .02)
        x += 2.15

    # Ceiling: white slats sagging toward mid-hall, 0.9 m wide on a 1.2 m pitch, dark gaps between.
    quad_y_down = lambda x0, x1, z0, z1, y0, y1: acc['venue_ceiling'].surface(
        [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], [(0, 1, 2, 3)], lambda c: (0, -1, 0))
    x = WEST
    while x < X1:
        for i in range(10):
            za, zb = SOUTH * i / 10, SOUTH * (i + 1) / 10
            ya = CEIL - .32 * math.sin(math.pi * i / 10)
            yb = CEIL - .32 * math.sin(math.pi * (i + 1) / 10)
            quad_y_down(x, min(x + .9, X1), za, zb, ya, yb)
        x += 1.2
    box('venue_dark', X0, X1, CEIL + .05, CEIL + .1, 0, SOUTH)

    for z, facing, ids in ROWS:
        for x, bid in zip(BOOTH_X, ids):
            if bid == 223:
                hal223_table(x, z)
            elif bid and future(x):
                future_booth(x, z, facing, 1.45 if z < 1 else 2.5)
            elif bid:
                booth(x, z, facing, 1.3 if z < 1 else 2.1)
    for x in COLUMNS:
        if future(x):
            column_collars(x)



def window_wall():
    """Three tiers of glass between slim dark frames; bright daylight glass, the exit pane left open."""
    # The built west facade ends at 145.25 m, 2.25 m above the portal origin.
    # Close the old 5.99 m opening with a recessed lintel so the lens never sees
    # the outer shell from inside. The approach centres at +1.4 m.
    head = 2.18  # frameRing in opening/venueRoom.js follows this reveal
    box('venue_metal', EXIT_L, EXIT_R, head, EXIT_T, -.02, .1)
    box('venue_white', EXIT_L, EXIT_R, head, head + .34, .1, .39)
    box('venue_glow', EXIT_L + .02, EXIT_R - .02, head + .06, head + .085, .39, .398)
    for i in range(5):
        x = EXIT_L + i * (EXIT_R - EXIT_L) / 5
        box('venue_wallpanel', x + .015, x + (EXIT_R - EXIT_L) / 5 - .015, head + .36, EXIT_T, .1, .15)
    tiers = ((FLOOR, EXIT_B), (EXIT_B, EXIT_T), (EXIT_T, CEIL))
    for lo, hi in tiers:
        for a, b in ((WEST, EXIT_L), (EXIT_R, EAST)) if lo == EXIT_B else ((WEST, EAST),):
            quad_z('venue_sky', a, b, lo, hi, -.02, 1)
        box('venue_frame', WEST + .03, EAST - .03, hi - .06, hi + .06, -.065, .12)       # transom
        if lo == FLOOR:
            continue
        for x in MULLIONS:
            box('venue_frame', x - .05, x + .05, lo + .06, hi - .06, -.04, .14)
        # Intermediate mullions halve each wide bay, as in the photos.
        for a, b in zip(MULLIONS, MULLIONS[1:]):
            if b - a > 3 and not (a == EXIT_L and b == EXIT_R):
                m = (a + b) / 2
                box('venue_frame', m - .035, m + .035, lo + .06, hi - .06, -.03, .1)
    box('venue_frame', WEST + .03, EAST - .03, FLOOR, FLOOR + .095, -.04, .14)           # sill rail
    # The exit's jambs, sill and head, solid as they pass the lens (holoRoom keeps the same shapes).
    box('venue_white', EXIT_L - .32, EXIT_L, EXIT_B, EXIT_T, -.27, .47)
    box('venue_white', EXIT_R, EXIT_R + .32, EXIT_B, EXIT_T, -.27, .47)
    box('venue_white', EXIT_L - .32, EXIT_R + .32, EXIT_B - .26, EXIT_B, -.345, .705)
    box('venue_white', EXIT_L - .32, EXIT_R + .32, EXIT_T, EXIT_T + .32, -.17, .41)


def end_walls():
    """Light grey panelled end walls with three double doors and two rows of upper openings."""
    for x, inward in ((WEST, 1), (EAST, -1)):
        x0, x1 = sorted((x, x - inward * .2))
        box('venue_wallpanel', x0, x1, FLOOR, CEIL, 0, SOUTH)
        face = x + inward * .012
        f0, f1 = sorted((face, face + inward * .02))
        for z in (2.65, 8.16, 13.6):
            # Recess behind each door and upper panel.
            box('venue_frame', *sorted((x - inward * .006, face)), FLOOR + .04, FLOOR + 2.56, z - .86, z + .86)
            box('venue_metal', f0, f1, FLOOR, FLOOR + 2.6, z - .87, z + .87)
            box('venue_dark', f0 - .002, f1 + .002, FLOOR + .006, FLOOR + 2.594, z - .01, z + .01)
            for y in (FLOOR + 4.45, FLOOR + 8.1):
                box('venue_frame', *sorted((x - inward * .006, face)), y + .04, y + 1.56, z - 1.64, z + 1.64)
                box('venue_dark', f0, f1, y, y + 1.6, z - 1.65, z + 1.65)
                box('venue_frame', f0 - .01, f1 + .01, y - .06, y, z - 1.7, z + 1.7)
        zz = 1.15
        while zz < SOUTH:                                                    # panel joints
            # Recess panel joints behind the upper windows and door leaves.
            box('venue_frame', *sorted((x - inward * .01, x + inward * .008)),
                FLOOR + .02, CEIL - .02, zz - .01, zz + .01)
            zz += 1.15


def light_bars():
    """The hall's numbered lighting bars (rows 2-10, lanes A-C): truss, hangers and seven stage lamps each."""
    for n in range(2, 11):
        x = EAST - 4 - (n - 2) * 5.25
        for z in (6.4, 10.45, 14.45):
            if future(x):
                ring_lamp(x, z)
                continue
            y = FLOOR + 8.75
            box('venue_metal', x - .11, x + .11, y - .09, y + .09, z - 1.52, z + 1.52)
            box('venue_metal', x - .015, x + .015, y + .56, y + .6, z - 1.35, z + 1.35)
            for dz in (-1.35, -.45, .45, 1.35):
                box('venue_metal', x - .01, x + .01, y + .09, y + .58, z + dz - .01, z + dz + .01)
                box('venue_metal', x - .006, x + .006, y + .6, CEIL - .3, z + dz - .006, z + dz + .006)
            box('venue_panel', x - .02, x + .02, y - .05, y + .22, z - .35, z + .35)   # number plate (label in three.js)
            for lamp in range(7):
                lz = z + (lamp - 3) * .43
                box('venue_frame', x - .08, x + .08, y - .36, y - .1, lz - .08, lz + .08)
                box('venue_lamp', x - .06, x + .06, y - .372, y - .36, lz - .06, lz + .06)


def rounded(mat, cx, cz, hw, hd, r, y0, y1):
    # Keep a short straight between adjacent quadrants, even for capsule ends.
    r = min(r, hw - .002, hd - .002)
    sweep(acc[mat], lambda k: rrect_pts(cx, cz, hw, hd, (r, r, r, r), 4, k), [(0, y0), (0, y1)])


def arch_pts(cx, w, y0, h, r_top, r_bot, n=6):
    """Elevation outline (x, y) of a panel with large top corners: counter-clockwise from bottom-left."""
    if r_top + r_bot >= h:
        r_top = r_bot = h / 2 - .002
    pts = []
    for (sx, sy, r, a0) in ((-1, -1, r_bot, 180), (1, -1, r_bot, 270), (1, 1, r_top, 0), (-1, 1, r_top, 90)):
        ccx, ccy = cx + sx * (w / 2 - r), (y0 + r) if sy < 0 else (y0 + h - r)
        for j in range(n + 1):
            a = math.radians(a0 + 90 * j / n)
            pts.append((ccx + r * math.cos(a), ccy + r * math.sin(a)))
    return pts


def slab_xy(mat, pts, z0, z1):
    """Extrude a convex (x, y) outline between z0 and z1."""
    m = len(pts)
    verts = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    faces = [tuple(reversed(range(m))), tuple(range(m, 2 * m))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)]
    acc[mat].solid(verts, faces)


def torus(mat, c, r, tube, n=40, k=8, axis='y'):
    """Ring of radius r, tube radius `tube`, lying flat (axis y) or standing across x (axis x)."""
    verts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(k):
            b = 2 * math.pi * j / k
            rr = r + tube * math.cos(b)
            u, v, w = rr * math.cos(a), tube * math.sin(b), rr * math.sin(a)
            verts.append((c[0] + u, c[1] + v, c[2] + w) if axis == 'y' else (c[0] + v, c[1] + u, c[2] + w))
    faces = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j)
             for i in range(n) for j in range(k)]
    acc[mat].solid(verts, faces)


def future_booth(x, z, facing, h=2.5):
    """Exaggerated 2127 booth: a tall white arch board (2.5 m; 1.45 m in the window row) with a frosted inset and a
    dark display, a pill-shaped name plate floating over the arch, and a stadium counter hovering over a lit gap and an
    oval plinth."""
    r = .8 if h > 2 else .55
    back = z - facing * .28
    slab_xy('venue_panel', arch_pts(x, 2.0, FLOOR, h, r, .1), *sorted((back - .05, back + .05)))
    face = back + facing * .05
    slab_xy('venue_frost', arch_pts(x, 1.76, FLOOR + .12, h - .24, r - .12, .06), *sorted((face, face + facing * .012)))
    dz0, dz1 = sorted((face + facing * .012, face + facing * .022))
    if h > 2:
        slab_xy('venue_dark', arch_pts(x, 1.44, FLOOR + .98, .72, .12, .12), dz0, dz1)
    # Pill name plate floating 0.2 m above the arch crown, with a lit underside.
    pz0, pz1 = sorted((back - .03, back + .03))
    slab_xy('venue_frost', arch_pts(x, 1.1, FLOOR + h + .22, .3, .15, .15), pz0, pz1)
    box('venue_under', x - .4, x + .4, FLOOR + h + .215, FLOOR + h + .22, back - .02, back + .02)
    # Stadium counter: thick, fully rounded ends, floating 0.82 m up over a light seam and an oval plinth.
    rounded('venue_panel', x, z, .95, .32, .32, FLOOR + .76, FLOOR + .86)
    rounded('venue_under', x, z, .85, .22, .22, FLOOR + .745, FLOOR + .76)
    rounded('venue_white', x, z, .62, .2, .2, FLOOR, FLOOR + .14)
    rounded('venue_under', x, z, .58, .16, .16, FLOOR + .14, FLOOR + .148)


def column_collars(x):
    """Two soft white collars round an inner column, each with a light seam on its underside."""
    for y in (FLOOR + 3.0, FLOOR + 6.6):
        rounded('venue_panel', x, 4.28, .78, .78, .3, y, y + .22)
        rounded('venue_frame', x, 4.28, .72, .72, .26, y + .22, y + .25)
        rounded('venue_metal', x, 4.28, .75, .75, .28, y + .25, y + .28)
        rounded('venue_under', x, 4.28, .74, .74, .28, y - .015, y)


def ring_lamp(x, z):
    """A floating halo replacing a lighting bar: white ring 1.4 m across with a lit inner band, on three hangers."""
    y = FLOOR + 8.4
    torus('venue_panel', (x, y, z), 1.4, .09, 40, 8)
    torus('venue_lamp', (x, y - .07, z), 1.4, .04, 40, 4)
    for i in range(3):
        a = 2 * math.pi * i / 3
        hx, hz = x + 1.4 * math.cos(a), z + 1.4 * math.sin(a)
        box('venue_metal', hx - .006, hx + .006, y + .09, CEIL - .3, hz - .006, hz + .006)


def booth(x, z, facing, h):
    """A shell-scheme booth: white backboard with a thin lit top edge, counter on slim steel legs."""
    back = z - facing * .28
    bz0, bz1 = sorted((back - .03, back + .03))
    box('venue_panel', x - .98, x + .98, FLOOR, FLOOR + h, bz0, bz1)
    face = back + facing * .031
    fz0, fz1 = sorted((face, face + facing * .008))
    box('venue_glow', x - .98, x + .98, FLOOR + h - .035, FLOOR + h - .02, fz0, fz1)
    if h > 2:
        box('venue_dark', x - .83, x + .83, FLOOR + .91, FLOOR + 1.66, fz0, fz1)
        hz0, hz1 = sorted((face, face + facing * .03))
        box('venue_glass', x - .5, x + .5, FLOOR + 1.76, FLOOR + 2.02, hz0, hz1)
    box('venue_panel', x - .9, x + .9, FLOOR + .68, FLOOR + .73, z - .3, z + .3)
    for dx in (-.79, .79):
        for dz in (-.23, .23):
            box('venue_metal', x + dx - .02, x + dx + .02, FLOOR, FLOOR + .68, z + dz - .02, z + dz + .02)
    box('venue_white', x - .8, x + .8, FLOOR + .22, FLOOR + .25, z - .22, z + .22)   # shelf


def hex_pts(u, h, r):
    return [(u + r * math.cos(math.radians(60 * k)), h + r * math.sin(math.radians(60 * k))) for k in range(6)]


# HAL223 resident pads (rex 12-02, Gemini target A): a glass pad floats, tilted toward the guest for hand gestures,
# over a low dark-metal cradle; opening/venueRoom.js draws the pad, its light ring and the light pool. voteLights.js
# VOTE_TABLET sits at the centre of the counter.
TABLET_Z = 10.86


def hal223_table(cx, z):
    """rex's HAL223 booth (concept sheet 12-02): a W1980 D700 H900 gunmetal counter with a cyan top edge, a hex light
    panel, blue and orange light bars and a hazard band; a 2.1 m back wall carrying a 65" monitor (top 933 mm over the
    counter), two cyan light pillars and the 200 mm caption bar (text in venueRoom.js); one tablet stand on the counter.
    The booth faces the window (−Z); the guest stands on the window side, so the guest's left is +X."""
    F, B = z - .35, z + .35
    L, R = cx + .99, cx - .99
    X = lambda u: cx - u                  # u: across the front, positive to the guest's right
    top = FLOOR + .9
    front = F + .02                       # cabinet face, the top overhangs it by 2 cm

    def face(mat, pts, proud=.012, base=0):
        slab_xy(mat, [(X(u), FLOOR + h) for u, h in pts], front - proud, front - base)

    def rect(mat, u0, u1, h0, h1, proud=.012, base=0):
        face(mat, [(u0, h0), (u1, h0), (u1, h1), (u0, h1)], proud, base)

    def skew(mat, u0, w, h0, h1, lean, proud=.012, base=0):
        face(mat, [(u0, h0), (u0 + w, h0), (u0 + w + lean, h1), (u0 + lean, h1)], proud, base)

    # Counter: feet, cabinet, glossy black top with a cyan edge on the guest side and both ends.
    for u in (-.93, .93):
        for zz in (F + .08, B - .08):
            box('hal_body', X(u) - .03, X(u) + .03, FLOOR, FLOOR + .06, zz - .03, zz + .03)
    box('hal_body', R, L, FLOOR + .06, top - .04, front, B)
    box('hal_top', R - .01, L + .01, top - .04, top, F, B)
    box('hal_cyan', R - .01, L + .01, top - .036, top - .02, F - .006, F)
    for x0, x1 in ((L + .01, L + .016), (R - .016, R - .01)):
        box('hal_cyan', x0, x1, top - .036, top - .02, F, B)

    # Front: hazard band along the foot, a seam above it, the right-hand vent module, panels and lights.
    rect('hal_body', -.97, .97, .07, .17, .006)
    for i in range(20):
        skew('hal_hazard', -.95 + i * .095, .045, .08, .16, .04, .01, .006)
    rect('venue_dark', -.97, .97, .185, .195, .004)
    rect('hal_panel', .56, .95, .21, .8)
    rect('hal_blue', .62, .89, .68, .74, .016, .012)
    for i in range(7):
        rect('venue_frame', .62, .89, .26 + i * .045, .275 + i * .045, .016, .012)
    rect('hal_panel', -.95, -.45, .66, .78)                         # name badge (label in three.js)
    for h, w in ((.6, .72), (.55, .6), (.5, .48)):
        skew('hal_blue', -.95, min(w, .66), h, h + .022, .02, .016)
    for i in range(6):
        skew('hal_cyan', -.92 + i * .1, .05, .25, .43, .12, .016)
    rect('hal_panel', -.25, .3, .21, .8, .008)
    face('hal_panel', hex_pts(.02, .52, .2), .014, .008)
    hexes = [(0, 0)] + [(math.sqrt(3) * .05 * math.cos(math.radians(30 + 60 * k)),
                         math.sqrt(3) * .05 * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
    for du, dh in hexes:
        face('hal_cyan', hex_pts(.02 + du, .52 + dh, .043), .02, .014)
    for du, dh in hexes[:4]:
        face('hal_orange', hex_pts(.395 + du * .84, .38 + dh * .84, .029), .02)
    rect('hal_orange', .31, .52, .23, .25, .02)
    rect('hal_orange', .50, .52, .25, .45, .02)
    skew('hal_blue', -.22, .36, .74, .765, .06, .02, .008)
    # Ends: vent slats, and an orange light along the foot of the guest's right end.
    for xs, sgn in ((L, 1), (R, -1)):
        x0, x1 = sorted((xs, xs + sgn * .01))
        for i in range(8):
            box('venue_dark', x0, x1, FLOOR + .3 + i * .05, FLOOR + .325 + i * .05, F + .2, B - .12)
    box('hal_orange', R - .012, R, FLOOR + .1, FLOOR + .118, F + .1, B - .1)

    # Back wall: full width, 2.1 m, an inset panel round the monitor with a cyan outline and hazard corners.
    box('hal_body', R, L, FLOOR, FLOOR + 2.1, B, B + .06)
    box('hal_panel', R + .14, L - .14, top + .02, FLOOR + 1.88, B - .012, B)
    mx0, mx1, my0, my1 = cx - .7225, cx + .7225, FLOOR + 1.0, FLOOR + 1.833   # 65" body 1445 x 833 on a 100 mm stand
    for a, b, c, d in ((mx0 - .05, mx1 + .05, my1 + .035, my1 + .043), (mx0 - .05, mx1 + .05, my0 - .043, my0 - .035),
                       (mx0 - .05, mx0 - .042, my0 - .035, my1 + .035), (mx1 + .042, mx1 + .05, my0 - .035, my1 + .035)):
        box('hal_cyan', a, b, c, d, B - .016, B - .012)
    for u0 in (-.66, .44):
        for i in range(3):
            skew_x = X(u0 + i * .07)
            slab_xy('hal_hazard', [(skew_x, top + .025), (skew_x - .035, top + .025), (skew_x - .06, top + .052),
                                   (skew_x - .025, top + .052)], B - .016, B - .012)
    # Monitor: glossy body on a neck and foot (screen image in three.js, just in front of the body).
    box('hal_top', mx0, mx1, my0, my1, B - .09, B - .03)
    box('hal_body', cx - .05, cx + .05, top + .012, my0, B - .07, B - .04)
    box('hal_body', cx - .25, cx + .25, top, top + .012, B - .22, B - .03)
    # Corner posts to the top of the wall, cyan light pillars with dark caps and a green status light.
    for xp in (L - .03, R + .03):
        rounded('hal_body', xp, B - .03, .025, .025, .02, top, FLOOR + 2.1)
    for xp in (L - .13, R + .13):
        rounded('hal_body', xp, B - .07, .045, .045, .02, top, top + .08)
        rounded('hal_tube', xp, B - .07, .028, .028, .026, top + .08, FLOOR + 1.72)
        rounded('hal_body', xp, B - .07, .045, .045, .02, FLOOR + 1.72, FLOOR + 1.86)
        box('hal_green', xp - .012, xp + .012, FLOOR + 1.79, FLOOR + 1.83, B - .119, B - .113)
    # Caption bar W1980 x H200 across the top, in front of the posts, cyan rules top and bottom.
    box('hal_body', R, L, FLOOR + 1.9, FLOOR + 2.1, B - .11, B - .055)
    for y in (FLOOR + 1.9, FLOOR + 2.094):
        box('hal_cyan', R, L, y, y + .006, B - .114, B - .11)

    # The one resident pad sits on a centred puck and brushed rim.
    rounded('hal_body', cx, TABLET_Z + .01, .16, .105, .1, top, top + .024)
    rounded('venue_metal', cx, TABLET_Z + .01, .145, .092, .088, top + .024, top + .029)


# ── Materials, UVs, export ───────────────────────────────────────────────────────
def material(name, spec, images):
    rgba, rough, metal, emit, strength, tex = spec
    m = bpy.data.materials.new(name)
    nodes = m.node_tree.nodes
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Alpha'].default_value = rgba[3]
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Strength'].default_value = strength
    if tex:
        node = nodes.new('ShaderNodeTexImage')
        node.image = images[tex[0]]
        m.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
    if rgba[3] < 1:
        m.surface_render_method = 'BLENDED'
    m.diffuse_color = rgba
    return m


def planar_uvs(me, tile):
    """World-scale planar UVs on each face's dominant axis (objects sit at the origin)."""
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        u, v = [(1, 2), (0, 2), (0, 1)][ax]
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = (co[u] / tile, co[v] / tile)
    bm.to_mesh(me)
    bm.free()


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    images = make_textures()
    build()
    root = bpy.data.objects.new('venue_22f_forum', None)
    bpy.context.scene.collection.objects.link(root)
    tris = 0
    for name, spec in MATS.items():
        a = acc[name]
        if not a.f:
            continue
        me = bpy.data.meshes.new(name)
        me.from_pydata(a.v, [], a.f)
        me.update()
        planar_uvs(me, spec[5][1] if spec[5] else 1.0)
        me.materials.append(material(name, spec, images))
        ob = bpy.data.objects.new(name, me)
        ob.parent = root
        bpy.context.scene.collection.objects.link(ob)
        tris += sum(len(p.vertices) - 2 for p in me.polygons)
    blend = os.path.join(HERE, 'venue-22f-forum.blend')
    glb = os.path.join(HERE, 'venue-22f-forum.glb')
    for img in images.values():
        img.pack()
        os.remove(bpy.path.abspath(img.filepath_raw))   # packed into the .blend and embedded in the GLB
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_texcoords=True, export_materials='EXPORT',
                              export_animations=False, export_cameras=False, export_lights=False, export_extras=False)
    print('@@BUILD@@', {'tris': tris, 'glb_bytes': os.path.getsize(glb)})


main()
