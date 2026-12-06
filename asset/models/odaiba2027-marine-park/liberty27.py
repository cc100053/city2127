"""Odaiba 2027, round 8: the Statue of Liberty at Odaiba Marine Park (お台場 自由の女神像), sculpted procedurally.

Frame: L(a, b, z) = a to the statue's right, b forward (the way she faces), z above the pedestal top (her sole).
Proportions: the New York statue's published dimensions scaled to 11.0 m sole -> torch tip (東京都港湾局: 像の高さ約11m):
chin 6.83, crown of the head 8.09 (head 1.26 m), head 0.73 m ear to ear, nose 0.35, right arm 3.06 m, waist 2.5 m
across, tablet 1.72 x 0.99 x 0.15 m. Pose and drapery from the photos (DIMENSIONS.md, round 8): right arm almost straight
up, slightly forward and out, torch cup and a separate flame; left forearm across the body under the tablet, which leans
back against her left side with its face turned forward-left; the mantle falls from the left shoulder diagonally to the
right hip (three ridges), stacks in folds under the tablet arm, and drops in vertical folds from the waist to the feet;
right foot forward under the hem, left heel lifted behind.
Materials (roles): patina (lit drapery), patina_dark (fold valleys, eye/nostril shadows), patina_edge (ridges, face,
crown rays, tablet), gilt (flame, torch rim). Clay checks render the same geometry in one grey.
"""
import math

H = 11.0
NA = 56                                      # loft points round the body


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def gauss(x, w):
    return math.exp(-(x / w) ** 2)


def ang_d(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


# body section half-widths (rx across, ry front-back) and forward shift dy, by height z (sole = 0)
# round 9: NY "thickness of waist 10.67 m" x 11/46 = 2.55 m -> rx 1.27; hem spreads on the plinth, shoulders 2.6 m
BODY = [(0.00, 1.46, 1.16, .12), (0.25, 1.42, 1.12, .12), (1.0, 1.34, 1.04, .10), (2.0, 1.28, .96, .08), (2.8, 1.26, .90, .06),
        (3.6, 1.24, .86, .05), (4.2, 1.27, .84, .05), (4.9, 1.30, .84, .05), (5.5, 1.32, .82, .04), (5.85, 1.28, .76, .02),
        (6.12, 1.16, .68, .0), (6.32, .94, .56, .0), (6.45, .62, .44, .02), (6.55, .32, .32, .04)]
# sloping shoulders; round 10 (photo 019, 2020-03-20, from her right front): the mantle rides higher on the shoulders and
# round the neck, so no bare neck shows between the drapery and the jaw


def body_rx(z):
    for (z0, a0, b0, d0), (z1, a1, b1, d1) in zip(BODY, BODY[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t, d0 + (d1 - d0) * t
    return BODY[-1][1:]


def drape(th, z):
    """Outward displacement (m) of the robe surface at angle th (0 = her front, + toward her right) and height z: the
    three fold groups and the mantle's front layer. Returns (d, valley) - valley True in the fold hollows."""
    d = 0.0
    # 1. mantle from the left shoulder diagonally to the right hip: three parallel ridges across the front and sides
    s = math.sin(th)                                   # -1 her left .. +1 her right
    front = smooth((math.cos(th) + .45) / .9)
    for k, off in enumerate((0.0, .42, .84)):
        z0 = 6.05 - off - (s + 1) * 1.25               # left shoulder high, right hip low
        d += front * .085 * (1 - .15 * k) * gauss(z - z0, .16)
    # mantle layer: proud of the dress above its diagonal hem (front-back layering in the side view)
    hem = 3.55 + (1 - s) * .9                           # hem lower on her left
    d += front * .07 * smooth((z - hem) / .35) * smooth((6.2 - z) / .3)        # wide transition: no stair-stepped hem
    # 2. stacked folds under the tablet arm (her left side, z 3.6 .. 5.2)
    left = gauss(ang_d(th, -math.pi / 2), .55)
    d += left * .07 * smooth((z - 3.5) / .3) * smooth((5.3 - z) / .3) * math.sin(z * 15.0)
    # 3. falling folds from the waist to the feet: vertical ridges, deeper toward the hem
    fall = smooth((4.0 - z) / 2.6)
    d += fall * (.035 + .085 * smooth((2.2 - z) / 2.2)) * math.sin(9 * th + .6 + .25 * math.sin(z * 1.3))
    # the back: one broad fold from the shoulders (cloak) and fewer ridges
    back = gauss(ang_d(th, math.pi), .9)
    d += back * .09 * math.sin(7 * th + z * .25) * smooth((6.0 - z) / .8)       # round 9: cloak folds read from the walkway (photo 000)
    # round 9 (photos 010 / 001): the mantle cascades off the tablet forearm down her left side to the knees - the
    # left silhouette swells and hangs in deep tiers; the right knee pushes the dress forward; the torch-arm sleeve
    # and the robe it pulls up fill out her right flank under the raised arm
    lside = gauss(ang_d(th, -1.35), .5)
    d += lside * (.2 * smooth((z - 1.6) / .8) * smooth((5.4 - z) / .5) + .06 * math.sin(z * 6.0) * smooth((z - 1.8) / .5))
    d += gauss(ang_d(th, .35), .35) * .1 * gauss(z - 2.5, .55)
    d += gauss(ang_d(th, 1.45), .4) * .1 * smooth((z - 4.6) / .5) * smooth((6.2 - z) / .3)
    return d, False              # round 9: no dark-patina quads in the hollows (they read as black blocks); relief only


def L_of(frame):
    cx, cy, zp, fw, rt = frame

    def L(a, b, z):
        return (cx + a * rt[0] + b * fw[0], cy + a * rt[1] + b * fw[1], zp + z)
    return L


def loft(L, accs, rings, closed_top=False, valley=None):
    """rings: list of lists of (a, b, z) with the same count; accs = (lit, dark); valley(i, k) picks the dark role."""
    n = len(rings[0])
    for i in range(len(rings) - 1):
        for k in range(n):
            m = (k + 1) % n
            q = [L(*rings[i][k]), L(*rings[i][m]), L(*rings[i + 1][m]), L(*rings[i + 1][k])]
            acc = accs[1] if valley and valley(i, k) else accs[0]
            acc.quad(*q[::-1])       # rings run clockwise in plan (front -> her right): outward normals
    if closed_top:
        accs[0].face([L(*p) for p in rings[-1]][::-1])


def tube_along(L, acc, pts, radii, n=12, cap_end=True):
    """Tapered tube through statue-frame points pts with radii (ring per point, frames from the path)."""
    rings = []
    for i, (p, r) in enumerate(zip(pts, radii)):
        a = pts[max(0, i - 1)]
        c = pts[min(len(pts) - 1, i + 1)]
        t = [c[j] - a[j] for j in range(3)]
        tl = math.sqrt(sum(v * v for v in t)) or 1.0
        t = [v / tl for v in t]
        ref = (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0)
        u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]
        ul = math.sqrt(sum(v * v for v in u)) or 1.0
        u = [v / ul for v in u]
        w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]
        rings.append([(p[0] + r * (math.cos(2 * math.pi * k / n) * u[0] + math.sin(2 * math.pi * k / n) * w[0]),
                       p[1] + r * (math.cos(2 * math.pi * k / n) * u[1] + math.sin(2 * math.pi * k / n) * w[1]),
                       p[2] + r * (math.cos(2 * math.pi * k / n) * u[2] + math.sin(2 * math.pi * k / n) * w[2])) for k in range(n)])
    for i in range(len(rings) - 1):
        for k in range(n):
            m = (k + 1) % n
            acc.quad(L(*rings[i][k]), L(*rings[i][m]), L(*rings[i + 1][m]), L(*rings[i + 1][k]))
    if cap_end:
        acc.face([L(*p) for p in rings[-1]])
        acc.face([L(*p) for p in rings[0]][::-1])


def box_l(L, acc, c, ax, ay, az):
    """Box at statue-frame centre c with statue-frame half axes ax, ay, az (vectors)."""
    P = lambda sa, sb, sc: L(*[c[j] + sa * ax[j] + sb * ay[j] + sc * az[j] for j in range(3)])  # noqa: E731
    v = {(i, j, k): P(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)}
    for f in (((-1, -1, -1), (-1, 1, -1), (1, 1, -1), (1, -1, -1)), ((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)),
              ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)), ((1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)),
              ((1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)), ((-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1))):
        acc.quad(*[v[k] for k in f])


def statue(frame, roles):
    """Build the figure. frame = (cx, cy, z_sole, forward (x, y), right (x, y)); roles = dict of accumulators
    patina / patina_dark / patina_edge / gilt. Returns a report of the key points (statue frame)."""
    L = L_of(frame)
    pat, dark, edge, gilt = roles['patina'], roles['patina_dark'], roles['patina_edge'], roles['gilt']
    # ---- robe: loft of displaced sections
    zs = [0.0, .12, .25] + [.25 + .08 * k for k in range(1, 80) if .25 + .08 * k < 6.5] + [6.5, 6.55]   # 8 cm rings: no stepped ridges
    rings, vals = [], []
    for z in zs:
        rx, ry, dy = body_rx(z)
        ring, vrow = [], []
        for k in range(NA):
            th = 2 * math.pi * k / NA                       # 0 = front
            d, v = drape(th, z) if z < 6.4 else (0.0, False)
            a = (rx + d) * math.sin(th)
            b = dy + (ry + d) * math.cos(th)
            ring.append((a, b, z))
            vrow.append(v)
        rings.append(ring)
        vals.append(vrow)
    loft(L, (pat, dark), rings, valley=lambda i, k: vals[i][k] and vals[i + 1][k])
    # hem returns to the sole (closed underside) and the feet: right foot forward, left heel lifted behind
    pat.face([L(*p) for p in rings[0]])
    box_l(L, edge, (.36, 1.3, .1), (.18, 0, 0), (0, .26, 0), (0, 0, .1))
    box_l(L, pat, (-.4, -.8, .22), (.15, 0, 0), (0, .22, -.06), (0, .05, .12))
    # ---- neck and head (face profile: brow, nose, lips, chin), hair rolls at the sides and back
    z_chin, z_top = 6.83, 8.09
    neck = [(0, .02, 6.45), (0, .03, 6.7), (0, .04, 6.9)]
    tube_along(L, pat, neck, (.22, .2, .21), n=12, cap_end=False)
    # round 10: the mantle's collar folded round the neck (photo 019): only the throat shows above it
    tube_along(L, pat, [(0, .0, 6.46), (0, .03, 6.6), (0, .06, 6.7)], (.38, .33, .26), n=16, cap_end=False)
    # round 9: an ellipsoid head (0.73 m ear to ear, 1.26 m chin to crown) with the jaw narrowing to the chin and the
    # hair swelling at the sides and back above the ears; 32 points round, 15 rings
    hz = [6.7 + (8.1 - 6.7) * j / 14 for j in range(15)]
    head = []
    for z in hz:
        u = (z - 7.4) / .7
        e = math.sqrt(max(0.0, 1 - min(1.0, abs(u)) ** 2.2))
        jaw = .74 + .26 * smooth((z - 6.72) / .5)            # round 10: a rounder chin (photo 019), not a cone
        rx = max(.03, .365 * e * jaw)
        ry = max(.03, .41 * e * (.8 + .2 * jaw))
        ring = []
        for k in range(32):
            th = 2 * math.pi * k / 32
            fr = gauss(ang_d(th, 0.0), .32)              # the face's centre line
            nose = .085 * fr * gauss(z - 7.3, .08)
            brow = .03 * gauss(ang_d(th, 0), .7) * gauss(z - 7.48, .05)
            chin = .04 * fr * gauss(z - 6.92, .06)
            lips = .02 * fr * gauss(z - 7.1, .04)
            hair = .06 * (1 - gauss(ang_d(th, 0), 1.0)) * smooth((z - 7.15) / .25) * smooth((8.0 - z) / .2)
            r_a, r_b = rx + hair, ry + nose + brow + chin + lips + hair * .5
            ring.append((r_a * math.sin(th), .06 + r_b * math.cos(th), z))
        head.append(ring)
    loft(L, (edge, edge), head)
    edge.face([L(*p) for p in head[-1]][::-1])
    edge.face([L(*p) for p in head[0]])
    # round 9: hair gathered at the nape under the crown: five rolls swept back from the temples, a knot behind
    for k, th in enumerate((-1.75, -2.3, math.pi, 2.3, 1.75)):
        p0 = (.36 * math.sin(th), .06 + .4 * math.cos(th), 7.55)
        p1 = (.4 * math.sin(th) * .8, .06 + .44 * math.cos(th) * .9 - .06, 7.2)
        tube_along(L, pat, [p0, p1, (p1[0] * .6, p1[1] - .05, 6.98)], (.075, .085, .05), n=8)
    tube_along(L, pat, [(0, -.38, 7.0), (0, -.44, 7.12), (0, -.4, 7.26)], (.1, .14, .09), n=10)    # eye sockets and nostril shadows (dark), read at walkway distance
    for s_ in (-1, 1):
        box_l(L, dark, (s_ * .12, .41, 7.38), (.07, 0, 0), (0, .02, 0), (0, 0, .025))
    box_l(L, dark, (0, .5, 7.24), (.05, 0, 0), (0, .015, 0), (0, 0, .012))
    # ---- crown: diadem band and seven rays fanned round the front, spreading out and up
    zc = 7.66
    band = []
    for zz in (zc, zc + .2):
        band.append([(.43 * math.sin(2 * math.pi * k / 24), .06 + .47 * math.cos(2 * math.pi * k / 24), zz) for k in range(24)])
    loft(L, (edge, edge), band)
    for k in range(7):
        th = math.radians(-81 + k * 27)                   # from her left (-) across the front to her right
        root = (.45 * math.sin(th), .06 + .49 * math.cos(th), zc + .14)
        el = math.radians(16 + 4 * abs(k - 3))            # side rays climb a little more
        ln = .82                                         # round 9: rays read longer in the photos (NY 0.65 m)
        tip = (root[0] + ln * math.cos(el) * math.sin(th), root[1] + ln * math.cos(el) * math.cos(th), root[2] + ln * math.sin(el))
        side = (math.cos(th) * .06, -math.sin(th) * .06, 0)
        b0 = tuple(root[j] + side[j] for j in range(3))
        b1 = tuple(root[j] - side[j] for j in range(3))
        up = (root[0], root[1], root[2] + .08)
        dn = (root[0], root[1], root[2] - .08)
        for f in ((b0, up, tip), (up, b1, tip), (b1, dn, tip), (dn, b0, tip)):
            edge.tri(*[L(*p) for p in f])
    # ---- right arm (round 9; NY right arm 12.8 m long, 3.66 m thick x 11/46 = 3.06 m, 0.87 m): the robe's sleeve is
    # bunched round the shoulder and upper arm, the forearm bare, the arm raised up, ~8 deg out and a little forward,
    # elbow just above the crown of the head
    sh, mid, el_, wr = (.8, .03, 6.05), (1.12, .1, 7.15), (1.34, .18, 7.85), (1.66, .3, 9.0)        # ~15 deg out (photo 010)
    tube_along(L, pat, [sh, (.98, .07, 6.65), mid, (mid[0] + .04, mid[1] + .02, mid[2] + .18)], (.46, .44, .37, .3), n=16, cap_end=False)   # sleeve bunched on the arm, tapering onto it
    tube_along(L, edge, [mid, el_, (1.5, .24, 8.45), wr], (.3, .27, .23, .19), n=14)     # bare upper arm, elbow, forearm
    # the sleeve hangs from the raised arm down its outer and back side to the shoulder: three heavy tiers
    for k, (oa, ob) in enumerate(((.22, -.04), (.1, -.22), (-.08, -.28))):
        top = (mid[0] + oa * .7, mid[1] + ob * .7, mid[2] + .05)
        tube_along(L, pat, [top, (top[0] + oa * .3, top[1] + ob * .3, top[2] - .45), (sh[0] + oa, sh[1] + ob, sh[2] - .2)],
                   (.2, .22, .16), n=14, cap_end=False)
    # fist round the torch handle (hand 1.2 m with the fingers out; closed ~0.55 m), thumb wrapped in front
    hand = [(wr[0], wr[1], 8.95), (wr[0] + .01, wr[1] + .01, 9.22), (wr[0] + .02, wr[1] + .02, 9.5)]
    tube_along(L, edge, hand, (.21, .25, .21), n=16)
    tube_along(L, edge, [(wr[0] - .18, wr[1] + .02, 9.05), (wr[0] - .2, wr[1] + .14, 9.22), (wr[0] - .1, wr[1] + .22, 9.36)], (.08, .075, .06), n=8)   # thumb
    # fingers: one rounded roll wrapped round the handle in front of the palm
    tube_along(L, edge, [(wr[0] - .12, wr[1] + .2, 9.24), (wr[0] + .02, wr[1] + .26, 9.24), (wr[0] + .16, wr[1] + .2, 9.24)], (.1, .12, .1), n=10)
    # torch: handle, knop, balcony cup with a gilt rim; the flame its own silhouette of three tongues
    tx, ty = wr[0] + .03, wr[1] + .03
    tube_along(L, dark, [(tx, ty, 9.5), (tx, ty, 9.78), (tx, ty, 9.95)], (.1, .14, .11), n=12)
    tube_along(L, edge, [(tx, ty, 9.95), (tx, ty, 10.06), (tx, ty, 10.24), (tx, ty, 10.36)], (.12, .24, .35, .37), n=18)
    tube_along(L, gilt, [(tx, ty, 10.36), (tx, ty, 10.41)], (.39, .39), n=18)
    for k, (oa, ob, h, r) in enumerate(((0.0, 0.0, .62, .25), (.14, .06, .44, .14), (-.13, -.05, .4, .13), (.02, -.15, .36, .12))):
        base = 10.38
        fl = [(tx + oa * .3, ty + ob * .3, base), (tx + oa * .7, ty + ob * .7, base + h * .35), (tx + oa, ty + ob, base + h * .7),
              (tx + oa * 1.2, ty + ob * 1.2, base + h)]
        tube_along(L, gilt, fl, (r, r * 1.05, r * .6, .01), n=10)
    # ---- left arm: upper arm down her side, forearm forward and out under the tablet, hand under its lower corner
    # round 10 (photo 019): elbow bent at the waist, forearm level and forward, the tablet's foot in the hand, its top at
    # the chest (R9 held it up by the chin, out from the body)
    shl, ell, hal = (-1.02, 0.0, 6.1), (-1.26, .02, 4.82), (-1.36, .56, 4.74)
    tube_along(L, pat, [shl, (-1.18, .0, 5.5), ell], (.32, .29, .26), n=14)
    tube_along(L, pat, [ell, (-1.33, .3, 4.8), hal], (.25, .22, .19), n=14)
    # tablet (JULY IV MDCCLXXVI): 1.72 x 0.99 x 0.15, held out at her left side, leaning back 18 deg onto the arm,
    # face turned forward-left; its bottom corner sits in the hand
    face_n = (-.62, .78)                                   # plan normal of its face (statue frame)
    wdir = (face_n[1], -face_n[0])                         # width axis
    lean = math.radians(18)
    up = (-face_n[0] * math.sin(lean), -face_n[1] * math.sin(lean), math.cos(lean))
    c = (-1.3, .4, 5.52)
    box_l(L, edge, c, (wdir[0] * .495, wdir[1] * .495, 0), (face_n[0] * .075, face_n[1] * .075, 0), tuple(v * .86 for v in up))
    # raised border on the tablet face (keystone frame read)
    fc = (c[0] + face_n[0] * .08, c[1] + face_n[1] * .08, c[2])
    for s_ in (-1, 1):
        box_l(L, dark, (fc[0] + wdir[0] * .42 * s_, fc[1] + wdir[1] * .42 * s_, fc[2]), (wdir[0] * .03, wdir[1] * .03, 0),
              (face_n[0] * .01, face_n[1] * .01, 0), tuple(v * .78 for v in up))
    # fingers over the tablet's front edge
    box_l(L, edge, (hal[0] - .02, hal[1] + .14, hal[2] + .08), (.08, 0, 0), (0, .12, 0), (0, 0, .06))
    return dict(sole=0.0, chin=z_chin, head_top=z_top, torch_tip=10.38 + .62, hand=wr, tablet_centre=c,
                shoulder_r=sh, elbow_r=el_, shoulder_l=shl, elbow_l=ell)


# pedestal, Odaiba version (photos: plain light shaft, slight batter, moulded cornice with chamfered corners, a smaller
# chamfered block under her feet, a two-step plinth): (half size bottom, half top, z0, z1, role, chamfer)
# round 10 (photo 019, close from her right front): fair-faced grey concrete, not stone: no coursing, a recessed strip
# down each corner of the shaft, the cornice and top block a lighter smooth grey
PEDESTAL = [(2.45, 2.45, 0.0, .28, 'concrete', .0), (2.25, 2.25, .28, .56, 'concrete', .0),
            (2.0, 1.74, .56, 5.62, 'concrete', .0), (1.8, 2.0, 5.62, 5.86, 'concrete_light', .3),
            (2.28, 2.28, 5.86, 6.16, 'concrete_light', .5), (1.82, 1.82, 6.16, 6.7, 'concrete_light', .4)]   # round 9: wider top for the 2.9 m hem
PED_H = 6.7


def octo(h, ch):
    """Square of half size h with corners chamfered by ch (plan, a/b), counter-clockwise."""
    if ch <= 0:
        return [(h, -h), (h, h), (-h, h), (-h, -h)]
    return [(h, -h + ch), (h, h - ch), (h - ch, h), (-h + ch, h), (-h, h - ch), (-h, -h + ch), (-h + ch, -h), (h - ch, -h)]


def pedestal(frame0, accs):
    """frame0 = (cx, cy, z_plaza, forward, right); accs[role] -> accumulator."""
    cx, cy, zb, fw, rt = frame0
    P = lambda a, b, z: (cx + a * rt[0] + b * fw[0], cy + a * rt[1] + b * fw[1], zb + z)  # noqa: E731
    for h0, h1, z0, z1, role, ch in PEDESTAL:
        lo = [P(a, b, z0) for a, b in octo(h0, ch * h0 / max(h0, h1))]
        hi = [P(a, b, z1) for a, b in octo(h1, ch * h1 / max(h0, h1))]
        acc = accs[role]
        n = len(lo)
        for k in range(n):
            m = (k + 1) % n
            acc.quad(lo[k], lo[m], hi[m], hi[k])
        acc.face(hi)
        acc.face(lo[::-1])
    # round 10: the corner rebates of the shaft (photo 019): a darker strip each side of every corner, 6 mm proud
    # (both windings: a thin strip seen from either side)
    jn = accs.get('concrete_dark')
    if jn is not None:
        h0, h1, z0, z1 = PEDESTAL[2][:4]
        za, ze = z0 + .05, z1 - .05
        hz = lambda z: h0 + (h1 - h0) * (z - z0) / (z1 - z0) + .006  # noqa: E731
        for f in range(4):
            ca, sa = math.cos(f * math.pi / 2), math.sin(f * math.pi / 2)
            R = lambda u, v, z: P(u * ca - v * sa, u * sa + v * ca, z)  # noqa: E731
            ha, hb = hz(za), hz(ze)
            for s_ in (-1, 1):
                q = [R(ha, s_ * (ha - .16), za), R(hb, s_ * (hb - .16), ze), R(hb, s_ * (hb - .02), ze), R(ha, s_ * (ha - .02), za)]
                jn.quad(*q)
                jn.quad(*q[::-1])
    return dict(height=PED_H, layers=[(z0, z1, role) for _, _, z0, z1, role, _ in PEDESTAL])
