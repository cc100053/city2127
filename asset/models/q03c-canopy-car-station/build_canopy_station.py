"""Q03-C canopy street-corner car-share station (design: Q03-C_Design.md; reference: Q03_Parking_v2.pdf p.2 right, C).

Run (Blender 5.2):
  blender -b --factory-startup --python-exit-code 1 -P build_canopy_station.py [-- --massing] [--no-export] [--no-render]
Writes beside this file: q03c-canopy-car-station.blend (asset + background + review staging), q03c-canopy-car-station.glb
(asset collection only), report.json (layout measurements) and previews/*.png. --massing renders a clay massing pass
(previews/q03c-massing-main.png) and skips the blend/GLB.

Blender coordinates, 1 unit = 1 m, Z up. Origin = finished floor at the centre of the tree column. +X toward the road,
-X toward the housing, +Y along the street toward the charging bay. Sidewalk / platform top z 0, bays and road z -0.15.

Collections
  Q03C_Asset       exported: root empty Q03C_CanopyCarStation > GROUND, CANOPY, FURNITURE, PARK, VEHICLES.
                   Canopy parts are separate objects (trunk, access cover, branches, joints, ribs, gutters, each leaf
                   panel, leaf frames, drain, eave light). Vehicles are independent empties (movable).
  Q03C_Background  never exported: housing blocks, sea and far shore, street trees, figures (preview layer only).
  Q03C_Review      never exported: cameras, sun, route lines, door-swing envelopes, walkway gauge.
The two shared cars are the Q03-C car 葉舟 v2 (Habune), appended from ../q03c-habune/q03c-habune-v2.blend (build that
first with build_habune_v2.py) and placed by its place_in_station(): pickup car beside the platform with the door open
(予約 07), charging car (充電中) with a roadside charger and cable to its right-rear port, all under VEHICLES;
planting and the park bench come from the city kit (`modules.leaf_clump`, `leafy_tree`, kit prop `bench`).
"""
import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
sys.path[:0] = [MODELS, os.path.join(MODELS, "city-kit-2127")]
import geo_helpers as G  # noqa: E402
import modules as KM  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MASSING = "--massing" in ARGS
NO_EXPORT = "--no-export" in ARGS or MASSING
NO_RENDER = "--no-render" in ARGS
NAME = "q03c-canopy-car-station"
PREV = os.path.join(HERE, "previews")
HABUNE_DIR = os.path.join(MODELS, "q03c-habune")
HABUNE_BLEND = os.path.join(HABUNE_DIR, "q03c-habune-v2.blend")

ROAD_Z = -0.15
CURB_X = 1.5          # sidewalk / platform edge facing the bays
LANE_X = 4.5          # bay mouth: outer lane starts here
MOD = (-10.0, -11.0, 8.0, 11.0)   # module x0, y0, x1, y1 (18 x 22 m)
PICKUP = (1.5, -6.0, 4.5, 0.0)    # 6 x 3 m, centre (3, -3)
CHARGE = (1.5, 1.0, 4.5, 7.0)     # 6 x 3 m, centre (3, 4)
PLATFORM = (-2.2, -7.0, CURB_X, 0.6)
WALK = (-5.0, -3.0)               # main walkway band along Y (2 m clear target)
PARK = (-10.0, -11.0, -5.2, -3.5)  # pocket park on three old stalls (2.5 m each along Y)
PATH_A = (1.0, 3.0)               # lobby -> platform (y band)
PATH_B = (-3.3, -1.3)             # along the park -> walkway (y band)
GAP = (-4.6, -2.4)                # planter-strip opening opposite the boarding door

OBST = []   # footprints for the layout check: (name, kind, data) rect=(x0,y0,x1,y1), circle=(x,y,r)


# ---------------------------------------------------------------- materials
MATS = {}
SPEC = {
    # name: (rgba, metallic, roughness, emission rgba or None, emission strength)
    "silver": ((.80, .82, .84, 1), .85, .26, None, 0),
    "silver_dark": ((.46, .48, .50, 1), .8, .35, None, 0),
    "leaf_glass": ((.58, .84, .46, .52), 0, .12, None, 0),
    "eave_light": ((1, .93, .78, 1), 0, .4, (1, .88, .66, 1), .3),
    "pave_walk": ((.80, .79, .76, 1), 0, .8, None, 0),
    "pave_walk_b": ((.66, .65, .63, 1), 0, .8, None, 0),
    "pave_platform": ((.86, .86, .84, 1), 0, .7, None, 0),
    "pave_park": ((.62, .58, .52, 1), 0, .85, None, 0),
    "pave_park_b": ((.66, .60, .52, 1), 0, .85, None, 0),
    "curb": ((.56, .56, .57, 1), 0, .7, None, 0),
    "asphalt": ((.17, .18, .19, 1), 0, .9, None, 0),
    "bay_pickup": ((.30, .33, .35, 1), 0, .85, None, 0),
    "bay_charge": ((.36, .60, .44, 1), 0, .8, None, 0),
    "line_white": ((.93, .93, .91, 1), 0, .6, None, 0),
    "line_faded": ((.95, .94, .88, 1), 0, .9, None, 0),
    "tactile": ((.86, .68, .16, 1), 0, .6, None, 0),
    "concrete": ((.64, .63, .60, 1), 0, .8, None, 0),
    "soil": ((.27, .20, .14, 1), 0, .95, None, 0),
    "grass": ((.36, .54, .24, 1), 0, .9, None, 0),
    "hedge": ((.24, .42, .18, 1), 0, .85, None, 0),
    "wood": ((.56, .37, .21, 1), 0, .6, None, 0),
    "whale_blue": ((.25, .55, .82, 1), 0, .35, None, 0),
    "whale_white": ((.94, .95, .96, 1), 0, .35, None, 0),
    "spring": ((.20, .21, .22, 1), .7, .4, None, 0),
    "rubber": ((.05, .05, .055, 1), 0, .7, None, 0),
    "charger_white": ((.93, .94, .94, 1), 0, .3, None, 0),
    "screen_dark": ((.03, .04, .05, 1), 0, .2, None, 0),
    "screen_glow": ((.80, .95, 1, 1), 0, .3, (.75, .95, 1, 1), 4),
    "charge_glow": ((.35, 1, .55, 1), 0, .3, (.30, 1, .50, 1), 5),
    "grate": ((.12, .13, .14, 1), .6, .5, None, 0),
    "zone_mark": ((.62, .80, .72, 1), 0, .7, None, 0),
    # background / review (never exported)
    "bg_white": ((.92, .91, .88, 1), 0, .6, None, 0),
    "bg_wood": ((.62, .42, .26, 1), 0, .6, None, 0),
    "bg_glass": ((.42, .52, .58, 1), .2, .1, None, 0),
    "bg_rail": ((.78, .86, .88, .35), 0, .1, None, 0),
    "bg_green": ((.30, .48, .22, 1), 0, .9, None, 0),
    "bg_ground": ((.62, .62, .60, 1), 0, .9, None, 0),
    "bg_road": ((.20, .21, .22, 1), 0, .9, None, 0),
    "bg_sea": ((.20, .48, .62, 1), .2, .08, None, 0),
    "bg_far": ((.70, .76, .82, 1), 0, .8, None, 0),
    "fig_a": ((.85, .80, .72, 1), 0, .7, None, 0),
    "fig_b": ((.32, .40, .55, 1), 0, .7, None, 0),
    "fig_c": ((.72, .45, .38, 1), 0, .7, None, 0),
    "fig_skin": ((.80, .62, .48, 1), 0, .6, None, 0),
    "route_a": ((1, .45, .1, 1), 0, .5, (1, .45, .1, 1), 3),
    "route_b": ((.1, .55, 1, 1), 0, .5, (.1, .55, 1, 1), 3),
    "route_car": ((1, .1, .5, 1), 0, .5, (1, .1, .5, 1), 3),
    "route_door": ((1, .9, .1, .55), 0, .5, (1, .9, .1, 1), 2),
    "label": ((.05, .05, .05, 1), 0, .5, None, 0),
}
CLAY = ((.78, .78, .76, 1), 0, .8, None, 0)


def mat(name):
    if name in MATS:
        return MATS[name]
    rgba, metal, rough, emit, es = SPEC[name]
    if MASSING and not name.startswith(("route", "label")):
        rgba, metal, rough, emit, es = ((.74, .84, .72, .45), 0, .3, None, 0) if name == "leaf_glass" else CLAY
    m = bpy.data.materials.new("q03c_" + name)
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = rgba
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Alpha"].default_value = rgba[3]
    if emit:
        b.inputs["Emission Color"].default_value = emit
        b.inputs["Emission Strength"].default_value = es
    m.diffuse_color = rgba
    m.metallic, m.roughness = metal, rough
    if rgba[3] < 1:
        m.surface_render_method = "BLENDED"
        m.use_backface_culling = False
        if hasattr(m, "use_transparency_overlap"):
            m.use_transparency_overlap = True
        if hasattr(m, "use_transparent_shadow"):
            m.use_transparent_shadow = True
    else:
        m.use_backface_culling = False
    MATS[name] = m
    return m


# ---------------------------------------------------------------- mesh building
class Mesh:
    def __init__(self):
        self.v, self.f, self.mi, self.sm, self.mats = [], [], [], [], []

    def _m(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def add(self, verts, faces, m, smooth=False):
        b = len(self.v)
        k = self._m(m)
        self.v += [tuple(p) for p in verts]
        for f in faces:
            self.f.append(tuple(b + i for i in f))
            self.mi.append(k)
            self.sm.append(smooth)

    def tris(self):
        return sum(len(f) - 2 for f in self.f)


def box(m, x0, y0, z0, x1, y1, z1, mt):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    m.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)


def obox(m, c, size, yaw, mt):
    """Box centred c (x, y, z-centre) with size (sx, sy, sz) rotated yaw (rad) about Z."""
    cx, cy, cz = c
    sx, sy, sz = (s / 2 for s in size)
    co, si = math.cos(yaw), math.sin(yaw)
    v = []
    for z in (-sz, sz):
        for x, y in ((-sx, -sy), (sx, -sy), (sx, sy), (-sx, sy)):
            v.append((cx + x * co - y * si, cy + x * si + y * co, cz + z))
    m.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mt)


def prism(m, pts, z0, z1, mt, smooth=False):
    n = len(pts)
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    m.add(v, f, mt, smooth)


def rrect(x0, y0, x1, y1, r, seg=4):
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for j in range(seg + 1):
            a = math.radians(a0 + 90 * j / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def frames(pts):
    """Parallel-transport frames along a polyline."""
    P = [Vector(p) for p in pts]
    T = []
    for i in range(len(P)):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])
        T.append(d.normalized())
    ref = Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((1, 0, 0))
    N = [T[0].cross(ref).normalized()]
    for i in range(1, len(P)):
        n = N[-1] - T[i] * N[-1].dot(T[i])
        N.append(n.normalized() if n.length > 1e-6 else N[-1])
    return P, T, N


def tube(m, pts, radii, mt, n=10, caps=True, arc=None, smooth=True):
    """Tapered round tube along pts; radii scalar or per point. arc=(a0, a1) degrees gives an open channel section."""
    P, T, N = frames(pts)
    if not isinstance(radii, (list, tuple)):
        radii = [radii] * len(P)
    closed = arc is None
    angs = [2 * math.pi * j / n for j in range(n)] if closed else \
        [math.radians(arc[0] + (arc[1] - arc[0]) * j / (n - 1)) for j in range(n)]
    v, f = [], []
    for i, p in enumerate(P):
        b = T[i].cross(N[i])
        for a in angs:
            v.append(tuple(p + (N[i] * math.cos(a) + b * math.sin(a)) * radii[i]))
    cnt = n if closed else n - 1
    for i in range(len(P) - 1):
        for j in range(cnt):
            j2 = (j + 1) % n
            f.append((i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j))
    if caps and closed:
        f.append(tuple(range(n))[::-1])
        f.append(tuple((len(P) - 1) * n + j for j in range(n)))
    m.add(v, f, mt, smooth)


def bezier(p0, p1, p2, p3, k=10):
    out = []
    for i in range(k + 1):
        t = i / k
        a, b, c, d = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
        out.append(tuple(a * p0[j] + b * p1[j] + c * p2[j] + d * p3[j] for j in range(3)))
    return out


def cyl(m, c, r, z0, z1, mt, n=16, r1=None, smooth=True):
    r1 = r if r1 is None else r1
    v, f = [], []
    for z, rr in ((z0, r), (z1, r1)):
        for j in range(n):
            a = 2 * math.pi * j / n
            v.append((c[0] + rr * math.cos(a), c[1] + rr * math.sin(a), z))
    f = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    m.add(v, f, mt, smooth)


def sphere(m, c, r, mt, nu=12, nv=7, sc=(1, 1, 1)):
    v = [(c[0], c[1], c[2] - r * sc[2])]
    for i in range(1, nv):
        th = math.pi * i / nv - math.pi / 2
        for j in range(nu):
            a = 2 * math.pi * j / nu
            v.append((c[0] + r * sc[0] * math.cos(th) * math.cos(a), c[1] + r * sc[1] * math.cos(th) * math.sin(a), c[2] + r * sc[2] * math.sin(th)))
    v.append((c[0], c[1], c[2] + r * sc[2]))
    top = len(v) - 1
    f = [(0, 1 + (j + 1) % nu, 1 + j) for j in range(nu)]
    for i in range(nv - 2):
        b = 1 + i * nu
        f += [(b + j, b + (j + 1) % nu, b + nu + (j + 1) % nu, b + nu + j) for j in range(nu)]
    b = 1 + (nv - 2) * nu
    f += [(b + j, b + (j + 1) % nu, top) for j in range(nu)]
    m.add(v, f, mt, True)


def strip(m, a, b, w, z, mt):
    """Flat ground quad from a to b (xy), width w, at height z (paint lines, route lines)."""
    ax, ay = a
    bx, by = b
    d = Vector((bx - ax, by - ay, 0))
    if d.length < 1e-6:
        return
    n = Vector((-d.y, d.x, 0)).normalized() * (w / 2)
    m.add([(ax - n.x, ay - n.y, z), (bx - n.x, by - n.y, z), (bx + n.x, by + n.y, z), (ax + n.x, ay + n.y, z)], [(0, 1, 2, 3)], mt)


def make(name, m, coll, parent=None, recalc=True):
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
    me.update()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if parent:
        o.parent = parent
    return o


def empty(name, coll, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = .5
    o.location = loc
    coll.objects.link(o)
    if parent:
        o.parent = parent
    return o


# three.js <-> Blender for the city-kit modules
T3 = lambda x, y, z: (x, z, -y)  # noqa: E731


def kit_group(name, coll, parent, fn, seed=2127):
    """Run fn(ctx) with city-kit accumulators and make one object per used role (role materials, double-sided leaves)."""
    a = {r: G.Acc() for r in KM.ROLES}
    ctx = KM.Ctx(a, random.Random(seed))
    fn(ctx)
    out = []
    for role, acc in a.items():
        if not acc.f:
            continue
        key = "kit_" + role
        if key not in MATS:
            rgba, emit, es = KM.ROLES[role]
            if MASSING:
                rgba, emit = CLAY[0], None
            mm = G.material("q03c_" + key, rgba, rough=.6, emit=emit, emit_strength=es if emit else 1.0)
            mm.use_backface_culling = False
            MATS[key] = mm
        o = G.finish_mesh(f"{name}_{role}", acc, MATS[key])
        coll.objects.link(o)
        o.parent = parent
        out.append(o)
    return out


# ---------------------------------------------------------------- ground
def ground(coll, root):
    g = empty("GROUND", coll, root)
    base, pave, curb, road, paint, tact, park = Mesh(), Mesh(), Mesh(), Mesh(), Mesh(), Mesh(), Mesh()
    x0, y0, x1, y1 = MOD
    # structural slab under everything (sidewalk side to the bay edge, road side lower)
    box(base, x0, y0, -0.45, CURB_X, y1, -0.03, "concrete")
    box(base, CURB_X, y0, -0.45, x1, y1, ROAD_Z - .03, "concrete")
    # bulb-outs between / beyond the bays at sidewalk height
    for ya, yb in ((y0, PICKUP[1]), (PICKUP[3], CHARGE[1]), (CHARGE[3], y1)):
        box(base, CURB_X, ya, ROAD_Z - .03, LANE_X - .15, yb, -0.03, "concrete")
    # sidewalk finishes (top z 0), banded paving along Y on the walkway
    box(pave, WALK[0], y0, -.03, WALK[1], y1, 0, "pave_walk")
    for y in [y0 + .6 * k for k in range(1, int((y1 - y0) / .6))]:      # paver joints
        box(pave, WALK[0], y - .02, 0, WALK[1], y + .02, .002, "pave_walk_b")
    box(pave, WALK[1], y0, -.03, PLATFORM[0], y1, 0, "pave_walk_b")               # planter strip bed
    box(pave, PLATFORM[0], PLATFORM[1], -.03, PLATFORM[2], PLATFORM[3], 0, "pave_platform")
    box(pave, PLATFORM[0], y0, -.03, CURB_X, PLATFORM[1], 0, "pave_walk")
    box(pave, PLATFORM[0], PLATFORM[3], -.03, CURB_X, y1, 0, "pave_walk")
    for ya, yb in ((y0, PICKUP[1]), (PICKUP[3], CHARGE[1]), (CHARGE[3], y1)):
        box(pave, CURB_X, ya, -.03, LANE_X - .15, yb, 0, "pave_walk")
    # housing side: two entrance paths, front gardens, park
    box(pave, x0, PATH_A[0], -.03, WALK[0], PATH_A[1], 0, "pave_walk")
    box(pave, x0, PATH_B[0], -.03, WALK[0], PATH_B[1], 0, "pave_walk")
    box(pave, x0, PATH_B[1], -.03, WALK[0], PATH_A[0], -.0, "grass")
    box(pave, x0, PATH_A[1], -.03, WALK[0], y1, 0, "grass")
    box(pave, x0, PARK[3], -.03, WALK[0], PATH_B[0], 0, "pave_park_b")
    # park: old asphalt-coloured stall paving replaced by warm permeable pavers with grass joints
    px0, py0, px1, py1 = PARK
    box(park, px0, py0, -.03, WALK[0], py1, 0, "pave_park")
    box(park, px0, py0, 0, px0 + 1.6, py0 + 1.8, .004, "grass")          # small lawn in the first stall's back corner
    # faded old stall lines (three stalls across Y, 5 m deep along X), broken where the new paving cut them
    rng = random.Random(7)
    for yl in (py0 + .15, py0 + 2.5, py0 + 5.0, py1 - .05):
        xs = px0 + .3
        while xs < px1 - .2:
            seg = rng.uniform(.5, 1.4)
            xe = min(xs + seg, px1 - .3)
            strip(park, (xs, yl), (xe, yl), .12, .006, "line_faded")
            xs = xe + rng.uniform(.12, .45)
    for yl in (py0 + 2.5, py0 + 5.0):          # T marks at the old stall front
        strip(park, (px1 - .5, yl - .35), (px1 - .5, yl + .35), .12, .006, "line_faded")
    # curbs: granite edging along the bay / road side
    for ya, yb in ((PICKUP[1], PICKUP[3]), (CHARGE[1], CHARGE[3])):
        box(curb, CURB_X - .15, ya, ROAD_Z, CURB_X, yb, .005, "curb")
        box(curb, CURB_X - .15, ya - .15, ROAD_Z, LANE_X, ya, .005, "curb")
        box(curb, CURB_X - .15, yb, ROAD_Z, LANE_X, yb + .15, .005, "curb")
    for ya, yb in ((y0, PICKUP[1] - .15), (PICKUP[3] + .15, CHARGE[1] - .15), (CHARGE[3] + .15, y1)):
        box(curb, LANE_X - .15, ya, ROAD_Z, LANE_X, yb, .005, "curb")
    # road and bays
    box(road, LANE_X, y0, ROAD_Z - .03, x1, y1, ROAD_Z, "asphalt")
    box(road, PICKUP[0], PICKUP[1], ROAD_Z - .03, PICKUP[2], PICKUP[3], ROAD_Z, "bay_pickup")
    box(road, CHARGE[0], CHARGE[1], ROAD_Z - .03, CHARGE[2], CHARGE[3], ROAD_Z, "bay_charge")
    zl = ROAD_Z + .004
    for bx0, by0, bx1, by1 in (PICKUP, CHARGE):
        for yy in (by0 + .06, by1 - .06):
            strip(paint, (bx0, yy), (bx1, yy), .12, zl, "line_white")
        for k in range(int((by1 - by0) / 1.0)):
            strip(paint, (bx1 - .06, by0 + k + .15), (bx1 - .06, by0 + k + .65), .12, zl, "line_white")
    strip(paint, (CHARGE[0] + .9, CHARGE[1] + 2.2), (CHARGE[0] + 1.5, CHARGE[1] + 3.0), .2, zl + .001, "line_white")  # bolt mark
    strip(paint, (CHARGE[0] + 1.5, CHARGE[1] + 3.0), (CHARGE[0] + 1.1, CHARGE[1] + 3.0), .2, zl + .001, "line_white")
    strip(paint, (CHARGE[0] + 1.1, CHARGE[1] + 3.0), (CHARGE[0] + 1.7, CHARGE[1] + 3.8), .2, zl + .001, "line_white")
    for ya, yb in ((y0, PICKUP[1]), (PICKUP[3], CHARGE[1]), (CHARGE[3], y1)):
        strip(paint, (LANE_X + .12, ya), (LANE_X + .12, yb), .15, zl, "line_white")
    for k in range(int((y1 - y0) / 3)):
        strip(paint, (x1 - .08, y0 + 3 * k + .5), (x1 - .08, y0 + 3 * k + 2.0), .12, zl, "line_white")
    # tactile guide: along the platform edge and from the planter gap to the boarding door
    for k in range(int((PICKUP[3] - PICKUP[1]) / .3)):
        y = PICKUP[1] + .3 * k
        box(tact, CURB_X - .65, y + .01, 0, CURB_X - .35, y + .29, .006, "tactile")
    yc = (GAP[0] + GAP[1]) / 2
    for k in range(int((CURB_X - .65 - WALK[1]) / .3)):
        x = WALK[1] + .3 * k
        box(tact, x + .01, yc - .15, 0, x + .29, yc + .15, .006, "tactile")
    # boarding zone marking where the platform-side door opens
    box(tact, CURB_X - 1.25, -4.0, 0, CURB_X - .7, -2.0, .004, "zone_mark")
    for nm, mm in (("GROUND_SLAB", base), ("GROUND_PAVING", pave), ("GROUND_CURB", curb), ("GROUND_ROAD_BAYS", road),
                   ("GROUND_MARKINGS", paint), ("GROUND_TACTILE", tact), ("PARK_PAVING_OLD_STALLS", park)):
        make(nm, mm, coll, g)
    return g


# ---------------------------------------------------------------- canopy
# Leaf pads: centre (x, y), radius, height at centre. Pads tilt toward the column (rim away from the root higher),
# slight dish; overlapping pads are separated in height.
PADS = [
    ("P1", (3.05, -4.25), 2.75, 3.78, .3),
    ("P2", (-0.85, -4.55), 2.40, 3.42, 1.2),
    ("P3", (3.35, 0.65), 2.45, 3.98, 2.1),
    ("P4", (-1.45, 1.75), 2.55, 3.66, .7),
    ("P5", (0.95, -1.55), 2.20, 4.22, 2.6),
    ("P6", (1.30, 3.35), 2.05, 3.36, 1.7),
]
TILT, DISH, THICK = .095, .09, .05
BRANCHES = {"B1": ("P1", "P5"), "B2": ("P2",), "B3": ("P3", "P6"), "B4": ("P4",)}
FORK_Z = 2.75


def pad_r(p, th):
    _n, _c, R, _z, ph = p
    return R * (1 + .045 * math.cos(6 * th + ph) + .02 * math.cos(3 * th + 2 * ph))


def pad_h(p, x, y):
    _n, (cx, cy), R, zc, _ph = p
    u = Vector((cx, cy)).normalized()
    d = Vector((x - cx, y - cy))
    return zc + TILT * d.dot(u) + DISH * (d.length / R) ** 2


def inside(p, x, y):
    _n, (cx, cy), _R, _z, _ph = p
    d = math.hypot(x - cx, y - cy)
    return d <= pad_r(p, math.atan2(y - cy, x - cx))


def canopy(coll, root):
    cp = empty("CANOPY", coll, root)
    trunk, cover, br, joints, ribs, gut, frame, drain, light = (Mesh() for _ in range(9))
    # pedestal and hollow mist-silver column
    cyl(trunk, (0, 0), .58, -.02, .30, "concrete", 24, .55)
    cyl(trunk, (0, 0), .36, .30, .40, "silver_dark", 24)
    prof = [(.40, .30), (1.2, .285), (2.2, .27), (2.55, .30), (FORK_Z, .36), (FORK_Z + .12, .30)]
    for (za, ra), (zb, rb) in zip(prof, prof[1:]):
        cyl(trunk, (0, 0), ra, za, zb, "silver", 24, rb)
    cyl(trunk, (0, 0), .30, 1.50, 1.53, "silver_dark", 24, .30)          # seam ring
    # access cover on the housing side, with screws
    obox(cover, (-.29, 0, .78), (.03, .26, .52), 0, "silver_dark")
    for dy in (-.1, .1):
        for dz in (-.22, .22):
            sphere(cover, (-.307, dy, .78 + dz), .012, "silver", 6, 4)
    OBST.append(("tree column pedestal", "circle", (0, 0, .58)))
    # branches: trunk top -> main node -> each pad hub
    hubs = {}
    for p in PADS:
        n, (cx, cy), R, zc, _ = p
        hubs[n] = Vector((cx, cy, pad_h(p, cx, cy) - THICK / 2 - .09))
    nodes = {}
    for b, pads in BRANCHES.items():
        hs = [hubs[n] for n in pads]
        c = sum(hs, Vector()) / len(hs)
        node = Vector((c.x * .5, c.y * .5, min(h.z for h in hs) - .55))
        nodes[b] = node
        start = Vector((0, 0, FORK_Z))
        d = Vector((node.x, node.y, 0)).normalized()
        pts = bezier(start, start + Vector((0, 0, .45)) + d * .1, node - d * .55 - Vector((0, 0, .2)), node, 12)
        tube(br, pts, [.17 - .07 * i / 12 for i in range(13)], "silver", 14)
        sphere(joints, node, .135, "silver", 14, 8)
        cyl(joints, (node.x, node.y), .15, node.z - .03, node.z + .03, "silver_dark", 16)
        for n in pads:
            h = hubs[n]
            dd = (h - node)
            up = Vector((0, 0, max(.25, dd.z * .5)))
            pts = bezier(node, node + Vector((dd.x, dd.y, 0)) * .35 + up * .3, h - Vector((0, 0, .35)), h, 10)
            tube(br, pts, [.095 - .03 * i / 10 for i in range(11)], "silver", 12)
    # collar where the four branches leave the column
    cyl(joints, (0, 0), .38, FORK_Z - .04, FORK_Z + .04, "silver_dark", 24)
    leaves = []
    seg, rings = 64, 6
    for p in PADS:
        n, (cx, cy), R, zc, ph = p
        lm = Mesh()
        # panel: polar grid, top and bottom skins and a rim wall (thickness THICK)
        v, f = [], []
        for side in (1, -1):
            v.append((cx, cy, pad_h(p, cx, cy) + side * THICK / 2))
            for k in range(1, rings + 1):
                rho = k / rings
                for j in range(seg):
                    th = 2 * math.pi * j / seg
                    rr = pad_r(p, th) * rho
                    x, y = cx + rr * math.cos(th), cy + rr * math.sin(th)
                    v.append((x, y, pad_h(p, x, y) + side * THICK / 2))
        per = 1 + rings * seg
        for s in (0, 1):
            o = s * per
            for j in range(seg):
                f.append((o, o + 1 + j, o + 1 + (j + 1) % seg))
            for k in range(rings - 1):
                a, b = o + 1 + k * seg, o + 1 + (k + 1) * seg
                for j in range(seg):
                    f.append((a + j, a + (j + 1) % seg, b + (j + 1) % seg, b + j))
        ta, tb = 1 + (rings - 1) * seg, per + 1 + (rings - 1) * seg
        for j in range(seg):
            f.append((ta + j, tb + j, tb + (j + 1) % seg, ta + (j + 1) % seg))
        lm.add(v, f, "leaf_glass", True)
        leaves.append(make(f"CANOPY_LEAF_{n}", lm, coll, cp))
        # frame round the edge (encloses the panel edge), lifted ribs below
        rim = []
        for j in range(seg + 1):
            th = 2 * math.pi * j / seg
            rr = pad_r(p, th)
            x, y = cx + rr * math.cos(th), cy + rr * math.sin(th)
            rim.append((x, y, pad_h(p, x, y)))
        tube(frame, rim, .038, "silver", 8, caps=False)
        hub = hubs[n]
        cyl(joints, (hub.x, hub.y), .16, hub.z - .05, hub.z + .07, "silver", 18, .2)       # collector cup
        cyl(gut, (hub.x, hub.y), .13, hub.z + .07, hub.z + .075, "grate", 14)
        nrib = 9
        u = Vector((cx, cy)).normalized()
        root_th = math.atan2(-u.y, -u.x)
        for j in range(nrib):
            th = root_th + 2 * math.pi * j / nrib
            pts = []
            for k in range(9):
                rho = .07 + .91 * k / 8
                rr = pad_r(p, th) * rho
                x, y = cx + rr * math.cos(th), cy + rr * math.sin(th)
                pts.append((x, y, pad_h(p, x, y) - THICK / 2 - .03))
            tube(ribs, pts, [.032 - .012 * k / 8 for k in range(9)], "silver", 8)
            ex, ey, ez = pts[-1]
            obox(joints, (ex, ey, ez + .005), (.10, .10, .05), th, "silver_dark")     # clamp: frame sits on rib
            if j == 0:      # gutter along the root-ward rib (open channel), water to the cup and down the column
                gp = [(x, y, z - .015) for x, y, z in pts]
                tube(gut, gp[::-1], .055, "silver_dark", 7, arc=(200, 340))
        ring = []
        for j in range(seg + 1):
            th = 2 * math.pi * j / seg
            rr = pad_r(p, th) * .55
            x, y = cx + rr * math.cos(th), cy + rr * math.sin(th)
            ring.append((x, y, pad_h(p, x, y) - THICK / 2 - .03))
        tube(ribs, ring, .02, "silver", 6, caps=False)
        # eave light: a slim strip under the frame on the pads over the boarding side
        if n in ("P1", "P2", "P5"):
            lt = []
            for j in range(seg + 1):
                th = 2 * math.pi * j / seg
                rr = pad_r(p, th) - .07
                x, y = cx + rr * math.cos(th), cy + rr * math.sin(th)
                lt.append((x, y, pad_h(p, x, y) - .055))
            tube(light, lt, .012, "eave_light", 6, caps=False)
    # drain: down the column, spout at the pedestal into a slot grate running to the planter strip
    tube(drain, [(-.36, .18, .34), (-.5, .18, .18), (-.62, .18, .1)], .05, "silver_dark", 10)
    box(drain, PLATFORM[0] - .1, .1, -.02, -.6, .3, .003, "grate")
    for nm, mm in (("CANOPY_COLUMN", trunk), ("CANOPY_COLUMN_ACCESS_COVER", cover), ("CANOPY_BRANCHES", br),
                   ("CANOPY_JOINTS", joints), ("CANOPY_RIBS", ribs), ("CANOPY_GUTTERS", gut),
                   ("CANOPY_LEAF_FRAMES", frame), ("CANOPY_DRAIN", drain), ("CANOPY_EAVE_LIGHT", light)):
        make(nm, mm, coll, cp)
    return cp, leaves, nodes, hubs


def canopy_checks(hubs):
    """Height gaps where pads overlap, lowest eave, branch clearance through other pads."""
    out = {"pad_overlap_min_gap_m": {}, "pad_bounds": {}}
    for i, a in enumerate(PADS):
        for b in PADS[i + 1:]:
            best = None
            for gx in range(-60, 61):
                for gy in range(-70, 71):
                    x, y = gx * .1, gy * .1
                    if inside(a, x, y) and inside(b, x, y):
                        gap = abs(pad_h(a, x, y) - pad_h(b, x, y)) - THICK - .076    # minus both frame tubes
                        best = gap if best is None else min(best, gap)
            if best is not None:
                out["pad_overlap_min_gap_m"][f"{a[0]}-{b[0]}"] = round(best, 3)
    lo, hi = 9, 0
    xs, ys = [], []
    for p in PADS:
        for j in range(128):
            th = 2 * math.pi * j / 128
            rr = pad_r(p, th)
            x, y = p[1][0] + rr * math.cos(th), p[1][1] + rr * math.sin(th)
            z = pad_h(p, x, y)
            lo, hi = min(lo, z - .038), max(hi, z + .038)
            xs.append(x)
            ys.append(y)
    out["canopy_extent_x_m"] = [round(min(xs), 2), round(max(xs), 2), round(max(xs) - min(xs), 2)]
    out["canopy_extent_y_m"] = [round(min(ys), 2), round(max(ys), 2), round(max(ys) - min(ys), 2)]
    out["eave_lowest_rim_z_m"] = round(lo, 3)
    out["canopy_top_z_m"] = round(hi, 3)
    return out


# ---------------------------------------------------------------- furniture
def jp_text(body, size, coll, parent, loc, rot, mt, name):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    for path in (r"C:\Windows\Fonts\YuGothM.ttc", r"C:\Windows\Fonts\msgothic.ttc"):
        if os.path.exists(path):
            cu.font = bpy.data.fonts.load(path, check_existing=True)
            break
    cu.size = size
    cu.extrude = .002
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    tmp = bpy.data.objects.new(name + "_tmp", cu)
    coll.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    me.materials.clear()
    me.materials.append(mat(mt))
    o = bpy.data.objects.new(name, me)
    o.location, o.rotation_euler = loc, rot
    coll.objects.link(o)
    o.parent = parent
    return o


def furniture(coll, root):
    fu = empty("FURNITURE", coll, root)
    disp, seat, boll, plant_box = (Mesh() for _ in range(4))
    # narrow reservation display facing the walkway gap / park arrivals
    dx, dy, yaw = -1.75, -1.75, math.radians(-125)    # screen normal (local +x) points -X/-Y, toward arrivals
    obox(disp, (dx, dy, 1.05), (.12, .42, 2.1), yaw, "silver")
    obox(disp, (dx, dy, .04), (.3, .55, .08), yaw, "silver_dark")
    nx, ny = math.cos(yaw), math.sin(yaw)
    obox(disp, (dx + nx * .062, dy + ny * .062, 1.25), (.01, .34, 1.35), yaw, "screen_dark")
    OBST.append(("reservation display", "circle", (dx, dy, .3)))
    rot = (math.radians(90), 0, yaw + math.radians(90))
    tloc = lambda z: (dx + nx * .07, dy + ny * .07, z)  # noqa: E731
    jp_text("予約車", .1, coll, fu, tloc(1.72), rot, "screen_glow", "DISPLAY_TEXT_YOYAKU")
    jp_text("乗り場", .1, coll, fu, tloc(1.52), rot, "screen_glow", "DISPLAY_TEXT_NORIBA")
    jp_text("→", .16, coll, fu, tloc(1.26), rot, "screen_glow", "DISPLAY_TEXT_ARROW")
    obox(disp, (dx + nx * .066, dy + ny * .066, .95), (.004, .26, .3), yaw, "charge_glow")   # car-ready tile
    # platform seat facing the pickup bay (behind the door envelope)
    sx0, sx1, sy0, sy1 = PLATFORM[0] + .12, PLATFORM[0] + .62, -6.7, -5.0
    for y in (sy0 + .15, sy1 - .15):
        box(seat, sx0 + .05, y - .06, 0, sx1 - .05, y + .06, .40, "concrete")
    for k in range(5):
        x = sx0 + .02 + k * .095
        box(seat, x, sy0, .40, x + .08, sy1, .45, "wood")
    for k in range(3):
        z = .62 + k * .12
        box(seat, sx0, sy0, z, sx0 + .05, sy1, z + .08, "wood")
    for y in (sy0 + .15, sy1 - .15):
        box(seat, sx0 - .01, y - .03, .4, sx0 + .05, y + .03, .95, "silver_dark")
    OBST.append(("platform seat", "rect", (sx0, sy0, sx1, sy1)))
    # stainless bollards (kept clear of the door envelope and the walkway band)
    for x, y in ((CURB_X - .25, -6.75), (CURB_X - .25, .35), (CURB_X - .25, 1.35), (CURB_X - .25, 7.25),
                 (WALK[0] - .35, -3.6), (WALK[0] - .35, -1.0), (LANE_X - .4, -6.4), (LANE_X - .4, .5)):
        cyl(boll, (x, y), .07, 0, .85, "silver", 14)
        cyl(boll, (x, y), .072, .70, .74, "screen_glow", 14)
        sphere(boll, (x, y, .85), .07, "silver", 14, 4, (1, 1, .4))
        OBST.append(("bollard", "circle", (x, y, .07)))
    # chargers: Habune's port is on the right rear (road side), so the charger stands on the road side of the
    # charging bay with the car (PREVIEW_ROADSIDE_CHARGER, built in vehicles()); no sidewalk chargers here
    # low concrete planter strip between walkway and platform (opening opposite the door)
    for ya, yb in ((PLATFORM[1], GAP[0]), (GAP[1], PLATFORM[3] - 1.2)):
        box(plant_box, WALK[1] + .1, ya, 0, PLATFORM[0] - .1, yb, .45, "concrete")
        box(plant_box, WALK[1] + .16, ya + .06, .45, PLATFORM[0] - .16, yb - .06, .40 + .05, "soil")
        OBST.append(("planter strip", "rect", (WALK[1] + .1, ya, PLATFORM[0] - .1, yb)))
    # road-side planter on the bulb between the bays and in front of the pickup bay
    box(plant_box, CURB_X + .2, PICKUP[3] + .2, 0, LANE_X - .35, CHARGE[1] - .2, .25, "concrete")
    box(plant_box, CURB_X + .1, PICKUP[1] - 3.4, 0, LANE_X - .4, PICKUP[1] - .4, .3, "concrete")
    for nm, mm in (("FURN_RESERVATION_DISPLAY", disp), ("FURN_PLATFORM_SEAT", seat), ("FURN_BOLLARDS", boll),
                   ("FURN_PLANTERS", plant_box)):
        make(nm, mm, coll, fu)

    def strip_plants(ctx):
        for ya, yb in ((PLATFORM[1], GAP[0]), (GAP[1], PLATFORM[3] - 1.2)):
            k = max(1, int((yb - ya) / .8))
            for i in range(k):
                y = ya + (i + .5) * (yb - ya) / k
                KM.leaf_clump(ctx, T3(-2.6, y, .62), (.32, .22, .34), ("leaf_l", "green"), "green", 16, .22, .3, 2)
        for y in (PICKUP[3] + .7,):
            for x in (2.2, 3.0, 3.7):
                KM.leaf_clump(ctx, T3(x, y, .45), (.35, .25, .3), ("leaf_l", "green", "white"), "green", 16, .22, .3, 2)
        for x in (2.0, 2.9, 3.6):
            for y in (-8.6, -7.3):
                KM.leaf_clump(ctx, T3(x, y, .5), (.4, .28, .4), ("leaf_l", "green"), "green", 16, .24, .3, 2)
    kit_group("FURN_PLANTING", coll, fu, strip_plants, 11)
    return fu


# ---------------------------------------------------------------- park
def park(coll, root):
    pk = empty("PARK", coll, root)
    px0, py0, px1, py1 = PARK
    whale, edge = Mesh(), Mesh()
    # whale spring rider straddling the old stall line y = py0 + 5.0
    wx, wy = -7.4, py0 + 5.0
    cyl(whale, (wx, wy), .32, 0, .05, "concrete", 18)
    pts = []
    for k in range(26):
        a = k * .55
        pts.append((wx + .07 * math.cos(a), wy + .07 * math.sin(a), .05 + k * .014))
    tube(whale, pts, .022, "spring", 6)
    sphere(whale, (wx, wy, .62), .26, "whale_blue", 16, 10, (1.0, 2.0, .9))
    sphere(whale, (wx - .02, wy - .05, .55), .2, "whale_white", 14, 8, (1.05, 1.8, .6))
    tube(whale, [(wx, wy + .45, .64), (wx, wy + .65, .7), (wx, wy + .78, .82)], [.12, .07, .03], "whale_blue", 10)
    for s in (-1, 1):
        obox(whale, (wx + s * .1, wy + .82, .86), (.22, .07, .03), s * .5, "whale_blue")
        obox(whale, (wx + s * .24, wy - .12, .5), (.18, .06, .1), s * .3, "whale_blue")
        sphere(whale, (wx + s * .2, wy - .32, .7), .025, "rubber", 6, 4)
    tube(whale, [(wx - .15, wy - .25, .86), (wx, wy - .27, .92), (wx + .15, wy - .25, .86)], .02, "spring", 6)
    tube(whale, [(wx, wy - .5, .95), (wx, wy - .47, 1.08), (wx - .03, wy - .42, 1.18)], .02, "whale_white", 6)
    OBST.append(("whale rider", "circle", (wx, wy, .45)))
    # low planter box crossing the line y = py0 + 2.5 (old stall divider)
    box(edge, -9.6, py0 + 1.8, 0, -8.8, py0 + 3.3, .42, "concrete")
    box(edge, -9.55, py0 + 1.85, .42, -8.85, py0 + 3.25, .44, "soil")
    OBST.append(("park planter", "rect", (-9.6, py0 + 1.8, -8.8, py0 + 3.3)))
    # park border: low kerb with planting toward the walkway, opening toward the boarding area at the north end
    box(edge, px1 - .05, py0, 0, px1 + .2, py1 - 1.3, .12, "concrete")
    prism(edge, rrect(px1 - .7, py0 + 3.2, px1 - .15, py1 - 1.4, .22), 0, .5, "hedge", True)
    OBST.append(("park kerb", "rect", (px1 - .05, py0, px1 + .2, py1 - 1.3)))
    make("PARK_WHALE_RIDER", whale, coll, pk)
    make("PARK_EDGES", edge, coll, pk)

    def props(ctx):
        # one bench straddling the old divider y = py0 + 2.5, seat facing the stall interior toward the rider
        KM.kit_prop(ctx, "bench", *T3(-7.0, py0 + 2.5, 0), math.radians(90))
    kit_group("PARK_BENCH", coll, pk, props, 3)
    OBST.append(("park bench", "rect", (-7.3, py0 + 1.7, -6.75, py0 + 3.3)))

    def plants(ctx):
        rng = ctx.rng
        for y in [py0 + 3.6 + k * 1.1 for k in range(int((py1 - 1.6 - py0 - 3.4) / 1.1))]:
            KM.leaf_clump(ctx, T3(px1 - .45, y, .55), (.22, .12, .22), ("leaf_l", "white"), "green", 10, .13, .3, 2)
        for x, y in ((-9.2, py0 + 2.55), (-9.6, py0 + .6), (-9.6, py1 - .5), (-8.5, py1 - .4)):
            KM.leaf_clump(ctx, T3(x, y, .5 if abs(x + 9.2) < .1 else .3), (.38, .3, .38), ("leaf_l", "green", "white"), "green", 16, .24, .3, 2)
        for x in (-9.6, -8.9):
            KM.leaf_clump(ctx, T3(x, py0 + 4.2 + rng.uniform(-.2, .2), .3), (.32, .25, .32), ("leaf_l", "green"), "green", 12, .22, .3, 2)
        KM.leafy_tree(ctx, T3(-9.4, py0 + 6.6, 0), 3.6, 1.5, "wood", ("leaf_l", "green"), "green", 60, .34)
    kit_group("PARK_PLANTING", coll, pk, plants, 5)
    OBST.append(("park hedge", "rect", (px1 - .7, py0 + 3.2, px1 - .15, py1 - 1.4)))
    return pk


# ---------------------------------------------------------------- vehicles
def vehicles(coll, root):
    """Two instances of Habune v2, appended from q03c-habune-v2.blend (run build_habune_v2.py first) and placed by its
    place_in_station(): pickup car with the door open beside the platform, charging car with a roadside charger."""
    vh = empty("VEHICLES", coll, root)
    sys.path.insert(0, HABUNE_DIR)
    import build_habune_v2 as HB
    with bpy.data.libraries.load(HABUNE_BLEND, link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c == "Q03C_Habune_v2"]
    car_src = dst.collections[0]
    car_root = next(o for o in car_src.objects if o.name == "Q03C_HABUNE_V2")
    parts = {o.name: o for o in car_root.children if o.type == "MESH"}
    for o in [car_root] + list(parts.values()):
        coll.objects.link(o)
    bpy.data.collections.remove(car_src)
    for m in bpy.data.materials:            # reuse the appended materials for the charger instead of duplicating
        if m.name.startswith("habune2_"):
            HB.MATS.setdefault(m.name[len("habune2_"):], m)
    for key in ("yoyaku07", "charging"):
        m = bpy.data.materials.get("habune2_status_" + key)
        if m is None:
            img = bpy.data.images.load(os.path.join(HB.TEX, f"status_v2_{key}.png"))
            img.pack()
            m = HB.label_mat(key, img)
        HB.MATS["status_" + key] = m
    car_root["movable"] = True
    root2, _parts2 = HB.place_in_station(car_root, parts, coll, vh)
    root2["movable"] = True
    cars = {"CAR_PICKUP": car_root, "CAR_CHARGING": root2}
    size = Vector((HB.W, HB.L, HB.H))
    spots = {k: (o.location.x, o.location.y) for k, o in cars.items()}
    return vh, cars, size, spots


# ---------------------------------------------------------------- background (not exported)
def residence(m, x0, y0, x1, y1, floors, face, louver_side=0):
    """Mid-rise housing block: white slabs, recessed dark glazing, balcony slabs with glass rails on `face`
    ('+x','-x','+y','-y'), vertical wood louvers."""
    fh = 3.2
    box(m, x0 + .4, y0 + .4, 0, x1 - .4, y1 - .4, floors * fh, "bg_glass")
    for k in range(floors + 1):
        z = k * fh
        box(m, x0, y0, z - .25, x1, y1, z + .05, "bg_white")
        if 0 < k < floors + 1:
            if face == "+x":
                box(m, x1, y0 + .5, z - .2, x1 + 1.6, y1 - .5, z + .02, "bg_white")
                if k < floors:
                    box(m, x1 + 1.55, y0 + .5, z + .02, x1 + 1.6, y1 - .5, z + 1.1, "bg_rail")
            elif face == "-y":
                box(m, x0 + .5, y0 - 1.6, z - .2, x1 - .5, y0, z + .02, "bg_white")
                if k < floors:
                    box(m, x0 + .5, y0 - 1.6, z + .02, x1 - .5, y0 - 1.55, z + 1.1, "bg_rail")
            elif face == "-x":
                box(m, x0 - 1.6, y0 + .5, z - .2, x0, y1 - .5, z + .02, "bg_white")
                if k < floors:
                    box(m, x0 - 1.6, y0 + .5, z + .02, x0 - 1.55, y1 - .5, z + 1.1, "bg_rail")
    box(m, x0, y0, floors * fh + .05, x1, y1, floors * fh + 1.1, "bg_white")
    box(m, x0 + .8, y0 + .8, floors * fh + 1.1, x1 - .8, y1 - .8, floors * fh + 1.5, "bg_green")
    # wood louvers on one end bay
    n = 8
    for i in range(n):
        if face in ("+x", "-x"):
            yy = y0 + .6 + i * .35
            xx = x1 + .02 if face == "+x" else x0 - .12
            box(m, xx, yy, .2, xx + .1, yy + .12, floors * fh, "bg_wood")
        else:
            xx = x0 + .6 + i * .35
            box(m, xx, y0 - .12, .2, xx + .12, y0 - .02, floors * fh, "bg_wood")


def person(m, x, y, yaw, h, cloth, sit=False, legs="fig_b"):
    co, si = math.cos(yaw), math.sin(yaw)
    s = h / 1.7
    if sit:
        obox(m, (x + .18 * co * s, y + .18 * si * s, .45 * s), (.36 * s, .3 * s, .14 * s), yaw, legs)
        obox(m, (x + .34 * co * s, y + .34 * si * s, .22 * s), (.1 * s, .28 * s, .44 * s), yaw, legs)
        zt = .48 * s
    else:
        for d in (-.08, .08):
            cyl(m, (x - si * d * s, y + co * d * s), .065 * s, 0, .82 * s, legs, 8, .055 * s)
        zt = .82 * s
    cyl(m, (x, y), .17 * s, zt, zt + .6 * s, cloth, 10, .14 * s)
    sphere(m, (x, y, zt + .72 * s), .11 * s, "fig_skin", 10, 6)


def background(coll):
    bg = Mesh()
    box(bg, -60, -60, -.6, 60, 70, -.46, "bg_ground")
    box(bg, MOD[2], -60, ROAD_Z - .03, 11.5, 70, ROAD_Z, "bg_road")
    box(bg, LANE_X, MOD[1] - 50, ROAD_Z - .03, MOD[2], MOD[1], ROAD_Z, "bg_road")
    box(bg, LANE_X, MOD[3], ROAD_Z - .03, MOD[2], 70, ROAD_Z, "bg_road")
    box(bg, 11.5, -60, -.45, 15, 70, 0, "bg_ground")
    box(bg, -60, -60, -.45, LANE_X, MOD[1], 0, "bg_ground")
    box(bg, -60, MOD[3], -.45, LANE_X, 70, 0, "bg_ground")
    box(bg, -60, MOD[1], -.45, MOD[0], MOD[3], 0, "bg_ground")
    for k in range(-20, 24):
        strip(bg, (LANE_X + .12, k * 3.0), (LANE_X + .12, k * 3.0 + 3.0), .15, ROAD_Z + .004, "line_white") if not (MOD[1] < k * 3 < MOD[3]) else None
        strip(bg, (11.4, k * 3.0), (11.4, k * 3.0 + 3.0), .15, ROAD_Z + .004, "line_white")
    box(bg, 15, 18, -1.6, 400, 400, -1.2, "bg_sea")
    box(bg, 15, -60, -1.6, 400, 18, -1.2, "bg_sea")
    box(bg, 15, -60, -1.2, 16, 400, .9, "bg_white")        # sea wall rail base
    rng = random.Random(4)
    for k in range(40):
        x = 260 + rng.uniform(0, 60)
        y = -120 + k * 9 + rng.uniform(-2, 2)
        box(bg, x, y, -1.2, x + rng.uniform(5, 14), y + rng.uniform(4, 8), rng.uniform(8, 45), "bg_far")
    res = Mesh()
    residence(res, -30, -24, -14, -10, 6, "+x")          # left of the main view
    residence(res, -26, -4, -13, 14, 5, "+x")            # behind the housing entrances
    residence(res, -6, 16, 6, 28, 7, "-y")               # beyond the charging bay
    residence(res, 18, 22, 32, 40, 6, "-x")              # across the road, far right
    figs = Mesh()
    person(figs, CURB_X - .55, -3.05, 0, 1.62, "fig_a")                      # resident at the boarding door
    person(figs, -4.1, 1.6, math.radians(-90), 1.72, "fig_b", legs="fig_a")  # walking in from entrance A
    person(figs, -9.0, PATH_A[0] + 1.0, 0, 1.66, "fig_c")                   # at the lobby door
    make("BG_GROUND_SEA", bg, coll)
    make("BG_HOUSING", res, coll)
    make("BG_FIGURES", figs, coll)

    def trees(ctx):
        for x, y in ((-9.0, 6.0), (-7.2, 9.5), (-12.5, -6), (13.2, -16), (13.2, 4), (13.2, 16), (-12, -13)):
            KM.leafy_tree(ctx, T3(x, y, 0), ctx.rng.uniform(4.5, 6.5), ctx.rng.uniform(1.8, 2.4), "wood", ("leaf_l", "green"), "green", 90, .4)
        for x, y in ((-8, 4.5), (-6, 7), (-9.2, -.2), (-6.2, .2)):
            KM.leaf_clump(ctx, T3(x, y, .35), (.6, .4, .6), ("leaf_l", "green", "white"), "green", 20, .26, .3, 2)
    for o in kit_group("BG_TREES", coll, None, trees, 9):
        pass


# ---------------------------------------------------------------- review staging (not exported)
def review(coll, spots, size):
    rv = Mesh()
    z = .03
    ya = (PATH_A[0] + PATH_A[1]) / 2
    route_a = [(MOD[0], ya), (-4.0, ya), (-1.0, ya), (-1.0, .9), (-.9, -1.0), (-1.0, -2.6), (CURB_X - .9, -3.0)]
    yb = (PATH_B[0] + PATH_B[1]) / 2
    route_b = [(MOD[0], yb), (-4.0, yb), (-4.0, -3.5), (-3.0, -3.5), (CURB_X - .9, -3.35)]
    route_park = [(-6.3, MOD[1]), (-6.3, -4.6), (-4.2, -3.6)]       # between the bench and the hedge
    for pts, mt in ((route_a, "route_a"), (route_b, "route_b"), (route_park, "route_b")):
        for a, b in zip(pts, pts[1:]):
            strip(rv, a, b, .18, z, mt)
    # vehicle in / out of both bays from the outer lane
    for (bx0, by0, bx1, by1) in (PICKUP, CHARGE):
        cxm = (bx0 + bx1) / 2 + .3
        for a, b in (((7.0, by1 + 3.5), (cxm + 1.0, by1 - .3)), ((cxm + 1.0, by0 + .3), (7.0, by0 - 3.5))):
            strip(rv, a, b, .14, ROAD_Z + .02, "route_car")
            d = Vector((b[0] - a[0], b[1] - a[1], 0)).normalized()
            n = Vector((-d.y, d.x, 0))
            tip = Vector((b[0], b[1], 0))
            for s in (-1, 1):
                q = tip - d * .6 + n * .35 * s
                strip(rv, (q.x, q.y), (tip.x, tip.y), .14, ROAD_Z + .02, "route_car")
    # door-swing envelopes (platform side of the pickup car, and the charging car's left side)
    door = Mesh()
    px, py = spots["CAR_PICKUP"]
    box(door, px - size.x / 2 - 1.1, py - .95, 0.01, px - size.x / 2, py + .55, 1.3, "route_door")
    cx, cy = spots["CAR_CHARGING"]
    box(door, cx - size.x / 2 - 1.1, cy - .95, ROAD_Z + .01, cx - size.x / 2, cy + .55, 1.3, "route_door")
    make("REVIEW_ROUTES", rv, coll)
    make("REVIEW_DOOR_ENVELOPES", door, coll)
    labels = [("住宅入口 A（門廳→乘車平台）", (MOD[0] + .3, ya + 1.25)), ("住宅入口 B（沿公園）", (MOD[0] + .3, yb - 1.55)),
              ("口袋公園（舊車格 ×3）", (-9.8, -10.6)), ("主步道 2 m", (-4.75, 8.5)), ("乘車區", (3.6, -.7)),
              ("充電區", (3.6, 7.6)), ("外側車道", (5.2, 9.8)), ("候車平台", (-1.9, -7.6)), ("樹柱", (.5, .45))]
    font = None
    for path in (r"C:\Windows\Fonts\msjh.ttc", r"C:\Windows\Fonts\YuGothM.ttc"):
        if os.path.exists(path):
            font = bpy.data.fonts.load(path, check_existing=True)
            break
    for t, (x, y) in labels:
        cu = bpy.data.curves.new("LBL", "FONT")
        cu.body = t
        cu.size = .5
        if font:
            cu.font = font
        o = bpy.data.objects.new("REVIEW_LABEL", cu)
        o.location = (x, y, 6.0)
        o.data.materials.append(mat("label"))
        coll.objects.link(o)


def look_at(cam, target):
    d = Vector(target) - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def staging(coll):
    sc = bpy.context.scene
    cams = {}
    for name, loc, tgt, lens in (("CAM_MAIN", (-5.4, -13.4, 1.6), (-0.61, -0.24, 2.45), 17),
                                 ("CAM_JOINT", (1.6, -1.2, 1.7), (.6, -.6, 3.6), 24),
                                 ("CAM_STREET", (13.5, -9.0, 1.6), (0.5, -0.5, 2.6), 26)):
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        cd.clip_end = 2000
        c = bpy.data.objects.new(name, cd)
        c.location = loc
        look_at(c, tgt)
        coll.objects.link(c)
        cams[name] = c
    cd = bpy.data.cameras.new("CAM_PLAN")
    cd.type = "ORTHO"
    cd.ortho_scale = 25.0
    c = bpy.data.objects.new("CAM_PLAN", cd)
    c.location = (-1.0, 0.0, 40)
    coll.objects.link(c)
    cams["CAM_PLAN"] = c
    sd = bpy.data.lights.new("SUN", "SUN")
    sd.energy = 1.6
    sd.color = (1, .95, .86)
    sd.angle = math.radians(1.2)
    s = bpy.data.objects.new("SUN", sd)
    s.rotation_euler = Vector((-.45, -.38, -.81)).to_track_quat("-Z", "Y").to_euler()   # high sun from the road / north side
    coll.objects.link(s)
    w = bpy.data.worlds.new("Q03C_World")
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
    ramp.color_ramp.elements[0].color = (.62, .76, .95, 1)
    ramp.color_ramp.elements[1].color = (.22, .45, .90, 1)
    nt.links.new(ramp.outputs["Color"], bgn.inputs["Color"])
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .45, .75
    bgn.inputs["Strength"].default_value = .42
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 48
    if hasattr(sc.eevee, "shadow_pool_size"):
        sc.eevee.shadow_pool_size = "1024"
    for attr, val in (("use_raytracing", True), ("use_shadows", True)):
        if hasattr(sc.eevee, attr):
            setattr(sc.eevee, attr, val)
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "Medium High Contrast"
    sc.view_settings.exposure = 0
    return cams


def render(cam, path, rx, ry, hide=()):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    saved = {}
    for o in hide:
        saved[o.name] = o.hide_render
        o.hide_render = True
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in hide:
        o.hide_render = saved[o.name]


# ---------------------------------------------------------------- layout checks
def walk_clear(y):
    """Free width of the main walkway band at y (between footprints left and right of x = -4)."""
    left, right = -10.0, 1.5
    for nm, kind, d in OBST:
        if kind == "rect":
            x0, y0, x1, y1 = d
            if y0 <= y <= y1:
                if x1 <= -4:
                    left = max(left, x1)
                elif x0 >= -4:
                    right = min(right, x0)
        else:
            x, yy, r = d
            if abs(y - yy) <= r:
                dx = math.sqrt(r * r - (y - yy) ** 2)
                if x + dx <= -4:
                    left = max(left, x + dx)
                elif x - dx >= -4:
                    right = min(right, x - dx)
    return right - left


def layout_report(spots, size):
    ys = [MOD[1] + .05 * k for k in range(int((MOD[3] - MOD[1]) / .05) + 1)]
    widths = [(walk_clear(y), y) for y in ys]
    wmin = min(widths)
    px, py = spots["CAR_PICKUP"]
    env = (px - size.x / 2 - 1.1, py - .95, px - size.x / 2, py + .55)
    hits = []
    for nm, kind, d in OBST:
        if kind == "rect":
            if not (d[2] < env[0] or d[0] > env[2] or d[3] < env[1] or d[1] > env[3]):
                hits.append(nm)
        else:
            x, y, r = d
            qx, qy = min(max(x, env[0]), env[2]), min(max(y, env[1]), env[3])
            if math.hypot(x - qx, y - qy) < r:
                hits.append(nm)
    near = min((math.hypot(max(env[0] - d[0], 0, d[0] - env[2]), max(env[1] - d[1], 0, d[1] - env[3])) - d[2])
               for nm, kind, d in OBST if kind == "circle")
    return {
        "walkway_clear_min_m": round(wmin[0], 3), "walkway_clear_min_at_y": round(wmin[1], 2),
        "car_size_m": [round(v, 3) for v in size],
        "car_pickup_centre": [round(px, 3), round(py, 3)],
        "car_charging_centre": [round(v, 3) for v in spots["CAR_CHARGING"]],
        "pickup_car_gap_to_curb_m": round(px - size.x / 2 - CURB_X, 3),
        "charging_car_gap_to_lane_edge_m": round(LANE_X - (spots["CAR_CHARGING"][0] + size.x / 2), 3),
        "door_envelope_xy": [round(v, 2) for v in env], "door_envelope_obstacles": hits,
        "door_envelope_nearest_round_obstacle_m": round(near, 3),
        "planter_gap_width_m": round(GAP[1] - GAP[0], 2),
    }


# ---------------------------------------------------------------- main
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(PREV, exist_ok=True)
    sc = bpy.context.scene
    asset = bpy.data.collections.new("Q03C_Asset")
    bgc = bpy.data.collections.new("Q03C_Background")
    rvc = bpy.data.collections.new("Q03C_Review")
    for c in (asset, bgc, rvc):
        sc.collection.children.link(c)
    root = empty("Q03C_CanopyCarStation", asset)
    root["design"] = "Q03-C_Design.md; Q03_Parking_v2.pdf p.2 right (C)"
    ground(asset, root)
    _cp, leaves, nodes, hubs = canopy(asset, root)
    furniture(asset, root)
    park(asset, root)
    vh, cars, size, spots = vehicles(asset, root)
    background(bgc)
    review(rvc, spots, size)
    cams = staging(rvc)
    tris = 0
    for o in asset.all_objects:
        if o.type == "MESH":
            tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
    report = {"massing": MASSING, "asset_triangles_drawn": tris, "asset_objects": len(asset.all_objects)}
    report.update(canopy_checks(hubs))
    report.update(layout_report(spots, size))
    review_objs = [o for o in rvc.objects if o.type in ("MESH", "FONT")]
    if not NO_RENDER:
        if MASSING:
            render(cams["CAM_MAIN"], os.path.join(PREV, "q03c-massing-main.png"), 1600, 1200, review_objs)
            render(cams["CAM_PLAN"], os.path.join(PREV, "q03c-massing-plan.png"), 900, 1080,
                   [o for o in asset.all_objects if o.name.startswith("CANOPY")])
        else:
            render(cams["CAM_MAIN"], os.path.join(PREV, "q03c-main.png"), 2000, 1500, review_objs)
            render(cams["CAM_JOINT"], os.path.join(PREV, "q03c-joint.png"), 1400, 1050, review_objs)
            render(cams["CAM_STREET"], os.path.join(PREV, "q03c-street.png"), 1600, 1000, review_objs)
            canopy_objs = [o for o in asset.all_objects if o.name.startswith("CANOPY")]
            bg_objs = [o for o in bgc.all_objects if o.name.startswith(("BG_HOUSING", "BG_TREES", "BG_FIGURES"))]
            sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"
            render(cams["CAM_PLAN"], os.path.join(PREV, "q03c-plan-routes.png"), 1500, 1800, canopy_objs + bg_objs)
            sc.view_settings.view_transform, sc.view_settings.look = "Standard", "Medium High Contrast"
    print("@@Q03C@@", json.dumps(report, ensure_ascii=False))
    if NO_EXPORT:
        return
    with open(os.path.join(HERE, "report.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    bpy.context.preferences.filepaths.save_version = 0
    sc.camera = cams["CAM_MAIN"]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, NAME + ".blend"), compress=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(o.name in asset.all_objects)
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, NAME + ".glb"), export_format="GLB", use_selection=True,
                              export_yup=True, export_apply=True, export_normals=True, export_materials="EXPORT",
                              export_animations=False, export_cameras=False, export_lights=False, export_extras=True,
                              export_vertex_color="ACTIVE")


if __name__ == "__main__":
    main()
