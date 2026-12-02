# Q12-C sea-ramp train station (Q12-C_Design.md v1.1: 3 cars, building Y -39.5 ... +55.0) — rebuild script.
# Run inside Blender (Blender MCP): exec(compile(open(p).read(), p, 'exec'), {'__name__': '__main__'})
# Blender Z up, metres. Origin = quay-line centre at shore paving level; +Y sea, -Y land; water Z -2.6, seabed -12.
# Building only this round (owner 2026-12-02): no train, foam or drip streams. Gate light, platform-door leaves,
# channel water and the path key points are separate nodes (design section 5).
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

COLL = 'Q12C_sea_ramp_station'

# ---------------------------------------------------------------- plan and profile (design section 2, v1.1)
X_T0, X_T1, X_TC = -15.0, -7.5, -11.0        # track band, track centre
X_PL0, X_PL1, Z_PL = -8.75, -3.0, 9.5        # platform
X_H1, X_W1 = 15.0, 18.0                      # hall +X face, shore walk outer edge
Y_WALL0, Y_END, Y_TIP = -39.5, -38.0, 55.0   # end wall outer face, land start of everything else, bow tip
Y_CH, Y_OPEN, Y_HALL = 18.0, 31.71, 39.3     # channel start, sea opening, hall end (solid wedge beyond)
Z_WATER, Z_SEABED, Z_CH = -2.6, -12.0, -6.0
SLOPE = 0.2867                               # roof 16 deg
R_VC = 50.0
TAN25 = math.tan(math.radians(25.0))
K4Y = -2.0 + R_VC * math.sin(math.radians(25.0))        # 19.13 end of the vertical curve
K4Z = 7.95 - R_VC + R_VC * math.cos(math.radians(25.0))  # 3.27
K1Y = 63.46
COL_X = (-3.0, 6.0)
COL_Y = (-32.0, -20.0, -8.0, 4.0, 16.0, 28.0)
PSD_Y = (-29.2, -24.8, -19.2, -14.8, -9.2, -4.8)
TOP_Z = 26.7                                  # top platform
WALL_TOP = 27.9

def roof_top(y):
    return SLOPE * (Y_TIP - y)

def roof_bot(y):
    return roof_top(y) - 1.0

def path_z(y):
    """Guideway beam top (train-2127 pose point) along the track centre."""
    if y <= -2.0:
        return 7.95
    if y <= K4Y:
        return 7.95 - R_VC + math.sqrt(R_VC ** 2 - (y + 2.0) ** 2)
    return K4Z - TAN25 * (y - K4Y)

S_FLAT = -2.0 - (-27.0)                      # K8 -> K7 on the level: 25.0
S_ARC = R_VC * math.radians(25.0)            # K7 -> K4 on the vertical curve: 21.82
S_K4 = S_FLAT + S_ARC

def pose_at(s):
    """Path point and slope at path distance s (lead-car centre stop = 0, seaward +): (y, z, slope_rad)."""
    if s <= S_FLAT:
        return -27.0 + s, 7.95, 0.0
    if s <= S_K4:
        a = (s - S_FLAT) / R_VC
        return -2.0 + R_VC * math.sin(a), 7.95 - R_VC + R_VC * math.cos(a), a
    d = s - S_K4
    a = math.radians(25.0)
    return K4Y + d * math.cos(a), K4Z - d * math.sin(a), a

def s_at_y(y):
    if y <= -2.0:
        return y + 27.0
    if y <= K4Y:
        return S_FLAT + R_VC * math.asin((y + 2.0) / R_VC)
    return S_K4 + (y - K4Y) / math.cos(math.radians(25.0))

def ys_between(y0, y1, step=0.5):
    """Sample ys from y0 to y1 (y0 < y1), always including the profile breaks."""
    ys = [y0]
    y = math.floor(y0 / step) * step + step
    while y < y1 - 1e-6:
        ys.append(y)
        y += step
    ys.append(y1)
    for b in (-2.0, K4Y):
        if y0 < b < y1:
            ys.append(b)
    return sorted(set(round(v, 6) for v in ys))

def prof_poly(y0, y1, dz_top, dz_bot):
    ys = ys_between(y0, y1)
    return [(y, path_z(y) + dz_top) for y in ys] + [(y, path_z(y) + dz_bot) for y in reversed(ys)]

# ---------------------------------------------------------------- Blender helpers (same as Q12-B)
def get_coll(name, parent=None, hide=False):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    c.hide_render = hide
    c.hide_viewport = hide
    return c

def clear_coll(c):
    for o in list(c.objects):
        m = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if isinstance(m, bpy.types.Mesh) and m.users == 0:
            bpy.data.meshes.remove(m)

def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def mat(name, hexc, rough=0.5, metal=0.0, alpha=None, emit=None, strength=1.0):
    color = srgb(hexc)
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1.0)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Alpha'].default_value = 1.0 if alpha is None else alpha
    if alpha is not None and hasattr(m, 'surface_render_method'):
        m.surface_render_method = 'BLENDED'
    m.use_backface_culling = False
    p.inputs['Emission Strength'].default_value = 0.0
    if emit is not None:
        p.inputs['Emission Color'].default_value = (*srgb(emit), 1.0)
        p.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = (*color, 1.0 if alpha is None else alpha)
    return m

def new_obj(name, bm, material, coll):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    me.materials.append(material)
    return o

def P3(p, axis, a):
    if axis == 'y':
        return (p[0], a, p[1])
    if axis == 'x':
        return (a, p[0], p[1])
    return (p[0], p[1], a)

class Batch:
    def __init__(self):
        self.bms = {}
    def bm(self, key):
        if key not in self.bms:
            self.bms[key] = bmesh.new()
        return self.bms[key]
    def box(self, key, x0, x1, y0, y1, z0, z1):
        x0, x1 = min(x0, x1), max(x0, x1)
        y0, y1 = min(y0, y1), max(y0, y1)
        z0, z1 = min(z0, z1), max(z0, z1)
        M4 = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) \
            @ Matrix.Diagonal((max(x1 - x0, 1e-4), max(y1 - y0, 1e-4), max(z1 - z0, 1e-4), 1.0))
        bmesh.ops.create_cube(self.bm(key), size=1.0, matrix=M4)
    def boxm(self, key, M4):
        bmesh.ops.create_cube(self.bm(key), size=1.0, matrix=M4)
    def prism(self, key, poly, axis, a0, a1):
        bm = self.bm(key)
        v0 = [bm.verts.new(P3(p, axis, a0)) for p in poly]
        v1 = [bm.verts.new(P3(p, axis, a1)) for p in poly]
        bm.faces.new(v0)
        bm.faces.new(list(reversed(v1)))
        n = len(poly)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((v0[i], v0[j], v1[j], v1[i]))
    def sheared(self, key, plan, ztop, zbot):
        """Plan polygon (x, y) with top and bottom heights given as functions of (x, y)."""
        bm = self.bm(key)
        vt = [bm.verts.new((x, y, ztop(x, y))) for x, y in plan]
        vb = [bm.verts.new((x, y, zbot(x, y))) for x, y in plan]
        bm.faces.new(vt)
        bm.faces.new(list(reversed(vb)))
        n = len(plan)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((vt[i], vt[j], vb[j], vb[i]))
    def face(self, key, pts):
        bm = self.bm(key)
        bm.faces.new([bm.verts.new(p) for p in pts])
    def strip(self, key, a, b):
        bm = self.bm(key)
        va = [bm.verts.new(p) for p in a]
        vb = [bm.verts.new(p) for p in b]
        for i in range(len(a) - 1):
            bm.faces.new((va[i], va[i + 1], vb[i + 1], vb[i]))
    def cone(self, key, r0, r1, z0, z1, x, y, seg=12):
        M4 = Matrix.Translation((x, y, (z0 + z1) / 2))
        bmesh.ops.create_cone(self.bm(key), cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=z1 - z0, matrix=M4)
    def ico(self, key, r, xyz, sz=1.0):
        M4 = Matrix.Translation(xyz) @ Matrix.Diagonal((1.0, 1.0, sz, 1.0))
        bmesh.ops.create_icosphere(self.bm(key), subdivisions=1, radius=r, matrix=M4)
    def tube(self, key, pts, r0, r1, seg=8):
        """Swept round tube through 3D points, radius tapering r0 -> r1, capped."""
        bm = self.bm(key)
        rings = []
        n = len(pts)
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            a = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            u = t.cross(a).normalized()
            v = t.cross(u)
            r = r0 + (r1 - r0) * i / (n - 1)
            rings.append([bm.verts.new(p + r * (math.cos(2 * math.pi * k / seg) * u + math.sin(2 * math.pi * k / seg) * v)) for k in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for k in range(seg):
                bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    def flush(self, prefix, mats, coll):
        out = []
        for key, bm in self.bms.items():
            out.append(new_obj(f'{prefix}{key}', bm, mats[key], coll))
        self.bms = {}
        return out

def obox(B, key, a, b, n, w, t, shift=0.0):
    """Box from a to b, width w across, thickness t along normal n."""
    d = b - a
    L = d.length
    xa = d / L
    za = (n - xa * n.dot(xa)).normalized()
    ya = za.cross(xa)
    R = Matrix(((xa.x, ya.x, za.x, 0), (xa.y, ya.y, za.y, 0), (xa.z, ya.z, za.z, 0), (0, 0, 0, 1)))
    B.boxm(key, Matrix.Translation((a + b) / 2 + za * shift) @ R @ Matrix.Diagonal((L, w, t, 1.0)))

def rail(B, pts, h=1.1):
    """1.1 m glass balustrade with a white handrail along a 3D polyline (bottom points)."""
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        d = b - a
        n = Vector((-d.y, d.x, 0.0)).normalized()
        up = Vector((0, 0, h / 2))
        obox(B, 'glass', a + up, b + up, n, h, 0.03)
        up2 = Vector((0, 0, h + 0.03))
        obox(B, 'white', a + up2, b + up2, Vector((0, 0, 1)), 0.07, 0.06)

def arc(cx, cy, r, a0, a1, seg=6):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / seg)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / seg))) for i in range(seg + 1)]

def roof_plan(inset=0.0, y_land=Y_END):
    """L plan: full width to the opening, bow X -7.5 ... +15 to the tip with R 3 corners."""
    i = inset
    return ([(X_T0 + i, y_land), (X_H1 - i, y_land), (X_H1 - i, Y_TIP - 3.0)]
            + arc(X_H1 - 3.0, Y_TIP - 3.0, 3.0 - i, 0, 90)[1:]
            + arc(X_T1 + 3.0, Y_TIP - 3.0, 3.0 - i, 90, 180)
            + [(X_T1 + i, Y_OPEN - i), (X_T0 + i, Y_OPEN - i)])

def leafy_tree(B, x, y, z, h, rng):
    """Stand-in for LIBRARY leafy_tree: trunk and three faceted crown lobes."""
    B.cone('trunk', 0.035 * h, 0.025 * h, z, z + 0.5 * h, x, y, seg=6)
    for k in range(3):
        a = rng.uniform(0, 2 * math.pi)
        r = 0.22 * h
        B.ico('leaf', r, Vector((x + 0.12 * h * math.cos(a + 2.1 * k), y + 0.12 * h * math.sin(a + 2.1 * k), z + (0.62 + 0.08 * k) * h)), sz=0.85)

# ---------------------------------------------------------------- materials (design section 4)
def materials():
    return dict(
        white=mat('q12c_pearl_white', '#F2F2EE', 0.35, 0.2),
        concrete=mat('q12c_white_concrete', '#E6E5E0', 0.6),
        glass=mat('q12c_glass', '#BCD5E0', 0.05, 0.0, alpha=0.2),     # lighter than B: the glass side is the main view
        column=mat('q12c_tree_column', '#F4F4F0', 0.3),
        beam=mat('q12c_guideway', '#EDEFF0', 0.35),
        stator=mat('q12c_stator_band', '#D9DEE3', 0.4),
        cool=mat('q12c_light_cool', '#EEF6FF', 0.3, emit='#EEF6FF', strength=3.0),
        lawn=mat('q12c_lawn', '#79A85A', 0.9),
        stone=mat('q12c_paving_stone', '#E6E1D8', 0.7),
        floor=mat('q12c_hall_floor', '#E9E5DD', 0.7),
        warn=mat('q12c_platform_edge', '#F7F7F4', 0.5),
        grate=mat('q12c_drain_grate', '#8E9499', 0.6, 0.4),
        slit=mat('q12c_air_knife_slit', '#5A6066', 0.5),
        membrane=mat('q12c_field_membrane', '#BFE0FF', 0.2, 0.0, alpha=0.25),
        leaf=mat('q12c_leaf', '#6E9E4A', 0.8),
        trunk=mat('q12c_trunk', '#6B5440', 0.8),
        soil=mat('q12c_soil', '#6A5A48', 0.9),
        wood=mat('q12c_bench_wood', '#D8C4A2', 0.6),
        chair=mat('q12c_chair', '#DADDE0', 0.5),
    )

# ---------------------------------------------------------------- parts
def roof(B, rng):
    """16 deg slab, lawn, top platform with steps, stair band, S path, tip deck, opening deck, trees, rails."""
    B.sheared('white', roof_plan(0.0), lambda x, y: roof_top(y), lambda x, y: roof_bot(y))
    B.sheared('lawn', roof_plan(0.4, -34.0), lambda x, y: roof_top(y) + 0.05, lambda x, y: roof_top(y))
    # top platform and the steps down to the slope (14 x 0.17 / 0.30, full width west of the core)
    B.box('white', X_T0, X_H1, Y_END, -34.0, TOP_Z - 1.0, TOP_Z - 0.02)
    B.box('stone', X_T0 + 0.4, X_H1 - 0.4, Y_END, -34.0, TOP_Z - 0.02, TOP_Z)
    for k in range(14):
        y0, y1 = -34.0 + 0.3 * k, -34.0 + 0.3 * (k + 1)
        zt = TOP_Z - 0.17 * (k + 1)
        if zt <= roof_top(y1) + 0.02:
            break
        B.box('stone', X_T0 + 0.4, 8.8, y0, y1, roof_top(y1) - 0.1, zt)
    # stair band X +10.5 ... +13.0 from the tip deck to the core (tread 0.5, rise 0.143 = 16 deg)
    y = 47.0
    while y > -31.6:
        B.box('stone', 10.5, 13.0, y - 0.5, y, roof_top(y) - 0.1, roof_top(y - 0.5) + 0.02)
        y -= 0.5
    # S path 2.2 m wide through the lawn
    def xc(y):
        return -1.0 + 6.0 * math.sin(2 * math.pi * (y - 20.0) / 55.0)
    ys = [47.0 - 1.0 * k for k in range(77)] + [-29.8]
    L = [(xc(y) - 1.1, y, roof_top(y) + 0.07) for y in ys]
    R = [(xc(y) + 1.1, y, roof_top(y) + 0.07) for y in ys]
    B.strip('stone', L, R)
    # tip viewing deck (Y 47 ... 55) and opening viewing deck (Y 28.5 ... 31.71)
    tip = [(x, y) for x, y in roof_plan(0.4) if y >= 47.0 - 1e-6 and x >= X_T1]
    tip = [(X_H1 - 0.4, 47.0)] + [p for p in tip if p[1] > 47.0] + [(X_T1 + 0.4, 47.0)]
    B.sheared('stone', tip, lambda x, y: roof_top(y) + 0.08, lambda x, y: roof_top(y) + 0.03)
    B.sheared('stone', [(X_T0 + 0.4, 28.5), (X_T1, 28.5), (X_T1, Y_OPEN - 0.4), (X_T0 + 0.4, Y_OPEN - 0.4)],
              lambda x, y: roof_top(y) + 0.08, lambda x, y: roof_top(y) + 0.03)
    # trees in round planters (downslope side 0.6 m high), more on the -X half and toward the tip
    spots = [(-11.5, -24.0), (-6.0, -16.0), (3.0, -26.0), (-12.0, -8.0), (6.5, -6.0), (-6.5, 2.0), (-12.0, 12.0),
             (3.5, 10.0), (-11.5, 22.0), (6.5, 22.0), (-2.0, 36.0), (4.5, 40.0), (-3.5, 44.0), (7.5, 30.0)]
    for x, y in spots:
        d = x - xc(y)
        if abs(d) < 3.4:
            x = xc(y) + (3.4 if d >= 0 else -3.4)
        x = max(x, -12.6 if y < Y_OPEN else -4.8)
        x = min(x, 8.0)
        zt = roof_top(y + 2.0) + 0.6
        # bottom follows the slope inside the 1 m slab (a flat bottom poked 0.35 m through the ceiling on the uphill side)
        circ = [(x + 2.0 * math.cos(2 * math.pi * i / 20), y + 2.0 * math.sin(2 * math.pi * i / 20)) for i in range(20)]
        B.sheared('white', circ, lambda px, py, zt=zt: zt, lambda px, py: roof_top(py) - 0.1)
        B.cone('soil', 1.85, 1.85, zt - 0.08, zt - 0.02, x, y, seg=20)
        leafy_tree(B, x, y, zt - 0.05, rng.uniform(6.0, 8.0), rng)
    # rails on every roof edge (glass 1.1 m, white handrail); the end wall top is the land-side guard
    e = 0.2
    rail(B, [(X_T0 + e, -34.0, roof_top(-34.0)), (X_T0 + e, Y_OPEN - e, roof_top(Y_OPEN))])
    rail(B, [(X_T0 + e, Y_OPEN - e, roof_top(Y_OPEN)), (X_T1 + e, Y_OPEN - e, roof_top(Y_OPEN))])
    edge = [(x, y) for x, y in roof_plan(e) if y > Y_OPEN]
    rail(B, [(x, y, roof_top(y)) for x, y in [(X_T1 + e, Y_OPEN - e)] + list(reversed(edge))])
    rail(B, [(X_H1 - e, Y_TIP - 3.0, roof_top(Y_TIP - 3.0)), (X_H1 - e, -34.0, roof_top(-34.0))])
    for x in (X_T0 + e, X_H1 - e):
        rail(B, [(x, Y_END, TOP_Z), (x, -34.0, TOP_Z)])

def facades(B):
    """End wall, -X and +X glass with mullions, bow water side, opening frame, wet-zone partition, solid wedge."""
    # land end wall: solid white at both sides, glass in the middle, entrance X -4 ... +8 (h 6) with canopy
    B.box('white', X_T0, X_T1, Y_WALL0, Y_END, 0.0, WALL_TOP)
    B.box('white', 9.0, X_H1, Y_WALL0, Y_END, 0.0, WALL_TOP)
    B.box('white', X_T1, 9.0, Y_WALL0, Y_END, TOP_Z, WALL_TOP)
    yg = (Y_WALL0 + Y_END) / 2
    for x0, x1, z0, z1 in ((X_T1, -4.0, 0.0, TOP_Z), (8.0, 9.0, 0.0, TOP_Z), (-4.0, 8.0, 6.3, TOP_Z)):
        B.box('glass', x0, x1, yg - 0.02, yg + 0.02, z0, z1)
    B.box('white', -4.0, 8.0, yg - 0.25, yg + 0.25, 6.0, 6.3)
    for x in [X_T1 + 3.0 * k for k in range(1, 6)]:
        B.box('white', x - 0.075, x + 0.075, yg - 0.2, yg + 0.2, 0.0 if not (-4.0 < x < 8.0) else 6.3, TOP_Z)
    for x in (-4.0, -1.0, 2.0, 5.0, 8.0):
        B.box('white', x - 0.05, x + 0.05, yg - 0.1, yg + 0.1, 0.0, 6.0)
    B.box('white', -4.5, 8.5, -41.5, Y_WALL0, 6.0, 6.3)
    # -X glass: Z 0 (Y <= 18), channel part above the +0.5 upstand, up to the roof edge
    poly = [(Y_END, 0.0), (Y_CH, 0.0), (Y_CH, 0.5), (Y_OPEN, 0.5), (Y_OPEN, roof_bot(Y_OPEN)), (Y_END, roof_bot(Y_END))]
    B.face('glass', [(X_T0, y, z) for y, z in poly])
    for k in range(1, 24):
        y = Y_END + 3.0 * k
        if y >= Y_OPEN - 0.5:
            break
        B.box('white', X_T0 - 0.4, X_T0, y - 0.075, y + 0.075, 0.0 if y < Y_CH else 0.5, roof_bot(y))
    # +X glass to the hall end (Y 39.3), solid wedge beyond
    poly = [(Y_END, 0.0), (Y_HALL, 0.0), (Y_HALL, roof_bot(Y_HALL)), (Y_END, roof_bot(Y_END))]
    B.face('glass', [(X_H1, y, z) for y, z in poly])
    for k in range(1, 26):
        y = Y_END + 3.0 * k
        if y >= Y_HALL - 0.5:
            break
        B.box('white', X_H1, X_H1 + 0.4, y - 0.075, y + 0.075, 0.0, roof_bot(y))
    wedge_end = Y_TIP - 1.0 / SLOPE                               # roof underside reaches Z 0
    B.prism('white', [(Y_HALL, 0.0), (wedge_end, 0.0), (Y_HALL, roof_bot(Y_HALL))], 'x', X_T1, X_H1)
    # bow water side: upstand -2.6 -> +1.5, glass above to the roof edge (to the hall end)
    y_up = Y_TIP - 1.5 / SLOPE
    B.box('concrete', X_T1 - 0.3, X_T1, Y_OPEN, y_up, Z_WATER, 1.5)
    B.face('glass', [(X_T1, y, z) for y, z in ((Y_OPEN, 1.5), (Y_HALL, 1.5), (Y_HALL, roof_bot(Y_HALL)), (Y_OPEN, roof_bot(Y_OPEN)))])
    for y in (34.71, 37.71):
        B.box('white', X_T1 - 0.4, X_T1, y - 0.075, y + 0.075, 1.5, roof_bot(y))
    # white upright frame of the sea opening (lintel = roof edge)
    for x0, x1 in ((X_T0 - 0.4, X_T0 + 0.4), (X_T1 - 0.4, X_T1 + 0.4)):
        B.box('white', x0, x1, Y_OPEN - 0.3, Y_OPEN + 0.3, Z_WATER, roof_bot(Y_OPEN) + 0.01)
    # wet-zone partition at X -7.5 from the gate (Y 0) to the opening: above the deck, then the 1.5 m upstand
    top = [(y, roof_bot(y)) for y in (0.0, Y_OPEN)]
    bot = [(Y_OPEN, 1.5), (Y_CH, 1.5)] + [(y, path_z(y)) for y in reversed(ys_between(0.0, Y_CH, 1.0))]
    B.face('glass', [(X_T1, y, z) for y, z in top + bot])

def track(B):
    """Decks, equipment block, channel, beam with stator band and light slits, piers, trench, tunnel portal, gate."""
    # platform-section track deck and the curve deck (top = path), equipment block Y 8 ... 18 under it
    B.box('white', X_T0, X_PL0, Y_END, -2.0, 6.95, 7.95)
    B.prism('white', prof_poly(-2.0, Y_CH, 0.0, -1.0), 'x', X_T0, X_T1)
    eq = [(8.0, 0.0), (Y_CH, 0.0)] + [(y, path_z(y) - 1.0) for y in reversed(ys_between(8.0, Y_CH, 1.0))]
    B.prism('concrete', eq, 'x', X_T0, X_T1)
    for xa, xb in ((-14.6, -13.4), (-8.6, -7.9)):                  # drain grates both sides of the curve deck
        B.prism('grate', prof_poly(-2.0, Y_CH, 0.015, -0.01), 'x', xa, xb)
    # channel (water room): bottom Z -6, outer wall to +0.5, inner wall to +1.5, end wall at Y 18
    B.box('concrete', X_T0, X_T1, Y_CH, Y_OPEN, Z_CH - 0.4, Z_CH)
    B.box('concrete', X_T0 - 0.4, X_T0, Y_CH, Y_OPEN, Z_CH - 0.4, 0.5)
    B.box('concrete', X_T1, X_T1 + 0.4, Y_CH, Y_OPEN, Z_CH - 0.4, 1.5)
    B.box('concrete', X_T0, X_T1, Y_CH - 0.4, Y_CH, Z_CH - 0.4, 0.0)
    # guideway beam (2.2 x 1.6) where it is free: over the channel, in the water and in the trench
    B.prism('beam', prof_poly(Y_CH, K1Y, 0.0, -1.6), 'x', X_TC - 1.1, X_TC + 1.1)
    # beam top: pearl plate on the decks, grey 1.2 m stator band, two 0.06 m cool light slits (continuous)
    B.prism('beam', prof_poly(-37.2, Y_CH, 0.02, 0.0), 'x', X_TC - 1.1, X_TC + 1.1)
    B.prism('stator', prof_poly(-37.2, K1Y, 0.025, 0.005), 'x', X_TC - 0.6, X_TC + 0.6)
    for xa in (X_TC - 1.07, X_TC + 1.01):
        B.prism('cool', prof_poly(-37.2, K1Y, 0.025, 0.005), 'x', xa, xa + 0.06)
    # piers: channel (Y 22, 28) to the channel floor, water ramp (Y 38, 45) to the seabed
    for y, r, z0 in ((22.0, 0.5, Z_CH), (28.0, 0.5, Z_CH), (38.0, 0.6, Z_SEABED), (45.0, 0.6, Z_SEABED)):
        B.cone('concrete', r, r, z0, path_z(y) - 1.6, X_TC, y, seg=16)
    # seabed trench (white concrete U) and tunnel portal with the field membrane
    yk2 = K4Y + (K4Z - Z_SEABED) / TAN25                          # 51.87 beam top meets the seabed
    tb = [(y, path_z(y) - 1.6) for y in ys_between(yk2, K1Y, 1.0)]
    B.prism('concrete', tb + [(y, z - 0.6) for y, z in reversed(tb)], 'x', -15.0, -7.0)
    wall = [(yk2, Z_SEABED), (K1Y, Z_SEABED)] + [(y, z - 0.6) for y, z in reversed(tb)]
    for xa, xb in ((-15.0, -14.4), (-7.6, -7.0)):
        B.prism('concrete', wall, 'x', xa, xb)
    zb = path_z(K1Y) - 2.2
    for xa, xb in ((-15.0, -14.2), (-7.8, -7.0)):
        B.box('white', xa, xb, K1Y, 65.0, zb, -10.8)
    B.box('white', -15.0, -7.0, K1Y, 65.0, -12.0, -10.8)
    ym = (K1Y + 65.0) / 2
    B.face('membrane', [(-14.2, ym, zb), (-7.8, ym, zb), (-7.8, ym, -12.0), (-14.2, ym, -12.0)])
    for a, b in (((-14.2, zb), (-14.2, -12.0)), ((-7.8, zb), (-7.8, -12.0)), ((-14.2, -12.0), (-7.8, -12.0))):
        B.box('cool', min(a[0], b[0]) - 0.03, max(a[0], b[0]) + 0.03, ym - 0.03, ym + 0.03, min(a[1], b[1]) - 0.03, max(a[1], b[1]) + 0.03)
    # buffer stop
    B.box('white', X_TC - 1.6, X_TC + 1.6, Y_END, -37.2, 7.95, 9.2)
    B.box('cool', X_TC - 1.4, X_TC + 1.4, -37.21, -37.19, 8.9, 8.96)
    # water-cut gate at Y 0: columns inner faces X -14.0 / -8.0, clear 6.0 x 5.6, frame 0.6
    zg = path_z(0.0)
    for xa, xb in ((-14.6, -14.0), (-8.0, -7.4)):
        B.box('white', xa, xb, -0.5, 0.5, zg, zg + 6.2)
    B.box('white', -14.6, -7.4, -0.5, 0.5, zg + 5.6, zg + 6.2)
    for x in (-14.0, -8.0):                                        # air-knife slits on the inner faces
        for dy in (-0.32, 0.32):
            B.box('slit', x - 0.01, x + 0.01, dy - 0.015, dy + 0.015, zg + 0.3, zg + 5.4)

def interior(B, rng):
    """Floors, platform, platform-door fixed panels, lift island, end core and bridge, tree columns, furniture."""
    # floors (finish +0.02 so nothing lies on the base slab top)
    B.box('floor', X_T1, X_H1, Y_END, Y_HALL, -0.3, 0.02)
    B.box('floor', X_T0, X_T1, Y_END, 8.0, -0.3, 0.02)
    # platform with its track-side edge beam, edge strip, fixed platform-door panels and top frame
    B.box('white', X_PL0, X_PL1, -36.5, -1.5, Z_PL - 0.5, Z_PL - 0.02)
    B.box('stone', X_PL0, X_PL1, -36.5, -1.5, Z_PL - 0.02, Z_PL)
    B.box('white', X_PL0, X_PL0 + 0.6, -36.5, -1.5, 6.95, Z_PL - 0.5)
    B.box('warn', -8.45, -8.15, -36.5, -1.5, Z_PL, Z_PL + 0.006)
    edges = [-36.5] + [v for c in PSD_Y for v in (c - 0.8, c + 0.8)] + [-1.5]
    for y0, y1 in zip(edges[0::2], edges[1::2]):
        B.box('glass', -8.60, -8.56, y0, y1, Z_PL, Z_PL + 1.6)
    # posts and top frame stay behind the door line X -8.60 (design: ring max 2.15 -> 0.25 m to the doors)
    for y0 in edges[0::2]:
        B.box('white', -8.60, -8.52, y0 - 0.04, y0 + 0.04, Z_PL, Z_PL + 1.6)
    B.box('white', -8.60, -8.48, -36.5, -1.5, Z_PL + 1.6, Z_PL + 1.72)
    # +X platform edge rail (open at the lift-island landing, Y -30 ... -26)
    rail(B, [(X_PL1 - 0.05, -36.5, Z_PL), (X_PL1 - 0.05, -30.0, Z_PL)])
    rail(B, [(X_PL1 - 0.05, -26.0, Z_PL), (X_PL1 - 0.05, -1.5, Z_PL)])
    # lift island X -1.8 ... +3.2: two escalators (1.2 m, 30 deg) and a 2.4 m stair, landing at Y -30 ... -24.45
    run = Z_PL / math.tan(math.radians(30))
    y_bot, y_top = -8.0, -8.0 - run
    for xa, xb, key in ((-1.8, -0.6, 'white'), (-0.6, 1.8, 'stone'), (1.8, 3.0, 'white')):
        B.prism(key, [(y_bot, 0.02), (y_top, Z_PL), (y_top, Z_PL - 0.8), (y_bot, -0.78)], 'x', xa, xb)
    for x in (-1.8, -0.6, 1.8, 3.0):
        rail(B, [(x, y_bot, 0.02), (x, y_top, Z_PL)], h=1.0)
    B.box('white', -1.8, 3.2, -30.0, y_top, Z_PL - 0.5, Z_PL)
    B.box('white', X_PL1, -1.8, -30.0, -26.0, Z_PL - 0.5, Z_PL)
    # end core (glass lift + stair) and the end bridge to the platform end
    B.box('glass', 9.0, X_H1, Y_END, -32.0, 0.0, WALL_TOP)
    for z in (0.0, Z_PL, TOP_Z):
        B.box('white', 8.95, X_H1, Y_END, -31.95, z - 0.3, z)
    B.box('white', X_PL1, 9.0, -37.5, -34.5, Z_PL - 0.4, Z_PL)
    for y in (-37.45, -34.55):
        rail(B, [(X_PL1, y, Z_PL), (9.0, y, Z_PL)])
    # tree columns: trunk 1.2 -> 0.8, four branches at 65 % (40 deg off vertical); Y branches meet as pointed arches
    s40, c40 = math.sin(math.radians(40)), math.cos(math.radians(40))
    for x in COL_X:
        heads = []
        for y in COL_Y:
            h = roof_bot(y)
            zb = 0.65 * h
            B.cone('column', 0.6, 0.4, 0.02, zb, x, y, seg=16)
            heads.append(Vector((x, y, zb)))
            for sx in (-1, 1):                                    # X branches straight to the roof underside
                L = (roof_bot(y) - zb) / c40
                B.tube('column', [Vector((x, y, zb)), Vector((x + sx * L * s40, y, roof_bot(y)))], 0.36, 0.26)
        for i, p in enumerate(heads):
            for sy in (-1, 1):
                j = i + sy
                if 0 <= j < len(heads):
                    q = heads[j]
                    ym = (p.y + q.y) / 2
                    apex = Vector((x, ym, roof_bot(ym) - 0.05))
                else:
                    ym = p.y + sy * 6.0
                    apex = Vector((x, ym, roof_bot(ym) - 0.05))
                ctrl = p + Vector((0, sy * s40, c40)) * (0.55 * (apex.z - p.z) / c40)
                pts = [(1 - t) ** 2 * p + 2 * (1 - t) * t * ctrl + t ** 2 * apex for t in [k / 10 for k in range(11)]]
                B.tube('column', pts, 0.36, 0.24)
    # furniture: benches in the hall and in the lounge under the track (facing the -X glass), cafe, indoor trees
    for y in (-14.0, -2.0, 10.0, 22.0):
        for x in (1.5, 10.5):
            B.box('wood', x - 1.0, x + 1.0, y - 0.25, y + 0.25, 0.02, 0.47)
    for y in (-30.0, -20.0, -10.0, 0.0):
        B.box('wood', -13.4, -12.9, y - 1.2, y + 1.2, 0.02, 0.47)
    for x, y in ((10.0, 30.0), (12.5, 27.5), (10.0, 25.0), (12.5, 33.0)):
        B.cone('white', 0.42, 0.42, 0.74, 0.78, x, y, seg=16)
        B.cone('white', 0.05, 0.05, 0.02, 0.74, x, y, seg=6)
        for a in (0.0, math.pi):
            B.box('chair', x + 0.7 * math.cos(a) - 0.22, x + 0.7 * math.cos(a) + 0.22, y - 0.22, y + 0.22, 0.02, 0.47)
    for x, y in ((1.5, -26.0), (10.5, -20.0), (1.5, 4.0), (10.5, 16.0), (1.0, 30.0)):
        B.cone('white', 0.7, 0.6, 0.02, 0.6, x, y, seg=12)
        leafy_tree(B, x, y, 0.6, 3.2, rng)

def base(B):
    """White base band over the water (top 0, bottom -1.6), shore walk with its rail, piles to the seabed."""
    plan = ([(X_T0, 0.0), (X_W1, 0.0), (X_W1, Y_TIP), (X_T1 + 3.0, Y_TIP)]
            + arc(X_T1 + 3.0, Y_TIP - 3.0, 3.0, 90, 180)[1:] + [(X_T1, Y_CH), (X_T0, Y_CH)])
    B.sheared('concrete', plan, lambda x, y: 0.0, lambda x, y: -1.6)
    B.box('stone', X_H1, X_W1, 0.0, Y_TIP, 0.0, 0.02)
    rail(B, [(X_W1 - 0.1, 0.0, 0.02), (X_W1 - 0.1, Y_TIP - 0.1, 0.02), (X_H1 + 0.1, Y_TIP - 0.1, 0.02)])
    for y in (6.0, 18.0, 30.0, 42.0, 53.0):
        for x in (-12.0, -3.0, 6.0, 16.5):
            if x < X_T1 and y > Y_CH - 1.0:
                continue
            B.cone('concrete', 0.75, 0.75, Z_SEABED, -1.6, x, y, seg=16)

def dynamic_nodes(M, root):
    out = []
    # gate light: light-blue band round the inside of the water-cut gate (own material instance)
    bm = bmesh.new()
    zg = path_z(0.0)
    for x0, x1, z0, z1 in ((-14.0, -13.97, zg + 0.2, zg + 5.4), (-8.03, -8.0, zg + 0.2, zg + 5.4), (-14.0, -8.0, zg + 5.57, zg + 5.6)):
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(((x0 + x1) / 2, 0.0, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, 0.15, z1 - z0, 1.0)))
    o = new_obj('q12c_gate_light', bm, mat('q12c_gate_light_mat', '#BFE0FF', 0.3, emit='#BFE0FF', strength=2.5), root)
    out.append(o)
    # platform-door leaves, closed: a opens toward -Y, b toward +Y
    for name, side in (('q12c_psd_leaves_a', -1), ('q12c_psd_leaves_b', 1)):
        bm = bmesh.new()
        for c in PSD_Y:
            y0, y1 = (c - 0.8, c) if side < 0 else (c, c + 0.8)
            bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((-8.5, (y0 + y1) / 2, Z_PL + 0.8)) @ Matrix.Diagonal((0.04, 0.78, 1.55, 1.0)))
        out.append(new_obj(name, bm, mat('q12c_psd_leaf', '#C9DFE8', 0.05, 0.0, alpha=0.32), root))
    # channel water surface (switchable)
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((X_T0, Y_CH, Z_WATER), (X_T1, Y_CH, Z_WATER), (X_T1, Y_OPEN, Z_WATER), (X_T0, Y_OPEN, Z_WATER))]
    bm.faces.new(v)
    out.append(new_obj('q12c_water_channel', bm, mat('q12c_channel_water', '#4E9AAE', 0.05, 0.0, alpha=0.55), root))
    # foam on the open water where the train breaks the surface (runtime drives the opacity; shown in the reference pose)
    bm = bmesh.new()
    rng = random.Random(7)
    ring = []
    for i in range(28):                                            # ragged outline round the breaking band
        a = 2 * math.pi * i / 28
        rx, ry = 3.6 * (1 + rng.uniform(-0.18, 0.12)), 7.0 * (1 + rng.uniform(-0.12, 0.1))
        ring.append(bm.verts.new((rx * math.cos(a), ry * math.sin(a), 0.0)))
    bm.faces.new(ring)
    o = new_obj('q12c_foam', bm, mat('q12c_foam_mat', '#F4F8FA', 0.6, 0.0, alpha=0.7), root)
    o.location = (X_TC, 38.0, Z_WATER + 0.02)
    out.append(o)
    # drip-stream template: 0.3 x 1.0 m upright quad, origin at the top middle, dense at the top fading down
    # (vertex-colour alpha 1 -> 0); hidden: the runtime instances it under the cars (8 a side per car)
    old = bpy.data.meshes.get('q12c_drip_stream')
    if old:                                            # a rebuild would otherwise name the new mesh .001
        old.name = 'q12c_drip_stream_old'
    me = bpy.data.meshes.new('q12c_drip_stream')
    me.from_pydata([(-0.15, 0, 0), (0.15, 0, 0), (0.15, 0, -1.0), (-0.15, 0, -1.0)], [], [(0, 1, 2, 3)])
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    rgb = srgb('#EAF4F8')                              # colour and alpha both in COLOR_0, so the glTF keeps the fade
    col.data.foreach_set('color', [*rgb, 1, *rgb, 1, *rgb, 0, *rgb, 0])
    dm = bpy.data.materials.get('q12c_drip_mat') or bpy.data.materials.new('q12c_drip_mat')
    dm.use_nodes = True
    nt = dm.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*srgb('#EAF4F8'), 1.0)
    bsdf.inputs['Roughness'].default_value = 0.2
    bsdf.inputs['Emission Color'].default_value = (*srgb('#EEF6FF'), 1.0)   # lit streaks read against the grey backdrop
    bsdf.inputs['Emission Strength'].default_value = 0.8
    att = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None) or nt.nodes.new('ShaderNodeVertexColor')
    att.layer_name = 'Col'
    nt.links.new(att.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(att.outputs['Alpha'], bsdf.inputs['Alpha'])
    if hasattr(dm, 'surface_render_method'):
        dm.surface_render_method = 'BLENDED'
    dm.use_backface_culling = False
    me.materials.append(dm)
    o = bpy.data.objects.new('q12c_drip_stream', me)
    root.objects.link(o)
    o.hide_render = o.hide_viewport = True
    out.append(o)
    # path key points (v1.1 K8 / K9), not rendered
    yk2 = K4Y + (K4Z - Z_SEABED) / TAN25
    K = {0: 126.90, 1: K1Y, 2: yk2, 3: Y_OPEN, 4: K4Y, 5: 9.08, 7: -2.0, 8: -27.0, 9: -37.2}
    for k, y in K.items():
        z = path_z(y) if k != 5 else 7.95
        e = bpy.data.objects.new(f'q12c_path_k{k}', None)
        e.location = (X_TC, y, z)
        e.empty_display_size = 1.0
        root.objects.link(e)
        out.append(e)
    e = bpy.data.objects.new('q12c_path_k6', None)
    e.location = (X_TC, -2.0, 7.95 - R_VC)
    root.objects.link(e)
    out.append(e)
    return out

# ---------------------------------------------------------------- build
def build():
    root = get_coll(COLL)
    clear_coll(root)
    M = materials()
    rng = random.Random(25)
    B = Batch()
    roof(B, rng)
    facades(B)
    track(B)
    interior(B, rng)
    base(B)
    B.flush('q12c_', M, root)
    dynamic_nodes(M, root)
    bpy.context.view_layer.update()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    tris = 0
    for o in root.objects:
        if o.type != 'MESH':
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('objects', len(root.objects), 'tris', tris, 'bounds', tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi))
    import os
    n, sp = write_path_json(os.path.join(os.path.dirname(bpy.data.filepath), 'q12c_train_path.json'))
    print('path json points', n, 's_portal', sp, 's_water', round(s_at_y(Y_OPEN), 2), 's_gate', round(s_at_y(0.0), 2))
    print('K4', round(K4Y, 2), round(K4Z, 2), 'water crossing', round(K4Y + (K4Z - Z_WATER) / TAN25, 2),
          'gate deck', round(path_z(0.0), 2), 'roof bot at opening', round(roof_bot(Y_OPEN), 2), 'top roof', round(roof_top(Y_END), 2))

def write_path_json(path):
    """q12c_train_path.json (design section 5, v1.1 s values): every 0.5 m from K9 to K0, relative to the GLB root."""
    import json
    s0, s1 = s_at_y(-37.2), 165.73
    pts = []
    ss = [s0 + 0.5 * i for i in range(int((s1 - s0) / 0.5) + 1)]
    if s1 - ss[-1] > 1e-6:
        ss.append(s1)                                   # end exactly on K0
    for s in ss:
        y, z, a = pose_at(s)
        pts.append({'s': round(s, 3), 'blender': [X_TC, round(y, 4), round(z, 4)], 'three': [X_TC, round(z, 4), round(-y, 4)],
                    'slope_deg': round(math.degrees(a), 3)})
    data = {'about': 'Q12-C sea-ramp station train path (Q12-C_Design.md v1.1). s = 0: lead-car centre stopped at K8; '
                     'seaward positive; car k centre at s_lead + 10k; front faces decreasing s, nose up by slope_deg. '
                     'Cars whose centre is past s_portal are inside the tunnel (hidden).',
            'car_gap': 10.0, 's_portal': round(s_at_y(K1Y), 3), 's_water': round(s_at_y(Y_OPEN), 3),
            's_gate': round(s_at_y(0.0), 3), 's_k4': round(S_K4, 3), 's_k7': S_FLAT,
            'keys': {f'K{k}': round(s_at_y(y), 3) for k, y in ((9, -37.2), (8, -27.0), (7, -2.0), (4, K4Y), (3, Y_OPEN), (1, K1Y))},
            'points': pts}
    with open(path, 'w') as f:
        json.dump(data, f, indent=1)
    return len(pts), data['s_portal']

def setup_view():
    sc = bpy.context.scene
    stage = get_coll('Q12C_stage')
    def cam(name, loc, tgt, vfov=None, lens=None):
        c = bpy.data.objects.get(name)
        if c is None:
            c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
            stage.objects.link(c)
        c.location = loc
        c.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        if lens:
            c.data.sensor_fit = 'HORIZONTAL'
            c.data.sensor_width = 36.0
            c.data.lens = lens
        else:
            c.data.sensor_fit = 'VERTICAL'
            c.data.angle = math.radians(vfov)
        c.data.clip_end = 2000
        return c
    # v1.1 table camera kept as CAM_main_doc; CAM_main is closer and a little higher so the roof lawn reads (as in the reference)
    cam('CAM_main_doc', (-150.0, 8.0, 4.0), (-11.0, 8.0, -1.0), lens=35)
    main = cam('CAM_main', (-118.0, 12.0, 16.0), (-11.0, 8.0, 3.0), lens=35)
    cam('CAM_common', (-75.0, -260.0, 156.0), (0.0, 0.0, 0.0), 40)
    cam('CAM_closeA', (-30.0, 48.0, -1.0), (-11.0, 31.7, 1.5), 50)               # opening seen from the open water
    cam('CAM_closeB', (-24.0, -20.0, 10.5), (-6.0, -17.0, 10.0), 55)             # platform behind the -X glass
    cam('CAM_roof', (40.0, 75.0, 30.0), (0.0, 0.0, 10.0), 45)
    sun = bpy.data.objects.get('SUN_q12c')
    if sun is None:
        sun = bpy.data.objects.new('SUN_q12c', bpy.data.lights.new('SUN_q12c', 'SUN'))
        stage.objects.link(sun)
    sun.data.energy = 4.5
    sun.data.angle = math.radians(3)
    sun.rotation_euler = (math.radians(50), 0.0, math.radians(-135))   # from the sea-left front, like the reference
    # review-only translucent sea (design section 4: not exported); hidden by default
    sea = bpy.data.objects.get('REVIEW_sea')
    if sea is None:
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0)
        me = bpy.data.meshes.new('REVIEW_sea')
        bm.to_mesh(me)
        bm.free()
        sea = bpy.data.objects.new('REVIEW_sea', me)
        stage.objects.link(sea)
        me.materials.append(mat('REVIEW_sea_mat', '#3E86A8', 0.08, 0.0, alpha=0.45))
    sea.location = (0.0, 75.0, Z_WATER - 0.01)
    sea.scale = (90.0, 75.0, 1.0)
    sea.hide_render = sea.hide_viewport = True
    sc.camera = main
    sc.render.resolution_x, sc.render.resolution_y = 1024, 768
    w = sc.world or bpy.data.worlds.new('World')
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (*srgb('#C9D3DA'), 1.0)
    bg.inputs['Strength'].default_value = 0.55

if __name__ == '__main__':
    setup_view()
    build()
