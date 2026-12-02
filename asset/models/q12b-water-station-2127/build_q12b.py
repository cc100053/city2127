# Q12-B water station (Q12-B_Design.md v1.0, 1F at Z -1.2 adopted by owner 2026-12-02) — rebuild script.
# Run inside Blender (Blender MCP): exec(compile(open(p).read(), p, 'exec'), {'__name__': '__main__'})
# Blender Z up, metres. Origin = quay-line centre at shore paving level; +Y sea, -Y land (Q12_COMMON section 2).
# Building only this round (owner 2026-12-02): no boats or wake. Berth light strips and the two water planes are
# separate nodes (design section 5).
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

COLL = 'Q12B_water_station'

# ---------------------------------------------------------------- section and levels (design section 2)
OUT_R = [(0.0, 24.0), (16.5, 22.0), (24.0, 15.5), (25.6, 8.0), (26.0, -1.2)]   # ridge E, D, C, B, foot A
OUT = [(-x, z) for x, z in reversed(OUT_R)] + OUT_R[1:]                         # left foot -> ridge -> right foot
RIB_D = 1.6
Z1F, Z_WATER, Z_BED, Z_SHELF = -1.2, -2.6, -7.0, -4.0
LV = {2: 5.0, 3: 9.5, 4: 14.0}
SLAB_T = 0.6
RIBS_Y = [2.0 - 7.5 * i for i in range(9)]          # +2.0 ... -58.0
SEA_FACE, SEA_OUT = 9.5, 12.0
LAND_FACE, LAND_OUT = -65.5, -68.0
CANAL, EDGE, COLX, GAL, SHOP = 9.0, 9.5, 14.0, 17.0, 20.0
VAULT_X, VAULT_CROWN = 11.0, 25.6
BELT_X, BEAM_Z = 16.5, 19.0
MOUTH_Y = 18.0
BERTH = {1: (-1, -14.0, -26.0), 2: (1, -2.0, -14.0)}   # side, y0, y1 (B1 -X, B2 +X)
NO_SHELF = {1: (2.0, -16.0), -1: (-12.0, -28.0)}       # underwater shelf gaps per side (clear of the foils)

def offset_poly(pts, d):
    """Open polyline in (x, z), offset d to the right of travel (inside, for left-foot -> ridge -> right-foot)."""
    def nrm(a, b):
        dx, dz = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dz)
        return (dz / l, -dx / l)
    out = []
    for i, p in enumerate(pts):
        if i == 0:
            n = nrm(pts[0], pts[1]); out.append((p[0] + d * n[0], p[1] + d * n[1]))
        elif i == len(pts) - 1:
            n = nrm(pts[-2], pts[-1]); out.append((p[0] + d * n[0], p[1] + d * n[1]))
        else:
            n1, n2 = nrm(pts[i - 1], p), nrm(p, pts[i + 1])
            bx, bz = n1[0] + n2[0], n1[1] + n2[1]
            bl = math.hypot(bx, bz); bx, bz = bx / bl, bz / bl
            c = bx * n1[0] + bz * n1[1]
            out.append((p[0] + d * bx / c, p[1] + d * bz / c))
    return out

def clamp_ends(pts, z):
    """Slide both end points along their segments to height z."""
    def slide(a, b):
        t = (z - a[1]) / (b[1] - a[1])
        return (a[0] + t * (b[0] - a[0]), z)
    pts = list(pts)
    pts[0] = slide(pts[0], pts[1])
    pts[-1] = slide(pts[-1], pts[-2])
    return pts

IN = clamp_ends(offset_poly(OUT, RIB_D), Z1F)          # glass line: 1F 24.4, L2 24.1, L3 23.7, L4 22.7
OUT_RH, IN_RH = OUT[4:], IN[4:]                        # right halves from the ridge down

def x_at_z(poly, z):
    for (x0, z0), (x1, z1) in zip(poly, poly[1:]):
        if abs(z1 - z0) > 1e-6 and min(z0, z1) - 1e-6 <= z <= max(z0, z1) + 1e-6:
            return x0 + (z - z0) / (z1 - z0) * (x1 - x0)
    raise ValueError(z)

def z_at_x(poly, x):
    for (x0, z0), (x1, z1) in zip(poly, poly[1:]):
        if abs(x1 - x0) > 1e-6 and min(x0, x1) - 1e-6 <= x <= max(x0, x1) + 1e-6:
            return z0 + (x - x0) / (x1 - x0) * (z1 - z0)
    raise ValueError(x)

def x_glass(z):
    return x_at_z(IN_RH[2:], z)          # from C' down (vertical-ish walls)

def arch_pts(seg=36):
    """Wood opening of the portal: straight to Z 8.0 at X +-23.6, then a 23.6 x 13.6 quarter ellipse (crown 21.6)."""
    pts = [(-23.6, Z1F)]
    for i in range(seg + 1):
        t = math.pi * (1 - i / seg)
        pts.append((23.6 * math.cos(t), 8.0 + 13.6 * math.sin(t)))
    pts.append((23.6, Z1F))
    return pts

ARCH = arch_pts()
ZV0 = z_at_x(OUT_RH, VAULT_X)                                       # 22.67 springing
RV = (VAULT_X ** 2 + (VAULT_CROWN - ZV0) ** 2) / (2 * (VAULT_CROWN - ZV0))
ZVC = VAULT_CROWN - RV

def vault_pts(r=RV, seg=24):
    a0 = math.asin(VAULT_X / RV)
    return [(r * math.sin(-a0 + 2 * a0 * i / seg), ZVC + r * math.cos(-a0 + 2 * a0 * i / seg)) for i in range(seg + 1)]

def z_floor(y):
    if y >= -32.0:
        return Z1F
    if y >= -56.0:
        return Z1F + (-32.0 - y) / 20.0                             # 1:20 ramp up to Z 0 at Y -56
    return 0.0

def bays():
    """10 bays between the portals: (y_hi face, y_lo face, centre)."""
    out = []
    for k in range(10):
        hi = SEA_FACE if k == 0 else RIBS_Y[k - 1] - 0.5
        lo = LAND_FACE if k == 9 else RIBS_Y[k] + 0.5
        out.append((hi, lo, (hi + lo) / 2))
    return out

# ---------------------------------------------------------------- Blender helpers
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
    if alpha is not None:
        if hasattr(m, 'surface_render_method'):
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
    """Many parts merged into one mesh per material key."""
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
    def strip(self, key, a, b):
        bm = self.bm(key)
        va = [bm.verts.new(p) for p in a]
        vb = [bm.verts.new(p) for p in b]
        for i in range(len(a) - 1):
            bm.faces.new((va[i], va[i + 1], vb[i + 1], vb[i]))
    def face(self, key, pts):
        bm = self.bm(key)
        bm.faces.new([bm.verts.new(p) for p in pts])
    def cone(self, key, r0, r1, z0, z1, x, y, seg=12):
        M4 = Matrix.Translation((x, y, (z0 + z1) / 2))
        bmesh.ops.create_cone(self.bm(key), cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=z1 - z0, matrix=M4)
    def ico(self, key, r, xyz, sz=1.0):
        M4 = Matrix.Translation(xyz) @ Matrix.Diagonal((1.0, 1.0, sz, 1.0))
        bmesh.ops.create_icosphere(self.bm(key), subdivisions=1, radius=r, matrix=M4)
    def flush(self, prefix, mats, coll):
        out = []
        for key, bm in self.bms.items():
            out.append(new_obj(f'{prefix}{key}', bm, mats[key], coll))
        self.bms = {}
        return out

def floor_poly(y0, y1, dz_top, z_bot=None, dz_bot=None):
    """(y, z) polygon from y0 down to y1 (y0 > y1) whose top follows the floor; bottom absolute or floor-relative."""
    ys = [y0] + [b for b in (-32.0, -56.0) if y1 < b < y0] + [y1]
    top = [(y, z_floor(y) + dz_top) for y in ys]
    bot = [(y, z_bot if z_bot is not None else z_floor(y) + dz_bot) for y in reversed(ys)]
    return top + bot

def brace(B, key, a, b, n, w=0.6, t=0.3, shift=0.0):
    """Box from a to b, width w across, thickness t along the surface normal n, centre moved `shift` along n."""
    d = b - a
    L = d.length
    xa = d / L
    za = (n - xa * n.dot(xa)).normalized()
    ya = za.cross(xa)
    R = Matrix(((xa.x, ya.x, za.x, 0), (xa.y, ya.y, za.y, 0), (xa.z, ya.z, za.z, 0), (0, 0, 0, 1)))
    B.boxm(key, Matrix.Translation((a + b) / 2 + za * shift) @ R @ Matrix.Diagonal((L, w, t, 1.0)))

TILE, JOINT = 1.2, 0.03

def cells(a, b, origin):
    """Intervals of a 1.2 m grid through `origin` covering [a, b]; end slivers under 0.3 m join their neighbour."""
    a, b = min(a, b), max(a, b)
    k = math.floor((a - origin) / TILE + 1e-9)
    edges = [a]
    g = origin + (k + 1) * TILE
    while g < b - 1e-6:
        edges.append(g)
        g += TILE
    edges.append(b)
    if len(edges) > 2 and edges[1] - edges[0] < 0.3:
        edges.pop(1)
    if len(edges) > 2 and edges[-1] - edges[-2] < 0.3:
        edges.pop(-2)
    return list(zip(edges, edges[1:]))

def tiles(B, key, x0, x1, y0, y1, x_origin):
    """1.2 m stone paving with 30 mm open joints over a darker joint bed (top Z floor + 0.03).
    Y grid runs through the ramp breaks (Y -32, -56), so every tile follows the floor as one plane."""
    ya, yb = max(y0, y1), min(y0, y1)
    xa, xb = min(x0, x1), max(x0, x1)
    B.prism('joint', floor_poly(ya, yb, 0.01, dz_bot=0.0), 'x', xa, xb)
    h = JOINT / 2
    for cx0, cx1 in cells(xa, xb, x_origin):
        for cy0, cy1 in cells(yb, ya, -32.0):
            B.prism(key, floor_poly(cy1 - h, cy0 + h, 0.03, dz_bot=0.01), 'x', cx0 + h, cx1 - h)

def nearest_on(poly, p):
    best = None
    for a, b in zip(poly, poly[1:]):
        ax, az, bx, bz = a[0], a[1], b[0], b[1]
        dx, dz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz)))
        q = (ax + t * dx, az + t * dz)
        d = math.hypot(q[0] - p[0], q[1] - p[1])
        if best is None or d < best[0]:
            best = (d, q)
    return best[1]

def tree(B, x, y, z, h):
    B.cone('trunk', 0.03 * h, 0.022 * h, z, z + 0.45 * h, x, y, seg=6)
    B.ico('leaf', 0.30 * h, Vector((x, y, z + 0.66 * h)), sz=1.1)

def arcade_panel(B, x, ya, yb, zs, zt, rca, rcb, t_crown=0.3, half=0.25):
    """Solid wood spandrel between two columns (ya > yb) with a slightly pointed, vertically sprung arch opening."""
    yl, yr = yb + rcb, ya - rca
    h = zt - t_crown - zs
    intr = []
    for i in range(17):
        u = -1 + 2 * i / 16
        intr.append(((yl + yr) / 2 + u * (yr - yl) / 2, zs + h * max(0.0, 1 - abs(u) ** 1.15) ** 0.55))
    poly = [(ya, zt), (yb, zt), (yb, zs)] + intr + [(ya, zs)]
    B.prism('wood', poly, 'x', x - half, x + half)

def bracket(B, s, y, zs, zt, reach=2.8, rc=0.4, half=0.25):
    """Branch from the column outward (to the market side) under the L2 slab."""
    pts = [(COLX, zt), (COLX + reach, zt)]
    for i in range(9):
        t = math.pi / 2 * (1 - i / 8)
        pts.append((COLX + reach - (reach - rc) * math.cos(t), zs + (zt - 0.3 - zs) * math.sin(t)))
    pts.append((COLX, zs))
    B.prism('wood', [(s * x, z) for x, z in pts], 'y', y - half, y + half)

def glass_rail(B, p0, p1, z, h=1.1):
    """Frameless 1.1 m glass balustrade with a white handrail along a straight horizontal line."""
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy)
    ang = math.atan2(dy, dx)
    c = ((x0 + x1) / 2, (y0 + y1) / 2)
    B.boxm('glass', Matrix.Translation((c[0], c[1], z + h / 2)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal((L, 0.03, h, 1.0)))
    B.boxm('white', Matrix.Translation((c[0], c[1], z + h + 0.03)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal((L, 0.07, 0.06, 1.0)))

# ---------------------------------------------------------------- materials (design section 4)
def materials():
    return dict(
        white=mat('q12b_pearl_white', '#F2F3F0', 0.35, 0.25),
        wood=mat('q12b_wood', '#D8C4A2', 0.6),
        glass=mat('q12b_glass', '#C9DFE8', 0.05, 0.0, alpha=0.28),
        blue=mat('q12b_line_blue', '#BFE0FF', 0.3, emit='#BFE0FF', strength=2.0),
        cool=mat('q12b_line_cool', '#EEF6FF', 0.3, emit='#EEF6FF', strength=3.0),
        panel=mat('q12b_ceiling_panel', '#EEF6FF', 0.4, emit='#EEF6FF', strength=1.0),
        paving=mat('q12b_paving', '#E3DED5', 0.75),
        joint=mat('q12b_paving_joint', '#B9B2A6', 0.9),
        seam=mat('q12b_panel_seam', '#BCC0BF', 0.5),
        edge=mat('q12b_edge_stone', '#EEEAE2', 0.7),
        berth_edge=mat('q12b_berth_edge', '#CFCAC1', 0.7),
        stone=mat('q12b_quay_stone', '#D9D6CF', 0.8),
        stone_low=mat('q12b_quay_stone_wet', '#AEB2AE', 0.8),
        bed=mat('q12b_canal_bed', '#2E4A50', 0.9),
        crate=mat('q12b_stall_wood', '#E2CFA8', 0.7),
        canvas=mat('q12b_sail_canvas', '#FAFAF7', 0.8),
        red=mat('q12b_produce_red', '#D9644A', 0.6),
        orange=mat('q12b_produce_orange', '#E8A33D', 0.6),
        green=mat('q12b_produce_green', '#8DB85A', 0.6),
        yellow=mat('q12b_produce_yellow', '#E8CF5A', 0.6),
        pink=mat('q12b_flower_pink', '#E79BB9', 0.6),
        purple=mat('q12b_flower_purple', '#A98BD3', 0.6),
        leaf=mat('q12b_leaf', '#6E9E4A', 0.8),
        vine=mat('q12b_vine', '#79A85A', 0.8),
        trunk=mat('q12b_trunk', '#6B5440', 0.8),
        soil=mat('q12b_soil', '#6A5A48', 0.9),
        chair=mat('q12b_chair', '#DADDE0', 0.5),
        water=mat('q12b_water', '#3E9EA8', 0.05, 0.0, alpha=0.72),
    )

# ---------------------------------------------------------------- parts
def shell(B):
    """Portals, ribs, side glass, braces, slabs, roof, vault."""
    # portals: white folded frame, wood soffit, light-blue line on the outer faces only
    soffit = offset_poly(ARCH, 0.01)
    line_in, line_out = offset_poly(ARCH, -0.01), offset_poly(ARCH, -0.13)
    for y_back, y_front in ((SEA_FACE, SEA_OUT), (LAND_FACE, LAND_OUT)):
        B.prism('white', OUT + list(reversed(ARCH)), 'y', y_back, y_front)
        B.strip('wood', [(x, y_back, z) for x, z in soffit], [(x, y_front, z) for x, z in soffit])
        yl = y_front + (0.006 if y_front > 0 else -0.006)
        B.strip('blue', [(x, yl, z) for x, z in line_in], [(x, yl, z) for x, z in line_out])
    # ribs
    for y in RIBS_Y:
        B.prism('white', OUT + list(reversed(IN)), 'y', y - 0.5, y + 0.5)
    # side glass along the glass line, both sides, A' -> D'
    for s in (1, -1):
        pts = [(s * x, z) for x, z in IN_RH[1:]]
        B.strip('glass', [(x, SEA_FACE, z) for x, z in pts], [(x, LAND_FACE, z) for x, z in pts])
    # X braces in the outer plane: A->B and B->C in every bay (C->D is all glass)
    OB = offset_poly(OUT, 0.15)[4:]
    for hi, lo, _ in bays():
        for s in (1, -1):
            for iq, ip in ((3, 4), (2, 3)):            # (upper, lower) indices in the right half
                q, p = OB[iq], OB[ip]
                n = Vector((s * (p[1] - q[1]), 0.0, -(p[0] - q[0]))).normalized()   # facade normal (thickness axis)
                a1, b1 = Vector((s * p[0], hi, p[1])), Vector((s * q[0], lo, q[1]))
                a2, b2 = Vector((s * q[0], hi, q[1])), Vector((s * p[0], lo, p[1]))
                brace(B, 'white', a1, b1, n)
                brace(B, 'white', a2, b2, n)
    # slabs: side bands to the glass line, land wing full width, L2 bridge corridor
    for lv, z in LV.items():
        xg = x_glass(z)
        for s in (1, -1):
            B.box('white', s * COLX, s * xg, SEA_FACE, LAND_FACE, z - SLAB_T, z)
        y_c = -51.5 if lv == 2 else -56.0
        B.box('white', -COLX, COLX, y_c, LAND_FACE, z - SLAB_T, z)
    # roof slab (green belt base) between the outer line and the inner line, X 11 -> D
    D, Dp = OUT_RH[1], IN_RH[1]
    for s in (1, -1):
        poly = [(VAULT_X, ZV0), D, Dp, (VAULT_X, z_at_x(IN_RH, VAULT_X))]
        B.prism('white', [(s * x, z) for x, z in poly], 'y', SEA_FACE, LAND_FACE)
        # edge beam over the gallery edge, bottom Z 19.0
        zb = z_at_x(IN_RH, COLX)
        B.box('white', s * (COLX - 0.3), s * (COLX + 0.3), SEA_FACE, -56.0, BEAM_Z, zb + 0.05)
    # glass vault, white arch ribs on it, longitudinal frames every ~1.5 m
    V = vault_pts()
    B.strip('glass', [(x, SEA_FACE, z) for x, z in V], [(x, LAND_FACE, z) for x, z in V])
    Vo = vault_pts(RV + 0.3)
    for y in RIBS_Y + [SEA_FACE - 0.15, LAND_FACE + 0.15]:
        B.prism('white', V + list(reversed(Vo)), 'y', y - 0.15, y + 0.15)
    a0 = math.asin(VAULT_X / RV)
    nfr = round(2 * a0 * RV / 1.5)
    for i in range(1, nfr):
        a = -a0 + 2 * a0 * i / nfr
        x, z = (RV + 0.04) * math.sin(a), ZVC + (RV + 0.04) * math.cos(a)
        B.box('white', x - 0.04, x + 0.04, SEA_FACE, LAND_FACE, z - 0.04, z + 0.04)
    # glass gables where the vault rises above the portal top
    gable = V + [(0.0, 24.0)]                         # vault arc over the portal ridge line (both meet at X +-11)
    for y in (SEA_FACE - 0.02, LAND_FACE + 0.02):
        B.face('glass', [(x, y, z) for x, z in gable])

def seams(B):
    """30 mm panel joints at every fold of the portals and ribs (design section 4): along each fold edge, and across
    the flat faces from the fold to the opening (portals) or to the inner fold (ribs). Thin dark strips sunk into the
    surface and standing 15 mm proud, so no face lies on top of another."""
    W, T, OUTP = 0.03, 0.045, 0.015
    folds = [i for i in range(1, len(OUT) - 1)]                       # B, C, D, E and mirrors (feet excluded)
    def fold_normal(i):
        n = Vector((OUT[i][0] - IN[i][0], 0.0, OUT[i][1] - IN[i][1]))
        return n.normalized()
    def fold_edge(i, y0, y1):
        x, z = OUT[i]
        brace(B, 'seam', Vector((x, y0, z)), Vector((x, y1, z)), fold_normal(i), W, T, OUTP - T / 2)
    def across(p, q, y, ny):
        brace(B, 'seam', Vector((p[0], y, p[1])), Vector((q[0], y, q[1])), Vector((0.0, ny, 0.0)), W, T, OUTP - T / 2)
    for y_back, y_front in ((SEA_FACE, SEA_OUT), (LAND_FACE, LAND_OUT)):
        for i in folds:
            fold_edge(i, y_back, y_front)
            q = nearest_on(ARCH, OUT[i])
            d = math.hypot(OUT[i][0] - q[0], OUT[i][1] - q[1])
            q = (q[0] + (OUT[i][0] - q[0]) * 0.15 / d, q[1] + (OUT[i][1] - q[1]) * 0.15 / d)   # stop short of the blue line
            for y, ny in ((y_front, 1.0 if y_front > y_back else -1.0), (y_back, -1.0 if y_front > y_back else 1.0)):
                across(OUT[i], q, y, ny)
    for y in RIBS_Y:
        for i in folds:
            fold_edge(i, y - 0.5, y + 0.5)
            for yy, ny in ((y + 0.5, 1.0), (y - 0.5, -1.0)):
                across(OUT[i], IN[i], yy, ny)

def ground(B):
    """Banks, ramps, quay walls, canal bed, shelf, paving, edge stones, light line, land hall."""
    for s in (1, -1):
        # bank block (stone) with the 1:20 ramp, bottom at the canal bed
        B.prism('stone', floor_poly(SEA_OUT, -56.0, 0.0, z_bot=Z_WATER), 'x', s * CANAL, s * 26.0)
        B.box('stone_low', s * CANAL, s * 26.0, SEA_OUT, -56.0, Z_BED, Z_WATER)   # below mean water: one step darker
        B.box('stone', s * CANAL, s * 16.0, SEA_OUT, MOUTH_Y, Z_WATER, Z1F)     # river-mouth quay
        B.box('stone_low', s * CANAL, s * 16.0, SEA_OUT, MOUTH_Y, Z_BED, Z_WATER)
        # retaining wall on the land part: Z -1.2 -> 0 outside the glass line
        B.box('stone', s * 24.5, s * 26.0, 0.0, -56.0, Z1F, 0.0)
        # paving: quay walk + market + shops, mouth quay
        tiles(B, 'paving', s * EDGE, s * 24.4, SEA_OUT, -56.0, s * EDGE)
        tiles(B, 'paving', s * EDGE, s * 16.0, MOUTH_Y, SEA_OUT, s * EDGE)
        # edge stones (darker at the berth), sittable, no railing
        bside = [v for v in BERTH.values() if v[0] == s][0]
        segs = [(MOUTH_Y, bside[1], 'edge'), (bside[1], bside[2], 'berth_edge'), (bside[2], -56.0, 'edge')]
        for y0, y1, key in segs:
            tiles(B, key, s * CANAL, s * EDGE, y0, y1, s * CANAL)
        # cool-white light line 0.8 m from the edge
        B.prism('cool', floor_poly(MOUTH_Y, -49.5, 0.036, dz_bot=0.03), 'x', s * (CANAL + 0.8 - 0.03), s * (CANAL + 0.8 + 0.03))
        # underwater shelf (top Z -4.0, 1 m wide), not along the berths
        g0, g1 = NO_SHELF[s]
        for y0, y1 in ((MOUTH_Y, g0), (g1, -49.5)):
            B.box('stone_low', s * (CANAL - 1.0), s * CANAL, y0, y1, Z_BED, Z_SHELF)
        # ladders every 15 m (not at the berths)
        for y in (15.0, 0.0, -15.0, -30.0, -45.0):
            if g1 < y < g0:
                continue
            for dx in (-0.25, 0.25):
                B.box('white', s * (CANAL - 0.06), s * CANAL, y + dx - 0.03, y + dx + 0.03, Z_SHELF, Z1F - 0.05)
            for z in [Z_SHELF + 0.3 * k for k in range(1, 10)]:
                B.box('white', s * (CANAL - 0.06), s * CANAL, y - 0.25, y + 0.25, z - 0.02, z + 0.02)
    # canal bed
    B.box('bed', -CANAL, CANAL, MOUTH_Y, -56.0, Z_BED - 0.2, Z_BED)
    # land hall block and floor (canal end wall at Y -56)
    B.box('stone', -26.0, 26.0, -56.0, LAND_OUT, Z_BED, 0.0)
    tiles(B, 'paving', -26.0, 26.0, -56.0, LAND_OUT, 0.0)
    glass_rail(B, (-CANAL, -56.0 - 0.1), (CANAL, -56.0 - 0.1), 0.02)

def bollards(B):
    """Low post lights on the edge stones every 7.5 m (bay midpoints), skipping the berths; one on each mouth nose."""
    ys = [13.25 - 7.5 * k for k in range(9)] + [MOUTH_Y - 0.4]
    for s in (1, -1):
        bside = [v for v in BERTH.values() if v[0] == s][0]
        for y in ys:
            if bside[2] - 0.5 < y < bside[1] + 0.5 or y < -49.0:
                continue
            x, z = s * (CANAL + 0.25), z_floor(y) + 0.03
            B.box('white', x - 0.25, x + 0.25, y - 0.25, y + 0.25, z, z + 0.3)
            B.cone('white', 0.11, 0.11, z + 0.3, z + 0.75, x, y, seg=12)
            B.cone('blue', 0.11, 0.11, z + 0.75, z + 1.05, x, y, seg=12)

def arcades(B):
    """Wooden tree columns and arches: 1F and L2-L4 on the gallery edge X +-14."""
    cols = RIBS_Y[:8]                                   # +2.0 ... -50.5
    spans = [(SEA_FACE, cols[0])] + list(zip(cols, cols[1:]))
    for s in (1, -1):
        x = s * COLX
        for y in cols:
            zb = z_floor(y)
            B.cone('wood', 0.5, 0.4, zb, 1.6, x, y, seg=14)
            B.cone('wood', 0.4, 0.32, 1.6, 4.4, x, y, seg=14)
            bracket(B, s, y, 1.6, 4.4)
        for ya, yb in spans:
            arcade_panel(B, x, ya, yb, 1.6, 4.4, 0.0 if ya == SEA_FACE else 0.4, 0.4)
        for lv, z0 in LV.items():
            zs = z0 + 2.4
            zt = LV.get(lv + 1, BEAM_Z + SLAB_T) - SLAB_T
            for y in cols:
                B.cone('wood', 0.3, 0.26, z0, zs, x, y, seg=12)
                B.cone('wood', 0.26, 0.22, zs, zt, x, y, seg=12)
            for ya, yb in spans:
                arcade_panel(B, x, ya, yb, zs, zt, 0.0 if ya == SEA_FACE else 0.3, 0.3, t_crown=0.25, half=0.18)

def galleries(B, rng):
    """Glass balustrades, planters and hanging vines on the gallery edges; room glass; room ceiling lights."""
    for lv, z in LV.items():
        y_end = -51.5 if lv == 2 else -56.0
        for s in (1, -1):
            glass_rail(B, (s * (COLX + 0.3), SEA_FACE), (s * (COLX + 0.3), y_end), z)
            # planter trough on the slab edge (outside the rail, clear of the arcade plane) and vines hanging from it
            B.box('white', s * (COLX - 0.35), s * (COLX + 0.15), SEA_FACE, y_end, z - 0.1, z + 0.45)
            B.box('leaf', s * (COLX - 0.3), s * (COLX + 0.1), SEA_FACE, y_end, z + 0.45, z + 0.7)
            y = SEA_FACE - 0.6
            while y > y_end + 0.5:
                for k in range(rng.randint(1, 3)):
                    L = rng.uniform(0.8, 2.4)
                    w = rng.uniform(0.1, 0.25)
                    yy = y + rng.uniform(-0.3, 0.3)
                    B.box('vine', s * (COLX - 0.36), s * (COLX - 0.33), yy - w / 2, yy + w / 2, z - L, z + 0.4)
                y -= rng.uniform(1.4, 3.0)
            # room glass at X +-17 and room ceiling lights
            zt = (LV[lv + 1] - SLAB_T) if lv < 4 else z_at_x(IN_RH, GAL)
            B.box('glass', s * (GAL - 0.015), s * (GAL + 0.015), SEA_FACE, -56.0, z, zt)
            xg = x_glass(z)
            for hi, lo, yc in bays()[:-1]:
                if lv < 4:
                    B.box('panel', s * (GAL + 0.8), s * (xg - 0.8), yc - 2.0, yc + 2.0, zt - 0.03, zt - 0.01)
                else:
                    B.box('panel', s * (GAL + 0.6), s * (GAL + 2.0), yc - 2.0, yc + 2.0, 17.0, 17.02)
        # land wing room glass facing the atrium
        zt = (LV[lv + 1] - SLAB_T) if lv < 4 else 19.6
        B.box('glass', -COLX, COLX, -56.0 - 0.015, -56.0 + 0.015, z, zt)
    # L2 bridge corridor edge
    glass_rail(B, (-COLX, -51.5 + 0.05), (COLX, -51.5 + 0.05), LV[2])

def facade_planters(B, rng):
    """White troughs outside the glass line at L2-L4 with shrubs and hanging vines (1.5-3 m)."""
    for lv, z in LV.items():
        xg = x_glass(z)
        for hi, lo, yc in bays():
            for s in (1, -1):
                B.box('white', s * xg, s * (xg + 0.8), hi - 0.1, lo + 0.1, z - 0.1, z + 0.5)
                B.box('leaf', s * (xg + 0.05), s * (xg + 0.75), hi - 0.2, lo + 0.2, z + 0.5, z + 0.85)
                y = hi - 0.5
                while y > lo + 0.4:
                    for k in range(rng.randint(1, 3)):
                        L = rng.uniform(1.5, 3.0)
                        w = rng.uniform(0.12, 0.3)
                        yy = y + rng.uniform(-0.3, 0.3)
                        B.box('vine', s * (xg + 0.78), s * (xg + 0.81), yy - w / 2, yy + w / 2, z - L, z + 0.4)
                    y -= rng.uniform(1.2, 2.4)

def roof_garden(B):
    """Green belt X +-11 ... +-16.5: planter (0.6 m) and one small tree per bay per side, staggered."""
    x0, x1 = VAULT_X + 0.3, BELT_X - 0.3
    for k, (hi, lo, yc) in enumerate(bays()):
        for s in (1, -1):
            poly = [(x0, z_at_x(OUT_RH, x0)), (x1, z_at_x(OUT_RH, x1)), (x1, z_at_x(OUT_RH, x1) + 0.6), (x0, z_at_x(OUT_RH, x0) + 0.6)]
            B.prism('white', [(s * x, z) for x, z in poly], 'y', hi - 0.2, lo + 0.2)
            gp = [(x0 + 0.1, z_at_x(OUT_RH, x0) + 0.62), (x1 - 0.1, z_at_x(OUT_RH, x1) + 0.62),
                  (x1 - 0.1, z_at_x(OUT_RH, x1) + 0.9), (x0 + 0.1, z_at_x(OUT_RH, x0) + 0.9)]
            B.prism('leaf', [(s * x, z) for x, z in gp], 'y', hi - 0.3, lo + 0.3)
            off = 1.6 if (k + (s > 0)) % 2 else -1.6
            tx = 13.8
            tree(B, s * tx, yc + off, z_at_x(OUT_RH, tx) + 0.6, 3.6 if k % 3 else 3.0)

def market(B, rng):
    """1F: shopfronts, partitions, stalls with sail shades, flower shop (-X, sea end), cafe tables (+X, sea end)."""
    produce = ['red', 'orange', 'green', 'yellow']
    flowers = ['pink', 'purple', 'yellow', 'red']
    cols = RIBS_Y[:7]
    for s in (1, -1):
        # glass shopfront at X +-20 (bottom follows the floor), partitions on the rib lines
        ys = [SEA_FACE, -32.0, -50.5]
        a = [(s * SHOP, y, z_floor(y)) for y in ys]
        b = [(s * SHOP, y, 4.4) for y in ys]
        B.strip('glass', a, b)
        for y in cols:
            B.box('white', s * SHOP, s * 24.4, y - 0.1, y + 0.1, z_floor(y), 4.4)
        for hi, lo, yc in bays()[:8]:
            B.box('panel', s * (SHOP + 0.6), s * 23.6, yc - 2.2, yc + 2.2, 4.36, 4.38)
            B.box('crate', s * (SHOP + 0.4), s * (SHOP + 1.0), yc - 2.0, yc + 2.0, z_floor(yc), z_floor(yc) + 1.0)
        # stalls: two per bay
        for k, (hi, lo, yc) in enumerate(bays()[:8]):
            if s > 0 and k == 0:
                continue                                   # cafe bay
            for dy in (-1.8, 1.8):
                y = yc + dy
                zf = z_floor(y)
                B.box('crate', s * 16.2, s * 18.2, y - 1.5, y + 1.5, zf, zf + 0.85)
                pal = flowers if (s < 0 and k == 0) else produce
                for i in range(6):
                    px = s * (16.5 + (i % 2) * 1.0)
                    py = y - 1.1 + (i // 2) * 1.1
                    B.box(rng.choice(pal), px - 0.4, px + 0.4, py - 0.45, py + 0.45, zf + 0.85, zf + 1.0 + rng.uniform(0.0, 0.15))
                # sail shade: twisted quad, Z 1.4-2.0 above the 1F datum, reaching 1 m past the column line
                B.face('canvas', [(s * 18.6, y - 1.5, zf + 3.2), (s * 18.6, y + 1.5, zf + 2.85),
                                  (s * 13.0, y + 1.5, zf + 2.6), (s * 13.0, y - 1.5, zf + 2.95)])
        # flower buckets in front of the flower stalls
        if s < 0:
            for i in range(10):
                y = 8.6 - i * 0.7
                c = flowers[i % 4]
                B.cone('white', 0.22, 0.18, Z1F, Z1F + 0.45, -15.6, y, seg=8)
                B.ico(c, 0.28, Vector((-15.6, y, Z1F + 0.75)), sz=0.8)
    # cafe: tables in the first +X bay and on the quay walk
    for x, y in ((15.6, 7.6), (18.0, 7.0), (15.6, 4.4), (18.0, 3.8), (11.6, 7.8), (12.6, 5.0)):
        B.cone('white', 0.42, 0.42, Z1F + 0.72, Z1F + 0.76, x, y, seg=16)
        B.cone('white', 0.05, 0.05, Z1F, Z1F + 0.72, x, y, seg=6)
        for a in (0.0, math.pi / 2, math.pi, 1.5 * math.pi):
            cx, cy = x + 0.7 * math.cos(a), y + 0.7 * math.sin(a)
            B.box('chair', cx - 0.22, cx + 0.22, cy - 0.22, cy + 0.22, Z1F, Z1F + 0.45)
    B.box('crate', 19.0, 19.9, 2.6, 8.6, Z1F, Z1F + 1.05)               # cafe counter
    B.box('white', 18.95, 19.95, 2.55, 8.65, Z1F + 1.05, Z1F + 1.1)

def land_side(B):
    """Low bridge, bridge corridor arches, land portal infill and canopy, cores, escape stairs, side doors."""
    # low bridge (boats cannot pass): deck ends Z -0.3, middle +0.3, 0.4 thick
    deck = [(-EDGE, -0.3), (0.0, 0.3), (EDGE, -0.3), (EDGE, -0.7), (0.0, -0.1), (-EDGE, -0.7)]
    B.prism('white', deck, 'y', -51.5, -49.5)
    for y in (-49.55, -51.45):
        for x0, x1, z0, z1 in ((-EDGE, 0.0, -0.3, 0.3), (0.0, EDGE, 0.3, -0.3)):
            B.face('glass', [(x0, y, z0), (x1, y, z1), (x1, y, z1 + 1.1), (x0, y, z0 + 1.1)])
    # two wood arches carrying the L2 bridge corridor over the water garden
    for y in (-52.0, -55.5):
        zs = z_floor(y)
        ho, hi = LV[2] - SLAB_T - zs, LV[2] - SLAB_T - zs - 0.5
        outer = [(-EDGE * math.cos(math.pi * i / 24), zs + ho * math.sin(math.pi * i / 24)) for i in range(25)]
        inner = [(-CANAL * math.cos(math.pi * i / 24), zs + hi * math.sin(math.pi * i / 24)) for i in range(25)]
        B.prism('wood', outer + list(reversed(inner)), 'y', y - 0.3, y + 0.3)
    # land portal: glass infill with doors, canopy to Y -69.5
    B.face('glass', [(x, -66.75, max(z, 0.0)) for x, z in ARCH])
    for x0 in (-3.0, 0.0):
        B.box('white', x0 - 0.06, x0 + 3.06, -66.8, -66.7, 3.0, 3.1)
    for x in (-3.0, 0.0, 3.0):
        B.box('white', x - 0.06, x + 0.06, -66.8, -66.7, 0.0, 3.1)
    B.box('white', -6.0, 6.0, LAND_OUT, -69.5, 3.6, 3.8)
    # cores (glass lift + stair) and escape stairs (massing only)
    for s in (1, -1):
        B.box('glass', s * 17.5, s * 22.5, -58.5, -64.5, 0.0, 18.0)
        B.box('white', s * 17.4, s * 22.6, -58.4, -64.6, 18.0, 18.4)
        for (z0, z1) in ((Z1F, LV[2]), (LV[2], LV[3]), (LV[3], LV[4]), (LV[4], 17.6)):
            xo = min(24.0, x_glass(min(z1, 14.6)) - 0.15)
            B.box('white', s * 20.4, s * xo, 3.0, 9.0, z0, z1 - 0.02)
        # side doors at Y -53
        xg = x_glass(0.0)
        B.box('white', s * (xg - 0.05), s * (xg + 0.25), -54.4, -51.6, z_floor(-53.0) + 2.7, z_floor(-53.0) + 2.9)
        for y in (-54.4, -51.6):
            B.box('white', s * (xg - 0.05), s * (xg + 0.25), y - 0.06, y + 0.06, z_floor(-53.0), z_floor(-53.0) + 2.9)

def dynamic_nodes(M, root):
    """Separate nodes the runtime drives or switches: berth light strips, the two water planes."""
    out = []
    for n, (s, y0, y1) in BERTH.items():
        name = f'q12b_berth_b{n}'
        bm = bmesh.new()
        x = s * (CANAL + 0.25)
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((x, (y0 + y1) / 2, Z1F + 0.045)) @ Matrix.Diagonal((0.12, 12.0, 0.03, 1.0)))
        m = mat(f'{name}_mat', '#BFE0FF', 0.3, emit='#BFE0FF', strength=2.5)
        out.append(new_obj(name, bm, m, root))
    for name, y0, y1 in (('q12b_water', 0.0, -56.0), ('q12b_water_mouth', MOUTH_Y, 0.0)):
        bm = bmesh.new()
        v = [bm.verts.new(p) for p in ((-CANAL, y0, Z_WATER), (CANAL, y0, Z_WATER), (CANAL, y1, Z_WATER), (-CANAL, y1, Z_WATER))]
        bm.faces.new(v)
        out.append(new_obj(name, bm, M['water'], root))
    return out

# ---------------------------------------------------------------- build
def build():
    root = get_coll(COLL)
    clear_coll(root)
    M = materials()
    rng = random.Random(12)
    B = Batch()
    shell(B)
    seams(B)
    ground(B)
    bollards(B)
    arcades(B)
    galleries(B, rng)
    facade_planters(B, rng)
    roof_garden(B)
    market(B, rng)
    land_side(B)
    B.flush('q12b_', M, root)
    dynamic_nodes(M, root)
    bpy.context.view_layer.update()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    tris = 0
    for o in root.objects:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('objects', len(root.objects), 'tris', tris, 'bounds', tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi))
    print('glass line', [round(x_glass(z), 2) for z in (Z1F, 5.0, 9.5, 14.0)], 'E\'', IN_RH[0], 'D\'', tuple(round(v, 2) for v in IN_RH[1]),
          'vault R', round(RV, 2), 'gallery ceiling', round(z_at_x(IN_RH, COLX), 2))

def setup_view():
    sc = bpy.context.scene
    stage = get_coll('Q12B_stage')
    def cam(name, loc, tgt, vfov):
        c = bpy.data.objects.get(name)
        if c is None:
            c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
            stage.objects.link(c)
        c.location = loc
        c.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        c.data.sensor_fit = 'VERTICAL'
        c.data.angle = math.radians(vfov)
        c.data.clip_end = 2000
        return c
    # Reference: from the sea, slightly to -X (the -X side facade and the docked boat bank read on the right).
    main = cam('CAM_main', (-16.0, 80.0, 38.0), (1.0, -6.0, 5.0), 40)   # doc (+22, 118, 76) mirrored to -X and brought closer
    cam('CAM_common', (-75.0, -260.0, 156.0), (0.0, 0.0, 0.0), 40)
    cam('CAM_closeA', (-15.0, 17.6, -0.4), (2.0, 9.0, 3.0), 55)
    cam('CAM_side', (-62.0, 30.0, 14.0), (-24.0, -8.0, 8.0), 45)
    cam('CAM_inside', (0.0, 6.0, 4.0), (-12.0, -14.0, 3.0), 60)
    cam('CAM_portal', (-34.0, 34.0, 12.0), (-18.0, 8.0, 12.0), 50)   # portal shoulder: fold seams and the blue line
    cam('CAM_closeB', (-14.9, -2.0, 6.9), (6.75, -8.0, -1.2), 50)    # doc (-15.5, -2, 6.6): moved to the rail to clear the planter
    sun = bpy.data.objects.get('SUN_q12b')
    if sun is None:
        sun = bpy.data.objects.new('SUN_q12b', bpy.data.lights.new('SUN_q12b', 'SUN'))
        stage.objects.link(sun)
    sun.data.energy = 4.5
    sun.data.angle = math.radians(3)
    sun.rotation_euler = (math.radians(50), 0.0, math.radians(150))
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
