"""Q03-C shared car 「葉舟（はぶね）」 (design: Q03-C_Habune_Design.md; station: Q03-C_Design.md; PDF p.2 right, C).

Run (Blender 5.2):
  blender -b --factory-startup --python-exit-code 1 -P build_habune.py [-- --massing] [--no-station]
Writes beside this file:
  q03c-habune.blend / q03c-habune.glb   the standalone car, default state: door closed, charge cover closed, wheels on z 0
  q03c-habune-station-preview.blend     the same meshes instanced twice in the Q03-C canopy station (needs that model)
  report.json                           build-time measurements (size, door sweep, clearances)
  previews/*.png                        massing three views (--massing) or the finished views
  textures/*.png                        status-panel labels (rendered by this script, packed into the blend / GLB)

Blender coordinates, 1 unit = 1 m. Origin = midpoint of the two axles projected to the ground. +Y front, -X the car's
left (sliding door), +X right (charge port), +Z up. The GLB is exported Y-up, so the car's front is three.js -Z
(car-family-2127 faces +Z; rotate 180 deg about Y when mixing the two).

Parts (separate objects under the empty Q03C_HABUNE): BODY_SHELL, BODY_GLASS, BODY_TRIM (seam, bumpers, rub strips,
door rails, tailgate seams, belt line), ROOF, ROOF_TRIM, LAMPS, DOOR_L, WHEEL_FL/FR/RL/RR (origin at the hub),
CHARGE_SOCKET, CHARGE_COVER (origin at its hinge), STATUS_PANEL, INTERIOR_* (seats, trim, basket, screen, grab rail).
Door motion (custom props on DOOR_L, exported as glTF extras): out 0.08 m along -X, then back 0.96 m along -Y.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MASSING = "--massing" in ARGS
NO_STATION = "--no-station" in ARGS or MASSING
NAME = "q03c-habune"
PREV = os.path.join(HERE, "previews")
TEX = os.path.join(HERE, "textures")
STATION = os.path.join(MODELS, "q03c-canopy-car-station", "q03c-canopy-car-station.blend")
FONT = r"C:\Windows\Fonts\YuGothM.ttc"

# ---------------------------------------------------------------- key dimensions (design §3)
L, W, H = 3.60, 1.70, 1.68
AXLE_Y = 1.15
WHEEL_R, WHEEL_Z, TRACK, TYRE_W = .28, .28, 1.42, .18
FLOOR_Z = .32
BELT_Z, GLASS_TOP, ROOF_BOT = .95, 1.47, 1.52
DOOR_Y = (-0.160, 0.760)          # door panel along Y (closed)
GAP = .006                        # door-to-aperture gap
APER_Y = (DOOR_Y[0] - GAP, DOOR_Y[1] + GAP)
DOOR_OUT, DOOR_BACK = .08, .96
DOOR_T = .035
PORT = (-1.15, .80)               # charge port centre (y, z) on the right side
ARCH_R = .335
SKIRT_Z = .40                     # outer skin hangs over the tyre above this height

# body half-width / nose / tail by height (z, b, yf, yr)
BODY = [(.22, .78, 1.62, -1.735), (.25, .815, 1.70, -1.772), (.29, .832, 1.76, -1.786), (.35, .836, 1.785, -1.79),
        (.45, .836, 1.795, -1.79), (.60, .836, 1.785, -1.79), (.75, .836, 1.71, -1.79), (.85, .833, 1.60, -1.79),
        (.92, .828, 1.48, -1.782), (BELT_Z, .824, 1.41, -1.775)]
SIDE_F, SIDE_R = 1.20, -1.40      # body sides are straight between these; caps beyond
BODY_YS = [-1.40, -1.30, -1.15, -1.0, -.85, -.70, -.5, -.3, APER_Y[0], 0, .2, .4, .6, APER_Y[1], .95, 1.10, 1.20]
G_YS = [-1.25, -1.12, -.95, -.75, -.5, -.3, APER_Y[0], 0, .2, .4, .6, APER_Y[1], .85]
G_ZS = [BELT_Z, 1.03, 1.11, 1.19, 1.27, 1.35, 1.42, GLASS_TOP]


def interp(table, z, col):
    for a, b in zip(table, table[1:]):
        if a[0] <= z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return a[col] + (b[col] - a[col]) * t
    return table[0][col] if z < table[0][0] else table[-1][col]


def body_b(z):
    return interp(BODY, z, 1)


def glass_t(z):
    return (z - BELT_Z) / (GLASS_TOP - BELT_Z)


def glass_hw(z):
    return .822 - .142 * glass_t(z) ** 1.3


ROOF_YC, ROOF_A = -.22, 1.50       # leaf lid spans y -1.72 .. 1.28 (pointed tips)


def roof_hw(y):
    u = (y - ROOF_YC) / ROOF_A
    return .83 * max(0.0, 1 - u * u) ** .35


def sgnpow(v, p):
    return math.copysign(abs(v) ** p, v)


def outline(ys, hw, yf, yr, nf, nr, ncap=14, y_fs=None, y_rs=None):
    """CCW plan outline: right side rear->front at fixed ys (x = hw), round front cap to yf, left side front->rear,
    rear cap to yr. Fixed side ys keep door and arch edges on vertical mesh columns."""
    y_fs, y_rs = ys[-1] if y_fs is None else y_fs, ys[0] if y_rs is None else y_rs
    pts = [(hw, y) for y in ys]
    for i in range(1, ncap):
        f = math.pi * i / ncap
        pts.append((hw * sgnpow(math.cos(f), 2 / nf), y_fs + (yf - y_fs) * abs(math.sin(f)) ** (2 / nf)))
    pts += [(-hw, y) for y in reversed(ys)]
    for i in range(1, ncap):
        f = math.pi + math.pi * i / ncap
        pts.append((hw * sgnpow(math.cos(f), 2 / nr), y_rs - (y_rs - yr) * abs(math.sin(f)) ** (2 / nr)))
    return pts


def body_outline(z, inset=0.0):
    b = body_b(z) - inset
    return outline(BODY_YS, b, interp(BODY, z, 2) - inset, interp(BODY, z, 3) + inset, 2.4, 4.5)


def glass_outline(z):
    t = glass_t(z)
    pts = outline(G_YS, glass_hw(z), 1.36 - .40 * t ** 1.15, -1.755 + .13 * t, 2.2, 3.0)
    out = []
    for x, y in pts:
        lim = roof_hw(y) - .04 + (1 - t) * .6           # keep the glass under the roof lid near the top
        out.append((max(-lim, min(lim, x)), y))
    return out


def normals2d(pts):
    n = len(pts)
    out = []
    for i in range(n):
        a, b = pts[i - 1], pts[(i + 1) % n]
        tx, ty = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(tx, ty) or 1
        out.append((ty / ln, -tx / ln))
    return out


# ---------------------------------------------------------------- materials
MATS = {}
SPEC = {   # rgba, metallic, roughness, emission, strength, coat
    "pearl": ((.93, .93, .90, 1), 0, .38, None, 0, .6),
    "door_green": ((.58, .82, .48, 1), 0, .36, None, 0, .5),
    "trim_dark": ((.13, .14, .15, 1), 0, .6, None, 0, 0),
    "seam": ((.04, .045, .05, 1), 0, .5, None, 0, 0),
    "rubber": ((.035, .035, .04, 1), 0, .85, None, 0, 0),
    "rim_silver": ((.78, .80, .82, 1), .9, .3, None, 0, 0),
    "glass": ((.18, .23, .26, .42), 0, .04, None, 0, 0),
    "lamp_front": ((1, .98, .93, 1), 0, .3, (1, .97, .9, 1), 3.5, 0),
    "lamp_tail": ((.9, .08, .06, 1), 0, .3, (1, .08, .05, 1), 2.5, 0),
    "fabric_teal": ((.08, .30, .33, 1), 0, .9, None, 0, 0),
    "seat_frame": ((.30, .32, .34, 1), .3, .5, None, 0, 0),
    "interior": ((.86, .86, .83, 1), 0, .6, None, 0, 0),
    "floor": ((.24, .25, .26, 1), 0, .8, None, 0, 0),
    "screen": ((.03, .04, .05, 1), 0, .2, None, 0, 0),
    "screen_glow": ((.70, .95, 1, 1), 0, .3, (.6, .95, 1, 1), 2.5, 0),
    "socket_glow": ((.35, 1, .55, 1), 0, .3, (.3, 1, .5, 1), 3, 0),
    "basket": ((.70, .72, .74, 1), .8, .35, None, 0, 0),
    # preview only
    "ground": ((.62, .62, .60, 1), 0, .9, None, 0, 0),
    "platform": ((.80, .79, .76, 1), 0, .8, None, 0, 0),
    "post_white": ((.93, .94, .94, 1), 0, .3, None, 0, 0),
    "cable": ((.05, .05, .055, 1), 0, .7, None, 0, 0),
}
CLAY = ((.80, .80, .78, 1), 0, .8, None, 0, 0)


def mat(name):
    if name in MATS:
        return MATS[name]
    rgba, metal, rough, emit, es, coat = SPEC[name]
    if MASSING:
        rgba, metal, rough, emit, es, coat = ((.30, .33, .35, .45), 0, .1, None, 0, 0) if name == "glass" else (
            ((.25, .26, .27, 1), 0, .8, None, 0, 0) if name in ("rubber", "seam") else CLAY)
    m = bpy.data.materials.new("habune_" + name)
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
    m = bpy.data.materials.new("habune_status_" + key)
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

    def add(self, verts, faces, m, smooth=False):
        if m not in self.mats:
            self.mats.append(m)
        k = self.mats.index(m)
        b = len(self.v)
        self.v += [tuple(p) for p in verts]
        for f in faces:
            self.f.append(tuple(b + i for i in f))
            self.mi.append(k)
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


def loft(m, slices, mt, caps=(True, True), skip=None, smooth=True):
    """slices: [(z, [(x, y), ...]), ...] all the same length, CCW from above. skip(k, j) omits the side face between
    slice k..k+1 and column j..j+1."""
    n = len(slices[0][1])
    v = [(x, y, z) for z, pts in slices for x, y in pts]
    f = []
    for k in range(len(slices) - 1):
        for j in range(n):
            if skip and skip(k, j):
                continue
            j2 = (j + 1) % n
            f.append((k * n + j, k * n + j2, (k + 1) * n + j2, (k + 1) * n + j))
    if caps[0]:
        f.append(tuple(range(n))[::-1])
    if caps[1]:
        f.append(tuple((len(slices) - 1) * n + j for j in range(n)))
    m.add(v, f, mt, smooth)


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


def xprism(m, pts_yz, x0, x1, mt, smooth=False):
    """Polygon in the YZ plane extruded along X."""
    n = len(pts_yz)
    v = [(x0, y, z) for y, z in pts_yz] + [(x1, y, z) for y, z in pts_yz]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    m.add(v, f, mt, smooth)


def revolve_x(m, prof, cx, cy, cz, mt, n=32, smooth=True):
    """Revolve [(r, x), ...] about the X axis through (cx, cy, cz); closed ring of sections."""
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


def sheet(m, prof, y0, y1, t, mt, inward=1, smooth=True, ny=2):
    """Panel following a side profile [(x, z), ...] (outer surface) swept from y0 to y1, t thick (inner face moved
    toward +X when inward=1, i.e. into a left-side body)."""
    ys = [y0 + (y1 - y0) * i / (ny - 1) for i in range(ny)]
    k = len(prof)
    v = []
    for y in ys:
        v += [(x, y, z) for x, z in prof]
        v += [(x + inward * t, y, z) for x, z in prof]
    f = []
    per = 2 * k
    for i in range(ny - 1):
        a, b = i * per, (i + 1) * per
        for j in range(k - 1):
            f.append((a + j, a + j + 1, b + j + 1, b + j))                     # outer
            f.append((a + k + j, b + k + j, b + k + j + 1, a + k + j + 1))     # inner
        f.append((a, b, b + k, a + k))                                         # bottom edge
        f.append((a + k - 1, a + 2 * k - 1, b + 2 * k - 1, b + k - 1))         # top edge
    last = (ny - 1) * per
    f.append(tuple([j for j in range(k)] + [k + j for j in reversed(range(k))]))
    f.append(tuple([last + k + j for j in range(k)] + [last + j for j in reversed(range(k))]))
    m.add(v, f, mt, smooth)


def boolean(target, cutter, op="DIFFERENCE"):
    mod = target.modifiers.new("b", "BOOLEAN")
    mod.operation, mod.object, mod.solver = op, cutter, "EXACT"
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(target.evaluated_get(dg))
    old = target.data
    target.modifiers.remove(mod)
    target.data = me
    bpy.data.meshes.remove(old)


# ---------------------------------------------------------------- labels (rendered into PNGs, packed)
def render_labels():
    os.makedirs(TEX, exist_ok=True)
    sc = bpy.context.scene
    world = bpy.data.worlds.new("lbl")
    sc.world = world
    next(n for n in world.node_tree.nodes if n.type == "BACKGROUND").inputs["Color"].default_value = (.012, .02, .028, 1)
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 16
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"
    sc.render.resolution_x, sc.render.resolution_y = 160, 1024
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
    for key, text, size in (("no07", "0\n7", 1.05), ("yoyaku07", "予\n約\n \n0\n7", .9), ("charging", "充\n電\n中", .9)):
        cu = bpy.data.curves.new("lbl", "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y = text, size, "CENTER", "CENTER"
        if font:
            cu.font = font
        cu.materials.append(em)
        o = bpy.data.objects.new("lbl", cu)
        sc.collection.objects.link(o)
        path = os.path.join(TEX, f"status_{key}.png")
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
def build_car(coll, imgs):
    root = bpy.data.objects.new("Q03C_HABUNE", None)
    root.empty_display_size = .6
    coll.objects.link(root)
    root["model"] = "Q03-C shared car Habune (葉舟) / 車号 07"
    root["front"] = "+Y Blender (three.js -Z)"
    parts = {}

    # body solid: z-slice loft, then cavity, door aperture, wheel wells / skirt arches and charge recess
    zs = [r[0] for r in BODY]
    body = Mesh()
    loft(body, [(z, body_outline(z)) for z in zs], "pearl")
    shell = make("BODY_SHELL", body, coll, root, recalc=True, sharp=40)
    cut_m = Mesh()
    czs = [FLOOR_Z, .45, .60, .75, .85, BELT_Z, 1.10]
    loft(cut_m, [(z, body_outline(min(z, BELT_Z), .065)) for z in czs], "pearl")
    cutters = [make("CUT_cavity", cut_m, coll)]
    m = Mesh()
    box(m, -1.0, APER_Y[0], FLOOR_Z, -.70, APER_Y[1], 1.2, "pearl")
    cutters.append(make("CUT_door", m, coll))
    for sx in (-1, 1):
        for ay in (AXLE_Y, -AXLE_Y):
            m = Mesh()
            circ = [(ay + ARCH_R * math.cos(2 * math.pi * i / 40), WHEEL_Z + ARCH_R * math.sin(2 * math.pi * i / 40)) for i in range(40)]
            x0, x1 = sorted((sx * .50, sx * .815))
            xprism(m, circ, x0, x1, "pearl")
            cutters.append(make("CUT_well", m, coll))
            m = Mesh()
            d = [(y, min(z, SKIRT_Z)) for y, z in circ]
            x0, x1 = sorted((sx * .80, sx * 1.0))
            xprism(m, d, x0, x1, "pearl")
            cutters.append(make("CUT_skirt", m, coll))
    m = Mesh()
    box(m, .80, PORT[0] - .095, PORT[1] - .08, 1.0, PORT[0] + .095, PORT[1] + .08, "pearl")
    cutters.append(make("CUT_port", m, coll))
    for c in cutters:
        boolean(shell, c)
    for c in cutters:
        bpy.data.objects.remove(c)
    for p in shell.data.polygons:
        p.use_smooth = True
    try:
        shell.data.set_sharp_from_angle(angle=math.radians(40))
    except (AttributeError, TypeError):
        pass
    parts["BODY_SHELL"] = shell

    # greenhouse glass (no glass in the door column on the left side; the door carries its own window)
    gsl = [(z, glass_outline(z)) for z in G_ZS]
    pts0 = gsl[0][1]
    door_cols = {j for j in range(len(pts0)) if pts0[j][0] < 0 and pts0[(j + 1) % len(pts0)][0] < 0
                 and APER_Y[0] - 1e-6 <= min(pts0[j][1], pts0[(j + 1) % len(pts0)][1])
                 and max(pts0[j][1], pts0[(j + 1) % len(pts0)][1]) <= APER_Y[1] + 1e-6}
    g = Mesh()
    loft(g, gsl, "glass", caps=(False, False), skip=lambda k, j: j in door_cols)
    parts["BODY_GLASS"] = make("BODY_GLASS", g, coll, root, recalc=False, sharp=0)

    trim = Mesh()
    # dark seam ring between the window band and the roof lid
    top = glass_outline(GLASS_TOP)
    ins = [(x * .985, y * .99) for x, y in top]
    loft(trim, [(GLASS_TOP, top), (ROOF_BOT + .005, ins)], "seam", caps=(False, True))
    # belt line: silver-free dark bead round the window base, broken at the door
    belt = [(x * 1.004, y) for x, y in glass_outline(BELT_Z)]
    i0 = next(j for j, (x, y) in enumerate(belt) if x < 0 and abs(y - APER_Y[0]) < 1e-6)
    i1 = next(j for j, (x, y) in enumerate(belt) if x < 0 and abs(y - APER_Y[1]) < 1e-6)
    seq = belt[i0:] + belt[:i1 + 1]
    seq[0], seq[-1] = (seq[0][0], seq[0][1] - .025), (seq[-1][0], seq[-1][1] + .14)   # keep clear of the door edges
    tube(trim, [(x, y, BELT_Z + .006) for x, y in seq], .012, "trim_dark", 6)
    # bumpers and rub strips (replaceable dark grey)
    def band(z0, z1, keep, out=.01, inn=.01):
        zm = (z0 + z1) / 2
        pts = body_outline(zm)
        nrm = normals2d(pts)
        idx = [i for i in range(len(pts)) if keep(*pts[i])]
        runs, cur = [], []
        for i in idx:
            if cur and i != cur[-1] + 1:
                runs.append(cur)
                cur = []
            cur.append(i)
        if cur:
            runs.append(cur)
        if len(runs) > 1 and runs[0][0] == 0 and runs[-1][-1] == len(pts) - 1:
            runs[0] = runs.pop() + runs[0]
        for run in runs:
            v, f = [], []
            for i in run:
                (x, y), (nx, ny) = pts[i], nrm[i]
                for z in (z0, z1):
                    v.append((x + nx * out, y + ny * out, z))
                    v.append((x - nx * inn, y - ny * inn, z))
            for k in range(len(run) - 1):
                a, b = 4 * k, 4 * (k + 1)
                f += [(a, b, b + 2, a + 2), (a + 2, b + 2, b + 3, a + 3), (a + 1, a + 3, b + 3, b + 1), (a, a + 1, b + 1, b)]
            e = 4 * (len(run) - 1)
            f += [(0, 2, 3, 1), (e, e + 1, e + 3, e + 2)]
            trim.add(v, f, "trim_dark", True)
    band(.28, .40, lambda x, y: y > AXLE_Y + ARCH_R + .03)                       # front bumper (clear of the arch)
    band(.28, .37, lambda x, y: y < -AXLE_Y - ARCH_R - .03)                      # rear bumper
    band(.25, .31, lambda x, y: abs(y) < AXLE_Y - ARCH_R - .02 and abs(x) > .5)    # rockers, under the door sill
    # door rails: lower track on the sill and the centre rail behind the door (outer guide)
    b70 = body_b(.70)
    box(trim, -body_b(.31) - .010, -1.14, .298, -body_b(.31) + .004, APER_Y[1], .316, "seam")   # lower track under the door edge
    box(trim, -b70 - .010, -1.16, .685, -b70 + .004, APER_Y[0] - .02, .705, "seam")
    # tailgate seams on the flat rear face and a handle recess
    for x in (-.56, .56):
        zz = [.36 + k * .06 for k in range(10)]
        pl = [(x, interp(BODY, z, 3) - .002, z) for z in zz]
        tube(trim, pl, .006, "seam", 4)
    for z in (.36, .90):
        yr = interp(BODY, z, 3) - .002
        tube(trim, [(-.56, yr, z), (.56, yr, z)], .006, "seam", 4)
    box(trim, -.12, interp(BODY, .55, 3) - .012, .53, .12, interp(BODY, .55, 3) + .005, .57, "seam")
    parts["BODY_TRIM"] = make("BODY_TRIM", trim, coll, root, recalc=False, sharp=0)

    # roof lid: leaf outline, crowned top, silver edge frame, midrib and veins
    N = 72
    rim = []
    for i in range(N):
        f = 2 * math.pi * i / N
        y = ROOF_YC + ROOF_A * math.cos(f)
        rim.append((math.copysign(roof_hw(y), math.sin(f)) if abs(math.sin(f)) > 1e-9 else 0.0, y))
    roof = Mesh()
    rings = 7
    v = [(0, ROOF_YC, ROOF_BOT), (0, ROOF_YC, ROOF_BOT + .06 + .087)]
    for k in range(1, rings + 1):
        rho = k / rings
        for x, y in rim:
            v.append((x * rho, ROOF_YC + (y - ROOF_YC) * rho, ROOF_BOT))
        for x, y in rim:
            v.append((x * rho, ROOF_YC + (y - ROOF_YC) * rho, ROOF_BOT + .06 + .087 * (1 - rho * rho)))
    f = []
    for s in (0, 1):
        c = s
        base = lambda k: 2 + (k - 1) * 2 * N + s * N  # noqa: E731
        for j in range(N):
            j2 = (j + 1) % N
            f.append((c, base(1) + j2, base(1) + j) if s == 0 else (c, base(1) + j, base(1) + j2))
        for k in range(1, rings):
            a, b = base(k), base(k + 1)
            for j in range(N):
                j2 = (j + 1) % N
                f.append((a + j, b + j, b + j2, a + j2) if s == 0 else (a + j, a + j2, b + j2, b + j))
    lb, lt = 2 + (rings - 1) * 2 * N, 2 + (rings - 1) * 2 * N + N
    for j in range(N):
        j2 = (j + 1) % N
        f.append((lb + j, lb + j2, lt + j2, lt + j))
    roof.add(v, f, "pearl", True)
    parts["ROOF"] = make("ROOF", roof, coll, root, recalc=True, sharp=50)
    rt = Mesh()
    tube(rt, [(x * 1.0, y, ROOF_BOT + .035) for x, y in rim], .02, "rim_silver", 8, caps=False, closed=True)
    ztop = lambda rho: ROOF_BOT + .06 + .087 * (1 - rho * rho) + .002  # noqa: E731
    tube(rt, [(0, ROOF_YC + ROOF_A * .9 * (i / 10 * 2 - 1), ztop(abs(i / 10 * 2 - 1) * .9)) for i in range(11)], .009, "rim_silver", 6)
    for s in (-1, 1):
        for y0 in (.45, -.22, -.89):
            pts = []
            for i in range(6):
                u = i / 5
                y = y0 + .38 * u
                x = s * roof_hw(y) * .78 * u
                rx = abs(x) / max(roof_hw(ROOF_YC), 1e-6)
                ry = abs(y - ROOF_YC) / ROOF_A
                pts.append((x, y, ztop(min(1, math.hypot(rx, ry)))))
            tube(rt, pts, .006, "rim_silver", 5)
    parts["ROOF_TRIM"] = make("ROOF_TRIM", rt, coll, root, recalc=False, sharp=0)

    # lamps: two narrow front strips from above the front arches curving in toward the nose; short upright tails
    lp = Mesh()
    for s in (-1, 1):
        pts = []
        for i in range(16):         # from the top of the front arch round the nose cap, stopping short of the centre
            u = i / 15
            z = .63 + .07 * u ** 1.5
            b, yf = body_b(z), interp(BODY, z, 2)
            if u < .12:
                x, y = b, AXLE_Y + (SIDE_F - AXLE_Y) * u / .12
                nx, ny = 1, 0
            else:
                ph = (u - .12) / .88 * math.acos(min(1, (.24 / b) ** (2.4 / 2))) if b > .24 else 0
                c, sn = math.cos(ph), math.sin(ph)
                x, y = b * c ** (2 / 2.4), SIDE_F + (yf - SIDE_F) * sn ** (2 / 2.4)
                ph2 = ph + 1e-3
                x2, y2 = b * math.cos(ph2) ** (2 / 2.4), SIDE_F + (yf - SIDE_F) * math.sin(ph2) ** (2 / 2.4)
                tx, ty = x2 - x, y2 - y
                ln = math.hypot(tx, ty) or 1
                nx, ny = ty / ln, -tx / ln
            pts.append((s * (x - nx * .008), y - ny * .008, z))
        tube(lp, pts, .02, "lamp_front", 8)
        tail = []
        for z in [.56 + .05 * k for k in range(8)]:
            ol = body_outline(z)
            nrm = normals2d(ol)
            (x, y), (nx, ny) = min(((p, n) for p, n in zip(ol, nrm) if p[1] < -1.5), key=lambda c: abs(c[0][0] - s * .68))
            tail.append((x - nx * .012, y - ny * .012, z))
        tube(lp, tail, .026, "lamp_tail", 8)
    parts["LAMPS"] = make("LAMPS", lp, coll, root, recalc=False, sharp=0)

    # sliding door: green lower panel on the body profile, green frame and glass window on the greenhouse profile
    dz_lo = [FLOOR_Z + .005, .40, .50, .60, .70, .80, .90, BELT_Z]
    dz_up = [BELT_Z, 1.03, 1.11, 1.19, 1.27, 1.35, 1.42, GLASS_TOP - .005]
    lo_prof = [(-body_b(z), z) for z in dz_lo]
    up_prof = [(-glass_hw(z), z) for z in dz_up]
    door = Mesh()
    y0, y1 = DOOR_Y
    sheet(door, lo_prof, y0, y1, DOOR_T, "door_green", ny=6)
    sheet(door, up_prof, y0, y0 + .05, DOOR_T, "door_green")
    sheet(door, up_prof, y1 - .05, y1, DOOR_T, "door_green")
    sheet(door, [p for p in up_prof if p[1] >= 1.42], y0, y1, DOOR_T, "door_green", ny=4)
    sheet(door, [p for p in up_prof if p[1] <= 1.03], y0, y1, DOOR_T, "door_green", ny=4)
    gp = [(x + .012, z) for x, z in up_prof if 1.03 <= z <= 1.42]
    sheet(door, gp, y0 + .05, y1 - .05, .006, "glass", ny=4)
    box(door, -body_b(.80) - .004, y0 + .03, .76, -body_b(.80) + .01, y0 + .17, .80, "seam")   # pull recess
    dc = Vector((-body_b(.7), (y0 + y1) / 2, .9))
    d = make("DOOR_L", door, coll, root, origin=tuple(dc), recalc=True, sharp=40)
    d["open_out_m"], d["open_back_m"] = DOOR_OUT, DOOR_BACK
    d["open_motion"] = "translate -X by open_out_m, then -Y by open_back_m"
    parts["DOOR_L"] = d

    # status panel post ahead of the door (texture shows the state), on the body and window profiles
    zs_p = [.66, .75, .85, BELT_Z, 1.03, 1.11, 1.19, 1.27, 1.30]
    prof = [(-(body_b(z) if z <= BELT_Z else glass_hw(z)) - .004, z) for z in zs_p]
    py0, py1 = APER_Y[1] + .02, APER_Y[1] + .12
    pm = Mesh()
    sheet(pm, prof, py0, py1, .012, "screen", inward=1, ny=2)
    panel = make("STATUS_PANEL", pm, coll, root, recalc=True, sharp=30)
    me = panel.data
    me.materials.clear()
    me.materials.append(label_mat("no07", imgs["no07"]))
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co + panel.location - root.location
            uv.data[li].uv = ((py1 - co.y) / (py1 - py0), (co.z - .66) / (1.30 - .66))
    parts["STATUS_PANEL"] = panel

    # wheels: tyre profile revolved, misty-silver dished rim on the outer face, one mesh per side
    tyre = [(.20, -.088), (.25, -.092), (.272, -.08), (.28, -.055), (.28, .055), (.272, .08), (.25, .092), (.20, .088)]
    for side in (-1, 1):
        wm = Mesh()
        revolve_x(wm, tyre, 0, 0, 0, "rubber", 36)
        o = side * .086
        revolve_x(wm, [(.0, o + side * .01), (.06, o + side * .012), (.17, o + side * .004), (.198, o), (.20, o - side * .01)],
                  0, 0, 0, "rim_silver", 36)
        revolve_x(wm, [(.20, -side * .086), (.20, side * .086)], 0, 0, 0, "rim_silver", 36, smooth=True)
        for k in range(5):
            a = 2 * math.pi * k / 5
            c, s_ = math.cos(a), math.sin(a)
            p0, p1 = Vector((o + side * .012, .05 * c, .05 * s_)), Vector((o + side * .006, .17 * c, .17 * s_))
            tube(wm, [p0, p1], .012, "trim_dark", 5)
        name_mesh = "wheel_L" if side < 0 else "wheel_R"
        wmesh = make(name_mesh + "_proto", wm, coll, None, recalc=False, sharp=40)
        wdata = wmesh.data
        wdata.name = name_mesh
        bpy.data.objects.remove(wmesh)
        for ay, tag in ((AXLE_Y, "F"), (-AXLE_Y, "R")):
            nm = f"WHEEL_{tag}{'L' if side < 0 else 'R'}"
            wo = bpy.data.objects.new(nm, wdata)
            wo.location = (side * TRACK / 2, ay, WHEEL_Z)
            wo.parent = root
            coll.objects.link(wo)
            parts[nm] = wo

    # charge socket (in the recess) and its cover, hinged on the front edge
    sk = Mesh()
    rx = .82
    box(sk, rx - .004, PORT[0] - .093, PORT[1] - .078, rx + .002, PORT[0] + .093, PORT[1] + .078, "seam")
    for r0, r1, mt in ((.045, .03, "socket_glow"), (.028, .0, "trim_dark")):
        v = []
        for i in range(24):
            a = 2 * math.pi * i / 24
            v += [(rx + .004, PORT[0] + r0 * math.cos(a), PORT[1] + r0 * math.sin(a)),
                  (rx + .004, PORT[0] + r1 * math.cos(a), PORT[1] + r1 * math.sin(a))]
        sk.add(v, [(2 * i, 2 * ((i + 1) % 24), 2 * ((i + 1) % 24) + 1, 2 * i + 1) for i in range(24)], mt)
    tube(sk, [(rx, PORT[0], PORT[1]), (rx + .02, PORT[0], PORT[1])], .028, "trim_dark", 16)
    parts["CHARGE_SOCKET"] = make("CHARGE_SOCKET", sk, coll, root, recalc=False, sharp=0)
    cv = Mesh()
    b80 = body_b(PORT[1])
    box(cv, b80 - .006, PORT[0] - .088, PORT[1] - .073, b80, PORT[0] + .088, PORT[1] + .073, "pearl")
    hinge = (b80 - .003, PORT[0] + .088, PORT[1])
    c = make("CHARGE_COVER", cv, coll, root, origin=hinge, recalc=True, sharp=30)
    c["open_rotate_z_deg"] = 100
    parts["CHARGE_COVER"] = c

    # interior
    tr = Mesh()
    box(tr, -.77, -1.40, FLOOR_Z, .77, 1.05, FLOOR_Z + .006, "floor")                 # floor mat
    box(tr, -.77, 1.05, FLOOR_Z, .77, 1.32, .93, "interior")                         # front partition / dash
    box(tr, -.77, 1.00, .86, .77, 1.05, .93, "interior")
    for sx in (-1, 1):
        for ay in (AXLE_Y, -AXLE_Y):
            x0, x1 = sorted((sx * .49, sx * .775))
            box(tr, x0, ay - .36, FLOOR_Z, x1, ay + .36, .645, "trim_dark")             # wheel tubs (also arch liners)
    box(tr, -.77, -1.72, FLOOR_Z, .77, -1.26, .62, "interior")                      # luggage floor behind the bench
    parts["INTERIOR_TRIM"] = make("INTERIOR_TRIM", tr, coll, root, recalc=True, sharp=0)
    st = Mesh()

    def seat(xc, yc, w, back_y, z0=.66, cushion=.10):
        hw_ = w / 2
        box(st, xc - hw_ + .02, yc - .24, FLOOR_Z, xc + hw_ - .02, yc + .2, z0 - .01, "seat_frame")
        box(st, xc - hw_ + .015, yc - .245, z0 - .004, xc + hw_ - .015, yc + .245, z0 + cushion, "fabric_teal")  # removable cushion
        box(st, xc - hw_, back_y - .05, z0, xc + hw_, back_y + .05, z0 + .62, "fabric_teal")
        box(st, xc - hw_ * .55, back_y - .04, z0 + .66, xc + hw_ * .55, back_y + .04, z0 + .82, "fabric_teal")   # headrest
        box(st, xc - .02, back_y - .03, z0 + .62, xc + .02, back_y + .03, z0 + .66, "seat_frame")
        box(st, xc + hw_ - .09, yc - .26, z0 + .095, xc + hw_ - .05, yc - .2, z0 + .125, "trim_dark")          # belt buckle
    seat(.38, .52, .46, .27)                                                         # right front single
    seat(-.37, -.86, .62, -1.17)                                                      # rear pair
    seat(.37, -.86, .62, -1.17)
    for x in (.13,):
        box(st, x - .03, .30, .78, x + .03, .74, .82, "seat_frame")                    # armrest (aisle side)
    box(st, -.03, -1.10, .78, .03, -.62, .82, "seat_frame")
    parts["INTERIOR_SEATS"] = make("INTERIOR_SEATS", st, coll, root, recalc=True, sharp=0)
    bk = Mesh()                                                                       # fixed bag basket by the partition
    bx0, bx1, by0, by1, bz0, bz1 = -.74, -.36, .80, 1.035, .65, .93
    box(bk, bx0, by0, bz0, bx1, by1, bz0 + .012, "basket")
    for x in (bx0, bx1):
        for y in (by0, by1):
            tube(bk, [(x, y, bz0), (x, y, bz1)], .008, "basket", 5)
    for z in (bz0 + .12, bz1):
        tube(bk, [(bx0, by0, z), (bx1, by0, z), (bx1, by1, z), (bx0, by1, z)], .007, "basket", 5, closed=True)
    for k in range(1, 7):
        x = bx0 + (bx1 - bx0) * k / 7
        tube(bk, [(x, by0, bz0), (x, by0, bz1)], .004, "basket", 4)
    parts["INTERIOR_BASKET"] = make("INTERIOR_BASKET", bk, coll, root, recalc=False, sharp=0)
    sc_ = Mesh()                                                                      # destination panel by the front seat
    box(sc_, .12, .995, .93, .62, 1.05, 1.10, "screen")
    box(sc_, .15, .990, .95, .59, .996, 1.08, "screen_glow")
    parts["INTERIOR_SCREEN"] = make("INTERIOR_SCREEN", sc_, coll, root, recalc=True, sharp=0)
    gr = Mesh()                                                                       # grab rail inside the rear door jamb
    gx, gy = -.70, APER_Y[0] - .07
    tube(gr, [(gx + .05, gy, .45), (gx, gy, .48), (gx, gy, 1.28), (gx + .05, gy, 1.32)], .016, "rim_silver", 8)
    parts["INTERIOR_GRAB_RAIL"] = make("INTERIOR_GRAB_RAIL", gr, coll, root, recalc=False, sharp=0)
    return root, parts


# ---------------------------------------------------------------- states and checks
def set_state(parts, door_open=False, cover_open=False, label=None, s_door=None):
    d = parts["DOOR_L"]
    base = d.get("closed_loc")
    if base is None:
        d["closed_loc"] = list(d.location)
        base = d["closed_loc"]
    s = (DOOR_OUT + DOOR_BACK) if door_open else 0.0
    if s_door is not None:
        s = s_door
    out = min(s, DOOR_OUT)
    back = max(0.0, s - DOOR_OUT)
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
    """Door at 0..0.08 out then 0..0.96 back: overlaps with body / wheels and smallest clearances."""
    rows = []
    others = {n: parts[n] for n in ("BODY_SHELL", "WHEEL_RL", "WHEEL_FL", "BODY_TRIM", "BODY_GLASS")}
    trees = {n: bvh(o) for n, o in others.items()}
    steps = [i * .02 for i in range(5)] + [DOOR_OUT + i * .06 for i in range(1, 17)]
    worst = {n: 9.0 for n in others}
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
                dmin = min((t.find_nearest(v)[3] for v in dvs[::3]), default=9)
                worst[n] = min(worst[n], dmin)
        rows.append(round(s, 3))
    set_state(parts)
    return {"steps_m": rows, "overlaps_after_start": hits,
            "min_clearance_during_slide_m": {n: round(v, 3) for n, v in worst.items()}}


def door_clear_width(parts):
    """Door open: free distance along Y at the door plane (x just inside the skin) between the jambs."""
    set_state(parts, door_open=True)
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    best = None
    for z in (.40, .60, .80, 1.0, 1.2, 1.4):
        for x in (-body_b(.6) + .02, -body_b(.6) + .12):
            o = Vector((x, (APER_Y[0] + APER_Y[1]) / 2, z))
            r1 = sc.ray_cast(dg, o, Vector((0, 1, 0)), distance=3)
            r2 = sc.ray_cast(dg, o, Vector((0, -1, 0)), distance=3)
            w = ((r1[1].y if r1[0] else o.y + 3) - (r2[1].y if r2[0] else o.y - 3))
            if best is None or w < best[0]:
                best = (w, z, round(x, 3), r1[4].name if r1[0] else "-", r2[4].name if r2[0] else "-")
    set_state(parts)
    return {"clear_width_m": round(best[0], 3), "at_z": best[1], "at_x": best[2], "front_edge": best[3], "rear_edge": best[4]}


def bounds(objs):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        if o.type != "MESH":
            continue
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    return lo, hi


# ---------------------------------------------------------------- staging / renders
def look(cam, target):
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()


def camera(coll, name, loc, tgt, lens=50, ortho=None):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.clip_start = .05
    if ortho:
        cd.type, cd.ortho_scale = "ORTHO", ortho
    c = bpy.data.objects.new(name, cd)
    c.location = loc
    look(c, tgt)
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
    return s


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
    box(m, -3.2, -2.6, 0, -1.0, 2.6, .15, "platform")                              # simple boarding platform (left)
    g = make("PREVIEW_GROUND", m, coll, recalc=False, sharp=0)
    return g


# ---------------------------------------------------------------- station preview
def station_preview(root, parts, car_coll):
    with bpy.data.libraries.load(STATION, link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c in ("Q03C_Asset", "Q03C_Background")]
        dst.objects = [o for o in src.objects if o in ("CAM_MAIN",)]
        dst.worlds = [w for w in src.worlds if w == "Q03C_World"]
    sc = bpy.context.scene
    for c in dst.collections:
        sc.collection.children.link(c)
    for o in dst.objects:
        sc.collection.objects.link(o)
    sc.world = dst.worlds[0] if dst.worlds else sc.world
    gone = [o for o in bpy.data.objects if o.name.startswith(("CAR_PICKUP", "CAR_CHARGING", "FURN_CHARGE_CABLE_IN_USE"))]
    for o in gone:
        bpy.data.objects.remove(o)
    for n in ("FURN_CHARGERS", "FURN_CHARGER_SCREENS", "FURN_CABLES", "PREVIEW_GROUND"):
        if n in bpy.data.objects:
            bpy.data.objects[n].hide_render = bpy.data.objects[n].hide_viewport = True
    # car 1: pickup under the canopy, shifted toward the platform; car 2: same meshes, charging bay
    road_z, curb_x = -0.15, 1.5
    root.location = (curb_x + .15 + W / 2, -3.0, road_z)
    set_state(parts, door_open=True, label="yoyaku07")
    root2 = bpy.data.objects.new("Q03C_HABUNE_charging", None)
    car_coll.objects.link(root2)
    root2.location = (3.0, 4.0, road_z)
    parts2 = {}
    for n, o in parts.items():
        c = o.copy()                           # shares the mesh data (instance)
        c.parent = root2
        car_coll.objects.link(c)
        c.name = n + "_charging"
        parts2[n] = c
    parts2["DOOR_L"]["closed_loc"] = list(parts["DOOR_L"]["closed_loc"])
    set_state(parts2, door_open=False, cover_open=True, label="charging")
    bpy.context.view_layer.update()
    # road-side charging pedestal behind the bay's right-rear corner, short cable to the right-rear port
    pm = Mesh()
    px, py = 4.18, 1.55
    box(pm, px - .45, py - .45, road_z, px + .28, py + .35, road_z + .15, "platform")   # protected island
    box(pm, px - .14, py - .11, road_z + .15, px + .14, py + .11, road_z + 1.3, "post_white")
    box(pm, px - .145, py + .02, road_z + .85, px + .145, py + .112, road_z + 1.2, "screen")
    box(pm, px - .12, py + .10, road_z + .90, px + .12, py + .115, road_z + 1.15, "screen_glow")
    box(pm, px - .145, py + .02, road_z + .30, px + .145, py + .112, road_z + .34, "socket_glow")
    port = root2.matrix_world @ Vector((body_b(PORT[1]) + .02, PORT[0], PORT[1]))
    a = Vector((px - .05, py + .11, road_z + .95))
    pts = [a.lerp(port, t) + Vector((0, 0, -.55 * math.sin(math.pi * t))) for t in [i / 14 for i in range(15)]]
    pts[-1] = port
    tube(pm, pts, .02, "cable", 8)
    tube(pm, [port, port + Vector((-.06, 0, 0))], .032, "trim_dark", 12)
    make("PREVIEW_ROADSIDE_CHARGER", pm, car_coll, recalc=False, sharp=0)
    cams = {"main": bpy.data.objects.get("CAM_MAIN")}
    cams["platform"] = camera(car_coll, "CAM_PLATFORM", (-1.2, -0.6, 1.62), (2.4, -3.0, .9), 24)
    cams["charging"] = camera(car_coll, "CAM_CHARGE", (6.6, 0.4, 1.5), (3.6, 3.2, .8), 30)
    return root2, parts2, cams


# ---------------------------------------------------------------- main
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(PREV, exist_ok=True)
    imgs = render_labels()
    sc = bpy.context.scene
    car = bpy.data.collections.new("Q03C_Habune")
    stage = bpy.data.collections.new("Habune_Preview")
    sc.collection.children.link(car)
    sc.collection.children.link(stage)
    root, parts = build_car(car, imgs)
    for key in ("yoyaku07", "charging"):
        label_mat(key, imgs[key])
    bpy.context.view_layer.update()
    set_state(parts)
    lo, hi = bounds(parts.values())
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts.values())
    report = {"massing": MASSING, "triangles": tris, "bounds_min": [round(v, 4) for v in lo],
              "bounds_max": [round(v, 4) for v in hi], "size_m": [round(v, 4) for v in hi - lo]}
    wl = min((parts[n].matrix_world @ v.co).z for n in ("WHEEL_FL", "WHEEL_FR", "WHEEL_RL", "WHEEL_RR") for v in parts[n].data.vertices)
    report["wheel_lowest_z_m"] = round(wl, 5)
    report["door_sweep"] = door_sweep(parts)
    report["door_clear_width"] = door_clear_width(parts)
    report["floor_z_m"] = FLOOR_Z
    studio(stage)
    sun = lighting(sc)
    cams = {
        "fl": camera(stage, "CAM_FRONT_LEFT", (-4.1, 4.9, 1.55), (0, .1, .72), 50),
        "side": camera(stage, "CAM_SIDE_LEFT", (-9, 0, .84), (0, 0, .84), 50, ortho=4.3),
        "rr": camera(stage, "CAM_REAR_RIGHT", (4.3, -4.8, 1.55), (0, -.1, .72), 50),
        "open": camera(stage, "CAM_DOOR_OPEN", (-1.32, .52, 1.48), (.25, .12, .72), 16),
        "port": camera(stage, "CAM_CHARGE_PORT", (2.0, -2.0, 1.15), (.85, -1.15, .78), 50),
    }
    plat = bpy.data.objects["PREVIEW_GROUND"]
    if MASSING:
        set_state(parts)
        render(cams["fl"], os.path.join(PREV, "habune-massing-front-left.png"))
        render(cams["side"], os.path.join(PREV, "habune-massing-side.png"), 1800, 1000)
        render(cams["rr"], os.path.join(PREV, "habune-massing-rear-right.png"))
        print("@@HABUNE@@", json.dumps(report, ensure_ascii=False))
        return
    set_state(parts)
    render(cams["fl"], os.path.join(PREV, "habune-closed-main.png"), 2000, 1500)
    render(cams["side"], os.path.join(PREV, "habune-side.png"), 1800, 1000)
    render(cams["rr"], os.path.join(PREV, "habune-rear-right.png"))
    set_state(parts, door_open=True, label="yoyaku07")
    render(cams["open"], os.path.join(PREV, "habune-door-open.png"), 2000, 1500)
    set_state(parts, cover_open=True, label="charging")
    render(cams["port"], os.path.join(PREV, "habune-charge-port.png"), 1400, 1050)
    set_state(parts)
    for key in ("no07",):
        parts["STATUS_PANEL"].material_slots[0].link = "DATA"
    with open(os.path.join(HERE, "report.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    print("@@HABUNE@@", json.dumps(report, ensure_ascii=False))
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
        print("@@HABUNE@@ station preview skipped")
        return
    bpy.data.objects.remove(sun)
    for o in list(stage.objects):
        if o.type == "CAMERA" or o.name == "PREVIEW_GROUND":
            bpy.data.objects.remove(o)
    root2, parts2, scams = station_preview(root, parts, car)
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "Medium High Contrast"
    if "SUN" not in bpy.data.objects:
        lighting(sc, (-.45, -.38, -.81), 1.6, .42)
    if scams["main"]:
        render(scams["main"], os.path.join(PREV, "habune-station-main.png"), 2000, 1500)
    figs = bpy.data.objects.get("BG_FIGURES")
    if figs:
        figs.hide_render = True        # the station's figure was placed for the old car and blocks the door here
    render(scams["platform"], os.path.join(PREV, "habune-station-platform.png"), 1800, 1200)
    if figs:
        figs.hide_render = False
    render(scams["charging"], os.path.join(PREV, "habune-station-charging.png"), 1600, 1100)
    st = {"pickup_origin": list(root.location), "charging_origin": list(root2.location),
          "sill_above_platform_m": round(FLOOR_Z + root.location.z - 0.0, 3),
          "body_to_platform_edge_m": round(root.location.x - W / 2 - 1.5, 3),
          "open_door_to_platform_edge_m": round(root.location.x - body_b(.6) - DOOR_OUT - 1.5, 3)}
    report["station_preview"] = st
    with open(os.path.join(HERE, "report.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    print("@@STATION@@", json.dumps(st))
    sc.camera = scams["main"] or scams["platform"]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + "-station-preview.blend"), compress=True)


if __name__ == "__main__":
    main()
