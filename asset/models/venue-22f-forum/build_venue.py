"""Fuji TV 22F Forum, the exhibition venue, as a stylised-real room for the opening (style round 1).

Run headless:  /Applications/Blender.app/Contents/MacOS/Blender -b -P asset/models/venue-22f-forum/build_venue.py
Writes venue-22f-forum.blend / .glb and the generated textures next to this file.

Coordinates are the opening's window-local metres (three.js): +X east, +Y up, +Z into the room (south), origin at the
centre of the Fuji exit pane; floor y = -2.4. The layout numbers are the ones in opening/holoRoom.js, so the solid room
and the hologram register exactly. Round 1 covers only the HAL223 neighbourhood: the booth block between the inner
column row and the south wall, x -14..10. Site-only (LIBRARY.md route 4): the real venue's shell and its booths.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from geo_helpers import Acc, obox  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FLOOR, CEIL = -2.4, -2.4 + 12
SOUTH = 17.298
X0, X1 = -21.0, 14.5          # round-1 extent
Z0 = 3.6                       # the inner column row's north face
COLUMNS = [-20.15, -10.6, -7.4, 2.2, 5.4]
BOOTH_X = [-18.85, -15.6, -12.35, -5.9, -2.65, .6, 6.85, 10.1]
ROWS = [  # z, facing (-1 faces the window), ids per BOOTH_X (holoRoom boothRows, columns 3-10)
    (5.28, -1, [410, 411, 412, 203, 226, 227, 458, 446]),
    (6.03, 1, [416, 417, 418, 204, 224, 225, 457, 447]),
    (10.97, -1, [422, 423, 424, 205, 222, 223, 456, 449]),
    (11.72, 1, [428, 429, 201, 206, 219, 220, 455, 450]),
    (16.68, -1, [465, 466, 207, 208, 209, 221, 454, 451]),
]

MATS = {  # name: (rgba, roughness, metallic, emission rgb, strength, texture)
    'venue_white': ((.86, .86, .84, 1), .55, 0, None, 0, None),
    'venue_panel': ((.93, .93, .92, 1), .35, 0, None, 0, None),
    'venue_metal': ((.66, .68, .70, 1), .32, .7, None, 0, None),
    'venue_dark': ((.07, .08, .09, 1), .25, .1, None, 0, None),
    'venue_carpet': ((1, 1, 1, 1), .95, 0, None, 0, ('carpet', 4.0)),
    'venue_stripe': ((.70, .69, .64, 1), .95, 0, None, 0, None),
    'venue_marble': ((1, 1, 1, 1), .18, 0, None, 0, ('marble', 3.0)),
    'venue_perf': ((1, 1, 1, 1), .2, .4, None, 0, ('perf', 1.05)),
    'venue_ceiling': ((.90, .90, .89, 1), .7, 0, None, 0, None),
    'venue_glow': ((.50, .84, .77, 1), .4, 0, (.50, .84, .77), 4.0, None),
    'venue_glow_white': ((.88, .95, 1, 1), .4, 0, (.88, .95, 1), 5.0, None),
    'venue_amber': ((.91, .72, .45, 1), .4, 0, (.91, .72, .45), 4.0, None),
    'venue_glass': ((.62, .80, .82, .35), .08, 0, None, 0, None),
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
    quad_y('venue_carpet', X0, X1, Z0 - 3.6, SOUTH, FLOOR)
    start = -33.6 + 1.2
    while start < X1:
        for i in range(6):
            x = start + i * .7
            if X0 < x < X1 - .2:
                quad_y('venue_stripe', x, x + .2, .22, SOUTH - .18, FLOOR + .004)
        start += 10

    # Inner columns: two piers with three spandrels, leaving the two square openings of the photos.
    for x in COLUMNS:
        for off in (-.43, .43):
            box('venue_metal', x + off - .17, x + off + .17, FLOOR, CEIL, 3.73, 4.83)
        for b, t in ((FLOOR, 1.95), (3.5, 5.65), (7.3, CEIL)):
            box('venue_white', x - .26, x + .26, b, t, 3.74, 4.82)
        # 2127: a light seam on each pier's room face.
        for off in (-.43, .43):
            box('venue_glow_white', x + off - .015, x + off + .015, FLOOR + .3, CEIL - .3, 4.83, 4.845)
    # 23F/24F corridor slabs between the column rows.
    for y in (2.08, 5.6):
        box('venue_white', X0, X1, y, y + .72, 0, 4.06)
        box('venue_glow', X0, X1, y + .24, y + .30, 4.06, 4.075)

    # South wall: marble to 4 m, a light seam, then perforated glass to the ceiling; one pair of steel doors.
    wall_z = SOUTH
    doors = [-14.7, .75, 10.1]
    edges = [X0] + [e for d in doors for e in (d - .9, d + .9)] + [X1]
    for a, b in zip(edges[::2], edges[1::2]):
        box('venue_marble', a, b, FLOOR, FLOOR + 3.96, wall_z, wall_z + .16)
    for door_x in doors:
        box('venue_marble', door_x - .9, door_x + .9, FLOOR + 2.7, FLOOR + 3.96, wall_z, wall_z + .16)
        box('venue_metal', door_x - .84, door_x + .84, FLOOR, FLOOR + 2.6, wall_z + .04, wall_z + .12)
        box('venue_dark', door_x - .012, door_x + .012, FLOOR, FLOOR + 2.6, wall_z + .02, wall_z + .04)
        for dx in (-.1, .1):
            box('venue_metal', door_x + dx - .012, door_x + dx + .012, FLOOR + 1, FLOOR + 1.45, wall_z - .02, wall_z + .02)
        box('venue_glow', door_x - .16, door_x + .16, FLOOR + 2.72, FLOOR + 2.85, wall_z - .02, wall_z)
    box('venue_glow_white', X0, X1, FLOOR + 3.96, FLOOR + 4.02, wall_z - .01, wall_z + .1)
    quad_z('venue_perf', X0, X1, FLOOR + 4.02, CEIL, wall_z + .02, -1)
    x = X0
    while x <= X1:
        box('venue_metal', x - .02, x + .02, FLOOR + 4.02, CEIL, wall_z - .03, wall_z + .02)
        x += 2.15

    # Ceiling: white slats sagging toward mid-hall, 0.9 m wide on a 1.2 m pitch, dark gaps between.
    quad_y_down = lambda x0, x1, z0, z1, y0, y1: acc['venue_ceiling'].surface(
        [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], [(0, 1, 2, 3)], lambda c: (0, -1, 0))
    x = -33.6
    while x < X1:
        if x + .9 > X0:
            for i in range(10):
                za, zb = SOUTH * i / 10, SOUTH * (i + 1) / 10
                ya = CEIL - .32 * math.sin(math.pi * i / 10)
                yb = CEIL - .32 * math.sin(math.pi * (i + 1) / 10)
                quad_y_down(max(x, X0), min(x + .9, X1), za, zb, ya, yb)
        x += 1.2
    box('venue_dark', X0, X1, CEIL + .05, CEIL + .1, 0, SOUTH)

    # Booths.
    for z, facing, ids in ROWS:
        for x, bid in zip(BOOTH_X, ids):
            if bid:
                booth(x, z, facing, bid == 223)


def booth(x, z, facing, featured):
    """A 2127 shell-scheme booth: white backboard with a lit frame, floating counter, slim steel legs."""
    back = z - facing * .35
    h = 2.1
    bz0, bz1 = sorted((back - .03, back + .03))
    box('venue_panel', x - .98, x + .98, FLOOR, FLOOR + h, bz0, bz1)
    face = back + facing * .031          # the guest-facing skin of the board
    fz0, fz1 = sorted((face, face + facing * .012))
    accent = 'venue_amber' if featured else 'venue_glow'
    # Lit frame: top bar and both edges, plus a skirting glow at the floor.
    box(accent, x - .98, x + .98, FLOOR + h - .05, FLOOR + h - .02, fz0, fz1)
    for ex in (-.97, .97):
        box('venue_glow_white', x + ex - .012, x + ex + .012, FLOOR + .1, FLOOR + h - .06, fz0, fz1)
    box(accent, x - .9, x + .9, FLOOR + .015, FLOOR + .035, fz0, fz1)
    # Dark graphic field (the label meshes in three.js sit on it).
    box('venue_dark', x - .83, x + .83, FLOOR + .91, FLOOR + 1.66, fz0, fz1)
    # Header sign plate.
    hz0, hz1 = sorted((face, face + facing * .03))
    box('venue_glass', x - .5, x + .5, FLOOR + 1.76, FLOOR + 2.02, hz0, hz1)
    # Counter: thick white top with a luminous front lip, floating on four steel legs.
    box('venue_panel', x - .9, x + .9, FLOOR + .68, FLOOR + .73, z - .3, z + .3)
    lip = z + facing * .3                # the visitor's edge
    lz0, lz1 = sorted((lip, lip + facing * .01))
    box(accent, x - .9, x + .9, FLOOR + .69, FLOOR + .705, lz0, lz1)
    for dx in (-.79, .79):
        for dz in (-.23, .23):
            box('venue_metal', x + dx - .02, x + dx + .02, FLOOR, FLOOR + .68, z + dz - .02, z + dz + .02)
    box('venue_white', x - .8, x + .8, FLOOR + .22, FLOOR + .25, z - .22, z + .22)   # shelf
    if featured:
        # The guest's tablet on its stand, glass dark until the vote, and two small speakers.
        box('venue_dark', x + .14 - .16, x + .14 + .16, FLOOR + .73, FLOOR + .745, z - .1, z + .1)
        for dx in (-.53, .53):
            box('venue_metal', x + dx - .18, x + dx + .18, FLOOR + .73, FLOOR + .76, z - .1, z + .1)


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
