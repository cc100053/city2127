"""Geometry helpers for the 2027 Odaiba site builders (Blender coordinates, metres, Z up).

Copied from odaiba2027-teleport-station/tp_geom.py (2026-12-05) with one change: the plan grid is set per site
with set_grid(deg, origin). Plan coordinates (u, v) are turned `deg` anticlockwise from Blender +X and measured
from `origin` (Blender x, y), so P() returns world coordinates directly and no offset is added at export.
"""
import math

import bmesh
import bpy

GRID_DEG = 0.0
_C, _S = 1.0, 0.0
_OX, _OY = 0.0, 0.0


def set_grid(deg, origin=(0.0, 0.0)):
    """Site grid: u axis turned `deg` anticlockwise from +X, grid (0, 0) at Blender (x, y) = origin."""
    global GRID_DEG, _C, _S, _OX, _OY
    GRID_DEG = deg
    _C, _S = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    _OX, _OY = origin


def P(u, v, z=0.0):
    """Site grid (u, v, z) -> Blender world (x, y, z)."""
    return (_OX + u * _C - v * _S, _OY + u * _S + v * _C, z)


def to_uv(x, y):
    """Blender world (x, y) -> site grid (u, v)."""
    x, y = x - _OX, y - _OY
    return (x * _C + y * _S, -x * _S + y * _C)


def dir_uv(x, y):
    """Blender direction (x, y) -> grid direction (no origin shift)."""
    return (x * _C + y * _S, -x * _S + y * _C)


def vadd(a, b):
    return tuple(p + q for p, q in zip(a, b))


def vsub(a, b):
    return tuple(p - q for p, q in zip(a, b))


def vmul(a, k):
    return tuple(p * k for p in a)


def vlen(a):
    return math.sqrt(sum(p * p for p in a))


def vnorm(a):
    n = vlen(a) or 1.0
    return tuple(p / n for p in a)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def dot(a, b):
    return sum(p * q for p, q in zip(a, b))


class Acc:
    """Face soup for one material with per-corner UVs.

    uv_scale: metres per texture repeat for automatic box mapping in the station grid frame.
    smooth: shade smooth with sharp edges above smooth_deg (curved shells, tubes).
    """

    def __init__(self, uv_scale=1.0, smooth=False, smooth_deg=35):
        self.v, self.f, self.uv = [], [], []
        self.uv_scale, self.smooth, self.smooth_deg = uv_scale, smooth, smooth_deg

    def face(self, pts, uvs=None):
        base = len(self.v)
        self.v.extend(pts)
        self.f.append(tuple(range(base, base + len(pts))))
        self.uv.append(uvs if uvs is not None else self._auto_uv(pts))

    def _auto_uv(self, pts):
        n = (0.0, 0.0, 0.0)
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            n = (n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1]))
        gu, gv = dir_uv(n[0], n[1])
        k = 1.0 / self.uv_scale
        out = []
        for p in pts:
            u, v = to_uv(p[0], p[1])
            if abs(n[2]) >= max(abs(gu), abs(gv)):
                out.append((u * k, v * k))
            elif abs(gu) >= abs(gv):
                out.append((v * k, p[2] * k))
            else:
                out.append((u * k, p[2] * k))
        return out

    def quad(self, a, b, c, d, uvs=None):
        self.face([a, b, c, d], uvs)

    def tri(self, a, b, c, uvs=None):
        self.face([a, b, c], uvs)

    def count_tris(self):
        return sum(len(f) - 2 for f in self.f)


def to_mesh(name, acc, mat, collection, parent=None):
    """Build one object from an accumulator."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(acc.v, [], acc.f)
    me.validate(clean_customdata=False)
    uvl = me.uv_layers.new(name='UVMap')
    loops = []
    for fuv in acc.uv:
        loops.extend(fuv)
    if len(loops) == len(uvl.data):
        uvl.data.foreach_set('uv', [c for q in loops for c in q])
    if acc.smooth:
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.to_mesh(me)
        bm.free()
        me.shade_smooth()
        try:
            me.set_sharp_from_angle(angle=math.radians(acc.smooth_deg))
        except AttributeError:
            pass
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


# ---------------------------------------------------------------- primitives (Blender coords)

def box(acc, c, hx, hy, hz, faces='all'):
    """Box at centre c with half-axis vectors hx, hy, hz (any orientation). faces: 'all' or a set of
    '+x -x +y -y +z -z' to keep."""
    def corner(sx, sy, sz):
        return (c[0] + sx * hx[0] + sy * hy[0] + sz * hz[0], c[1] + sx * hx[1] + sy * hy[1] + sz * hz[1],
                c[2] + sx * hx[2] + sy * hy[2] + sz * hz[2])
    quads = {
        '+x': [(1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)], '-x': [(-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)],
        '+y': [(1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)], '-y': [(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)],
        '+z': [(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)], '-z': [(-1, 1, -1), (1, 1, -1), (1, -1, -1), (-1, -1, -1)],
    }
    # winding must follow the right-hand rule of the actual axes
    flip = dot(cross(hx, hy), hz) < 0
    for k, q in quads.items():
        if faces != 'all' and k not in faces:
            continue
        pts = [corner(*s) for s in q]
        acc.face(pts[::-1] if flip else pts)


def gbox(acc, u, v, z, du, dv, dz, yaw=0.0, faces='all'):
    """Grid-aligned box: centre (u, v, z) in grid coords, full sizes du, dv, dz, turned yaw radians in the grid."""
    cy, sy = math.cos(yaw), math.sin(yaw)
    ax = vsub(P(cy, sy, 0), P(0, 0, 0))
    ay = vsub(P(-sy, cy, 0), P(0, 0, 0))
    box(acc, P(u, v, z), vmul(ax, du / 2), vmul(ay, dv / 2), (0, 0, dz / 2), faces)


def seg_box(acc, a, b, w, h, up=(0, 0, 1), faces='all'):
    """Box along segment a->b (Blender coords), width w across, height h along `up` (centred)."""
    d = vsub(b, a)
    L = vlen(d)
    if L < 1e-6:
        return
    t = vnorm(d)
    side = vnorm(cross(up, t)) if vlen(cross(up, t)) > 1e-6 else (1, 0, 0)
    upv = vnorm(cross(t, side))
    c = vmul(vadd(a, b), .5)
    box(acc, c, vmul(t, L / 2), vmul(side, w / 2), vmul(upv, h / 2), faces)


def prism(acc, poly, z0, z1, top=True, bottom=False, sides=True, top_acc=None, side_acc=None):
    """Vertical prism over a CCW polygon of Blender (x, y) points."""
    ta = top_acc or acc
    sa = side_acc or acc
    if top:
        ta.face([(x, y, z1) for x, y in poly])
    if bottom:
        acc.face([(x, y, z0) for x, y in reversed(poly)])
    if sides:
        n = len(poly)
        for i in range(n):
            (x0, y0), (x1, y1) = poly[i], poly[(i + 1) % n]
            sa.quad((x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1))


def gprism(acc, poly_uv, z0, z1, **kw):
    prism(acc, [P(u, v)[:2] for u, v in poly_uv], z0, z1, **kw)


def cyl(acc, c, r, z0, z1, n=16, caps=(False, True), r1=None):
    """Vertical cylinder (frustum if r1) at Blender (x, y)."""
    r1 = r if r1 is None else r1
    ring0 = [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n), z0) for i in range(n)]
    ring1 = [(c[0] + r1 * math.cos(2 * math.pi * i / n), c[1] + r1 * math.sin(2 * math.pi * i / n), z1) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        acc.quad(ring0[i], ring0[j], ring1[j], ring1[i])
    if caps[0]:
        acc.face(ring0[::-1])
    if caps[1]:
        acc.face(ring1)


def tube(acc, pts, r, n=8, caps=True):
    """Round tube along a 3D polyline (Blender coords)."""
    if len(pts) < 2:
        return
    rings = []
    for i, p in enumerate(pts):
        if i == 0:
            t = vnorm(vsub(pts[1], pts[0]))
        elif i == len(pts) - 1:
            t = vnorm(vsub(pts[-1], pts[-2]))
        else:
            t = vnorm(vadd(vnorm(vsub(pts[i], pts[i - 1])), vnorm(vsub(pts[i + 1], pts[i]))))
        ref = (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0)
        a = vnorm(cross(t, ref))
        b = cross(t, a)
        rings.append([vadd(p, vadd(vmul(a, r * math.cos(2 * math.pi * k / n)), vmul(b, r * math.sin(2 * math.pi * k / n)))) for k in range(n)])
    for i in range(len(rings) - 1):
        for k in range(n):
            m = (k + 1) % n
            acc.quad(rings[i][k], rings[i][m], rings[i + 1][m], rings[i + 1][k])
    if caps:
        acc.face(rings[0][::-1])
        acc.face(rings[-1])


def strip_edges(pts, w, z):
    """Mitred left and right edge points (Blender, at height z) of a strip of width w along a 2D polyline."""
    n = len(pts)
    lefts, rights = [], []
    for i in range(n):
        if i == 0:
            d = vnorm(vsub(pts[1], pts[0]) + (0,))
            nrm = (-d[1], d[0])
            k = 1.0
        elif i == n - 1:
            d = vnorm(vsub(pts[-1], pts[-2]) + (0,))
            nrm = (-d[1], d[0])
            k = 1.0
        else:
            d0 = vnorm(vsub(pts[i], pts[i - 1]) + (0,))
            d1 = vnorm(vsub(pts[i + 1], pts[i]) + (0,))
            n0, n1 = (-d0[1], d0[0]), (-d1[1], d1[0])
            nrm = vnorm((n0[0] + n1[0], n0[1] + n1[1], 0))[:2]
            k = 1.0 / max(.35, nrm[0] * n0[0] + nrm[1] * n0[1])
        lefts.append((pts[i][0] + nrm[0] * w / 2 * k, pts[i][1] + nrm[1] * w / 2 * k, z))
        rights.append((pts[i][0] - nrm[0] * w / 2 * k, pts[i][1] - nrm[1] * w / 2 * k, z))
    return lefts, rights


def strip(acc, pts, w, z, uv_len=None, uv_w=None, down=False):
    """Flat horizontal strip of width w along a 2D polyline of Blender (x, y) points at height z, mitred.
    With uv_len, U runs along the strip in units of uv_len metres and V across (0..w/uv_w). Faces point up
    (down=True: down, for soffits). r1 wound every strip downwards; v2 fixes the winding."""
    n = len(pts)
    if n < 2:
        return
    lefts, rights = strip_edges(pts, w, z)
    dist = 0.0
    for i in range(n - 1):
        seg = vlen(vsub(pts[i + 1], pts[i]))
        if uv_len:
            vw = w / (uv_w or uv_len)
            uvs = [(dist / uv_len, 0), ((dist + seg) / uv_len, 0), ((dist + seg) / uv_len, vw), (dist / uv_len, vw)]
        else:
            uvs = None
        q = [rights[i], rights[i + 1], lefts[i + 1], lefts[i]]
        if down:
            q, uvs = q[::-1], (uvs[::-1] if uvs else None)
        acc.quad(*q, uvs)
        dist += seg


# ---------------------------------------------------------------- 2D polygon utilities

def poly_area(poly):
    return .5 * sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))


def ccw(poly):
    return poly if poly_area(poly) > 0 else poly[::-1]


def offset_poly(poly, d, limit=3.0):
    """Mitred offset of a CCW polygon; d > 0 grows outward."""
    poly = ccw(poly)
    n = len(poly)
    out = []
    for i in range(n):
        p0, p1, p2 = poly[i - 1], poly[i], poly[(i + 1) % n]
        e0 = vnorm((p1[0] - p0[0], p1[1] - p0[1], 0))
        e1 = vnorm((p2[0] - p1[0], p2[1] - p1[1], 0))
        n0, n1 = (e0[1], -e0[0]), (e1[1], -e1[0])
        b = vnorm((n0[0] + n1[0], n0[1] + n1[1], 0))
        cosh = b[0] * n0[0] + b[1] * n0[1]
        k = min(limit, 1.0 / max(1e-3, cosh))
        out.append((p1[0] + b[0] * d * k, p1[1] + b[1] * d * k))
    return out


def point_in_poly(p, poly):
    x, y = p
    inside = False
    n = len(poly)
    for i in range(n):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % n]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0 + 1e-12) + x0:
            inside = not inside
    return inside


def fillet(poly, r, n=4):
    """Round every corner of a polygon with radius r (n segments); skips corners too tight for r."""
    out = []
    m = len(poly)
    for i in range(m):
        p0, p1, p2 = poly[i - 1], poly[i], poly[(i + 1) % m]
        a = vnorm((p0[0] - p1[0], p0[1] - p1[1], 0))
        b = vnorm((p2[0] - p1[0], p2[1] - p1[1], 0))
        cosang = max(-1, min(1, a[0] * b[0] + a[1] * b[1]))
        ang = math.acos(cosang)
        if ang > math.radians(170) or ang < 1e-3:
            out.append(p1)
            continue
        t = r / math.tan(ang / 2)
        la = vlen((p0[0] - p1[0], p0[1] - p1[1], 0))
        lb = vlen((p2[0] - p1[0], p2[1] - p1[1], 0))
        t = min(t, la * .45, lb * .45)
        s = (p1[0] + a[0] * t, p1[1] + a[1] * t)
        e = (p1[0] + b[0] * t, p1[1] + b[1] * t)
        for k in range(n + 1):
            f = k / n
            # quadratic Bezier with control p1
            x = (1 - f) ** 2 * s[0] + 2 * (1 - f) * f * p1[0] + f * f * e[0]
            y = (1 - f) ** 2 * s[1] + 2 * (1 - f) * f * p1[1] + f * f * e[1]
            out.append((x, y))
    return out


def clip_rect(poly, x0, y0, x1, y1):
    """Sutherland-Hodgman clip of a polygon to an axis-aligned rectangle (in whatever 2D frame poly uses)."""
    def clip(pts, inside, inter):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            ia, ib = inside(a), inside(b)
            if ib:
                if not ia:
                    out.append(inter(a, b))
                out.append(b)
            elif ia:
                out.append(inter(a, b))
        return out

    def ix(xc):
        return lambda a, b: (xc, a[1] + (b[1] - a[1]) * (xc - a[0]) / (b[0] - a[0]))

    def iy(yc):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (yc - a[1]) / (b[1] - a[1]), yc)
    pts = poly
    for inside, inter in [(lambda p: p[0] >= x0, ix(x0)), (lambda p: p[0] <= x1, ix(x1)),
                          (lambda p: p[1] >= y0, iy(y0)), (lambda p: p[1] <= y1, iy(y1))]:
        pts = clip(pts, inside, inter)
        if not pts:
            break
    return pts


# ---------------------------------------------------------------- boolean ground cut

def boolean_top(name, outer_uv, holes_uv, z, collection):
    """Top faces of (outer prism - union(hole prisms)) at height z, as a new mesh object (grid uv polygons).
    Uses the exact solver through the evaluated depsgraph (no operators)."""
    def prism_obj(nm, polys, z0, z1):
        bm = bmesh.new()
        for poly in polys:
            pts = ccw([P(u, v)[:2] for u, v in poly])
            bot = [bm.verts.new((x, y, z0)) for x, y in pts]
            top = [bm.verts.new((x, y, z1)) for x, y in pts]
            bm.faces.new(bot[::-1])
            bm.faces.new(top)
            for i in range(len(pts)):
                j = (i + 1) % len(pts)
                bm.faces.new((bot[i], bot[j], top[j], top[i]))
        me = bpy.data.meshes.new(nm)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(nm, me)
        collection.objects.link(ob)
        return ob
    base = prism_obj(name, [outer_uv], z - 1.0, z)
    if holes_uv:
        cut = prism_obj(name + '_cut', holes_uv, z - 2.0, z + 1.0)
        mod = base.modifiers.new('cut', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.use_self = True
        mod.object = cut
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(base.evaluated_get(dg))
        base.modifiers.clear()
        old = base.data
        base.data = me
        bpy.data.meshes.remove(old)
        bpy.data.objects.remove(cut)
    bm = bmesh.new()
    bm.from_mesh(base.data)
    bm.normal_update()
    kill = [f for f in bm.faces if f.normal.z < .99 or f.calc_center_median().z < z - 1e-3]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    verts = [tuple(v.co) for v in bm.verts]
    idx = {v: i for i, v in enumerate(bm.verts)}
    faces = [[verts[idx[v]] for v in f.verts] for f in bm.faces]
    bm.free()
    bpy.data.objects.remove(base)
    return faces
