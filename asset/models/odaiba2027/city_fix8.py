"""Pass 8 (2026-12-14): clean-up after the pass-6 / pass-7 ground changes (underpass, OSM lots, rebuilt car parks).

Those passes re-zoned ground the earlier passes had already dressed; what stood on the old use stayed. One rule per
kind of leftover, everywhere (no per-site patches):

  1. site props (LOT27_*) whose footprint reaches into the underpass band move sideways, out of it, onto lawn
     (the Q07 vacant lot's site cabin stood on the median between the two NE ramps);
  2. a road face with another road face 0.3 - 10 cm above all of it goes (stacked masterplan layers z-fought: 05);
  3. markings (paint) and car-park kit (wheel stops, gate, booth, P sign) go where what is under them is lawn or
     nothing (the open trough): stalls of the old service-area lot left on grass (02);
  4. kerbs / gutters standing in lawn on both sides, inside ground city_lots returned to lawn, go (05);
  5. road islands of the *_roads meshes with no road of the network on them are reported (06 stub; dry run);
  6. the pass-7 car-park surfaces: horizontal faces get an up normal, kerbs their face normal (ear-clipped n-gons
     with smooth shading gave down-tilted corner normals: dark bands, 04);
  7. lawn / lot-asphalt colour round the two DiverCity car parks (owner-accepted 2026-12-14 19:08 grade, which was
     applied to the files only): lawn x (0.73, 0.99, 1.13), *_ground asphalt x (1.09, 1.043, 0.982), weighted by a
     trapezoid field; the pass-7 lot lawn x the full factor; the underpass lid / median lawn takes the local lawn tint.

run(rep, empties, tg, lot_polys) -> None; counts in rep.
"""
import json
import math
import os

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

MARKS = ('z27_paint', 'z27_mark', 'd27_paint')
KERBS = ('z27_granite', 'd27_concrete', 'd27_steel')
KIT = ('PROP27_wheelstop', 'PROP27_gate', 'PROP27_booth', 'PROP27_psign')
LAWN = ('z27_lawn',)
ROADM = ('z27_road',)
# 7: the 19:08 grade (fitted on the delivered GLBs, rmse 0.045 of the weight): full inside x -221..371, y -709..-276,
# linear to 0 over 94 / 97 m (west / east) and 104 / 110 m (south / north)
K_LAWN = (0.73, 0.99, 1.13)
K_ROAD = (1.09, 1.043, 0.982)
FIELD = (-221.0, 371.0, 94.0, 97.0, -709.0, -276.0, 104.0, 110.0)


def _field(x, y):
    x0, x1, wx0, wx1, y0, y1, wy0, wy1 = FIELD
    rx = max(0.0, min(1.0, (x - (x0 - wx0)) / wx0, ((x1 + wx1) - x) / wx1))
    ry = max(0.0, min(1.0, (y - (y0 - wy0)) / wy0, ((y1 + wy1) - y) / wy1))
    return rx * ry


def _mats(o):
    return [m.name if m else '' for m in o.data.materials]


def _is(name, pre):
    return name.startswith(pre)


class Support:
    """BVH over the up-facing faces (z < 5) of the city's meshes; hit -> material name."""

    def __init__(self, skip_mats=(), skip_objs=()):
        vs, ps, self.mat = [], [], []
        for o in bpy.data.objects:
            if o.type != 'MESH' or not o.name.startswith(('Z27_', 'D27_', 'FUJI27_')) or o.name in skip_objs:
                continue
            mats = _mats(o)
            mw = o.matrix_world
            me = o.data
            if (mw @ Vector(o.bound_box[0])).z > 5.0:
                continue
            nm = mw.to_3x3()
            vmap = {}
            for p in me.polygons:
                m = mats[p.material_index] if p.material_index < len(mats) else ''
                if skip_mats and m.startswith(skip_mats):
                    continue
                if (nm @ p.normal).normalized().z < .3 or (mw @ p.center).z > 5.0:
                    continue
                q = []
                for i in p.vertices:
                    j = vmap.get(i)
                    if j is None:
                        j = vmap[i] = len(vs)
                        vs.append(mw @ me.vertices[i].co)
                    q.append(j)
                ps.append(q)
                self.mat.append(m)
        self.bvh = BVHTree.FromPolygons(vs, ps)

    def below(self, p, up=.25, depth=1.2):
        h = self.bvh.ray_cast(Vector((p.x, p.y, p.z + up)), Vector((0, 0, -1)), up + depth)
        return (self.mat[h[2]], h[0].z) if h[0] is not None else (None, None)


def _samples(pts, c, inset=.25):
    out = [c]
    for v in pts:
        d = c - v
        out.append(v + d.normalized() * min(inset, d.length * .5) if d.length > 1e-6 else v)
    return out


# ------------------------------------------------------------------------------------------------ 1. site props
def move_props(tg, rep):
    if tg is None:
        return
    U = tg.U
    moved = []
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('LOT27_')]:
        mw = o.matrix_world
        pts = [mw @ v.co for v in o.data.vertices]
        if not pts:
            continue
        if not any(tg.exact(p.x, p.y, band=True, pad=2.0) for p in pts):
            continue
        xs, ys = [p.x for p in pts], [p.y for p in pts]
        c = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, 0))
        corners = [Vector((x, y, 0)) for x in (min(xs), max(xs)) for y in (min(ys), max(ys))] + [c]
        o.hide_viewport = True
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        sc = bpy.context.scene

        def ground(q):
            hit, loc, _n, _i, ob, _m = sc.ray_cast(dg, Vector((q.x, q.y, 60.0)), Vector((0, 0, -1)), distance=80.0)
            if not hit or loc.z > 3.0:
                return None
            pi = _i
            ms = _mats(ob) if ob.type == 'MESH' else []
            mi = ob.data.polygons[pi].material_index if ob.type == 'MESH' and pi < len(ob.data.polygons) else -1
            m = ms[mi] if 0 <= mi < len(ms) else ''
            return loc.z if m.startswith(LAWN) else None

        best = None
        dirs = [U.v, -U.v, U.u, -U.u]
        for dist in range(2, 81):
            for d in dirs:
                off = Vector((d.x, d.y, 0)) * dist
                q = [k + off for k in corners]
                if any(tg.exact(p.x, p.y, band=True, pad=3.0) for p in q):
                    continue
                gz = [ground(p) for p in q]
                if any(g is None for g in gz):
                    continue
                best = (off, max(gz))
                break
            if best:
                break
        o.hide_viewport = False
        if best is None:
            rep.setdefault('props_unmoved', []).append(o.name)
            continue
        # base of the props = the gravel top (min z of the non-gravel parts); new base 6 cm over the lawn
        mats = _mats(o)
        top = [mw @ o.data.vertices[i].co for p in o.data.polygons if mats[p.material_index] != 'z27_stone' for i in p.vertices]
        base = min(p.z for p in top) if top else min(p.z for p in pts)
        dz = best[1] + .06 - base
        o.location += Vector((best[0].x, best[0].y, dz))
        moved.append(dict(obj=o.name, by=[round(best[0].x, 2), round(best[0].y, 2), round(dz, 2)],
                          to=[round(c.x + best[0].x, 1), round(c.y + best[0].y, 1)]))
    bpy.context.view_layer.update()
    rep['props_moved'] = moved


# ------------------------------------------------------------------------------------------- 2. stacked roads
def stacked_roads(rep, gap=(.003, .10)):
    objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Z27_') and
            o.name.endswith(('_roads', '_ground'))]
    vs, ps, owner = [], [], []
    for o in objs:
        mats = _mats(o)
        mw = o.matrix_world
        base = len(vs)
        vs += [mw @ v.co for v in o.data.vertices]
        for p in o.data.polygons:
            if mats[p.material_index].startswith(ROADM) and p.normal.z > .9 and (mw @ p.center).z < 3.0:
                ps.append([base + i for i in p.vertices])
                owner.append((o.name, p.index))
    if not ps:
        return
    bvh = BVHTree.FromPolygons(vs, ps)
    dead = {}
    for k, poly in enumerate(ps):
        pts = [vs[i] for i in poly]
        c = sum(pts, Vector()) / len(pts)
        ok = True
        for s in _samples(pts, c):
            h = bvh.ray_cast(s + Vector((0, 0, gap[0])), Vector((0, 0, 1)), gap[1] - gap[0])
            if h[0] is None or h[2] == k:
                ok = False
                break
        if ok:
            dead.setdefault(owner[k][0], []).append(owner[k][1])
    m2 = 0.0
    for name, idx in dead.items():
        o = bpy.data.objects[name]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        fs = [bm.faces[i] for i in idx]
        m2 += sum(f.calc_area() for f in fs)
        bmesh.ops.delete(bm, geom=fs, context='FACES')
        bm.to_mesh(o.data)
        o.data.update()
        bm.free()
    rep['stacked_road_faces_removed'] = {k: len(v) for k, v in dead.items()}
    rep['stacked_road_m2'] = round(m2)


# ------------------------------------------------------------------------------- 3. marks and car-park kit
def marks_and_kit(rep, empties, tg):
    sup = Support(skip_mats=MARKS, skip_objs=())
    gone = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and (o.name.startswith('D27_') or
              (o.name.startswith('Z27_') and (o.name.endswith('_roads') or 'lot7_marks' in o.name)))]:
        if o.name in ('D27_underpass',):
            continue
        mats = _mats(o)
        idx = {i for i, m in enumerate(mats) if m.startswith(MARKS)}
        if not idx:
            continue
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)
        dead = []
        for f in bm.faces:
            if f.material_index not in idx or f.normal.z < .7:
                continue
            c = f.calc_center_median()
            if c.z > 3.0:
                continue
            sm = _samples([v.co for v in f.verts], c)
            bad = 0
            for s in sm:
                m, _z = sup.below(s, up=.05, depth=.6)
                if m is None or m.startswith(LAWN):
                    bad += 1
            if bad * 2 > len(sm):
                dead.append(f)
        if dead:
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
            gone[o.name] = len(dead)
        bm.free()
    rep['marks_off_ground_removed'] = gone
    kit_gone = []
    for e in list(empties):
        n = e['name']
        if not n.startswith(KIT):
            continue
        p = Vector(e['loc'])
        m, _z = sup.below(p, up=.3, depth=.8)
        over_open = tg is not None and tg.open_at(p.x, p.y, .6)
        if over_open or m is None or (n.startswith('PROP27_wheelstop') and m.startswith(LAWN)):
            empties.remove(e)
            ob = e.get('obj')
            if ob is not None and ob.name in bpy.data.objects:
                bpy.data.objects.remove(ob, do_unlink=True)
            kit_gone.append([n.split('.')[0], round(p.x, 1), round(p.y, 1), m])
    rep['kit_off_ground_removed'] = len(kit_gone)
    rep['kit_off_ground_sample'] = kit_gone[:12]
    return sup


# ------------------------------------------------------------------------------------------- 4. lone kerbs
def lone_kerbs(rep, lot_polys):
    if not lot_polys:
        return
    cells = set()
    for poly in lot_polys:
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        for i in range(int(min(xs) // 2) - 3, int(max(xs) // 2) + 4):
            for j in range(int(min(ys) // 2) - 3, int(max(ys) // 2) + 4):
                cells.add((i, j))
    sup = Support(skip_mats=MARKS + KERBS)
    gone = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and (o.name.startswith('D27_') or
              (o.name.startswith('Z27_') and o.name.endswith(('_roads', '_ground'))))]:
        if o.name in ('D27_underpass',):
            continue
        mats = _mats(o)
        idx = {i for i, m in enumerate(mats) if m.startswith(KERBS)}
        if not idx:
            continue
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)
        isk = [f for f in bm.faces if f.material_index in idx]
        dead = []
        # per face (a kerb run bends: a V of kerb in the lawn is one connected piece, wider than any kerb)
        for f in isk:
            isl = [f]
            pts = [v.co for g in isl for v in g.verts]
            c = sum(pts, Vector()) / len(pts)
            if c.z > 3.0 or (int(c.x // 2), int(c.y // 2)) not in cells:
                continue
            # long axis of the kerb run; samples 0.7 m beyond each side along it
            xs = [p.x - c.x for p in pts]
            ys = [p.y - c.y for p in pts]
            sxx, syy, sxy = sum(x * x for x in xs), sum(y * y for y in ys), sum(x * y for x, y in zip(xs, ys))
            ang = .5 * math.atan2(2 * sxy, sxx - syy)
            a = Vector((math.cos(ang), math.sin(ang), 0))
            n = Vector((-a.y, a.x, 0))
            L = max(abs((p - c).dot(a)) for p in pts)
            W = max(abs((p - c).dot(n)) for p in pts)
            if L > 60 or W > 1.5:
                continue
            lawnish = True
            for t in (-.8, 0, .8):
                for sd in (-1, 1):
                    q = c + a * (L * t) + n * (sd * (W + .7))
                    m, _z = sup.below(Vector((q.x, q.y, c.z)), up=.6, depth=1.5)
                    if not (m is None or m.startswith(LAWN)):
                        lawnish = False
                        break
                if not lawnish:
                    break
            if lawnish:
                dead += isl
        if dead:
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
            gone[o.name] = len(dead)
        bm.free()
    rep['lone_kerb_faces_removed'] = gone


def _cells(polys, pad=3):
    cells = set()
    for poly in polys:
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        for i in range(int(min(xs) // 2) - pad, int(max(xs) // 2) + pad + 1):
            for j in range(int(min(ys) // 2) - pad, int(max(ys) // 2) + pad + 1):
                cells.add((i, j))
    return cells


def lawn_fins(rep, polys):
    """Vertical lawn skirts that once met a removed stub / lot edge now stand up out of the lawn as a fin, a dark
    line at grazing views. Removed only where the lawn is level on both sides and the fin's top is above both
    (a real step between two levels keeps its face)."""
    if not polys:
        return
    cells = _cells(polys)
    sup = Support(skip_mats=MARKS)
    gone = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Z27_') and
              o.name.endswith(('_roads', '_ground'))]:
        idx = {i for i, m in enumerate(_mats(o)) if m.startswith(LAWN)}
        if not idx:
            continue
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)
        bm.normal_update()
        dead = []
        for f in bm.faces:
            if f.material_index not in idx or abs(f.normal.z) > .3:
                continue
            c = f.calc_center_median()
            if c.z > 3.0 or (int(c.x // 2), int(c.y // 2)) not in cells:
                continue
            top = max(v.co.z for v in f.verts)
            n = Vector((f.normal.x, f.normal.y, 0))
            if n.length < 1e-6:
                continue
            n.normalize()
            zs = []
            for sd in (-1, 1):
                q = c + n * (sd * .4)
                _m, z = sup.below(Vector((q.x, q.y, top)), up=.3, depth=2.0)
                zs.append(z)
            if None in zs or abs(zs[0] - zs[1]) > .10 or top < max(zs) + .03:
                continue
            dead.append(f)
        if dead:
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
            gone[o.name] = len(dead)
        bm.free()
    rep['lawn_fin_faces_removed'] = gone


# ------------------------------------------------------------------------------------------ 5. stub roads
def stub_roads(rep, roadnet_path, max_m2=1500.0, apply=False):
    try:
        rn = json.load(open(roadnet_path, encoding='utf-8'))
    except OSError:
        return
    grid = {}
    for r in rn.get('roads', []):
        c = r.get('centre') or []
        for a, b in zip(c, c[1:]):
            for gx in range(int(min(a[0], b[0]) // 20) - 1, int(max(a[0], b[0]) // 20) + 2):
                for gy in range(int(min(a[1], b[1]) // 20) - 1, int(max(a[1], b[1]) // 20) + 2):
                    grid.setdefault((gx, gy), []).append((Vector(a[:2]), Vector(b[:2])))

    def dseg(p, a, b):
        e = b - a
        L2 = e.length_squared
        t = 0.0 if L2 < 1e-9 else max(0.0, min(1.0, (p - a).dot(e) / L2))
        return (a + e * t - p).length

    def near(p, d):
        return any(dseg(p, a, b) < d for a, b in grid.get((int(p.x // 20), int(p.y // 20)), ()))

    found, polys = [], []
    sup = Support(skip_mats=MARKS)
    ROADISH = ROADM + ('z27_lot',)
    dg = bpy.context.evaluated_depsgraph_get()
    sc = bpy.context.scene
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_roads')]:
        mats = _mats(o)
        # a road piece with its own paint (centre / edge lines split the asphalt into strips): one island
        idx = {i for i, m in enumerate(mats) if m.startswith(ROADM + MARKS)}
        ridx = {i for i, m in enumerate(mats) if m.startswith(ROADM)}
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)
        isr = {f for f in bm.faces if f.material_index in idx and f.calc_center_median().z < 3.0}
        seen, dead = set(), []
        for f in isr:
            if f in seen:
                continue
            st, isl = [f], []
            seen.add(f)
            while st:
                g = st.pop()
                isl.append(g)
                for v in g.verts:
                    for h in v.link_faces:
                        if h in isr and h not in seen:
                            seen.add(h)
                            st.append(h)
            if not any(g.material_index in ridx for g in isl):
                continue
            m2 = sum(g.calc_area() for g in isl)
            if m2 > max_m2:
                continue
            if any(near(g.calc_center_median().xy, 4.0) for g in isl):
                continue
            ivs = {v: k for k, v in enumerate({v for g in isl for v in g.verts})}
            own = BVHTree.FromPolygons([v.co.copy() for v in ivs], [[ivs[v] for v in g.verts] for g in isl])
            # connected to other carriageway / lot asphalt anywhere along its outline (1.2 m out)? then it is a
            # drive the network does not model: kept. Only a piece reaching no other road (06: the DiverCity stub
            # ending in the park lawn) goes.
            iset = set(isl)
            conn = False
            n_out = n_lawn = 0
            # under a deck / building (a covered drive): kept
            cc = sum((g.calc_center_median() for g in isl), Vector()) / len(isl)
            ztop = max(v.co.z for g in isl for v in g.verts) + .5      # above its own (sloped) surface
            if sc.ray_cast(dg, Vector((cc.x, cc.y, ztop)), Vector((0, 0, 1)), distance=40.0)[0]:
                continue
            for g in isl:
                for e in g.edges:
                    if sum(1 for h in e.link_faces if h in iset) != 1:
                        continue
                    a, b = e.verts[0].co, e.verts[1].co
                    mid = (a + b) / 2
                    d = (b - a)
                    if d.length < 1e-6:
                        continue
                    nrm = Vector((-d.y, d.x, 0)).normalized()
                    gc = g.calc_center_median()
                    if (mid + nrm - gc).length < (mid - nrm - gc).length:
                        nrm = -nrm
                    n_s = max(1, int(d.length // 2))
                    for k in range(n_s + 1):
                        q = a + d * (k / n_s) + nrm * 1.2
                        if own.ray_cast(q + Vector((0, 0, .6)), Vector((0, 0, -1)), 1.8)[0] is not None:
                            continue          # a concave outline: the sample lies on the piece itself
                        m, z = sup.below(q, up=.6, depth=1.2)
                        n_out += 1
                        n_lawn += 1 if (m is None or m.startswith(LAWN)) else 0
                        # another road / lot surface at about the same level (not one 20 cm under it)
                        if m is not None and m.startswith(ROADISH) and z > q.z - .12:
                            conn = True
                            break
                    if conn:
                        break
                if conn:
                    break
            # a stub ends in lawn: most of its outline borders lawn (a hard median between carriageways borders
            # kerbs and gutters, and stays)
            if conn or n_out == 0 or n_lawn < .6 * n_out:
                continue
            c = cc
            found.append(dict(obj=o.name, faces=len(isl), m2=round(m2), at=[round(c.x, 1), round(c.y, 1)],
                              lawn_edge=round(n_lawn / n_out, 2)))
            if apply:
                dead += isl
                polys.extend([(v.co.x, v.co.y) for v in g.verts] for g in isl)
        if dead:
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    rep['stub_road_islands'] = sorted(found, key=lambda d: -d['m2'])[:30]
    rep['stub_roads_removed'] = bool(apply)
    return polys


# ------------------------------------------------------------------------------------------- 6. lot normals
def lot7_normals(rep):
    out = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or 'lot7' not in o.name or 'marks' in o.name:
            continue
        me = o.data
        mats = _mats(o)
        nl = [(0.0, 0.0, 0.0)] * len(me.loops)
        up = 0
        for p in me.polygons:
            m = mats[p.material_index] if p.material_index < len(mats) else ''
            if not m.startswith(KERBS) and abs(p.normal.z) > .5:
                v = (0.0, 0.0, 1.0)
                up += 1
            else:
                v = tuple(p.normal)
            for li in p.loop_indices:
                nl[li] = v
        for p in me.polygons:
            p.use_smooth = True
        me.normals_split_custom_set(nl)
        out[o.name] = up
    rep['lot7_up_normals'] = out


# ------------------------------------------------------------------------------------------------ 7. tints
def _col(o):
    ca = o.data.color_attributes.get('Col')
    if ca is None or ca.domain != 'CORNER' or ca.data_type != 'FLOAT_COLOR':
        return None
    return ca


def grade(rep):
    import city_hotels as CH
    done = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.name.startswith('Z27_'):
            continue
        lot7 = 'lot7' in o.name and 'marks' not in o.name
        if not (lot7 or o.name.endswith(('_ground', '_roads'))):
            continue
        ca = _col(o)
        if ca is None:
            continue
        me = o.data
        mats = _mats(o)
        buf = [0.0] * (4 * len(me.loops))
        ca.data.foreach_get('color', buf)
        mw = o.matrix_world
        n = 0
        for p in me.polygons:
            m = mats[p.material_index] if p.material_index < len(mats) else ''
            if m.startswith(LAWN):
                k = K_LAWN
            elif m.startswith(ROADM) and o.name.endswith('_ground'):
                k = K_ROAD
            else:
                continue
            for li in p.loop_indices:
                w = 1.0 if lot7 else _field(*(mw @ me.vertices[me.loops[li].vertex_index].co).xy)
                if w <= 0.0:
                    continue
                for c in range(3):
                    buf[4 * li + c] *= 1.0 + w * (k[c] - 1.0)
            n += 1
        ca.data.foreach_set('color', buf)
        done[o.name] = n
    rep['grade_faces'] = done
    # the underpass lid and medians: the local lawn tint of the ground round them (no tint: the city mean, a
    # visibly lighter green than the graded lawn beside it)
    cells = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or not (o.name.startswith('Z27_') and o.name.endswith('_ground')):
            continue
        ca = _col(o)
        if ca is None:
            continue
        mats = _mats(o)
        mw = o.matrix_world
        for p in o.data.polygons:
            if mats[p.material_index].startswith(LAWN):
                c = mw @ p.center
                if c.z < 3.0:
                    cells.setdefault((int(c.x // 20), int(c.y // 20)), []).append(tuple(ca.data[p.loop_indices[0]].color[:3]))
    med = {k: tuple(sorted(v[t] for v in vs)[len(vs) // 2] for t in range(3)) for k, vs in cells.items()}

    def at(x, y):
        k = (int(x // 20), int(y // 20))
        for r in range(0, 6):
            got = [med[(k[0] + i, k[1] + j)] for i in range(-r, r + 1) for j in range(-r, r + 1) if (k[0] + i, k[1] + j) in med]
            if got:
                return tuple(sum(g[t] for g in got) / len(got) for t in range(3))
        return CH.TINT.get('z27_lawn')

    for o in bpy.data.objects:
        if o.type != 'MESH' or not (o.name.startswith('Z27_') and o.name.endswith('_underpass')):
            continue
        me = o.data
        mats = _mats(o)
        ca = me.color_attributes.get('Col')
        nl = len(me.loops)
        if ca is None:
            ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
            buf = [1.0] * (4 * nl)
            for p in me.polygons:                      # as _tint_fill does for the other faces
                t = CH.TINT.get(mats[p.material_index]) if p.material_index < len(mats) else None
                if t:
                    for li in p.loop_indices:
                        buf[4 * li:4 * li + 3] = t
            me.color_attributes.active_color_name = 'Col'
            me.color_attributes.render_color_index = me.color_attributes.active_color_index
        else:
            buf = [0.0] * (4 * nl)
            ca.data.foreach_get('color', buf)
        mw = o.matrix_world
        k = 0
        for p in me.polygons:
            if mats[p.material_index].startswith(LAWN):
                c = mw @ p.center
                t = at(c.x, c.y)
                if t:
                    for li in p.loop_indices:
                        buf[4 * li:4 * li + 4] = [t[0], t[1], t[2], 1.0]
                    k += 1
        ca.data.foreach_set('color', buf)
        rep['underpass_lawn_tinted'] = k


# --------------------------------------------------------------- 3b. kit and lamps left without a lot / road
def stranded(rep, empties, lot_polys=()):
    """Gate, booth, P sign with no lot / road asphalt within 8 m, and road lamps with none within 6 m inside ground
    city_lots returned to lawn (+8 m): they served asphalt that pass 6 / 7 took away (05: lamps in the middle of the
    former grey triangle). Lamps elsewhere stay (a row along an elevated or unmeshed road would read as stranded)."""
    cells = set()
    for poly in lot_polys:
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        for i in range(int(min(xs) // 4) - 2, int(max(xs) // 4) + 3):
            for j in range(int(min(ys) // 4) - 2, int(max(ys) // 4) + 3):
                cells.add((i, j))
    sup = Support(skip_mats=MARKS)
    ROADISH = ROADM + ('z27_lot',)
    gone = []
    for e in list(empties):
        n = e['name']
        if n.startswith(('PROP27_gate', 'PROP27_booth', 'PROP27_psign')):
            r = 8.0
        elif n.startswith('LAMP27_road') and (int(e['loc'][0] // 4), int(e['loc'][1] // 4)) in cells:
            r = 6.0
        else:
            continue
        p = Vector(e['loc'])
        ok = False
        for k in range(16):
            for rr in (r * .35, r * .7, r):
                q = p + Vector((math.cos(k * math.pi / 8), math.sin(k * math.pi / 8), 0)) * rr
                m, _z = sup.below(q, up=.6, depth=1.5)
                if m is not None and m.startswith(ROADISH):
                    ok = True
                    break
            if ok:
                break
        if not ok:
            empties.remove(e)
            ob = e.get('obj')
            if ob is not None and ob.name in bpy.data.objects:
                bpy.data.objects.remove(ob, do_unlink=True)
            gone.append([n.split('.')[0], round(p.x, 1), round(p.y, 1)])
    rep['stranded_kit_lamps_removed'] = len(gone)
    rep['stranded_sample'] = gone[:20]


# ------------------------------------------------------------------------------------- 3c. asphalt decals
def decal_contrast(rep, dark=.86, light=1.06):
    """Wheel tracks and repair patches (city_env round 2: separate 0.54 m x 15 m quads 1.8 cm over the asphalt) were
    tinted with fixed colours, half the brightness of a general road: they read as dark bands (05). Each now takes
    the colour of the asphalt under it x 0.86 (track) / x 1.06 (patch)."""
    objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith(('_roads', '_ground'))]
    # base surfaces: road faces with neighbours (decals are loose quads)
    vs, ps, cols = [], [], []
    cand = []
    for o in objs:
        ca = _col(o)
        if ca is None:
            continue
        me = o.data
        mats = _mats(o)
        mw = o.matrix_world
        nb = {}
        for p in me.polygons:
            for ek in p.edge_keys:
                nb.setdefault(ek, []).append(p.index)
        for p in me.polygons:
            if not mats[p.material_index].startswith(ROADM) or p.normal.z < .9:
                continue
            loose = all(len(nb[ek]) == 1 for ek in p.edge_keys)
            if loose and len(p.vertices) == 4 and p.area < 20.0:
                cand.append((o, p.index))
                continue
            b = len(vs)
            vs += [mw @ me.vertices[i].co for i in p.vertices]
            ps.append(list(range(b, b + len(p.vertices))))
            c = [0.0, 0.0, 0.0]
            for li in p.loop_indices:
                for t in range(3):
                    c[t] += ca.data[li].color[t] / len(p.loop_indices)
            cols.append(c)
    if not ps:
        return
    bvh = BVHTree.FromPolygons(vs, ps)
    n_d = n_l = 0
    by_obj = {}
    for o, i in cand:
        by_obj.setdefault(o.name, []).append(i)
    for name, idx in by_obj.items():
        o = bpy.data.objects[name]
        me = o.data
        ca = _col(o)
        mw = o.matrix_world
        for i in idx:
            p = me.polygons[i]
            c = mw @ p.center
            h = bvh.ray_cast(c + Vector((0, 0, -.003)), Vector((0, 0, -1)), .08)
            if h[0] is None:
                continue
            base = cols[h[2]]
            own = ca.data[p.loop_indices[0]].color
            lum_o = .2126 * own[0] + .7152 * own[1] + .0722 * own[2]
            lum_b = .2126 * base[0] + .7152 * base[1] + .0722 * base[2]
            k = dark if lum_o < lum_b else light
            if lum_o < lum_b:
                n_d += 1
            else:
                n_l += 1
            for li in p.loop_indices:
                ca.data[li].color = (base[0] * k, base[1] * k, base[2] * k, 1.0)
    rep['decals_retinted'] = dict(tracks=n_d, patches=n_l)


def run(rep, empties, tg=None, lot_polys=(), roadnet_path=None, stub_apply=True):
    move_props(tg, rep)
    stacked_roads(rep)
    # stubs first: their paint and kerbs then stand on lawn and go with the rules below
    stub_polys = stub_roads(rep, roadnet_path, apply=stub_apply) if roadnet_path else []
    # kerbs before marks: paint lying on a lone kerb would otherwise count as supported
    lone_kerbs(rep, list(lot_polys) + list(stub_polys or []))
    lawn_fins(rep, list(lot_polys) + list(stub_polys or []))
    marks_and_kit(rep, empties, tg)
    stranded(rep, empties, lot_polys)
    lot7_normals(rep)
    grade(rep)
    decal_contrast(rep)
