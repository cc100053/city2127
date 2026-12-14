"""Pass 6 (2026-12-13): surface car parks follow their real outlines (OpenStreetMap amenity=parking, osm_2027.json).

The masterplan drew the temporary lots south of DiverCity as free polygons: the east lot (青海第二臨時駐車場, OSM way
246628657) ran north-west up to DiverCity's south face, where the aerial and OSM show the park strip of
シンボルプロムナード公園. Common cause, one rule for every lot: lot asphalt (z27_road faces of the *_ground meshes) within
60 m of an OSM surface car park is cut on the OSM outline; what lies more than 2 m outside every OSM car park, and is
not carriageway (8 m from an OSM car road's centre line), is ground again (lawn), and the parking marks drawn over it in
the detail file go with it. Lots without an OSM car park within 60 m are left as they are (reported). Park paths the
masterplan drew across a real lot (z27_deck in the *_roads meshes, no OSM way inside the outline) are cut on the outline
and their inside part goes.

run(rep) -> number of faces returned to lawn.
"""
import json
import math
import os

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OSM = os.path.join(HERE, 'osm_2027.json')
NEAR, OUT_TOL, ROAD_KEEP = 60.0, 2.0, 8.0
MARKS = ('z27_paint', 'z27_mark', 'd27_paint', 'z27_mark_white', 'z27_mark_yellow')


def _inpoly(x, y, poly):
    ins = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            ins = not ins
    return ins


def _dseg(p, a, b):
    e = b - a
    L2 = e.length_squared
    t = 0.0 if L2 < 1e-9 else max(0.0, min(1.0, (p - a).dot(e) / L2))
    return (a + e * t - p).length


def _dpoly(p, poly):
    return min(_dseg(p, Vector(a), Vector(b)) for a, b in zip(poly, poly[1:] + poly[:1]))


def _local_tints(bm, col, idx, cell=40.0):
    """Mean corner colour of the faces with material index idx per 40 m cell (the ground's tint varies by area)."""
    acc = {}
    if col is None:
        return acc
    for f in bm.faces:
        if f.material_index != idx:
            continue
        c = f.calc_center_median()
        acc.setdefault((int(c.x // cell), int(c.y // cell)), []).append(tuple(f.loops[0][col][:3]))
    # median per channel: a few marked faces carry a light tint that would pull a mean off
    return {k: tuple(sorted(v[t] for v in vs)[len(vs) // 2] for t in range(3)) for k, vs in acc.items() if vs}


def _tint_at(tints, p, cell=40.0, default=None):
    k = (int(p.x // cell), int(p.y // cell))
    for r in range(0, 4):
        got = [tints[(k[0] + i, k[1] + j)] for i in range(-r, r + 1) for j in range(-r, r + 1) if (k[0] + i, k[1] + j) in tints]
        if got:
            return tuple(sum(g[t] for g in got) / len(got) for t in range(3))
    return default


def run(rep, empties=None):
    osm = json.load(open(OSM, encoding='utf-8'))
    lots = [[tuple(q) for q in r['pts'][:-1] if True] if r['pts'][0] == r['pts'][-1] else [tuple(q) for q in r['pts']]
            for r in osm['parking'] if r['tags'].get('parking', 'surface') == 'surface' and len(r['pts']) >= 4]
    ids = [r['id'] for r in osm['parking'] if r['tags'].get('parking', 'surface') == 'surface' and len(r['pts']) >= 4]
    roads = [[Vector(q) for q in w['pts']] for w in osm['car']]
    rgrid = {}
    for k, w in enumerate(roads):
        for a, b in zip(w, w[1:]):
            for gx in range(int(min(a.x, b.x) // 20) - 1, int(max(a.x, b.x) // 20) + 2):
                for gy in range(int(min(a.y, b.y) // 20) - 1, int(max(a.y, b.y) // 20) + 2):
                    rgrid.setdefault((gx, gy), []).append((a, b))

    def near_road(p):
        return any(_dseg(p, a, b) < ROAD_KEEP for a, b in rgrid.get((int(p.x // 20), int(p.y // 20)), ()))

    def outside_all(p):
        for poly in lots:
            if _inpoly(p.x, p.y, poly) or _dpoly(p, poly) <= OUT_TOL:
                return False
        return True

    def near_lot(p):
        best = None
        for i, poly in enumerate(lots):
            if _inpoly(p.x, p.y, poly):
                return i
            d = _dpoly(p, poly)
            if d < NEAR and (best is None or d < best[0]):
                best = (d, i)
        return best[1] if best else None

    lawn = bpy.data.materials.get('z27_lawn')
    import city_hotels as CH
    CH._learn_tints(('z27_lawn',))
    tint = CH.TINT.get('z27_lawn')
    done, per_lot, untouched = 0, {}, 0
    areas = []
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_ground')]:
        mats = [m.name if m else '' for m in o.data.materials]
        if 'z27_road' not in mats:
            continue
        ri = mats.index('z27_road')
        if lawn.name not in mats:
            o.data.materials.append(lawn)
            mats.append(lawn.name)
        li = mats.index(lawn.name)
        soft = {i for i, m in enumerate(mats) if m.startswith(('z27_lawn', 'z27_pave', 'z27_path', 'z27_gravel'))}   # park surface
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        bm.transform(mw)
        col = bm.loops.layers.float_color.get('Col')
        cand = [f for f in bm.faces if f.material_index == ri and f.calc_center_median().z < 3.0]
        hit_lots = set()
        for f in cand:
            k = near_lot(f.calc_center_median().xy)
            if k is not None:
                hit_lots.add(k)
        # cut the lot asphalt on the OSM outlines it is near
        for k in hit_lots:
            poly = lots[k]
            for a, b in zip(poly, poly[1:] + poly[:1]):
                a, b = Vector(a), Vector(b)
                e = b - a
                if e.length < .5:
                    continue
                x0, x1 = min(a.x, b.x) - 1, max(a.x, b.x) + 1
                y0, y1 = min(a.y, b.y) - 1, max(a.y, b.y) + 1
                near = [f for f in bm.faces if (f.material_index == ri or f.material_index in soft) and _bb(f, x0, x1, y0, y1)]
                if not near:
                    continue
                no = Vector((e.y, -e.x)).normalized()
                geom = list({ed for f in near for ed in f.edges}) + list({v for f in near for v in f.verts}) + near
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0))
        # pass 8 (2026-12-14): the same rule per connected piece of lot asphalt, not per face centre. The masterplan
        # east lot was drawn up to DiverCity's south face in a few 900 - 2 000 m2 triangles; their centres lie > 60 m
        # from the OSM outline (and one 5 m from a road centre line), so they stayed asphalt in the park (06) and
        # between the two carriageways of 青海縦貫線 (05). A piece with any vertex within 60 m of an OSM lot is lot
        # asphalt: outside every OSM lot and not under a drawn carriageway (*_roads asphalt) it goes.
        island_dead = _island_leftovers(bm, ri, lots, near_road)
        lawn_t = _local_tints(bm, col, li)
        # one tint per lot: the median of its own asphalt faces (cells far from them would fall back to the city mean)
        lot_t = {}
        if col is not None:
            for f in cand:
                k = near_lot(f.calc_center_median().xy)
                if k is not None:
                    lot_t.setdefault(k, []).append(tuple(f.loops[0][col][:3]))
            lot_t = {k: tuple(sorted(v[t] for v in vs)[len(vs) // 2] for t in range(3)) for k, vs in lot_t.items()}
        n = 0
        grown = []
        grown_f = []
        # pass 8: leftover pieces go where the ground below already carries the lawn (one layer, not a lawn sheet up
        # to 0.6 m over the terrain lawn); only where nothing is under them do they become lawn in place
        if island_dead:
            sup = _support_bvh(bm, island_dead)
            gone8 = [f for f in island_dead if _supported(sup, f)]
            for f in island_dead:
                if f in gone8:
                    continue
                f.material_index = li
                t = _tint_at(lawn_t, f.calc_center_median().xy, default=tint)
                if col is not None and t is not None:
                    for lp in f.loops:
                        lp[col] = (t[0], t[1], t[2], 1.0)
            for f in island_dead:
                c = f.calc_center_median()
                areas.append((c.x, c.y, f.calc_area()))
                rep.setdefault('_p8_polys', []).append([(v.co.x, v.co.y) for v in f.verts])
            rep.setdefault('_p8', []).append(dict(object=o.name, faces=len(island_dead), deleted=len(gone8),
                                                  to_lawn=len(island_dead) - len(gone8),
                                                  m2=round(sum(f.calc_area() for f in island_dead))))
            bmesh.ops.delete(bm, geom=gone8, context='FACES')
        for f in bm.faces:
            if f.material_index in soft and hit_lots:
                # the lot the model drew in the wrong place: OSM's outline over lawn becomes lot asphalt
                c = f.calc_center_median()
                ks = [k for k in hit_lots if _inpoly(c.x, c.y, lots[k]) and _dpoly(c.xy, lots[k]) > .5]
                if c.z < 3.0 and ks:
                    f.material_index = ri
                    grown_f.append((f, ks[0]))
                    grown.append((c.x, c.y, f.calc_area(), [(v.co.x, v.co.y) for v in f.verts], o.name))
                continue
            if f.material_index != ri:
                continue
            c = f.calc_center_median()
            if c.z > 3.0:
                continue
            k = near_lot(c.xy)
            if k is None:
                continue
            if outside_all(c.xy) and not near_road(c.xy):
                f.material_index = li
                t = _tint_at(lawn_t, c.xy, default=tint)
                if col is not None and t is not None:
                    for lp in f.loops:
                        lp[col] = (t[0], t[1], t[2], 1.0)
                n += 1
                areas.append((c.x, c.y, f.calc_area()))
                rep.setdefault('_p8_polys', []).append([(v.co.x, v.co.y) for v in f.verts])
                per_lot[ids[k]] = per_lot.get(ids[k], 0) + f.calc_area()
        # the lot's own colour: median tint of the faces that stayed lot asphalt inside its outline
        if col is not None and grown_f:
            new = {id(f) for f, _k in grown_f}
            for k in {k for _f, k in grown_f}:
                vs = [tuple(f.loops[0][col][:3]) for f in bm.faces if f.material_index == ri and id(f) not in new
                      and _inpoly(*f.calc_center_median().xy, lots[k])]
                t = tuple(sorted(v[i] for v in vs)[len(vs) // 2] for i in range(3)) if vs else CH.TINT.get('z27_road')
                for f, kk in grown_f:
                    if kk == k:
                        for lp in f.loops:
                            lp[col] = (t[0], t[1], t[2], 1.0)
                rep.setdefault('_lot_tint', {})[ids[k]] = [round(x, 3) for x in t] + [len(vs)]
        bm.transform(mw.inverted())
        bm.to_mesh(o.data)
        o.data.update()
        bm.free()
        done += n
        rep.setdefault('_grown', []).extend(grown)
    # parking marks over the returned ground (detail file)
    gone = 0
    if areas:
        cells = {}
        for x, y, a in areas:
            cells[(int(x // 4), int(y // 4))] = True
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(('D27_', 'Z27_'))]:
            mats = [m.name if m else '' for m in o.data.materials]
            idx = {i for i, m in enumerate(mats) if m.startswith(MARKS)}
            if not idx:
                continue
            bm = bmesh.new()
            bm.from_mesh(o.data)
            mw = o.matrix_world
            dead = []
            for f in bm.faces:
                if f.material_index not in idx:
                    continue
                c = mw @ f.calc_center_median()
                if c.z < 3.0 and near_lot(c.xy) is not None and outside_all(c.xy) and not near_road(c.xy):
                    dead.append(f)
            if dead:
                bmesh.ops.delete(bm, geom=dead, context='FACES')
                bm.to_mesh(o.data)
                o.data.update()
                gone += len(dead)
            bm.free()
    # park paths the masterplan ran across a real lot (z27_deck boardwalk in the *_roads meshes; no OSM way of any kind
    # runs inside these outlines): cut on the outline, the part inside the lot goes (the lot asphalt is under it)
    path_m2 = 0.0
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_roads')]:
        mats = [m.name if m else '' for m in o.data.materials]
        pidx = {i for i, m in enumerate(mats) if m.startswith('z27_deck')}
        if not pidx:
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        bm.transform(mw)
        for poly in lots:
            for a, b in zip(poly, poly[1:] + poly[:1]):
                a, b = Vector(a), Vector(b)
                e = b - a
                if e.length < .5:
                    continue
                near = [f for f in bm.faces if f.material_index in pidx and f.calc_center_median().z < 3.0
                        and _bb(f, min(a.x, b.x) - 1, max(a.x, b.x) + 1, min(a.y, b.y) - 1, max(a.y, b.y) + 1)]
                if not near:
                    continue
                no = Vector((e.y, -e.x)).normalized()
                geom = list({ed for f in near for ed in f.edges}) + list({v for f in near for v in f.verts}) + near
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0))
        dead = []
        for f in bm.faces:
            if f.material_index not in pidx:
                continue
            c = f.calc_center_median()
            if c.z < 3.0 and any(_inpoly(c.x, c.y, poly) and _dpoly(c.xy, poly) > .3 for poly in lots):
                dead.append(f)
        path_m2 += sum(f.calc_area() for f in dead)
        if dead:
            bmesh.ops.delete(bm, geom=dead, context='FACES')
        bm.transform(mw.inverted())
        bm.to_mesh(o.data)
        o.data.update()
        bm.free()
    rep['_path_m2'] = round(path_m2)
    grown = rep.pop('_grown', [])
    # trees / lamps standing on the lot's new asphalt go (the lot's own lamps are not modelled here)
    trees_gone = 0
    if empties is not None and grown:
        # every new asphalt face, binned by its bbox (8 m cells); a prop inside one (or within 0.6 m of it) goes
        gcell = {}
        for g in grown:
            P = g[3]
            for gx in range(int(min(p[0] for p in P) // 8), int(max(p[0] for p in P) // 8) + 1):
                for gy in range(int(min(p[1] for p in P) // 8), int(max(p[1] for p in P) // 8) + 1):
                    gcell.setdefault((gx, gy), []).append(P)
        for e in list(empties):
            x, y, z = e['loc']
            if any(_inpoly(x, y, P) or _dpoly(Vector((x, y)), P) < .6 for P in gcell.get((int(x // 8), int(y // 8)), ())):
                empties.remove(e)
                ob = e.get('obj')
                if ob is not None and ob.name in bpy.data.objects:
                    bpy.data.objects.remove(ob, do_unlink=True)
                trees_gone += 1
    lot_tint = rep.pop('_lot_tint', {})
    rep['lots_p6'] = dict(lot_tints=lot_tint, m2_to_asphalt=round(sum(g[2] for g in grown)),
                          m2_to_asphalt_by_obj={n: round(sum(g[2] for g in grown if g[4] == n)) for n in sorted({g[4] for g in grown})},
                          trees_removed=trees_gone, path_m2_removed_in_lots=rep.pop('_path_m2', 0),osm_surface_lots=len(lots), faces_to_lawn=done, m2_to_lawn={str(k): round(v) for k, v in per_lot.items()},
                          marks_removed=gone, rule='lot asphalt > 2 m outside every OSM surface car park (within 60 m of one), '
                                                  'not within 8 m of an OSM car road -> lawn',
                          p8_island_leftovers=rep.pop('_p8', []),
                          p8_rule='pass 8: per connected piece of lot asphalt (any vertex within 60 m of an OSM lot): faces '
                                  'outside every OSM lot and not under a drawn carriageway go (lawn below) or become lawn')
    return done


def _road_cover_bvh():
    """Up-facing carriageway faces of the *_roads meshes (the drawn streets), world space."""
    from mathutils.bvhtree import BVHTree
    vs, ps = [], []
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.name.startswith('Z27_') or not o.name.endswith('_roads'):
            continue
        mats = [m.name if m else '' for m in o.data.materials]
        mw = o.matrix_world
        b = len(vs)
        vs += [mw @ v.co for v in o.data.vertices]
        for p in o.data.polygons:
            if p.normal.z > .7 and mats[p.material_index].startswith(('z27_road', 'z27_asphalt')):
                ps.append([b + i for i in p.vertices])
    return BVHTree.FromPolygons(vs, ps) if ps else None


def _samples(f, inset=.25):
    c = f.calc_center_median()
    return [c] + [v.co + (c - v.co).normalized() * min(inset, (c - v.co).length * .5) for v in f.verts]


def _island_leftovers(bm, ri, lots, near_road):
    """Faces of material ri (z < 3) in pieces (edge-connected) with a vertex within NEAR of an OSM lot, lying outside
    every lot (+ OUT_TOL) and with under half of their samples under a drawn carriageway."""
    cover = _road_cover_bvh()
    isr = {f for f in bm.faces if f.material_index == ri and f.calc_center_median().z < 3.0}
    seen, out = set(), []
    for f in isr:
        if f in seen:
            continue
        st, isl = [f], []
        seen.add(f)
        while st:
            g = st.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h in isr and h not in seen:
                        seen.add(h)
                        st.append(h)
        vs = {v for g in isl for v in g.verts}
        if not any(_dpoly(v.co.xy, poly) < NEAR or _inpoly(v.co.x, v.co.y, poly) for v in vs for poly in lots):
            continue
        for g in isl:
            c = g.calc_center_median()
            dl = min(0.0 if _inpoly(c.x, c.y, poly) else _dpoly(c.xy, poly) for poly in lots)
            if dl <= OUT_TOL:
                continue
            if dl < ROAD_KEEP and near_road(c.xy):
                continue           # a lot's mouth: between its outline and the road it opens onto
            sm = _samples(g)
            under = 0
            if cover is not None:
                under = sum(1 for p in sm if cover.ray_cast(p + Vector((0, 0, .01)), Vector((0, 0, 1)), 1.0)[0] is not None)
            if under * 2 < len(sm):
                out.append(g)
    return out


def _support_bvh(bm, dead):
    from mathutils.bvhtree import BVHTree
    dead = set(dead)
    bm.normal_update()
    vs = [v.co.copy() for v in bm.verts]
    idx = {v: i for i, v in enumerate(bm.verts)}
    ps = [[idx[v] for v in f.verts] for f in bm.faces if f not in dead and f.normal.z > .7]
    return BVHTree.FromPolygons(vs, ps)


def _supported(sup, f, depth=1.5):
    """Every sample of f has another up-facing face of the same mesh below it within depth (or 0.05 above)."""
    for p in _samples(f):
        if sup.ray_cast(p + Vector((0, 0, .05)), Vector((0, 0, -1)), depth + .05)[0] is None:
            return False
    return True


def _bb(f, x0, x1, y0, y1):
    xs = [v.co.x for v in f.verts]
    ys = [v.co.y for v in f.verts]
    return min(xs) <= x1 and max(xs) >= x0 and min(ys) <= y1 and max(ys) >= y0
