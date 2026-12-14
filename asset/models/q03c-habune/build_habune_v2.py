"""Q03-C shared car 「葉舟（はぶね）」 v2: a three-seat small touring car for daily life in Odaiba, 2127.

Run (Blender 5.2):
  blender -b --factory-startup --python-exit-code 1 -P build_habune_v2.py [-- --massing] [--no-station]
--massing renders the clay views plus the v1 / v2 side comparison (v1 is imported from q03c-habune.glb into the same
camera and light) and writes nothing else. A full run writes q03c-habune-v2.blend, q03c-habune-v2.glb (door closed,
charge cover closed, tyres on z 0), q03c-habune-v2-station-preview.blend, report-v2.json and previews/habune-v2-*.png.
v1 (build_habune.py and its outputs) is left as it was.

Blender coordinates, 1 unit = 1 m; origin = midpoint of the axles on the ground; +Y front, -X left (sliding door),
+X right (charge port), +Z up. GLB is Y-up: the car's front is three.js -Z.

What changed from v1
  body       lofted from cross-sections along Y (v1: horizontal slices), so the hood drops toward a lower nose and
             a shoulder crease runs from the lamps along the side; the section has a sill step (dark rocker) that
             joins the two arches
  arches     round openings on the tyre's outer diameter + 45 mm, rolled lips, dark inner liners closing the cabin
  wheels     rim with outer lip, concave dish, centre cap; tyre sidewall set 24 mm inside the lip
  lamps      recessed housings cut into the nose / tail with dark liners, reflector element and lens
  glass      A-pillars, door pillars, C-pillars and D-pillars on the window band; quarter windows; belt and roof
             seals; leaf lid whose front tip meets the windscreen top and rear follows the tail pillars
  door       pearl door whose shoulder line, green band, belt seal and window frame continue the fixed panels;
             seals on door and opening, scuff plate on the sill; horizontal status panel ("07") beside the door
  interior   seats with curved cushions, side bolsters, lumbar support and rounded headrests; basket on brackets
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MASSING = "--massing" in ARGS
NO_STATION = "--no-station" in ARGS or MASSING
NAME = "q03c-habune-v2"
V1_GLB = os.path.join(HERE, "q03c-habune.glb")
PREV = os.path.join(HERE, "previews")
TEX = os.path.join(HERE, "textures")
STATION = os.path.join(MODELS, "q03c-canopy-car-station", "q03c-canopy-car-station.blend")
FONT = r"C:\Windows\Fonts\YuGothM.ttc"

L, W, H = 3.60, 1.70, 1.68
AXLE_Y, WHEEL_R, WHEEL_Z, TRACK = 1.15, .28, .28, 1.42
ARCH_R = WHEEL_R + .045
B_MAX = .85
FLOOR_Z = .335                    # = sill top, so the step into the cabin is flush
BELT_Z, DOOR_TOP, GLASS_TOP, ROOF_BOT = .95, 1.395, 1.47, 1.52
DOOR_Y = (-0.300, 0.620)
GAP = .006
APER_Y = (DOOR_Y[0] - GAP, DOOR_Y[1] + GAP)
DOOR_OUT, DOOR_BACK, DOOR_T = .08, .96, .035
PORT = (-1.15, .78)
BAND = (.87, .915)                # leaf-green shoulder band (mid-section heights)

# mid-section profile (right half): (z, inset from B). Bottom corner and top corner arcs are added in profile().
ROWS = [(.315, 0), (.326, .005), (.335, .012), (.45, .012), (.60, .012), (.72, .012), (.80, .005), (.83, .012),
        (.87, .016), (.915, .028)]
RB, RT = .07, .035


def sgnpow(v, p):
    return math.copysign(abs(v) ** p, v)


def sec_params(y):
    b = B_MAX
    if y > 1.25:
        b = B_MAX * (1 - .30 * ((y - 1.25) / .55) ** 2.2)
    if y < -1.62:
        b = B_MAX * (1 - .06 * ((-1.62 - y) / .18) ** 2)
    zt = BELT_Z if y <= 1.05 else BELT_Z - .17 * ((y - 1.05) / .75) ** 1.5
    zb = .20
    if y > 1.48:
        zb = .20 + .09 * ((y - 1.48) / .32) ** 1.5
    if y < -1.50:
        zb = .20 + .05 * ((-1.50 - y) / .30) ** 1.5
    if y > 1.60:
        f = math.sqrt(max(0.0, 1 - ((y - 1.60) / .20) ** 2))
        zc = (zt + zb) / 2
        k = .25 + .75 * f
        zt, zb, b = zc + (zt - zc) * k, zc - (zc - zb) * k, b * (.30 + .70 * f)
    if y < -1.74:
        f = math.sqrt(max(0.0, 1 - ((y + 1.74) / .06) ** 2))
        b, zt, zb = b * (.85 + .15 * f), zt - .03 * (1 - f), zb + .03 * (1 - f)
    return b, zb, zt


def zmap(z, zb, zt):
    return zb + (z - .20) / .75 * (zt - zb)


def profile(y):
    """Right half of the body section at y, bottom centre -> top centre, constant point count. Returns (pts, zmid)."""
    b, zb, zt = sec_params(y)
    s = min(1.0, (zt - zb) / .75)
    rb = RB * s
    pts, zm = [(0.0, zb)], [.20]
    for a in (0, 30, 60, 90):
        r = math.radians(a)
        pts.append((b - rb + rb * math.sin(r), zb + rb - rb * math.cos(r)))
        zm.append(.20 + RB - RB * math.cos(r))
    for z, d in ROWS:
        pts.append((max(.02, b - d), zmap(z, zb, zt)))
        zm.append(z)
    cx = max(.02, b - .028 - RT)
    for a in (30, 60, 90):
        r = math.radians(a)
        pts.append((cx + RT * math.cos(r), zmap(.915 + RT * math.sin(r), zb, zt)))
        zm.append(.915 + RT * math.sin(r))
    pts.append((0.0, zt))
    zm.append(BELT_Z)
    return pts, zm


def side_x(z):
    """Mid-section outer half-width at height z (lower body)."""
    pts, _ = profile(0.0)
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        if z0 <= z <= z1 and z1 > z0:
            return x0 + (x1 - x0) * (z - z0) / (z1 - z0)
    return pts[-2][0]


def surf_x(y, z):
    pts, _ = profile(y)
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        if z0 <= z <= z1 and z1 > z0:
            return x0 + (x1 - x0) * (z - z0) / (z1 - z0)
    return 0.0


YS = [-1.80, -1.797, -1.79, -1.78, -1.765, -1.745, -1.72, -1.68, -1.62, -1.55, -1.475, -1.40, -1.30, -1.15, -1.0,
      -.825, -.70, -.5, APER_Y[0], -.15, 0, .2, .4, APER_Y[1], .70, .825, .95, 1.05, 1.15, 1.25, 1.35, 1.45, 1.475,
      1.55, 1.62, 1.68, 1.72, 1.75, 1.775, 1.79, 1.80]

# greenhouse
G_YS = [-1.35, -1.30, -1.20, -1.0, -.8, -.6, -.36, APER_Y[0], -.1, .1, .3, .5, APER_Y[1], .70]
G_ZS = [BELT_Z, .99, 1.07, 1.15, 1.23, 1.31, DOOR_TOP + .01, 1.44, GLASS_TOP]
ROOF_YC, ROOF_HW = -.41, .82
ROOF_AF, ROOF_AR = .98 + .41, 1.775 - .41


ROOF_TIP_F, ROOF_TIP_R, ROOF_F0, ROOF_R0 = .98, -1.775, .52, -1.05


def roof_hw(y):
    """Leaf lid half-width: broad over the cabin, tapering to a tip that sits on the windscreen top and to a rounded
    end over the tail pillars."""
    mid = ROOF_HW - .025 * ((y + .34) / .86) ** 2
    if y > ROOF_F0:
        s = min(1.0, (y - ROOF_F0) / (ROOF_TIP_F - ROOF_F0))
        return (ROOF_HW - .025 * ((ROOF_F0 + .34) / .86) ** 2) * max(0.0, 1 - s * s) ** 1.0
    if y < ROOF_R0:
        s = min(1.0, (ROOF_R0 - y) / (ROOF_R0 - ROOF_TIP_R))
        return (ROOF_HW - .025 * ((ROOF_R0 + .34) / .86) ** 2) * max(0.0, 1 - s * s) ** .8
    return mid


def glass_t(z):
    return (z - BELT_Z) / (GLASS_TOP - BELT_Z)


def glass_hw(z):
    return .79 - .15 * glass_t(z) ** 1.25


def glass_outline(z, ncap=16):
    """CCW plan outline with tags: ('s', y) side, ('f', phi) front cap, ('r', phi) rear cap. The top two slices are
    clamped under the leaf lid (windscreen and tail glass taper to the roof tips); below the door top the side
    section stays constant along Y so the sliding door clears it."""
    t = glass_t(z)
    hw = glass_hw(z)
    yf = 1.045 - .265 * t ** 1.1
    yr = -1.765 + .11 * t
    yfs, yrs = G_YS[-1], G_YS[0]
    pts, tags = [], []
    for y in G_YS:
        pts.append((hw, y))
        tags.append(("s", y))
    for i in range(1, ncap):
        f = math.pi * i / ncap
        pts.append((hw * sgnpow(math.cos(f), 2 / 2.3), yfs + (yf - yfs) * abs(math.sin(f)) ** (2 / 2.3)))
        tags.append(("f", f))
    for y in reversed(G_YS):
        pts.append((-hw, y))
        tags.append(("s", y))
    for i in range(1, ncap):
        f = math.pi + math.pi * i / ncap
        pts.append((hw * sgnpow(math.cos(f), 2 / 3.2), yrs - (yrs - yr) * abs(math.sin(f)) ** (2 / 3.2)))
        tags.append(("r", f))
    w = min(1.0, max(0.0, t)) ** 1.6
    out = []
    for (x, y), tg in zip(pts, tags):
        lim = roof_hw(y) - .035
        if tg[0] in ("f", "r") and abs(x) > lim:          # caps lean in progressively toward the leaf outline
            x = x + (math.copysign(lim, x) - x) * w
        if z > DOOR_TOP + .02:
            x = max(-lim, min(lim, x))
        out.append((x, y))
    return out, tags


def normals2d(pts, closed=True):
    n = len(pts)
    out = []
    for i in range(n):
        a = pts[i - 1] if (closed or i > 0) else pts[i]
        b = pts[(i + 1) % n] if (closed or i < n - 1) else pts[i]
        tx, ty = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(tx, ty) or 1
        out.append((ty / ln, -tx / ln))
    return out


# ---------------------------------------------------------------- materials
MATS = {}
SPEC = {   # rgba, metallic, roughness, emission, strength, coat
    "pearl": ((.93, .93, .90, 1), 0, .34, None, 0, .7),
    "door_green": ((.60, .82, .50, 1), 0, .34, None, 0, .6),
    "trim_dark": ((.14, .15, .16, 1), 0, .6, None, 0, 0),
    "seal": ((.035, .04, .045, 1), 0, .7, None, 0, 0),
    "rubber": ((.035, .035, .04, 1), 0, .85, None, 0, 0),
    "rim_silver": ((.78, .80, .82, 1), .9, .28, None, 0, 0),
    "rim_dark": ((.32, .34, .36, 1), .7, .4, None, 0, 0),
    "glass": ((.16, .21, .24, .46), 0, .04, None, 0, 0),
    "lens": ((.85, .88, .90, .22), 0, .03, None, 0, 0),
    "lamp_housing": ((.06, .065, .07, 1), .4, .35, None, 0, 0),
    "reflector": ((.86, .88, .90, 1), 1, .12, None, 0, 0),
    "lamp_front": ((.96, .96, .94, 1), 0, .25, (1, .97, .9, 1), 3.0, 0),
    "lamp_tail": ((.75, .06, .05, 1), 0, .3, (1, .08, .05, 1), 2.2, 0),
    "fabric_teal": ((.08, .30, .33, 1), 0, .9, None, 0, 0),
    "seat_frame": ((.30, .32, .34, 1), .3, .5, None, 0, 0),
    "interior": ((.86, .86, .83, 1), 0, .6, None, 0, 0),
    "floor": ((.26, .27, .28, 1), 0, .8, None, 0, 0),
    "screen": ((.03, .04, .05, 1), 0, .2, None, 0, 0),
    "screen_glow": ((.70, .95, 1, 1), 0, .3, (.6, .95, 1, 1), 2.5, 0),
    "socket_glow": ((.35, 1, .55, 1), 0, .3, (.3, 1, .5, 1), 3, 0),
    "basket": ((.70, .72, .74, 1), .8, .35, None, 0, 0),
    "ground": ((.62, .62, .60, 1), 0, .9, None, 0, 0),
    "platform": ((.80, .79, .76, 1), 0, .8, None, 0, 0),
    "post_white": ((.93, .94, .94, 1), 0, .3, None, 0, 0),
    "cable": ((.05, .05, .055, 1), 0, .7, None, 0, 0),
}
CLAY = ((.80, .80, .78, 1), 0, .8, None, 0, 0)
CLAY_DARK = ((.25, .26, .27, 1), 0, .8, None, 0, 0)


def mat(name):
    if name in MATS:
        return MATS[name]
    rgba, metal, rough, emit, es, coat = SPEC[name]
    if MASSING:
        if name in ("glass", "lens"):
            rgba, metal, rough, emit, es, coat = (.30, .33, .35, .45), 0, .1, None, 0, 0
        elif name in ("rubber", "seal", "lamp_housing", "trim_dark"):
            rgba, metal, rough, emit, es, coat = CLAY_DARK
        else:
            rgba, metal, rough, emit, es, coat = CLAY
    m = bpy.data.materials.new("habune2_" + name)
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = rgba
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Alpha"].default_value = rgba[3]
    b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = emit
        b.inputs["Emission Strength"].default_value = es
    m.diffuse_color = rgba
    m.use_backface_culling = False
    if rgba[3] < 1:
        m.surface_render_method = "BLENDED"
        if hasattr(m, "use_transparency_overlap"):
            m.use_transparency_overlap = True
    MATS[name] = m
    return m


def label_mat(key, img):
    m = bpy.data.materials.new("habune2_status_" + key)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tx = nt.nodes.new("ShaderNodeTexImage")
    tx.image = img
    nt.links.new(tx.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(tx.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.6
    b.inputs["Roughness"].default_value = .25
    m.use_backface_culling = False
    MATS["status_" + key] = m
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
        """m: one material name, or a list with one name per face."""
        b = len(self.v)
        self.v += [tuple(p) for p in verts]
        for i, f in enumerate(faces):
            self.f.append(tuple(b + j for j in f))
            self.mi.append(self._k(m[i] if isinstance(m, list) else m))
            self.sm.append(smooth)


def make(name, m, coll, parent=None, origin=(0, 0, 0), recalc=True, sharp=35):
    ox, oy, oz = origin
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x - ox, y - oy, z - oz) for x, y, z in m.v], [], m.f)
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
    o.location = origin
    coll.objects.link(o)
    if parent:
        o.parent = parent
        o.location = (ox - parent.location.x, oy - parent.location.y, oz - parent.location.z)
    return o


def box(m, x0, y0, z0, x1, y1, z1, mt):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    m.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)


def frames(pts):
    P = [Vector(p) for p in pts]
    T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]
    ref = Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((1, 0, 0))
    N = [T[0].cross(ref).normalized()]
    for i in range(1, len(P)):
        nn = N[-1] - T[i] * N[-1].dot(T[i])
        N.append(nn.normalized() if nn.length > 1e-6 else N[-1])
    return P, T, N


def tube(m, pts, r, mt, n=8, caps=True, closed=False):
    if closed:
        pts = list(pts) + [pts[0]]
    P, T, N = frames(pts)
    rs = r if isinstance(r, (list, tuple)) else [r] * len(P)
    v, f = [], []
    for i, p in enumerate(P):
        b = T[i].cross(N[i])
        for j in range(n):
            a = 2 * math.pi * j / n
            v.append(tuple(p + (N[i] * math.cos(a) + b * math.sin(a)) * rs[i]))
    for i in range(len(P) - 1):
        for j in range(n):
            j2 = (j + 1) % n
            f.append((i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j))
    if caps and not closed:
        f.append(tuple(range(n))[::-1])
        f.append(tuple((len(P) - 1) * n + j for j in range(n)))
    m.add(v, f, mt, True)


def revolve_x(m, prof, mt, n=40, smooth=True, center=(0, 0, 0)):
    cx, cy, cz = center
    k = len(prof)
    v, f = [], []
    for j in range(n):
        a = 2 * math.pi * j / n
        for r, x in prof:
            v.append((cx + x, cy + r * math.cos(a), cz + r * math.sin(a)))
    for j in range(n):
        j2 = (j + 1) % n
        for i in range(k - 1):
            f.append((j * k + i, j * k + i + 1, j2 * k + i + 1, j2 * k + i))
    m.add(v, f, mt, smooth)


def sheet(m, prof, y0, y1, t, mats, inward=1, ny=2, smooth=True):
    """Panel on a side profile [(x, z)] swept along Y; mats: one name or a list per profile segment."""
    ys = [y0 + (y1 - y0) * i / (ny - 1) for i in range(ny)]
    k = len(prof)
    segm = mats if isinstance(mats, list) else [mats] * (k - 1)
    edge = segm[0]
    v, f, fm = [], [], []
    for y in ys:
        v += [(x, y, z) for x, z in prof] + [(x + inward * t, y, z) for x, z in prof]
    per = 2 * k
    for i in range(ny - 1):
        a, b = i * per, (i + 1) * per
        for j in range(k - 1):
            f += [(a + j, a + j + 1, b + j + 1, b + j), (a + k + j, b + k + j, b + k + j + 1, a + k + j + 1)]
            fm += [segm[j], segm[j]]
        f += [(a, b, b + k, a + k), (a + k - 1, a + 2 * k - 1, b + 2 * k - 1, b + k - 1)]
        fm += [edge, edge]
    last = (ny - 1) * per
    f.append(tuple(list(range(k)) + [k + j for j in reversed(range(k))]))
    f.append(tuple([last + k + j for j in range(k)] + [last + j for j in reversed(range(k))]))
    fm += [edge, edge]
    m.add(v, f, fm, smooth)


def strip(m, rows, zs, out, inn, mt, closed=False, smooth=True):
    """Solid band laid on a surface: rows[k] = [(x, y), ...] at height zs[k] (same count); offset outward / inward
    along the plan normal. Used for pillars, window seals and the roof rail."""
    n = len(rows[0])
    K = len(rows)
    v = []
    for k in range(K):
        nr = normals2d(rows[k], closed)
        for (x, y), (nx, ny) in zip(rows[k], nr):
            v.append((x + nx * out, y + ny * out, zs[k]))
            v.append((x - nx * inn, y - ny * inn, zs[k]))
    idx = lambda k, i, s: (k * n + i) * 2 + s  # noqa: E731
    f = []
    cols = n if closed else n - 1
    for k in range(K - 1):
        for i in range(cols):
            i2 = (i + 1) % n
            f.append((idx(k, i, 0), idx(k, i2, 0), idx(k + 1, i2, 0), idx(k + 1, i, 0)))
            f.append((idx(k, i, 1), idx(k + 1, i, 1), idx(k + 1, i2, 1), idx(k, i2, 1)))
        if not closed:
            for i in (0, n - 1):
                f.append((idx(k, i, 0), idx(k + 1, i, 0), idx(k + 1, i, 1), idx(k, i, 1)))
    for k in (0, K - 1):
        for i in range(cols):
            i2 = (i + 1) % n
            f.append((idx(k, i, 0), idx(k, i, 1), idx(k, i2, 1), idx(k, i2, 0)))
    m.add(v, f, mt, smooth)


def superellipsoid(m, c, a, b, cz, e1, e2, mt, deform=None, nu=20, nv=12, rot_x=0.0):
    pts = []
    for i in range(nv + 1):
        vv = -math.pi / 2 + math.pi * i / nv
        row = []
        for j in range(nu):
            uu = -math.pi + 2 * math.pi * j / nu
            x = a * sgnpow(math.cos(vv), e1) * sgnpow(math.cos(uu), e2)
            y = b * sgnpow(math.cos(vv), e1) * sgnpow(math.sin(uu), e2)
            z = cz * sgnpow(math.sin(vv), e1)
            if deform:
                x, y, z = deform(x, y, z)
            if rot_x:
                cy_, sy_ = math.cos(rot_x), math.sin(rot_x)
                y, z = y * cy_ - z * sy_, y * sy_ + z * cy_
            row.append((c[0] + x, c[1] + y, c[2] + z))
        pts.append(row)
    v = [p for row in pts for p in row]
    f = []
    for i in range(nv):
        for j in range(nu):
            j2 = (j + 1) % nu
            f.append((i * nu + j, i * nu + j2, (i + 1) * nu + j2, (i + 1) * nu + j))
    m.add(v, f, mt, True)


def boolean(target, cutter, op="DIFFERENCE"):
    mod = target.modifiers.new("b", "BOOLEAN")
    mod.operation, mod.object, mod.solver = op, cutter, "EXACT"
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(target.evaluated_get(dg))
    old = target.data
    target.modifiers.remove(mod)
    target.data = me
    bpy.data.meshes.remove(old)


# ---------------------------------------------------------------- labels (horizontal; rendered then packed)
def render_labels():
    os.makedirs(TEX, exist_ok=True)
    sc = bpy.context.scene
    world = bpy.data.worlds.new("lbl")
    sc.world = world
    next(n for n in world.node_tree.nodes if n.type == "BACKGROUND").inputs["Color"].default_value = (.012, .02, .028, 1)
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 16
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"
    sc.render.resolution_x, sc.render.resolution_y = 512, 224
    cd = bpy.data.cameras.new("lblcam")
    cd.type, cd.ortho_scale = "ORTHO", 6.4
    cam = bpy.data.objects.new("lblcam", cd)
    cam.location = (0, 0, 5)
    sc.collection.objects.link(cam)
    sc.camera = cam
    em = bpy.data.materials.new("lbl_em")
    b = next(n for n in em.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Emission Color"].default_value = (.72, 1, .86, 1)
    b.inputs["Emission Strength"].default_value = 1.0
    font = bpy.data.fonts.load(FONT) if os.path.exists(FONT) else None
    imgs = {}
    for key, text, size in (("no07", "07", 2.0), ("yoyaku07", "予約 07", 1.15), ("charging", "充電中", 1.45)):
        cu = bpy.data.curves.new("lbl", "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y = text, size, "CENTER", "CENTER"
        if font:
            cu.font = font
        cu.materials.append(em)
        o = bpy.data.objects.new("lbl", cu)
        sc.collection.objects.link(o)
        path = os.path.join(TEX, f"status_v2_{key}.png")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(o)
        img = bpy.data.images.load(path)
        img.pack()
        imgs[key] = img
    bpy.data.objects.remove(cam)
    bpy.data.cameras.remove(cd)
    return imgs


# ---------------------------------------------------------------- car
def body_solid(coll, root):
    secs = [(y, profile(y)) for y in YS]
    R = len(secs[0][1][0])
    n = 2 * R - 2
    v, f, fm = [], [], []
    for y, (pts, zm) in secs:
        loop = pts + [(-x, z) for x, z in reversed(pts[1:-1])]
        v += [(x, y, z) for x, z in loop]
    zm = secs[0][1][1]

    def face_mat(pos, y):
        r = pos if pos < R - 1 else 2 * R - 3 - pos
        zmid = (zm[r] + zm[r + 1]) / 2
        if zmid < .336:
            return "trim_dark"                      # sill / rocker and wrap-round bumpers, underbody
        if BAND[0] <= zmid <= BAND[1] and -1.785 < y < 1.50:
            return "door_green"                     # shoulder band, starting behind the lamps
        return "pearl"
    for i in range(len(secs) - 1):
        ym = (secs[i][0] + secs[i + 1][0]) / 2
        for j in range(n):
            j2 = (j + 1) % n
            f.append((i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j))
            fm.append(face_mat(j, ym))
    f.append(tuple(range(n))[::-1])
    fm.append("pearl")
    last = (len(secs) - 1) * n
    f.append(tuple(last + j for j in range(n)))
    fm.append("pearl")
    m = Mesh()
    m.add(v, f, fm, True)
    return make("BODY_SHELL", m, coll, root, recalc=True, sharp=0)


def lamp_paths():
    """Front lamp axis on the nose at about z 0.70 (just under the shoulder crease), from the fender round toward the
    centre; tail lamps upright in the flat tail."""
    out = []
    for s in (-1, 1):
        pts, nrm = [], []
        for i in range(15):
            u = i / 14
            y = 1.36 + .38 * u ** .9
            z = .69 + .035 * u
            x = surf_x(y, z)
            x2 = surf_x(y + .004, z)
            nx, ny = .004, -(x2 - x)
            ln = math.hypot(nx, ny)
            pts.append((x, y, z))
            nrm.append((nx / ln, ny / ln))
        out.append((s, pts, nrm))
    return out


def build_car(coll):
    root = bpy.data.objects.new("Q03C_HABUNE_V2", None)
    root.empty_display_size = .6
    coll.objects.link(root)
    root["model"] = "Q03-C shared car Habune (葉舟) v2 / 車号 07"
    root["front"] = "+Y Blender (three.js -Z)"
    parts = {}
    shell = body_solid(coll, root)

    cutters = []
    m = Mesh()
    box(m, -B_MAX + .06, -1.72, FLOOR_Z, B_MAX - .06, .97, 1.30, "interior")
    cutters.append(m)
    m = Mesh()
    box(m, -1.0, APER_Y[0], FLOOR_Z, -.70, APER_Y[1], 1.30, "pearl")
    cutters.append(m)
    for sx in (-1, 1):
        for ay in (AXLE_Y, -AXLE_Y):
            m = Mesh()
            prof = [(ARCH_R, sx * .45), (ARCH_R, sx * 1.0)]
            revolve_x(m, prof, "pearl", 48, center=(0, ay, WHEEL_Z))
            # caps for a closed cutter
            k = 48
            v = [(sx * .45, ay + ARCH_R * math.cos(2 * math.pi * j / k), WHEEL_Z + ARCH_R * math.sin(2 * math.pi * j / k)) for j in range(k)]
            v += [(sx * 1.0, ay + ARCH_R * math.cos(2 * math.pi * j / k), WHEEL_Z + ARCH_R * math.sin(2 * math.pi * j / k)) for j in range(k)]
            m2 = Mesh()
            m2.add(v, [tuple(range(k)), tuple(range(k, 2 * k))] + [(j, (j + 1) % k, k + (j + 1) % k, k + j) for j in range(k)], "pearl")
            cutters.append(m2)
    m = Mesh()
    box(m, .78, PORT[0] - .095, PORT[1] - .08, 1.0, PORT[0] + .095, PORT[1] + .08, "seal")
    cutters.append(m)
    for s, pts, nrm in lamp_paths():
        m = Mesh()
        tube(m, [(s * (x - nx * .012), y - ny * .012, z) for (x, y, z), (nx, ny) in zip(pts, nrm)], .033, "lamp_housing", 12)
        cutters.append(m)
    for s in (-1, 1):
        m = Mesh()
        x = s * .63
        yb = sec_params(-1.80)[0]
        tube(m, [(x, -1.80 + .012, .56), (x, -1.80 + .012, .92)], .03, "lamp_housing", 12)
        cutters.append(m)
    for i, cm in enumerate(cutters):
        c = make(f"CUT_{i}", cm, coll, recalc=True, sharp=0)
        boolean(shell, c)
        bpy.data.objects.remove(c)
    for p in shell.data.polygons:
        p.use_smooth = True
    try:
        shell.data.set_sharp_from_angle(angle=math.radians(38))
    except (AttributeError, TypeError):
        pass
    parts["BODY_SHELL"] = shell

    # wheel arch liners (dark, closing the cabin) and rolled lips on the opening
    trim = Mesh()
    for sx in (-1, 1):
        for ay in (AXLE_Y, -AXLE_Y):
            arc = [math.radians(-14 + 208 * i / 26) for i in range(27)]
            r_in, r_out = ARCH_R - .003, ARCH_R + .02
            x0, x1 = sx * .45, sx * (B_MAX - .02)
            v, f = [], []
            for a in arc:
                for r in (r_in, r_out):
                    for x in (x0, x1):
                        v.append((x, ay + r * math.cos(a), WHEEL_Z + r * math.sin(a)))
            for i in range(len(arc) - 1):
                a, b = 4 * i, 4 * (i + 1)
                f += [(a, a + 1, b + 1, b), (a + 2, b + 2, b + 3, a + 3), (a, b, b + 2, a + 2), (a + 1, a + 3, b + 3, b + 1)]
            e = 4 * (len(arc) - 1)
            f += [(0, 2, 3, 1), (e, e + 1, e + 3, e + 2)]
            trim.add(v, f, "lamp_housing", True)
            plate = [(ay + r_in * math.cos(a), WHEEL_Z + r_in * math.sin(a)) for a in arc]
            pv = [(x0, y, z) for y, z in plate]
            trim.add(pv, [tuple(range(len(pv)))], "lamp_housing")
            lip = [(sx * (B_MAX - .012), ay + (ARCH_R + .004) * math.cos(a), WHEEL_Z + (ARCH_R + .004) * math.sin(a))
                   for a in [math.radians(-10 + 200 * i / 30) for i in range(31)]]
            tube(trim, lip, .011, "pearl", 8)
    # window seals and pillars on the greenhouse surface
    gsl = [glass_outline(z) for z in G_ZS]
    tags = gsl[0][1]
    npt = len(tags)

    def cols(pred):
        return [j for j in range(npt) if pred(tags[j]) and pred(tags[(j + 1) % npt])]

    def runs(ix):
        rs, cur = [], []
        for j in ix:
            if cur and j != cur[-1] + 1:
                rs.append(cur)
                cur = []
            cur.append(j)
        if cur:
            rs.append(cur)
        return rs

    def band(ix, k0, k1, out, inn, mt, closed=False):
        for run in ([ix] if closed else runs(ix)):
            pts_ix = run if closed else run + [run[-1] + 1]
            rows = [[gsl[k][0][j % npt] for j in pts_ix] for k in range(k0, k1 + 1)]
            strip(frames_m, rows, G_ZS[k0:k1 + 1], out, inn, mt, closed)
    frames_m = Mesh()
    door_ix = set()
    for j in range(npt):
        a, b = gsl[0][0][j], gsl[0][0][(j + 1) % npt]
        if a[0] < 0 and b[0] < 0 and tags[j][0] == "s" and tags[(j + 1) % npt][0] == "s" \
                and APER_Y[0] - 1e-6 <= min(a[1], b[1]) and max(a[1], b[1]) <= APER_Y[1] + 1e-6:
            door_ix.add(j)
    k_door = G_ZS.index(DOOR_TOP + .01)
    kt = len(G_ZS) - 1
    # roof rail (top) and belt seal (bottom), both all round; the door carries its own pieces
    band(list(range(npt)), G_ZS.index(1.44), kt, .006, .012, "seal", closed=True)
    band([j for j in range(npt) if j not in door_ix], 0, 1, .006, .012, "seal")
    # A-pillars on the front cap corners, door pillars, C-pillars, D-pillars on the rear cap corners (pearl)
    pil = []
    pil += cols(lambda t: t[0] == "f" and (math.radians(28) <= t[1] <= math.radians(62) or math.radians(118) <= t[1] <= math.radians(152)))
    pil += cols(lambda t: t[0] == "s" and APER_Y[1] - 1e-6 <= t[1] <= .70 + 1e-6)
    pil += cols(lambda t: t[0] == "s" and -.36 - 1e-6 <= t[1] <= APER_Y[0] + 1e-6)
    pil += cols(lambda t: t[0] == "s" and -1.30 - 1e-6 <= t[1] <= -1.20 + 1e-6)
    pil += cols(lambda t: t[0] == "r" and (math.radians(205) <= t[1] <= math.radians(240) or math.radians(300) <= t[1] <= math.radians(335)))
    band(sorted(set(pil)), 1, k_door, .008, .012, "pearl")
    parts["BODY_TRIM"] = make("BODY_TRIM", trim, coll, root, recalc=False, sharp=0)
    parts["WINDOW_FRAMES"] = make("WINDOW_FRAMES", frames_m, coll, root, recalc=True, sharp=40)

    # glass (no glass in the door column below the door top)
    g = Mesh()
    n = npt
    v = [(x, y, z) for z, (pts, _t) in zip(G_ZS, gsl) for x, y in pts]
    f = []
    for k in range(len(G_ZS) - 1):
        for j in range(n):
            if j in door_ix and k < k_door:
                continue
            j2 = (j + 1) % n
            f.append((k * n + j, k * n + j2, (k + 1) * n + j2, (k + 1) * n + j))
    g.add(v, f, "glass", True)
    parts["BODY_GLASS"] = make("BODY_GLASS", g, coll, root, recalc=False, sharp=0)

    # body details: seam under the roof, door rails, sill scuff, opening seal, tailgate seams
    dt = Mesh()
    top = gsl[-1][0]
    loop_top = [(x * .985, y * .99) for x, y in top]
    vs = [(x, y, GLASS_TOP) for x, y in top] + [(x, y, ROOF_BOT + .005) for x, y in loop_top]
    fs = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)] + [tuple(range(n, 2 * n))]
    dt.add(vs, fs, "seal")
    xs = side_x(.40)
    box(dt, -B_MAX + .001, -1.27, .326, -xs + .002, APER_Y[1], .333, "seal")                 # lower track on the sill step
    box(dt, -side_x(.70) - .006, -1.27, .69, -side_x(.70) + .004, APER_Y[0] - .06, .71, "seal")  # centre rail
    box(dt, -B_MAX + .004, APER_Y[0] + .01, FLOOR_Z, -B_MAX + .10, APER_Y[1] - .01, FLOOR_Z + .006, "rim_silver")  # scuff
    sealpath = []
    for z in [FLOOR_Z + .01 + (DOOR_TOP - FLOOR_Z - .02) * i / 16 for i in range(17)]:
        sealpath.append(z)
    xin = lambda z: -(side_x(z) if z <= BELT_Z else glass_hw(z)) + .058  # noqa: E731   (behind the closed door)
    pth = [(xin(z), APER_Y[1] + .004, z) for z in sealpath] + [(xin(z), APER_Y[0] - .004, z) for z in reversed(sealpath)]
    tube(dt, pth, .011, "seal", 6, closed=True)
    yr = -1.80 + .006
    for x in (-.50, .50):
        tube(dt, [(x, yr - .002, .38), (x, yr - .002, .90)], .005, "seal", 4)
    for z in (.38, .90):
        tube(dt, [(-.50, yr - .002, z), (.50, yr - .002, z)], .005, "seal", 4)
    box(dt, -.12, yr - .005, .52, .12, yr + .008, .56, "seal")
    parts["BODY_DETAILS"] = make("BODY_DETAILS", dt, coll, root, recalc=False, sharp=0)

    # recessed lamps: dark housing liner, reflector element, lens
    lp = Mesh()
    for s, pts, nrm in lamp_paths():
        def off(d):
            return [(s * (x - nx * d), y - ny * d, z) for (x, y, z), (nx, ny) in zip(pts, nrm)]
        tube(lp, off(.03), .011, "lamp_front", 8)
        tube(lp, off(.036), .02, "reflector", 10)
        tube(lp, off(.022), .029, "lens", 12)
    for s in (-1, 1):
        x = s * .63
        tube(lp, [(x, -1.80 + .012, .575), (x, -1.80 + .012, .905)], .012, "lamp_tail", 8)
        tube(lp, [(x, -1.80 + .026, .565), (x, -1.80 + .026, .915)], .025, "lens", 12)
    parts["LAMPS"] = make("LAMPS", lp, coll, root, recalc=False, sharp=0)

    # roof: leaf lid, crowned, silver frame, midrib and veins
    N = 80
    rim = []
    for i in range(N):
        f_ = 2 * math.pi * i / N
        c = math.cos(f_)
        y = ROOF_YC + ((ROOF_TIP_F - ROOF_YC) if c >= 0 else (ROOF_YC - ROOF_TIP_R)) * c
        rim.append((math.copysign(roof_hw(y), math.sin(f_)) if abs(math.sin(f_)) > 1e-9 else 0.0, y))
    roof = Mesh()
    rings = 8
    crown = .087
    v = [(0, ROOF_YC, ROOF_BOT), (0, ROOF_YC, ROOF_BOT + .06 + crown)]
    for k in range(1, rings + 1):
        rho = k / rings
        v += [(x * rho, ROOF_YC + (y - ROOF_YC) * rho, ROOF_BOT) for x, y in rim]
        v += [(x * rho, ROOF_YC + (y - ROOF_YC) * rho, ROOF_BOT + .06 + crown * (1 - rho * rho)) for x, y in rim]
    f = []
    for s in (0, 1):
        base = lambda k: 2 + (k - 1) * 2 * N + s * N  # noqa: E731
        for j in range(N):
            j2 = (j + 1) % N
            f.append((s, base(1) + j2, base(1) + j) if s == 0 else (s, base(1) + j, base(1) + j2))
        for k in range(1, rings):
            a, b = base(k), base(k + 1)
            for j in range(N):
                j2 = (j + 1) % N
                f.append((a + j, b + j, b + j2, a + j2) if s == 0 else (a + j, a + j2, b + j2, b + j))
    lb, lt = 2 + (rings - 1) * 2 * N, 2 + (rings - 1) * 2 * N + N
    f += [(lb + j, lb + (j + 1) % N, lt + (j + 1) % N, lt + j) for j in range(N)]
    roof.add(v, f, "pearl", True)
    parts["ROOF"] = make("ROOF", roof, coll, root, recalc=True, sharp=50)
    rt = Mesh()
    tube(rt, [(x, y, ROOF_BOT + .032) for x, y in rim], .02, "rim_silver", 8, caps=False, closed=True)
    ztop = lambda rx, ry: ROOF_BOT + .06 + crown * (1 - min(1, rx * rx + ry * ry)) + .002  # noqa: E731
    mid = []
    for i in range(13):
        u = i / 12 * 2 - 1
        y = ROOF_YC + (ROOF_AF if u >= 0 else ROOF_AR) * .9 * u
        mid.append((0, y, ztop(0, .9 * u)))
    tube(rt, mid, .008, "rim_silver", 6)
    for s in (-1, 1):
        for y0 in (.30, -.43, -1.12):
            pts = []
            for i in range(6):
                u = i / 5
                y = y0 + .36 * u
                x = s * roof_hw(y) * .78 * u
                ry = (y - ROOF_YC) / (ROOF_AF if y >= ROOF_YC else ROOF_AR)
                pts.append((x, y, ztop(abs(x) / ROOF_HW, ry)))
            tube(rt, pts, .005, "rim_silver", 5)
    parts["ROOF_TRIM"] = make("ROOF_TRIM", rt, coll, root, recalc=False, sharp=0)

    # sliding door: shoulder line, green band and belt seal continue the fixed panels; window frame and glass above
    mid_pts, mid_zm = profile(0.0)
    lo = [(p, z) for p, z in zip(mid_pts, mid_zm) if z >= FLOOR_Z - 1e-6 and p[0] > .5]
    lo_prof = [(-p[0], p[1]) for p, _z in lo]
    lo_prof[0] = (lo_prof[0][0], FLOOR_Z + .006)
    lo_mats = []
    for i in range(len(lo) - 1):
        zmid = (lo[i][1] + lo[i + 1][1]) / 2
        lo_mats.append("door_green" if BAND[0] <= zmid <= BAND[1] else "pearl")
    door = Mesh()
    y0, y1 = DOOR_Y
    sheet(door, lo_prof, y0, y1, DOOR_T, lo_mats, ny=8)
    up_z = [BELT_Z, .99, 1.07, 1.15, 1.23, 1.31, 1.355, DOOR_TOP]
    up = [(-glass_hw(z), z) for z in up_z]
    sheet(door, [p for p in up if p[1] <= .99], y0, y1, DOOR_T, "seal", ny=6)                   # belt seal
    sheet(door, [(-glass_hw(z), z) for z in (1.37, 1.383, DOOR_TOP)], y0, y1, DOOR_T, "seal", ny=6)   # top rail
    sheet(door, up, y0, y0 + .055, DOOR_T, "pearl")                                             # rear stile
    sheet(door, up, y1 - .055, y1, DOOR_T, "pearl")                                             # front stile
    gp = [(x + .014, z) for x, z in [(-glass_hw(z), z) for z in (.99, 1.07, 1.15, 1.23, 1.31, 1.37)]]
    sheet(door, gp, y0 + .055, y1 - .055, .006, "glass", ny=6)
    box(door, -side_x(.62) - .003, y0 + .04, .60, -side_x(.62) + .012, y0 + .20, .645, "seal")   # pull recess
    # seal round the door's inner face edge (visible when open)
    xi = lambda z: (-(side_x(z) if z <= BELT_Z else glass_hw(z))) + DOOR_T + .004  # noqa: E731
    zz = [FLOOR_Z + .03 + (DOOR_TOP - FLOOR_Z - .06) * i / 14 for i in range(15)]
    pth = [(xi(z), y1 - .02, z) for z in zz] + [(xi(z), y0 + .02, z) for z in reversed(zz)]
    tube(door, pth, .009, "seal", 6, closed=True)
    dc = Vector((-side_x(.7), (y0 + y1) / 2, .9))
    d = make("DOOR_L", door, coll, root, origin=tuple(dc), recalc=True, sharp=40)
    d["open_out_m"], d["open_back_m"] = DOOR_OUT, DOOR_BACK
    d["closed_y_range"] = list(DOOR_Y)
    d["open_motion"] = "translate -X by open_out_m, then -Y by open_back_m"
    parts["DOOR_L"] = d

    # horizontal status panel on the front fender beside the door opening ("07" / 予約 07 / 充電中)
    py0, py1, pz0, pz1 = APER_Y[1] + .04, APER_Y[1] + .36, .655, .79
    zs_p = [pz0 + (pz1 - pz0) * i / 4 for i in range(5)]
    prof = [(-side_x(z) - .004, z) for z in zs_p]
    pm = Mesh()
    sheet(pm, prof, py0, py1, .012, "screen", ny=2)
    panel = make("STATUS_PANEL", pm, coll, root, recalc=True, sharp=30)
    panel["uv"] = "u along -Y (reads left to right from the car's left side)"
    parts["STATUS_PANEL"] = panel

    # wheels: tyre, rim with outer lip, concave dish, centre cap, five shallow aero ribs
    tyre = [(.205, -.086), (.25, -.091), (.272, -.08), (.28, -.055), (.28, .055), (.272, .08), (.25, .091), (.205, .086)]
    for side in (-1, 1):
        wm = Mesh()
        revolve_x(wm, tyre, "rubber", 48)
        sd = side
        rim = [(.205, sd * .075), (.200, sd * .086), (.192, sd * .089), (.183, sd * .086), (.175, sd * .078),
               (.14, sd * .066), (.10, sd * .055), (.075, sd * .051)]
        revolve_x(wm, rim, "rim_silver", 48)
        revolve_x(wm, [(.075, sd * .051), (.070, sd * .056), (.055, sd * .063), (.032, sd * .067), (.0, sd * .068)], "rim_dark", 32)
        revolve_x(wm, [(.205, -sd * .086), (.205, sd * .075)], "rim_dark", 48)
        for k in range(5):
            a = 2 * math.pi * k / 5 + .3
            c, s_ = math.cos(a), math.sin(a)
            pts = [(sd * .062, .085 * c, .085 * s_), (sd * .072, .165 * c, .165 * s_)]
            tube(wm, pts, .011, "rim_silver", 6)
        tmp = make("wheel_proto", wm, coll, None, recalc=False, sharp=40)
        wdata = tmp.data
        wdata.name = "wheel_v2_" + ("L" if side < 0 else "R")
        bpy.data.objects.remove(tmp)
        for ay, tag in ((AXLE_Y, "F"), (-AXLE_Y, "R")):
            nm = f"WHEEL_{tag}{'L' if side < 0 else 'R'}"
            wo = bpy.data.objects.new(nm, wdata)
            wo.location = (side * TRACK / 2, ay, WHEEL_Z)
            wo.parent = root
            coll.objects.link(wo)
            parts[nm] = wo

    # charge socket and hinged cover
    sk = Mesh()
    rx = .78
    box(sk, rx - .004, PORT[0] - .093, PORT[1] - .078, rx + .002, PORT[0] + .093, PORT[1] + .078, "seal")
    for r0, r1, mt in ((.045, .03, "socket_glow"), (.028, .0, "trim_dark")):
        v = []
        for i in range(24):
            a = 2 * math.pi * i / 24
            v += [(rx + .004, PORT[0] + r0 * math.cos(a), PORT[1] + r0 * math.sin(a)),
                  (rx + .004, PORT[0] + r1 * math.cos(a), PORT[1] + r1 * math.sin(a))]
        sk.add(v, [(2 * i, 2 * ((i + 1) % 24), 2 * ((i + 1) % 24) + 1, 2 * i + 1) for i in range(24)], mt)
    tube(sk, [(rx, PORT[0], PORT[1]), (rx + .03, PORT[0], PORT[1])], .028, "trim_dark", 16)
    parts["CHARGE_SOCKET"] = make("CHARGE_SOCKET", sk, coll, root, recalc=False, sharp=0)
    cv = Mesh()
    bx = side_x(PORT[1])
    box(cv, bx - .006, PORT[0] - .088, PORT[1] - .073, bx, PORT[0] + .088, PORT[1] + .073, "pearl")
    c = make("CHARGE_COVER", cv, coll, root, origin=(bx - .003, PORT[0] + .088, PORT[1]), recalc=True, sharp=30)
    c["open_rotate_z_deg"] = 100
    parts["CHARGE_COVER"] = c

    # interior trim
    tr = Mesh()
    box(tr, -.785, -1.70, FLOOR_Z, .785, .96, FLOOR_Z + .006, "floor")
    box(tr, -.78, .93, FLOOR_Z, .78, .968, .86, "interior")                    # front partition (inside the cavity)
    v, f = [], []
    for i in range(9):                                                       # rounded dash top
        a = math.pi * i / 8
        for x in (-.785, .785):
            v.append((x * .9, .95 - .02 * math.cos(a), .86 + .03 * math.sin(a)))
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(8)]
    tr.add(v, f, "interior", True)
    box(tr, -.785, -1.72, FLOOR_Z, .785, -1.32, .63, "interior")             # luggage deck behind the bench
    for x in (-.785, .785):                                                  # side wall linings below the belt
        sgn = 1 if x < 0 else -1
        spans = [(-1.32, APER_Y[0] - .02), (APER_Y[1] + .02, .96)] if x < 0 else [(-1.32, .96)]   # open at the door
        for ya, yb in spans:
            box(tr, x, ya, .64, x + sgn * .012, yb, BELT_Z - .02, "interior")
    parts["INTERIOR_TRIM"] = make("INTERIOR_TRIM", tr, coll, root, recalc=True, sharp=0)

    st = Mesh()

    def seat(xc, yc, w, back_y, z0=.66):
        a = w / 2
        bx0_, bx1_ = sorted((xc - a + .04, xc + a - .04))
        if yc < 0:                                   # rear pedestals stay inboard of the arch liners
            bx0_, bx1_ = max(bx0_, -.42), min(bx1_, .42)
        box(st, bx0_, yc - .20, FLOOR_Z + .008, bx1_, yc + .17, z0 - .05, "seat_frame")

        def cushion(x, y, z):
            if z > 0:
                z += .022 * (abs(x) / a) ** 4 - .02 * (1 - (x / a) ** 2) * (1 - (y / .25) ** 2)
            return x, y, z
        superellipsoid(st, (xc, yc, z0), a - .01, .25, .06, .35, .25, "fabric_teal", cushion, 22, 12)

        def backrest(x, y, z):
            if y > 0:
                y += .032 * math.exp(-((z + .12) / .10) ** 2) + .03 * (abs(x) / a) ** 4
            return x, y, z
        superellipsoid(st, (xc, back_y, z0 + .38), a - .015, .055, .31, .30, .25, "fabric_teal", backrest, 22, 14,
                       rot_x=math.radians(-9))
        hz = z0 + .80
        hy = back_y - .07
        superellipsoid(st, (xc, hy, hz), .12, .05, .085, .55, .45, "fabric_teal", None, 18, 10)
        for dx in (-.06, .06):
            tube(st, [(xc + dx, hy, hz - .08), (xc + dx, back_y - .05, z0 + .66)], .008, "rim_silver", 6)
        box(st, xc + a - .10, yc - .27, z0 + .03, xc + a - .05, yc - .21, z0 + .07, "seal")     # belt buckle
    seat(.38, .45, .48, .18)                  # right front single
    seat(-.375, -.87, .62, -1.17, .70)        # rear pair, raised clear of the rear arch liners
    seat(.375, -.87, .62, -1.17, .70)
    superellipsoid(st, (.12, .45, .78), .03, .20, .025, .4, .4, "seat_frame", None, 12, 6)      # armrest, aisle side
    superellipsoid(st, (0, -.87, .83), .035, .22, .025, .4, .4, "seat_frame", None, 12, 6)      # rear centre armrest
    parts["INTERIOR_SEATS"] = make("INTERIOR_SEATS", st, coll, root, recalc=True, sharp=0)

    bk = Mesh()                                                               # bag basket on brackets by the partition
    bx0, bx1, by0, by1, bz0, bz1 = -.74, -.36, .68, .945, .64, .92
    box(bk, bx0, by0, bz0, bx1, by1, bz0 + .012, "basket")
    for x in (bx0, bx1):
        for y in (by0, by1):
            tube(bk, [(x, y, bz0), (x, y, bz1)], .008, "basket", 5)
    for z in (bz0 + .12, bz1):
        tube(bk, [(bx0, by0, z), (bx1, by0, z), (bx1, by1, z), (bx0, by1, z)], .007, "basket", 5, closed=True)
    for k in range(1, 8):
        x = bx0 + (bx1 - bx0) * k / 8
        tube(bk, [(x, by0, bz0), (x, by0, bz1)], .004, "basket", 4)
    for x in (bx0 + .04, bx1 - .04):
        tube(bk, [(x, by1, bz0), (x, .96, bz0 - .08), (x, .96, bz0 + .02)], .01, "seat_frame", 6)   # brackets
    parts["INTERIOR_BASKET"] = make("INTERIOR_BASKET", bk, coll, root, recalc=False, sharp=0)
    sc_ = Mesh()
    box(sc_, .10, .895, .86, .48, .93, .99, "screen")                       # destination panel, inboard of the glass
    box(sc_, .12, .891, .875, .46, .896, .975, "screen_glow")
    parts["INTERIOR_SCREEN"] = make("INTERIOR_SCREEN", sc_, coll, root, recalc=True, sharp=0)
    gr = Mesh()
    gx, gy = -.72, APER_Y[0] - .06
    tube(gr, [(gx + .05, gy, .45), (gx, gy, .48), (gx, gy, 1.28), (gx + .05, gy, 1.32)], .016, "rim_silver", 8)
    parts["INTERIOR_GRAB_RAIL"] = make("INTERIOR_GRAB_RAIL", gr, coll, root, recalc=False, sharp=0)
    return root, parts


# ---------------------------------------------------------------- states and checks
def set_state(parts, door_open=False, cover_open=False, label=None, s_door=None):
    d = parts["DOOR_L"]
    if d.get("closed_loc") is None:
        d["closed_loc"] = list(d.location)
    base = d["closed_loc"]
    s = (DOOR_OUT + DOOR_BACK) if door_open else 0.0
    if s_door is not None:
        s = s_door
    out, back = min(s, DOOR_OUT), max(0.0, s - DOOR_OUT)
    d.location = (base[0] - out, base[1] - back, base[2])
    parts["CHARGE_COVER"].rotation_euler = (0, 0, math.radians(100) if cover_open else 0)
    if label:
        p = parts["STATUS_PANEL"]
        p.material_slots[0].link = "OBJECT"
        p.material_slots[0].material = MATS["status_" + label]
    bpy.context.view_layer.update()


def bvh(o):
    dg = bpy.context.evaluated_depsgraph_get()
    oe = o.evaluated_get(dg)
    me = oe.to_mesh()
    vs = [o.matrix_world @ v.co for v in me.vertices]
    tri = [tuple(p.vertices) for p in me.polygons]
    oe.to_mesh_clear()
    return BVHTree.FromPolygons(vs, tri), vs, tri


def door_sweep(parts):
    names = ("BODY_SHELL", "WHEEL_RL", "WHEEL_FL", "BODY_TRIM", "BODY_GLASS", "WINDOW_FRAMES", "BODY_DETAILS")
    trees = {n: bvh(parts[n]) for n in names}
    steps = [i * .02 for i in range(5)] + [DOOR_OUT + i * .06 for i in range(1, 17)]
    worst = {n: 9.0 for n in names}
    hits = []
    for s in steps:
        set_state(parts, s_door=s)
        dt, dvs, _ = bvh(parts["DOOR_L"])
        for n, (t, ovs, otri) in trees.items():
            ov = dt.overlap(t)
            if ov and s > 0:
                c = sum((ovs[i] for i in otri[ov[0][1]]), Vector()) / len(otri[ov[0][1]])
                hits.append((round(s, 3), n, len(ov), [round(v, 3) for v in c]))
            if s >= DOOR_OUT:
                worst[n] = min(worst[n], min(t.find_nearest(v)[3] for v in dvs[::3]))
    set_state(parts)
    return {"overlaps_after_start": hits, "min_clearance_during_slide_m": {n: round(v, 3) for n, v in worst.items()}}


def door_clear_width(parts):
    set_state(parts, door_open=True)
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    best = None
    for z in (.40, .60, .80, 1.0, 1.2, 1.35):
        for x in (-side_x(.6) + .02, -side_x(.6) + .12):
            o = Vector((x, (APER_Y[0] + APER_Y[1]) / 2, z))
            r1 = sc.ray_cast(dg, o, Vector((0, 1, 0)), distance=3)
            r2 = sc.ray_cast(dg, o, Vector((0, -1, 0)), distance=3)
            w = (r1[1].y if r1[0] else o.y + 3) - (r2[1].y if r2[0] else o.y - 3)
            if best is None or w < best[0]:
                best = (w, z, round(x, 3), r1[4].name if r1[0] else "-", r2[4].name if r2[0] else "-")
    set_state(parts)
    return {"clear_width_m": round(best[0], 3), "at_z": best[1], "at_x": best[2], "front_edge": best[3], "rear_edge": best[4]}


def seat_fit(parts):
    """Seats against the shell, interior trim, arch liners, basket and the closed door: overlapping triangle pairs."""
    st = bvh(parts["INTERIOR_SEATS"])[0]
    res = {}
    for n in ("BODY_SHELL", "INTERIOR_TRIM", "BODY_TRIM", "INTERIOR_BASKET", "DOOR_L", "INTERIOR_SCREEN"):
        res[n] = len(st.overlap(bvh(parts[n])[0]))
    return res


def bounds(objs):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in objs:
        if o.type != "MESH":
            continue
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    return lo, hi


# ---------------------------------------------------------------- staging
def camera(coll, name, loc, tgt, lens=50, ortho=None):
    cd = bpy.data.cameras.new(name)
    cd.lens, cd.clip_start = lens, .05
    if ortho:
        cd.type, cd.ortho_scale = "ORTHO", ortho
    c = bpy.data.objects.new(name, cd)
    c.location = loc
    c.rotation_euler = (Vector(tgt) - c.location).to_track_quat("-Z", "Y").to_euler()
    coll.objects.link(c)
    return c


def lighting(sc, sun_dir=(-.35, .45, -.82), strength=1.7, world=.45):
    sd = bpy.data.lights.new("SUN", "SUN")
    sd.energy, sd.color, sd.angle = strength, (1, .96, .9), math.radians(2)
    s = bpy.data.objects.new("SUN", sd)
    s.rotation_euler = Vector(sun_dir).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(s)
    w = bpy.data.worlds.new("Habune_World")
    sc.world = w
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    sky = nt.nodes.new("ShaderNodeTexGradient")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, math.radians(-90), 0)
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], sky.inputs["Vector"])
    nt.links.new(sky.outputs["Fac"], ramp.inputs["Fac"])
    ramp.color_ramp.elements[0].color = (.75, .82, .92, 1)
    ramp.color_ramp.elements[1].color = (.30, .50, .86, 1)
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = world
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 64
    for attr, val in (("use_raytracing", True), ("use_shadows", True)):
        if hasattr(sc.eevee, attr):
            setattr(sc.eevee, attr, val)
    if hasattr(sc.eevee, "shadow_pool_size"):
        sc.eevee.shadow_pool_size = "1024"
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "Medium High Contrast"
    sc.view_settings.exposure = 0
    return s, w


def zebra_world(sc):
    """Long horizontal light bars in the environment for the reflection-continuity check."""
    w = bpy.data.worlds.new("Zebra")
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation, mul.inputs[1].default_value = "MULTIPLY", 40.0
    sn = nt.nodes.new("ShaderNodeMath")
    sn.operation = "SINE"
    gt = nt.nodes.new("ShaderNodeMath")
    gt.operation, gt.inputs[1].default_value = "GREATER_THAN", .35
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], mul.inputs[0])
    nt.links.new(mul.outputs[0], sn.inputs[0])
    nt.links.new(sn.outputs[0], gt.inputs[0])
    nt.links.new(gt.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.2
    return w


def render(cam, path, rx=1600, ry=1200):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = rx, ry, 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def studio(coll):
    m = Mesh()
    box(m, -30, -30, -.05, 30, 30, 0, "ground")
    g = make("PREVIEW_GROUND", m, coll, recalc=False, sharp=0)
    m = Mesh()
    box(m, -3.2, -2.6, 0, -1.0, 2.6, .15, "platform")             # simple boarding platform (door-open view only)
    p = make("PREVIEW_PLATFORM", m, coll, recalc=False, sharp=0)
    p.hide_render = True
    return g, p


def compare_v1(cams, car_objs):
    """Side view of v1 in the same camera and light: import q03c-habune.glb, clay it, render, remove."""
    if not os.path.exists(V1_GLB):
        return
    for o in car_objs:
        o.hide_render = True
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=V1_GLB)
    new = [o for o in bpy.data.objects if o not in before]
    clay, cglass, cdark = mat("pearl"), mat("glass"), mat("rubber")
    for o in new:
        if o.type != "MESH":
            continue
        for s in o.material_slots:
            nm = s.material.name if s.material else ""
            b = next((n for n in s.material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if s.material else None
            a = b.inputs["Alpha"].default_value if b else 1
            s.link = "OBJECT"
            s.material = cglass if a < 1 else (cdark if any(k in nm for k in ("rubber", "seam", "trim_dark")) else clay)
    render(cams["side"], os.path.join(PREV, "habune-v1-massing-side-compare.png"), 1800, 1000)
    for o in new:
        bpy.data.objects.remove(o)
    for o in car_objs:
        o.hide_render = False


def station_preview(root, parts, car_coll):
    with bpy.data.libraries.load(STATION, link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c in ("Q03C_Asset", "Q03C_Background")]
        dst.objects = [o for o in src.objects if o in ("CAM_MAIN",)]
    sc = bpy.context.scene
    for c in dst.collections:
        sc.collection.children.link(c)
    for o in dst.objects:
        sc.collection.objects.link(o)
    for vh in [o for c in dst.collections for o in c.all_objects if o.name.split(".")[0] == "VEHICLES"]:
        for o in list(vh.children_recursive):       # the station's own Habune instances and roadside charger
            bpy.data.objects.remove(o)
    for o in [o for o in bpy.data.objects if o.name.startswith(("CAR_PICKUP", "CAR_CHARGING", "FURN_CHARGE_CABLE_IN_USE"))]:
        bpy.data.objects.remove(o)
    for n in ("FURN_CHARGERS", "FURN_CHARGER_SCREENS", "FURN_CABLES"):      # older station builds
        if n in bpy.data.objects:
            bpy.data.objects[n].hide_render = bpy.data.objects[n].hide_viewport = True
    root2, parts2 = place_in_station(root, parts, car_coll)
    cams = {"main": bpy.data.objects.get("CAM_MAIN"),
            "platform": camera(car_coll, "CAM_PLATFORM", (-1.2, -0.6, 1.62), (2.4, -3.0, .9), 24),
            "charging": camera(car_coll, "CAM_CHARGE", (6.6, 0.4, 1.5), (3.6, 3.2, .8), 30)}
    return root2, parts2, cams


def place_in_station(root, parts, car_coll, parent=None):
    """Station layout shared with build_canopy_station.py: `root` becomes the pickup car (door open, 予約 07) beside the
    platform, a copy of every part becomes the charging car (cover open, 充電中) with a roadside charger and cable to
    its right-rear port. Needs MATS["status_yoyaku07"] / ["status_charging"] (label_mat). Returns (root2, parts2)."""
    road_z, curb_x = -0.15, 1.5
    root.parent = parent
    root.location = (curb_x + .15 + W / 2, -3.0, road_z)
    set_state(parts, door_open=True, label="yoyaku07")
    root2 = bpy.data.objects.new("Q03C_HABUNE_V2_charging", None)
    car_coll.objects.link(root2)
    root2.parent = parent
    root2.location = (3.0, 4.0, road_z)
    parts2 = {}
    for n, o in parts.items():
        c = o.copy()
        c.parent = root2
        car_coll.objects.link(c)
        c.name = n + "_charging"
        parts2[n] = c
    parts2["DOOR_L"]["closed_loc"] = list(parts["DOOR_L"]["closed_loc"])
    set_state(parts2, cover_open=True, label="charging")
    bpy.context.view_layer.update()
    pm = Mesh()
    px, py = 4.18, 1.55
    box(pm, px - .45, py - .45, road_z, px + .28, py + .35, road_z + .15, "platform")
    box(pm, px - .14, py - .11, road_z + .15, px + .14, py + .11, road_z + 1.3, "post_white")
    box(pm, px - .145, py + .02, road_z + .85, px + .145, py + .112, road_z + 1.2, "screen")
    box(pm, px - .12, py + .10, road_z + .90, px + .12, py + .115, road_z + 1.15, "screen_glow")
    box(pm, px - .145, py + .02, road_z + .30, px + .145, py + .112, road_z + .34, "socket_glow")
    port = root2.matrix_world @ Vector((side_x(PORT[1]) + .03, PORT[0], PORT[1]))
    a = Vector((px - .05, py + .11, road_z + .95))
    pts = [a.lerp(port, t) + Vector((0, 0, -.55 * math.sin(math.pi * t))) for t in [i / 14 for i in range(15)]]
    pts[-1] = port
    tube(pm, pts, .02, "cable", 8)
    tube(pm, [port, port + Vector((-.06, 0, 0))], .032, "trim_dark", 12)
    make("PREVIEW_ROADSIDE_CHARGER", pm, car_coll, parent=parent, recalc=False, sharp=0)
    return root2, parts2


# ---------------------------------------------------------------- main
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(PREV, exist_ok=True)
    imgs = render_labels()
    sc = bpy.context.scene
    car = bpy.data.collections.new("Q03C_Habune_v2")
    stage = bpy.data.collections.new("Habune_v2_Preview")
    sc.collection.children.link(car)
    sc.collection.children.link(stage)
    root, parts = build_car(car)
    for key in ("no07", "yoyaku07", "charging"):
        label_mat(key, imgs[key])
    pn = parts["STATUS_PANEL"].data
    pn.materials.clear()
    pn.materials.append(MATS["status_no07"])
    uv = pn.uv_layers.new(name="UVMap")
    py0, py1, pz0, pz1 = APER_Y[1] + .04, APER_Y[1] + .36, .655, .79
    for poly in pn.polygons:
        for li in poly.loop_indices:
            co = pn.vertices[pn.loops[li].vertex_index].co + parts["STATUS_PANEL"].location
            uv.data[li].uv = ((py1 - co.y) / (py1 - py0), (co.z - pz0) / (pz1 - pz0))
    bpy.context.view_layer.update()
    set_state(parts)
    lo, hi = bounds(parts.values())
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts.values())
    report = {"version": 2, "massing": MASSING, "triangles": tris, "bounds_min": [round(v, 4) for v in lo],
              "bounds_max": [round(v, 4) for v in hi], "size_m": [round(v, 4) for v in hi - lo]}
    report["wheel_lowest_z_m"] = round(min((parts[n].matrix_world @ v.co).z for n in ("WHEEL_FL", "WHEEL_FR", "WHEEL_RL", "WHEEL_RR")
                                            for v in parts[n].data.vertices), 5)
    report["door_sweep"] = door_sweep(parts)
    report["door_clear_width"] = door_clear_width(parts)
    report["seat_fit_overlaps"] = seat_fit(parts)
    report["arch"] = {"opening_radius_m": ARCH_R, "tyre_radius_m": WHEEL_R, "radial_gap_m": round(ARCH_R - WHEEL_R, 3),
                      "tyre_face_inside_lip_m": round((B_MAX - .012 - .011) - .091 - TRACK / 2, 3)}
    if "--debug" in ARGS:
        for nm, o in parts.items():
            if o.type != "MESH":
                continue
            hit = [o.matrix_world @ v.co for v in o.data.vertices]
            hit = [v for v in hit if v.y > .80 and .90 < v.z < 1.12 and abs(v.x) > .70]
            if hit:
                print("@@DBG", nm, len(hit), [round(min(v.y for v in hit), 3), round(max(v.y for v in hit), 3)],
                      [round(max(abs(v.x) for v in hit), 3)], [round(min(v.z for v in hit), 3), round(max(v.z for v in hit), 3)])
    print("@@HABUNE2@@", json.dumps(report, ensure_ascii=False))
    ground, plat = studio(stage)
    sun, world = lighting(sc)
    cams = {
        "fl": camera(stage, "CAM_FRONT_LEFT", (-4.1, 4.9, 1.55), (0, .1, .72), 50),
        "side": camera(stage, "CAM_SIDE_LEFT", (-9, 0, .84), (0, 0, .84), 50, ortho=4.3),
        "rr": camera(stage, "CAM_REAR_RIGHT", (4.3, -4.8, 1.55), (0, -.1, .72), 50),
        "open": camera(stage, "CAM_DOOR_OPEN", (-1.62, .32, 1.52), (.20, -.10, .70), 16),
        "port": camera(stage, "CAM_CHARGE_PORT", (2.0, -2.0, 1.15), (.85, -1.15, .76), 50),
        "nose": camera(stage, "CAM_NOSE", (-1.9, 3.4, .95), (-.2, 1.4, .62), 40),
        "top": camera(stage, "CAM_TOP", (0, 0, 8), (0, .0001, 0), 50, ortho=4.0),
    }
    car_objs = list(car.all_objects)
    if MASSING:
        render(cams["side"], os.path.join(PREV, "habune-v2-massing-side-compare.png"), 1800, 1000)
        compare_v1(cams, car_objs)
        render(cams["fl"], os.path.join(PREV, "habune-v2-massing-front-left.png"))
        render(cams["rr"], os.path.join(PREV, "habune-v2-massing-rear-right.png"))
        render(cams["top"], os.path.join(PREV, "habune-v2-massing-top.png"), 900, 1000)
        render(cams["nose"], os.path.join(PREV, "habune-v2-massing-nose.png"), 1400, 1050)
        return
    render(cams["fl"], os.path.join(PREV, "habune-v2-closed-main.png"), 2000, 1500)
    render(cams["side"], os.path.join(PREV, "habune-v2-side.png"), 1800, 1000)
    render(cams["rr"], os.path.join(PREV, "habune-v2-rear-right.png"))
    # lamps switched off: housings must still read
    em = [(MATS[k], next(n for n in MATS[k].node_tree.nodes if n.type == "BSDF_PRINCIPLED")) for k in ("lamp_front", "lamp_tail")]
    saved = [b.inputs["Emission Strength"].default_value for _m, b in em]
    for _m, b in em:
        b.inputs["Emission Strength"].default_value = 0
    render(cams["nose"], os.path.join(PREV, "habune-v2-lamps-off.png"), 1400, 1050)
    for (_m, b), s in zip(em, saved):
        b.inputs["Emission Strength"].default_value = s
    # reflection bars over a chrome override of the painted shell
    chrome = bpy.data.materials.new("zebra_chrome")
    cb = next(n for n in chrome.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    cb.inputs["Base Color"].default_value, cb.inputs["Metallic"].default_value, cb.inputs["Roughness"].default_value = (1, 1, 1, 1), 1, .03
    painted = [parts["BODY_SHELL"], parts["DOOR_L"], parts["ROOF"]]
    keep = {}
    for o in painted:
        keep[o.name] = [(s.link, s.material) for s in o.material_slots]
        for s in o.material_slots:
            if s.material and any(k in s.material.name for k in ("pearl", "door_green")):
                s.link = "OBJECT"
                s.material = chrome
    sc.world = zebra_world(sc)
    ground.hide_render = True
    sun.hide_render = True
    render(cams["fl"], os.path.join(PREV, "habune-v2-zebra-front-left.png"), 1600, 1200)
    render(cams["side"], os.path.join(PREV, "habune-v2-zebra-side.png"), 1800, 1000)
    sc.world, ground.hide_render, sun.hide_render = world, False, False
    for o in painted:
        for s, (lk, _m) in zip(o.material_slots, keep[o.name]):
            if s.link == "OBJECT" and lk == "DATA":
                s.material = None
                s.link = "DATA"
    bpy.data.materials.remove(chrome)
    plat.hide_render = False
    set_state(parts, door_open=True, label="yoyaku07")
    render(cams["open"], os.path.join(PREV, "habune-v2-door-open.png"), 2000, 1500)
    set_state(parts, cover_open=True, label="charging")
    render(cams["port"], os.path.join(PREV, "habune-v2-charge-port.png"), 1400, 1050)
    set_state(parts)
    parts["STATUS_PANEL"].material_slots[0].link = "DATA"
    plat.hide_render = True
    with open(os.path.join(HERE, "report-v2.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    bpy.context.preferences.filepaths.save_version = 0
    sc.camera = cams["fl"]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + ".blend"), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o.name in car.all_objects)
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + ".glb"), export_format="GLB", use_selection=True,
                              export_yup=True, export_apply=True, export_normals=True, export_materials="EXPORT",
                              export_animations=False, export_cameras=False, export_lights=False, export_extras=True,
                              export_vertex_color="ACTIVE")
    if NO_STATION or not os.path.exists(STATION):
        return
    bpy.data.objects.remove(sun)
    for o in list(stage.objects):
        bpy.data.objects.remove(o)
    root2, parts2, scams = station_preview(root, parts, car)
    lighting(sc, (-.45, -.38, -.81), 1.6, .42)
    if scams["main"]:
        render(scams["main"], os.path.join(PREV, "habune-v2-station-main.png"), 2000, 1500)
    figs = bpy.data.objects.get("BG_FIGURES")
    if figs:
        figs.hide_render = True
    render(scams["platform"], os.path.join(PREV, "habune-v2-station-platform.png"), 1800, 1200)
    if figs:
        figs.hide_render = False
    render(scams["charging"], os.path.join(PREV, "habune-v2-station-charging.png"), 1600, 1100)
    report["station_preview"] = {"pickup_origin": [round(v, 3) for v in root.location],
                                 "charging_origin": [round(v, 3) for v in root2.location],
                                 "sill_above_platform_m": round(FLOOR_Z + root.location.z, 3),
                                 "body_to_platform_edge_m": round(root.location.x - B_MAX - 1.5, 3),
                                 "open_door_to_platform_edge_m": round(root.location.x - side_x(.6) - DOOR_OUT - 1.5, 3)}
    with open(os.path.join(HERE, "report-v2.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    sc.camera = scams["main"] or scams["platform"]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + "-station-preview.blend"), compress=True)


if __name__ == "__main__":
    main()
