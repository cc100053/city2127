"""Q03-B 回転木馬の共有車庫を持つ集合住宅 (shared carousel-garage housing), Odaiba 2127.

Design: G:/Dowbload/Q03-B_Design.md; look: Q03_Parking_v2.pdf p.2 centre (B), crop in references/.
Run (Blender 5.2):
  blender -b --factory-startup --python-exit-code 1 -P build_carousel_garage.py [-- --massing] [--no-checks]
--massing renders the clay main view and its side-by-side with the B crop (previews/q03b-massing-*.png) and writes
nothing else. A full run writes q03b-carousel-garage.blend (timeline 1-240 plays one pickup), .glb (pickup state),
report.json and previews/q03b-*.png. The fleet is the Q03-C car 葉舟 v2, appended from
../q03c-habune/q03c-habune-v2.blend (build_habune_v2.py first).

Blender metres; origin = turntable centre at tyre-contact level; +Y site rear, entrance bridge on -Y, +X = low eave and
car exit (main view right). GLB is Y-up (three.js: +X stays +X, Blender +Y becomes -Z).
Moving: Q03B_CAROUSEL (deck, slot marks, parked cars) about Z, CAR_RESERVED_07 (handed to the fixed pickup bay),
its DOOR_L, ISOLATION_DOOR. Everything else is fixed.
"""
import json
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MASSING = "--massing" in ARGS
CHECKS = "--no-checks" not in ARGS and not MASSING
NAME = "q03b-carousel-garage"
PREV = os.path.join(HERE, "previews")
REF = os.path.join(HERE, "references", "q03-b-pdf-p2-crop.png")
HABUNE_DIR = os.path.join(MODELS, "q03c-habune")
HABUNE_BLEND = os.path.join(HABUNE_DIR, "q03c-habune-v2.blend")
FONT_JP = r"C:\Windows\Fonts\YuGothB.ttc"
FONT_TC = r"C:\Windows\Fonts\msjhbd.ttc"

# ---------------------------------------------------------------- dimensions (design sheet section 2)
CORE_R, RING_IN, RING_OUT = 3.5, 6.0, 13.0
SLOT_R, NSLOT, PITCH = 9.5, 12, 30.0
SLOT_ENV = (4.8, 2.6)                       # slot envelope length (radial) x width
EDGE = (13.03, 13.15)                       # fixed metal edge ring
WALK = (13.15, 15.0, .15)                   # fixed walkway r0, r1, top z
LANE_HW = 1.55                              # pickup bay / exit lane half width (y)
PICK_R = 15.5                               # car centre in the fixed pickup bay
POOL = (15.35, 20.6, -172, -18)             # r0, r1, a0, a1 (deg)
WATER_Z, POOL_BOT = -.32, -.85
SLAB_C, SLAB_R, SLAB_Z = (-1.0, 3.0), (16.0, 11.0), (6.5, 7.5)
FLOOR_H, LEVEL_Z = 3.4, (7.5, 10.9, 14.3)
ROOF_X, ROOF_Z = (-23.0, 21.0), (21.0, 11.0)
LINK_ANG, LINK_Z, TOWER_R = 45.0, 4.0, 17.6
LEG_ANGS = (-25, -150, 160, 115, 70)   # front pair stand in the pool at the far left/right; +X lane, bridge and link stay clear
LEG_FOOT_R = 18.0
RES_SLOT, PICK_ROT = 7, 60.0                # reserved car 07; turntable turns two 30 deg indexes
SITE_R = 26.0
F_END = 240


def slot_ang(n):
    """Local turntable angle (deg) of slot n (1..12): 07 sits at -60 deg while the table is at 0."""
    return (n - 1) * PITCH - 240.0


# ---------------------------------------------------------------- materials
SPEC = {   # rgba, metallic, roughness, emission rgb, strength, coat
    "pearl": ((.84, .84, .81, 1), 0, .30, None, 0, .5),
    "slab": ((.87, .87, .84, 1), 0, .45, None, 0, .2),
    "soffit_wood": ((.56, .39, .25, 1), 0, .6, None, 0, 0),
    "floor_tile": ((.80, .78, .74, 1), 0, .7, None, 0, 0),
    "metal": ((.62, .65, .68, 1), .85, .3, None, 0, 0),
    "seam": ((.05, .055, .06, 1), 0, .8, None, 0, 0),
    "deck": ((.36, .36, .37, 1), 0, .5, None, 0, 0),
    "deck_side": ((.20, .20, .21, 1), 0, .6, None, 0, 0),
    "apron": ((.62, .61, .58, 1), 0, .6, None, 0, 0),
    "line_white": ((.95, .95, .92, 1), 0, .5, (1, 1, .95), .25, 0),
    "gold": ((.85, .63, .33, 1), .6, .35, (1, .72, .38), 1.2, 0),
    "glass": ((.22, .34, .42, .52), 0, .04, None, 0, 0),
    "rail_glass": ((.62, .72, .75, .22), 0, .05, None, 0, 0),
    "warm": ((1, .80, .58, 1), 0, .8, (1, .70, .42), 2.2, 0),
    "leaf": ((.18, .37, .12, 1), 0, .8, None, 0, 0),
    "leaf2": ((.24, .42, .14, 1), 0, .8, None, 0, 0),
    "blossom": ((.96, .72, .82, 1), 0, .8, None, 0, 0),
    "soil": ((.24, .18, .12, 1), 0, .9, None, 0, 0),
    "planter": ((.83, .82, .78, 1), 0, .55, None, 0, 0),
    "trunk": ((.36, .26, .18, 1), 0, .8, None, 0, 0),
    "solar": ((.24, .38, .56, 1), .5, .1, None, 0, 0),
    "water": ((.18, .46, .53, .70), 0, .03, None, 0, 0),
    "waterfall": ((.88, .95, .98, .62), 0, .08, None, 0, 0),
    "pool_floor": ((.30, .55, .58, 1), 0, .5, None, 0, 0),
    "stone": ((.71, .69, .64, 1), 0, .75, None, 0, 0),
    "paving": ((.70, .69, .65, 1), 0, .8, None, 0, 0),
    "asphalt": ((.21, .21, .22, 1), 0, .85, None, 0, 0),
    "bay": ((.43, .43, .44, 1), 0, .7, None, 0, 0),
    "mark_yellow": ((.95, .78, .15, 1), 0, .5, None, 0, 0),
    "screen": ((.04, .05, .06, 1), 0, .25, None, 0, 0),
    "sign_text": ((1, 1, 1, 1), 0, .4, (1, 1, 1), 2.0, 0),
    "sign_accent": ((.35, .85, .55, 1), 0, .4, (.3, 1, .5), 2.0, 0),
    "furniture": ((.56, .41, .29, 1), 0, .6, None, 0, 0),
    "fabric": ((.82, .78, .70, 1), 0, .9, None, 0, 0),
    "status_idle": ((.05, .12, .13, 1), 0, .3, (.2, .55, .6), .6, 0),
    # PV fins (pv_roof.py: PV midnight indigo / PV blue teal / Brushed titanium / Coolant spine)
    "pv_indigo": ((.035, .09, .18, 1), .65, .28, None, 0, 0),
    "pv_teal": ((.035, .26, .33, 1), .56, .24, None, 0, 0),
    "pv_titanium": ((.46, .56, .62, 1), .8, .3, None, 0, 0),
    "pv_coolant": ((.10, .67, .66, 1), .45, .26, None, 0, 0),
    # background / review (not exported)
    "bg_ground": ((.30, .42, .21, 1), 0, .9, None, 0, 0),
    "bg_grass": ((.33, .50, .22, 1), 0, .9, None, 0, 0),
    "bg_sea": ((.20, .42, .58, 1), 0, .08, None, 0, 0),
    "bg_city": ((.82, .85, .88, 1), 0, .5, None, 0, 0),
    "bg_road": ((.30, .30, .31, 1), 0, .85, None, 0, 0),
    "bg_person": ((.25, .30, .38, 1), 0, .7, None, 0, 0),
    "bg_person2": ((.85, .80, .72, 1), 0, .7, None, 0, 0),
    "bg_person3": ((.75, .35, .30, 1), 0, .7, None, 0, 0),
    "rv_resident": ((1, .45, .05, 1), 0, .5, (1, .45, .05), 3.0, 0),
    "rv_car": ((.05, .75, 1, 1), 0, .5, (.05, .75, 1), 3.0, 0),
    "rv_visitor": ((.55, .55, .6, 1), 0, .5, (.6, .6, .65), 1.5, 0),
    "rv_text": ((.05, .07, .10, 1), 0, .5, None, 0, 0),
    "rv_outline": ((.85, .25, .55, 1), 0, .5, (.85, .25, .55), 2.0, 0),
    "rv_label": ((1, 1, 1, 1), 0, .5, (1, 1, 1), 1.0, 0),
    "rv_label_bg": ((.06, .08, .12, 1), 0, .5, None, 0, 0),
}
MATS = {}


def mat(name):
    if name in MATS:
        return MATS[name]
    rgba, metal, rough, emit, es, coat = SPEC[name]
    m = bpy.data.materials.new("q03b_" + name)
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = rgba
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Alpha"].default_value = rgba[3]
    b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = es
    m.diffuse_color = rgba
    m.use_backface_culling = False
    if rgba[3] < 1:
        m.surface_render_method = "BLENDED"
    MATS[name] = m
    return m


# ---------------------------------------------------------------- mesh helpers
class Mesh:
    def __init__(self):
        self.v, self.f, self.mi, self.sm, self.mats = [], [], [], [], []

    def _k(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def add(self, verts, faces, m, smooth=False):
        b = len(self.v)
        self.v += [tuple(p) for p in verts]
        for i, f in enumerate(faces):
            self.f.append(tuple(b + j for j in f))
            self.mi.append(self._k(m[i] if isinstance(m, list) else m))
            self.sm.append(smooth)


def make(name, m, coll, parent=None, recalc=True, sharp=40):
    me = bpy.data.meshes.new(name)
    me.from_pydata(m.v, [], m.f)
    for i, p in enumerate(me.polygons):
        p.material_index = m.mi[i]
        p.use_smooth = m.sm[i]
    for nm in m.mats:
        me.materials.append(mat(nm))
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    me.validate()
    if sharp:
        try:
            me.set_sharp_from_angle(angle=math.radians(sharp))
        except (AttributeError, TypeError):
            pass
    me.update()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if parent:
        o.parent = parent
    return o


def empty(name, coll, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 1.5
    o.location = loc
    coll.objects.link(o)
    o.parent = parent
    return o


def box(m, x0, y0, z0, x1, y1, z1, mt):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    m.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)


def obox(m, c, size, yaw, mt, pitch=0.0):
    """Box centred at c, size (lx, ly, lz) in its own frame, turned yaw about Z (and pitch about its local X)."""
    lx, ly, lz = (s / 2 for s in size)
    R = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(pitch, 3, "X")
    v = [Vector(c) + R @ Vector((sx * lx, sy * ly, sz * lz))
         for sz in (-1, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)


def cyl(m, c, r, z0, z1, mt, n=24, smooth=True, r1=None):
    r1 = r if r1 is None else r1
    v = [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n), z0) for i in range(n)]
    v += [(c[0] + r1 * math.cos(2 * math.pi * i / n), c[1] + r1 * math.sin(2 * math.pi * i / n), z1) for i in range(n)]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    f += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    m.add(v, f, mt, smooth)


def tube(m, pts, radii, mt, n=14, caps=True, smooth=True):
    pts = [Vector(p) for p in pts]
    if isinstance(radii, (int, float)):
        radii = [radii] * len(pts)
    T = [(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(len(pts))]
    up = Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((1, 0, 0))
    N = T[0].cross(up).normalized()
    v = []
    for i, p in enumerate(pts):
        N = (N - T[i] * N.dot(T[i])).normalized()
        B = T[i].cross(N)
        for k in range(n):
            a = 2 * math.pi * k / n
            v.append(p + (N * math.cos(a) + B * math.sin(a)) * radii[i])
    f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k)
         for i in range(len(pts) - 1) for k in range(n)]
    if caps:
        f += [tuple(range(n))[::-1], tuple(range((len(pts) - 1) * n, len(pts) * n))]
    m.add(v, f, mt, smooth)


_ICO = None


def ico(m, c, r, mt, sz=1.0):
    global _ICO
    if _ICO is None:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
        _ICO = ([tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces])
        bm.free()
    vs, fs = _ICO
    rx, ry, rz = (r, r, r * sz) if isinstance(r, (int, float)) else r
    m.add([(c[0] + x * rx, c[1] + y * ry, c[2] + z * rz) for x, y, z in vs], fs, mt, True)


def annulus(m, r0, r1, z0, z1, mt_top, mt_side, a0=0.0, a1=360.0, n=180, mt_bot=None):
    """Closed annular sector solid (deg)."""
    full = abs(a1 - a0) >= 360
    cnt = n if full else n + 1
    angs = [math.radians(a0 + (a1 - a0) * i / n) for i in range(cnt)]
    v = []
    for a in angs:
        c, s = math.cos(a), math.sin(a)
        v += [(r0 * c, r0 * s, z0), (r1 * c, r1 * s, z0), (r1 * c, r1 * s, z1), (r0 * c, r0 * s, z1)]
    f, mts = [], []
    segs = range(n) if full else range(n)
    for i in segs:
        a, b = 4 * i, 4 * ((i + 1) % cnt)
        f += [(a + 3, a + 2, b + 2, b + 3), (a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2), (a, a + 3, b + 3, b)]
        mts += [mt_top, mt_bot or mt_side, mt_side, mt_side]
    if not full:
        e = 4 * (cnt - 1)
        f += [(0, 1, 2, 3), (e + 3, e + 2, e + 1, e)]
        mts += [mt_side, mt_side]
    m.add(v, f, mts)


def polar(r, a_deg, z=0.0):
    a = math.radians(a_deg)
    return Vector((r * math.cos(a), r * math.sin(a), z))


def area2(pts):
    return sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts))) / 2


def ccw(pts):
    return pts if area2(pts) > 0 else pts[::-1]


def chaikin(pts, it=2, closed=True):
    for _ in range(it):
        q = []
        n = len(pts)
        rng = range(n) if closed else range(n - 1)
        if not closed:
            q.append(pts[0])
        for i in rng:
            a, b = pts[i], pts[(i + 1) % n]
            q.append((.75 * a[0] + .25 * b[0], .75 * a[1] + .25 * b[1]))
            q.append((.25 * a[0] + .75 * b[0], .25 * a[1] + .75 * b[1]))
        if not closed:
            q.append(pts[-1])
        pts = q
    return pts


def offset(pts, d):
    """Offset a CCW loop outward by d (negative = inward), mitred, miter capped at 2x."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e0, e1 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n0, n1 = Vector((e0.y, -e0.x)), Vector((e1.y, -e1.x))
        nn = (n0 + n1)
        if nn.length < 1e-6:
            nn = n1
        nn.normalize()
        k = 1 / max(.5, nn.dot(n1))
        q = p1 + nn * d * k
        out.append((q.x, q.y))
    return out


def rounded_slab(m, outline, z0, z1, r, ms, mt, mb, steps=3):
    outline = ccw(outline)
    prof = []
    for i in range(steps + 1):
        a = math.pi / 2 * i / steps
        prof.append((-r + r * math.sin(a), z0 + r - r * math.cos(a)))
    for i in range(steps + 1):
        a = math.pi / 2 + math.pi / 2 * i / steps
        prof.append((-r + r * math.sin(a), z1 - r - r * math.cos(a)))
    loops = [offset(outline, o) for o, _z in prof]
    n = len(outline)
    v, f, mts = [], [], []
    for (o, z), lp in zip(prof, loops):
        v += [(x, y, z) for x, y in lp]
    for j in range(len(prof) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
            mts.append(ms)
    f.append(tuple(range(n))[::-1])
    mts.append(mb)
    last = (len(prof) - 1) * n
    f.append(tuple(range(last, last + n)))
    mts.append(mt)
    m.add(v, f, mts, smooth=True)


def band(m, pts, zlo, zhi, mt, closed=True, smooth=False):
    """Vertical band through 2D points; zlo/zhi: number or f(x, y)."""
    g = (lambda f: f if callable(f) else (lambda x, y: f))
    lo, hi = g(zlo), g(zhi)
    n = len(pts)
    v = [(x, y, lo(x, y)) for x, y in pts] + [(x, y, hi(x, y)) for x, y in pts]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n if closed else n - 1)]
    m.add(v, f, mt, smooth)


def resample(pts, step, closed=True):
    """Points every `step` m along a polyline, with tangent angle: [(x, y, yaw)]."""
    P = [Vector((p[0], p[1])) for p in pts] + ([Vector(pts[0])] if closed else [])
    out, acc = [], step / 2
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]
        L = (b - a).length
        while acc <= L and L > 0:
            q = a.lerp(b, acc / L)
            out.append((q.x, q.y, math.atan2(b.y - a.y, b.x - a.x)))
            acc += step
        acc -= L
    return out


# ---------------------------------------------------------------- text
_FONTS = {}


def text_into(m, body, size, mt, xform, font=FONT_JP, align="CENTER"):
    """Fill text as flat mesh (XY plane, centred) transformed by 4x4 xform into Mesh m."""
    if font not in _FONTS:
        _FONTS[font] = bpy.data.fonts.load(font)
    cu = bpy.data.curves.new("tmp_text", "FONT")
    cu.body = body
    cu.size = size
    cu.align_x, cu.align_y = align, "CENTER"
    cu.font = _FONTS[font]
    ob = bpy.data.objects.new("tmp_text", cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    m.add([tuple(xform @ v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons], mt)
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    bpy.data.meshes.remove(me)


# ---------------------------------------------------------------- roof and slab geometry
ROOF_PHI = math.radians(12.0)                # roof main axis: high tip front-left, low end to the right-rear
_RC, _RS = math.cos(ROOF_PHI), math.sin(ROOF_PHI)


def to_roof(x, y):
    return x * _RC + y * _RS, -x * _RS + y * _RC


def from_roof(u, w):
    return u * _RC - w * _RS, u * _RS + w * _RC


def roof_s(u):
    """Position along the roof main axis, 0 = high tip, 1 = low end (u is the axis coordinate)."""
    return (u - ROOF_X[0]) / (ROOF_X[1] - ROOF_X[0])


def roof_w(s):
    s = min(max(s, 0.0), 1.0)
    return max(.03, 13.8 * (1 - (1 - s) ** 3) * max(0.0, 1 - s ** 6) ** .5)


def roof_yc(s):
    return 1.0 - 1.0 * s


def roof_base(x):
    """Slightly convex fall from Z 21 (left tip) to Z 11 (right end): stays high over the housing, drops at the eave."""
    s = min(max(roof_s(x), 0.0), 1.0)
    return ROOF_Z[1] + (ROOF_Z[0] - ROOF_Z[1]) * (1 - s ** 1.5)


CROWN = .35


def roof_thick(s, v):
    t = .35 + .80 * (1 - s) ** 1.2
    t = t * (1 - abs(v) ** 6) + .16 * abs(v) ** 6
    return t * min(1.0, .4 + s / .07)


CROSS = 2.5                                  # cross fall: front edge lower, rear edge higher (top faces the street)


def roof_top(u, v):
    return roof_base(u) + CROWN * (1 - v * v) + CROSS * v


def roof_uv(x, y):
    u, w = to_roof(x, y)
    s = roof_s(u)
    return u, s, (w - roof_yc(s)) / roof_w(s)


def roof_bot_xy(x, y):
    u, s, v = roof_uv(x, y)
    v = max(-1.0, min(1.0, v))
    return roof_top(u, v) - roof_thick(s, v)


def roof_top_xy(x, y):
    u, s, v = roof_uv(x, y)
    return roof_top(u, max(-1.0, min(1.0, v)))


def roof_pt(s, v):
    u = ROOF_X[0] + s * (ROOF_X[1] - ROOF_X[0])
    return from_roof(u, roof_yc(s) + v * roof_w(s))


_RB = {}


def roof_span_y(x):
    """(front y, back y) of the roof outline above world x (None if the roof misses x)."""
    k = round(x, 2)
    if k not in _RB:
        ys = [y / 10 for y in range(-300, 301)]
        inside = [y for y in ys if 0 <= roof_uv(x, y)[1] <= 1 and abs(roof_uv(x, y)[2]) <= 1]
        _RB[k] = (min(inside), max(inside)) if inside else None
    return _RB[k]


def roof_front(x):
    r = roof_span_y(x)
    return r[0] if r else 99.0


def roof_back(x):
    r = roof_span_y(x)
    return r[1] if r else -99.0


def slab_half(x):
    u = (x - SLAB_C[0]) / SLAB_R[0]
    return SLAB_R[1] * math.sqrt(max(0.0, 1 - u * u))


def slab_front(x):
    return SLAB_C[1] - slab_half(x)


def slab_back(x):
    return SLAB_C[1] + slab_half(x)


def slab_edge_r(theta_deg):
    """Distance from the turntable centre to the transfer-slab edge along theta."""
    c, s = math.cos(math.radians(theta_deg)), math.sin(math.radians(theta_deg))
    lo, hi = 0.0, 40.0
    for _ in range(50):
        r = (lo + hi) / 2
        u, w = (r * c - SLAB_C[0]) / SLAB_R[0], (r * s - SLAB_C[1]) / SLAB_R[1]
        lo, hi = (r, hi) if u * u + w * w < 1 else (lo, r)
    return lo


def in_slab(x, y, inset=0.0):
    u, w = (x - SLAB_C[0]) / (SLAB_R[0] - inset), (y - SLAB_C[1]) / (SLAB_R[1] - inset)
    return u * u + w * w <= 1


# ---------------------------------------------------------------- fixed structure
def build_roof(coll, root, info):
    m = Mesh()
    NS, NV = 120, 40
    ss = [((i / NS) ** 1.15) for i in range(NS + 1)]
    ss[0] = .0015
    ss[-1] = .9985
    vs = [math.sin(math.pi / 2 * (-1 + 2 * j / NV)) for j in range(NV + 1)]
    top, bot = [], []
    for s in ss:
        u = ROOF_X[0] + s * (ROOF_X[1] - ROOF_X[0])
        for v in vs:
            x, y = roof_pt(s, v)
            zt = roof_top(u, v)
            top.append((x, y, zt))
            bot.append((x, y, zt - roof_thick(s, v)))
    nv = NV + 1
    V = top + bot
    off = len(top)
    f, mts = [], []
    for i in range(NS):
        for j in range(NV):
            a, b, c, d = i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1
            f.append((a, b, c, d))
            v_mid, s_mid = (vs[j] + vs[j + 1]) / 2, (ss[i] + ss[i + 1]) / 2
            solar = abs(v_mid) < .80 and .10 < s_mid < .97 and (i % 9) != 0 and (j % 10) != 0
            mts.append("solar" if solar else "pearl")
            f.append((off + d, off + c, off + b, off + a))
            mts.append("slab")
    for i in range(NS):              # side walls (v = -1 and v = +1)
        for j in (0, NV):
            a, b = i * nv + j, (i + 1) * nv + j
            f.append((a, b, off + b, off + a) if j == 0 else (b, a, off + a, off + b))
            mts.append("pearl")
    for i in (0, NS):                # thin end caps
        for j in range(NV):
            a, b = i * nv + j, i * nv + j + 1
            f.append((a, b, off + b, off + a) if i == 0 else (b, a, off + a, off + b))
            mts.append("pearl")
    m.add(V, f, mts, smooth=True)
    o = make("ROOF_SHELL", m, coll, root, recalc=True, sharp=50)
    info["roof_high_z"] = round(max(p[2] for p in top), 3)
    info["roof_low_tip_z"] = round(top[-1 - NV // 2][2], 3)
    info["roof_length_m"] = round(ROOF_X[1] - ROOF_X[0], 2)
    info["roof_max_width_m"] = round(2 * max(roof_w(s) for s in ss), 2)
    info["roof_thickness_m"] = {"high_end": round(roof_thick(.08, 0), 3), "mid": round(roof_thick(.5, 0), 3),
                                "low_end": round(roof_thick(.95, 0), 3), "edge": .16}

    # edge trim: cool metal strip on the roof rim, and three main ribs following the slope
    t = Mesh()
    for side in (-1, 1):
        pts = []
        for s in ss[2:-2]:
            u = ROOF_X[0] + s * (ROOF_X[1] - ROOF_X[0])
            x, y = roof_pt(s, side * 1.0)
            pts.append((x, y, roof_top(u, side * 1.0) - .02))
        tube(t, pts, .07, "metal", n=6, caps=True)
    nx, ny = -_RS * .18, _RC * .18              # rib half width across the roof axis
    for v in (-.45, 0.0, .45):
        pts_t, pts_b = [], []
        for s in [i / 60 for i in range(9, 58)]:
            x, y = roof_pt(s, v)
            zb = roof_bot_xy(x, y)
            pts_t.append((x, y, zb + .05))
            pts_b.append((x, y, zb - .55))
        n = len(pts_t)
        vv = [(p[0] - nx, p[1] - ny, p[2]) for p in pts_t] + [(p[0] + nx, p[1] + ny, p[2]) for p in pts_t] + \
             [(p[0] + nx, p[1] + ny, p[2]) for p in pts_b] + [(p[0] - nx, p[1] - ny, p[2]) for p in pts_b]
        ff = []
        for i in range(n - 1):
            for a0, b0 in ((0, 3), (3, 2), (2, 1)):
                ff.append((a0 * n + i, a0 * n + i + 1, b0 * n + i + 1, b0 * n + i))
        ff += [(0, 3 * n, 2 * n, n), (n - 1, 2 * n - 1, 3 * n - 1, 4 * n - 1)]
        t.add(vv, ff, "slab")
    make("ROOF_TRIM_RIBS", t, coll, root, sharp=40)

    # PV fins (ROOF_PV_FINS), ported from Q03/tmp/pv_roof.py (Q03B-PV.blend): 9 pairs of swept photovoltaic
    # lamellae (3 panels each, mirrored across the roof axis) on two titanium brackets apiece, plus a 30-segment
    # coolant spine along the axis. Everything follows roof_pt / roof_top_xy, so it rides the current roof surface.
    p = Mesh()

    def pv_pt(s, v, h):
        x, y = roof_pt(s, v)
        return (x, y, roof_top_xy(x, y) + h)

    def pv_slab(points, thick, top_mat):
        n = len(points)
        vv = list(points) + [(x, y, z - thick) for x, y, z in points]
        ff = [tuple(range(n)), tuple(n + i for i in reversed(range(n)))]
        ff += [(j, n + j, n + (j + 1) % n, (j + 1) % n) for j in range(n)]
        p.add(vv, ff, [top_mat] + ["pv_titanium"] * (n + 1))

    pv_top = ("pv_indigo", "pv_teal")
    for j in range(9):
        a = .12 + .085 * j
        for sign in (-1, 1):
            for lo, hi in ((.15, .21), (.60, .66)):              # brackets standing on the roof
                pv_slab([pv_pt(a + .045 * t + d, sign * t, .48 + .58 * t)
                         for d, t in ((0, lo), (.012, lo), (.012, hi), (0, hi))], .80, "pv_titanium")

            def wing(d, t, a=a, sign=sign):
                return pv_pt(a + .06 * t + d * (1 - .60 * t), sign * t, .5 + .62 * t + .14 * (1 - d / .058))
            for m in range(3):                                   # three swept panels per wing
                lo = .09 + .23 * m
                hi = lo + .221
                pv_slab([wing(d, t) for d, t in ((0, lo), (.058, lo), (.058, hi), (0, hi))], .095, pv_top[(j + m) % 2])
    for j in range(30):                                          # coolant spine on the roof axis
        a = .10 + j * .027
        pv_slab([pv_pt(s, v, .45) for s, v in ((a, -.036), (a + .026, -.036), (a + .026, .036), (a, .036))], .44,
                "pv_titanium")
        pv_slab([pv_pt(s, v, .465) for s, v in ((a, -.009), (a + .026, -.009), (a + .026, .009), (a, .009))], .025,
                "pv_coolant")
    make("ROOF_PV_FINS", p, coll, root, recalc=True, sharp=30)
    return o


def housing_levels():
    """Per level k: run of x samples where the level fits below the roof, with balcony/glass lines."""
    levels = []
    BAL_D, SET = 1.9, 1.55
    prev = None
    for k, zk in enumerate(LEVEL_Z):
        rows = []
        x = SLAB_C[0] - SLAB_R[0] + .6
        while x < SLAB_C[0] + SLAB_R[0] - .6:
            sf, sb = slab_front(x), slab_back(x)
            rf, rb = roof_front(x), roof_back(x)
            if k == 0:
                bal_f, bal_b = sf, sb
            else:
                bal_f = max(sf + SET * k, rf + .6)
                bal_b = min(sb - 1.0 * k, rb - .6)
            gl_f = max(bal_f + BAL_D, rf + 1.3)
            gl_b = min(bal_b - .7, rb - 1.3)
            need = zk + FLOOR_H + .05
            while gl_f < gl_b and roof_bot_xy(x, gl_f) < need:      # step the glass back under the falling roof
                gl_f += .25
            if k > 0:
                bal_f = max(bal_f, gl_f - BAL_D)
                while bal_f < gl_f and roof_bot_xy(x, bal_f) < zk + 2.6:
                    bal_f += .25
            ok = gl_b - gl_f >= 5.0
            if ok:
                for y in (gl_f, gl_b, (gl_f + gl_b) / 2):
                    if roof_bot_xy(x, y) < need:
                        ok = False
            if ok and prev is not None:
                ok = prev["x0"] + 1.5 <= x <= prev["x1"] - 1.5
            rows.append((x, ok, bal_f, bal_b, gl_f, gl_b))
            x += .5
        best, cur = [], []
        for r in rows:
            if r[1]:
                cur.append(r)
            else:
                best, cur = (cur if len(cur) > len(best) else best), []
        best = cur if len(cur) > len(best) else best
        if len(best) < 6:
            break
        lv = {"k": k, "z": zk, "rows": best, "x0": best[0][0], "x1": best[-1][0]}
        # glass outline (front left->right, back right->left), Chaikin-rounded
        g = [(r[0], r[4]) for r in best[::2]] + [(r[0], r[5]) for r in best[::-2]]
        lv["glass"] = ccw(chaikin(g, 3))
        if k > 0:
            ext = [(best[0][0] - 1.2, best[0][2] + .4)] + [(r[0], r[2]) for r in best[::2]] + \
                  [(best[-1][0] + 1.2, best[-1][2] + .4), (best[-1][0] + 1.2, best[-1][3] - .4)] + \
                  [(r[0], r[3]) for r in best[::-2]] + [(best[0][0] - 1.2, best[0][3] - .4)]
            lv["bal"] = ccw(chaikin(ext, 3))
        levels.append(lv)
        prev = lv
    return levels


def level_at(levels, k, x):
    if k >= len(levels):
        return None
    lv = levels[k]
    if not lv["x0"] <= x <= lv["x1"]:
        return None
    return min(lv["rows"], key=lambda r: abs(r[0] - x))


def build_slab_core(coll, root):
    m = Mesh()
    out = [(SLAB_C[0] + SLAB_R[0] * math.cos(2 * math.pi * i / 160), SLAB_C[1] + SLAB_R[1] * math.sin(2 * math.pi * i / 160))
           for i in range(160)]
    rounded_slab(m, out, SLAB_Z[0], SLAB_Z[1], .45, "pearl", "floor_tile", "slab", steps=4)
    o = make("TRANSFER_SLAB", m, coll, root, recalc=False, sharp=0)
    # warm light lines on the slab underside (ref: glowing rings above the turntable)
    g = Mesh()
    for r in (8.0, 11.2):
        run = []
        for a in range(0, 724, 3):                       # contiguous arcs only (no chords across the gaps)
            p = polar(r, a, SLAB_Z[0] - .03)
            if in_slab(p.x, p.y, 1.0) and a < 720:
                run.append(p)
                continue
            if len(run) > 2 and len(run) < 120:
                tube(g, run, .05, "gold", n=6)
            if len(run) >= 120:
                tube(g, run[:121], .05, "gold", n=6)
                break
            run = []
    # core: fixed column r 3.5 from ground into the slab, trumpet capital, shaft continues inside housing
    cz = roof_bot_xy(0, 0) - .05
    # capital flares above the Z 4.0 link-bridge head (bridge interior keeps >= 2.1 m at the core door)
    prof = [(CORE_R, 0.0), (CORE_R, 5.6), (3.75, 6.05), (4.5, 6.3), (5.4, 6.45), (6.0, SLAB_Z[0] + .05)]
    n = 48
    v, f = [], []
    for r, z in prof:
        v += [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
    for j in range(len(prof) - 1):
        f += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    g.add(v, f, "pearl", smooth=True)
    cyl(g, (0, 0), CORE_R, SLAB_Z[1] - .05, cz, "slab", n=48)
    for a in range(0, 360, 45):            # vertical light lines on the core (ref)
        if a == 270:
            continue
        p0 = polar(CORE_R + .015, a)
        obox(g, (p0.x, p0.y, 2.4), (.06, .12, 3.6), math.radians(a), "gold")
    # elevator lobby door facing the front (fixed apron) and the link-bridge door at Z 4.0
    for a, z0, z1 in ((-90, .05, 2.6), (LINK_ANG, LINK_Z, LINK_Z + 2.3)):
        p0 = polar(CORE_R + .02, a)
        obox(g, (p0.x, p0.y, (z0 + z1) / 2), (.08, 1.8, z1 - z0), math.radians(a), "glass")
        p1 = polar(CORE_R + .05, a)
        obox(g, (p1.x, p1.y, z1 + .1), (.12, 2.1, .2), math.radians(a), "metal")
    make("CORE_FIXED", g, coll, root, sharp=30)
    return o


def build_housing(coll, root, levels, info):
    rng = random.Random(11)
    sl, gl, fr, pl = Mesh(), Mesh(), Mesh(), Mesh()
    for lv in levels:
        k, zk = lv["k"], lv["z"]
        glass = lv["glass"]
        if k > 0:
            rounded_slab(sl, lv["bal"], zk - .35, zk, .12, "pearl", "floor_tile", "soffit_wood", steps=2)
        ceil_z0, ceil_z1 = zk + FLOOR_H - .34, zk + FLOOR_H - .02
        rounded_slab(sl, offset(glass, .30), ceil_z0, ceil_z1, .1, "pearl", "slab", "soffit_wood", steps=2)
        # glazing, warm interior band and frames; where no level sits above, the room rises to the sloped roof
        def top_at(x, y, k=k, ceil_z0=ceil_z0):
            up = level_at(levels, k + 1, x)
            if up and up[4] - .4 <= y <= up[5] + .4:
                return ceil_z0
            return max(ceil_z0, roof_bot_xy(x, y) - .06)
        band(gl, glass, zk, top_at, "glass")
        inner = offset(glass, -1.6)
        band(gl, inner, zk, top_at, "warm")
        band(fr, offset(glass, .03), zk, zk + .10, "metal")
        band(fr, offset(glass, .03), zk + 2.40, zk + 2.47, "metal")
        for x, y, yaw in resample(glass, 1.45):
            zt = top_at(x, y)
            obox(fr, (x, y, (zk + zt) / 2), (.07, .11, zt - zk), yaw, "metal")
        # unit partitions and arched balcony fins on the front run, every 5.6 m
        rows = lv["rows"]
        xs = [lv["x0"] + 2.0 + 4.2 * i for i in range(int((lv["x1"] - lv["x0"] - 4.0) / 4.2) + 1)]
        for x in xs:
            r = level_at(levels, k, x)
            if r is None:
                continue
            _, _, bal_f, _, gl_f, gl_b = r
            # partition inside (glass to warm band) and to the back
            box(fr, x - .11, gl_f, zk, x + .11, gl_b, ceil_z0, "slab")
            d_out = gl_f - (bal_f + .18)
            if d_out < .5:
                continue
            prof = []
            R1 = min(1.25, d_out * .8)
            for i in range(7):
                a = math.pi / 2 * i / 6
                prof.append((d_out - R1 + R1 * math.sin(a), ceil_z0 - R1 + R1 * math.cos(a)))
            prof = [(0, ceil_z0)] + prof[::-1] + [(d_out, zk + .35), (d_out - .15, zk), (0, zk)]
            prof = prof[:1] + sorted(prof[1:-3], key=lambda q: -q[1]) + prof[-3:]
            nvp = len(prof)
            vv = [(x - .2, gl_f - d, z) for d, z in prof] + [(x + .2, gl_f - d, z) for d, z in prof]
            ff = [tuple(range(nvp))[::-1], tuple(range(nvp, 2 * nvp))]
            ff += [(i, (i + 1) % nvp, nvp + (i + 1) % nvp, nvp + i) for i in range(nvp)]
            fr.add(vv, ff, "pearl", smooth=False)
        # white bay frames with rounded openings between the fins (ref: arched cells of the terraces)
        for xa, xb in zip(xs[:-1], xs[1:]):
            ra, rb = level_at(levels, k, xa + .25), level_at(levels, k, xb - .25)
            if ra is None or rb is None:
                continue
            pa, pb = Vector((xa + .2, ra[4] - .05)), Vector((xb - .2, rb[4] - .05))
            c2 = (pa + pb) / 2
            tdir = (pb - pa).normalized()
            hw, z0_, z1_ = (pb - pa).length / 2, zk, ceil_z0
            zc, hh = (z0_ + z1_) / 2, (z1_ - z0_) / 2
            ihw, ihh, zoff = hw - .32, hh - .3, -.08
            N = 48
            outer, inner = [], []
            for i in range(N):
                a = 2 * math.pi * i / N
                ca, sa = math.cos(a), math.sin(a)
                s = min(hw / max(abs(ca), 1e-6), hh / max(abs(sa), 1e-6))
                outer.append((ca * s, sa * s))
                e = .28                                       # superellipse exponent: rounded-rectangle opening
                inner.append((ihw * math.copysign(abs(ca) ** e, ca), zoff + ihh * math.copysign(abs(sa) ** e, sa)))
            def P(u, zz, d=0.0):
                q = c2 + tdir * u
                return (q.x, q.y - d, zc + zz)
            vv = [P(u, zz) for u, zz in outer] + [P(u, zz) for u, zz in inner] + \
                 [P(u, zz, .22) for u, zz in outer] + [P(u, zz, .22) for u, zz in inner]
            ff = [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)]
            ff += [(2 * N + i, 3 * N + i, 3 * N + (i + 1) % N, 2 * N + (i + 1) % N) for i in range(N)]
            ff += [(N + i, N + (i + 1) % N, 3 * N + (i + 1) % N, 3 * N + i) for i in range(N)]
            fr.add(vv, ff, "pearl", smooth=True)
        # balcony rail, planters, vines, a little furniture on the front edge
        edge = lv["bal"] if k > 0 else None
        if edge is None:
            edge = [(SLAB_C[0] + SLAB_R[0] * math.cos(2 * math.pi * i / 160),
                     SLAB_C[1] + SLAB_R[1] * math.sin(2 * math.pi * i / 160)) for i in range(160)]
        rail = offset(ccw(edge), -.14)
        front = [(x, y) for x, y in rail if y < (slab_front(x) + slab_back(x)) / 2 - 1.0
                 and lv["x0"] - 1.6 <= x <= lv["x1"] + 1.6]
        front.sort(key=lambda p: p[0])
        if len(front) > 3:
            band(fr, front, zk, zk + 1.02, "rail_glass", closed=False)
            tube(fr, [(x, y, zk + 1.06) for x, y in front], .045, "pearl", n=8)
            for i, (x, y, yaw) in enumerate(resample(front, 3.3, closed=False)):
                nx, ny = math.sin(yaw), -math.cos(yaw)        # outward (front) normal of a left->right edge
                cx, cy = x - nx * .45, y - ny * .45
                obox(pl, (cx, cy, zk + .28), (1.35, .46, .56), yaw, "planter")
                for j in range(3):
                    t = (j - 1) * .42
                    ico(pl, (cx + math.cos(yaw) * t, cy + math.sin(yaw) * t, zk + .62 + rng.uniform(0, .15)),
                        rng.uniform(.22, .32), rng.choice(("leaf", "leaf2")), .8)
                if rng.random() < .55:                          # trailing vines over the rail
                    for j in range(rng.randint(2, 4)):
                        t = rng.uniform(-.55, .55)
                        vx, vy = x + math.cos(yaw) * t + nx * .06, y + math.sin(yaw) * t + ny * .06
                        L = rng.uniform(1.0, 2.6)
                        obox(pl, (vx, vy, zk + 1.0 - L / 2), (.16, .05, L), yaw, "leaf")
                if rng.random() < .25:
                    if k == 0 and abs(y - slab_front(x)) > 2.5:
                        continue
                    ex, ey = x - nx * 1.4, y - ny * 1.4
                    cyl(pl, (ex, ey), .32, zk, zk + .72, "pearl", n=16)
                    for sgn in (-1, 1):
                        obox(pl, (ex + math.cos(yaw) * .6 * sgn, ey + math.sin(yaw) * .6 * sgn, zk + .25),
                             (.45, .45, .5), yaw, "fabric")
        # roof posts where nothing above reaches the roof
        for x in [lv["x0"] + 1.5 + 4.5 * i for i in range(int((lv["x1"] - lv["x0"] - 3) / 4.5) + 1)]:
            r = level_at(levels, k, x)
            if r is None:
                continue
            for y in (r[4] + .35, r[5] - .35):
                up = level_at(levels, k + 1, x)
                if up and up[2] <= y <= up[3]:
                    continue
                zt = roof_bot_xy(x, y)
                if zt - ceil_z1 > .3:
                    cyl(fr, (x, y), .17, ceil_z1 - .02, zt + .05, "pearl", n=14, r1=.24)
    make("HOUSING_SLABS", sl, coll, root, recalc=False, sharp=0)
    make("HOUSING_GLAZING", gl, coll, root, recalc=False, sharp=0)
    make("HOUSING_FRAMES", fr, coll, root, sharp=35)
    make("HOUSING_PLANTERS", pl, coll, root, recalc=False, sharp=0)
    info["housing_levels"] = [{"level": lv["k"] + 1, "floor_z": lv["z"], "x_range": [round(lv["x0"], 1), round(lv["x1"], 1)],
                               "glazed_area_m2": round(area2(lv["glass"]), 1)} for lv in levels]


def build_struts(coll, root, levels):
    """Posts carrying the low roof over the slab end past the housing."""
    m = Mesh()
    xb = levels[0]["x1"] if levels else 10
    for x in (xb + 1.2, xb + 3.2):
        for y in (SLAB_C[1] - 4.5, SLAB_C[1], SLAB_C[1] + 4.5):
            if in_slab(x, y, 1.2):
                zt = roof_bot_xy(x, y)
                cyl(m, (x, y), .2, SLAB_Z[1] - .02, zt + .05, "pearl", n=16, r1=.3)
    if m.f:
        make("ROOF_POSTS_LOW", m, coll, root, sharp=30)


def leg_paths(theta):
    re_ = slab_edge_r(theta)
    ground = POOL_BOT if (POOL[2] <= theta <= POOL[3]) else 0.0
    F = polar(max(LEG_FOOT_R, re_ + 3.2), theta, ground)
    C = polar(re_ - 2.0, theta, SLAB_Z[0])
    K = F.lerp(C, .62)
    out = polar(1, theta) * .7
    trunk = [F.lerp(K, t) + out * math.sin(math.pi * t) * .6 for t in [i / 14 for i in range(15)]]
    branches = []
    for sgn in (-1, 1):
        rr = re_ - 2.1
        B = polar(rr, theta + sgn * math.degrees(1.9 / rr), SLAB_Z[0] + .3)
        ctrl = K.lerp(B, .5) + Vector((0, 0, -.5)) + (B - C).normalized() * .4 * 0
        pts = [(1 - t) ** 2 * K + 2 * (1 - t) * t * ctrl + t * t * B for t in [i / 10 for i in range(11)]]
        branches.append(pts)
    return F, K, trunk, branches, re_


def build_legs(coll, root, info):
    m = Mesh()
    legs = []
    for th in LEG_ANGS:
        F, K, trunk, branches, re_ = leg_paths(th)
        n = len(trunk)
        # thick at the foot, slimmer mid-height, swelling into the fork (斜柱在分叉處逐漸加厚)
        radii = [1.05 - .33 * math.sin(math.pi * i / (n - 1) * .9) + .42 * max(0, (i - (n - 5)) / 4) for i in range(n)]
        tube(m, trunk, radii, "pearl", n=24)
        for pts in branches:
            k = len(pts)
            rb = [.88 - .3 * math.sin(math.pi * i / (k - 1)) + .25 * (i / (k - 1)) ** 3 for i in range(k)]
            tube(m, pts, rb, "pearl", n=20)
        ico(m, tuple(K), (1.12, 1.12, 1.25), "pearl")
        # foot: plinth in water / on ground, metal collar below the fork (收邊)
        cyl(m, (F.x, F.y), 1.55, F.z, (WATER_Z + .12 if F.z < 0 else .1), "stone", n=28)
        d = (K - F).normalized()
        tube(m, [K - d * 1.35, K - d * 1.2], 1.02, "metal", n=24)
        legs.append({"theta_deg": th, "foot_xyz": [round(v, 2) for v in F], "fork_xyz": [round(v, 2) for v in K],
                     "slab_edge_r": round(re_, 2), "tops_inside_slab": all(in_slab(b[-1].x, b[-1].y, .3) for b in branches)})
    make("LEGS_SPLAYED", m, coll, root, recalc=False, sharp=0)
    info["legs"] = legs


def build_carousel(coll, pivot):
    """Rotating parts (children of Q03B_CAROUSEL): deck, slot outlines, numbers, gold rings, under-deck rollers."""
    m = Mesh()
    annulus(m, RING_IN, RING_OUT, -.35, 0.0, "deck", "deck_side", n=192)
    d = Mesh()
    for n in range(1, NSLOT + 1):
        a = math.radians(slot_ang(n))
        ca, sa = math.cos(a), math.sin(a)
        tang = Vector((-sa, ca, 0))
        rad = Vector((ca, sa, 0))
        L, W = SLOT_ENV
        r0, r1 = SLOT_R - L / 2, SLOT_R + L / 2
        for sgn in (-1, 1):                                  # slot envelope lines (4.8 x 2.6)
            p0 = rad * r0 + tang * sgn * W / 2
            p1 = rad * r1 + tang * sgn * W / 2
            c = (p0 + p1) / 2
            obox(d, (c.x, c.y, .004), (.09, L, .008), a - math.pi / 2, "line_white")
        c = rad * r0
        obox(d, (c.x, c.y, .004), (W + .09, .09, .008), a - math.pi / 2, "line_white")
        # panel joint between slots
        j = math.radians(slot_ang(n) + PITCH / 2)
        cj = Vector((math.cos(j), math.sin(j), 0)) * ((RING_IN + RING_OUT) / 2)
        obox(d, (cj.x, cj.y, .002), (RING_OUT - RING_IN - .1, .035, .006), j, "seam")
        # number, read from outside (text up toward the centre)
        p = rad * (RING_OUT - .62)
        X = Matrix.Translation((p.x, p.y, .006)) @ Matrix.Rotation(a + math.pi / 2, 4, "Z")
        text_into(d, "%02d" % n, .62, "line_white", X)
    for r in (7.05, 12.55):
        pts = [polar(r, a, .006) for a in range(0, 361, 3)]
        tube(d, pts, .03, "gold", n=4, caps=False)
    # under-deck rollers on the fixed rail (seen only in a maintenance section)
    for k in range(24):
        p = polar(12.3, k * 15)
        obox(m, (p.x, p.y, -.48), (.5, .32, .22), math.radians(k * 15), "metal")
    deck = make("CAROUSEL_DECK", m, coll, pivot, recalc=False, sharp=40)
    marks = make("CAROUSEL_MARKINGS", d, coll, pivot, recalc=False, sharp=0)
    return deck, marks


def build_ground(coll, root):
    """Fixed apron, edge ring, rail, walkway, pickup bay, exit lane, pool, coping, site plinth."""
    g = Mesh()
    annulus(g, CORE_R - .05, 5.86, -.05, 0.0, "apron", "apron", n=96)
    annulus(g, 5.86, 5.98, -.05, 0.0, "metal", "metal", n=96)
    annulus(g, 5.98, 6.0, -.4, -.02, "seam", "seam", n=96)
    annulus(g, RING_OUT, EDGE[0], -.4, -.02, "seam", "seam", n=192)
    annulus(g, EDGE[0], EDGE[1], -.35, 0.0, "metal", "metal", n=192)
    annulus(g, 12.1, 12.5, -.95, -.6, "metal", "metal", n=96)            # fixed roller rail
    annulus(g, RING_IN - .1, RING_OUT + .1, -1.0, -.95, "deck_side", "deck_side", n=96)  # pit floor
    # walkway (excludes the +X lane)
    r0, r1, zt = WALK
    n = 220
    a_in, a_out = math.asin(LANE_HW / r0), math.asin(LANE_HW / r1)
    v, f = [], []
    for i in range(n + 1):
        t = i / n
        ai = a_in + (2 * math.pi - 2 * a_in) * t
        ao = a_out + (2 * math.pi - 2 * a_out) * t
        v += [(r0 * math.cos(ai), r0 * math.sin(ai), 0), (r1 * math.cos(ao), r1 * math.sin(ao), 0),
              (r1 * math.cos(ao), r1 * math.sin(ao), zt), (r0 * math.cos(ai), r0 * math.sin(ai), zt)]
    for i in range(n):
        a, b = 4 * i, 4 * (i + 1)
        f += [(a + 3, a + 2, b + 2, b + 3), (a, a + 3, b + 3, b), (a + 1, b + 1, b + 2, a + 2)]
    e = 4 * n
    f += [(0, 1, 2, 3), (e + 3, e + 2, e + 1, e)]
    g.add(v, f, "paving")
    # pickup bay (car level, z 0) and exit lane
    box(g, EDGE[1], -LANE_HW, -.3, SITE_R - .02, LANE_HW, 0.0, "bay")
    obox(g, (PICK_R, 0, .004), (4.3, .1, .008), 0, "line_white")
    for sx in (-1, 1):
        obox(g, (PICK_R, sx * 1.2, .004), (4.3, .1, .008), 0, "line_white") if False else None
    for y in (-1.2, 1.2):
        obox(g, (PICK_R, y, .004), (4.3, .1, .008), 0, "line_white")
    for x in (PICK_R - 2.15, PICK_R + 2.15):
        obox(g, (x, 0, .004), (.1, 2.5, .008), 0, "line_white")
    for x0 in range(19, 26, 2):
        obox(g, (x0, 0, .004), (1.0, .12, .008), 0, "line_white")
    # boarding platform (+Y of the bay), tactile edge
    box(g, 14.25, LANE_HW, 0.0, 17.6, 3.7, WALK[2] + .01, "paving")
    box(g, 14.3, LANE_HW + .05, WALK[2] + .01, 17.55, LANE_HW + .35, WALK[2] + .016, "mark_yellow")
    make("GROUND_FIXED", g, coll, root, recalc=False, sharp=30)

    # pool: walls, floor, water; coping stones (岸石) segmented
    p = Mesh()
    pr0, pr1, pa0, pa1 = POOL
    annulus(p, pr0 - .01, pr1 + .01, POOL_BOT - .2, POOL_BOT, "pool_floor", "pool_floor", pa0, pa1, n=155)
    annulus(p, pr0 - .25, pr0, POOL_BOT, .02, "stone", "stone", pa0, pa1, n=155)
    annulus(p, pr1, pr1 + .25, POOL_BOT, .02, "stone", "stone", pa0, pa1, n=155)
    for a in (pa0, pa1):
        annulus(p, pr0 - .25, pr1 + .25, POOL_BOT, .02, "stone", "stone", a - .8 if a == pa0 else a, a + .8 if a == pa0 else a + .8, n=2)
    for rr0, rr1 in ((WALK[1], pr0), (pr1, pr1 + .5)):
        rm = (rr0 + rr1) / 2
        L = 1.45
        nseg = int(2 * math.pi * rm * (pa1 - pa0) / 360 / L)
        for i in range(nseg):
            a0 = pa0 + (pa1 - pa0) * i / nseg + .05
            a1 = pa0 + (pa1 - pa0) * (i + 1) / nseg - .05
            if abs(((a0 + a1) / 2) + 90) < 7.5 * 15 / rm:        # bridge abutments replace coping here
                continue
            annulus(p, rr0 + .01, rr1, -.1, .06, "stone", "stone", a0, a1, n=2)
    w = Mesh()
    annulus(w, pr0, pr1, WATER_Z - .02, WATER_Z, "water", "water", pa0, pa1, n=155)
    make("POOL", p, coll, root, recalc=False, sharp=30)
    water = make("POOL_WATER", w, coll, root, recalc=False, sharp=0)
    # site plinth: polar paving to SITE_R, skipping the pool sector (pool coping ends at pr1+.5)
    s = Mesh()
    v, f, mts = [], [], []
    step = 1
    for a in range(0, 360, step):
        aa = a if a <= 180 else a - 360
        a2 = aa + step
        in_pool = pa0 <= aa and a2 <= pa1
        rin = pr1 + .5 if in_pool else WALK[1]
        if (pa0 - 1 <= aa < pa0) or (pa1 <= aa < pa1 + 1):
            rin = WALK[1]
        b = len(v)
        for ang in (aa, a2):
            v += [tuple(polar(rin, ang, 0)), tuple(polar(SITE_R, ang, 0))]
        f.append((b, b + 1, b + 3, b + 2))
        mts.append("paving")
    s.add(v, f, mts)
    annulus(s, SITE_R, SITE_R + .3, -.3, .05, "stone", "stone", n=180)
    make("SITE_PLINTH", s, coll, root, recalc=False, sharp=0)
    return water


def build_bridges(coll, root):
    """Entrance bridge over the pool with portal vault; rear closed link bridge at Z 4.0; stair/lift tower."""
    b = Mesh()
    y0, y1, hw = -(WALK[1] - .05), -(SITE_R - .2), 1.75
    n = 16
    top = WALK[2]
    vv, ff = [], []
    for i in range(n + 1):
        t = i / n
        y = y0 + (y1 - y0) * t
        zb = top - .3 - .35 * (1 - math.sin(math.pi * min(1, max(0, (y - y0) / (-(POOL[1] + .6) - y0)))))
        vv += [(-hw, y, zb), (hw, y, zb), (hw, y, top), (-hw, y, top)]
    for i in range(n):
        a, c = 4 * i, 4 * (i + 1)
        ff += [(a + 3, a + 2, c + 2, c + 3), (a, c, c + 1, a + 1), (a + 1, c + 1, c + 2, a + 2), (a, a + 3, c + 3, c)]
    ff += [(0, 1, 2, 3), (4 * n + 3, 4 * n + 2, 4 * n + 1, 4 * n)]
    b.add(vv, ff, ["paving" if k % 4 == 0 else "pearl" for k in range(len(ff))])
    for sx in (-1, 1):                    # parapets with rounded caps
        box(b, sx * hw - .15 if sx > 0 else -hw, y1, top, sx * hw if sx > 0 else -hw + .15, y0, top + .85, "pearl")
        tube(b, [(sx * (hw - .075), y1, top + .87), (sx * (hw - .075), y0, top + .87)], .1, "pearl", n=10)
        tube(b, [(sx * (hw - .2), y1, top + .5), (sx * (hw - .2), y0, top + .5)], .02, "gold", n=6)
    # abutments (橋座): land side and walkway side
    box(b, -hw - .45, -(POOL[1] + .6), POOL_BOT - .05, hw + .45, -(POOL[1] - .9), top - .3, "stone")
    box(b, -hw - .45, -(POOL[0] + .9), POOL_BOT - .05, hw + .45, -(WALK[1] - .2), top - .3, "stone")
    # portal vault over the bridge head (ref: lit entrance at the ring edge)
    k = 24
    py0, py1 = -(POOL[0] + .05), -(POOL[0] + 2.3)
    arch = [(2.15 * math.cos(math.pi * i / k), 0, top + 3.0 * math.sin(math.pi * i / k)) for i in range(k + 1)]
    inner = [(1.95 * math.cos(math.pi * i / k), 0, top + 2.75 * math.sin(math.pi * i / k)) for i in range(k + 1)]
    vv = [(x, py0, z) for x, _, z in arch] + [(x, py1, z) for x, _, z in arch] + \
         [(x, py1, z) for x, _, z in inner] + [(x, py0, z) for x, _, z in inner]
    m_ = k + 1
    ff = []
    for i in range(k):
        for a0, b0 in ((0, 1), (1, 2), (2, 3), (3, 0)):
            ff.append((a0 * m_ + i, a0 * m_ + i + 1, b0 * m_ + i + 1, b0 * m_ + i))
    b.add(vv, ff, "pearl", smooth=True)
    tube(b, [(1.9 * math.cos(math.pi * i / k), (py0 + py1) / 2, top + 2.68 * math.sin(math.pi * i / k)) for i in range(k + 1)],
         .045, "gold", n=6)
    make("ENTRANCE_BRIDGE", b, coll, root, recalc=False, sharp=35)

    # rear closed link bridge (core -> tower) at Z 4.0, hung under the slab
    L = Mesh()
    a = math.radians(LINK_ANG)
    r0, r1 = CORE_R - .1, TOWER_R - 2.0
    W2, zb, zt = 1.35, LINK_Z - .4, SLAB_Z[0] - .02
    sec = []
    for i in range(16):
        t = 2 * math.pi * i / 16
        cx, cz = math.cos(t), math.sin(t)
        sec.append((W2 * math.copysign(abs(cx) ** .35, cx), (zb + zt) / 2 + (zt - zb) / 2 * math.copysign(abs(cz) ** .35, cz)))
    ca, sa = math.cos(a), math.sin(a)
    vv = []
    for r in (r0, r1):
        for w_, z in sec:
            vv.append((r * ca - w_ * sa, r * sa + w_ * ca, z))
    ff = [(i, (i + 1) % 16, 16 + (i + 1) % 16, 16 + i) for i in range(16)] + [tuple(range(16))[::-1], tuple(range(16, 32))]
    L.add(vv, ff, "pearl", smooth=True)
    # walking deck inside the shell (top = Z 4.0) and a warm ceiling strip
    for r_a, r_b in ((r0 + .05, r1 - .05),):
        p0, p1 = polar(r_a, LINK_ANG), polar(r_b, LINK_ANG)
        c = (p0 + p1) / 2
        obox(L, (c.x, c.y, LINK_Z - .15), ((p1 - p0).length, 2.3, .3), a, "floor_tile")
        obox(L, (c.x, c.y, zt - .32), ((p1 - p0).length - .4, .25, .04), a, "warm")
    for sgn in (-1, 1):                  # ribbon windows
        c = polar((r0 + r1) / 2, LINK_ANG) + Vector((-sa, ca, 0)) * sgn * (W2 + .01)
        obox(L, (c.x, c.y, LINK_Z + 1.35), (r1 - r0 - 1.0, .04, 1.0), a, "glass")
        obox(L, (c.x, c.y, LINK_Z + 1.35), (r1 - r0 - 1.2, .02, .9), a, "warm") if False else None
    make("LINK_BRIDGE_Z4", L, coll, root, sharp=40)

    # stair / lift tower on the walkway edge
    T = Mesh()
    tc = polar(TOWER_R, LINK_ANG)
    outline = [(tc.x + 2.1 * math.copysign(abs(math.cos(t)) ** .3, math.cos(t)) * ca - 1.8 * math.copysign(abs(math.sin(t)) ** .3, math.sin(t)) * sa,
                tc.y + 2.1 * math.copysign(abs(math.cos(t)) ** .3, math.cos(t)) * sa + 1.8 * math.copysign(abs(math.sin(t)) ** .3, math.sin(t)) * ca)
               for t in [2 * math.pi * i / 40 for i in range(40)]]
    rounded_slab(T, outline, 0.0, 7.2, .35, "pearl", "pearl", "pearl", steps=3)
    door = polar(TOWER_R - 2.12, LINK_ANG)
    obox(T, (door.x, door.y, 1.25), (.06, 1.8, 2.4), a, "glass")
    obox(T, (door.x, door.y, 2.6), (.1, 2.1, .2), a, "metal")
    side = tc + Vector((-sa, ca, 0)) * 1.82
    obox(T, (side.x, side.y, 3.6), (.9, .05, 6.4), a, "glass")
    make("STAIR_LIFT_TOWER", T, coll, root, sharp=40)


def build_gallery(coll, root):
    """候車廊: canopy over the walkway between the tower and the boarding platform; 予約車・受取 panel."""
    m = Mesh()
    a0, a1 = 8.5, LINK_ANG - 4
    annulus(m, 13.35, 15.4, 2.85, 2.97, "pearl", "pearl", a0, a1, n=40, mt_bot="soffit_wood")
    box(m, 14.15, LANE_HW + .25, 2.85, 17.75, 3.9, 2.97, "pearl")
    obox(m, (15.95, LANE_HW + .25, 2.84), (3.6, .06, .03), 0, "gold")
    for a in [a0 + 1 + (a1 - a0 - 2) * i / 4 for i in range(5)]:
        p = polar(15.25, a)
        cyl(m, (p.x, p.y), .07, WALK[2], 2.86, "metal", n=10)
    for x in (14.3, 17.6):
        cyl(m, (x, 3.75), .07, WALK[2], 2.86, "metal", n=10)
    for a in [a0 + 2 + (a1 - a0 - 4) * i / 5 for i in range(6)]:     # downlights
        p = polar(14.35, a)
        cyl(m, (p.x, p.y), .12, 2.83, 2.85, "warm", n=10)
    # pickup panel
    px, py = 16.9, 3.25
    box(m, px - .75, py - .08, WALK[2] + .01, px + .75, py + .08, WALK[2] + 2.05, "pearl")
    box(m, px - .65, py - .1, WALK[2] + .6, px + .65, py - .08, WALK[2] + 1.95, "screen")
    X = Matrix.Translation((px, py - .105, WALK[2] + 1.72)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    text_into(m, "予約車・受取", .2, "sign_text", X)
    X = Matrix.Translation((px, py - .105, WALK[2] + 1.2)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    text_into(m, "07", .55, "sign_accent", X)
    X = Matrix.Translation((px, py - .105, WALK[2] + .78)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    text_into(m, "PICK-UP  ◀", .14, "sign_text", X)
    make("WAITING_GALLERY", m, coll, root, recalc=False, sharp=30)
    # isolation door between turntable and bay: frame fixed, panel moves (closed = across the lane)
    f = Mesh()
    xd = 13.42
    for y in (-LANE_HW - .25, LANE_HW + .25):
        box(f, xd - .12, y - .12, 0.0, xd + .12, y + .12, 2.55, "metal")
    box(f, xd - .14, -LANE_HW - .4, 2.35, xd + .14, LANE_HW + .4, 2.6, "pearl")
    make("ISOLATION_DOOR_FRAME", f, coll, root, recalc=False, sharp=30)
    d = Mesh()
    box(d, -.035, -LANE_HW - .05, .2, .035, LANE_HW + .05, 2.3, "rail_glass")
    for z in (.2, 2.27):
        box(d, -.05, -LANE_HW - .05, z, .05, LANE_HW + .05, z + .05, "metal")
    for y in (-LANE_HW - .05, LANE_HW):
        box(d, -.05, y, .2, .05, y + .05, 2.32, "metal")
    box(d, -.04, -LANE_HW + .1, 1.05, .04, LANE_HW - .1, 1.12, "mark_yellow")
    door = make("ISOLATION_DOOR", d, coll, root, recalc=False, sharp=30)
    door.location = (xd, 0, 0)
    door["closed_y"], door["open_y"] = 0.0, -(2 * LANE_HW + .25)
    return door


def build_waterfall(coll, root, info):
    """Drain spout at the low front eave over the pool, falling sheet into the water."""
    best = None
    for i in range(200):
        s = .55 + .44 * i / 200
        x, y = roof_pt(s, -.97)
        r, a = math.hypot(x, y), math.degrees(math.atan2(y, x))
        if POOL[0] + 1.2 < r < POOL[1] - 1.2 and POOL[2] + 3 < a < POOL[3] - 3:
            if best is None or abs(a + 32) < abs(best[2] + 32):
                best = (x, y, a, r)
    m = Mesh()
    if best:
        x, y, a, r = best
        zt = roof_bot_xy(x, y + .3)
        obox(m, (x, y - .25, zt - .1), (1.3, .7, .25), 0, "metal")
        rng = random.Random(4)
        for j in range(7):                               # separate strands, not one sheet
            ox = -.5 + j / 6 + rng.uniform(-.04, .04)
            pts = []
            for i in range(13):
                t = i / 12
                z = zt - .2 - (zt - .2 - WATER_Z) * t
                pts.append((x + ox + .04 * math.sin(7 * t + j), y - .55 - .9 * t ** .7, z))
            tube(m, pts, [.045 + .03 * (i / 12) for i in range(13)], "waterfall", n=6)
        cyl(m, (x, y - 1.45), .9, WATER_Z, WATER_Z + .05, "waterfall", n=16)
        info["waterfall"] = {"x": round(x, 2), "y": round(y, 2), "angle_deg": round(a, 1), "r": round(r, 2),
                             "top_z": round(zt, 2), "lands_in_pool": True}
    for a in (-145, -60, -38):           # small fountain jets
        p = polar((POOL[0] + POOL[1]) / 2, a)
        cyl(m, (p.x, p.y), .12, WATER_Z, WATER_Z + 1.1, "waterfall", n=10, r1=.03)
    make("WATER_FEATURES", m, coll, root, recalc=False, sharp=0)


def build_site_greens(coll, root):
    rng = random.Random(5)
    m = Mesh()
    for a in range(-168, -20, 6):
        if -100 < a < -80:
            continue
        p = polar(POOL[1] + 1.6, a + rng.uniform(-2, 2))
        for _ in range(2):
            ico(m, (p.x + rng.uniform(-.4, .4), p.y + rng.uniform(-.4, .4), .35), rng.uniform(.45, .7),
                rng.choice(("leaf", "leaf2", "blossom")), .6)
    for a in range(-10, 200, 12):
        if abs(a - LINK_ANG) < 12 or abs(a) < 14:
            continue
        p = polar(WALK[1] + 2.2, a)
        obox(m, (p.x, p.y, .3), (2.4, .7, .6), math.radians(a + 90), "planter")
        for t in (-.7, 0, .7):
            q = p + Vector((-math.sin(math.radians(a)), math.cos(math.radians(a)), 0)) * t
            ico(m, (q.x, q.y, .75), .38, rng.choice(("leaf", "leaf2")), .8)
    make("SITE_PLANTING", m, coll, root, recalc=False, sharp=0)


# ---------------------------------------------------------------- cars
def load_habune(coll, root):
    sys.path.insert(0, HABUNE_DIR)
    import build_habune_v2 as HB
    HB.MASSING = False
    with bpy.data.libraries.load(HABUNE_BLEND, link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c == "Q03C_Habune_v2"]
    car_src = dst.collections[0]
    car_root = next(o for o in car_src.objects if o.name == "Q03C_HABUNE_V2")
    parts = {o.name: o for o in car_root.children if o.type == "MESH"}
    for o in [car_root] + list(parts.values()):
        coll.objects.link(o)
    bpy.data.collections.remove(car_src)
    for m in bpy.data.materials:
        if m.name.startswith("habune2_"):
            HB.MATS.setdefault(m.name[len("habune2_"):], m)
    key = "yoyaku07"
    if bpy.data.materials.get("habune2_status_" + key) is None:
        img = bpy.data.images.load(os.path.join(HB.TEX, "status_v2_%s.png" % key))
        img.pack()
        HB.label_mat(key, img)
    HB.MATS["status_" + key] = bpy.data.materials["habune2_status_" + key]
    car_root.location = (0, 0, 0)
    car_root.rotation_euler = (0, 0, 0)
    HB.set_state(parts, door_open=False)
    bpy.context.view_layer.update()
    # fleet mesh: one joined, lighter copy of every part (door closed, idle status panel), shared by 11 instances
    dec = {"WHEEL_FL": .18, "WHEEL_FR": .18, "WHEEL_RL": .18, "WHEEL_RR": .18, "INTERIOR_SEATS": .18, "LAMPS": .3,
           "ROOF_TRIM": .25, "BODY_TRIM": .35, "ROOF": .35, "WINDOW_FRAMES": .4, "BODY_DETAILS": .4, "INTERIOR_BASKET": .3,
           "BODY_SHELL": .55, "DOOR_L": .5, "BODY_GLASS": .7}
    bm = bmesh.new()
    gmats = []
    dg = bpy.context.evaluated_depsgraph_get()
    for nm, o in sorted(parts.items()):
        mods = []
        if nm in dec:
            md = o.modifiers.new("lod", "DECIMATE")
            md.ratio = dec[nm]
            mods.append(md)
        dg.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        for md in mods:
            o.modifiers.remove(md)
        me.transform(o.matrix_world)
        lm = [s.material for s in o.material_slots]
        if nm == "STATUS_PANEL":
            lm = [mat("status_idle")] * len(lm)
        before = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for fi in range(before, len(bm.faces)):
            f = bm.faces[fi]
            mm = lm[f.material_index] if f.material_index < len(lm) else lm[0]
            if mm not in gmats:
                gmats.append(mm)
            f.material_index = gmats.index(mm)
        bpy.data.meshes.remove(me)
    fleet = bpy.data.meshes.new("HABUNE_V2_FLEET_LOD")
    bm.to_mesh(fleet)
    bm.free()
    for mm in gmats:
        fleet.materials.append(mm)
    car_root.name = "CAR_RESERVED_07"
    car_root.parent = root
    HB.set_state(parts, door_open=False, label="yoyaku07")
    car_root["movable"] = True
    car_root["role"] = "reserved car: rides slot 07 to +X, then moves out to the fixed pickup bay"
    return HB, car_root, parts, fleet


def place_fleet(coll, pivot, fleet):
    cars = {}
    for n in range(1, NSLOT + 1):
        if n == RES_SLOT:
            continue
        a = math.radians(slot_ang(n))
        o = bpy.data.objects.new("CAR_SLOT_%02d" % n, fleet)
        coll.objects.link(o)
        o.parent = pivot
        o.location = (SLOT_R * math.cos(a), SLOT_R * math.sin(a), 0)
        o.rotation_euler = (0, 0, a - math.pi / 2)
        cars[n] = o
    return cars


# ---------------------------------------------------------------- motion (timeline 1..240)
def ease(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def ring_angle(f):
    if f <= 24:
        return 0.0
    if f <= 72:
        return 30 * ease((f - 24) / 48)
    if f <= 84:
        return 30.0
    return 30 + 30 * ease((f - 84) / 48)


def car_radius(f):
    return SLOT_R + (PICK_R - SLOT_R) * ease((f - 150) / 60)


def iso_open(f):
    return ease((f - 132) / 12) * (1 - ease((f - 212) / 12))


def car_door(f):
    return ease((f - 222) / 18)


def pose(f, pivot, car, parts, HB, iso):
    a = ring_angle(f)
    pivot.rotation_euler = (0, 0, math.radians(a))
    wa = math.radians(slot_ang(RES_SLOT) + a)
    r = car_radius(f)
    car.location = (r * math.cos(wa), r * math.sin(wa), 0)
    car.rotation_euler = (0, 0, wa - math.pi / 2)
    iso.location.y = iso["closed_y"] + (iso["open_y"] - iso["closed_y"]) * iso_open(f)
    HB.set_state(parts, s_door=(HB.DOOR_OUT + HB.DOOR_BACK) * car_door(f), label="yoyaku07")
    bpy.context.view_layer.update()


def animate(pivot, car, parts, HB, iso):
    door = parts["DOOR_L"]
    for f in range(1, F_END + 1):
        pose(f, pivot, car, parts, HB, iso)
        pivot.keyframe_insert("rotation_euler", index=2, frame=f)
        car.keyframe_insert("location", frame=f)
        car.keyframe_insert("rotation_euler", index=2, frame=f)
        iso.keyframe_insert("location", index=1, frame=f)
        door.keyframe_insert("location", frame=f)
    for o in (pivot, car, iso, door):
        for fc in o.animation_data.action.fcurves if hasattr(o.animation_data.action, "fcurves") else []:
            for k in fc.keyframe_points:
                k.interpolation = "LINEAR"
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end, sc.render.fps = 1, F_END, 24
    for name, fr in (("standby", 1), ("index 30", 72), ("index 60 + lock", 140), ("car out", 210), ("door open", F_END)):
        sc.timeline_markers.new(name, frame=fr)


# ---------------------------------------------------------------- background (not exported)
CAM_KEEP_CLEAR = ((27.5, -5.0), (6.0, -40.0), (-7.0, -36.0), (-21.0, -22.0), (-3.0, -24.0))


def near_cam(x, y, d=12.0):
    return any(math.hypot(x - cx, y - cy) < d for cx, cy in CAM_KEEP_CLEAR)


def background(bgc, people):
    rng = random.Random(8)
    m = Mesh()
    v, f = [], []
    R0, R1 = SITE_R + .3, 700
    for i in range(96):
        a0, a1 = 2 * math.pi * i / 96, 2 * math.pi * (i + 1) / 96
        b = len(v)
        v += [(R0 * math.cos(a0), R0 * math.sin(a0), -.02), (R1 * math.cos(a0), R1 * math.sin(a0), -.02),
              (R1 * math.cos(a1), R1 * math.sin(a1), -.02), (R0 * math.cos(a1), R0 * math.sin(a1), -.02)]
        f.append((b, b + 1, b + 2, b + 3))
    m.add(v, f, "bg_ground")
    # curved road in front (ref), lawn beds, sea and far shore
    pts = [(x, -40 + 9 * math.sin(x / 30), 0) for x in range(-90, 91, 3)]
    for i in range(len(pts) - 1):
        (x0, y0, _), (x1, y1, _) = pts[i], pts[i + 1]
        m.add([(x0, y0 - 4, .005), (x1, y1 - 4, .005), (x1, y1 + 4, .005), (x0, y0 + 4, .005)], [(0, 1, 2, 3)], "bg_road")
    for _ in range(18):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(31, 55)
        cx, cy = r * math.cos(a), r * math.sin(a)
        if -52 < cy < -28 or near_cam(cx, cy, 14):
            continue
        ico(m, (cx, cy, 0), (rng.uniform(3, 6), rng.uniform(2, 4), .25), "bg_grass", .2)
    box(m, -700, 95, -1.0, 700, 700, -.3, "bg_sea")
    for i in range(40):
        x = -320 + i * 16 + rng.uniform(-4, 4)
        h = rng.uniform(8, 48)
        box(m, x, 330 + rng.uniform(0, 40), -.3, x + rng.uniform(6, 14), 345 + rng.uniform(0, 30), h, "bg_city")
    for cx, cy, r in ((-150, 200, 22), (160, 230, 30), (60, 300, 18)):
        ico(m, (cx, cy, 0), (r, r * .7, r * .45), "bg_city", 1)
    # trees around the site (cherry and green)
    for _ in range(46):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(29, 60)
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 4 and y < -20:
            continue
        if -48 < y < -32 or near_cam(x, y):
            continue
        h = rng.uniform(3, 5.5)
        cyl(m, (x, y), .18, 0, h, "trunk", n=8)
        kind = "blossom" if rng.random() < .35 else rng.choice(("leaf", "leaf2"))
        for _ in range(4):
            ico(m, (x + rng.uniform(-1.2, 1.2), y + rng.uniform(-1.2, 1.2), h + rng.uniform(-.3, 1.2)),
                rng.uniform(1.4, 2.2), kind, .85)
    make("BG_CONTEXT", m, bgc, recalc=False, sharp=0)
    # display people: bridge, walkway, platform (one resident at the car door), balconies
    p = Mesh()
    spots = [(0, -24, 0), (-.6, -22.5, WALK[2]), (.7, -19, WALK[2]), (-.4, -17.2, WALK[2]), (2.5, -14.3, WALK[2]),
             (-6, -13, WALK[2]), (14.5, 4.6, WALK[2]), (15.0, 2.6, WALK[2] + .01), (16.3, 2.3, WALK[2] + .01),
             (12.5, 7.8, WALK[2]), (-4, -4.5, SLAB_Z[1]), (-9.5, -1.2, LEVEL_Z[1]), (3, -28, 0), (-8, -30, 0),
             (10, -33, 0), (-14, -24, 0)]
    for i, (x, y, z) in enumerate(spots):
        c = ("bg_person", "bg_person2", "bg_person3")[i % 3]
        cyl(p, (x, y), .2, z, z + .85, "bg_person", n=10, r1=.17)
        cyl(p, (x, y), .23, z + .85, z + 1.45, c, n=10, r1=.2)
        ico(p, (x, y, z + 1.62), .13, "bg_person2", 1.1)
    make("BG_PEOPLE", p, people, recalc=False, sharp=0)


def staging(stage):
    sc = bpy.context.scene
    sd = bpy.data.lights.new("SUN", "SUN")
    sd.energy = 3.3
    sd.angle = math.radians(1.2)
    sd.color = (1, .97, .92)
    s = bpy.data.objects.new("SUN", sd)
    s.rotation_euler = Vector((.45, .62, -.64)).to_track_quat("-Z", "Y").to_euler()
    stage.objects.link(s)
    w = bpy.data.worlds.new("Q03B_World")
    sc.world = w
    nt = w.node_tree
    bgn = next(n for n in nt.nodes if n.type == "BACKGROUND")
    sky = nt.nodes.new("ShaderNodeTexGradient")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, math.radians(-90), 0)
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], sky.inputs["Vector"])
    nt.links.new(sky.outputs["Fac"], ramp.inputs["Fac"])
    ramp.color_ramp.elements[0].color = (.70, .82, .97, 1)
    ramp.color_ramp.elements[1].color = (.18, .40, .85, 1)
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .48, .78
    nt.links.new(ramp.outputs["Color"], bgn.inputs["Color"])
    bgn.inputs["Strength"].default_value = 1.0
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 64
    for attr, val in (("use_raytracing", True), ("use_shadows", True)):
        if hasattr(sc.eevee, attr):
            setattr(sc.eevee, attr, val)
    if hasattr(sc.eevee, "shadow_resolution_scale"):
        sc.eevee.shadow_resolution_scale = 1.0
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "Medium High Contrast"
    sc.view_settings.exposure = -.55
    cams = {}

    def cam(name, loc, tgt, lens=35, ortho=None):
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        cd.clip_end = 2000
        if ortho:
            cd.type, cd.ortho_scale = "ORTHO", ortho
        o = bpy.data.objects.new(name, cd)
        stage.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        cams[name] = o
    cam("CAM_MAIN", (-6.0, -32.5, 17.0), (-1.2, 0.0, 8.6), 19)
    cam("CAM_PICKUP", (27.5, -5.0, 5.2), (12.0, -.5, 1.0), 30)
    cam("CAM_EAVE", (-21.0, -22.0, 11.5), (-9.0, -4.0, 11.0), 32)
    cam("CAM_FORK", (-3.0, -24.0, 2.5), (-5.5, -9.5, 4.5), 30)
    cam("CAM_STREET", (6.0, -40.0, 1.7), (2.0, 0.0, 5.0), 28)
    pc = bpy.data.cameras.new("CAM_PLAN")
    pc.type, pc.ortho_scale, pc.clip_end = "ORTHO", 58, 500
    po = bpy.data.objects.new("CAM_PLAN", pc)
    stage.objects.link(po)
    po.location = (1.5, -.5, 120)
    po.rotation_euler = (0, 0, 0)
    cams["CAM_PLAN"] = po
    return cams


def render(cam, path, rx, ry, hide=()):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = rx, ry, 100
    sc.render.image_settings.file_format = "PNG"
    saved = {o.name: o.hide_render for o in hide}
    for o in hide:
        o.hide_render = True
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in hide:
        o.hide_render = saved[o.name]


def compose(paths, out, cols, height=None, labels=None):
    """Tile images (scaled to the same height) into one PNG; labels are drawn by the caller in the renders."""
    imgs = []
    for p in paths:
        im = bpy.data.images.load(p)
        imgs.append(im)
    H = height or min(im.size[1] for im in imgs)
    tiles = []
    for im in imgs:
        w, h = im.size
        if h != H:
            im.scale(int(round(w * H / h)), H)
        w, h = im.size
        a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
        tiles.append(a)
    rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
    W = max(sum(t.shape[1] for t in r) + 12 * (len(r) - 1) for r in rows)
    Ht = len(rows) * H + 12 * (len(rows) - 1)
    canvas = np.ones((Ht, W, 4), dtype=np.float32)
    for ri, r in enumerate(rows):
        y0 = Ht - (ri + 1) * H - ri * 12
        x0 = 0
        for t in r:
            canvas[y0:y0 + H, x0:x0 + t.shape[1]] = t
            x0 += t.shape[1] + 12
    out_im = bpy.data.images.new(os.path.basename(out), W, Ht, alpha=False)
    out_im.pixels = canvas.ravel()
    out_im.filepath_raw = out
    out_im.file_format = "PNG"
    out_im.save()
    for im in imgs:
        bpy.data.images.remove(im)
    bpy.data.images.remove(out_im)


def cam_label(cam, text, rv, size=.05, corner=(-.47, .44)):
    """Text card fixed in a perspective camera's view (top-left by default)."""
    sc = bpy.context.scene
    d = 1.2
    fr = cam.data.view_frame(scene=sc)
    sx = (fr[0].x - fr[2].x) / -fr[0].z * d
    sy = (fr[0].y - fr[2].y) / -fr[0].z * d
    m = Mesh()
    X = Matrix.Translation((corner[0] * sx + .5 * size * len(text) * .62, corner[1] * sy, -d))
    text_into(m, text, size, "rv_label", X, font=FONT_TC)
    o = make("LABEL_" + cam.name, m, rv, recalc=False, sharp=0)
    o.parent = cam
    bg = Mesh()
    w_ = size * len(text) * 1.02 + size
    box(bg, corner[0] * sx, corner[1] * sy - size * .9, -d - .002, corner[0] * sx + w_, corner[1] * sy + size * .9, -d - .001, "rv_label_bg")
    b = make("LABELBG_" + cam.name, bg, rv, recalc=False, sharp=0)
    b.parent = cam
    return [o, b]


# ---------------------------------------------------------------- review: plan routes
def review_routes(rv, info, levels):
    m = Mesh()
    z = 30.0
    # resident route: unit (level 2) -> corridor -> core -> link bridge -> tower -> walkway -> platform -> car door
    unit = (-7.5, -2.5)
    res = [unit, (-4.2, -1.0), (-2.4, 0.0)]
    lb = [tuple(polar(r, LINK_ANG))[:2] for r in (CORE_R + .2, 9, 13, TOWER_R - 2.2)]
    walk = [tuple(polar(14.15, a))[:2] for a in range(int(LINK_ANG) - 3, 8, -3)]
    plat = [(15.2, 2.9), (15.75, 1.75)]
    for seg, dashed in ((res, True), (lb, False), (walk + plat, False)):
        pts = [(x, y, z) for x, y in seg]
        if dashed:
            for i in range(len(pts) - 1):
                a, b = Vector(pts[i]), Vector(pts[i + 1])
                L = (b - a).length
                k = max(1, int(L / .7))
                for j in range(0, k, 2):
                    tube(m, [a.lerp(b, j / k), a.lerp(b, min(1, (j + 1) / k))], .14, "rv_resident", n=6)
        else:
            tube(m, pts, .16, "rv_resident", n=6)
    # car route: slot 07 arc (-60 -> 0 deg at r 9.5), radial out to the bay, exit lane
    arc = [tuple(polar(SLOT_R, a, z + .1)) for a in range(-60, 1, 3)]
    tube(m, arc, .18, "rv_car", n=6)
    tube(m, [(SLOT_R, 0, z + .1), (PICK_R, 0, z + .1)], .18, "rv_car", n=6)
    for x0 in (17.8, 20.3, 22.8):
        tube(m, [(x0, -.6, z + .1), (x0 + 1.4, -.6, z + .1)], .14, "rv_car", n=6)
    for tip, d in ((polar(SLOT_R, 2, z + .1), Vector((0, 1, 0))), (Vector((PICK_R - 1.0, 0, z + .1)), Vector((1, 0, 0))),
                   (Vector((24.8, -.6, z + .1)), Vector((1, 0, 0)))):
        side = Vector((-d.y, d.x, 0))
        m.add([tuple(tip + d * .9), tuple(tip - d * .3 + side * .55), tuple(tip - d * .3 - side * .55)], [(0, 1, 2)], "rv_car")
    # visitors: entrance bridge to walkway
    for y in (-24.5, -22.5, -20.5, -18.5, -16.5):
        tube(m, [(0, y, z), (0, y + 1.1, z)], .12, "rv_visitor", n=6)
    # transfer slab / housing above (outline)
    out = [(SLAB_C[0] + SLAB_R[0] * math.cos(2 * math.pi * i / 120), SLAB_C[1] + SLAB_R[1] * math.sin(2 * math.pi * i / 120), z - .2)
           for i in range(121)]
    for i in range(0, 120, 2):
        tube(m, [out[i], out[i + 1]], .07, "rv_outline", n=4)
    labels = [("中央核心（固定）", (0, -1.2), .62), ("電梯", (0, .1), .5),
              ("旋轉環台 12 格・每格 30°", (-6.5, -13.9), .62), ("預約車 07：轉 60° → 出庫", (5.5, -5.6), .55),
              ("固定乘車格", (PICK_R + .2, -2.4), .55), ("候車廊", (16.4, 8.6), .6),
              ("後側封閉連橋 Z=4.0 m", (3.8, 11.8), .55), ("樓梯・電梯塔", (16.5, 15.6), .55),
              ("入口短橋", (3.6, -21.5), .6), ("側面車道 →", (23.0, 2.8), .55), ("水景", (-12.5, -16.5), .6),
              ("住戶動線：住戶 → 走廊 → 核心 → 連橋 → 候車廊", (-4.5, 26.2), .62),
              ("車輛動線：環台分度 → 外移 → 側面離開", (-6.2, 24.6), .62),
              ("虛線：轉換層與住宅（上方）", (-9.4, 23.0), .62)]
    for t, (x, y), s in labels:
        left = t.startswith(("住戶動線", "車輛動線", "虛線"))
        text_into(m, t, s * 1.25, "rv_text", Matrix.Translation((-21.6 if left else x, y, z + .3)), font=FONT_TC,
                  align="LEFT" if left else "CENTER")
    for (x, y), mt in (((-23.4, 26.2), "rv_resident"), ((-23.4, 24.6), "rv_car"), ((-23.4, 23.0), "rv_outline")):
        box(m, x - .8, y - .16, z, x + .8, y + .16, z + .1, mt)
    o = make("REVIEW_ROUTES", m, rv, recalc=False, sharp=0)
    info["route_resident_points"] = [list(map(lambda q: round(q, 2), p)) for p in res + lb + walk + plat]
    return o


# ---------------------------------------------------------------- checks with the actual geometry
def world_tree(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    V, F = [], []
    for o in objs:
        oe = o.evaluated_get(dg)
        me = oe.to_mesh()
        b = len(V)
        mw = o.matrix_world
        V += [mw @ v.co for v in me.vertices]
        me.calc_loop_triangles()
        F += [tuple(b + i for i in t.vertices) for t in me.loop_triangles]
        oe.to_mesh_clear()
    return BVHTree.FromPolygons(V, F), V


def local_mesh(objs, base):
    """Triangles of objs in base's local frame (for fast re-posing)."""
    inv = base.matrix_world.inverted()
    dg = bpy.context.evaluated_depsgraph_get()
    V, F = [], []
    for o in objs:
        oe = o.evaluated_get(dg)
        me = oe.to_mesh()
        b = len(V)
        mw = inv @ o.matrix_world
        V += [mw @ v.co for v in me.vertices]
        me.calc_loop_triangles()
        F += [tuple(b + i for i in t.vertices) for t in me.loop_triangles]
        oe.to_mesh_clear()
    return V, F


def posed_tree(V, F, M):
    W = [M @ v for v in V]
    return BVHTree.FromPolygons(W, F), W


def clearance(tree_a, verts_a, tree_b, step=3):
    best = 99.0
    for v in verts_a[::step]:
        r = tree_b.find_nearest(v, 3.0)
        if r[0] is not None:
            best = min(best, r[3])
    return best


def run_checks(objs, pivot, car, parts, HB, iso, fleet_cars, levels, info):
    out = {}
    pose(1, pivot, car, parts, HB, iso)
    car_parts = [o for o in parts.values()]
    Vc, Fc = local_mesh(car_parts, car)
    xs = [v.x for v in Vc]
    ys = [v.y for v in Vc]
    zs = [v.z for v in Vc]
    out["car_bbox_m"] = {"width_x": round(max(xs) - min(xs), 3), "length_y": round(max(ys) - min(ys), 3),
                         "height_z": round(max(zs) - min(zs), 3)}
    L, W = SLOT_ENV
    out["slot_envelope_margin_m"] = {"length_each_end": round((L - (max(ys) - min(ys))) / 2, 3),
                                     "width_each_side": round((W - (max(xs) - min(xs))) / 2, 3)}
    # car corner radii on the turntable
    corners = [Vector((x, y)) for x in (min(xs), max(xs)) for y in (min(ys), max(ys))]
    out["car_on_table_r_range"] = [round(SLOT_R + min(ys), 3), round(math.hypot(SLOT_R + max(ys), max(xs)), 3)]
    # adjacent cars (slot 06 / 07 / 08 on the table at standby): actual mesh clearance
    t7, w7 = world_tree(car_parts)
    near = {}
    for n in (RES_SLOT - 1, RES_SLOT + 1):
        tn, wn = world_tree([fleet_cars[n]])
        near["slot_%02d" % n] = {"overlap_tris": len(t7.overlap(tn)), "min_gap_m": round(clearance(t7, w7, tn, 2), 3)}
    # inner-end chord check: neighbour slot envelopes
    half = math.degrees(math.atan((W / 2) / (SLOT_R - L / 2)))
    out["adjacent_cars"] = near
    out["slot_envelope_inner_half_angle_deg"] = round(half, 2)

    fixed = {k: [o for o in objs if o.name.startswith(k)] for k in
             ("LEGS_SPLAYED", "CORE_FIXED", "LINK_BRIDGE_Z4", "ENTRANCE_BRIDGE", "GROUND_FIXED", "WAITING_GALLERY",
              "ISOLATION_DOOR", "STAIR_LIFT_TOWER", "TRANSFER_SLAB")}
    trees = {k: world_tree(v)[0] for k, v in fixed.items() if v and k != "ISOLATION_DOOR"}
    # 1) turntable sweep: one car template through a full turn in 1 deg steps (covers every slot at every index)
    sweep = {k: {"overlap_poses": 0, "min_gap_m": 99.0} for k in trees if k != "GROUND_FIXED"}
    for deg in range(0, 360):
        a = math.radians(deg)
        M = Matrix.Translation((SLOT_R * math.cos(a), SLOT_R * math.sin(a), 0)) @ Matrix.Rotation(a - math.pi / 2, 4, "Z")
        tc, wc = posed_tree(Vc, Fc, M)
        for k in sweep:
            if tc.overlap(trees[k]):
                sweep[k]["overlap_poses"] += 1
            if deg % 3 == 0:
                sweep[k]["min_gap_m"] = min(sweep[k]["min_gap_m"], clearance(tc, wc, trees[k], 5))
    # the closed isolation door is in the sweep too
    pose(1, pivot, car, parts, HB, iso)
    t_iso_closed = world_tree(fixed["ISOLATION_DOOR"])[0]
    iso_min = 99.0
    for deg in range(-20, 21):
        a = math.radians(deg)
        M = Matrix.Translation((SLOT_R * math.cos(a), SLOT_R * math.sin(a), 0)) @ Matrix.Rotation(a - math.pi / 2, 4, "Z")
        tc, wc = posed_tree(Vc, Fc, M)
        iso_min = min(iso_min, clearance(tc, wc, t_iso_closed, 5))
    sweep["ISOLATION_DOOR(closed)"] = {"min_gap_m": round(iso_min, 3)}
    for k in sweep:
        if "min_gap_m" in sweep[k]:
            sweep[k]["min_gap_m"] = round(sweep[k]["min_gap_m"], 3)
    out["turntable_sweep_full_turn"] = sweep
    # 2) radial move out to the pickup bay (ring at +60, isolation door open)
    pose(150, pivot, car, parts, HB, iso)
    iso.location.y = iso["open_y"]
    bpy.context.view_layer.update()
    t_iso_open = world_tree(fixed["ISOLATION_DOOR"])[0]
    nb = [fleet_cars[n] for n in (RES_SLOT - 1, RES_SLOT + 1)]
    t_nb = world_tree(nb)[0]
    move = {k: {"overlap_poses": 0, "min_gap_m": 99.0} for k in ("LEGS_SPLAYED", "GROUND_FIXED", "WAITING_GALLERY",
                                                                  "ISOLATION_DOOR_FRAME", "ISOLATION_DOOR(open)",
                                                                  "neighbour cars", "LINK_BRIDGE_Z4")}
    tf = {"ISOLATION_DOOR_FRAME": world_tree([o for o in objs if o.name == "ISOLATION_DOOR_FRAME"])[0],
          "ISOLATION_DOOR(open)": t_iso_open, "neighbour cars": t_nb}
    r = SLOT_R
    while r <= PICK_R + 1e-6:
        M = Matrix.Translation((r, 0, 0)) @ Matrix.Rotation(-math.pi / 2, 4, "Z")
        tc, wc = posed_tree(Vc, Fc, M)
        for k in move:
            tr = tf.get(k) or trees[k]
            if k == "GROUND_FIXED":
                hit = [p for p in tc.overlap(tr)]
                # tyres rest on the bay surface (z 0): count only contacts above 5 cm
                hit = [p for p in hit if min(wc[i].z for i in Fc[p[0]]) > .05]
                if hit:
                    move[k]["overlap_poses"] += 1
            elif tc.overlap(tr):
                move[k]["overlap_poses"] += 1
            if k != "GROUND_FIXED":
                move[k]["min_gap_m"] = min(move[k]["min_gap_m"], clearance(tc, wc, tr, 5))
        r += .1
    for k in move:
        move[k]["min_gap_m"] = round(move[k]["min_gap_m"], 3)
    move["GROUND_FIXED"]["min_gap_m"] = "tyres on bay z 0; platform/walkway side gap below"
    out["radial_move_to_bay"] = move
    # 3) final pickup state: door open, gaps to the platform edge, tyres on z 0
    pose(F_END, pivot, car, parts, HB, iso)
    dv = [parts["DOOR_L"].matrix_world @ v.co for v in parts["DOOR_L"].data.vertices]
    body = [car.matrix_world @ v for v in Vc]
    out["pickup_state"] = {
        "car_centre_xy": [round(car.location.x, 3), round(car.location.y, 3)],
        "car_side_to_platform_edge_m": round(LANE_HW - max(v.y for v in body), 3),
        "open_door_outer_y": round(max(v.y for v in dv), 3),
        "door_to_platform_edge_m": round(LANE_HW - max(v.y for v in dv), 3),
        "door_x_range": [round(min(v.x for v in dv), 3), round(max(v.x for v in dv), 3)],
        "platform_top_minus_bay_m": round(WALK[2] + .01, 3),
        "tyre_lowest_z": {n: round(min((parts[n].matrix_world @ v.co).z for v in parts[n].data.vertices), 4)
                          for n in ("WHEEL_FL", "WHEEL_FR", "WHEEL_RL", "WHEEL_RR")},
        "slot_07_empty": all((o.matrix_world.translation - polar(SLOT_R, 0)).length > 2 for o in fleet_cars.values()),
    }
    out["link_bridge_underside_z"] = LINK_Z - .4
    # 4) resident route on fixed floors: walkway / platform / bridges, headroom up
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    fixed_floor = set(o.name for o in objs if o.name in ("GROUND_FIXED", "LINK_BRIDGE_Z4", "ENTRANCE_BRIDGE", "SITE_PLINTH"))
    pts = [(polar(14.15, a), WALK[2]) for a in range(int(LINK_ANG) - 3, 7, -1)] + \
          [(Vector((15.2, 2.9, 0)), WALK[2]), (Vector((15.6, 2.0, 0)), WALK[2])] + \
          [(polar(r_, LINK_ANG), LINK_Z) for r_ in [CORE_R + .5 + i * .5 for i in range(24)]] + \
          [(Vector((0, y, 0)), WALK[2]) for y in [-15.2 - i * .5 for i in range(16)]]
    hr, hr_at, nofloor, floors = 99.0, None, 0, set()
    for o in bpy.data.collections["Q03B_DisplayPeople"].all_objects:
        o.hide_viewport = True                       # people are staging, not structure
    dg.update()
    for p, zf in pts:
        o0 = Vector((p.x, p.y, zf + 1.0))
        ok, loc, _n, _i, ob, _ = sc.ray_cast(dg, o0, Vector((0, 0, -1)), distance=2.0)
        if not ok or ob.name not in fixed_floor and not ob.name.startswith("SITE"):
            nofloor += 1
        else:
            floors.add(ob.name)
        ok2, loc2, _n, _i, ob2, _ = sc.ray_cast(dg, Vector((p.x, p.y, zf + .05)), Vector((0, 0, 1)), distance=10)
        if ok2 and loc2.z - zf < hr:
            hr, hr_at = loc2.z - zf, [round(p.x, 2), round(p.y, 2), zf, ob2.name]
    out["resident_route"] = {"samples": len(pts), "samples_without_fixed_floor": nofloor,
                             "floors_hit": sorted(floors), "min_headroom_m": round(hr, 3), "min_headroom_at": hr_at,
                             "length_core_to_platform_m": round((TOWER_R - 2.1 - CORE_R) + 14.15 * math.radians(LINK_ANG - 8) + 3.2, 1),
                             "vertical": "elevator core: housing levels -> Z 4.0 bridge; tower: Z 4.0 -> walkway Z 0.15"}
    for o in bpy.data.collections["Q03B_DisplayPeople"].all_objects:
        o.hide_viewport = False
    # 5) housing vs roof: glazing, slabs and planters must not pierce the roof shell
    roof_t = world_tree([o for o in objs if o.name == "ROOF_SHELL"])[0]
    pierce = {}
    for nm in ("HOUSING_SLABS", "HOUSING_GLAZING", "HOUSING_PLANTERS", "TRANSFER_SLAB"):
        o = next(o for o in objs if o.name == nm)
        pierce[nm] = len(world_tree([o])[0].overlap(roof_t))
    out["housing_roof_overlap_tris"] = pierce
    lv_gap = []
    for lv in levels:
        g = min(roof_bot_xy(x, y) - (lv["z"] + FLOOR_H - .02) for x, y in lv["glass"])
        lv_gap.append(round(g, 3))
    out["min_roof_gap_above_level_ceiling_m"] = lv_gap
    info["checks"] = out
    pose(F_END, pivot, car, parts, HB, iso)


# ---------------------------------------------------------------- main
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(PREV, exist_ok=True)
    sc = bpy.context.scene
    asset = bpy.data.collections.new("Q03B_Asset")
    cars_c = bpy.data.collections.new("Q03B_Cars")
    bgc = bpy.data.collections.new("Q03B_Background_FarShore_Sky")
    people = bpy.data.collections.new("Q03B_DisplayPeople")
    stage = bpy.data.collections.new("Q03B_CameraLights")
    rv = bpy.data.collections.new("Q03B_Review")
    for c in (asset, bgc, people, stage, rv):
        sc.collection.children.link(c)
    asset.children.link(cars_c)
    info = {}
    root = empty("Q03B_CarouselGarageHousing", asset)
    root["design"] = "Q03-B_Design.md; Q03_Parking_v2.pdf p.2 centre (B)"
    root["slot_pitch_deg"], root["slots"], root["pickup_index_deg"] = PITCH, NSLOT, PICK_ROT
    pivot = empty("Q03B_CAROUSEL", asset, root)
    pivot["movable"] = True
    pivot["role"] = "turntable: deck, slot marks and parked cars rotate about Z in 30 deg indexes"
    levels = housing_levels()
    build_roof(asset, root, info)
    build_slab_core(asset, root)
    build_housing(asset, root, levels, info)
    build_struts(asset, root, levels)
    build_legs(asset, root, info)
    build_carousel(asset, pivot)
    build_ground(asset, root)
    build_bridges(asset, root)
    iso = build_gallery(asset, root)
    build_waterfall(asset, root, info)
    build_site_greens(asset, root)
    HB, car, parts, fleet = load_habune(cars_c, root)
    fleet_cars = place_fleet(cars_c, pivot, fleet)
    if not MASSING:
        background(bgc, people)
    cams = staging(stage)
    animate(pivot, car, parts, HB, iso)
    sc.frame_set(1)
    pose(1, pivot, car, parts, HB, iso)

    asset_objs = list(asset.all_objects)
    review_objs = []
    if MASSING:
        clay = bpy.data.materials.new("CLAY")
        b = next(n for n in clay.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = (.78, .78, .76, 1)
        b.inputs["Roughness"].default_value = .8
        sc.view_layers[0].material_override = clay
        g = Mesh()
        box(g, -400, -400, -1.2, 400, 400, -.02, "bg_ground")
        make("CLAY_GROUND", g, bgc, recalc=False, sharp=0)
        sc.view_settings.look = "None"
        tag = ARGS[ARGS.index("--tag") + 1] if "--tag" in ARGS else "r1"
        p = os.path.join(PREV, "q03b-massing-main-%s.png" % tag)
        render(cams["CAM_MAIN"], p, 1308, 992)
        compose([REF, p], os.path.join(PREV, "q03b-massing-vs-ref-%s.png" % tag), 2)
        print("@@Q03B@@", json.dumps(info, ensure_ascii=False))
        return

    tris = sum(sum(len(p_.vertices) - 2 for p_ in o.data.polygons) for o in asset_objs if o.type == "MESH")
    info["asset_triangles_drawn"] = tris
    info["asset_objects"] = len(asset_objs)
    info["fleet_lod_triangles_per_car"] = sum(len(p_.vertices) - 2 for p_ in fleet.polygons)
    info["reserved_car_triangles"] = sum(sum(len(p_.vertices) - 2 for p_ in o.data.polygons) for o in parts.values())
    info["dimensions"] = {"core_r": CORE_R, "turntable_r": [RING_IN, RING_OUT], "slot_centre_r": SLOT_R, "slots": NSLOT,
                          "pitch_deg": PITCH, "slot_envelope_m": list(SLOT_ENV), "transfer_slab_z": list(SLAB_Z),
                          "level_floor_z": list(LEVEL_Z[:len(levels)]), "link_bridge_deck_z": LINK_Z,
                          "walkway": {"r": [WALK[0], WALK[1]], "top_z": WALK[2]}, "pickup_bay_centre_r": PICK_R,
                          "entrance_bridge_clear_width_m": 3.2, "pool": {"r": [POOL[0], POOL[1]], "deg": [POOL[2], POOL[3]],
                                                                      "water_z": WATER_Z}}
    if CHECKS:
        run_checks(asset_objs, pivot, car, parts, HB, iso, fleet_cars, levels, info)
    route = review_routes(rv, info, levels)

    # renders: standby (frame 1) and pickup (frame 240) from the same cameras
    hide_plan = [o for o in asset_objs if o.name.startswith(("ROOF", "HOUSING", "TRANSFER", "LEGS"))] + \
                list(bgc.all_objects) + list(people.all_objects)
    route.hide_render = True
    states = {}
    for st, fr in (("standby", 1), ("pickup", F_END)):
        sc.frame_set(fr)
        pose(fr, pivot, car, parts, HB, iso)
        lab = {"standby": "待機：預約車 07 仍在環台（右前），隔離門關閉", "pickup": "取車：環台轉 60° 鎖定，07 移到固定乘車格，環台留空格"}[st]
        for cn in ("CAM_MAIN", "CAM_PICKUP"):
            ls = cam_label(cams[cn], lab, rv, size=.032 if cn == "CAM_MAIN" else .03)
            p = os.path.join(PREV, "q03b-%s-%s.png" % (cn.split("_")[1].lower(), st))
            render(cams[cn], p, 1600, 1100)
            states.setdefault(st, []).append(p)
            for o in ls:
                bpy.data.objects.remove(o)
    compose(states["standby"] + states["pickup"], os.path.join(PREV, "q03b-states-standby-vs-pickup.png"), 2)
    sc.frame_set(F_END)
    pose(F_END, pivot, car, parts, HB, iso)
    render(cams["CAM_MAIN"], os.path.join(PREV, "q03b-main.png"), 2400, 1820)
    render(cams["CAM_EAVE"], os.path.join(PREV, "q03b-detail-eave-balconies.png"), 1600, 1100)
    render(cams["CAM_FORK"], os.path.join(PREV, "q03b-detail-fork-ring.png"), 1600, 1100)
    render(cams["CAM_STREET"], os.path.join(PREV, "q03b-street.png"), 1600, 1100)
    route.hide_render = False
    sc.view_settings.look = "None"
    render(cams["CAM_PLAN"], os.path.join(PREV, "q03b-plan-routes.png"), 1700, 1800, hide_plan)
    sc.view_settings.look = "Medium High Contrast"
    compose([REF, os.path.join(PREV, "q03b-main.png")], os.path.join(PREV, "q03b-main-vs-ref.png"), 2, height=992)

    with open(os.path.join(HERE, "report.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(info, f, indent=1, ensure_ascii=False)
    print("@@Q03B@@", json.dumps(info, ensure_ascii=False))
    bpy.context.preferences.filepaths.save_version = 0
    sc.camera = cams["CAM_MAIN"]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + ".blend"), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o.name in asset.all_objects)
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + ".glb"), export_format="GLB", use_selection=True,
                              export_yup=True, export_apply=True, export_normals=True, export_materials="EXPORT",
                              export_animations=False, export_cameras=False, export_lights=False, export_extras=True,
                              export_vertex_color="ACTIVE", export_current_frame=True)


if __name__ == "__main__":
    main()
