"""Pass 7 (2026-12-13): shared helpers for the Fuji TV plaza (city_plaza7.py) and the DiverCity car parks (city_lot7.py).

Both rebuild a ground area as ONE surface from one outline: the old faces there are deleted (not covered), the new
surface is one face set cut on a grid laid in the area's own frame (Fuji: world axes, the building's; a car park: its
long side), every cell coloured by its zone. Markings, bands, drains and tactile strips are cells of that surface
(inlaid), never a second face over it, so nothing can z-fight.

Colour = the z27 materials' COLOR_0 vertex tint (z27_kit.tint: target sRGB over the texture's own mean), UVs planar in
the area frame, metres / tile size of the texture (so the tiles and joints keep their real size and direction).
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import z27_kit as K

DOWN = Vector((0, 0, -1))
UP = Vector((0, 0, 1))


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def img_mean(name):
    """sRGB mean of a packed byte image (as city_mats._mean)."""
    img = bpy.data.images.get(name)
    if img is None:
        return None
    a = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)[..., :3]
    return tuple(float(v) for v in a.reshape(-1, 3).mean(0))


def tex_of(mat):
    if mat is None or not mat.use_nodes:
        return None
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            return n.image
    return None


def stall_texture(tex_dir, seed=41):
    """One parking stall, 2.5 x 5.0 m on 256 x 512 px (~1 cm / px): asphalt #606367 with grain, white side lines
    (0.06 m at each edge = a 0.12 m line between two stalls) and the 0.15 m back line at v = 0, paint #E8E6DC worn by
    the grain. Final colours are baked (the faces take a white tint): a whole run of stalls is one face, its UV
    u = (u - slot phase) / 2.5, v = distance from the back line / 5 (pass 7 GLB budget: inlaid lines cost ~2 MB)."""
    import tp_textures as T
    rng = np.random.default_rng(seed)
    w, h = 256, 512
    base = np.array(hexrgb('#606367'))
    a = np.ones((h, w, 3)) * base
    a += rng.normal(0, .022, size=(h, w, 1))
    n = rng.random((h, w))
    a[n > .97] += .07
    a[n < .03] -= .07
    a += T._noise(rng, h, w, 64, .010)[..., None]
    paint = np.array(hexrgb('#E8E6DC'))
    lw = int(round(.06 / 2.5 * w))
    bw = int(round(.15 / 5.0 * h))
    mask = np.zeros((h, w), bool)
    mask[:, :lw] = True
    mask[:, w - lw:] = True
    mask[:bw, :] = True
    wear = .92 + rng.normal(0, .03, size=(h, w))
    a[mask] = paint * wear[mask][:, None]
    return T.save('tex_lot_stall', a, tex_dir)


def stall_material(tex_dir):
    m = bpy.data.materials.get('z27_lot_stall')
    if m is not None:
        return m
    img = bpy.data.images.get('tex_lot_stall') or stall_texture(tex_dir)
    return K.Mats().new('z27_lot_stall', tex=img, rough=.9, spec=.4)


def lot_texture(tex_dir, s=512, seed=97):
    """Fine dense-graded asphalt for the car parks, 2 m repeat (3.9 mm / px): aggregate grain (1-3 px stones, light
    and dark), a very weak 0.5 m tone, no cloud noise and no wheel paths (the city road texture has 1.25 m blobs and
    two wheel-path bands; seen over a 200 m lot from above that read as a blurred, repeating cloud). Light (mean ~.7):
    each zone is a darkening vertex tint."""
    import tp_textures as T
    rng = np.random.default_rng(seed)
    a = np.ones((s, s, 3)) * .70
    a += rng.normal(0, .035, size=(s, s, 1))                   # binder / fine sand
    n = rng.random((s, s))
    a[n > .965] += .12                                         # light aggregate
    a[n < .03] -= .13                                          # dark aggregate / voids
    # 2 px stones: dilate a sparse set by one pixel
    st = rng.random((s, s)) > .992
    st2 = st | np.roll(st, 1, 0) | np.roll(st, 1, 1) | np.roll(np.roll(st, 1, 0), 1, 1)
    a[st2] += .08
    a += T._noise(rng, s, s, 128, .018)[..., None]             # 0.5 m tone, weak (4 cells a tile: no visible repeat)
    img = T.save('tex_lot', a, tex_dir)
    return img


def lot_material(tex_dir):
    m = bpy.data.materials.get('z27_lot')
    if m is not None:
        return m
    M = K.Mats()
    img = bpy.data.images.get('tex_lot') or lot_texture(tex_dir)
    return M.new('z27_lot', tex=img, rough=.92, spec=.4)


class Surf:
    """A face set in world coordinates with per-face material, tint (sRGB target) and a UV frame."""

    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []
        self.zone = self.bm.faces.layers.int.new('zone')

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def poly(self, pts, z=0.0):
        vs = [self.bm.verts.new((p[0], p[1], p[2] if len(p) > 2 else z)) for p in pts]
        try:
            return self.bm.faces.new(vs)
        except ValueError:
            return None

    def cut(self, p, n):
        """Bisect every face on the vertical plane through p (2D) with normal n (2D)."""
        g = self.bm.verts[:] + self.bm.edges[:] + self.bm.faces[:]
        bmesh.ops.bisect_plane(self.bm, geom=g, plane_co=(p[0], p[1], 0), plane_no=(n[0], n[1], 0), dist=1e-4)

    def weld(self):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts[:], dist=2e-3)


def to_object(bm, face_style, name, coll, group):
    """bm -> mesh object. face_style(f) -> (material, tint_rgb_linear (3), uv_fn(co) -> (u, v)) per face."""
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], quad_method='BEAUTY', ngon_method='EAR_CLIP')
    # smooth, sharp only at kerbs / steps (> 30 deg) and open edges: flat shading made glTF copy each vertex per face
    # (pass 7 budget); ground draped on the old terrain looks the same either way
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = e.is_manifold and e.calc_face_angle(math.pi) < math.radians(30.0)
    me = bpy.data.meshes.new(name)
    uvl = bm.loops.layers.uv.new('UVMap')
    col = bm.loops.layers.float_color.new('Col')
    order = []
    for f in bm.faces:
        mat, t, uvf = face_style(f)
        if mat not in order:
            order.append(mat)
        f.material_index = order.index(mat)
        for lp in f.loops:
            lp[uvl].uv = uvf(lp.vert.co)
            lp[col] = (t[0], t[1], t[2], 1.0)
    bm.to_mesh(me)
    for m in order:
        me.materials.append(m)
    me.color_attributes.active_color_name = 'Col'
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    me.validate()
    me.update()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o['z27_group'] = group
    return o


def subtract_cover(objs, covers, box, pred, zwin=.30):
    """One layer where a new surface lies: faces of objs (up-facing, centre in box, pred(obj, mat, face)) that lie within
    zwin above / below a cover surface are cut on the covers' outline edges and the parts the covers span whole go.
    covers: the new surface objects. Returns m2 removed per object."""
    cb = bmesh.new()
    for c in covers:
        t = bmesh.new()
        t.from_mesh(c.data)
        t.transform(c.matrix_world)
        me = bpy.data.meshes.new('_tmp_cover')
        t.to_mesh(me)
        cb.from_mesh(me)
        bpy.data.meshes.remove(me)
        t.free()
    cbvh = BVHTree.FromBMesh(cb)
    segs = [(e.verts[0].co.xy.copy(), e.verts[1].co.xy.copy()) for e in cb.edges if len(e.link_faces) == 1]
    cb.free()
    bx0, bx1, by0, by1 = box

    def cover_dz(q):
        h = cbvh.ray_cast(Vector((q.x, q.y, q.z + zwin + .05)), DOWN, 2 * zwin + .1)
        return None if h[0] is None else q.z - h[0].z

    def covered(f):
        c = f.calc_center_median()
        for v in f.verts:
            q = v.co + (c - v.co).normalized() * .05 if (c - v.co).length > .06 else c
            dz = cover_dz(q)
            if dz is None or abs(dz) > zwin:
                return False
        dz = cover_dz(c)
        return dz is not None and abs(dz) <= zwin

    def touches(f):
        """some part of f within zwin of a cover: corners or centre"""
        c = f.calc_center_median()
        return any(d is not None and abs(d) <= zwin for d in (cover_dz(q) for q in [c] + [v.co for v in f.verts]))
    out = {}
    for o in objs:
        mw = o.matrix_world
        mats = [m.name if m else '' for m in o.data.materials]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)
        bm.normal_update()

        def ok(f):
            if f.normal.z <= .7:
                return False
            c = f.calc_center_median()
            if not (bx0 <= c.x <= bx1 and by0 <= c.y <= by1):
                return False
            mn = mats[f.material_index] if f.material_index < len(mats) else ''
            return pred(o, mn, f)
        cand = {f for f in bm.faces if ok(f) and touches(f)}
        if not cand:
            bm.free()
            continue
        for a, b in segs:
            e = b - a
            if e.length < .02:
                continue
            ex0, ex1, ey0, ey1 = min(a.x, b.x) - .05, max(a.x, b.x) + .05, min(a.y, b.y) - .05, max(a.y, b.y) + .05
            fs = [f for f in cand if f.is_valid and max(v.co.x for v in f.verts) >= ex0 and min(v.co.x for v in f.verts) <= ex1
                  and max(v.co.y for v in f.verts) >= ey0 and min(v.co.y for v in f.verts) <= ey1]
            if not fs:
                continue
            g = list({ed for f in fs for ed in f.edges}) + list({v for f in fs for v in f.verts}) + fs
            no = Vector((e.y, -e.x)).normalized()
            ret = bmesh.ops.bisect_plane(bm, geom=g, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0), dist=1e-4)
            cand = {f for f in cand if f.is_valid} | {x for x in ret['geom'] if isinstance(x, bmesh.types.BMFace)}
        dead = [f for f in cand if f.is_valid and covered(f)]
        if dead:
            out[o.name] = round(sum(f.calc_area() for f in dead), 1)
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    return out


def split_by_zone(o, coll):
    """Faces whose centre is in zone B (z27_kit.zone_of) go to a Z27_B_ copy; returns [objects]."""
    me = o.data
    cb = [p.index for p in me.polygons if K.zone_of(p.center.x, p.center.y) == 'B']
    if not cb:
        return [o]
    ob = o.copy()
    ob.data = me.copy()
    ob.name = o.name.replace('Z27_A_', 'Z27_B_')
    coll.objects.link(ob)
    for obj, keep_b in ((o, False), (ob, True)):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        dead = [f for f in bm.faces if (K.zone_of(*f.calc_center_median().xy) == 'B') != keep_b]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
        bm.to_mesh(obj.data)
        obj.data.update()
        bm.free()
    return [o, ob] if len(o.data.polygons) else [ob]


def planar_uv(origin, U, scale):
    """UV in a frame: u along U (2D unit), v along its left normal; metres / scale."""
    V = Vector((-U.y, U.x))

    def f(co):
        d = Vector((co.x - origin[0], co.y - origin[1]))
        return (d.dot(U) / scale, d.dot(V) / scale)
    return f


def inpoly(x, y, P):
    c = False
    n = len(P)
    for i in range(n):
        x1, y1 = P[i]
        x2, y2 = P[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            c = not c
    return c


def dseg(px, py, a, b):
    ex, ey = b[0] - a[0], b[1] - a[1]
    L2 = ex * ex + ey * ey
    t = 0.0 if L2 < 1e-12 else max(0.0, min(1.0, ((px - a[0]) * ex + (py - a[1]) * ey) / L2))
    return math.hypot(a[0] + ex * t - px, a[1] + ey * t - py)


def dpoly(x, y, P):
    return min(dseg(x, y, P[i], P[(i + 1) % len(P)]) for i in range(len(P)))


def face_bvh(objs, pred):
    """BVH of the world-space faces of objs for which pred(obj, mat_name, face) holds; returns (bvh, [(obj, mat)])."""
    vs, ps, tag = [], [], []
    for o in objs:
        me = o.data
        mw = o.matrix_world
        mats = [m.name if m else '' for m in me.materials]
        base = len(vs)
        vs += [mw @ v.co for v in me.vertices]
        for p in me.polygons:
            mn = mats[p.material_index] if p.material_index < len(mats) else ''
            if pred(o, mn, p):
                ps.append([base + i for i in p.vertices])
                tag.append((o.name, mn))
    return (BVHTree.FromPolygons(vs, ps) if ps else None), tag


def z_on(bvh, x, y, z0=20.0, zmin=-3.0):
    if bvh is None:
        return None
    h = bvh.ray_cast(Vector((x, y, z0)), DOWN, z0 - zmin)
    return h[0].z if h[0] is not None else None


def cut_and_delete(objs, P, pred, rep_key, rep, min_inside=0.0):
    """Bisect the faces of objs that touch the closed outline P (2D) on its edges, then delete the faces whose centre is
    inside P (and > min_inside from its edge) and for which pred(obj, mat, face_bmesh) holds. Returns m2 per object."""
    out = {}
    xs = [p[0] for p in P]
    ys = [p[1] for p in P]
    bx0, bx1, by0, by1 = min(xs) - 1, max(xs) + 1, min(ys) - 1, max(ys) + 1
    for o in objs:
        mw = o.matrix_world
        bb = [mw @ Vector(c) for c in o.bound_box]
        if max(v.x for v in bb) < bx0 or min(v.x for v in bb) > bx1 or max(v.y for v in bb) < by0 or min(v.y for v in bb) > by1:
            continue
        mats = [m.name if m else '' for m in o.data.materials]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)

        def near(f):
            fx = [v.co.x for v in f.verts]
            fy = [v.co.y for v in f.verts]
            return max(fx) >= bx0 and min(fx) <= bx1 and max(fy) >= by0 and min(fy) <= by1

        def mn_of(f):
            return mats[f.material_index] if f.material_index < len(mats) else ''
        # candidates tracked through the cuts (iterating a whole city ground mesh per outline edge took minutes)
        cand = {f for f in bm.faces if near(f) and pred(o, mn_of(f), f)}
        if not cand:
            bm.free()
            continue
        for i in range(len(P)):
            a, b = Vector(P[i]), Vector(P[(i + 1) % len(P)])
            e = b - a
            if e.length < .05:
                continue
            ex0, ex1, ey0, ey1 = min(a.x, b.x) - .5, max(a.x, b.x) + .5, min(a.y, b.y) - .5, max(a.y, b.y) + .5
            fs = [f for f in cand if f.is_valid
                  and max(v.co.x for v in f.verts) >= ex0 and min(v.co.x for v in f.verts) <= ex1
                  and max(v.co.y for v in f.verts) >= ey0 and min(v.co.y for v in f.verts) <= ey1]
            if not fs:
                continue
            g = list({ed for f in fs for ed in f.edges}) + list({v for f in fs for v in f.verts}) + fs
            no = Vector((e.y, -e.x)).normalized()
            ret = bmesh.ops.bisect_plane(bm, geom=g, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0), dist=1e-4)
            cand = {f for f in cand if f.is_valid} | {x for x in ret['geom'] if isinstance(x, bmesh.types.BMFace)}
        dead = []
        for f in cand:
            if not f.is_valid or not pred(o, mn_of(f), f):
                continue
            c = f.calc_center_median()
            if inpoly(c.x, c.y, P) and (min_inside <= 0 or dpoly(c.x, c.y, P) > min_inside):
                dead.append(f)
        if dead:
            out[o.name] = round(sum(f.calc_area() for f in dead), 1)
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.transform(mw.inverted())
        bm.to_mesh(o.data)
        o.data.update()
        bm.free()
    rep[rep_key] = out
    return out


def drop_empties(empties, test):
    """Remove the Empties (dicts of build_city.EMPTIES) for which test(e) holds; returns {name prefix: n}."""
    gone = {}
    for e in list(empties):
        if test(e):
            empties.remove(e)
            ob = e.get('obj')
            if ob is not None and ob.name in bpy.data.objects:
                bpy.data.objects.remove(ob, do_unlink=True)
            k = e['name'].split('.')[0]
            gone[k] = gone.get(k, 0) + 1
    return gone


def emp(empties, name, x, y, z, yaw, proxy, species, src, scale=1.0):
    empties.append(dict(name=name, loc=(x, y, z), rot=yaw % (2 * math.pi), scale=scale, proxy=proxy, species=species, src=src))


class Solid:
    """Closed boxes / prisms for raised parts (kerbs, planters, steps, benches) in world coordinates."""

    def __init__(self):
        self.v, self.f, self.st = [], [], []

    def quad(self, pts, style):
        b = len(self.v)
        self.v += [tuple(p) for p in pts]
        self.f.append(tuple(range(b, b + len(pts))))
        self.st.append(style)

    def prism(self, base, z0, z1, top, side, bottom=False):
        """Vertical prism over the 2D polygon base (CCW), styles for the top and the sides."""
        n = len(base)
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(base, base[1:] + base[:1])) < 0:
            base = base[::-1]
        self.quad([(p[0], p[1], z1) for p in base], top)
        if bottom:
            self.quad([(p[0], p[1], z0) for p in base[::-1]], side)
        for i in range(n):
            a, b = base[i], base[(i + 1) % n]
            self.quad([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)], side)

    def box(self, c, U, hu, hv, z0, z1, top, side, bottom=False):
        V = Vector((-U.y, U.x))
        pts = [c + U * su * hu + V * sv * hv for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.prism([(p.x, p.y) for p in pts], z0, z1, top, side, bottom)

    def to_object(self, name, coll, group, style_fn):
        """style_fn(style) -> (material, linear tint (3), uv mode: 'top' | 'side', scale)."""
        if not self.f:
            return None
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        order = []
        sty = [style_fn(s) for s in self.st]
        for (m, _t, _u, _s) in sty:
            if m not in order:
                order.append(m)
        for p, s in zip(me.polygons, sty):
            p.material_index = order.index(s[0])
        for m in order:
            me.materials.append(m)
        uv = me.uv_layers.new(name='UVMap')
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        buf = [1.0] * (4 * len(me.loops))
        for p, (m, t, mode, sc) in zip(me.polygons, sty):
            nx, ny = p.normal.x, p.normal.y
            for li in p.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                if mode == 'side' and abs(p.normal.z) < .7:
                    tx, ty = -ny, nx
                    uv.data[li].uv = ((co.x * tx + co.y * ty) / sc, co.z / sc)
                else:
                    uv.data[li].uv = (co.x / sc, co.y / sc)
                buf[4 * li:4 * li + 3] = t
        ca.data.foreach_set('color', buf)
        me.color_attributes.active_color_name = 'Col'
        me.color_attributes.render_color_index = me.color_attributes.active_color_index
        me.validate()
        me.update()
        o = bpy.data.objects.new(name, me)
        coll.objects.link(o)
        o['z27_group'] = group
        return o


class Tones:
    """Linear vertex tints for target sRGB hex colours on the z27 materials (texture mean measured from the image)."""

    def __init__(self):
        self.mean = {}

    def mat(self, name):
        m = bpy.data.materials.get(name)
        if m is not None and name not in self.mean:
            img = tex_of(m)
            self.mean[name] = img_mean(img.name) if img is not None else None
        return m

    def tint(self, mat_name, hx):
        self.mat(mat_name)
        return K.tint(hexrgb(hx), self.mean.get(mat_name))
