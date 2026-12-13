"""Pass 5 (2026-12-13): fixes at the source for conflicts city_clash.py found in the joined city (before the check).

hilton_deck   The masterplan Hilton reaches the Daiba station with a solid prism, 0 .. 7.8 m: two wedges (station frame
              u -107 .. 41, v 3 .. 34, daiba_site.GRID_*) under the 7.8 .. 8.1 m deck slab. The road along the track
              (GSI: under the station, measured band v -10 .. +12) ran inside it, and the chapel's ground-floor glass
              box (z 3 .. 6) hung in the carriageway. The wedge is the hotel's 2F deck to the station concourse
              (z 7.0): its base becomes the deck's soffit at 6.9 m (fascia 6.9 .. 7.8), the chapel box parts over the
              road go, and round columns (r .4, 9 m grid) carry the deck where the ground is not road. The road keeps
              6.9 m clear under it (elevated crossing).
blocks_off_roads  Low context blocks (CTX_, <= 8 m) standing on carriageway / car-park asphalt over >= 40 % of their
              footprint are base-map filler placed on the street: they go (listed in the report).
"""
import math
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

O = Vector((-254.669, -95.398))
_A = math.radians(34)
U = Vector((math.cos(_A), math.sin(_A)))
V = Vector((-math.sin(_A), math.cos(_A)))
WEDGES = [[(-107.1, 27.9), (-56.2, 7.6), (23.8, 3.1), (13.8, 13.2), (-51.1, 24.6)],
          [(13.8, 13.2), (23.8, 3.1), (40.9, 22.0), (31.9, 34.1)]]
BAND_V = 12.5
Z_SOFFIT = 6.9


def uv(p):
    d = Vector((p[0], p[1])) - O
    return d.dot(U), d.dot(V)


def world(u, v):
    q = O + U * u + V * v
    return q.x, q.y


def _inpoly(p, poly):
    c = False
    for i in range(len(poly)):
        a, b = poly[i], poly[i - 1]
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            c = not c
    return c


def _dist_edge(p, poly):
    best = 1e9
    for i in range(len(poly)):
        a, b = Vector(poly[i - 1]), Vector(poly[i])
        ab = b - a
        f = max(0.0, min(1.0, (Vector(p) - a).dot(ab) / max(1e-9, ab.length_squared)))
        best = min(best, (a + ab * f - Vector(p)).length)
    return best


def _in_wedge(p, pad=.6):
    q = uv(p)
    return any(_inpoly(q, w) or _dist_edge(q, w) < pad for w in WEDGES)


def road_bvh(objs):
    vs, fs = [], []
    for o in objs:
        base = len(vs)
        vs += [o.matrix_world @ v.co for v in o.data.vertices]
        mats = [m.name if m else '' for m in o.data.materials]
        fs += [[base + i for i in p.vertices] for p in o.data.polygons
               if p.normal.z > .7 and mats[p.material_index].startswith(('z27_road', 'z27_asphalt'))]
    return BVHTree.FromPolygons(vs, fs) if fs else None


def _on_road(road, x, y):
    return road is not None and road.ray_cast(Vector((x, y, 4.0)), Vector((0, 0, -1)), 6.0)[0] is not None


def hilton_deck(o, road, rep):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    mats = [m.name if m else '' for m in o.data.materials]
    # 1. chapel ground-floor parts hanging over the road band
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        u, v = uv(c)
        zs = [x.co.z for x in f.verts]
        if -115 < u < 45 and v < BAND_V and min(zs) >= 2.5 and max(zs) <= 6.5:
            kill.append(f)
    rep['chapel_faces_over_road'] = len(kill)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    # 2. the wedge base -> deck soffit / fascia
    lift = set()
    nf = 0
    for f in bm.faces:
        zs = [x.co.z for x in f.verts]
        if not all(_in_wedge(x.co) for x in f.verts):
            continue
        if max(zs) < .3 or (min(zs) < .3 and 7.5 <= max(zs) <= 8.2):
            nf += 1
            lift |= {x for x in f.verts if x.co.z < .3}
    for x in lift:
        x.co.z = Z_SOFFIT
    rep['wedge_faces_lifted'] = nf
    # 3. columns, 9 m grid in the station frame, >= 1.2 m inside the wedge, not on the road
    mi = mats.index('z27_paint') if 'z27_paint' in mats else 0
    cols = []
    for w in WEDGES:
        us = [p[0] for p in w]
        vs = [p[1] for p in w]
        u = math.floor(min(us) / 9) * 9
        while u <= max(us):
            v = math.floor(min(vs) / 9) * 9
            while v <= max(vs):
                if _inpoly((u, v), w) and _dist_edge((u, v), w) >= 1.2 and v > BAND_V + .8:
                    x, y = world(u, v)
                    if not _on_road(road, x, y) and all(math.hypot(x - a, y - b) > 4 for a, b in cols):
                        cols.append((x, y))
                v += 9
            u += 9
    for x, y in cols:
        r = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=.4, radius2=.4, depth=Z_SOFFIT)
        for vv in r['verts']:
            vv.co += Vector((x, y, Z_SOFFIT / 2))
        for f in {f for vv in r['verts'] for f in vv.link_faces}:
            f.material_index = mi
            f.smooth = True
    rep['deck_columns'] = len(cols)
    bm.transform(o.matrix_world.inverted())
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def hilton_walk_deck(t, hilton, road, rep, box=(-345, -270, -102, -55), reach=45.0):
    """Pass 6 (2026-12-13): the masterplan's station-to-Hilton walkway deck (Z27_A_transit, soffit 7.0, top 8.2) stopped
    in mid-air over the Hilton court, 25 .. 30 m short of the hotel (the white corridor that ends abruptly). In Daiba
    the deck runs from the station into the hotel's 2F lobby, so its NW end (top and soffit) is carried on along its own axis
    until each end vertex meets the Hilton wall (+0.3 m into it), and round columns (r .4, the hilton_deck kind) carry the new
    span at <= 12 m, off the carriageway. Nothing happens when no wall is found within `reach`."""
    bm = bmesh.new()
    bm.from_mesh(t.data)
    bm.transform(t.matrix_world)
    deck = [f for f in bm.faces if box[0] < f.calc_center_median().x < box[1] and box[2] < f.calc_center_median().y < box[3]
            and all(6.9 <= v.co.z <= 8.3 for v in f.verts)]
    vs = list({v for f in deck for v in f.verts})
    if len(vs) < 4:
        rep['hilton_walk_deck'] = 'deck not found'
        bm.free()
        return
    a0 = Vector((-0.866, 0.5))      # rough axis, station (SE) -> hotel (NW)
    ts = [v.co.xy.dot(a0) for v in vs]
    t1 = max(ts)
    # the end edges are oblique to the axis and the soffit ends 3 m short of the top (top corners 0.8 m apart along
    # it, soffit corners 3.1 .. 3.9 m back); the next section line is 20 m in, so 6 m takes the whole end and nothing else
    end = [v for v, s in zip(vs, ts) if s > t1 - 6.0]
    beg = [v for v, s in zip(vs, ts) if s < min(ts) + 6.0]
    rep['hilton_walk_deck_end_verts'] = len(end)
    d = (sum((v.co.xy for v in end), Vector((0, 0))) / len(end) - sum((v.co.xy for v in beg), Vector((0, 0))) / len(beg)).normalized()
    hm = hilton.matrix_world
    hb = BVHTree.FromPolygons([hm @ v.co for v in hilton.data.vertices], [list(p.vertices) for p in hilton.data.polygons])
    dirv = Vector((d.x, d.y, 0))
    moves = []
    for v in end:
        h = hb.ray_cast(v.co + Vector((0, 0, .2 if v.co.z < 7.6 else -.2)), dirv, reach)
        moves.append(h[3] if h[0] is not None else None)
    if any(m is None for m in moves):
        rep['hilton_walk_deck'] = dict(extended=False, reason='no Hilton wall within %.0f m' % reach)
        bm.free()
        return
    c0 = sum((v.co for v in end), Vector()) / len(end)
    # each end vertex runs on to the wall (flush, 0.3 m in); a wall nearly along the axis would taper the deck into a
    # sliver, so that case is refused
    if max(moves) - min(moves) > 6:
        rep['hilton_walk_deck'] = dict(extended=False, reason='wall too oblique', moves=[round(m, 1) for m in moves])
        bm.free()
        return
    for v, m in zip(end, moves):
        v.co += dirv * (m + .3)
    L = sum(moves) / len(moves)
    # columns under the new span, on the deck axis, off the road
    mi = t.data.materials.find('z27_paint')
    cols = []
    n = max(1, math.ceil(L / 12.0))
    for i in range(1, n + 1):
        p = c0 + dirv * (L * i / (n + 1)) if n > 1 else c0 + dirv * (L * .5)
        if _on_road(road, p.x, p.y) or (cols and min((p.xy - q).length for q in cols) < 6):
            continue
        cols.append(p.xy.copy())
        r = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=.4, radius2=.4, depth=7.0)
        for vv in r['verts']:
            vv.co += Vector((p.x, p.y, 3.5))
        for f in {f for vv in r['verts'] for f in vv.link_faces}:
            f.material_index = max(0, mi)
            f.smooth = True
    rep['hilton_walk_deck'] = dict(extended=True, axis=[round(d.x, 3), round(d.y, 3)], span_m=round(L, 1),
                                   wall_hits=[round(m, 1) for m in moves],
                                   end_from=[round(c0.x, 1), round(c0.y, 1)], columns=[[round(q.x, 1), round(q.y, 1)] for q in cols])
    bm.transform(t.matrix_world.inverted())
    bm.to_mesh(t.data)
    bm.free()
    t.data.update()


def hidden_roads(roads, W, inside, face_samples, rep):
    """Road faces whose every sample lies inside a closed building volume are never seen (the base map drew the street
    on through the building's ground floor): they go. Partly covered faces stay (their visible part is street)."""
    n_del = 0
    for o in roads:
        mats = [m.name if m else '' for m in o.data.materials]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        kill = []
        for f in bm.faces:
            if f.normal.z < .7 or not mats[f.material_index].startswith(('z27_road', 'z27_asphalt')):
                continue
            vs = [mw @ v.co for v in f.verts]
            pts = face_samples(vs, 2.5) + [sum(vs, Vector()) / len(vs)]
            if pts and all(inside(W, p + Vector((0, 0, .08))) is not None for p in pts):
                kill.append(f)
        n_del += len(kill)
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    rep['hidden_road_faces_removed'] = n_del


def trees_off_buildings(empties, W, inside, rep):
    """Base-map trees standing inside a building or within 0.8 m of its wall go (the clash 'tree_in_building' rule)."""
    keep, gone = [], {}
    for e in empties:
        if not e['name'].startswith('TREE27_'):
            keep.append(e)
            continue
        p = Vector(e['loc'])
        bad = inside(W, p + Vector((0, 0, .5))) is not None
        if not bad:
            for k in range(8):
                a = math.tau * k / 8
                if W.ray(p + Vector((0, 0, 1.2)), Vector((math.cos(a), math.sin(a), 0)), .8) is not None:
                    bad = True
                    break
        if bad:
            gone[e.get('src', 'masterplan')] = gone.get(e.get('src', 'masterplan'), 0) + 1
            ob = e.get('obj')
            if ob is not None and ob.name in bpy.data.objects:
                bpy.data.objects.remove(ob, do_unlink=True)
        else:
            keep.append(e)
    empties[:] = keep
    rep['trees_in_buildings_removed'] = gone


def seat_blocks(objs, ground_bvh, rep):
    """Context blocks: every base vertex (within 0.15 m of the island's lowest) follows the ground under it, 0.1 m in."""
    moved = 0
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        bm.transform(mw)
        for isl in _islands(bm):
            vs = {v for f in isl for v in f.verts}
            z0 = min(v.co.z for v in vs)
            if z0 > 3.0:
                continue
            for v in vs:
                if v.co.z < z0 + .15:
                    h = ground_bvh.ray_cast(Vector((v.co.x, v.co.y, v.co.z + 5.0)), Vector((0, 0, -1)), 30.0)
                    if h[0] is not None and abs(h[0].z - .1 - v.co.z) > .25:
                        v.co.z = h[0].z - .1
                        moved += 1
        bm.transform(mw.inverted())
        bm.to_mesh(o.data)
        o.data.update()
        bm.free()
    rep['block_base_vertices_seated'] = moved


def _islands(bm):
    bm.faces.ensure_lookup_table()
    seen, out = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        st, isl = [f], []
        seen.add(f.index)
        while st:
            g = st.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        st.append(h)
        out.append(isl)
    return out


def pier_islands(piers, road, coll, rep):
    """Yurikamome piers standing on a carriageway get a kerbed protection island (1.0 m round the 2.6 m pier, kerb .2 m),
    the way the real line's piers sit in the street medians."""
    pave = bpy.data.materials.get('z27_pave')
    kerb = bpy.data.materials.get('z27_granite')
    vs, fs, ms = [], [], []
    n = 0
    for x, y in piers:
        h = road.ray_cast(Vector((x, y, 6.0)), Vector((0, 0, -1)), 12.0) if road else (None,)
        if h[0] is None:
            continue
        z = h[0].z
        r, seg = 2.3, 8
        ring_b = [(x + r * math.cos(math.tau * i / seg), y + r * math.sin(math.tau * i / seg)) for i in range(seg)]
        b = len(vs)
        vs += [(p[0], p[1], z - .05) for p in ring_b] + [(p[0], p[1], z + .2) for p in ring_b]
        for i in range(seg):
            j = (i + 1) % seg
            fs.append((b + i, b + j, b + seg + j, b + seg + i))
            ms.append(1)
        fs.append(tuple(b + seg + i for i in range(seg)))
        ms.append(0)
        n += 1
    rep['pier_islands'] = n
    if not fs:
        return []
    me = bpy.data.meshes.new('Z27_A_pier_islands')
    me.from_pydata(vs, [], fs)
    me.materials.append(pave)
    me.materials.append(kerb)
    for p, mi in zip(me.polygons, ms):
        p.material_index = mi
    me.validate()
    o = bpy.data.objects.new('Z27_A_pier_islands', me)
    coll.objects.link(o)
    o['z27_group'] = 'roads'
    return [o]


def garage_portals(roads, W, inside, bld_name, coll, rep):
    """Drives the base map ran into a building's solid base (service yards, car parks: Nikko W, Hilton W, DiverCity,
    AQUA CiTY, Telecom) get a vehicle portal where the carriageway meets the wall: a dark recess (the opening), two .45 m
    posts and a .7 m header -- so the road enters the building through a door, not through the wall. Found by marching
    from each road sample outside a building toward its neighbour inside and taking the wall hit; hits on one wall
    (normal within 15 deg, chained <= 4 m) make one portal (bays <= 12 m). Returns legit zones for city_clash."""
    hits = []
    for o in roads:
        me = o.data
        mw = o.matrix_world
        mats = [m.name if m else '' for m in me.materials]
        for p in me.polygons:
            if p.normal.z < .7 or not mats[p.material_index].startswith(('z27_road', 'z27_asphalt')):
                continue
            vs = [mw @ me.vertices[i].co for i in p.vertices]
            xs, ys = [v.x for v in vs], [v.y for v in vs]
            if max(xs) - min(xs) > 400 or max(ys) - min(ys) > 400:
                continue
            pts = []
            x = min(xs) + .75
            while x < max(xs):
                y = min(ys) + .75
                while y < max(ys):
                    q = Vector((x, y, 0))
                    # in-face test on the plan polygon
                    c = False
                    for i in range(len(vs)):
                        a, b = vs[i], vs[i - 1]
                        if (a.y > y) != (b.y > y) and x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x:
                            c = not c
                    if c:
                        z = sum(v.z for v in vs) / len(vs)
                        pts.append(Vector((x, y, z)))
                    y += 1.5
                x += 1.5
            if len(pts) < 2:
                continue
            flags = [inside(W, q + Vector((0, 0, .08))) for q in pts]
            if not any(flags) or all(flags):
                continue
            for qa, fa in zip(pts, flags):
                if fa is not None:
                    continue
                for qb, fb in zip(pts, flags):
                    if fb is None or (qb - qa).length > 2.2:
                        continue
                    d = Vector((qb.x - qa.x, qb.y - qa.y, 0)).normalized()
                    h = W.ray(qa + Vector((0, 0, 1.0)), d, 3.0)
                    if h is None or h[1][2].dot(d) >= 0:
                        continue
                    n = Vector((h[1][2].x, h[1][2].y, 0))
                    if n.length < .5 or bld_name(h[1][0]).startswith(('site_', 'fuji')):
                        continue        # station columns in the median / the Fuji forecourts: not car-park doors
                    hits.append((Vector((h[0].x, h[0].y)), n.normalized().xy, qa.z, bld_name(h[1][0])))
    # chain hits per wall
    groups = []
    for p, n, z, b in hits:
        for g in groups:
            if g['b'] == b and g['n'].dot(n) > math.cos(math.radians(15)) and abs((p - g['pts'][0]).dot(g['n'])) < .8 \
                    and min((p - q).length for q in g['pts']) < 4.0:
                g['pts'].append(p)
                g['z'].append(z)
                break
        else:
            groups.append(dict(b=b, n=Vector(n), pts=[p], z=[z]))
    dark = bpy.data.materials.get('z27_portal_dark')
    if dark is None:
        dark = bpy.data.materials.new('z27_portal_dark')
        dark.use_nodes = True
        bs = dark.node_tree.nodes['Principled BSDF']
        bs.inputs['Base Color'].default_value = (.03, .035, .04, 1)
        bs.inputs['Roughness'].default_value = .5
    frame = bpy.data.materials.get('z27_paint') or dark
    vs, fs, ms = [], [], []

    def quad(pts, mi):
        b = len(vs)
        vs.extend(pts)
        fs.append(tuple(range(b, b + 4)))
        ms.append(mi)
    legit, out = [], []
    for g in groups:
        n = g['n']
        al = Vector((-n.y, n.x))
        c0 = sum(g['pts'], Vector((0, 0))) / len(g['pts'])
        ss = [(p - c0).dot(al) for p in g['pts']]
        lo, hi = min(ss) - .75, max(ss) + .75
        if hi - lo < 2.5:
            continue
        z0 = sorted(g['z'])[len(g['z']) // 2]
        nb = max(1, math.ceil((hi - lo) / 12.0))
        bw = (hi - lo) / nb
        hgt = 3.6
        for i in range(nb):
            cc = c0 + al * (lo + bw * (i + .5))
            hw = bw / 2 - .3

            def P(a, o_, zz):
                q = cc + al * a + n * o_
                return (q.x, q.y, zz)
            quad([P(-hw, .06, z0), P(hw, .06, z0), P(hw, .06, z0 + hgt), P(-hw, .06, z0 + hgt)], 0)
            for a0 in (-hw - .45, hw):
                quad([P(a0, .06, z0), P(a0 + .45, .06, z0), P(a0 + .45, .45, z0), P(a0, .45, z0)][::-1], 1)
                for (u0, w0), (u1, w1) in (((a0, .45), (a0 + .45, .45)), ((a0, .06), (a0, .45)), ((a0 + .45, .45), (a0 + .45, .06))):
                    quad([P(u0, w0, z0), P(u1, w1, z0), P(u1, w1, z0 + hgt + .7), P(u0, w0, z0 + hgt + .7)], 1)
                quad([P(a0, .06, z0 + hgt + .7), P(a0 + .45, .06, z0 + hgt + .7), P(a0 + .45, .45, z0 + hgt + .7), P(a0, .45, z0 + hgt + .7)], 1)
            quad([P(-hw, .45, z0 + hgt), P(hw, .45, z0 + hgt), P(hw, .45, z0 + hgt + .7), P(-hw, .45, z0 + hgt + .7)], 1)
            quad([P(-hw, .06, z0 + hgt), P(hw, .06, z0 + hgt), P(hw, .45, z0 + hgt), P(-hw, .45, z0 + hgt)], 1)
            quad([P(-hw, .45, z0 + hgt + .7), P(hw, .45, z0 + hgt + .7), P(hw, .06, z0 + hgt + .7), P(-hw, .06, z0 + hgt + .7)], 1)
        # the drive runs on inside the building behind its portal (DiverCity: a 90 m ramp to the car park): that run
        # is the garage interior, legit for this building within 100 m of the door
        legit.append((c0.x, c0.y, 100.0, g['b']))
        out.append(dict(building=g['b'], at=[round(c0.x, 1), round(c0.y, 1)], width_m=round(hi - lo, 1), bays=nb, road_z=round(z0, 2)))
    rep['vehicle_portals'] = out
    objs = []
    if fs:
        me = bpy.data.meshes.new('Z27_A_vehicle_portals')
        me.from_pydata(vs, [], fs)
        me.materials.append(dark)
        me.materials.append(frame)
        for p, mi in zip(me.polygons, ms):
            p.material_index = mi
        me.validate()
        o = bpy.data.objects.new('Z27_A_vehicle_portals', me)
        coll.objects.link(o)
        o['z27_group'] = 'portals'
        objs.append(o)
    return objs, legit


def lift_soffits(o, road, rep, clear=4.8, key='soffits'):
    """A building underside lower than a car's clearance over a carriageway (Hilton W: a sloped wedge, z .5 .. 4, over
    the west loop road) is raised to `clear`: its base vertices go up (the walls shorten), the solid becomes a deck on
    round columns (9 m grid, off the road) and the road keeps a 4.8 m drive-under -- the same cure as hilton_deck."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    mats = [m.name if m else '' for m in o.data.materials]
    low = []
    for f in bm.faces:
        c = f.calc_center_median()
        if f.normal.z < -.9 and .3 < c.z < clear - .3 and f.calc_area() > 4.0:
            # road anywhere under the low part of the face (2 m grid, where the soffit is below `clear`)
            vs = [v.co for v in f.verts]
            poly = [(v.x, v.y) for v in vs]
            nz = f.normal
            hit = False
            x = min(p[0] for p in poly)
            while x <= max(p[0] for p in poly) and not hit:
                y = min(p[1] for p in poly)
                while y <= max(p[1] for p in poly):
                    if _inpoly((x, y), poly):
                        zf = c.z - (nz.x * (x - c.x) + nz.y * (y - c.y)) / nz.z
                        if zf < clear - .2 and _on_road(road, x, y):
                            hit = True
                            break
                    y += 2.0
                x += 2.0
            if hit:
                low.append(f)
    polys = [[(v.co.x, v.co.y) for v in f.verts] for f in low]
    lift = {v for f in low for v in f.verts if v.co.z < clear}
    for v in lift:
        v.co.z = clear
    cols = []
    mi = mats.index('z27_paint') if 'z27_paint' in mats else 0
    for poly in polys:
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        x = math.floor(min(xs) / 9) * 9
        while x <= max(xs):
            y = math.floor(min(ys) / 9) * 9
            while y <= max(ys):
                if _inpoly((x, y), poly) and _dist_edge((x, y), poly) >= 1.2 and not _on_road(road, x, y) \
                        and all(math.hypot(x - a, y - b) > 4 for a, b in cols) \
                        and all(not _on_road(road, x + 1.5 * math.cos(t), y + 1.5 * math.sin(t)) for t in (0, 1.57, 3.14, 4.71)):
                    cols.append((x, y))
                y += 9
            x += 9
    for x, y in cols:
        r = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=.4, radius2=.4, depth=clear)
        for vv in r['verts']:
            vv.co += Vector((x, y, clear / 2))
        for f in {f for vv in r['verts'] for f in vv.link_faces}:
            f.material_index = mi
            f.smooth = True
    bm.transform(o.matrix_world.inverted())
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    rep[key] = dict(object=o.name, faces=len(low), verts_lifted=len(lift), clear_m=clear, columns=len(cols))


def orphan_roads(roads, W, inside, face_samples, rep):
    """A carriageway piece (connected road faces) lying >= 85 % inside one closed building volume and touching no road
    outside it is a base-map leftover drawn through a ground floor (AQUA CiTY: a 40 m strip at y 92 .. 97 joining
    nothing): it carries no traffic and goes, with the markings on it. Roads that enter a building from outside are kept
    (portals / drive-unders handle those)."""
    out = []
    for o in roads:
        mats = [m.name if m else '' for m in o.data.materials]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        bm.faces.ensure_lookup_table()
        isroad = [f.normal.z > .7 and mats[f.material_index].startswith(('z27_road', 'z27_asphalt')) for f in bm.faces]
        seen, kill = set(), []
        for f in bm.faces:
            if not isroad[f.index] or f.index in seen:
                continue
            st, isl = [f], []
            seen.add(f.index)
            while st:
                g = st.pop()
                isl.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if isroad[h.index] and h.index not in seen:
                            seen.add(h.index)
                            st.append(h)
            pts = []
            for g in isl:
                vs = [mw @ v.co for v in g.verts]
                pts += face_samples(vs, 2.5) + [sum(vs, Vector()) / len(vs)]
            if len(pts) < 4 or sum(g.calc_area() for g in isl) > 3000.0:
                continue           # the street network itself is one big piece: only small leftovers qualify
            # inside a closed volume, or roofed by the building (a gap between its wings under an upper-floor bridge)
            closed = [inside(W, p + Vector((0, 0, .08))) is not None for p in pts]
            ins = [c_ or W.ray(p + Vector((0, 0, .08)), Vector((0, 0, 1)), 60.0) is not None for c_, p in zip(closed, pts)]
            k = sum(ins)
            # >= 85 % inside or roofed, and >= 50 % strictly inside a closed volume (a road under a deck or a
            # drive-under is never 'inside', so it can not be taken for a leftover)
            if k / len(pts) < .85 or sum(closed) / len(pts) < .5:
                continue
            xs = [p.x for p in pts]
            ys = [p.y for p in pts]
            box = (min(xs) - 1, max(xs) + 1, min(ys) - 1, max(ys) + 1)
            kill += isl
            # markings / kerb faces on the piece (same object, centre over it and inside the building)
            for g in bm.faces:
                if isroad[g.index]:
                    continue
                c = mw @ g.calc_center_median()
                if box[0] <= c.x <= box[1] and box[2] <= c.y <= box[3] and inside(W, c + Vector((0, 0, .08))) is not None:
                    kill.append(g)
            out.append(dict(object=o.name, faces=len(isl), bbox=[round(v, 1) for v in box], inside_frac=round(k / len(pts), 2)))
        if kill:
            bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    rep['orphan_roads_removed'] = out


def _bb_hit(f, x0, x1, y0, y1):
    """Plan bounding box of face f overlaps [x0, x1] x [y0, y1]."""
    xs = [v.co.x for v in f.verts]
    ys = [v.co.y for v in f.verts]
    return min(xs) <= x1 and max(xs) >= x0 and min(ys) <= y1 and max(ys) >= y0


def _hull_offset(pts, d):
    """Convex hull of 2D points (CCW, edges < .6 m merged), offset outward by d (mitred)."""
    from mathutils.geometry import convex_hull_2d
    idx = convex_hull_2d(pts)
    hull = [Vector(pts[i]) for i in idx]
    area = sum(hull[i - 1].x * hull[i].y - hull[i].x * hull[i - 1].y for i in range(len(hull))) / 2
    if area < 0:
        hull.reverse()
    keep = []
    for p in hull:
        if not keep or (p - keep[-1]).length > .6:
            keep.append(p)
    if len(keep) > 3 and (keep[0] - keep[-1]).length < .6:
        keep.pop()
    hull = keep
    n = len(hull)
    nr = []
    for i in range(n):
        e = hull[(i + 1) % n] - hull[i]
        nr.append(Vector((e.y, -e.x)).normalized())
    out = []
    for i in range(n):
        a, b = nr[i - 1], nr[i]
        out.append(hull[i] + (a + b) * (d / max(.3, 1 + a.dot(b))))
    return out, abs(area)


def building_aprons(objs, roads, road, empties, coll_a, coll_b, rep, d=1.6, max_area=4500.0):
    """Small buildings standing in a surface car park (Teleport-side pavilions and footbridge piers, the context blocks east of the Fuji
    site, Aomi south) had the lot's asphalt and aisle markings running into their walls (clash: road_dead_end /
    road_in_building). Each gets a paved apron: the lot is cut back to the building's footprint hull offset by 1.6 m,
    a pavement at road + .15 with a granite kerb takes its place -- the lot now ends at a kerb, as real lots do.
    Islands closer than 3 m are one cluster (one apron). Parked-car props on an apron go."""
    pave = bpy.data.materials.get('z27_pave')
    kerb = bpy.data.materials.get('z27_granite')
    isl_pts = []
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        for isl in _islands(bm):
            vs = {v for f in isl for v in f.verts}
            z0 = min(v.co.z for v in vs)
            if z0 > 2.0:
                continue
            base = [(v.co.x, v.co.y) for v in vs]      # plan hull of the whole island (overhangs included)
            h = max(v.co.z for v in vs) - z0
            if h < 2.5 and (max(p[0] for p in base) - min(p[0] for p in base) > 40 or max(p[1] for p in base) - min(p[1] for p in base) > 40):
                continue          # site paving / lot surfaces: not a building's plinth
            if len(base) >= 3:
                from mathutils.geometry import convex_hull_2d
                hp = [base[i] for i in convex_hull_2d(base)]
                fa = abs(sum(hp[i - 1][0] * hp[i][1] - hp[i][0] * hp[i - 1][1] for i in range(len(hp)))) / 2
                isl_pts.append(dict(pts=base, z0=z0, h=max(v.co.z for v in vs) - z0, a=fa, src=o.name))
        bm.free()
    # cluster by bbox proximity
    def bb(c):
        xs = [p[0] for p in c['pts']]
        ys = [p[1] for p in c['pts']]
        return min(xs), max(xs), min(ys), max(ys)
    # buildings (>= 2.5 m) cluster when within 3 m; a low island (plinth, kerb) then joins the cluster whose box
    # (+1 m) holds it whole -- low pieces never grow a cluster or chain clusters together
    cl = []
    for c in sorted(isl_pts, key=lambda c: -c['h']):
        b = bb(c)
        tall = c['h'] >= 2.5
        for g in cl:
            gb = g['bb']
            if tall:
                # small structures (stair flights, kiosks, pavilions < 1200 m2) group; a big volume stays alone
                hit = c['a'] < 1200 and g['a'] < 1200 and \
                    b[0] - 3 <= gb[1] and gb[0] - 3 <= b[1] and b[2] - 3 <= gb[3] and gb[2] - 3 <= b[3]
            else:
                hit = gb[0] - 1 <= b[0] and b[1] <= gb[1] + 1 and gb[2] - 1 <= b[2] and b[3] <= gb[3] + 1
            if hit:
                g['pts'] += c['pts']
                g['z0'] = min(g['z0'], c['z0'])
                if tall:
                    g['bb'] = (min(gb[0], b[0]), max(gb[1], b[1]), min(gb[2], b[2]), max(gb[3], b[3]))
                    g['a'] += c['a']
                break
        else:
            if tall:
                cl.append(dict(pts=list(c['pts']), z0=c['z0'], h=c['h'], a=c['a'], bb=b, src=c['src']))
    made, skipped = [], []
    A, Bm = ([], []), ([], [])
    for g in cl:
        if g['h'] < 2.5:          # kerbs, paint, plinths alone: not a building (they join a building's cluster)
            continue
        poly, area = _hull_offset(g['pts'], d)
        if area > max_area or len(poly) < 3:
            continue
        P2 = [(p.x, p.y) for p in poly]
        # road under the apron ring (between footprint and offset line)?
        zs, ring = [], 0
        for i in range(len(poly)):
            a, b = poly[i], poly[(i + 1) % len(poly)]
            L = (b - a).length
            k = .5
            while k < L:
                q = a.lerp(b, k / L)
                inn = q + (sum(poly, Vector((0, 0))) / len(poly) - q).normalized() * (d * .6)
                h = road.ray_cast(Vector((inn.x, inn.y, g['z0'] + 4.0)), Vector((0, 0, -1)), 8.0) if road else (None,)
                ring += 1
                if h[0] is not None:
                    zs.append(h[0].z)
                k += 2.0
        # in a lot: asphalt round >= 20 % of the ring (a block on a street edge, one side, keeps its street)
        if len(zs) < 4 or len(zs) < .2 * ring:
            if zs:
                skipped.append(dict(at=[round(sum(p[0] for p in P2) / len(P2)), round(sum(p[1] for p in P2) / len(P2))],
                                    ring=ring, on_road=len(zs)))
            continue
        zr = sorted(zs)[len(zs) // 2]
        # cut every road mesh on the hull lines, drop faces centred inside the offset hull
        cut = 0
        x0, x1 = min(p[0] for p in P2) - .5, max(p[0] for p in P2) + .5
        y0, y1 = min(p[1] for p in P2) - .5, max(p[1] for p in P2) + .5
        for o in roads:
            bm = bmesh.new()
            bm.from_mesh(o.data)
            mw = o.matrix_world
            bm.transform(mw)
            for i in range(len(poly)):
                a, b = poly[i], poly[(i + 1) % len(poly)]
                e = b - a
                no = Vector((e.y, -e.x)).normalized()
                near = [f for f in bm.faces if _bb_hit(f, x0, x1, y0, y1)]
                if not near:
                    break
                geom = list({ed for f in near for ed in f.edges}) + list({v for f in near for v in f.verts}) + near
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0))
            kill = [f for f in bm.faces if _inpoly(tuple(f.calc_center_median().xy), P2) and f.calc_center_median().z < g['z0'] + 2.5]
            if kill:
                bmesh.ops.delete(bm, geom=kill, context='FACES')
                cut += len(kill)
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
            bm.free()
        # apron: pavement top, kerb faces round it
        cx = sum(p[0] for p in P2) / len(P2)
        cy = sum(p[1] for p in P2) / len(P2)
        vs, fs = A if (-650 <= cx <= 700 and -600 <= cy <= 550) else Bm
        b0 = len(vs)
        n = len(poly)
        vs += [(p.x, p.y, zr + .15) for p in poly] + [(p.x, p.y, zr - .05) for p in poly]
        fs.append((tuple(b0 + i for i in range(n)), 0))
        for i in range(n):
            j = (i + 1) % n
            fs.append(((b0 + n + i, b0 + n + j, b0 + j, b0 + i), 1))
        gone = 0
        for e in list(empties):
            if e['name'].startswith('PROP27_') and _inpoly((e['loc'][0], e['loc'][1]), P2):
                empties.remove(e)
                ob = e.get('obj')
                if ob is not None and ob.name in bpy.data.objects:
                    bpy.data.objects.remove(ob, do_unlink=True)
                gone += 1
        made.append(dict(src=g['src'], at=[round(cx, 1), round(cy, 1)], area_m2=round(area), road_z=round(zr, 2), faces_cut=cut, props_removed=gone))
    objs_out = []
    for (vs, fs), nm, coll in ((A, 'Z27_A_aprons', coll_a), (Bm, 'Z27_B_aprons', coll_b)):
        if not fs:
            continue
        me = bpy.data.meshes.new(nm)
        me.from_pydata(vs, [], [f for f, _m in fs])
        me.materials.append(pave)
        me.materials.append(kerb)
        for p, (_f, mi) in zip(me.polygons, fs):
            p.material_index = mi
        me.validate()
        ob = bpy.data.objects.new(nm, me)
        coll.objects.link(ob)
        ob['z27_group'] = 'roads'
        objs_out.append(ob)
    rep['building_aprons'] = made
    rep['building_aprons_skipped_street_edge'] = len(skipped)
    rep['_apron_skip_detail'] = skipped
    return objs_out


def wall_strips(objs, Wg, Wb, bld_name, road_mats, cut, coll, rep, d=1.6, name='Z27_A_wall_strips', portals=()):
    """The last road ends against a wall (a car-park aisle into an L-block's inner corner, a lane at the AQUA CiTY
    corner): found exactly as city_clash finds road_dead_end (a free carriageway edge, no road beyond, a wall facing
    it within 1.2 m); edges on one wall (normal within 15 deg, chained <= 4 m) make one strip. The carriageway is cut
    back to 1.6 m from the wall and a pavement (road + .15) with a granite kerb fills the gap: the aisle ends at a kerb."""
    hits = []
    for o in objs:
        me = o.data
        mw = o.matrix_world
        mats = [m.name if m else '' for m in me.materials]
        for p in me.polygons:
            if p.material_index >= len(mats) or mats[p.material_index] not in road_mats or p.normal.z < .7:
                continue
            vs = [mw @ me.vertices[i].co for i in p.vertices]
            ctr = sum(vs, Vector()) / len(vs)
            for k in range(len(vs)):
                a, b = vs[k], vs[(k + 1) % len(vs)]
                dv = Vector((b.x - a.x, b.y - a.y, 0))
                if dv.length < 1.0:
                    continue
                nrm = Vector((-dv.y, dv.x, 0)).normalized()
                m = (a + b) / 2
                if nrm.dot(ctr - m) > 0:
                    nrm = -nrm
                beyond = Wg.ray(m + nrm * .6 + Vector((0, 0, 1.0)), Vector((0, 0, -1)), 2.0)
                if beyond is not None and beyond[1][1] in road_mats:
                    continue
                hw = Wb.ray(m + Vector((0, 0, .6)), nrm, 1.2)
                if hw is None or hw[1][2].dot(nrm) >= 0:
                    continue
                wn = Vector((hw[1][2].x, hw[1][2].y))
                if wn.length < .5:
                    continue
                bn = bld_name(hw[1][0])
                # Fuji's faces are city_fujiedge's (forecourts), stations keep their own; a drive into a vehicle
                # portal is a door, not a dead end
                if bn.startswith(('fuji', 'site_daiba')) or any(z_[3] == bn and (hw[0].x - z_[0]) ** 2 + (hw[0].y - z_[1]) ** 2 < 100
                                                                 for z_ in portals):
                    continue
                hits.append(dict(p=hw[0].xy.copy(), n=wn.normalized(), a=a.xy.copy(), b=b.xy.copy(), z=m.z, bld=bn))
    groups = []
    for h in hits:
        for g in groups:
            if g['bld'] == h['bld'] and g['n'].dot(h['n']) > math.cos(math.radians(15)) and abs((h['p'] - g['p0']).dot(g['n'])) < .8 \
                    and min((h['p'] - q).length for q in g['ps']) < 4.0:
                g['ps'].append(h['p'])
                g['ends'] += [h['a'], h['b']]
                g['z'].append(h['z'])
                break
        else:
            groups.append(dict(bld=h['bld'], n=h['n'], p0=h['p'], ps=[h['p']], ends=[h['a'], h['b']], z=[h['z']]))
    pave = bpy.data.materials.get('z27_pave')
    kerb = bpy.data.materials.get('z27_granite')
    vs, fs = [], []
    out = []
    for g in groups:
        n = g['n']
        al = Vector((-n.y, n.x))
        c0 = sum(g['ps'], Vector((0, 0))) / len(g['ps'])
        ss = [(q - c0).dot(al) for q in g['ends'] + g['ps']]
        lo, hi = min(ss) - .3, max(ss) + .3
        zr = sorted(g['z'])[len(g['z']) // 2]
        n_cut = 0
        for o in cut:
            n_cut += _cut_strip(o, c0, al, n, lo, hi, -.3, d, zr + 1.5)
        zt = zr + .15

        def P(s_, t_, z_):
            q = c0 + al * s_ + n * t_
            return Vector((q.x, q.y, z_))

        def quad(pts, want, mi):
            """Add a quad facing `want` (its winding flipped if the plan axes are left-handed)."""
            nn = (pts[1] - pts[0]).cross(pts[2] - pts[0])
            if nn.dot(want) < 0:
                pts = pts[::-1]
            b0 = len(vs)
            vs.extend(tuple(p) for p in pts)
            fs.append((tuple(range(b0, b0 + 4)), mi))
        zb = zr - .05
        quad([P(lo, -.3, zt), P(hi, -.3, zt), P(hi, d, zt), P(lo, d, zt)], Vector((0, 0, 1)), 0)
        quad([P(lo, d, zb), P(hi, d, zb), P(hi, d, zt), P(lo, d, zt)], n.to_3d(), 1)
        quad([P(lo, -.3, zb), P(lo, d, zb), P(lo, d, zt), P(lo, -.3, zt)], -al.to_3d(), 1)
        quad([P(hi, -.3, zb), P(hi, d, zb), P(hi, d, zt), P(hi, -.3, zt)], al.to_3d(), 1)
        out.append(dict(building=g['bld'], at=[round(c0.x, 1), round(c0.y, 1)], len_m=round(hi - lo, 1), faces_cut=n_cut))
    rep['wall_strips'] = out
    if not fs:
        return []
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], [f for f, _m in fs])
    me.materials.append(pave)
    me.materials.append(kerb)
    for p, (_f, mi) in zip(me.polygons, fs):
        p.material_index = mi
    me.validate()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob['z27_group'] = 'roads'
    return [ob]


def _cut_strip(o, origin, a, outv, lo, hi, d0, d1, zmax):
    """Bisect o on a strip's four lines (along a: lo .. hi, out: d0 .. d1) and delete faces centred inside below zmax."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    mw = o.matrix_world
    bm.transform(mw)

    def loc(p):
        q = Vector((p.x, p.y)) - origin
        return q.dot(a), q.dot(outv)

    def near_f(f):
        # the face's extent in strip coordinates overlaps the strip (+.5 m): only those get split
        st = [loc(v.co) for v in f.verts]
        return min(s for s, _t in st) <= hi + .5 and max(s for s, _t in st) >= lo - .5 and \
            min(t for _s, t in st) <= d1 + .5 and max(t for _s, t in st) >= d0 - .5
    for co, no in ((origin + a * lo, a), (origin + a * hi, a), (origin + outv * d0, outv), (origin + outv * d1, outv)):
        near = [f for f in bm.faces if near_f(f)]
        if not near:
            break
        geom = list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts}) + near
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(co.x, co.y, 0), plane_no=(no.x, no.y, 0))
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        s, t = loc(c)
        if lo <= s <= hi and d0 <= t <= d1 and c.z < zmax:
            kill.append(f)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.transform(mw.inverted())
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return len(kill)


def trim_links(links, W, inside, bld_name, rep, keep=('site_',)):
    """Footbridge faces lying inside a closed building volume (DECKS: the 10 .. 13.5 m walkways ran on 20 m through
    the mall; AQUA CiTY) go, so the walkway ends at the facade -- its door -- instead of passing through the walls.
    Station buildings (site_*) keep theirs: the concourse decks are meant to run in."""
    n = {}
    for o in links:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        kill = []
        for f in bm.faces:
            c = mw @ f.calc_center_median()
            b = inside(W, c + Vector((0, 0, .05)))
            if b is None:
                continue
            nm = bld_name(b)
            if nm.startswith(keep):
                continue
            kill.append(f)
            n[nm] = n.get(nm, 0) + 1
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    rep['link_faces_inside_buildings_removed'] = n


def blocks_off_roads(objs, road, rep, frac_min=.4, top_max=8.0):
    gone = []
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        bm.faces.ensure_lookup_table()
        seen, kill = set(), []
        for f in bm.faces:
            if f.index in seen:
                continue
            st, isl = [f], []
            seen.add(f.index)
            while st:
                g = st.pop()
                isl.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen:
                            seen.add(h.index)
                            st.append(h)
            vs = [v.co for g in isl for v in g.verts]
            z0, z1 = min(v.z for v in vs), max(v.z for v in vs)
            if z0 > 2.0 or z1 > top_max or z1 - z0 < 2.5:
                continue
            x0, x1, y0, y1 = min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs)
            tops = [g for g in isl if g.normal.z > .9]
            n = rd = 0
            x = x0 + 1
            while x < x1:
                y = y0 + 1
                while y < y1:
                    # inside the block: a roof face straight above
                    if any(bmesh.geometry.intersect_face_point(g, Vector((x, y, g.calc_center_median().z))) for g in tops):
                        n += 1
                        rd += _on_road(road, x, y)
                    y += 2
                x += 2
            if n and rd / n >= frac_min:
                kill += isl
                gone.append(dict(object=o.name, bbox=[round(v, 1) for v in (x0, x1, y0, y1)], top=round(z1, 1), on_road=round(rd / n, 2)))
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.transform(o.matrix_world.inverted())
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    rep['blocks_on_roads_removed'] = gone
