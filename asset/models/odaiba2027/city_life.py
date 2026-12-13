"""Environment pass 2 (2026-12-14): the 2027 street-life library: vehicles, traffic furniture, parking kit.

Like city_trees: the city GLBs carry Empties (PROP27_<kind>, extras proxy='prop', species=<kind>); one low-poly model per
kind is built at the origin and exported once (odaiba2027_props.glb) for the program to instance; the .blend instances
the same models. Everything is 2027 Tokyo (no 2127 vehicle: the repo's car-family-2127 / vehicle-refs are futuristic).
Models face +X (vehicles drive along +X), stand on z = 0, use z27_paint / lamp roles only (shared materials: one draw
call per material when the program batches them).

  vehicles   sedan_white / sedan_silver / sedan_black / sedan_blue (4.7 m), kei_white / kei_beige (3.4 m tall wagon),
             taxi (JPN TAXI type, deep indigo, roof lamp), van_white (1-box van), truck (2 t box truck), bus (Toei-style
             10.5 m city bus, white with green band)
  traffic    guard (4 m white guard pipe: posts at 0 and 2 m, the next segment closes it), bollard, ped_signal (pedestrian
             signal, red over green figure box), speed50 / speed40 (regulatory disc), mirror (orange curve mirror),
             sign_name (blue street-name plate), sign_dir (overhead cantilever blue direction board, 7 m reach)
  street     bench, vending (pair of machines), bikerack (rack with four bicycles), bus_pole, bus_shelter
  parking    booth (pay booth), gate (barrier), psign (blue P), wheelstop
"""
import math

import bpy

import z27_geom as G
import z27_kit as K

VEHICLES = ('sedan_white', 'sedan_silver', 'sedan_black', 'sedan_blue', 'kei_white', 'kei_beige', 'taxi', 'van_white',
            'truck', 'bus')
FURNITURE = ('guard', 'bollard', 'ped_signal', 'signal', 'speed50', 'speed40', 'mirror', 'sign_name', 'sign_dir', 'bench', 'vending',
             'bikerack', 'bus_pole', 'bus_shelter', 'booth', 'gate', 'psign', 'wheelstop')
KINDS = VEHICLES + FURNITURE
# footprint half sizes (m, along X / Y) for placement tests
SIZE = {'sedan_white': (2.35, .9), 'sedan_silver': (2.35, .9), 'sedan_black': (2.35, .9), 'sedan_blue': (2.35, .9),
        'kei_white': (1.7, .74), 'kei_beige': (1.7, .74), 'taxi': (2.2, .87), 'van_white': (2.35, .85), 'truck': (2.4, .9),
        'bus': (5.25, 1.25)}

COL = {'body_white': '#E6E6E2', 'body_silver': '#A7ABAF', 'body_black': '#24272A', 'body_blue': '#3A4F72',
       'body_beige': '#D6CBB2', 'body_taxi': '#1E2840', 'body_bus': '#E4E4DF', 'bus_band': '#2F7B52', 'car_glass': '#262D33',
       'tyre': '#1B1B1B', 'car_trim': '#3B3E41', 'taxi_lamp': '#E9DCA6', 'tail': '#8E2626',
       'guard_white': '#EFEFEA', 'steel': '#9EA3A6', 'sig_body': '#3E4245', 'sig_red': '#B8463A', 'sig_green': '#3FA27C', 'sig_amber': '#D99A3A',
       'sign_red': '#C23B32', 'sign_white': '#F1F1EC', 'sign_blue': '#2C5AA0', 'mirror_orange': '#E0782E',
       'mirror_face': '#C9D0D4', 'bench_wood': '#8A6A4C', 'concrete': '#BDB9B0', 'vend_white': '#E9E9E4',
       'vend_blue': '#3462A8', 'vend_red': '#B83A33', 'vend_panel': '#2B3034', 'bike': '#4A4F55', 'shelter_roof': '#C9CDCF',
       'shelter_glass': '#7C8C94', 'booth_white': '#E2E0DA', 'gate_yellow': '#E3BD38', 'gate_black': '#2B2B2B'}


def _hex(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def materials(M):
    for r, h in COL.items():
        M.role('lf_' + r, 'z27_paint', _hex(h))


def bx(acc, x0, x1, y0, y1, z0, z1, faces='all'):
    G.box(acc, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) / 2, 0, 0), (0, (y1 - y0) / 2, 0), (0, 0, (z1 - z0) / 2), faces)


def taper(acc, x0, x1, y, z0, z1, xt0, xt1, yt):
    """Cabin: bottom rectangle x0..x1 / +-y at z0, top rectangle xt0..xt1 / +-yt at z1 (glass sides and screens)."""
    b = [(x0, -y, z0), (x1, -y, z0), (x1, y, z0), (x0, y, z0)]
    t = [(xt0, -yt, z1), (xt1, -yt, z1), (xt1, yt, z1), (xt0, yt, z1)]
    for i in range(4):
        j = (i + 1) % 4
        acc.quad(b[i], b[j], t[j], t[i])
    acc.face(t)


def profile(acc, prof, W):
    """Body extruded across the width from a CCW side profile [(x, z)]: hood, cowl and boot read (r2: boxes read as
    toy blocks in the 9 m close-ups)."""
    h = W / 2
    acc.face([(x, -h, z) for x, z in prof])
    acc.face([(x, h, z) for x, z in reversed(prof)])
    n = len(prof)
    for i in range(n):
        (x0, z0), (x1, z1) = prof[i], prof[(i + 1) % n]
        acc.quad((x0, -h, z0), (x0, h, z0), (x1, h, z1), (x1, -h, z1))


def wheels(b, L, W, r=.31, inset=.75):
    ty = b.a('p', 'lf_tyre')
    for x in (L / 2 - inset, -L / 2 + inset):
        for s in (1, -1):
            G.tube(ty, [(x, s * (W / 2 - .2), r), (x, s * (W / 2 + .01), r)], r, n=8, caps=True)


def car(b, kind):
    L, W = 4.7, 1.78
    body = {'sedan_white': 'body_white', 'sedan_silver': 'body_silver', 'sedan_black': 'body_black',
            'sedan_blue': 'body_blue'}.get(kind)
    gl, tr = b.a('p', 'lf_car_glass'), b.a('p', 'lf_car_trim')
    if kind.startswith('sedan'):
        bd = b.a('p', 'lf_' + body)
        profile(bd, [(-2.35, .3), (2.3, .3), (2.35, .55), (2.22, .78), (1.15, .95), (-2.0, .98), (-2.35, .82)], W)
        taper(gl, -1.25, 1.12, W / 2 - .06, .96, 1.42, -.75, .35, W / 2 - .2)
        bx(bd, -.75, .35, -(W / 2 - .2), W / 2 - .2, 1.42, 1.45)
    elif kind.startswith('kei'):
        L, W = 3.4, 1.48
        bd = b.a('p', 'lf_body_white' if kind == 'kei_white' else 'lf_body_beige')
        profile(bd, [(-1.7, .25), (1.68, .25), (1.7, .5), (1.62, .85), (1.15, 1.0), (-1.7, 1.0)], W)
        taper(gl, -1.65, 1.12, W / 2 - .03, 1.0, 1.62, -1.62, .55, W / 2 - .09)
        bx(bd, -1.62, .55, -(W / 2 - .09), W / 2 - .09, 1.62, 1.70)
    elif kind == 'taxi':
        L, W = 4.4, 1.7
        bd = b.a('p', 'lf_body_taxi')
        profile(bd, [(-2.2, .3), (2.15, .3), (2.2, .55), (2.1, .82), (1.35, 1.0), (-2.0, 1.02), (-2.2, .85)], W)
        taper(gl, -2.05, 1.3, W / 2 - .04, 1.0, 1.68, -1.9, .55, W / 2 - .12)
        bx(bd, -1.9, .55, -(W / 2 - .12), W / 2 - .12, 1.68, 1.73)
        bx(b.a('p', 'lf_taxi_lamp'), -.4, -.05, -.18, .18, 1.73, 1.92)
    elif kind == 'van_white':
        L, W = 4.7, 1.7
        bd = b.a('p', 'lf_body_white')
        bx(bd, -L / 2, L / 2, -W / 2, W / 2, .3, 1.15)
        bx(bd, -L / 2, L / 2 - .9, -W / 2, W / 2, 1.15, 1.98)
        taper(gl, L / 2 - .9, L / 2 - .05, W / 2, 1.15, 1.9, L / 2 - .9, L / 2 - .5, W / 2 - .04)
        bx(gl, -.2, 1.4, -W / 2 - .005, W / 2 + .005, 1.25, 1.75, faces={'+y', '-y'})
    elif kind == 'truck':
        L, W = 4.8, 1.75
        cab = b.a('p', 'lf_body_white')
        bx(cab, L / 2 - 1.5, L / 2, -W / 2, W / 2, .35, 1.2)
        taper(gl, L / 2 - 1.5, L / 2 - .05, W / 2, 1.2, 2.05, L / 2 - 1.5, L / 2 - .4, W / 2 - .05)
        bx(cab, L / 2 - 1.5, L / 2 - .4, -(W / 2 - .05), W / 2 - .05, 2.05, 2.1)
        bx(tr, -L / 2, L / 2 - 1.55, -W / 2, W / 2, .5, .62)
        bx(b.a('p', 'lf_body_silver'), -L / 2, L / 2 - 1.6, -W / 2 - .05, W / 2 + .05, .62, 2.55)
    elif kind == 'bus':
        L, W = 10.5, 2.5
        bd = b.a('p', 'lf_body_bus')
        bx(bd, -L / 2, L / 2, -W / 2, W / 2, .32, 1.15)
        bx(gl, -L / 2 + .2, L / 2, -W / 2 + .02, W / 2 - .02, 1.15, 2.45)
        bx(bd, -L / 2, L / 2, -W / 2, W / 2, 2.45, 3.05)
        bx(bd, -L / 2, -L / 2 + .2, -W / 2, W / 2, 1.15, 2.45)
        for x in (-3.2, -.8, 1.6):                                 # window pillars
            bx(bd, x, x + .14, -W / 2 - .005, W / 2 + .005, 1.15, 2.45, faces={'+y', '-y'})
        bx(b.a('p', 'lf_bus_band'), -L / 2 - .01, L / 2 + .01, -W / 2 - .01, W / 2 + .01, .85, 1.05)
        bx(b.a('p', 'lf_body_silver'), -2.0, 1.0, -.8, .8, 3.05, 3.35)
        wheels(b, L, W, r=.48, inset=2.1)
        bx(b.a('p', 'lf_tail'), -L / 2 - .01, -L / 2, -W / 2 + .1, -W / 2 + .35, .7, 1.0, faces={'-x'})
        bx(b.a('p', 'lf_tail'), -L / 2 - .01, -L / 2, W / 2 - .35, W / 2 - .1, .7, 1.0, faces={'-x'})
        return
    wheels(b, L, W)
    bx(tr, -L / 2 - .02, L / 2 + .02, -W / 2 + .05, W / 2 - .05, .22, .36)               # bumpers / sills
    bx(b.a('p', 'lf_tail'), -L / 2 - .01, -L / 2, -W / 2 + .08, -W / 2 + .35, .62, .78, faces={'-x'})
    bx(b.a('p', 'lf_tail'), -L / 2 - .01, -L / 2, W / 2 - .35, W / 2 - .08, .62, .78, faces={'-x'})
    bx(b.a('p', 'lamp'), L / 2, L / 2 + .01, -W / 2 + .08, -W / 2 + .38, .62, .74, faces={'+x'})
    bx(b.a('p', 'lamp'), L / 2, L / 2 + .01, W / 2 - .38, W / 2 - .08, .62, .74, faces={'+x'})


def disc(acc, c, r, axis_u, axis_v, n=12):
    """Flat disc at c spanned by unit axes u, v (normal u x v)."""
    acc.face([(c[0] + r * (math.cos(2 * math.pi * i / n) * axis_u[0] + math.sin(2 * math.pi * i / n) * axis_v[0]),
               c[1] + r * (math.cos(2 * math.pi * i / n) * axis_u[1] + math.sin(2 * math.pi * i / n) * axis_v[1]),
               c[2] + r * (math.cos(2 * math.pi * i / n) * axis_u[2] + math.sin(2 * math.pi * i / n) * axis_v[2])) for i in range(n)])


def furniture(b, kind):
    a = lambda r: b.a('p', 'lf_' + r)  # noqa: E731
    if kind == 'guard':                       # ガードパイプ: 0.8 m, three rails
        for x in (0.0, 2.0):
            G.cyl(a('guard_white'), (x, 0), .03, -.1, .82, n=6)
        for z in (.4, .6, .8):
            G.tube(a('guard_white'), [(0, 0, z), (4.0, 0, z)], .025, n=5, caps=False)
    elif kind == 'bollard':
        G.cyl(a('steel'), (0, 0), .06, 0, .85, n=8)
        G.cyl(a('guard_white'), (0, 0), .065, .6, .7, n=8, caps=(False, False))
    elif kind == 'ped_signal':                # faces +X (the waiting walker across the street sees it)
        G.cyl(a('steel'), (0, 0), .07, 0, 3.4, n=8)
        bx(a('sig_body'), .05, .35, -.2, .2, 2.3, 3.2)
        bx(a('sig_red'), .35, .36, -.15, .15, 2.8, 3.1, faces={'+x'})
        bx(a('sig_green'), .35, .36, -.15, .15, 2.4, 2.7, faces={'+x'})
    elif kind == 'signal':                    # 車両用信号: pole on the left kerb, arm over the lanes (+Y), horizontal head
        G.cyl(a('steel'), (0, 0), .11, 0, 5.9, n=8)                 # facing +X; seen by the driver (looking -X) green
        G.tube(a('steel'), [(0, 0, 5.55), (0, 5.6, 5.55)], .07, n=6)  # on the left (-Y side of the head)
        bx(a('sig_body'), -.12, .12, 4.25, 5.55, 5.0, 5.32)
        for y0, col in ((4.33, 'sig_green'), (4.75, 'sig_amber'), (5.17, 'sig_red')):
            bx(a(col), .12, .125, y0, y0 + .3, 5.02, 5.3, faces={'+x'})
        bx(a('sig_body'), .12, .3, 4.25, 5.55, 5.32, 5.34)          # visor
    elif kind in ('speed50', 'speed40'):
        G.cyl(a('steel'), (0, 0), .035, 0, 2.6, n=6)
        disc(a('sign_red'), (.05, 0, 2.6), .3, (0, 1, 0), (0, 0, 1), n=14)
        disc(a('sign_white'), (.06, 0, 2.6), .24, (0, 1, 0), (0, 0, 1), n=14)
        for y in ((-.1, -.02), (.02, .1)):     # the blue numerals, as two blocks
            bx(a('sign_blue'), .06, .065, y[0], y[1], 2.5, 2.7, faces={'+x'})
    elif kind == 'mirror':                    # カーブミラー
        G.cyl(a('mirror_orange'), (0, 0), .04, 0, 2.7, n=6)
        disc(a('mirror_orange'), (.06, 0, 2.75), .42, (0, -1, 0), (0, 0, 1), n=14)
        disc(a('mirror_face'), (.08, 0, 2.75), .38, (0, 1, 0), (0, 0, 1), n=14)
    elif kind == 'sign_name':
        G.cyl(a('steel'), (0, 0), .04, 0, 3.0, n=6)
        bx(a('sign_blue'), .04, .07, -.85, .85, 2.55, 3.05)
        bx(a('sign_white'), .07, .075, -.65, .55, 2.75, 2.85, faces={'+x'})
    elif kind == 'sign_dir':                  # F型 overhead board: pole at the kerb, arm over the lanes (+Y)
        G.cyl(a('steel'), (0, 0), .16, 0, 7.3, n=10)
        G.tube(a('steel'), [(0, 0, 7.0), (0, 7.2, 7.0)], .1, n=6)
        bx(a('sign_blue'), .14, .2, 2.4, 6.9, 5.2, 7.25)
        for k, (y0, y1) in enumerate(((2.8, 4.6), (2.8, 4.0), (5.0, 6.5))):
            bx(a('sign_white'), .2, .205, y0, y1, 6.6 - k * .5, 6.85 - k * .5, faces={'+x'})
        bx(a('sign_white'), .2, .205, 5.6, 5.85, 5.4, 6.2, faces={'+x'})     # arrow shaft
    elif kind == 'bench':
        for x in (-.7, .7):
            bx(a('concrete'), x - .08, x + .08, -.2, .2, 0, .4)
        for i in range(4):
            bx(a('bench_wood'), -.9, .9, -.22 + i * .115, -.13 + i * .115, .4, .45)
    elif kind == 'vending':                   # two machines side by side, fronts +X
        for y0, col in ((-1.0, 'vend_white'), (0.0, 'vend_blue')):
            bx(a(col), -.37, .37, y0 + .02, y0 + .98, 0, 1.83)
            bx(a('vend_panel'), .37, .38, y0 + .1, y0 + .9, .95, 1.55, faces={'+x'})
            bx(b.a('p', 'lamp'), .37, .38, y0 + .12, y0 + .88, 1.6, 1.75, faces={'+x'})
    elif kind == 'bikerack':
        bx(a('steel'), -2.0, 2.0, -.05, .05, 0, .08)
        for i in range(4):
            x = -1.5 + i * 1.0
            for yo in (-.55, .55):
                pts = [(x + .33 * math.cos(2 * math.pi * k / 8), yo, .33 + .33 * math.sin(2 * math.pi * k / 8)) for k in range(9)]
                G.tube(a('bike'), pts, .025, n=4, caps=False)
            G.tube(a('bike'), [(x, -.55, .33), (x, -.1, .75), (x, .55, .33)], .025, n=4, caps=False)
            G.tube(a('bike'), [(x, -.1, .75), (x, .35, .85)], .02, n=4, caps=False)
    elif kind == 'bus_pole':                  # 都営 bus stop pole: round sign on a weighted post
        G.cyl(a('concrete'), (0, 0), .25, 0, .12, n=10)
        G.cyl(a('steel'), (0, 0), .04, .12, 2.3, n=6)
        disc(a('bus_band'), (.04, 0, 2.15), .27, (0, 1, 0), (0, 0, 1), n=14)
        disc(a('sign_white'), (.05, 0, 2.15), .21, (0, 1, 0), (0, 0, 1), n=14)
        bx(a('sign_white'), .02, .06, -.15, .15, 1.2, 1.7)
    elif kind == 'bus_shelter':               # 4 m roof, glass back toward -X (the roadside is +X)
        for y in (-1.8, 1.8):
            bx(a('steel'), -.8, -.72, y - .04, y + .04, 0, 2.45)
        bx(a('shelter_roof'), -.95, .55, -2.0, 2.0, 2.45, 2.55)
        bx(a('shelter_glass'), -.82, -.8, -1.8, 1.8, .15, 2.3)
        bx(a('concrete'), -.75, -.35, -1.2, 1.2, .38, .45)
    elif kind == 'booth':
        bx(a('booth_white'), -.7, .7, -.7, .7, 0, 1.0)
        bx(b.a('p', 'lf_car_glass'), -.68, .68, -.68, .68, 1.0, 2.05)
        bx(a('booth_white'), -.85, .85, -.85, .85, 2.05, 2.3)
    elif kind == 'gate':                      # barrier on the left of the lane, arm along +Y
        bx(a('booth_white'), -.2, .2, -.2, .2, 0, 1.0)
        bx(a('gate_yellow'), -.04, .04, .1, 3.2, .85, .93)
        for k in range(4):
            bx(a('gate_black'), -.045, .045, .5 + k * .7, .8 + k * .7, .84, .94)
    elif kind == 'psign':
        G.cyl(a('steel'), (0, 0), .05, 0, 3.6, n=6)
        bx(a('sign_blue'), .05, .09, -.45, .45, 2.7, 3.6)
        bx(a('sign_white'), .09, .095, -.2, -.08, 2.85, 3.45, faces={'+x'})
        bx(a('sign_white'), .09, .095, -.08, .18, 3.3, 3.45, faces={'+x'})
        bx(a('sign_white'), .09, .095, .1, .2, 3.1, 3.33, faces={'+x'})
        bx(a('sign_white'), .09, .095, -.08, .18, 3.05, 3.15, faces={'+x'})
    elif kind == 'wheelstop':
        bx(a('concrete'), -.07, .07, -.8, .8, 0, .1)


def build(M, coll, tag='CITY27'):
    """{kind: collection} and {kind: [mesh object]}, like city_trees.build."""
    cols, objs = {}, {}
    for kind in KINDS:
        b = K.B(M)
        (car if kind in VEHICLES else furniture)(b, kind)
        c = bpy.data.collections.new(f'{tag}_PROXY_{kind}')
        coll.children.link(c)
        parts = [(g, r, acc) for (g, r), acc in b.parts.items() if acc.f]
        ob = K.merged_mesh(f'PROXY27_{kind}', parts, M, c, None)
        ob['species'] = kind
        cols[kind] = c
        objs[kind] = [ob]
    return cols, objs
