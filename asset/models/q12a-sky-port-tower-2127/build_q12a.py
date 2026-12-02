# Q12-A sky-port tower station (Q12-A_Design.md v1.1, 80 m) — rebuild script.
# Run inside Blender (Blender MCP): exec(compile(open(p).read(), p, 'exec'), {'__name__': '__main__'})
# Blender Z up, metres. Origin = quay-line centre at shore paving level; +Y sea, -Y land (Q12_COMMON section 2).
# v1.0 numbers from the design doc are multiplied by S = 0.8, except human-scale parts (railings, doors, furniture).
import bpy, bmesh, math
from mathutils import Vector

S = 0.8
SQ3 = math.sqrt(3.0)
SIDE = 36.0 * S                      # sharp-corner side 28.8
R = 4.0 * S                          # corner radius 3.2
INR = SIDE / (2 * SQ3)               # inradius 8.314
T0 = Vector((0.0, -22.0 * S))        # tower centre (0, -17.6)
CD = 2 * (INR - R)                   # arc-centre distance from T0, 10.228
CORNER_ANG = {'A': -90.0, 'C': 30.0, 'B': 150.0}
ARC_C = {k: T0 + CD * Vector((math.cos(math.radians(a)), math.sin(math.radians(a)))) for k, a in CORNER_ANG.items()}
FLAT_HALF = (SIDE - 2 * R * SQ3) / 2  # 8.858

Z_BODY0 = 16.0 * S    # 12.8 tower body starts (top of the skirt flare)
Z_TOP = 100.0 * S     # 80.0 top edge
Z_FLARE = 10.6 * S    # 8.48 bottom of the flare
Z_CEIL = 10.0 * S     # 8.0 hall ceiling
FLARE = 1.5 * S       # 1.2
ROOF_INSET = 2.8 * S  # 2.24
ROOF_DROP = 0.6 * S   # 0.48

def LN(n):            # floor level of L01..L12
    return (18.0 + 6.0 * (n - 1)) * S

DOCK_H = 8.0 * S      # 6.4
BERTH_W = 8.4 * S     # 6.72
GARDEN_W = 4.2 * S    # 3.36
BERTH_D = 6.0 * S     # 4.8
GARDEN_D = 4.0 * S    # 3.2
DECK_DROP = 0.45 * S  # 0.36
LIP_OUT = 1.2 * S     # 0.96
# Rails and cradles fitted to the station pod (city air pod, build_q12a_citypod.py; owner 2026-12-02 「滑橇←調整する」):
# skids at +-2.6 x K = +-0.707, 1.223 m half-length; docked at depth 2.25 their rear ends are at depth 3.473.
RAIL_U = 0.707            # rail centres under the skids (was +-0.6)
CRADLE_D = (3.49, 3.89)   # cradles 17 mm behind the skid ends (was 3.88-4.28, 0.4 m short of the skids)
CRADLE_TOP = 0.12         # above the deck: 35 mm under the keel (keel bottom deck + 0.155)
WIN_H = 6.0 * S       # 4.8
WIN_D = 2.4 * S       # 1.92

# u spans (v1.0 x S). F1/F2: u runs from corner A towards B/C; F3: from B towards C.
U12 = dict(garden=(-10.072, -5.872), berth=(-5.872, 2.528), window=(3.728, 9.128))
U3 = dict(berth=(-4.2, 4.2), gardenB=(-8.4, -4.2), gardenC=(4.2, 8.4), windowC=(5.128, 9.128), windowB=(-9.128, -5.128))
FLOORS = [  # (n, dock face, F3 garden side, window face, F3 window side)
    (1, 'F3', 'B', 'F2', None), (2, 'F1', None, 'F3', 'C'), (3, 'F2', None, 'F1', None),
    (4, 'F3', 'C', 'F2', None), (5, 'F1', None, 'F3', 'B'), (6, 'F2', None, 'F1', None),
    (7, 'F3', 'B', 'F2', None), (8, 'F1', None, 'F3', 'C'), (9, 'F2', None, 'F1', None),
    (10, 'F3', 'C', 'F2', None), (11, 'F1', None, 'F3', 'B'), (12, 'F2', None, 'F1', None),
]
FACES = {'F1': (210.0, 'A', 'B'), 'F2': (-30.0, 'A', 'C'), 'F3': (90.0, 'B', 'C')}

def corner_pt(k):
    a = math.radians(CORNER_ANG[k])
    return T0 + (2 * INR) * Vector((math.cos(a), math.sin(a)))

def face_frame(f):
    nang, a, b = FACES[f]
    n = Vector((math.cos(math.radians(nang)), math.sin(math.radians(nang))))
    t = (corner_pt(b) - corner_pt(a)).normalized()
    return n, t, T0 + INR * n

def fpt(f, u, depth):
    """Plan point on face f: u along the face, depth into the tower (negative = outside)."""
    n, t, m = face_frame(f)
    return m + t * u - n * depth

# ---------------------------------------------------------------- scene helpers
COLL = 'Q12A_sky_port_tower'
CUT = 'Q12A_cutters'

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
        if m is not None and getattr(m, 'users', 1) == 0:
            if isinstance(m, bpy.types.Mesh):
                bpy.data.meshes.remove(m)

def mat(name, color, rough=0.4, metal=0.0, alpha=None, emit=None, strength=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1.0)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if alpha is not None:
        p.inputs['Alpha'].default_value = alpha
        if hasattr(m, 'surface_render_method'):
            m.surface_render_method = 'BLENDED'
        m.use_backface_culling = False
    if emit is not None:
        p.inputs['Emission Color'].default_value = (*emit, 1.0)
        p.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = (*color, alpha if alpha is not None else 1.0)
    return m

def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def new_obj(name, bm, material, coll):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if material:
        me.materials.append(material)
    return o

def loop_pts(off, seg=12):
    pts = []
    for k in ('A', 'C', 'B'):
        c = ARC_C[k]
        a = CORNER_ANG[k]
        for i in range(seg + 1):
            phi = math.radians(a - 60 + 120 * i / seg)
            pts.append(c + (R + off) * Vector((math.cos(phi), math.sin(phi))))
    return pts

def loft(name, rings, material, coll, cap0=True, cap1=True, seg=12):
    """rings: list of (offset, z). Closed side surface through the rounded-triangle loops."""
    bm = bmesh.new()
    loops = []
    for off, z in rings:
        loops.append([bm.verts.new((p.x, p.y, z)) for p in loop_pts(off, seg)])
    for la, lb in zip(loops, loops[1:]):
        N = len(la)
        for i in range(N):
            j = (i + 1) % N
            bm.faces.new((la[i], la[j], lb[j], lb[i]))
    if cap0:
        bm.faces.new(list(reversed(loops[0])))
    if cap1:
        bm.faces.new(loops[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    if cap0 and cap1:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj(name, bm, material, coll)

def box(name, size, center, rot_z, material, coll):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o = new_obj(name, bm, material, coll)
    o.location = center
    o.rotation_euler = (0, 0, rot_z)
    return o

def face_box(name, f, u0, u1, d0, d1, z0, z1, material, coll):
    """Box aligned with face f: u0..u1 along the face, d0..d1 depth (negative = outside), z0..z1."""
    n, t, m = face_frame(f)
    c2 = fpt(f, (u0 + u1) / 2, (d0 + d1) / 2)
    return box(name, (u1 - u0, d1 - d0, z1 - z0), (c2.x, c2.y, (z0 + z1) / 2), math.atan2(t.y, t.x), material, coll)

def cylinder(name, r, z0, z1, xy, material, coll, seg=32):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0)
    o = new_obj(name, bm, material, coll)
    o.location = (xy[0], xy[1], (z0 + z1) / 2)
    return o

def rr_profile(u0, u1, z0, z1, radii, seg=6):
    """Rounded rectangle in (u, z), CCW from bottom-left; radii = (bottom-left, bottom-right, top-right, top-left)."""
    bl, br, tr, tl = radii
    pts = []
    def arc(cu, cz, r, a0):
        if r <= 0:
            pts.append((cu, cz))
            return
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cu + r * math.cos(a), cz + r * math.sin(a)))
    arc(u0 + bl, z0 + bl, bl, 180) if bl > 0 else pts.append((u0, z0))
    arc(u1 - br, z0 + br, br, 270) if br > 0 else pts.append((u1, z0))
    arc(u1 - tr, z1 - tr, tr, 0) if tr > 0 else pts.append((u1, z1))
    arc(u0 + tl, z1 - tl, tl, 90) if tl > 0 else pts.append((u0, z1))
    return pts

def face_prism(name, f, prof, d0, d1, material, coll):
    """Extrude a (u, z) profile on face f from depth d0 to d1."""
    bm = bmesh.new()
    rings = []
    for d in (d0, d1):
        ring = []
        for u, z in prof:
            p = fpt(f, u, d)
            ring.append(bm.verts.new((p.x, p.y, z)))
        rings.append(ring)
    N = len(prof)
    for i in range(N):
        j = (i + 1) % N
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[1])))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj(name, bm, material, coll)

def sdf_tower(p):
    """Signed plan distance to the rounded-triangle outline (negative inside; exact on the flat faces)."""
    d = -1e9
    for f in FACES:
        n, t, m = face_frame(f)
        d = max(d, n.dot(Vector((p.x, p.y)) - m))
    return d

def assign_inner(o, inner_mat, zmin, zmax):
    """Faces inside the outline (recess walls, floors, ceilings) get the soft interior white."""
    me = o.data
    shell = next((m for m in me.materials if m is not None), None)
    me.materials.clear()          # booleans leave empty slots from the cutters
    me.materials.append(shell)
    me.materials.append(inner_mat)
    idx = 1
    for poly in me.polygons:
        poly.material_index = 0
    for poly in me.polygons:
        c = poly.center
        if zmin < c.z < zmax and sdf_tower(c) < -0.05:
            poly.material_index = idx

def apply_booleans(o, cutter_coll):
    # One EXACT difference per cutter: the collection operand silently skipped overlapping cutters (garden + berth).
    for c in list(cutter_coll.objects):
        mod = o.modifiers.new('cut', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.operand_type = 'OBJECT'
        mod.object = c
        mod.solver = 'EXACT'
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        old = o.data
        o.modifiers.remove(mod)
        o.data = me
        bpy.data.meshes.remove(old)

# ---------------------------------------------------------------- docks
from mathutils import Matrix

R_TOP = 1.0 * S       # 0.8 opening top corners
R_BOT = 0.2           # small bottom fillet (deck and lawn stay flat)
DYNAMIC = {6: 'f2l06', 12: 'f2l12'}   # docks with runtime guide lights (design section 5)

def dock_spans(dock, gside):
    if dock == 'F3':
        b0, b1 = U3['berth']
        g0, g1 = U3['gardenB'] if gside == 'B' else U3['gardenC']
    else:
        b0, b1 = U12['berth']
        g0, g1 = U12['garden']
    b0, b1, g0, g1 = b0 * S, b1 * S, g0 * S, g1 * S
    return b0, b1, g0, g1, g1 <= b0 + 1e-6

def window_span(wface, wside):
    if wface == 'F3':
        w0, w1 = U3['windowC'] if wside == 'C' else U3['windowB']
    else:
        w0, w1 = U12['window']
    return w0 * S, w1 * S

class Batch:
    """Accumulate many small parts into one mesh per key (material), so the scene stays light."""
    def __init__(self):
        self.bms = {}
    def bm(self, key):
        if key not in self.bms:
            self.bms[key] = bmesh.new()
        return self.bms[key]
    def fbox(self, key, f, u0, u1, d0, d1, z0, z1):
        n, t, m = face_frame(f)
        c2 = fpt(f, (u0 + u1) / 2, (d0 + d1) / 2)
        M4 = Matrix.Translation((c2.x, c2.y, (z0 + z1) / 2)) @ Matrix.Rotation(math.atan2(t.y, t.x), 4, 'Z') \
            @ Matrix.Diagonal((max(u1 - u0, 1e-4), max(d1 - d0, 1e-4), max(z1 - z0, 1e-4), 1.0))
        bmesh.ops.create_cube(self.bm(key), size=1.0, matrix=M4)
    def fbox_xy(self, key, xy, sx, sy, z0, z1):
        M4 = Matrix.Translation((xy[0], xy[1], (z0 + z1) / 2)) @ Matrix.Diagonal((sx, sy, z1 - z0, 1.0))
        bmesh.ops.create_cube(self.bm(key), size=1.0, matrix=M4)
    def cyl(self, key, r, z0, z1, xy, seg=8):
        M4 = Matrix.Translation((xy.x, xy.y, (z0 + z1) / 2))
        bmesh.ops.create_cone(self.bm(key), cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0, matrix=M4)
    def ico(self, key, r, xyz, sz=1.0):
        M4 = Matrix.Translation(xyz) @ Matrix.Diagonal((1.0, 1.0, sz, 1.0))
        bmesh.ops.create_icosphere(self.bm(key), subdivisions=1, radius=r, matrix=M4)
    def flush(self, prefix, mats, coll):
        out = []
        for key, bm in self.bms.items():
            out.append(new_obj(f'{prefix}{key}', bm, mats[key], coll))
        self.bms = {}
        return out

def tree(B, xy, z, h):
    """Simple tree: trunk and a faceted crown (crown 60 % of the height)."""
    B.cyl('trunk', 0.06 * h / 2.0, z, z + 0.45 * h, xy, seg=6)
    B.ico('leaf', 0.30 * h, Vector((xy.x, xy.y, z + 0.66 * h)), sz=1.15)

def dock_fittings(n, dock, gside, M, root, B, dyn):
    L = LN(n)
    b0, b1, g0, g1, glow = dock_spans(dock, gside)
    uc = (b0 + b1) / 2
    deck = L - DECK_DROP
    key_dyn = DYNAMIC.get(n) if dock == 'F2' else None
    def light(part, f, *a):      # dynamic docks get their own guide-light nodes
        if key_dyn:
            dyn.setdefault(f'q12a_guide_{key_dyn}_{part}', Batch()).fbox('light_blue', f, *a)
        else:
            B.fbox('light_blue', f, *a)
    # berth: lip, deck, rails with light dots, cradles, top light strip
    B.fbox('deck', dock, b0, b1, -LIP_OUT, 0.0, deck - 0.3, deck)
    B.fbox('deck', dock, b0 + R_BOT, b1 - R_BOT, 0.0, BERTH_D, deck, deck + 0.02)
    light('g0', dock, b0, b1, -LIP_OUT - 0.03, -LIP_OUT + 0.03, deck - 0.12, deck - 0.02)
    for s in (-RAIL_U, RAIL_U):
        B.fbox('rail', dock, uc + s - 0.1, uc + s + 0.1, -LIP_OUT, 0.8 * 5.6, deck + 0.02, deck + 0.03)
        for i in range(12):
            d = -LIP_OUT + 0.25 + 0.48 * i
            seg = 'g1' if i < 4 else ('g2' if i < 8 else 'g3')
            light(seg, dock, uc + s - 0.05, uc + s + 0.05, d - 0.05, d + 0.05, deck + 0.03, deck + 0.04)
        B.fbox('rail', dock, uc + s - 0.2, uc + s + 0.2, *CRADLE_D, deck + 0.02, deck + CRADLE_TOP)
    B.fbox('light_white', dock, uc - 3.2, uc + 3.2, 0.24, 0.30, L + DOCK_H - 0.3, L + DOCK_H - 0.18)
    # ceiling light panels: berth and garden
    B.fbox('ceiling', dock, b0 + 1.0, b1 - 1.0, 0.7, BERTH_D - 0.5, L + DOCK_H - 0.03, L + DOCK_H - 0.01)
    B.fbox('ceiling', dock, g0 + (1.0 if glow else 0.3), g1 - (0.3 if glow else 1.0), 0.6, GARDEN_D - 0.4, L + DOCK_H - 0.03, L + DOCK_H - 0.01)
    # rotor screen (glass) and its white fin on the facade line
    ub = b0 if glow else b1
    B.fbox('glass', dock, ub - 0.015, ub + 0.015, 0.0, GARDEN_D, deck, L + DOCK_H)
    B.fbox('shell', dock, ub - 0.06, ub + 0.06, -0.05, 0.19, deck, L + DOCK_H)
    # platform doors: glass wall, white head, dark doorway, status frame (human scale)
    B.fbox('glass', dock, b0 + R_BOT, b1 - R_BOT, BERTH_D - 0.10, BERTH_D - 0.08, L, L + 3.2)
    B.fbox('shell', dock, b0 + R_BOT, b1 - R_BOT, BERTH_D - 0.12, BERTH_D - 0.06, L + 3.2, L + 3.3)
    B.fbox('dark', dock, uc - 0.8, uc + 0.8, BERTH_D - 0.02, BERTH_D - 0.01, L, L + 2.4)
    for a in ((uc - 0.93, uc - 0.87, L - 0.05, L + 2.55), (uc + 0.87, uc + 0.93, L - 0.05, L + 2.55),
              (uc - 0.93, uc + 0.93, L + 2.49, L + 2.55)):
        if key_dyn:
            dyn.setdefault(f'q12a_guide_{key_dyn}_ring', Batch()).fbox('light_blue', dock, a[0], a[1], BERTH_D - 0.06, BERTH_D - 0.04, a[2], a[3])
        else:
            B.fbox('light_blue', dock, a[0], a[1], BERTH_D - 0.06, BERTH_D - 0.04, a[2], a[3])
    # garden: lawn bed, paving, frameless glass rail, tree, bench, inner glass door
    go0, go1 = (g0 + R_BOT, g1) if glow else (g0, g1 - R_BOT)
    B.fbox('lawn', dock, go0, go1, 0.0, 2.4 * S, L, L + 0.25)
    B.fbox('floor', dock, go0, go1, 2.4 * S, GARDEN_D, L, L + 0.02)
    B.fbox('glass', dock, go0, go1, 0.8 * S - 0.01, 0.8 * S + 0.01, L + 0.25, L + 0.25 + 1.1)
    gc = (g0 + g1) / 2
    tree(B, fpt(dock, gc, 1.1), L + 0.25, 4.8)   # doc v1.1 says 4.0; raised so the crown fills the opening as in the reference
    B.fbox('wood', dock, gc - 0.75, gc + 0.75, 2.2, 2.65, L, L + 0.45)
    B.fbox('dark', dock, gc - 0.8, gc + 0.8, GARDEN_D - 0.02, GARDEN_D - 0.01, L, L + 2.4)

def window_fittings(n, wface, wside, M, root, B):
    L = LN(n)
    w0, w1 = window_span(wface, wside)
    wc = (w0 + w1) / 2
    B.fbox('lawn', wface, w0 + R_BOT, w1 - R_BOT, 0.0, WIN_D, L, L + 0.25)
    B.fbox('glass', wface, w0 + R_BOT, w1 - R_BOT, 0.6 * S - 0.01, 0.6 * S + 0.01, L + 0.25, L + 0.25 + 1.1)
    tree(B, fpt(wface, wc, 1.05), L + 0.25, 2.8)
    B.fbox('warm', wface, w0 + R_BOT, w1 - R_BOT, WIN_D - 0.02, WIN_D - 0.01, L + 0.25, L + WIN_H - R_TOP)
    B.fbox('ceiling', wface, w0 + 0.9, w1 - 0.9, 0.4, WIN_D - 0.3, L + WIN_H - 0.03, L + WIN_H - 0.01)

def opening_spans():
    """Per face: list of (u0, u1, z0, z1) of every opening, for keeping facade seams out of them."""
    sp = {f: [] for f in FACES}
    for n, dock, gside, wface, wside in FLOORS:
        L = LN(n)
        b0, b1, g0, g1, glow = dock_spans(dock, gside)
        sp[dock].append((min(b0, g0), max(b1, g1), L - DECK_DROP, L + DOCK_H))
        w0, w1 = window_span(wface, wside)
        sp[wface].append((w0, w1, L, L + WIN_H))
    return sp

def facade_seams(B):
    """40 mm panel joints: horizontal at Z 12.8 and every floor level, vertical at sixths of each flat face and thirds of each corner."""
    W, OUT = 0.04 * 1.0, 0.004
    sp = opening_spans()
    zs = [Z_BODY0 + 0.02] + [LN(n) for n in range(1, 13)] + [LN(12) + 4.8, LN(12) + 9.6]
    for f in FACES:
        for z in zs:
            cuts = sorted((u0, u1) for u0, u1, z0, z1 in sp[f] if z0 - 0.05 <= z <= z1 + 0.05)
            u = -FLAT_HALF
            for u0, u1 in cuts + [(FLAT_HALF, FLAT_HALF)]:
                if u0 - u > 0.05:
                    B.fbox('seam', f, u, u0, -OUT - 0.006, -OUT + 0.004, z - W / 2, z + W / 2)
                u = max(u, u1)
        for k in range(1, 6):
            uu = -FLAT_HALF + k * 2 * FLAT_HALF / 6
            spans = sorted((z0, z1) for u0, u1, z0, z1 in sp[f] if u0 - 0.05 <= uu <= u1 + 0.05)
            z = Z_BODY0
            for z0, z1 in spans + [(Z_TOP - 1.2 * S, Z_TOP - 1.2 * S)]:
                if z0 - z > 0.05:
                    B.fbox('seam', f, uu - W / 2, uu + W / 2, -OUT - 0.006, -OUT + 0.004, z, z0)
                z = max(z, z1)
    # corners: horizontal arc segments and two vertical joints per corner
    for k in ('A', 'C', 'B'):
        c, a = ARC_C[k], CORNER_ANG[k]
        for z in zs:
            for i in range(6):
                p0 = math.radians(a - 60 + 20 * i)
                p1 = math.radians(a - 60 + 20 * (i + 1))
                q0 = c + (R + OUT) * Vector((math.cos(p0), math.sin(p0)))
                q1 = c + (R + OUT) * Vector((math.cos(p1), math.sin(p1)))
                mid = (q0 + q1) / 2
                ang = math.atan2(q1.y - q0.y, q1.x - q0.x)
                M4 = Matrix.Translation((mid.x, mid.y, z)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal(((q1 - q0).length, 0.01, W, 1.0))
                bmesh.ops.create_cube(B.bm('seam'), size=1.0, matrix=M4)
        for j in (1, 2):
            ph = math.radians(a - 60 + 40 * j)
            q = c + (R + OUT) * Vector((math.cos(ph), math.sin(ph)))
            M4 = Matrix.Translation((q.x, q.y, (Z_BODY0 + Z_TOP - 1.2 * S) / 2)) @ Matrix.Rotation(ph + math.pi / 2, 4, 'Z') \
                @ Matrix.Diagonal((W, 0.01, Z_TOP - 1.2 * S - Z_BODY0, 1.0))
            bmesh.ops.create_cube(B.bm('seam'), size=1.0, matrix=M4)

def hall_interior(B):
    """Waiting hall: benches facing outward, a cafe counter by the core, three indoor trees, lift doors with light strips."""
    for f in FACES:
        n, t, m = face_frame(f)
        for s in (-4.5, 4.5):
            B.fbox('wood', f, s - 1.0, s + 1.0, -2.6, -2.15, 0.02, 0.47)   # benches 2 m outside the tower line, under the flare
        tree(B, fpt(f, 0.0, 1.0), 0.02, 4.8)      # under the tower line, clear of the sloping glass
    # cafe counter on the F3 side of the core, lift doors front (-Y) and back (+Y)
    B.fbox('wood', 'F3', -2.2, 2.2, 4.4, 5.2, 0.02, 1.05)
    B.fbox('shell', 'F3', -2.2, 2.2, 4.35, 5.25, 1.05, 1.12)
    core_r = 3.0 * S
    for sgn in (-1, 1):
        y = T0.y + sgn * (core_r + 0.01)
        B.fbox_xy('rail', (0.0, y), 1.4, 0.04, 0.02, 2.42)
        B.fbox_xy('light_white', (0.0, y + sgn * 0.01), 1.4, 0.03, 2.55, 2.62)

# ---------------------------------------------------------------- build
def build():
    root = get_coll(COLL)
    cut = get_coll(CUT, parent=root)
    clear_coll(root)
    clear_coll(cut)
    cut.hide_viewport = False

    M = dict(
        shell=mat('q12a_shell', srgb('#F4F4F0'), 0.3),
        # opening interiors read lit (owner 2026-12-02 「加強開口內部嘅光」): faint cool-white self-light on the recess walls
        inner=mat('q12a_inner', srgb('#F2F2EE'), 0.5, emit=srgb('#EEF6FF'), strength=0.6),
        deck=mat('q12a_deck', srgb('#D5DADF'), 0.45, 0.6),
        glass=mat('q12a_glass', srgb('#BCD6E2'), 0.05, 0.0, alpha=0.38),
        lawn=mat('q12a_lawn', srgb('#7DB25A'), 0.85),
        solar=mat('q12a_solar_roof', srgb('#E6EEF2'), 0.2),
        polish=mat('q12a_polish_white', srgb('#F6F6F3'), 0.15),
        light_white=mat('q12a_light_cool', srgb('#EEF6FF'), 0.3, emit=srgb('#EEF6FF'), strength=4.0),
        ceiling=mat('q12a_ceiling_panel', srgb('#EEF6FF'), 0.4, emit=srgb('#EEF6FF'), strength=3.0),
        light_blue=mat('q12a_light_blue', srgb('#BFE0FF'), 0.3, emit=srgb('#BFE0FF'), strength=1.5),
        floor=mat('q12a_hall_floor', srgb('#E6E1D8'), 0.6),
        rail=mat('q12a_rail', srgb('#9AA3AB'), 0.35, 0.8),
        leaf=mat('q12a_leaf', srgb('#6E9F4C'), 0.8),
        trunk=mat('q12a_trunk', srgb('#7A6A58'), 0.8),
        wood=mat('q12a_wood', srgb('#C9A57A'), 0.6),
        dark=mat('q12a_doorway', srgb('#DDE6EC'), 0.4, emit=srgb('#EEF6FF'), strength=1.2),      # lit lobby behind the doors
        warm=mat('q12a_lounge_light', srgb('#F3E9DA'), 0.6, emit=srgb('#EEF6FF'), strength=0.9),  # lounge behind the garden windows
        seam=mat('q12a_seam', srgb('#D3D5D2'), 0.5),
    )

    # Tower body (solid prism; openings are recesses cut from it). Top edge rounded R 0.96 into the 1.28 m flat band.
    RIM = 1.2 * S
    rings = [(0.0, Z_BODY0)]
    for i in range(7):
        th = math.radians(90 * i / 6)
        rings.append((-RIM + RIM * math.cos(th), Z_TOP - RIM + RIM * math.sin(th)))
    tower = loft('q12a_tower_body', rings, M['shell'], root)
    # Skirt flare: concave trumpet from the body down to the hall ceiling
    rings = []
    for i in range(9):
        tt = i / 8
        rings.append((FLARE * (1 - math.sqrt(max(0.0, 1 - tt * tt))), Z_BODY0 - tt * (Z_BODY0 - Z_FLARE)))
    rings += [(FLARE - 0.14, Z_FLARE - 0.34), (FLARE - 0.48, Z_CEIL)]
    loft('q12a_skirt_flare', rings, M['shell'], root)

    # Cutters: rounded top corners R 0.8 (v1.0 R 1.0), small bottom fillets; no rounding where garden meets berth
    for n, dock, gside, wface, wside in FLOORS:
        L = LN(n)
        b0, b1, g0, g1, glow = dock_spans(dock, gside)
        if glow:   # garden on the low-u side
            rb, rg = (0, R_BOT, R_TOP, 0), (R_BOT, 0, 0, R_TOP)
            ge0, ge1 = g0, g1 + 0.01
        else:
            rb, rg = (R_BOT, 0, 0, R_TOP), (0, R_BOT, R_TOP, 0)
            ge0, ge1 = g0 - 0.01, g1
        face_prism(f'cut_L{n:02d}_{dock}_berth', dock, rr_profile(b0, b1, L - DECK_DROP, L + DOCK_H, rb), -1.0, BERTH_D, None, cut)
        face_prism(f'cut_L{n:02d}_{dock}_garden', dock, rr_profile(ge0, ge1, L, L + DOCK_H, rg), -1.0, GARDEN_D, None, cut)
        w0, w1 = window_span(wface, wside)
        face_prism(f'cut_L{n:02d}_{wface}_window', wface, rr_profile(w0, w1, L, L + WIN_H, (R_BOT, R_BOT, R_TOP, R_TOP)), -1.0, WIN_D, None, cut)
    # Solar roof recess
    loft('cut_roof', [(-ROOF_INSET, Z_TOP - ROOF_DROP), (-ROOF_INSET, Z_TOP + 1.0)], None, cut)

    apply_booleans(tower, cut)
    cut.hide_viewport = True
    cut.hide_render = True

    # Roof glass and the thin cool-white line on the inner edge of the rim band
    loft('q12a_solar_roof', [(-ROOF_INSET, Z_TOP - ROOF_DROP - 0.05), (-ROOF_INSET, Z_TOP - ROOF_DROP)], M['solar'], root)
    rim_line = loft('q12a_rim_line', [(-ROOF_INSET + 0.02, Z_TOP + 0.004), (-ROOF_INSET - 0.06, Z_TOP + 0.004)], M['light_white'], root, cap0=False, cap1=False)

    assign_inner(tower, M['inner'], Z_BODY0 + 0.5, Z_TOP - 1.0)

    # Dock and window fittings (one function for all 12 docks; F2-L06 is the reviewed joint)
    B, dyn = Batch(), {}
    for n, dock, gside, wface, wside in FLOORS:
        dock_fittings(n, dock, gside, M, root, B, dyn)
        window_fittings(n, wface, wside, M, root, B)
    facade_seams(B)
    hall_interior(B)
    B.flush('q12a_parts_', M, root)
    for name, bt in sorted(dyn.items()):   # runtime guide lights: own node and material instance each
        new_obj(name, bt.bms['light_blue'], mat(name + '_mat', srgb('#BFE0FF'), 0.3, emit=srgb('#BFE0FF'), strength=1.5), root)

    # Glass skirt, plinth, hall floor
    loft('q12a_glass_skirt', [(4.32, 0.4), (0.48, Z_CEIL)], M['glass'], root, cap0=False, cap1=False)
    plinth = loft('q12a_plinth', [(4.8, 0.0), (4.8, 0.4)], M['shell'], root)
    inner_cut = loft('cut_plinth_inner', [(4.0, -0.1), (4.0, 0.5)], None, cut)
    pc = get_coll('Q12A_tmp', parent=root)
    clear_coll(pc)
    pc.objects.link(inner_cut)
    cut.objects.unlink(inner_cut)
    apply_booleans(plinth, pc)
    bpy.data.objects.remove(inner_cut, do_unlink=True)
    bpy.data.collections.remove(pc)
    loft('q12a_hall_floor', [(4.0, 0.0), (4.0, 0.02)], M['floor'], root)

    # Glass-skirt mullions: 52 slanted fins gathering upward (fan at the corners)
    HB = Batch()
    lo, hi = loop_pts(4.32, 24), loop_pts(0.48, 24)
    def at(pts, fr):
        segs = [(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
        tot = sum((b - a).length for a, b in segs)
        s = fr * tot
        for a, b in segs:
            l = (b - a).length
            if s <= l:
                return a.lerp(b, s / l), (b - a).normalized()
            s -= l
        return segs[-1][1], (segs[-1][1] - segs[-1][0]).normalized()
    for i in range(52):
        fr = (i + 0.5) / 52
        p0, t0 = at(lo, fr)
        p1, _ = at(hi, fr)
        a3, b3 = Vector((p0.x, p0.y, 0.4)), Vector((p1.x, p1.y, Z_CEIL))
        axis = (b3 - a3)
        zax = axis.normalized()
        xax = Vector((t0.x, t0.y, 0.0)).normalized()
        yax = zax.cross(xax).normalized()
        xax = yax.cross(zax)
        rot = Matrix((xax, yax, zax)).transposed().to_4x4()
        M4 = Matrix.Translation((a3 + b3) / 2) @ rot @ Matrix.Diagonal((0.12 * S, 0.35 * S, axis.length, 1.0))
        bmesh.ops.create_cube(HB.bm('mullion'), size=1.0, matrix=M4)
    # Three entrance portals, one centred on each face: vertical glass doors in a white frame, top standing proud of the slope
    for f in ('F1', 'F2', 'F3'):
        d_out, d_in = -(4.32 + 0.25), -(4.32 - 1.9)
        HB.fbox('shell', f, -2.5, -2.3, d_out, d_in, 0.4, 3.6)
        HB.fbox('shell', f, 2.3, 2.5, d_out, d_in, 0.4, 3.6)
        HB.fbox('shell', f, -2.5, 2.5, d_out, d_in, 3.2, 3.6)
        HB.fbox('glass', f, -2.3, 2.3, d_out + 0.08, d_out + 0.1, 0.4, 3.2)
    M['mullion'] = mat('q12a_mullion', srgb('#E8EAEC'), 0.35, 0.3)
    HB.flush('q12a_hall_', M, root)

    # Hall columns and core
    cylinder('q12a_core', 3.0 * S, 0.0, Z_CEIL, T0, M['polish'], root)
    cylinder('q12a_col_A', 1.6 * S, 0.0, Z_CEIL, ARC_C['A'], M['polish'], root)
    cylinder('q12a_stair_B', 2.35 * S, 0.0, Z_CEIL, ARC_C['B'], M['polish'], root)
    cylinder('q12a_stair_C', 2.35 * S, 0.0, Z_CEIL, ARC_C['C'], M['polish'], root)

    # Bounds report
    bpy.context.view_layer.update()
    mn = Vector((1e9, 1e9, 1e9))
    mx = -mn
    for o in root.objects:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w))
            mx = Vector(map(max, mx, w))
    print('objects', len(root.objects), 'bounds min', tuple(round(x, 2) for x in mn), 'max', tuple(round(x, 2) for x in mx))
    print('tower faces', len(tower.data.polygons))

def setup_view():
    sc = bpy.context.scene
    for name in ('Cube', 'Light', 'Camera'):
        o = bpy.data.objects.get(name)
        if o is not None and o.users_collection and o.users_collection[0] == sc.collection:
            bpy.data.objects.remove(o, do_unlink=True)
    stage = get_coll('Q12A_stage')
    def cam(name, loc, tgt, vfov):
        c = bpy.data.objects.get(name)
        if c is None:
            c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
            stage.objects.link(c)
        c.location = loc
        d = Vector(tgt) - Vector(loc)
        c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        c.data.sensor_fit = 'VERTICAL'
        c.data.angle = math.radians(vfov)
        c.data.clip_end = 2000
        return c
    # Reference: wide left face (F1), narrow right face (F2), near corner A right of centre, roof triangle just visible.
    main = cam('CAM_main', (-14.0, -112.0, 96.0), (0.0, -17.6, 40.5), 49)
    cam('CAM_main_v11doc', (0.0, -128.0, 102.4), (0.0, -17.6, 36.8), 46)
    cam('CAM_common', (-75.0, -260.0, 156.0), (0.0, 0.0, 0.0), 40)
    sun = bpy.data.objects.get('SUN_q12')
    if sun is None:
        sun = bpy.data.objects.new('SUN_q12', bpy.data.lights.new('SUN_q12', 'SUN'))
        stage.objects.link(sun)
    sun.data.energy = 5.0
    sun.data.angle = math.radians(3)
    sun.rotation_euler = (math.radians(55), 0.0, math.radians(-60))   # from the front-left: F1 lit, recesses shaded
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
